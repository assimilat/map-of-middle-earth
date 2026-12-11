import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2, V3 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { ship } from '../pelargir/ship.ts';

/**
 * Umbar (full preset): the great cape, firth and fortress-haven of the south, made by the Númenóreans, later
 * the hold of the Black Númenóreans and of the Corsairs. Book basis: The Silmarillion, Akallabêth
 * (Ar-Pharazôn lands at Umbar), LotR Appendix A (I.iv: Umbar taken by Gondor and lost again in the
 * Kin-strife; the Corsairs; Thorongil's raid burning the ships in the haven), LotR V.9 (the black ships of
 * the Corsairs). A haven city under the cliffs of the firth's corner: long stone quays at the cliff foot with
 * stairs up the cliff, a mole with a harbour light, the black-sailed ships of the Corsairs at the quays and
 * at anchor; on the cliff-top a city of flat-roofed houses of sun-bleached plaster inside a landward wall, the
 * square citadel with its domed hall; and inland, on a hill raised for it, a white pillar crowned with a
 * shining globe in memory of the Númenórean landing.
 *
 * Local frame: x east, z south (heading 0), km round the display point; `anchor: 'water'` — the display
 * point (places.json offset 1.9 W, 2.8 N of the canon point, into the firth's south-east corner) lies in the
 * water, so local y = 0 is the sea surface. Survey (baked full frame): the east shore runs at x ≈ 0.7 for
 * z −1.8 … 1.0, the south shore at z ≈ 1.7 (x −1 … 0.7), both a ≈ 1.9-unit cliff; the cliff-top rises
 * gently eastward (1.9 … 2.9 within 3 km).
 */

const SAND = [0xd8c7a3, 0xcdb994, 0xe0d1b0, 0xc4ae88, 0xd2be97, 0xbfa682];
const STONE = 0xbca98a;
const BLACK = 0x1a1918;
const LAMP = 0xffb860;
/** the citadel, the pillar's hill */
const CIT: V2 = [2.3, -0.35];
const HILL: V2 = [3.6, 1.6];
/** the landward wall, open ends on the cliff edge (north, south-west) */
const WALL: V2[] = [
  [0.95, -2.0],
  [2.2, -2.35],
  [3.4, -1.6],
  [3.7, 0.2],
  [3.05, 2.6],
  [1.4, 3.0],
  [-0.4, 2.6],
];

function buildUmbar(k: ProxyKit): void {
  const g = (x: number, z: number): number => k.ground(x, z);

  // ---- the quays at the cliff foot along the east shore, the mole off the south shore with its light
  k.extrude(
    'stone',
    [
      [0.5, -1.7],
      [0.78, -1.7],
      [0.8, 1.0],
      [0.52, 1.0],
    ],
    0.11,
    { at: [0, -0.05, 0], color: STONE, grain: 0.5, lod: 1 },
  );
  const mole: V2[] = [
    [-0.3, 1.8],
    [-0.45, 1.1],
    [-0.3, 0.45],
  ];
  k.wallPath('stone', mole, 0.075, 0.08, { at: [0, -0.05, 0], color: STONE, shade: 0.92, lod: 1 });
  const head = mole[mole.length - 1];
  k.tower('stone', 0.04, 0.22, { at: [head[0], 0.02, head[1]], sides: 8, roof: 'dome', roofFam: 'stone', roofColor: 0xd5c4a0, color: 0xcbb898, lod: 1 });
  k.light([head[0], 0.27, head[1]], { kind: 'beacon', gate: 'dusk', color: 0xffb860, intensity: 2.2, radius: 0.03, flicker: 0.25 });
  // stairs from the quay up the cliff (two flights), lamps at their feet
  for (const z of [-1.2, 0.55]) {
    const topY = g(1.15, z - 0.25) + 0.01;
    const path: V3[] = [
      [0.7, 0.07, z],
      [0.92, topY * 0.55, z - 0.12],
      [1.15, topY, z - 0.25],
    ];
    k.stairs('stone', path, 0.05, { stepKm: 0.05, color: 0xc7b597, lod: 0 });
    k.light([0.66, 0.1, z], { kind: 'lamp', color: LAMP, intensity: 1, radius: 0.014 });
  }

  // ---- the Corsairs' black ships: at the quay (sails furled) and at anchor in the firth (sails set)
  for (const [z, bow] of [
    [-1.35, 2],
    [-0.75, 178],
    [-0.15, 4],
    [0.45, 182],
  ] as [number, number][]) {
    ship(k, [0.36, z], bow, { len: 0.4, hull: BLACK, sail: 0x262321, masts: 2, furled: true, hullLod: 0 });
  }
  ship(k, [-0.9, -0.6], 300, { len: 0.42, hull: BLACK, sail: 0x221f1e, masts: 2 });
  ship(k, [-1.6, 0.5], 280, { len: 0.38, hull: BLACK, sail: 0x3a1c18, masts: 1 });
  k.light([-0.9, 0.12, -0.6], { kind: 'lamp', color: LAMP, intensity: 0.8, radius: 0.012 });

  // ---- the landward wall with square towers
  k.wallPath('stone', WALL, 0.08, 0.04, {
    followGround: true,
    step: 0.2,
    color: STONE,
    shadeJitter: 0.06,
    towers: { every: 1.0, r: 0.04, h: 0.13, sides: 4, roof: 'none', color: 0xb19d7e },
    lod: 1,
  });

  // ---- the citadel: a square curtain with corner towers round a domed hall and a tall watch-tower
  const [cx, cz] = CIT;
  const s = 0.3;
  const sq: V2[] = [
    [cx - s, cz - s],
    [cx + s, cz - s],
    [cx + s, cz + s],
    [cx - s, cz + s],
  ];
  k.wallPath('darkStone', sq, 0.1, 0.045, { closed: true, followGround: true, step: 0.15, color: 0x8e7d64, lod: 1 });
  for (const [x, z] of sq) k.tower('darkStone', 0.05, 0.17, { at: [x, 0, z], seat: 'min', sides: 4, roof: 'none', color: 0x857459, lod: 1 });
  k.house('stone', 'stone', 0.22, 0.22, 0.09, { at: [cx, 0, cz + 0.05], roof: 'dome', color: 0xcbb898, roofColor: 0xd9c9a5, dig: 0.3, lod: 1 });
  k.tower('stone', 0.05, 0.36, { at: [cx - 0.15, 0, cz - 0.15], seat: 'min', sides: 8, roof: 'dome', roofFam: 'stone', roofColor: 0xd5c4a0, color: 0xc5b18e, lod: 1 });
  k.light([cx - 0.15, g(cx - 0.15, cz - 0.15) + 0.3, cz - 0.1], { kind: 'window', color: 0xe89a48, intensity: 1.2, radius: 0.016 });
  k.light([cx, g(cx, cz) + 0.05, cz + 0.17], { kind: 'window', color: 0xe89a48, intensity: 1, radius: 0.016 });

  // ---- the city: flat-roofed houses of sun-bleached plaster crowding the cliff-top inside the wall
  const inWall = (x: number, z: number): boolean => {
    const r = [...WALL, [0.85, 0.9] as V2];
    let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, zi] = r[i];
      const [xj, zj] = r[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  k.scatter(
    { polygon: [...WALL, [0.85, 0.9]] },
    95,
    (i, x, z, u) => {
      if (!inWall(x, z) || g(x, z) < 1.4) return;
      const flat = k.r(i) < 0.8;
      k.house('plaster', flat ? 'plaster' : 'roofTile', 0.09 + u * 0.06, 0.07 + k.r(i + 1) * 0.04, 0.035 + k.r(i + 2) * 0.03, {
        at: [x, 0, z],
        rot: [0, (k.r(i + 3) - 0.5) * 20, 0],
        roof: flat ? 'flat' : 'hip',
        pitch: 25,
        color: SAND[i % SAND.length],
        roofColor: flat ? SAND[(i + 2) % SAND.length] : 0x9a6240,
        dig: 0.25,
        lod: 0,
      });
    },
    {
      minSpacing: 0.19,
      avoid: [
        { at: CIT, r: 0.5 },
        { at: HILL, r: 0.7 },
      ],
    },
  );

  // ---- the white pillar on its hill, crowned with a globe that catches the sun and shines at dusk
  const [hx, hz] = HILL;
  const hy = g(hx, hz);
  k.cylinder('stone', 0.05, 0.06, 0.04, { at: [hx, hy - 0.01, hz], seg: 8, color: 0xe6e0d2, lod: 1 });
  k.cylinder('stone', 0.016, 0.022, 0.42, { at: [hx, hy + 0.03, hz], seg: 10, color: 0xf0ece2, lod: 2 });
  k.sphere('gold', 0.03, { at: [hx, hy + 0.47, hz], color: 0xf4ecd0, lod: 1 });
  k.light([hx, hy + 0.47, hz], { kind: 'magic', gate: 'dusk', color: 0xfff1c8, intensity: 2.4, radius: 0.035 });

  // a few palms of the south: tall poplar-like crowns along the cliff-top promenade
  for (let i = 0; i < 8; i++) k.tree('poplar', 1.05 + (i % 2) * 0.12, -1.6 + i * 0.38, { crownKm: 0.025 + 0.01 * k.r(70 + i) });
}

export default defineLandmark({
  id: 'umbar',
  placeId: 'umbar',
  tier: 'B',
  content: 'v2',
  anchor: 'water',
  stamps: [{ kind: 'raise', at: HILL, radius: 0.9, amount: 0.55, rough: { amp: 0.06, scaleKm: 0.8 } }],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: [2.0, 0.3], r: 2.9 }],
  proxy: buildUmbar,
  annotation: {
    title: 'Umbar',
    subtitle: 'haven of the Corsairs',
    blurb: 'The great fortress-haven of the south, built by Númenor, held by the Corsairs; their black ships lie under its cliffs.',
  },
  bookmarks: [
    {
      id: 'umbar-close',
      distanceKm: 12,
      elevationDeg: 13,
      azimuthDeg: 292,
      fov: 30,
      aimKm: [1.8, -0.3],
      lift: 0.3,
      tod: 16,
      note: 'hero (mid): from over the firth to the west-north-west in the afternoon — the black ships under the cliffs at the quays and at anchor, the mole and its light, the flat-roofed city on the cliff-top, the citadel, and the white pillar with its shining globe on the hill beyond',
    },
  ],
});
