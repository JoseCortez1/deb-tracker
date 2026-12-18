import { Router } from 'express';
import { query, one, run, newId } from '../db.js';
import { authMiddleware } from '../auth.js';
import { toAmount, toRate, cleanText, toPastIsoDate, todayIsoUtc, toCutoffDay } from '../validate.js';

const router = Router();
router.use(authMiddleware);

const toDebt = (r) => ({
  id: r.id,
  name: r.name,
  emoji: r.emoji || '💳',
  iconUrl: r.icon_url || '',
  initialBalance: Number(r.initial_balance) || 0,
  currentBalance: Number(r.current_balance) || 0,
  minPayment: Number(r.min_payment) || 0,
  annualRate: Number(r.annual_rate) || 0,
  balanceDate: r.balance_date || '',
  cutoffDay: Number(r.cutoff_day) || 0,
  color: r.color || '#6b7280',
  paid: !!r.paid,
  createdAt: r.created_at,
});

const MAX_ICON_LENGTH = 1_200_000; // ~800 KB en base64

function cleanIcon(v) {
  const s = String(v || '');
  if (!s) return '';
  if (!s.startsWith('data:image/png') && !s.startsWith('data:image/svg+xml')) return '';
  return s.length <= MAX_ICON_LENGTH ? s : '';
}

router.get('/', async (req, res) => {
  try {
    const rows = await query(
      'SELECT * FROM debts WHERE user_id = $1 ORDER BY paid ASC, created_at ASC',
      [req.user.userId]
    );
    res.json(rows.map(toDebt));
  } catch (err) {
    console.error('GET debts error:', err);
    res.status(500).json({ error: 'Error al leer deudas' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name, emoji, iconUrl, initialBalance, currentBalance, minPayment, annualRate, balanceDate, cutoffDay, color } = req.body || {};
    const cleanName = cleanText(name, 60);
    if (!cleanName) return res.status(400).json({ error: 'El nombre es requerido' });
    const initial = toAmount(initialBalance);
    const current = currentBalance === undefined || currentBalance === '' ? initial : toAmount(currentBalance);
    const id = newId();
    await run(
      `INSERT INTO debts (id, user_id, name, emoji, icon_url, initial_balance, current_balance, min_payment, annual_rate, color, paid, balance_date, cutoff_day)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        id, req.user.userId, cleanName, cleanText(emoji, 16) || '💳', cleanIcon(iconUrl),
        initial, current, toAmount(minPayment), toRate(annualRate), cleanText(color, 16) || '#6b7280',
        current === 0 && initial > 0 ? 1 : 0,
        toPastIsoDate(balanceDate) || todayIsoUtc(),
        toCutoffDay(cutoffDay),
      ]
    );
    const row = await one('SELECT * FROM debts WHERE id = $1', [id]);
    res.status(201).json(toDebt(row));
  } catch (err) {
    console.error('POST debt error:', err);
    res.status(500).json({ error: 'Error al crear deuda' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const existing = await one('SELECT * FROM debts WHERE id = $1 AND user_id = $2', [req.params.id, req.user.userId]);
    if (!existing) return res.status(404).json({ error: 'Deuda no encontrada' });
    const b = req.body || {};
    await run(
      `UPDATE debts SET name=$1, emoji=$2, icon_url=$3, initial_balance=$4, current_balance=$5,
         min_payment=$6, color=$7, paid=$8, annual_rate=$9, balance_date=$10, cutoff_day=$11
       WHERE id=$12 AND user_id=$13`,
      [
        cleanText(b.name, 60) || existing.name,
        b.emoji !== undefined ? cleanText(b.emoji, 16) || '💳' : existing.emoji,
        b.iconUrl !== undefined ? cleanIcon(b.iconUrl) : existing.icon_url,
        b.initialBalance !== undefined ? toAmount(b.initialBalance) : existing.initial_balance,
        b.currentBalance !== undefined ? toAmount(b.currentBalance) : existing.current_balance,
        b.minPayment !== undefined ? toAmount(b.minPayment) : existing.min_payment,
        cleanText(b.color, 16) || existing.color,
        b.paid !== undefined ? (b.paid ? 1 : 0) : existing.paid,
        b.annualRate !== undefined ? toRate(b.annualRate) : existing.annual_rate,
        // Solo cambia si se envía una fecha válida; el cliente la manda al
        // capturar un saldo nuevo (los abonos desde gastos la conservan).
        toPastIsoDate(b.balanceDate) || existing.balance_date || todayIsoUtc(),
        b.cutoffDay !== undefined ? toCutoffDay(b.cutoffDay) : Number(existing.cutoff_day) || 0,
        req.params.id,
        req.user.userId,
      ]
    );
    const row = await one('SELECT * FROM debts WHERE id = $1', [req.params.id]);
    res.json(toDebt(row));
  } catch (err) {
    console.error('PUT debt error:', err);
    res.status(500).json({ error: 'Error al actualizar deuda' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await run('DELETE FROM debts WHERE id = $1 AND user_id = $2', [req.params.id, req.user.userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Deuda no encontrada' });
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE debt error:', err);
    res.status(500).json({ error: 'Error al eliminar deuda' });
  }
});

export default router;
