import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { one, run, newId } from './db.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[\p{L}\p{N}._-]{3,32}$/u;
const TOKEN_TTL = '30d';

// ─── Secreto JWT ───
// Usa JWT_SECRET si está definido. Si no, genera uno aleatorio una sola vez y lo
// guarda en la base de datos, así nunca se firma con un valor público del repo.
let secretPromise;

export function getJwtSecret() {
  if (process.env.JWT_SECRET) return Promise.resolve(process.env.JWT_SECRET);
  if (!secretPromise) {
    secretPromise = (async () => {
      const generated = crypto.randomBytes(48).toString('hex');
      await run(
        'INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING',
        ['jwt_secret', generated]
      );
      const row = await one('SELECT value FROM app_settings WHERE key = $1', ['jwt_secret']);
      return row.value;
    })().catch((err) => {
      secretPromise = null;
      throw err;
    });
  }
  return secretPromise;
}

async function signToken(user) {
  const secret = await getJwtSecret();
  return jwt.sign(
    { userId: user.id, email: user.email, username: user.username },
    secret,
    { expiresIn: TOKEN_TTL }
  );
}

async function verifyToken(header) {
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    const secret = await getJwtSecret();
    return jwt.verify(header.slice(7), secret);
  } catch {
    return null;
  }
}

// ─── Límite de intentos (en memoria) ───
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map();

function tooManyAttempts(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) return false;
  return entry.count >= MAX_ATTEMPTS;
}

function registerAttempt(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (now > v.resetAt) attempts.delete(k);
  }
}

const normalizeEmail = (v) => String(v || '').trim().toLowerCase();
const publicUser = (u) => ({ id: u.id, email: u.email, username: u.username });

// Signup
router.post('/signup', async (req, res) => {
  try {
    if (process.env.ALLOW_SIGNUP === 'false') {
      return res.status(403).json({ error: 'El registro de cuentas nuevas está desactivado' });
    }
    const email = normalizeEmail(req.body?.email);
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    if (!email || !username || !password) {
      return res.status(400).json({ error: 'Email, usuario y contraseña son requeridos' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'El email no es válido' });
    }
    if (!USERNAME_RE.test(username)) {
      return res.status(400).json({ error: 'El usuario debe tener de 3 a 32 letras, números, punto, guion o guion bajo' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
    }
    const key = 'signup:' + req.ip;
    if (tooManyAttempts(key)) {
      return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
    }
    registerAttempt(key);

    const existing = await one(
      'SELECT id FROM users WHERE lower(email) = $1 OR lower(username) = lower($2)',
      [email, username]
    );
    if (existing) {
      return res.status(409).json({ error: 'Email o usuario ya registrado' });
    }
    const hash = await bcrypt.hash(password, 10);
    const user = { id: newId(), email, username };
    await run(
      'INSERT INTO users (id, email, username, password_hash) VALUES ($1, $2, $3, $4)',
      [user.id, email, username, hash]
    );
    res.status(201).json({ token: await signToken(user), user });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña son requeridos' });
    }
    const key = 'login:' + req.ip + ':' + email;
    if (tooManyAttempts(key)) {
      return res.status(429).json({ error: 'Demasiados intentos fallidos. Espera 15 minutos.' });
    }
    const user = await one('SELECT * FROM users WHERE lower(email) = $1', [email]);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      registerAttempt(key);
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }
    attempts.delete(key);
    res.json({ token: await signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Usuario actual
router.get('/me', async (req, res) => {
  try {
    const payload = await verifyToken(req.headers.authorization);
    if (!payload) return res.status(401).json({ error: 'Token inválido' });
    const user = await one('SELECT id, email, username, created_at FROM users WHERE id = $1', [payload.userId]);
    if (!user) return res.status(401).json({ error: 'Usuario no encontrado' });
    res.json({ user });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;

// Middleware JWT para rutas protegidas
export async function authMiddleware(req, res, next) {
  const payload = await verifyToken(req.headers.authorization);
  if (!payload) return res.status(401).json({ error: 'No autorizado' });
  req.user = payload;
  next();
}
