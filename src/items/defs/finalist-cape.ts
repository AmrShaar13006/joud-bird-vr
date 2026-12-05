import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const finalistCape: ItemDef = {
  id: 'finalist_cape',
  slot: 'back',
  nameAr: 'رداء المتأهلين',
  storyAr: 'دخلت أفضل 10 في اللوحة.',
  colours: [S.red],
  paintable: 1,
  earn: { kind: 'milestone', rule: { stat: 'bestRank', atMost: 10 } },
  rare: true,
};
