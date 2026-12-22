import { mulberry32, hashString } from '../data.js';
import { endOfMonthISO } from './dates.js';

/**
 * ILLUSTRATIVE Kenyan statutory rates (2024 KRA bands and 2024/25 levies).
 * They are for demonstration only and must be checked against current KRA,
 * SHA and NSSF rules before any real use.
 */
export const RATES = {
  personalRelief: 2400,
  shif: 0.0275,
  nssfRate: 0.06,
  nssfCap: 72000,
  ahl: 0.015,
};

export const PAYE_BANDS = [
  { upTo: 24000, rate: 0.1, label: 'First KES 24,000' },
  { upTo: 32333, rate: 0.25, label: 'KES 24,001 – 32,333' },
  { upTo: 500000, rate: 0.3, label: 'KES 32,334 – 500,000' },
  { upTo: 800000, rate: 0.325, label: 'KES 500,001 – 800,000' },
  { upTo: Infinity, rate: 0.35, label: 'Above KES 800,000' },
];

const r2 = (n) => Math.round(n * 100) / 100;

export function payeBeforeRelief(taxable) {
  let tax = 0;
  let lower = 0;
  for (const band of PAYE_BANDS) {
    if (taxable > lower) tax += (Math.min(taxable, band.upTo) - lower) * band.rate;
    lower = band.upTo;
  }
  return r2(tax);
}

/** Pay structure in force for an employee in a given month. */
export function payFor(emp, monthKey) {
  const sorted = [...emp.payHistory].sort((a, b) => a.effective.localeCompare(b.effective));
  let current = sorted[0];
  for (const p of sorted) if (p.effective <= monthKey) current = p;
  return current;
}

export function overtimeFor(emp, monthKey) {
  if (!emp.overtimeEligible) return 0;
  const rnd = mulberry32(hashString(`${emp.id}|${monthKey}`));
  if (rnd() < 0.3) return 0;
  return Math.round((1500 + rnd() * 8500) / 100) * 100;
}

export const isActiveIn = (emp, monthKey) => emp.startDate <= endOfMonthISO(monthKey);

export function computePayslip(emp, monthKey) {
  const pay = payFor(emp, monthKey);
  const overtime = overtimeFor(emp, monthKey);
  const earnings = [
    { label: 'Basic pay', amount: pay.basic },
    { label: 'House allowance', amount: pay.house },
    { label: 'Transport allowance', amount: pay.transport },
  ];
  if (overtime) earnings.push({ label: 'Overtime', amount: overtime });
  const gross = earnings.reduce((s, e) => s + e.amount, 0);
  const allowances = gross - pay.basic;

  const pensionable = Math.min(gross, RATES.nssfCap);
  const nssf = r2(pensionable * RATES.nssfRate);
  const shif = r2(gross * RATES.shif);
  const ahl = r2(gross * RATES.ahl);
  const taxable = r2(gross - nssf - shif - ahl);
  const taxBeforeRelief = payeBeforeRelief(taxable);
  const paye = r2(Math.max(0, taxBeforeRelief - RATES.personalRelief));
  const deductions = r2(paye + nssf + shif + ahl);
  const net = r2(gross - deductions);

  return {
    monthKey,
    basic: pay.basic,
    house: pay.house,
    transport: pay.transport,
    overtime,
    allowances,
    earnings,
    gross,
    pensionable,
    nssf,
    shif,
    ahl,
    taxable,
    taxBeforeRelief,
    relief: RATES.personalRelief,
    paye,
    deductions,
    net,
    employerNssf: nssf,
    employerAhl: ahl,
  };
}

export function runPayroll(employees, monthKey) {
  const rows = employees
    .filter((e) => isActiveIn(e, monthKey))
    .map((emp) => ({ emp, slip: computePayslip(emp, monthKey) }));
  const sum = (k) => r2(rows.reduce((s, r) => s + r.slip[k], 0));
  const totals = {
    headcount: rows.length,
    basic: sum('basic'),
    allowances: sum('allowances'),
    gross: sum('gross'),
    nssf: sum('nssf'),
    shif: sum('shif'),
    ahl: sum('ahl'),
    taxable: sum('taxable'),
    paye: sum('paye'),
    deductions: sum('deductions'),
    net: sum('net'),
    employerNssf: sum('employerNssf'),
    employerAhl: sum('employerAhl'),
  };
  totals.employerCost = r2(totals.gross + totals.employerNssf + totals.employerAhl);
  return { rows, totals };
}
