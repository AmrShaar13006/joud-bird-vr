// Customization items: the shapes shared by the phone, the build scripts and the server.
// src/items has no three, DOM or Supabase imports, so the same code runs in Deno.

/** Where an item sits. One item per slot. No flap-sound slot (Amr, 5 Dec 2026). */
export const SLOTS = [
  'feathers',
  'head',
  'eyes',
  'neck',
  'chest',
  'back',
  'feet',
  'trail',
  'victory',
  'nameboard',
] as const;
export type Slot = (typeof SLOTS)[number];

/** Totals the server computes from a player's verified runs (PR 2). */
export interface PlayerStats {
  verifiedRuns: number;
  /** Most obstacles passed in one verified Hard run. */
  hardBestPassed: number;
  /** Risky fork gaps taken, over all verified runs. */
  riskyForks: number;
  flowers: number;
  impact: number;
  /** Distinct Riyadh dates with a verified run. */
  playDays: number;
  /** Best leaderboard rank any verified run had when it was stored (0: never ranked). */
  bestRank: number;
}

export type MilestoneRule =
  | { stat: Exclude<keyof PlayerStats, 'bestRank'>; atLeast: number }
  | { stat: 'bestRank'; atMost: number };

/** How a player gets an item. */
export type Earn =
  /** Open to everyone, guests too. Never stored as owned. */
  | { kind: 'starter' }
  /** Any signed-in student (college badge, graduation cap). */
  | { kind: 'signedIn' }
  /** Signed-in students whose profile says Interlink. */
  | { kind: 'interlink' }
  /** Awarded by the server when the player's stats reach the rule. */
  | { kind: 'milestone'; rule: MilestoneRule }
  /** Granted by an officer with the admin script (the winner's crown). */
  | { kind: 'admin' };

export interface ItemDef {
  /** Stable id stored in birds and in player_items. Never renamed or reused. */
  id: string;
  slot: Slot;
  /** What players see, in Arabic. */
  nameAr: string;
  /** One short line on what it is or how it was earned, in Arabic. */
  storyAr: string;
  /** Default swatch per colour area (palette indexes). */
  colours: readonly number[];
  /** How many of `colours`, from the first, the player may change (0–2). */
  paintable: 0 | 1 | 2;
  earn: Earn;
  /** Shown with a rare marker in the editor and on the leaderboard. */
  rare?: boolean;
}

/** A bird as stored on the profile and in the guest's phone. */
export interface Bird {
  v: 1;
  items: Partial<Record<Slot, string>>;
  /** Item id → its colours, one per paintable area. */
  colours: Record<string, number[]>;
}

/** What decides which items a player may wear. */
export interface Wearer {
  /** Earned items (milestone and admin) from player_items. */
  owned: ReadonlySet<string>;
  signedIn: boolean;
  interlink: boolean;
}
