import type { ItemDef } from '../types';
import { SWATCH as S } from '../palette';

export const feathersGradient: ItemDef = {
  id: 'feathers_gradient',
  slot: 'feathers',
  nameAr: 'ريش متدرّج',
  storyAr: 'لونين يذوبون في بعض من الراس للذيل.',
  colours: [S.yellow, S.orange],
  paintable: 2,
  earn: { kind: 'starter' },
};
