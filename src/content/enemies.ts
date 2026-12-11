import type { Intent, IntentKind, SystemId } from '../engine/types';

export interface IntentDef {
  kind: IntentKind;
  name: string;
  damage?: number;
  target?: SystemId;
  systemDamage?: number;
  amount?: number;
  hazard?: Intent['hazard'];
  note?: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  archetype: 'raider' | 'drone' | 'interceptor' | 'salvager' | 'sentinel';
  sprite: string;
  description: string;
  hull: number;
  shield: number;
  shieldRegen: number;
  systems: { weapons: number; engines: number; shields: number };
  /** Public, repeating behaviour loop. */
  pattern: IntentDef[];
  canFlee: boolean;
  reward: { scrap: [number, number]; fuel: [number, number]; parts: [number, number] };
}

export const ENEMIES: Record<string, EnemyDef> = {
  raider: {
    id: 'raider',
    name: 'Raider cutter "Gnash"',
    archetype: 'raider',
    sprite: 'ships/raider.png',
    description: 'Aggressive and predictable: fires a light pulse, then an incendiary heavy shot that starts a fire if it hits the hull, then stops to recharge shields. Repeats.',
    hull: 12,
    shield: 2,
    shieldRegen: 1,
    systems: { weapons: 2, engines: 2, shields: 2 },
    pattern: [
      { kind: 'attack', name: 'Pulse shot', damage: 4, target: 'weapons', systemDamage: 1 },
      { kind: 'attack', name: 'Incendiary heavy shot', damage: 6, target: 'engines', systemDamage: 1, hazard: 'fire' },
      { kind: 'recharge', name: 'Recharge shields', amount: 2, note: 'No attack this round.' },
    ],
    canFlee: true,
    reward: { scrap: [4, 7], fuel: [0, 2], parts: [0, 1] },
  },
};

export function toIntent(d: IntentDef): Intent {
  return {
    kind: d.kind,
    name: d.name,
    damage: d.damage ?? 0,
    target: d.target ?? null,
    systemDamage: d.systemDamage ?? (d.kind === 'attack' ? 1 : 0),
    amount: d.amount ?? 0,
    hazard: d.hazard ?? null,
    interruptible: true,
    note: d.note ?? '',
  };
}
