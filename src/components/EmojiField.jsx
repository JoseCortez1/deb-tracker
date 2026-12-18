import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const EmojiMartPicker = lazy(() => import('./EmojiMartPicker.jsx'));

const MARGIN = 8;

/** Precarga el picker (al pasar el mouse por el botón) para que abra al instante. */
let preloadPromise;
function preloadPicker() {
  if (!preloadPromise) preloadPromise = import('./EmojiMartPicker.jsx').catch(() => { preloadPromise = null; });
  return preloadPromise;
}

/**
 * Campo de emoji: botón que abre el selector de Emoji Mart y, opcionalmente,
 * una fila de emojis sugeridos para elegir con un solo clic.
 */
export function EmojiField({ label, value, onChange, suggestions = [], fallback = '📌', compact = false, id }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const triggerRef = useRef(null);
  const popRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const current = value || fallback;

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    setPos(null);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const pop = popRef.current;
    if (!trigger || !pop) return;
    const r = trigger.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let top = r.bottom + 6;
    if (top + h > vh - MARGIN && r.top - 6 - h >= MARGIN) top = r.top - 6 - h;
    top = Math.max(MARGIN, Math.min(top, vh - h - MARGIN));
    const left = Math.max(MARGIN, Math.min(r.left, vw - w - MARGIN));
    setPos({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const pop = popRef.current;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (ro && pop) ro.observe(pop);

    const onPointerDown = (e) => {
      if (popRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      close(false);
    };
    // En captura y sobre window: así Escape cierra solo el selector, no el modal que lo contiene.
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      ro?.disconnect();
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place, close]);

  const pick = (emoji) => {
    if (emoji) onChange(emoji);
    close();
  };

  const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const quick = compact ? [] : suggestions.filter((s, i) => s && suggestions.indexOf(s) === i).slice(0, 6);

  return (
    <div className={`emoji-field${compact ? ' emoji-field--compact' : ''}`}>
      {label && !compact ? <span className="modal-label-block" id={`${fieldId}-label`}>{label}</span> : null}
      <div className="emoji-field-row">
        <button
          ref={triggerRef}
          type="button"
          className={`emoji-field-trigger${open ? ' is-open' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label || 'Emoji'}: ${current}. Elegir otro emoji`}
          title="Elegir emoji"
          onMouseEnter={preloadPicker}
          onFocus={preloadPicker}
          onClick={() => (open ? close() : setOpen(true))}
        >
          <span className="emoji-field-current" aria-hidden="true">{current}</span>
          <span className="emoji-field-caret" aria-hidden="true">▾</span>
        </button>
        {quick.length ? (
          <div className="emoji-field-quick" role="group" aria-label="Emojis sugeridos">
            {quick.map((em) => (
              <button
                key={em}
                type="button"
                className={`emoji-field-chip${em === value ? ' is-selected' : ''}`}
                aria-pressed={em === value}
                aria-label={`Usar ${em}`}
                onClick={() => onChange(em)}
              >
                {em}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {open
        ? createPortal(
          <div
            ref={popRef}
            className="emoji-field-popover"
            role="dialog"
            aria-label="Selector de emojis"
            style={pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }}
          >
            <Suspense fallback={<div className="emoji-field-loading">Cargando emojis…</div>}>
              <EmojiMartPicker onSelect={pick} autoFocus={!isTouch} />
            </Suspense>
          </div>,
          document.body
        )
        : null}
    </div>
  );
}

export const EMOJI_SUGGESTIONS = {
  debts: ['💳', '🏦', '🛒', '🏬', '🚗', '🏠'],
  budget: ['🏠', '🛒', '🚗', '💡', '📺', '⛽'],
  accounts: ['💳', '🏦', '💰', '🐷', '💼', '📈'],
  categories: ['🐾', '☕', '🎮', '👕', '🎁', '✈️'],
};
