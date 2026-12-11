import type { ForestDecl, V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * The Goblin-gate (full preset, from The Hobbit, "Over Hill and Under Hill" and "Out of the Frying-Pan into
 * the Fire", and The Fellowship of the Ring, "Many Meetings" / "The Ring Goes South"): where the High Pass
 * crosses the Misty Mountains the goblins of Goblin-town keep their gates in the mountainside — the cave by
 * the path (the Front Porch) whose back wall opens on their tunnels, and the great gate on the eastern
 * slopes, guarded by goblins with a door left ajar, out of which the path runs down to the pine-woods where
 * the wargs met. A sheer crag above, a forecourt walled with rough stakes, red torches, the smoke of the
 * goblins' forges seeping from the mountain; below, the dark pine-woods on the falling eastern slopes.
 *
 * Local frame: x east, z south (heading 0), km round the display point (the gate's forecourt on the east
 * face); local y = 0 is the ground there. Stamps: the crag (a massif west of the gate), the forecourt
 * levelled. Kit: great fallen blocks heaped round the gate, the black cave mouth with its crude timber doors, the
 * stake wall, the path down the slope; the pine-woods are a landmark forest.
 */

const ROCK = 0x5e5d5a;
const TIMBER = 0x3b2f24;
/** the gate: the cliff line (x) and the mouth's centre (z) */
const FACE_X = -0.45;
const MOUTH_Z = 0;

const PINES: ForestDecl[] = [
  {
    area: { polygon: [[1.6, 1.0], [3.2, 0.9], [4.8, 1.3], [6.8, 1.6], [7.0, 4.0], [4.6, 4.4], [2.4, 3.6], [1.4, 2.2]] },
    density: 150,
    species: [{ kind: 'conifer', share: 1, crownKm: [0.035, 0.055], heightFactor: [3.4, 4.4], colors: [0x1d271c, 0x223020, 0x1a2219] }],
    clump: { scaleKm: 0.6, amount: 0.4 },
    edgeKm: 0.3,
    // the wargs' glade, a ring of open ground among the trees
    avoid: [{ at: [4.2, 2.6], r: 0.45 }],
  },
];

export default defineLandmark({
  id: 'goblin-gate',
  placeId: 'goblin-gate',
  tier: 'B',
  content: 'v2',
  stamps: [
    {
      kind: 'massif',
      at: [-2.3, 0.1],
      radius: 2.2,
      summit: 3.2,
      base: 0.2,
      exponent: 1.15,
      dome: 0.1,
      flankSlope: 2.6,
      spurs: [
        { azimuthDeg: 20, lengthKm: 3.0, widthKm: 1.0, heightFrac: 0.45, rootFrac: 0.7 },
        { azimuthDeg: 160, lengthKm: 3.0, widthKm: 1.0, heightFrac: 0.45, rootFrac: 0.7 },
        { azimuthDeg: 270, lengthKm: 3.5, widthKm: 1.4, heightFrac: 0.5 },
      ],
      rough: { amp: 0.35, scaleKm: 1.8, ridged: true },
      surface: 'rock',
    },
    { kind: 'flatten', at: [-0.1, MOUTH_Z], radius: 0.35, falloff: 0.35, height: 0, strength: 1 },
  ],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: [0, 0], r: 1.2 }],
  forests: PINES,
  emitters: [{ preset: 'smoke', at: [-1.1, 1.75, 0.35], rate: 0.5, scale: 0.5, color: 0x4a4744 }],
  proxy: (k) => {
    // ---- the crag's foot round the gate: great fallen blocks heaped either side of the mouth and over it
    for (const [dz, dy, r] of [
      [-0.2, 0.02, 0.09],
      [-0.14, 0.12, 0.07],
      [0.15, 0.02, 0.1],
      [0.12, 0.13, 0.075],
      [-0.3, 0.0, 0.07],
      [0.28, 0.0, 0.08],
    ] as [number, number, number][]) {
      const z = MOUTH_Z + dz;
      k.rock('foliage', r, { at: [FACE_X - 0.02, k.ground(FACE_X + 0.04, MOUTH_Z) + dy, z], squash: 1.1, lump: 0.3, detail: 1, color: ROCK, shade: 0.9 + k.r(1) * 0.2, lod: 1 });
    }

    // ---- the cave mouth: a black opening in the face, a rough lintel of fallen rock, two crude timber doors ajar
    const mx = FACE_X + 0.02;
    const gy = k.ground(mx + 0.04, MOUTH_Z);
    k.box('obsidian', 0.02, 0.15, 0.17, { at: [mx, gy - 0.01, MOUTH_Z], seat: false, color: 0x050505, lod: 0 });
    k.rock('foliage', 0.06, { at: [mx + 0.01, gy + 0.17, MOUTH_Z - 0.06], squash: 0.6, detail: 0, color: 0x4e4e4c, lod: 0 });
    k.rock('foliage', 0.055, { at: [mx + 0.01, gy + 0.165, MOUTH_Z + 0.07], squash: 0.6, detail: 0, color: 0x535351, lod: 0 });
    for (const s of [-1, 1]) {
      k.box('wood', 0.012, 0.14, 0.075, { at: [mx + 0.035, gy - 0.01, MOUTH_Z + s * 0.08], rot: [0, s * 50, 0], seat: false, color: TIMBER, lod: 0 });
      k.light([mx + 0.06, gy + 0.11, MOUTH_Z + s * 0.12], { kind: 'fire', color: 0xff6a2a, intensity: 1.6, radius: 0.018, flicker: 0.5 });
    }

    // ---- the forecourt: a wall of rough stakes in an arc before the mouth, open where the path leaves
    const arc: V2[] = [];
    for (let b = -80; b <= 80; b += 10) {
      if (Math.abs(b) < 14) continue;
      const a = (b * Math.PI) / 180;
      arc.push([FACE_X + Math.cos(a) * 0.42, MOUTH_Z + Math.sin(a) * 0.4]);
    }
    const n = arc.length / 2;
    for (const side of [arc.slice(0, n), arc.slice(n)]) {
      k.wallPath('wood', side, 0.035, 0.012, { followGround: true, step: 0.06, color: TIMBER, shadeJitter: 0.15, crenel: { w: 0.008, h: 0.02, gap: 0.01, shape: 'point', lod: 0 }, lod: 0 });
    }
    for (const s of [-1, 1]) k.light([FACE_X + 0.42, k.ground(FACE_X + 0.42, s * 0.07) + 0.05, s * 0.07], { kind: 'fire', color: 0xff6a2a, intensity: 1.3, radius: 0.015, flicker: 0.5 });

    // ---- scree below the crag
    k.scatter(
      { annulus: { at: [FACE_X, MOUTH_Z], r0: 0.2, r1: 0.9, a0: 20, a1: 160 } },
      18,
      (_i, x, z, u) => k.rock('foliage', 0.025 + u * 0.035, { at: [x, k.ground(x, z) + 0.005, z], squash: 0.6, detail: 0, color: 0x6a6965, shade: 0.85 + u * 0.3, lod: 0 }),
      { minSpacing: 0.1, avoid: [{ at: [0.4, 0], r: 0.25 }] },
    );

    // ---- the path: from the gate down the eastern slopes towards the pine-woods
    const path: [number, number, number][] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      path.push([FACE_X + 0.45 + t * 1.8, Number.NaN, MOUTH_Z + 0.25 * Math.sin(t * 7) + t * 0.4]);
    }
    k.stairs('weathered', path, 0.03, { stepKm: 0.06, color: 0x7d776b, lod: 0 });
  },
  annotation: { title: 'Goblin-gate', subtitle: 'the High Pass', blurb: 'The goblins’ gate in the side of the Misty Mountains above the pine-woods, out of which Bilbo, wearing the Ring, slipped past the guards.' },
  bookmarks: [
    {
      id: 'goblin-gate-close',
      distanceKm: 5.5,
      elevationDeg: 20,
      azimuthDeg: 100,
      fov: 34,
      lift: 0.2,
      tod: 9.5,
      note: 'hero (mid): from the east in the morning, the pine-woods on the slopes to the left, the stake-walled forecourt and the black cave mouth with its torches under the sheer crag of the High Pass',
    },
  ],
});
