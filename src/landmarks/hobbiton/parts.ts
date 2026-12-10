import { Euler, Matrix4, Vector3 } from 'three/webgpu';
import { type FamilyId, type LodLevel, type ProxyKit, SINK } from '../kit/ProxyKit.ts';
import { Geo, prismGeo, triFacing } from '../kit/geom.ts';
import type { V2, V3 } from '../types.ts';

/**
 * Hobbiton kit helpers (local km, heading 0: x east, z south). Pure functions of their arguments and the
 * kit's ground — no module state. Weathertop and the Grey Havens also use the generic plane helpers
 * (`archOutline`, `planeRot`); they belong in the kit (ProxyKit) once it grows a ground-draped ribbon and
 * a vertical-panel primitive (contract request).
 */

const DEG = Math.PI / 180;

/** timber of posts and door frames, brick of chimneys, the ochre plaster of hobbit-hole fronts */
export const TIMBER = 0x7a5a3a;
/** the dark weathered timber ring round a round door */
export const DOOR_RING = 0x4a3a28;
export const BRICK = 0x6e4e3e;
/**
 * (S4 W5: muted, darker ochre within ≈ 15 % of the grass's luminance — the S3 fronts read as orange halos,
 * the first W5 ones as saturated plaques by day and pale porcelain under the moon)
 */
export const OCHRE = [0x8a7350, 0x927a58, 0x86704f, 0x8e7656, 0x84704e];
/** round painted doors: green (Bag End), yellow, red, blue */
export const DOORS = [0x2f5d3a, 0xd9a441, 0x8e2f25, 0x3c5f8c];
/**
 * turf of the Hill: the banks of the holes continue the terrain's grass (sampled from the rendered Hill
 * under the golden grade, so the banks read as the hillside, never as lighter caps)
 */
export const TURF = 0x4c7630;
export const LAWN = 0x4f7830;
/**
 * the fill under a garden terrace: a grassy bank in the lawn's green (S4 W5: the S3 dry-stone fronts read as
 * pedestals, a darker bank as a dark shelf under every front)
 */
export const BANK = 0x557a32;
/** warm window glow; the yellow-painted frames of the round windows (muted) */
export const WARM = 0xf0a850;
export const WINDOW_FRAME = 0xa88c4a;
/** hedges: dense green, a little darker than the grass (S4 W5: lighter — darker ones read as stitches) */
export const HEDGE = 0x46682a;
/** lanes: olive-brown worn soil (≤ 15 % luminance contrast to the grass), their worn grassy verges */
export const LANE = 0x6f6a48;
export const VERGE = 0x5e6c34;
/** the mossy turf lip along a garden terrace's edge */
export const MOSS = 0x55702c;
/** pale weathered timber of picket fences */
export const PICKET = 0xb39d78;

/** unit vector a house with yaw `deg` faces (its local +z) */
export function facing(deg: number): V2 {
  return [Math.sin(deg * DEG), Math.cos(deg * DEG)];
}

/** the local fall line at (x, z): yaw (deg) that points a house's +z downhill, and the slope */
export function fallLine(k: ProxyKit, x: number, z: number): { yaw: number; slope: number } {
  const e = 0.06;
  const gx = (k.ground(x + e, z) - k.ground(x - e, z)) / (2 * e);
  const gz = (k.ground(x, z + e) - k.ground(x, z - e)) / (2 * e);
  return { yaw: (Math.atan2(-gx, -gz) * 180) / Math.PI, slope: Math.hypot(gx, gz) };
}

/** unit ground normal at (x, z) */
export function groundNormal(k: ProxyKit, x: number, z: number, e = 0.03): V3 {
  const gx = (k.ground(x + e, z) - k.ground(x - e, z)) / (2 * e);
  const gz = (k.ground(x, z + e) - k.ground(x, z - e)) / (2 * e);
  const l = Math.hypot(gx, 1, gz);
  return [-gx / l, 1 / l, -gz / l];
}

/** Euler XYZ angles (degrees) of the rotation taking the part axes x, y, z onto X, Y, Z */
export function basisRot(X: V3, Y: V3, Z: V3): V3 {
  const m = new Matrix4().makeBasis(new Vector3(...X), new Vector3(...Y), new Vector3(...Z));
  const e = new Euler().setFromRotationMatrix(m, 'XYZ');
  return [e.x / DEG, e.y / DEG, e.z / DEG];
}

const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * The floor height the kit gives a SEATED house (ProxyKit.house: the minimum ground under its corners and
 * centre, or dug in at most `dig` wall heights on the uphill side), so parts can be placed on its front.
 */
export function houseFloor(k: ProxyKit, at: V2, w: number, d: number, h: number, yawDeg: number, dig: number): number {
  const c = Math.cos(yawDeg * DEG);
  const s = Math.sin(yawDeg * DEG);
  const loc = (x: number, z: number): V2 => [at[0] + x * c + z * s, at[1] - x * s + z * c];
  const gs = [loc(-w / 2, -d / 2), loc(w / 2, -d / 2), loc(w / 2, d / 2), loc(-w / 2, d / 2)].map(([x, z]) => k.ground(x, z));
  const gc = k.ground(at[0], at[1]);
  const gMin = Math.min(...gs, gc);
  const gMax = Math.max(...gs, gc);
  return Math.max(gMin, gMax - dig * h) - SINK;
}

/**
 * A disk / ring facing along the horizontal direction of yaw `deg` (a house front's +z): a cylinder whose
 * axis is turned from +y to that direction (rot z 90° takes +y to −x, then the yaw turns −x onto it).
 */
export function faceRot(deg: number): V3 {
  return [0, deg + 90, 90];
}

/**
 * Euler XYZ angles (degrees) that stand an `extrude` outline up in a vertical plane facing yaw `deg`:
 * Ry(yaw)·Rx(90°) — outline (u, −v) → right u, up v; the extrusion runs along the facing direction.
 */
export function planeRot(deg: number): V3 {
  const m = new Matrix4().makeRotationY(deg * DEG).multiply(new Matrix4().makeRotationX(Math.PI / 2));
  const e = new Euler().setFromRotationMatrix(m, 'XYZ');
  return [e.x / DEG, e.y / DEG, e.z / DEG];
}

/** a round-headed outline (u, −v) in the door plane: width w, springing at hs, crown at h, foot buried */
export function archOutline(w: number, hs: number, h: number, foot = 0.03, n = 10): V2[] {
  const out: V2[] = [
    [-w / 2, foot],
    [w / 2, foot],
    [w / 2, -hs],
  ];
  for (let i = 1; i < n; i++) {
    const a = (i / n) * Math.PI;
    out.push([(Math.cos(a) * w) / 2, -(hs + Math.sin(a) * (h - hs))]);
  }
  out.push([-w / 2, -hs]);
  return out;
}

/**
 * A smial facade outline (u, −v) in the door plane: half width `hw`, straight sides to `hs`, then a low
 * rounded "eyebrow" (steep at the ends, flat over the crown) up to `crown`; foot 0.004 below y = 0.
 */
export function eyebrow(hw: number, hs: number, crown: number, n = 12): V2[] {
  const out: V2[] = [
    [-hw, 0.004],
    [hw, 0.004],
  ];
  for (let i = 0; i <= n; i++) {
    const u = 1 - (2 * i) / n;
    out.push([u * hw, -(hs + (crown - hs) * Math.max(0, 1 - u * u) ** 0.7)]);
  }
  return out;
}

/**
 * A strip lying IN the ground along a local polyline (lanes, tracks, ditches): short thin planks, each in
 * the local ground's tangent plane (pitched along the path AND rolled across it), its top `lift` above
 * the terrain; plank widths, sideways offsets and shades jittered and the odd plank dropped, so the
 * verges break up into the grass — no curbs, nothing standing proud of the ground.
 */
export function decal(k: ProxyKit, path: V2[], width: number, o: { fam?: FamilyId; color?: number; step?: number; lift?: number; jitter?: number; gaps?: number; lod?: LodLevel; grain?: number } = {}): void {
  const step = o.step ?? 0.05;
  // (thin: at close range a thicker strip showed its edges as a raised plank track)
  const thick = 0.003;
  const lift = o.lift ?? 0.0015;
  const jit = o.jitter ?? 1;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < n; j++) {
      const u1 = k.r(21);
      const u2 = k.r(22);
      const u3 = k.r(23);
      const u4 = k.r(24);
      if (u4 < (o.gaps ?? 0.05)) continue;
      const x0 = ax + ((bx - ax) * j) / n;
      const z0 = az + ((bz - az) * j) / n;
      const x1 = ax + ((bx - ax) * (j + 1)) / n;
      const z1 = az + ((bz - az) * (j + 1)) / n;
      // (a plank straddling the edge of a terrain cut would stand on end in the dug garden: drop it)
      if (Math.abs(k.ground(x1, z1) - k.ground(x0, z0)) > Math.hypot(x1 - x0, z1 - z0) * 1.2) continue;
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      const my = k.ground(mx, mz);
      const Z = norm([x1 - x0, k.ground(x1, z1) - k.ground(x0, z0), z1 - z0]);
      const nn = groundNormal(k, mx, mz);
      const d = nn[0] * Z[0] + nn[1] * Z[1] + nn[2] * Z[2];
      const Y = norm([nn[0] - Z[0] * d, nn[1] - Z[1] * d, nn[2] - Z[2] * d]);
      const X = cross(Y, Z);
      const w = width * (1 - 0.25 * jit + 0.4 * jit * u1);
      const off = (u2 - 0.5) * 0.3 * jit * width;
      const L = Math.hypot(x1 - x0, z1 - z0) * 1.02 + 0.006;
      const s = lift - thick;
      k.box(o.fam ?? 'weathered', w, thick, L, {
        at: [mx + X[0] * off + Y[0] * s, my + X[1] * off + Y[1] * s, mz + X[2] * off + Y[2] * s],
        rot: basisRot(X, Y, Z),
        color: o.color ?? LANE,
        shade: 1 + (u3 - 0.5) * 0.1 * jit,
        grain: o.grain ?? 0.55,
        lod: o.lod ?? 0,
      });
    }
  }
}

/** a lane of worn soil lying in the ground (see `decal`), fading into the grass through a broken verge */
export function lane(k: ProxyKit, path: V2[], width = 0.036): void {
  // (top 4 m above the heightfield: the rendered terrain triangles may stand a little above the bilinear
  // height on steep convex ground, and a lower strip breaks up into dashes there)
  // S4 W5: short, barely jittered planks (0.035 km; the verge 0.07) so the strip follows the ground as one
  // worn ribbon — the S3 0.09 km planks stepped down the Hill like a LEGO track; on the foliage family (the
  // weathered stone family's grime warmed the soil to a salmon track under the golden grade)
  decal(k, path, width * 1.6, { fam: 'foliage', color: VERGE, gaps: 0.08, jitter: 0.3, step: 0.07, lift: 0.0032, grain: 0.6 });
  decal(k, path, width, { fam: 'foliage', color: LANE, gaps: 0, jitter: 0.05, step: 0.035, lift: 0.004, grain: 0.4 });
}

/**
 * A hedge along a local polyline: a thick clipped volume following the ground, its sides battered in (a
 * rounded-looking section, never a card), its shade broken from step to step — never a string of beads.
 */
export function hedge(k: ProxyKit, path: V2[], h = 0.022, t = 0.032): void {
  // segments ≤ 0.05 km, each a hump-sectioned prism lying along the ground between its ends (pitched with
  // the slope), its foot sunk 0.02 — plain placed parts: no seating contacts (the gate would read the sink
  // across a sloping hedge line as burial)
  const up: V3 = [0, 1, 0];
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05));
    for (let j = 0; j < n; j++) {
      const x0 = ax + ((bx - ax) * j) / n;
      const z0 = az + ((bz - az) * j) / n;
      const x1 = ax + ((bx - ax) * (j + 1)) / n;
      const z1 = az + ((bz - az) * (j + 1)) / n;
      const y0 = k.ground(x0, z0);
      const y1 = k.ground(x1, z1);
      // (nor a hedge segment pitched over the edge of a terrain cut)
      if (Math.abs(y1 - y0) > Math.hypot(x1 - x0, z1 - z0) * 1.2) continue;
      const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      const D = norm([x1 - x0, y1 - y0, z1 - z0]);
      const d = D[1];
      const U = norm([up[0] - D[0] * d, up[1] - D[1] * d, up[2] - D[2] * d]);
      const R = cross(U, D);
      const hh = h * (0.88 + 0.24 * k.r(46));
      const sec: V2[] = [
        [-t / 2, 0.02],
        [t / 2, 0.02],
        [t / 2, -hh * 0.45],
        [t * 0.38, -hh * 0.85],
        [0, -hh],
        [-t * 0.38, -hh * 0.85],
        [-t / 2, -hh * 0.45],
      ];
      k.extrude('foliage', sec, L + 0.004, { at: [x0 - D[0] * 0.002, y0 - D[1] * 0.002, z0 - D[2] * 0.002], rot: basisRot(R, D, [-U[0], -U[1], -U[2]]), color: HEDGE, shade: 0.88 + k.r(47) * 0.22, lod: 0 });
    }
  }
}

/** a picket fence standing on a level terrace at height `y`: a low rail with pointed pickets */
export function picket(k: ProxyKit, path: V2[], y: number, color = PICKET): void {
  k.wallPath('wood', path, 0.009, 0.003, { at: [0, y - 0.003, 0], color, crenel: { w: 0.0045, h: 0.012, gap: 0.013, shape: 'point', lod: 0 }, lod: 0 });
}

export interface HoleOpts {
  /** local ground position of the hole's front centre */
  at: V2;
  /** width of the ochre front, km */
  w: number;
  door: number;
  /** door radius, km */
  doorR?: number;
  facade?: number;
  windows?: number;
  chimney?: boolean;
  /** its round windows glow at night; `spark` also records a window light (EmissionSystem) */
  lit?: boolean;
  spark?: boolean;
  /** the terrace's front edge: a picket fence, a low hedge, both (fence with a hedge clump), or nothing */
  edge?: 'picket' | 'hedge' | 'none';
  /** the door stands open (swung in on its hinge onto the dark of the tunnel) */
  open?: boolean;
  /** turn from the fall line, degrees */
  turn?: number;
  shade?: number;
  /** terrace depth in front of the door (default 0.15 km, shallower on steep ground) and width factor */
  terrace?: number;
  terraceW?: number;
}

export interface Hole {
  door: V3;
  /** level of the terrace top */
  ty: number;
  /** facing direction and right-hand vector of the front */
  n: V2;
  r: V2;
  /** centre of the terrace's front edge (where its gate opens) */
  gate: V2;
  /** half width of the terrace */
  hw: number;
  /** how far the cut runs back into the hill from the front point (km) */
  back: number;
}

/**
 * Stone of the dug faces (retaining walls, hole fronts): warm grey sandstone rubble, a few shades. The
 * fronts are dry-stone revetments of the cut, never painted panels.
 */
export const DUG_STONE = [0x8e8270, 0x958873, 0x877b69, 0x91866f, 0x8a7f6c];
/** the dark of a tunnel seen through an open door */
export const TUNNEL = 0x2a231c;
/** brass of door knobs */
export const BRASS = 0xc9a14a;

/** a circle outline (u, −v) in the door plane round (cu, cy) — for `extrude` holes */
function circle(cu: number, cy: number, r: number, n = 20): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push([cu + Math.cos(a) * r, -(cy + Math.sin(a) * r)]);
  }
  return out;
}

/**
 * A retaining wall along the straight line a → b (local), its foot at `floor` and its top following the
 * ground on its outer side (+ `cope`), never lower than `floor + minH`; `thick` thick, centred on the line,
 * its inner face towards `inward` (a unit vector across the line). A coping course caps it. Landmark-local
 * geometry (Geo) for `k.geo`.
 */
function retainingWall(k: ProxyKit, a: V2, b: V2, floor: number, thick: number, inward: V2, o: { cope?: number; minH?: number; n?: number } = {}): { wall: Geo; coping: Geo } {
  const n = o.n ?? 8;
  const cope = o.cope ?? 0.006;
  const minH = o.minH ?? 0.008;
  const wall = new Geo();
  const coping = new Geo();
  const [ix, iz] = inward;
  const pts: { x: number; z: number; top: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    const gOut = Math.max(k.ground(x - ix * thick, z - iz * thick), k.ground(x, z));
    pts.push({ x, z, top: Math.max(floor + minH, gOut + cope) });
  }
  const y0 = floor - 0.012;
  const h2 = thick / 2;
  // inner face, outer face, top (as one strip each, flat-ish normals across)
  const inner: number[][] = [];
  const outer: number[][] = [];
  const top: number[][] = [];
  for (const p of pts) {
    inner.push([wall.v(p.x + ix * h2, y0, p.z + iz * h2, ix, 0, iz), wall.v(p.x + ix * h2, p.top, p.z + iz * h2, ix, 0, iz)]);
    outer.push([wall.v(p.x - ix * h2, y0, p.z - iz * h2, -ix, 0, -iz), wall.v(p.x - ix * h2, p.top, p.z - iz * h2, -ix, 0, -iz)]);
    // coping: a slab a little wider than the wall, its edges chamfered down
    const c = 0.003;
    top.push([
      coping.v(p.x + ix * (h2 + c), p.top - c, p.z + iz * (h2 + c), ix * 0.7, 0.7, iz * 0.7),
      coping.v(p.x + ix * (h2 + c * 0.4), p.top + c * 0.6, p.z + iz * (h2 + c * 0.4), ix * 0.3, 0.95, iz * 0.3),
      coping.v(p.x - ix * (h2 + c * 0.4), p.top + c * 0.6, p.z - iz * (h2 + c * 0.4), -ix * 0.3, 0.95, -iz * 0.3),
      coping.v(p.x - ix * (h2 + c), p.top - c, p.z - iz * (h2 + c), -ix * 0.7, 0.7, -iz * 0.7),
    ]);
  }
  const fixQuad = (g: Geo, q: number[], nrm: V3) => {
    triFacing(g, q[0], q[1], q[2], nrm);
    triFacing(g, q[0], q[2], q[3], nrm);
  };
  const ux = b[0] - a[0];
  const uz = b[1] - a[1];
  for (let i = 0; i < n; i++) {
    fixQuad(wall, [inner[i][0], inner[i + 1][0], inner[i + 1][1], inner[i][1]], [ix, 0, iz]);
    fixQuad(wall, [outer[i][0], outer[i + 1][0], outer[i + 1][1], outer[i][1]], [-ix, 0, -iz]);
    for (let s = 0; s < 3; s++) {
      const nrm: V3 = s === 1 ? [0, 1, 0] : s === 0 ? [ix, 0.6, iz] : [-ix, 0.6, -iz];
      fixQuad(coping, [top[i][s], top[i + 1][s], top[i + 1][s + 1], top[i][s + 1]], nrm);
    }
  }
  // the end faces
  for (const [i, sg] of [
    [0, -1],
    [n, 1],
  ] as [number, number][]) {
    const nrm: V3 = [ux * sg, 0, uz * sg];
    fixQuad(wall, [inner[i][0], outer[i][0], outer[i][1], inner[i][1]], nrm);
    fixQuad(coping, [top[i][0], top[i][1], top[i][2], top[i][3]], nrm);
  }
  return { wall, coping };
}

/**
 * A hobbit-hole dug into the slope, facing down the fall line (the book: "a hole in the ground … a
 * hobbit-hole, and that means comfort"; a perfectly round door like a porthole, painted, a shiny brass
 * knob in the exact middle; tunnels into the hill; the best rooms on the left going in, with deep-set round
 * windows looking over the garden). Built as an EXCAVATION, never a panel on the slope:
 *  - a level cut (`k.cut`: the terrain is not drawn inside it) running back into the hill from the front
 *    point until the hillside stands a full door-and-turf height above the floor — the Hill's own turf
 *    continues over the top of the hole;
 *  - at its back a dry-stone front with round openings: the door recessed in a deep round timber surround
 *    (the tunnel mouth), a brass knob at its centre, a doorstep; deep-set round windows (frame, reveal,
 *    glass, a cross bar), most of them on the left going in; a mossy turf lip overhanging the front;
 *  - stone retaining walls either side, their coping following the hillside down to the front;
 *  - the floor of the cut: lawn either side of a flagged path from the doorstep out to the garden;
 *  - in front (as before) a shallow level garden terrace on a grassy bank, beds, a picket fence or hedge.
 * `open` leaves the door swung in on its hinge onto the dark of the tunnel. Returns the door and terrace frame.
 */
export function hobbitHole(k: ProxyKit, o: HoleOpts): Hole {
  const { yaw: fall, slope } = fallLine(k, o.at[0], o.at[1]);
  const yaw = fall + (o.turn ?? 0);
  const [nx, nz] = facing(yaw);
  // right-hand vector of the front (house local +x; going in, the left is −r)
  const rx = Math.cos(yaw * DEG);
  const rz = -Math.sin(yaw * DEG);
  const w = o.w;
  const H = w * 0.52;
  const F: V2 = o.at;
  const P = (u: number, v: number): V2 => [F[0] + rx * u + nx * v, F[1] + rz * u + nz * v];
  const r = o.doorR ?? H * 0.26;
  // ---- the terrace: a level top at the door's foot (ty), filled out over the slope below it
  const D = Math.min(Math.min(o.terrace ?? 0.12, 0.055 / Math.max(0.2, slope)) * (slope > 0.8 ? 0.4 : 0.62), 0.028 / Math.max(0.2, slope));
  // the cut's half width at the back (door, a window either side) and at the front
  const nwin = o.windows ?? 1;
  // windows: the first on the left going in (−r), then the right, then a second on the left
  const winU = [-1, 1, -1.82].slice(0, nwin).map((sd) => sd * r * 2.05);
  const rw = r * 0.44;
  const hwB = Math.max(r * 2.75 + 0.012, ...winU.map((u) => Math.abs(u) + rw * 1.3 + 0.014));
  const hw = Math.max((w * (o.terraceW ?? 1.2)) / 2, hwB * 1.22 + 0.01);
  const hwF = hw;
  const ring = (gw: number, gd: number): V2[] => [P(-hw - gw, -0.03), P(hw + gw, -0.03), P(hw + gw, D * 0.62 + gd * 0.5), P(hw * 0.9 + gw * 0.8, D * 0.9 + gd * 0.85), P(hw * 0.62, D + gd), P(-hw * 0.62, D + gd), P(-hw * 0.9 - gw * 0.8, D * 0.9 + gd * 0.85), P(-hw - gw, D * 0.62 + gd * 0.5)];
  const outline = ring(0, 0);
  const gs = outline.map(([x, z]) => k.ground(x, z));
  // the garden is dug into the slope too: its level is the ground at its front edge on the axis (where the
  // hill falls away sideways, the floor slab below reaches down to the ground as a low bank)
  const ty = (k.ground(...P(0, D)) * 2 + k.ground(...P(-hw * 0.8, D * 0.9)) + k.ground(...P(hw * 0.8, D * 0.9))) / 4 + 0.002;
  void gs;
  const lawnW = hw * 2 - 0.01;
  const lawnD = D - 0.006;
  const lc = P(0, lawnD / 2 - 0.004);
  k.box('foliage', lawnW, 0.004, lawnD, { at: [lc[0], ty - 0.0035, lc[1]], rot: [0, yaw, 0], color: LAWN, shade: 0.92 + k.r(32) * 0.14, lod: 0 });
  k.wallPath('foliage', [P(-hw, D * 0.6), P(-hw * 0.9, D * 0.9 + 0.002), P(-hw * 0.62, D + 0.003), P(hw * 0.62, D + 0.003), P(hw * 0.9, D * 0.9 + 0.002), P(hw, D * 0.6)], 0.006, 0.014, { at: [0, ty - 0.004, 0], color: MOSS, shadeJitter: 0.15, lod: 0 });
  const ly = ty + 0.0005;

  // ---- the cut: back into the hill until the hillside stands a door, its surround and a turf cover above
  // the floor (all across the front), at most 0.24 km; where the hillside is still short there, a turf
  // hump behind the front makes up the cover (gentle ground near the Hill's crown)
  const need = r * 2.3 + 0.012;
  let t = 0.04;
  // (measured over the door: on the round Hill the front's ends fall away along the contour, and the
  // front's top follows the hillside there, never lower than the windows' cover)
  const rise = (tt: number) => Math.min(...[-r * 1.3, 0, r * 1.3].map((u) => k.ground(...P(u, -tt)))) - ty;
  while (t < 0.24 && rise(t) < need) t += 0.01;
  const short = Math.max(0, need - rise(t));
  const A = P(0, -t); // the front's centre at floor level
  const stone = DUG_STONE[Math.floor(k.r(50) * DUG_STONE.length)];
  const thick = 0.012;
  // (back past the door's recess: near the Hill's crown the hillside behind the front stands within the
  // openings' height, and a shallower cut left a sliver of turf showing between the front and the door)
  const cutBack = r * 0.42 + 0.006;
  k.cut({ at: A, yawDeg: yaw, halfWidth: hwB, halfWidthFront: hwF, back: cutBack, front: t + D + 0.004, floor: ty });
  // the floor of the cut: lawn, a flagged path down its middle (below)
  const floorOl: V2[] = [P(-hwB - 0.004, -t - 0.004), P(hwB + 0.004, -t - 0.004), P(hwF + 0.004, D + 0.006), P(-hwF - 0.004, D + 0.006)];
  // (a thin lawn on a dry-stone terrace base: where the hill falls away sideways, the base shows as a low
  // terrace wall down to the ground)
  k.geo('foliage', prismGeo(floorOl, ty - 0.0015, { bottomAt: () => ty - 0.006 }), { color: LAWN, shade: 0.9 + k.r(51) * 0.1, grain: 0.45, lod: 0 });
  k.geo('weathered', prismGeo(floorOl, ty - 0.005, { bottomAt: (x, z) => Math.min(ty - 0.012, k.ground(x, z) - SINK) }), { color: DUG_STONE[1], shade: 0.9, grain: 0.85, lod: 0 });
  // retaining walls either side, their coping following the hillside down to the garden
  for (const sd of [-1, 1]) {
    const a = P(sd * hwB, -t - thick * 0.5);
    const b = P(sd * hwF, D + 0.004);
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const el = Math.hypot(ex, ez) || 1;
    // inward = towards the cut's axis
    let ix = -ez / el;
    let iz = ex / el;
    const [mx, mz] = P(0, -t / 2);
    if ((mx - a[0]) * ix + (mz - a[1]) * iz < 0) {
      ix = -ix;
      iz = -iz;
    }
    const { wall, coping } = retainingWall(k, a, b, ty, thick, [ix, iz], { n: Math.max(4, Math.ceil(el / 0.03)) });
    k.geo('weathered', wall, { color: stone, shade: 0.95, grain: 0.8, lod: 0 });
    k.geo('weathered', coping, { color: stone, shade: 1.1, grain: 0.6, lod: 0 });
  }
  // ---- the front: a dry-stone face across the back of the cut, its top just above the hillside, with the
  // door and the windows cut through it
  const fy = ly + r + 0.006; // door centre
  const y0 = ty - 0.012;
  const wy = fy + r * 0.12;
  const surround = r * 1.24;
  const topOl: V2[] = [];
  const m = 10;
  for (let i = 0; i <= m; i++) {
    const u = -hwB - thick * 0.5 + ((2 * hwB + thick) * i) / m;
    const [x, z] = P(u, -t - cutBack - 0.002);
    topOl.push([u, -(Math.max(k.ground(x, z), Math.abs(u) < surround + 0.01 ? fy + surround + 0.004 : wy + rw * 1.3 + 0.008) + 0.005 - y0)]);
  }
  const faceOl: V2[] = [[-hwB - thick * 0.5, 0.003], [hwB + thick * 0.5, 0.003], ...topOl.reverse()];
  const holes = [circle(0, fy - y0, surround - 0.001, 16), ...winU.map((u) => circle(u, wy - y0, rw * 1.28 - 0.001, 10))];
  const back = P(0, -t - thick);
  k.extrude('weathered', faceOl, thick, { at: [back[0], y0, back[1]], rot: planeRot(yaw), color: stone, grain: 0.85, holes, lod: 0 });
  // the turf lip overhanging the front (the hillside's edge rolling over the stone)
  const lip = new Geo();
  const lipIds: number[][] = [];
  for (let i = 0; i <= m; i++) {
    const u = -hwB - thick + ((2 * hwB + 2 * thick) * i) / m;
    const [bx, bz] = P(u, -t - 0.03);
    const [fx0, fz0] = P(u, -t + 0.008);
    const gB = k.ground(bx, bz) + 0.002;
    const top = Math.max(k.ground(...P(u, -t - cutBack - 0.002)), fy + surround + 0.004) + 0.006;
    lipIds.push([lip.v(bx, gB, bz, 0, 1, 0), lip.v(fx0, top, fz0, nx * 0.5, 0.85, nz * 0.5), lip.v(fx0, top - 0.007, fz0, nx, -0.2, nz), lip.v(bx, gB - 0.012, bz, 0, -1, 0)]);
  }
  for (let i = 0; i < m; i++)
    for (let s = 0; s < 3; s++) {
      const q = [lipIds[i][s], lipIds[i + 1][s], lipIds[i + 1][s + 1], lipIds[i][s + 1]];
      const nrm: V3 = s === 0 ? [0, 1, 0] : s === 1 ? [nx, 0, nz] : [0, -1, 0];
      triFacing(lip, q[0], q[1], q[2], nrm);
      triFacing(lip, q[0], q[2], q[3], nrm);
    }
  k.geo('foliage', lip, { color: TURF, shade: 0.9, grain: 0.5, lod: 0 });
  if (short > 0.004) {
    // the turf hump: the hillside raised over the front by the shortfall, fading back and to the sides
    const hump = new Geo();
    const nu = 10;
    const nv = 6;
    const Uh = hwB + 0.06;
    const Vh = 0.16;
    const ids: number[][] = [];
    for (let j = 0; j <= nv; j++) {
      const row: number[] = [];
      for (let i = 0; i <= nu; i++) {
        const u = -Uh + (2 * Uh * i) / nu;
        const s2 = (j / nv) * Vh;
        const [x, z] = P(u, -t - cutBack - 0.003 - s2);
        const fu = Math.max(0, 1 - Math.max(0, Math.abs(u) - hwB * 0.7) / (Uh - hwB * 0.7));
        const fv = 1 - s2 / Vh;
        const lift = (short + 0.008) * (fu * fu * (3 - 2 * fu)) * (fv * fv * (3 - 2 * fv)) - 0.004;
        row.push(hump.v(x, k.ground(x, z) + lift, z, 0, 1, 0));
      }
      ids.push(row);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      triFacing(hump, ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], [0, 1, 0]);
      triFacing(hump, ids[j][i], ids[j + 1][i + 1], ids[j + 1][i], [0, 1, 0]);
    }
    k.geo('foliage', hump.smoothNormals(), { color: TURF, grain: 0.5, lod: 0 });
  }
  // ---- the door: a deep round timber surround lining the tunnel mouth, the painted door set back in it,
  // a brass knob in the exact middle; a half-round doorstep
  const [ax, az] = A;
  const at = (v: number, u = 0, y = fy): V3 => [ax + nx * v + rx * u, y, az + nz * v + rz * u];
  const depth = r * 0.42;
  const ringW = surround - r * 0.98;
  k.ring('wood', (surround + r * 0.98) / 2, ringW, depth + 0.005, { at: at(-depth), rot: faceRot(yaw), seg: 16, color: DOOR_RING, grain: 0.6, lod: 0 });
  // a thin outer course of dressed voussoir stones round the timber (paler than the rubble)
  k.ring('stone', surround + 0.004, 0.008, 0.006, { at: at(-0.004), rot: faceRot(yaw), seg: 12, color: 0xa89c86, grain: 0.7, lod: 0 });
  if (o.open) {
    // the tunnel beyond: a dark lining and its far end; the door swung in on its left-hand hinge
    k.ring('plaster', r * 1.05, r * 0.1, r * 2.6, { at: at(-depth - r * 2.6), rot: faceRot(yaw), seg: 20, color: TUNNEL, grain: 0.2, lod: 0 });
    k.cylinder('plaster', r * 1.1, r * 1.1, 0.004, { at: at(-depth - r * 2.6), rot: faceRot(yaw), seg: 20, color: 0x1c1712, lod: 0 });
    const hinge = at(-depth + 0.004, -r * 0.96);
    const swing = 72;
    const dy = yaw + swing;
    const [dnx, dnz] = facing(dy);
    const drx = Math.cos(dy * DEG);
    const drz = -Math.sin(dy * DEG);
    // the door's centre r from the hinge along its own right vector
    const dc: V3 = [hinge[0] + drx * r * 0.96, fy, hinge[2] + drz * r * 0.96];
    k.cylinder('wood', r * 0.95, r * 0.95, 0.005, { at: [dc[0] - dnx * 0.0025, fy, dc[2] - dnz * 0.0025], rot: faceRot(dy), seg: 24, color: o.door, lod: 0 });
    k.cylinder('gold', r * 0.06, r * 0.075, 0.006, { at: [dc[0], fy, dc[2]], rot: faceRot(dy), seg: 8, color: BRASS, lod: 0 });
  } else {
    k.cylinder('wood', r * 1.0, r * 1.0, 0.005, { at: at(-depth + 0.002), rot: faceRot(yaw), seg: 16, color: o.door, grain: 0.5, lod: 0 });
    // the door's boards: a slightly darker inner disc (the planks inside the painted rim)
    k.cylinder('wood', r * 0.86, r * 0.86, 0.0015, { at: at(-depth + 0.007), rot: faceRot(yaw), seg: 16, color: o.door, shade: 0.88, grain: 0.7, lod: 0 });
    k.cylinder('gold', r * 0.06, r * 0.075, 0.006, { at: at(-depth + 0.008), rot: faceRot(yaw), seg: 8, color: BRASS, lod: 0 });
  }
  // the doorstep: a worn half-round stone at the foot of the door, and a flagged path out to the garden
  k.cylinder('weathered', r * 0.95, r * 1.0, 0.007, { at: at(0.002, 0, ty - 0.004), seg: 16, color: 0x9a9282, grain: 0.7, lod: 0 });
  // (irregular flags in two staggered columns, lying on the level floor of the cut and the terrace)
  const fl = r * 0.55;
  for (let v = -t + r * 0.95, j = 0; v < D - fl * 0.6; v += fl * 1.08, j++) {
    for (const c of [-0.5, 0.5]) {
      const L = fl * (0.8 + k.r(52) * 0.5);
      const W = fl * (0.85 + k.r(53) * 0.3);
      const [px, pz] = P(c * fl * 1.05 + (j % 2 ? 0.15 : -0.15) * fl, v + (k.r(54) - 0.5) * fl * 0.3);
      k.box('weathered', W, 0.004, L, { at: [px, ty - 0.003, pz], rot: [0, yaw + (k.r(55) - 0.5) * 14, 0], color: 0x928a7b, shade: 0.88 + k.r(56) * 0.2, grain: 0.8, lod: 0 });
    }
  }
  // ---- the round windows: deep-set in the front (a painted frame lining the reveal, the glass set back,
  // a cross bar), warm glass at night when lit
  winU.forEach((u, i) => {
    const wd = r * 0.38;
    k.ring('wood', rw * 1.14, rw * 0.28, wd + 0.004, { at: at(-wd, u, wy), rot: faceRot(yaw), seg: 10, color: WINDOW_FRAME, lod: 0 });
    if (o.lit) k.cylinder('emissive', rw, rw, 0.004, { at: at(-wd + 0.001, u, wy), rot: faceRot(yaw), seg: 10, color: WARM, glow: { strength: 2.4, gate: 'night', flicker: 0.02 }, lod: 0 });
    else k.cylinder('wood', rw, rw, 0.004, { at: at(-wd + 0.001, u, wy), rot: faceRot(yaw), seg: 10, color: 0x2e2a24, lod: 0 });
    // the glazing bars: a cross in the frame's paint
    const c = at(-wd + 0.004, u, wy);
    k.box('wood', rw * 2, 0.003, 0.003, { at: [c[0], wy - 0.0015, c[2]], rot: [0, yaw, 0], color: WINDOW_FRAME, lod: 0 });
    k.box('wood', 0.003, rw * 2, 0.003, { at: [c[0], wy - rw, c[2]], rot: [0, yaw, 0], color: WINDOW_FRAME, lod: 0 });
    if (o.spark && i === 0) k.light(at(0.004, u, wy), { color: WARM, intensity: 1.1, radius: 0.012, kind: 'window' });
  });
  // grass tufts and the odd muted flower clump along the foot of the front and the walls
  for (const u of [-0.8, -0.55, 0.55, 0.8]) {
    if (k.r(34) < 0.3) continue;
    const [px, pz] = P(u * hwB, -t + 0.012);
    const flower = k.r(36) < 0.35;
    const tint = flower ? [0xb8a650, 0x9c6a72, 0xb8b4a0, 0x80688e][Math.floor(k.r(38) * 4)] : [0x5e7a30, 0x6c8038][Math.floor(k.r(39) * 2)];
    k.rock('foliage', 0.008 + k.r(37) * 0.005, { at: [px, ly + 0.002, pz], squash: flower ? 0.55 : 0.7, detail: 0, color: tint, lod: 0 });
  }
  // a brick chimney with a cap slab poking out of the turf above the hole (over the tunnels)
  if (o.chimney) {
    const [cx, cz] = P(hwB * 0.6, -t - 0.09);
    const base = k.ground(cx, cz) - 0.012;
    k.box('plaster', 0.022, 0.045, 0.022, { at: [cx, base, cz], rot: [0, yaw, 0], color: BRICK, grain: 0.5, lod: 0 });
    k.box('weathered', 0.03, 0.006, 0.03, { at: [cx, base + 0.045, cz], rot: [0, yaw, 0], color: 0x5c5650, lod: 0 });
  }
  // ---- the garden on the terrace: a tilled vegetable bed and a flower bed either side of the path
  const bedW = Math.min(0.07, hw * 0.5);
  for (const [s, c] of [
    [-1, 0x5a4630],
    [1, k.r(33) < 0.5 ? 0x3f6b26 : 0x8a5a6a],
  ] as [number, number][]) {
    const [bx, bz] = P(s * (hw * 0.55), D * 0.5);
    k.box('foliage', bedW, 0.005, D * 0.42, { at: [bx, ly - 0.002, bz], rot: [0, yaw, 0], color: c, lod: 0 });
  }
  // ---- the terrace's front edge (a gap in the middle for the gate)
  const gate = P(0, D);
  const g = 0.028;
  const left: V2[] = [P(-hw + 0.006, D * 0.6), P(-hw * 0.88, D * 0.88), P(-hw * 0.6, D - 0.005), P(-g, D - 0.005)];
  const right: V2[] = [P(g, D - 0.005), P(hw * 0.6, D - 0.005), P(hw * 0.88, D * 0.88), P(hw - 0.006, D * 0.6)];
  if (o.edge === 'picket' || o.edge === undefined) {
    picket(k, left, ty);
    picket(k, right, ty);
  } else if (o.edge === 'hedge') {
    for (const seg of [left, right]) k.wallPath('foliage', seg, 0.026 + k.r(35) * 0.008, 0.03, { at: [0, ty - 0.004, 0], batter: 0.5, shadeJitter: 0.14, color: HEDGE, lod: 0 });
  }
  return { door: at(-depth), ty, n: [nx, nz], r: [rx, rz], gate, hw, back: t };
}

/**
 * A stone bridge along +z from (x, z0) to (x, z1), deck `width` wide: a side profile (humped deck over
 * `arches` round arches springing from the water, the ends on the banks) extruded across the stream, a
 * ring of voussoirs proud of both faces round every arch, and a parapet on each side (the same profile, a
 * coping line proud of the deck). The profile lives in the door-plane trick of `extrude` (rot [−90, 0, 90]:
 * outline (p, q) → (−y, q, −p), so p = −s runs along +z, q is up, and the extrusion runs along −x).
 */
export function archBridge(k: ProxyKit, x: number, z0: number, z1: number, o: { width: number; arches: number; water: number; crown: number; rise: number; color: number; parapet?: number }): void {
  const L = z1 - z0;
  const y0 = Math.min(k.ground(x, z0), k.ground(x, z1), o.water) - 0.3;
  const yEnd0 = k.ground(x, z0) + 0.012;
  const yEnd1 = k.ground(x, z1) + 0.012;
  const deck = (s: number) => {
    const t = s / L;
    // ends on the banks, a gentle hump to the crown over the stream
    return yEnd0 + (yEnd1 - yEnd0) * t + (o.crown - (yEnd0 + (yEnd1 - yEnd0) * 0.5)) * Math.sin(t * Math.PI) ** 0.7;
  };
  const out: V2[] = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * L;
    out.push([-s, deck(s) - y0]);
  }
  // down the far end, then back along the bottom with the arches cut into it
  out.push([-L, 0]);
  const span = (L * 0.72) / o.arches;
  const pier = (L - span * o.arches) / (o.arches + 1);
  const spring = o.water - 0.02 - y0;
  const archPts = (sa: number, rr: number, m: number): V2[] => {
    const pts: V2[] = [];
    for (let j = 0; j <= m; j++) {
      const th = (j / m) * Math.PI;
      pts.push([-(sa + span / 2 + Math.cos(th) * (span / 2 + rr)), spring + Math.sin(th) * (o.rise + rr)]);
    }
    return pts;
  };
  for (let a = o.arches - 1; a >= 0; a--) {
    const sa = pier + a * (span + pier);
    const sb = sa + span;
    out.push([-sb, 0], [-sb, spring]);
    for (let j = 1; j < 12; j++) {
      const th = (j / 12) * Math.PI;
      out.push([-(sa + span / 2 + (Math.cos(th) * span) / 2), spring + Math.sin(th) * o.rise]);
    }
    out.push([-sa, spring], [-sa, 0]);
  }
  out.push([0, 0]);
  k.extrude('weathered', out, o.width, { at: [x + o.width / 2, y0, z0], rot: [-90, 0, 90], color: o.color, grain: 0.75 });
  // voussoirs: a ring of paler dressed stones round each arch, a hair proud of both faces
  const vr = Math.min(0.03, span * 0.16);
  for (let a = 0; a < o.arches; a++) {
    const sa = pier + a * (span + pier);
    const outer = archPts(sa, vr, 12);
    const inner = archPts(sa, 0, 12).reverse();
    const ring: V2[] = [...outer, ...inner];
    for (const side of [1, -1]) {
      const xo = side > 0 ? x + o.width / 2 + 0.004 : x - o.width / 2;
      k.extrude('weathered', ring, 0.004, { at: [xo, y0, z0], rot: [-90, 0, 90], color: o.color, shade: 1.18, grain: 0.9, lod: 0 });
    }
  }
  // the parapets: a coping strip along each edge of the deck, a shade darker
  const ph = o.parapet ?? 0.02;
  const strip: V2[] = [];
  for (let i = 0; i <= n; i++) strip.push([-(i / n) * L, deck((i / n) * L) - 0.004 - y0]);
  for (let i = n; i >= 0; i--) strip.push([-(i / n) * L, deck((i / n) * L) + ph - y0]);
  const pt = Math.min(0.012, o.width * 0.15);
  for (const side of [1, -1]) {
    const xo = side > 0 ? x + o.width / 2 + 0.002 : x - o.width / 2 + pt - 0.002;
    k.extrude('weathered', strip, pt, { at: [xo, y0, z0], rot: [-90, 0, 90], color: o.color, shade: 0.9, grain: 0.6, lod: 1 });
  }
}

/**
 * A Shire cottage or inn (Bywater): a stone plinth, ochre / cream plaster walls with dark half-timbering
 * on the front, a deep, steep straw thatch with a big overhang and a ridge roll, a round painted door, a
 * brick chimney and warm windows. Returns the floor height.
 */
export function cottage(k: ProxyKit, at: V2, yaw: number, o: { w: number; d: number; h: number; wall: number; roof: number; door: number; chimney?: boolean; windows?: number; lights?: number; storeys?: number }): number {
  const [x, z] = at;
  const { w, d, h } = o;
  k.house('plaster', 'thatch', w, d, h, {
    at: [x, 0, z],
    rot: [0, yaw, 0],
    pitch: 54,
    overhang: Math.min(w, d) * 0.22,
    color: o.wall,
    roofColor: o.roof,
    roofGrain: 0.65,
    dig: 0.25,
    plinthFam: 'weathered',
    plinthColor: 0x857d6c,
    plinthGrow: 1.05,
    ridge: { color: 0x6e5c3a, size: d * 0.1 },
    chimney: o.chimney,
    ...(o.lights ? { windows: { count: o.lights, on: 1, sides: 1 as const, size: 0.012, color: WARM } } : {}),
  });
  const [cx, cz] = facing(yaw);
  const rx = Math.cos(yaw * DEG);
  const rz = -Math.sin(yaw * DEG);
  const f = houseFloor(k, at, w, d, h, yaw, 0.25);
  // a round door and window frames on the front, dark timber framing across it
  k.cylinder('wood', d * 0.2, d * 0.2, 0.005, { at: [x + cx * (d / 2 + 0.002), f + d * 0.2 + 0.004, z + cz * (d / 2 + 0.002)], rot: faceRot(yaw), seg: 10, color: o.door, lod: 0 });
  const storeys = o.storeys ?? 1;
  for (const u of [-0.47, -0.2, 0.2, 0.47]) {
    if (Math.abs(u * w) < d * 0.24) continue;
    k.box('wood', 0.007, h * 0.94, 0.004, { at: [x + rx * u * w + cx * (d / 2 + 0.002), f + SINK, z + rz * u * w + cz * (d / 2 + 0.002)], rot: [0, yaw, 0], color: 0x4a3a28, lod: 0 });
  }
  for (let s = 1; s <= storeys; s++) {
    const yb = f + SINK + (h * s) / (storeys + 1);
    k.box('wood', w * 0.98, 0.006, 0.004, { at: [x + cx * (d / 2 + 0.002), yb, z + cz * (d / 2 + 0.002)], rot: [0, yaw, 0], color: 0x4a3a28, lod: 0 });
  }
  for (let i = 0; i < (o.windows ?? 2); i++) {
    const u = (i % 2 === 0 ? 1 : -1) * w * (0.3 + 0.1 * Math.floor(i / 2));
    k.box('wood', 0.022, 0.018, 0.004, { at: [x + rx * u + cx * (d / 2 + 0.003), f + h * 0.42, z + rz * u + cz * (d / 2 + 0.003)], rot: [0, yaw, 0], color: WINDOW_FRAME, lod: 0 });
  }
  return f;
}
