import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const glassesStar: ItemDef = {
  id: 'glasses_star',
  slot: 'eyes',
  nameAr: 'نظارة النجمة',
  storyAr: 'وصلت لأضيق فتحة في الصعب: 30 عقبة في جولة وحدة.',
  colours: [S.yellow],
  paintable: 1,
  earn: { kind: 'milestone', rule: { stat: 'hardBestPassed', atLeast: 30 } },
  rare: true,
};
