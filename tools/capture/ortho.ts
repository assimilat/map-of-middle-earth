/**
 * Ortho tiles: deterministic straight-down orthographic renders of the world as a tile pyramid (a map
 * layer: "satellite view" of the diorama). Renders the top level through the page's readback API in ortho
 * mode (`?ortho=1`, src/render/ortho.ts) and builds every coarser level by 2× downsampling.
 *
 *   pnpm ortho [--km-per-px 0.25] [--tile 512] [--gutter 32] [--spp 16] [--quality final]
 *              [--vertical 4] [--sun 160,58] [--haze 0.35] [--eye 250] [--clouds] [--look map|none]
 *              [--frame xMin,xMax,yMin,yMax] [--out dir] [--only c_r,c_r] [--force] [--budget 9] [--port 5299]
 *   pnpm ortho --pyramid --out dir          (only rebuild the coarser levels from the top level)
 *
 * Tiles: <out>/<z>/<col>_<row>.png (RGBA; alpha = inside the world frame, computed from the frame, never from
 * the picture), z = 0 the coarsest level (the whole frame in one tile) … top. Tile (c, r) of level z covers
 * ME-GIS km x ∈ [x0 + c·T·k, x0 + (c+1)·T·k), y ∈ (y1 − (r+1)·T·k, y1 − r·T·k] with k = the level's km/px,
 * (x0, y1) = the frame's north-west corner: north up, no overlap. <out>/manifest.json records the grid, the
 * settings, the code, the browser and the GPU, and every top-level tile's pixel sha256.
 *
 * Seamless by construction (render/ortho.ts): one sun direction, one exposure / grade, no vignette / bloom /
 * grain, a fixed terrain LOD and position-independent distance rules; each tile is rendered with a gutter
 * (cropped away) so the anti-aliasing filter and the shadow filter see the neighbours' pixels.
 *
 * One invocation = one bounded capture session; with --budget N (minutes, default 9) it stops after N minutes
 * and exits 75 ("call again": existing tiles are kept and skipped). Exit 0 = the pyramid is complete.
 * --look: the map's ground-look override (data/world/looks-ortho.json, default 'map'; 'none' = the V1 looks.json).
 * Rendered tiles are derived from third-party data: never commit them.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import sharp, { type OverlayOptions } from 'sharp';
import { browserVersion, collectGarbage } from './browser.ts';
import { bootCapturePage, openCaptureSession, withTimeout } from './session.ts';
import type { CaptureRequest } from '../../src/render/capture.ts';
import { ORTHO_DEFAULTS } from '../../src/render/ortho.ts';
import { FRAME, FRAME_PRESET_NAME, ORIGIN_KM } from '../../src/world/framePreset.ts';

interface Args {
  kmPerPx: number;
  tile: number;
  gutter: number;
  spp: number;
  quality: 'preview' | 'review' | 'final';
  vertical: number | null;
  sun: [number, number];
  haze: number;
  eye: number;
  clouds: boolean;
  look: string | null;
  frame: [number, number, number, number] | null;
  out: string;
  only: string[] | null;
  force: boolean;
  budgetMin: number;
  port: number;
  pyramidOnly: boolean;
}

function parseArgs(argv: string[]): Args {
  const a: Args = {
    kmPerPx: 0.25,
    tile: 512,
    gutter: 32,
    spp: 16,
    quality: 'final',
    vertical: null,
    sun: [ORTHO_DEFAULTS.sunAzimuthDeg, ORTHO_DEFAULTS.sunElevationDeg],
    haze: ORTHO_DEFAULTS.haze,
    eye: ORTHO_DEFAULTS.eyeKm,
    clouds: false,
    look: 'map',
    frame: null,
    out: join('renders', 'ortho', 'latest'),
    only: null,
    force: false,
    budgetMin: 9,
    port: 5299,
    pyramidOnly: false,
  };
  const nums = (v: string) => v.split(',').map(Number);
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => argv[++i];
    if (k === '--km-per-px') a.kmPerPx = Number(v());
    else if (k === '--tile') a.tile = Number(v());
    else if (k === '--gutter') a.gutter = Number(v());
    else if (k === '--spp') a.spp = Number(v());
    else if (k === '--quality') a.quality = v() as Args['quality'];
    else if (k === '--vertical') a.vertical = Number(v());
    else if (k === '--sun') a.sun = nums(v()) as [number, number];
    else if (k === '--haze') a.haze = Number(v());
    else if (k === '--eye') a.eye = Number(v());
    else if (k === '--clouds') a.clouds = true;
    else if (k === '--look') a.look = v() === 'none' ? null : argv[i];
    else if (k === '--frame') a.frame = nums(v()) as Args['frame'];
    else if (k === '--out') a.out = v();
    else if (k === '--only') a.only = v().split(',');
    else if (k === '--force') a.force = true;
    else if (k === '--budget') a.budgetMin = Number(v());
    else if (k === '--port') a.port = Number(v());
    else if (k === '--pyramid') a.pyramidOnly = true;
    else throw new Error(`ortho: unknown argument ${k}`);
  }
  if (!(a.kmPerPx > 0) || !(a.tile >= 64) || !(a.gutter >= 0) || !(a.spp >= 1)) throw new Error('ortho: bad --km-per-px / --tile / --gutter / --spp');
  return a;
}

interface WorldJson {
  vertical: { exaggeration: number };
}

interface Level {
  z: number;
  kmPerPx: number;
  cols: number;
  rows: number;
}

/** the pyramid over the frame: top level at k km/px, each coarser level 2× coarser, down to one tile */
export function pyramid(frame: [number, number, number, number], kmPerPx: number, tile: number): Level[] {
  const [x0, x1, y0, y1] = frame;
  const top: Omit<Level, 'z'>[] = [];
  for (let k = kmPerPx; ; k *= 2) {
    const cols = Math.ceil((x1 - x0) / (tile * k) - 1e-9);
    const rows = Math.ceil((y1 - y0) / (tile * k) - 1e-9);
    top.push({ kmPerPx: k, cols, rows });
    if (cols === 1 && rows === 1) break;
  }
  return top.reverse().map((l, z) => ({ z, ...l }));
}

const RENDER_TIMEOUT = 10 * 60_000;

function gitInfo(): { commit: string; dirty: boolean } {
  try {
    const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim().length > 0;
    return { commit, dirty };
  } catch {
    return { commit: 'unknown', dirty: true };
  }
}

/** alpha of the top-level tile (c, r): 255 where the pixel centre lies inside the frame (exact, from geometry) */
function frameAlpha(frame: [number, number, number, number], k: number, T: number, c: number, r: number): Buffer {
  const [x0, x1, y0, y1] = frame;
  const a = Buffer.alloc(T * T);
  for (let j = 0; j < T; j++) {
    const y = y1 - (r * T + j + 0.5) * k;
    if (y < y0 || y > y1) continue;
    for (let i = 0; i < T; i++) {
      const x = x0 + (c * T + i + 0.5) * k;
      if (x >= x0 && x <= x1) a[j * T + i] = 255;
    }
  }
  return a;
}

async function buildLevel(out: string, level: Level, T: number): Promise<void> {
  const dir = join(out, String(level.z));
  mkdirSync(dir, { recursive: true });
  const child = join(out, String(level.z + 1));
  for (let r = 0; r < level.rows; r++)
    for (let c = 0; c < level.cols; c++) {
      const parts: OverlayOptions[] = [];
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const f = join(child, `${2 * c + dx}_${2 * r + dy}.png`);
          if (existsSync(f)) parts.push({ input: f, left: dx * T, top: dy * T });
        }
      const canvas = sharp({ create: { width: 2 * T, height: 2 * T, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts);
      // an exact 2× reduction of the 2×2 children (sharp resizes premultiplied: transparent pixels add no colour)
      const buf = await canvas.png().toBuffer();
      await sharp(buf).resize(T, T, { kernel: 'cubic' }).png({ compressionLevel: 6 }).toFile(join(dir, `${c}_${r}.png`));
    }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const world = JSON.parse(readFileSync('data/world/world.json', 'utf8')) as WorldJson;
  const f = FRAME; // the active preset's frame (MOME_FRAME, else the default)
  const frame: [number, number, number, number] = args.frame ?? [f.xMinKm, f.xMaxKm, f.yMinKm, f.yMaxKm];
  const T = args.tile;
  const k = args.kmPerPx;
  const levels = pyramid(frame, k, T);
  const top = levels[levels.length - 1];
  const exaggeration = world.vertical.exaggeration;
  const reliefScale = args.vertical === null ? 1 : args.vertical / exaggeration;
  // the world origin (shared by every preset; the frame centre only for v1)
  const [cx, cy] = ORIGIN_KM;
  mkdirSync(join(args.out, String(top.z)), { recursive: true });
  sharp.cache(false);
  sharp.concurrency(1);

  const manifestFile = join(args.out, 'manifest.json');
  const prev = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : null;
  const settings = {
    kmPerPx: k,
    tile: T,
    gutter: args.gutter,
    spp: args.spp,
    quality: args.quality,
    vertical: args.vertical ?? exaggeration,
    reliefScale,
    sun: { azimuthDeg: args.sun[0], elevationDeg: args.sun[1] },
    haze: args.haze,
    eyeKm: args.eye,
    clouds: args.clouds,
    // absent = the V1 looks.json (tiles rendered before --look existed)
    ...(args.look ? { look: args.look } : {}),
  };
  if (prev && JSON.stringify(prev.settings) !== JSON.stringify(settings) && !args.force)
    throw new Error(`ortho: ${args.out} holds tiles of other settings (${JSON.stringify(prev.settings)}): use another --out or --force`);
  const tiles: Record<string, string> = args.force ? {} : (prev?.tiles ?? {});

  const todo: [number, number][] = [];
  for (let r = 0; r < top.rows; r++)
    for (let c = 0; c < top.cols; c++) {
      const id = `${c}_${r}`;
      if (args.only && !args.only.includes(id)) continue;
      if (!args.force && existsSync(join(args.out, String(top.z), `${id}.png`))) continue;
      todo.push([c, r]);
    }

  let exitCode = 0;
  const started = Date.now();
  let info: unknown = null;
  let chrome = prev?.chrome ?? null;
  if (todo.length && !args.pyramidOnly) {
    const session = await openCaptureSession({ label: `ortho ${todo.length} tiles`, port: args.port });
    const { srv, ctx, page, logs } = session;
    let pending: { c: number; r: number } | null = null;
    srv.setHandler(async ({ name, width, height, rgba }) => {
      if (!pending || name === '__warm') return;
      const { c, r } = pending;
      const g = args.gutter;
      const rgb = await sharp(rgba, { raw: { width, height, channels: 4 } }).extract({ left: g, top: g, width: T, height: T }).removeAlpha().raw().toBuffer();
      await sharp(rgb, { raw: { width: T, height: T, channels: 3 } })
        .joinChannel(frameAlpha(frame, k, T, c, r), { raw: { width: T, height: T, channels: 1 } })
        .png({ compressionLevel: 6 })
        .toFile(join(args.out, String(top.z), `${c}_${r}.png`));
    });
    try {
      await bootCapturePage(session, args.quality, `&ortho=1${args.look ? `&look=${encodeURIComponent(args.look)}` : ''}`);
      const i = await page.evaluate(() => window.__mm!.info());
      info = i;
      chrome = await browserVersion(ctx);
      console.log(`[ortho] ${i.gpu.vendor}/${i.gpu.architecture} ${i.gpu.backend} three r${i.three} · ${chrome}`);
      if (i.gpu.backend !== 'webgpu' || i.gpu.isFallback) throw new Error('not running on hardware WebGPU');
      const W = T + 2 * args.gutter;
      const reqFor = (c: number, r: number, name: string): CaptureRequest => {
        // tile centre in ME-GIS km → world (X east, −Z north, origin at ORIGIN_KM)
        const kmX = frame[0] + (c + 0.5) * T * k;
        const kmY = frame[3] - (r + 0.5) * T * k;
        return {
          name,
          width: W,
          height: W,
          spp: args.spp,
          ortho: {
            center: [kmX - cx, -(kmY - cy)],
            halfWidth: (W * k) / 2,
            halfHeight: (W * k) / 2,
            eyeKm: args.eye,
            sunAzimuthDeg: args.sun[0],
            sunElevationDeg: args.sun[1],
            reliefScale,
            haze: args.haze,
            clouds: args.clouds,
          },
        };
      };
      // warm-up: the first ortho frame realizes the ortho pipelines (bit-identical tiles afterwards)
      await withTimeout(page.evaluate((req) => window.__mm!.render(req), reqFor(todo[0][0], todo[0][1], '__warm')), RENDER_TIMEOUT, 'warm-up');
      for (const [n, [c, r]] of todo.entries()) {
        if ((Date.now() - started) / 60_000 > args.budgetMin) {
          console.log(`[ortho] budget of ${args.budgetMin} min used: ${n}/${todo.length} tiles this call — call again (exit 75)`);
          exitCode = 75;
          break;
        }
        pending = { c, r };
        const res = await withTimeout(page.evaluate((req) => window.__mm!.render(req), reqFor(c, r, `${c}_${r}`)), RENDER_TIMEOUT, `tile ${c}_${r}`);
        tiles[`${c}_${r}`] = res.sha256;
        if (n % 8 === 0) await collectGarbage(ctx, page);
        console.log(`[ortho] ${top.z}/${c}_${r}: ${Math.round(res.renderMs)} ms, spp ${res.spp}, luma ${res.meanLuma.toFixed(1)} (${n + 1}/${todo.length})`);
      }
      const errs = logs.filter((l) => l.type === 'error' || l.type === 'pageerror');
      for (const e of errs.slice(0, 20)) console.warn('[ortho] console:', e.text);
    } catch (e) {
      console.error('[ortho] failed:', e);
      for (const l of logs.slice(-30)) console.error(`   [${l.type}] ${l.text}`);
      exitCode = 1;
    } finally {
      await session.close();
    }
  }

  const topDir = join(args.out, String(top.z));
  const complete = readdirSync(topDir).filter((n) => n.endsWith('.png')).length === top.cols * top.rows;
  if (exitCode === 0 && complete) {
    for (let z = top.z - 1; z >= 0; z--) await buildLevel(args.out, levels[z], T);
    console.log(`[ortho] pyramid: ${levels.map((l) => `z${l.z} ${l.cols}×${l.rows} @ ${l.kmPerPx} km/px`).join(' · ')}`);
  } else if (exitCode === 0 && !args.only) exitCode = 75;
  writeFileSync(
    manifestFile,
    JSON.stringify(
      {
        $comment: 'Ortho tile pyramid (tools/capture/ortho.ts). Derived from third-party GIS data: local only, never commit or publish.',
        updatedAt: new Date().toISOString(),
        preset: FRAME_PRESET_NAME,
        frameKm: { xMin: frame[0], xMax: frame[1], yMin: frame[2], yMax: frame[3] },
        originKm: [frame[0], frame[3]],
        tile: T,
        levels,
        settings,
        complete: exitCode === 0 && complete,
        code: gitInfo(),
        chrome,
        gpu: (info as { gpu?: unknown } | null)?.gpu ?? prev?.gpu ?? null,
        tiles,
      },
      null,
      1,
    ),
  );
  console.log(`[ortho] ${args.out}: ${Object.keys(tiles).length}/${top.cols * top.rows} top-level tiles${exitCode === 75 ? ' (incomplete: call again)' : ''}`);
  process.exit(exitCode);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
