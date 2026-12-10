import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { ForestDecl, V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * Dunharrow (full preset, from The Return of the King, "The Muster of Rohan" and "The Passing of the Grey
 * Company"): at the head of Harrowdale above the Snowbourn, a road climbs the steep west face of the dale
 * in zig-zags from Underharrow; at every turn sits a Púkel-man — a huge-limbed squat figure carved of the
 * living stone, cross-legged, stumpy arms folded on a fat belly, features worn away. At the top lies the
 * Firienfeld, a green upland meadow on the mountain's shoulder; across it a double line of unshaped
 * standing stones leads east into the Dimholt, a wood of black trees, to a single tall stone and the Dark
 * Door in the sheer wall of the Dwimorberg, the Haunted Mountain, that towers behind. The Rohirrim's camp
 * (tents and booths in rows beside the stones, the King's pavilion, cooking fires) fills the meadow.
 *
 * Local frame: x east, z south (heading 0), km round the display point (the middle of the Firienfeld);
 * local y = 0 is the meadow. Stamps: the Dwimorberg massif east, the meadow levelled, the dale floor below
 * the west face cut down (lowerOnly). Design scale ×~20 for the figures and stones (one fixed scale).
 */

const STONE = 0x8b857a;
const PUKEL = 0x7c776d;
const ROAD = 0xa59d8a;
const CANVAS = [0xd8cfb8, 0xcfc4a6, 0xc9bda0];

/** the road climbs the west face in LEGS legs between the turn lines z = ±ZT, each leg rising evenly */
const LEGS = 7;
const ZT = 0.55;
/** the avenue of stones: from the rim to the Dimholt, the half spacing of the two lines */
const AVENUE: [number, number] = [-1.3, 0.62];
const LANE = 0.1;
/** the Dark Door at the foot of the Dwimorberg's wall */
const DOOR_X = 1.1;

/** the zig-zag's turn points: on alternate turn lines, where the face reaches each leg's even share of the climb */
function turns(k: ProxyKit): V2[] {
  const y0 = k.ground(-3.1, ZT);
  const y1 = -0.03;
  return Array.from({ length: LEGS + 1 }, (_, i): V2 => {
    const z = i % 2 ? -ZT : ZT;
    const y = y0 + ((y1 - y0) * i) / LEGS;
    let x = -3.6;
    while (x < -1.2 && k.ground(x, z) < y) x += 0.01;
    return [x, z];
  });
}

/** a Púkel-man: seated, cross-legged, arms folded on the belly, a worn round head; faces `yaw` */
function pukel(k: ProxyKit, x: number, z: number, yaw: number, s: number): void {
  const g = k.ground(x, z);
  const col = { color: PUKEL, shade: 0.9 + k.r(1) * 0.2, lod: 0 as const };
  // crossed legs: a broad low block, the haunches
  k.box('weathered', 0.075 * s, 0.022 * s, 0.05 * s, { at: [x, g - 0.012, z], rot: [0, yaw, 0], seat: false, ...col });
  // the fat body, wider at the belly
  k.cylinder('weathered', 0.022 * s, 0.032 * s, 0.05 * s, { at: [x, g + 0.008 * s, z], seg: 6, ...col });
  // the folded arms across the belly (a bar in front of the body)
  const fx = -Math.sin((yaw * Math.PI) / 180) * 0.026 * s;
  const fz = -Math.cos((yaw * Math.PI) / 180) * 0.026 * s;
  k.box('weathered', 0.05 * s, 0.012 * s, 0.014 * s, { at: [x + fx, g + 0.03 * s, z + fz], rot: [0, yaw, 0], ...col });
  // the head, sunk on the shoulders
  k.rock('weathered', 0.017 * s, { at: [x, g + 0.068 * s, z], detail: 0, squash: 0.9, lump: 0.2, ...col });
}

const DIMHOLT: ForestDecl[] = [
  {
    area: { polygon: [[0.45, -0.7], [1.05, -0.9], [1.1, -0.2], [1.1, 0.25], [1.0, 0.9], [0.45, 0.65], [0.6, 0.15], [0.6, -0.15]] },
    density: 260,
    species: [{ kind: 'conifer', share: 1, crownKm: [0.03, 0.05], heightFactor: [3.6, 4.6], colors: [0x1b2219, 0x20281d, 0x171c15] }],
    clump: { scaleKm: 0.25, amount: 0.3 },
    edgeKm: 0.08,
    // the stone avenue runs through the wood to the door
    avoid: [{ at: [0.85, 0], r: 0.14 }],
  },
];

export default defineLandmark({
  id: 'dunharrow',
  placeId: 'dunharrow',
  tier: 'B',
  content: 'v2',
  // the Dwimorberg: a dark, steep massif east of the meadow (its west wall over the Dimholt); the
  // Firienfeld levelled on the mountain's shoulder; the head of Harrowdale below the west face cut down
  stamps: [
    {
      kind: 'massif',
      at: [3.5, 0.2],
      radius: 3.4,
      summit: 5.6,
      base: 0.5,
      exponent: 1.2,
      dome: 0.15,
      flankSlope: 2.4,
      spurs: [
        { azimuthDeg: 320, lengthKm: 3.6, widthKm: 1.2, heightFrac: 0.4, rootFrac: 0.65 },
        { azimuthDeg: 215, lengthKm: 3.4, widthKm: 1.2, heightFrac: 0.38, rootFrac: 0.65 },
        { azimuthDeg: 75, lengthKm: 4.5, widthKm: 1.8, heightFrac: 0.5 },
        { azimuthDeg: 150, lengthKm: 4, widthKm: 1.8, heightFrac: 0.45 },
      ],
      rough: { amp: 0.45, scaleKm: 1.8, ridged: true },
      surface: 'rock',
    },
    { kind: 'flatten', at: [-3.5, 0.1], radius: 0.95, falloff: 0.9, height: -1.6, lowerOnly: true, strength: 0.95 },
    { kind: 'flatten', at: [-0.35, 0], radius: 1.5, falloff: 0.5, height: 1.0, strength: 1, surface: 'turf' },
  ],
  lodPx: [90, 25],
  vegetationExclusion: [
    { at: [-0.3, 0], r: 1.5 },
    { at: [-2.2, 0], r: 1.0 },
  ],
  forests: DIMHOLT,
  proxy: (k) => {
    // ---- the road up the face: a stepped stone ledge in zig-zags (each step a column down to the slope), a Púkel-man at every turn (outside the bend)
    const TURNS = turns(k);
    const road: V2[] = [[TURNS[0][0] - 0.35, ZT + 0.2], [TURNS[0][0] - 0.1, ZT]];
    for (let i = 0; i < LEGS; i++) {
      const [ax, az] = TURNS[i];
      const [bx, bz] = TURNS[i + 1];
      for (let j = 0; j < 8; j++) road.push([ax + ((bx - ax) * j) / 8, az + ((bz - az) * j) / 8]);
    }
    road.push(TURNS[LEGS], [AVENUE[0] - 0.1, -0.1], [AVENUE[0], 0]);
    k.stairs('weathered', road.map(([x, z]) => [x, k.ground(x, z) + 0.006, z]), 0.04, { stepKm: 0.1, color: ROAD, lod: 0 });
    TURNS.forEach(([x, z], i) => {
      if (i === 0) return;
      const side = z > 0 ? 1 : -1;
      pukel(k, x - 0.03, z + side * 0.09, 270, 1);
    });
    // ---- Underharrow at the foot: a few timber halls under thatch by the road
    for (const [x, z, yaw] of [
      [-3.25, 1.2, 10],
      [-3.55, 0.75, 95],
      [-3.15, 0.45, 80],
    ] as [number, number, number][]) {
      k.house('wood', 'thatch', 0.11, 0.07, 0.04, { at: [x, 0, z], rot: [0, yaw, 0], pitch: 50, color: 0x6e5940, roofColor: 0x8a7444, dig: 0.8, lod: 0, windows: { count: 1, on: 1, sides: 1, size: 0.01 } });
    }

    // ---- the avenue of standing stones across the meadow, two lines, unshaped and leaning
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const x = AVENUE[0] + ((AVENUE[1] - AVENUE[0]) * i) / n;
      for (const s of [-1, 1]) {
        const h = 0.045 + k.r(2) * 0.03;
        k.box('weathered', 0.022 + k.r(3) * 0.01, h, 0.016, { at: [x + (k.r(4) - 0.5) * 0.02, 0, s * LANE + (k.r(5) - 0.5) * 0.015], rot: [(k.r(6) - 0.5) * 12, k.r(7) * 40, (k.r(8) - 0.5) * 12], seat: true, color: STONE, shade: 0.85 + k.r(9) * 0.25, lod: 0 });
      }
    }
    // the lone tall stone in the Dimholt, before the door
    k.box('weathered', 0.035, 0.13, 0.028, { at: [0.88, 0, 0], rot: [4, 20, -3], seat: true, color: 0x5c5850, lod: 0 });

    // ---- the Dark Door: a sheer wall of rock at the foot of the Dwimorberg, the black doorway in it
    const gy = k.ground(DOOR_X - 0.02, 0);
    k.box('obsidian', 0.012, 0.15, 0.1, { at: [DOOR_X - 0.01, gy - 0.01, 0], seat: false, color: 0x050505, lod: 0 });
    // the worn lintel and jambs about it
    k.box('weathered', 0.03, 0.025, 0.15, { at: [DOOR_X - 0.025, gy + 0.14, 0], seat: false, color: 0x6a655c, lod: 0 });
    for (const s of [-1, 1]) k.box('weathered', 0.03, 0.15, 0.025, { at: [DOOR_X - 0.025, gy - 0.01, s * 0.062], seat: false, color: 0x6a655c, lod: 0 });

    // ---- the muster camp: tents in rows on both sides of the avenue, the King's pavilion near the rim
    let fires = 0;
    for (const s of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 6; i++) {
          const x = -0.95 + i * 0.27 + (row % 2) * 0.12;
          const z = s * (0.26 + row * 0.2);
          if (x > 0.3) continue;
          const r = 0.028 + k.r(10) * 0.008;
          k.cone('plaster', r, 0.045 + k.r(11) * 0.01, { at: [x, 0, z], seg: 6, seat: 'mean', color: CANVAS[(i + row) % 3], lod: 0 });
          if (fires < 8 && (i + row) % 3 === 1) {
            fires++;
            k.light([x + 0.06, k.ground(x + 0.06, z) + 0.012, z], { kind: 'fire', color: 0xffa04a, intensity: 1.6, radius: 0.02, flicker: 0.4 });
          }
        }
      }
    }
    k.cylinder('plaster', 0.05, 0.065, 0.04, { at: [-0.85, 0, -0.32], seg: 8, seat: 'mean', color: 0xe6dfcc, lod: 0 });
    k.cone('plaster', 0.07, 0.06, { at: [-0.85, k.ground(-0.85, -0.32) + 0.02, -0.32], seg: 8, color: 0x3f6a3a, lod: 0 });
    k.cylinder('wood', 0.003, 0.003, 0.08, { at: [-0.85, k.ground(-0.85, -0.32) + 0.07, -0.32], seg: 4, color: 0x4a3a28, lod: 0 });
  },
  annotation: { title: 'Dunharrow', subtitle: 'the Firienfeld and the Dark Door', blurb: 'The ancient refuge above Harrowdale: a road of Púkel-men up the cliff, an avenue of stones to the Haunted Mountain.' },
  bookmarks: [
    {
      id: 'dunharrow-close',
      distanceKm: 12,
      elevationDeg: 14,
      azimuthDeg: 300,
      fov: 34,
      lift: 0.6,
      tod: 16.2,
      note: 'hero (mid): from the west-north-west over Harrowdale at late afternoon, the zig-zag road of Púkel-men up the face, the camp and the stone avenue across the Firienfeld, the Dimholt and the wall of the Dwimorberg behind',
    },
  ],
});
