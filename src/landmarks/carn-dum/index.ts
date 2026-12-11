import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';

/**
 * Carn Dûm (full preset, from Appendix A, "The North-kingdom and the Dúnedain", and The Return of the
 * King, "The Siege of Gondor"): the chief city and stronghold of the Witch-king in Angmar, at the northern
 * end of the Misty Mountains, from which he made war on Arnor for six hundred years. After his defeat at
 * Fornost (T.A. 1975) "the realm of Angmar was ended": the fortress stands broken and empty. So: a dark
 * citadel on the end of a mountain spur running out of the hills of Angmar, the crag sheer under it —
 * a curtain wall of black stone broken in many places, shattered towers of uneven height, the great keep
 * gutted and its top fallen, a gate-tower over the road that climbs the spur, rubble down the slopes.
 * Unlit (the Witch-king's realm is empty in the age of the tour).
 *
 * Local frame: x east, z south (heading 0), km round the display point (the citadel's bailey); local y = 0
 * is the ground there. Stamps: the spur (a ridge from the hills in the east, rising to a crag at the
 * citadel), the bailey levelled. Kit: the crag's sheer west end, the ruined walls, towers and keep.
 */

const BLACK = 0x2c2b2d;
const BLACK2 = 0x353436;
const RUBBLE = 0x3b3a3b;
/** the bailey: a rough oval on the crag top (local km) */
const BAILEY: V2[] = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  BAILEY.push([Math.cos(a) * 0.5 * (1 + 0.08 * Math.sin(a * 3)), Math.sin(a) * 0.34 * (1 + 0.06 * Math.cos(a * 2))]);
}

/** a broken tower: a faceted shaft, its top shattered to one side */
function ruinTower(k: ProxyKit, x: number, z: number, r: number, h: number, col: number): void {
  k.tower('darkStone', r, h, { at: [x, 0, z], sides: 6, seat: true, roof: 'none', color: col, lod: 0 });
  k.box('darkStone', r * 1.1, h * 0.35, r * 0.7, { at: [x + r * 0.3, k.ground(x, z) + h - 0.02, z - r * 0.2], rot: [0, k.r() * 60, 6], seat: false, color: col, lod: 0 });
}

export default defineLandmark({
  id: 'carn-dum',
  placeId: 'carn-dum',
  tier: 'B',
  content: 'v2',
  stamps: [
    // the spur out of the hills of Angmar, rising to the crag of the citadel at its western end
    { kind: 'ridge', path: [[9.5, -1.0], [6.0, -0.3], [3.0, 0.1], [0.9, 0]], height: [1.6, 2.2, 2.2, 2.4], halfWidth: 1.2, profile: 'round', rough: { amp: 0.25, scaleKm: 1.8, ridged: true }, surface: 'rock' },
    { kind: 'cone', at: [0.1, 0], radius: 1.5, summit: 2.4, exponent: 1.1, rough: { amp: 0.15, scaleKm: 1.8 }, surface: 'rock' },
    { kind: 'flatten', at: [0, 0], radius: 0.66, falloff: 0.3, height: 2.4, strength: 1 },
  ],
  lodPx: [80, 20],
  vegetationExclusion: [{ at: [0.5, 0], r: 1.6 }],
  proxy: (k) => {
    // ---- the crag: sheer rock round the west end of the spur under the walls (the face looks outwards)
    const crag: V2[] = [];
    for (let b = 30; b <= 150; b += 10) {
      const a = (b * Math.PI) / 180;
      // from the north side, round the west end, to the south side (walking clockwise seen from above → face out)
      crag.push([-Math.sin(a) * 0.62, -Math.cos(a) * 0.48]);
    }
    crag.reverse();
    k.cliff('foliage', crag.map(([x, z]): V2 => [x, z]), crag.map(() => 0.25), { color: 0x4c4b4a, rough: 0.6, strata: 0.3, depth: 0.25, overhang: 0.05, lod: 1, at: [0, -0.18, 0] });

    // ---- the curtain wall round the bailey, broken: segments with breaches
    const breaches = new Set([3, 7, 12]);
    let seg: V2[] = [];
    const flush = () => {
      if (seg.length > 1) k.wallPath('darkStone', seg, 0.075, 0.03, { followGround: true, step: 0.08, batter: 0.2, color: BLACK, shadeJitter: 0.12, lod: 1, crenel: { w: 0.016, h: 0.016, gap: 0.02, lod: 0 } });
      seg = [];
    };
    for (let i = 0; i <= BAILEY.length; i++) {
      const p = BAILEY[i % BAILEY.length];
      if (breaches.has(i % BAILEY.length)) {
        flush();
        continue;
      }
      seg.push(p);
    }
    flush();
    // towers on the wall, shattered to uneven heights
    for (const [i, h] of [
      [0, 0.12],
      [2, 0.09],
      [5, 0.14],
      [8, 0.1],
      [10, 0.13],
      [14, 0.08],
    ] as [number, number][]) {
      const [x, z] = BAILEY[i];
      ruinTower(k, x, z, 0.04, h, i % 2 ? BLACK : BLACK2);
    }
    // the gate-tower over the road (east, where the spur joins the hills)
    k.tower('darkStone', 0.055, 0.16, { at: [0.52, 0, 0.0], sides: 8, seat: true, roof: 'crenel', color: BLACK2, lod: 0 });

    // ---- the keep: a tall gutted tower, its upper part broken away, a fallen mass at its foot
    k.tower('darkStone', 0.085, 0.36, { at: [-0.12, 0, -0.02], sides: 8, taper: 0.12, seat: true, roof: 'none', color: 0x262527, lod: 1 });
    k.box('darkStone', 0.09, 0.08, 0.05, { at: [-0.1, k.ground(-0.1, 0) + 0.34, 0.02], rot: [0, 25, -8], seat: false, color: 0x262527, lod: 0 });
    k.box('darkStone', 0.05, 0.05, 0.04, { at: [-0.06, k.ground(-0.06, 0) + 0.39, -0.03], rot: [0, 60, 10], seat: false, color: 0x262527, lod: 0 });
    // the black opening of the keep's door, the hall beside it roofless
    k.box('obsidian', 0.04, 0.06, 0.01, { at: [-0.12, k.ground(-0.12, 0.08) - 0.01, 0.07], seat: false, color: 0x050505, lod: 0 });
    k.wallPath('darkStone', [[0.0, 0.1], [0.3, 0.1], [0.3, -0.12], [0.08, -0.12]], 0.07, 0.025, { followGround: true, step: 0.08, color: BLACK2, lod: 0 });

    // ---- rubble: fallen blocks in the bailey and down the slopes below the breaches
    k.scatter(
      { annulus: { at: [0, 0], r0: 0.2, r1: 0.95 } },
      26,
      (_i, x, z, u) => {
        if (Math.hypot(x / 0.6, z / 0.45) < 1) k.box('darkStone', 0.025 + u * 0.03, 0.03 + u * 0.02, 0.02 + u * 0.025, { at: [x, 0, z], rot: [(u - 0.5) * 30, u * 170, (u - 0.5) * 30], seat: 'mean', color: RUBBLE, lod: 0 });
        // blocks fallen down the crag's slopes, half sunk in the scree
        else k.rock('darkStone', 0.02 + u * 0.02, { at: [x, k.ground(x, z) + 0.005, z], squash: 0.7, detail: 0, color: RUBBLE, lod: 0 });
      },
      { minSpacing: 0.08 },
    );

    // ---- the road climbing the spur from the south to the gate-tower
    const road: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      road.push([0.6 + t * 1.6 + 0.25 * Math.sin(t * 5), Number.NaN, 0.05 + t * 2.4]);
    }
    k.stairs('weathered', road, 0.035, { stepKm: 0.06, color: 0x6a665e, lod: 0 });
  },
  annotation: { title: 'Carn Dûm', subtitle: 'the Witch-king’s citadel', blurb: 'The black fortress of Angmar on its spur at the northern end of the Misty Mountains, broken since the fall of the realm.' },
  bookmarks: [
    {
      id: 'carn-dum-close',
      distanceKm: 6,
      elevationDeg: 18,
      azimuthDeg: 235,
      fov: 34,
      lift: 0.6,
      tod: 15,
      note: 'hero (mid): from the south-west in the afternoon, the crag at the end of the spur with the broken black walls, shattered towers and gutted keep against the hills of Angmar',
    },
  ],
});
