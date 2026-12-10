import worldJson from '../../data/world/world.json';

/**
 * The active world-frame preset (data/world/world.json `frames`) — the one place that resolves it.
 *
 * Selection: MOME_FRAME (Node tools: the environment; the page: Vite's `__MOME_FRAME__` define, set from
 * the dev server's environment), else `frames.default`. Every frame-dependent module (WorldSpec, the slab,
 * the regional haze / canopy-shell texture sizes, the bake and the checks) reads it from here, so one
 * environment variable switches the whole stack: `MOME_FRAME=full pnpm dev`.
 *
 * `content` lists the content layers the preset enables: untagged landmarks / places / markers belong to
 * 'v1' (the locked V1 world); additions for the whole map are tagged 'v2' and appear only in presets that
 * list it, so the v1 preset renders exactly the locked world.
 */
export interface FrameRect {
  xMinKm: number;
  xMaxKm: number;
  yMinKm: number;
  yMaxKm: number;
}

export interface FramePreset {
  frame: FrameRect;
  heightfield: { width: number; height: number; kmPerPixel: number; lookMaskDownsample: number };
  bakedDir: string;
  content: string[];
}

declare const __MOME_FRAME__: string | undefined;

function requestedName(): string | undefined {
  // the page: Vite replaces the identifier; Node (tsx): no define, read the environment
  if (typeof __MOME_FRAME__ === 'string' && __MOME_FRAME__) return __MOME_FRAME__;
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.MOME_FRAME || undefined;
}

type FramesJson = { default: string; originKm: [number, number] } & Record<string, unknown>;
const frames = worldJson.frames as unknown as FramesJson;

export const PRESET_NAMES: string[] = Object.keys(frames).filter((k) => typeof frames[k] === 'object' && frames[k] !== null && !Array.isArray(frames[k]));

/**
 * The world origin in ME-GIS km, shared by every preset (the V1 frame centre): world X = xKm − origin[0],
 * world Z = origin[1] − yKm. Not the frame centre of a larger preset — world-space noise and hashing
 * (stamp roughness, vegetation cells, shader noise) must see the same coordinates in every frame.
 */
export const ORIGIN_KM: [number, number] = frames.originKm;

export const FRAME_PRESET_NAME: string = requestedName() ?? frames.default;
if (!PRESET_NAMES.includes(FRAME_PRESET_NAME)) {
  throw new Error(`Unknown frame preset '${FRAME_PRESET_NAME}' (MOME_FRAME); known: ${PRESET_NAMES.join(', ')}`);
}

export const FRAME_PRESET: FramePreset = frames[FRAME_PRESET_NAME] as FramePreset;
export const FRAME: FrameRect = FRAME_PRESET.frame;

/** Frame size in km (east-west, north-south). */
export const FRAME_WIDTH_KM = FRAME.xMaxKm - FRAME.xMinKm;
export const FRAME_DEPTH_KM = FRAME.yMaxKm - FRAME.yMinKm;

const CONTENT = new Set(FRAME_PRESET.content ?? ['v1']);

/** Whether a content layer (a landmark's / place's / marker's `content` tag, default 'v1') is enabled. */
export function contentEnabled(tag: string | undefined): boolean {
  return CONTENT.has(tag ?? 'v1');
}

/**
 * Texel count along a frame axis for a texture defined at a fixed km per texel. The V1 sizes were
 * authored as counts over the 1600 × 960 km frame (haze 256 × 154, canopy shell 512 × 307); deriving
 * them from km per texel keeps those counts exactly for v1 and the same ground resolution elsewhere.
 */
export function texelsAlong(km: number, kmPerTexel: number): number {
  return Math.max(1, Math.round(km / kmPerTexel));
}
