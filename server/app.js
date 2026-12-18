import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import authRouter from './auth.js';
import expensesRouter from './routes/expenses.js';
import debtsRouter from './routes/debts.js';
import categoriesRouter from './routes/categories.js';
import configRouter from './routes/config.js';
import { getDb } from './db.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(dir, '..', 'dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Detrás de un proxy inverso (nginx/caddy) para que req.ip sea la IP real.
  app.set('trust proxy', 1);
  // Los iconos de deudas viajan como data URL (hasta ~800 KB).
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (req, res) => {
    try {
      const db = await getDb();
      await db.query('SELECT 1');
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/expenses', expensesRouter);
  app.use('/api/debts', debtsRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/config', configRouter);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

  // SPA compilada por Vite
  app.use(express.static(distPath, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => {
    const indexFile = path.join(distPath, 'index.html');
    if (!fs.existsSync(indexFile)) {
      return res.status(503).send('Falta compilar el frontend: ejecuta "npm run build".');
    }
    res.set('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });

  // Errores no controlados (JSON mal formado, cuerpo demasiado grande, etc.)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error('Unhandled error:', err);
    res.status(status).json({
      error: status === 413 ? 'El contenido es demasiado grande' : status < 500 ? 'Petición inválida' : 'Error interno',
    });
  });

  return app;
}
