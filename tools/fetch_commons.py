"""Collect geotagged, freely licensed Wikimedia Commons photos along a race track.

Usage: python fetch_commons.py [marathon|discover] [--max-km 27]
Writes official/<race>/commons_candidates.json (all candidates incl. metadata) for curation.
"""
import argparse
import json
import os
import re
import time

import numpy as np

from common import haversine, http_session, race_dir, track_arrays

API = "https://commons.wikimedia.org/w/api.php"
SAMPLE_STEP_M = 300
SEARCH_RADIUS_M = 260
MAX_TRACK_DIST_M = 220


def api_get(s, params, timeout=60):
    """GET with polite pacing and Retry-After aware backoff (Wikimedia rate limits shared IPs)."""
    wait = 15
    for _ in range(8):
        r = s.get(API, params=params, timeout=timeout)
        if r.status_code == 200:
            time.sleep(1.2)
            return r.json()
        retry_after = r.headers.get("Retry-After")
        delay = int(retry_after) if retry_after and retry_after.isdigit() else wait
        print(f"  HTTP {r.status_code}, waiting {delay}s", flush=True)
        time.sleep(delay)
        wait = min(wait * 2, 240)
    r.raise_for_status()


def geosearch(s, lat, lon, cache, cache_path):
    key = f"{lat:.5f},{lon:.5f},{SEARCH_RADIUS_M}"
    if key not in cache:
        params = {
            "action": "query", "format": "json", "list": "geosearch",
            "gscoord": f"{lat}|{lon}", "gsradius": SEARCH_RADIUS_M, "gsnamespace": 6, "gslimit": 500,
        }
        cache[key] = api_get(s, params).get("query", {}).get("geosearch", [])
        with open(cache_path, "w", encoding="utf8") as f:
            json.dump(cache, f)
    return cache[key]


def imageinfo(s, titles):
    params = {
        "action": "query", "format": "json", "titles": "|".join(titles),
        "prop": "imageinfo|coordinates", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 960,
        "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|ImageDescription|DateTimeOriginal|ObjectName|AttributionRequired",
        "iiextmetadatalanguage": "de", "coprop": "type|name", "colimit": "max",
    }
    return api_get(s, params)["query"]["pages"]


def strip_html(text):
    text = re.sub(r"<[^>]+>", "", text or "")
    return re.sub(r"\s+", " ", text).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("race", nargs="?", default="marathon")
    ap.add_argument("--max-km", type=float, default=None, help="only sample the track up to this km")
    args = ap.parse_args()
    out_dir = race_dir(args.race)
    out_path = os.path.join(out_dir, "commons_candidates.json")
    cache_path = os.path.join(out_dir, "commons_geosearch_cache.json")
    lon, lat, ele, cum, _ = track_arrays(args.race)
    s = http_session()
    end = min(cum[-1], args.max_km * 1000) if args.max_km else cum[-1]
    samples = np.arange(0, end, SAMPLE_STEP_M)
    s_lat = np.interp(samples, cum, lat)
    s_lon = np.interp(samples, cum, lon)
    cache = {}
    if os.path.exists(cache_path):
        with open(cache_path, encoding="utf8") as f:
            cache = json.load(f)
    found = {}
    for i, (a, b) in enumerate(zip(s_lat, s_lon)):
        for g in geosearch(s, a, b, cache, cache_path):
            found.setdefault(g["title"], (g["lat"], g["lon"]))
        if i % 10 == 0:
            print(f"sample {i}/{len(samples)} unique files so far: {len(found)}", flush=True)
    print("unique files:", len(found))

    cands = []
    for title, (plat, plon) in found.items():
        if not re.search(r"\.(jpe?g|png|webp|tiff?)$", title, re.I):
            continue
        dd = haversine(lat, lon, plat, plon)
        i = int(np.argmin(dd))
        if dd[i] > MAX_TRACK_DIST_M:
            continue
        cands.append({"title": title, "lat": plat, "lon": plon, "off_m": round(float(dd[i])), "km": round(float(cum[i] / 1000), 3)})
    print("candidates within", MAX_TRACK_DIST_M, "m:", len(cands))

    by_title = {c["title"]: c for c in cands}
    titles = list(by_title)
    for k in range(0, len(titles), 50):
        pages = imageinfo(s, titles[k:k + 50])
        for p in pages.values():
            c = by_title.get(p.get("title"))
            if not c or "imageinfo" not in p:
                continue
            ii = p["imageinfo"][0]
            md = ii.get("extmetadata", {})
            c.update({
                "pageid": p.get("pageid"),
                "page_url": ii.get("descriptionurl"),
                "thumb_url": ii.get("thumburl"),
                "thumb_w": ii.get("thumbwidth"), "thumb_h": ii.get("thumbheight"),
                "width": ii.get("width"), "height": ii.get("height"), "mime": ii.get("mime"),
                "artist": strip_html(md.get("Artist", {}).get("value")),
                "license": strip_html(md.get("LicenseShortName", {}).get("value")),
                "license_url": md.get("LicenseUrl", {}).get("value"),
                "description": strip_html(md.get("ImageDescription", {}).get("value"))[:300],
                "date": strip_html(md.get("DateTimeOriginal", {}).get("value"))[:20],
                "object_name": strip_html(md.get("ObjectName", {}).get("value")),
            })
    cands.sort(key=lambda c: c["km"])
    with open(out_path, "w", encoding="utf8") as f:
        json.dump(cands, f, ensure_ascii=False, indent=1)
    print("wrote", out_path)


if __name__ == "__main__":
    main()
