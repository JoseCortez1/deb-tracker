import { useEffect, useId, useState } from 'react';
import { Modal } from '../../../components/Modal.jsx';
import { ExpenseCategory } from '../types/expense.types.js';
import { getAllCategories, getCategoryLabel, getTodayKey, formatExpenseMoney } from '../utils/expense.utils.js';

export function ExpenseFormModal({ open, mode, initial, onClose, onSubmit, customCategories = [], debts = [] }) {
  const titleId = useId();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(ExpenseCategory.OTHER);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayKey());
  const [isRecurring, setIsRecurring] = useState(false);
  const [debtId, setDebtId] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const categoryOptions = getAllCategories(customCategories);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initial) {
      setAmount(String(initial.amount ?? ''));
      setCategory(initial.category || ExpenseCategory.OTHER);
      setDescription(initial.description ?? '');
      setDate(initial.date || getTodayKey());
      setIsRecurring(Boolean(initial.isRecurring));
    } else {
      setAmount(''); setCategory(ExpenseCategory.FOOD); setDescription('');
      setDate(getTodayKey()); setIsRecurring(false);
    }
    setDebtId('');
    setErrors({});
    setSaving(false);
  }, [open, mode, initial?.id]);

  if (!open) return null;

  const selectedDebt = debts.find((d) => d.id === debtId);

  const validate = () => {
    const e = {};
    const num = Number(amount);
    if (!amount || Number.isNaN(num) || num <= 0) e.amount = 'Ingresa un monto mayor a 0.';
    if (description.trim().length > 120) e.description = 'Máximo 120 caracteres.';
    if (!date) e.date = 'Elige una fecha.';
    else if (date > getTodayKey()) e.date = 'La fecha no puede ser futura.';
    if (selectedDebt && num > selectedDebt.currentBalance) {
      e.amount = `El abono supera el saldo de ${selectedDebt.name} (${formatExpenseMoney(selectedDebt.currentBalance)}).`;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    const desc = description.trim() || (selectedDebt ? `Abono a ${selectedDebt.name}` : '');
    const ok = await onSubmit({
      amount: Number(amount), category, description: desc, date, isRecurring,
      debtId: debtId || undefined,
    });
    setSaving(false);
    if (ok !== false) onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy={titleId} className="expense-form-modal">
      <h2 id={titleId} className="modal-title">{mode === 'add' ? 'Agregar gasto' : 'Editar gasto'}</h2>
      <form onSubmit={handleSubmit} className="modal-form" noValidate>
        <div className="input-group">
          <label htmlFor={`${titleId}-amt`}>Monto</label>
          <input id={`${titleId}-amt`} type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(ev) => setAmount(ev.target.value)} />
          {errors.amount ? <span className="input-error" role="alert">{errors.amount}</span> : null}
        </div>
        <div className="input-group">
          <label htmlFor={`${titleId}-cat`}>Categoría</label>
          <select id={`${titleId}-cat`} className="input-select" value={category} onChange={(ev) => setCategory(ev.target.value)}>
            {categoryOptions.map((c) => (<option key={c} value={c}>{getCategoryLabel(c, customCategories)}</option>))}
          </select>
        </div>
        <div className="input-group">
          <label htmlFor={`${titleId}-desc`}>Descripción (opcional)</label>
          <input id={`${titleId}-desc`} type="text" maxLength={120} value={description} onChange={(ev) => setDescription(ev.target.value)} placeholder="Ej. Uber al trabajo" />
          {errors.description ? <span className="input-error" role="alert">{errors.description}</span> : null}
        </div>
        <div className="input-group">
          <label htmlFor={`${titleId}-date`}>Fecha</label>
          <input id={`${titleId}-date`} type="date" max={getTodayKey()} value={date} onChange={(ev) => setDate(ev.target.value)} />
          {errors.date ? <span className="input-error" role="alert">{errors.date}</span> : null}
        </div>
        {mode === 'add' && debts.length > 0 ? (
          <div className="input-group">
            <label htmlFor={`${titleId}-debt`}>¿Es un abono a una deuda? (opcional)</label>
            <select id={`${titleId}-debt`} className="input-select" value={debtId}
              onChange={(ev) => {
                setDebtId(ev.target.value);
                if (ev.target.value) setCategory(ExpenseCategory.DEBT);
              }}>
              <option value="">No, es un gasto normal</option>
              {debts.map((d) => (
                <option key={d.id} value={d.id}>{d.emoji} {d.name} · saldo {formatExpenseMoney(d.currentBalance)}</option>
              ))}
            </select>
            {selectedDebt ? (
              <p className="modal-hint">El saldo de {selectedDebt.name} bajará por este monto. Si después borras el gasto, ajusta el saldo en Deudas.</p>
            ) : null}
          </div>
        ) : null}
        <div className="input-group expense-toggle-row">
          <label className="expense-toggle-label" htmlFor={`${titleId}-rec`}>
            <input id={`${titleId}-rec`} type="checkbox" checked={isRecurring} onChange={(ev) => setIsRecurring(ev.target.checked)} />
            <span>¿Es recurrente? (mensual)</span>
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn modal-btn-primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}
