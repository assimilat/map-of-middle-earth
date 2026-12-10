import { hashString, rand } from '../core/rng.ts';
import type { Place, World } from '../world/World.ts';
import { contentEnabled } from '../world/framePreset.ts';
import type { ProxyKit } from './kit/ProxyKit.ts';
import type { FamilyId } from '../materials/families.ts';
import { defineLandmark, type LandmarkDefinition, type V2 } from './types.ts';

/**
 * Canon markers (full-frame content, layer 'v2'): the canon settlements, fortresses, towers, ruins,
 * beacons and road crossings that have no hand-built landmark, as small kit landmarks generated from the
 * bake's `markers.json` (tools/bake/bake/markers.py: ME-GIS canon point layers only, ORIGIN = ''; never the
 * ICE / MERP rows). Landmarks declare, systems realize: each marker is an ordinary LandmarkDefinition
 * (synthetic place, kit proxy, its own budget) and goes through the one landmark build.
 *
 * Scale: the landmarks' design scale (a house ≈ 0.1–0.2 km, as Bree's), so a marker reads in a close or
 * regional shot and vanishes into the ground texture in a wide one: never a map pin. Styles follow the
 * book's cultures by where the marker lies: the Shire (low thatch and turf-roofed smials), Eriador and the
 * north (plaster and thatch), Rohan (timber halls under thatch), Gondor (white stone under slate), the
 * south (flat-roofed ochre plaster).
 *
 * Markers that fall on a named landmark (within its footprint) are skipped: the landmark is the place.
 */

export type MarkerKind = 'city' | 'haven' | 'town' | 'hamlet' | 'fortress' | 'tower' | 'beacon' | 'ruin' | 'barrow' | 'manor' | 'bridge' | 'ford';

export interface MarkerRecord {
  id: string;
  kind: MarkerKind;
  name: string | null;
  /** world [X, Z] */
  at: [number, number];
  src: string;
  /** crossings: the road's bearing at the crossing (unused: bridges span the processed river) */
  headingDeg?: number;
}

/** per-kind footprint (km: vegetation clearing, skip radius) and budget (data/tour/shotlist.json style) */
const KIND: Record<MarkerKind, { footprint: number; lod0Tris: number; lights: number; label: string }> = {
  city: { footprint: 2.4, lod0Tris: 16000, lights: 24, label: 'City' },
  haven: { footprint: 2.4, lod0Tris: 16000, lights: 24, label: 'Haven' },
  town: { footprint: 1.6, lod0Tris: 9000, lights: 14, label: 'Town' },
  hamlet: { footprint: 0.8, lod0Tris: 3000, lights: 5, label: 'Hamlet' },
  fortress: { footprint: 1.6, lod0Tris: 9000, lights: 8, label: 'Fortress' },
  tower: { footprint: 0.5, lod0Tris: 2500, lights: 3, label: 'Tower' },
  beacon: { footprint: 0.5, lod0Tris: 3000, lights: 1, label: 'Beacon' },
  ruin: { footprint: 1.2, lod0Tris: 5000, lights: 0, label: 'Ruin' },
  barrow: { footprint: 0.8, lod0Tris: 3000, lights: 0, label: 'Barrow' },
  manor: { footprint: 0.8, lod0Tris: 4000, lights: 4, label: 'House' },
  bridge: { footprint: 0.4, lod0Tris: 6000, lights: 0, label: 'Bridge' },
  ford: { footprint: 0.4, lod0Tris: 3000, lights: 0, label: 'Ford' },
};

type Style = 'shire' | 'north' | 'rohan' | 'gondor' | 'south';

interface Palette {
  walls: FamilyId;
  wall: number[];
  roof: FamilyId;
  roofs: number[];
  roofKind: 'gable' | 'hip' | 'flat';
  pitch: number;
  stone: number;
}

const PALETTES: Record<Style, Palette> = {
  shire: { walls: 'plaster', wall: [0xb8a888, 0xc2b08e, 0xa99878], roof: 'thatch', roofs: [0x8a7650, 0x7c6a48, 0x93805a], roofKind: 'gable', pitch: 46, stone: 0x8a8274 },
  north: { walls: 'plaster', wall: [0x9a8668, 0x8c7a5e, 0xa08c6c], roof: 'thatch', roofs: [0x5a4a36, 0x4f4232, 0x645238], roofKind: 'gable', pitch: 50, stone: 0x6f675b },
  rohan: { walls: 'wood', wall: [0x7d6548, 0x6e5940, 0x86704f], roof: 'thatch', roofs: [0x8c7442, 0x7e6a3e, 0x967c48], roofKind: 'gable', pitch: 48, stone: 0x77705f },
  gondor: { walls: 'stone', wall: [0xd6d0c2, 0xcbc4b4, 0xdcd6c8], roof: 'slate', roofs: [0x4a4d55, 0x44464c, 0x52545b], roofKind: 'hip', pitch: 34, stone: 0xc8c1b0 },
  south: { walls: 'plaster', wall: [0xc9a676, 0xbf9a68, 0xd2b182], roof: 'plaster', roofs: [0xb89462, 0xc4a070], roofKind: 'flat', pitch: 0, stone: 0xb09068 },
};

/** the culture of a marker by its canonical position (ME-GIS km) */
function styleAt(xKm: number, yKm: number): Style {
  if (yKm < 470) return 'south';
  if (xKm > 440 && xKm < 575 && yKm > 990 && yKm < 1100) return 'shire';
  if (xKm > 760 && xKm < 1000 && yKm > 690 && yKm < 860) return 'rohan';
  if (yKm < 700 && xKm > 700) return 'gondor';
  return 'north';
}

const DEG = Math.PI / 180;

/** Build the marker landmarks for a world (adds their synthetic places to `world.places`). */
export function markerLandmarks(world: World): LandmarkDefinition[] {
  if (!contentEnabled('v2') || !world.markers.length) return [];
  const named = [...world.places.values()].filter((p) => p.kind !== 'marker');
  const out: LandmarkDefinition[] = [];
  for (const m of world.markers) {
    if (world.places.has(m.id)) continue;
    let [x, z] = m.at;
    let riverBearing = 0;
    let crossing: { halfWidth: number; level: number } | null = null;
    if (m.kind === 'bridge' || m.kind === 'ford') {
      const r = nearestRiver(world, x, z);
      if (!r || r.d > 3) continue;
      [x, z] = [r.x, r.z];
      riverBearing = r.bearing;
      crossing = { halfWidth: r.halfWidth, level: r.level };
    }
    const spec = KIND[m.kind];
    if (named.some((p) => Math.min(Math.hypot(p.x - x, p.z - z), Math.hypot(p.cx - x, p.cz - z)) < (p.footprintKm ?? 5) / 2 + spec.footprint / 2 + 1)) continue;
    const [cxKm, cyKm] = world.spec.worldToKm(x, z);
    world.places.set(m.id, {
      id: m.id,
      name: m.name ?? spec.label,
      kind: 'marker',
      tier: 'B',
      canonical: [cxKm, cyKm],
      src: m.src,
      footprintKm: spec.footprint,
      content: 'v2',
      x,
      z,
      cx: x,
      cz: z,
    });
    const style = styleAt(cxKm, cyKm);
    const seed = hashString(m.id);
    const groundY = world.heights.sample(x, z);
    out.push(
      defineLandmark({
        id: m.id,
        placeId: m.id,
        tier: 'B',
        content: 'v2',
        headingDeg: crossing ? riverBearing : Math.floor(rand(seed, 0, 1) * 360),
        budget: { lod0Tris: spec.lod0Tris, lights: spec.lights },
        // LOD0 only (every part `lod: 0`): a marker draws whole until it is a few pixels across, then nothing
        lodPx: [5, 2.5],
        vegetationExclusion: spec.footprint / 2,
        annotation: { title: m.name ?? spec.label, subtitle: `${spec.label} (canon point, ME-GIS)` },
        proxy: (k) => PROXIES[m.kind](k, { style, pal: PALETTES[style], seed, crossing, waterLocal: crossing ? crossing.level - groundY : 0 }),
      }),
    );
  }
  return out;
}

/** the nearest processed river line to (x, z): projected point, bearing of its course, half width, level */
function nearestRiver(world: World, x: number, z: number): { x: number; z: number; d: number; bearing: number; halfWidth: number; level: number } | null {
  const R = world.spec.json.rivers;
  let best: { x: number; z: number; d: number; bearing: number; halfWidth: number; level: number } | null = null;
  for (const r of world.rivers) {
    if (r.cls === 'stream') continue;
    const P = r.points;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i];
      const [bx, bz] = P[i + 1];
      const ex = bx - ax;
      const ez = bz - az;
      const l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
      const px = ax + ex * t;
      const pz = az + ez * t;
      const d = Math.hypot(x - px, z - pz);
      if (best && d >= best.d) continue;
      const lv = r.level ? r.level[i] + (r.level[i + 1] - r.level[i]) * t : world.heights.sample(px, pz, 'base');
      best = {
        x: px,
        z: pz,
        d,
        bearing: ((Math.atan2(ex, -ez) / DEG) % 360 + 360) % 360,
        halfWidth: Math.max((R.ribbonScale * r.widthKm) / 2, Math.max(r.widthKm / 2, 0.5) + R.ribbonMarginKm),
        level: lv,
      };
    }
  }
  return best;
}

interface Ctx {
  style: Style;
  pal: Palette;
  seed: number;
  crossing: { halfWidth: number; level: number } | null;
  /** the river surface in local y (crossings) */
  waterLocal: number;
}

const pick = <T,>(a: T[], u: number): T => a[Math.floor(u * a.length) % a.length];

/** a house of the marker's culture at local (x, z); `big` scales a hall */
function house(k: ProxyKit, c: Ctx, x: number, z: number, yaw: number, big = 1, lit = true): void {
  const u = k.r();
  const w = (0.11 + 0.08 * k.r()) * big;
  const d = (0.07 + 0.04 * k.r()) * big;
  const h = (c.style === 'shire' ? 0.045 : c.style === 'gondor' || c.style === 'south' ? 0.075 : 0.06) * big;
  k.house(c.pal.walls, c.pal.roof, w, d, h, {
    at: [x, 0, z],
    rot: [0, yaw, 0],
    roof: c.pal.roofKind,
    pitch: c.pal.pitch || undefined,
    color: pick(c.pal.wall, u),
    roofColor: pick(c.pal.roofs, k.r()),
    plinthColor: c.pal.stone,
    windows: lit ? { count: 2, on: 0.5, sides: 1 } : undefined,
    // dug into slopes on a turf terrace bank (never a tall plinth pillar on a hillside)
    dig: 0.9,
    bank: { color: 0x6b7a46 },
    lod: 0,
  });
}

/** houses scattered round the centre (a ring `r0`…`r1`), facing the centre loosely */
function cluster(k: ProxyKit, c: Ctx, n: number, r0: number, r1: number, lit: number): void {
  k.scatter(
    { annulus: { at: [0, 0], r0, r1 } },
    n,
    (i, x, z) => {
      const yaw = (Math.atan2(x, z) / DEG + (k.r() - 0.5) * 30) % 360;
      house(k, c, x, z, yaw, 1, i < lit);
    },
    { minSpacing: 0.2 },
  );
}

/** a smial: a turfed mound in the hillside with a round door (the Shire) */
function smial(k: ProxyKit, x: number, z: number): void {
  k.mound('foliage', 0.09, 0.05, { at: [x, 0, z], color: 0x5f7a3e, seg: 8, lod: 0 });
  k.cylinder('wood', 0.018, 0.018, 0.006, { at: [x, k.ground(x, z + 0.085) + 0.02, z + 0.085], rot: [90, 0, 0], seg: 8, color: 0x2f5a3a, lod: 0 });
}

function trees(k: ProxyKit, n: number, r: number, kind: 'oak' | 'conifer' | 'poplar' | 'scrub' = 'oak'): void {
  for (let i = 0; i < n; i++) {
    const a = k.r() * 360 * DEG;
    const rr = r * (0.6 + 0.4 * k.r());
    k.tree(kind, Math.sin(a) * rr, -Math.cos(a) * rr, { crownKm: 0.04 + 0.03 * k.r() });
  }
}

/** a closed ring of `n` wall runs round the centre, radius R (± jitter) */
function ringWall(k: ProxyKit, fam: FamilyId, R: number, n: number, h: number, color: number): V2[] {
  const ring: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360 * DEG;
    const r = R * (0.88 + 0.2 * k.r());
    ring.push([Math.sin(a) * r, -Math.cos(a) * r]);
  }
  k.wallPath(fam, [...ring, ring[0]], h, 0.04, { followGround: true, step: 0.25, color, lod: 0 });
  return ring;
}

const PROXIES: Record<MarkerKind, (k: ProxyKit, c: Ctx) => void> = {
  hamlet(k, c) {
    cluster(k, c, 4, 0.05, 0.3, 2);
    trees(k, 4, 0.4, c.style === 'south' ? 'scrub' : 'oak');
  },
  town(k, c) {
    if (c.style === 'shire') {
      cluster(k, c, 6, 0.08, 0.5, 4);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * 360 * DEG + k.r();
        smial(k, Math.sin(a) * 0.62, -Math.cos(a) * 0.62);
      }
      trees(k, 8, 0.7);
      return;
    }
    house(k, c, 0, 0, k.r() * 360, 1.6, true); // the hall / the inn at the crossroads
    cluster(k, c, 11, 0.18, 0.65, 7);
    if (c.style !== 'south') trees(k, 6, 0.8, c.style === 'rohan' ? 'poplar' : 'oak');
  },
  manor(k, c) {
    house(k, c, 0, 0, k.r() * 360, 1.5, true);
    house(k, c, 0.22, 0.12, k.r() * 360, 0.7, false);
    trees(k, 10, 0.4);
  },
  city(k, c) {
    walledTown(k, c, 0.95, 20);
  },
  haven(k, c) {
    walledTown(k, c, 0.85, 18);
    // a harbour light-tower on the wall: havens keep a light
    k.tower(c.style === 'south' ? 'plaster' : 'stone', 0.05, 0.3, { at: [0, 0, -0.9], seat: true, sides: 8, roof: 'cone', roofFam: c.pal.roof, roofColor: c.pal.roofs[0], color: c.pal.stone, lod: 0 });
    k.light([0, 0.34, -0.9], { kind: 'lamp', color: 0xffc070, intensity: 2, radius: 0.025 });
  },
  fortress(k, c) {
    const dark = c.style !== 'gondor' && c.style !== 'rohan';
    const fam: FamilyId = dark ? 'darkStone' : 'stone';
    const col = dark ? 0x4a4642 : c.pal.stone;
    const ring = ringWall(k, fam, 0.5, 6, 0.1, col);
    for (const p of ring.filter((_, i) => i % 2 === 0)) k.tower(fam, 0.05, 0.15, { at: [p[0], 0, p[1]], seat: true, sides: 6, roof: 'none', color: col, lod: 0 });
    k.tower(fam, 0.11, 0.42, { at: [0, 0, 0], seat: true, sides: 6, roof: 'none', color: col, windows: { rows: 2, count: 3 }, lod: 0 });
    house(k, c, 0.22, 0.18, k.r() * 360, 1, true);
  },
  tower(k, c) {
    const fam: FamilyId = c.style === 'south' ? 'plaster' : 'stone';
    k.tower(fam, 0.05, 0.36, { at: [0, 0, 0], seat: true, sides: 8, taper: 0.12, roof: 'cone', roofFam: c.pal.roof, roofColor: c.pal.roofs[0], color: c.pal.stone, windows: { rows: 1, count: 2 }, lod: 0 });
    k.wall(fam, [-0.12, 0.1], [0.12, 0.1], 0.04, 0.025, { color: c.pal.stone, seat: true, lod: 0 });
  },
  beacon(k, c) {
    // a bare crag top: a stone platform, the stacked timber pile, a watch-hut (the beacon-wardens)
    k.rock('weathered', 0.12, { at: [0, 0.02, 0], squash: 0.45, detail: 0.5, seat: 'mean', color: 0x7b766c, lod: 0 });
    const g = k.ground(0, 0);
    k.cylinder('stone', 0.07, 0.08, 0.03, { at: [0, g + 0.03, 0], seg: 8, color: c.pal.stone, lod: 0 });
    k.cone('wood', 0.045, 0.08, { at: [0, g + 0.06, 0], seg: 6, color: 0x5a4632, lod: 0 });
    house(k, c, 0.17, 0.1, k.r() * 360, 0.6, false);
    k.light([0, g + 0.13, 0], { kind: 'beacon', color: 0xffa040, intensity: 3, radius: 0.05 });
  },
  ruin(k, c) {
    const col = c.style === 'south' ? 0xa88e6c : 0x8f897c;
    // broken wall runs of a fallen town, the stump of a tower, fallen blocks
    for (let i = 0; i < 6; i++) {
      const a = k.r() * 360 * DEG;
      const r = 0.15 + 0.5 * k.r();
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r;
      const b = k.r() * 180 * DEG;
      const L = 0.1 + 0.2 * k.r();
      k.wall('weathered', [x, z], [x + Math.cos(b) * L, z + Math.sin(b) * L], 0.02 + 0.05 * k.r(), 0.025, { color: col, seat: true, lod: 0 });
    }
    k.tower('weathered', 0.06, 0.12 + 0.08 * k.r(), { at: [0.05, 0, -0.05], seat: true, sides: 7, roof: 'none', color: col, lod: 0 });
    for (let i = 0; i < 8; i++) {
      const a = k.r() * 360 * DEG;
      const r = 0.6 * k.r();
      k.box('weathered', 0.03, 0.02, 0.02, { at: [Math.sin(a) * r, 0, -Math.cos(a) * r], rot: [0, k.r() * 180, 0], seat: 'mean', color: col, lod: 0 });
    }
    trees(k, 3, 0.5, 'scrub');
  },
  barrow(k) {
    // a great grassed mound ringed by standing stones
    k.mound('foliage', 0.22, 0.09, { at: [0, 0, 0], color: 0x6a7a48, seg: 12, lod: 0 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 360 * DEG;
      k.box('weathered', 0.02, 0.05 + 0.02 * k.r(), 0.014, { at: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], rot: [0, -a / DEG, 0], seat: true, color: 0x8d887c, lod: 0 });
    }
  },
  bridge(k, c) {
    const x = c.crossing!.halfWidth + 0.12;
    // the deck just clears the water and runs into the lower bank (a high bank swallows its end)
    const y = Math.max(c.waterLocal + 0.06, Math.min(k.ground(-x, 0), k.ground(x, 0)) + 0.01);
    const arches = Math.max(3, Math.min(10, Math.round((2 * x) / 0.3)));
    k.bridge('stone', [-x, y, 0], [x, y, 0], { width: 0.07, arches, color: c.style === 'gondor' ? c.pal.stone : 0x8a8274, lod: 0 });
  },
  ford(k, c) {
    // a line of flat stepping stones across the shallows, a cairn on each bank
    const x = c.crossing!.halfWidth;
    const n = Math.max(4, Math.min(14, Math.round((2 * x) / 0.09)));
    for (let i = 0; i <= n; i++) {
      const t = -x + (2 * x * i) / n;
      k.box('weathered', 0.03, 0.012, 0.024, { at: [t, c.waterLocal - 0.006, (k.r() - 0.5) * 0.03], rot: [0, k.r() * 40, 0], color: 0x8a8578, lod: 0 });
    }
    for (const s of [-1, 1]) k.cone('weathered', 0.03, 0.05, { at: [s * (x + 0.15), 0, 0.04], seat: 'mean', seg: 5, color: 0x7f7a6e, lod: 0 });
  },
};

/** a walled town: an irregular ring wall, a citadel tower, houses inside */
function walledTown(k: ProxyKit, c: Ctx, R: number, n: number): void {
  const fam: FamilyId = c.style === 'south' ? 'plaster' : c.style === 'rohan' ? 'wood' : 'stone';
  ringWall(k, fam, R, 9, 0.08, c.style === 'rohan' ? 0x7a6248 : c.pal.stone);
  k.tower(fam, 0.08, c.style === 'rohan' ? 0.2 : 0.5, { at: [0, 0, 0], seat: true, sides: 8, roof: 'cone', roofFam: c.pal.roof, roofColor: c.pal.roofs[0], color: c.pal.stone, windows: { rows: 2, count: 3 }, lod: 0 });
  cluster(k, c, n, 0.2, R * 0.8, Math.round(n * 0.55));
}
