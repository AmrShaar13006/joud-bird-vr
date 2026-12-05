import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const scarf: ItemDef = {
  id: 'scarf',
  slot: 'neck',
  nameAr: 'شال',
  storyAr: 'شال دافي بلونين.',
  colours: [S.red, S.yellow],
  paintable: 2,
  earn: { kind: 'starter' },
};
