import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const sportsVisor: ItemDef = {
  id: 'sports_visor',
  slot: 'eyes',
  nameAr: 'نظارة رياضية',
  storyAr: 'عديت 20 عقبة في جولة صعبة وحدة.',
  colours: [S.red],
  paintable: 1,
  earn: { kind: 'milestone', rule: { stat: 'hardBestPassed', atLeast: 20 } },
};
