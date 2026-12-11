import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { decal } from '../hobbiton/parts.ts';

/**
 * Sarn Ford (full preset; LotR Prologue and I.3 maps, the Shire's southern border on the Brandywine; Unfinished
 * Tales, "The Hunt for the Ring": the Black Riders come up the Greenway to the Shire's border and drive off
 * the Rangers who guard Sarn Ford): the "stony ford" (Sindarin sarn, stone) where an old track from the
 * south-east crosses the Baranduin into the Southfarthing — a broad, shallow reach over a bed of stones,
 * forded on a line of great flat stones. The Rangers' watch on the wild (south-east) bank is a rough
 * drystone hut and fold with a fire, after the shielings and bothies of the northern uplands.
 *
 * Local frame (heading 332): local x runs along the river (downstream = −x, bearing 242), local z across it
 * (−z = the Shire bank to the north-north-west, +z = the wild bank); the display point sits on the river's
 * centre line (places.json offset), heights rel. the ground there; the water stands ≈ 0.21 above it, the
 * banks reach it at z ≈ ±1.2 and the valley sides rise beyond ±1.5. The track crosses obliquely, along local
 * (0.55, 0.84). Kit only: the ford's stepping stones and the stony shoals round them, the track worn into
 * both banks, the Rangers' hut, fold and fire, alders and willows along the banks.
 */

const WATER = 0.21;
/** the track's direction across the river (local, unit) */
const DIR: V2 = [0.55, 0.84];
const STONE = [0x8e8a7e, 0x9c978a, 0x7f7b70];
const TRACK = 0x857b62;
const HUT: V2 = [1.6, 1.4];

const along = (t: number, off = 0): V2 => [DIR[0] * t + DIR[1] * off, DIR[1] * t - DIR[0] * off];

function buildSarnFord(k: ProxyKit): void {
  // ---- the ford: two lines of great flat stones across the stream, their tops just clear of the water
  const T = 1.42;
  for (const off of [-0.055, 0.055]) {
    for (let t = -T; t <= T + 1e-9; t += 0.11) {
      const [x, z] = along(t + (k.r() - 0.5) * 0.02, off + (k.r() - 0.5) * 0.015);
      const g = k.ground(x, z);
      if (g > WATER - 0.005) continue;
      const top = WATER + 0.018 + 0.008 * k.r();
      k.box('weathered', 0.08 + 0.02 * k.r(), top - g + 0.02, 0.065 + 0.015 * k.r(), { at: [x, g - 0.02, z], rot: [0, (Math.atan2(DIR[0], DIR[1]) * 180) / Math.PI + (k.r() - 0.5) * 20, 0], color: STONE[Math.floor(k.r() * 3)], grain: 0.7, lod: off < 0 ? 1 : 0 });
    }
  }
  // the stony shoals: low rounded stones breaking the surface up- and downstream of the line
  k.scatter({ polygon: [along(-1.3, -0.35), along(-1.3, 0.35), along(1.3, 0.35), along(1.3, -0.35)] }, 40, (i, x, z) => {
    const g = k.ground(x, z);
    if (g > WATER) return;
    k.rock('foliage', 0.04 + 0.02 * k.r(), { at: [x, WATER + 0.002, z], squash: 0.3, lump: 0.3, detail: 0, color: STONE[i % 3], lod: 0 });
  }, { minSpacing: 0.1, avoid: [[along(-1.5, -0.08), along(-1.5, 0.08), along(1.5, 0.08), along(1.5, -0.08)]] });

  // ---- the track, worn into both banks and on up the valley sides
  for (const s of [-1, 1]) {
    const path: V2[] = [along(s * 1.25), along(s * 1.7), along(s * 2.1, s * -0.08)];
    decal(k, path, 0.05, { fam: 'foliage', color: TRACK, step: 0.1, lift: 0.004, jitter: 0.25, gaps: 0, grain: 0.4 });
  }

  // ---- the Rangers' watch on the wild bank: a drystone hut under turf, its fold, the fire before the door
  k.house('weathered', 'thatch', 0.11, 0.07, 0.045, { at: [HUT[0], 0, HUT[1]], rot: [0, 30, 0], pitch: 38, color: 0x7d786c, roofColor: 0x5e6a3c, dig: 0, bank: { color: 0x66733f }, lod: 0 });
  const fold: V2[] = [];
  for (let b = 0; b < 360; b += 30) fold.push([HUT[0] + 0.25 + Math.sin((b * Math.PI) / 180) * 0.14, HUT[1] + 0.05 - Math.cos((b * Math.PI) / 180) * 0.11]);
  k.wallPath('weathered', fold, 0.022, 0.02, { closed: true, followGround: true, step: 0.05, color: 0x8a857a, lod: 0 });
  k.light([HUT[0] - 0.1, k.ground(HUT[0] - 0.1, HUT[1] - 0.1) + 0.012, HUT[1] - 0.1], { kind: 'fire', color: 0xffa04a, intensity: 1.6, radius: 0.02, flicker: 0.4 });

  // ---- alders and willows along both banks, clear of the ford
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const x = -2.0 + i * 0.55 + (k.r() - 0.5) * 0.25;
      const z = s * (1.3 + k.r() * 0.3);
      if (Math.abs(x - (s * 1.3 * DIR[0]) / DIR[1]) < 0.3) continue;
      k.tree(k.r() < 0.5 ? 'willow' : 'oak', x, z, { crownKm: 0.045 + 0.025 * k.r() });
    }
}

export default defineLandmark({
  id: 'sarn-ford',
  placeId: 'sarn-ford',
  tier: 'B',
  content: 'v2',
  headingDeg: 332,
  // a level shelf on the wild bank for the Rangers' hut and fold
  stamps: [{ kind: 'flatten', at: [HUT[0] + 0.12, HUT[1] + 0.02], radius: 0.28, falloff: 0.15, height: 'auto', surface: 'turf' }],
  lodPx: [50, 14],
  vegetationExclusion: [
    { at: along(-1.6), r: 0.5 },
    { at: along(1.6), r: 0.5 },
    { at: HUT, r: 0.35 },
  ],
  proxy: buildSarnFord,
  annotation: {
    title: 'Sarn Ford',
    subtitle: 'the stony ford of the Brandywine',
    blurb: 'Where the old track crosses into the Southfarthing over a bed of stones — guarded by the Rangers until the Black Riders came.',
  },
  bookmarks: [
    {
      id: 'sarn-ford-close',
      distanceKm: 16,
      elevationDeg: 11,
      azimuthDeg: 245,
      fov: 8,
      lift: 0.25,
      tod: 15.4,
      note: 'hero (mid, 16 km, long lens): from downstream, low over the Brandywine in the afternoon — the line of great flat stones across the wide shallow water and the stony shoals round it, the track down both banks, the Rangers’ drystone hut and fire on the wild bank',
    },
  ],
});
