import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './auth/AuthContext.jsx';
import { DebtIdentityModal } from './components/DebtIdentityModal.jsx';
import { BudgetItemModal } from './components/BudgetItemModal.jsx';
import { ExpensesPage } from './features/expenses/components/ExpensesPage.jsx';
import { TABS } from './constants.js';
import { usePlanData } from './hooks/usePlanData.js';
import { useNavigation } from './navigation/NavigationContext.jsx';
import { calculatePayoffPlan, estimateBalanceToday, formatMonthKey, monthlyInterest } from './utils/payoff.js';
import { fmt, pct } from './utils/format.js';
import { DashboardView } from './views/DashboardView.jsx';
import { DebtsView } from './views/DebtsView.jsx';
import { ChartsView } from './views/ChartsView.jsx';
import { TimelineView } from './views/TimelineView.jsx';
import { SettingsView } from './views/SettingsView.jsx';

export default function App() {
  const { path, navigate } = useNavigation();
  const { user, logout } = useAuth();
  const lastMainTabRef = useRef('dashboard');
  const [tab, setTab] = useState(() => (path === '/expenses' ? 'expenses' : 'dashboard'));
  const [identityModal, setIdentityModal] = useState(null);
  const [editBudgetIndex, setEditBudgetIndex] = useState(null);

  const plan = usePlanData();
  const {
    status, loadError, reload, saveError, clearSaveError, reportSaveError,
    debts, addDebt, patchDebt, deleteDebt, payDebt, resetPlan,
    income, budgetItems, setBudgetItems, startMonth, completedMonths, strategy, setStrategy,
  } = plan;

  // ─── Derivados ───
  const livingExpenses = budgetItems.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const activeDebts = debts.filter((d) => !d.paid && d.currentBalance > 0);
  const totalInitial = debts.reduce((s, d) => s + Number(d.initialBalance || 0), 0);
  const totalCurrent = debts.reduce((s, d) => s + (d.paid ? 0 : Number(d.currentBalance || 0)), 0);
  const totalPaid = Math.max(0, totalInitial - totalCurrent);
  const progress = pct(totalPaid, totalInitial);
  const minPayments = activeDebts.reduce((s, d) => s + Number(d.minPayment || 0), 0);
  const available = income - livingExpenses - minPayments;
  const monthlyInterestTotal = activeDebts.reduce((s, d) => s + monthlyInterest(d.currentBalance, d.annualRate), 0);
  // Cálculo informativo: saldos + interés del CAT desde la fecha de cada saldo.
  const estimatedTotal = activeDebts.reduce((s, d) => s + estimateBalanceToday(d).balance, 0);
  const payoff = useMemo(
    () => calculatePayoffPlan(debts, income, livingExpenses, startMonth, { strategy }),
    [debts, income, livingExpenses, startMonth, strategy]
  );
  // La otra estrategia, para comparar cuánto interés y tiempo ahorraría.
  const payoffAlt = useMemo(
    () => calculatePayoffPlan(debts, income, livingExpenses, startMonth, { strategy: strategy === 'avalanche' ? 'snowball' : 'avalanche' }),
    [debts, income, livingExpenses, startMonth, strategy]
  );

  const totals = { totalInitial, totalCurrent, totalPaid, progress, minPayments, available, livingExpenses, monthlyInterestTotal };

  // ─── Navegación ───
  useEffect(() => {
    if (path === '/expenses') setTab('expenses');
    else if (tab === 'expenses') setTab(lastMainTabRef.current);
  }, [path, tab]);

  const selectTab = (k) => {
    if (k === 'expenses') { setTab('expenses'); navigate('/expenses'); return; }
    lastMainTabRef.current = k;
    setTab(k);
    navigate('/');
  };

  // Aviso de error de guardado: se oculta solo.
  useEffect(() => {
    if (!saveError) return undefined;
    const t = setTimeout(clearSaveError, 6000);
    return () => clearTimeout(t);
  }, [saveError, clearSaveError]);

  // ─── Acciones de deudas ───
  const handleSaveAddDebt = async (payload) => {
    try {
      await addDebt(payload);
    } catch (err) {
      reportSaveError(err);
    }
  };

  const handleSaveEditDebt = (id, payload) => {
    const paid = payload.currentBalance <= 0;
    patchDebt(id, { ...payload, paid });
  };

  const handleDeleteDebt = async (id) => {
    const debt = debts.find((d) => d.id === id);
    if (!debt || !window.confirm(`¿Eliminar la deuda «${debt.name}»? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteDebt(id);
      setIdentityModal(null);
    } catch (err) {
      reportSaveError(err);
    }
  };

  const handleResetPlan = async () => {
    if (!window.confirm('¿Borrar tus deudas, ingreso, presupuesto, cuentas y avance de la ruta? Tus gastos registrados no se borran.')) return;
    try {
      await resetPlan();
    } catch (err) {
      reportSaveError(err);
    }
  };

  // ─── Presupuesto ───
  const handleSaveBudgetItem = (index, item) => {
    setBudgetItems((prev) => prev.map((it, i) => (i === index ? item : it)));
  };
  const handleDeleteBudgetItem = (index) => {
    setBudgetItems((prev) => prev.filter((_, i) => i !== index));
  };

  const freeLabel = payoff.freeMonth ? formatMonthKey(payoff.freeMonth, { month: 'short', year: 'numeric' }) : null;
  const headerSub = !debts.length
    ? 'Agrega tus deudas para empezar'
    : !activeDebts.length
      ? '¡Sin deudas activas!'
      : freeLabel
        ? `${progress}% liberado · Libre: ${freeLabel}`
        : `${progress}% liberado`;

  return (
    <div className="app">
      <div className="header">
        <div className="header-left">
          <h1>Plan de <span>Liquidación</span></h1>
          <div className="header-left-row">
            <p>Hola{user?.username ? `, ${user.username}` : ''}. Tus números se guardan en tu cuenta.</p>
            <button type="button" className="btn-ghost header-logout"
              onClick={() => { if (window.confirm('¿Cerrar sesión?')) logout(); }}>
              Cerrar sesión
            </button>
          </div>
        </div>
        <div className="header-right">
          <div className="header-badge">
            <div className="label">Total restante</div>
            <div className="value">{fmt(totalCurrent)}</div>
            <div className="sub">{headerSub}</div>
            {estimatedTotal - totalCurrent >= 1 ? (
              <div className="sub header-estimate" title="Cálculo de la app con el CAT de cada deuda; tus saldos no se modifican">
                ≈ {fmt(estimatedTotal)} a hoy con intereses
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="global-progress animate-in">
        <div className="progress-header">
          <span>PROGRESO GLOBAL</span>
          <strong>{fmt(totalPaid)} pagados de {fmt(totalInitial)}</strong>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map(([k, icon, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} aria-label={label} title={label}
            className={`tab-btn${tab === k ? ' active' : ''}`} onClick={() => selectTab(k)}>
            <span className="tab-icon">{icon}</span>
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </div>

      {saveError ? (
        <div className="app-notice app-notice--error" role="alert">
          <span>{saveError}</span>
          <button type="button" className="btn-ghost" onClick={clearSaveError} aria-label="Cerrar aviso">✕</button>
        </div>
      ) : null}

      {tab === 'expenses' ? (
        <ExpensesPage debts={debts} onDebtPayment={payDebt} />
      ) : status === 'loading' ? (
        <p className="app-loading">Cargando tu plan…</p>
      ) : status === 'error' ? (
        <div className="card app-load-error" role="alert">
          <p>No se pudieron cargar tus datos: {loadError}</p>
          <button type="button" className="btn" onClick={reload}>Reintentar</button>
        </div>
      ) : (
        <>
          {tab === 'dashboard' && (
            <DashboardView debts={debts} income={income} totals={totals} payoff={payoff}
              onAddDebt={() => setIdentityModal({ variant: 'add' })} onGoTo={selectTab} />
          )}
          {tab === 'debts' && (
            <DebtsView debts={debts} totals={totals} patchDebt={patchDebt}
              onAdd={() => setIdentityModal({ variant: 'add' })}
              onEdit={(id) => setIdentityModal({ variant: 'edit', id })} />
          )}
          {tab === 'charts' && <ChartsView debts={debts} income={income} totals={totals} />}
          {tab === 'timeline' && (
            <TimelineView payoff={payoff} payoffAlt={payoffAlt} startMonth={startMonth} completedMonths={completedMonths}
              setCompletedMonths={plan.setCompletedMonths} strategy={strategy} setStrategy={setStrategy} onGoTo={selectTab} />
          )}
          {tab === 'settings' && (
            <SettingsView plan={plan} totals={totals} onEditBudgetItem={setEditBudgetIndex}
              onReset={handleResetPlan} />
          )}
        </>
      )}

      <BudgetItemModal
        open={editBudgetIndex !== null}
        item={editBudgetIndex !== null ? budgetItems[editBudgetIndex] : null}
        index={editBudgetIndex}
        onClose={() => setEditBudgetIndex(null)}
        onSave={handleSaveBudgetItem}
        onDelete={handleDeleteBudgetItem}
      />
      <DebtIdentityModal
        open={identityModal != null}
        variant={identityModal?.variant}
        debt={identityModal?.variant === 'edit' ? debts.find((d) => d.id === identityModal.id) : null}
        onClose={() => setIdentityModal(null)}
        onSaveAdd={handleSaveAddDebt}
        onSaveEdit={handleSaveEditDebt}
        onDelete={handleDeleteDebt}
      />
    </div>
  );
}
