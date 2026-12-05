import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const headphones: ItemDef = {
  id: 'headphones',
  slot: 'head',
  nameAr: 'سماعات',
  storyAr: 'لأن جود يحب الإيقاع.',
  colours: [S.darkGreen, S.yellow],
  paintable: 2,
  earn: { kind: 'starter' },
};
