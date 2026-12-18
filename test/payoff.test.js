import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonths, calculatePayoffPlan, daysBetween, daysSince, estimateBalanceAt, estimateBalanceToday, formatMonthKey,
  lastCutoff, monthlyInterest, monthlyRateFromCat, nextCutoff, todayIso,
} from '../src/utils/payoff.js';

const debt = (id, currentBalance, minPayment, extra = {}) => ({
  id, name: 'Deuda ' + id, emoji: '💳', color: '#fff', initialBalance: currentBalance, currentBalance, minPayment, paid: false, ...extra,
});

test('addMonths cruza años correctamente', () => {
  assert.equal(addMonths('2026-11', 1), '2026-12');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', 25), '2028-02');
});

test('formatMonthKey devuelve el mes en español', () => {
  assert.match(formatMonthKey('2027-03'), /^Marzo/);
  assert.equal(formatMonthKey('nope'), '');
});

test('sin ingreso, sin deudas o sin mes no hay ruta', () => {
  assert.equal(calculatePayoffPlan([debt(1, 1000, 100)], 0, 0, '2027-01').timeline.length, 0);
  assert.equal(calculatePayoffPlan([], 10000, 0, '2027-01').timeline.length, 0);
  assert.equal(calculatePayoffPlan([debt(1, 1000, 100)], 10000, 0, '').timeline.length, 0);
});

test('ataca primero la deuda con menor saldo (bola de nieve)', () => {
  const plan = calculatePayoffPlan([debt('a', 10000, 500), debt('b', 2000, 200)], 3000, 0, '2027-01');
  assert.equal(plan.nextTarget.id, 'b');
  assert.equal(plan.timeline[0].attack.id, 'b');
  // Mes 1: mínimos 700, extra 2300 → b liquidada (2000 - 200 - 1800)
  assert.deepEqual(plan.timeline[0].justPaid, ['Deuda b']);
  assert.equal(plan.timeline[0].badge, '✅ Deuda b → $0');
});

test('el pago total del mes nunca supera el presupuesto', () => {
  const plan = calculatePayoffPlan([debt('a', 9000, 300), debt('b', 4000, 250), debt('c', 700, 100)], 5000, 3500, '2027-01');
  for (const m of plan.timeline) assert.ok(m.paidThisMonth <= 1500 + 1e-6, `${m.date}: ${m.paidThisMonth}`);
  assert.ok(plan.finished);
  assert.equal(plan.timeline.at(-1).remaining, 0);
});

test('calcula la fecha de libertad y los meses', () => {
  // 31,500 de deuda con 15,000 al mes → 3 meses
  const plan = calculatePayoffPlan(
    [debt('a', 11000, 800), debt('b', 2500, 400), debt('c', 18000, 1500)],
    25000, 10000, '2027-01'
  );
  assert.equal(plan.months, 3);
  assert.equal(plan.freeMonth, '2027-03');
  assert.equal(plan.monthlyBudget, 15000);
});

test('si los gastos igualan al ingreso la ruta se marca como detenida', () => {
  const plan = calculatePayoffPlan([debt('a', 1000, 100)], 5000, 5000, '2027-01');
  assert.equal(plan.stalled, true);
  assert.equal(plan.finished, false);
  assert.equal(plan.timeline.length, 0);
});

test('respeta el límite de meses cuando el pago es muy bajo', () => {
  const plan = calculatePayoffPlan([debt('a', 1_000_000, 100)], 1000, 900, '2027-01', { maxMonths: 12 });
  assert.equal(plan.timeline.length, 12);
  assert.equal(plan.finished, false);
  assert.equal(plan.freeMonth, null);
});

test('ignora deudas pagadas o en cero', () => {
  const plan = calculatePayoffPlan([debt('a', 0, 100), debt('b', 500, 50, { paid: true }), debt('c', 300, 50)], 1000, 0, '2027-01');
  assert.equal(plan.timeline[0].debts.length, 1);
  assert.equal(plan.freeMonth, '2027-01');
});

test('convierte el CAT anual a tasa mensual efectiva', () => {
  assert.equal(monthlyRateFromCat(0), 0);
  assert.equal(monthlyRateFromCat(''), 0);
  // (1 + 1.00)^(1/12) − 1 ≈ 5.946 %
  assert.ok(Math.abs(monthlyRateFromCat(100) - 0.05946) < 0.00001);
  // Doce meses de la tasa mensual reconstruyen el CAT
  assert.ok(Math.abs((1 + monthlyRateFromCat(85)) ** 12 - 1.85) < 1e-9);
  assert.equal(monthlyInterest(10000, 100), 594.63);
});

test('los intereses hacen crecer la deuda y alargan la ruta', () => {
  const sin = calculatePayoffPlan([debt('a', 10000, 500)], 2000, 0, '2027-01');
  const con = calculatePayoffPlan([debt('a', 10000, 500, { annualRate: 85 })], 2000, 0, '2027-01');
  assert.equal(sin.totalInterest, 0);
  assert.equal(sin.months, 5);
  assert.ok(con.totalInterest > 0);
  assert.ok(con.months > sin.months);
  assert.ok(con.finished);
  // Lo pagado = deuda original + intereses
  assert.ok(Math.abs(con.totalPaid - (10000 + con.totalInterest)) < 0.05);
  assert.ok(con.timeline[0].interest > 0);
});

test('si el pago no cubre los intereses, la ruta se detiene por intereses', () => {
  const plan = calculatePayoffPlan([debt('a', 100000, 500, { annualRate: 100 })], 10000, 9000, '2027-01');
  assert.equal(plan.stalled, true);
  assert.equal(plan.stallReason, 'interest');
});

test('avalancha ataca primero el CAT más alto y paga menos intereses', () => {
  const debts = [
    debt('cara', 20000, 1000, { annualRate: 85 }),
    debt('barata', 3000, 400, { annualRate: 30 }),
  ];
  const snow = calculatePayoffPlan(debts, 15000, 10000, '2027-01', { strategy: 'snowball' });
  const aval = calculatePayoffPlan(debts, 15000, 10000, '2027-01', { strategy: 'avalanche' });
  assert.equal(snow.nextTarget.id, 'barata');
  assert.equal(aval.nextTarget.id, 'cara');
  assert.equal(aval.strategy, 'avalanche');
  assert.ok(aval.totalInterest < snow.totalInterest);
});

test('una estrategia desconocida usa bola de nieve', () => {
  const plan = calculatePayoffPlan([debt('a', 1000, 100)], 5000, 0, '2027-01', { strategy: 'otra' });
  assert.equal(plan.strategy, 'snowball');
});

test('daysSince y todayIso usan la fecha local', () => {
  const now = new Date(2026, 11, 18, 23, 30);
  assert.equal(todayIso(now), '2026-12-18');
  assert.equal(daysSince('2026-12-18', now), 0);
  assert.equal(daysSince('2026-12-05', now), 13);
  assert.equal(daysSince('2025-12-18', now), 365);
  assert.equal(daysSince('2026-12-25', now), 0); // futura
  assert.equal(daysSince('no-es-fecha', now), 0);
  assert.equal(daysSince(undefined, now), 0);
});

test('estimateBalanceToday suma el interés del CAT sin tocar el saldo guardado', () => {
  const now = new Date(2026, 11, 18);
  const d = debt('a', 20000, 600, { annualRate: 85, balanceDate: '2025-12-18' });
  const year = estimateBalanceToday(d, now);
  assert.equal(year.days, 365);
  assert.equal(year.saved, 20000);
  assert.equal(year.balance, 37000); // un año completo = saldo × (1 + CAT)
  assert.equal(year.interest, 17000);
  assert.equal(d.currentBalance, 20000);

  const twoWeeks = estimateBalanceToday({ ...d, balanceDate: '2026-12-04' }, now);
  assert.ok(twoWeeks.interest > 0 && twoWeeks.interest < monthlyInterest(20000, 85));

  // Sin CAT, saldo de hoy, pagada o sin saldo: no hay interés que sumar.
  assert.equal(estimateBalanceToday({ ...d, annualRate: 0 }, now).interest, 0);
  assert.equal(estimateBalanceToday({ ...d, balanceDate: '2026-12-18' }, now).balance, 20000);
  assert.equal(estimateBalanceToday({ ...d, paid: true }, now).balance, 0);
  assert.equal(estimateBalanceToday({ ...d, currentBalance: 0 }, now).balance, 0);
});

test('último y próximo corte según el día de corte', () => {
  const dec18 = new Date(2026, 11, 18);
  // Corte en 4 días: el último fue el mes pasado.
  assert.equal(lastCutoff(22, dec18), '2026-11-22');
  assert.equal(nextCutoff(22, dec18), '2026-12-22');
  // Corte hoy: cuenta como último y como próximo.
  assert.equal(lastCutoff(18, dec18), '2026-12-18');
  assert.equal(nextCutoff(18, dec18), '2026-12-18');
  // Corte que ya pasó este mes; el próximo cruza de año.
  assert.equal(lastCutoff(5, dec18), '2026-12-05');
  assert.equal(nextCutoff(5, dec18), '2027-01-05');
  assert.equal(lastCutoff(30, new Date(2027, 0, 5)), '2026-12-30');
  // Meses cortos: el día 31 cae en el último día del mes.
  assert.equal(nextCutoff(31, new Date(2027, 1, 10)), '2027-02-28');
  assert.equal(lastCutoff(31, new Date(2027, 2, 15)), '2027-02-28');
  // Sin día de corte o inválido.
  assert.equal(lastCutoff(0, dec18), '');
  assert.equal(nextCutoff(40, dec18), '');
  assert.equal(nextCutoff('x', dec18), '');
});

test('estimateBalanceAt proyecta el saldo a una fecha, p. ej. el próximo corte', () => {
  const d = debt('a', 20000, 600, { annualRate: 85, balanceDate: '2026-11-22' });
  assert.equal(daysBetween('2026-11-22', '2026-12-22'), 30);
  const atCut = estimateBalanceAt(d, '2026-12-22');
  assert.equal(atCut.days, 30);
  assert.ok(atCut.balance > estimateBalanceToday(d, new Date(2026, 11, 18)).balance);
  // Una fecha anterior al saldo no resta nada.
  assert.equal(estimateBalanceAt(d, '2026-11-01').balance, 20000);
});
