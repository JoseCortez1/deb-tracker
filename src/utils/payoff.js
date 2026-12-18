/**
 * Ruta de pago mes a mes.
 *  1. Cada mes, el saldo de cada deuda crece con su interés (CAT anual → tasa mensual).
 *  2. Se pagan los mínimos de todas las deudas abiertas.
 *  3. Todo el dinero que sobra va a la deuda objetivo según la estrategia:
 *     - «snowball» (bola de nieve): la de menor saldo primero.
 *     - «avalanche» (avalancha): la de mayor interés primero; es la que menos intereses paga.
 *  4. Cuando una deuda se liquida, su pago mínimo se suma al dinero extra de los
 *     meses siguientes, así el pago crece como una bola de nieve.
 *
 * El presupuesto mensual para deudas es ingreso − gastos de vida. Si no alcanza
 * para todos los mínimos, se paga hasta donde alcance.
 */

export const STRATEGIES = {
  snowball: { label: 'Bola de nieve', short: 'menor saldo primero' },
  avalanche: { label: 'Avalancha', short: 'mayor interés primero' },
};

/**
 * Convierte el CAT anual (en %) a tasa mensual efectiva (decimal).
 * El CAT es una tasa efectiva anual, así que se usa (1 + CAT)^(1/12) − 1.
 */
export function monthlyRateFromCat(cat) {
  const c = Number(cat);
  if (!Number.isFinite(c) || c <= 0) return 0;
  return Math.pow(1 + c / 100, 1 / 12) - 1;
}

/** Interés que genera un saldo en un mes con un CAT anual dado. */
export function monthlyInterest(balance, cat) {
  return Math.round(Math.max(0, Number(balance) || 0) * monthlyRateFromCat(cat) * 100) / 100;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Fecha local de hoy en formato AAAA-MM-DD. */
export function todayIso(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const parseIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Días completos de una fecha AAAA-MM-DD a otra (0 si la segunda no es posterior o alguna es inválida). */
export function daysBetween(fromIso, toIso) {
  if (!ISO_DATE_RE.test(fromIso || '') || !ISO_DATE_RE.test(toIso || '')) return 0;
  // round: absorbe los días de 23 o 25 horas por horario de verano.
  return Math.max(0, Math.round((parseIso(toIso) - parseIso(fromIso)) / DAY_MS));
}

/** Días completos desde una fecha AAAA-MM-DD hasta hoy (0 si es hoy, futura o inválida). */
export function daysSince(iso, now = new Date()) {
  return daysBetween(iso, todayIso(now));
}

/**
 * Saldo estimado a una fecha: el saldo capturado más el interés del CAT por los
 * días que van de la fecha de ese saldo a la fecha pedida, con la tasa efectiva
 * (1 + CAT)^(días/365). Es solo informativo: no cambia el saldo guardado.
 */
export function estimateBalanceAt(debt, targetIso) {
  const saved = Math.max(0, Number(debt?.currentBalance) || 0);
  const cat = Math.max(0, Number(debt?.annualRate) || 0);
  const days = daysBetween(debt?.balanceDate, targetIso);
  if (debt?.paid || saved <= 0) return { saved: 0, balance: 0, interest: 0, days };
  if (cat <= 0 || days <= 0) return { saved, balance: saved, interest: 0, days };
  const balance = Math.round(saved * Math.pow(1 + cat / 100, days / 365) * 100) / 100;
  return { saved, balance, interest: Math.round((balance - saved) * 100) / 100, days };
}

/** Saldo estimado a hoy (ver estimateBalanceAt). */
export function estimateBalanceToday(debt, now = new Date()) {
  return estimateBalanceAt(debt, todayIso(now));
}

/** Día de corte válido (1-31) o 0. */
export function normalizeCutoffDay(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : 0;
}

/** Fecha de corte de un mes; si el mes es más corto, el último día del mes. */
function cutoffOf(year, monthIndex, day) {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  return todayIso(new Date(year, monthIndex, Math.min(day, last)));
}

/** Último corte hasta hoy (incluye hoy), en AAAA-MM-DD; '' sin día de corte. */
export function lastCutoff(day, now = new Date()) {
  const d = normalizeCutoffDay(day);
  if (!d) return '';
  const today = todayIso(now);
  const thisMonth = cutoffOf(now.getFullYear(), now.getMonth(), d);
  return thisMonth <= today ? thisMonth : cutoffOf(now.getFullYear(), now.getMonth() - 1, d);
}

/** Próximo corte desde hoy (incluye hoy), en AAAA-MM-DD; '' sin día de corte. */
export function nextCutoff(day, now = new Date()) {
  const d = normalizeCutoffDay(day);
  if (!d) return '';
  const today = todayIso(now);
  const thisMonth = cutoffOf(now.getFullYear(), now.getMonth(), d);
  return thisMonth >= today ? thisMonth : cutoffOf(now.getFullYear(), now.getMonth() + 1, d);
}

export const MAX_MONTHS = 120;

const MONTH_RE = /^\d{4}-\d{2}$/;
const round = (n) => Math.round(n * 100) / 100;

export function monthKeyFromDate(date = new Date()) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
}

export function addMonths(monthKey, n) {
  const [y, m] = monthKey.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return Math.floor(idx / 12) + '-' + String((idx % 12) + 1).padStart(2, '0');
}

export function formatMonthKey(monthKey, opts = { month: 'long', year: 'numeric' }) {
  if (!MONTH_RE.test(monthKey || '')) return '';
  const [y, m] = monthKey.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString('es-MX', opts);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function fmtShort(amount) {
  if (amount >= 1000) return '$' + (amount / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return '$' + Math.round(amount);
}

const ORDER = {
  snowball: (a, b) => a.balance - b.balance || b.minPayment - a.minPayment,
  avalanche: (a, b) => b.rate - a.rate || a.balance - b.balance,
};

/**
 * @returns {{
 *   timeline: Array<object>,
 *   finished: boolean,      // todas las deudas quedan en $0 dentro del horizonte
 *   stalled: boolean,       // el pago no alcanza para avanzar
 *   stallReason: 'budget'|'interest'|null,
 *   months: number,
 *   freeMonth: string|null, // 'YYYY-MM' del mes en que se liquida la última deuda
 *   monthlyBudget: number,
 *   totalInterest: number,  // intereses pagados en toda la ruta
 *   totalPaid: number,
 *   strategy: 'snowball'|'avalanche',
 *   nextTarget: object|null,
 * }}
 */
export function calculatePayoffPlan(debts, income, livingExpenses, startMonth, { maxMonths = MAX_MONTHS, strategy = 'snowball' } = {}) {
  const strat = ORDER[strategy] ? strategy : 'snowball';
  const active = (debts || [])
    .filter((d) => !d.paid && Number(d.currentBalance) > 0)
    .map((d) => ({
      id: d.id,
      name: d.name,
      emoji: d.emoji,
      iconUrl: d.iconUrl,
      color: d.color,
      balance: Number(d.currentBalance),
      minPayment: Math.max(0, Number(d.minPayment) || 0),
      annualRate: Math.max(0, Number(d.annualRate) || 0),
      rate: monthlyRateFromCat(d.annualRate),
    }))
    .sort(ORDER[strat]);

  const monthlyBudget = Math.max(0, (Number(income) || 0) - (Number(livingExpenses) || 0));
  const empty = {
    timeline: [], finished: false, stalled: false, stallReason: null, months: 0, freeMonth: null,
    monthlyBudget, totalInterest: 0, totalPaid: 0, strategy: strat,
    nextTarget: active[0] ? { ...active[0] } : null,
  };
  if (!active.length || !(Number(income) > 0) || !MONTH_RE.test(startMonth || '')) return empty;

  const timeline = [];
  let stalled = false;
  let totalInterest = 0;
  let totalPaid = 0;

  for (let i = 0; i < maxMonths; i++) {
    const open = active.filter((d) => d.balance > 0);
    if (!open.length) break;

    const before = open.reduce((s, d) => s + d.balance, 0);

    // 1) Intereses del mes
    let interest = 0;
    for (const d of open) {
      const amt = round(d.balance * d.rate);
      d.balance = round(d.balance + amt);
      interest = round(interest + amt);
    }

    let remaining = monthlyBudget;
    const paidByDebt = new Map();
    const pay = (d, amount) => {
      const amt = round(Math.min(amount, d.balance, remaining));
      if (amt <= 0) return 0;
      d.balance = round(d.balance - amt);
      remaining = round(remaining - amt);
      paidByDebt.set(d.id, round((paidByDebt.get(d.id) || 0) + amt));
      return amt;
    };

    // 2) Mínimos
    for (const d of open) pay(d, d.minPayment);
    // 3) Extra en cascada a la deuda objetivo
    const attacks = [];
    for (const d of active) {
      if (remaining <= 0) break;
      if (d.balance <= 0) continue;
      const amt = pay(d, remaining);
      if (amt > 0) attacks.push({ id: d.id, name: d.name, amount: amt });
    }

    const after = active.reduce((s, d) => s + d.balance, 0);
    if (after >= before) {
      stalled = true;
      break;
    }

    const paid = round(monthlyBudget - remaining);
    totalInterest = round(totalInterest + interest);
    totalPaid = round(totalPaid + paid);

    const date = addMonths(startMonth, i);
    const justPaid = open.filter((d) => d.balance <= 0);
    const attack = attacks[0] || null;

    timeline.push({
      date,
      month: formatMonthKey(date),
      monthName: formatMonthKey(date, { month: 'long' }),
      year: date.slice(0, 4),
      debts: active.map((d) => ({ id: d.id, name: d.name, emoji: d.emoji, color: d.color, balance: d.balance })),
      paidThisMonth: paid,
      interest,
      payments: Object.fromEntries(paidByDebt),
      attack,
      justPaid: justPaid.length ? justPaid.map((d) => d.name) : null,
      remaining: round(after),
      goal: justPaid.length
        ? justPaid.map((d) => d.emoji || '').join('') + ' ' + justPaid.map((d) => d.name).join(', ') + (justPaid.length > 1 ? ' liquidadas' : ' liquidada')
        : attack
          ? 'Atacar ' + attack.name + ': −' + fmtShort(attack.amount)
          : 'Pagando mínimos',
      badge: justPaid.length ? '✅ ' + justPaid.map((d) => d.name).join(', ') + ' → $0' : null,
    });
  }

  const finished = !stalled && active.every((d) => d.balance <= 0);
  return {
    ...empty,
    timeline,
    finished,
    stalled,
    stallReason: stalled ? (monthlyBudget > 0 ? 'interest' : 'budget') : null,
    months: timeline.length,
    freeMonth: finished && timeline.length ? timeline[timeline.length - 1].date : null,
    totalInterest,
    totalPaid,
  };
}

/** Compatibilidad: solo la lista de meses. */
export function calculatePayoffTimeline(debts, income, livingExpenses, startMonth) {
  return calculatePayoffPlan(debts, income, livingExpenses, startMonth).timeline;
}
