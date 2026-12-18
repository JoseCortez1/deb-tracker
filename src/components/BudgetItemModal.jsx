import { useEffect, useId, useState } from 'react';
import { Modal } from './Modal.jsx';

export function BudgetItemModal({ open, item, index, onClose, onSave, onDelete }) {
  const titleId = useId();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    if (!open || !item) return;
    setName(item.name || '');
    setEmoji(item.emoji || '📌');
    setAmount(item.amount || 0);
  }, [open, item?.name, item?.emoji, item?.amount]);

  if (!open || !item) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { alert('Escribe un nombre para el concepto.'); return; }
    onSave(index, { name: trimmed, emoji: emoji.trim() || '📌', amount: Math.max(0, Number(amount) || 0) });
    onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy={titleId}>
      <h2 id={titleId} className="modal-title">Editar concepto</h2>
      <form onSubmit={handleSubmit} className="modal-form">
        <div className="input-group">
          <label htmlFor={`${titleId}-emoji`}>Emoji</label>
          <input id={`${titleId}-emoji`} type="text" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={8} placeholder="📌" />
        </div>
        <div className="input-group">
          <label htmlFor={`${titleId}-name`}>Nombre</label>
          <input id={`${titleId}-name`} type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={40} />
        </div>
        <div className="input-group">
          <label htmlFor={`${titleId}-amt`}>Monto mensual</label>
          <input id={`${titleId}-amt`} type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="modal-actions">
          {onDelete ? (
            <button type="button" className="btn-ghost btn-danger modal-action-left" onClick={() => { onDelete(index); onClose(); }}>
              Eliminar
            </button>
          ) : null}
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn modal-btn-primary">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}
