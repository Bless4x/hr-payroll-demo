import { useEffect } from 'react';
import { useStore, userName } from '../store.jsx';
import { COMPANY } from '../data.js';
import { computePayslip, isActiveIn } from '../lib/payroll.js';
import { endOfMonthISO } from '../lib/dates.js';
import { kes, num, monthLabel, fmtDate } from '../lib/format.js';
import { Badge, Icon, PageHeader, Notice } from '../components/ui.jsx';

export default function Payslip({ params, navigate }) {
  const { state, months, currentMonth, getRun, actions } = useStore();
  const employees = [...state.employees].sort((a, b) => a.name.localeCompare(b.name));
  const emp = state.employees.find((e) => e.id === params.emp) || employees[0];
  const validMonths = months.filter((m) => isActiveIn(emp, m));
  const month = validMonths.includes(params.month) ? params.month : validMonths.includes(currentMonth) ? currentMonth : validMonths[validMonths.length - 1];

  useEffect(() => {
    if (month) document.title = `Payslip · ${emp.name} · ${monthLabel(month)}`;
  }, [emp.name, month]);

  if (!month) {
    return (
      <div className="page">
        <PageHeader title="Payslips" />
        <Notice>{emp.name} has no payroll months yet.</Notice>
      </div>
    );
  }

  const slip = computePayslip(emp, month);
  const run = getRun(month);
  const year = month.slice(0, 4);
  const ytd = months
    .filter((m) => m.startsWith(year) && m <= month && isActiveIn(emp, m))
    .map((m) => computePayslip(emp, m))
    .reduce((a, s) => ({ gross: a.gross + s.gross, paye: a.paye + s.paye, nssf: a.nssf + s.nssf, net: a.net + s.net }), { gross: 0, paye: 0, nssf: 0, net: 0 });

  const idx = employees.findIndex((e) => e.id === emp.id);
  const go = (e, m = month) => navigate('payslip', { emp: e.id, month: isActiveIn(e, m) ? m : undefined });

  const print = () => {
    actions.log('Payslip', 'Printed payslip', `${emp.name} (${emp.empNo})`, monthLabel(month));
    setTimeout(() => window.print(), 50);
  };

  const deductions = [
    { label: 'PAYE (income tax)', amount: slip.paye },
    { label: 'NSSF (Tier I + II)', amount: slip.nssf },
    { label: 'SHIF', amount: slip.shif },
    { label: 'Affordable Housing Levy', amount: slip.ahl },
  ];

  return (
    <div className="page">
      <div className="no-print">
        <PageHeader
          title="Payslips"
          subtitle="Choose an employee and month, then print or save as PDF."
          actions={
            <button type="button" className="btn btn-primary" onClick={print}>
              <Icon name="printer" size={16} /> Print / save PDF
            </button>
          }
        />
        <div className="card toolbar payslip-controls">
          <button type="button" className="icon-btn" onClick={() => go(employees[(idx - 1 + employees.length) % employees.length])} aria-label="Previous employee">
            <Icon name="chevronLeft" />
          </button>
          <label className="field-inline-select grow">
            <span>Employee</span>
            <select value={emp.id} onChange={(e) => go(state.employees.find((x) => x.id === e.target.value))}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.empNo}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="icon-btn" onClick={() => go(employees[(idx + 1) % employees.length])} aria-label="Next employee">
            <Icon name="chevronRight" />
          </button>
          <label className="field-inline-select">
            <span>Month</span>
            <select value={month} onChange={(e) => navigate('payslip', { emp: emp.id, month: e.target.value })}>
              {[...validMonths].reverse().map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
          </label>
          <Badge>{run.status}</Badge>
        </div>
      </div>

      <article className={`payslip ${run.status !== 'Approved' ? 'is-draft' : ''}`} aria-label={`Payslip for ${emp.name}, ${monthLabel(month)}`}>
        {run.status !== 'Approved' && (
          <div className="watermark" aria-hidden="true">
            DRAFT
          </div>
        )}
        <header className="ps-head">
          <div className="ps-brand">
            <span className="brand-mark" aria-hidden="true">
              M
            </span>
            <div>
              <strong>{COMPANY.name}</strong>
              <span>{COMPANY.address}</span>
              <span>PIN {COMPANY.pin}</span>
            </div>
          </div>
          <div className="ps-title">
            <h2>Payslip</h2>
            <span>{monthLabel(month)}</span>
            <span>Pay date: {fmtDate(endOfMonthISO(month))}</span>
          </div>
        </header>

        <section className="ps-emp">
          <div>
            <span>Employee</span>
            <strong>{emp.name}</strong>
          </div>
          <div>
            <span>Employee no.</span>
            <strong>{emp.empNo}</strong>
          </div>
          <div>
            <span>Department</span>
            <strong>{emp.dept}</strong>
          </div>
          <div>
            <span>Job title</span>
            <strong>{emp.role}</strong>
          </div>
          <div>
            <span>KRA PIN</span>
            <strong>{emp.kraPin}</strong>
          </div>
          <div>
            <span>NSSF no.</span>
            <strong>{emp.nssfNo}</strong>
          </div>
          <div>
            <span>Date joined</span>
            <strong>{fmtDate(emp.startDate)}</strong>
          </div>
          <div>
            <span>Paid via</span>
            <strong>
              {emp.payment.method} · {emp.payment.detail}
            </strong>
          </div>
        </section>

        <div className="ps-cols">
          <section>
            <h3>Earnings</h3>
            <table className="ps-table">
              <tbody>
                {slip.earnings.map((e) => (
                  <tr key={e.label}>
                    <td>{e.label}</td>
                    <td className="num">{num(e.amount, 2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Gross pay</td>
                  <td className="num">{num(slip.gross, 2)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
          <section>
            <h3>Deductions</h3>
            <table className="ps-table">
              <tbody>
                {deductions.map((d) => (
                  <tr key={d.label}>
                    <td>{d.label}</td>
                    <td className="num">{num(d.amount, 2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total deductions</td>
                  <td className="num">{num(slip.deductions, 2)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
        </div>

        <div className="ps-net">
          <span>Net pay</span>
          <strong>{kes(slip.net, 2)}</strong>
        </div>

        <div className="ps-cols ps-small">
          <section>
            <h3>Tax computation</h3>
            <table className="ps-table">
              <tbody>
                <tr>
                  <td>Gross pay</td>
                  <td className="num">{num(slip.gross, 2)}</td>
                </tr>
                <tr>
                  <td>Less NSSF, SHIF &amp; Housing Levy</td>
                  <td className="num">({num(slip.nssf + slip.shif + slip.ahl, 2)})</td>
                </tr>
                <tr>
                  <td>Taxable pay</td>
                  <td className="num">{num(slip.taxable, 2)}</td>
                </tr>
                <tr>
                  <td>Tax charged</td>
                  <td className="num">{num(slip.taxBeforeRelief, 2)}</td>
                </tr>
                <tr>
                  <td>Less personal relief</td>
                  <td className="num">({num(slip.relief, 2)})</td>
                </tr>
                <tr className="strong">
                  <td>PAYE</td>
                  <td className="num">{num(slip.paye, 2)}</td>
                </tr>
              </tbody>
            </table>
          </section>
          <section>
            <h3>Year to date · {year}</h3>
            <table className="ps-table">
              <tbody>
                <tr>
                  <td>Gross pay</td>
                  <td className="num">{num(ytd.gross, 2)}</td>
                </tr>
                <tr>
                  <td>PAYE</td>
                  <td className="num">{num(ytd.paye, 2)}</td>
                </tr>
                <tr>
                  <td>NSSF</td>
                  <td className="num">{num(ytd.nssf, 2)}</td>
                </tr>
                <tr>
                  <td>Net pay</td>
                  <td className="num">{num(ytd.net, 2)}</td>
                </tr>
              </tbody>
            </table>
            <h3>Employer contributions</h3>
            <table className="ps-table">
              <tbody>
                <tr>
                  <td>NSSF (employer)</td>
                  <td className="num">{num(slip.employerNssf, 2)}</td>
                </tr>
                <tr>
                  <td>Housing Levy (employer)</td>
                  <td className="num">{num(slip.employerAhl, 2)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        <footer className="ps-foot">
          <p>
            {run.status === 'Approved'
              ? `Payroll approved by ${userName(run.approvedBy)}.`
              : `Draft: the ${monthLabel(month)} payroll has not been approved yet.`}{' '}
            Statutory rates are illustrative and should be checked against current KRA rules.
          </p>
          <p>Demo with sample data · {COMPANY.name} is a fictional company · Built by Blessed Masai</p>
        </footer>
      </article>
    </div>
  );
}
