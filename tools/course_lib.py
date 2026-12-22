"""Race-independent course analysis: resampling, elevation stats, OSM way matching, classification."""
import collections
import json
import math
import os

import numpy as np

from common import BASE, haversine

STEP = 10.0
HYST_M = 1.0

SURFACES = [
    ("road", "Asphalt / Beton", "#64748b"),
    ("cobble", "Pflaster / Calçada", "#b45309"),
    ("gravel", "Forstweg / Schotter", "#eab308"),
    ("trail", "Pfad / Trail", "#16a34a"),
    ("levada", "Levada-Weg", "#0ea5e9"),
    ("steps", "Treppen / Stufen", "#dc2626"),
    ("unknown", "nicht zugeordnet", "#cbd5e1"),
]
SIDX = {s[0]: i for i, s in enumerate(SURFACES)}
ROAD_HW = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "service",
           "living_street", "road", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"}
PAVED = {"asphalt", "concrete", "concrete:plates", "concrete:lanes", "paved", "chipseal", "metal"}
COBBLE = {"sett", "cobblestone", "unhewn_cobblestone", "paving_stones", "stone", "bricks", "cobblestone:flattened"}
LOOSE = {"gravel", "fine_gravel", "compacted", "pebblestone"}
HW_DE = {"path": "Pfad", "footway": "Fußweg", "track": "Wirtschaftsweg", "steps": "Treppe", "residential": "Wohnstraße",
         "service": "Zufahrtsweg", "secondary": "Regionalstraße", "primary": "Hauptstraße", "tertiary": "Nebenstraße",
         "unclassified": "Nebenstraße", "pedestrian": "Fußgängerbereich", "trunk": "Schnellstraße", "bridleway": "Reitweg"}

GRADE_CLASSES = [  # (upper bound %, label, colour) – lower bound is previous upper bound
    (-30, "≤ −30 %", "#1e3a8a"), (-20, "−30…−20 %", "#1d4ed8"), (-12, "−20…−12 %", "#0284c7"),
    (-6, "−12…−6 %", "#38bdf8"), (-2, "−6…−2 %", "#7dd3fc"), (2, "−2…+2 %", "#22c55e"),
    (6, "+2…+6 %", "#facc15"), (12, "+6…+12 %", "#f59e0b"), (20, "+12…+20 %", "#ef4444"),
    (30, "+20…+30 %", "#b91c1c"), (999, "≥ +30 %", "#7f1d1d"),
]


def resample(lon, lat, ele, cum):
    d = np.arange(0.0, cum[-1], STEP)
    if cum[-1] - d[-1] > 1:
        d = np.append(d, cum[-1])
    return d, np.interp(d, cum, lat), np.interp(d, cum, lon), np.interp(d, cum, ele)


def destep(e, win=5, max_rise=35.0, spread=10):
    """Spread implausible elevation jumps (> max_rise m within win samples, i.e. > 70 % over 50 m) linearly over
    ±spread samples. Such jumps are artefacts of stitched track pieces; the net elevation change is preserved."""
    e = np.array(e, dtype=float)
    n, i, fixed = len(e), 0, []
    while i < n - win:
        if abs(e[i + win] - e[i]) > max_rise:
            a, b = max(0, i - spread), min(n - 1, i + win + spread)
            fixed.append((a, b, round(float(e[b] - e[a]))))
            e[a:b + 1] = np.linspace(e[a], e[b], b - a + 1)
            i = b
        else:
            i += 1
    return e, fixed


def hysteresis_steps(e, th):
    """Per-sample accepted climb/descent increments (sum = total D+/D-)."""
    up = np.zeros_like(e)
    down = np.zeros_like(e)
    ref = e[0]
    for i in range(1, len(e)):
        if e[i] - ref >= th:
            up[i] = e[i] - ref
            ref = e[i]
        elif ref - e[i] >= th:
            down[i] = ref - e[i]
            ref = e[i]
    return up, down


def zigzag(e, prominence):
    piv, trend, ext = [0], 0, 0
    for i in range(1, len(e)):
        if trend == 0:
            if e[i] - e[0] >= prominence:
                trend, ext = 1, i
            elif e[0] - e[i] >= prominence:
                trend, ext = -1, i
        elif trend == 1:
            if e[i] > e[ext]:
                ext = i
            elif e[ext] - e[i] >= prominence:
                piv.append(ext)
                trend, ext = -1, i
        else:
            if e[i] < e[ext]:
                ext = i
            elif e[i] - e[ext] >= prominence:
                piv.append(ext)
                trend, ext = 1, i
    if ext != piv[-1]:
        piv.append(ext)
    if piv[-1] != len(e) - 1:
        piv.append(len(e) - 1)
    return piv


def local_xy(lat, lon, lat0, lon0):
    k = math.cos(math.radians(lat0))
    return (np.asarray(lon, float) - lon0) * 111320.0 * k, (np.asarray(lat, float) - lat0) * 110574.0


def nearest_segments(px, py, dirx, diry, segs, maxd, align_weight=10.0):
    S = np.array(segs, dtype=float)
    x1, y1, x2, y2, wi = S.T
    vx, vy = x2 - x1, y2 - y1
    L = np.hypot(vx, vy) + 1e-9
    ux, uy = vx / L, vy / L
    best_w = np.full(len(px), -1, dtype=int)
    best_d = np.full(len(px), np.inf)
    for c in range(0, len(px), 200):
        sl = slice(c, c + 200)
        PX, PY = px[sl, None], py[sl, None]
        t = np.clip(((PX - x1) * vx + (PY - y1) * vy) / (L * L), 0, 1)
        d = np.hypot(PX - (x1 + t * vx), PY - (y1 + t * vy))
        align = np.abs(dirx[sl, None] * ux + diry[sl, None] * uy)
        j = np.argmin(d + align_weight * (1 - align), axis=1)
        dd = d[np.arange(len(j)), j]
        best_w[sl] = np.where(dd <= maxd, wi[j].astype(int), -1)
        best_d[sl] = dd
    return best_w, best_d


def mode_filter(values, half):
    out = list(values)
    for i in range(len(values)):
        win = values[max(0, i - half): i + half + 1]
        out[i] = collections.Counter(win).most_common(1)[0][0]
    return out


def classify(tags, levada_near):
    hw = tags.get("highway", "")
    sf = (tags.get("surface") or "").split(";")[0]
    name = (tags.get("name") or "").lower()
    is_levada = levada_near or name.startswith("levada") or "levada" in name
    if hw == "steps":
        return "steps"
    if sf in PAVED:
        return "road"
    if sf in COBBLE:
        return "cobble"
    if hw in ROAD_HW and not sf:
        return "road"
    if hw == "track":
        return "levada" if "levada" in name else "gravel"
    if sf in LOOSE:
        return "gravel"
    if hw in ("path", "footway", "bridleway", "cycleway", "pedestrian") or sf:
        return "levada" if is_levada else "trail"
    return "unknown"


def route_label(tags):
    name = tags.get("name") or tags.get("ref") or "?"
    ref = tags.get("ref")
    if ref and ref.startswith("PR") and ref not in name:
        name = f"{ref} – {name}"
    return name.replace(" - ", " – ")


def load_osm(sources):
    """Merge OSM corridor ways and route relations of several official/<race> caches (deduplicated by id)."""
    ways, rels = {}, {}
    for src in sources:
        d = os.path.join(BASE, "official", src)
        p = os.path.join(d, "osm_corridor.json")
        if os.path.exists(p):
            with open(p, encoding="utf8") as f:
                for e in json.load(f)["elements"]:
                    if e.get("type") == "way" and e.get("geometry"):
                        ways[e["id"]] = e
        p = os.path.join(d, "osm_routes.json")
        if os.path.exists(p):
            with open(p, encoding="utf8") as f:
                for r in json.load(f):
                    rels[r["id"]] = r
    return list(ways.values()), list(rels.values())


def osm_match(lat, lon, sources):
    ways, rels = load_osm(sources)
    way_routes = collections.defaultdict(list)
    for r in rels:
        t = r.get("tags", {})
        if (t.get("name") or "").startswith("Percurso de treino"):
            continue
        if not (t.get("network") in ("rwn", "lwn", "nwn", "iwn") or t.get("ref")):
            continue
        for m in r.get("members", []):
            if m.get("type") == "way":
                way_routes[m["ref"]].append(route_label(t))

    lat0, lon0 = float(np.mean(lat)), float(np.mean(lon))
    hw_segs, wt_segs = [], []
    for wi, w in enumerate(ways):
        g = w["geometry"]
        x, y = local_xy([p["lat"] for p in g], [p["lon"] for p in g], lat0, lon0)
        tags = w.get("tags", {})
        if "highway" in tags:
            target = hw_segs
        elif tags.get("waterway") in ("canal", "ditch", "drain"):
            target = wt_segs
        else:
            continue
        for k in range(len(g) - 1):
            target.append((x[k], y[k], x[k + 1], y[k + 1], wi))
    px, py = local_xy(lat, lon, lat0, lon0)
    dx, dy = np.gradient(px), np.gradient(py)
    n = np.hypot(dx, dy) + 1e-9
    dx, dy = dx / n, dy / n
    hw_w, _ = nearest_segments(px, py, dx, dy, hw_segs, 15.0)
    fb_w, _ = nearest_segments(px, py, dx, dy, hw_segs, 25.0)
    hw_w = np.where(hw_w >= 0, hw_w, fb_w)
    wt_w, _ = nearest_segments(px, py, dx, dy, wt_segs, 7.0, align_weight=6.0)

    cls, names, routes, flags = [], [], [], []
    for i in range(len(px)):
        if hw_w[i] < 0:
            cls.append("unknown")
            names.append(None)
            routes.append(())
            flags.append("")
            continue
        w = ways[hw_w[i]]
        t = w.get("tags", {})
        cls.append(classify(t, wt_w[i] >= 0))
        nm = t.get("name")
        if not nm:
            nm = "(" + HW_DE.get(t.get("highway"), "Weg") + " ohne Namen)"
        names.append(nm)
        routes.append(tuple(sorted(set(way_routes.get(w["id"], [])))))
        fl = []
        if t.get("bridge") not in (None, "no"):
            fl.append("Brücke")
        if t.get("tunnel") not in (None, "no"):
            fl.append("Tunnel")
        flags.append("/".join(fl))
    cls = mode_filter(cls, 3)
    names = mode_filter(names, 3)
    matched = float(np.mean(hw_w >= 0))
    print(f"OSM match: {matched * 100:.1f}% of samples matched to a way")
    return cls, names, routes, flags, matched


def runs_from(cls, names, routes, flags, dist):
    runs = []
    for i in range(len(cls)):
        key = (names[i], cls[i])
        if runs and runs[-1]["key"] == key:
            r = runs[-1]
            r["i1"] = i
            r["routes"].update(routes[i])
            if flags[i]:
                r["flags"].add(flags[i])
        else:
            runs.append({"key": key, "i0": i, "i1": i, "routes": set(routes[i]), "flags": {flags[i]} if flags[i] else set()})
    merged = []
    for r in runs:
        length = dist[r["i1"]] - dist[r["i0"]] + STEP
        if merged and length < 40:
            merged[-1]["i1"] = r["i1"]
            continue
        if merged and merged[-1]["key"] == r["key"]:
            merged[-1]["i1"] = r["i1"]
            merged[-1]["routes"].update(r["routes"])
            continue
        merged.append(r)
    out = []
    for r in merged:
        out.append({
            "km0": round(dist[r["i0"]] / 1000, 3), "km1": round(dist[r["i1"]] / 1000, 3),
            "name": r["key"][0] or "(nicht in OSM zugeordnet)", "cls": r["key"][1],
            "routes": sorted(r["routes"]), "flags": sorted(f for f in r["flags"] if f),
        })
    return out


def grade_class(g):
    for k, (ub, _, _) in enumerate(GRADE_CLASSES):
        if g < ub:
            return k
    return len(GRADE_CLASSES) - 1


def nearest_index(lat_a, lon_a, plat, plon):
    dd = haversine(lat_a, lon_a, plat, plon)
    i = int(np.argmin(dd))
    return i, float(dd[i])


def sun_times(date, lat, lon, utc_offset_h):
    """Sunrise/sunset (local minutes after midnight) – NOAA approximation, good to ~1-2 min."""
    n = date.timetuple().tm_yday
    gamma = 2 * math.pi / 365 * (n - 1)
    eqtime = 229.18 * (0.000075 + 0.001868 * math.cos(gamma) - 0.032077 * math.sin(gamma)
                       - 0.014615 * math.cos(2 * gamma) - 0.040849 * math.sin(2 * gamma))
    decl = (0.006918 - 0.399912 * math.cos(gamma) + 0.070257 * math.sin(gamma) - 0.006758 * math.cos(2 * gamma)
            + 0.000907 * math.sin(2 * gamma) - 0.002697 * math.cos(3 * gamma) + 0.00148 * math.sin(3 * gamma))
    phi = math.radians(lat)
    ha = math.degrees(math.acos(math.cos(math.radians(90.833)) / (math.cos(phi) * math.cos(decl)) - math.tan(phi) * math.tan(decl)))
    sunrise = 720 - 4 * (lon + ha) - eqtime + utc_offset_h * 60
    sunset = 720 - 4 * (lon - ha) - eqtime + utc_offset_h * 60
    return round(sunrise), round(sunset)
