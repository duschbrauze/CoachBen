"""Download the official MIUT course map (Google My Maps of the organiser) to official/miut_mymaps.kml.

Usage: python fetch_course.py
The KML holds every MIUT course with elevation plus the aid stations; build_data.py reads the race layers from it.
It is not part of the repository (organiser's data) – run this once after cloning, and again to pick up course changes.
"""
import os

from common import KML_PATH, MYMAPS_KML, MYMAPS_VIEWER, RACE_LAYERS, http_session


def main():
    r = http_session().get(MYMAPS_KML, timeout=120)
    r.raise_for_status()
    missing = [layer for layer in RACE_LAYERS.values() if f"<name>{layer}</name>" not in r.text]
    if missing:
        raise SystemExit(f"downloaded map lacks course layer(s) {missing} – check {MYMAPS_VIEWER}")
    changed = not os.path.exists(KML_PATH) or open(KML_PATH, "rb").read() != r.content
    os.makedirs(os.path.dirname(KML_PATH), exist_ok=True)
    with open(KML_PATH, "wb") as f:
        f.write(r.content)
    print(f"wrote {KML_PATH} ({len(r.content) // 1024} KB, {'changed' if changed else 'unchanged'})")


if __name__ == "__main__":
    main()
