import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Modal compartido: se monta en <body> (así ningún contenedor con transform
 * lo desplaza), se cierra con Escape o clic en el fondo y enfoca el primer campo.
 */
export function Modal({ open, onClose, labelledBy, className = '', children }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    const first =
      panel?.querySelector('input:not([type="hidden"]):not([type="file"]):not([type="checkbox"])') ||
      panel?.querySelector('select, textarea, button');
    first?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={panelRef}
        className={`modal-panel ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
