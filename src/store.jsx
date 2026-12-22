import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildSeed, USERS } from './data.js';
import { currentMonthKey, lastMonths, workingDays } from './lib/dates.js';
import { kes, monthLabel } from './lib/format.js';

const KEY = 'mto-hr-payroll-demo-v1';
const StoreContext = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      // Sample dates are relative to today, so a save from an earlier month is reseeded.
      if (s && s.version === 1 && Array.isArray(s.employees) && s.seededMonth === currentMonthKey()) return s;
    }
  } catch {
    /* ignore corrupt storage */
  }
  return buildSeed();
}

const userName = (id) => USERS.find((u) => u.id === id)?.name ?? 'Unknown user';

function withLog(s, { category, action, target, details }) {
  return {
    ...s,
    seq: s.seq + 1,
    audit: [
      { id: s.seq, ts: new Date().toISOString(), userId: s.userId, category, action, target, details: details || '' },
      ...s.audit,
    ],
  };
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage may be unavailable (private mode) */
    }
  }, [state]);

  const toast = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const user = USERS.find((u) => u.id === state.userId) || USERS[0];
  const months = useMemo(() => lastMonths(12), []);
  const empName = (id) => state.employees.find((e) => e.id === id)?.name ?? id;
  const getRun = (m) => state.runs[m] || { status: 'Draft', preparedBy: null, approvedBy: null };

  const actions = {
    switchUser(id) {
      if (id === state.userId) return;
      setState((s) =>
        withLog(
          { ...s, userId: id },
          { category: 'System', action: 'Switched user', target: userName(id), details: `From ${userName(s.userId)}` },
        ),
      );
      toast(`Now acting as ${userName(id)}`, 'info');
    },

    log(category, action, target, details) {
      setState((s) => withLog(s, { category, action, target, details }));
    },

    addEmployee(data) {
      const n = state.employees.length + 1;
      const id = `E${String(n).padStart(3, '0')}`;
      const emp = {
        id,
        empNo: `MTO-${100 + n}`,
        name: data.name.trim(),
        gender: data.gender,
        dept: data.dept,
        role: data.role.trim(),
        location: data.location,
        startDate: data.startDate,
        email: data.email.trim() || `${data.name.trim().toLowerCase().replace(/\s+/g, '.')}@mtologistics.example`,
        phone: data.phone.trim() || '—',
        kraPin: data.kraPin.trim().toUpperCase() || '—',
        nssfNo: '—',
        payment:
          data.paymentMethod === 'M-Pesa'
            ? { method: 'M-Pesa', detail: data.phone.trim() || 'Registered number' }
            : { method: 'Bank', detail: 'Details pending' },
        overtimeEligible: data.overtimeEligible,
        annualCarry: 0,
        annualPriorTaken: 0,
        sickPriorTaken: 0,
        payHistory: [{ effective: '2000-01', basic: data.basic, house: data.house, transport: data.transport }],
      };
      setState((s) =>
        withLog(
          { ...s, employees: [...s.employees, emp] },
          {
            category: 'Employees',
            action: 'Added employee',
            target: `${emp.name} (${emp.empNo})`,
            details: `${emp.role}, ${emp.dept} · basic ${kes(emp.payHistory[0].basic)} · starts ${emp.startDate}`,
          },
        ),
      );
      toast(`${emp.name} added to the payroll`);
      return emp;
    },

    updatePay(empId, effective, pay) {
      const run = getRun(effective);
      if (run.status !== 'Draft') {
        toast(
          `Payroll for ${monthLabel(effective)} is ${run.status === 'Approved' ? 'approved and locked' : 'awaiting approval. Return it to draft first'}`,
          'error',
        );
        return false;
      }
      const emp = state.employees.find((e) => e.id === empId);
      setState((s) =>
        withLog(
          {
            ...s,
            employees: s.employees.map((e) =>
              e.id === empId
                ? { ...e, payHistory: [...e.payHistory.filter((p) => p.effective !== effective), { effective, ...pay }] }
                : e,
            ),
          },
          {
            category: 'Employees',
            action: 'Changed pay',
            target: `${emp.name} (${emp.empNo})`,
            details: `From ${monthLabel(effective)}: basic ${kes(pay.basic)}, house ${kes(pay.house)}, transport ${kes(pay.transport)}`,
          },
        ),
      );
      toast(`Pay updated for ${emp.name} from ${monthLabel(effective)}`);
      return true;
    },

    submitLeave({ empId, type, start, end, reason }) {
      const days = workingDays(start, end);
      const id = `LR-${1001 + state.leaves.length}`;
      const req = {
        id,
        empId,
        type,
        start,
        end,
        days,
        reason: reason.trim(),
        status: 'Pending',
        submittedBy: state.userId,
        submittedAt: new Date().toISOString(),
        decidedBy: null,
        decidedAt: null,
        note: '',
      };
      setState((s) =>
        withLog(
          { ...s, leaves: [req, ...s.leaves] },
          {
            category: 'Leave',
            action: 'Submitted leave request',
            target: `${id} · ${empName(empId)}`,
            details: `${type}, ${start} to ${end} (${days} working day${days === 1 ? '' : 's'})`,
          },
        ),
      );
      toast(`Request ${id} submitted. Another user must approve it.`);
    },

    decideLeave(id, decision, note = '') {
      const req = state.leaves.find((l) => l.id === id);
      if (!req || req.status !== 'Pending') return;
      if (req.submittedBy === state.userId) {
        toast('Maker-checker: you cannot approve a request you submitted', 'error');
        return;
      }
      setState((s) =>
        withLog(
          {
            ...s,
            leaves: s.leaves.map((l) =>
              l.id === id ? { ...l, status: decision, decidedBy: s.userId, decidedAt: new Date().toISOString(), note } : l,
            ),
          },
          {
            category: 'Leave',
            action: decision === 'Approved' ? 'Approved leave' : 'Rejected leave',
            target: `${id} · ${empName(req.empId)}`,
            details: `${req.type}, ${req.days} day${req.days === 1 ? '' : 's'}${note ? ` · "${note}"` : ''}`,
          },
        ),
      );
      toast(`${id} ${decision.toLowerCase()}`, decision === 'Approved' ? 'success' : 'info');
    },

    cancelLeave(id) {
      const req = state.leaves.find((l) => l.id === id);
      if (!req || req.status !== 'Pending') return;
      setState((s) =>
        withLog(
          { ...s, leaves: s.leaves.map((l) => (l.id === id ? { ...l, status: 'Cancelled', decidedBy: s.userId, decidedAt: new Date().toISOString() } : l)) },
          { category: 'Leave', action: 'Cancelled leave request', target: `${id} · ${empName(req.empId)}`, details: req.type },
        ),
      );
      toast(`${id} cancelled`, 'info');
    },

    submitRun(month, totals) {
      setState((s) =>
        withLog(
          {
            ...s,
            runs: { ...s.runs, [month]: { status: 'Pending approval', preparedBy: s.userId, preparedAt: new Date().toISOString(), approvedBy: null } },
          },
          {
            category: 'Payroll',
            action: 'Submitted payroll for approval',
            target: monthLabel(month),
            details: `${totals.headcount} employees · gross ${kes(totals.gross)} · net ${kes(totals.net)}`,
          },
        ),
      );
      toast(`${monthLabel(month)} payroll sent for approval`);
    },

    approveRun(month, totals) {
      const run = getRun(month);
      if (run.preparedBy === state.userId) {
        toast('Maker-checker: the preparer cannot approve this payroll', 'error');
        return;
      }
      setState((s) =>
        withLog(
          {
            ...s,
            runs: { ...s.runs, [month]: { ...s.runs[month], status: 'Approved', approvedBy: s.userId, approvedAt: new Date().toISOString() } },
          },
          {
            category: 'Payroll',
            action: 'Approved payroll',
            target: monthLabel(month),
            details: `Net pay ${kes(totals.net)} released · PAYE ${kes(totals.paye)}`,
          },
        ),
      );
      toast(`${monthLabel(month)} payroll approved and locked`);
    },

    returnRun(month, note) {
      setState((s) =>
        withLog(
          { ...s, runs: { ...s.runs, [month]: { status: 'Draft', preparedBy: null, approvedBy: null, returnNote: note } } },
          { category: 'Payroll', action: 'Returned payroll to draft', target: monthLabel(month), details: note },
        ),
      );
      toast(`${monthLabel(month)} payroll returned to draft`, 'info');
    },

    resetDemo() {
      const fresh = buildSeed();
      setState({ ...fresh, userId: state.userId });
      toast('Demo data reset', 'info');
    },
  };

  const value = { state, user, users: USERS, months, currentMonth: currentMonthKey(), getRun, empName, actions, toast, toasts, dismissToast };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
export { userName };
