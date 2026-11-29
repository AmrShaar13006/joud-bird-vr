// Student accounts on the phone: the parts with no DOM and no network, unit-tested in Node.
// The server decides everything that counts (docs/server.md). This file only decides what
// the phone shows and asks for: which screen comes before «العب», which name cards to offer,
// and what a guest round would have been worth. It is in the first load, so the form checks
// live apart in account-check.ts, which only the lazy account screens and net.ts import.

/** The account screens (src/mobile/account-ui.ts, loaded lazily). */
export type AccountScreen = 'signup' | 'signin' | 'profile' | 'name' | 'account' | 'passcode' | 'delete';
export const ACCOUNT_SCREENS: readonly AccountScreen[] = ['signup', 'signin', 'profile', 'name', 'account', 'passcode', 'delete'];

/** get_me(): what the account screen shows. */
export interface Me {
  email: string;
  enrolYear: number;
  college: string | null;
  major: string | null;
  interlink: boolean | null;
  gender: 'm' | 'f' | null;
  profileComplete: boolean;
  name: string | null;
  renamesLeft: number;
}

export interface Noun {
  id: number;
  label: string;
  form: 'm' | 'f';
}
export interface Adjective {
  id: number;
  masc: string;
  fem: string;
}
export interface NameLists {
  nouns: Noun[];
  adjectives: Adjective[];
}
export interface College {
  code: string;
  nameAr: string;
}
export interface Major {
  code: string;
  collegeCode: string;
  nameAr: string;
}
export interface ProfileLists {
  colleges: College[];
  majors: Major[];
}
/** The active event's donation rate (public.events). */
export interface EventInfo {
  impactPerRiyal: number;
  riyalCap: number;
}

/** A complete profile as save_profile takes it. */
export interface Profile {
  college: string;
  major: string;
  interlink: boolean;
  gender: 'm' | 'f';
}
/** The profile form while the student fills it in. */
export interface ProfileDraft {
  college: string | null;
  major: string | null;
  interlink: boolean | null;
  gender: 'm' | 'f' | null;
}

/** A name card: the ids the server is sent, and the label the card shows. */
export interface NameChoice {
  nickname: number;
  adjective: number;
  tag: number;
  label: string;
}

export const TAG_MIN = 10;
export const TAG_MAX = 99;

/** Ranked play needs a complete profile and a name (the server checks the same: needsProfile). */
export function canRank(me: Me): boolean {
  return me.profileComplete && me.name !== null;
}

/**
 * What «العب» opens for a signed-in student. Unknown (offline) plays: the round is practice
 * without a ticket anyway, and the server is the one that refuses.
 */
export function stepBeforePlay(me: Me | null): 'play' | 'profile' | 'name' {
  if (!me) return 'play';
  if (!me.profileComplete) return 'profile';
  if (me.name === null) return 'name';
  return 'play';
}

/** The same spelling as the server's name_label(): noun, adjective in the noun's form, tag. */
export function nameLabel(noun: Noun, adjective: Adjective, tag: number): string {
  return `${noun.label} ${noun.form === 'm' ? adjective.masc : adjective.fem} ${tag}`;
}

/**
 * `count` different names drawn from the public lists, with different nouns where possible.
 * Labels in `avoid` (the current name, the cards just shown) are skipped. No server call.
 */
export function drawNames(
  lists: NameLists,
  rand: () => number,
  count = 3,
  avoid: ReadonlySet<string> = new Set(),
): NameChoice[] {
  const { nouns, adjectives } = lists;
  const out: NameChoice[] = [];
  if (nouns.length === 0 || adjectives.length === 0) return out;
  const pick = <T>(list: T[]) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  const seen = new Set(avoid);
  const usedNouns = new Set<number>();
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const noun = pick(nouns);
    if (usedNouns.has(noun.id) && tries < count * 20 && usedNouns.size < nouns.length) continue;
    const adjective = pick(adjectives);
    const tag = TAG_MIN + Math.min(TAG_MAX - TAG_MIN, Math.floor(rand() * (TAG_MAX - TAG_MIN + 1)));
    const label = nameLabel(noun, adjective, tag);
    if (seen.has(label)) continue;
    seen.add(label);
    usedNouns.add(noun.id);
    out.push({ nickname: noun.id, adjective: adjective.id, tag, label });
  }
  return out;
}

/** What a round's impact points are worth in riyals, as the guest nudge shows it. */
export function riyalText(impact: number, ev: EventInfo): string {
  const riyals = Math.max(0, impact) / ev.impactPerRiyal;
  return riyals.toFixed(2);
}
