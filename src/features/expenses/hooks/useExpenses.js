import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../../api.js';
import {
  computeExpensesSummary,
  getCurrentMonthKey,
  isDateInMonth,
  isDateInRange,
  sortExpensesByDateDesc,
} from '../utils/expense.utils.js';

const defaultFilters = () => ({
  monthKey: getCurrentMonthKey(),
  // Se guardan las categorías ocultas: así una categoría nueva aparece visible.
  excludedCategories: [],
  recurringFilter: 'all',
  dateFrom: '',
  dateTo: '',
});

export function useExpenses() {
  const [allExpenses, setAllExpenses] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(defaultFilters);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [expenses, categories] = await Promise.all([
        api.get('/api/expenses'),
        api.get('/api/categories'),
      ]);
      setAllExpenses(expenses);
      setCustomCategories(categories);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los gastos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const expenses = useMemo(() => {
    const { monthKey, excludedCategories, recurringFilter, dateFrom, dateTo } = filters;
    const excluded = new Set(excludedCategories);
    const hasDateRange = Boolean(dateFrom || dateTo);
    return sortExpensesByDateDesc(
      allExpenses.filter((e) => {
        if (hasDateRange) {
          if (!isDateInRange(e.date, dateFrom, dateTo)) return false;
        } else if (monthKey && !isDateInMonth(e.date, monthKey)) {
          return false;
        }
        if (excluded.has(e.category)) return false;
        if (recurringFilter === 'recurring' && !e.isRecurring) return false;
        if (recurringFilter === 'unique' && e.isRecurring) return false;
        return true;
      })
    );
  }, [allExpenses, filters]);

  const summary = useMemo(
    () => computeExpensesSummary(expenses, customCategories),
    [expenses, customCategories]
  );

  /** Devuelve true si se guardó. */
  const addExpense = useCallback(async (data) => {
    try {
      const created = await api.post('/api/expenses', data);
      setAllExpenses((prev) => [...prev, created]);
      return true;
    } catch (err) {
      setError(err.message || 'No se pudo guardar el gasto');
      return false;
    }
  }, []);

  const updateExpense = useCallback(async (id, data) => {
    try {
      const updated = await api.put('/api/expenses/' + id, data);
      setAllExpenses((prev) => prev.map((e) => (e.id === id ? updated : e)));
      return true;
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el gasto');
      return false;
    }
  }, []);

  const deleteExpense = useCallback(async (id) => {
    try {
      await api.del('/api/expenses/' + id);
      setAllExpenses((prev) => prev.filter((e) => e.id !== id));
      return true;
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el gasto');
      return false;
    }
  }, []);

  const addCustomCategory = useCallback(async (name, icon) => {
    try {
      const created = await api.post('/api/categories', { name, icon });
      setCustomCategories((prev) => [...prev, created]);
      return true;
    } catch {
      return false;
    }
  }, []);

  const removeCustomCategory = useCallback(async (id) => {
    try {
      await api.del('/api/categories/' + id);
      setCustomCategories((prev) => prev.filter((c) => c.id !== id));
      setFilters((prev) => ({
        ...prev,
        excludedCategories: prev.excludedCategories.filter((c) => c !== id),
      }));
    } catch (err) {
      setError(err.message || 'No se pudo eliminar la categoría');
    }
  }, []);

  return {
    expenses, allExpenses, loading, error, clearError: () => setError(''),
    filters, setFilters,
    addExpense, updateExpense, deleteExpense,
    customCategories, addCustomCategory, removeCustomCategory,
    summary, refresh: load,
  };
}
