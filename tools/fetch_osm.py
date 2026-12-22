"""Fetch OSM ways (highway + levada waterways) and hiking route relations in a corridor around a race track.

Usage: python fetch_osm.py [marathon|discover] [--max-km 27.5]
"""
import argparse
import json
import os
import time

import numpy as np

from common import http_session, race_dir, track_arrays

ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
STEP_M = 30
RADIUS_M = 25


def overpass(s, query):
    wait = 20
    for attempt in range(14):
        ep = ENDPOINTS[attempt % len(ENDPOINTS)]
        try:
            r = s.post(ep, data={"data": query}, timeout=300)
        except Exception as e:  # noqa: BLE001 - network hiccups through proxy
            print(ep, "error", e, flush=True)
            time.sleep(wait)
            continue
        print(ep, r.status_code, len(r.content), flush=True)
        if r.status_code == 200 and r.content.lstrip().startswith(b"{"):
            return r.json()
        time.sleep(wait)
        wait = min(wait * 1.5, 120)
    raise SystemExit("Overpass failed")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("race", nargs="?", default="marathon")
    ap.add_argument("--max-km", type=float, default=None, help="only query the corridor up to this km")
    args = ap.parse_args()
    race = args.race
    out_dir = race_dir(race)
    lon, lat, ele, cum, _ = track_arrays(race)
    end = min(cum[-1], args.max_km * 1000) if args.max_km else cum[-1]
    grid = np.arange(0, end, STEP_M)
    glat, glon = np.interp(grid, cum, lat), np.interp(grid, cum, lon)
    poly = ",".join(f"{a:.6f},{b:.6f}" for a, b in zip(glat, glon))
    query = (
        f"[out:json][timeout:240];("
        f"way(around:{RADIUS_M},{poly})[highway];"
        f"way(around:{RADIUS_M},{poly})[waterway~\"canal|ditch|drain|stream\"];"
        f"way(around:{RADIUS_M},{poly})[tunnel];"
        f");out tags geom;"
    )
    s = http_session()
    data = overpass(s, query)
    with open(os.path.join(out_dir, "osm_corridor.json"), "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False)
    ids = [str(e["id"]) for e in data["elements"] if "highway" in e.get("tags", {})]
    print("ways:", len(data["elements"]), "highways:", len(ids))
    rels = overpass(s, f'[out:json][timeout:180];way(id:{",".join(ids)});rel(bw)[route~"hiking|foot|walking|running"];out body;')
    with open(os.path.join(out_dir, "osm_routes.json"), "w", encoding="utf8") as f:
        json.dump(rels["elements"], f, ensure_ascii=False)
    print("route relations:", len(rels["elements"]))


if __name__ == "__main__":
    main()
