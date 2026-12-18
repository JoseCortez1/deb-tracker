import { DebtAvatar } from '../components/DebtAvatar.jsx';
import { DonutChart } from '../components/DonutChart.jsx';
import { formatMonthKey, STRATEGIES } from '../utils/payoff.js';
import { fmt, pct } from '../utils/format.js';

function PlanCard({ payoff, income, onGoTo }) {
  const target = payoff.nextTarget;
  let freedom;
  if (payoff.freeMonth) freedom = formatMonthKey(payoff.freeMonth);
  else if (!income) freedom = 'Falta tu ingreso';
  else if (payoff.stalled) freedom = payoff.stallReason === 'interest' ? 'Los intereses ganan' : 'El presupuesto no alcanza';
  else if (payoff.timeline.length) freedom = `Más de ${payoff.months} meses`;
  else freedom = '—';

  return (
    <div className="card plan-card">
      <div className="card-title"><span className="dot" style={{ background: '#4fd1a5' }} /> Tu plan ({STRATEGIES[payoff.strategy].label.toLowerCase()})</div>
      <div className="plan-grid">
        <div className="plan-item">
          <div className="plan-label">Próximo objetivo</div>
          <div className="plan-value">
            {target ? (<><DebtAvatar debt={target} size={18} /> {target.name}</>) : '—'}
          </div>
          <div className="plan-sub">
            {!target
              ? 'Sin deudas activas'
              : payoff.strategy === 'avalanche'
                ? `${fmt(target.balance)} · CAT ${target.annualRate}% (el más alto)`
                : `${fmt(target.balance)} restantes · menor saldo`}
          </div>
        </div>
        <div className="plan-item">
          <div className="plan-label">Libre de deudas</div>
          <div className="plan-value plan-value--accent">{freedom}</div>
          <div className="plan-sub">
            {payoff.freeMonth
              ? `${payoff.months} ${payoff.months === 1 ? 'mes' : 'meses'} · ${fmt(payoff.totalInterest)} de intereses`
              : 'según tu ingreso, gastos e intereses'}
          </div>
        </div>
        <div className="plan-item">
          <div className="plan-label">Para deudas cada mes</div>
          <div className="plan-value">{fmt(payoff.monthlyBudget)}</div>
          <div className="plan-sub">ingreso − gastos de vida</div>
        </div>
      </div>
      {(!income || payoff.stalled) ? (
        <p className="plan-hint">
          {!income
            ? 'Captura tu ingreso mensual para calcular cuándo terminas de pagar.'
            : payoff.stallReason === 'interest'
              ? 'Lo que puedes pagar al mes no cubre los intereses: la deuda crece. Sube el pago o reduce gastos.'
              : 'Tus gastos de vida igualan o superan tu ingreso: ajusta el presupuesto para avanzar.'}{' '}
          <button type="button" className="btn-link" onClick={() => onGoTo('settings')}>Ir a Configuración</button>
        </p>
      ) : (
        <p className="plan-hint">
          {payoff.strategy === 'avalanche'
            ? 'Paga los mínimos de todas y manda todo lo que sobre a la deuda con el CAT más alto.'
            : 'Paga los mínimos de todas y manda todo lo que sobre a la deuda más chica.'}{' '}
          Cuando se liquide, su mínimo se suma al siguiente ataque.{' '}
          <button type="button" className="btn-link" onClick={() => onGoTo('timeline')}>Ver la ruta mes a mes</button>
        </p>
      )}
    </div>
  );
}

export function DashboardView({ debts, income, totals, payoff, onAddDebt, onGoTo }) {
  const { totalPaid, totalCurrent, minPayments, available, monthlyInterestTotal } = totals;
  const activeCount = debts.filter((d) => !d.paid && d.currentBalance > 0).length;

  if (!debts.length) {
    return (
      <div className="animate-in">
        <div className="card empty-state">
          <div className="empty-state-icon" aria-hidden="true">💳</div>
          <h2>Empieza tu plan de liquidación</h2>
          <p>Agrega tus deudas con su saldo y pago mínimo. Luego captura tu ingreso y tus gastos de vida en Configuración para calcular tu ruta al $0.</p>
          <div className="empty-state-actions">
            <button type="button" className="btn" onClick={onAddDebt}>Agregar mi primera deuda</button>
            <button type="button" className="btn-ghost" onClick={() => onGoTo('settings')}>Configurar ingreso</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in">
      <div className="grid-3">
        <div className="stat-card" style={{ '--accent-color': '#4fd1a5' }}>
          <div className="stat-label">Disponible para atacar</div>
          <div className="stat-value" style={{ color: available > 0 ? '#4fd1a5' : '#e05a6b' }}>{fmt(available)}</div>
          <div className="stat-sub">ingreso − gastos − mínimos</div>
        </div>
        <div className="stat-card" style={{ '--accent-color': '#4a8cf7' }}>
          <div className="stat-label">Ingreso mensual</div>
          <div className="stat-value">{fmt(income)}</div>
          <div className="stat-sub">neto · se ajusta en Configuración</div>
        </div>
        <div className="stat-card" style={{ '--accent-color': '#a78bfa' }}>
          <div className="stat-label">Mínimos totales</div>
          <div className="stat-value">{fmt(minPayments)}</div>
          <div className="stat-sub">
            {activeCount} {activeCount === 1 ? 'deuda activa' : 'deudas activas'}
            {monthlyInterestTotal > 0 ? ` · intereses ≈ ${fmt(monthlyInterestTotal)}/mes` : ''}
          </div>
        </div>
      </div>

      <PlanCard payoff={payoff} income={income} onGoTo={onGoTo} />

      <div className="grid-2">
        <div className="card">
          <div className="card-title"><span className="dot" style={{ background: '#4a8cf7' }} /> Distribución de deuda</div>
          {activeCount ? (
            <div className="chart-wrap" style={{ maxHeight: 240 }}><DonutChart debts={debts} /></div>
          ) : (
            <p className="chart-empty">🎉 Todas tus deudas están liquidadas.</p>
          )}
          <div className="legend-row">
            {debts.map((d) => (
              <span key={d.id} className="legend-item" style={{ color: d.paid ? '#4fd1a5' : '#6b7a9e' }}>
                <span className="legend-dot" style={{ background: d.color }} />
                {d.name} {d.paid ? '✓' : fmt(d.currentBalance)}
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title"><span className="dot" style={{ background: '#f0c040' }} /> Estado de deudas</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {debts.map((d) => {
              const p = d.paid ? 100 : pct(d.initialBalance - d.currentBalance, d.initialBalance);
              return (
                <div key={d.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <DebtAvatar debt={d} size={18} /> {d.name}
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', color: d.paid ? '#4fd1a5' : '#e8edf7', fontSize: 12 }}>
                      {d.paid ? 'LIQUIDADA' : fmt(d.currentBalance)}
                    </span>
                  </div>
                  <div className="debt-bar"><div className="debt-bar-fill" style={{ width: `${p}%`, '--bar-color': d.color }} /></div>
                </div>
              );
            })}
          </div>
          <hr className="divider" />
          <div style={{ display: 'flex', gap: 10 }}>
            <div className="mini-total mini-total--green">
              <div className="mini-total-label">PAGADO</div>
              <div className="mini-total-value">{fmt(totalPaid)}</div>
            </div>
            <div className="mini-total mini-total--red">
              <div className="mini-total-label">RESTANTE</div>
              <div className="mini-total-value">{fmt(totalCurrent)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
