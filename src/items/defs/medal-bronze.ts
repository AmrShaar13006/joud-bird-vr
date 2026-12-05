import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const medalBronze: ItemDef = {
  id: 'medal_bronze',
  slot: 'neck',
  nameAr: 'الميدالية البرونزية',
  storyAr: '100 نقطة أثر لجود.',
  colours: [S.orange],
  paintable: 0,
  earn: { kind: 'milestone', rule: { stat: 'impact', atLeast: 100 } },
};
