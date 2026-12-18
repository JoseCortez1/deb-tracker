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
