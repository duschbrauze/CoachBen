"""Reverse-geocode points along a race track (Nominatim, 1 req/s) to name roads, paths and places.

Usage: python fetch_nominatim.py [marathon|discover]
"""
import json
import os
import sys
import time

import numpy as np

from common import http_session, race_arg, race_dir, track_arrays

STEP_M = 250


def main():
    race = race_arg(sys.argv)
    out_path = os.path.join(race_dir(race), "nominatim_reverse.json")
    lon, lat, ele, cum, _ = track_arrays(race)
    s = http_session()
    cache = {}
    if os.path.exists(out_path):
        with open(out_path, encoding="utf8") as f:
            cache = {f"{r['km']:.3f}": r for r in json.load(f)}
    out = []
    for dist in np.arange(0, cum[-1], STEP_M):
        km = float(dist / 1000)
        key = f"{km:.3f}"
        if key in cache:
            out.append(cache[key])
            continue
        a, b = float(np.interp(dist, cum, lat)), float(np.interp(dist, cum, lon))
        r = s.get("https://nominatim.openstreetmap.org/reverse",
                  params={"lat": a, "lon": b, "format": "jsonv2", "zoom": 17, "addressdetails": 1, "namedetails": 1, "extratags": 1},
                  timeout=30)
        time.sleep(1.1)
        if r.status_code != 200:
            print(km, "HTTP", r.status_code, flush=True)
            continue
        j = r.json()
        addr = j.get("address", {})
        rec = {
            "km": round(km, 3), "lat": a, "lon": b,
            "name": j.get("name"), "category": j.get("category"), "type": j.get("type"),
            "road": addr.get("road") or addr.get("path") or addr.get("footway") or addr.get("track"),
            "place": addr.get("hamlet") or addr.get("village") or addr.get("locality") or addr.get("neighbourhood") or addr.get("suburb"),
            "parish": addr.get("city_district") or addr.get("town") or addr.get("municipality"),
            "surface": (j.get("extratags") or {}).get("surface"),
            "display": j.get("display_name"),
        }
        out.append(rec)
        print(f"km {km:5.2f} {rec['category']}/{rec['type']} {rec['name']} | {rec['place']}", flush=True)
        with open(out_path, "w", encoding="utf8") as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
    with open(out_path, "w", encoding="utf8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("wrote", out_path, len(out))


if __name__ == "__main__":
    main()
