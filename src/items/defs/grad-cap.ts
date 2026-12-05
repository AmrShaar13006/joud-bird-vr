import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const gradCap: ItemDef = {
  id: 'grad_cap',
  slot: 'head',
  nameAr: 'قبعة التخرج',
  storyAr: 'مكتوب عليها دفعتك، والشرابة بلون كليتك.',
  colours: [S.brown],
  paintable: 1,
  earn: { kind: 'signedIn' },
};
