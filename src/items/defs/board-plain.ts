import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const boardPlain: ItemDef = {
  id: 'board_plain',
  slot: 'nameboard',
  nameAr: 'إطار بسيط',
  storyAr: 'إطار هادي لاسمك.',
  colours: [S.darkGreen],
  paintable: 1,
  earn: { kind: 'starter' },
};
