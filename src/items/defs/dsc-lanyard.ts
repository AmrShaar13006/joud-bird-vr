import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const dscLanyard: ItemDef = {
  id: 'dsc_lanyard',
  slot: 'neck',
  nameAr: 'بطاقة النادي',
  storyAr: 'أول جولة محسوبة لك.',
  colours: [S.blue],
  paintable: 1,
  earn: { kind: 'milestone', rule: { stat: 'verifiedRuns', atLeast: 1 } },
};
