"""Curate Commons photos along a race track, download 960px thumbnails and write assets/data/<race>/photos.js.

Usage: python curate_photos.py [marathon|discover|all] [contact_sheet_dir]
Selection is a hand-curated list of title fragments per race – chosen so the photos show the course,
its landmarks or the views runners get, not interiors / plant macros / mis-geotagged files.
Candidates of all races are pooled (the Discover shares its second half with the Marathon) and re-projected
onto the race track; image files live in the shared assets/photos folder.
"""
import json
import os
import re
import sys
import time

import numpy as np
from PIL import Image, ImageDraw

from common import BASE, haversine, http_session, track_arrays

PHOTO_DIR = os.path.join(BASE, "assets", "photos")
RACE_IDS = ["marathon", "discover"]
MAX_OFF_M = 220

MARATHON_HEAD = [
    "Madeira - Fontenario de Nossa Senhora do Monte - 01", "Madeira Funchal Fonte de Nossa Senhora do Monte 2016 1",
    "Madeira - Carros de cesto do Monte - 01", "Carreiros do Monte (1)",
    "Santuário da Nossa Senhora da Paz - Funchal - Portugal (51874656219)", "Madeira 047 Terreiro da Luta",
    "Route to Pico Alto 1129m", "Parque Ecologico do Funchal, Madeira, Portugal, June-July 2011 - panoramio",
]
TAIL = [  # Chão da Lagoa -> Machico (shared by Marathon and Discover)
    "Percurso entre o Poiso e o Pico do Areeiro - Ilha da Madeira - Portugal (11", "Percurso entre o Poiso e o Pico do Areeiro - Ilha da Madeira - Portugal (49",
    "Paisagem entre o Poiso e o Pico do Areeiro",
    "Encostas da Madeira sob nuvens baixas vistas da ER 202", "Poiso pass, Madeira - Jan 2012", "Arieiro from far away",
    "Madeira - Camiño do Pico do Areeiro - 01",
    "Levada do Furado, Madeira - 2013-04-05", "Lagoa da Portela, Madeira - 2013-04-05",
    "Nossa Senhora do Bom Caminho, ER102", "Porto da Cruz, Madeira - 2013-04-05", "Restaurant Miradouro da Portela",
    "Madeira 227 Machico (5544647739)", "Madeira 225 Machico (5544628683)",
    "Ponta de São Lourenço - Ilha da Madeira - Portugal (2846222462)", "Risky path above the ocean",
    "Boca do Risco - Ilha da Madeira - Portugal (434009598)", "Machico in 2026", "Machico, Portugal - panoramio.jpg",
    "Levada MCH-CNL 00",
    "Pico do Facho, Machico, Madeira - 2013-01-11", "Machico, Madeira - 2013-01-11 - 86138942",
    "Machico, Madeira - 2013-01-11 - 86138943", "Vista da Ponta de São Lourenço", "Paisagem junto ao Pico do Facho",
    "Panoramica de Machico (3)", "Panoramica de Machico (1)", "Madeira – Flughafen 5-09 - panoramio",
    "Vista aérea de Machico, Madeira - 2017-06-24", "Panoramicas de Machico (4)", "Monument to the founders of Machico",
    "Playa de Machico (5)", "Machico, Madeira - 2013-04-04 - 90144754", "Forte de Nossa Senhora do Amparo",
]
DISCOVER_HEAD = [
    "2010-03-03 17 19 44 Portugal-Boaventura",
    "2010-03-03 17 23 36 Portugal-Boaventura",
    "View from Pico Ruivo - panoramio.jpg", "Path to Pico Ruivo 01", "Path to Pico Ruivo 05", "Path to Pico Ruivo 10",
    "Pico Ruivo highest mountain of Madeira 01", "Pico Ruivo highest mountain of Madeira 08",
    "steps away from Casa de Abrigo (DTM) to the top-", "Pico Ruivo-hiking trail PR 1-2-Casa de Abrigo (DTM)-07ASD",
    "Casa Abrigo do Pico Ruivo - Ilha da Madeira - Portugal (51438856135)", "Pico Ruivo - Ilha da Madeira - Portugal (52207068746)",
    "sign posts Casa de Abrigo (DTM)-01ASD",
    "View from the footpath from Pico do Arieiro to Pico Ruivo (22505970607)",
    "Paisagem entre o Pico do Areeiro e o Pico Ruivo - Ilha da Madeira - Portugal (52108704639)",
    "Paisagem entre o Pico do Areeiro e o Pico Ruivo - Ilha da Madeira - Portugal (51582276476)",
    "Paisagem entre o Pico do Areeiro e o Pico Ruivo - Ilha da Madeira - Portugal (52126653822)",
    "Paisagem entre o Pico do Areeiro e o Pico Ruivo - Ilha da Madeira - Portugal (51935582038)",
    "Paisagem entre o Pico do Areeiro e o Pico Ruivo - Ilha da Madeira - Portugal (51691552333)",
    "View from the footpath from Pico do Arieiro to Pico Ruivo (22301592034)",
    "PR1 - Vereda do Areeiro - tunel", "File:Vereda do Areeiro, Santana or Câmara de Lobos, Madeira, 2023 May",
    "Nature by Vereda do Areeiro", "Foggy Pico do Gato from Vereda do Areeiro", "Vereda do Areeiro through rock",
    "View from the footpath from Pico do Arieiro to Pico Ruivo - panoramio", "Vereda do Areeiro at Pico do Cidrão",
    "Vereda do Areeiro path at Pedra Rija, Santana or Câmara de Lobos, Madeira, 2023 May.jpg",
    "Escadaria de pedra na Vereda do Areeiro", "PR1 - Vereda do Areeiro - Droga z Pico Arreiro",
    "View from the footpath from Pico do Arieiro to Pico Ruivo (22301592914)",
    "Around Pico do Areeiro, Madeira, Portugal, June-July 2011 - panoramio (28)",
    "Paisagem entre o Pico do Areeiro e o Pico Ruivo - Ilha da Madeira - Portugal (51979616281)",
    "Dyke de basalte - panoramio", "Ab in die Wolken – am Pico das Torres", "Pico do Areeiro - Ilha da Madeira - Portugal (325004797)",
    "Vom Pico Areiro zum Pico Ruivo 5-09", "Pano Pico do Arieiro", "Pico do Arieiro viewpoint",
    "Vereda do Areeiro com nevoeiro junto ao início do percurso",
    "Pico do Areeiro NATO radar Madeira 2016 1", "Painel informativo da PR1 Vereda do Areeiro",
    "Highland view from Casa do Areeiro", "Percurso entre o Poiso e o Pico do Areeiro - Portugal (241494967)",
    "Arredores do Pico do Areeiro - Ilha da Madeira - Portugal (494084047)", "Poço da Neve - Ilha da Madeira - Portugal (564381657)",
    "Pico do Areiro ice storage Madeira 2016 2", "Encostas e mar vistos no caminho do Pico do Areeiro",
]
INCLUDE = {"marathon": MARATHON_HEAD + TAIL, "discover": DISCOVER_HEAD + TAIL}


def caption(title):
    t = re.sub(r"^File:", "", title)
    t = re.sub(r"\.(jpe?g|png|tiff?|webp)$", "", t, flags=re.I)
    t = re.sub(r"\s*\(\d{6,}\)", "", t)
    t = re.sub(r"\s*-\s*panoramio(\s*\(\d+\))?", "", t)
    t = re.sub(r"\s*-\s*\d{4}-\d{2}-\d{2}\s*-\s*\d+$", "", t)
    return t.strip(" -")


def safe_name(title, pageid):
    base = re.sub(r"[^A-Za-z0-9]+", "_", caption(title))[:60].strip("_")
    return f"{pageid}_{base}.jpg"


def download(s, url, path):
    wait = 10
    for _ in range(6):
        r = s.get(url, timeout=60)
        if r.status_code == 200:
            with open(path, "wb") as f:
                f.write(r.content)
            time.sleep(0.5)
            return True
        print("  HTTP", r.status_code, "waiting", wait, flush=True)
        time.sleep(wait)
        wait *= 2
    return False


def candidate_pool(race):
    """All candidates of all races, re-projected onto this race's track."""
    lon, lat, ele, cum, _ = track_arrays(race)
    pool = {}
    for rid in RACE_IDS:
        p = os.path.join(BASE, "official", rid, "commons_candidates.json")
        if not os.path.exists(p):
            continue
        with open(p, encoding="utf8") as f:
            for c in json.load(f):
                if c["title"] in pool or not c.get("thumb_url"):
                    continue
                dd = haversine(lat, lon, c["lat"], c["lon"])
                i = int(np.argmin(dd))
                if dd[i] <= MAX_OFF_M:
                    pool[c["title"]] = {**c, "off_m": round(float(dd[i])), "km": round(float(cum[i] / 1000), 3)}
    return list(pool.values())


def curate(race, sheet_dir=None):
    include = INCLUDE[race]
    chosen = [c for c in candidate_pool(race) if any(p in c["title"] for p in include)]
    per_frag, final = {}, []
    for c in sorted(chosen, key=lambda x: x["off_m"]):
        frag = next(p for p in include if p in c["title"])
        if per_frag.get(frag, 0) >= 3:
            continue
        per_frag[frag] = per_frag.get(frag, 0) + 1
        final.append(c)
    final.sort(key=lambda x: x["km"])
    missing = [p for p in include if p not in per_frag]
    if missing:
        print(f"[{race}] fragments without match:", missing)
    os.makedirs(PHOTO_DIR, exist_ok=True)
    s = http_session()
    out = []
    for c in final:
        fn = safe_name(c["title"], c["pageid"])
        path = os.path.join(PHOTO_DIR, fn)
        if not os.path.exists(path):
            print("download", fn, flush=True)
            if not download(s, c["thumb_url"], path):
                print("  failed", c["title"])
                continue
        with Image.open(path) as im:
            w, h = im.size
        out.append({
            "file": "assets/photos/" + fn, "w": w, "h": h, "title": caption(c["title"]), "km": c["km"], "off_m": c["off_m"],
            "lat": round(c["lat"], 6), "lon": round(c["lon"], 6), "artist": c.get("artist") or "unbekannt",
            "license": c.get("license") or "", "license_url": c.get("license_url") or "", "page_url": c.get("page_url"),
            "date": c.get("date") or "", "desc": (c.get("description") or "")[:240],
        })
    out_js = os.path.join(BASE, "assets", "data", race, "photos.js")
    os.makedirs(os.path.dirname(out_js), exist_ok=True)
    with open(out_js, "w", encoding="utf8") as f:
        f.write("/* generated by tools/curate_photos.py – Wikimedia Commons, freie Lizenzen (siehe Felder) */\n"
                f"(window.MIUT_PHOTOS = window.MIUT_PHOTOS || {{}})[{json.dumps(race)}] = ")
        json.dump(out, f, ensure_ascii=False, indent=0)
        f.write(";\n")
    print(f"[{race}] photos:", len(out), "->", out_js)
    if sheet_dir:
        contact_sheets(out, sheet_dir, race)


def cleanup():
    """Delete image files that no race references any more."""
    used = set()
    for rid in RACE_IDS:
        p = os.path.join(BASE, "assets", "data", rid, "photos.js")
        if os.path.exists(p):
            with open(p, encoding="utf8") as f:
                used |= set(re.findall(r'assets/photos/([^"]+)"', f.read()))
    for fn in os.listdir(PHOTO_DIR):
        if fn not in used:
            os.remove(os.path.join(PHOTO_DIR, fn))
            print("removed unused", fn)


def contact_sheets(items, outdir, race):
    cols, tw, th = 6, 320, 220
    for sheet in range(0, len(items), 30):
        chunk = items[sheet:sheet + 30]
        rows = (len(chunk) + cols - 1) // cols
        img = Image.new("RGB", (cols * tw, rows * (th + 28)), "white")
        d = ImageDraw.Draw(img)
        for k, it in enumerate(chunk):
            with Image.open(os.path.join(BASE, it["file"])) as im:
                im.thumbnail((tw - 6, th - 6))
                x, y = (k % cols) * tw, (k // cols) * (th + 28)
                img.paste(im, (x + 3, y + 3))
            d.text((x + 4, y + th + 2), f"{sheet + k}: km {it['km']:.2f} {it['title'][:38]}", fill="black")
        p = os.path.join(outdir, f"contact_{race}_{sheet // 30}.jpg")
        img.save(p, quality=80)
        print("sheet", p)


if __name__ == "__main__":
    arg = sys.argv[1] if len(sys.argv) > 1 else "all"
    for rid in (RACE_IDS if arg == "all" else [arg]):
        curate(rid, sys.argv[2] if len(sys.argv) > 2 else None)
    cleanup()
