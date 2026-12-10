import type { CutRecord } from '../landmarks/records.ts';
import { tsl, type TslNode } from '../materials/tsl.ts';

const { Fn, If, float, abs, max, step, positionWorld } = tsl;

/** tolerance below a cut's floor (km): the landmark's floor slab hides the terrain just under it */
const FLOOR_EPS = 0.003;

/** Axis-aligned world bounds (x0, z0, x1, z1) of one cut's footprint. */
function cutBounds(c: CutRecord): [number, number, number, number] {
  const n = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const r = [Math.cos(c.yaw), -Math.sin(c.yaw)];
  const hw = Math.max(c.halfWidth, c.halfWidthFront);
  const xs: number[] = [];
  const zs: number[] = [];
  for (const v of [-c.back, c.front])
    for (const u of [-hw, hw]) {
      xs.push(c.x + n[0] * v + r[0] * u);
      zs.push(c.z + n[1] * v + r[1] * u);
    }
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/**
 * The terrain material's mask for landmark cuts (records.ts CutRecord): false inside a cut's footprint
 * above its floor, so a hole dug into a hillside shows the landmark's own walls and floor (S6+ structure
 * detail: Hobbiton's holes). Cuts are static data: their numbers become shader constants, grouped per
 * landmark behind a bounding-box test, so terrain fragments elsewhere pay one comparison per landmark.
 * Pure function of the fragment position (the shadow pass uses the same mask). Null when there are none.
 */
export function cutMaskNode(cuts: readonly CutRecord[]): TslNode | null {
  if (!cuts.length) return null;
  const groups = new Map<string, CutRecord[]>();
  for (const c of cuts) groups.set(c.landmark, [...(groups.get(c.landmark) ?? []), c]);
  return Fn(() => {
    const p = positionWorld;
    const inside = float(0).toVar();
    for (const list of groups.values()) {
      const b = list.map(cutBounds).reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[2]), Math.max(a[3], q[3])]);
      const inBox = step(b[0], p.x).mul(step(p.x, b[2])).mul(step(b[1], p.z)).mul(step(p.z, b[3]));
      If(inBox.greaterThan(0.5), () => {
        for (const c of list) {
          const sn = Math.sin(c.yaw);
          const cs = Math.cos(c.yaw);
          const dx = p.x.sub(c.x);
          const dz = p.z.sub(c.z);
          const v = dx.mul(sn).add(dz.mul(cs));
          const u = dx.mul(cs).sub(dz.mul(sn));
          const t = v.add(c.back).div(c.back + c.front).clamp(0, 1);
          const hw = t.mul(c.halfWidthFront - c.halfWidth).add(c.halfWidth);
          const hit = step(-c.back, v).mul(step(v, c.front)).mul(step(abs(u), hw)).mul(step(c.floorY - FLOOR_EPS, p.y));
          inside.assign(max(inside, hit));
        }
      });
    }
    return inside.lessThan(0.5);
  })();
}
