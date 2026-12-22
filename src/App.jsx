import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './store.jsx';
import { COMPANY } from './data.js';
import { Icon, Toasts, Modal } from './components/ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Employees from './pages/Employees.jsx';
import Leave from './pages/Leave.jsx';
import Payroll from './pages/Payroll.jsx';
import Payslip from './pages/Payslip.jsx';
import Audit from './pages/Audit.jsx';

const PORTFOLIO = 'https://blessedmasai.inkristdesigns.tech';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'employees', label: 'Employees', icon: 'users' },
  { id: 'leave', label: 'Leave', icon: 'calendar' },
  { id: 'payroll', label: 'Payroll run', icon: 'wallet' },
  { id: 'payslip', label: 'Payslips', icon: 'file' },
  { id: 'audit', label: 'Audit trail', icon: 'history' },
];

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const page = NAV.some((n) => n.id === path) ? path : 'dashboard';
  return { page, params: Object.fromEntries(new URLSearchParams(query)) };
}

function useHashRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const navigate = useCallback((page, params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    window.location.hash = `/${page}${q ? `?${q}` : ''}`;
  }, []);
  return [route, navigate];
}

export default function App() {
  const { state, user, users, actions } = useStore();
  const [route, navigate] = useHashRoute();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const mainRef = useRef(null);

  const pendingCount =
    state.leaves.filter((l) => l.status === 'Pending').length +
    Object.values(state.runs).filter((r) => r.status === 'Pending approval').length;

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
    const label = NAV.find((n) => n.id === route.page)?.label;
    document.title = `${label} · Mto Logistics HR & Payroll (Demo)`;
  }, [route.page]);

  const go = (page, params) => navigate(page, params);
  const pageProps = { params: route.params, navigate: go };
  const pages = {
    dashboard: <Dashboard {...pageProps} />,
    employees: <Employees {...pageProps} />,
    leave: <Leave {...pageProps} />,
    payroll: <Payroll {...pageProps} />,
    payslip: <Payslip {...pageProps} />,
    audit: <Audit {...pageProps} />,
  };

  return (
    <div className="app">
      <button type="button" className="skip-link" onClick={() => mainRef.current?.focus()}>
        Skip to content
      </button>

      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>
            <strong>{COMPANY.name}</strong>
            <small>HR &amp; Payroll</small>
          </span>
          <button type="button" className="icon-btn sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <Icon name="x" />
          </button>
        </div>
        <nav>
          <ul>
            {NAV.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={`nav-item ${route.page === n.id ? 'active' : ''}`}
                  aria-current={route.page === n.id ? 'page' : undefined}
                  onClick={() => go(n.id)}
                >
                  <Icon name={n.icon} />
                  <span>{n.label}</span>
                  {n.id === 'leave' && state.leaves.some((l) => l.status === 'Pending') && (
                    <span className="nav-count">{state.leaves.filter((l) => l.status === 'Pending').length}</span>
                  )}
                  {n.id === 'audit' && <span className="nav-count nav-count-soft">{state.audit.length}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={() => setConfirmReset(true)}>
            <Icon name="refresh" size={16} /> Reset demo data
          </button>
          <p>
            Demo with sample data
            <br />
            Built by{' '}
            <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer">
              Blessed Masai
            </a>
          </p>
        </div>
      </aside>
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main-col">
        <div className="demo-banner">
          Demo with sample data · Built by{' '}
          <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer">
            Blessed Masai
          </a>
        </div>
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
            <Icon name="menu" />
          </button>
          <div className="topbar-title">{NAV.find((n) => n.id === route.page)?.label}</div>
          {pendingCount > 0 && (
            <button type="button" className="pending-pill" onClick={() => go('dashboard')} title="Pending approvals">
              <span className="dot" /> {pendingCount} pending
            </button>
          )}
          <label className="user-switch">
            <span className="user-switch-label">Acting as</span>
            <select value={user.id} onChange={(e) => actions.switchUser(e.target.value)} aria-label="Acting as user">
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.role}
                </option>
              ))}
            </select>
          </label>
        </header>
        <main id="main" ref={mainRef} tabIndex={-1}>
          {pages[route.page]}
        </main>
        <footer className="site-foot">
          <span>
            {COMPANY.name} is a fictional company. All names, figures and IDs are made-up sample data.
          </span>
          <span>
            Demo with sample data · Built by{' '}
            <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer">
              Blessed Masai
            </a>
          </span>
        </footer>
      </div>

      {confirmReset && (
        <Modal
          title="Reset demo data?"
          onClose={() => setConfirmReset(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
                Keep my changes
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  actions.resetDemo();
                  setConfirmReset(false);
                  go('dashboard');
                }}
              >
                Reset
              </button>
            </>
          }
        >
          <p>
            This restores the original sample employees, leave requests and payroll runs, and clears the audit trail.
            Changes are only stored in this browser.
          </p>
        </Modal>
      )}
      <Toasts />
    </div>
  );
}
