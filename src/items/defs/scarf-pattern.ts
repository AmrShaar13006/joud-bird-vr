import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const scarfPattern: ItemDef = {
  id: 'scarf_pattern',
  slot: 'neck',
  nameAr: 'شال مزخرف',
  storyAr: 'لعبت في 3 أيام مختلفة.',
  colours: [S.darkGreen, S.yellow],
  paintable: 2,
  earn: { kind: 'milestone', rule: { stat: 'playDays', atLeast: 3 } },
};
