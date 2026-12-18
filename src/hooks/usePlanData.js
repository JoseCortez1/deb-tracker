import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { DEFAULT_BUDGET_ITEMS, EXTRA_DEBT_COLORS } from '../constants.js';
import { addMonths, monthKeyFromDate, todayIso } from '../utils/payoff.js';

const CONFIG_KEYS = ['income', 'expenses', 'budget', 'userAccounts', 'startMonth', 'completedMonths', 'strategy'];
const STRATEGY_KEYS = ['snowball', 'avalanche'];
const SAVE_DELAY = 600;
const MONTH_RE = /^\d{4}-\d{2}$/;

function parseJson(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

const defaultBudget = () => DEFAULT_BUDGET_ITEMS.map((i) => ({ ...i }));

/**
 * Guarda un valor de configuración en el servidor (con debounce) cada vez que
 * cambia. El primer valor tras la carga se toma como «ya guardado», así no se
 * reescribe nada solo por abrir la app.
 */
function usePersistedConfig(key, serialized, ready, onError) {
  const lastSaved = useRef(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (!ready) {
      lastSaved.current = null;
      return undefined;
    }
    if (lastSaved.current === null) {
      lastSaved.current = serialized;
      return undefined;
    }
    if (serialized === lastSaved.current) return undefined;
    const timer = setTimeout(() => {
      api.put('/api/config/' + key, { value: serialized })
        .then(() => { lastSaved.current = serialized; })
        .catch((err) => onErrorRef.current?.(err));
    }, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [key, serialized, ready]);
}

export function usePlanData() {
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');

  const [debts, setDebts] = useState([]);
  const [income, setIncome] = useState(0);
  const [budgetItems, setBudgetItems] = useState(defaultBudget);
  const [userAccounts, setUserAccounts] = useState([]);
  const [startMonth, setStartMonth] = useState(() => monthKeyFromDate());
  const [completedMonths, setCompletedMonths] = useState([]);
  const [strategy, setStrategy] = useState('snowball');

  const debtsRef = useRef(debts);
  debtsRef.current = debts;

  const reportSaveError = useCallback((err) => {
    setSaveError(err?.message || 'No se pudo guardar. Revisa tu conexión.');
  }, []);

  // ─── Carga inicial ───
  const load = useCallback(async () => {
    setStatus('loading');
    setLoadError('');
    try {
      const [debtRows, ...values] = await Promise.all([
        api.get('/api/debts'),
        ...CONFIG_KEYS.map((k) => api.get('/api/config/' + k).then((r) => r.value)),
      ]);
      const cfg = Object.fromEntries(CONFIG_KEYS.map((k, i) => [k, values[i]]));

      let budget = parseJson(cfg.budget, null);
      if (!Array.isArray(budget) || budget.length === 0) {
        // Versiones anteriores guardaban un solo total en «expenses».
        const legacy = Number(cfg.expenses) || 0;
        budget = legacy > 0 ? [{ name: 'Gastos de vida', emoji: '🏠', amount: legacy }] : defaultBudget();
      }
      const start = MONTH_RE.test(cfg.startMonth || '') ? cfg.startMonth : monthKeyFromDate();
      const completedRaw = parseJson(cfg.completedMonths, []);
      // Antes se guardaba el índice del mes; ahora la clave AAAA-MM.
      const completed = (Array.isArray(completedRaw) ? completedRaw : [])
        .map((v) => (typeof v === 'number' ? addMonths(start, v) : String(v)))
        .filter((v) => MONTH_RE.test(v));
      const accounts = parseJson(cfg.userAccounts, []);

      setDebts(Array.isArray(debtRows) ? debtRows : []);
      setIncome(Math.max(0, Number(cfg.income) || 0));
      setBudgetItems(budget);
      setUserAccounts(Array.isArray(accounts) ? accounts : []);
      setStartMonth(start);
      setCompletedMonths(completed);
      setStrategy(STRATEGY_KEYS.includes(cfg.strategy) ? cfg.strategy : 'snowball');
      setStatus('ready');
    } catch (err) {
      setLoadError(err.message || 'No se pudieron cargar tus datos');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // ─── Configuración persistida ───
  const ready = status === 'ready';
  usePersistedConfig('income', String(income), ready, reportSaveError);
  usePersistedConfig('budget', JSON.stringify(budgetItems), ready, reportSaveError);
  usePersistedConfig('userAccounts', JSON.stringify(userAccounts), ready, reportSaveError);
  usePersistedConfig('startMonth', startMonth, ready, reportSaveError);
  usePersistedConfig('completedMonths', JSON.stringify(completedMonths), ready, reportSaveError);
  usePersistedConfig('strategy', strategy, ready, reportSaveError);

  // ─── Deudas: cambios agrupados por deuda y enviados con debounce ───
  const pending = useRef(new Map());

  const flushDebt = useCallback((id) => {
    const entry = pending.current.get(id);
    if (!entry) return Promise.resolve();
    clearTimeout(entry.timer);
    pending.current.delete(id);
    return api.put('/api/debts/' + id, entry.patch).catch(reportSaveError);
  }, [reportSaveError]);

  const queueDebtSave = useCallback((id, patch) => {
    const entry = pending.current.get(id) || { patch: {}, timer: null };
    clearTimeout(entry.timer);
    entry.patch = { ...entry.patch, ...patch };
    entry.timer = setTimeout(() => flushDebt(id), SAVE_DELAY);
    pending.current.set(id, entry);
  }, [flushDebt]);

  // Al salir (logout) se envían los cambios pendientes.
  useEffect(() => () => {
    for (const id of [...pending.current.keys()]) flushDebt(id);
  }, [flushDebt]);

  const patchDebt = useCallback((id, rawPatch) => {
    const debt = debtsRef.current.find((d) => d.id === id);
    if (!debt) return;
    // Un saldo capturado a mano es un saldo «a hoy», salvo que venga con su fecha.
    const patch = 'currentBalance' in rawPatch && !('balanceDate' in rawPatch)
      && Number(rawPatch.currentBalance) !== Number(debt.currentBalance)
      ? { ...rawPatch, balanceDate: todayIso() }
      : rawPatch;
    setDebts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    queueDebtSave(id, patch);
  }, [queueDebtSave]);

  const addDebt = useCallback(async (payload) => {
    const color = EXTRA_DEBT_COLORS[debtsRef.current.length % EXTRA_DEBT_COLORS.length];
    const created = await api.post('/api/debts', { ...payload, color });
    setDebts((prev) => [...prev, created]);
    return created;
  }, []);

  const deleteDebt = useCallback(async (id) => {
    const entry = pending.current.get(id);
    if (entry) {
      clearTimeout(entry.timer);
      pending.current.delete(id);
    }
    await api.del('/api/debts/' + id);
    setDebts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  /**
   * Abono a una deuda (por ejemplo desde el registro de gastos). Conserva la
   * fecha del saldo: así el estimado sigue contando el interés desde el último
   * estado de cuenta y solo resta lo abonado.
   */
  const payDebt = useCallback(async (id, amount) => {
    const debt = debtsRef.current.find((d) => d.id === id);
    if (!debt) return;
    const currentBalance = Math.max(0, Math.round((debt.currentBalance - Number(amount)) * 100) / 100);
    const patch = { currentBalance, paid: currentBalance === 0 };
    setDebts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    queueDebtSave(id, patch);
    await flushDebt(id);
  }, [queueDebtSave, flushDebt]);

  const resetPlan = useCallback(async () => {
    for (const entry of pending.current.values()) clearTimeout(entry.timer);
    pending.current.clear();
    await Promise.all(debtsRef.current.map((d) => api.del('/api/debts/' + d.id)));
    setDebts([]);
    setIncome(0);
    setBudgetItems(defaultBudget());
    setUserAccounts([]);
    setStartMonth(monthKeyFromDate());
    setCompletedMonths([]);
    setStrategy('snowball');
  }, []);

  return {
    status, loadError, reload: load,
    saveError, clearSaveError: () => setSaveError(''), reportSaveError,
    debts, addDebt, patchDebt, deleteDebt, payDebt, resetPlan,
    income, setIncome,
    budgetItems, setBudgetItems,
    userAccounts, setUserAccounts,
    startMonth, setStartMonth,
    completedMonths, setCompletedMonths,
    strategy, setStrategy,
  };
}
