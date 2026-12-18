import { DebtAvatar } from '../components/DebtAvatar.jsx';
import { fmt, fmtShortDate, pct } from '../utils/format.js';
import {
  daysBetween, estimateBalanceAt, estimateBalanceToday, monthlyInterest, monthlyRateFromCat, nextCutoff, todayIso,
} from '../utils/payoff.js';

const toNumber = (v) => Math.max(0, Number(v) || 0);

export function DebtsView({ debts, totals, patchDebt, onAdd, onEdit }) {
  const togglePaid = (d) => {
    if (d.paid) patchDebt(d.id, { paid: false, currentBalance: d.currentBalance > 0 ? d.currentBalance : d.initialBalance });
    else patchDebt(d.id, { paid: true, currentBalance: 0 });
  };

  return (
    <div className="animate-in">
      <div className="debts-section-head">
        <div className="section-title section-title--inline">
          Mis Deudas <span>· Edita el saldo actual para registrar pagos</span>
        </div>
        <button type="button" className="btn" onClick={onAdd}>Agregar deuda</button>
      </div>

      {debts.length === 0 ? (
        <div className="card empty-state">
          <p>Aún no tienes deudas registradas.</p>
          <div className="empty-state-actions">
            <button type="button" className="btn" onClick={onAdd}>Agregar deuda</button>
          </div>
        </div>
      ) : (
        <div className="debt-list">
          {debts.map((d) => {
            const p = d.paid ? 100 : pct(d.initialBalance - d.currentBalance, d.initialBalance);
            const interest = monthlyInterest(d.currentBalance, d.annualRate);
            const minTooLow = !d.paid && interest > 0 && d.minPayment <= interest;
            const estimate = estimateBalanceToday(d);
            const dateLabel = fmtShortDate(d.balanceDate);
            const nextCut = nextCutoff(d.cutoffDay);
            const daysToCut = nextCut ? daysBetween(todayIso(), nextCut) : 0;
            const atCut = nextCut ? estimateBalanceAt(d, nextCut) : null;
            const hasRate = d.annualRate > 0 && d.currentBalance > 0;
            return (
              <div key={d.id} className={`debt-item${d.paid ? ' paid' : ''}`} style={{ borderLeft: `3px solid ${d.color}` }}>
                <div className="debt-header">
                  <div className="debt-name"><DebtAvatar debt={d} className="emoji" size={20} /><span className="debt-title-text">{d.name}</span></div>
                  <div className="debt-header-actions">
                    <button type="button" className="btn-ghost debt-inline-edit" onClick={() => onEdit(d.id)}>Editar</button>
                    <button type="button" className="btn-ghost" onClick={() => togglePaid(d)}>{d.paid ? 'Reabrir' : 'Marcar pagada'}</button>
                  </div>
                </div>
                {!d.paid && (
                  <>
                    <div className="debt-inputs">
                      <div>
                        <label className="debt-mini-label" htmlFor={`ini-${d.id}`}>Saldo inicial</label>
                        <input id={`ini-${d.id}`} className="debt-mini-input" type="number" min="0" value={d.initialBalance}
                          onChange={(e) => patchDebt(d.id, { initialBalance: toNumber(e.target.value) })} />
                      </div>
                      <div>
                        <label className="debt-mini-label" htmlFor={`cur-${d.id}`}>Saldo actual</label>
                        <input id={`cur-${d.id}`} className="debt-mini-input" type="number" min="0" value={d.currentBalance}
                          onChange={(e) => patchDebt(d.id, { currentBalance: toNumber(e.target.value) })}
                          onBlur={(e) => { if (toNumber(e.target.value) === 0) patchDebt(d.id, { paid: true }); }} />
                      </div>
                      <div>
                        <label className="debt-mini-label" htmlFor={`min-${d.id}`}>Pago mínimo</label>
                        <input id={`min-${d.id}`} className="debt-mini-input" type="number" min="0" value={d.minPayment}
                          onChange={(e) => patchDebt(d.id, { minPayment: toNumber(e.target.value) })} />
                      </div>
                      <div>
                        <label className="debt-mini-label" htmlFor={`cat-${d.id}`}>CAT anual %</label>
                        <input id={`cat-${d.id}`} className="debt-mini-input" type="number" min="0" max="999" step="0.1"
                          value={d.annualRate || ''} placeholder="0"
                          onChange={(e) => patchDebt(d.id, { annualRate: Math.min(999, toNumber(e.target.value)) })} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                        <div className="debt-mini-label">Progreso</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 20, fontWeight: 800, color: d.color }}>{p}%</div>
                      </div>
                    </div>
                    <div className="debt-bar" style={{ marginTop: 12 }}><div className="debt-bar-fill" style={{ width: `${p}%`, '--bar-color': d.color }} /></div>
                    {hasRate ? (
                      <div className="debt-estimate">
                        <span className="computed-value-tag">Cálculo de la app</span>
                        <span>
                          Saldo estimado hoy: <strong>{fmt(estimate.balance)}</strong>
                          {estimate.days > 0
                            ? <> · +{fmt(estimate.interest)} de intereses en {estimate.days} {estimate.days === 1 ? 'día' : 'días'}{dateLabel ? <> desde tu saldo del {dateLabel}</> : null}</>
                            : <> · tu saldo es de hoy; desde mañana se le suma el interés del CAT</>}
                        </span>
                      </div>
                    ) : null}
                    {nextCut ? (
                      <p className="debt-cutoff">
                        📅 Próximo corte: <strong>{fmtShortDate(nextCut)}</strong>
                        {' '}({daysToCut === 0 ? 'hoy' : daysToCut === 1 ? 'mañana' : `en ${daysToCut} días`})
                        {hasRate ? <> · saldo estimado para ese día ≈ <strong>{fmt(atCut.balance)}</strong></> : null}
                      </p>
                    ) : null}
                    {d.annualRate > 0 ? (
                      <p className={`debt-interest${minTooLow ? ' debt-interest--warn' : ''}`}>
                        {minTooLow ? '⚠️ ' : ''}Interés estimado este mes: <strong>{fmt(interest)}</strong>
                        {' '}({(monthlyRateFromCat(d.annualRate) * 100).toFixed(2)}% mensual)
                        {minTooLow ? ' · el pago mínimo no alcanza a cubrirlo, la deuda crece si solo pagas el mínimo.' : ''}
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <hr className="divider" />
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <div className="total-pill">Total activo: <strong style={{ color: 'var(--accent)' }}>{fmt(totals.totalCurrent)}</strong></div>
        <div className="total-pill">Mínimos: <strong style={{ color: 'var(--blue)' }}>{fmt(totals.minPayments)}</strong></div>
      </div>
    </div>
  );
}
