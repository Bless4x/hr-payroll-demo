import { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, Cell } from 'recharts';
import { useStore, userName } from '../store.jsx';
import { DEPARTMENTS } from '../data.js';
import { runPayroll, isActiveIn } from '../lib/payroll.js';
import { addDays, todayISO, addMonths, nextWeekday } from '../lib/dates.js';
import { kes, compactKes, monthLabel, shortMonth, fmtShortDate, fmtDate, num } from '../lib/format.js';
import { Avatar, Badge, Icon, Kpi, PageHeader, Empty } from '../components/ui.jsx';

const TEAL = '#0f766e';
const TEAL_LIGHT = '#5eb8ae';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + p.value, 0);
  return (
    <div className="chart-tip">
      <strong>{label}</strong>
      {payload.map((p) => (
        <div key={p.dataKey}>
          <span className="swatch" style={{ background: p.color }} /> {p.name}: {kes(p.value)}
        </div>
      ))}
      <div className="chart-tip-total">Gross: {kes(total)}</div>
    </div>
  );
}

export default function Dashboard({ navigate }) {
  const { state, user, months, currentMonth, getRun, empName } = useStore();
  const today = todayISO();
  const { employees, leaves } = state;

  const current = useMemo(() => runPayroll(employees, currentMonth), [employees, currentMonth]);
  const previous = useMemo(() => runPayroll(employees, addMonths(currentMonth, -1)), [employees, currentMonth]);
  const trend = useMemo(
    () =>
      months.map((m) => {
        const r = runPayroll(employees, m);
        return { month: shortMonth(m), 'Net pay': Math.round(r.totals.net), 'Statutory deductions': Math.round(r.totals.deductions) };
      }),
    [employees, months],
  );
  const byDept = DEPARTMENTS.map((d) => ({
    dept: d,
    count: employees.filter((e) => e.dept === d && isActiveIn(e, currentMonth)).length,
  }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  const onLeave = leaves.filter((l) => l.status === 'Approved' && l.start <= today && l.end >= today);
  const upcoming = leaves
    .filter((l) => l.status === 'Approved' && l.start > today && l.start <= addDays(today, 30))
    .sort((a, b) => a.start.localeCompare(b.start));
  const pendingLeave = leaves.filter((l) => l.status === 'Pending');
  const pendingRuns = Object.entries(state.runs).filter(([, r]) => r.status === 'Pending approval');
  const pendingTotal = pendingLeave.length + pendingRuns.length;
  const headcount = current.totals.headcount;
  const newJoiners = employees.filter((e) => e.startDate >= addDays(today, -90) && e.startDate <= today).length;
  const change = previous.totals.gross ? ((current.totals.gross - previous.totals.gross) / previous.totals.gross) * 100 : 0;
  const run = getRun(currentMonth);
  const dueDate = `9 ${monthLabel(addMonths(currentMonth, 1))}`;

  const remittances = [
    { label: 'PAYE', note: 'KRA iTax', amount: current.totals.paye },
    { label: 'NSSF', note: 'Employee + employer', amount: current.totals.nssf + current.totals.employerNssf },
    { label: 'SHIF', note: 'Social Health Authority', amount: current.totals.shif },
    { label: 'Housing Levy', note: 'Employee + employer', amount: current.totals.ahl + current.totals.employerAhl },
  ];
  const remitTotal = remittances.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="page">
      <PageHeader
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        subtitle={`Here is how Mto Logistics looks today, ${fmtDate(today)}.`}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('leave', { new: '1' })}>
              <Icon name="plus" size={16} /> Leave request
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('payroll', { month: currentMonth })}>
              <Icon name="wallet" size={16} /> Open {shortMonth(currentMonth)} payroll
            </button>
          </>
        }
      />

      <div className="kpi-grid">
        <Kpi
          label="Headcount"
          value={headcount}
          sub={newJoiners ? `${newJoiners} joined in the last 90 days` : 'Active employees'}
          icon="users"
          onClick={() => navigate('employees')}
        />
        <Kpi
          label={`Gross payroll · ${shortMonth(currentMonth)}`}
          value={compactKes(current.totals.gross)}
          sub={`${change >= 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}% vs last month`}
          icon="wallet"
          tone="blue"
          onClick={() => navigate('payroll', { month: currentMonth })}
        />
        <Kpi
          label="On leave today"
          value={onLeave.length}
          sub={onLeave.length ? onLeave.map((l) => empName(l.empId).split(' ')[0]).join(', ') : 'Everyone is in'}
          icon="sun"
          tone="amber"
          onClick={() => navigate('leave')}
        />
        <Kpi
          label="Pending approvals"
          value={pendingTotal}
          sub={`${pendingLeave.length} leave · ${pendingRuns.length} payroll`}
          icon="shield"
          tone={pendingTotal ? 'red' : 'teal'}
          onClick={() => document.getElementById('approvals')?.scrollIntoView({ behavior: 'smooth' })}
        />
      </div>

      <div className="grid-2-1">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Payroll cost, last 12 months</h2>
              <p className="muted small">Gross pay split into net pay and statutory deductions (PAYE, NSSF, SHIF, Housing Levy)</p>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tickFormatter={(v) => `${(v / 1e6).toFixed(1)}M`} tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} axisLine={false} width={44} />
                <Tooltip content={<MoneyTooltip />} cursor={{ fill: 'rgba(15,118,110,0.06)' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Net pay" stackId="a" fill={TEAL} isAnimationActive={false} />
                <Bar dataKey="Statutory deductions" stackId="a" fill={TEAL_LIGHT} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Headcount by department</h2>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byDept} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="dept" width={92} tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [`${v} staff`, 'Headcount']} cursor={{ fill: 'rgba(15,118,110,0.06)' }} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} isAnimationActive={false} label={{ position: 'right', fontSize: 12, fill: '#334155' }}>
                  {byDept.map((d, i) => (
                    <Cell key={d.dept} fill={i === 0 ? TEAL : TEAL_LIGHT} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid-3">
        <section className="card" id="approvals">
          <div className="card-head">
            <h2>Pending approvals</h2>
            <Badge tone={pendingTotal ? 'amber' : 'green'}>{pendingTotal ? `${pendingTotal} open` : 'All clear'}</Badge>
          </div>
          {pendingTotal === 0 && <Empty>Nothing waiting for a decision.</Empty>}
          <ul className="list">
            {pendingRuns.map(([m, r]) => (
              <li key={m} className="list-row">
                <span className="list-icon">
                  <Icon name="wallet" size={16} />
                </span>
                <div className="list-main">
                  <strong>{monthLabel(m)} payroll</strong>
                  <span className="muted small">Prepared by {userName(r.preparedBy)}</span>
                </div>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => navigate('payroll', { month: m })}>
                  Review
                </button>
              </li>
            ))}
            {pendingLeave.map((l) => (
              <li key={l.id} className="list-row">
                <Avatar name={empName(l.empId)} size={30} />
                <div className="list-main">
                  <strong>{empName(l.empId)}</strong>
                  <span className="muted small">
                    {l.type} · {fmtShortDate(l.start)} – {fmtShortDate(l.end)} · {l.days}d
                    {l.submittedBy === user.id ? ' · you submitted' : ''}
                  </span>
                </div>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => navigate('leave', { focus: l.id })}>
                  Review
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Who’s away</h2>
            <button type="button" className="link-btn" onClick={() => navigate('leave')}>
              Leave calendar
            </button>
          </div>
          <h3 className="list-heading">Today</h3>
          {onLeave.length === 0 && <Empty>No one is on leave today.</Empty>}
          <ul className="list">
            {onLeave.map((l) => (
              <li key={l.id} className="list-row">
                <Avatar name={empName(l.empId)} size={30} />
                <div className="list-main">
                  <strong>{empName(l.empId)}</strong>
                  <span className="muted small">
                    {l.type} leave · back {fmtShortDate(nextWeekday(addDays(l.end, 1)))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <h3 className="list-heading">Next 30 days</h3>
          {upcoming.length === 0 && <Empty>No approved leave coming up.</Empty>}
          <ul className="list">
            {upcoming.map((l) => (
              <li key={l.id} className="list-row">
                <Avatar name={empName(l.empId)} size={30} />
                <div className="list-main">
                  <strong>{empName(l.empId)}</strong>
                  <span className="muted small">
                    {l.type} · {fmtShortDate(l.start)} – {fmtShortDate(l.end)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Statutory remittances</h2>
            <Badge>{run.status}</Badge>
          </div>
          <p className="muted small">
            {monthLabel(currentMonth)} payroll · due by {dueDate} (illustrative rates)
          </p>
          <ul className="remit">
            {remittances.map((r) => (
              <li key={r.label}>
                <div>
                  <strong>{r.label}</strong>
                  <span className="muted small">{r.note}</span>
                </div>
                <span className="num">{kes(r.amount)}</span>
              </li>
            ))}
            <li className="remit-total">
              <strong>Total to remit</strong>
              <span className="num">{kes(remitTotal)}</span>
            </li>
          </ul>
          <div className="stat-row">
            <div>
              <span className="muted small">Net pay to staff</span>
              <strong>{kes(current.totals.net)}</strong>
            </div>
            <div>
              <span className="muted small">Total employer cost</span>
              <strong>{kes(current.totals.employerCost)}</strong>
            </div>
          </div>
          <p className="muted small">Average gross pay: {kes(current.totals.gross / Math.max(1, headcount))} · {num(headcount)} payslips</p>
        </section>
      </div>
    </div>
  );
}
