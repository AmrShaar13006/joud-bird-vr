import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const medalSilver: ItemDef = {
  id: 'medal_silver',
  slot: 'neck',
  nameAr: 'الميدالية الفضية',
  storyAr: '500 نقطة أثر لجود.',
  colours: [S.cream],
  paintable: 0,
  earn: { kind: 'milestone', rule: { stat: 'impact', atLeast: 500 } },
};
