import { Router } from 'express';
import { one, run, newId } from '../db.js';
import { authMiddleware } from '../auth.js';

const router = Router();
router.use(authMiddleware);

const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_VALUE_LENGTH = 100_000;

router.param('key', (req, res, next, key) => {
  if (!KEY_RE.test(key)) return res.status(400).json({ error: 'Clave de configuración inválida' });
  next();
});

router.get('/:key', async (req, res) => {
  try {
    const row = await one('SELECT value FROM user_config WHERE user_id = $1 AND key = $2', [req.user.userId, req.params.key]);
    res.json({ key: req.params.key, value: row ? row.value : null });
  } catch (err) {
    console.error('GET config error:', err);
    res.status(500).json({ error: 'Error al leer config' });
  }
});

router.put('/:key', async (req, res) => {
  try {
    const value = String(req.body?.value ?? '');
    if (value.length > MAX_VALUE_LENGTH) return res.status(413).json({ error: 'Valor demasiado grande' });
    await run(
      `INSERT INTO user_config (id, user_id, key, value) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value`,
      [newId(), req.user.userId, req.params.key, value]
    );
    res.json({ key: req.params.key, value });
  } catch (err) {
    console.error('PUT config error:', err);
    res.status(500).json({ error: 'Error al guardar config' });
  }
});

export default router;
