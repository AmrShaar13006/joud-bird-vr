// The account forms' checks and get_me()'s answer: no DOM and no network, unit-tested in Node.
// Only the lazy account screens (account-ui.ts) and net.ts import this, so the shared rules
// (the same file the server checks with) stay out of the phone's first load.

import { checkEmail, checkPasscode, normalizePasscode, PASSCODE_MIN } from '../../supabase/functions/_shared/account-rules';
import type { Major, Me, Profile, ProfileDraft, ProfileLists } from './account';

/** Reads get_me()'s answer. Null when the session has no student account behind it. */
export function parseMe(raw: unknown): Me | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.email !== 'string' || typeof r.enrolYear !== 'number') return null;
  const str = (v: unknown) => (typeof v === 'string' ? v : null);
  return {
    email: r.email,
    enrolYear: r.enrolYear,
    college: str(r.college),
    major: str(r.major),
    interlink: typeof r.interlink === 'boolean' ? r.interlink : null,
    gender: r.gender === 'm' || r.gender === 'f' ? r.gender : null,
    profileComplete: r.profileComplete === true,
    name: str(r.name),
    renamesLeft: typeof r.renamesLeft === 'number' ? r.renamesLeft : 0,
  };
}

/** The majors offered once a college is picked, in the server's order. */
export function majorsOf(lists: ProfileLists, college: string | null): Major[] {
  return college ? lists.majors.filter((m) => m.collegeCode === college) : [];
}

/** The draft with every field set and the major inside the college, or null. */
export function completeProfile(d: ProfileDraft, lists: ProfileLists): Profile | null {
  if (!d.college || !d.major || d.interlink === null || !d.gender) return null;
  if (!majorsOf(lists, d.college).some((m) => m.code === d.major)) return null;
  return { college: d.college, major: d.major, interlink: d.interlink, gender: d.gender };
}

export type EmailError = 'badEmail' | 'badYear';
export type PasscodeError = 'badPasscode' | 'weakPasscode';

/**
 * The email's error to show under the field, or null. While the student types (`final`
 * false) nothing shows until the address has an @, so a half-typed ID isn't flagged.
 */
export function emailError(raw: string, nowMs: number, final: boolean): EmailError | null {
  if (!final && !raw.includes('@')) return null;
  if (!final && raw.trim() === '') return null;
  const c = checkEmail(raw, nowMs);
  return c.ok ? null : c.reason;
}

/**
 * The passcode's error, or null. While typing it waits for 6 digits, except that a letter or
 * a 13th digit shows at once.
 */
export function passcodeError(raw: string, final: boolean): PasscodeError | null {
  const p = normalizePasscode(raw);
  if (!final && p.length < PASSCODE_MIN && /^\d*$/.test(p)) return null;
  const c = checkPasscode(raw);
  return c.ok ? null : c.reason;
}
