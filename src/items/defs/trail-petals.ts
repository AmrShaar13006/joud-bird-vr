import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const trailPetals: ItemDef = {
  id: 'trail_petals',
  slot: 'trail',
  nameAr: 'أثر بتلات',
  storyAr: 'بتلات ورد تطير ورا جود.',
  colours: [S.rose],
  paintable: 1,
  earn: { kind: 'starter' },
};
