# MIUT – Streckenvorbereitung (Marathon & Discover)

Interaktive Vorbereitungsseite für zwei Strecken des Madeira Island Ultra-Trail® (MIUT):

| Distanz | Strecke | offiziell |
|---|---|---|
| **MIUT Marathon** | Monte → Machico | 39,7 km · ↑ 1.450 m · Zeitlimit 11 h |
| **MIUT Discover** | Boaventura → Pico Ruivo → Machico | 56,2 km · ↑ 2.810 m · Zeitlimit 15 h |

**Live:** `https://<benutzername>.github.io/<repo>/` – direkt zu einer Distanz mit `?race=marathon` bzw. `?race=discover`.

> Persönliche Trainingsseite – keine offizielle Seite des Veranstalters. Alle Angaben ohne Gewähr; maßgeblich sind
> Reglement und Briefing auf [miutmadeira.com](https://www.miutmadeira.com/).

## Was die Seite bietet

- Karte und Höhenprofil (eingefärbt nach Steigung und Untergrund) mit Positions-Viewer: Street View in Laufrichtung,
  Luftbild und Fotos in der Nähe, virtueller Lauf
- 3D-Flug über die Strecke (MapLibre) und Google-Earth-Tour zum Herunterladen
- Roadbook mit 13 bzw. 14 Etappen, Street-View-Bilderstrecke und knapp 100 Fotos von Wikimedia Commons
- Pace-Planer mit Cut-off-Puffern, Streckenanalyse, Verpflegung und Logistik, Trainingshinweise
- Wechsel zwischen den Distanzen ohne Neuladen; ab Chão da Lagoa ist die Strecke identisch
- Für Handy und Desktop: Karten auf Touch-Geräten mit zwei Fingern, Panoramen per Antippen

## Lokal ansehen

`index.html` im Browser öffnen – ein Webserver ist nicht nötig.

## Daten neu berechnen

Python 3.11 oder neuer mit `numpy`, `scipy`, `pillow` und `requests`:

```bash
pip install numpy scipy pillow requests
python tools/fetch_course.py        # offizielle Karte (Google My Maps) → official/miut_mymaps.kml
python tools/build_data.py all      # Streckendaten, GPX, Google-Earth-KML und index.html
python tools/curate_photos.py all   # Fotoauswahl (lädt nur fehlende Bilder)
```

Die Zwischenspeicher in `official/marathon/` und `official/discover/` (OpenStreetMap-Wege, Ortsnamen, Commons-Kandidaten)
sind enthalten. Neu abrufen lassen sie sich mit `tools/fetch_osm.py`, `tools/fetch_nominatim.py` und `tools/fetch_commons.py`.
Hinter einem Proxy die Umgebungsvariable `MIUT_PROXY` setzen (z. B. `http://127.0.0.1:9000`).

`python tools/export_upload.py` kopiert genau die Dateien dieses Repositorys (ohne Veranstalter-Dateien) nach `upload/`,
z. B. um sie auf einen anderen Rechner zu übertragen.

`index.html` und die Dateien in `assets/data/` werden erzeugt – Änderungen gehören in `tools/page_template.html`,
`tools/races.py` und `assets/js/`.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html` | die Seite (erzeugt aus `tools/page_template.html`) |
| `assets/js/`, `assets/app.css` | Oberfläche |
| `assets/data/<rennen>/` | berechnete Streckendaten und Fotoliste je Distanz |
| `assets/photos/` | Fotos von Wikimedia Commons (960 px) |
| `assets/lib/` | Leaflet 1.9.4, MapLibre GL JS 4.7.1 |
| `MIUT2026_*_Strecke.gpx`, `MIUT_*_3D-Flug_GoogleEarth.kml` | Downloads je Distanz |
| `tools/` | Python-Werkzeuge |
| `official/<rennen>/*.json` | Zwischenspeicher der abgerufenen Daten |

## Quellen und Lizenzen

| Inhalt | Quelle | Lizenz |
|---|---|---|
| Strecke, Verpflegung, Zeiten | MIUT, [miutmadeira.com](https://www.miutmadeira.com/) (offizielle Google-My-Maps-Karte) | © Veranstalter. Die Originaldateien sind nicht in diesem Repository; die Seite verlinkt sie. |
| Wege, Untergrund, Wanderwege, Ortsnamen – auch in `assets/data/` und `official/*/*.json` | © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) |
| Fotos in `assets/photos/` | Wikimedia Commons | Lizenz und Urheber:in je Bild in `assets/data/*/photos.js` und auf der Seite |
| Karten | OpenTopoMap (CC BY-SA), OpenStreetMap, Esri World Imagery | Nutzungsbedingungen der Anbieter |
| 3D-Gelände | AWS Terrain Tiles (Mapzen; SRTM, GMTED u. a.) | siehe Attribution der Terrain Tiles |
| Street View | Google | eingebettet |
| GIF im Kopfbereich | [Apple TV via GIPHY](https://giphy.com/gifs/AppleTV-apple-tv-app-DEZA7FlHbMesUF1jm9) | wird von GIPHY abgespielt, nicht in diesem Repository |
| Leaflet | | BSD-2-Clause, `assets/lib/leaflet/LICENSE` |
| MapLibre GL JS | | BSD-3-Clause, `assets/lib/maplibre/LICENSE.txt` |

## Datenschutz

Keine Cookies, kein Tracking. Einstellungen (Distanz, Pace-Planer, Freigabe) speichert nur der Browser (localStorage).
Kartenkacheln von OpenTopoMap und OpenStreetMap werden direkt geladen. Street View (Google), Luftbilder und 3D-Gelände
(Esri, AWS), das GIF im Kopfbereich (GIPHY) sowie die Fotos von miutmadeira.com erst, nachdem Besucher externe Inhalte
freigegeben haben.
