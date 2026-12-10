import { chromium, type BrowserContext, type Page } from 'playwright';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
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
 * Linux: Chrome only hands a page a hardware WebGPU adapter with Vulkan enabled, and headless Chrome on
 * Linux gets only SwiftShader (the software fallback the engine refuses) even then. So on Linux the
 * capture browser runs headed with `--enable-features=Vulkan` inside a private Xvfb display (started
 * here, stopped with the context; nothing appears on the user's screen). Like --disable-features, Chrome
 * honours only the last --enable-features switch: keep Playwright's own entry in the list.
 * MOME_XVFB=0 uses the current $DISPLAY instead (a visible window).
 */
const LINUX = process.platform === 'linux';
const PLAYWRIGHT_ENABLED_FEATURES = ['CDPScreenshotNewSurface'];

async function startXvfb(): Promise<{ display: string; proc: ChildProcess } | null> {
  if (!LINUX || process.env.MOME_XVFB === '0' || !existsSync('/usr/bin/Xvfb')) return null;
  // -displayfd: Xvfb picks a free display number and writes it to the given fd
  const proc = spawn('/usr/bin/Xvfb', ['-displayfd', '3', '-screen', '0', '1920x1080x24', '-nolisten', 'tcp'], {
    stdio: ['ignore', 'ignore', 'ignore', 'pipe'],
  });
  const display = await new Promise<string>((res, rej) => {
    let buf = '';
    proc.stdio[3]!.on('data', (d: Buffer) => {
      buf += d.toString();
      if (buf.includes('\n')) res(`:${buf.trim()}`);
    });
    proc.on('exit', (c) => rej(new Error(`Xvfb exited (${c})`)));
    setTimeout(() => rej(new Error('Xvfb did not report a display')), 10_000);
  });
  return { display, proc };
}

/**
 * Launch the installed Chrome (new headless) with a persistent profile so Dawn's shader/pipeline
 * cache stays warm between runs. WebGPU canvas screenshots are black in headless — all captures
 * go through the page's readback API instead. MOME_CHROME = a chrome.exe to use instead (a private
 * copy of the locked version, so an auto-update cannot change pixels during a long film render).
 */
export async function launchChrome(opts: { headed?: boolean } = {}): Promise<BrowserContext> {
  const exe = process.env.MOME_CHROME;
  const xvfb = await startXvfb();
  const ctx = await chromium.launchPersistentContext(chromeProfileDir(), {
    ...(exe ? { executablePath: exe } : { channel: 'chrome' }),
    headless: LINUX ? false : !opts.headed,
    ...(xvfb ? { env: { ...process.env, DISPLAY: xvfb.display } } : {}),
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
      ...(LINUX ? [`--enable-features=${[...PLAYWRIGHT_ENABLED_FEATURES, 'Vulkan'].join(',')}`] : []),
    ],
  }).catch((e) => {
    xvfb?.proc.kill();
    throw e;
  });
  if (xvfb) ctx.on('close', () => xvfb.proc.kill());
  return ctx;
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
