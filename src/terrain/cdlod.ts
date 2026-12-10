import type { Vector3 } from 'three/webgpu';
import type { HeightField } from '../world/HeightField.ts';
import type { WorldSpec } from '../world/WorldSpec.ts';

/**
 * CDLOD quadtree selection (Strugar 2009, simplified).
 *
 * The frame (V1: 1600 x 960 km) is tiled by square root nodes (cdlodRootSize); each level halves the node size.
 * LOD 0 is the finest. A node of LOD l is drawn only within ranges[l] of the camera; vertices
 * morph towards the next-coarser grid as they approach ranges[l], so neighbouring LODs meet
 * without cracks. Quadrants of a node whose child is out of range are drawn at the parent's
 * resolution (forced full morph).
 *
 * Selection is a pure function of the camera position → deterministic.
 */
export interface CdlodOptions {
  rootSize: number;
  levels: number;
  /** ranges[l] = rangeK * leafSize * 2^l */
  rangeK: number;
}

/**
 * Root node size for a frame: the root grid must tile the frame exactly (a partial root column would hang
 * past the board edge, its heights clamped into streaks). The nominal size is kept where it divides both
 * sides (the V1 frame: 1600 × 960 km → 320), else the frame is split into the nearest whole number of
 * roots per side, which must agree on both axes (full: 1996 km → 6 roots of 332.7 km).
 */
export function cdlodRootSize(width: number, depth: number, nominal = 320): number {
  const nx = Math.max(1, Math.round(width / nominal));
  const nz = Math.max(1, Math.round(depth / nominal));
  const sx = width / nx;
  const sz = depth / nz;
  if (Math.abs(sx - sz) > 1e-6 * nominal) {
    throw new Error(`CDLOD: the frame (${width} × ${depth} km) cannot be tiled by square roots near ${nominal} km (${sx.toFixed(2)} vs ${sz.toFixed(2)})`);
  }
  return sx;
}

export class Cdlod {
  readonly leafSize: number;
  readonly ranges: number[];
  readonly morphStart: number[];
  private readonly roots: { x: number; z: number }[] = [];

  constructor(
    readonly spec: WorldSpec,
    readonly heights: HeightField,
    readonly opt: CdlodOptions,
  ) {
    this.leafSize = opt.rootSize / 2 ** (opt.levels - 1);
    this.ranges = [];
    this.morphStart = [];
    for (let l = 0; l < opt.levels; l++) {
      const r = opt.rangeK * this.leafSize * 2 ** l;
      this.ranges.push(l === opt.levels - 1 ? Number.POSITIVE_INFINITY : r);
      const prev = l === 0 ? 0 : opt.rangeK * this.leafSize * 2 ** (l - 1);
      this.morphStart.push(prev + (r - prev) * 0.66);
    }
    for (let z = spec.zMin; z < spec.zMax - 1e-6; z += opt.rootSize)
      for (let x = spec.xMin; x < spec.xMax - 1e-6; x += opt.rootSize) this.roots.push({ x, z });
  }

  /**
   * Fill `out` with patches [x, z, size, lodCode] (lodCode = lod, or lod + 100 when the patch is a
   * parent-resolution quadrant that must be fully morphed). Returns the patch count.
   */
  select(cam: Vector3, out: Float32Array): number {
    let n = 0;
    const cap = out.length / 4;
    const push = (x: number, z: number, size: number, code: number) => {
      if (n >= cap) return;
      out[n * 4] = x;
      out[n * 4 + 1] = z;
      out[n * 4 + 2] = size;
      out[n * 4 + 3] = code;
      n++;
    };
    const distToNode = (x: number, z: number, size: number): number => {
      const [mn, mx] = this.heights.rangeMinMax(x, z, x + size, z + size);
      const dx = Math.max(x - cam.x, 0, cam.x - (x + size));
      const dz = Math.max(z - cam.z, 0, cam.z - (z + size));
      const dy = Math.max(mn - cam.y, 0, cam.y - mx);
      return Math.hypot(dx, dy, dz);
    };
    const visit = (x: number, z: number, size: number, lod: number): boolean => {
      if (distToNode(x, z, size) > this.ranges[lod]) return false;
      if (lod === 0) {
        push(x, z, size, 0);
        return true;
      }
      if (distToNode(x, z, size) > this.ranges[lod - 1]) {
        push(x, z, size, lod);
        return true;
      }
      const h = size / 2;
      for (const [ox, oz] of [
        [0, 0],
        [h, 0],
        [0, h],
        [h, h],
      ]) {
        if (!visit(x + ox, z + oz, h, lod - 1)) push(x + ox, z + oz, h, lod + 100);
      }
      return true;
    };
    for (const r of this.roots) visit(r.x, r.z, this.opt.rootSize, this.opt.levels - 1);
    return n;
  }

  /**
   * Ortho mode: every node of LOD `lod` (aligned to the root grid) that overlaps the world rectangle
   * [x0, x1] × [z0, z1] — one level, no morph, a pure function of world position (tiles meet seamlessly).
   * Returns the patch count.
   */
  selectRect(x0: number, z0: number, x1: number, z1: number, lod: number, out: Float32Array): number {
    const size = this.leafSize * 2 ** lod;
    const { xMin, zMin, xMax, zMax } = this.spec;
    const i0 = Math.max(0, Math.floor((x0 - xMin) / size));
    const i1 = Math.min(Math.ceil((xMax - xMin) / size) - 1, Math.floor((x1 - xMin) / size));
    const j0 = Math.max(0, Math.floor((z0 - zMin) / size));
    const j1 = Math.min(Math.ceil((zMax - zMin) / size) - 1, Math.floor((z1 - zMin) / size));
    const cap = out.length / 4;
    let n = 0;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1 && n < cap; i++) {
        out[n * 4] = xMin + i * size;
        out[n * 4 + 1] = zMin + j * size;
        out[n * 4 + 2] = size;
        out[n * 4 + 3] = lod;
        n++;
      }
    return n;
  }
}
