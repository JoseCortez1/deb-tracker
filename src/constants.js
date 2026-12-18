/** Colores para deudas nuevas (se ciclan). */
export const EXTRA_DEBT_COLORS = [
  '#f0c040',
  '#4a8cf7',
  '#a78bfa',
  '#e05a6b',
  '#4fd1a5',
  '#f472b6',
  '#22d3ee',
  '#fb923c',
];

/** Conceptos iniciales del presupuesto mensual. */
export const DEFAULT_BUDGET_ITEMS = [
  { name: 'Renta', emoji: '🏠', amount: 0 },
  { name: 'Despensa', emoji: '🛒', amount: 0 },
  { name: 'Transporte', emoji: '🚗', amount: 0 },
  { name: 'Servicios', emoji: '💡', amount: 0 },
  { name: 'Suscripciones', emoji: '📺', amount: 0 },
  { name: 'Gasolina', emoji: '⛽', amount: 0 },
];

/** [id, emoji, etiqueta accesible] — en móvil solo se muestra el emoji */
export const TABS = [
  ['dashboard', '📊', 'Dashboard'],
  ['debts', '💳', 'Deudas'],
  ['charts', '📈', 'Gráficas'],
  ['timeline', '🗺️', 'Ruta'],
  ['expenses', '💸', 'Gastos'],
  ['settings', '⚙️', 'Config'],
];
