const pad = (n) => String(n).padStart(2, '0');

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISO = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayISO = () => toISO(new Date());

export const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const currentMonthKey = () => todayISO().slice(0, 7);

export const addMonths = (key, n) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

/** The last `n` month keys ending with `end` (inclusive), oldest first. */
export const lastMonths = (n, end = currentMonthKey()) =>
  Array.from({ length: n }, (_, i) => addMonths(end, i - (n - 1)));

export const endOfMonthISO = (key) => {
  const [y, m] = key.split('-').map(Number);
  return toISO(new Date(y, m, 0));
};

/** Working days (Mon-Fri) between two ISO dates, inclusive. */
export const workingDays = (a, b) => {
  if (!a || !b || b < a) return 0;
  let count = 0;
  const d = parseISO(a);
  const end = parseISO(b);
  while (d <= end) {
    const w = d.getDay();
    if (w !== 0 && w !== 6) count += 1;
    d.setDate(d.getDate() + 1);
  }
  return count;
};

/** Move a date forward to the next weekday if it lands on a weekend. */
export const nextWeekday = (iso) => {
  let d = iso;
  while ([0, 6].includes(parseISO(d).getDay())) d = addDays(d, 1);
  return d;
};
