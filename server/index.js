import { createApp } from './app.js';
import { getDb } from './db.js';

const PORT = Number(process.env.PORT) || 3103;
const HOST = process.env.HOST || '0.0.0.0';

// Si PostgreSQL aún no está listo, el servidor arranca igual y reintenta
// la conexión (y la migración) en la siguiente petición.
getDb().catch((err) => {
  console.error('No se pudo conectar a PostgreSQL todavía (revisa DATABASE_URL):', err.message);
});

createApp().listen(PORT, HOST, () => {
  console.log(`Debt Tracker corriendo en http://${HOST}:${PORT}`);
});
