import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const jetpack: ItemDef = {
  id: 'jetpack',
  slot: 'back',
  nameAr: 'حقيبة نفّاثة',
  storyAr: 'أخذت الطريق الخطر 10 مرات.',
  colours: [S.brown, S.orange],
  paintable: 2,
  earn: { kind: 'milestone', rule: { stat: 'riskyForks', atLeast: 10 } },
};
