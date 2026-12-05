import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const flowerCrown: ItemDef = {
  id: 'flower_crown',
  slot: 'head',
  nameAr: 'تاج الورد',
  storyAr: 'جمعت 100 وردة.',
  colours: [S.rose],
  paintable: 1,
  earn: { kind: 'milestone', rule: { stat: 'flowers', atLeast: 100 } },
};
