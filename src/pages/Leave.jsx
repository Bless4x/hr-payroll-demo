import { useEffect, useMemo, useState } from 'react';
import { useStore, userName } from '../store.jsx';
import { LEAVE_TYPES, DEPARTMENTS } from '../data.js';
import { leaveBalance } from '../lib/leave.js';
import { todayISO, workingDays, addDays, nextWeekday } from '../lib/dates.js';
import { fmtDate, fmtDateTime, downloadCSV } from '../lib/format.js';
import { Avatar, Badge, Icon, Modal, PageHeader, Notice, Empty } from '../components/ui.jsx';

const STATUSES = ['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'];

function RequestForm({ initialEmp, onSubmitted }) {
  const { state, actions, user } = useStore();
  const today = todayISO();
  const year = Number(today.slice(0, 4));
  const firstDay = nextWeekday(addDays(today, 1));
  const [f, setF] = useState({ empId: initialEmp || state.employees[0].id, type: 'Annual', start: firstDay, end: firstDay, reason: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => {
    const v = e.target.value;
    setF((prev) => {
      const next = { ...prev, [k]: v };
      if (k === 'start' && next.end < v) next.end = v;
      return next;
    });
    setError('');
  };

  useEffect(() => {
    if (initialEmp) setF((p) => ({ ...p, empId: initialEmp }));
  }, [initialEmp]);

  const emp = state.employees.find((e) => e.id === f.empId);
  const allowedTypes = LEAVE_TYPES.filter(
    (t) => !(t.id === 'Maternity' && emp.gender !== 'F') && !(t.id === 'Paternity' && emp.gender !== 'M'),
  );
  useEffect(() => {
    if (!allowedTypes.some((t) => t.id === f.type)) setF((p) => ({ ...p, type: 'Annual' }));
  }, [f.empId]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = workingDays(f.start, f.end);
  const bal = leaveBalance(emp, state.leaves, f.type, Number(f.start.slice(0, 4)) || year);
  const after = bal.balance - bal.pending - days;
  const overlaps = state.leaves.some(
    (l) => l.empId === f.empId && ['Pending', 'Approved'].includes(l.status) && l.start <= f.end && l.end >= f.start,
  );

  const submit = (e) => {
    e.preventDefault();
    if (!f.start || !f.end) return setError('Choose start and end dates.');
    if (f.end < f.start) return setError('The end date must be on or after the start date.');
    if (days === 0) return setError('The selected dates contain no working days.');
    if (overlaps) return setError(`${emp.name} already has leave booked over these dates.`);
    if (after < 0) return setError(`Not enough ${f.type.toLowerCase()} leave: ${bal.balance - bal.pending} day(s) available.`);
    if (f.reason.trim().length < 3) return setError('Add a short reason.');
    actions.submitLeave(f);
    setF({ ...f, reason: '' });
    onSubmitted?.();
  };

  return (
    <form className="card form-card" onSubmit={submit} noValidate id="leave-form">
      <div className="card-head">
        <h2>Submit request</h2>
      </div>
      <div className="form-stack">
        <label className="field">
          <span>Employee</span>
          <select value={f.empId} onChange={set('empId')}>
            {[...state.employees]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.dept}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          <span>Leave type</span>
          <select value={f.type} onChange={set('type')}>
            {allowedTypes.map((t) => (
              <option key={t.id}>{t.id}</option>
            ))}
          </select>
        </label>
        <div className="form-2">
          <label className="field">
            <span>From</span>
            <input type="date" value={f.start} onChange={set('start')} required />
          </label>
          <label className="field">
            <span>To</span>
            <input type="date" value={f.end} min={f.start} onChange={set('end')} required />
          </label>
        </div>
        <label className="field">
          <span>Reason</span>
          <textarea rows={2} value={f.reason} onChange={set('reason')} placeholder="e.g. Family event in Machakos" />
        </label>
        <div className="calc-box">
          <div>
            <span className="muted small">Working days</span>
            <strong>{days}</strong>
          </div>
          <div>
            <span className="muted small">Available</span>
            <strong>{bal.balance - bal.pending}</strong>
          </div>
          <div>
            <span className="muted small">After request</span>
            <strong className={after < 0 ? 'text-red' : ''}>{after}</strong>
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block">
          <Icon name="send" size={16} /> Submit as {user.name.split(' ')[0]}
        </button>
        <p className="muted small">Weekends are excluded. Public holidays are not deducted in this demo.</p>
      </div>
    </form>
  );
}

export default function Leave({ params, navigate }) {
  const { state, user, empName, actions } = useStore();
  const [tab, setTab] = useState('requests');
  const [status, setStatus] = useState(params.focus ? 'Pending' : 'All');
  const [dept, setDept] = useState('All');
  const [rejecting, setRejecting] = useState(null);
  const [rejectNote, setRejectNote] = useState('');
  const year = Number(todayISO().slice(0, 4));

  useEffect(() => {
    if (params.new) document.getElementById('leave-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (params.focus) document.getElementById(`req-${params.focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [params.new, params.focus]);

  const counts = useMemo(() => {
    const c = { All: state.leaves.length };
    STATUSES.slice(1).forEach((s) => (c[s] = state.leaves.filter((l) => l.status === s).length));
    return c;
  }, [state.leaves]);

  const empById = Object.fromEntries(state.employees.map((e) => [e.id, e]));
  const requests = state.leaves
    .filter((l) => status === 'All' || l.status === status)
    .filter((l) => dept === 'All' || empById[l.empId]?.dept === dept)
    .sort((a, b) => (b.status === 'Pending' ? 1 : 0) - (a.status === 'Pending' ? 1 : 0) || b.submittedAt.localeCompare(a.submittedAt));

  const balances = state.employees
    .filter((e) => dept === 'All' || e.dept === dept)
    .map((e) => ({ e, annual: leaveBalance(e, state.leaves, 'Annual', year), sick: leaveBalance(e, state.leaves, 'Sick', year) }))
    .sort((a, b) => a.e.name.localeCompare(b.e.name));

  const exportBalances = () => {
    downloadCSV(`mto-leave-balances-${year}.csv`, [
      ['Employee', 'Department', 'Annual entitlement', 'Carried forward', 'Annual taken', 'Annual pending', 'Annual balance', 'Sick taken', 'Sick balance'],
      ...balances.map(({ e, annual, sick }) => [e.name, e.dept, annual.entitlement, annual.carry, annual.taken, annual.pending, annual.balance, sick.taken, sick.balance]),
    ]);
    actions.log('Leave', 'Exported leave balances', `${year}`, `${balances.length} employees`);
  };

  const confirmReject = () => {
    if (rejectNote.trim().length < 3) return;
    actions.decideLeave(rejecting.id, 'Rejected', rejectNote.trim());
    setRejecting(null);
    setRejectNote('');
  };

  return (
    <div className="page">
      <PageHeader title="Leave" subtitle="Requests follow a maker-checker flow: whoever submits a request cannot approve it." />

      <Notice icon="shield">
        You are acting as <strong>{user.name}</strong> ({user.role}). Requests you submitted show as <em>awaiting another approver</em>.
        Use the <strong>Acting as</strong> switch at the top to approve them as a different user.
      </Notice>

      <div className="grid-leave">
        <div className="card">
          <div className="tabs" role="tablist" aria-label="Leave views">
            <button type="button" role="tab" aria-selected={tab === 'requests'} className={`tab ${tab === 'requests' ? 'active' : ''}`} onClick={() => setTab('requests')}>
              Requests
            </button>
            <button type="button" role="tab" aria-selected={tab === 'balances'} className={`tab ${tab === 'balances' ? 'active' : ''}`} onClick={() => setTab('balances')}>
              Balances {year}
            </button>
            <label className="field-inline-select tabs-filter">
              <span>Department</span>
              <select value={dept} onChange={(e) => setDept(e.target.value)}>
                <option>All</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
          </div>

          {tab === 'requests' && (
            <>
              <div className="chips" role="group" aria-label="Filter by status">
                {STATUSES.map((s) => (
                  <button key={s} type="button" className={`chip ${status === s ? 'active' : ''}`} aria-pressed={status === s} onClick={() => setStatus(s)}>
                    {s} <span className="chip-count">{counts[s]}</span>
                  </button>
                ))}
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Request</th>
                      <th>Type</th>
                      <th>Dates</th>
                      <th className="num">Days</th>
                      <th>Submitted by</th>
                      <th>Status</th>
                      <th className="num">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((l) => {
                      const own = l.submittedBy === user.id;
                      return (
                        <tr key={l.id} id={`req-${l.id}`} className={params.focus === l.id ? 'row-focus' : ''}>
                          <td>
                            <div className="person">
                              <Avatar name={empName(l.empId)} size={30} />
                              <div>
                                <strong>{empName(l.empId)}</strong>
                                <span className="muted small">
                                  {l.id} · {l.reason}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>{l.type}</td>
                          <td className="nowrap">
                            {fmtDate(l.start)}
                            <br />
                            <span className="muted small">to {fmtDate(l.end)}</span>
                          </td>
                          <td className="num">{l.days}</td>
                          <td className="nowrap">
                            {userName(l.submittedBy)}
                            <br />
                            <span className="muted small">{fmtDateTime(l.submittedAt)}</span>
                          </td>
                          <td>
                            <Badge>{l.status}</Badge>
                            {l.decidedBy && l.status !== 'Cancelled' && (
                              <span className="muted small block">by {userName(l.decidedBy)}</span>
                            )}
                            {l.note && <span className="muted small block note">“{l.note}”</span>}
                          </td>
                          <td className="num">
                            {l.status === 'Pending' &&
                              (own ? (
                                <div className="act-col">
                                  <span className="muted small">Awaiting another approver</span>
                                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => actions.cancelLeave(l.id)}>
                                    Withdraw
                                  </button>
                                </div>
                              ) : (
                                <div className="btn-row nowrap">
                                  <button type="button" className="btn btn-sm btn-success" onClick={() => actions.decideLeave(l.id, 'Approved')}>
                                    <Icon name="check" size={14} /> Approve
                                  </button>
                                  <button type="button" className="btn btn-sm btn-danger-ghost" onClick={() => setRejecting(l)}>
                                    Reject
                                  </button>
                                </div>
                              ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {requests.length === 0 && <Empty>No {status === 'All' ? '' : status.toLowerCase()} requests.</Empty>}
              </div>
            </>
          )}

          {tab === 'balances' && (
            <>
              <div className="toolbar toolbar-end">
                <button type="button" className="btn btn-ghost btn-sm" onClick={exportBalances}>
                  <Icon name="download" size={14} /> Export CSV
                </button>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th className="num">Entitled</th>
                      <th className="num">Carried fwd</th>
                      <th className="num">Taken</th>
                      <th className="num">Pending</th>
                      <th>Annual balance</th>
                      <th className="num">Sick left</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {balances.map(({ e, annual, sick }) => {
                      const total = annual.entitlement + annual.carry;
                      const pct = Math.max(0, Math.min(100, (annual.balance / total) * 100));
                      return (
                        <tr key={e.id}>
                          <td>
                            <strong>{e.name}</strong>
                            <span className="muted small block">{e.dept}</span>
                          </td>
                          <td className="num">{annual.entitlement}</td>
                          <td className="num">{annual.carry}</td>
                          <td className="num">{annual.taken}</td>
                          <td className="num">{annual.pending || '—'}</td>
                          <td>
                            <div className="meter-row">
                              <div className="meter" aria-hidden="true">
                                <span style={{ width: `${pct}%` }} className={pct < 25 ? 'low' : ''} />
                              </div>
                              <strong>{annual.balance}</strong>
                            </div>
                          </td>
                          <td className="num">{sick.balance}</td>
                          <td className="num">
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('leave', { new: '1', emp: e.id })}>
                              Book
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <RequestForm initialEmp={params.emp} onSubmitted={() => setStatus('Pending')} />
      </div>

      {rejecting && (
        <Modal
          title={`Reject ${rejecting.id}?`}
          onClose={() => setRejecting(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setRejecting(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmReject} disabled={rejectNote.trim().length < 3}>
                Reject request
              </button>
            </>
          }
        >
          <p>
            {empName(rejecting.empId)} · {rejecting.type} leave, {fmtDate(rejecting.start)} to {fmtDate(rejecting.end)} ({rejecting.days} days).
          </p>
          <label className="field">
            <span>Reason for rejection (shared with the employee)</span>
            <textarea rows={3} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="e.g. Clashes with stock take week" />
          </label>
        </Modal>
      )}
    </div>
  );
}
