import { useEffect, useId, useState } from 'react';
import { Modal } from './Modal.jsx';
import { EmojiField, EMOJI_SUGGESTIONS } from './EmojiField.jsx';
import {
  estimateBalanceAt, estimateBalanceToday, lastCutoff, monthlyRateFromCat, nextCutoff, normalizeCutoffDay, todayIso,
} from '../utils/payoff.js';
import { fmt, fmtShortDate } from '../utils/format.js';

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
  const [balanceDate, setBalanceDate] = useState('');
  const [cutoffDay, setCutoffDay] = useState('');
  const [dateTouched, setDateTouched] = useState(false);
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
      setBalanceDate(debt.balanceDate || todayIso());
      setCutoffDay(debt.cutoffDay ? String(debt.cutoffDay) : '');
    } else if (variant === 'add') {
      setName('');
      setEmoji('💳');
      setIconUrl('');
      setInitialBalance('');
      setCurrentBalance('');
      setMinPayment('');
      setAnnualRate('');
      setBalanceDate(todayIso());
      setCutoffDay('');
    }
    setDateTouched(false);
    setFileKey((k) => k + 1);
  }, [open, variant, debt?.id]);

  if (!open || !variant) return null;
  if (variant === 'edit' && !debt) return null;

  const today = todayIso();
  const initialNum = Number(initialBalance) || 0;
  const currentNum = currentBalance === '' ? initialNum : Number(currentBalance) || 0;
  // Si cambias el saldo y no tocas la fecha, el saldo nuevo es «a hoy».
  const balanceChanged = variant === 'edit' && debt && currentNum !== Number(debt.currentBalance);
  const effectiveDate = !dateTouched && balanceChanged ? today : balanceDate || today;
  const draft = { currentBalance: currentNum, annualRate, balanceDate: effectiveDate };
  const estimate = estimateBalanceToday(draft);
  const cutoff = normalizeCutoffDay(cutoffDay);
  const prevCut = lastCutoff(cutoff);
  const nextCut = nextCutoff(cutoff);
  const atNextCut = nextCut ? estimateBalanceAt(draft, nextCut) : null;
  const hasRate = Number(annualRate) > 0 && currentNum > 0;
  const pickDate = (iso) => {
    setBalanceDate(iso);
    setDateTouched(true);
  };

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
    if (initialNum <= 0) {
      alert('Escribe el saldo inicial de la deuda.');
      return;
    }
    if (Number(annualRate) > 999) {
      alert('El CAT anual no puede ser mayor a 999%.');
      return;
    }
    if (cutoffDay !== '' && !cutoff) {
      alert('El día de corte va del 1 al 31.');
      return;
    }
    if (effectiveDate > today) {
      alert('La fecha del saldo no puede ser futura.');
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
        balanceDate: effectiveDate,
        cutoffDay: cutoff,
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
        balanceDate: effectiveDate,
        cutoffDay: cutoff,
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
          <div className="input-group">
            <label htmlFor={`${titleId}-cut`}>Día de corte</label>
            <input
              id={`${titleId}-cut`}
              type="number"
              min="1"
              max="31"
              step="1"
              inputMode="numeric"
              placeholder="Ej. 22 (opcional)"
              value={cutoffDay}
              onChange={(e) => setCutoffDay(e.target.value)}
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
            <label htmlFor={`${titleId}-date`}>Fecha del saldo</label>
            <input
              id={`${titleId}-date`}
              type="date"
              max={today}
              value={effectiveDate}
              onChange={(e) => pickDate(e.target.value)}
            />
            <div className="date-shortcuts">
              {prevCut ? (
                <button type="button" className={`date-chip${effectiveDate === prevCut ? ' active' : ''}`}
                  onClick={() => pickDate(prevCut)}>
                  Último corte · {fmtShortDate(prevCut)}
                </button>
              ) : null}
              <button type="button" className={`date-chip${effectiveDate === today ? ' active' : ''}`}
                onClick={() => pickDate(today)}>
                Hoy
              </button>
            </div>
          </div>
          <div className="input-group">
            <span className="modal-label-block">Estimado a hoy</span>
            <div className="computed-value" aria-live="polite">
              <span className="computed-value-tag">Cálculo de la app</span>
              <strong>{hasRate ? fmt(estimate.balance) : '—'}</strong>
              <small>
                {!hasRate
                  ? 'Captura el CAT'
                  : estimate.days > 0
                    ? `+${fmt(estimate.interest)} en ${estimate.days} ${estimate.days === 1 ? 'día' : 'días'}`
                    : 'Saldo de hoy, aún sin interés'}
              </small>
            </div>
          </div>
          <div className="input-group">
            <span className="modal-label-block">{nextCut ? `Al corte del ${fmtShortDate(nextCut)}` : 'Al próximo corte'}</span>
            <div className="computed-value" aria-live="polite">
              <span className="computed-value-tag">Cálculo de la app</span>
              <strong>{hasRate && atNextCut ? fmt(atNextCut.balance) : '—'}</strong>
              <small>
                {!nextCut
                  ? 'Pon tu día de corte'
                  : !hasRate
                    ? 'Captura el CAT'
                    : `+${fmt(atNextCut.interest)} desde la fecha del saldo`}
              </small>
            </div>
          </div>
        </div>
        <p className="modal-hint">
          <strong>Fecha del saldo</strong>: el día al que corresponde el saldo que capturaste. Si lo copiaste del
          estado de cuenta, es la fecha de ese corte (el último, no el próximo); si lo viste hoy en la app del
          banco, es hoy.
        </p>
        <p className="modal-hint">
          {Number(annualRate) > 0
            ? `CAT ${Number(annualRate)}% anual ≈ ${(monthlyRateFromCat(annualRate) * 100).toFixed(2)}% de interés al mes. La app suma ese interés día con día desde la fecha del saldo; tu saldo capturado no se modifica.`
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
