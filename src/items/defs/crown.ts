import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const crown: ItemDef = {
  id: 'crown',
  slot: 'head',
  nameAr: 'تاج الفائز',
  storyAr: 'للفائز فقط، واحد من واحد.',
  colours: [S.yellow],
  paintable: 0,
  earn: { kind: 'admin' },
  rare: true,
};
