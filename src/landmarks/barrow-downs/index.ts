import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * The Barrow-downs (Tyrn Gorthad; LotR I.7–8, App. A): treeless, rounded grass downs east of the Old
 * Forest, "green mounds, and on some were standing stones, pointing upwards like jagged teeth out of green
 * gums"; the great barrows of the old kings of Cardolan and Arthedain, some ringed by green walls (earth
 * dikes), and on a hilltop the ring of standing stones round a single tall stone where the hobbits slept
 * into the fog. The barrow of the wight has "two huge stones … like the pillars of a headless door" before it.
 *
 * Local frame: x east, z south, km round the display point (the hilltop); heights rel. the ground there.
 * The land rises gently to the north-east and falls away to the south-west. The downs are stamps: a crown
 * dome for the stone ring and three lower rounded downs; turf everywhere, no trees. The barrows (draped
 * mounds), their ring dikes, the standing stones and the stone ring are kit geometry seated on them.
 */

const DEG = Math.PI / 180;
const polar = (c: V2, b: number, r: number): V2 => [c[0] + Math.sin(b * DEG) * r, c[1] - Math.cos(b * DEG) * r];

/** downland turf (a dry, pale green), the dike banks a little darker, the grey sarsen stones */
const TURF = 0x667a40;
const BANK = 0x66763f;
const STONE = 0x9c9e94;
const STONE2 = 0x8a8c82;
/** the natural stone family (weathertop): the 'foliage' preset's blotchy grain painted grey reads as lichened sarsen */
const SARSEN = 'foliage' as const;

/** the hilltop of the stone ring and the great barrows: centre, mound radius / height, dike, stones */
const CROWN: V2 = [0, 0];
const BARROWS: { at: V2; r: number; h: number; dike?: number; stones?: number; door?: number }[] = [
  { at: [-1.35, 0.7], r: 0.4, h: 0.24, dike: 0.58, stones: 9, door: 225 },
  { at: [1.0, 0.95], r: 0.32, h: 0.18 },
  { at: [-0.2, 1.95], r: 0.32, h: 0.18, stones: 7 },
  { at: [1.55, -0.55], r: 0.36, h: 0.21, dike: 0.52, stones: 8 },
  { at: [-1.9, -0.9], r: 0.32, h: 0.18, dike: 0.46 },
  { at: [0.6, -1.65], r: 0.28, h: 0.15, stones: 6 },
  { at: [-2.4, 1.8], r: 0.26, h: 0.13 },
];
/** the lower downs carrying the great barrows (rounded tops), relief rel. the ground at the hilltop */
const DOWNS: { at: V2; r: number; a: number }[] = [
  { at: [-1.35, 0.7], r: 1.3, a: 0.6 },
  { at: [1.55, -0.55], r: 1.3, a: 0.4 },
  { at: [-0.2, 1.95], r: 1.2, a: 0.4 },
  { at: [-1.9, -0.9], r: 1.2, a: 0.45 },
];

/** a standing stone: a rough, tapered four-sided slab, seated, leaning a little */
function stone(k: ProxyKit, x: number, z: number, h: number, w: number, color: number, lod: 0 | 1 = 0): void {
  const a = w / 2;
  const t = a * (0.55 + 0.25 * k.r());
  k.extrude(SARSEN, [
    [-a, -t],
    [a * (0.8 + 0.3 * k.r()), -t * 1.1],
    [a, t],
    [-a * (0.9 + 0.2 * k.r()), t * 0.9],
  ], h, { at: [x, 0, z], rot: [(k.r() - 0.5) * 8, k.r() * 180, (k.r() - 0.5) * 8], taper: 0.25 + 0.2 * k.r(), seat: 'mean', color, grain: 0.7, lod });
}

function buildBarrowDowns(k: ProxyKit): void {
  // ---- the stone ring on the crown: twelve teeth round the single tall stone
  const N = 12;
  for (let i = 0; i < N; i++) {
    if (i === 7) continue; // one fallen: a gap in the ring
    const b = (i / N) * 360 + (k.r() - 0.5) * 8;
    const [x, z] = polar(CROWN, b, 0.4 + (k.r() - 0.5) * 0.03);
    stone(k, x, z, 0.08 + 0.04 * k.r(), 0.05, i % 2 ? STONE : STONE2);
  }
  {
    const [x, z] = polar(CROWN, 7.5 * 30, 0.41);
    k.box(SARSEN, 0.1, 0.022, 0.045, { at: [x, 0, z], rot: [0, 30, 0], seat: 'mean', color: STONE2, lod: 0 });
  }
  stone(k, 0.03, -0.02, 0.2, 0.07, STONE, 1);

  // ---- the great barrows: draped mounds, green ring dikes, a crown of standing stones, a stone door
  for (const br of BARROWS) {
    k.mound('foliage', br.r, br.h, { at: [br.at[0], 0, br.at[1]], color: TURF, seg: 16, lod: 1 });
    if (br.dike) {
      const ring: V2[] = [];
      for (let b = 0; b < 360; b += 20) ring.push(polar(br.at, b, br.dike * (1 + 0.04 * Math.sin(b * 3 * DEG))));
      k.wallPath('foliage', ring, 0.06, 0.055, { closed: true, followGround: true, step: 0.12, batter: 0.8, color: BANK, lod: br.door !== undefined ? 1 : 0 });
    }
    if (br.stones) {
      for (let i = 0; i < br.stones; i++) {
        const b = (i / br.stones) * 360 + 15 + (k.r() - 0.5) * 10;
        const [x, z] = polar(br.at, b, br.r * 1.12);
        stone(k, x, z, 0.06 + 0.03 * k.r(), 0.04, i % 2 ? STONE2 : STONE);
      }
    }
    if (br.door !== undefined) {
      // the two door stones and the lintel slab fallen before them
      for (const s of [-1, 1]) {
        const [x, z] = polar(br.at, br.door + s * 9, br.r * 1.02);
        stone(k, x, z, 0.13, 0.055, STONE, 1);
      }
      const [x, z] = polar(br.at, br.door, br.r * 1.25);
      k.box(SARSEN, 0.11, 0.024, 0.045, { at: [x, 0, z], rot: [0, -br.door, 0], seat: 'mean', color: STONE2, lod: 0 });
    }
  }
  // ---- lone stones on the downs between the barrows
  for (const [x, z] of [
    [-0.6, -1.0],
    [1.35, 0.15],
    [-1.6, 1.15],
    [0.2, 2.2],
  ] as V2[])
    stone(k, x, z, 0.07 + 0.03 * k.r(), 0.045, STONE2);
}

export default defineLandmark({
  id: 'barrow-downs',
  placeId: 'barrow-downs',
  tier: 'B',
  content: 'v2',
  stamps: [
    // the crown of the stone ring: a broad rounded down, its top levelled a little
    { kind: 'raise', at: CROWN, radius: 1.9, amount: 0.75, rough: { amp: 0.06, scaleKm: 1.8 }, surface: 'turf' },
    { kind: 'flatten', at: CROWN, radius: 0.5, falloff: 0.35, height: 0.72, lowerOnly: true, surface: 'turf' },
    // a lower down under each great barrow (the barrow on its rounded top)
    ...DOWNS.map((d) => ({ kind: 'raise' as const, at: d.at, radius: d.r, amount: d.a, surface: 'turf' as const })),
  ],
  lodPx: [40, 12],
  vegetationExclusion: 3,
  proxy: buildBarrowDowns,
  annotation: {
    title: 'Barrow-downs',
    subtitle: 'Tyrn Gorthad',
    blurb: 'Treeless downs of the old kings’ barrows, where the hobbits were taken by the wight.',
  },
  bookmarks: [
    {
      id: 'barrow-downs-close',
      distanceKm: 18,
      elevationDeg: 16,
      azimuthDeg: 205,
      fov: 14,
      lift: 0,
      aimKm: [0, -0.35],
      tod: 16.8,
      note: 'hero (mid, 18 km, long lens): from the south-west, low across the rounded green downs in the late-afternoon sun — the great barrows with their green ring dikes and crowns of standing stones on the saddles, the stone ring and its single tall stone on the crown against the sky',
    },
  ],
});
