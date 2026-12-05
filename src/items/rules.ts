// The rules every screen and the server apply to a bird: who may wear what, which milestones
// an item needs, and whether a stored bird is valid. Pure functions, no I/O.

import { getItem, ITEMS } from './catalogue';
import { isSwatch, PALETTE } from './palette';
import type { Bird, ItemDef, MilestoneRule, PlayerStats, Slot, Wearer } from './types';
import { SLOTS } from './types';

/** Joud's own glasses: the eyes slot is never empty, so Joud always has a pair. */
export const DEFAULT_EYES = 'glasses_round';

/** Joud as she is: her own glasses, nothing else. */
export function defaultBird(): Bird {
  return { v: 1, items: { eyes: DEFAULT_EYES }, colours: {} };
}

export const GUEST: Wearer = Object.freeze({ owned: new Set<string>(), signedIn: false, interlink: false });

export function canWear(item: ItemDef, who: Wearer): boolean {
  switch (item.earn.kind) {
    case 'starter':
      return true;
    case 'signedIn':
      return who.signedIn;
    case 'interlink':
      return who.signedIn && who.interlink;
    case 'milestone':
    case 'admin':
      return who.owned.has(item.id);
  }
}

export function meetsRule(rule: MilestoneRule, s: PlayerStats): boolean {
  if (rule.stat === 'bestRank') return s.bestRank > 0 && s.bestRank <= rule.atMost;
  return s[rule.stat] >= rule.atLeast;
}

/** Ids of the milestone items these stats earn (owned or not yet). */
export function earnedBy(stats: PlayerStats): string[] {
  const out: string[] = [];
  for (const i of ITEMS) if (i.earn.kind === 'milestone' && meetsRule(i.earn.rule, stats)) out.push(i.id);
  return out;
}

/** The text on the graduation cap: the cohort by enrolment year (Amr, 5 Dec 2026). */
export function capLabel(enrolYear: number): string {
  return `دفعة ${enrolYear}`;
}

export type BirdCheck =
  | { ok: true; bird: Bird }
  | { ok: false; reason: BirdError; item?: string };

export type BirdError =
  | 'badBird'
  | 'badVersion'
  | 'unknownSlot'
  | 'unknownItem'
  | 'wrongSlot'
  | 'noEyes'
  | 'badColours'
  | 'locked';

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * Check a bird from the phone or the database. Returns it normalised (every paintable item
 * has its colours, unpainted ones take the defaults) or the first error. Never throws.
 * `locked` means a known item the wearer has not earned: the server answers it with 403.
 */
export function validateBird(input: unknown, who: Wearer): BirdCheck {
  if (!isObj(input) || !isObj(input.items)) return { ok: false, reason: 'badBird' };
  if (input.v !== 1) return { ok: false, reason: 'badVersion' };
  const coloursIn = input.colours === undefined ? {} : input.colours;
  if (!isObj(coloursIn)) return { ok: false, reason: 'badColours' };

  const items: Partial<Record<Slot, string>> = {};
  const colours: Record<string, number[]> = {};
  for (const [slot, id] of Object.entries(input.items)) {
    if (!(SLOTS as readonly string[]).includes(slot)) return { ok: false, reason: 'unknownSlot' };
    const item = getItem(id);
    if (!item) return { ok: false, reason: 'unknownItem', item: String(id).slice(0, 40) };
    if (item.slot !== slot) return { ok: false, reason: 'wrongSlot', item: item.id };
    if (!canWear(item, who)) return { ok: false, reason: 'locked', item: item.id };
    items[slot as Slot] = item.id;
    if (item.paintable > 0) {
      const c = coloursIn[item.id] ?? item.colours.slice(0, item.paintable);
      if (!Array.isArray(c) || c.length !== item.paintable || !c.every(isSwatch)) {
        return { ok: false, reason: 'badColours', item: item.id };
      }
      colours[item.id] = [...c];
    }
  }
  if (!items.eyes) return { ok: false, reason: 'noEyes' };
  for (const id of Object.keys(coloursIn)) {
    if (!(id in colours)) return { ok: false, reason: 'badColours', item: id.slice(0, 40) };
  }
  return { ok: true, bird: { v: 1, items, colours } };
}

/** The colours an equipped item is drawn with: the player's paint, then the fixed defaults. */
export function itemColours(bird: Bird, item: ItemDef): number[] {
  const painted = bird.colours[item.id] ?? [];
  return item.colours.map((d, i) => (i < item.paintable && isSwatch(painted[i]) ? painted[i] : d));
}

/**
 * The editor's dice: a full random look from what `who` may wear. `rand` returns [0, 1).
 * Every slot but eyes is left empty one time in four, so dice birds aren't all fully dressed.
 */
export function randomBird(who: Wearer, rand: () => number): Bird {
  const pick = <T>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(rand() * xs.length))];
  const bird: Bird = { v: 1, items: {}, colours: {} };
  for (const slot of SLOTS) {
    const choices = ITEMS.filter((i) => i.slot === slot && canWear(i, who));
    if (choices.length === 0) continue;
    if (slot !== 'eyes' && rand() < 0.25) continue;
    const item = pick(choices);
    bird.items[slot] = item.id;
    if (item.paintable > 0) {
      bird.colours[item.id] = Array.from({ length: item.paintable }, () => pick(PALETTE.map((_, c) => c)));
    }
  }
  return bird;
}
