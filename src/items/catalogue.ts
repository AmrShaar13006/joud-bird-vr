// Every customization item, in editor order. One file per item in defs/ (Amr's plan, 5 Dec 2026):
// adding an item is a new file plus one line here. Ids are stored in birds and in player_items,
// so an id is never renamed or reused.
import { feathersSolid } from './defs/feathers-solid';
import { feathersGradient } from './defs/feathers-gradient';
import { beret } from './defs/beret';
import { headphones } from './defs/headphones';
import { vrHeadset } from './defs/vr-headset';
import { glassesRound } from './defs/glasses-round';
import { glassesSquare } from './defs/glasses-square';
import { scarf } from './defs/scarf';
import { bowTie } from './defs/bow-tie';
import { dscBadge } from './defs/dsc-badge';
import { backpack } from './defs/backpack';
import { sneakers } from './defs/sneakers';
import { trailPetals } from './defs/trail-petals';
import { boardPlain } from './defs/board-plain';
import { boardFlowers } from './defs/board-flowers';
import { collegeBadge } from './defs/college-badge';
import { gradCap } from './defs/grad-cap';
import { interlinkBadge } from './defs/interlink-badge';
import { dscLanyard } from './defs/dsc-lanyard';
import { sportsVisor } from './defs/sports-visor';
import { glassesStar } from './defs/glasses-star';
import { jetpack } from './defs/jetpack';
import { flowerCrown } from './defs/flower-crown';
import { medalBronze } from './defs/medal-bronze';
import { medalSilver } from './defs/medal-silver';
import { medalGold } from './defs/medal-gold';
import { scarfPattern } from './defs/scarf-pattern';
import { finalistCape } from './defs/finalist-cape';
import { crown } from './defs/crown';
import type { ItemDef, Slot } from './types';

export const ITEMS: readonly ItemDef[] = Object.freeze([
  feathersSolid,
  feathersGradient,
  beret,
  headphones,
  vrHeadset,
  glassesRound,
  glassesSquare,
  scarf,
  bowTie,
  dscBadge,
  backpack,
  sneakers,
  trailPetals,
  boardPlain,
  boardFlowers,
  collegeBadge,
  gradCap,
  interlinkBadge,
  dscLanyard,
  sportsVisor,
  glassesStar,
  jetpack,
  flowerCrown,
  medalBronze,
  medalSilver,
  medalGold,
  scarfPattern,
  finalistCape,
  crown,
]);

const BY_ID: ReadonlyMap<string, ItemDef> = new Map(ITEMS.map((i) => [i.id, i]));

export function getItem(id: unknown): ItemDef | undefined {
  return typeof id === 'string' ? BY_ID.get(id) : undefined;
}

export function itemsInSlot(slot: Slot): ItemDef[] {
  return ITEMS.filter((i) => i.slot === slot);
}
