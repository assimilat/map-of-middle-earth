import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * Mount Gundabad (full preset): the great mountain at the northern end of the Misty Mountains. In The
 * Hobbit ("The Clouds Burst") it is the goblins' capital in the North, from which Bolg's host marched to
 * the Battle of Five Armies; in Appendix A the Dwarves sack the Orc-holds "from Gundabad to the Gladden" in
 * the War of the Dwarves and Orcs; The Peoples of Middle-earth ("Of Dwarves and Men") names it the place
 * where Durin awoke, hallowed to his folk, whose seizure by the Orcs was a root of their hatred. So:
 * a lone snow-capped peak with dwarvish halls in its south face — a squared gate of great hewn jambs and
 * lintel at the head of broad steps, a row of window slits cut in the rock above — taken by the Orcs, who
 * have walled the terrace with stakes, light red fires there and in the windows, and send up the smoke of
 * their forges from vents on the mountain.
 *
 * Local frame: x east, z south (heading 0), km round the display point (the terrace before the gate);
 * local y = 0 is the ground there. Stamps: the mountain (a massif north-west of the gate, its two southern
 * spurs framing the bay of the gate, a snow cap) and the levelled terrace. Kit: the cliff of the gate, the
 * gate, steps, window slits, the stake wall, a road down the foothills.
 */

const ROCK = 0x57585a;
const HEWN = 0x8c8a84;
const TIMBER = 0x3b2f24;
/** the gate: the face line (z) and the gate's centre (x) */
const FACE_Z = -0.3;
const GATE_X = 0;

export default defineLandmark({
  id: 'gundabad',
  placeId: 'gundabad',
  tier: 'B',
  content: 'v2',
  stamps: [
    {
      kind: 'massif',
      at: [-2.2, -5.6],
      radius: 6,
      summit: 12,
      base: 0.6,
      exponent: 1.1,
      dome: 0.6,
      flankSlope: 2.0,
      spurs: [
        { azimuthDeg: 140, lengthKm: 6.2, widthKm: 1.6, heightFrac: 0.36, rootFrac: 0.7 },
        { azimuthDeg: 205, lengthKm: 6.4, widthKm: 1.7, heightFrac: 0.38, rootFrac: 0.7 },
        { azimuthDeg: 300, lengthKm: 7, widthKm: 2.2, heightFrac: 0.5 },
        { azimuthDeg: 40, lengthKm: 6.5, widthKm: 2, heightFrac: 0.45 },
      ],
      rough: { amp: 0.35, scaleKm: 2.4, ridged: true },
      surface: 'rock',
      snowCap: 0.6,
    },
    { kind: 'flatten', at: [GATE_X, 0.1], radius: 0.4, falloff: 0.4, height: 0, strength: 1 },
  ],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: [0, -0.5], r: 1.6 }],
  emitters: [
    { preset: 'smoke', at: [-0.7, 5.1, -1.6], rate: 0.6, scale: 0.7, color: 0x4a4744 },
    { preset: 'smoke', at: [0.6, 2.95, -1.3], rate: 0.45, scale: 0.55, color: 0x504c48 },
  ],
  proxy: (k) => {
    // ---- the rock face of the gate (looking south), its ends sunk into the spurs
    const face: V2[] = [];
    for (let x = -0.9; x <= 0.901; x += 0.1) face.push([x, FACE_Z - 0.07 * Math.cos(x * 2) + 0.03 * Math.sin(x * 8)]);
    k.cliff('foliage', face, face.map(([x]) => 0.55 - 0.22 * Math.abs(x)), { color: ROCK, rough: 0.5, strata: 0.4, depth: 0.4, lod: 1 });

    // ---- the gate: hewn jambs and a great lintel round a squared black doorway
    const fz = FACE_Z - 0.07 * Math.cos(GATE_X * 2) + 0.02;
    const gy = k.ground(GATE_X, fz + 0.08);
    k.box('obsidian', 0.2, 0.28, 0.02, { at: [GATE_X, gy - 0.01, fz], seat: false, color: 0x050505, lod: 0 });
    for (const s of [-1, 1]) {
      k.box('stone', 0.07, 0.34, 0.06, { at: [GATE_X + s * 0.135, gy - 0.01, fz + 0.02], seat: false, color: HEWN, lod: 0 });
      // the broken stump of a great carved pillar beside the gate
      k.cylinder('stone', 0.03, 0.035, 0.16 + (s > 0 ? 0.05 : 0), { at: [GATE_X + s * 0.25, gy - 0.01, fz + 0.06], seg: 8, color: HEWN, lod: 0 });
    }
    k.box('stone', 0.42, 0.06, 0.07, { at: [GATE_X, gy + 0.32, fz + 0.02], seat: false, color: HEWN, lod: 0 });
    // the window slits of the halls above, a few red with the Orcs' fires at night
    for (let i = 0; i < 6; i++) {
      const x = -0.5 + i * 0.2;
      const z = FACE_Z - 0.07 * Math.cos(x * 2) + 0.03 * Math.sin(x * 8) + 0.01;
      const y = k.ground(x, z + 0.05) + 0.4 - 0.12 * Math.abs(x);
      k.box('obsidian', 0.03, 0.07, 0.02, { at: [x, y, z], seat: false, color: 0x060606, lod: 0 });
      if (i % 2 === 0) k.light([x, y + 0.03, z + 0.02], { kind: 'fire', gate: 'night', color: 0xff5a24, intensity: 1.2, radius: 0.015, flicker: 0.4 });
    }
    // broad steps from the gate down to the terrace
    k.stairs('stone', [[GATE_X, gy + 0.002, fz + 0.03], [GATE_X, Number.NaN, 0.05]], 0.22, { stepKm: 0.05, color: 0x8a867e, lod: 0 });

    // ---- the Orcs' stake wall round the terrace, open where the road leaves (south-east), fires at the gap
    const arc = (b0: number, b1: number): V2[] => {
      const out: V2[] = [];
      for (let b = b0; b <= b1 + 1e-6; b += 10) {
        const a = (b * Math.PI) / 180;
        out.push([GATE_X + Math.sin(a) * 0.4, 0.05 - Math.cos(a) * 0.36]);
      }
      return out;
    };
    for (const [b0, b1] of [
      [90, 125],
      [150, 270],
    ]) {
      k.wallPath('wood', arc(b0, b1), 0.04, 0.014, { followGround: true, step: 0.07, color: TIMBER, shadeJitter: 0.15, crenel: { w: 0.01, h: 0.025, gap: 0.012, shape: 'point', lod: 0 }, lod: 0 });
    }
    for (const b of [125, 150]) {
      const a = (b * Math.PI) / 180;
      const x = GATE_X + Math.sin(a) * 0.4;
      const z = 0.05 - Math.cos(a) * 0.36;
      k.light([x, k.ground(x, z) + 0.05, z], { kind: 'fire', color: 0xff6a2a, intensity: 1.5, radius: 0.018, flicker: 0.5 });
    }

    // ---- the road down the foothills to the south-east
    const road: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      road.push([0.3 + t * 1.6, Number.NaN, 0.16 + t * 1.1 + 0.15 * Math.sin(t * 6)]);
    }
    k.stairs('weathered', road, 0.035, { stepKm: 0.06, color: 0x7d776b, lod: 0 });
  },
  annotation: { title: 'Mount Gundabad', subtitle: 'where Durin awoke', blurb: 'The great northern peak of the Misty Mountains, hallowed to the Dwarves, long the Orcs’ capital in the North.' },
  bookmarks: [
    {
      id: 'gundabad-close',
      distanceKm: 24,
      elevationDeg: 20,
      azimuthDeg: 160,
      fov: 34,
      lift: 5,
      tod: 13.5,
      note: 'hero (mid): from the south-south-east at midday, the snow-capped peak over the bay of its southern spurs, the hewn gate with the stake-walled terrace and the forge smoke',
    },
  ],
});
