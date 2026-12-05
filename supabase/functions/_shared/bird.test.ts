// Deno tests for save-bird against a fake database:
//   deno test --allow-read=. supabase/functions
import { deepStrictEqual as assertEquals } from 'node:assert/strict';
import { saveBird } from './bird.ts';
import type { BirdDb, Wearing } from './types.ts';

const ME = '11111111-1111-1111-1111-111111111111';

class FakeBirds implements BirdDb {
  saved = new Map<string, unknown>();
  constructor(private who: Wearing | null) {}
  birdWearer() {
    return Promise.resolve(this.who);
  }
  saveBird(userId: string, bird: unknown) {
    if (!this.who?.hasName) return Promise.resolve(false);
    this.saved.set(userId, bird);
    return Promise.resolve(true);
  }
}
const student = (owned: string[] = [], interlink = false): Wearing => ({ owned, interlink, hasName: true });

Deno.test('save-bird: stores a starter bird, normalised', async () => {
  const db = new FakeBirds(student());
  const r = await saveBird(db, ME, { bird: { v: 1, items: { eyes: 'glasses_round', head: 'beret' } } });
  assertEquals(r.status, 200);
  assertEquals(db.saved.get(ME), { v: 1, items: { eyes: 'glasses_round', head: 'beret' }, colours: { beret: [3] } });
});

Deno.test('save-bird: a locked item is 403 with its id; owned and signed-in items pass', async () => {
  const locked = await saveBird(new FakeBirds(student()), ME, { bird: { v: 1, items: { eyes: 'glasses_star' } } });
  assertEquals(locked, { status: 403, body: { error: 'locked', item: 'glasses_star' } });
  const owned = await saveBird(new FakeBirds(student(['glasses_star'])), ME, {
    bird: { v: 1, items: { eyes: 'glasses_star', chest: 'college_badge', head: 'grad_cap' } },
  });
  assertEquals(owned.status, 200);
  const interlink = await saveBird(new FakeBirds(student()), ME, { bird: { v: 1, items: { eyes: 'glasses_round', chest: 'interlink_badge' } } });
  assertEquals(interlink.body.error, 'locked');
  const yes = await saveBird(new FakeBirds(student([], true)), ME, { bird: { v: 1, items: { eyes: 'glasses_round', chest: 'interlink_badge' } } });
  assertEquals(yes.status, 200);
});

Deno.test('save-bird: malformed birds are 400 and nothing is stored', async () => {
  const db = new FakeBirds(student());
  for (const [bird, reason] of [
    [null, 'badBird'],
    [{ v: 1, items: { head: 'beret' } }, 'noEyes'],
    [{ v: 1, items: { eyes: 'glasses_round', head: 'beret' }, colours: { beret: ['#ff0000'] } }, 'badColours'],
    [{ v: 1, items: { eyes: 'glasses_round', head: 'top_hat' } }, 'unknownItem'],
  ] as const) {
    const r = await saveBird(db, ME, { bird });
    assertEquals([r.status, r.body.error], [400, reason]);
  }
  assertEquals((await saveBird(db, ME, 'x')).status, 400);
  assertEquals(db.saved.size, 0);
});

Deno.test('save-bird: not a student, or no name yet, is 403', async () => {
  const bird = { v: 1, items: { eyes: 'glasses_round' } };
  assertEquals((await saveBird(new FakeBirds(null), ME, { bird })).body.error, 'needsAccount');
  assertEquals((await saveBird(new FakeBirds({ owned: [], interlink: false, hasName: false }), ME, { bird })).body.error, 'needsName');
});
