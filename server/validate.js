/** Convierte a un monto finito y no negativo, redondeado a centavos. */
export function toAmount(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

/** Texto recortado a un largo máximo. */
export function cleanText(v, max = 200) {
  if (v === undefined || v === null) return '';
  return String(v).trim().slice(0, max);
}

export function isIsoDate(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

/** CAT anual en %, entre 0 y 999.99. */
export function toRate(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(999.99, Math.round(n * 100) / 100);
}
