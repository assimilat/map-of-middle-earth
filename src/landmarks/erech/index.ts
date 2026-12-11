import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * The Hill and Stone of Erech (full preset, from The Return of the King, "The Passing of the Grey Company",
 * and Appendix A): above the springs of the Morthond in the Blackroot Vale stands the bare Hill of Erech,
 * and on its top the Stone of Erech — "a black stone, round as a great globe, the height of a man, though
 * its half was buried in the ground", brought out of the ruin of Númenor and set there by Isildur. None of
 * the people of the vale dared approach it, nor would they dwell near: their homes keep to the valley
 * below. The Grey Company came to the hill at midnight; Halbarad unfurled the black standard there, and
 * they lay by the Stone with the Shadow Host gathered about them.
 *
 * Local frame: x east, z south (heading 0), km round the display point (the hilltop); local y = 0 is the
 * hilltop. Stamps: the rounded hill (turf, treeless). Kit: the half-buried black globe on a worn bare ring
 * where nothing grows, the Company's small fire and the standard beside it, a hamlet of the vale on the
 * Morthond side well away from the hill. Design scale ×~40 for the stone (one fixed scale).
 */

/** the Stone: radius (km), sunk to its equator */
const STONE_R = 0.09;
const STONE = 0x101113;
const BARE = 0x6b6650;
/** the hamlet of the vale, north-west towards the Morthond (the canon town point; well away from the hill, as the book says) */
const HAMLET: V2 = [-2.1, -1.3];

function cottage(k: ProxyKit, x: number, z: number, yaw: number, w: number): void {
  k.house('plaster', 'slate', w, w * 0.55, 0.042, {
    at: [x, 0, z],
    rot: [0, yaw, 0],
    pitch: 45,
    color: 0xb9ae98,
    roofColor: 0x4c4f52,
    dig: 0.3,
    lod: 0,
    windows: { count: 1, on: 0.7, sides: 1, size: 0.01 },
  });
}

export default defineLandmark({
  id: 'erech',
  placeId: 'erech',
  tier: 'B',
  content: 'v2',
  // the bare Hill of Erech, round and standing out of the vale; a lower shoulder to the east joins it to the rising ground
  stamps: [
    { kind: 'raise', at: [0, 0], radius: 1.4, amount: 1.7, rough: { amp: 0.06, scaleKm: 1.8 }, surface: 'turf' },
    { kind: 'raise', at: [1.5, -0.3], radius: 1.1, amount: 0.5, rough: { amp: 0.05, scaleKm: 1.8 }, surface: 'turf' },
    // the hamlet's ground in the vale, levelled
    { kind: 'flatten', at: [-2.1, -1.3], radius: 0.45, falloff: 0.35, height: 'auto', strength: 1 },
  ],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: [0.3, 0], r: 1.9 }],
  proxy: (k) => {
    // ---- the Stone: a black globe half buried on the crown, on a worn ring of bare earth
    const g = k.ground(0, 0);
    k.mound('foliage', 0.22, 0.006, { at: [0, 0, 0], color: BARE, seg: 14, lod: 1 });
    k.sphere('obsidian', STONE_R, { at: [0, g - 0.004, 0], color: STONE, lod: 1 });

    // ---- the Grey Company by the Stone: a small fire, and Halbarad's black standard on its staff
    const fx = -0.17;
    const fz = 0.1;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box('weathered', 0.016, 0.045, 0.014, { at: [fx + Math.cos(a) * 0.02, 0, fz + Math.sin(a) * 0.02], rot: [0, (a * 180) / Math.PI, 0], seat: 'mean', color: 0x6b665d, lod: 0 });
    }
    k.light([fx, k.ground(fx, fz) + 0.01, fz], { kind: 'fire', color: 0xffa04a, intensity: 1.6, radius: 0.02, flicker: 0.45 });
    const sx = 0.14;
    const sz = 0.12;
    const sy = k.ground(sx, sz);
    k.cylinder('wood', 0.003, 0.004, 0.16, { at: [sx, sy - 0.02, sz], seg: 5, color: 0x3e3326, lod: 0 });
    k.box('iron', 0.05, 0.035, 0.002, { at: [sx + 0.026, sy + 0.095, sz], seat: false, color: 0x121214, lod: 0 });

    // ---- the old way up the hill from the vale (north-west, from the hamlet), worn into the turf
    const way: [number, number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = -1.6 * (1 - t) - 0.34 * t;
      const z = -0.95 * (1 - t) - 0.12 * t + 0.15 * Math.sin(t * 3.1);
      way.push([x, Number.NaN, z]);
    }
    k.stairs('weathered', way, 0.03, { stepKm: 0.06, color: 0x9a907c, lod: 0 });

    // ---- the folk of the vale: a hamlet down by the Morthond, far from the shunned hill
    const [hx, hz] = HAMLET;
    for (const [dx, dz, yaw, w] of [
      [0, 0, 20, 0.09],
      [0.16, 0.1, 105, 0.08],
      [-0.12, 0.17, 80, 0.075],
      [0.08, -0.16, 0, 0.085],
      [-0.2, -0.06, 95, 0.07],
    ] as [number, number, number, number][]) {
      cottage(k, hx + dx, hz + dz, yaw, w);
    }
  },
  annotation: { title: 'Erech', subtitle: 'the Stone of Isildur', blurb: 'A black globe brought out of Númenor, half buried on a bare hill above the springs of the Morthond: the trysting-place of the Dead.' },
  bookmarks: [
    {
      id: 'erech-close',
      distanceKm: 8,
      elevationDeg: 13,
      azimuthDeg: 205,
      fov: 32,
      lift: 0.3,
      tod: 14.5,
      note: 'hero (mid): from the south-south-west over the Blackroot Vale in the afternoon, the bare round hill standing out of the vale with the black globe half buried on its crown, the hamlet keeping its distance below',
    },
  ],
});
