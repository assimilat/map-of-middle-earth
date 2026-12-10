"""Canon settlement / fortification / crossing markers → markers.json (presets with the 'v2' content layer).

Sources: ME-GIS point layers, canon rows only (ORIGIN = '': the ICE / MERP rows are non-canon and never
used), plus the canon label layer (Combined_Placenames) for the kinds that have no point layer of their
own (ruins, burial sites, manor houses) and for the names of beacons and crossings. Crossings are where a
canon road meets a canon river: a bridge over the great / major rivers, a ford over the rest, unless a
canon crossing name nearby says otherwise.

The runtime (src/landmarks/markers.ts) turns each record into a small kit landmark and skips those that
fall on a named landmark. Like every baked product this file is derived from the GIS data: local only.
"""
from __future__ import annotations

import math
import re

from shapely.geometry import LineString, MultiLineString, Point
from shapely.ops import unary_union

from .config import Config, Timer
from .vectors import canon_rivers, canon_roads, norm, read

# point layer → marker kind (Cities by name: the havens; see HAVENS)
LAYERS = {"Cities": "city", "Towns": "town", "Citadels": "fortress", "Towers_and_Keeps": "tower", "Beacons": "beacon", "Hamlets": "hamlet"}
# label layer → kind, for kinds without a point layer
LABEL_KINDS = {"RuinNames": "ruin", "BurialSiteNames": "barrow", "ManorHouseNames": "manor"}
HAVENS = {"mithlond", "forlond", "harlond", "edhellond", "lond daer", "umbar", "pelargir", "dol amroth"}
DEDUP_KM = 3.0
LABEL_SNAP_KM = 12.0


def _slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", norm(s)).strip("-")


def _name(row, *cols) -> str | None:
    for c in cols:
        v = row.get(c)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return None


def _fix_name(s: str | None) -> str | None:
    """The gpkg carries a few names with a lost circumflex (Carn D�m): restore the canon spelling."""
    if s is None:
        return None
    fixes = {"Carn D�m": "Carn Dûm", "Barad-d�r": "Barad-dûr", "Khazad-d�m": "Khazad-dûm", "Khazad D�m": "Khazad-dûm",
             "Amon S�l": "Amon Sûl", "Amon D�n": "Amon Dîn", "Haudh-in-Gwan�r": "Haudh-in-Gwanûr", "Ann�minas": "Annúminas"}
    return fixes.get(s, s.replace("�", "u"))


def _in_frame(cfg: Config, x_km: float, y_km: float) -> bool:
    return cfg.x0_km <= x_km <= cfg.x1_km and cfg.y0_km <= y_km <= cfg.y1_km


def _lines(g):
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, MultiLineString):
        return list(g.geoms)
    return [x for x in getattr(g, "geoms", []) if isinstance(x, LineString)]


def bake_markers(cfg: Config) -> list[dict]:
    out: list[dict] = []
    labels = read(cfg, "Combined_Placenames", canon=True)

    def add(kind: str, name: str | None, x_km: float, y_km: float, src: str, heading: float | None = None):
        if not _in_frame(cfg, x_km, y_km):
            return
        for m in out:  # one marker per place: the first (point layer) wins
            if math.hypot(m["_km"][0] - x_km, m["_km"][1] - y_km) < DEDUP_KM and (m["kind"] == kind or (name and m["name"] == name)):
                return
        X, Z = cfg.km_to_world(x_km, y_km)
        rec = {"kind": kind, "name": name, "at": [round(X, 3), round(Z, 3)], "src": src, "_km": (x_km, y_km)}
        if heading is not None:
            rec["headingDeg"] = round(heading, 1)
        out.append(rec)

    with Timer("markers: point layers"):
        for layer, kind in LAYERS.items():
            gdf = read(cfg, layer, canon=True, margin_km=0)
            # beacon points carry no name: take the nearest canon beacon label
            blabels = labels[labels["LAYER"] == "BeaconNames"] if layer == "Beacons" else None
            for _, row in gdf.iterrows():
                p = row.geometry
                if p is None or p.is_empty:
                    continue
                p = p if isinstance(p, Point) else p.representative_point()
                name = _fix_name(_name(row, "name", "NAME"))
                if blabels is not None and len(blabels):
                    d = blabels.geometry.distance(p)
                    if d.min() / 1000 < LABEL_SNAP_KM:
                        name = _fix_name(_name(blabels.loc[d.idxmin()], "NAME"))
                k = kind
                if kind == "city" and name and norm(name) in HAVENS:
                    k = "haven"
                add(k, name, p.x / 1000, p.y / 1000, layer)

    with Timer("markers: label-only kinds"):
        for layer, kind in LABEL_KINDS.items():
            for _, row in labels[labels["LAYER"] == layer].iterrows():
                p = row.geometry
                add(kind, _fix_name(_name(row, "NAME")), p.x / 1000, p.y / 1000, "Combined_Placenames")

    with Timer("markers: road × river crossings"):
        rivers = canon_rivers(cfg)
        named_x = labels[labels["LAYER"] == "FordsandCrossingsNames"]
        river_geoms = [(r.geometry, r.cls) for r in rivers.itertuples() if r.geometry is not None]
        roads = [ln for g in canon_roads(cfg).geometry if g is not None for ln in _lines(g)]
        road_union = unary_union(roads) if roads else None
        for rg, cls in river_geoms:
            if road_union is None or not rg.intersects(road_union):
                continue
            hit = rg.intersection(road_union)
            pts = [hit] if isinstance(hit, Point) else [g for g in getattr(hit, "geoms", []) if isinstance(g, Point)]
            for p in pts:
                # the road's direction at the crossing (the bridge spans along it)
                road = min(roads, key=lambda ln: ln.distance(p))
                s = road.project(p)
                a = road.interpolate(max(0.0, s - 300))
                b = road.interpolate(min(road.length, s + 300))
                heading = math.degrees(math.atan2(b.x - a.x, b.y - a.y)) % 180  # clockwise from north, undirected
                kind = "bridge" if cls in ("great", "major") else "ford"
                name = None
                if len(named_x):
                    d = named_x.geometry.distance(p)
                    if d.min() / 1000 < LABEL_SNAP_KM:
                        name = _fix_name(_name(named_x.loc[d.idxmin()], "NAME"))
                        if name and "ford" in name.lower():
                            kind = "ford"
                        elif name and "bridge" in name.lower():
                            kind = "bridge"
                add(kind, name, p.x / 1000, p.y / 1000, "Roads×Rivers", heading)

    # stable ids: the name's slug, else kind + rounded position
    seen: dict[str, int] = {}
    for m in out:
        base = f"mk-{_slug(m['name'])}" if m["name"] else f"mk-{m['kind']}-{int(round(m['_km'][0]))}-{int(round(m['_km'][1]))}"
        n = seen.get(base, 0)
        seen[base] = n + 1
        m["id"] = base if n == 0 else f"{base}-{n + 1}"
        del m["_km"]
    out.sort(key=lambda m: m["id"])
    kinds: dict[str, int] = {}
    for m in out:
        kinds[m["kind"]] = kinds.get(m["kind"], 0) + 1
    print(f"[bake] markers: {len(out)} ({', '.join(f'{k} {v}' for k, v in sorted(kinds.items()))})")
    return out

