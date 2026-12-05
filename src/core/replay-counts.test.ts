import { describe, expect, it } from 'vitest';
import { botWantsFlap, DEFAULT_BOT } from './bot';
import type { Mode } from './config';
import { Game } from './game';
import { replay } from './replay';
import { MOBILE1 } from './ruleset';
import type { RunLog } from './run';

/** A bot round at the fixed step, recorded as the phone records it. */
function botRun(mode: Mode, seed: number, risky: boolean): { game: Game; log: RunLog } {
  const game = new Game(MOBILE1.modes[mode], { ruleset: MOBILE1, mode, seed });
  const flaps = [0];
  game.handle('start');
  game.handle('flap');
  while (game.state === 'playing' && game.tick < 6000) {
    game.step(MOBILE1.step);
    if (game.state !== 'playing') break;
    if (botWantsFlap(game, { ...DEFAULT_BOT, lead: 0.03, slack: 0.04, risky })) {
      game.handle('flap');
      flaps.push(game.tick);
    }
  }
  return { game, log: { rulesetId: MOBILE1.id, mode, seed, flaps, endTick: game.tick } };
}

describe('replay counts for earned items', () => {
  it('reports obstacles passed and risky forks as the live round counted them (easy: the bot survives forks there)', () => {
    let risky = 0;
    for (const seed of [11, 22, 33, 44, 55]) {
      const { game, log } = botRun('easy', seed, true);
      const r = replay(log);
      expect(r.valid).toBe(true);
      expect(r.passed).toBe(game.field.passed);
      expect(r.riskyForks).toBe(game.field.forkRisky);
      risky += r.riskyForks ?? 0;
    }
    expect(risky).toBeGreaterThan(0);
  });

  it('counts no risky forks for a bot that always takes the safe side', () => {
    const { log } = botRun('normal', 7, false);
    const r = replay(log);
    expect(r.passed).toBeGreaterThan(0);
    expect(r.riskyForks).toBe(0);
  });

  it('leaves the counts off invalid logs', () => {
    const r = replay({ rulesetId: MOBILE1.id, mode: 'hard', seed: 1, flaps: [], endTick: 5 });
    expect(r.valid).toBe(false);
    expect(r.passed).toBeUndefined();
  });
});
