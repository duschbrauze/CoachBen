"""Build all derived data for MIUT races and the combined preparation page.

Usage  : python build_data.py [marathon|discover|all]
Inputs : official/miut_mymaps.kml (official courses from the organiser's Google My Maps),
         official/<race>/osm_corridor.json + osm_routes.json (fetch_osm.py), official/<race>/nominatim_reverse.json
Outputs: assets/data/<race>/route-data.js, <race GPX>, <race Google Earth KML> per race, then the combined page
         index.html (switches races client-side) plus forwarders for the old page names
"""
import collections
import datetime as dt
import json
import os
import re
import sys
from xml.sax.saxutils import escape

import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

import training
from build_page import write_page
from common import BASE, bearing, track_arrays
from course_lib import (GRADE_CLASSES, HYST_M, SIDX, STEP, SURFACES, destep, grade_class, hysteresis_steps, nearest_index,
                        osm_match, resample, runs_from, sun_times, zigzag)
from races import RACES, TAIL_FROM_CP

OSM_SOURCES = {"marathon": ["marathon"], "discover": ["discover", "marathon"]}

fmt_de = training.de


def build(race_id):
    R = RACES[race_id]
    lon_o, lat_o, ele_o, cum_o, kml_points = track_arrays(race_id)
    dist, lat, lon, ele_raw = resample(lon_o, lat_o, ele_o, cum_o)
    n = len(dist)
    ele_med, fixed = destep(median_filter(ele_raw, size=5, mode="nearest"))
    ele = gaussian_filter1d(ele_med, 1.0, mode="nearest")
    for a, b, dh in fixed:
        print(f"[{race_id}] elevation step smoothed: km {dist[a] / 1000:.2f}–{dist[b] / 1000:.2f} ({dh:+d} m)")
    up, down = hysteresis_steps(ele, HYST_M)
    cum_up, cum_down = np.cumsum(up), np.cumsum(down)
    total_up, total_down = float(cum_up[-1]), float(cum_down[-1])
    print(f"[{race_id}] distance {dist[-1] / 1000:.2f} km, D+ {total_up:.0f} m, D- {total_down:.0f} m")

    half = 5  # ±50 m window
    grade = np.zeros(n)
    for i in range(n):
        a, b = max(0, i - half), min(n - 1, i + half)
        grade[i] = (ele[b] - ele[a]) / max(dist[b] - dist[a], 1) * 100

    cls, names, routes, flags, matched = osm_match(lat, lon, OSM_SOURCES[race_id])
    surf_idx = [SIDX[c] for c in cls]
    ways = runs_from(cls, names, routes, flags, dist)

    def at_km(km):
        return int(min(n - 1, max(0, round(km * 1000 / STEP))))

    cps = []
    for cp in R["cps"]:
        if cp.get("kml") and cp["kml"] in kml_points:
            plon, plat, _ = kml_points[cp["kml"]]
            i, off = nearest_index(lat, lon, plat, plon)
        else:
            i, off = (n - 1, 0.0)
        cps.append({**{k: v for k, v in cp.items() if k != "kml"}, "km": round(dist[i] / 1000, 2), "idx": i,
                    "lat": round(float(lat[i]), 6), "lon": round(float(lon[i]), 6), "ele": round(float(ele[i])),
                    "off_m": round(off)})
    cp_idx = {c["id"]: c["idx"] for c in cps}
    tail0 = cp_idx[TAIL_FROM_CP]

    def pos(spec):
        if isinstance(spec, (int, float)):
            return at_km(spec)
        kind, val = spec
        if kind == "cp":
            return cp_idx[val]
        if kind == "rel":
            return int(min(n - 1, tail0 + round(val * 1000 / STEP)))
        if kind == "name":
            for i, nm in enumerate(names):
                if nm == val:
                    return i
            raise ValueError(f"OSM name not on track: {val}")
        raise ValueError(spec)

    def fill(text):
        return re.sub(r"\{k:([\d.]+)\}", lambda m: fmt_de(dist[pos(("rel", float(m.group(1))))] / 1000), text)

    extras = []
    for ep in R["extras"]:
        if ep["kml"] in kml_points:
            plon, plat, _ = kml_points[ep["kml"]]
            i, off = nearest_index(lat, lon, plat, plon)
            extras.append({**{k: v for k, v in ep.items() if k != "kml"}, "km": round(dist[i] / 1000, 2), "idx": i,
                           "lat": round(float(lat[i]), 6), "lon": round(float(lon[i]), 6), "ele": round(float(ele[i]))})

    pois = []
    for name, spec, desc in R["pois"]:
        i = pos(spec)
        pois.append({"name": name, "km": round(dist[i] / 1000, 2), "idx": i, "lat": round(float(lat[i]), 6),
                     "lon": round(float(lon[i]), 6), "ele": round(float(ele[i])), "desc": fill(desc)})
    pois.sort(key=lambda p: p["km"])

    def stats(i0, i1):
        seg_e = ele[i0:i1 + 1]
        d = dist[i1] - dist[i0]
        g = cum_up[i1] - cum_up[i0]
        lo = cum_down[i1] - cum_down[i0]
        gr = grade[i0:i1 + 1]
        comp = collections.Counter(cls[i0:i1 + 1])
        tot = sum(comp.values())
        nm = collections.Counter(x for x in names[i0:i1 + 1] if x and not x.startswith("("))
        rts = collections.Counter(r for rr in routes[i0:i1 + 1] for r in rr)
        return {
            "km0": round(dist[i0] / 1000, 2), "km1": round(dist[i1] / 1000, 2), "dist": round(d / 1000, 2),
            "gain": round(g), "loss": round(lo), "ele0": round(float(ele[i0])), "ele1": round(float(ele[i1])),
            "emin": round(float(seg_e.min())), "emax": round(float(seg_e.max())),
            "net_grade": round(float((ele[i1] - ele[i0]) / max(d, 1) * 100), 1),
            "max_up": round(float(gr.max()), 1), "max_down": round(float(gr.min()), 1),
            "surface": {k: round(v / tot * 100) for k, v in comp.most_common()},
            "names": [k for k, _ in nm.most_common(4)],
            "routes": [k for k, v in rts.most_common() if v * STEP >= 150],
            "effort_km": round(d / 1000 + g / 100, 1),
        }

    sections = []
    for (a, b), (od, og, ol) in zip(zip(cps[:-1], cps[1:]), R["official_sections"]):
        s = stats(a["idx"], b["idx"])
        s.update({"from": a["short"], "to": b["short"], "official_dist": od, "official_gain": og, "official_loss": ol})
        sections.append(s)

    stages = []
    for k, (a, b, title, desc, tip) in enumerate(R["stages"]):
        s = stats(pos(a), pos(b))
        s.update({"no": k + 1, "title": title, "desc": fill(desc), "tip": fill(tip)})
        stages.append(s)
    for s0, s1 in zip(stages[:-1], stages[1:]):
        assert abs(s0["km1"] - s1["km0"]) < 0.02, f"stage gap {s0['no']} -> {s1['no']}"
    assert stages[0]["km0"] == 0 and abs(stages[-1]["km1"] - dist[-1] / 1000) < 0.02, "stages must cover the course"

    tunnels = []
    for i, fl in enumerate(flags):
        if "Tunnel" in fl:
            if tunnels and i - tunnels[-1]["i1"] <= 2:
                tunnels[-1]["i1"] = i
            else:
                tunnels.append({"i0": i, "i1": i})
    tunnels = [{"km0": round(dist[t["i0"]] / 1000, 2), "km1": round(dist[t["i1"]] / 1000, 2),
                "len_m": round(dist[t["i1"]] - dist[t["i0"]] + STEP)} for t in tunnels]

    kms = []
    k = 0
    while k * 1000 < dist[-1] - 50:
        i0, i1 = at_km(k), min(n - 1, at_km(k + 1))
        s = stats(i0, i1)
        s["km"] = k + 1
        s["lat"], s["lon"] = round(float(lat[i0]), 6), round(float(lon[i0]), 6)
        kms.append(s)
        k += 1

    climbs, descents = [], []
    piv = zigzag(ele, 40.0)
    for a, b in zip(piv[:-1], piv[1:]):
        dh = ele[b] - ele[a]
        if abs(dh) < 40:
            continue
        s = stats(a, b)
        s["dh"] = round(float(dh))
        s["avg_grade"] = round(float(dh / max(dist[b] - dist[a], 1) * 100), 1)
        (climbs if dh > 0 else descents).append(s)

    steepest = {}
    for w in (100, 200, 500, 1000):
        m = int(w / STEP)
        g = (ele[m:] - ele[:-m]) / w * 100
        res = {}
        for sign, key in ((1, "up"), (-1, "down")):
            picks = []
            for j in np.argsort(-sign * g):
                if all(abs(j - p) >= m for p in picks):
                    picks.append(int(j))
                if len(picks) == 3:
                    break
            res[key] = [{"km0": round(dist[j] / 1000, 2), "km1": round(dist[j + m] / 1000, 2), "grade": round(float(g[j]), 1),
                         "dh": round(float(ele[j + m] - ele[j])), "name": names[j + m // 2]} for j in picks]
        steepest[str(w)] = res

    hist = [0.0] * len(GRADE_CLASSES)
    for i in range(0, n - 5, 5):
        hist[grade_class((ele[i + 5] - ele[i]) / (dist[i + 5] - dist[i]) * 100)] += (dist[i + 5] - dist[i]) / 1000
    surface_tot = collections.Counter()
    for c in cls:
        surface_tot[c] += STEP / 1000
    route_cov = collections.defaultdict(list)
    for i, rr in enumerate(routes):
        for r in rr:
            route_cov[r].append(dist[i])
    route_list = sorted(({"name": r, "km0": round(min(v) / 1000, 1), "km1": round(max(v) / 1000, 1),
                          "len": round(len(v) * STEP / 1000, 1)} for r, v in route_cov.items() if len(v) * STEP >= 200),
                        key=lambda x: x["km0"])

    imax = int(np.argmax(ele))
    totals = {
        "distance_km": round(dist[-1] / 1000, 2), "gain": round(total_up), "loss": round(total_down),
        "ele_max": round(float(ele.max())), "ele_max_km": round(dist[imax] / 1000, 2), "ele_max_idx": imax,
        "ele_min": round(float(ele.min())), "ele_start": round(float(ele[0])), "ele_end": round(float(ele[-1])),
        "effort_km": round(dist[-1] / 1000 + total_up / 100, 1), "osm_matched_pct": round(matched * 100),
        "surface_km": {k: round(v, 2) for k, v in surface_tot.items()},
        "grade_hist": [{"label": lbl, "color": col, "km": round(h, 2)} for (_, lbl, col), h in zip(GRADE_CLASSES, hist)],
        "points": len(lon_o),
    }

    places = []
    npth = os.path.join(BASE, "official", race_id, "nominatim_reverse.json")
    if os.path.exists(npth):
        with open(npth, encoding="utf8") as f:
            places = [{"km": r["km"], "place": r.get("place"), "parish": r.get("parish")} for r in json.load(f)]

    race_day = dt.datetime.fromisoformat(R["start_iso"].replace("Z", "+00:00")).date()
    sunrise, sunset = sun_times(race_day, float(lat[-1]), float(lon[-1]), 1)
    ctx = {"stages": stages, "sections": sections, "totals": totals, "steepest": steepest, "cps": cps,
           "race_day": race_day, "sunset": sunset}
    tail_cp = next(c for c in cps if c["id"] == TAIL_FROM_CP)
    # Everything the (race-independent) page shows about this race; the page switches races client-side.
    race = {
        "id": race_id, "name": R["name"], "short": R["name"].replace("MIUT ", ""), "route": R["route"],
        "start_iso": R["start_iso"], "start_time": R["start_time"], "date_label": R["date_label"],
        "default_target": R["default_target"], "official_photos": R["official_photos"],
        "sunrise": sunrise, "sunset": sunset, "notice": R["notice"], "training": training.cards(race_id, ctx),
        "eyebrow": R["eyebrow"], "lead": R["lead"], "sv_sub": R["sv_sub"], "layer": R["layer"], "gear": R["gear"],
        "schedule": [list(s) for s in R["schedule"]], "race_url": R["race_url"], "dropbox": R["dropbox"],
        "gpx": R["gpx"], "kml": R["kml"], "official_images": [list(x) for x in R["official_images"]],
        "shared_from": {"name": tail_cp["short"], "km": tail_cp["km"]},
    }

    data = {
        "generated": dt.date.today().isoformat(),
        "source": {
            "course": f"Offizielle Strecke {R['name']} 2026 aus der Google-My-Maps-Karte des Veranstalters (Layer {R['layer']}, "
                      f"{len(lon_o):,} Trackpunkte mit Höhe)".replace(",", "."),
            "osm": "© OpenStreetMap-Mitwirkende (ODbL) – Wege, Untergrund, Wanderrouten",
        },
        "official": dict(R["official"]),
        "race": race, "totals": totals, "total_m": round(float(dist[-1]), 1), "step": STEP,
        "lat": [round(float(v), 6) for v in lat], "lon": [round(float(v), 6) for v in lon],
        "ele": [round(float(v), 1) for v in ele], "grade": [round(float(v), 1) for v in grade], "surf": surf_idx,
        "up": [round(float(v), 1) for v in cum_up], "down": [round(float(v), 1) for v in cum_down],
        "surfaces": [{"id": s[0], "label": s[1], "color": s[2]} for s in SURFACES],
        "gradeClasses": [{"ub": ub, "label": lbl, "color": col} for ub, lbl, col in GRADE_CLASSES],
        "cps": cps, "extras": extras, "pois": pois, "sections": sections, "kms": kms, "climbs": climbs, "descents": descents,
        "steepest": steepest, "ways": ways, "routes": route_list, "stages": stages, "tunnels": tunnels, "places": places,
    }
    uniq = sorted({x for x in names if x})
    lut = {nm: i for i, nm in enumerate(uniq)}
    data["nameList"] = uniq
    data["names"] = [lut[x] if x else -1 for x in names]

    out_js = os.path.join(BASE, "assets", "data", race_id, "route-data.js")
    os.makedirs(os.path.dirname(out_js), exist_ok=True)
    with open(out_js, "w", encoding="utf8") as f:
        f.write("/* generated by tools/build_data.py – do not edit */\n"
                f"(window.MIUT_DATA = window.MIUT_DATA || {{}})[{json.dumps(race_id)}] = ")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print("wrote", out_js, os.path.getsize(out_js) // 1024, "KB")
    write_gpx(R, lon_o, lat_o, ele_o, cps, extras, pois)
    write_kml(R, dist, lat, lon, cps, pois)
    return data


def write_gpx(R, lon_o, lat_o, ele_o, cps, extras, pois):
    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<gpx version="1.1" creator="MIUT prep (tools/build_data.py)" xmlns="http://www.topografix.com/GPX/1/1">',
           f'<metadata><name>{escape(R["name"])} 2026 – offizielle Strecke</name><desc>Aus der offiziellen MIUT-Google-My-Maps-Karte '
           f'(Layer {R["layer"]}) konvertiert. Wegpunkte: Verpflegung/Cut-offs und Landmarken.</desc><time>{now}</time></metadata>']
    for cp in cps:
        desc = f"km {cp['km']:.1f} · {cp['services']}" + (f" · Cut-off {cp['cutoff']}" if cp.get("cutoff") else "")
        out.append(f'<wpt lat="{cp["lat"]}" lon="{cp["lon"]}"><ele>{cp["ele"]}</ele><name>{escape(cp["short"])}</name>'
                   f'<desc>{escape(desc)}</desc><sym>Flag, Blue</sym></wpt>')
    for p in extras + pois:
        out.append(f'<wpt lat="{p["lat"]}" lon="{p["lon"]}"><ele>{p["ele"]}</ele><name>{escape(p["name"])}</name>'
                   f'<desc>{escape("km %.1f · " % p["km"] + (p.get("desc") or p.get("note") or ""))}</desc><sym>Scenic Area</sym></wpt>')
    out.append(f"<trk><name>{escape(R['name'])} 2026</name><trkseg>")
    for a, b, e in zip(lat_o, lon_o, ele_o):
        out.append(f'<trkpt lat="{a:.7f}" lon="{b:.7f}"><ele>{e:.1f}</ele></trkpt>')
    out.append("</trkseg></trk></gpx>")
    path = os.path.join(BASE, R["gpx"])
    with open(path, "w", encoding="utf8") as f:
        f.write("\n".join(out))
    print("wrote", path)


def write_kml(R, dist, lat, lon, cps, pois):
    def heading_at(d):
        a, b = max(0.0, d - 200), min(dist[-1], d + 200)
        return bearing(float(np.interp(a, dist, lat)), float(np.interp(a, dist, lon)),
                       float(np.interp(b, dist, lat)), float(np.interp(b, dist, lon)))

    coords = " ".join(f"{b:.6f},{a:.6f},0" for a, b in zip(lat[::2], lon[::2]))
    cp_pm = "".join(f'<Placemark><name>{escape(cp["short"])} (km {cp["km"]:.1f})</name><styleUrl>#cp</styleUrl>'
                    f'<description>{escape(cp["services"])}</description><Point><coordinates>{cp["lon"]},{cp["lat"]},0</coordinates></Point></Placemark>'
                    for cp in cps)
    poi_pm = "".join(f'<Placemark><name>{escape(p["name"])}</name><styleUrl>#poi</styleUrl><description>{escape("km %.1f – %s" % (p["km"], p["desc"]))}'
                     f'</description><Point><coordinates>{p["lon"]},{p["lat"]},0</coordinates></Point></Placemark>' for p in pois)
    kmm = "".join(f'<Placemark><name>{k}</name><styleUrl>#km</styleUrl><Point><coordinates>{float(np.interp(k * 1000, dist, lon)):.6f},'
                  f'{float(np.interp(k * 1000, dist, lat)):.6f},0</coordinates></Point></Placemark>' for k in range(1, int(dist[-1] // 1000) + 1))
    tour, prev_h = [], None
    for d in np.arange(0, dist[-1], 150.0):
        a, b = float(np.interp(d, dist, lat)), float(np.interp(d, dist, lon))
        h = heading_at(d)
        if prev_h is not None:
            while h - prev_h > 180:
                h -= 360
            while h - prev_h < -180:
                h += 360
        prev_h = h
        tour.append(f'<gx:FlyTo><gx:duration>{2.0 if d else 4.0}</gx:duration><gx:flyToMode>smooth</gx:flyToMode><LookAt>'
                    f'<longitude>{b:.6f}</longitude><latitude>{a:.6f}</latitude><altitude>0</altitude><heading>{h % 360:.1f}</heading>'
                    f'<tilt>68</tilt><range>650</range><altitudeMode>relativeToGround</altitudeMode></LookAt></gx:FlyTo>')
    minutes = round(len(tour) * 2 / 60)
    kml = f'''<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
<name>{escape(R["name"])} – 3D-Streckenflug</name>
<open>1</open>
<description>Doppelklick auf „Streckenflug abspielen“ (Google Earth Pro) startet einen ca. {minutes}-minütigen Flug entlang der Strecke.</description>
<Style id="route"><LineStyle><color>ff00c8ff</color><width>5</width></LineStyle></Style>
<Style id="cp"><IconStyle><scale>1.3</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/red-circle.png</href></Icon></IconStyle></Style>
<Style id="poi"><IconStyle><scale>0.9</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/camera.png</href></Icon></IconStyle></Style>
<Style id="km"><IconStyle><scale>0.5</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png</href></Icon></IconStyle><LabelStyle><scale>0.8</scale></LabelStyle></Style>
<gx:Tour><name>▶ Streckenflug abspielen</name><gx:Playlist>
{"".join(tour)}
</gx:Playlist></gx:Tour>
<Placemark><name>{escape(R["name"])} Strecke</name><styleUrl>#route</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>{coords}</coordinates></LineString></Placemark>
<Folder><name>Verpflegung / Start / Ziel</name>{cp_pm}</Folder>
<Folder><name>Landmarken</name>{poi_pm}</Folder>
<Folder><name>Kilometer</name><visibility>1</visibility>{kmm}</Folder>
</Document>
</kml>'''
    path = os.path.join(BASE, R["kml"])
    with open(path, "w", encoding="utf8") as f:
        f.write(kml)
    print("wrote", path)


if __name__ == "__main__":
    arg = sys.argv[1] if len(sys.argv) > 1 else "all"
    for rid in (RACES if arg == "all" else [arg]):
        build(rid)
    write_page()
