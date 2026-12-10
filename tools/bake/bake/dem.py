"""Read the Arda 32k UInt16 DEM over the world frame → metres above sea + land fraction.

The 16-bit data carries a tone curve relative to the metric 8-bit ME-DEM (19.05 m/grey level);
we invert the measured table (world.json → vertical.demCalibration) per source pixel, then
area-average down to the heightfield resolution in horizontal strips (bounded memory).
"""
from __future__ import annotations

import cv2
import numpy as np
import rasterio
from rasterio.windows import Window

from .config import Config, Timer


def _read_window(cfg: Config, src, x0_km: float, x1_km: float, y1_km: float, W: int, H: int, strip_rows: int) -> tuple[np.ndarray, np.ndarray]:
    """Calibrated metres + land fraction of the frame [x0, x1] × [y1 − H·px, y1] at W × H (strip by strip)."""
    cal = cfg.world["vertical"]["demCalibration"]
    u16 = np.asarray(cal["u16"], dtype=np.float32)
    grey = np.asarray(cal["grey"], dtype=np.float32)
    m_per_grey = float(cal["metresPerGrey"])
    metres = np.zeros((H, W), np.float32)
    land = np.zeros((H, W), np.float32)
    st = src.transform
    src_px = st.a
    for r0 in range(0, H, strip_rows):
        r1 = min(H, r0 + strip_rows)
        top_m = y1_km * 1000 - r0 * cfg.px_m
        bot_m = y1_km * 1000 - r1 * cfg.px_m
        col_off = (x0_km * 1000 - st.c) / src_px
        row_off = (st.f - top_m) / src_px
        win = Window(round(col_off), round(row_off), round((x1_km - x0_km) * 1000 / src_px), round((top_m - bot_m) / src_px))
        data = src.read(1, window=win, boundless=True, fill_value=0)
        m = np.interp(data.astype(np.float32), u16, grey).astype(np.float32) * m_per_grey
        lm = (data > 0).astype(np.float32)
        metres[r0:r1] = cv2.resize(m, (W, r1 - r0), interpolation=cv2.INTER_AREA)
        land[r0:r1] = cv2.resize(lm, (W, r1 - r0), interpolation=cv2.INTER_AREA)
        print(f"[bake]   rows {r0:4d}-{r1:4d} / {H}", flush=True)
    return metres, land


def read_dem(cfg: Config, strip_rows: int = 160) -> tuple[np.ndarray, np.ndarray]:
    anchor = cfg.world["frames"][cfg.preset].get("demAnchor")
    tag = f"_anchor-{anchor}" if anchor else ""
    cache_h = cfg.cache / f"dem_metres_{cfg.W}x{cfg.H}{tag}.npy"
    cache_l = cfg.cache / f"dem_land_{cfg.W}x{cfg.H}{tag}.npy"
    if cache_h.exists() and cache_l.exists():
        print("[bake] dem: using cache")
        return np.load(cache_h), np.load(cache_l)

    with Timer("dem read + calibrate + resample"), rasterio.open(cfg.path(*cfg.world["source"]["dem"].split("/"))) as src:
        metres, land = _read_window(cfg, src, cfg.x0_km, cfg.x1_km, cfg.y1_km, cfg.W, cfg.H, strip_rows)
        if anchor:
            # demAnchor: the anchor preset's window is resampled exactly as that preset's own bake does
            # (same strips, same source window rounding) and pasted in, so a larger frame reproduces the
            # anchor's DEM bit for bit inside it (the full frame keeps the V1 heights, landmark seating and
            # framing); outside it the frame's own resample stands (sub-pixel seams at the anchor's edge)
            a = cfg.world["frames"][anchor]
            af, ah = a["frame"], a["heightfield"]
            assert abs(ah["kmPerPixel"] - cfg.px_km) < 1e-9, "demAnchor needs the same kmPerPixel"
            c0 = (af["xMinKm"] - cfg.x0_km) / cfg.px_km
            r0 = (cfg.y1_km - af["yMaxKm"]) / cfg.px_km
            assert abs(c0 - round(c0)) < 1e-6 and abs(r0 - round(r0)) < 1e-6, "demAnchor frame must lie on this frame's pixel grid"
            c0, r0 = round(c0), round(r0)
            am, al = _read_window(cfg, src, af["xMinKm"], af["xMaxKm"], af["yMaxKm"], ah["width"], ah["height"], strip_rows)
            metres[r0 : r0 + ah["height"], c0 : c0 + ah["width"]] = am
            land[r0 : r0 + ah["height"], c0 : c0 + ah["width"]] = al
            print(f"[bake]   dem anchor '{anchor}': {ah['width']}x{ah['height']} pasted at col {c0}, row {r0}")
    np.save(cache_h, metres)
    np.save(cache_l, land)
    print(f"[bake] dem: metres {metres.min():.0f}..{metres.max():.0f}, land {land.mean() * 100:.1f}%")
    return metres, land
