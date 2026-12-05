// The Supabase side of the Edge Functions: the service client, the signed-in player, the
// `Db` implementation over the SQL functions in supabase/migrations, CORS and JSON replies.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2';
import type { Accounts } from './accounts.ts';
import type { BirdDb, Db, IssueResult, PlayerStats, Reply, RunRow, StoredRun, Ticket, Wearing } from './types.ts';
import { MAX_BODY_BYTES } from './types.ts';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(reply: Reply): Response {
  return Response.json(reply.body, { status: reply.status, headers: cors });
}

/** Service client (bypasses RLS): the new secret key when present, else the legacy one. */
export function adminClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')!;
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const secrets = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secrets) {
    try {
      key = JSON.parse(secrets).default ?? key;
    } catch {
      // keep the legacy key
    }
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The signed-in player's id from the Authorization bearer token, or null. */
export async function playerId(req: Request, admin: SupabaseClient): Promise<string | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

/** The request's JSON body, or undefined if it is too large or not JSON. */
export async function readBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function supabaseDb(admin: SupabaseClient): Db {
  return {
    async issueTicket(userId, rulesetId, mode, seed, ttlSeconds) {
      const { data, error } = await admin.rpc('issue_ticket', {
        p_user: userId,
        p_ruleset: rulesetId,
        p_mode: mode,
        p_seed: seed,
        p_ttl: `${ttlSeconds} seconds`,
      });
      if (error) throw error;
      return data as IssueResult;
    },
    async getTicket(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await admin.from('run_tickets').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data as Ticket | null;
    },
    async findRunByTicket(ticketId) {
      const { data, error } = await admin
        .from('runs')
        .select('id, user_id, flaps, end_tick, valid, reason, score, obstacle_points, flowers, impact, end_reason')
        .eq('ticket_id', ticketId)
        .maybeSingle();
      if (error) throw error;
      return data as StoredRun | null;
    },
    async recordRun(r: RunRow) {
      const { data, error } = await admin.rpc('record_run', {
        p_ticket: r.ticketId,
        p_user: r.userId,
        p_ruleset: r.rulesetId,
        p_mode: r.mode,
        p_seed: r.seed,
        p_flaps: r.flaps,
        p_end_tick: r.endTick,
        p_valid: r.valid,
        p_reason: r.reason,
        p_score: r.score,
        p_obstacle_points: r.obstaclePoints,
        p_flowers: r.flowers,
        p_impact: r.impact,
        p_end_reason: r.endReason,
        p_hash: r.hash,
        p_client_score: r.clientScore,
        p_passed: r.passed ?? null,
        p_risky_forks: r.riskyForks ?? null,
      });
      if (error) throw error;
      return data as { runId: number; valid: boolean; reason: string | null };
    },
    async playerStats(userId, rulesetId) {
      const { data, error } = await admin.rpc('player_stats', { p_user: userId, p_ruleset: rulesetId });
      if (error) throw error;
      return data as PlayerStats;
    },
    async grantItems(userId, itemIds, runId) {
      const { data, error } = await admin.rpc('grant_items', { p_user: userId, p_items: itemIds, p_run: runId });
      if (error) throw error;
      return (data ?? []) as string[];
    },
  };
}

/** Birds over the SQL functions (service key). */
export function supabaseBirds(admin: SupabaseClient): BirdDb {
  return {
    async birdWearer(userId) {
      const { data, error } = await admin.rpc('bird_wearer', { p_user: userId });
      if (error) throw error;
      return (data ?? null) as Wearing | null;
    },
    async saveBird(userId, bird) {
      const { data, error } = await admin.rpc('save_bird', { p_user: userId, p_bird: bird });
      if (error) throw error;
      return data === true;
    },
  };
}

/** Accounts over Supabase Auth's admin API (service key) and the SQL functions. */
export function supabaseAccounts(admin: SupabaseClient): Accounts {
  return {
    async signUpAllowed() {
      const { data, error } = await admin.rpc('sign_up_allowed');
      if (error) throw error;
      return data === true;
    },
    async createUser(email, passcode) {
      const { data, error } = await admin.auth.admin.createUser({ email, password: passcode, email_confirm: true });
      if (error) {
        if (error.code === 'email_exists' || (error.status === 422 && /already/i.test(error.message))) return 'taken';
        throw error;
      }
      return { id: data.user.id };
    },
    async createAccount(userId, enrolYear) {
      const { error } = await admin.rpc('create_account', { p_user: userId, p_enrol_year: enrolYear });
      if (error) throw error;
    },
    async deleteUser(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    },
  };
}

/**
 * Shared request plumbing: CORS preflight, POST only, the signed-in player (required unless
 * `needUser` is false), a JSON body, and a 500 for anything thrown.
 */
async function handleRequest(
  req: Request,
  needUser: boolean,
  handle: (admin: SupabaseClient, userId: string | null, body: unknown) => Promise<Reply>,
): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ status: 405, body: { error: 'POST only' } });
  const admin = adminClient();
  const user = needUser ? await playerId(req, admin) : null;
  if (needUser && !user) return json({ status: 401, body: { error: 'signIn' } });
  const body = await readBody(req);
  if (body === undefined) return json({ status: 400, body: { error: 'badRequest' } });
  try {
    return json(await handle(admin, user, body));
  } catch (e) {
    console.error(e);
    return json({ status: 500, body: { error: 'server' } });
  }
}

/** issue-run and submit-run: a signed-in player and the runs database. */
export function serve(req: Request, handle: (db: Db, userId: string, body: unknown) => Promise<Reply>): Promise<Response> {
  return handleRequest(req, true, (admin, user, body) => handle(supabaseDb(admin), user!, body));
}

/** save-bird: a signed-in player and the birds database. */
export function serveBirds(req: Request, handle: (db: BirdDb, userId: string, body: unknown) => Promise<Reply>): Promise<Response> {
  return handleRequest(req, true, (admin, user, body) => handle(supabaseBirds(admin), user!, body));
}

/** sign-up (no player yet) and delete-account (the signed-in player). */
export function serveAccounts(
  req: Request,
  needUser: boolean,
  handle: (accounts: Accounts, userId: string | null, body: unknown) => Promise<Reply>,
): Promise<Response> {
  return handleRequest(req, needUser, (admin, user, body) => handle(supabaseAccounts(admin), user, body));
}
