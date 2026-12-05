import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const boardFlowers: ItemDef = {
  id: 'board_flowers',
  slot: 'nameboard',
  nameAr: 'إطار الورد',
  storyAr: 'ورد حول اسمك.',
  colours: [S.yellow, S.red],
  paintable: 2,
  earn: { kind: 'starter' },
};
