import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const sneakers: ItemDef = {
  id: 'sneakers',
  slot: 'feet',
  nameAr: 'حذاء رياضي',
  storyAr: 'للهبوط الخفيف.',
  colours: [S.cream, S.red],
  paintable: 2,
  earn: { kind: 'starter' },
};
