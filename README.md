# Joud Bird

A Flappy-style game about Joud's mascot, العصفورة جود, by the Data Science Club (DSC) at
Al Yamamah University with جمعية جود. Two games share one deterministic core (`src/core`):

- **VR booth game** (`index.html`, `fallback.html`): a seated WebXR arcade game for Meta Quest 3,
  played with the controller trigger at DSC's booth at "طلعتنا اليوم" on 17–18 Nov 2026.
  Finished at `v1.0.0`. Stack: Meta IWSDK 1.1.0 (Three.js + WebXR).
- **Phone game** (`play/`): portrait phones in mobile Chrome and Safari, with ranked rounds
  verified on a Supabase server. The next version (Joud v2 and its movement, student accounts,
  customization, new screens and sound) is in progress and not public yet.

TypeScript, Vite, Vitest. Hosted on Vercel.

## Repo map
| Path | What |
|---|---|
| `CLAUDE.md` | Rules for coding agents. Read first. |
| `docs/mobile.md` | The phone game: page, rulesets, determinism, tests |
| `docs/server.md` | Supabase: verified runs, accounts, deploying |
| `docs/joud-brand.md` | Joud's brand: palette, type, UI design rules |
| `docs/decisions.md` | Decision log |
| `docs/joud-brief.json` | Character brief + model data (v1 locked 14 Nov; v2 changes) |
| `docs/references/` | Official Joud references (private, event use only) |
| `docs/spec.md`, `docs/plan.md`, `docs/testing.md` | The VR booth game's spec, plan and tests (historical) |
| `prompts/` | The Claude Code prompts the VR game and phone steps 1–2 were built from |
| `public/models/joud.glb` | Joud v1 (Meshy, 6,176 tris, 368 KB), used by VR and by default on the phone |
| `public/models/joud-v2.glb` | Joud v2 (built by `tools/blender/build_joud.py`, bones and 5 clips) |
| `src/core/` | Framework-free, deterministic game logic |
| `src/mobile/`, `play/` | The phone page |
| `supabase/` | Migrations and Edge Functions |

## First-time setup (Windows)
1. Clone: `git clone https://github.com/AmrShaar13006/joud-bird-vr.git`
2. Install Node.js LTS.
3. In Vercel: **Add New → Project →** import `joud-bird-vr` from your personal GitHub.
   Framework preset: Vite (after prompt 01 adds `package.json`).
4. Open Claude Code in this folder and run `prompts/01-scaffold.md`.

## Commands
Filled in by prompt 01: `npm run dev`, `npm test`, `npm run build`.

## On the headset
Open the production URL in Quest Browser. Add `?debug=1` for the HUD, `?model=joud` for the GLB
bird, and `?g=&flap=&gap=&speed=&dist=&h=` to tune without redeploying.

## License
Code: [MIT](LICENSE).

The Joud Bird name, mascot, models (`public/models/joud.glb`, `public/models/joud-v2.glb`) and
reference images (`docs/references/`) belong to جمعية جود and are used with their permission for this event.
They are **not** covered by the MIT license and may not be reused without Joud's permission.
