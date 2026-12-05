import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const backpack: ItemDef = {
  id: 'backpack',
  slot: 'back',
  nameAr: 'شنطة ظهر',
  storyAr: 'جاهز للمحاضرة الجاية.',
  colours: [S.green, S.yellow],
  paintable: 2,
  earn: { kind: 'starter' },
};
