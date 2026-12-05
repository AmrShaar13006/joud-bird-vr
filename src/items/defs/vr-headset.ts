import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const vrHeadset: ItemDef = {
  id: 'vr_headset',
  slot: 'head',
  nameAr: 'نظارة الواقع الافتراضي',
  storyAr: 'مرفوعة على الجبين عشان تبان عيون جود.',
  colours: [S.brown, S.blue],
  paintable: 2,
  earn: { kind: 'starter' },
};
