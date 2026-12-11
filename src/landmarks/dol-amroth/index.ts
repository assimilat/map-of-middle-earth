import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2, V3 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { ship } from '../pelargir/ship.ts';

/**
 * Dol Amroth (full preset): the castle of the Princes of Belfalas on its headland above the Bay of Belfalas.
 * Book basis: LotR V.1 (Prince Imrahil and the knights of Dol Amroth; the banner "a white ship like a swan
 * upon blue water"), V.9, Appendix A (the line of the Princes, Númenórean blood), Unfinished Tales (Amroth,
 * the haven of Edhellond near by, the headland named for him). A white-walled castle of Númenórean stone on
 * the cliff-top of the promontory: a curtain wall with round towers under blue-grey slate, a tall keep on the
 * seaward side, the Prince's hall; the town climbs the slope inland; a stair cut in the cliff runs down to a
 * small quay, and two ships of the Prince ride at anchor in the bay below.
 *
 * Local frame: x east, z south (heading 0), km round the display point; `anchor: 'water'` — the display
 * point (places.json offset 5.2 W, 2.1 N of the canon point, so the castle stands on the sea cliff rather than
 * 5 km inland on the ridge) lies in the bay, so local y = 0 is the sea surface. Survey (baked full frame): the
 * coast runs from (0, 1.5) north-east to (1.3, −0.3) and (2.5, −1.5) as a ≈ 2-unit cliff; the ground climbs
 * steeply inland (≈ 1 unit per 0.6 km). One flatten stamp levels the castle's shelf on the cliff-top.
 */

/** the castle's centre on the cliff-top */
const C: V2 = [1.55, 0.55];
/** terraces of the town levelled up the slope inland of the castle (centre x, z, radius) */
const TERRACES: [number, number, number][] = [
  [2.25, 0.1, 0.36],
  [2.2, 0.85, 0.36],
  [2.9, 0.45, 0.38],
  [1.85, 1.4, 0.32],
  [2.75, 1.2, 0.34],
  [1.95, -0.45, 0.3],
];
const WHITE = 0xe9e6dd;
const WHITE2 = 0xdedad0;
const SLATE = 0x47546a;
const LAMP = 0xffc878;

/** an irregular ring round the castle (bearing-ordered), radius r */
function ring(r: number, n: number, wob: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const rr = r * (1 + wob * Math.sin(i * 2.3 + 0.7));
    out.push([C[0] + Math.cos(a) * rr, C[1] + Math.sin(a) * rr * 0.85]);
  }
  return out;
}

function buildDolAmroth(k: ProxyKit): void {
  const g = (x: number, z: number): number => k.ground(x, z);
  // ---- the curtain wall with round towers round the castle's shelf
  k.wallPath('stone', ring(0.4, 9, 0.08), 0.09, 0.04, {
    closed: true,
    followGround: true,
    step: 0.12,
    color: WHITE2,
    shadeJitter: 0.05,
    towers: { every: 0.38, r: 0.036, h: 0.15, sides: 10, roof: 'cone', roofFam: 'slate', roofColor: SLATE, color: WHITE },
    lod: 1,
  });

  // ---- the keep on the seaward side: a tall round tower with a slender spire, its windows lit at night
  const keep: V2 = [C[0] - 0.14, C[1] + 0.02];
  k.tower('stone', 0.075, 0.46, {
    at: [keep[0], 0, keep[1]],
    seat: 'min',
    sides: 16,
    taper: 0.08,
    roof: 'spire',
    roofFam: 'slate',
    roofColor: SLATE,
    color: WHITE,
    windows: { rows: 2, count: 4, on: 0.75, color: 0xe8b060 },
    lod: 2,
  });
  k.light([keep[0], g(keep[0], keep[1]) + 0.5, keep[1]], { kind: 'beacon', gate: 'dusk', color: 0xffd08a, intensity: 2, radius: 0.03, flicker: 0.15 });
  // two lesser towers and the Prince's hall in the court
  for (const [dx, dz, h] of [
    [0.2, -0.2, 0.27],
    [0.0, 0.3, 0.22],
  ] as [number, number, number][]) {
    k.tower('stone', 0.042, h, { at: [C[0] + dx, 0, C[1] + dz], seat: 'min', sides: 12, roof: 'cone', roofFam: 'slate', roofColor: SLATE, color: WHITE, lod: 0 });
  }
  k.house('stone', 'slate', 0.26, 0.12, 0.085, { at: [C[0] + 0.12, 0, C[1] + 0.06], rot: [0, 28, 0], roof: 'gable', pitch: 40, color: WHITE, roofColor: SLATE, dig: 0.3, lod: 0 });
  k.light([C[0] + 0.12, g(C[0] + 0.12, C[1] + 0.06) + 0.06, C[1] + 0.13], { kind: 'window', color: 0xe8a452, intensity: 1.1, radius: 0.018 });

  // ---- the town on terraces levelled up the slope inland, white houses under blue-grey slate
  const steep = (x: number, z: number): boolean => Math.hypot(g(x + 0.03, z) - g(x - 0.03, z), g(x, z + 0.03) - g(x, z - 0.03)) / 0.06 > 0.5;
  TERRACES.forEach(([tx, tz, tr], t) => {
    k.scatter(
      { circle: { at: [tx, tz], r: tr * 0.85 } },
      22,
      (i, x, z, u) => {
        if (g(x, z) < 1.2 || steep(x, z)) return;
        const j = t * 20 + i;
        k.house('plaster', 'slate', 0.08 + u * 0.05, 0.055 + k.r(j) * 0.025, 0.04 + k.r(j + 1) * 0.015, {
          at: [x, 0, z],
          rot: [0, (k.r(j + 2) < 0.5 ? 0 : 90) + 30 + (k.r(j + 3) - 0.5) * 16, 0],
          roof: k.r(j + 4) < 0.25 ? 'hip' : 'gable',
          pitch: 38,
          color: k.r(j + 5) < 0.5 ? WHITE : WHITE2,
          roofColor: SLATE,
          roofShade: 0.9 + k.r(j + 6) * 0.2,
          dig: 0.25,
          lod: 0,
        });
      },
      { minSpacing: 0.12 },
    );
  });

  // ---- the sea stair down the cliff to the quay, the quay and the Prince's ships at anchor
  const top: V3 = [C[0] - 0.42, g(C[0] - 0.42, C[1] + 0.05) + 0.01, C[1] + 0.05];
  const mid: V3 = [0.95, Math.max(0.6, g(0.95, 0.75) * 0.5), 0.75];
  const foot: V3 = [0.6, 0.07, 0.62];
  k.stairs('stone', [top, mid, foot], 0.05, { stepKm: 0.05, color: 0xcfc9bb, lod: 0 });
  k.extrude(
    'stone',
    [
      [0.62, 0.52],
      [0.2, 0.62],
      [0.18, 0.72],
      [0.64, 0.68],
    ],
    0.12,
    { at: [0, -0.05, 0], color: 0xc8c2b2, lod: 1 },
  );
  k.light([0.22, 0.1, 0.67], { kind: 'lamp', color: LAMP, intensity: 1, radius: 0.014 });
  ship(k, [-0.35, -0.15], 20, { len: 0.36, hull: 0xe6e2d8, sail: 0xf2efe6, masts: 1, furled: true, hullLod: 0 });
  ship(k, [-0.75, 0.55], 340, { len: 0.32, hull: 0xd9d4c8, sail: 0xf2efe6, masts: 1 });
  k.light([-0.35, 0.12, -0.15], { kind: 'lamp', color: LAMP, intensity: 0.8, radius: 0.012 });
}

export default defineLandmark({
  id: 'dol-amroth',
  placeId: 'dol-amroth',
  tier: 'B',
  content: 'v2',
  anchor: 'water',
  stamps: [
    { kind: 'flatten', at: C, radius: 0.5, falloff: 0.4, height: 'auto' },
    ...TERRACES.map(([x, z, r]) => ({ kind: 'flatten' as const, at: [x, z] as V2, radius: r, falloff: 0.25, height: 'auto' as const })),
  ],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: C, r: 1.4 }],
  proxy: buildDolAmroth,
  annotation: {
    title: 'Dol Amroth',
    subtitle: 'castle of the Princes',
    blurb: 'The white castle of the Princes of Belfalas on its headland above the bay, home of Imrahil and his swan-knights.',
  },
  bookmarks: [
    {
      id: 'dol-amroth-close',
      distanceKm: 12,
      elevationDeg: 16,
      azimuthDeg: 315,
      fov: 30,
      aimKm: [1.3, -0.5],
      lift: 0.4,
      tod: 16.8,
      note: 'hero (mid): from over the bay to the north-west in the late afternoon sun — the white castle on the cliff-top of the headland, its tall keep and blue-grey roofs, the town climbing the slope behind, the stair down the cliff to the quay and two ships of the Prince at anchor',
    },
  ],
});
