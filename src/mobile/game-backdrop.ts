// What the game draws around the lane, in lane units: the sky, the event plaza, the ground and
// the flower strip (addGameBackdrop), and the camera's frame (laneFrame). view.ts builds the
// game with them, and the model viewer (?debug=1&rig=1&model=v2&bg=game) draws Joud in front of
// the same backdrop.
//
// A module of its own, not part of view.ts, because the viewer cannot import from the play/
// entry's chunk (see model-gate.ts): model-gate.ts imports this module and hands it to the viewer.

import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry } from 'three';
import { BRAND, buildFlowerStrip } from '../scene/scenery';
import {
  buildFacade,
  buildPlazaRow,
  FACADE_H,
  FAR_METRE,
  FAR_PARALLAX,
  FAR_TILE_M,
  layerOffset,
  NEAR_METRE,
  NEAR_PARALLAX,
  NEAR_TILE_M,
  skyColors,
} from './backdrop';

/** Ground and flowers visible under the lane. */
const GROUND_MARGIN = 0.22;

/** Lane units of solid butter above the façade's roof line, then of fade to the blue. */
const SKY_BAND = 0.02;
const SKY_BAND_FADE = 0.01;

/**
 * The sky as one mesh: a vertical gradient through `stops` (lane y, bottom to top), each a row
 * of two vertices, so it is one draw call however many stops it has.
 */
function gradientPlane(w: number, stops: { y: number; c: Color }[]): Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  stops.forEach(({ y, c }, i) => {
    pos.push(-w / 2, y, 0, w / 2, y, 0);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i > 0) index.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(index);
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true }));
}

/**
 * The sky's stops for a lane `laneH` tall (backdrop.ts skyColors): the warm bottom tone behind
 * the façade, a thin butter band on its roof line, then blue up to the lane's roof.
 */
function skyStops(laneH: number): { y: number; c: Color }[] {
  const { top, horizon, band, bottom } = skyColors();
  const half = (laneH + 0.02) / 2;
  const roof = -laneH / 2 + FACADE_H * FAR_METRE;
  return [
    { y: -half, c: bottom },
    { y: roof - 0.02, c: bottom },
    { y: roof, c: band },
    { y: roof + SKY_BAND, c: band },
    { y: roof + SKY_BAND + SKY_BAND_FADE, c: horizon },
    { y: half, c: top },
  ];
}

/** The colour around the lane's sky (the scene background). */
export function gameBackground(): Color {
  return new Color(BRAND.sky).lerp(new Color('#ffffff'), 0.55);
}

export interface GameBackdrop {
  facade: Mesh;
  plaza: Mesh;
  strip: Mesh;
}

/**
 * Everything behind the lane, in lane units (the lane is centred on 0, `laneH` tall): the sky,
 * the event plaza's façade and booths, the ground and the flower strip under the lane. Shared
 * with the model viewer (`?debug=1&rig=1&model=v2&bg=game`), which draws Joud in front of it.
 */
export function addGameBackdrop(parent: Object3D, laneH: number, scenery: boolean): GameBackdrop {
  const sky = gradientPlane(8, skyStops(laneH));
  sky.position.z = -2;
  parent.add(sky);

  // The event plaza (src/mobile/backdrop.ts): façade far back, booths and palms nearer.
  const layerMat = new MeshBasicMaterial({ vertexColors: true });
  const facade = new Mesh(buildFacade(), layerMat);
  facade.scale.set(FAR_METRE, FAR_METRE, 1);
  facade.position.set(0, -laneH / 2, -1.9);
  const plaza = new Mesh(buildPlazaRow(), layerMat);
  plaza.scale.set(NEAR_METRE, NEAR_METRE, 1);
  plaza.position.set(0, -laneH / 2, -1.7);
  plaza.visible = scenery;
  parent.add(facade, plaza);

  const ground = new Mesh(new PlaneGeometry(8, 3), new MeshBasicMaterial({ color: BRAND.leafGreen }));
  ground.position.set(0, -laneH / 2 - 1.5, -1.5);
  parent.add(ground);

  // The VR strip is 0.3 tall at its own scale; here it fills the ground margin.
  const strip = new Mesh(buildFlowerStrip(2.4 / 0.45, 0.3), new MeshBasicMaterial({ vertexColors: true }));
  const k = (GROUND_MARGIN * 0.8) / 0.3;
  strip.scale.set(0.45 * k * 0.5, k * 0.5, 0.01);
  strip.position.set(0, -laneH / 2 - GROUND_MARGIN * 0.75, -1);
  strip.visible = scenery;
  parent.add(strip);
  const parts = { facade, plaza, strip };
  scrollBackdrop(parts, 0);
  return parts;
}

/**
 * The façade and the booths for a scroll distance (lane units the obstacles have moved): each
 * layer moves at its own parallax and wraps every tile. 0 is where they stay with effects off.
 */
export function scrollBackdrop(b: GameBackdrop, scroll: number): void {
  b.facade.position.x = layerOffset(scroll, FAR_PARALLAX, FAR_TILE_M * FAR_METRE);
  b.plaza.position.x = layerOffset(scroll, NEAR_PARALLAX, NEAR_TILE_M * NEAR_METRE);
}

/**
 * The game camera's frame for a w × h canvas, in lane units: the lane and the ground under it
 * fit inside (contain), centred on x 0 and on y `cy`.
 */
export function laneFrame(laneW: number, laneH: number, w: number, h: number): { halfW: number; halfH: number; cy: number } {
  const aspect = w / Math.max(1, h);
  const needW = laneW;
  const needH = laneH + GROUND_MARGIN;
  let halfW: number;
  let halfH: number;
  if (aspect > needW / needH) {
    halfH = needH / 2;
    halfW = halfH * aspect;
  } else {
    halfW = needW / 2;
    halfH = halfW / aspect;
  }
  return { halfW, halfH, cy: -GROUND_MARGIN / 2 };
}

/** `?debug=1&birdScale=`: a size between 0.5 and 2 for the drawn bird; anything else is 1. */
export function parseBirdScale(value: string | null): number {
  const n = Number(value);
  if (value === null || value.trim() === '' || !Number.isFinite(n) || n <= 0) return 1;
  return Math.max(0.5, Math.min(2, n));
}
