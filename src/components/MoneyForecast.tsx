import { useMemo } from 'react';
import { Keyboard, Shirt, Wallet } from 'lucide-react';
import { todayIsoLocal } from '../utils/quests';
import { BUDGET_DEADLINE, DEFAULT_REWARDS, DEFAULT_SPEND, EMERGENCY_RESERVE, forecastBudget } from '../utils/budget';
import './MoneyForecast.css';

interface MoneyForecastProps {
  balance: number;
}

const REWARD_ICON: Record<string, JSX.Element> = {
  keyboard: <Keyboard size={18} aria-hidden="true" />,
  jacket: <Shirt size={18} aria-hidden="true" />,
};

const yuan = (value: number) => `¥${Math.round(value)}`;

export function MoneyForecast({ balance }: MoneyForecastProps) {
  const today = todayIsoLocal();
  const result = useMemo(
    () =>
      forecastBudget({
        balance,
        today,
        deadline: BUDGET_DEADLINE,
        assumptions: DEFAULT_SPEND,
        rewards: DEFAULT_REWARDS,
        reserve: EMERGENCY_RESERVE,
      }),
    [balance, today],
  );
  const ok = result.shortfall <= 0;

  return (
    <section className="mf-root" aria-label="Wallet forecast">
      <div className="mf-top">
        <Wallet size={18} aria-hidden="true" />
        <strong className="mf-balance">{yuan(balance)}</strong>
        <span className={ok ? 'mf-badge mf-ok' : 'mf-badge mf-bad'}>{ok ? '✓' : `−${yuan(result.shortfall)}`}</span>
      </div>

      <ul className="mf-rewards">
        {result.rewards.map((r) => (
          <li key={r.rewardId} className={r.affordableFrom ? 'mf-reward is-ok' : 'mf-reward'}>
            {REWARD_ICON[r.rewardId] ?? <Wallet size={18} aria-hidden="true" />}
            <span>{yuan(r.cost)}</span>
            <span className="mf-date">{r.affordableFrom ? r.affordableFrom.slice(5) : '—'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
