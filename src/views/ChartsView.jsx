import { BarChart } from '../components/BarChart.jsx';
import { DonutChart } from '../components/DonutChart.jsx';
import { fmt, pct } from '../utils/format.js';

export function ChartsView({ debts, income, totals }) {
  const { livingExpenses, minPayments, available } = totals;
  const hasActive = debts.some((d) => !d.paid && d.currentBalance > 0);
  const rows = [
    { label: 'Ingreso', value: income, color: '#4fd1a5', pct: income > 0 ? 100 : 0 },
    { label: 'Gastos de vida', value: livingExpenses, color: '#4a8cf7', pct: pct(livingExpenses, income) },
    { label: 'Mínimos', value: minPayments, color: '#a78bfa', pct: pct(minPayments, income) },
    { label: 'Disponible para atacar', value: Math.max(0, available), color: '#f0c040', pct: pct(Math.max(0, available), income) },
  ];

  return (
    <div className="animate-in">
      <div className="section-title">Gráficas <span>· Visualización del progreso</span></div>
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-title"><span className="dot" style={{ background: '#4a8cf7' }} /> Saldo inicial vs actual por deuda</div>
        {debts.length ? <div className="chart-wrap"><BarChart debts={debts} /></div> : <p className="chart-empty">Agrega deudas para ver la gráfica.</p>}
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-title"><span className="dot" style={{ background: '#a78bfa' }} /> Distribución actual</div>
          {hasActive ? <div className="chart-wrap" style={{ maxHeight: 260 }}><DonutChart debts={debts} /></div> : <p className="chart-empty">Sin deudas activas.</p>}
        </div>
        <div className="card">
          <div className="card-title"><span className="dot" style={{ background: '#4fd1a5' }} /> Flujo mensual</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 8 }}>
            {rows.map((item) => (
              <div key={item.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                  <span style={{ color: 'var(--muted)' }}>{item.label}</span>
                  <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: item.color }}>{fmt(item.value)}</span>
                </div>
                <div className="debt-bar"><div className="debt-bar-fill" style={{ width: `${item.pct}%`, '--bar-color': item.color }} /></div>
              </div>
            ))}
          </div>
          {available < 0 ? (
            <p className="plan-hint" style={{ color: '#e05a6b' }}>Tus gastos y mínimos superan tu ingreso por {fmt(-available)}.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
