import { useId, useState } from 'react';
import { Modal } from '../../../components/Modal.jsx';
import { BUILT_IN_CATEGORIES } from '../types/expense.types.js';
import { getCategoryIcon, getCategoryLabel } from '../utils/expense.utils.js';

const ICON_OPTIONS = ['📌', '🐾', '💡', '🎮', '🎵', '📱', '👕', '🏋️', '✈️', '🎁', '💊', '📦', '🔧', '🌿', '🎨', '☕', '🍺', '🚌', '🧾', '👶'];

export function CategoryManager({ open, onClose, customCategories = [], addCustomCategory, removeCustomCategory }) {
  const titleId = useId();
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('📌');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const builtIn = BUILT_IN_CATEGORIES.map((id) => ({ id, name: getCategoryLabel(id), icon: getCategoryIcon(id) }));

  const handleAdd = async () => {
    const name = newName.trim();
    if (!name) { setError('Escribe un nombre para la categoría.'); return; }
    if (builtIn.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
      setError('Ya existe una categoría predefinida con ese nombre.'); return;
    }
    if (customCategories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      setError('Ya tienes una categoría personalizada con ese nombre.'); return;
    }
    setBusy(true);
    const ok = await addCustomCategory(name, newIcon);
    setBusy(false);
    if (ok === false) { setError('No se pudo crear la categoría. Intenta de nuevo.'); return; }
    setNewName(''); setNewIcon('📌'); setError('');
  };

  const handleRemove = (id, name) => {
    if (window.confirm(`¿Eliminar la categoría "${name}"?\n\nLos gastos existentes con esta categoría no se borrarán.`)) {
      removeCustomCategory(id);
    }
  };

  return (
    <Modal open onClose={onClose} labelledBy={titleId} className="category-manager-modal">
      <h2 id={titleId} className="modal-title">⚙️ Gestionar categorías</h2>
      <div className="category-manager-section">
        <h3 className="category-manager-section-title">Categorías predefinidas</h3>
        <div className="category-manager-builtin-list">
          {builtIn.map((b) => (
            <span key={b.id} className="category-manager-chip category-manager-chip--builtin">{b.icon} {b.name}</span>
          ))}
        </div>
      </div>
      <div className="category-manager-section">
        <h3 className="category-manager-section-title">Tus categorías {customCategories.length > 0 && `(${customCategories.length})`}</h3>
        {customCategories.length === 0 ? (
          <p className="category-manager-empty">Aún no has creado categorías personalizadas.</p>
        ) : (
          <div className="category-manager-custom-list">
            {customCategories.map((cat) => (
              <div key={cat.id} className="category-manager-custom-row">
                <span className="category-manager-custom-icon">{cat.icon}</span>
                <span className="category-manager-custom-name">{cat.name}</span>
                <button type="button" className="btn-ghost category-manager-delete-btn" onClick={() => handleRemove(cat.id, cat.name)} title="Eliminar categoría" aria-label={`Eliminar ${cat.name}`}>✕</button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="category-manager-section category-manager-add-section">
        <h3 className="category-manager-section-title">Agregar nueva categoría</h3>
        <div className="category-manager-add-row">
          <select className="input-select category-manager-icon-select" value={newIcon} onChange={(e) => setNewIcon(e.target.value)} aria-label="Icono">
            {ICON_OPTIONS.map((ic) => (<option key={ic} value={ic}>{ic}</option>))}
          </select>
          <input type="text" className="category-manager-name-input" placeholder="Nombre de la categoría" value={newName} maxLength={40}
            aria-label="Nombre de la categoría"
            onChange={(e) => { setNewName(e.target.value); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(); } }} />
          <button type="button" className="btn" onClick={handleAdd} disabled={busy}>Agregar</button>
        </div>
        {error && <span className="input-error" role="alert">{error}</span>}
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}
