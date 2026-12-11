import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { ship } from './ship.ts';

/**
 * Pelargir upon Anduin (full preset): the old haven of the Ship-kings, built in the Second Age, where the
 * Sirith runs into the Great River above the Ethir. Book basis: Appendix A (I.iv: Pelargir the chief haven
 * of Gondor, rebuilt by Eärnil I; Castamir's Kin-strife; Umbar's corsairs), LotR V.9 ("The Last Debate":
 * the fleet of Umbar at the quays of Pelargir, its black sails, taken by Aragorn and the Dead). A walled
 * river-port of pale stone on the low land between the two rivers: stone quays along the shore, a mole with
 * a harbour light out into the water, the Sirith crossing the town under a bridge, warm-roofed houses of a
 * southern town, a great hall with its tower, and the captured black ships moored at the quays.
 *
 * Local frame: x east, z south (heading 0), km round the display point; `anchor: 'water'` — the display
 * point (places.json offset 1.0 E, 0.4 N, just off the shore) lies on the river's water, so local y = 0 is
 * the water surface. Survey (baked full frame): the north shore runs at z ≈ −0.75 west of the Sirith's
 * mouth (x −1.1 … 0.3) and z ≈ −1.1 east of it; the land behind is low (0.2 … 0.9 above the water) for
 * ≈ 3 km, rising west of x ≈ −3. Kit only, no stamps.
 */

const PALE = [0xd9d1bf, 0xcfc5b0, 0xe0d8c6, 0xc8bda6, 0xd6cbb2];
const ROOF = [0x9a5a3c, 0x8a5038, 0xa86c48, 0x7c4c36, 0x6a5a52];
const WALL = 0xc5bba5;
const QUAY = 0xb4ab98;
const BLACK = 0x1c1b1c;
const LAMP = 0xffc070;

/** the town wall (open: it starts and ends on the shore; it crosses the Sirith in the north as a water-gate) */
const WALL_PATH: V2[] = [
  [-1.25, -0.82],
  [-2.2, -0.78],
  [-3.05, -0.95],
  [-3.25, -2.0],
  [-2.95, -3.15],
  [-1.5, -3.75],
  [0.4, -3.8],
  [2.5, -3.45],
  [3.15, -2.4],
  [3.0, -1.25],
];
/** the Sirith inside the town (x range of its channel) */
const RIVER: [number, number] = [-1.15, 0.35];
/** the river bridge (z) and the hall square (west bank) */
const BRIDGE_Z = -2.25;
const HALL: V2 = [-1.85, -2.3];

/** point in the town polygon (the wall path closed along the shore) */
function inTown(x: number, z: number): boolean {
  const r = WALL_PATH;
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i];
    const [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function buildPelargir(k: ProxyKit): void {
  // ---- quays: long stone platforms just above the water along both shores, a mole with the harbour light
  const quay = (x0: number, x1: number, z0: number, z1: number): void => {
    k.extrude('stone', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.1, { at: [0, -0.05, 0], color: QUAY, grain: 0.5, lod: 1 });
  };
  quay(-3.0, -1.2, -0.88, -0.66);
  quay(0.45, 2.95, -1.2, -0.98);
  // the mole: from the west quay out into the river, bending east to shelter the anchorage
  const mole: V2[] = [
    [-2.3, -0.7],
    [-2.25, 0.2],
    [-1.9, 0.55],
    [-1.35, 0.62],
  ];
  k.wallPath('stone', mole, 0.07, 0.07, { at: [0, -0.04, 0], color: QUAY, shade: 0.95, lod: 1 });
  const head = mole[mole.length - 1];
  k.tower('stone', 0.035, 0.2, { at: [head[0], 0.02, head[1]], sides: 8, roof: 'cone', roofFam: 'slate', roofColor: 0x4c5056, color: 0xd6cdb9, lod: 1 });
  k.light([head[0], 0.23, head[1]], { kind: 'beacon', gate: 'dusk', color: 0xffc46e, intensity: 2.2, radius: 0.03, flicker: 0.2 });

  // ---- the town wall with towers, from the west shore round the town to the east shore
  k.wallPath('stone', WALL_PATH, 0.07, 0.035, {
    followGround: true,
    step: 0.2,
    color: WALL,
    shadeJitter: 0.06,
    towers: { every: 1.1, r: 0.032, h: 0.11, sides: 6, roof: 'cone', roofFam: 'roofTile', roofColor: 0x8a5038, color: 0xbfb49d },
    lod: 1,
  });

  // ---- the Sirith's bridge in the town (five arches) and the river walls
  const ya = k.ground(RIVER[0] - 0.05, BRIDGE_Z) + 0.02;
  const yb = k.ground(RIVER[1] + 0.05, BRIDGE_Z) + 0.02;
  k.bridge('stone', [RIVER[0] - 0.05, ya, BRIDGE_Z], [RIVER[1] + 0.05, yb, BRIDGE_Z], { width: 0.06, arches: 5, color: 0xbdb39e, lod: 0 });

  // ---- the great hall of the haven (the Ship-kings' hall) with its tower, on a square on the west bank
  const [hx, hz] = HALL;
  k.house('stone', 'slate', 0.26, 0.13, 0.08, { at: [hx, 0, hz], rot: [0, 8, 0], roof: 'hip', pitch: 30, color: 0xe2dbca, roofColor: 0x4e555c, lod: 0 });
  k.tower('stone', 0.05, 0.34, { at: [hx + 0.2, 0, hz - 0.05], seat: 'min', sides: 8, taper: 0.12, roof: 'spire', roofFam: 'slate', roofColor: 0x4a5058, color: 0xe4ddcc, lod: 1 });
  k.light([hx, k.ground(hx, hz) + 0.05, hz + 0.075], { kind: 'window', color: 0xe8a452, intensity: 1.2, radius: 0.02 });

  // ---- houses: a dense southern town of pale walls under warm tile, streets running to the quays
  const avoid: { at: V2; r: number }[] = [
    { at: HALL, r: 0.26 },
    { at: [hx + 0.2, hz - 0.05], r: 0.12 },
  ];
  k.scatter(
    { polygon: WALL_PATH },
    110,
    (i, x, z, u) => {
      if (x > RIVER[0] - 0.08 && x < RIVER[1] + 0.08) return;
      if (!inTown(x, z)) return;
      const w = 0.09 + u * 0.07;
      const d = 0.065 + k.r(i) * 0.035;
      const flat = k.r(i + 1) < 0.3;
      k.house('plaster', 'roofTile', w, d, 0.04 + k.r(i + 2) * 0.025, {
        at: [x, 0, z],
        rot: [0, (k.r(i + 3) < 0.5 ? 0 : 90) + (k.r(i + 4) - 0.5) * 16, 0],
        roof: flat ? 'flat' : 'hip',
        pitch: 28,
        color: PALE[i % PALE.length],
        roofColor: ROOF[(i * 3) % ROOF.length],
        dig: 0.25,
        lod: 0,
      });
    },
    { minSpacing: 0.17, avoid },
  );
  // a few lamps along the quays at dusk
  for (const [x, z] of [
    [-2.6, -0.8],
    [-1.6, -0.8],
    [1.0, -1.12],
    [2.4, -1.12],
  ] as V2[]) {
    k.light([x, 0.09, z], { kind: 'lamp', color: LAMP, intensity: 1, radius: 0.014 });
  }

  // ---- the black ships of Umbar, taken by Aragorn, moored along the quays (sails furled), two at anchor
  const moored: [V2, number][] = [
    [[-2.75, -0.45], 95],
    [[-1.75, -0.47], 80],
    [[0.9, -0.78], 92],
    [[1.75, -0.8], 88],
    [[2.6, -0.78], 96],
  ];
  for (const [p, bow] of moored) ship(k, p, bow, { len: 0.36, hull: BLACK, sail: 0x2a2826, masts: 2, furled: true, hullLod: 0 });
  ship(k, [-0.4, 0.55], 230, { len: 0.38, hull: BLACK, sail: 0x262424, masts: 2 });
  ship(k, [0.7, 0.35], 215, { len: 0.34, hull: BLACK, sail: 0x262424, masts: 1 });
  k.light([-0.4, 0.12, 0.55], { kind: 'lamp', color: LAMP, intensity: 0.8, radius: 0.012 });

  // ---- trees in the gardens round the hall and along the river (poplars, stone pines)
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? RIVER[0] - 0.1 : RIVER[1] + 0.1;
    const z = -1.1 - i * 0.26;
    if (Math.abs(z - BRIDGE_Z) < 0.12) continue;
    k.tree(i % 3 === 0 ? 'poplar' : 'oak', side, z, { crownKm: 0.035 + 0.015 * k.r(40 + i) });
  }
}

export default defineLandmark({
  id: 'pelargir',
  placeId: 'pelargir',
  tier: 'B',
  content: 'v2',
  anchor: 'water',
  lodPx: [80, 20],
  vegetationExclusion: [{ at: [0, -2.3], r: 2.9 }],
  proxy: buildPelargir,
  annotation: {
    title: 'Pelargir',
    subtitle: 'upon Anduin',
    blurb: 'The ancient haven of the Ship-kings where the Sirith meets the Great River; here the black fleet of Umbar was taken.',
  },
  bookmarks: [
    {
      id: 'pelargir-close',
      distanceKm: 14,
      elevationDeg: 12,
      azimuthDeg: 200,
      fov: 26,
      lift: 0.3,
      tod: 16.4,
      note: 'hero (mid): from across the Anduin in the south-south-west in the late afternoon — the black ships at the quays and at anchor, the mole and its light, the walled town of pale houses and warm roofs, the hall tower over it, the Sirith bridge',
    },
  ],
});
