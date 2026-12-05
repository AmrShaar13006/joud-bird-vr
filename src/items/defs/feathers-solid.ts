import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const feathersSolid: ItemDef = {
  id: 'feathers_solid',
  slot: 'feathers',
  nameAr: 'ريش بلون واحد',
  storyAr: 'لون واحد من ألوان جود يغطي الريش.',
  colours: [S.cream],
  paintable: 1,
  earn: { kind: 'starter' },
};
