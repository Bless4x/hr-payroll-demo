import { useMemo, useState } from 'react';
import { useStore, userName } from '../store.jsx';
import { fmtDateTime, downloadCSV } from '../lib/format.js';
import { Avatar, Badge, Icon, PageHeader, Empty } from '../components/ui.jsx';

const CATS = ['All', 'Leave', 'Payroll', 'Employees', 'Payslip', 'System'];
const CAT_TONE = { Leave: 'amber', Payroll: 'teal', Employees: 'blue', Payslip: 'violet', System: 'grey' };

export default function Audit() {
  const { state, users, actions } = useStore();
  const [cat, setCat] = useState('All');
  const [who, setWho] = useState('All');
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return state.audit
      .filter((a) => cat === 'All' || a.category === cat)
      .filter((a) => who === 'All' || a.userId === who)
      .filter((a) => !needle || `${a.action} ${a.target} ${a.details}`.toLowerCase().includes(needle));
  }, [state.audit, cat, who, q]);

  const exportCsv = () => {
    downloadCSV('mto-audit-trail.csv', [
      ['#', 'Timestamp', 'User', 'Category', 'Action', 'Target', 'Details'],
      ...rows.map((a) => [a.id, a.ts, userName(a.userId), a.category, a.action, a.target, a.details]),
    ]);
    actions.log('System', 'Exported audit trail', 'mto-audit-trail.csv', `${rows.length} entries`);
  };

  return (
    <div className="page">
      <PageHeader
        title="Audit trail"
        subtitle="Every action taken in this session: who did it, what changed and when. Entries cannot be edited or deleted."
        actions={
          <button type="button" className="btn btn-ghost" onClick={exportCsv}>
            <Icon name="download" size={16} /> Export CSV
          </button>
        }
      />
      <div className="card">
        <div className="toolbar">
          <label className="search">
            <Icon name="search" size={16} />
            <span className="sr-only">Search the audit trail</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search actions, people, months" />
          </label>
          <label className="field-inline-select">
            <span>Category</span>
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              {CATS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field-inline-select">
            <span>User</span>
            <select value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="All">All</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <span className="muted small toolbar-count">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}</span>
        </div>
        <ol className="timeline">
          {rows.map((a) => (
            <li key={a.id}>
              <Avatar name={userName(a.userId)} size={32} />
              <div className="tl-body">
                <div className="tl-top">
                  <strong>{a.action}</strong>
                  <Badge tone={CAT_TONE[a.category]}>{a.category}</Badge>
                </div>
                <div>{a.target}</div>
                {a.details && <div className="muted small">{a.details}</div>}
                <div className="muted small tl-meta">
                  #{a.id} · {userName(a.userId)} · <time dateTime={a.ts}>{fmtDateTime(a.ts)}</time>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {rows.length === 0 && <Empty>No entries match. Try approving a leave request or running payroll.</Empty>}
      </div>
    </div>
  );
}
