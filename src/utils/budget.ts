/**
 * Money forecast for the Smart Daily Plan: how long the balance lasts until the
 * deadline, and when each reward becomes affordable while keeping an emergency reserve.
 * Pure functions only, so the numbers can be checked without the UI.
 */

export interface SpendAssumptions {
  /** Food per day, in CNY. */
  foodPerDay: number;
  /** Electricity recharge amount, in CNY. */
  electricityRecharge: number;
  /** Average days between electricity recharges (user said every 3–4 days). */
  electricityEveryDays: number;
  /** Phone bill per month, in CNY. */
  phonePerMonth: number;
  /** Bike charging cost per charge, in CNY. */
  bikeChargePerCharge: number;
  /** Average days between bike charges. */
  bikeEveryDays: number;
}

export interface Reward {
  id: string;
  name: string;
  cost: number;
}

export interface ForecastInput {
  balance: number;
  /** Local date, YYYY-MM-DD. */
  today: string;
  /** Last day the money must last, YYYY-MM-DD. */
  deadline: string;
  assumptions: SpendAssumptions;
  rewards: Reward[];
  reserve: number;
}

export interface RewardStatus {
  rewardId: string;
  name: string;
  cost: number;
  /** First day the reward is affordable while keeping the reserve and earlier rewards funded. Null = not by deadline. */
  affordableFrom: string | null;
}

export interface ForecastResult {
  daysLeft: number;
  dailyBurn: number;
  /** Balance at the deadline if no reward is bought. */
  endWithoutRewards: number;
  /** Balance at the deadline if every reward is bought. */
  endWithAllRewards: number;
  /** Extra money needed to keep the reserve and buy every reward by the deadline (0 = enough). */
  shortfall: number;
  rewards: RewardStatus[];
}

export const BUDGET_DEADLINE = '2027-03-31';
export const EMERGENCY_RESERVE = 200;

export const DEFAULT_SPEND: SpendAssumptions = {
  foodPerDay: 17,
  electricityRecharge: 30,
  electricityEveryDays: 3.5,
  phonePerMonth: 40,
  bikeChargePerCharge: 3,
  bikeEveryDays: 3,
};

/** Food stretch goal from the plan: ¥13/day. */
export const STRETCH_SPEND: SpendAssumptions = { ...DEFAULT_SPEND, foodPerDay: 13 };

export const DEFAULT_REWARDS: Reward[] = [
  { id: 'keyboard', name: 'Musical keyboard', cost: 145 },
  { id: 'jacket', name: 'Leather jacket', cost: 150 },
];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Average CNY spent per day across all recurring costs. */
export function dailyBurn(a: SpendAssumptions): number {
  return round2(
    a.foodPerDay +
      a.electricityRecharge / a.electricityEveryDays +
      a.phonePerMonth / 30 +
      a.bikeChargePerCharge / a.bikeEveryDays,
  );
}

function parseIsoUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoUtc(toIso) - parseIsoUtc(fromIso)) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  return new Date(parseIsoUtc(iso) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Savings model: each day the burn is subtracted from the balance. A reward is affordable
 * on a day when the balance still covers the reserve, every earlier reward, and its own cost.
 * Nothing is bought automatically, so the balance is not reduced by rewards here.
 */
export function forecastBudget(input: ForecastInput): ForecastResult {
  const { balance, today, deadline, assumptions, reserve } = input;
  const daysLeft = Math.max(0, daysBetween(today, deadline));
  const burn = dailyBurn(assumptions);
  const totalRewardCost = input.rewards.reduce((sum, r) => sum + r.cost, 0);

  const endWithoutRewards = round2(balance - burn * daysLeft);
  const endWithAllRewards = round2(endWithoutRewards - totalRewardCost);
  const shortfall = round2(Math.max(0, reserve - endWithAllRewards));

  // Rewards are funded in list order; each one needs its cost plus the reserve and the costs of earlier rewards.
  const statuses: RewardStatus[] = [];
  let committed = 0;
  for (const reward of input.rewards) {
    let affordableFrom: string | null = null;
    for (let day = 0; day <= daysLeft; day++) {
      const available = balance - burn * day - committed;
      if (available - reserve >= reward.cost) {
        affordableFrom = addDays(today, day);
        break;
      }
    }
    statuses.push({ rewardId: reward.id, name: reward.name, cost: reward.cost, affordableFrom });
    committed += reward.cost;
  }

  return {
    daysLeft,
    dailyBurn: burn,
    endWithoutRewards,
    endWithAllRewards,
    shortfall,
    rewards: statuses,
  };
}
