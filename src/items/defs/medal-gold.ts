import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const medalGold: ItemDef = {
  id: 'medal_gold',
  slot: 'neck',
  nameAr: 'الميدالية الذهبية',
  storyAr: '1000 نقطة أثر لجود.',
  colours: [S.yellow],
  paintable: 0,
  earn: { kind: 'milestone', rule: { stat: 'impact', atLeast: 1000 } },
};
