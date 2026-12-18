import { useMemo, useState } from 'react';
import { useExpenses } from '../hooks/useExpenses.js';
import {
  getAllCategories, getCategoryLabel, getCategoryIcon, getMonthOptionsForFilter, getTodayKey, getCurrentMonthKey,
} from '../utils/expense.utils.js';
import { ExpenseCard } from './ExpenseCard.jsx';
import { ExpenseFormModal } from './ExpenseFormModal.jsx';
import { ExpenseSummaryCards } from './ExpenseSummaryCards.jsx';
import { CategoryManager } from './CategoryManager.jsx';

export function ExpensesPage({ debts = [], onDebtPayment }) {
  const {
    expenses, loading, error, clearError, filters, setFilters, addExpense, updateExpense, deleteExpense,
    customCategories, addCustomCategory, removeCustomCategory, summary, refresh,
  } = useExpenses();

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('add');
  const [editing, setEditing] = useState(null);
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  const monthOptions = useMemo(() => getMonthOptionsForFilter(), []);
  const allCategoryIds = useMemo(() => getAllCategories(customCategories), [customCategories]);
  const activeDebts = useMemo(() => debts.filter((d) => !d.paid && d.currentBalance > 0), [debts]);
  const hasRange = Boolean(filters.dateFrom || filters.dateTo);

  const openAdd = () => { setFormMode('add'); setEditing(null); setFormOpen(true); };
  const openEdit = (exp) => { setFormMode('edit'); setEditing(exp); setFormOpen(true); };

  const handleFormSubmit = async ({ debtId, ...data }) => {
    if (formMode === 'add') {
      const ok = await addExpense(data);
      if (ok && debtId && onDebtPayment) await onDebtPayment(debtId, data.amount);
      return ok;
    }
    if (editing) return updateExpense(editing.id, data);
    return false;
  };

  const handleDelete = (exp) => {
    if (window.confirm('¿Eliminar este gasto? Esta acción no se puede deshacer.')) deleteExpense(exp.id);
  };

  const toggleCategory = (cat) => {
    setFilters((prev) => {
      const set = new Set(prev.excludedCategories);
      if (set.has(cat)) set.delete(cat); else set.add(cat);
      return { ...prev, excludedCategories: Array.from(set) };
    });
  };
  const selectAllCategories = () => setFilters((prev) => ({ ...prev, excludedCategories: [] }));

  return (
    <div className="animate-in expenses-page">
      <div className="expenses-section-head">
        <div className="section-title section-title--inline">
          Registro de Gastos <span>· Base de hábitos de gasto</span>
        </div>
        <div className="expenses-head-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setCatManagerOpen(true)}>Categorías</button>
          <button type="button" className="btn" onClick={openAdd}>Agregar gasto</button>
        </div>
      </div>

      {error ? (
        <div className="app-notice app-notice--error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-ghost" onClick={() => { clearError(); refresh(); }}>Reintentar</button>
        </div>
      ) : null}

      <ExpenseSummaryCards summary={summary} />

      <div className="card expense-filters-card">
        <div className="expense-filters-row">
          <div className="input-group expense-filter-field">
            <label htmlFor="expense-filter-month">Mes</label>
            <select id="expense-filter-month" className="input-select" value={hasRange ? '' : filters.monthKey}
              onChange={(e) => setFilters((p) => ({ ...p, monthKey: e.target.value, dateFrom: '', dateTo: '' }))}>
              {hasRange ? <option value="">Rango personalizado</option> : null}
              {monthOptions.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
            </select>
          </div>
          <div className="input-group expense-filter-field">
            <label htmlFor="expense-filter-date-from">Desde</label>
            <input id="expense-filter-date-from" type="date" className="input-select" value={filters.dateFrom}
              max={filters.dateTo || getTodayKey()}
              onChange={(e) => setFilters((p) => ({ ...p, dateFrom: e.target.value }))} />
          </div>
          <div className="input-group expense-filter-field">
            <label htmlFor="expense-filter-date-to">Hasta</label>
            <input id="expense-filter-date-to" type="date" className="input-select" value={filters.dateTo}
              min={filters.dateFrom || undefined} max={getTodayKey()}
              onChange={(e) => setFilters((p) => ({ ...p, dateTo: e.target.value }))} />
          </div>
          {hasRange && (
            <div className="expense-filter-date-clear">
              <button type="button" className="btn-ghost expense-cat-all"
                onClick={() => setFilters((p) => ({ ...p, dateFrom: '', dateTo: '', monthKey: p.monthKey || getCurrentMonthKey() }))}>
                Quitar rango
              </button>
            </div>
          )}
          <div className="input-group expense-filter-field expense-filter-cats">
            <span className="modal-label-block">Categorías</span>
            <div className="expense-cat-chips">
              <button type="button" className="btn-ghost expense-cat-all" onClick={selectAllCategories}>Todas</button>
              {allCategoryIds.map((cat) => {
                const on = !filters.excludedCategories.includes(cat);
                return (
                  <label key={cat} className={`expense-cat-chip${on ? ' on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={() => toggleCategory(cat)} />
                    <span>{getCategoryIcon(cat, customCategories)} {getCategoryLabel(cat, customCategories)}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
        <div className="expense-recurring-tabs" role="group" aria-label="Tipo de gasto">
          {[['all', 'Todos'], ['recurring', 'Solo recurrentes'], ['unique', 'Solo únicos']].map(([k, label]) => (
            <button key={k} type="button"
              className={`expense-rec-tab${filters.recurringFilter === k ? ' active' : ''}`}
              aria-pressed={filters.recurringFilter === k}
              onClick={() => setFilters((p) => ({ ...p, recurringFilter: k }))}>{label}</button>
          ))}
        </div>
      </div>

      <div className="expense-list">
        {loading ? (
          <p className="expense-loading">Cargando gastos…</p>
        ) : expenses.length === 0 ? (
          <div className="expense-empty">
            <div className="expense-empty-icon" aria-hidden="true">🧾</div>
            <p className="expense-empty-text">No hay gastos registrados para este período</p>
            <button type="button" className="btn" onClick={openAdd}>Agregar gasto</button>
          </div>
        ) : expenses.map((e) => (
          <ExpenseCard key={e.id} expense={e} customCategories={customCategories}
            onEdit={() => openEdit(e)} onDelete={() => handleDelete(e)} />
        ))}
      </div>

      <ExpenseFormModal open={formOpen} mode={formMode} initial={editing} onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit} customCategories={customCategories} debts={activeDebts} />
      <CategoryManager open={catManagerOpen} onClose={() => setCatManagerOpen(false)}
        customCategories={customCategories} addCustomCategory={addCustomCategory} removeCustomCategory={removeCustomCategory} />
    </div>
  );
}
