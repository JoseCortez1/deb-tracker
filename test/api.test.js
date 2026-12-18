/**
 * Pruebas de la API contra PostgreSQL. Necesitan TEST_DATABASE_URL
 * (p. ej. postgresql://deb_tracker:deb_tracker_2026@localhost:5432/deb_tracker);
 * sin ella se omiten.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

const DB_URL = process.env.TEST_DATABASE_URL;
const skip = DB_URL ? false : 'define TEST_DATABASE_URL para probar la API';

let server;
let base;
let closeDb;

before(async () => {
  if (!DB_URL) return;
  process.env.DATABASE_URL = DB_URL;
  delete process.env.JWT_SECRET;
  const { createApp } = await import('../server/app.js');
  ({ closeDb } = await import('../server/db.js'));
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((r) => server.close(r));
  if (closeDb) await closeDb();
});

async function call(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function signup() {
  const id = Math.random().toString(36).slice(2, 10);
  const res = await call('POST', '/api/auth/signup', {
    body: { email: `User_${id}@Example.com`, username: `user_${id}`, password: 'supersecret1' },
  });
  assert.equal(res.status, 201);
  return { ...res.data, email: `user_${id}@example.com` };
}

test('health', { skip }, async () => {
  const res = await call('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.ok, true);
});

test('registro, login (email sin distinguir mayúsculas) y /me', { skip }, async () => {
  const { token, email } = await signup();
  assert.ok(token);
  const login = await call('POST', '/api/auth/login', { body: { email: email.toUpperCase(), password: 'supersecret1' } });
  assert.equal(login.status, 200);
  const me = await call('GET', '/api/auth/me', { token: login.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, email);
  const bad = await call('POST', '/api/auth/login', { body: { email, password: 'incorrecta' } });
  assert.equal(bad.status, 401);
});

test('rutas protegidas sin token o con token falso', { skip }, async () => {
  assert.equal((await call('GET', '/api/debts')).status, 401);
  assert.equal((await call('GET', '/api/debts', { token: 'falso' })).status, 401);
});

test('CRUD de deudas con todos los campos', { skip }, async () => {
  const { token } = await signup();
  const created = await call('POST', '/api/debts', {
    token, body: { name: 'Tarjeta', emoji: '💳', initialBalance: 5000, currentBalance: 4200, minPayment: 500, annualRate: 85.5, color: '#f0c040' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.currentBalance, 4200);
  assert.equal(created.data.annualRate, 85.5);
  assert.match(created.data.balanceDate, /^\d{4}-\d{2}-\d{2}$/); // hoy, si no se envía
  const { id } = created.data;

  // Fecha del saldo: se guarda si es válida y no futura; si no, se conserva.
  const dated = await call('PUT', '/api/debts/' + id, { token, body: { currentBalance: 4100, balanceDate: '2026-11-05' } });
  assert.equal(dated.data.balanceDate, '2026-11-05');
  assert.equal(dated.data.currentBalance, 4100);
  const paidOnly = await call('PUT', '/api/debts/' + id, { token, body: { currentBalance: 3900 } });
  assert.equal(paidOnly.data.balanceDate, '2026-11-05');
  assert.equal(created.data.cutoffDay, 0);
  const cut = await call('PUT', '/api/debts/' + id, { token, body: { cutoffDay: 22 } });
  assert.equal(cut.data.cutoffDay, 22);
  assert.equal((await call('PUT', '/api/debts/' + id, { token, body: { name: 'Tarjeta' } })).data.cutoffDay, 22);
  assert.equal((await call('PUT', '/api/debts/' + id, { token, body: { cutoffDay: 40 } })).data.cutoffDay, 0);
  for (const bad of ['2999-01-01', '2026-02-30', '05/11/2026', 'x']) {
    const r = await call('PUT', '/api/debts/' + id, { token, body: { balanceDate: bad } });
    assert.equal(r.data.balanceDate, '2026-11-05', bad);
  }

  const updated = await call('PUT', '/api/debts/' + id, { token, body: { initialBalance: 6000, currentBalance: 0, paid: true } });
  assert.equal(updated.data.initialBalance, 6000);
  assert.equal(updated.data.currentBalance, 0);
  assert.equal(updated.data.paid, true);
  assert.equal(updated.data.minPayment, 500);
  assert.equal(updated.data.annualRate, 85.5);
  const rate = await call('PUT', '/api/debts/' + id, { token, body: { annualRate: 5000 } });
  assert.equal(rate.data.annualRate, 999.99);

  // Otro usuario no puede tocarla
  const other = await signup();
  assert.equal((await call('PUT', '/api/debts/' + id, { token: other.token, body: { name: 'x' } })).status, 404);
  assert.equal((await call('DELETE', '/api/debts/' + id, { token: other.token })).status, 404);

  assert.equal((await call('DELETE', '/api/debts/' + id, { token })).status, 200);
  assert.deepEqual((await call('GET', '/api/debts', { token })).data, []);
});

test('configuración: guarda, sobrescribe y valida la clave', { skip }, async () => {
  const { token } = await signup();
  assert.equal((await call('GET', '/api/config/income', { token })).data.value, null);
  await call('PUT', '/api/config/income', { token, body: { value: '20000' } });
  await call('PUT', '/api/config/income', { token, body: { value: '25000' } });
  assert.equal((await call('GET', '/api/config/income', { token })).data.value, '25000');
  assert.equal((await call('PUT', '/api/config/clave%20mala', { token, body: { value: 'x' } })).status, 400);
});

test('gastos y categorías personalizadas', { skip }, async () => {
  const { token } = await signup();
  const cat = await call('POST', '/api/categories', { token, body: { name: 'Mascotas', icon: '🐾' } });
  assert.equal(cat.status, 201);
  assert.equal((await call('POST', '/api/categories', { token, body: { name: 'mascotas' } })).status, 409);

  const bad = await call('POST', '/api/expenses', { token, body: { amount: 0, category: 'food', date: '2026-12-01' } });
  assert.equal(bad.status, 400);
  const exp = await call('POST', '/api/expenses', {
    token, body: { amount: 350.5, category: cat.data.id, description: 'Croquetas', date: '2026-12-01', isRecurring: true },
  });
  assert.equal(exp.status, 201);
  assert.equal(exp.data.isRecurring, true);
  assert.ok(exp.data.createdAt);

  const noop = await call('PUT', '/api/expenses/' + exp.data.id, { token, body: {} });
  assert.equal(noop.status, 200);
  const upd = await call('PUT', '/api/expenses/' + exp.data.id, { token, body: { amount: 400 } });
  assert.equal(upd.data.amount, 400);

  const list = await call('GET', '/api/expenses?month=2026-12', { token });
  assert.equal(list.data.length, 1);
  assert.equal((await call('DELETE', '/api/expenses/' + exp.data.id, { token })).status, 200);
});

test('rutas /api desconocidas responden JSON 404', { skip }, async () => {
  const res = await call('GET', '/api/no-existe');
  assert.equal(res.status, 404);
  assert.ok(res.data.error);
});
