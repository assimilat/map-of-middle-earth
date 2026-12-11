import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { brokenTower, brokenWall, ruinHall } from '../osgiliath/ruins.ts';
import { elevation } from '../osgiliath/elev.ts';

/**
 * Tharbad (full preset; LotR II.3 and II.2 — Boromir "lost his horse at Tharbad, at the fording of the
 * Greyflood", Gandalf's "ruined town" — and Unfinished Tales, "The History of Galadriel and Celeborn",
 * App. D "The Port of Lond Daer"): the old Númenórean river-port where the North–South Road crossed the
 * Gwathló just below the inflow of the Mitheithel, a town on both banks with a fortified bridge and a long
 * causeway carried on embankments across the fens on either side. Deserted after the floods of 2912, the
 * bridge ruinous: by the War of the Ring the crossing is a perilous ford over the remains of its piers.
 *
 * Local frame (heading 308.5): local x runs along the river (upstream = +x, bearing 38), the bridge and the
 * road along local z (−z = north-west, the fen bank; +z = south-east, where the land rises to the hills);
 * the display point sits on the river's centre line (places.json offset), heights rel. the ground there;
 * the water stands ≈ 0.22 above it. Kit only: the broken bridge (piers standing in the water, a few spans
 * still carrying the deck, a gate tower at each end), the walled bridgehead town on the fen bank (roofless
 * halls, the quay wall along the water), a few ruins on the far slope, the causeways, willows in the fen.
 */

const Z0 = -1.35;
const Z1 = 1.3;
const WATER = 0.22;
const DECK = 0.44;
const STONE = [0x8c877b, 0x958f82, 0x827c70, 0x9a9486];
const BANK = 0x7d7562;

/** the bridge's spans (11), the fallen ones, pier width; the arches spring just over the water, semicircular */
const SPANS = 11;
const FALLEN = [2, 3, 5, 6, 8];
const PIER = 0.065;
const BW = 0.11;

/**
 * The broken bridge along local z (x = 0), as upright slabs cut from an elevation (osgiliath's `elevation`):
 * each run of standing spans one slab — the piers' feet on the river bed, round arches over the water, the
 * deck level on top and its broken ends ragged — and the lone piers of the fallen spans as stumps with
 * broken tops; pointed cutwaters on the upstream face of every pier in the water.
 */
function greatBridge(k: ProxyKit): void {
  const L = Z1 - Z0;
  const span = (L - PIER * (SPANS + 1)) / SPANS;
  const spring = WATER + 0.02;
  const foot = (u: number) => k.ground(0, Z0 + u) - 0.03;
  const pierAt = (i: number) => i * (span + PIER);
  const runs: [number, number][] = [];
  for (let i = 0; i < SPANS; i++) {
    if (FALLEN.includes(i)) continue;
    const last = runs[runs.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  }
  const inRun = (p: number) => runs.some(([a, b]) => p >= a && p <= b + 1);
  runs.forEach(([a, b], r) => {
    const u0 = pierAt(a);
    const u1 = pierAt(b + 1) + PIER;
    const out: V2[] = [];
    for (let i = a; i <= b; i++) {
      const pa = pierAt(i);
      const pb = pa + PIER;
      out.push([pa, foot(pa)], [pb, foot(pb)], [pb, spring]);
      for (let j = 1; j < 10; j++) {
        const th = Math.PI - (j / 10) * Math.PI;
        out.push([pb + span / 2 + (Math.cos(th) * span) / 2, spring + (Math.sin(th) * span) / 2]);
      }
      out.push([pb + span, spring]);
    }
    const pl = pierAt(b + 1);
    out.push([pl, foot(pl)], [u1, foot(u1)]);
    // the deck: level, its broken ends ragged where a span has fallen (the bank ends whole)
    const brokeR = b + 1 < SPANS;
    const brokeL = a > 0;
    out.push([u1, DECK - (brokeR ? 0.05 + 0.04 * k.r() : 0)]);
    if (brokeR) out.push([u1 - 0.03, DECK - 0.01]);
    if (brokeL) out.push([u0 + 0.03, DECK - 0.015]);
    out.push([u0, DECK - (brokeL ? 0.06 + 0.04 * k.r() : 0)]);
    elevation(k, 'weathered', [0, Z0], [0, Z1], out, BW, { color: STONE[r % 4], grain: 0.75, lod: 2 });
  });
  // the lone piers of the fallen spans: stumps with broken tops
  for (let p = 1; p < SPANS; p++) {
    if (inRun(p)) continue;
    const pa = pierAt(p);
    const top = spring + 0.03 + 0.08 * k.r();
    elevation(k, 'weathered', [0, Z0], [0, Z1], [[pa, foot(pa)], [pa + PIER, foot(pa + PIER)], [pa + PIER, top - 0.03], [pa, top]], BW, { color: STONE[2], grain: 0.75, lod: 0 });
  }
  // cutwaters on the upstream (+x) face of the piers standing in the water
  for (let p = 1; p < SPANS; p++) {
    const z = Z0 + pierAt(p) + PIER / 2;
    const g = k.ground(BW / 2, z);
    k.extrude('weathered', [[BW / 2 - 0.005, z - PIER / 2], [BW / 2 + 0.06, z], [BW / 2 - 0.005, z + PIER / 2]] as V2[], spring + 0.04 - g, { at: [0, g - 0.03, 0], taper: 0, color: STONE[2], shade: 0.95, lod: 0 });
  }
}

function buildTharbad(k: ProxyKit): void {
  // ---- the great bridge: eleven round arches on piers in the river, five spans fallen — a ford over the piers
  greatBridge(k);
  // the gate towers at both bridge ends (the fortified bridge), one still tall, one broken low
  brokenTower(k, [-0.12, Z0 - 0.08], 0.085, 0.5, 8, STONE[1], 1);
  brokenTower(k, [0.12, Z0 - 0.08], 0.085, 0.32, 8, STONE[3], 1);
  brokenTower(k, [0.11, Z1 + 0.1], 0.08, 0.28, 8, STONE[2], 1);

  // ---- the causeways: the road on long embankments across the fen (north-west) and up the far bank
  const nw: V2[] = [[0, Z0 - 0.15], [0.12, -2.0], [0.45, -2.75]];
  const se: V2[] = [[0, Z1 + 0.2], [-0.05, 2.0]];
  for (const path of [nw, se]) k.wallPath('weathered', path, 0.08, 0.1, { followGround: true, step: 0.1, batter: 0.45, color: BANK, shadeJitter: 0.08, lod: 1 });

  // ---- the bridgehead town on the fen bank: its broken wall, the quay along the water, roofless halls
  const wall: V2[] = [[-1.2, -1.45], [-1.25, -2.5], [-0.4, -2.85], [0.7, -2.75], [1.2, -2.2], [1.15, -1.45]];
  for (let i = 0; i < wall.length - 1; i++) if (i !== 2) brokenWall(k, wall[i], wall[i + 1], 0.16, 0.045, 0.2, 20 + i, STONE[i % 4], 0, 0);
  for (const i of [1, 3, 4]) brokenTower(k, wall[i], 0.06, 0.24, 8, STONE[(i + 1) % 4], 0);
  // the quay wall along the river bank, broken in places
  for (const [a, b] of [
    [[-1.2, -1.42], [-0.2, -1.42]],
    [[0.2, -1.42], [1.15, -1.42]],
  ] as [V2, V2][])
    brokenWall(k, a, b, 0.1, 0.05, 0.5, 31 + a[0], STONE[1], 0, 0);
  const halls: [number, number, number, number, number, number][] = [
    [-0.75, -1.85, 0, 0.3, 0.14, 0.15],
    [-0.65, -2.35, 10, 0.24, 0.13, 0.12],
    [0.5, -1.9, -5, 0.32, 0.15, 0.17],
    [0.55, -2.4, 15, 0.22, 0.12, 0.12],
    [-0.15, -2.45, 85, 0.2, 0.12, 0.11],
  ];
  halls.forEach(([x, z, yaw, w, d, h], i) => ruinHall(k, [x, z], yaw, w, d, h, 500 + 23 * i, STONE[i % 4]));
  // the far bank: a few ruins up the slope by the road
  ruinHall(k, [0.45, 1.75], 5, 0.24, 0.13, 0.13, 640, STONE[2]);
  ruinHall(k, [-0.5, 1.95], -10, 0.22, 0.12, 0.12, 660, STONE[3]);

  // ---- willows and alders in the fen and along both banks, clear of the bridge and the town
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const x = (k.r() - 0.5) * 3.6;
    const z = side > 0 ? Z1 + 0.15 + k.r() * 0.6 : -3.0 - k.r() * 0.9;
    if (Math.abs(x) < 0.3 || (side < 0 && x > 0.2 && x < 1.9 && z > -3.6)) continue;
    k.tree(k.r() < 0.65 ? 'willow' : 'oak', x, z, { crownKm: 0.045 + 0.03 * k.r() });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.tree('willow', s * (1.45 + 0.35 * i), -1.4 - 0.25 * k.r(), { crownKm: 0.05 });
}

export default defineLandmark({
  id: 'tharbad',
  placeId: 'tharbad',
  tier: 'B',
  content: 'v2',
  headingDeg: 308.5,
  lodPx: [50, 14],
  vegetationExclusion: [
    { at: [0, -2.1], r: 1.4 },
    { at: [0, Z1 + 0.6], r: 0.8 },
  ],
  proxy: buildTharbad,
  annotation: {
    title: 'Tharbad',
    subtitle: 'the ruined bridge of the Greyflood',
    blurb: 'The deserted river-port where the old North–South Road crossed the Gwathló — its great bridge broken, a perilous ford over the piers.',
  },
  bookmarks: [
    {
      id: 'tharbad-close',
      distanceKm: 18,
      elevationDeg: 6,
      azimuthDeg: 215,
      fov: 11,
      lift: 0.3,
      tod: 15.2,
      note: 'hero (mid, 18 km, long lens): from downstream, low over the Greyflood in the afternoon — the long broken bridge striding across the wide water on its piers, the gaps of the fallen spans, the gate towers, the roofless bridgehead town and its quay on the fen bank, willows in the fens',
    },
  ],
});
