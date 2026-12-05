import { describe, expect, it } from 'vitest';
import {
  type Bird,
  canWear,
  capLabel,
  COLLEGE_SWATCH,
  defaultBird,
  earnedBy,
  getItem,
  GUEST,
  itemColours,
  ITEMS,
  PALETTE,
  type PlayerStats,
  randomBird,
  SLOTS,
  validateBird,
  type Wearer,
} from './index';

const ZERO: PlayerStats = {
  verifiedRuns: 0,
  hardBestPassed: 0,
  riskyForks: 0,
  flowers: 0,
  impact: 0,
  playDays: 0,
  bestRank: 0,
};
const student = (owned: string[] = [], interlink = false): Wearer => ({
  owned: new Set(owned),
  signedIn: true,
  interlink,
});
/** Small seeded generator for the dice tests (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('catalogue', () => {
  it('has unique ids in snake_case and known slots', () => {
    const ids = ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of ITEMS) {
      expect(i.id).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(SLOTS).toContain(i.slot);
    }
  });

  it('paints only with the ten official swatches, at most 2 areas', () => {
    expect(PALETTE).toHaveLength(10);
    for (const i of ITEMS) {
      expect(i.colours.length, i.id).toBeLessThanOrEqual(2);
      expect(i.paintable, i.id).toBeLessThanOrEqual(i.colours.length);
      for (const c of i.colours) expect(Number.isInteger(c) && c >= 0 && c < 10, i.id).toBe(true);
    }
  });

  it('names and stories are Arabic, with Latin digits only', () => {
    for (const i of ITEMS) {
      for (const text of [i.nameAr, i.storyAr]) {
        expect(text, i.id).toMatch(/[؀-ۿ]/);
        expect(text, i.id).not.toMatch(/[٠-٩۰-۹]/);
      }
    }
  });

  it('has no flap-sound slot and no item in the victory slot yet', () => {
    expect(SLOTS).not.toContain('flapSound');
    expect(ITEMS.filter((i) => i.slot === 'victory')).toEqual([]);
  });

  it('carries the agreed milestones', () => {
    const rule = (id: string) => {
      const e = getItem(id)?.earn;
      return e?.kind === 'milestone' ? e.rule : e?.kind;
    };
    expect(rule('dsc_lanyard')).toEqual({ stat: 'verifiedRuns', atLeast: 1 });
    expect(rule('sports_visor')).toEqual({ stat: 'hardBestPassed', atLeast: 20 });
    expect(rule('glasses_star')).toEqual({ stat: 'hardBestPassed', atLeast: 30 });
    expect(getItem('glasses_star')?.rare).toBe(true);
    expect(rule('jetpack')).toEqual({ stat: 'riskyForks', atLeast: 10 });
    expect(rule('flower_crown')).toEqual({ stat: 'flowers', atLeast: 100 });
    expect([rule('medal_bronze'), rule('medal_silver'), rule('medal_gold')]).toEqual([
      { stat: 'impact', atLeast: 100 },
      { stat: 'impact', atLeast: 500 },
      { stat: 'impact', atLeast: 1000 },
    ]);
    expect(rule('scarf_pattern')).toEqual({ stat: 'playDays', atLeast: 3 });
    expect(rule('finalist_cape')).toEqual({ stat: 'bestRank', atMost: 10 });
    expect(rule('crown')).toBe('admin');
  });

  it('gives each college one swatch (Business blue, Engineering red, Law dark green)', () => {
    expect(COLLEGE_SWATCH).toEqual({ BUS: 7, ENG: 3, LAW: 9 });
  });

  it('labels the cap with the enrolment year', () => {
    expect(capLabel(2023)).toBe('دفعة 2023');
  });
});

describe('who may wear what', () => {
  const lanyard = getItem('dsc_lanyard')!;
  it('guests wear starter items only', () => {
    expect(canWear(getItem('beret')!, GUEST)).toBe(true);
    expect(canWear(getItem('college_badge')!, GUEST)).toBe(false);
    expect(canWear(lanyard, GUEST)).toBe(false);
  });
  it('students wear signed-in items, Interlink only with Interlink, earned items once owned', () => {
    expect(canWear(getItem('grad_cap')!, student())).toBe(true);
    expect(canWear(getItem('interlink_badge')!, student())).toBe(false);
    expect(canWear(getItem('interlink_badge')!, student([], true))).toBe(true);
    expect(canWear(lanyard, student())).toBe(false);
    expect(canWear(lanyard, student(['dsc_lanyard']))).toBe(true);
  });
});

describe('milestones', () => {
  it('earn nothing at zero, and each threshold at its edge', () => {
    expect(earnedBy(ZERO)).toEqual([]);
    expect(earnedBy({ ...ZERO, hardBestPassed: 19 })).toEqual([]);
    expect(earnedBy({ ...ZERO, hardBestPassed: 20 })).toEqual(['sports_visor']);
    expect(earnedBy({ ...ZERO, hardBestPassed: 30 }).sort()).toEqual(['glasses_star', 'sports_visor']);
    expect(earnedBy({ ...ZERO, impact: 500 }).sort()).toEqual(['medal_bronze', 'medal_silver']);
    expect(earnedBy({ ...ZERO, bestRank: 11 })).toEqual([]);
    expect(earnedBy({ ...ZERO, bestRank: 10 })).toEqual(['finalist_cape']);
  });
  it('never award admin items', () => {
    const all = earnedBy({ ...ZERO, verifiedRuns: 99, hardBestPassed: 99, riskyForks: 99, flowers: 999, impact: 9999, playDays: 9, bestRank: 1 });
    expect(all).not.toContain('crown');
    expect(all).toHaveLength(ITEMS.filter((i) => i.earn.kind === 'milestone').length);
  });
});

describe('validateBird', () => {
  it('accepts Joud as she is', () => {
    expect(validateBird(defaultBird(), GUEST)).toEqual({ ok: true, bird: defaultBird() });
  });

  it('fills default colours and keeps painted ones', () => {
    const r = validateBird({ v: 1, items: { eyes: 'glasses_round', neck: 'scarf', head: 'beret' }, colours: { beret: [7] } }, GUEST);
    expect(r).toEqual({
      ok: true,
      bird: { v: 1, items: { eyes: 'glasses_round', neck: 'scarf', head: 'beret' }, colours: { scarf: [3, 2], beret: [7] } },
    });
  });

  it('refuses a locked item with the item id', () => {
    expect(validateBird({ v: 1, items: { eyes: 'glasses_star' } }, student())).toEqual({ ok: false, reason: 'locked', item: 'glasses_star' });
    expect(validateBird({ v: 1, items: { eyes: 'glasses_star' } }, student(['glasses_star'])).ok).toBe(true);
  });

  it.each([
    [null, 'badBird'],
    ['bird', 'badBird'],
    [{ v: 2, items: { eyes: 'glasses_round' } }, 'badVersion'],
    [{ v: 1, items: { eyes: 'glasses_round', flap: 'x' } }, 'unknownSlot'],
    [{ v: 1, items: { eyes: 'glasses_round', head: 'top_hat' } }, 'unknownItem'],
    [{ v: 1, items: { eyes: 'beret' } }, 'wrongSlot'],
    [{ v: 1, items: { head: 'beret' } }, 'noEyes'],
    [{ v: 1, items: { eyes: 'glasses_round', head: 'beret' }, colours: { beret: [10] } }, 'badColours'],
    [{ v: 1, items: { eyes: 'glasses_round', head: 'beret' }, colours: { beret: [1, 2] } }, 'badColours'],
    [{ v: 1, items: { eyes: 'glasses_round', head: 'beret' }, colours: { beret: ['#ff0000'] } }, 'badColours'],
    [{ v: 1, items: { eyes: 'glasses_round' }, colours: { scarf: [1, 2] } }, 'badColours'],
    [{ v: 1, items: { eyes: 'glasses_round', chest: 'dsc_badge' }, colours: { dsc_badge: [1] } }, 'badColours'],
  ])('refuses %j as %s', (input, reason) => {
    const r = validateBird(input, student());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe(reason);
  });

  it('keeps a guest bird valid after sign-up', () => {
    const guestBird = randomBird(GUEST, seeded(7));
    expect(validateBird(guestBird, GUEST).ok).toBe(true);
    expect(validateBird(guestBird, student()).ok).toBe(true);
  });
});

describe('itemColours', () => {
  it('uses the paint for paintable areas and the defaults for fixed ones', () => {
    const bird: Bird = { v: 1, items: { neck: 'scarf' }, colours: { scarf: [0, 9] } };
    expect(itemColours(bird, getItem('scarf')!)).toEqual([0, 9]);
    expect(itemColours(bird, getItem('medal_gold')!)).toEqual([2]);
    expect(itemColours(defaultBird(), getItem('beret')!)).toEqual([3]);
  });
});

describe('randomBird (dice)', () => {
  it('always makes a valid bird the wearer may wear', () => {
    const who = student(['jetpack', 'crown']);
    for (let s = 1; s <= 300; s++) {
      const r = validateBird(randomBird(who, seeded(s)), who);
      expect(r.ok, `seed ${s}`).toBe(true);
    }
  });
  it('gives guests starter items only', () => {
    for (let s = 1; s <= 100; s++) {
      for (const id of Object.values(randomBird(GUEST, seeded(s)).items)) {
        expect(getItem(id)?.earn.kind).toBe('starter');
      }
    }
  });
});
