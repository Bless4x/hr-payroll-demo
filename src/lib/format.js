const nf = (d) =>
  new Intl.NumberFormat('en-KE', { minimumFractionDigits: d, maximumFractionDigits: d });
const nf0 = nf(0);
const nf2 = nf(2);

export const num = (n, d = 0) => (d === 2 ? nf2 : d === 0 ? nf0 : nf(d)).format(Number(n) || 0);
export const kes = (n, d = 0) => `KES ${num(n, d)}`;

export const compactKes = (n) => {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1e6) return `KES ${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `KES ${(v / 1e3).toFixed(0)}K`;
  return `KES ${v.toFixed(0)}`;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = MONTHS.map((m) => m.slice(0, 3));

export const fmtDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MON[m - 1]} ${y}`;
};

export const fmtShortDate = (iso) => {
  const [, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MON[m - 1]}`;
};

export const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

export const shortMonth = (key) => {
  const [y, m] = key.split('-').map(Number);
  return `${MON[m - 1]} ${String(y).slice(2)}`;
};

export const fmtDateTime = (ts) => {
  const d = new Date(ts);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${time}`;
};

export const initials = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

export function downloadCSV(filename, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
