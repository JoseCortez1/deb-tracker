# Deb Tracker · Plan de Liquidación

App web para salir de deudas: registras tus deudas, tu ingreso y tus gastos de vida, y la app calcula tu **ruta de pago mes a mes con el método bola de nieve** y la fecha en que quedas libre. Incluye un registro de gastos para conocer tus hábitos.

Producción: https://deb-tracker.educortez.com

## Funciones

- **Cuentas de usuario** (email + contraseña). Cada quien ve solo sus datos; todo se guarda en PostgreSQL.
- **Deudas**: saldo inicial, saldo actual, pago mínimo, emoji o icono PNG/SVG. Se editan en línea, se marcan como pagadas y se eliminan.
- **Dashboard**: total restante, progreso global, dinero disponible para atacar, próximo objetivo y fecha estimada de libertad.
- **Ruta al $0**: plan bola de nieve. Cada mes se pagan los mínimos y todo lo que sobra va a la deuda más chica; cuando se liquida, su mínimo se suma al siguiente ataque. Cada mes se puede marcar como cumplido.
- **Gráficas**: saldo inicial vs actual, distribución de la deuda y flujo mensual.
- **Gastos**: registro con categorías predefinidas y personalizadas, filtros por mes, rango de fechas, categoría y recurrencia. Un gasto puede registrarse como **abono a una deuda** y baja su saldo.
- **Configuración**: ingreso neto, mes de inicio del plan, presupuesto de gastos de vida por concepto y notas de tus cuentas bancarias.

## Stack

- Frontend: React 18 + Vite 6, Chart.js.
- Backend: Express 4 + PostgreSQL (`pg`), JWT (`jsonwebtoken`) y `bcryptjs`.
- Un solo proceso: Express sirve la API en `/api` y la SPA compilada de `dist/`.

## Requisitos

- Node.js 20 o superior.
- PostgreSQL 14 o superior. Las tablas se crean y migran solas al arrancar.

## Desarrollo local

```bash
npm install
```

Crea la base de datos (ajusta usuario y contraseña):

```bash
sudo -u postgres psql -c "CREATE USER deb_tracker WITH PASSWORD 'deb_tracker_2026';" -c "CREATE DATABASE deb_tracker OWNER deb_tracker;"
```

En una terminal, la API (puerto 3103, se reinicia al guardar):

```bash
npm run dev:server
```

En otra, el frontend con recarga en caliente (Vite reenvía `/api` al puerto 3103):

```bash
npm run dev
```

## Producción

```bash
npm ci
npm run build
npm start
```

`npm start` levanta Express en `PORT` (3103 por defecto) y sirve la app compilada y la API. No uses `vite preview` en producción: no sirve la API.

### Variables de entorno

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `PORT` | `3103` | Puerto HTTP. |
| `HOST` | `0.0.0.0` | Interfaz donde escucha. |
| `DATABASE_URL` | `postgresql://deb_tracker:deb_tracker_2026@localhost:5432/deb_tracker` | Conexión a PostgreSQL. **En producción define la tuya con una contraseña propia.** |
| `JWT_SECRET` | *(generado)* | Secreto para firmar sesiones. Si no lo defines, se genera uno aleatorio la primera vez y se guarda en la tabla `app_settings`. |
| `ALLOW_SIGNUP` | `true` | Pon `false` para cerrar el registro de cuentas nuevas. |

Hay un ejemplo en `.env.example`. Para cargarlo: `node --env-file=.env server/index.js`.

La app está pensada para correr detrás de un proxy inverso (nginx, Caddy) con HTTPS. `GET /api/health` responde `{ "ok": true }` cuando la base de datos está disponible.

## Pruebas

```bash
npm test
```

Corre las pruebas de la ruta de pago y de los gastos. Las pruebas de la API necesitan una base de datos de prueba:

```bash
TEST_DATABASE_URL=postgresql://deb_tracker:deb_tracker_2026@localhost:5432/deb_tracker npm test
```

GitHub Actions (`.github/workflows/ci.yml`) compila y corre todas las pruebas, con PostgreSQL, en cada push y pull request. El despliegue lo hace el auto-deploy del VPS al hacer push a `main`.

## API

Todas las rutas, salvo `/api/auth/*` y `/api/health`, piden `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Crea cuenta `{ email, username, password }` (contraseña de 8+ caracteres). |
| `POST` | `/api/auth/login` | Inicia sesión `{ email, password }`. Máximo 10 intentos fallidos cada 15 min. |
| `GET` | `/api/auth/me` | Usuario actual. |
| `GET` `POST` | `/api/debts` | Lista o crea deudas. |
| `PUT` `DELETE` | `/api/debts/:id` | Actualiza (solo los campos enviados) o elimina. |
| `GET` `POST` | `/api/expenses` | Lista (`?month=AAAA-MM` o `?dateFrom=&dateTo=`) o crea gastos. |
| `PUT` `DELETE` | `/api/expenses/:id` | Actualiza o elimina un gasto. |
| `GET` `POST` | `/api/categories` | Categorías personalizadas. |
| `DELETE` | `/api/categories/:id` | Elimina una categoría. |
| `GET` `PUT` | `/api/config/:key` | Configuración por usuario (`income`, `budget`, `startMonth`, `completedMonths`, `userAccounts`). |

## Estructura

```
server/            API Express
  app.js           rutas, archivos estáticos y manejo de errores
  index.js         arranque
  db.js            conexión y migraciones de PostgreSQL
  auth.js          registro, login y middleware JWT
  routes/          deudas, gastos, categorías y configuración
src/
  App.jsx          layout, pestañas y modales
  hooks/           usePlanData: carga y guardado de deudas y configuración
  views/           Dashboard, Deudas, Gráficas, Ruta y Configuración
  features/expenses/  módulo de gastos
  utils/payoff.js  cálculo de la ruta bola de nieve
test/              pruebas con node:test
```
