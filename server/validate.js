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

/** Fecha de hoy (UTC) en formato AAAA-MM-DD. */
export function todayIsoUtc(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Fecha AAAA-MM-DD válida, desde el año 2000 y sin pasar de mañana (UTC, por
 * las zonas horarias). Devuelve '' si no cumple.
 */
export function toPastIsoDate(v, now = new Date()) {
  if (!isIsoDate(v)) return '';
  const [y, m, d] = v.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return '';
  if (y < 2000) return '';
  const tomorrow = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return t <= tomorrow ? v : '';
}

/** Día de corte de una tarjeta: entero de 1 a 31, o 0 si no se usa. */
export function toCutoffDay(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 31) return 0;
  return n;
}
