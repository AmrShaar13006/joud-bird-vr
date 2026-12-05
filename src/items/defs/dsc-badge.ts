import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const dscBadge: ItemDef = {
  id: 'dsc_badge',
  slot: 'chest',
  nameAr: 'شارة نادي علوم البيانات',
  storyAr: 'من نادي علوم البيانات في جامعة اليمامة.',
  colours: [S.darkGreen],
  paintable: 0,
  earn: { kind: 'starter' },
};
