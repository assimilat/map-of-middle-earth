import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import type { QualityTier } from '../core/quality.ts';
import { TEXTURE_LAYERS } from './families.ts';

/**
 * Landmark structure texture layers (CC0 Poly Haven sets, CREDITS.md), prepared offline by
 * tools/textures/prep.mjs (`--only structures`) into public/textures/structures/ (derived, gitignored), in
 * the terrain detail's format: raw RGBA8 layers, R, G = tangent-space normal x, y (0.5 = flat), B =
 * luminance detail ratio / 2, A = height. Layer order = families.ts TEXTURE_LAYERS (checked on load).
 * The structure material (families.ts) reads `structureDetail.texture`, set here before the first
 * landmark mesh takes its material.
 */
export const structureDetail: { texture: DataArrayTexture | null; size: number; error: string } = { texture: null, size: 0, error: '' };

/** preview: 256² layers; review / final: 512² */
function sizeFor(quality: QualityTier): number {
  return quality.id === 'preview' ? 256 : 512;
}

/**
 * Load the layers for the tier. Missing / failed files: review and final throw (the offline look must not
 * degrade silently); preview keeps the procedural surfaces with a warning.
 */
export async function loadStructureDetail(quality: QualityTier): Promise<DataArrayTexture | null> {
  structureDetail.texture = null;
  structureDetail.error = '';
  const fail = (why: string): null => {
    structureDetail.error = why;
    const msg = `structure textures failed to load (${why}) — run \`node tools/textures/prep.mjs --only structures\` (public/textures/structures)`;
    if (quality.id !== 'preview') throw new Error(`[landmarks] ${msg}`);
    console.warn(`[landmarks] ${msg}; using procedural surfaces`);
    return null;
  };
  let man: { layers: { id: string }[]; sizes: number[] };
  try {
    const res = await fetch('/textures/structures/detail.json');
    if (!res.ok) throw new Error(`detail.json ${res.status}`);
    man = await res.json();
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
  const ids = man.layers.map((l) => l.id);
  if (ids.join(',') !== TEXTURE_LAYERS.join(',')) return fail(`layer order ${ids.join(',')} ≠ ${TEXTURE_LAYERS.join(',')}`);
  const want = sizeFor(quality);
  const size = [...man.sizes].sort((a, b) => a - b).filter((s) => s <= want).pop() ?? Math.min(...man.sizes);
  let all: Uint8Array;
  try {
    const res = await fetch(`/textures/structures/detail-${size}.bin`);
    if (!res.ok) throw new Error(`detail-${size}.bin ${res.status}`);
    all = new Uint8Array(await res.arrayBuffer());
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
  const per = size * size * 4;
  if (all.length !== per * ids.length) return fail(`detail-${size}.bin holds ${all.length} bytes, expected ${per * ids.length}`);
  const tex = new DataArrayTexture(all, size, size, ids.length);
  tex.format = RGBAFormat;
  tex.type = UnsignedByteType;
  tex.colorSpace = NoColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.name = `structure-detail-${size}`;
  tex.needsUpdate = true;
  structureDetail.texture = tex;
  structureDetail.size = size;
  return tex;
}
