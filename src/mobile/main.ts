// Joud Bird on phones: a portrait, one-tap game on the same src/core as the VR pages.
// Plain three (the same super-three), no IWSDK, no WebXR. Docs: docs/mobile.md.

import './model-gate'; // first: on ?debug=1&rig=1&model=v1|v2 it shows the model viewer and the game never starts
import './rig-gate'; // then: on ?debug=1&rig=1 (no model) it shows the rig prototype and the game never starts
import './mobile.css';
import { WebGLRenderer } from 'three';
import { isMode, type Mode, parseUrl } from '../core/config';
import { Game } from '../core/game';
import { type GameCommand, InputBus } from '../core/input';
import { impactPoints } from '../core/ruleset';
import {
  ACCOUNT_SCREENS,
  type AccountScreen,
  canRank,
  drawNames,
  type EventInfo,
  type Me,
  type NameChoice,
  type ProfileLists,
  riyalText,
  stepBeforePlay,
} from './account';
import type { AccountHandlers, AccountUi } from './account-ui';
import type { Net } from './net';
import { NeedsProfile, Outbox, RetryLater, Tickets, type Transport } from './online';
import { getRunSpec, type MobileRunSpec, RULESET, recordRun } from './run-spec';
import { chooseTier, FrameWatchdog, lowerTier, parseTier, type Tier, TIER_SETTINGS } from './perf';
import { SoundEngine } from './sound/engine';
import { loadSoundSettings, saveSoundSetting } from './sound/settings';
import { M } from './strings';
import { type BoardView, MobileUi, type Overlay, type OverStatus } from './ui';
import { MobileView } from './view';
import { parseBirdScale } from './game-backdrop';

// ---------- settings ----------
const url = parseUrl(window.location.search); // flags and ?mode= only: ranked rules never take URL tuning
const STORE = 'joudbird.mobile';
const store = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(`${STORE}.${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      window.localStorage.setItem(`${STORE}.${key}`, value);
    } catch {
      // storage blocked: settings just won't persist
    }
  },
};
const bestKey = (m: Mode) => `${RULESET.id}.best.${m}`;
const loadBest = (m: Mode) => {
  const n = Number(store.get(bestKey(m)));
  return Number.isInteger(n) && n > 0 ? n : 0;
};

const savedMode = store.get('mode');
let mode: Mode = url.applied.includes('mode') ? url.mode : isMode(savedMode) ? savedMode : url.mode;
let practice = store.get('practice') === '1';
let spec: MobileRunSpec = getRunSpec(mode, practice);

// ---------- core ----------
const game = new Game(RULESET.modes[mode], {
  ruleset: RULESET,
  mode,
  seed: spec.seed,
  best: loadBest(mode),
});
const bus = new InputBus();
// ?debug=1 only: the game on window.__joudGame, read by screenshot scripts (e.g. wait for a fork).
if (url.flags.debug) (window as unknown as { __joudGame?: Game }).__joudGame = game;
const sound = new SoundEngine(loadSoundSettings(store, url.flags.mute));
// ?debug=1&sounds=1: a panel that plays every sound (lazy, debug only).
if (url.flags.debug && new URLSearchParams(window.location.search).get('sounds') === '1') {
  void import('./sound/sampler').then((m) => m.mountSampler(sound));
}

// ---------- ranked play: server tickets and verified runs (docs/server.md) ----------
// Without VITE_SUPABASE_URL / _PUBLISHABLE_KEY (or without a ticket) every round is practice.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const online = !!(SUPABASE_URL && SUPABASE_KEY);
let netLoading: Promise<Net | null> | null = null;
/** net.ts (and supabase-js) load on first use, never before the first frame. */
function getNet(): Promise<Net | null> {
  if (!online) return Promise.resolve(null);
  netLoading ??= import('./net').then((m) => m.createNet(SUPABASE_URL!, SUPABASE_KEY!)).catch(() => null);
  return netLoading;
}

// ---------- student accounts (phase 3, docs/server.md) ----------
// Guests play without any account and never sign in; their rounds don't count. A student
// signs in with their YU email and a passcode; ranked play needs a complete profile and a name.
/**
 * Sign-up and sign-in open only in builds made with VITE_ACCOUNTS=1, so the live site stays
 * closed until Student Affairs approves. Closed, everyone is a guest and no session is restored.
 */
const accountsOpen = online && import.meta.env.VITE_ACCOUNTS === '1';
/** supabase-js keeps the session under this key: if it's absent, nobody is signed in. */
const SESSION_KEY = 'joudbird.auth';
function sessionStored(): boolean {
  try {
    return window.localStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return false;
  }
}
type Account = { kind: 'guest' } | { kind: 'member'; userId: string; me: Me | null };
let account: Account = { kind: 'guest' };
/** A stored session is being restored: home shows «حسابي» instead of the guest buttons. */
let restoring = accountsOpen && sessionStored();
const isGuest = () => online && account.kind === 'guest' && !restoring;
/** Ranked play can be tried: signed in, and not known to lack a profile or a name. */
const rankable = () => account.kind === 'member' && (account.me === null || canRank(account.me));

const transport: Transport = {
  async issue(m) {
    const n = await getNet();
    if (!n) throw new RetryLater('no server');
    try {
      return await n.issue(m);
    } catch (e) {
      if (e instanceof NeedsProfile) void refreshMe(); // the server says the profile isn't complete
      throw e;
    }
  },
  async submit(r) {
    const n = await getNet();
    if (!n) throw new RetryLater('no server');
    return n.submit(r);
  },
};
const tickets = new Tickets(transport, RULESET.id);
/** Unsent runs are kept per account: a sign-out never drops them, and they go when that student is back. */
const outboxKey = () => (account.kind === 'member' ? `outbox.${account.userId}` : null);
const outbox = new Outbox(transport, {
  get: () => {
    const k = outboxKey();
    return k ? store.get(k) : null;
  },
  set: (v) => {
    const k = outboxKey();
    if (k) store.set(k, v);
  },
});
function prefetch(m: Mode = mode): void {
  if (!practice && rankable()) void tickets.prefetch(m);
}

let overStatus: OverStatus = null;
let overlay: Overlay = null;
/** «العب» was pressed before the profile or name was done: start once they are. */
let pendingStart = false;
/** The profile or name screen was opened from the account screen: go back there after. */
let fromAccount = false;
const boardCache = new Map<Mode, { at: number; view: BoardView }>();
let nameCards: NameChoice[] | null = null;
let profileLists: ProfileLists | null = null;

// The active event's donation rate, for the guest nudge: one public read, no supabase-js.
let eventInfo: EventInfo | null = (() => {
  try {
    const e = JSON.parse(store.get('event') ?? 'null');
    return e && e.impactPerRiyal > 0 ? (e as EventInfo) : null;
  } catch {
    return null;
  }
})();
let eventAsked = false;
function loadEvent(): void {
  if (!accountsOpen || eventAsked) return;
  eventAsked = true;
  void fetch(`${SUPABASE_URL}/rest/v1/events?select=impact_per_riyal,riyal_cap&active=eq.true`, {
    headers: { apikey: SUPABASE_KEY! },
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((rows) => {
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row || !(Number(row.impact_per_riyal) > 0)) return;
      eventInfo = { impactPerRiyal: Number(row.impact_per_riyal), riyalCap: Number(row.riyal_cap) };
      store.set('event', JSON.stringify(eventInfo));
    })
    .catch(() => {
      eventAsked = false; // offline: ask again after the next guest round
    });
}

/** On load (only with a stored session) and when back online: restore, then keep ranked play warm. */
function warmUp(): void {
  if (!accountsOpen) return;
  if (account.kind === 'guest' && !sessionStored()) {
    restoring = false;
    return;
  }
  void getNet().then(async (n) => {
    if (!n) return void (restoring = false);
    if (account.kind === 'guest') {
      const id = await n.restore();
      restoring = false;
      if (!id) return;
      account = { kind: 'member', userId: id, me: null };
    }
    getAccountUi().catch(() => {}); // the account screens, so the service worker has them offline
    await refreshMe();
    void outbox.flush();
    prefetch();
  });
}

/** Ask the server who is signed in. No account behind the session (an old anonymous one): guest. */
async function refreshMe(): Promise<void> {
  const n = await getNet();
  if (!n || account.kind !== 'member') return;
  const id = account.userId;
  try {
    const me = await n.me();
    if (account.kind !== 'member' || account.userId !== id) return;
    if (me) account = { kind: 'member', userId: id, me };
    else await becomeGuest(n);
  } catch {
    // offline: keep what we know and try again when back online
  }
}

async function becomeMember(userId: string): Promise<void> {
  tickets.clear();
  boardCache.clear();
  account = { kind: 'member', userId, me: null };
  await refreshMe();
  void outbox.flush();
  prefetch();
}

/** Sign out on this phone. Tickets belong to the account; its unsent runs stay stored under it. */
async function becomeGuest(n: Net): Promise<void> {
  tickets.clear();
  boardCache.clear();
  account = { kind: 'guest' };
  pendingStart = false;
  await n.signOut();
}

async function openBoard(): Promise<void> {
  overlay = 'board';
  sound.tick();
  const cached = boardCache.get(mode);
  if (cached && performance.now() - cached.at < 60_000) return ui.showBoard(mode, cached.view);
  ui.showBoard(mode, { rows: [], me: null, total: null, offline: !navigator.onLine });
  const n = await getNet();
  if (!n) return;
  const forMode = mode;
  const [rows, me, total] = await Promise.all([
    n.leaderboard(forMode, RULESET.id),
    n.myBest(forMode, RULESET.id),
    n.impactTotal(),
  ]);
  const view: BoardView = { rows, me, total, offline: rows.length === 0 && total === null };
  if (total !== null) boardCache.set(forMode, { at: performance.now(), view });
  if (overlay === 'board' && mode === forMode) ui.showBoard(forMode, view);
}

/** Open an account screen, loading what it shows. */
async function openAccount(screen: AccountScreen): Promise<void> {
  overlay = screen;
  const netReady = getNet(); // sign-up and sign-in: supabase-js loads while the screen does
  let a: AccountUi;
  try {
    a = await getAccountUi();
  } catch {
    if (overlay === screen) overlay = null; // offline, and never loaded before: stay home
    return;
  }
  if (overlay !== screen) return;
  a.reset(screen);
  const me = account.kind === 'member' ? account.me : null;
  if (screen === 'profile' || screen === 'account') {
    a.fillProfile(profileLists, me);
    a.fillAccount(me, profileLists);
    const n = await netReady;
    if (!n) return;
    try {
      profileLists = await n.profileLists();
    } catch {
      if (overlay === 'profile') a.fail('profile', 'offline');
      return;
    }
    if (overlay !== screen) return;
    if (screen === 'profile') a.fillProfile(profileLists, me);
    else a.fillAccount(me, profileLists);
  } else if (screen === 'name') {
    await drawCards(null);
  }
}

/** Three new name cards (after «أسماء أخرى», a taken name, or on opening the screen). */
async function drawCards(reason: 'taken' | null): Promise<void> {
  const a = await getAccountUi();
  const me = account.kind === 'member' ? account.me : null;
  a.fillNames(null, me);
  const n = await getNet();
  try {
    if (!n) throw new RetryLater('no server');
    const lists = await n.nameLists();
    const avoid = new Set([...(nameCards ?? []).map((c) => c.label), ...(me?.name ? [me.name] : [])]);
    nameCards = drawNames(lists, Math.random, 3, avoid);
    if (overlay !== 'name') return;
    a.fillNames(nameCards, me);
    if (reason) a.fail('name', reason);
  } catch {
    if (overlay !== 'name') return;
    a.fillNames([], me);
    a.fail('name', 'offline');
  }
}

/** After sign-in, a saved profile or a claimed name: the next screen, or the round that waited. */
async function nextAfterAccount(): Promise<void> {
  const me = account.kind === 'member' ? account.me : null;
  const step = stepBeforePlay(me);
  if (step !== 'play') return void openAccount(step);
  if (pendingStart) {
    pendingStart = false;
    overlay = null;
    // The first ticket for a just-finished profile: wait a moment so this round can count.
    if (!practice) await Promise.race([tickets.prefetch(mode), new Promise((ok) => setTimeout(ok, 3000))]);
    bus.push(game.state === 'gameOver' ? 'restart' : 'start');
    return;
  }
  if (fromAccount) return void openAccount('account');
  overlay = null;
}

/** Send unsent runs, but never keep a sign-out or a delete waiting more than 5 s on a slow network. */
function flushBriefly(): Promise<unknown> {
  return Promise.race([outbox.flush(), new Promise((ok) => setTimeout(ok, 5000))]);
}

/** The name button's label for a signed-in student. */
function accountLabel(): string | null {
  if (!online || account.kind === 'guest') return restoring ? M.myAccount : null;
  const me = account.me;
  if (!me) return M.myAccount;
  if (!me.profileComplete) return M.completeAccount;
  return me.name ? M.myName(me.name) : M.chooseName;
}

// The account screens (account-ui.ts and its strings) load on first use, like net.ts: a guest
// who only plays never downloads them. These handlers run only from those screens, so
// `accountUi` is always set by the time one runs.
const accountHandlers: AccountHandlers = {
  async onSignUp(email, passcode) {
    accountUi!.message('signup', null);
    accountUi!.busy('signup', true);
    const n = await getNet();
    const r = n ? await n.signUp(email, passcode) : ({ ok: false, reason: 'offline' } as const);
    accountUi!.busy('signup', false);
    if (!r.ok) return accountUi!.fail('signup', r.reason);
    accountUi!.reset('signup');
    fromAccount = false;
    await becomeMember(r.userId);
    await nextAfterAccount();
  },
  async onSignIn(email, passcode) {
    accountUi!.message('signin', null);
    accountUi!.busy('signin', true);
    const n = await getNet();
    const r = n ? await n.signIn(email, passcode) : ({ ok: false, reason: 'offline' } as const);
    accountUi!.busy('signin', false);
    if (!r.ok) return accountUi!.fail('signin', r.reason);
    accountUi!.reset('signin');
    fromAccount = false;
    await becomeMember(r.userId);
    if (account.kind === 'guest') return accountUi!.fail('signin', 'wrongPasscode'); // no student account
    await nextAfterAccount();
  },
  async onSaveProfile(p) {
    const n = await getNet();
    if (!n) return accountUi!.fail('profile', 'offline');
    accountUi!.busy('profile', true);
    const r = await n.saveProfile(p);
    accountUi!.busy('profile', false);
    if (r !== 'ok') return accountUi!.fail('profile', r);
    await refreshMe();
    if (account.kind === 'member' && account.me) account.me = { ...account.me, ...p, profileComplete: true };
    boardCache.clear();
    prefetch();
    await nextAfterAccount();
  },
  async onPickName(c) {
    const n = await getNet();
    if (!n) return accountUi!.fail('name', 'offline');
    if (account.kind !== 'member') return;
    accountUi!.busy('name', true);
    const r = await n.claimName(c);
    accountUi!.busy('name', false);
    if (r.ok) {
      if (account.kind === 'member' && account.me) account.me = { ...account.me, name: r.name };
      nameCards = null;
      boardCache.clear();
      void refreshMe(); // the server's count of renames left
      prefetch();
      return nextAfterAccount();
    }
    if (r.reason === 'taken' || r.reason === 'badName') return drawCards('taken');
    accountUi!.fail('name', r.reason);
  },
  onMoreNames() {
    sound.tick();
    void drawCards(null);
  },
  onChangeName() {
    fromAccount = true;
    void openAccount('name');
  },
  onEditProfile() {
    fromAccount = true;
    void openAccount('profile');
  },
  async onChangePasscode(current, next) {
    const n = await getNet();
    if (!n) return accountUi!.fail('passcode', 'offline');
    accountUi!.busy('passcode', true);
    const r = await n.changePasscode(current, next);
    accountUi!.busy('passcode', false);
    if (r !== 'ok') return accountUi!.fail('passcode', r);
    await openAccount('account');
    accountUi!.passcodeSaved();
  },
  async onSignOut(force) {
    const n = await getNet();
    if (!n) return accountUi!.fail('account', 'offline');
    if (!force) {
      accountUi!.busy('account', true);
      await flushBriefly(); // send what can still be sent first
      accountUi!.busy('account', false);
      if (outbox.size > 0) return accountUi!.warnUnsent(true);
    }
    await becomeGuest(n);
    overlay = null;
  },
  async onDelete(passcode) {
    const n = await getNet();
    if (!n) return accountUi!.fail('delete', 'offline');
    if (account.kind !== 'member') return;
    const key = outboxKey();
    accountUi!.busy('delete', true);
    await flushBriefly(); // its runs still count if they arrive before the account goes
    const r = await n.deleteAccount(passcode);
    accountUi!.busy('delete', false);
    if (r !== 'ok') return accountUi!.fail('delete', r);
    if (key) store.set(key, '[]'); // the account is gone: its runs can't be sent any more
    tickets.clear();
    boardCache.clear();
    account = { kind: 'guest' };
    overlay = null;
  },
  onOpen(screen) {
    sound.tick();
    void openAccount(screen);
  },
  onBack() {
    sound.tick();
    if (overlay === 'passcode' || overlay === 'delete') return void openAccount('account');
    if ((overlay === 'profile' || overlay === 'name') && fromAccount && !pendingStart) return void openAccount('account');
    overlay = null;
    pendingStart = false;
  },
};
let accountUi: AccountUi | null = null;
let accountUiLoading: Promise<AccountUi> | null = null;
function getAccountUi(): Promise<AccountUi> {
  accountUiLoading ??= import('./account-ui')
    .then((m) => (accountUi = new m.AccountUi(accountHandlers)))
    .catch((e) => {
      accountUiLoading = null; // offline before it was cached: try again on the next tap
      throw e;
    });
  return accountUiLoading;
}

// ---------- view ----------
const ui = new MobileUi(
  {
    onMode(m) {
      if (game.state !== 'attract') return;
      mode = m;
      store.set('mode', m);
      game.configure(RULESET.modes[m], m, loadBest(m));
      view.setConfig(game.cfg);
      sound.tick();
      prefetch(m);
    },
    onPractice(on) {
      practice = on;
      store.set('practice', on ? '1' : '0');
      prefetch();
    },
    onPlay() {
      // Ranked play needs a complete profile and a name: ask for them first, then start.
      const step = account.kind === 'member' && !practice ? stepBeforePlay(account.me) : 'play';
      if (step !== 'play') {
        pendingStart = true;
        fromAccount = false;
        void openAccount(step);
        return;
      }
      bus.push('start');
    },
    onPause: () => bus.push('pause'),
    onResume: () => bus.push('pause'),
    onAgain: () => bus.push('restart'),
    onHome() {
      game.toAttract();
      game.best = loadBest(mode);
    },
    onSound(which) {
      sound.set(which, !sound.settings[which]);
      saveSoundSetting(store, which, sound.settings[which]);
      sound.tick();
    },
    onBoard: () => void openBoard(),
    onAccount() {
      sound.tick();
      fromAccount = false;
      const me = account.kind === 'member' ? account.me : null;
      void openAccount(me && !me.profileComplete ? 'profile' : me && !me.name ? 'name' : 'account');
    },
    onSignUp() {
      sound.tick();
      void openAccount('signup');
    },
    onSignIn() {
      sound.tick();
      void openAccount('signin');
    },
    onBack() {
      overlay = null;
      pendingStart = false;
      sound.tick();
    },
  },
  (m) => RULESET.multipliers[m],
);

// ---------- render tier (rendering only; the sim is the same on every phone) ----------
const forcedTier = parseTier(new URLSearchParams(window.location.search).get('tier'));
let tier: Tier =
  forcedTier ??
  chooseTier({
    cores: navigator.hardwareConcurrency || 0,
    memoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 0,
    screenW: window.screen.width,
    screenH: window.screen.height,
    dpr: window.devicePixelRatio || 1,
  });
const startTier = TIER_SETTINGS[tier];
const watchdog = new FrameWatchdog();

const renderer = new WebGLRenderer({
  canvas: ui.canvas,
  antialias: startTier.antialias,
  powerPreference: 'high-performance',
});
// Which bird flies (Amr, 5 Dec 2026): Joud v2 and its clips (joud-v2-bird.ts, its own lazy chunk)
// by default, on every tier, since items attach to v2's sockets. ?model=v1 flies the old joud.glb
// (tier-gated as before) and ?model=placeholder the code-built bird. The core reads ?model= as
// joud (anything but "placeholder"), so the sim and the hitbox are the same for all three.
const modelV2 =
  url.flags.model === 'joud' && new URLSearchParams(window.location.search).get('model') !== 'v1';
const view = new MobileView(game.cfg, {
  // with v2, the code-built placeholder flies until v2 has loaded
  model: !modelV2 && url.flags.model === 'joud' && startTier.birdGlb,
  glbUrl: new URL('../models/joud.glb', window.location.href).href,
  fx: url.flags.fx && startTier.effects,
  scenery: startTier.scenery,
  atlasScale: tier === 'low' ? 0.5 : 1,
  points: RULESET.points,
  // ?debug=1&birdScale= (size tests): the drawn bird only; the hitbox stays the ruleset's.
  birdScale: url.flags.debug ? parseBirdScale(new URLSearchParams(window.location.search).get('birdScale')) : 1,
});

/** Apply a tier's settings (antialias stays as created: a context can't change it). */
function applyTier(t: Tier): void {
  const s = TIER_SETTINGS[t];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, s.pixelRatio));
  view.setEffects(url.flags.fx && s.effects);
  view.setScenery(s.scenery);
  view.setBirdDetail(!modelV2 && url.flags.model === 'joud' && s.birdGlb);
  resize();
}
if (modelV2) {
  void import('./joud-v2-bird')
    .then((m) => m.loadJoudV2(new URL('../models/joud-v2.glb', window.location.href).href, url.flags.fx && startTier.effects))
    .then((bird) => view.useBird(bird))
    .catch((err) => console.error('[joud] model v2 failed, keeping the placeholder:', err));
}
game.beforeStep = () => {
  view.snapshot(game);
  if (autoplay) autopilotTick();
};

function resize(): void {
  const w = ui.frame.clientWidth;
  const h = ui.frame.clientHeight;
  renderer.setSize(w, h, false);
  view.resize(w, h);
}
new ResizeObserver(resize).observe(ui.frame);
applyTier(tier);

// ---------- rounds and seeds ----------
/** True if `cmd` will start a new round from the current state. */
function startsRound(cmd: GameCommand): boolean {
  switch (game.state) {
    case 'attract':
      return cmd === 'flap' || cmd === 'start' || cmd === 'restart';
    case 'gameOver':
      return cmd === 'restart' || ((cmd === 'flap' || cmd === 'start') && game.canRestartWithTrigger);
    case 'paused':
      return cmd === 'restart';
    default:
      return false;
  }
}

let roundPractice = practice;
/** This round is a guest's: nobody signed in, so it is practice and can't count. */
let roundGuest = false;
function handle(cmd: GameCommand): void {
  if (startsRound(cmd)) {
    // One place decides a round's seed: getRunSpec (server-issued in step 2).
    // Ranked rounds use the ticket kept ready for this mode; without one the round is practice.
    roundGuest = isGuest();
    const ranked = !practice && !roundGuest;
    spec = getRunSpec(mode, !ranked, ranked ? tickets.take(mode) : null);
    roundPractice = spec.practice;
    overStatus = null;
    prefetch();
    game.setSeed(spec.seed);
    game.best = roundPractice ? Number.MAX_SAFE_INTEGER : loadBest(mode);
  }
  const before = game.state;
  game.handle(cmd);
  if (before === 'paused' && game.state === 'playing') view.resetInterpolation(game);
}

// ---------- input ----------
let audioUnlocked = false;
function unlockAudio(): void {
  if (audioUnlocked && sound.unlocked) return;
  sound.unlock();
  audioUnlocked = true;
}

/** Typing in a form field: keys and touches belong to the field, not to the game. */
const inField = (t: EventTarget | null) => t instanceof Element && !!t.closest('input, textarea, select, form, details');

ui.frame.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if ((e.target as Element).closest('button, input, label, details')) return;
  if (game.state === 'ready' || game.state === 'playing') {
    e.preventDefault();
    bus.push('flap');
  }
});
// iOS unlocks audio on touchend/click, not on touchstart.
window.addEventListener('pointerup', unlockAudio);
window.addEventListener('click', unlockAudio);
window.addEventListener('keydown', (e) => {
  if (e.repeat || inField(e.target)) return;
  unlockAudio();
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    bus.push(game.state === 'attract' ? 'start' : 'flap');
  } else if (e.code === 'Enter' && (game.state === 'attract' || game.state === 'gameOver')) {
    bus.push(game.state === 'attract' ? 'start' : 'restart');
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    bus.push('pause');
  }
});
// No long-press menu, double-tap zoom, pinch or scroll.
// Fields keep their own menus and selection (paste, autofill); long screens scroll (.scrolls).
for (const type of ['contextmenu', 'dblclick', 'gesturestart', 'selectstart'] as const) {
  window.addEventListener(type, (e) => {
    if (!inField(e.target)) e.preventDefault();
  });
}
document.addEventListener(
  'touchmove',
  (e) => {
    if (!(e.target instanceof Element && e.target.closest('.scrolls'))) e.preventDefault();
  },
  { passive: false },
);

// ---------- debug autoplay (screenshots only) ----------
// ?debug=1&autoplay=1: the core's autopilot flies practice rounds. Never ranked, never
// logged: it forces practice and only exists behind the debug flag.
const autoplay = url.flags.debug && new URLSearchParams(window.location.search).get('autoplay') === '1';
let botWantsFlap: ((g: Game) => boolean) | null = null;
if (autoplay) {
  // Bots play practice, except on a staging build (VITE_STAGING=1) for the E2E test.
  if (import.meta.env.VITE_STAGING !== '1') practice = true;
  void import('../core/bot').then((m) => {
    botWantsFlap = (g) => m.botWantsFlap(g);
  });
}
/** Once per frame: start and restart rounds through the bus, like a player. */
function autopilot(): void {
  if (!botWantsFlap) return;
  if (game.state === 'attract') bus.push('start');
  else if (game.state === 'gameOver' && game.stateTime > 2) bus.push('restart');
  else if (game.state === 'ready') bus.push('flap');
}
/** Once per fixed step (from game.beforeStep), so it flies at any frame rate. */
function autopilotTick(): void {
  if (botWantsFlap && game.state === 'playing' && botWantsFlap(game)) game.handle('flap');
}

// ---------- lifecycle ----------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.suspend();
    sound.suspend();
    return;
  }
  sound.resume();
  if (online && account.kind === 'member') {
    prefetch();
    void outbox.flush();
  }
});
window.addEventListener('online', warmUp);
// Only a phone with a stored session talks to the server on load; a guest's never does.
if (accountsOpen) window.addEventListener('load', warmUp);
window.addEventListener('blur', () => game.suspend());
window.addEventListener('pagehide', () => {
  game.suspend();
  sound.suspend();
});

const landscapeQuery = window.matchMedia('(orientation: landscape)');
const touchQuery = window.matchMedia('(pointer: coarse)');
/** A phone held sideways: show «لف جوالك» and pause. */
function phoneLandscape(): boolean {
  return landscapeQuery.matches && touchQuery.matches && Math.min(window.innerWidth, window.innerHeight) < 600;
}

// ---------- loop ----------
let lastPoints = 0;
let lastFlowers = 0;
let last = performance.now();
let hudTimer = 0;
let frames = 0;
let fps = 0;

function frame(now: number): void {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  const landscape = phoneLandscape();
  if (landscape) game.suspend();

  if (autoplay) autopilot();
  bus.drain(handle);
  game.advance(dt);

  // Frame-time watchdog: one tier down after 3 s averaging over 20 ms. Never up.
  if (game.state === 'playing' && !forcedTier) {
    if (watchdog.frame(dt) && tier !== 'low') {
      tier = lowerTier(tier);
      applyTier(tier);
    }
  } else {
    watchdog.reset();
  }

  for (const e of game.events) {
    switch (e) {
      case 'flap':
        view.bird.onFlap();
        break;
      case 'score': {
        const d = game.obstaclePoints - lastPoints;
        ui.showPop(`+${d}`);
        view.onScore(game, d);
        break;
      }
      case 'flower':
        ui.showPop(`+${game.flowers - lastFlowers} ✿`);
        view.onFlower(game);
        break;
      case 'hit':
        view.bird.onHit();
        break;
      case 'state':
        if (game.state === 'ready') view.resetInterpolation(game);
        if (game.state === 'gameOver' && game.lastRun && game.lastResult) {
          recordRun({ ...spec, practice: roundPractice }, game.lastRun, game.lastResult, url.flags.debug);
          if (roundGuest) loadEvent(); // for the nudge: what this round would have added
          if (!roundPractice && spec.ticketId && spec.ticketExpiresAt) {
            // The server replays the flaps; its verdict is the score that counts.
            const ticketId = spec.ticketId;
            overStatus = 'verifying';
            void outbox
              .add({
                ticketId,
                mode: spec.mode,
                flaps: game.lastRun.flaps,
                endTick: game.lastRun.endTick,
                clientScore: game.lastResult.score,
                expiresAt: spec.ticketExpiresAt,
              })
              .then((v) => {
                if (spec.ticketId !== ticketId) return; // a new round has started
                overStatus = v === 'queued' ? 'queued' : v.valid ? 'verified' : 'rejected';
                if (v !== 'queued') boardCache.delete(spec.mode);
                if (url.flags.debug) console.log('[joud] verdict', v);
              });
          }
          if (!roundPractice && game.newBest) store.set(bestKey(mode), String(game.best));
        }
        break;
    }
  }
  sound.frame(game.events, game.obstaclePoints - lastPoints, game.field.passed);
  sound.percussion(game.state === 'playing', game.score);
  game.events.length = 0;
  lastPoints = game.obstaclePoints;
  lastFlowers = game.flowers;

  view.sync(game, dt, now / 1000);
  view.render(renderer);
  ui.update(game, {
    mode,
    practice: game.state === 'attract' ? practice : roundPractice,
    sound: sound.settings,
    best: loadBestCached(),
    lastPractice: roundPractice,
    multiplier: (m) => RULESET.multipliers[m],
    impact: game.lastResult ? game.lastResult.impact : impactPoints(game.score, mode, RULESET),
    landscape,
    online,
    guest: isGuest(),
    signUpOpen: accountsOpen,
    lastGuest: game.state !== 'attract' && roundGuest,
    offlineRound: game.state !== 'attract' && !!spec.offline,
    status: overStatus,
    overlay,
    accountLabel: accountLabel(),
    nudge:
      roundGuest && accountsOpen && game.lastResult
        ? M.guestWorth(game.lastResult.impact, eventInfo ? riyalText(game.lastResult.impact, eventInfo) : null)
        : null,
  });
  const onAccountScreen = (ACCOUNT_SCREENS as readonly string[]).includes(overlay ?? '');
  accountUi?.show(
    !landscape && onAccountScreen && (game.state === 'attract' || game.state === 'gameOver') ? (overlay as AccountScreen) : null,
  );

  if (url.flags.debug) {
    frames++;
    hudTimer += dt;
    if (hudTimer >= 0.25) {
      fps = Math.round(frames / hudTimer);
      frames = 0;
      hudTimer = 0;
      const info = renderer.info.render;
      ui.debug.hidden = false;
      ui.debug.textContent = [
        `fps ${fps}  calls ${info.calls}  tris ${info.triangles}`,
        `${game.state}  tick ${game.tick}  seed ${game.seed}`,
        `${RULESET.id} ${mode}${roundPractice ? ' practice' : ''}  bird ${view.bird.status}`,
        `tier ${tier}${forcedTier ? ' (?tier)' : ''}  dpr ${renderer.getPixelRatio()}  ${ui.frame.clientWidth}×${ui.frame.clientHeight}`,
      ].join('\n');
    }
  }
  requestAnimationFrame(frame);
}

let bestCache = { mode: '' as string, value: 0, at: 0 };
function loadBestCached(): number {
  const now = performance.now();
  if (bestCache.mode !== mode || now - bestCache.at > 1000) bestCache = { mode, value: loadBest(mode), at: now };
  return bestCache.value;
}

requestAnimationFrame(frame);

// ---------- offline ----------
// After the first load the page works offline: the service worker caches what it served.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(async (reg) => {
        await navigator.serviceWorker.ready;
        // Hand over everything this first load fetched, so it is cached too.
        const urls = performance
          .getEntriesByType('resource')
          .map((r) => r.name)
          .filter((u) => u.startsWith(location.origin));
        (reg.active ?? navigator.serviceWorker.controller)?.postMessage({ type: 'cache', urls: [location.href, ...urls] });
      })
      .catch(() => {
        // no offline support on this browser: the game still works online
      });
  });
}
