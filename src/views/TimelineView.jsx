import { StrategyToggle } from '../components/StrategyToggle.jsx';
import { formatMonthKey, STRATEGIES } from '../utils/payoff.js';
import { fmt } from '../utils/format.js';

function compareText(payoff, alt) {
  if (!payoff.finished || !alt.finished) return null;
  const interestDiff = Math.round(payoff.totalInterest - alt.totalInterest);
  const monthDiff = payoff.months - alt.months;
  const altLabel = STRATEGIES[alt.strategy].label.toLowerCase();
  if (interestDiff >= 1 || monthDiff > 0) {
    const parts = [];
    if (interestDiff >= 1) parts.push(`pagarías ${fmt(interestDiff)} menos de intereses`);
    if (monthDiff > 0) parts.push(`terminarías ${monthDiff} ${monthDiff === 1 ? 'mes' : 'meses'} antes`);
    return `💡 Con ${altLabel} ${parts.join(' y ')}.`;
  }
  if (interestDiff <= -1) return `✓ Esta estrategia te ahorra ${fmt(-interestDiff)} de intereses frente a ${altLabel}.`;
  return null;
}

export function TimelineView({ payoff, payoffAlt, startMonth, completedMonths, setCompletedMonths, strategy, setStrategy, onGoTo }) {
  const { timeline } = payoff;

  const toggleMonth = (date) => {
    setCompletedMonths((prev) => (prev.includes(date) ? prev.filter((m) => m !== date) : [...prev, date]));
  };

  let summary = null;
  if (payoff.freeMonth) {
    summary = `Libre de deudas en ${formatMonthKey(payoff.freeMonth)} · ${payoff.months} ${payoff.months === 1 ? 'mes' : 'meses'} desde ${formatMonthKey(startMonth)} · ${fmt(payoff.totalInterest)} de intereses`;
  } else if (timeline.length) {
    summary = `Con tu presupuesto actual no terminas en ${payoff.months} meses. Sube el pago a deudas o reduce gastos.`;
  }
  const comparison = payoffAlt ? compareText(payoff, payoffAlt) : null;

  return (
    <div className="animate-in">
      <div className="section-title">Ruta al $0 <span>· Plan mes a mes con intereses</span></div>
      <StrategyToggle value={strategy} onChange={setStrategy} />
      {summary ? <p className="timeline-summary">{summary} · Toca un mes para marcarlo como cumplido.</p> : null}
      {comparison ? <p className="timeline-compare">{comparison}</p> : null}
      <div className="timeline">
        {timeline.length === 0 ? (
          <div className="timeline-empty">
            <p>
              {payoff.stalled
                ? payoff.stallReason === 'interest'
                  ? 'Lo que puedes pagar al mes no cubre los intereses: la deuda crece cada mes. Sube el pago a deudas o reduce gastos.'
                  : 'Tu presupuesto para deudas es $0: tus gastos de vida igualan o superan tu ingreso.'
                : payoff.nextTarget
                  ? 'Captura tu ingreso mensual y tus gastos de vida para generar tu ruta.'
                  : 'No tienes deudas activas. ¡Nada que pagar!'}
            </p>
            {payoff.nextTarget ? (
              <button type="button" className="btn" onClick={() => onGoTo('settings')}>Ir a Configuración</button>
            ) : null}
          </div>
        ) : (
          timeline.map((item, i) => {
            const done = completedMonths.includes(item.date);
            return (
              <div key={item.date} className="tl-item">
                <div className="tl-date">
                  <strong>{item.monthName}</strong>{' '}{item.year}
                </div>
                <div className="tl-line-wrap">
                  <div className={`tl-dot${done ? ' done' : ''}`} style={{ '--dot-color': done ? '#4fd1a5' : '#1f2a45' }}>
                    {done ? '✓' : i + 1}
                  </div>
                  {i < timeline.length - 1 && <div className="tl-connector" />}
                </div>
                <div role="button" tabIndex={0} aria-pressed={done}
                  className={`tl-body${done ? ' done' : ''}`}
                  onClick={() => toggleMonth(item.date)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMonth(item.date); } }}
                  style={{ cursor: 'pointer' }}>
                  <div className="tl-month">{item.month}</div>
                  <div className="tl-goal">{item.goal}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: 6 }}>
                    {item.debts.filter((d) => d.balance > 0).map((d) => (
                      <span key={d.id} className="tl-badge" style={{ background: (d.color || '#6b7280') + '22', color: 'var(--text)' }}>
                        {d.emoji} {fmt(d.balance)}
                      </span>
                    ))}
                  </div>
                  {item.badge && <span className="tl-badge" style={{ marginTop: 4 }}>{item.badge}</span>}
                  {done && <span className="tl-badge" style={{ marginLeft: 8, background: 'rgba(240,192,64,0.1)', color: 'var(--accent)' }}>CUMPLIDO</span>}
                  <div style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--muted)', marginTop: 6 }}>
                    Pagas {fmt(item.paidThisMonth)}
                    {item.interest > 0 ? ` · Intereses ${fmt(item.interest)}` : ''}
                    {' · '}Restante: {fmt(item.remaining)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
