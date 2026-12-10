import { chromium, type BrowserContext, type Page } from 'playwright';
import { chromeProfileDir } from './host.ts';

/**
 * Chrome honours only the LAST --disable-features switch, and Playwright already passes its own
 * list (playwright-core chromiumSwitches.ts). Ours must therefore be a superset of Playwright's or
 * it silently re-enables Translate, OptimizationHints, MediaRouter, … (memory + background work).
 */
const PLAYWRIGHT_DISABLED_FEATURES = [
  'AvoidUnnecessaryBeforeUnloadCheckSync',
  'DestroyProfileOnBrowserClose',
  'DialMediaRouteProvider',
  'GlobalMediaControls',
  'HttpsUpgrades',
  'LensOverlay',
  'MediaRouter',
  'PaintHolding',
  'ThirdPartyStoragePartitioning',
  'BlockOriginHeaderModificationOnRedirect',
  'Translate',
  'AutoDeElevate',
  'OptimizationHints',
];
const OUR_DISABLED_FEATURES = ['CalculateNativeWinOcclusion'];

/**
 * Linux: Chrome's WebGPU needs Dawn on Vulkan. Without these switches (and, on the tested NVIDIA host,
 * without a real X display: Chrome's headless ozone platform hands WebGPU only SwiftShader) the smoke
 * test reports `architecture: swiftshader`. Linux recipe: a recent Chromium (MOME_CHROME=/usr/bin/chromium;
 * Chrome 143 exposed only the GLES compat adapter), MOME_CHROME_HEADED=1 and a virtual display, e.g.
 * `MOME_CHROME=/usr/bin/chromium MOME_CHROME_HEADED=1 xvfb-run -a pnpm shots --smoke`.
 * MOME_CHROME_ARGS adds host-specific switches (space separated).
 */
const PLATFORM_ARGS = process.platform === 'linux' ? ['--enable-features=Vulkan', '--use-angle=vulkan'] : [];
const EXTRA_ARGS = (process.env.MOME_CHROME_ARGS ?? '').split(/\s+/).filter(Boolean);

/**
 * Launch the installed Chrome (new headless) with a persistent profile so Dawn's shader/pipeline
 * cache stays warm between runs. WebGPU canvas screenshots are black in headless — all captures
 * go through the page's readback API instead. MOME_CHROME = a chrome.exe to use instead (a private
 * copy of the locked version, so an auto-update cannot change pixels during a long film render).
 */
export async function launchChrome(opts: { headed?: boolean } = {}): Promise<BrowserContext> {
  const exe = process.env.MOME_CHROME;
  return chromium.launchPersistentContext(chromeProfileDir(), {
    ...(exe ? { executablePath: exe } : { channel: 'chrome' }),
    headless: !(opts.headed || process.env.MOME_CHROME_HEADED === '1'),
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    args: [
      '--enable-unsafe-webgpu',
      '--ignore-gpu-blocklist',
      '--enable-webgpu-developer-features',
      `--disable-features=${[...PLAYWRIGHT_DISABLED_FEATURES, ...OUR_DISABLED_FEATURES].join(',')}`,
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--force-device-scale-factor=1',
      ...PLATFORM_ARGS,
      ...EXTRA_ARGS,
    ],
    // a desktop GDK_SCALE (HiDPI Linux sessions) must not scale the capture viewport
    ...(process.platform === 'linux' ? { env: { ...process.env, GDK_SCALE: '' } as Record<string, string> } : {}),
  });
}

export interface ConsoleLog {
  type: string;
  text: string;
}

export function collectConsole(page: Page): ConsoleLog[] {
  const logs: ConsoleLog[] = [];
  page.on('console', (m) => logs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: e.message }));
  return logs;
}

export async function browserVersion(ctx: BrowserContext): Promise<string> {
  return ctx.browser()?.version() ?? 'chrome (persistent)';
}

/** Ask V8 for a full GC (frees readback/upload ArrayBuffers between shots). */
export async function collectGarbage(ctx: BrowserContext, page: Page): Promise<void> {
  try {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.detach();
  } catch {
    /* best effort */
  }
}
