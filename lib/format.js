export function inr(value) {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n).toString();
  const last3 = abs.substring(abs.length - 3);
  const other = abs.substring(0, abs.length - 3);
  const formattedOther = other ? other.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : '';
  return `${sign}₹${formattedOther}${last3}`;
}

export function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
