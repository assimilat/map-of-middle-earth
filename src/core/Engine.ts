import { OrthographicCamera, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { halton } from './rng.ts';
import { QUALITY, type QualityTier, type QualityTierId } from './quality.ts';
import type { FrameContext, InitContext, SceneState, System } from './types.ts';
import { PostPipeline } from '../render/PostPipeline.ts';
import { lensSample, type LensSample } from '../render/lens.ts';
import { ORTHO_DEFAULTS } from '../render/ortho.ts';

/**
 * Ortho mode: the render camera's height (km). High above everything so the view vector three.js derives
 * from the camera position (specular, foliage translucency) is vertical to within ~1° over a tile, inside
 * a depth range that still holds the whole relief (sea floor … peaks).
 */
const ORTHO_CAM_Y = 5000;
/** ortho mode: the systems' perspective camera frames this much more than the tile (culling margin) */
const ORTHO_CULL_MARGIN = 1.2;

const _right = new Vector3();
const _up = new Vector3();
const _pinhole = new Vector3();

export interface GpuInfo {
  backend: 'webgpu' | 'webgl';
  vendor: string;
  architecture: string;
  description: string;
  isFallback: boolean;
  userAgent: string;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  quality: QualityTierId;
  /** capture mode: no animation loop, fixed render size, readback path */
  capture: boolean;
}

/** Optional terrain clearance provider used to pick near/far planes. */
export type HeightProvider = (x: number, z: number) => number;

/**
 * Owns the renderer, scene, camera, systems and post pipeline. Rendering a frame is:
 * `renderState(state)` → systems evaluate the state → HDR render (xN jittered sub-samples) → post.
 */
export class Engine {
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  /** ortho mode (SceneState.ortho): the camera the frame is rendered with (systems keep `camera`, posed above the tile) */
  readonly orthoCamera = new OrthographicCamera();
  readonly systems: System[] = [];
  quality: QualityTier;
  post!: PostPipeline;
  gpu!: GpuInfo;
  heightAt: HeightProvider | null = null;
  /**
   * S5 film: the slab's footprint (x, z inside the world frame) — the film's motion measurement treats rays
   * that leave it as misses (the void is no ground). Null = everywhere (still pages never set it).
   */
  inFrame: ((x: number, z: number) => boolean) | null = null;
  /** boot milestones, ms since navigation start (diagnostics only — never feeds rendering) */
  readonly timings: Record<string, number> = {};
  width: number;
  height: number;

  private constructor(
    readonly renderer: WebGPURenderer,
    readonly options: EngineOptions,
  ) {
    this.quality = QUALITY[options.quality];
    this.width = options.width;
    this.height = options.height;
    this.camera = new PerspectiveCamera(35, options.width / options.height, 0.05, 8000);
  }

  static async create(options: EngineOptions): Promise<Engine> {
    const renderer = new WebGPURenderer({
      canvas: options.canvas,
      antialias: false,
      alpha: false,
      reversedDepthBuffer: true,
      powerPreference: 'high-performance',
    });
    await renderer.init();
    const engine = new Engine(renderer, options);
    engine.gpu = await Engine.describeGpu(renderer);
    renderer.setPixelRatio(options.capture ? 1 : window.devicePixelRatio * engine.quality.pixelRatio);
    renderer.setSize(options.width, options.height, !options.capture);
    renderer.shadowMap.enabled = true;
    const w = Math.round(options.width * renderer.getPixelRatio());
    const h = Math.round(options.height * renderer.getPixelRatio());
    engine.post = new PostPipeline(renderer, w, h, engine.quality.msaa, engine.quality.bloom);
    return engine;
  }

  private static async describeGpu(renderer: WebGPURenderer): Promise<GpuInfo> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const backend = renderer.backend as any;
    const isWebGPU = backend.isWebGPUBackend === true;
    let info: GPUAdapterInfo | undefined;
    if (isWebGPU && backend.device) {
      info = backend.device.adapterInfo ?? (await navigator.gpu?.requestAdapter())?.info;
    }
    return {
      backend: isWebGPU ? 'webgpu' : 'webgl',
      vendor: info?.vendor ?? 'unknown',
      architecture: info?.architecture ?? 'unknown',
      description: info?.description ?? '',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      isFallback: Boolean((info as any)?.isFallbackAdapter),
      userAgent: navigator.userAgent,
    };
  }

  /** Throw if we are not on real WebGPU hardware (silent WebGL/SwiftShader fallback is a failure). */
  assertHardwareGpu(): void {
    if (this.gpu.backend !== 'webgpu') throw new Error(`Expected WebGPU backend, got ${this.gpu.backend}`);
    if (this.gpu.isFallback) throw new Error('WebGPU adapter is a fallback (software) adapter');
  }

  async register(system: System): Promise<void> {
    const ctx: InitContext = { scene: this.scene, camera: this.camera, quality: this.quality };
    await system.init?.(ctx);
    this.systems.push(system);
  }

  setQuality(id: QualityTierId): void {
    this.quality = QUALITY[id];
  }

  /** Resize the drawing buffer (in CSS px for interactive, exact px for capture). */
  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, !this.options.capture);
    const pr = this.renderer.getPixelRatio();
    this.post.setSize(Math.round(width * pr), Math.round(height * pr));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Apply the camera part of a state and let every system evaluate it. */
  applyState(state: SceneState): void {
    const cam = this.camera;
    if (state.ortho) this.poseOrtho(state);
    else {
      const [px, py, pz] = state.camera.position;
      const [tx, ty, tz] = state.camera.target;
      cam.position.set(px, py, pz);
      cam.up.set(0, 1, 0);
      cam.lookAt(tx, ty, tz);
      if (state.camera.roll) cam.rotateZ((state.camera.roll * Math.PI) / 180);
      cam.fov = state.camera.fov;
      // near/far from terrain clearance: reversed-Z gives plenty of precision, keep near generous anyway
      const ground = this.heightAt ? this.heightAt(px, pz) : 0;
      const clearance = Math.max(0.01, py - ground);
      cam.near = Math.min(5, Math.max(0.005, clearance * 0.05));
      cam.far = 8000;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    }

    const frame: FrameContext = {
      state,
      camera: cam,
      scene: this.scene,
      quality: this.quality,
      viewport: { width: this.post.width, height: this.post.height },
    };
    for (const s of this.systems) s.evaluate(frame);
  }

  /**
   * Ortho mode (SceneState.ortho, `?ortho=1` pages): north up, centred on camera.target (x, z). The render
   * camera is orthographic; the systems' perspective camera sits at the virtual eye height straight above
   * the centre and frames the tile (+ a culling margin), so its px-per-km at the eye distance is the tile's
   * own scale (÷ the margin) — the systems' distance rules use vertical distances in ortho mode (ortho.ts).
   */
  private poseOrtho(state: SceneState): void {
    const o = state.ortho!;
    const [tx, , tz] = state.camera.target;
    const eye = o.eyeKm ?? ORTHO_DEFAULTS.eyeKm;
    const cam = this.camera;
    cam.position.set(tx, eye, tz);
    cam.up.set(0, 0, -1);
    cam.lookAt(tx, 0, tz);
    cam.fov = (2 * Math.atan((o.halfHeight * ORTHO_CULL_MARGIN) / eye) * 180) / Math.PI;
    cam.aspect = o.halfWidth / o.halfHeight;
    cam.near = 1;
    cam.far = eye + 200;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const oc = this.orthoCamera;
    oc.position.set(tx, ORTHO_CAM_Y, tz);
    oc.up.set(0, 0, -1);
    oc.lookAt(tx, 0, tz);
    oc.left = -o.halfWidth;
    oc.right = o.halfWidth;
    oc.top = o.halfHeight;
    oc.bottom = -o.halfHeight;
    oc.near = ORTHO_CAM_Y - 300;
    oc.far = ORTHO_CAM_Y + 80;
    oc.updateProjectionMatrix();
    oc.updateMatrixWorld();
  }

  /** Render one presented frame for interactive use (single sample). */
  renderInteractive(state: SceneState): void {
    // no film grain on the interactive path (a static grain frame over a moving view reads as dirt)
    this.post.setFrame(state.t, false);
    this.applyState(state);
    this.renderer.setRenderTarget(this.post.hdr);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.post.present(false, false);
  }

  /**
   * Offline render: `spp` jittered sub-samples; each sub-sample may evaluate a different state
   * (sub-frame time for motion blur). Result goes to the readback target. `lensSpp` (default `spp`) is the
   * sample count the lens' on / off decision uses (S5 adaptive film sampling: the run's base spp).
   */
  renderAccumulated(stateAt: (sub: number, spp: number) => SceneState, spp: number, lensSpp = spp): void {
    const cam = this.camera;
    const w = this.post.width;
    const h = this.post.height;
    this.post.beginAccumulation();
    let lens: LensSample | null = null;
    for (let i = 0; i < spp; i++) {
      const state = stateAt(i, spp);
      // the frame's film grain (final tier only) follows the frame time of the first sub-sample
      if (i === 0) this.post.setFrame(state.t, this.quality.id === 'final' && !state.ortho);
      this.applyState(state);
      if (spp > 1) {
        // Halton(2,3) jitter in pixels, centred on 0
        let jx = halton(i + 1, 2) - 0.5;
        let jy = halton(i + 1, 3) - 0.5;
        // lens (S4): after applyState — systems, LOD and light selection keep seeing the pinhole camera —
        // the pinhole moves over the aperture and the view window shifts to hold the focus plane
        // (pinhole for deep focus, f/22 default, and below LENS_MIN_SPP: wides and QA stay bit-identical)
        lens = state.ortho ? null : lensSample(state, i, spp, h, lensSpp);
        if (lens) {
          _pinhole.copy(cam.position);
          _right.setFromMatrixColumn(cam.matrixWorld, 0);
          _up.setFromMatrixColumn(cam.matrixWorld, 1);
          cam.position.addScaledVector(_right, lens.dx).addScaledVector(_up, lens.dy);
          cam.updateMatrixWorld();
          jx += lens.px;
          jy += lens.py;
        }
        (state.ortho ? this.orthoCamera : cam).setViewOffset(w, h, jx, jy, w, h);
      }
      const rc = state.ortho ? this.orthoCamera : cam;
      this.renderer.setRenderTarget(this.post.hdr);
      this.renderer.render(this.scene, rc);
      this.renderer.setRenderTarget(null);
      this.post.accumulate();
      rc.clearViewOffset();
      if (lens) {
        // back to the pinhole (probes and later frames read the camera)
        cam.position.copy(_pinhole);
        cam.updateMatrixWorld();
        lens = null;
      }
    }
    this.post.present(true, true);
  }
}
