import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { Check, Crown, DoorOpen, Flame, Ghost, Gift, Lock, Sparkles } from 'lucide-react';
import type { ArchiveData, GameState, PlayerSystemState, ToastMessage } from '../types';
import {
  BRANCH_META,
  LOOT_CATALOG,
  RARITIES,
  RARITY_COLOR,
  SKILL_NODES,
  armyTitle,
  buildArmy,
  buildChests,
  buildGates,
  computePerks,
  getGame,
  ownedItemIds,
  rollChest,
  skillPoints,
  type Branch,
  type Chest,
  type Gate,
  type LootItem,
  type LootSlot,
  type SkillNode,
} from '../utils/game';
import { ThroneScene } from './ThroneScene';

type HubTab = 'army' | 'gates' | 'skills' | 'vault';

interface MonarchHubProps {
  archive: ArchiveData;
  system: PlayerSystemState;
  onUpdateGame: (updater: (g: GameState) => GameState) => void;
  onNotify: (text: string, type?: ToastMessage['type']) => void;
}

const TABS: Array<{ id: HubTab; label: string; icon: typeof Ghost }> = [
  { id: 'army', label: 'Shadow Army', icon: Ghost },
  { id: 'gates', label: 'Dungeon Gates', icon: DoorOpen },
  { id: 'skills', label: 'Skill Tree', icon: Sparkles },
  { id: 'vault', label: 'Vault', icon: Gift },
];

export const MonarchHub: FC<MonarchHubProps> = ({ archive, system, onUpdateGame, onNotify }) => {
  const [tab, setTab] = useState<HubTab>('army');
  const game = getGame(archive);
  const perks = useMemo(() => computePerks(game.skills), [game.skills]);
  const army = useMemo(
    () => buildArmy(archive, perks, game.shadowNames),
    [archive, perks, game.shadowNames],
  );
  const gates = useMemo(
    () => buildGates(archive, system.level, perks, game.claimedGates),
    [archive, system.level, perks, game.claimedGates],
  );
  const chests = useMemo(() => buildChests(archive, game), [archive, game]);
  const sp = skillPoints(system.level, game.skills);
  const unopened = chests.filter((c) => !c.opened).length;
  const totalPower = army.reduce((s, a) => s + a.power, 0);
  const readyGates = gates.filter((g) => g.cleared && !g.claimed).length;

  return (
    <div className="space-y-5">
      <section className="monarch-banner system-frame">
        <div className="monarch-banner-title">
          <Crown className="w-5 h-5" style={{ color: 'var(--accent-secondary)' }} />
          <div>
            <p className="ticker" style={{ color: 'var(--accent)' }}>
              // shadow monarch
            </p>
            <h3 className="font-display monarch-rank">{armyTitle(army.length)}</h3>
          </div>
        </div>
        <div className="monarch-stats">
          <Stat label="Shadows" value={army.length} />
          <Stat label="Army power" value={totalPower} />
          <Stat label="Skill points" value={sp.free} hot={sp.free > 0} />
          <Stat label="Chests" value={unopened} hot={unopened > 0} />
        </div>
      </section>

      <div className="monarch-tabs" role="tablist" aria-label="Monarch sections">
        {TABS.map((t) => {
          const Icon = t.icon;
          const badge =
            t.id === 'gates' ? readyGates : t.id === 'skills' ? sp.free : t.id === 'vault' ? unopened : 0;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-active={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {badge > 0 && <b className="monarch-badge">{badge > 99 ? '99+' : badge}</b>}
            </button>
          );
        })}
      </div>

      {tab === 'army' && (
        <ArmyTab army={army} game={game} perks={perks} level={system.level} onUpdateGame={onUpdateGame} />
      )}
      {tab === 'gates' && (
        <GatesTab gates={gates} game={game} onUpdateGame={onUpdateGame} onNotify={onNotify} />
      )}
      {tab === 'skills' && (
        <SkillsTab game={game} free={sp.free} total={sp.total} onUpdateGame={onUpdateGame} onNotify={onNotify} />
      )}
      {tab === 'vault' && (
        <VaultTab
          chests={chests}
          game={game}
          perks={perks}
          onUpdateGame={onUpdateGame}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

const Stat: FC<{ label: string; value: number; hot?: boolean }> = ({ label, value, hot }) => (
  <div className="monarch-stat" data-hot={hot ? 'true' : 'false'}>
    <span className="font-display">{value.toLocaleString()}</span>
    <small className="ticker">{label}</small>
  </div>
);

/* ==========================================================================
   ARMY
   ========================================================================== */
interface ArmyTabProps {
  army: ReturnType<typeof buildArmy>;
  game: GameState;
  perks: ReturnType<typeof computePerks>;
  level: number;
  onUpdateGame: MonarchHubProps['onUpdateGame'];
}

const ArmyTab: FC<ArmyTabProps> = ({ army, game, perks, level, onUpdateGame }) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const hallId = game.equipped.hall ?? 'ember-hall';
  const sel = army.find((a) => a.id === selected) ?? null;

  useEffect(() => {
    setNameDraft(sel?.name ?? '');
  }, [sel?.id, sel?.name]);

  const saveName = () => {
    if (!sel) return;
    const clean = nameDraft.trim().slice(0, 24);
    onUpdateGame((g) => {
      const names = { ...g.shadowNames };
      if (clean) names[sel.id] = clean;
      else delete names[sel.id];
      return { ...g, shadowNames: names };
    });
  };

  const counts = RARITIES.map((r) => ({ r, n: army.filter((a) => a.rarity === r).length }));

  return (
    <div className="space-y-4">
      <div className="throne-wrap system-frame">
        <ThroneScene
          shadows={army}
          hallId={hallId}
          bloom={perks.bloom}
          level={level}
          crownLit={game.skills.includes('vigor3')}
          selectedId={selected}
          onSelect={setSelected}
        />
        {army.length === 0 && (
          <div className="throne-empty">
            <p className="font-display">The throne is empty</p>
            <p className="ticker">complete a quest to extract your first shadow</p>
          </div>
        )}
        <div className="throne-hint ticker">click a shadow to inspect · move the cursor to look around</div>
      </div>

      {sel && (
        <div className="surface-card shadow-card" style={{ ['--rar' as string]: RARITY_COLOR[sel.rarity] }}>
          <div className="shadow-card-head">
            <span className="rar-chip">{sel.rarity}</span>
            <span className="ticker">{sel.kind}</span>
            <span className="ticker ml-auto">power {sel.power}</span>
          </div>
          <label className="ticker block mt-3 mb-1" htmlFor="shadow-name">
            name
          </label>
          <input
            id="shadow-name"
            className="monarch-input"
            value={nameDraft}
            maxLength={24}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
          />
          <p className="text-sm mt-3" style={{ color: 'var(--text-secondary)' }}>
            Extracted from <strong>{sel.origin}</strong> on {sel.date}.
          </p>
        </div>
      )}

      <div className="surface-card">
        <div className="flex flex-wrap gap-2 mb-3">
          {counts.map(({ r, n }) => (
            <span key={r} className="rar-chip" style={{ ['--rar' as string]: RARITY_COLOR[r] }}>
              {r} · {n}
            </span>
          ))}
        </div>
        {army.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Every verified quest you complete extracts one shadow. Harder quests extract rarer shadows.
          </p>
        ) : (
          <div className="shadow-grid">
            {[...army]
              .sort((a, b) => b.power - a.power)
              .slice(0, 60)
              .map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="shadow-tile"
                  data-active={a.id === selected}
                  style={{ ['--rar' as string]: RARITY_COLOR[a.rarity] }}
                  onClick={() => setSelected(a.id)}
                >
                  <b>{a.name}</b>
                  <small>
                    {a.kind} · {a.power}
                  </small>
                </button>
              ))}
          </div>
        )}
        {army.length > 60 && (
          <p className="ticker mt-3">showing the 60 strongest of {army.length} shadows (the 3D hall shows the top 48)</p>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   GATES
   ========================================================================== */
interface GatesTabProps {
  gates: Gate[];
  game: GameState;
  onUpdateGame: MonarchHubProps['onUpdateGame'];
  onNotify: MonarchHubProps['onNotify'];
}

const GatesTab: FC<GatesTabProps> = ({ gates, game, onUpdateGame, onNotify }) => (
  <div className="space-y-4">
    {gates.map((g) => (
      <GateCard
        key={g.id}
        gate={g}
        seen={game.gateSeen[g.id] ?? 0}
        onSeen={(n) => onUpdateGame((cur) => ({ ...cur, gateSeen: { ...cur.gateSeen, [g.id]: n } }))}
        onClaim={() => {
          onUpdateGame((cur) =>
            cur.claimedGates.includes(g.id) ? cur : { ...cur, claimedGates: [...cur.claimedGates, g.id] },
          );
          onNotify(`${g.boss} defeated. A reward chest was added to your Vault.`, 'success');
        }}
      />
    ))}
    <p className="ticker">
      boss damage = xp from your completed quests in the gate window × your Focus bonus · gates never touch your real xp
    </p>
  </div>
);

const GateCard: FC<{ gate: Gate; seen: number; onSeen: (n: number) => void; onClaim: () => void }> = ({
  gate,
  seen,
  onSeen,
  onClaim,
}) => {
  const startFrom = Math.min(seen, gate.damage);
  const [shown, setShown] = useState(startFrom);
  const [hits, setHits] = useState<Array<{ id: number; amount: number }>>([]);
  const [shake, setShake] = useState(false);
  const onSeenRef = useRef(onSeen);
  onSeenRef.current = onSeen;
  const seenAtMount = useRef(seen);

  useEffect(() => {
    const from = Math.min(seenAtMount.current, gate.damage);
    const delta = gate.damage - from;
    if (delta <= 0) {
      setShown(gate.damage);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: number[] = [];
    const strikes = reduce ? 1 : Math.min(6, Math.max(2, Math.ceil(delta / 60)));
    for (let i = 1; i <= strikes; i += 1) {
      timers.push(
        window.setTimeout(() => {
          const upTo = Math.round(from + (delta * i) / strikes);
          const amt = Math.round(delta / strikes);
          setShown(upTo);
          setHits((h) => [...h.slice(-5), { id: Date.now() + i, amount: amt }]);
          setShake(true);
          timers.push(window.setTimeout(() => setShake(false), 260));
        }, 500 + i * 380),
      );
    }
    timers.push(
      window.setTimeout(() => {
        seenAtMount.current = gate.damage;
        onSeenRef.current(gate.damage);
      }, 700 + strikes * 380),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [gate.id, gate.damage]);

  const pct = Math.min(100, (shown / gate.hp) * 100);
  const remaining = Math.max(0, gate.hp - shown);
  const phase = pct >= 66 ? 3 : pct >= 33 ? 2 : 1;
  const cleared = gate.cleared && shown >= gate.damage;

  return (
    <article className="gate-card system-frame" data-rank={gate.rank} data-cleared={cleared} data-shake={shake}>
      <div className="gate-portal" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          <circle className="gp-r1" cx="60" cy="60" r="52" />
          <circle className="gp-r2" cx="60" cy="60" r="40" />
          <circle className="gp-r3" cx="60" cy="60" r="28" />
          <polygon className="gp-core" points="60,30 86,60 60,90 34,60" />
        </svg>
        <span className="font-display gate-rank">{gate.rank}</span>
      </div>

      <div className="gate-body">
        <p className="ticker" style={{ color: 'var(--accent)' }}>
          {gate.name} · {gate.rank}-rank · {gate.daysLeft === 0 ? 'closes today' : `${gate.daysLeft}d left`}
        </p>
        <h3 className="font-display gate-boss">{gate.boss}</h3>

        <div className="boss-hp" data-phase={phase}>
          <div className="boss-hp-fill" style={{ width: `${100 - pct}%` }} />
          <i style={{ left: '33%' }} />
          <i style={{ left: '66%' }} />
          {hits.map((h) => (
            <span key={h.id} className="hit-float font-display">
              -{h.amount}
            </span>
          ))}
        </div>
        <div className="flex justify-between ticker mt-1">
          <span>
            {remaining.toLocaleString()} / {gate.hp.toLocaleString()} hp
          </span>
          <span>{cleared ? 'defeated' : `phase ${4 - phase}/3`}</span>
        </div>

        {cleared && !gate.claimed && (
          <button type="button" className="btn-primary mt-3" onClick={onClaim}>
            <Gift className="w-4 h-4 inline mr-1.5" />
            Claim reward chest
          </button>
        )}
        {cleared && gate.claimed && (
          <p className="ticker mt-3 flex items-center gap-1.5" style={{ color: 'var(--success)' }}>
            <Check className="w-3.5 h-3.5" /> reward claimed
          </p>
        )}
        {!cleared && (
          <p className="text-sm mt-3" style={{ color: 'var(--text-secondary)' }}>
            Complete quests to damage this boss. {gate.rawXp} raw xp landed so far.
          </p>
        )}
      </div>
    </article>
  );
};

/* ==========================================================================
   SKILL TREE
   ========================================================================== */
interface SkillsTabProps {
  game: GameState;
  free: number;
  total: number;
  onUpdateGame: MonarchHubProps['onUpdateGame'];
  onNotify: MonarchHubProps['onNotify'];
}

const BRANCH_ORDER: Branch[] = ['focus', 'vigor', 'will', 'fortune'];
const COL_X: Record<Branch, number> = { focus: 100, vigor: 240, will: 380, fortune: 520 };
const TIER_Y: Record<1 | 2 | 3, number> = { 1: 290, 2: 195, 3: 100 };
const ROOT = { x: 310, y: 365 };

const SkillsTab: FC<SkillsTabProps> = ({ game, free, total, onUpdateGame, onNotify }) => {
  const [focus, setFocus] = useState<SkillNode | null>(null);
  const has = (id: string) => game.skills.includes(id);
  const canBuy = (n: SkillNode) => !has(n.id) && free >= n.cost && (!n.requires || has(n.requires));

  const buy = (n: SkillNode) => {
    if (!canBuy(n)) return;
    onUpdateGame((g) => (g.skills.includes(n.id) ? g : { ...g, skills: [...g.skills, n.id] }));
    onNotify(`Unlocked ${n.name}.`, 'success');
  };

  const respec = () => {
    onUpdateGame((g) => ({ ...g, skills: [] }));
    onNotify('Skill points refunded.', 'info');
  };

  return (
    <div className="surface-card space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="ticker">
          <Flame className="w-3.5 h-3.5 inline mr-1" style={{ color: 'var(--accent)' }} />
          {free} free of {total} skill points · 1 point per level
        </p>
        {game.skills.length > 0 && (
          <button type="button" className="btn-ghost" onClick={respec}>
            Refund all
          </button>
        )}
      </div>

      <svg viewBox="0 0 620 400" className="skill-tree" role="group" aria-label="Skill tree">
        {BRANCH_ORDER.map((b) => {
          const meta = BRANCH_META[b];
          const nodes = SKILL_NODES.filter((n) => n.branch === b);
          return (
            <g key={b}>
              <text x={COL_X[b]} y={34} textAnchor="middle" className="st-branch" fill={meta.color}>
                {meta.label.toUpperCase()}
              </text>
              <line
                x1={ROOT.x}
                y1={ROOT.y}
                x2={COL_X[b]}
                y2={TIER_Y[1]}
                className="st-line"
                data-on={has(`${b}1`)}
                stroke={meta.color}
              />
              {nodes.map((n) =>
                n.requires ? (
                  <line
                    key={`l${n.id}`}
                    x1={COL_X[b]}
                    y1={TIER_Y[(n.tier - 1) as 1 | 2]}
                    x2={COL_X[b]}
                    y2={TIER_Y[n.tier]}
                    className="st-line"
                    data-on={has(n.id)}
                    stroke={meta.color}
                  />
                ) : null,
              )}
              {nodes.map((n) => {
                const owned = has(n.id);
                const buyable = canBuy(n);
                return (
                  <g
                    key={n.id}
                    className="st-node"
                    data-state={owned ? 'owned' : buyable ? 'ready' : 'locked'}
                    transform={`translate(${COL_X[b]} ${TIER_Y[n.tier]})`}
                    tabIndex={0}
                    role="button"
                    aria-label={`${n.name}, ${owned ? 'unlocked' : buyable ? 'available' : 'locked'}`}
                    onClick={() => {
                      setFocus(n);
                      buy(n);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setFocus(n);
                        buy(n);
                      }
                    }}
                    onMouseEnter={() => setFocus(n)}
                    style={{ ['--bc' as string]: meta.color }}
                  >
                    <circle r="30" className="st-halo" />
                    <circle r="25" className="st-body" />
                    <text y="6" textAnchor="middle" className="st-tier">
                      {owned ? '✓' : n.tier}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
        <polygon
          points={`${ROOT.x},${ROOT.y - 24} ${ROOT.x + 24},${ROOT.y} ${ROOT.x},${ROOT.y + 24} ${ROOT.x - 24},${ROOT.y}`}
          className="st-root"
        />
        <text x={ROOT.x} y={ROOT.y + 44} textAnchor="middle" className="st-label">
          AWAKENING
        </text>
      </svg>

      <div className="skill-info" aria-live="polite">
        {focus ? (
          <>
            <p className="font-display" style={{ color: BRANCH_META[focus.branch].color, fontSize: '1.4rem' }}>
              {focus.name}
            </p>
            <p className="text-sm">{focus.desc}</p>
            <p className="ticker mt-1">
              {BRANCH_META[focus.branch].blurb} · cost {focus.cost} pt
              {focus.requires && !has(focus.requires) ? ' · needs the previous node' : ''}
              {has(focus.id) ? ' · unlocked' : ''}
            </p>
          </>
        ) : (
          <p className="ticker">tap a node. Each branch improves one part of the monarch layer, never your real xp.</p>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   VAULT
   ========================================================================== */
interface VaultTabProps {
  chests: Chest[];
  game: GameState;
  perks: ReturnType<typeof computePerks>;
  onUpdateGame: MonarchHubProps['onUpdateGame'];
  onNotify: MonarchHubProps['onNotify'];
}

const SLOT_LABEL: Record<LootSlot, string> = { trail: 'Cursor trails', frame: 'Panel frames', hall: 'Throne halls' };

const VaultTab: FC<VaultTabProps> = ({ chests, game, perks, onUpdateGame, onNotify }) => {
  const [opening, setOpening] = useState<{ chest: Chest; itemId: string; stage: 'shake' | 'burst' | 'reveal' } | null>(
    null,
  );
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const unopened = chests.filter((c) => !c.opened);
  const owned = ownedItemIds(game);

  const open = (chest: Chest) => {
    const itemId = rollChest(chest, game, perks);
    setOpening({ chest, itemId, stage: 'shake' });
    timers.current.push(window.setTimeout(() => setOpening((o) => (o ? { ...o, stage: 'burst' } : o)), 900));
    timers.current.push(
      window.setTimeout(() => {
        setOpening((o) => (o ? { ...o, stage: 'reveal' } : o));
        onUpdateGame((g) => (g.loot[chest.id] ? g : { ...g, loot: { ...g.loot, [chest.id]: itemId } }));
      }, 1350),
    );
  };

  const openAll = () => {
    const n = unopened.length;
    onUpdateGame((g) => {
      let cur = g;
      for (const c of unopened) {
        if (cur.loot[c.id]) continue;
        const id = rollChest(c, cur, perks);
        cur = { ...cur, loot: { ...cur.loot, [c.id]: id } };
      }
      return cur;
    });
    onNotify(`Opened ${n} chest${n === 1 ? '' : 's'}. Check your collection below.`, 'success');
  };

  const equip = (item: LootItem) => {
    onUpdateGame((g) => {
      const same = g.equipped[item.slot] === item.id;
      return { ...g, equipped: { ...g.equipped, [item.slot]: same ? undefined : item.id } };
    });
  };

  const item = opening ? LOOT_CATALOG.find((i) => i.id === opening.itemId) : undefined;
  const essenceDrop = opening?.itemId === 'essence';

  return (
    <div className="space-y-4">
      <div className="surface-card">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <p className="ticker">
            {unopened.length} unopened chest{unopened.length === 1 ? '' : 'es'} · one per verified quest, plus gate rewards
          </p>
          {unopened.length > 1 && (
            <button type="button" className="btn-ghost" onClick={openAll}>
              Open all
            </button>
          )}
        </div>
        {unopened.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            No chests waiting. Complete quests or defeat a Gate boss to earn more.
          </p>
        ) : (
          <div className="chest-grid">
            {unopened.slice(0, 24).map((c) => (
              <button
                key={c.id}
                type="button"
                className="chest"
                style={{ ['--rar' as string]: RARITY_COLOR[RARITIES[c.tier]] }}
                onClick={() => open(c)}
                title={c.label}
              >
                <Gift className="w-6 h-6" />
                <small className="ticker">{c.label.length > 22 ? `${c.label.slice(0, 21)}…` : c.label}</small>
              </button>
            ))}
          </div>
        )}
        {unopened.length > 24 && <p className="ticker mt-2">+{unopened.length - 24} more waiting</p>}
      </div>

      {(['trail', 'frame', 'hall'] as LootSlot[]).map((slot) => (
        <div key={slot} className="surface-card">
          <p className="ticker mb-3" style={{ color: 'var(--accent)' }}>
            {SLOT_LABEL[slot]}
          </p>
          <div className="loot-grid">
            {LOOT_CATALOG.filter((i) => i.slot === slot).map((i) => {
              const has = owned.has(i.id);
              const equipped = (game.equipped[slot] ?? (slot === 'hall' ? 'ember-hall' : undefined)) === i.id;
              return (
                <div
                  key={i.id}
                  className="loot-item"
                  data-owned={has}
                  data-equipped={equipped}
                  style={{ ['--rar' as string]: RARITY_COLOR[i.rarity] }}
                >
                  <div className="flex items-center gap-2">
                    {has ? <Sparkles className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    <b>{has ? i.name : '???'}</b>
                    <span className="rar-chip ml-auto">{i.rarity}</span>
                  </div>
                  <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                    {has ? i.desc : 'Not found yet.'}
                  </p>
                  {has && (
                    <button
                      type="button"
                      className={equipped ? 'btn-primary mt-2' : 'btn-ghost mt-2'}
                      onClick={() => equip(i)}
                      disabled={equipped && slot === 'hall'}
                    >
                      {equipped ? (slot === 'hall' ? 'Active' : 'Equipped · tap to remove') : 'Equip'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {opening && (
        <div className="chest-modal" onClick={() => opening.stage === 'reveal' && setOpening(null)}>
          <div
            className="chest-stage"
            data-stage={opening.stage}
            style={{ ['--rar' as string]: item ? RARITY_COLOR[item.rarity] : '#9aa4b2' }}
          >
            {opening.stage !== 'reveal' && (
              <div className="chest-box">
                <Gift className="w-16 h-16" />
              </div>
            )}
            {opening.stage === 'burst' && <div className="chest-flash" />}
            {opening.stage === 'reveal' && (
              <div className="chest-reveal">
                <p className="ticker" style={{ color: 'var(--rar)' }}>
                  {essenceDrop ? 'collection complete' : item?.rarity}
                </p>
                <h4 className="font-display">{essenceDrop ? 'Shadow Essence' : item?.name}</h4>
                <p className="text-sm">
                  {essenceDrop
                    ? 'You already own every item. The chest turned to pure essence.'
                    : item?.desc}
                </p>
                <button type="button" className="btn-primary mt-4" onClick={() => setOpening(null)}>
                  Collect
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
