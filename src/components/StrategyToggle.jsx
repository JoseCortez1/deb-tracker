import { STRATEGIES } from '../utils/payoff.js';

export function StrategyToggle({ value, onChange }) {
  return (
    <div className="strategy-toggle" role="radiogroup" aria-label="Estrategia de pago">
      {Object.entries(STRATEGIES).map(([key, s]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          className={`strategy-option${value === key ? ' active' : ''}`}
          onClick={() => onChange(key)}
        >
          <span className="strategy-option-label">{s.label}</span>
          <span className="strategy-option-sub">{s.short}</span>
        </button>
      ))}
    </div>
  );
}
