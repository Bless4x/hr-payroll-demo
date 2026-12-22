import { useMemo, useState } from 'react';
import { useStore, userName } from '../store.jsx';
import { DEPARTMENTS } from '../data.js';
import { runPayroll, RATES, PAYE_BANDS } from '../lib/payroll.js';
import { kes, num, monthLabel, fmtDateTime, downloadCSV } from '../lib/format.js';
import { Badge, Icon, Kpi, Modal, PageHeader, Notice } from '../components/ui.jsx';

const pct = (r) => `${Number((r * 100).toFixed(2))}%`;

export default function Payroll({ params, navigate }) {
  const { state, months, currentMonth, getRun, user, actions } = useStore();
  const month = months.includes(params.month) ? params.month : currentMonth;
  const [dept, setDept] = useState('All');
  const [showRates, setShowRates] = useState(false);
  const [returning, setReturning] = useState(false);
  const [returnNote, setReturnNote] = useState('');

  const result = useMemo(() => runPayroll(state.employees, month), [state.employees, month]);
  const run = getRun(month);
  const rows = result.rows.filter((r) => dept === 'All' || r.emp.dept === dept);
  const t = result.totals;
  const shown = rows.reduce(
    (acc, { slip }) => {
      ['basic', 'allowances', 'gross', 'nssf', 'shif', 'ahl', 'taxable', 'paye', 'net'].forEach((k) => (acc[k] += slip[k]));
      return acc;
    },
    { basic: 0, allowances: 0, gross: 0, nssf: 0, shif: 0, ahl: 0, taxable: 0, paye: 0, net: 0 },
  );
  const isPreparer = run.preparedBy === user.id;

  const setMonth = (m) => navigate('payroll', { month: m });

  const exportCsv = () => {
    const file = `mto-payroll-${month}.csv`;
    downloadCSV(file, [
      ['Employee no', 'Name', 'Department', 'Basic', 'Allowances & overtime', 'Gross', 'NSSF', 'SHIF', 'Housing levy', 'Taxable pay', 'PAYE', 'Net pay', 'Paid via'],
      ...rows.map(({ emp, slip }) => [emp.empNo, emp.name, emp.dept, slip.basic, slip.allowances, slip.gross, slip.nssf, slip.shif, slip.ahl, slip.taxable, slip.paye, slip.net, emp.payment.method]),
      ['', 'TOTAL', '', shown.basic, shown.allowances, shown.gross, shown.nssf, shown.shif, shown.ahl, shown.taxable, shown.paye, shown.net, ''],
    ]);
    actions.log('Payroll', 'Exported payroll register', monthLabel(month), file);
  };

  const exportBank = () => {
    const file = `mto-payment-file-${month}.csv`;
    downloadCSV(file, [
      ['Employee no', 'Name', 'Method', 'Account', 'Amount (KES)', 'Reference'],
      ...result.rows.map(({ emp, slip }) => [emp.empNo, emp.name, emp.payment.method, emp.payment.detail, slip.net.toFixed(2), `SAL ${month}`]),
    ]);
    actions.log('Payroll', 'Generated payment file', monthLabel(month), `${result.rows.length} payments · ${kes(t.net)}`);
  };

  return (
    <div className="page">
      <PageHeader
        title="Payroll run"
        subtitle="Compute payslips for every active employee, then send the run for approval by a second user."
        actions={
          <>
            <label className="field-inline-select">
              <span>Month</span>
              <select value={month} onChange={(e) => setMonth(e.target.value)}>
                {[...months].reverse().map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)} · {getRun(m).status}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>
              <Icon name="download" size={16} /> Register CSV
            </button>
          </>
        }
      />

      <Notice tone="warn" icon="alert">
        <strong>Illustrative rates only.</strong> PAYE uses the 2024 KRA monthly bands with KES 2,400 personal relief; SHIF 2.75%, NSSF 6% of pensionable
        pay capped at KES 72,000, Housing Levy 1.5%. Check these against current KRA, SHA and NSSF rules before relying on them.{' '}
        <button type="button" className="link-btn" onClick={() => setShowRates(true)}>
          See how it is calculated
        </button>
      </Notice>

      <section className={`card run-card run-${run.status.replace(/\s/g, '-').toLowerCase()}`}>
        <div className="run-head">
          <div>
            <span className="muted small">Payroll period</span>
            <h2>{monthLabel(month)}</h2>
          </div>
          <Badge>{run.status}</Badge>
        </div>
        <ol className="steps" aria-label="Approval progress">
          <li className="done">
            <span className="step-dot">1</span>
            <div>
              <strong>Computed</strong>
              <span className="muted small">{t.headcount} payslips</span>
            </div>
          </li>
          <li className={run.status !== 'Draft' ? 'done' : 'current'}>
            <span className="step-dot">2</span>
            <div>
              <strong>Submitted</strong>
              <span className="muted small">
                {run.preparedBy ? `${userName(run.preparedBy)}${run.preparedAt ? ` · ${fmtDateTime(run.preparedAt)}` : ''}` : 'Waiting for a preparer'}
              </span>
            </div>
          </li>
          <li className={run.status === 'Approved' ? 'done' : run.status === 'Pending approval' ? 'current' : ''}>
            <span className="step-dot">3</span>
            <div>
              <strong>Approved &amp; locked</strong>
              <span className="muted small">
                {run.approvedBy ? `${userName(run.approvedBy)}${run.approvedAt ? ` · ${fmtDateTime(run.approvedAt)}` : ''}` : 'Needs a different user'}
              </span>
            </div>
          </li>
        </ol>
        {run.returnNote && run.status === 'Draft' && <p className="muted small">Returned with note: “{run.returnNote}”</p>}
        <div className="btn-row run-actions">
          {run.status === 'Draft' && (
            <button type="button" className="btn btn-primary" onClick={() => actions.submitRun(month, t)}>
              <Icon name="send" size={16} /> Submit for approval
            </button>
          )}
          {run.status === 'Pending approval' &&
            (isPreparer ? (
              <span className="muted small">
                You prepared this run. Switch <strong>Acting as</strong> to another user to approve it.
              </span>
            ) : (
              <>
                <button type="button" className="btn btn-success" onClick={() => actions.approveRun(month, t)}>
                  <Icon name="check" size={16} /> Approve &amp; lock
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setReturning(true)}>
                  Return to draft
                </button>
              </>
            ))}
          {run.status === 'Approved' && (
            <>
              <span className="locked">
                <Icon name="lock" size={14} /> Locked
              </span>
              <button type="button" className="btn btn-ghost" onClick={exportBank}>
                <Icon name="download" size={16} /> Bank &amp; M-Pesa payment file
              </button>
            </>
          )}
        </div>
      </section>

      <div className="kpi-grid">
        <Kpi label="Gross pay" value={kes(t.gross)} sub={`${t.headcount} employees`} icon="wallet" />
        <Kpi label="Statutory deductions" value={kes(t.deductions)} sub={`PAYE ${kes(t.paye)}`} icon="shield" tone="amber" />
        <Kpi label="Net pay" value={kes(t.net)} sub="To bank and M-Pesa" icon="check" tone="green" />
        <Kpi label="Total employer cost" value={kes(t.employerCost)} sub="Gross + employer NSSF & Housing Levy" icon="users" tone="blue" />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Payroll summary</h2>
          <label className="field-inline-select">
            <span>Department</span>
            <select value={dept} onChange={(e) => setDept(e.target.value)}>
              <option>All</option>
              {DEPARTMENTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-wrap">
          <table className="table table-dense">
            <thead>
              <tr>
                <th className="sticky-col">Employee</th>
                <th className="num">Basic</th>
                <th className="num">Allow. &amp; OT</th>
                <th className="num">Gross</th>
                <th className="num">NSSF</th>
                <th className="num">SHIF</th>
                <th className="num">Housing levy</th>
                <th className="num">Taxable</th>
                <th className="num">PAYE</th>
                <th className="num">Net pay</th>
                <th>
                  <span className="sr-only">Payslip</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ emp, slip }) => (
                <tr key={emp.id}>
                  <td className="sticky-col">
                    <strong>{emp.name}</strong>
                    <span className="muted small block">
                      {emp.empNo} · {emp.dept}
                    </span>
                  </td>
                  <td className="num">{num(slip.basic)}</td>
                  <td className="num">
                    {num(slip.allowances)}
                    {slip.overtime > 0 && <span className="muted small block">incl. OT {num(slip.overtime)}</span>}
                  </td>
                  <td className="num strong">{num(slip.gross)}</td>
                  <td className="num">{num(slip.nssf, 2)}</td>
                  <td className="num">{num(slip.shif, 2)}</td>
                  <td className="num">{num(slip.ahl, 2)}</td>
                  <td className="num">{num(slip.taxable, 2)}</td>
                  <td className="num">{num(slip.paye, 2)}</td>
                  <td className="num strong accent">{num(slip.net, 2)}</td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('payslip', { emp: emp.id, month })} aria-label={`Payslip for ${emp.name}`}>
                      Payslip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="sticky-col">Totals ({rows.length})</td>
                <td className="num">{num(shown.basic)}</td>
                <td className="num">{num(shown.allowances)}</td>
                <td className="num">{num(shown.gross)}</td>
                <td className="num">{num(shown.nssf, 2)}</td>
                <td className="num">{num(shown.shif, 2)}</td>
                <td className="num">{num(shown.ahl, 2)}</td>
                <td className="num">{num(shown.taxable, 2)}</td>
                <td className="num">{num(shown.paye, 2)}</td>
                <td className="num">{num(shown.net, 2)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="muted small table-note">All amounts in KES. Employer also contributes NSSF of {kes(t.employerNssf, 2)} and Housing Levy of {kes(t.employerAhl, 2)} this month.</p>
      </section>

      {showRates && (
        <Modal title="How each payslip is calculated" onClose={() => setShowRates(false)} wide>
          <Notice tone="warn" icon="alert">
            These are illustrative rates for a demo. Always confirm current rules with KRA, the Social Health Authority and NSSF.
          </Notice>
          <ol className="calc-steps">
            <li>
              <strong>Gross pay</strong> = basic + house allowance + transport allowance + overtime.
            </li>
            <li>
              <strong>NSSF</strong> = {pct(RATES.nssfRate)} of pensionable pay, capped at {kes(RATES.nssfCap)} (max {kes(RATES.nssfCap * RATES.nssfRate)}). The employer matches it.
            </li>
            <li>
              <strong>SHIF</strong> = {pct(RATES.shif)} of gross pay.
            </li>
            <li>
              <strong>Affordable Housing Levy</strong> = {pct(RATES.ahl)} of gross pay. The employer matches it.
            </li>
            <li>
              <strong>Taxable pay</strong> = gross − NSSF − SHIF − Housing Levy.
            </li>
            <li>
              <strong>PAYE</strong> = tax on taxable pay using the bands below, minus personal relief of {kes(RATES.personalRelief)} (never below zero).
            </li>
            <li>
              <strong>Net pay</strong> = gross − PAYE − NSSF − SHIF − Housing Levy.
            </li>
          </ol>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Monthly taxable pay band</th>
                  <th className="num">Rate</th>
                </tr>
              </thead>
              <tbody>
                {PAYE_BANDS.map((b) => (
                  <tr key={b.label}>
                    <td>{b.label}</td>
                    <td className="num">{pct(b.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {returning && (
        <Modal
          title={`Return ${monthLabel(month)} to draft?`}
          onClose={() => setReturning(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setReturning(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={returnNote.trim().length < 3}
                onClick={() => {
                  actions.returnRun(month, returnNote.trim());
                  setReturning(false);
                  setReturnNote('');
                }}
              >
                Return to draft
              </button>
            </>
          }
        >
          <label className="field">
            <span>What needs fixing?</span>
            <textarea rows={3} value={returnNote} onChange={(e) => setReturnNote(e.target.value)} placeholder="e.g. Confirm overtime hours for the Mombasa drivers" />
          </label>
        </Modal>
      )}
    </div>
  );
}
