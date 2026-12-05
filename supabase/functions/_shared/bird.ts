// save-bird: store the signed-in student's bird after checking it with the phone's own rules
// (src/items, bundled as joud-items.js). The phone sends { bird }; a locked item is refused
// with 403, anything malformed with 400. Pure over `BirdDb`, so Deno tests call it with a fake.

// @ts-ignore: plain JS bundle generated from src/items (npm run build:items).
import { validateBird } from './joud-items.js';
import type { BirdDb, Reply } from './types.ts';

type Check = { ok: true; bird: unknown } | { ok: false; reason: string; item?: string };

export async function saveBird(db: BirdDb, userId: string, body: unknown): Promise<Reply> {
  if (!body || typeof body !== 'object') return { status: 400, body: { error: 'badRequest' } };
  const who = await db.birdWearer(userId);
  if (!who) return { status: 403, body: { error: 'needsAccount' } };
  if (!who.hasName) return { status: 403, body: { error: 'needsName' } };
  const check = validateBird((body as { bird?: unknown }).bird, {
    owned: new Set(who.owned),
    signedIn: true,
    interlink: who.interlink,
  }) as Check;
  if (!check.ok) {
    return {
      status: check.reason === 'locked' ? 403 : 400,
      body: { error: check.reason, ...(check.item ? { item: check.item } : {}) },
    };
  }
  if (!(await db.saveBird(userId, check.bird))) return { status: 403, body: { error: 'needsName' } };
  return { status: 200, body: { bird: check.bird } };
}
