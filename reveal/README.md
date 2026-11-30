# تحدي العصفورة · Reveal screen

Big-screen reveal for Joud's closing ceremony (سولت البحر, Mon 30 Nov 2026). It is separate from the
VR game: nothing here is imported by the game, and the game build ignores this folder.

- Live: https://reveal.talaatna-joud.com (Vercel project `joud-reveal`, team BADA - Creative House)
- Form: https://forms.talaatna-joud.com/tahaddi (Tally `kbEOrJ`)

## Layout

| Path | What |
|---|---|
| `src/index.html` | The page source. `{{FONT_x}}`, `{{ART_x}}`, `{{QR}}` are filled by `build.py`. |
| `site/` | What Vercel serves. `site/assets/` holds the fonts and art (source of truth). |
| `api/entries.js` | `GET /api/entries`: reads Tally with the server key, returns name, guess, time, last 2 phone digits. |
| `build.py` | Builds `site/index.html` + `site/sw.js` and the offline single file `dist/tahaddi-al-usfoura-show.html`. |
| `test/` | Local harness with a fake Tally API (`SITE=1 node test/server.js`, then `python3 test/run.py`). |

## Deploy

The deployment uploads `api/entries.js`, `deploy/vercel.json` and `deploy/build.sh` (with `__COMMIT__`
set to a commit SHA). The build step downloads `reveal/site` from GitHub at that commit and serves it.
Project settings (saved on the Vercel project): build command `sh build.sh`, output directory `public`,
no framework. After changing anything here: `python3 build.py`, commit, push, then deploy again with the
new SHA. "Redeploy" in the Vercel dashboard rebuilds the same pinned commit.

Local check: `SITE=1 node test/server.js`, then `python3 test/run.py` and `python3 test/run2.py`.

Environment variables (Vercel → joud-reveal → Settings → Environment Variables, Production):

| Name | Required | Value |
|---|---|---|
| `TALLY_API_KEY` | yes | Tally → Settings → API keys |
| `REVEAL_TOKEN` | yes | Passphrase typed into the reveal page's setup |
| `CONTEST_START` | no | ISO time. Earlier submissions are ignored. Default `2026-11-28T13:10:00Z` (after Joud's two tests). |
| `TALLY_FORM_ID` | no | Default `kbEOrJ` |

Env changes apply only after a redeploy.

## Operating it in vMix (Web Browser input)

- **Mouse:** click anywhere on the input in vMix (Preview or Output) to reveal the controls (bottom-left), then click
  «التالي» / «السابق». They fade out after 3 s; a press while they are hidden only reveals them.
  `?controls=always` keeps them visible, `?controls=off` removes them (stored per browser).
- **vMix shortcuts (no keyboard focus needed):** function `BrowserNavigate`, Input = the browser input, Value =
  `https://reveal.talaatna-joud.com/%23next` (`%23` is `#`). Commands: `next`, `prev`, `wait`, `closed`, `rev`,
  `crowd`, `pod`, `win`, `thanks`, `hide`, `show`, `setup`, `revenue=187450`.
- **Keyboard** (only with «Keyboard Enabled» on the input): Space / → / PageDown next, ← / PageUp back, Esc twice = setup.
- A reload mid-show goes straight back to the current screen; the setup panel never appears on air by itself.

## Offline

The hosted page caches itself and its art (service worker), so a reload works without internet after
one online visit. `dist/tahaddi-al-usfoura-show.html` is the full page in one file: open it from disk
in Chrome if the site cannot load at all. It still reaches the live API when there is internet.
