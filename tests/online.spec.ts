import { expect, type Page, test } from '@playwright/test';
import { checkPasscode } from '../supabase/functions/_shared/account-rules';

// End to end against the STAGING project, the way a student goes through it:
//   1. sign up with a fresh test address, fill the profile and pick a name, on the real screens;
//   2. reload with the autopilot, which plays until the server has verified a ranked round, and
//      the server's score must equal the phone's own result;
//   3. delete the account from the account screen. If the test stops before that, it deletes the
//      account through the delete-account function instead, so test accounts don't pile up.
// Needs a staging build, and the same two values in the environment of the test run:
//   export VITE_SUPABASE_URL=… VITE_SUPABASE_PUBLISHABLE_KEY=…
//   VITE_STAGING=1 VITE_ACCOUNTS=1 npm run build
//   E2E_ONLINE=1 npx playwright test tests/online.spec.ts --project=chromium
// Skipped otherwise (npm run test:determinism never runs it).
test.skip(process.env.E2E_ONLINE !== '1', 'set E2E_ONLINE=1 with a staging build (see the comment above)');

/** A staging-only test address (2026998NN, next to the smoke test's 202699990) and passcode. */
function testStudent(): { email: string; passcode: string } {
  const email = `2026998${String(Math.floor(Math.random() * 100)).padStart(2, '0')}@yu.edu.sa`;
  let passcode = '';
  while (!checkPasscode(passcode).ok) passcode = String(100000 + Math.floor(Math.random() * 900000));
  return { email, passcode };
}

/** Deletes the signed-in account with the session the page stored (supabase-js, joudbird.auth). */
async function deleteDirectly(page: Page, email: string): Promise<void> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const status = url && key
    ? await page
        .evaluate(
          async ({ url, key }) => {
            const s = JSON.parse(localStorage.getItem('joudbird.auth') ?? 'null');
            if (!s?.access_token) return 'no session';
            const r = await fetch(`${url}/functions/v1/delete-account`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${s.access_token}`, apikey: key, 'Content-Type': 'application/json' },
              body: '{}',
            });
            return `http ${r.status}`;
          },
          { url, key },
        )
        .catch((e) => String(e))
    : 'VITE_SUPABASE_URL / _PUBLISHABLE_KEY not set';
  if (status !== 'http 200') {
    console.warn(`Could not delete the test account ${email} (${status}). Remove it with: scripts/admin/accounts.ts delete ${email}`);
  }
}

test('a student signs up, the server verifies a ranked round, and the account is deleted', async ({ page }) => {
  test.setTimeout(240_000);
  const { email, passcode } = testStudent();
  let signedUp = false;
  let deleted = false;
  try {
    // 1. Sign up, profile, name.
    await page.goto('play/?debug=1');
    await page.locator('#signup-btn').click();
    await page.locator('#signup-email').fill(email);
    await page.locator('#signup-pass').fill(passcode);
    await page.locator('#signup-submit').click();
    await expect(page.locator('#profile-colleges button').first()).toBeVisible({ timeout: 20_000 });
    signedUp = true;
    await page.locator('#profile-colleges button').first().click();
    await page.locator('#profile-majors button').first().click();
    await page.locator('#profile-interlink button').nth(1).click(); // «لا»
    await page.locator('#profile-gender button').first().click(); // «طالب»
    await page.locator('#profile-save').click();
    const card = page.locator('#name-cards .card').first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    const name = (await card.textContent()) ?? '';
    await card.click();
    await expect(page.locator('#name-btn')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#guest-row')).toBeHidden();
    console.log(`signed up ${email} as «${(await page.locator('#name-btn').textContent()) ?? name}»`);

    // 2. Ranked rounds by the autopilot, verified by the server.
    const runs: { score: number; endTick: number }[] = [];
    const verdicts: { valid: boolean; score?: number; endTick?: number; reason?: string }[] = [];
    page.on('console', async (msg) => {
      const text = msg.text();
      if (text.startsWith('[joud] ranked run')) {
        const args = await Promise.all(msg.args().map((a) => a.jsonValue().catch(() => null)));
        runs.push(args[2] as { score: number; endTick: number });
      } else if (text.startsWith('[joud] verdict')) {
        verdicts.push((await msg.args()[1].jsonValue()) as { valid: boolean; score?: number; endTick?: number });
      }
    });
    // Normal mode: the autopilot usually scores 10–60 and dies within half a minute. The first
    // round can start before the first ticket arrives; it is then practice and sends nothing.
    await page.goto('play/?debug=1&autoplay=1&tier=low&mode=normal');
    // Play until a verified round scored points ("0 = 0" proves little), or one is rejected.
    await expect
      .poll(() => verdicts.some((v) => !v.valid || (v.score ?? 0) > 0), { timeout: 160_000 })
      .toBe(true);
    expect(verdicts.length).toBeGreaterThan(0);
    // Match each verdict to its round by end tick, not by order: the phone logs no verdict for a
    // round when the autopilot has already started the next one (main.ts), so the lists can skip.
    const unmatched = [...runs];
    for (const v of verdicts) {
      expect(v.valid, `round ending at tick ${v.endTick} rejected: ${v.reason}`).toBe(true);
      const at = unmatched.findIndex((r) => r.endTick === v.endTick);
      expect(at, `a phone round ending at tick ${v.endTick}`).toBeGreaterThanOrEqual(0);
      const [run] = unmatched.splice(at, 1);
      expect(v.score, `round ending at tick ${v.endTick}: server vs phone`).toBe(run.score);
    }

    // 3. Delete the account from the account screen: back to a guest, with no session stored.
    await page.goto('play/?debug=1');
    await page.locator('#name-btn').click();
    await page.locator('#account-delete').click();
    await page.locator('#delete-pass').fill(passcode);
    await page.locator('#delete-submit').click();
    await expect(page.locator('#signup-btn')).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(() => localStorage.getItem('joudbird.auth'))).toBeNull();
    deleted = true;
  } finally {
    if (signedUp && !deleted) await deleteDirectly(page, email);
  }
});
