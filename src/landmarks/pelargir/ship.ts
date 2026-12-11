import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';

export interface ShipOpts {
  /** hull length, km (diorama scale: the ships are exaggerated like the Grey Havens' swan-ship) */
  len?: number;
  /** water surface, local y */
  water?: number;
  hull?: number;
  sail?: number;
  /** masts (1 or 2) */
  masts?: 1 | 2;
  /** sails furled (moored) or set */
  furled?: boolean;
  lod?: 0 | 1 | 2;
  /** coarsest LOD keeping the hull (default 1) */
  hullLod?: 0 | 1 | 2;
}

/** a slim elliptical hull section, finer towards bow and stern (after the Grey Havens' swan-ship) */
function section(w: number, len: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const c = Math.cos(a);
    out.push([Math.sin(a) * w * (1 - 0.45 * Math.abs(c) ** 1.4), c * len]);
  }
  return out;
}

/**
 * A sea-going ship of Gondor or the Havens of Umbar, kit only: a lofted hull, a raised stern deck, one or two
 * masts with a square sail set or furled on its yard. `at` is the hull's centre on the water, `bowDeg` the
 * compass bearing the bow points to (0 = north / local −z, 90 = east).
 */
export function ship(k: ProxyKit, at: V2, bowDeg: number, o: ShipOpts = {}): void {
  const L = o.len ?? 0.36;
  const y = o.water ?? 0;
  const lod = o.lod ?? 0;
  const b = (bowDeg * Math.PI) / 180;
  const ax: V2 = [Math.sin(b), -Math.cos(b)];
  // the loft's length runs along local +z before the yaw: yaw so +z points along the bow
  const yaw = (Math.atan2(ax[0], ax[1]) * 180) / Math.PI;
  const hull = o.hull ?? 0x2a2622;
  const w = L * 0.13;
  k.loft(
    'wood',
    [
      { outline: section(w * 0.35, L * 0.4), y: y - 0.02 },
      { outline: section(w * 0.85, L * 0.48), y: y + 0.008 },
      { outline: section(w, L * 0.5), y: y + 0.03 },
    ],
    { at: [at[0], 0, at[1]], rot: [0, yaw, 0], color: hull, lod: o.hullLod ?? 1 },
  );
  // the stern castle (aft, −bow)
  const st: V2 = [at[0] - ax[0] * L * 0.36, at[1] - ax[1] * L * 0.36];
  k.box('wood', w * 1.3, 0.018, L * 0.16, { at: [st[0], y + 0.028, st[1]], rot: [0, yaw, 0], seat: false, color: hull, shade: 1.15, lod: 0 });
  const masts = o.masts ?? 1;
  const sail = o.sail ?? 0xd8cdb4;
  for (let m = 0; m < masts; m++) {
    const off = masts === 1 ? 0.02 : m === 0 ? 0.16 : -0.12;
    const mp: V2 = [at[0] + ax[0] * L * off, at[1] + ax[1] * L * off];
    const mh = L * (m === 0 ? 0.62 : 0.5);
    k.cylinder('wood', 0.0035, 0.005, mh, { at: [mp[0], y + 0.02, mp[1]], seg: 5, color: 0x4a3a2a, lod });
    if (o.furled) {
      // the yard with the sail rolled on it, across the hull
      k.box('wood', L * 0.42, 0.012, 0.012, { at: [mp[0], y + 0.02 + mh * 0.82, mp[1]], rot: [0, yaw, 0], seat: false, color: sail, shade: 0.85, lod: 0 });
    } else {
      // a square sail set across the hull, bellied a little
      k.box('plaster', L * 0.44, mh * 0.55, 0.006, { at: [mp[0] + ax[0] * 0.006, y + 0.02 + mh * 0.3, mp[1] + ax[1] * 0.006], rot: [0, yaw, 0], seat: false, color: sail, lod });
    }
  }
}
