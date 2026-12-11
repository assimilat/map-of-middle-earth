import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { decal } from '../hobbiton/parts.ts';

/**
 * The Last Bridge over the Hoarwell (Mitheithel; LotR I.11–12): where the East Road crosses the river on "a
 * bridge of three stone arches" — Strider finds the elf-stone in the mud at its eastern end, and beyond it
 * the road runs on into the Trollshaws. Old Arnor masonry, grey and weathered, the only crossing for leagues.
 *
 * Local frame (heading 300): local x runs along the river (downstream = −x, bearing 210), the bridge and the
 * road along local z (−z = west-north-west, +z = east-south-east); the display point sits on the river's
 * centre line (places.json offset), heights rel. the ground there; the water stands ≈ 0.22 above it and the
 * flood plain is level for ≈ 1.2 km on either side before the valley walls rise. Kit only: the three great
 * arches (a profile extruded across the river, voussoir rings, parapets), abutment wing walls, the road
 * worn into the banks on both sides, alders and willows along the water.
 */

/** the bridge's ends on the banks (local z) and its width; the water surface (local y) */
const Z0 = -2.05;
const Z1 = 2.05;
const WIDTH = 0.11;
const WATER = 0.22;
const STONE = 0x8a877e;
const ROAD = 0x7a7258;

/**
 * The bridge along +z at x = 0 (after hobbiton's archBridge, in the same door-plane trick of `extrude`: rot
 * [−90, 0, 90] maps the outline (p, q) to (−y, q, −p) — p = −s runs along +z, q is up, the extrusion along
 * −x): a side profile with a gentle hump over three great segmental arches springing from the water, a ring of
 * voussoirs proud of both faces round every arch, parapets, and pointed cutwaters on the two river piers.
 */
function bridge(k: ProxyKit): void {
  const L = Z1 - Z0;
  const crown = 0.78;
  const rise = 0.27;
  const y0 = Math.min(k.ground(0, Z0), k.ground(0, Z1), WATER) - 0.3;
  const e0 = k.ground(0, Z0) + 0.012;
  const e1 = k.ground(0, Z1) + 0.012;
  const deck = (sk: number) => {
    const t = sk / L;
    return e0 + (e1 - e0) * t + (crown - (e0 + e1) / 2) * Math.sin(t * Math.PI) ** 0.7;
  };
  const n = 12;
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) out.push([-(i / n) * L, deck((i / n) * L) - y0]);
  out.push([-L, 0]);
  const arches = 3;
  const span = (L * 0.76) / arches;
  const pier = (L - span * arches) / (arches + 1);
  const spring = WATER - 0.02 - y0;
  const arcPts = (sa: number, rr: number, m: number): V2[] => {
    const pts: V2[] = [];
    for (let j = 0; j <= m; j++) {
      const th = (j / m) * Math.PI;
      pts.push([-(sa + span / 2 + Math.cos(th) * (span / 2 + rr)), spring + Math.sin(th) * (rise + rr)]);
    }
    return pts;
  };
  for (let a = arches - 1; a >= 0; a--) {
    const sa = pier + a * (span + pier);
    out.push([-(sa + span), 0], [-(sa + span), spring]);
    for (let j = 1; j < 14; j++) {
      const th = (j / 14) * Math.PI;
      out.push([-(sa + span / 2 + (Math.cos(th) * span) / 2), spring + Math.sin(th) * rise]);
    }
    out.push([-sa, spring], [-sa, 0]);
  }
  out.push([0, 0]);
  const rot: [number, number, number] = [-90, 0, 90];
  k.extrude('weathered', out, WIDTH, { at: [WIDTH / 2, y0, Z0], rot, color: STONE, grain: 0.75 });
  const vr = 0.035;
  for (let a = 0; a < arches; a++) {
    const sa = pier + a * (span + pier);
    const ring: V2[] = [...arcPts(sa, vr, 14), ...arcPts(sa, 0, 14).reverse()];
    for (const side of [1, -1]) k.extrude('weathered', ring, 0.005, { at: [side > 0 ? WIDTH / 2 + 0.005 : -WIDTH / 2, y0, Z0], rot, color: STONE, shade: 1.16, grain: 0.9, lod: 0 });
  }
  // parapets: a coping strip along each edge of the deck
  const strip: V2[] = [];
  for (let i = 0; i <= n; i++) strip.push([-(i / n) * L, deck((i / n) * L) - 0.004 - y0]);
  for (let i = n; i >= 0; i--) strip.push([-(i / n) * L, deck((i / n) * L) + 0.026 - y0]);
  for (const side of [1, -1]) k.extrude('weathered', strip, 0.012, { at: [side > 0 ? WIDTH / 2 + 0.002 : -WIDTH / 2 + 0.01, y0, Z0], rot, color: STONE, shade: 0.9, grain: 0.6, lod: 0 });
  // cutwaters: pointed noses on both faces of the river piers, up to the springing line and capped
  for (let a = 1; a < arches; a++) {
    const zm = Z0 + a * (span + pier) + pier / 2;
    for (const side of [1, -1]) {
      const nose: V2[] = [
        [0, zm - pier / 2],
        [side * 0.09, zm],
        [0, zm + pier / 2],
      ].map(([x, z]) => [x + side * (WIDTH / 2 - 0.005), z] as V2);
      const pts = side > 0 ? nose : [...nose].reverse();
      k.extrude('weathered', pts, WATER + 0.14 - y0, { at: [0, y0, 0], taper: 0, color: STONE, shade: 0.95, grain: 0.75, lod: 0 });
    }
  }
}

function buildLastBridge(k: ProxyKit): void {
  bridge(k);
  // abutments: wing walls splaying out from both ends into the banks
  for (const zEnd of [Z0, Z1]) {
    const s = Math.sign(zEnd);
    for (const side of [-1, 1]) {
      const a: V2 = [side * (WIDTH / 2 + 0.005), zEnd - s * 0.1];
      const b: V2 = [side * (WIDTH / 2 + 0.14), zEnd + s * 0.14];
      const top = k.ground(0, zEnd) + 0.03;
      const ol: V2[] = [a, b, [b[0] + side * 0.03, b[1]], [a[0] + side * 0.03, a[1]]];
      k.extrude('weathered', ol, 0.001, { followGround: true, at: [0, top - Math.max(...ol.map(([x, z]) => k.ground(x, z))), 0], color: STONE, shade: 0.92, grain: 0.7, lod: 0 });
    }
  }
  // the East Road worn into both banks, running on from the bridge ends
  for (const s of [-1, 1]) {
    const z0 = s < 0 ? Z0 : Z1;
    const path: V2[] = [
      [0, z0 + s * 0.02],
      [0.02 * s, z0 + s * 0.4],
      [0.07 * s, z0 + s * 0.8],
    ];
    decal(k, path, 0.05, { fam: 'foliage', color: ROAD, step: 0.1, lift: 0.004, jitter: 0.25, gaps: 0, grain: 0.4 });
  }
  // alders and willows along the water's edges, clear of the bridge
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = -1.6 + i * 0.5 + (k.r() - 0.5) * 0.25;
      if (Math.abs(x) < 0.25) continue;
      const z = s * (1.35 + k.r() * 0.35);
      k.tree(k.r() < 0.5 ? 'willow' : 'oak', x, z, { crownKm: 0.05 + 0.03 * k.r() });
    }
}

export default defineLandmark({
  id: 'last-bridge',
  placeId: 'last-bridge',
  tier: 'B',
  content: 'v2',
  headingDeg: 300,
  lodPx: [50, 14],
  vegetationExclusion: [
    { at: [0, Z0 - 0.6], r: 0.7 },
    { at: [0, Z1 + 0.6], r: 0.7 },
  ],
  proxy: buildLastBridge,
  annotation: {
    title: 'The Last Bridge',
    subtitle: 'over the Hoarwell',
    blurb: 'Three stone arches carrying the East Road over the Mitheithel, the last bridge before Rivendell.',
  },
  bookmarks: [
    {
      id: 'last-bridge-close',
      distanceKm: 18,
      elevationDeg: 4,
      azimuthDeg: 205,
      fov: 9,
      lift: 0.3,
      tod: 14.6,
      note: 'hero (mid, 18 km, long lens): from downstream, low over the Hoarwell in the afternoon sun — the three great grey arches of the old bridge across the wide water, the East Road worn into both banks, alders and willows on the shores, the valley walls rising behind',
    },
  ],
});
