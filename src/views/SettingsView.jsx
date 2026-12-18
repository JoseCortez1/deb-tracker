import { useState } from 'react';
import { DebtAvatar } from '../components/DebtAvatar.jsx';
import { EmojiField, EMOJI_SUGGESTIONS } from '../components/EmojiField.jsx';
import { StrategyToggle } from '../components/StrategyToggle.jsx';
import { EXTRA_DEBT_COLORS } from '../constants.js';
import { fmt } from '../utils/format.js';

const toNumber = (v) => Math.max(0, Number(v) || 0);

function AccountsCard({ userAccounts, setUserAccounts }) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [emoji, setEmoji] = useState('💳');

  const save = () => {
    if (!name.trim()) return;
    const color = EXTRA_DEBT_COLORS[userAccounts.length % EXTRA_DEBT_COLORS.length];
    setUserAccounts((prev) => [...prev, {
      name: name.trim(), description: description.trim(), emoji: emoji || '💳', color,
    }]);
    setName(''); setDescription(''); setEmoji('💳'); setShowAdd(false);
  };

  const remove = (idx) => {
    if (window.confirm(`¿Eliminar la cuenta «${userAccounts[idx].name}»?`)) {
      setUserAccounts((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  return (
    <div className="card">
      <div className="card-title"><span className="dot" style={{ background: '#4a8cf7' }} /> Sistema de cuentas</div>
      <p className="settings-hint">Anota para qué usas cada cuenta (nómina, pagos fijos, ahorro…) y así no mezclas el dinero del plan.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {userAccounts.length === 0 && !showAdd ? (
          <p className="settings-empty">Aún no has configurado tus cuentas.</p>
        ) : (
          userAccounts.map((acct, i) => (
            <div key={`${acct.name}-${i}`} className="account-item" style={{ background: acct.color + '14', border: '1px solid ' + acct.color + '33' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <span style={{ fontSize: 18, marginRight: 8 }}>{acct.emoji}</span>
                  <strong>{acct.name}</strong>
                </div>
                <button type="button" className="btn-ghost" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => remove(i)}>Eliminar</button>
              </div>
              {acct.description ? <p className="account-desc">{acct.description}</p> : null}
            </div>
          ))
        )}
      </div>
      {showAdd ? (
        <div className="account-form">
          <div className="input-group" style={{ marginBottom: 8 }}>
            <label htmlFor="acct-name">Nombre</label>
            <input id="acct-name" type="text" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ej. Cuenta de nómina" />
          </div>
          <div className="input-group" style={{ marginBottom: 8 }}>
            <label htmlFor="acct-desc">Descripción</label>
            <input id="acct-desc" type="text" value={description} maxLength={160} onChange={(e) => setDescription(e.target.value)} placeholder="Ej. Pagos programados, renta y deudas" />
          </div>
          <div className="input-group" style={{ marginBottom: 12 }}>
            <EmojiField label="Emoji" value={emoji} onChange={setEmoji} fallback="💳" suggestions={EMOJI_SUGGESTIONS.accounts} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={save} disabled={!name.trim()}>Guardar</button>
            <button type="button" className="btn-ghost" onClick={() => setShowAdd(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn-ghost" style={{ marginTop: 12 }} onClick={() => setShowAdd(true)}>+ Agregar cuenta</button>
      )}
    </div>
  );
}

export function SettingsView({ plan, totals, onEditBudgetItem, onReset }) {
  const {
    debts, patchDebt, income, setIncome, budgetItems, setBudgetItems,
    userAccounts, setUserAccounts, startMonth, setStartMonth, strategy, setStrategy,
  } = plan;
  const { livingExpenses, minPayments, available } = totals;

  const setBudgetAmount = (index, value) => {
    setBudgetItems((prev) => prev.map((it, i) => (i === index ? { ...it, amount: toNumber(value) } : it)));
  };

  return (
    <div className="animate-in">
      <div className="section-title">Configuración <span>· Ajusta tus números reales</span></div>
      <div className="two-col-settings" style={{ marginBottom: 24 }}>
        <div className="card income-card">
          <div className="card-title"><span className="dot" /> Flujo mensual</div>
          <div className="input-group">
            <label htmlFor="income">Ingreso mensual neto</label>
            <input id="income" type="number" min="0" value={income} onChange={(e) => setIncome(toNumber(e.target.value))} />
          </div>
          <div className="input-group">
            <label htmlFor="start-month">Mes de inicio del plan</label>
            <input id="start-month" type="month" value={startMonth} onChange={(e) => { if (e.target.value) setStartMonth(e.target.value); }} />
          </div>
          <span className="modal-label-block">Estrategia de pago</span>
          <StrategyToggle value={strategy} onChange={setStrategy} />
          <span className="modal-label-block">Gastos de vida mensuales</span>
          <div className="budget-table">
            <div className="budget-table-header">
              <span>Concepto</span>
              <span>Monto</span>
              <span></span>
            </div>
            {budgetItems.map((item, i) => (
              <div key={i} className="budget-table-row">
                <button type="button" className="budget-item-name" onClick={() => onEditBudgetItem(i)} title="Editar concepto">
                  <span style={{ marginRight: 6 }}>{item.emoji}</span>{item.name}
                </button>
                <input
                  className="budget-item-input"
                  type="number"
                  min={0}
                  aria-label={`Monto de ${item.name}`}
                  value={item.amount}
                  onChange={(e) => setBudgetAmount(i, e.target.value)}
                />
                <button type="button" className="budget-delete-btn"
                  onClick={() => setBudgetItems((prev) => prev.filter((_, j) => j !== i))}
                  title="Eliminar" aria-label={`Eliminar ${item.name}`}>×</button>
              </div>
            ))}
            <div className="budget-table-add-row">
              <button type="button" className="btn-ghost budget-add-btn"
                onClick={() => {
                  setBudgetItems((prev) => [...prev, { name: 'Nuevo concepto', emoji: '📌', amount: 0 }]);
                  onEditBudgetItem(budgetItems.length);
                }}>
                + Agregar concepto
              </button>
            </div>
            <div className="budget-table-total">
              <span>Total</span>
              <span className="budget-total-value">{fmt(livingExpenses)}</span>
            </div>
          </div>
          <hr className="divider" />
          <div style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--muted)' }}>
            <div className="flow-row"><span>Ingreso</span><span style={{ color: 'var(--text)' }}>{fmt(income)}</span></div>
            <div className="flow-row"><span>Gastos</span><span style={{ color: '#e05a6b' }}>−{fmt(livingExpenses)}</span></div>
            <div className="flow-row"><span>Mínimos</span><span style={{ color: '#a78bfa' }}>−{fmt(minPayments)}</span></div>
            <hr className="divider" style={{ margin: '10px 0' }} />
            <div className="flow-row" style={{ marginBottom: 0 }}><span style={{ fontWeight: 700 }}>Disponible</span><span style={{ color: available >= 0 ? '#4fd1a5' : '#e05a6b', fontWeight: 800 }}>{fmt(available)}</span></div>
          </div>
        </div>
        <AccountsCard userAccounts={userAccounts} setUserAccounts={setUserAccounts} />
      </div>

      {debts.length ? (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-title"><span className="dot" style={{ background: '#e05a6b' }} /> Saldos iniciales de referencia</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            {debts.map((d) => (
              <div key={d.id} style={{ background: 'var(--surface)', borderRadius: 10, padding: '12px 14px', borderLeft: `3px solid ${d.color}` }}>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8, fontFamily: 'var(--mono)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <DebtAvatar debt={d} size={18} /> {d.name}
                </div>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label htmlFor={`initial-${d.id}`}>Saldo inicial</label>
                  <input id={`initial-${d.id}`} type="number" min="0" value={d.initialBalance}
                    onChange={(e) => patchDebt(d.id, { initialBalance: toNumber(e.target.value) })} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="btn-ghost btn-danger" onClick={onReset}>Borrar mi plan y empezar de cero</button>
      </div>
    </div>
  );
}
