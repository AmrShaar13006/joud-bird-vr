import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const interlinkBadge: ItemDef = {
  id: 'interlink_badge',
  slot: 'chest',
  nameAr: 'شارة إنترلينك',
  storyAr: 'لطلاب برنامج إنترلينك.',
  colours: [S.blue],
  paintable: 0,
  earn: { kind: 'interlink' },
};
