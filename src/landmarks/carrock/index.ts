import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * The Carrock and Beorn's house (full preset, from The Hobbit, "Queer Lodgings"): in the middle of the
 * Great River a great rock, almost a hill of stone, like a last outpost of the distant mountains; steps
 * cut in its side climb from the water to a flat top with a hearth, and a shallow ford of flat stones
 * runs from its foot to the eastern bank. Some miles east on the grassland stands Beorn's house: a long low
 * hall of logs under a steep thatch with barns and sheds, inside a belt of tremendous oaks and a tall
 * thorn hedge, with gardens of flowers and rows of bell-shaped straw bee-hives.
 *
 * Local frame: x east, z south (heading 0), km round the display point (the rock, in the river); local
 * y = 0 is the river bed there; the Anduin's surface stands W above it (the processed river's level). The
 * rock is a kit loft (terrain inside the river reads as channel bed), its reflection a proxy; no stamps.
 */

const ROCK = 0x5f5e5a;
const ROCK2 = 0x6c6a64;
/** the rock: radius at the waterline, height of the flat top above the water */
const R = 0.5;
const TOP = 0.72;
/** the Anduin's surface above the bed at the origin (rivers.json level − base ground, km) */
const W = 0.3;
/** Beorn's house: the hall's centre on the east bank */
const HALL: V2 = [4.3, -0.4];
const LOGS = 0x5e4a34;
const THATCH = 0x8a7646;

/** the rock's loft: section heights above the water and their radii (× R) */
const YS = [-0.25, 0.05, 0.3, 0.5, 0.64, TOP];
const RS = [1.3, 1.18, 1.02, 0.88, 0.76, 0.68];
/** mean radius (× R) at height y */
function radiusAt(y: number): number {
  for (let i = 0; i + 1 < YS.length; i++) if (y <= YS[i + 1]) return RS[i] + ((RS[i + 1] - RS[i]) * (y - YS[i])) / (YS[i + 1] - YS[i]);
  return RS[RS.length - 1];
}

/** the rock's section at height fraction t: an irregular round, narrowing and turning with height */
function section(t: number): V2[] {
  const out: V2[] = [];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + t * 0.35;
    const lobe = 1 + 0.1 * Math.sin(a * 3 + 1.1) + 0.06 * Math.sin(a * 5 + 2.3 + t * 2) + 0.04 * Math.sin(a * 9 + t * 5);
    out.push([Math.cos(a) * lobe, Math.sin(a) * lobe]);
  }
  return out;
}

export default defineLandmark({
  id: 'carrock',
  placeId: 'carrock',
  tier: 'B',
  content: 'v2',
  reflectors: [{ at: [0, 0], r: R, top: W + TOP }],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: HALL, r: 0.6 }],
  proxy: (k) => {
    // ---- the rock: a lofted, lumpy column from under the water to the flat top, a broken crown, boulders
    // (the 'foliage' family painted grey reads as weathered natural rock; the stone families draw courses)
    k.loft('foliage', YS.map((y, i) => ({ outline: section(i / YS.length), y: y + W, scale: R * RS[i] })), { color: ROCK, grain: 0.95, lod: 2 });
    k.scatter(
      { annulus: { at: [0, 0], r0: R * 1.1, r1: R * 1.5 } },
      14,
      (_i, x, z, u) => k.rock('foliage', 0.03 + u * 0.05, { at: [x, W - 0.03 + u * 0.02, z], squash: 0.5 + u * 0.3, detail: 1, color: ROCK2, shade: 0.8 + u * 0.25, lod: 0 }),
      { minSpacing: 0.07 },
    );
    // the hearth on the flat top: a ring of stones round a fire, a flat seat-stone
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.box('weathered', 0.022, 0.032, 0.016, { at: [0.05 + Math.cos(a) * 0.04, W + TOP - 0.01, -0.04 + Math.sin(a) * 0.04], rot: [0, (a * 180) / Math.PI, 0], seat: false, color: 0x5e5a53, lod: 0 });
    }
    k.light([0.05, W + TOP + 0.02, -0.04], { kind: 'fire', color: 0xffa048, intensity: 2, radius: 0.03, flicker: 0.4 });

    // ---- the steps: cut in the south-east side, climbing round the rock from the ford to the top
    const steps: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const a = (100 + t * 150) * (Math.PI / 180);
      const y = 0.02 + t * (TOP - 0.02);
      const r = R * radiusAt(y) * 1.04;
      steps.push([Math.cos(a) * r, W + y, Math.sin(a) * r]);
    }
    k.stairs('weathered', steps, 0.05, { stepKm: 0.045, color: 0x8d887c, lod: 0 });

    // ---- the ford: flat stones in a line from the rock's foot to the eastern bank
    for (let x = R * 1.15; x < 2.9; x += 0.11) {
      const z = 0.05 + 0.08 * Math.sin(x * 2.1);
      k.box('weathered', 0.05, 0.02, 0.04, { at: [x, W - 0.014, z], rot: [0, k.r(1) * 50, 0], seat: false, color: 0x8a857a, shade: 0.9 + k.r(2) * 0.2, lod: 0 });
    }

    // ---- Beorn's house: the long hall of logs, its barns and sheds round a yard
    const [hx, hz] = HALL;
    k.house('wood', 'thatch', 0.34, 0.12, 0.05, { at: [hx, 0, hz], rot: [0, 8, 0], pitch: 52, color: LOGS, roofColor: THATCH, roofGrain: 0.55, ridge: {}, dig: 0.6, lod: 1, windows: { count: 3, on: 0.67, sides: 2 } });
    for (const [dx, dz, w, d, yaw] of [
      [-0.2, 0.2, 0.16, 0.08, 98],
      [0.21, 0.19, 0.14, 0.08, 82],
      [0.02, 0.27, 0.12, 0.07, 6],
    ] as [number, number, number, number, number][]) {
      k.house('wood', 'thatch', w, d, 0.035, { at: [hx + dx, 0, hz + dz], rot: [0, yaw, 0], pitch: 50, color: 0x6a5539, roofColor: 0x7d6a40, dig: 0.6, lod: 0 });
    }
    // the belt of great oaks, the thorn hedge outside it (open at the gate, west, facing the river)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      if (Math.abs(Math.cos(a) + 1) < 0.08) continue;
      k.tree('oak', hx + Math.cos(a) * 0.4, hz + Math.sin(a) * 0.36, { crownKm: 0.07 + k.r(3) * 0.025 });
    }
    const hedge: V2[] = [];
    for (let b = 200; b <= 520; b += 8) {
      const a = (b * Math.PI) / 180;
      hedge.push([hx + Math.cos(a) * 0.56, hz + Math.sin(a) * 0.5]);
    }
    k.wallPath('foliage', hedge, 0.05, 0.025, { followGround: true, step: 0.08, color: 0x3d4f2a, lod: 0 });
    // gardens of flowers south of the hall, the bee-hives in rows beside them
    k.mound('foliage', 0.12, 0.012, { at: [hx - 0.05, 0, hz + 0.68], color: 0x8c8048, lod: 0 });
    k.mound('foliage', 0.1, 0.012, { at: [hx + 0.2, 0, hz + 0.66], color: 0x86705a, lod: 0 });
    for (let i = 0; i < 10; i++) {
      const x = hx - 0.3 + (i % 5) * 0.045;
      const z = hz + 0.62 + Math.floor(i / 5) * 0.05;
      k.cone('thatch', 0.014, 0.024, { at: [x, 0, z], seg: 6, seat: 'mean', color: 0xc9a85a, lod: 0 });
    }
  },
  annotation: { title: 'The Carrock', subtitle: "and Beorn's house", blurb: 'A great rock in the Anduin with steps to its flat top; across the ford, the hall of Beorn among its oaks and bees.' },
  bookmarks: [
    {
      id: 'carrock-close',
      distanceKm: 8,
      elevationDeg: 16,
      azimuthDeg: 222,
      fov: 34,
      lift: 0.3,
      tod: 15.2,
      note: 'hero (mid): from the south-west down the Anduin in the afternoon, the rock standing in the river with its steps and the ford, Beorn’s oak-ringed hall on the eastern grassland beyond',
    },
  ],
});
