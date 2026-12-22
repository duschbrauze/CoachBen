"""Shared helpers: load an official MIUT track (Google My Maps KML) and geo math."""
import math
import os
import xml.etree.ElementTree as ET

import numpy as np

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KML_PATH = os.path.join(BASE, "official", "miut_mymaps.kml")
# Official MIUT map of all courses (Google My Maps of the organiser, embedded on the race pages)
MYMAPS_MID = "1cHWU0VU3RU0X4wyZaeh44c0Igs5MwW4"
MYMAPS_VIEWER = f"https://www.google.com/maps/d/viewer?mid={MYMAPS_MID}"
MYMAPS_KML = f"https://www.google.com/maps/d/kml?mid={MYMAPS_MID}&forcekml=1"
KML_NS = "{http://www.opengis.net/kml/2.2}"
PROXY = os.environ.get("MIUT_PROXY")  # e.g. http://127.0.0.1:9000 behind a local proxy; standard HTTPS_PROXY works too
USER_AGENT = "MIUT-course-prep/1.0 (personal, non-commercial training page)"
R_EARTH = 6371008.8
RACE_LAYERS = {"marathon": "MIUT_Marathon", "discover": "MIUT_DISCOVER"}


def race_arg(argv, default="marathon"):
    race = argv[1] if len(argv) > 1 and not argv[1].startswith("-") else default
    if race not in RACE_LAYERS:
        raise SystemExit(f"unknown race '{race}', choose one of {sorted(RACE_LAYERS)}")
    return race


def race_dir(race):
    """official/<race> holds race-specific downloads and caches."""
    d = os.path.join(BASE, "official", race)
    os.makedirs(d, exist_ok=True)
    return d


def http_session():
    import requests

    s = requests.Session()
    s.headers["User-Agent"] = USER_AGENT
    if PROXY:
        s.proxies = {"http": PROXY, "https": PROXY}
    return s


def haversine(lat1, lon1, lat2, lon2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    dphi = p2 - p1
    dl = np.radians(np.asarray(lon2) - np.asarray(lon1))
    a = np.sin(dphi / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * R_EARTH * np.arcsin(np.sqrt(np.clip(a, 0, 1)))


def bearing(lat1, lon1, lat2, lon2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    x = math.sin(dl) * math.cos(p2)
    y = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(x, y)) + 360) % 360


def load_kml(layer):
    """Return (track [(lon, lat, ele)], points {name: (lon, lat, ele)}) for one course layer."""
    root = ET.parse(KML_PATH).getroot()
    track, points = None, {}
    for pm in root.iter(KML_NS + "Placemark"):
        name = pm.find(KML_NS + "name").text.strip()
        ls = pm.find(".//" + KML_NS + "LineString")
        pt = pm.find(".//" + KML_NS + "Point")
        if ls is not None and name == layer:
            track = [tuple(map(float, c.split(","))) for c in ls.find(KML_NS + "coordinates").text.split()]
        elif pt is not None:
            points[name] = tuple(map(float, pt.find(KML_NS + "coordinates").text.strip().split(",")))
    if track is None:
        raise RuntimeError(f"{layer} LineString not found in KML")
    return track, points


def track_arrays(race="marathon"):
    track, points = load_kml(RACE_LAYERS[race])
    lon = np.array([p[0] for p in track])
    lat = np.array([p[1] for p in track])
    ele = np.array([p[2] for p in track])
    seg = haversine(lat[:-1], lon[:-1], lat[1:], lon[1:])
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    return lon, lat, ele, cum, points


def project_point(lat, lon, plat, plon, cum):
    """Nearest-vertex projection: returns (distance_to_track_m, km_along, index)."""
    dd = haversine(lat, lon, plat, plon)
    i = int(np.argmin(dd))
    return float(dd[i]), float(cum[i] / 1000.0), i
