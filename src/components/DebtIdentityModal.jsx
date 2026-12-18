import { useEffect, useId, useState } from 'react';
import { Modal } from './Modal.jsx';
import { EmojiField, EMOJI_SUGGESTIONS } from './EmojiField.jsx';
import { monthlyRateFromCat } from '../utils/payoff.js';

function isPngOrSvg(file) {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (type === 'image/png' || type === 'image/svg+xml') return true;
  if (name.endsWith('.png') || name.endsWith('.svg')) return true;
  return false;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function DebtIdentityModal({
  open,
  variant,
  debt,
  onClose,
  onSaveAdd,
  onSaveEdit,
  onDelete,
}) {
  const titleId = useId();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('💳');
  const [iconUrl, setIconUrl] = useState('');
  const [initialBalance, setInitialBalance] = useState(0);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [minPayment, setMinPayment] = useState(0);
  const [annualRate, setAnnualRate] = useState('');
  const [fileKey, setFileKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    if (variant === 'edit' && debt) {
      setName(debt.name ?? '');
      setEmoji(debt.emoji ?? '💳');
      setIconUrl(debt.iconUrl ?? '');
      setInitialBalance(debt.initialBalance ?? 0);
      setCurrentBalance(debt.currentBalance ?? 0);
      setMinPayment(debt.minPayment ?? 0);
      setAnnualRate(debt.annualRate ? String(debt.annualRate) : '');
    } else if (variant === 'add') {
      setName('');
      setEmoji('💳');
      setIconUrl('');
      setInitialBalance('');
      setCurrentBalance('');
      setMinPayment('');
      setAnnualRate('');
    }
    setFileKey((k) => k + 1);
  }, [open, variant, debt?.id]);

  if (!open || !variant) return null;
  if (variant === 'edit' && !debt) return null;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isPngOrSvg(file)) {
      alert('Formato no admitido. Usa PNG o SVG.');
      e.target.value = '';
      return;
    }
    if (file.size > 800 * 1024) {
      alert('El archivo supera 800 KB. Elige una imagen más liviana.');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setIconUrl(String(dataUrl));
    } catch {
      alert('No se pudo leer el archivo.');
    }
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      alert('Escribe un nombre para la deuda.');
      return;
    }
    const initialNum = Number(initialBalance) || 0;
    const currentNum = currentBalance === '' ? initialNum : Number(currentBalance) || 0;
    if (initialNum <= 0) {
      alert('Escribe el saldo inicial de la deuda.');
      return;
    }
    if (Number(annualRate) > 999) {
      alert('El CAT anual no puede ser mayor a 999%.');
      return;
    }
    if (currentNum > initialNum) {
      alert('El saldo actual no puede ser mayor que el saldo inicial.');
      return;
    }
    if (variant === 'add') {
      onSaveAdd({
        name: trimmed,
        emoji: emoji.trim() || '💳',
        iconUrl: iconUrl.trim(),
        initialBalance: initialNum,
        currentBalance: currentNum,
        minPayment: Number(minPayment) || 0,
        annualRate: Math.max(0, Number(annualRate) || 0),
      });
    } else if (variant === 'edit' && debt) {
      onSaveEdit(debt.id, {
        name: trimmed,
        emoji: emoji.trim() || '💳',
        iconUrl: iconUrl.trim(),
        initialBalance: initialNum,
        currentBalance: currentNum,
        minPayment: Number(minPayment) || 0,
        annualRate: Math.max(0, Number(annualRate) || 0),
      });
    }
    onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy={titleId}>
      <h2 id={titleId} className="modal-title">
        {variant === 'add' ? 'Nueva deuda' : 'Editar deuda'}
      </h2>

      <form onSubmit={handleSubmit} className="modal-form">
        <div className="input-group">
          <label htmlFor={`${titleId}-name`}>Nombre</label>
          <input
            id={`${titleId}-name`}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            placeholder="Ej. Tarjeta de crédito"
            maxLength={60}
          />
        </div>

        <div className="input-group">
          <EmojiField
            label={iconUrl ? 'Emoji (se usa si quitas la imagen)' : 'Emoji'}
            value={emoji}
            onChange={setEmoji}
            fallback="💳"
            suggestions={EMOJI_SUGGESTIONS.debts}
          />
        </div>

        <div className="input-group">
          <span className="modal-label-block">Icono PNG o SVG</span>
          <input
            key={fileKey}
            type="file"
            accept="image/png,image/svg+xml,.png,.svg"
            className="modal-file-input"
            onChange={handleFile}
          />
          <p className="modal-hint">
            Opcional. Si subes imagen, se muestra en lugar del emoji (máx. ~800 KB).
          </p>
          {iconUrl ? (
            <div className="modal-icon-preview-row">
              <img src={iconUrl} alt="" className="modal-icon-preview" />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setIconUrl('');
                  setFileKey((k) => k + 1);
                }}
              >
                Quitar imagen
              </button>
            </div>
          ) : null}
        </div>

        <div className="modal-grid-2">
          <div className="input-group">
            <label htmlFor={`${titleId}-ini`}>Saldo inicial</label>
            <input
              id={`${titleId}-ini`}
              type="number"
              min="0"
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label htmlFor={`${titleId}-cur`}>Saldo actual</label>
            <input
              id={`${titleId}-cur`}
              type="number"
              min="0"
              value={currentBalance}
              placeholder="= inicial"
              onChange={(e) => setCurrentBalance(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label htmlFor={`${titleId}-min`}>Pago mínimo</label>
            <input
              id={`${titleId}-min`}
              type="number"
              min="0"
              value={minPayment}
              onChange={(e) => setMinPayment(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label htmlFor={`${titleId}-cat`}>CAT anual (%)</label>
            <input
              id={`${titleId}-cat`}
              type="number"
              min="0"
              max="999"
              step="0.1"
              inputMode="decimal"
              placeholder="Ej. 85.5"
              value={annualRate}
              onChange={(e) => setAnnualRate(e.target.value)}
            />
          </div>
        </div>
        <p className="modal-hint">
          {Number(annualRate) > 0
            ? `CAT ${Number(annualRate)}% anual ≈ ${(monthlyRateFromCat(annualRate) * 100).toFixed(2)}% de interés al mes. La ruta de pago lo suma cada mes.`
            : 'El CAT viene en tu estado de cuenta o contrato. Déjalo vacío si la deuda no cobra intereses (p. ej. meses sin intereses).'}
        </p>

        <div className="modal-actions">
          {variant === 'edit' && onDelete ? (
            <button
              type="button"
              className="btn-ghost btn-danger modal-action-left"
              onClick={() => onDelete(debt.id)}
            >
              Eliminar deuda
            </button>
          ) : null}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn modal-btn-primary">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
