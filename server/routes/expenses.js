import { Router } from 'express';
import { query, one, run, newId } from '../db.js';
import { authMiddleware } from '../auth.js';
import { toAmount, cleanText, isIsoDate } from '../validate.js';

const router = Router();
router.use(authMiddleware);

const toExpense = (r) => ({
  id: r.id,
  amount: Number(r.amount) || 0,
  category: r.category,
  description: r.description || '',
  date: r.date,
  isRecurring: !!r.is_recurring,
  createdAt: r.created_at,
});

router.get('/', async (req, res) => {
  try {
    const { month, dateFrom, dateTo } = req.query;
    let sql = 'SELECT * FROM expenses WHERE user_id = $1';
    const params = [req.user.userId];
    if (month) {
      sql += ' AND date LIKE $2';
      params.push(String(month) + '%');
    } else if (dateFrom && dateTo) {
      sql += ' AND date >= $2 AND date <= $3';
      params.push(String(dateFrom), String(dateTo));
    }
    sql += ' ORDER BY date DESC, created_at DESC';
    const rows = await query(sql, params);
    res.json(rows.map(toExpense));
  } catch (err) {
    console.error('GET expenses error:', err);
    res.status(500).json({ error: 'Error al leer gastos' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { amount, category, description, date, isRecurring } = req.body || {};
    const amt = toAmount(amount);
    const cat = cleanText(category, 64);
    if (!amt || !cat || !isIsoDate(date)) {
      return res.status(400).json({ error: 'Monto, categoría y fecha (AAAA-MM-DD) son requeridos' });
    }
    const id = newId();
    await run(
      'INSERT INTO expenses (id, user_id, amount, category, description, date, is_recurring) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [id, req.user.userId, amt, cat, cleanText(description, 120), date, isRecurring ? 1 : 0]
    );
    const row = await one('SELECT * FROM expenses WHERE id = $1', [id]);
    res.status(201).json(toExpense(row));
  } catch (err) {
    console.error('POST expense error:', err);
    res.status(500).json({ error: 'Error al crear gasto' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { amount, category, description, date, isRecurring } = req.body || {};
    const existing = await one('SELECT * FROM expenses WHERE id = $1 AND user_id = $2', [req.params.id, req.user.userId]);
    if (!existing) return res.status(404).json({ error: 'Gasto no encontrado' });

    const updates = [];
    const params = [];
    const set = (col, val) => { params.push(val); updates.push(`${col} = $${params.length}`); };

    if (amount !== undefined) {
      const amt = toAmount(amount);
      if (!amt) return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
      set('amount', amt);
    }
    if (category !== undefined) {
      const cat = cleanText(category, 64);
      if (!cat) return res.status(400).json({ error: 'La categoría es requerida' });
      set('category', cat);
    }
    if (description !== undefined) set('description', cleanText(description, 120));
    if (date !== undefined) {
      if (!isIsoDate(date)) return res.status(400).json({ error: 'Fecha inválida' });
      set('date', date);
    }
    if (isRecurring !== undefined) set('is_recurring', isRecurring ? 1 : 0);

    if (updates.length) {
      params.push(req.params.id, req.user.userId);
      await run(
        `UPDATE expenses SET ${updates.join(', ')} WHERE id = $${params.length - 1} AND user_id = $${params.length}`,
        params
      );
    }
    const row = await one('SELECT * FROM expenses WHERE id = $1', [req.params.id]);
    res.json(toExpense(row));
  } catch (err) {
    console.error('PUT expense error:', err);
    res.status(500).json({ error: 'Error al actualizar gasto' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await run('DELETE FROM expenses WHERE id = $1 AND user_id = $2', [req.params.id, req.user.userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Gasto no encontrado' });
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE expense error:', err);
    res.status(500).json({ error: 'Error al eliminar gasto' });
  }
});

export default router;
