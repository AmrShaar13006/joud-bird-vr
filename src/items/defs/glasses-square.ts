import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const glassesSquare: ItemDef = {
  id: 'glasses_square',
  slot: 'eyes',
  nameAr: 'نظارة مربعة',
  storyAr: 'إطار مربع لجود الجاد.',
  colours: [S.brown],
  paintable: 1,
  earn: { kind: 'starter' },
};
