import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const beret: ItemDef = {
  id: 'beret',
  slot: 'head',
  nameAr: 'بيريه',
  storyAr: 'قبعة فنان صغيرة مايلة على جنب.',
  colours: [S.red],
  paintable: 1,
  earn: { kind: 'starter' },
};
