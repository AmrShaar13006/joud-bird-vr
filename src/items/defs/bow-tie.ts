import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const bowTie: ItemDef = {
  id: 'bow_tie',
  slot: 'neck',
  nameAr: 'ببيونة',
  storyAr: 'للمناسبات الرسمية.',
  colours: [S.darkGreen],
  paintable: 1,
  earn: { kind: 'starter' },
};
