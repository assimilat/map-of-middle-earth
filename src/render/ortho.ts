import { tsl, type TslNode as N } from '../materials/tsl.ts';
import { env } from '../materials/environment.ts';
import { uniform } from 'three/tsl';

const { vec3 } = tsl;

/**
 * Ortho mode (`?ortho=1` boot block; tools/capture/ortho.ts): straight-down orthographic renders of the
 * world for map tiles. Like the film's boot block it is decided before any material is built, so a still
 * page compiles exactly the graphs it always did (every ortho branch below is taken at graph-build time).
 *
 * The one rule that makes tiles seamless: in ortho mode nothing depends on WHERE the tile is. Every
 * "distance from the eye" (LOD, fades, haze) is the vertical distance to a virtual eye `eyeKm` above the
 * point (an orthographic camera at that height), the grade is the neutral world grade (no focus-blended
 * region look, no vignette / bloom / grain), the sun has one fixed direction, and the terrain is drawn at
 * one CDLOD level over the tile (no morph). The tile's camera only decides what is in the picture.
 */
export const ORTHO = {
  /** set by boot before any system is built; never changes afterwards */
  on: false,
};

/** Per-frame ortho view (SceneState.ortho); the tile centre is SceneState.camera.target (x, z). */
export interface OrthoState {
  /** half extent of the picture in world units (km): x (east) and z (south) */
  halfWidth: number;
  halfHeight: number;
  /** virtual eye height (km above sea level) for every distance rule (LOD, fades, haze); default 250 */
  eyeKm?: number;
  /** key light: azimuth (degrees clockwise from north, the direction the light comes FROM) and elevation */
  sunAzimuthDeg?: number;
  sunElevationDeg?: number;
  /** relief shading: the terrain normal's slope and the terrain's cast shadows scaled by this (1 = the diorama's) */
  reliefScale?: number;
  /** 0..1 aerial perspective (a vertical air column of eyeKm), 0 = none */
  haze?: number;
  /** keep the cloud layers (cumulus, ash deck) and cloud shadows (default false: a clear sky) */
  clouds?: boolean;
}

export const ORTHO_DEFAULTS = { eyeKm: 250, sunAzimuthDeg: 315, sunElevationDeg: 55, reliefScale: 1, haze: 0.35 } as const;

/** ortho shader uniforms (written by EnvironmentSystem / TerrainSystem in ortho mode) */
export const orthoUniforms = {
  /** terrain normal slope + cast-shadow height scale */
  reliefScale: uniform(1),
  /** aerial perspective amount */
  haze: uniform(0),
  /** 1 = the cloud layers and the pall's ash are kept (OrthoState.clouds), 0 = a clear sky */
  clouds: uniform(0),
};

/**
 * The eye a fragment at world point `p` is seen from, for distance rules: the camera (stills, film) or,
 * in ortho mode, the point straight above `p` at the virtual eye height (env.cameraPos.y).
 */
export function eyeFor(p: N): N {
  return ORTHO.on ? vec3(p.x, env.cameraPos.y, p.z) : env.cameraPos;
}

/** CPU mirror of eyeFor: distance from the eye at `cam` to the point (x, y, z). */
export function eyeDistance(cam: { x: number; y: number; z: number }, x: number, y: number, z: number): number {
  return ORTHO.on ? Math.abs(cam.y - y) : Math.hypot(x - cam.x, y - cam.y, z - cam.z);
}
