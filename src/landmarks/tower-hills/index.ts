import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * The Tower Hills, Emyn Beraid (full preset; The Silmarillion, "Of the Rings of Power and the Third Age";
 * LotR I.2 — the Elves "going west past the White Towers" — and the Prologue's Note on the Shire Records,
 * the Westmarch and Undertowers; Unfinished Tales, "The Palantíri"): three white elf-towers that Gil-galad
 * built for Elendil on the hills west of the Shire. The tallest, Elostirion, stands furthest west and held
 * the palantír that looked only west, over the Gulf of Lune towards the Sea. The towers are not described
 * beyond white, tall and slender, so their form follows the real round towers of the early medieval north-west
 * (Glendalough, Clonmacnoise): smooth round shafts of pale stone, a few narrow windows, a conical stone cap.
 *
 * Local frame: x east, z south (heading 0), km round the display point; heights rel. the ground there. The
 * downs rise gently to the east; west of x ≈ −2 the land drops steeply 3–5 km towards the Lune. Stamps: three
 * green heights on a west–east line along the brink, the westernmost the highest. Kit: the three towers
 * (Elostirion on the west height, with the stone's faint light at its top), a ring of stones at each foot, a
 * few hobbit cottages of Undertowers in the lee to the east, beeches on the slopes.
 */

const WHITE = 0xf2efe6;
const WHITE2 = 0xe8e4d8;
const CAP = 0xd6d1c4;

/** the three heights (local), their stamp relief and the towers on them: radius, shaft height */
const HEIGHTS: { at: V2; r: number; a: number; tr: number; th: number }[] = [
  { at: [-1.0, 0.35], r: 1.3, a: 1.4, tr: 0.075, th: 1.05 },
  { at: [1.15, -0.25], r: 1.2, a: 0.75, tr: 0.062, th: 0.62 },
  { at: [3.2, -0.85], r: 1.1, a: 0.6, tr: 0.06, th: 0.56 },
];

function roundTower(k: ProxyKit, at: V2, r: number, h: number, i: number): void {
  const g = Math.min(...Array.from({ length: 8 }, (_, j) => k.ground(at[0] + Math.cos((j / 8) * Math.PI * 2) * r * 1.4, at[1] + Math.sin((j / 8) * Math.PI * 2) * r * 1.4))) - 0.02;
  // a plinth of two drums, the shaft (a little taper), a moulded band under the cap, the stone cone
  k.cylinder('stone', r * 1.35, r * 1.45, 0.03, { at: [at[0], g, at[1]], seg: 16, color: WHITE2, lod: 1 });
  k.cylinder('stone', r * 1.18, r * 1.22, 0.05, { at: [at[0], g + 0.028, at[1]], seg: 16, color: WHITE2, lod: 1 });
  k.tower('stone', r, h, { at: [at[0], g + 0.07, at[1]], sides: 16, taper: 0.1, roof: 'none', color: i ? WHITE2 : WHITE, lod: 2 });
  const top = g + 0.07 + h;
  const rt = r * 0.9;
  k.cylinder('stone', rt * 1.12, rt * 1.0, 0.018, { at: [at[0], top - 0.004, at[1]], seg: 16, color: WHITE, lod: 0 });
  k.cone('stone', rt * 1.12, rt * 3.2, { at: [at[0], top + 0.012, at[1]], seg: 16, color: CAP, lod: 2 });
  // narrow dark windows: a few slits up the shaft, a ring of four under the cap
  for (let j = 0; j < 4; j++) {
    const a = ((j * 90 + 45 + i * 20) * Math.PI) / 180;
    const rr = rt * 1.0 - 0.002;
    k.box('obsidian', 0.012, 0.035, 0.008, { at: [at[0] + Math.sin(a) * rr, top - 0.06, at[1] - Math.cos(a) * rr], rot: [0, (-a * 180) / Math.PI, 0], color: 0x1d1d1f, lod: 0 });
  }
  for (let j = 0; j < 3; j++) {
    const a = ((200 + j * 70 + i * 30) * Math.PI) / 180;
    const y = g + 0.07 + h * (0.3 + 0.17 * j);
    const rr = r * (1 - 0.1 * (0.3 + 0.17 * j)) - 0.002;
    k.box('obsidian', 0.01, 0.028, 0.008, { at: [at[0] + Math.sin(a) * rr, y, at[1] - Math.cos(a) * rr], rot: [0, (-a * 180) / Math.PI, 0], color: 0x1d1d1f, lod: 0 });
  }
}

function buildTowerHills(k: ProxyKit): void {
  HEIGHTS.forEach((hh, i) => {
    roundTower(k, hh.at, hh.tr, hh.th, i);
    // a low ring of grey stones round each tower's foot
    const n = 10;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + k.r() * 0.2;
      const rr = hh.tr * 3.2;
      const x = hh.at[0] + Math.sin(a) * rr;
      const z = hh.at[1] - Math.cos(a) * rr;
      k.box('weathered', 0.022, 0.03 + 0.01 * k.r(), 0.016, { at: [x, k.ground(x, z) - 0.012, z], rot: [0, (-a * 180) / Math.PI, 0], color: 0x9a978c, lod: 0 });
    }
  });
  // the palantír's light at the top of Elostirion, looking west
  const e = HEIGHTS[0];
  const ge = Math.min(...Array.from({ length: 8 }, (_, j) => k.ground(e.at[0] + Math.cos((j / 8) * Math.PI * 2) * e.tr * 1.4, e.at[1] + Math.sin((j / 8) * Math.PI * 2) * e.tr * 1.4))) - 0.02;
  k.light([e.at[0] - e.tr * 0.8, ge + 0.07 + e.th - 0.06, e.at[1]], { kind: 'magic', color: 0xcfe0ff, intensity: 1.2, radius: 0.02, gate: 'dusk', flicker: 0.05 });

  // ---- Undertowers: a few hobbit cottages in the lee of the middle height
  for (const [x, z, yaw] of [
    [2.0, 0.55, 15],
    [2.3, 0.85, 100],
    [1.75, 0.95, 70],
  ] as [number, number, number][])
    k.house('plaster', 'thatch', 0.07, 0.05, 0.03, { at: [x, 0, z], rot: [0, yaw, 0], pitch: 48, color: 0xd9cfb6, roofColor: 0x8a7444, dig: 0.15, lod: 0, windows: { count: 1, on: 1, sides: 1, size: 0.008 } });

  // ---- beeches and oaks scattered on the eastern slopes, none on the bare crowns
  k.scatter({ annulus: { at: [1.0, 0], r0: 1.2, r1: 3.2, a0: 20, a1: 200 } }, 16, (i, x, z) => {
    k.tree(i % 3 ? 'oak' : 'autumn', x, z, { crownKm: 0.05 + 0.03 * k.r() });
  }, { minSpacing: 0.25, avoid: HEIGHTS.map((hh) => ({ at: hh.at, r: 0.5 })) });
}

export default defineLandmark({
  id: 'tower-hills',
  placeId: 'tower-hills',
  tier: 'B',
  content: 'v2',
  stamps: HEIGHTS.map((hh) => ({ kind: 'raise' as const, at: hh.at, radius: hh.r, amount: hh.a, rough: { amp: 0.04, scaleKm: 1.4 }, surface: 'turf' as const })),
  lodPx: [60, 16],
  vegetationExclusion: HEIGHTS.map((hh) => ({ at: hh.at, r: 0.6 })),
  proxy: buildTowerHills,
  annotation: {
    title: 'The Tower Hills',
    subtitle: 'Emyn Beraid · Elostirion',
    blurb: 'Three white elf-towers built by Gil-galad for Elendil; from the tallest, the westernmost, the palantír looked out over the Sea.',
  },
  bookmarks: [
    {
      id: 'tower-hills-close',
      distanceKm: 20,
      elevationDeg: 7,
      azimuthDeg: 192,
      fov: 11,
      lift: 0.5,
      aimKm: [1.0, 0],
      tod: 16.4,
      note: 'hero (mid, 20 km, long lens): from the south in the late afternoon — the three white towers in a row along the green heights, Elostirion tallest on the west height at the brink of the long fall towards the Lune, Undertowers in the lee',
    },
  ],
});
