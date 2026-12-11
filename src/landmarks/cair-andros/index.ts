import type { LocalStamp, V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * Cair Andros (full preset; "ship of long-foam"): the long island in the Anduin north of Osgiliath that
 * guarded Anórien. Unfinished Tales ("Cirion and Eorl", notes) gives its shape: like a great ship, with a
 * high prow pointing north against which the white foam of the river broke on sharp rocks. Appendix A:
 * the Stewards fortified it when Ithilien was abandoned; in The Return of the King it is Gondor's
 * garrison on the river, taken by Mordor and retaken after the Black Gate. Wooded, its walls and keep
 * on the broad deck behind the prow, landings on both shores.
 *
 * Everything on the island stands on the kit deck (y = 0), not on the 0.4 km heightfield.
 *
 * Local frame: heading −7° (local −z faces up-river, north-north-west), km round the display point (the
 * river's centre line, moved onto the Anduin from the canonical point on the east bank). Local y = 0 is
 * the island's deck: flatten stamps raise the channel bed to it inside the hull (they only seat the trees —
 * terrain inside the river mask renders as channel bed); the hull is a kit loft from under the water to
 * the deck, the prow a lofted rock rising high at the north end; the river's surface is WL.
 */

/** deck height above the channel bed (base ground at the origin) and the river's surface above the bed */
const DECK = 0.4;
const RIVER = 0.3;
/** the river's surface in the local frame (y = 0 is the deck) */
const WL = RIVER - DECK;
/** the hull: from the prow tip (−z) to the stern */
const BOW = -1.95;
const STERN = 1.75;
const ROCK = 0x67655f;
const TURF = 0x55693a;
const WALL = 0xa29c8c;

/** half-width of the hull at z: a sharp bow, broad waist, rounded stern */
function half(z: number): number {
  if (z <= BOW || z >= STERN) return 0;
  if (z < 0.4) {
    const t = (z - BOW) / (0.4 - BOW);
    return 0.46 * Math.sin((t * Math.PI) / 2) ** 0.85;
  }
  const t = (z - 0.4) / (STERN - 0.4);
  return 0.46 * Math.sqrt(Math.max(0, 1 - t * t * t));
}

/** the hull outline (counter-clockwise seen from above), n points per side, inflated by `grow` km */
function hull(n: number, grow: number, z0 = BOW, z1 = STERN): V2[] {
  const right: V2[] = [];
  const left: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    const w = half(Math.min(Math.max(z, BOW + 1e-3), STERN - 1e-3)) + grow;
    // a slight asymmetry: the west (Anórien) side fuller
    right.push([w * 0.96, z]);
    left.push([-w * 1.04, z]);
  }
  return [...right, ...left.reverse()].map(([x, z]) => [x, z]);
}

/** the flatten stamps seating the deck (inside the hull, the river bed raised to the deck) */
const STAMPS: LocalStamp[] = [];
for (let z = -1.15; z <= 1.46; z += 0.2) {
  STAMPS.push({ kind: 'flatten', at: [0, z], radius: Math.max(0.12, half(z) - 0.08), falloff: 0.12, height: DECK, strength: 1 });
}

export default defineLandmark({
  id: 'cair-andros',
  placeId: 'cair-andros',
  tier: 'B',
  content: 'v2',
  headingDeg: -7,
  stamps: STAMPS,
  reflectors: [
    { at: [0, -1.55], r: 0.3, top: 0.22 - WL },
    { at: [0, -0.6], r: 0.35, top: 0.25 - WL },
  ],
  lodPx: [80, 20],
  proxy: (k) => {
    // ---- the hull: a loft from under the water to the deck, the banks sloping into the river
    const N = 14;
    k.loft(
      'foliage',
      [
        { outline: hull(N, 0.16), y: WL - 0.12 },
        { outline: hull(N, 0.07), y: WL + 0.02 },
        { outline: hull(N, 0.0), y: 0.006 },
      ],
      { color: TURF, grain: 0.7, lod: 2 },
    );
    // the rocky skirts of the banks at the waterline, pale with the river's foam on the bow
    k.scatter(
      { polygon: hull(N, 0.2, BOW - 0.15, STERN + 0.05) },
      26,
      (_i, x, z, u) => {
        const bow = z < -1.0;
        k.rock('foliage', 0.03 + u * 0.04, { at: [x, WL - 0.01, z], squash: 0.6, detail: 0, color: bow ? 0x8f8d86 : ROCK, shade: 0.85 + u * 0.3, lod: 0 });
      },
      { minSpacing: 0.12, avoid: [hull(N, 0.05)] },
    );

    // ---- the prow: a rock rising high at the north end, sharp ribs to the foam
    const wedge = (y: number, z0: number, z1: number, w: number): { outline: V2[]; y: number } => {
      const pts: V2[] = [];
      const n = 6;
      for (let i = 0; i <= n; i++) pts.push([w * Math.sin((i / n) * Math.PI * 0.5) * 0.95, z0 + ((z1 - z0) * i) / n]);
      for (let i = n; i >= 0; i--) pts.push([-w * Math.sin((i / n) * Math.PI * 0.5) * 1.02, z0 + ((z1 - z0) * i) / n]);
      return { outline: pts, y };
    };
    k.loft('foliage', [wedge(WL - 0.12, BOW - 0.2, -0.9, 0.52), wedge(0.02, BOW - 0.05, -1.0, 0.4), wedge(0.13, BOW + 0.08, -1.2, 0.26), wedge(0.22, BOW + 0.25, -1.5, 0.12)], { color: ROCK, grain: 0.9, lod: 2 });
    // the sharp rocks before the bow
    for (const [x, z, r] of [
      [0.05, -2.2, 0.06],
      [-0.12, -2.08, 0.05],
      [0.2, -2.0, 0.045],
      [-0.25, -1.9, 0.04],
    ] as [number, number, number][]) {
      k.rock('foliage', r, { at: [x, WL + 0.005, z], squash: 1.4, lump: 0.35, detail: 1, color: 0x7a7872, lod: 0 });
    }

    // ---- the fortress on the deck behind the prow: a curtain wall with towers round the keep
    // an open ring: from the east post of the south gate up the east side, round the prow end, down the west side
    const fort: V2[] = [[0.1, -0.08]];
    for (let i = 0; i <= 10; i++) {
      const z = -0.12 - (0.93 * i) / 10;
      fort.push([half(z) * 0.93 - 0.06, z]);
    }
    fort.push([0, -1.12]);
    for (let i = 10; i >= 0; i--) {
      const z = -0.12 - (0.93 * i) / 10;
      fort.push([-(half(z) * 0.97 - 0.06), z]);
    }
    fort.push([-0.1, -0.08]);
    k.wallPath('stone', fort, 0.08, 0.035, { batter: 0.15, color: WALL, lod: 1, crenel: { w: 0.014, h: 0.014, gap: 0.016, lod: 0 } });
    // wall towers: at the gate, the waist and the prow end
    for (const i of [0, 4, 8, 11, 14, 18, 22]) {
      const [x, z] = fort[i];
      k.tower('stone', 0.045, 0.12, { at: [x, 0, z], sides: 6, seat: false, roof: 'none', color: 0x9c9686, lod: 0 });
    }
    // the keep and its hall
    k.tower('stone', 0.075, 0.26, { at: [0, 0, -0.62], sides: 8, seat: false, roof: 'crenel', color: 0xb2ac9c, lod: 1, windows: { rows: 2, count: 3, on: 0.67 } });
    k.house('stone', 'slate', 0.2, 0.09, 0.07, { at: [0.02, 0, -0.35], rot: [0, 90, 0], seat: false, pitch: 40, color: 0xaaa494, roofColor: 0x4a4f55, lod: 0, windows: { count: 2, on: 0.5, sides: 2 } });
    for (const [x, z, yaw] of [
      [-0.2, -0.45, 90],
      [0.22, -0.5, 90],
      [-0.18, -0.78, 90],
    ] as [number, number, number][]) {
      k.house('stone', 'slate', 0.12, 0.06, 0.04, { at: [x, 0, z], rot: [0, yaw, 0], seat: false, pitch: 40, color: 0x9f998a, roofColor: 0x50555a, lod: 0 });
    }
    // torches either side of the gate (south)
    for (const s of [-1, 1]) k.light([s * 0.16, 0.07, -0.05], { kind: 'fire', color: 0xffa850, intensity: 1.4, radius: 0.015, flicker: 0.4 });

    // ---- the landings: a stone quay on each shore of the waist, the road between them past the fort gate
    for (const s of [-1, 1]) {
      const x0 = s * (half(0.25) - 0.02);
      k.box('stone', 0.22, -WL + 0.02, 0.05, { at: [x0 + s * 0.09, WL - 0.03, 0.25], seat: false, color: 0x8e897d, lod: 0 });
      k.light([x0 + s * 0.19, 0.03, 0.25], { kind: 'lamp', color: 0xffc98a, intensity: 1, radius: 0.012 });
    }
    for (const s of [-1, 1]) k.stairs('weathered', [[s * (half(0.25) - 0.04), 0.006, 0.25], [s * 0.05, 0.006, 0.1], [0, 0.006, -0.06]], 0.035, { stepKm: 0.1, color: 0x8f877a, lod: 0 });

    // ---- the woods of the stern: oaks and dark pines over the southern half, a few on the fortress' flanks
    k.scatter(
      { polygon: hull(N, -0.1, 0.3, STERN - 0.1) },
      60,
      (i, x, z, u) => {
        if (i % 3 === 0) k.tree('conifer', x, z, { crownKm: 0.035 + u * 0.015, heightKm: 0.14 + u * 0.04, color: 0x22301f });
        else k.tree('oak', x, z, { crownKm: 0.05 + u * 0.025, color: u > 0.5 ? 0x34452a : 0x2d3d25 });
      },
      { minSpacing: 0.09 },
    );
  },
  annotation: { title: 'Cair Andros', subtitle: 'the ship of long-foam', blurb: 'The ship-shaped island in the Anduin, its high prow to the north, fortified by Gondor to guard Anórien.' },
  bookmarks: [
    {
      id: 'cair-andros-close',
      distanceKm: 7,
      elevationDeg: 15,
      azimuthDeg: 20,
      fov: 34,
      lift: 0,
      tod: 9.5,
      note: 'hero (mid): from up-river in the north-north-east in the morning, the high rocky prow breaking the Anduin, the walled keep behind it and the wooded stern of the long island',
    },
  ],
});
