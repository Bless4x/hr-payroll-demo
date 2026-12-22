import { LEAVE_TYPES } from '../data.js';

/** Leave balances for the current calendar year. */
export function leaveBalance(emp, leaves, type, year) {
  const t = LEAVE_TYPES.find((x) => x.id === type);
  const mine = leaves.filter((l) => l.empId === emp.id && l.type === type && l.start.slice(0, 4) === String(year));
  const taken = mine.filter((l) => l.status === 'Approved').reduce((s, l) => s + l.days, 0);
  const pending = mine.filter((l) => l.status === 'Pending').reduce((s, l) => s + l.days, 0);
  const carry = type === 'Annual' ? emp.annualCarry : 0;
  const prior = type === 'Annual' ? emp.annualPriorTaken : type === 'Sick' ? emp.sickPriorTaken : 0;
  const entitlement = t ? t.entitlement : 0;
  const used = taken + prior;
  return { entitlement, carry, taken: used, pending, balance: entitlement + carry - used };
}
