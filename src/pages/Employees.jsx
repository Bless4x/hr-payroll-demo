import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { DEPARTMENTS, LOCATIONS, LEAVE_TYPES, suggestHouse, suggestTransport } from '../data.js';
import { payFor, computePayslip, isActiveIn } from '../lib/payroll.js';
import { leaveBalance } from '../lib/leave.js';
import { addMonths, todayISO } from '../lib/dates.js';
import { kes, fmtDate, monthLabel, downloadCSV } from '../lib/format.js';
import { Avatar, Badge, Drawer, Icon, Modal, PageHeader, Empty, Notice } from '../components/ui.jsx';

function tenure(start) {
  const s = new Date(start);
  const n = new Date();
  let months = (n.getFullYear() - s.getFullYear()) * 12 + (n.getMonth() - s.getMonth());
  if (n.getDate() < s.getDate()) months -= 1;
  if (months < 0) return 'Starts soon';
  if (months < 1) return 'New this month';
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', m ? `${m} mo` : ''].filter(Boolean).join(' ');
}

const COLUMNS = [
  { key: 'name', label: 'Employee' },
  { key: 'dept', label: 'Department' },
  { key: 'location', label: 'Location' },
  { key: 'startDate', label: 'Start date' },
  { key: 'basic', label: 'Basic pay', num: true },
  { key: 'allowances', label: 'Allowances', num: true },
];

function PayEditor({ emp, onDone }) {
  const { currentMonth, getRun, actions } = useStore();
  const options = [currentMonth, addMonths(currentMonth, 1)].filter((m) => getRun(m).status === 'Draft');
  const [effective, setEffective] = useState(options[0]);
  const base = payFor(emp, effective);
  const [form, setForm] = useState({ basic: base.basic, house: base.house, transport: base.transport });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const changeEffective = (m) => {
    setEffective(m);
    const p = payFor(emp, m);
    setForm({ basic: p.basic, house: p.house, transport: p.transport });
  };

  const save = (e) => {
    e.preventDefault();
    const pay = { basic: Number(form.basic), house: Number(form.house), transport: Number(form.transport) };
    if (Object.values(pay).some((v) => !Number.isFinite(v) || v < 0)) return setError('Enter amounts of zero or more.');
    if (pay.basic < 15000) return setError('Basic pay must be at least KES 15,000 in this demo.');
    if (actions.updatePay(emp.id, effective, pay)) onDone();
  };

  return (
    <form className="pay-editor" onSubmit={save}>
      <div className="form-grid">
        <label className="field">
          <span>Basic pay (KES)</span>
          <input type="number" min="0" step="100" value={form.basic} onChange={set('basic')} required />
        </label>
        <label className="field">
          <span>House allowance (KES)</span>
          <input type="number" min="0" step="100" value={form.house} onChange={set('house')} required />
        </label>
        <label className="field">
          <span>Transport allowance (KES)</span>
          <input type="number" min="0" step="100" value={form.transport} onChange={set('transport')} required />
        </label>
        <label className="field">
          <span>Effective from</span>
          <select value={effective} onChange={(e) => changeEffective(e.target.value)}>
            {options.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="muted small">Only months whose payroll is still in draft can change. Submitted and approved months are locked, so past payslips never change.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-sm">
          <Icon name="check" size={16} /> Save pay change
        </button>
      </div>
    </form>
  );
}

function Profile({ emp, onClose, navigate }) {
  const { state, currentMonth } = useStore();
  const [editing, setEditing] = useState(false);
  const pay = payFor(emp, currentMonth);
  const slip = isActiveIn(emp, currentMonth) ? computePayslip(emp, currentMonth) : null;
  const year = Number(todayISO().slice(0, 4));
  const history = [...emp.payHistory].sort((a, b) => b.effective.localeCompare(a.effective));
  const recent = state.leaves.filter((l) => l.empId === emp.id).slice(0, 4);

  return (
    <Drawer
      title="Employee profile"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => navigate('leave', { new: '1', emp: emp.id })}>
            <Icon name="calendar" size={16} /> Request leave
          </button>
          <button type="button" className="btn btn-primary" onClick={() => navigate('payslip', { emp: emp.id, month: currentMonth })}>
            <Icon name="file" size={16} /> View payslip
          </button>
        </>
      }
    >
      <div className="profile-hero">
        <Avatar name={emp.name} size={56} />
        <div>
          <h3>{emp.name}</h3>
          <p className="muted">
            {emp.role} · {emp.dept}
          </p>
          <div className="chip-row">
            <Badge tone="teal">{emp.empNo}</Badge>
            <Badge tone="grey">{emp.location}</Badge>
            <Badge tone="grey">{tenure(emp.startDate)}</Badge>
          </div>
        </div>
      </div>

      <section className="drawer-section">
        <h4>Employment</h4>
        <dl className="dl">
          <dt>Department</dt>
          <dd>{emp.dept}</dd>
          <dt>Role</dt>
          <dd>{emp.role}</dd>
          <dt>Start date</dt>
          <dd>{fmtDate(emp.startDate)}</dd>
          <dt>Email</dt>
          <dd className="break">{emp.email}</dd>
          <dt>Phone</dt>
          <dd>{emp.phone}</dd>
          <dt>KRA PIN</dt>
          <dd>{emp.kraPin}</dd>
          <dt>NSSF no.</dt>
          <dd>{emp.nssfNo}</dd>
          <dt>Paid via</dt>
          <dd>
            {emp.payment.method} · {emp.payment.detail}
          </dd>
        </dl>
      </section>

      <section className="drawer-section">
        <div className="section-head">
          <h4>Pay · {monthLabel(currentMonth)}</h4>
          {!editing && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
              <Icon name="edit" size={14} /> Change pay
            </button>
          )}
        </div>
        {editing ? (
          <PayEditor emp={emp} onDone={() => setEditing(false)} />
        ) : (
          <>
            <dl className="dl dl-money">
              <dt>Basic pay</dt>
              <dd>{kes(pay.basic)}</dd>
              <dt>House allowance</dt>
              <dd>{kes(pay.house)}</dd>
              <dt>Transport allowance</dt>
              <dd>{kes(pay.transport)}</dd>
              {slip?.overtime ? (
                <>
                  <dt>Overtime (this month)</dt>
                  <dd>{kes(slip.overtime)}</dd>
                </>
              ) : null}
              {slip && (
                <>
                  <dt className="strong">Gross pay</dt>
                  <dd className="strong">{kes(slip.gross)}</dd>
                  <dt>Statutory deductions</dt>
                  <dd>− {kes(slip.deductions)}</dd>
                  <dt className="strong">Net pay</dt>
                  <dd className="strong accent">{kes(slip.net)}</dd>
                </>
              )}
            </dl>
            {history.length > 1 && (
              <p className="muted small">
                Pay history:{' '}
                {history
                  .map((p) => `${p.effective === '2000-01' ? 'previously' : `from ${monthLabel(p.effective)}`} ${kes(p.basic)}`)
                  .join(' · ')}
              </p>
            )}
          </>
        )}
      </section>

      <section className="drawer-section">
        <h4>Leave balances · {year}</h4>
        <div className="balance-grid">
          {LEAVE_TYPES.filter((t) => ['Annual', 'Sick', 'Compassionate'].includes(t.id)).map((t) => {
            const b = leaveBalance(emp, state.leaves, t.id, year);
            const total = b.entitlement + b.carry;
            return (
              <div key={t.id} className="balance-card">
                <span className="muted small">{t.id}</span>
                <strong>{b.balance}</strong>
                <span className="muted small">of {total} days left</span>
                <div className="meter" aria-hidden="true">
                  <span style={{ width: `${Math.max(0, Math.min(100, (b.balance / total) * 100))}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        {recent.length > 0 && (
          <ul className="list compact">
            {recent.map((l) => (
              <li key={l.id} className="list-row">
                <div className="list-main">
                  <strong>
                    {l.type} · {l.days}d
                  </strong>
                  <span className="muted small">
                    {fmtDate(l.start)} – {fmtDate(l.end)}
                  </span>
                </div>
                <Badge>{l.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Drawer>
  );
}

const EMPTY_FORM = {
  name: '',
  gender: 'F',
  dept: 'Operations',
  role: '',
  location: 'Nairobi',
  startDate: todayISO(),
  email: '',
  phone: '',
  kraPin: '',
  basic: '',
  house: '',
  transport: '',
  paymentMethod: 'Bank',
  overtimeEligible: false,
};

function AddEmployee({ onClose, onAdded }) {
  const { actions, months, getRun } = useStore();
  const [f, setF] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const fillAllowances = () => {
    const b = Number(f.basic);
    if (b > 0) setF({ ...f, house: suggestHouse(b), transport: suggestTransport(b) });
  };

  const submit = (e) => {
    e.preventDefault();
    if (f.name.trim().split(/\s+/).length < 2) return setError('Enter the employee’s first and last name.');
    if (!f.role.trim()) return setError('Enter a job title.');
    if (!f.startDate) return setError('Choose a start date.');
    const startMonth = f.startDate.slice(0, 7);
    const locked = months.filter((m) => m >= startMonth && getRun(m).status !== 'Draft');
    if (locked.length) {
      return setError(
        `The ${monthLabel(locked[locked.length - 1])} payroll is already submitted or approved. Choose a start date after that month, or return the run to draft first.`,
      );
    }
    const basic = Number(f.basic);
    if (!(basic >= 15000)) return setError('Basic pay must be at least KES 15,000.');
    const emp = actions.addEmployee({
      ...f,
      basic,
      house: Number(f.house) || 0,
      transport: Number(f.transport) || 0,
    });
    onAdded(emp);
  };

  return (
    <Modal
      title="Add employee"
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="add-emp" className="btn btn-primary">
            <Icon name="plus" size={16} /> Add to payroll
          </button>
        </>
      }
    >
      <form id="add-emp" onSubmit={submit} noValidate>
        <div className="form-grid">
          <label className="field">
            <span>Full name *</span>
            <input value={f.name} onChange={set('name')} placeholder="e.g. Akinyi Odera" required />
          </label>
          <label className="field">
            <span>Job title *</span>
            <input value={f.role} onChange={set('role')} placeholder="e.g. Route Planner" required />
          </label>
          <label className="field">
            <span>Department</span>
            <select value={f.dept} onChange={set('dept')}>
              {DEPARTMENTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Location</span>
            <select value={f.location} onChange={set('location')}>
              {LOCATIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Gender</span>
            <select value={f.gender} onChange={set('gender')}>
              <option value="F">Female</option>
              <option value="M">Male</option>
            </select>
          </label>
          <label className="field">
            <span>Start date</span>
            <input type="date" value={f.startDate} onChange={set('startDate')} required />
          </label>
          <label className="field">
            <span>Work email</span>
            <input type="email" value={f.email} onChange={set('email')} placeholder="auto-generated if blank" />
          </label>
          <label className="field">
            <span>Phone</span>
            <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+254 7xx xxx xxx" />
          </label>
          <label className="field">
            <span>KRA PIN</span>
            <input value={f.kraPin} onChange={set('kraPin')} placeholder="A00XXXXXXXZ" />
          </label>
          <label className="field">
            <span>Paid via</span>
            <select value={f.paymentMethod} onChange={set('paymentMethod')}>
              <option>Bank</option>
              <option>M-Pesa</option>
            </select>
          </label>
          <label className="field">
            <span>Basic pay (KES) *</span>
            <input type="number" min="0" step="100" value={f.basic} onChange={set('basic')} onBlur={() => !f.house && fillAllowances()} required />
          </label>
          <label className="field">
            <span>House allowance (KES)</span>
            <input type="number" min="0" step="100" value={f.house} onChange={set('house')} />
          </label>
          <label className="field">
            <span>Transport allowance (KES)</span>
            <input type="number" min="0" step="100" value={f.transport} onChange={set('transport')} />
          </label>
          <div className="field field-inline">
            <button type="button" className="btn btn-ghost btn-sm" onClick={fillAllowances} disabled={!(Number(f.basic) > 0)}>
              Suggest allowances
            </button>
            <label className="check">
              <input type="checkbox" checked={f.overtimeEligible} onChange={set('overtimeEligible')} /> Overtime eligible
            </label>
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function Employees({ navigate, params }) {
  const { state, currentMonth, actions } = useStore();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('All');
  const [loc, setLoc] = useState('All');
  const [sort, setSort] = useState({ key: 'name', dir: 1 });
  const [openId, setOpenId] = useState(params.emp || null);
  const [adding, setAdding] = useState(false);

  const rows = useMemo(() => {
    const list = state.employees.map((e) => {
      const p = payFor(e, currentMonth);
      return { ...e, basic: p.basic, allowances: p.house + p.transport };
    });
    const needle = q.trim().toLowerCase();
    return list
      .filter((e) => dept === 'All' || e.dept === dept)
      .filter((e) => loc === 'All' || e.location === loc)
      .filter((e) => !needle || [e.name, e.role, e.empNo, e.dept].some((v) => v.toLowerCase().includes(needle)))
      .sort((a, b) => (a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0) * sort.dir);
  }, [state.employees, q, dept, loc, sort, currentMonth]);

  const openEmp = state.employees.find((e) => e.id === openId);
  const toggleSort = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }));
  const totalBasic = rows.reduce((s, r) => s + r.basic, 0);
  const totalAllow = rows.reduce((s, r) => s + r.allowances, 0);

  const exportCsv = () => {
    downloadCSV('mto-employees.csv', [
      ['Employee no', 'Name', 'Department', 'Role', 'Location', 'Start date', 'Basic pay', 'Allowances'],
      ...rows.map((r) => [r.empNo, r.name, r.dept, r.role, r.location, r.startDate, r.basic, r.allowances]),
    ]);
    actions.log('Employees', 'Exported employee list', 'mto-employees.csv', `${rows.length} rows`);
  };

  const open = (emp) => {
    setOpenId(emp.id);
    actions.log('Employees', 'Viewed profile', `${emp.name} (${emp.empNo})`);
  };

  return (
    <div className="page">
      <PageHeader
        title="Employees"
        subtitle={`${state.employees.length} people across ${new Set(state.employees.map((e) => e.dept)).size} departments in Nairobi, Mombasa and Kisumu.`}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>
              <Icon name="download" size={16} /> Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} /> Add employee
            </button>
          </>
        }
      />

      <div className="card">
        <div className="toolbar">
          <label className="search">
            <Icon name="search" size={16} />
            <span className="sr-only">Search employees</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, role or number" />
          </label>
          <label className="field-inline-select">
            <span>Department</span>
            <select value={dept} onChange={(e) => setDept(e.target.value)}>
              <option>All</option>
              {DEPARTMENTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="field-inline-select">
            <span>Location</span>
            <select value={loc} onChange={(e) => setLoc(e.target.value)}>
              <option>All</option>
              {LOCATIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <span className="muted small toolbar-count">
            {rows.length} of {state.employees.length}
          </span>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.key} className={c.num ? 'num' : ''} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="th-btn" onClick={() => toggleSort(c.key)}>
                      {c.label}
                      <span className="sort-ind" aria-hidden="true">
                        {sort.key === c.key ? (sort.dir === 1 ? '▲' : '▼') : ''}
                      </span>
                    </button>
                  </th>
                ))}
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className="row-click" onClick={() => open(e)}>
                  <td>
                    <div className="person">
                      <Avatar name={e.name} size={32} />
                      <div>
                        <strong>{e.name}</strong>
                        <span className="muted small">
                          {e.role} · {e.empNo}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>{e.dept}</td>
                  <td>{e.location}</td>
                  <td className="nowrap">{fmtDate(e.startDate)}</td>
                  <td className="num">{kes(e.basic)}</td>
                  <td className="num">{kes(e.allowances)}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        open(e);
                      }}
                      aria-label={`View profile of ${e.name}`}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={4}>Total for {rows.length} employees</td>
                  <td className="num">{kes(totalBasic)}</td>
                  <td className="num">{kes(totalAllow)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
          {rows.length === 0 && <Empty>No employees match these filters.</Empty>}
        </div>
      </div>
      <Notice>Click any row to open the profile drawer, where you can change pay (logged in the audit trail) and jump to payslips or leave.</Notice>

      {openEmp && <Profile key={openEmp.id} emp={openEmp} onClose={() => setOpenId(null)} navigate={navigate} />}
      {adding && (
        <AddEmployee
          onClose={() => setAdding(false)}
          onAdded={(emp) => {
            setAdding(false);
            setOpenId(emp.id);
          }}
        />
      )}
    </div>
  );
}
