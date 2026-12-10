import type { LandmarkDefinition } from './types.ts';
import { contentEnabled } from '../world/framePreset.ts';

/**
 * Every src/landmarks/<id>/index.ts default-exports a defineLandmark(...) bundle; the frame preset's
 * content layers choose which of them the world builds (contentEnabled).
 */
const modules = import.meta.glob<{ default: LandmarkDefinition }>('./*/index.ts', { eager: true });

export const LANDMARKS: LandmarkDefinition[] = Object.values(modules)
  .map((m) => m.default)
  .filter((d) => contentEnabled(d.content))
  .sort((a, b) => a.id.localeCompare(b.id));
