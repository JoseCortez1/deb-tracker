/**
 * Ruta de pago con el método «bola de nieve»:
 *  1. Cada mes se pagan los mínimos de todas las deudas abiertas.
 *  2. Todo el dinero que sobra va a la deuda con el saldo más pequeño.
 *  3. Cuando una deuda se liquida, su pago mínimo se suma al dinero extra
 *     de los meses siguientes, así el pago crece como una bola de nieve.
 *
 * El presupuesto mensual para deudas es ingreso − gastos de vida. Si no alcanza
 * para todos los mínimos, se paga hasta donde alcance (empezando por la más chica).
 */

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

/**
 * @returns {{
 *   timeline: Array<object>,
 *   finished: boolean,   // todas las deudas quedan en $0 dentro del horizonte
 *   stalled: boolean,    // el presupuesto no alcanza para avanzar
 *   months: number,
 *   freeMonth: string|null, // 'YYYY-MM' del mes en que se liquida la última deuda
 *   monthlyBudget: number,
 *   nextTarget: object|null,
 * }}
 */
export function calculatePayoffPlan(debts, income, livingExpenses, startMonth, { maxMonths = MAX_MONTHS } = {}) {
  const active = (debts || [])
    .filter((d) => !d.paid && Number(d.currentBalance) > 0)
    .map((d) => ({
      id: d.id,
      name: d.name,
      emoji: d.emoji,
      color: d.color,
      balance: Number(d.currentBalance),
      minPayment: Math.max(0, Number(d.minPayment) || 0),
    }))
    // Orden bola de nieve: menor saldo primero (empate: mayor mínimo primero).
    .sort((a, b) => a.balance - b.balance || b.minPayment - a.minPayment);

  const monthlyBudget = Math.max(0, (Number(income) || 0) - (Number(livingExpenses) || 0));
  const empty = {
    timeline: [], finished: false, stalled: false, months: 0, freeMonth: null,
    monthlyBudget, nextTarget: active[0] ? { ...active[0] } : null,
  };
  if (!active.length || !(Number(income) > 0) || !MONTH_RE.test(startMonth || '')) return empty;

  const timeline = [];
  let stalled = false;

  for (let i = 0; i < maxMonths; i++) {
    const open = active.filter((d) => d.balance > 0);
    if (!open.length) break;

    const before = open.reduce((s, d) => s + d.balance, 0);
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

    // 1) Mínimos
    for (const d of open) pay(d, d.minPayment);
    // 2) Extra en cascada a la deuda más chica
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

    const date = addMonths(startMonth, i);
    const justPaid = open.filter((d) => d.balance <= 0);
    const attack = attacks[0] || null;

    timeline.push({
      date,
      month: formatMonthKey(date),
      monthName: formatMonthKey(date, { month: 'long' }),
      year: date.slice(0, 4),
      debts: active.map((d) => ({ id: d.id, name: d.name, emoji: d.emoji, color: d.color, balance: d.balance })),
      paidThisMonth: round(before - after),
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
    months: timeline.length,
    freeMonth: finished && timeline.length ? timeline[timeline.length - 1].date : null,
  };
}

/** Compatibilidad: solo la lista de meses. */
export function calculatePayoffTimeline(debts, income, livingExpenses, startMonth) {
  return calculatePayoffPlan(debts, income, livingExpenses, startMonth).timeline;
}
