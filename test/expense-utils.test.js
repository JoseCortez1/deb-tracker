import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeExpensesSummary, getAllCategories, getCategoryIcon, getCategoryLabel, isDateInRange, sortExpensesByDateDesc,
} from '../src/features/expenses/utils/expense.utils.js';

const customs = [{ id: 'c1', name: 'Mascotas', icon: '🐾' }];

test('incluye las categorías personalizadas', () => {
  const all = getAllCategories(customs);
  assert.ok(all.includes('food'));
  assert.ok(all.includes('debt'));
  assert.equal(all.at(-1), 'c1');
  assert.equal(getCategoryLabel('c1', customs), 'Mascotas');
  assert.equal(getCategoryIcon('c1', customs), '🐾');
  assert.equal(getCategoryLabel('food'), 'Comida y restaurantes');
  assert.equal(getCategoryLabel('borrada', customs), 'Categoría eliminada');
});

test('rango de fechas con extremos opcionales', () => {
  assert.ok(isDateInRange('2026-12-10', '2026-12-01', '2026-12-31'));
  assert.ok(isDateInRange('2026-12-10', '2026-12-01', ''));
  assert.ok(isDateInRange('2026-12-10', '', '2026-12-10'));
  assert.ok(!isDateInRange('2026-11-30', '2026-12-01', ''));
  assert.ok(!isDateInRange('2027-01-01', '', '2026-12-31'));
});

test('resumen de gastos', () => {
  const list = [
    { amount: 100, category: 'food', isRecurring: false },
    { amount: 300, category: 'c1', isRecurring: true },
    { amount: 50, category: 'food', isRecurring: true },
  ];
  const s = computeExpensesSummary(list, customs);
  assert.equal(s.total, 450);
  assert.equal(s.recurringTotal, 350);
  assert.equal(s.count, 3);
  assert.equal(s.topCategory.label, 'Mascotas');
});

test('ordena por fecha y luego por creación, del más reciente al más antiguo', () => {
  const sorted = sortExpensesByDateDesc([
    { id: 1, date: '2026-12-01', createdAt: '2026-12-01 10:00' },
    { id: 2, date: '2026-12-05', createdAt: '2026-12-05 09:00' },
    { id: 3, date: '2026-12-05', createdAt: '2026-12-05 11:00' },
  ]);
  assert.deepEqual(sorted.map((e) => e.id), [3, 2, 1]);
});
