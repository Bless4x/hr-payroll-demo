// All data in this demo is made up and generated in code.
import { addDays, todayISO, lastMonths, workingDays, nextWeekday, currentMonthKey, addMonths } from './lib/dates.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const COMPANY = {
  name: 'Mto Logistics Ltd',
  tagline: 'Freight, fleet & warehousing',
  address: 'Godown 14, Mombasa Road, Nairobi',
  pin: 'P051900427K',
  nssfEmployer: 'NSSF-ER-0048213',
  email: 'hr@mtologistics.example',
};

export const USERS = [
  { id: 'u1', name: 'Wanjiru Kamau', role: 'HR Officer', empId: 'E002' },
  { id: 'u2', name: 'Peter Mwangi', role: 'HR Manager', empId: 'E001' },
  { id: 'u3', name: 'Faith Achieng', role: 'Finance Controller', empId: 'E003' },
];

export const DEPARTMENTS = ['Management', 'Operations', 'Fleet', 'Warehouse', 'Finance', 'HR & Admin', 'Sales', 'IT'];
export const LOCATIONS = ['Nairobi', 'Mombasa', 'Kisumu'];

export const LEAVE_TYPES = [
  { id: 'Annual', entitlement: 21 },
  { id: 'Sick', entitlement: 14 },
  { id: 'Compassionate', entitlement: 5 },
  { id: 'Maternity', entitlement: 90 },
  { id: 'Paternity', entitlement: 14 },
];

const BANKS = ['Equity Bank', 'KCB Bank', 'Co-operative Bank', 'NCBA Bank', 'Stanbic Bank', 'Absa Bank Kenya'];

// name, gender, department, role, basic pay, location, start (null = random)
const PEOPLE = [
  ['Peter Mwangi', 'M', 'HR & Admin', 'HR Manager', 220000, 'Nairobi'],
  ['Wanjiru Kamau', 'F', 'HR & Admin', 'HR Officer', 95000, 'Nairobi'],
  ['Faith Achieng', 'F', 'Finance', 'Finance Controller', 310000, 'Nairobi'],
  ['Daniel Kiprotich', 'M', 'Management', 'Managing Director', 760000, 'Nairobi'],
  ['Grace Njeri', 'F', 'Operations', 'Operations Manager', 265000, 'Nairobi'],
  ['Brian Otieno', 'M', 'Operations', 'Logistics Coordinator', 85000, 'Nairobi'],
  ['Mercy Wambui', 'F', 'Operations', 'Customer Service Officer', 52000, 'Nairobi'],
  ['Hassan Abdallah', 'M', 'Operations', 'Port Liaison Officer', 78000, 'Mombasa'],
  ['Kevin Mutua', 'M', 'Fleet', 'Fleet Supervisor', 120000, 'Nairobi'],
  ['Samuel Kariuki', 'M', 'Fleet', 'Truck Driver', 42000, 'Nairobi'],
  ['Joseph Wekesa', 'M', 'Fleet', 'Truck Driver', 42000, 'Mombasa'],
  ['Collins Odhiambo', 'M', 'Fleet', 'Truck Driver', 40000, 'Kisumu'],
  ['Ali Mohamed', 'M', 'Fleet', 'Mechanic', 48000, 'Mombasa'],
  ['Esther Chebet', 'F', 'Warehouse', 'Warehouse Manager', 140000, 'Nairobi'],
  ['John Kamau', 'M', 'Warehouse', 'Storekeeper', 38000, 'Nairobi'],
  ['Lucy Atieno', 'F', 'Warehouse', 'Inventory Clerk', 36000, 'Kisumu'],
  ['Patrick Njoroge', 'M', 'Warehouse', 'Forklift Operator', 32000, 'Nairobi'],
  ['Ann Mumbi', 'F', 'Finance', 'Accountant', 110000, 'Nairobi'],
  ['Dennis Kibet', 'M', 'Finance', 'Accounts Assistant', 55000, 'Nairobi'],
  ['Sharon Akinyi', 'F', 'Sales', 'Head of Business Development', 240000, 'Nairobi'],
  ['Victor Omondi', 'M', 'Sales', 'Account Executive', 90000, 'Mombasa'],
  ['Purity Nyambura', 'F', 'Sales', 'Account Executive', 82000, 'Kisumu'],
  ['Ian Macharia', 'M', 'IT', 'Systems Administrator', 130000, 'Nairobi'],
  ['Halima Yusuf', 'F', 'HR & Admin', 'Office Administrator', 45000, 'Nairobi'],
  ['Moses Kiptoo', 'M', 'Fleet', 'Dispatch Clerk', 34000, 'Nairobi'],
];

const round100 = (n) => Math.round(n / 100) * 100;

export const suggestHouse = (basic) => round100(basic * 0.15);
export const suggestTransport = (basic) => (basic < 60000 ? 4000 : basic < 150000 ? 8000 : 15000);

function makeEmployees(rand, today) {
  const year = Number(today.slice(0, 4));
  const raiseMonth = `${year}-01`;
  return PEOPLE.map(([name, gender, dept, role, basic, location], i) => {
    const n = i + 1;
    const id = `E${String(n).padStart(3, '0')}`;
    let startDate;
    if (name === 'Purity Nyambura') startDate = addDays(today, -118);
    else if (name === 'Moses Kiptoo') startDate = addDays(today, -52);
    else {
      const y = 2014 + Math.floor(rand() * 10);
      const m = 1 + Math.floor(rand() * 12);
      const d = 1 + Math.floor(rand() * 27);
      startDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    const [first, last] = name.toLowerCase().split(' ');
    const mpesa = dept === 'Fleet' && basic < 50000 && rand() < 0.7;
    const current = { effective: raiseMonth, basic, house: suggestHouse(basic), transport: suggestTransport(basic) };
    const older = round100(basic / 1.06);
    const payHistory =
      startDate.slice(0, 7) < raiseMonth
        ? [{ effective: '2000-01', basic: older, house: suggestHouse(older), transport: suggestTransport(older) }, current]
        : [{ ...current, effective: '2000-01' }];
    const digits = (k) => Array.from({ length: k }, () => Math.floor(rand() * 10)).join('');
    return {
      id,
      empNo: `MTO-${String(100 + n)}`,
      name,
      gender,
      dept,
      role,
      location,
      startDate,
      email: `${first}.${last}@mtologistics.example`,
      phone: `+254 7${digits(2)} ${digits(3)} ${digits(3)}`,
      kraPin: `A00${digits(7)}${String.fromCharCode(65 + Math.floor(rand() * 26))}`,
      nssfNo: digits(9),
      payment: mpesa
        ? { method: 'M-Pesa', detail: `07${digits(2)} *** ${digits(3)}` }
        : { method: 'Bank', detail: `${BANKS[Math.floor(rand() * BANKS.length)]} · ****${digits(4)}` },
      overtimeEligible: ['Operations', 'Fleet', 'Warehouse'].includes(dept) && basic < 100000,
      annualCarry: Math.floor(rand() * 6),
      annualPriorTaken: Math.floor(rand() * 7),
      sickPriorTaken: Math.floor(rand() * 4),
      payHistory,
    };
  });
}

function makeLeaves(employees, today) {
  const byName = (n) => employees.find((e) => e.name === n).id;
  const now = new Date();
  const ago = (days, hour = 9) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, 12, 0, 0);
    return d.toISOString();
  };
  const spec = [
    // [name, type, startOffset, endOffset, status, submittedBy, decidedBy, reason, note, submittedDaysAgo]
    ['Samuel Kariuki', 'Annual', -2, 5, 'Approved', 'u1', 'u2', 'Family visit in Nyeri', '', 12],
    ['Lucy Atieno', 'Sick', -1, 1, 'Approved', 'u1', 'u2', 'Doctor’s note attached (malaria)', '', 1],
    ['Victor Omondi', 'Annual', 0, 9, 'Approved', 'u2', 'u1', 'Wedding in Kisumu', '', 20],
    ['Brian Otieno', 'Annual', 10, 14, 'Pending', 'u1', null, 'Year-end break with family', '', 2],
    ['Ann Mumbi', 'Annual', 20, 24, 'Pending', 'u1', null, 'CPA exam preparation', '', 1],
    ['Ian Macharia', 'Compassionate', 3, 4, 'Pending', 'u2', null, 'Funeral of a relative in Kakamega', '', 0],
    ['Grace Njeri', 'Annual', 30, 39, 'Pending', 'u1', null, 'Planned holiday — Diani', '', 3],
    ['Kevin Mutua', 'Annual', 5, 12, 'Rejected', 'u1', 'u2', 'Upcountry trip', 'Peak season: fleet cover not available. Please re-apply for late January.', 6],
    ['Mercy Wambui', 'Annual', -40, -31, 'Approved', 'u1', 'u2', 'Annual leave', '', 55],
    ['Esther Chebet', 'Sick', -15, -14, 'Approved', 'u2', 'u1', 'Flu', '', 15],
    ['Halima Yusuf', 'Maternity', -150, -24, 'Approved', 'u1', 'u2', 'Maternity leave', '', 160],
    ['John Kamau', 'Annual', -63, -57, 'Approved', 'u1', 'u2', 'Harvest at the shamba', '', 70],
    ['Joseph Wekesa', 'Paternity', -28, -15, 'Approved', 'u2', 'u1', 'Birth of a child', '', 30],
  ];
  return spec.map(([name, type, s, e, status, by, dec, reason, note, subAgo], i) => {
    const start = nextWeekday(addDays(today, s));
    let end = addDays(today, e);
    if (end < start) end = start;
    return {
      id: `LR-${1001 + i}`,
      empId: byName(name),
      type,
      start,
      end,
      days: workingDays(start, end),
      reason,
      status,
      submittedBy: by,
      submittedAt: ago(subAgo, 9),
      decidedBy: dec,
      decidedAt: dec ? ago(Math.max(0, subAgo - 1), 15) : null,
      note,
    };
  });
}

function makeRuns() {
  const months = lastMonths(12);
  const runs = {};
  months.forEach((m, i) => {
    if (i === months.length - 1) {
      runs[m] = { status: 'Draft', preparedBy: null, approvedBy: null };
    } else {
      runs[m] = {
        status: 'Approved',
        preparedBy: 'u1',
        preparedAt: `${m}-24T10:05:00.000Z`,
        approvedBy: 'u3',
        approvedAt: `${m}-25T08:40:00.000Z`,
      };
    }
  });
  return runs;
}

export function buildSeed() {
  const today = todayISO();
  const rand = mulberry32(20240601);
  const employees = makeEmployees(rand, today);
  return {
    version: 1,
    seededMonth: currentMonthKey(),
    userId: 'u1',
    seq: 2,
    employees,
    leaves: makeLeaves(employees, today),
    runs: makeRuns(),
    audit: [
      {
        id: 1,
        ts: new Date().toISOString(),
        userId: 'u1',
        category: 'System',
        action: 'Session started',
        target: 'Mto Logistics HR',
        details: `Sample data loaded: ${employees.length} employees, payroll ${currentMonthKey()} in draft`,
      },
    ],
  };
}

export const nextMonthKey = () => addMonths(currentMonthKey(), 1);
