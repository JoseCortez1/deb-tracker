export const fmt = (v) => {
  const n = Number(v || 0);
  const abs = Math.abs(n).toLocaleString('es-MX', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return (n < 0 ? '−$' : '$') + abs;
};

export const pct = (a, b) =>
  b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0;

/** «5 dic» (o «5 dic 2025» si no es de este año) a partir de AAAA-MM-DD. */
export const fmtShortDate = (iso, now = new Date()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const opts = { day: 'numeric', month: 'short' };
  if (y !== now.getFullYear()) opts.year = 'numeric';
  return new Date(y, m - 1, d).toLocaleDateString('es-MX', opts).replace('.', '');
};
