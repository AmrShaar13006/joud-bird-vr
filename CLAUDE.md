# CLAUDE.md — joud-bird-vr

Joud Bird: a Flappy-style game about Joud's mascot, for DSC (Al Yamamah University × جمعية جود),
in two parts over one deterministic core.
- **The VR booth game** (`index.html`, `fallback.html`): seated WebXR for Meta Quest 3, played at
  DSC's booth at "طلعتنا اليوم" on 17–18 Nov 2026. Finished at `v1.0.0` and kept unchanged.
- **The phone game** (`play/`): the current work. Its next version is built phase by phase from
  the master plan (kept in Amr's Claude project, outside the repo). It is deployed but not public:
  nothing launches until every phase is done, and launch dates are Amr's call.

One human (Amr) reviews and merges. You build. Reliability beats features. If the repo and the
master plan disagree, stop and tell Amr.

Read before any task:
- Phone work: `docs/mobile.md` (the page, rulesets, determinism), `docs/server.md` (Supabase,
  accounts), `docs/joud-brand.md` (palette and UI rules), `docs/decisions.md` (the log).
- The character: `docs/joud-brief.json` and `docs/references/`.
- VR work (historical): `docs/spec.md`, `docs/plan.md`, `docs/testing.md`.

## Architecture (do not change)
- The VR pages are built on IWSDK 1.1.0 (super-three 0.185.0). Look up IWSDK APIs with the
  project's IWSDK MCP/RAG tools. Never guess an API.
- All game logic lives in `src/core/`: plain TypeScript with no imports from `@iwsdk/*`, `three`
  or the DOM. The shells only read core state and write it to scene objects.
- Three shells over the same core:
  - the IWSDK game (`index.html` → `src/index.ts`, `src/systems`, `src/components`)
  - the plain Three.js + WebXR fallback (`fallback.html` → `src/fallback/`), in case IWSDK
    misbehaves on the headset
  - the phone page (`play/index.html` → `src/mobile/`): plain Three.js, no IWSDK, no WebXR

  `src/scene` is view code shared by the VR pages and partly by the phone (play window, panels,
  strings, HUD, desktop input, `Bird`) and has no IWSDK imports. All three use the same
  super-three 0.185.0 that IWSDK pins, so only one copy of Three.js ships.
- Input reaches the core only as four commands through the InputBus: `flap`, `start`, `restart`,
  `pause`.
- Fixed-step simulation (1/120 s in `vr-1`, 1/60 s in `mobile-1`), clamped after hitches.

## Hard rules
- **VR pages:** Meta Quest 3 in Quest Browser only. Hold 72 fps: no shadows, no
  post-processing, Lambert/Basic materials, under 50 draw calls, WebGL only (no WebGPU), minimal
  transparency. They are finished: phone work must leave their build unchanged.
- **Phone page:** the same render budget (under 50 draw calls, no shadows or post-processing,
  Lambert/Basic materials). Keep the first load near 200 kB gzip (208.7 kB on 5 Dec 2026;
  `npm run check:mobile` fails over 250 kB).
- The camera never moves. Only obstacles (and on the phone, the backdrop's parallax) move.
- No new dependencies without Amr's approval (Vitest is pre-approved). Do not change the
  super-three version that IWSDK pins.
- No Flappy Bird names, art or sounds. The game is "Joud Bird" and the bird is Joud's mascot,
  العصفورة جود ("she").
- **Joud's look** comes from `docs/joud-brief.json`, `docs/references/` and the official
  branding file (`docs/joud-brand.md`). It may change only as the master plan agreed:
  - **Joud v2** (`public/models/joud-v2.glb`): rebuilt in Blender by
    `tools/blender/build_joud.py`, with the clips' numbers in `tools/blender/joud_clips.py`. It
    has its own bones, wings folded at rest, the chest emblem from the official art, item sockets
    and five clips (`idle`, `flap`, `glide`, `fall`, `crash`). On the phone it is turned −45°,
    leans 14° towards the camera on a wrapper above the root, glides with the arc wing and is
    drawn at scale 1.0. Change it only through those scripts, never by hand.
  - **Movement:** wing, head, squash and tilt, blinks, reactions and dances, all render-only.
  - **Items** (customization): colours from Joud's palette only, inside the bird's outline,
    never covering the face, glasses or outline, no Saudi flag.
  - Anything else (new traits, colours or accessories, the toon look and outline) needs Amr's
    OK first. Changes that need Joud's approval wait for it in writing.
- **Looks never change a result.** Never change `src/core` for looks. A bigger Joud changes the
  hitbox, so it ships as a new ruleset (`mobile-2`), never as an edit to `mobile-1`.
- Do not edit `public/models/joud.glb` (v1). Its glasses and legs are built in code
  (`src/scene/bird.ts`).
- Everything players or Joud see is in Arabic, with Latin digits. Arabic text in VR is drawn on a
  2D canvas and used as a texture; on the phone it is DOM text. No 3D-text libraries.
- Never commit secrets, `.env` files, or files over 5 MB. The repo is public: Joud's licensed
  brand sources (`docs/brand/`, `JOUD_BRANDING_2026.ai`, the print PDF) stay local.
- Supabase: the staging project serves the live site (`docs/server.md`). Ask Amr before changing
  its settings or applying migrations to it.

## Workflow
- Plan first on every new task: read the repo, propose the approach, wait for Amr's OK.
- One task per branch: `feat/<topic>` or `fix/<topic>`. Small PRs (aim < 300 lines).
- Every PR targets `main`. No stacked PRs: PRs merged into each other's branches left `main`
  without the phone game until PR #9 (27 Nov), and the drums until PR #17 (4 Dec).
- Before you say a task is done: `npm run typecheck`, `npm test` and `npm run build` pass, with
  screenshots for anything visual.
- Every report ends with two lists: **Verified by me** (tests, emulator, desktop, headless
  browser) and **A human must still check** on a phone (feel, legibility, real fps, sound) or,
  for VR, on the Quest (trigger feel, legibility, comfort, real fps, heat).
- Headset/emulator runs prove session state only; headless phone sizes prove layout only. Never
  claim something works on the Quest or a phone unless Amr tested it there.
- Amr merges with merge commits (Vercel Hobby only deploys his commits). Do not squash or
  force-push `main`.

## Commands
Node: `>=20.19 <21 || >=22.12 <23 || >=24` (see `engines`; `.nvmrc` pins 22.12.0).
- `npm install` — install deps (lockfile is committed; prefer `npm ci` on clean machines)
- `npm run dev` — IWSDK-managed dev server at `https://localhost:8081/` (self-signed cert,
  IWER emulator injected on localhost) and opens a managed Chromium window. Port 8081 is fixed:
  if busy it fails instead of picking another port.
- `npm run dev:status` / `npm run dev:down` — show the runtime URLs / stop a background runtime.
  `npx iwsdk dev up --headless` starts it in the background without a visible window.
- `npm test` — Vitest, runs `src/core/**/*.test.ts` in Node (config: `vitest.config.ts`,
  deliberately separate from `vite.config.ts`). `npm run test:watch` for watch mode.
- `npm run typecheck` — `tsc --noEmit`. Run before testing in a browser: type errors can stop
  IWSDK systems from starting without any console error.
- `npm run build` — production build to `dist/`: `index.html` (IWSDK game) and `fallback.html`
  (plain Three.js fallback), plus `check/` (determinism check page). `npm run preview` serves it
  (HTTPS, self-signed). In dev the fallback is at `https://localhost:8081/fallback.html`.
- `npm run test:determinism` — fixtures in Node, the sim bundle in Node and Deno, `check/` in
  Chromium and WebKit; prints a runtime × runs-passed table. Needs Deno and Playwright browsers.
- `npm run build:sim` — rebuild `supabase/functions/_shared/joud-sim.js` after any `src/core`
  change (a test fails when it is stale). `npm run fixtures` — only after a new ruleset id.

## Mobile (play/)
Full details: `docs/mobile.md` (page) and `docs/server.md` (server).
- **Target:** portrait phones in mobile Chrome and Safari. No WebXR, no IWSDK.
- **Rulesets:** `vr-1` (VR, unchanged) and `mobile-1` (60 Hz). `mobile-2` (a bigger Joud with
  retuned gaps) is planned, not built. A run is (ruleset id, mode, seed, flap ticks). The server
  replays every ranked run, so results must match in V8 and JavaScriptCore.
- **Determinism rules** for `src/core` (enforced by `determinism-guard.test.ts`):
  - Only `+ - * /`, `Math.min/max/abs/floor/ceil/round/trunc/sign/sqrt/imul` and bit ops.
  - No trig, exp, log or pow, no `**`, no `Math.random`, `Date.now`, `new Date`,
    `performance`, `crypto` or timers.
  - Time is integer ticks. Seeds come from the shell.
  - Never edit a ruleset in place: new id plus `npm run fixtures`.
- **Accounts** show only in builds made with `VITE_ACCOUNTS=1`. Leave it unset on the live site
  until Student Affairs approves the data collection and the production project exists.
- **Joud v2** (`joud-v2.glb`) is the default bird since PR #19; `?model=v1` brings back v1.
- **Items** (`src/items`): one catalogue for the phone and the server. `npm run build:items`
  bundles it into `supabase/functions/_shared/joud-items.js` after any change (a test fails when
  it is stale).
- **Sound** (`src/mobile/sound/`): synthesised Web Audio, no files, no instruments (Joud's rule).
  The VR pages keep `src/scene/audio.ts`.
- **Phone tools:** `npm run check:mobile` (after a build: no IWSDK in `play/`, first-load size),
  `npm run model:shots` / `model:anim` (Joud v2 stills and clip GIFs), `npm run sound:samples`.

## IWSDK notes
Merged from the generator's `AGENTS.md` (still at the repo root as the full reference, with
path-scoped rules in `.claude/rules/` and skills in `.claude/skills/`). Where they conflict with
the rules above, **this file wins**: the IWSDK skills assume a scene-editor, JSON-composed app;
ours keeps game logic in `src/core` and builds the play window in code.
- `iwsdk.config.json` is the project authority (scene, asset/component modules, XR features,
  emulator device), not `vite.config.ts`. Editing it restarts Vite. `src/index.ts` passes
  `virtual:iwsdk-project` whole to `World.create()`; do not hand-build those options.
- In `src/systems` and `src/components`, import Three.js from `@iwsdk/core`. `src/scene` and
  `src/fallback` import from `three`: it is the same single super-three install (`npm ls three`
  shows one, deduped), so there is no duplicate instance. Never add another `three` version.
- `src/assets.ts` runs twice, in the app and in the editor: deterministic, no World/DOM/timers.
- Components live in system-free modules and are listed in `src/components.ts` via
  `defineComponents()`. Register systems explicitly with `world.registerSystem()`.
- Systems: use queries, not hand-kept entity arrays; never allocate in `update()`; use
  `signal.peek()` in `update()`; push subscription teardowns into `this.cleanupFuncs`.
- Create entities with `world.createTransformEntity()`, not `scene.add()`; free them with
  `entity.dispose()` (not `destroy()`, which leaks GPU memory). Vector fields: use
  `entity.getVectorView()`, since `setValue` throws on Vec/Color fields.
- XR input: `this.input.xr.gamepads.left/right` with `InputComponent.Trigger` etc.
  `world.visibilityState` is `NonImmersive | Visible | VisibleBlurred`; pause on blurred.
- Proof levels: `browser_screenshot` (runtime) proves systems run; `scene_screenshot` (editor)
  does not. Pose/interaction claims need an active XR session (`npx iwsdk xr status`).
- MCP and CLI are the same surface: `npx iwsdk <domain> --help` (`xr`, `browser`, `ecs`,
  `scene`, `ui`). MCP servers `iwsdk-runtime` and `iwsdk-reference` come from `.mcp.json`,
  which `npx iwsdk adapter sync --tools claude` writes with absolute paths (so it is
  gitignored). API lookup (`iwsdk-reference`) needs a one-time `npm run reference:warmup`.
- Hand tracking is off in `iwsdk.config.json` (not in the MVP). Locomotion, grabbing and physics
  are off.
