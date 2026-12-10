import { DynamicDrawUsage, InstancedBufferAttribute, Mesh } from 'three/webgpu';
import type { FrameContext, InitContext, System } from '../core/types.ts';
import type { World } from '../world/World.ts';
import { Cdlod, cdlodRootSize } from './cdlod.ts';
import { groundMaps } from './groundMaps.ts';
import { createPatchGeometry } from './patchGeometry.ts';
import { createTerrainMaterial } from './terrainMaterial.ts';
import { loadTerrainDetail } from './terrainTextures.ts';
import { releaseLookField } from '../materials/looks.ts';
import { ORTHO, ORTHO_DEFAULTS, orthoUniforms } from '../render/ortho.ts';

/** Ortho mode: the tallest relief (world units) that may throw a shadow into a tile from outside it */
const ORTHO_CASTER_HEIGHT = 70;

const MAX_PATCHES = 8192;

/** Renders the whole map heightfield as one instanced CDLOD draw. */
export class TerrainSystem implements System {
  readonly id = 'terrain';
  mesh!: Mesh;
  cdlod!: Cdlod;
  private patchData = new Float32Array(MAX_PATCHES * 4);
  private patchAttr = new InstancedBufferAttribute(this.patchData, 4);
  patchCount = 0;

  constructor(private readonly world: World) {}

  async init(ctx: InitContext): Promise<void> {
    const q = ctx.quality.terrain;
    this.cdlod = new Cdlod(this.world.spec, this.world.heights, { rootSize: cdlodRootSize(this.world.spec.width, this.world.spec.depth), levels: 8, rangeK: q.lodRangeK });
    this.patchAttr.setUsage(DynamicDrawUsage);
    const geometry = createPatchGeometry(q.patchGrid);
    geometry.setAttribute('patch', this.patchAttr);
    // the ground masks read the composited stamp layer (boot composites stamps before any system)
    const maps = groundMaps(this.world);
    const detail = await loadTerrainDetail(ctx.quality);
    const material = createTerrainMaterial(this.world, this.cdlod, this.patchAttr, q.patchGrid, { quality: ctx.quality, maps, detail });
    // the region-weight field's consumers are built (regional haze, field mask, ground look)
    releaseLookField(this.world);
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'terrain';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    ctx.scene.add(this.mesh);
  }

  evaluate(frame: FrameContext): void {
    const o = frame.state.ortho;
    if (ORTHO.on && o) {
      // one LOD over the tile: the coarsest grid whose vertex spacing is at most the tile's pixel, capped
      // where a coarser grid would drop heightfield detail (LOD 3: 0.31 km < the 0.4 km texel)
      const kmPerPx = (2 * o.halfHeight) / frame.viewport.height;
      const grid = (frame.quality.terrain.patchGrid * kmPerPx) / this.cdlod.leafSize;
      const lod = Math.min(3, Math.max(0, Math.floor(Math.log2(grid))));
      const [tx, , tz] = frame.state.camera.target;
      const rs = o.reliefScale ?? ORTHO_DEFAULTS.reliefScale;
      orthoUniforms.reliefScale.value = rs;
      // casters of the shadows that fall into the tile: patches out to the longest shadow on every side
      const el = Math.max(10, o.sunElevationDeg ?? ORTHO_DEFAULTS.sunElevationDeg);
      const m = 1 + Math.min(150, (ORTHO_CASTER_HEIGHT * rs) / Math.tan((el * Math.PI) / 180));
      this.patchCount = this.cdlod.selectRect(tx - o.halfWidth - m, tz - o.halfHeight - m, tx + o.halfWidth + m, tz + o.halfHeight + m, lod, this.patchData);
    } else this.patchCount = this.cdlod.select(frame.camera.position, this.patchData);
    this.patchAttr.needsUpdate = true;
    (this.mesh.geometry as unknown as { instanceCount: number }).instanceCount = this.patchCount;
  }
}
