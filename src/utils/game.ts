import type { ArchiveData, GameState, QuestCategory, QuestDifficulty } from '../types';
import { formatIsoDateLocal } from './quests';

/* ==========================================================================
   MONARCH LAYER
   Everything here is DERIVED from your real quest records. Nothing in this
   file awards XP or changes the leveling maths, so progression stays honest:
   shadows, gates and chests are rewards for work you actually logged.
   ========================================================================== */

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#9aa4b2',
  uncommon: '#5ee08a',
  rare: '#4aa8ff',
  epic: '#b46bff',
  legendary: '#ffb020',
  mythic: '#ff3d6e',
};

export function defaultGame(): GameState {
  return { skills: [], loot: {}, claimedGates: [], shadowNames: {}, equipped: {}, gateSeen: {} };
}

export function getGame(archive: ArchiveData): GameState {
  const g = archive.game;
  const d = defaultGame();
  if (!g) return d;
  return {
    skills: Array.isArray(g.skills) ? g.skills : d.skills,
    loot: g.loot && typeof g.loot === 'object' ? g.loot : d.loot,
    claimedGates: Array.isArray(g.claimedGates) ? g.claimedGates : d.claimedGates,
    shadowNames: g.shadowNames && typeof g.shadowNames === 'object' ? g.shadowNames : d.shadowNames,
    equipped: g.equipped && typeof g.equipped === 'object' ? g.equipped : d.equipped,
    gateSeen: g.gateSeen && typeof g.gateSeen === 'object' ? g.gateSeen : d.gateSeen,
  };
}

/* ---------- deterministic randomness ---------- */
export function hash32(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- completed quest feed ---------- */
export interface CompletedQuest {
  id: string;
  title: string;
  category: QuestCategory;
  difficulty: QuestDifficulty;
  xp: number;
  date: string; // YYYY-MM-DD local
}

export function collectCompleted(archive: ArchiveData): CompletedQuest[] {
  const out = new Map<string, CompletedQuest>();
  for (const h of archive.questHistory) {
    if (h.status !== 'completed' || h.title.startsWith('[MAIN QUEST]')) continue;
    out.set(h.id, {
      id: h.id,
      title: h.title,
      category: h.category,
      difficulty: h.difficulty,
      xp: h.xpReward,
      date: h.date,
    });
  }
  const live = [...archive.dailyQuests, ...archive.persistentQuests];
  for (const q of live) {
    if (q.status !== 'completed' || out.has(q.id)) continue;
    const date = q.completedAt ? formatIsoDateLocal(new Date(q.completedAt)) : q.date;
    out.set(q.id, {
      id: q.id,
      title: q.title,
      category: q.category,
      difficulty: q.difficulty,
      xp: q.xpReward,
      date,
    });
  }
  return [...out.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/* ==========================================================================
   SKILL TREE
   ========================================================================== */
export type Branch = 'focus' | 'vigor' | 'will' | 'fortune';

export interface SkillNode {
  id: string;
  branch: Branch;
  tier: 1 | 2 | 3;
  name: string;
  desc: string;
  cost: number;
  requires?: string;
}

export const BRANCH_META: Record<Branch, { label: string; color: string; blurb: string }> = {
  focus: { label: 'Focus', color: '#ffc933', blurb: 'Boss damage in Dungeon Gates' },
  vigor: { label: 'Vigor', color: '#ff5a3c', blurb: 'Throne room glow and aura' },
  will: { label: 'Will', color: '#b46bff', blurb: 'Shadow army power' },
  fortune: { label: 'Fortune', color: '#5ee08a', blurb: 'Better chest drops' },
};

const mk = (
  branch: Branch,
  tier: 1 | 2 | 3,
  name: string,
  desc: string,
): SkillNode => ({
  id: `${branch}${tier}`,
  branch,
  tier,
  name,
  desc,
  cost: tier,
  requires: tier > 1 ? `${branch}${tier - 1}` : undefined,
});

export const SKILL_NODES: SkillNode[] = [
  mk('focus', 1, 'Sharpened Mind', '+10% damage to Gate bosses.'),
  mk('focus', 2, 'Deep Work', '+25% total damage to Gate bosses.'),
  mk('focus', 3, 'Monarch’s Verdict', '+50% total damage to Gate bosses.'),
  mk('vigor', 1, 'Ember Heart', 'Throne room bloom +35%.'),
  mk('vigor', 2, 'Living Flame', 'Throne room bloom +70%, brighter embers.'),
  mk('vigor', 3, 'Sovereign Aura', 'Throne room bloom +105%, monarch crown ignites.'),
  mk('will', 1, 'Iron Resolve', 'Shadow army power +10%.'),
  mk('will', 2, 'Unbroken', 'Shadow army power +25%.'),
  mk('will', 3, 'Legion Command', 'Shadow army power +50%.'),
  mk('fortune', 1, 'Lucky Find', 'Chests roll a slightly higher rarity.'),
  mk('fortune', 2, 'Treasure Sense', 'Chests roll a noticeably higher rarity.'),
  mk('fortune', 3, 'Hoard Lord', 'Chests roll a much higher rarity.'),
];

export interface Perks {
  gateDamage: number;
  bloom: number;
  shadowPower: number;
  luck: number;
}

export function computePerks(skills: string[]): Perks {
  const n = (b: Branch) => skills.filter((s) => s.startsWith(b)).length;
  return {
    gateDamage: 1 + [0, 0.1, 0.25, 0.5][n('focus')],
    bloom: 1 + 0.35 * n('vigor'),
    shadowPower: 1 + [0, 0.1, 0.25, 0.5][n('will')],
    luck: n('fortune'),
  };
}

export function skillPoints(level: number, skills: string[]): { total: number; spent: number; free: number } {
  const total = Math.max(0, level - 1);
  const spent = skills.reduce((s, id) => s + (SKILL_NODES.find((n) => n.id === id)?.cost ?? 0), 0);
  return { total, spent, free: Math.max(0, total - spent) };
}

/* ==========================================================================
   SHADOW ARMY
   ========================================================================== */
export interface Shadow {
  id: string;
  name: string;
  rarity: Rarity;
  rarityIdx: number;
  kind: string;
  power: number;
  origin: string;
  date: string;
}

const KIND_BY_CATEGORY: Record<QuestCategory, string> = {
  academic: 'Scholar',
  physical: 'Knight',
  personal: 'Assassin',
  financial: 'Warden',
};

const DIFF_BASE: Record<QuestDifficulty, number> = { Easy: 0, Normal: 1, Hard: 2, Trial: 4 };

const SYL_A = ['Vor', 'Kael', 'Zha', 'Thor', 'Mir', 'Ash', 'Nyx', 'Dren', 'Ul', 'Sar', 'Bel', 'Ky', 'Ren', 'Oth', 'Vex', 'Ira'];
const SYL_B = ['ak', 'en', 'ul', 'ith', 'or', 'ax', 'im', 'ar', 'eth', 'on', 'is', 'ur'];
const SYL_C = ['', '', 'a', 'us', 'ion', 'ex', 'a', 'os'];

export function shadowFromQuest(q: CompletedQuest, perks: Perks, names: Record<string, string>): Shadow {
  const r = rng(hash32(`shadow:${q.id}`));
  let idx = DIFF_BASE[q.difficulty] ?? 0;
  if (r() < 0.1) idx += 1;
  idx = Math.min(5, idx);
  const base = SYL_A[Math.floor(r() * SYL_A.length)] + SYL_B[Math.floor(r() * SYL_B.length)] + SYL_C[Math.floor(r() * SYL_C.length)];
  const kind = KIND_BY_CATEGORY[q.category] ?? 'Soldier';
  const power = Math.round((12 + q.xp / 2) * (1 + idx * 0.55) * perks.shadowPower);
  return {
    id: q.id,
    name: names[q.id]?.trim() || base,
    rarity: RARITIES[idx],
    rarityIdx: idx,
    kind,
    power,
    origin: q.title,
    date: q.date,
  };
}

export function buildArmy(archive: ArchiveData, perks: Perks, names: Record<string, string>): Shadow[] {
  return collectCompleted(archive).map((q) => shadowFromQuest(q, perks, names));
}

export function armyTitle(count: number): string {
  if (count >= 200) return 'Monarch of Legions';
  if (count >= 100) return 'Sovereign Marshal';
  if (count >= 50) return 'Grand Commander';
  if (count >= 25) return 'Shadow Captain';
  if (count >= 10) return 'Squad Leader';
  if (count >= 1) return 'Recruit Caller';
  return 'Unawakened';
}

/* ==========================================================================
   DUNGEON GATES
   ========================================================================== */
export interface Gate {
  id: string;
  kind: 'weekly' | 'monthly';
  name: string;
  boss: string;
  rank: string;
  hp: number;
  damage: number;
  rawXp: number;
  phase: 1 | 2 | 3;
  cleared: boolean;
  claimed: boolean;
  start: string;
  end: string;
  daysLeft: number;
}

const GATE_RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
const BOSS_A = ['Hollow', 'Ashen', 'Veil', 'Thousand-Eyed', 'Gilded', 'Rotting', 'Chained', 'Starving', 'Pale', 'Sunken'];
const BOSS_B = ['Warden', 'Colossus', 'Reaper', 'Matriarch', 'Hydra', 'Archivist', 'Tyrant', 'Leviathan', 'Oracle', 'Behemoth'];

function weekStartIso(d: Date): string {
  const c = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  c.setDate(c.getDate() - ((c.getDay() + 6) % 7));
  return formatIsoDateLocal(c);
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const c = new Date(y, m - 1, d);
  c.setDate(c.getDate() + n);
  return formatIsoDateLocal(c);
}

function sumXp(done: CompletedQuest[], from: string, to: string): number {
  return done.reduce((s, q) => (q.date >= from && q.date <= to ? s + q.xp : s), 0);
}

function rankIndexForHp(hp: number): number {
  if (hp < 500) return 0;
  if (hp < 800) return 1;
  if (hp < 1200) return 2;
  if (hp < 1800) return 3;
  if (hp < 2600) return 4;
  return 5;
}

export function buildGates(archive: ArchiveData, level: number, perks: Perks, claimed: string[], now = new Date()): Gate[] {
  const done = collectCompleted(archive);
  const todayIso = formatIsoDateLocal(now);
  const gates: Gate[] = [];

  // Weekly gate (Mon–Sun)
  const wStart = weekStartIso(now);
  const wEnd = addDays(wStart, 6);
  const prevWeeks = [1, 2, 3, 4].map((i) => sumXp(done, addDays(wStart, -7 * i), addDays(wStart, -7 * i + 6)));
  const activeWeeks = prevWeeks.filter((x) => x > 0);
  const wAvg = activeWeeks.length ? activeWeeks.reduce((a, b) => a + b, 0) / activeWeeks.length : 0;
  const wHp = Math.max(400 + level * 40, Math.round((wAvg * 1.1) / 10) * 10);
  const wId = `w:${wStart}`;
  const wRaw = sumXp(done, wStart, wEnd);
  gates.push(makeGate(wId, 'weekly', wStart, wEnd, wHp, wRaw, perks, claimed, 0, todayIso));

  // Monthly calamity
  const mStartD = new Date(now.getFullYear(), now.getMonth(), 1);
  const mEndD = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const mStart = formatIsoDateLocal(mStartD);
  const mEnd = formatIsoDateLocal(mEndD);
  const prevMonths = [1, 2, 3].map((i) => {
    const s = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const e = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
    return sumXp(done, formatIsoDateLocal(s), formatIsoDateLocal(e));
  });
  const activeMonths = prevMonths.filter((x) => x > 0);
  const mAvg = activeMonths.length ? activeMonths.reduce((a, b) => a + b, 0) / activeMonths.length : 0;
  const mHp = Math.max(1600 + level * 150, Math.round((mAvg * 1.1) / 10) * 10);
  const mRaw = sumXp(done, mStart, mEnd);
  gates.push(makeGate(`m:${mStart.slice(0, 7)}`, 'monthly', mStart, mEnd, mHp, mRaw, perks, claimed, 1, todayIso));
  return gates;
}

function makeGate(
  id: string,
  kind: 'weekly' | 'monthly',
  start: string,
  end: string,
  hp: number,
  raw: number,
  perks: Perks,
  claimed: string[],
  rankBonus: number,
  todayIso: string,
): Gate {
  const r = rng(hash32(`boss:${id}`));
  const boss = `${BOSS_A[Math.floor(r() * BOSS_A.length)]} ${BOSS_B[Math.floor(r() * BOSS_B.length)]}`;
  const damage = Math.round(raw * perks.gateDamage);
  const ratio = hp > 0 ? damage / hp : 0;
  const [ey, em, ed] = end.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const daysLeft = Math.max(0, Math.round((new Date(ey, em - 1, ed).getTime() - new Date(ty, tm - 1, td).getTime()) / 86400000));
  return {
    id,
    kind,
    name: kind === 'weekly' ? 'Weekly Gate' : 'Monthly Calamity',
    boss,
    rank: GATE_RANKS[Math.min(5, rankIndexForHp(hp) + rankBonus)],
    hp,
    damage,
    rawXp: raw,
    phase: ratio >= 0.66 ? 3 : ratio >= 0.33 ? 2 : 1,
    cleared: damage >= hp,
    claimed: claimed.includes(id),
    start,
    end,
    daysLeft,
  };
}

/* ==========================================================================
   LOOT
   ========================================================================== */
export type LootSlot = 'trail' | 'frame' | 'hall';

export interface LootItem {
  id: string;
  slot: LootSlot;
  name: string;
  rarity: Rarity;
  desc: string;
}

export const LOOT_CATALOG: LootItem[] = [
  { id: 'ember-sparks', slot: 'trail', name: 'Ember Sparks', rarity: 'common', desc: 'Warm sparks trail behind your cursor.' },
  { id: 'pixel-glitch', slot: 'trail', name: 'Pixel Glitch', rarity: 'uncommon', desc: 'Square data fragments flicker and fade.' },
  { id: 'comet-tail', slot: 'trail', name: 'Comet Tail', rarity: 'rare', desc: 'A smooth, glowing comet streak.' },
  { id: 'shadow-smoke', slot: 'trail', name: 'Shadow Smoke', rarity: 'epic', desc: 'Dark wisps that curl away from the cursor.' },
  { id: 'neon-edge', slot: 'frame', name: 'Neon Edge', rarity: 'common', desc: 'Panels get a bright accent outline.' },
  { id: 'hazard-stripe', slot: 'frame', name: 'Hazard Stripe', rarity: 'uncommon', desc: 'Industrial warning stripes on panel tops.' },
  { id: 'void-rift', slot: 'frame', name: 'Void Rift', rarity: 'epic', desc: 'Panels pulse with a violet rift glow.' },
  { id: 'royal-gold', slot: 'frame', name: 'Royal Gold', rarity: 'legendary', desc: 'Gilded panel borders with a golden shimmer.' },
  { id: 'ember-hall', slot: 'hall', name: 'Ember Hall', rarity: 'common', desc: 'The default throne room: forge-lit and warm.' },
  { id: 'verdant-ruins', slot: 'hall', name: 'Verdant Ruins', rarity: 'uncommon', desc: 'Overgrown ruins under toxic green light.' },
  { id: 'frost-spire', slot: 'hall', name: 'Frost Spire', rarity: 'rare', desc: 'A frozen hall lit in cold cyan.' },
  { id: 'void-sanctum', slot: 'hall', name: 'Void Sanctum', rarity: 'mythic', desc: 'The throne floats in a violet-crimson void.' },
];

export const ALWAYS_OWNED = ['ember-hall'];

export interface HallPalette {
  bg: number;
  fog: number;
  key: number;
  rim: number;
  accent: number;
}

export const HALL_PALETTES: Record<string, HallPalette> = {
  'ember-hall': { bg: 0x0a0604, fog: 0x1a0b06, key: 0xffa060, rim: 0xff5a1f, accent: 0xffc933 },
  'verdant-ruins': { bg: 0x030805, fog: 0x07140a, key: 0xb6ff8a, rim: 0x19e3b1, accent: 0xb6ff3b },
  'frost-spire': { bg: 0x03070d, fog: 0x08141f, key: 0xbfe8ff, rim: 0x38bdf8, accent: 0x9be7ff },
  'void-sanctum': { bg: 0x07030d, fog: 0x14061c, key: 0xe0a8ff, rim: 0xff3d6e, accent: 0xb46bff },
};

export function ownedItemIds(game: GameState): Set<string> {
  const owned = new Set<string>(ALWAYS_OWNED);
  Object.values(game.loot).forEach((v) => {
    if (v !== 'essence') owned.add(v);
  });
  return owned;
}

export interface Chest {
  id: string;
  label: string;
  tier: number; // 0-5, tints the chest before opening
  opened: boolean;
  result?: LootItem | 'essence';
}

export function buildChests(archive: ArchiveData, game: GameState): Chest[] {
  const chests: Chest[] = [];
  for (const g of game.claimedGates) {
    const id = `gate:${g}`;
    chests.push({ id, label: g.startsWith('m:') ? 'Calamity Chest' : 'Gate Chest', tier: 4, ...resultFor(id, game) });
  }
  for (const q of collectCompleted(archive)) {
    const id = `q:${q.id}`;
    chests.push({ id, label: q.title, tier: Math.min(5, DIFF_BASE[q.difficulty] ?? 0), ...resultFor(id, game) });
  }
  return chests;
}

function resultFor(id: string, game: GameState): { opened: boolean; result?: LootItem | 'essence' } {
  const v = game.loot[id];
  if (!v) return { opened: false };
  if (v === 'essence') return { opened: true, result: 'essence' };
  return { opened: true, result: LOOT_CATALOG.find((i) => i.id === v) };
}

/** Rolls the contents of a chest. Deterministic per chest id, never repeats an owned item. */
export function rollChest(chest: Chest, game: GameState, perks: Perks): string {
  const r = rng(hash32(`chest:${chest.id}`));
  const owned = ownedItemIds(game);
  const bonus = chest.id.startsWith('gate:') ? 1.6 : [0, 0.5, 1.0, 1.4, 1.8, 2.2][chest.tier] ?? 0;
  const score = r() * 2.4 + bonus + perks.luck * 0.45;
  const target = Math.min(5, Math.floor(score));
  const pool = LOOT_CATALOG.filter((i) => !owned.has(i.id));
  if (pool.length === 0) return 'essence';
  // closest rarity at or below target first, then upward
  const sorted = [...pool].sort((a, b) => {
    const da = RARITIES.indexOf(a.rarity) - target;
    const db = RARITIES.indexOf(b.rarity) - target;
    const sa = da <= 0 ? -da : da + 10;
    const sb = db <= 0 ? -db : db + 10;
    return sa - sb || hash32(a.id + chest.id) - hash32(b.id + chest.id);
  });
  return sorted[0].id;
}
