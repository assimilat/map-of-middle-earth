import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2, V3 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { faceRot, OCHRE, planeRot, TURF, WARM } from '../hobbiton/parts.ts';

/**
 * Brandy Hall in Buckland (LotR Prologue and I.5): the Oldbucks "dug Brandy Hall … in the high bank" of
 * Buck Hill on the east side of the Brandywine; "it had three large front-doors, many side-doors, and about
 * a hundred windows", and grew till it occupied the whole low hill. Below and round it the village of
 * Bucklebury; east of the land the High Hay, the great hedge planted against the Old Forest.
 *
 * Local frame: x east, z south, km round the display point (the brow of the bank); the river runs to the
 * north-west, the land falls to it across the bank. Buck Hill is a raise stamp behind the brow. The Hall is
 * a long front following a contour of the west face of the hill: plastered panels set into the turf, three
 * rows of round windows, three round green doors on a terrace with a stair, brick chimneys in the turf above;
 * cottages of Bucklebury on the gentler ground to the south and east, the High Hay as a hedge on the east.
 */

const DEG = Math.PI / 180;
/** Buck Hill's top (local) and the contour of the Hall's front (local height rel. the origin's ground) */
const HILL: V2 = [0.55, 0.15];
const FRONT_Y = -0.3;
/** the front's bearings round the hill (rising, compass) and its panels */
const B0 = 268;
const B1 = 346;
const PANELS = 7;
/** front height, the window rows (height above the foot), the doors on these panels */
const FH = 0.11;
const ROWS = [0.03, 0.058, 0.086];
const DOOR_PANELS = [1, 3, 5];
const PLASTER = 0xb8aa86;
const PLASTER2 = 0xa8987a;
const GLASS = 0x2e2a24;
const DOOR = 0x2f5a3a;
const RING = 0x4a3a28;
const HEDGE = 0x3e5c28;
const polar = (b: number, r: number): V2 => [HILL[0] + Math.sin(b * DEG) * r, HILL[1] - Math.cos(b * DEG) * r];

function buildBrandyHall(k: ProxyKit): void {
  /** the radius along bearing b where the ground falls to level y */
  const levelR = (y: number, b: number): number => {
    let r = 0.2;
    while (r < 2.5 && k.ground(...polar(b, r)) > y) r += 0.005;
    return r;
  };
  const pts: V2[] = [];
  for (let i = 0; i <= PANELS; i++) {
    const b = B0 + ((B1 - B0) * i) / PANELS;
    pts.push(polar(b, levelR(FRONT_Y, b)));
  }
  let lights = 0;
  for (let i = 0; i < PANELS; i++) {
    const a = pts[i];
    const c = pts[i + 1];
    const w = Math.hypot(c[0] - a[0], c[1] - a[1]) + 0.01;
    const m: V2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    // outward normal (left of the walking direction a → c: the bearings rise clockwise round the hill)
    const tx = (c[0] - a[0]) / w;
    const tz = (c[1] - a[1]) / w;
    const n: V2 = [tz, -tx];
    const yaw = Math.atan2(n[0], n[1]) / DEG;
    const y0 = FRONT_Y - 0.012;
    const rect: V2[] = [
      [-w / 2, 0.03],
      [w / 2, 0.03],
      [w / 2, -FH],
      [-w / 2, -FH],
    ];
    // the plastered front: a block set into the hill (its top runs back under the rising turf), a turf
    // brow along its top edge
    k.extrude('plaster', rect, 0.12, { at: [m[0] - n[0] * 0.117, y0, m[1] - n[1] * 0.117], rot: planeRot(yaw), color: i % 2 ? PLASTER : PLASTER2, grain: 0.5, lod: 1 });
    k.box('foliage', w + 0.008, 0.012, 0.03, { at: [m[0] - n[0] * 0.006, y0 + FH - 0.004, m[1] - n[1] * 0.006], rot: [0, yaw, 0], color: TURF, grain: 0.4, lod: 0 });
    // the terrace before the front: a gravel walk on a low bank
    const ter: V2[] = [a, c, [c[0] + n[0] * 0.035, c[1] + n[1] * 0.035], [a[0] + n[0] * 0.035, a[1] + n[1] * 0.035]];
    const top = FRONT_Y - 0.012 - Math.max(...ter.map(([x, z]) => k.ground(x, z)));
    k.extrude('foliage', ter, 0.004, { followGround: true, at: [0, top, 0], color: TURF, grain: 0.4, lod: 0 });
    const door = DOOR_PANELS.includes(i);
    // round windows in rows (the doors take the lower row's middle)
    const cols = Math.max(2, Math.floor(w / 0.04));
    for (const [row, v] of ROWS.entries()) {
      for (let j = 0; j < cols; j++) {
        const u = -w / 2 + (w * (j + 0.5)) / cols;
        if (door && row === 0 && Math.abs(u) < 0.04) continue;
        const at: V3 = [m[0] + tx * u + n[0] * 0.009, y0 + v + 0.012, m[1] + tz * u + n[1] * 0.009];
        // dark glass by day; one window in three lit (warm glow at dusk and night)
        const glow = k.r() < 0.3;
        if (glow) k.cylinder('emissive', 0.0105, 0.0105, 0.004, { at, rot: faceRot(yaw), seg: 6, color: WARM, glow: { strength: 2.2, gate: 'dusk', flicker: 0.02 }, lod: 0 });
        else k.cylinder('wood', 0.0105, 0.0105, 0.004, { at, rot: faceRot(yaw), seg: 6, color: GLASS, lod: 0 });
        if (glow && row === 1 && lights < 3 && i % 2 === 0) {
          k.light([at[0] + n[0] * 0.005, at[1], at[2] + n[1] * 0.005], { kind: 'window', color: WARM, intensity: 1.1, radius: 0.014 });
          lights++;
        }
      }
    }
    if (door) {
      // a great round door in a dark timber ring, a lamp beside it, a short stair down from the terrace
      const at: V3 = [m[0] + n[0] * 0.012, y0 + 0.012 + 0.034, m[1] + n[1] * 0.012];
      k.cylinder('wood', 0.034, 0.034, 0.004, { at: [at[0] - n[0] * 0.002, at[1], at[2] - n[1] * 0.002], rot: faceRot(yaw), seg: 12, color: RING, lod: 0 });
      k.cylinder('wood', 0.028, 0.028, 0.005, { at, rot: faceRot(yaw), seg: 12, color: DOOR, lod: 0 });
      k.light([at[0] + tx * 0.04 + n[0] * 0.01, at[1] + 0.02, at[2] + tz * 0.04 + n[1] * 0.01], { kind: 'lamp', color: WARM, intensity: 1.4, radius: 0.016 });
    }
    // brick chimneys poking out of the turf above the front
    if (i % 2 === 0) {
      const [cx, cz] = [m[0] - n[0] * (0.09 + 0.03 * k.r()), m[1] - n[1] * (0.09 + 0.03 * k.r())];
      const cy = Math.max(k.ground(cx, cz), y0 + FH) - 0.015;
      k.box('plaster', 0.022, 0.05, 0.022, { at: [cx, cy, cz], rot: [0, yaw, 0], color: 0x6e4e3e, grain: 0.5, lod: 0 });
      k.box('weathered', 0.03, 0.006, 0.03, { at: [cx, cy + 0.05, cz], rot: [0, yaw, 0], color: 0x5c5650, lod: 0 });
    }
  }

  // ---- Bucklebury: cottages on the gentler ground south and east of the Hall
  let lit = 0;
  k.scatter(
    { polygon: [[-0.4, 0.55], [0.6, 0.85], [1.3, 0.6], [1.35, 1.5], [0.2, 1.6], [-0.6, 1.2]] },
    9,
    (i, x, z) => {
      const yaw = 200 + (k.r() - 0.5) * 70;
      k.house('plaster', 'thatch', 0.1 + 0.03 * k.r(), 0.065, 0.04, {
        at: [x, 0, z],
        rot: [0, yaw, 0],
        pitch: 52,
        color: OCHRE[i % OCHRE.length],
        roofColor: [0x8a7650, 0x7c6a48, 0x93805a][i % 3],
        dig: 0.35,
        bank: { color: 0x5e7a34 },
        chimney: i % 3 === 0,
        windows: lit++ < 3 ? { count: 1, on: 1, sides: 1, color: WARM } : undefined,
        lod: 0,
      });
    },
    { minSpacing: 0.22 },
  );
  for (const [x, z] of [[0.95, 0.15], [0.2, 0.55], [1.5, 1.05], [-0.25, 1.75], [0.8, 1.9], [1.1, -0.6], [0.4, -0.75]] as V2[]) k.tree('oak', x, z, { crownKm: 0.05 + 0.03 * k.r() });

  // ---- the High Hay: the great hedge along the east of Buckland
  const hay: V2[] = [];
  for (let z = -1.9; z <= 1.9 + 1e-6; z += 0.3) hay.push([1.85 + 0.08 * Math.sin(z * 2.1) + 0.04 * Math.sin(z * 5.3), z]);
  k.wallPath('foliage', hay, 0.06, 0.05, { followGround: true, step: 0.1, batter: 0.45, shadeJitter: 0.15, color: HEDGE, lod: 1 });
}

export default defineLandmark({
  id: 'brandy-hall',
  placeId: 'brandy-hall',
  tier: 'B',
  content: 'v2',
  stamps: [
    // Buck Hill: a low rounded hill behind the high bank (the river side falls away to the north-west)
    { kind: 'raise', at: HILL, radius: 1.7, amount: 0.45, rough: { amp: 0.04, scaleKm: 1.6 }, surface: 'turf' },
  ],
  lodPx: [60, 16],
  vegetationExclusion: [
    { at: HILL, r: 1.3 },
    { at: [0.4, 1.1], r: 0.9 },
  ],
  proxy: buildBrandyHall,
  annotation: {
    title: 'Brandy Hall',
    subtitle: 'Buckland',
    blurb: 'The great smial of the Brandybucks, bored into Buck Hill above the Brandywine.',
  },
  bookmarks: [
    {
      id: 'brandy-hall-close',
      distanceKm: 14,
      elevationDeg: 5,
      azimuthDeg: 290,
      fov: 4.6,
      lift: 0.05,
      aimKm: [-0.15, 0.2],
      tod: 15.6,
      note: 'hero (close, 14 km, long lens): from across the Brandywine to the west-north-west in the late-afternoon sun — the long plastered front of the Hall set into the turf of Buck Hill, its rows of round windows and three round green doors on the terrace, chimneys in the turf above, Bucklebury’s cottages to the right, the High Hay dark on the skyline',
    },
  ],
});
