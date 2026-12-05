// Entry of the items bundle (`npm run build:items` → supabase/functions/_shared/joud-items.js),
// and the one import the phone uses.
export { getItem, ITEMS, itemsInSlot } from './catalogue';
export { COLLEGE_SWATCH, isSwatch, PALETTE, SWATCH } from './palette';
export {
  type BirdCheck,
  type BirdError,
  canWear,
  capLabel,
  DEFAULT_EYES,
  defaultBird,
  earnedBy,
  GUEST,
  itemColours,
  meetsRule,
  randomBird,
  validateBird,
} from './rules';
export { type Bird, type Earn, type ItemDef, type MilestoneRule, type PlayerStats, type Slot, SLOTS, type Wearer } from './types';
