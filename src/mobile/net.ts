// The phone's only connection to the server (Supabase). Loaded lazily by main.ts: on page load
// only when a session is already stored on the phone, otherwise when a guest opens the
// leaderboard, sign-up or sign-in. Students sign in with their YU email and a passcode; there
// is no anonymous sign-in (docs/server.md).

import {
  createClient,
  FunctionsFetchError,
  FunctionsHttpError,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { normalizeEmail, normalizePasscode } from '../../supabase/functions/_shared/account-rules';
import type { Mode } from '../core/config';
import type { Me, NameChoice, NameLists, Profile, ProfileLists } from './account';
import { parseMe } from './account-check';
import { NeedsProfile, type PendingRun, RetryLater, type ServerTicket, type Transport, type Verdict } from './online';

export interface BoardRow {
  rank: number;
  nickname: string;
  score: number;
}

export type AuthFailure =
  | 'wrongPasscode'
  | 'emailTaken'
  | 'badEmail'
  | 'badYear'
  | 'badPasscode'
  | 'weakPasscode'
  | 'tooMany'
  | 'offline'
  | 'failed';
export type AuthResult = { ok: true; userId: string } | { ok: false; reason: AuthFailure };
export type ClaimResult = { ok: true; name: string } | { ok: false; reason: 'taken' | 'tooManyRenames' | 'badName' | 'offline' | 'failed' };
export type SaveResult = 'ok' | 'badProfile' | 'offline' | 'failed';

export interface Net extends Transport {
  /** The user id of the session stored on this phone, or null. No network. */
  restore(): Promise<string | null>;
  signUp(email: string, passcode: string): Promise<AuthResult>;
  signIn(email: string, passcode: string): Promise<AuthResult>;
  /** This phone only, and it never needs the network. */
  signOut(): Promise<void>;
  /** The signed-in student, or null when the session has no account. Throws RetryLater offline. */
  me(): Promise<Me | null>;
  nameLists(): Promise<NameLists>;
  profileLists(): Promise<ProfileLists>;
  saveProfile(p: Profile): Promise<SaveResult>;
  claimName(c: NameChoice): Promise<ClaimResult>;
  /** Checks the current passcode first, so a phone left signed in can't be taken over. */
  changePasscode(current: string, next: string): Promise<'ok' | 'wrongPasscode' | 'samePasscode' | 'tooMany' | 'offline' | 'failed'>;
  /** Checks the passcode, then deletes the account (runs stay, without a user). */
  deleteAccount(passcode: string): Promise<'ok' | 'wrongPasscode' | 'tooMany' | 'offline' | 'failed'>;
  leaderboard(mode: Mode, rulesetId: string): Promise<BoardRow[]>;
  myBest(mode: Mode, rulesetId: string): Promise<{ rank: number; score: number } | null>;
  impactTotal(): Promise<number | null>;
}

/** A PostgREST answer without a status (or 0) never reached the server. */
const unreachable = (status: number | undefined) => !status;

export function createNet(url: string, key: string): Net {
  const sb: SupabaseClient = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'joudbird.auth' },
  });
  let userId: string | null = null;
  let nameLists: Promise<NameLists> | null = null;
  let profileLists: Promise<ProfileLists> | null = null;

  async function restore(): Promise<string | null> {
    try {
      const { data } = await sb.auth.getSession();
      userId = data.session?.user.id ?? null;
    } catch {
      userId = null;
    }
    return userId;
  }

  async function signIn(email: string, passcode: string): Promise<AuthResult> {
    try {
      const { data, error } = await sb.auth.signInWithPassword({
        email: normalizeEmail(email),
        password: normalizePasscode(passcode),
      });
      if (!error && data.user) {
        userId = data.user.id;
        return { ok: true, userId };
      }
      if (error && isAuthRetryableFetchError(error)) return { ok: false, reason: 'offline' };
      if (error?.status === 429) return { ok: false, reason: 'tooMany' };
      if (error?.code === 'invalid_credentials' || error?.status === 400) return { ok: false, reason: 'wrongPasscode' };
      return { ok: false, reason: 'failed' };
    } catch {
      return { ok: false, reason: 'offline' };
    }
  }

  /** Calls an Edge Function as the signed-in player. Network, 5xx, 401 and 429 are "try later". */
  async function call<T>(name: string, body: unknown): Promise<T> {
    if (!userId && !(await restore())) throw new RetryLater('signedOut');
    const { data, error } = await sb.functions.invoke(name, { body: body as Record<string, unknown> });
    if (!error) return data as T;
    if (error instanceof FunctionsFetchError) throw new RetryLater('offline');
    if (error instanceof FunctionsHttpError) {
      const res = error.context as Response;
      if (res.status >= 500 || res.status === 401 || res.status === 429) throw new RetryLater(`http ${res.status}`);
      const reply = await res.json().catch(() => ({}));
      if (reply.error === 'needsProfile') throw new NeedsProfile('needsProfile');
      return { valid: false, reason: reply.error ?? `http${res.status}` } as T;
    }
    throw new RetryLater(String(error.message ?? error));
  }

  /** Is this the signed-in student's passcode? (A fresh sign-in, so the session is renewed too.) */
  async function confirm(passcode: string): Promise<'ok' | 'wrongPasscode' | 'tooMany' | 'offline' | 'failed'> {
    const { data } = await sb.auth.getSession();
    const email = data.session?.user.email;
    if (!email) return 'failed';
    const r = await signIn(email, passcode);
    if (r.ok) return 'ok';
    return r.reason === 'wrongPasscode' || r.reason === 'tooMany' || r.reason === 'offline' ? r.reason : 'failed';
  }

  return {
    restore,
    signIn,
    async signUp(email, passcode) {
      try {
        const { error } = await sb.functions.invoke('sign-up', {
          body: { email: normalizeEmail(email), passcode: normalizePasscode(passcode) },
        });
        if (error instanceof FunctionsFetchError) return { ok: false, reason: 'offline' };
        if (error instanceof FunctionsHttpError) {
          const res = error.context as Response;
          const reply = await res.json().catch(() => ({}));
          const known: AuthFailure[] = ['emailTaken', 'badEmail', 'badYear', 'badPasscode', 'weakPasscode', 'tooMany'];
          return { ok: false, reason: known.includes(reply.error) ? reply.error : 'failed' };
        }
        if (error) return { ok: false, reason: 'failed' };
      } catch {
        return { ok: false, reason: 'offline' };
      }
      return signIn(email, passcode);
    },
    async signOut() {
      userId = null;
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    },
    async me() {
      const { data, error, status } = await sb.rpc('get_me');
      if (error && unreachable(status)) throw new RetryLater('offline');
      if (error && status >= 500) throw new RetryLater(`http ${status}`);
      // A 401/403 here is a session the server no longer accepts: no account.
      return error ? null : parseMe(data);
    },
    nameLists() {
      nameLists ??= (async () => {
        const [n, a] = await Promise.all([
          sb.from('nicknames').select('id, label, form').eq('active', true).order('id'),
          sb.from('adjectives').select('id, masc, fem').eq('active', true).order('id'),
        ]);
        if (n.error || a.error || !n.data || !a.data) throw new RetryLater('lists');
        return { nouns: n.data, adjectives: a.data } as NameLists;
      })().catch((e) => {
        nameLists = null;
        throw e;
      });
      return nameLists;
    },
    profileLists() {
      profileLists ??= (async () => {
        const [c, m] = await Promise.all([
          sb.from('colleges').select('code, name_ar').eq('active', true).order('sort'),
          sb.from('majors').select('code, college_code, name_ar').eq('active', true).order('sort'),
        ]);
        if (c.error || m.error || !c.data || !m.data) throw new RetryLater('lists');
        return {
          colleges: c.data.map((r) => ({ code: r.code as string, nameAr: r.name_ar as string })),
          majors: m.data.map((r) => ({
            code: r.code as string,
            collegeCode: r.college_code as string,
            nameAr: r.name_ar as string,
          })),
        };
      })().catch((e) => {
        profileLists = null;
        throw e;
      });
      return profileLists;
    },
    async saveProfile(p) {
      const { error, status } = await sb.rpc('save_profile', {
        p_college: p.college,
        p_major: p.major,
        p_interlink: p.interlink,
        p_gender: p.gender,
      });
      if (!error) return 'ok';
      if (unreachable(status)) return 'offline';
      return error.message === 'badProfile' ? 'badProfile' : 'failed';
    },
    async claimName(c) {
      const { data, error, status } = await sb.rpc('claim_name', {
        p_nickname: c.nickname,
        p_adjective: c.adjective,
        p_tag: c.tag,
      });
      if (!error && data && typeof data.name === 'string') return { ok: true, name: data.name };
      if (error && unreachable(status)) return { ok: false, reason: 'offline' };
      if (error?.code === '23505' || status === 409) return { ok: false, reason: 'taken' };
      if (error?.message === 'tooManyRenames') return { ok: false, reason: 'tooManyRenames' };
      if (error?.message === 'badName') {
        nameLists = null; // a noun or adjective was retired: draw from fresh lists
        return { ok: false, reason: 'badName' };
      }
      return { ok: false, reason: 'failed' };
    },
    async changePasscode(current, next) {
      const ok = await confirm(current);
      if (ok !== 'ok') return ok;
      const { error } = await sb.auth.updateUser({ password: normalizePasscode(next) });
      if (!error) return 'ok';
      if (isAuthRetryableFetchError(error)) return 'offline';
      if (error.code === 'same_password') return 'samePasscode';
      return 'failed';
    },
    async deleteAccount(passcode) {
      const ok = await confirm(passcode);
      if (ok !== 'ok') return ok;
      try {
        const { error } = await sb.functions.invoke('delete-account', { body: {} });
        if (error instanceof FunctionsFetchError) return 'offline';
        if (error) return 'failed';
      } catch {
        return 'offline';
      }
      userId = null;
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      return 'ok';
    },
    async issue(mode: Mode): Promise<ServerTicket> {
      const t = await call<ServerTicket & { valid?: boolean }>('issue-run', { mode });
      if (!t || typeof t.ticketId !== 'string') throw new RetryLater('noTicket');
      return t;
    },
    submit(run: PendingRun): Promise<Verdict> {
      return call<Verdict>('submit-run', {
        ticketId: run.ticketId,
        flaps: run.flaps,
        endTick: run.endTick,
        clientScore: run.clientScore,
      });
    },
    async leaderboard(mode, rulesetId) {
      const { data, error } = await sb.rpc('get_leaderboard', { p_mode: mode, p_ruleset: rulesetId, p_limit: 20 });
      return error || !data ? [] : (data as BoardRow[]);
    },
    async myBest(mode, rulesetId) {
      if (!userId) return null;
      const { data, error } = await sb.rpc('get_my_best', { p_mode: mode, p_ruleset: rulesetId });
      const row = !error && Array.isArray(data) ? data[0] : null;
      return row ? { rank: row.rank as number, score: row.score as number } : null;
    },
    async impactTotal() {
      const { data, error } = await sb.rpc('get_impact_total');
      return error || data === null ? null : Number(data);
    },
  };
}
