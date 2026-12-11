import type { ForestDecl, V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * The Elvenking's halls (full preset, from The Hobbit, "Flies and Spiders" and "Barrels out of Bond"): a
 * great cave in the side of a hill at the eastern edge of Mirkwood; the Forest River runs out of the
 * forest's heights and flows before the gates, and a bridge crosses it to them. The gates are great
 * doors of stone in the steep, wooded hillside, torch-lit; within, the cave-palace (unseen).
 *
 * Local frame: x east, z south (heading 0), km round the display point (the river bank before the gate,
 * moved 1.6 km north off the river); local y = 0 is the ground there. Stamps: the hill (three rough domes)
 * north of the river; kit: the rock face round the gate, the doors and the arched causeway-bridge over the
 * river. The hill's woods are a landmark forest (dark oaks and beeches of Mirkwood), cleared at the gate.
 */

const ROCK = 0x5d5b55;
const DOOR = 0x8a867c;
/** the gate: centre of the opening in the face, the face's line (z) */
const GATE: V2 = [0.05, -0.42];
/** the river: north and south bank lines of the bridge (z) */
const BANK_N = 0.55;
const BANK_S = 3.65;

const WOODS: ForestDecl[] = [
  {
    area: { polygon: [[-3.2, -0.9], [-1.2, -0.45], [-0.45, -0.5], [-0.3, -1.2], [0.4, -1.25], [0.55, -0.5], [1.4, -0.45], [3.4, -0.9], [3.6, -4.8], [-3.4, -4.8]] },
    density: 160,
    species: [
      { kind: 'oak', share: 0.7, crownKm: [0.06, 0.1], colors: [0x2c3a22, 0x33422a, 0x283520] },
      { kind: 'conifer', share: 0.3, crownKm: [0.04, 0.06], heightFactor: [3.4, 4.2], colors: [0x1e281c, 0x243020] },
    ],
    clump: { scaleKm: 0.5, amount: 0.35 },
    edgeKm: 0.2,
    maxSlopeDeg: 75,
  },
];

export default defineLandmark({
  id: 'thranduils-halls',
  placeId: 'thranduils-halls',
  tier: 'B',
  content: 'v2',
  stamps: [
    { kind: 'raise', at: [0.2, -2.3], radius: 2.0, amount: 2.3, rough: { amp: 0.25, scaleKm: 1.8 } },
    { kind: 'raise', at: [-1.6, -2.8], radius: 1.7, amount: 1.5, rough: { amp: 0.2, scaleKm: 1.8 } },
    { kind: 'raise', at: [1.9, -2.9], radius: 1.6, amount: 1.3, rough: { amp: 0.2, scaleKm: 1.8 } },
  ],
  lodPx: [80, 20],
  vegetationExclusion: [
    { at: [0, 0.3], r: 0.6 },
    { at: [0, 2.1], r: 1.7 },
  ],
  forests: WOODS,
  proxy: (k) => {
    // ---- the steep rock face round the gate (looking south), its ends sunk into the hillside
    const face: V2[] = [];
    for (let x = -0.75; x <= 0.851; x += 0.1) face.push([x, GATE[1] - 0.06 * Math.cos(x * 2.2) + 0.04 * Math.sin(x * 7)]);
    k.cliff('foliage', face, face.map(([x]) => 0.34 - 0.12 * Math.abs(x)), { color: ROCK, rough: 0.55, strata: 0.3, depth: 0.3, lod: 1 });

    // ---- the gate: the black opening, two great stone doors standing open, jambs and a lintel
    const [gx, gz] = GATE;
    const gy = k.ground(gx, gz + 0.06);
    k.box('obsidian', 0.15, 0.15, 0.02, { at: [gx, gy - 0.01, gz + 0.01], seat: false, color: 0x060606, lod: 0 });
    for (const s of [-1, 1]) {
      k.box('stone', 0.03, 0.17, 0.035, { at: [gx + s * 0.09, gy - 0.01, gz + 0.025], seat: false, color: DOOR, lod: 0 });
      // the door leaf swung outwards
      k.box('stone', 0.075, 0.14, 0.012, { at: [gx + s * 0.1, gy - 0.01, gz + 0.075], rot: [0, s * 62, 0], seat: false, color: 0x7d796f, lod: 0 });
      k.light([gx + s * 0.13, gy + 0.11, gz + 0.06], { kind: 'fire', gate: 'dusk', color: 0xffb055, intensity: 1.6, radius: 0.02, flicker: 0.4 });
    }
    k.box('stone', 0.24, 0.035, 0.04, { at: [gx, gy + 0.155, gz + 0.025], seat: false, color: DOOR, lod: 0 });
    // the paved way from the gate down to the bridge
    k.stairs('stone', [[gx, gy + 0.004, gz + 0.06], [gx, Number.NaN, 0.15], [gx, Number.NaN, BANK_N]], 0.06, { stepKm: 0.06, color: 0x8e8a7f, lod: 0 });

    // ---- the bridge: a long causeway on many low arches over the Forest River to the southern bank
    const ya = k.ground(gx, BANK_N) + 0.03;
    const yb = k.ground(gx + 0.1, BANK_S) + 0.03;
    k.bridge('stone', [gx, ya, BANK_N], [gx + 0.1, yb, BANK_S], { width: 0.06, arches: 14, color: 0x8a867a, lod: 0 });
    for (const t of [0.25, 0.5, 0.75]) {
      k.light([gx + 0.1 * t, ya + (yb - ya) * t + 0.03, BANK_N + (BANK_S - BANK_N) * t], { kind: 'lamp', color: 0xffc98a, intensity: 1, radius: 0.012 });
    }
  },
  annotation: { title: "Thranduil's Halls", subtitle: 'the Elvenking’s gate', blurb: 'The cave-palace of the Wood-elves in a hill at the eastern edge of Mirkwood, the Forest River and its bridge before the doors.' },
  bookmarks: [
    {
      id: 'thranduils-halls-close',
      distanceKm: 9,
      elevationDeg: 12,
      azimuthDeg: 195,
      fov: 34,
      lift: 0.4,
      tod: 15,
      note: 'hero (mid): from across the Forest River in the south in the afternoon, the long bridge leading to the dark gate with its stone doors in the steep wooded hill',
    },
  ],
});
