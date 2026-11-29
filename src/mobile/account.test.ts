// The phone side of student accounts (account.ts and account-check.ts): name cards, the steps
// before ranked play, field errors.
import { describe, expect, it } from 'vitest';
import { canRank, drawNames, type Me, nameLabel, type NameLists, type ProfileLists, riyalText, stepBeforePlay, TAG_MAX, TAG_MIN } from './account';
import { completeProfile, emailError, majorsOf, parseMe, passcodeError } from './account-check';

const NOW = Date.parse('2026-11-28T12:00:00Z');

const lists: NameLists = {
  nouns: [
    { id: 1, label: 'وردة', form: 'f' },
    { id: 26, label: 'قمر', form: 'm' },
    { id: 12, label: 'هلال', form: 'm' },
  ],
  adjectives: [
    { id: 1, masc: 'مشرق', fem: 'مشرقة' },
    { id: 6, masc: 'هادئ', fem: 'هادئة' },
  ],
};

/** A repeatable stand-in for Math.random (a small LCG). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const me = (over: Partial<Me> = {}): Me => ({
  email: '202612345@yu.edu.sa',
  enrolYear: 2026,
  college: 'BUS',
  major: 'BUS-MIS',
  interlink: true,
  gender: 'f',
  profileComplete: true,
  name: 'وردة مشرقة 42',
  renamesLeft: 5,
  ...over,
});

describe('names', () => {
  it('spells a name like the server: the adjective follows the noun', () => {
    expect(nameLabel(lists.nouns[0], lists.adjectives[0], 27)).toBe('وردة مشرقة 27');
    expect(nameLabel(lists.nouns[1], lists.adjectives[0], 27)).toBe('قمر مشرق 27');
  });

  it('draws 3 different cards with different nouns, tags 10 to 99', () => {
    for (let seed = 1; seed < 200; seed++) {
      const cards = drawNames(lists, seeded(seed));
      expect(cards).toHaveLength(3);
      expect(new Set(cards.map((c) => c.label)).size).toBe(3);
      expect(new Set(cards.map((c) => c.nickname)).size).toBe(3);
      for (const c of cards) {
        expect(c.tag).toBeGreaterThanOrEqual(TAG_MIN);
        expect(c.tag).toBeLessThanOrEqual(TAG_MAX);
        const noun = lists.nouns.find((n) => n.id === c.nickname)!;
        const adjective = lists.adjectives.find((a) => a.id === c.adjective)!;
        expect(c.label).toBe(nameLabel(noun, adjective, c.tag));
      }
    }
  });

  it('never offers a name it was told to avoid', () => {
    const first = drawNames(lists, seeded(7));
    const avoid = new Set(first.map((c) => c.label));
    for (let seed = 1; seed < 50; seed++) {
      for (const c of drawNames(lists, seeded(seed), 3, avoid)) expect(avoid.has(c.label)).toBe(false);
    }
  });

  it('copes with a tiny list and with no list', () => {
    const one: NameLists = { nouns: [lists.nouns[0]], adjectives: [lists.adjectives[0]] };
    const cards = drawNames(one, seeded(3));
    expect(cards).toHaveLength(3); // one noun: repeats it, with different tags
    expect(new Set(cards.map((c) => c.label)).size).toBe(3);
    expect(drawNames({ nouns: [], adjectives: lists.adjectives }, seeded(3))).toEqual([]);
    expect(drawNames(lists, () => 0.999999999)).toHaveLength(1); // a stuck generator ends, it doesn't loop
  });
});

describe('the steps before ranked play', () => {
  it('asks for the profile, then the name, then plays', () => {
    expect(stepBeforePlay(me({ profileComplete: false, name: null }))).toBe('profile');
    expect(stepBeforePlay(me({ profileComplete: false }))).toBe('profile');
    expect(stepBeforePlay(me({ name: null }))).toBe('name');
    expect(stepBeforePlay(me())).toBe('play');
    expect(stepBeforePlay(null)).toBe('play'); // not loaded yet (offline): the server decides
    expect(canRank(me())).toBe(true);
    expect(canRank(me({ name: null }))).toBe(false);
    expect(canRank(me({ profileComplete: false }))).toBe(false);
  });

  it("reads get_me's answer, and treats anything else as no account", () => {
    const raw = {
      email: '202699990@yu.edu.sa',
      enrolYear: 2026,
      college: null,
      major: null,
      interlink: null,
      gender: null,
      profileComplete: false,
      name: null,
      renamesLeft: 5,
    };
    expect(parseMe(raw)).toEqual({ ...raw });
    expect(parseMe(null)).toBeNull(); // an old anonymous session: no student row
    expect(parseMe({ name: 'x' })).toBeNull();
    expect(parseMe({ ...raw, gender: 'x', interlink: 'yes' })).toMatchObject({ gender: null, interlink: null });
  });
});

describe('profile', () => {
  const pl: ProfileLists = {
    colleges: [
      { code: 'BUS', nameAr: 'كلية الأعمال' },
      { code: 'ENG', nameAr: 'كلية الهندسة' },
    ],
    majors: [
      { code: 'BUS-MIS', collegeCode: 'BUS', nameAr: 'نظم المعلومات الإدارية' },
      { code: 'ENG-SWE', collegeCode: 'ENG', nameAr: 'هندسة البرمجيات' },
    ],
  };

  it('offers only the majors of the chosen college', () => {
    expect(majorsOf(pl, 'ENG').map((m) => m.code)).toEqual(['ENG-SWE']);
    expect(majorsOf(pl, null)).toEqual([]);
  });

  it('is complete only with every field set and a major inside the college', () => {
    const d = { college: 'BUS', major: 'BUS-MIS', interlink: false, gender: 'm' as const };
    expect(completeProfile(d, pl)).toEqual(d);
    expect(completeProfile({ ...d, major: 'ENG-SWE' }, pl)).toBeNull(); // like save_profile's badProfile
    expect(completeProfile({ ...d, interlink: null }, pl)).toBeNull();
    expect(completeProfile({ ...d, gender: null }, pl)).toBeNull();
  });
});

describe('errors under the fields', () => {
  it('waits for the @ before judging an email, and judges everything on submit', () => {
    expect(emailError('2026', NOW, false)).toBeNull();
    expect(emailError('202612345@yu', NOW, false)).toBe('badEmail');
    expect(emailError('202612345@yu.edu.sa', NOW, false)).toBeNull();
    expect(emailError('201912345@yu.edu.sa', NOW, false)).toBe('badYear');
    expect(emailError('2026', NOW, true)).toBe('badEmail');
    expect(emailError('', NOW, true)).toBe('badEmail');
    expect(emailError(' ٢٠٢٦١٢٣٤٥@YU.EDU.SA', NOW, false)).toBeNull(); // Arabic digits, capitals
  });

  it('waits for 6 digits before judging a passcode, except for a letter or a 13th digit', () => {
    expect(passcodeError('12', false)).toBeNull();
    expect(passcodeError('12a', false)).toBe('badPasscode');
    expect(passcodeError('1234567890123', false)).toBe('badPasscode');
    expect(passcodeError('123456', false)).toBe('weakPasscode');
    expect(passcodeError('111111', false)).toBe('weakPasscode');
    expect(passcodeError('٤٨٢٩١٥', false)).toBeNull();
    expect(passcodeError('12', true)).toBe('badPasscode');
  });
});

describe('the guest nudge', () => {
  it("turns a round's impact points into riyals at the event's rate", () => {
    const ev = { impactPerRiyal: 100, riyalCap: 1000 };
    expect(riyalText(46, ev)).toBe('0.46');
    expect(riyalText(250, ev)).toBe('2.50');
    expect(riyalText(0, ev)).toBe('0.00');
    expect(riyalText(46, { impactPerRiyal: 50, riyalCap: 1000 })).toBe('0.92');
  });
});
