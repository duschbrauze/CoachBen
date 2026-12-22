"""Race configurations (MIUT Marathon, MIUT Discover) for build_data.py.

Positions ("specs") used for stage boundaries and landmarks:
  12.3                -> km on this race's track
  ("cp", "portela")   -> position of a check point
  ("rel", 5.16)       -> km relative to the Chão da Lagoa check point; both courses are point-for-point
                         identical from there to the finish, so the shared tail is defined only once
  ("name", "X")       -> first track position matched to the OSM way named X
Text placeholders "{k:5.16}" are replaced by the race km of the Chão-da-Lagoa-relative position 5.16.
"""

TAIL_FROM_CP = "cdl"

FOOD_FULL = ("Wasser (still/sprudelnd), Maurten Drink Mix 160, Pepsi-Cola, Kaffee, Schwarztee · Tomate, Orange, Banane · "
             "Brot, Toast, Chips, Käse, Cracker, Reiscracker (glutenfrei), Oliven · Müsliriegel, dunkle Schokolade, "
             "Honigkuchen, Marmelade · Süßkartoffel, Brühe")
FOOD_CDL = FOOD_FULL + " · warme Mahlzeit: Reis, Pasta, Bolognese, Pilze"
FOOD_FINISH = "Wasser, Maurten, Pepsi · Orange, Banane · Toast, Chips, Cracker, Oliven · Riegel, Schokolade, Marmelade"
FOOD_URZAL = ("Wasser (still/sprudelnd), Maurten Drink Mix 160, Pepsi-Cola · Tomate, Orange, Banane · Brot, Toast, Chips, Käse, "
              "Cracker, Reiscracker (glutenfrei), Oliven · Müsliriegel, dunkle Schokolade, Honigkuchen, Marmelade (kein Kaffee/Tee)")
FOOD_RUIVO = ("Wasser (still/sprudelnd), Maurten Drink Mix 160, Pepsi-Cola, Kaffee, Schwarztee · Orange, Banane · Brot, Toast, "
              "Chips, Käse, Cracker, Reiscracker (glutenfrei), Oliven · Müsliriegel, dunkle Schokolade, Honigkuchen, Marmelade "
              "(keine warmen Speisen)")

RIBEIRA = dict(id="ribeira", name="Ribeira Seca (Verpflegung nur MIUT Starter)", kml="CP - Ribeira Seca ( MIUT STARTER )",
               note="Laut offizieller Verpflegungstabelle nur für MIUT Starter – nicht einplanen.")

GEAR = [
    "Startnummer (vorne sichtbar)", "Rucksack o. Ä.", "Trinkreservoir/Flaschen, mind. 1 Liter",
    "Rettungsdecke (mind. 100 × 200 cm)", "Elastische Binde (mind. 100 × 6 cm)", "Wasserdichte Jacke",
    "Funktionierendes Handy", "Notverpflegung", "Pfeife", "Becher (an den VPs gibt es keine Becher!)",
    "Stirn-/Taschenlampe + Ersatzbatterien/Powerbank", "Ausweis mit Foto",
]

# ---------------------------------------------------------------- shared tail (Chão da Lagoa -> Machico)
TAIL_POIS = [
    ("Levada do Blandy", ("rel", 1.22), "Levada-Pfad auf ~1.400 m Höhe am Plateau."),
    ("Poiso-Pass (≈1.400 m)", ("rel", 3.06), "Passhöhe an den Straßen ER103/ER202 – die Strecke verläuft hier nahe der Passstraßen."),
    ("Cabeço Gordo", ("rel", 6.91), "Übergang vom Hochplateau in den langen Abstieg Richtung Portela."),
    ("Levada da Portela (PR 10)", ("rel", 9.20), "Abstieg entlang der Levada da Portela, teils mit Treppen."),
    ("Estrada Florestal Serra das Funduras (PR 5)", ("rel", 12.11), "Breiter Schotter-/Forstweg, flach – gut laufbar."),
    ("Caminho da Degolada", ("rel", 16.04), "Bekannt steiler, technischer Abstieg (Vereda da Degolada) mit Stufen – ca. 300 Hm bergab."),
    ("Vereda do Larano", ("rel", 17.56), "Spektakulärer Klippenpfad über der Nordküste, teils ausgesetzt, schmal und felsig."),
    ("Boca do Risco", ("rel", 21.63), "Bergscharte (≈ 350 m) mit Blick auf die Nordküste; danach Abstieg Richtung Levada do Caniçal."),
    ("Levada do Caniçal", ("rel", 23.16), "Flacher Levada-Weg – lange laufbare Passage im letzten Renndrittel."),
    ("Caminho do Pico do Facho", ("rel", 26.37), "Asphaltierter Gegenanstieg zum Pico do Facho."),
    ("Pico do Facho (Aussichtspunkt)", ("rel", 28.05), "Aussichtspunkt über Machico-Bucht und Flughafen; danach steiler Schlussabstieg."),
    ("Vereda da Trincheira", ("rel", 29.54), "Steiler Abstieg nach Machico, letzte technische Meter."),
]

TAIL_STAGES = [
    (("cp", "cdl"), ("rel", 5.16), "Hochplateau: Levada do Blandy & Poiso",
     "Welliges Hochplateau auf ≈1.320–1.490 m: Pfade, die Levada do Blandy (km {k:1.26}–{k:2.16}) und Abschnitte nahe der "
     "Passstraßen ER202/ER103 rund um den Poiso-Pass. Teilweise Pfade, die in OpenStreetMap fehlen. Exponiert: Wind, Nebel oder pralle Sonne.",
     "Viel laufbar – lockeres Tempo, Kalorien nachlegen. Jacke griffbereit, auf 1.400 m kann es kühl und neblig sein."),
    (("rel", 5.16), ("cp", "portela"), "Langer Abstieg nach Portela (Verpflegung)",
     "≈730 Hm bergab auf 6,7 km: Waldpfade ab Cabeço Gordo, ein Forstweg mit dem steilsten Kilometer bergab "
     "(km {k:8.16}–{k:9.16}, Ø ≈ −19 %), dann die Levada da Portela (PR 10) mit Treppenpassagen bis zur Straße am "
     "Aussichtspunkt Portela (Verpflegung, ≈600 m, mit Cut-off).",
     "Oberschenkel schonen: kurze Schritte, hohe Frequenz, nicht „bremsen“. Nasse Stufen und Wurzeln vorsichtig nehmen."),
    (("cp", "portela"), ("rel", 16.04), "Serra das Funduras (PR 5)",
     "Flacher, gut laufbarer Abschnitt auf ≈590–600 m: Forstweg Estrada Florestal da Serra das Funduras (PR 5) und Waldpfade "
     "im Lorbeerwald; laut OpenStreetMap mit kurzen Tunnelpassagen.",
     "Hier lässt sich Zeit gutmachen – Rhythmus finden, trinken und Kraft für den folgenden Steilabstieg sammeln."),
    (("rel", 16.04), ("cp", "larano"), "Caminho da Degolada → Larano (Verpflegung)",
     "Der berüchtigte Steilabstieg Caminho da Degolada: ≈310 Hm auf nur 1,1 km (Ø ≈ −29 %, auf 200 m bis −47 %), überwiegend "
     "Stufen. Unten wartet die Verpflegung Larano (≈290 m) mit Arzt.",
     "Technik vor Tempo: Blick 2–3 Stufen voraus, Hände frei. Wer hier überzieht, zahlt auf den letzten 13 km."),
    (("cp", "larano"), ("rel", 21.63), "Vereda do Larano bis Boca do Risco",
     "≈4,5 km Klippenpfad hoch über der Nordküste, leicht wellig zwischen ≈290 und 350 m. Schmal, felsig und stellenweise "
     "ausgesetzt – grandiose Ausblicke bis zur Ponta de São Lourenço. Endet an der Scharte Boca do Risco.",
     "Volle Konzentration, Überholen nur an breiten Stellen. Ab Larano gibt es ≈13 km keine offizielle Verpflegung."),
    (("rel", 21.63), ("rel", 23.16), "Boca do Risco → Levada do Caniçal",
     "Von der Boca do Risco auf der Vereda da Boca do Risco bergab (≈130 Hm, bis ca. −18 %) hinunter zur Levada do Caniçal.",
     "Locker bergab laufen, Beine für die flache Levada lockern."),
    (("rel", 23.16), ("rel", 26.36), "Levada do Caniçal",
     "3,2 km flacher Levada-Weg auf ≈220 m (Vereda da Levada do Caniçal) fast ohne Höhenmeter. Bei km {k:24.60} liegt Ribeira Seca – "
     "die Verpflegung dort ist nur für den MIUT Starter vorgesehen.",
     "Gut laufbar – jetzt zahlt sich ein kontrolliertes Rennen aus. Wasser einteilen."),
    (("rel", 26.36), ("rel", 28.07), "Gegenanstieg Pico do Facho",
     "Nach einer kurzen, leicht fallenden Passage ein knackiger Asphalt-Anstieg (Caminho Pico Facho): ≈100 Hm auf 0,8 km "
     "(Ø ≈12 %, Rampen bis ≈27 %) zum Aussichtspunkt Pico do Facho (≈310 m) über Machico.",
     "Letzter Anstieg! Kräftig gehen, oben kurz durchatmen – danach geht es nur noch bergab."),
    (("rel", 28.07), ("cp", "finish"), "Schlussabstieg nach Machico (Ziel)",
     "Steiler Schlussabstieg (≈300 Hm auf 2 km, auf 100 m bis −40 %) über Treppen und Pfade, ein Stück Levada do Desembarcadouro "
     "und die Vereda da Trincheira hinunter nach Machico. Die letzten Meter auf Pflaster bis ins Ziel am Fórum Machico (≈7 m).",
     "Müde Beine + Stufen = Sturzgefahr: kontrolliert runter, im Ort dann alles geben."),
]

TAIL_CPS = [
    dict(id="portela", name="Portela", short="Portela", kml="CP - Portela"),
    dict(id="larano", name="Larano", short="Larano", kml="CP - Larano"),
    dict(id="finish", name="Ziel Machico – Fórum Machico", short="Ziel Machico", kml=None),
]

OFFICIAL_UPLOADS = "https://www.miutmadeira.com/wp-content/uploads/"
OFFICIAL_PHOTO_BASE = OFFICIAL_UPLOADS + "2025/10/"
# Linked, not copied: the organiser's graphics stay on miutmadeira.com.
FOOD_CHART_URL = "https://miutmadeira.com/wp-content/uploads/2026/04/food_suppliesv2-scaled.webp"

# ---------------------------------------------------------------- MIUT Marathon
MARATHON = dict(
    id="marathon", name="MIUT Marathon", route="Monte → Machico", layer="MIUT_Marathon",
    start_iso="2027-04-24T10:00:00Z", start_time="11:00", date_label="Sa, 24.04.2027", default_target="7:00",
    page="MIUT_Marathon_Vorbereitung.html", gpx="MIUT2026_MARATHON_Strecke.gpx", kml="MIUT_Marathon_3D-Flug_GoogleEarth.kml",
    race_url="https://miutmadeira.com/miut-marathon-42km-madeira/",
    dropbox="https://www.dropbox.com/scl/fi/fvukq80hx7dkdevzuqemm/MIUT2026_MARATHON.gpx?rlkey=795ro52xpxwf8mzcaghr2d86a&dl=0",
    official={"distance_km": 39.7, "gain": 1450, "loss": 1995, "cutoff": "22:00", "max_time_h": 11},
    official_sections=[(9.8, 1090, 160), (11.9, 95, 975), (5.1, 35, 315), (12.9, 230, 545)],
    official_images=[(OFFICIAL_UPLOADS + "2025/10/elevation_marathon_EN.png", "Höhenprofil"),
                     (OFFICIAL_UPLOADS + "2025/10/checks_marathon_EN.png", "Cut-offs"),
                     (OFFICIAL_UPLOADS + "2025/10/distances_marathon_EN.png", "Distanzen"),
                     (OFFICIAL_UPLOADS + "2025/10/map_MIUT_marathon_25.png", "Karte")],
    official_photos=[OFFICIAL_PHOTO_BASE + f for f in
                     ["marathon_intro.jpg", "DSC07990-1.jpg", "PS8_9948.jpg", "DSC08584.jpg", "DSC7289.jpg", "PS8_0081.jpg"]],
    eyebrow="Madeira Island Ultra-Trail® · MIUT Marathon",
    lead="Interaktive Karte, Höhenprofil, Street-View-Bilderstrecke, 3D-Flug, Roadbook und Pace-Planer – berechnet aus der "
         "offiziellen Strecke und OpenStreetMap.",
    notice=None,
    sv_sub="Panoramen entlang der Strecke, jeweils mit Blick in Laufrichtung. Auf Trails stammen sie meist von Wanderern "
           "(Photospheres) – besonders dicht auf Vereda do Larano, Boca do Risco und Levada do Caniçal.",
    gear=GEAR,
    schedule=[("09:00", "Treffpunkt Shuttle in Machico (Parking D. Pedro) – Abfahrt 09:30"),
              ("09:30", "Treffpunkt Shuttle in Funchal (SAM Busterminal, Edifício 2000) – Abfahrt 09:50"),
              ("11:00", "Start in Monte (Largo da Fonte), Startschluss 11:15"),
              ("", "Cut-offs: Portela 18:30 · Zielschluss Machico 22:00")],
    cps=[
        dict(id="start", name="Start Monte – Largo da Fonte", short="Start Monte", kml="MIUT Marathon Start", official_km=0.0,
             official_ele=600, fast="11:00", slow=None, cutoff="11:15", services="Start (Startschluss 11:15)", food=None),
        dict(id="cdl", name="Chão da Lagoa", short="Chão da Lagoa", kml="CP - Chão da Lagoa", official_km=9.8, official_ele=1480,
             fast="12:10", slow="14:30", cutoff=None, services="Getränke · Essen · Sanitäter", food=FOOD_CDL),
        dict(TAIL_CPS[0], official_km=21.7, official_ele=None, fast="13:05", slow="18:25", cutoff="18:30",
             services="Getränke · Essen · Sanitäter", food=FOOD_FULL),
        dict(TAIL_CPS[1], official_km=26.8, official_ele=320, fast="13:30", slow="20:20", cutoff=None,
             services="Getränke · Essen · Sanitäter · Arzt", food=FOOD_FULL),
        dict(TAIL_CPS[2], official_km=39.7, official_ele=5, fast="14:30", slow="21:55", cutoff="22:00",
             services="Getränke · Essen · Sanitäter · Arzt", food=FOOD_FINISH),
    ],
    extras=[RIBEIRA],
    pois=[
        ("Terreiro da Luta", 1.48, "Wallfahrtsort oberhalb von Monte mit dem Denkmal Nossa Senhora da Paz."),
        ("Caminho Real do Monte", ("name", "Caminho Real do Monte"), "Alter gepflasterter Königsweg (PR 3.1) mit vielen Stufen – erster steiler Abschnitt."),
        ("Pico Alto (Aussichtspunkt)", 2.99, "Aussichtspunkt über Funchal; Eintritt in den Parque Ecológico do Funchal."),
        ("Levada do Barreiro (PR 4)", 5.85, "Levada-Weg im Parque Ecológico do Funchal – gleichmäßiger Anstieg."),
        ("Montado do Barreiro", 6.11, "Forsthaus im Parque Ecológico do Funchal."),
    ] + TAIL_POIS,
    stages=[
        (0.0, 2.2, "Monte: steile Gassen & Caminho Real",
         "Start am Largo da Fonte in Monte (≈600 m), nahe der Kirche Nossa Senhora do Monte. Zuerst steile, teils gepflasterte "
         "Gassen (Caminho do Monte, Caminho Antigo do Terreiro da Luta) mit Rampen über 30 %, ab km 1,7 der gestufte "
         "Königsweg Caminho Real do Monte (PR 3.1) hinauf Richtung Terreiro da Luta.",
         "Startadrenalin bremsen: Steilstücke zügig gehen statt laufen, Puls kontrollieren. Auf Stufen kurze, schnelle Schritte."),
        (2.2, 4.77, "Pico Alto & Aufstieg in den Ökopark",
         "Auf Pfaden des PR 3.1 hinauf zum Aussichtspunkt Pico Alto (km 3,0, ≈1.100 m) mit Blick auf Funchal, kurz über die "
         "gepflasterte Estrada Municipal do Pico Alto, dann Waldpfade durch den Parque Ecológico do Funchal bis ≈1.290 m.",
         "Gleichmäßiger Rhythmus. Nach ~45 min das erste Mal essen – bis Chão da Lagoa gibt es keine Verpflegung."),
        (4.77, 5.89, "Kurze Senke im Ökopark",
         "Gegenabstieg auf Waldpfad und Forstweg (≈90 Hm bergab, kurz steil) – willkommene Abwechslung für die Beine.",
         "Locker rollen lassen, trinken, Gel/Riegel nehmen."),
        (5.89, ("cp", "cdl"), "Levada do Barreiro → Chão da Lagoa (Verpflegung)",
         "Über den Levada-Weg des PR 4 (Levada do Barreiro) am Montado do Barreiro vorbei und auf Forstwegen gleichmäßig hinauf. "
         "Der höchste Punkt (≈1.495 m) liegt kurz vor der Verpflegung Chão da Lagoa (km 9,8) – dort gibt es auch warmes Essen.",
         "Gut laufbare Steigung (Ø ≈7 %): Laufen/Gehen mischen. An der VP alle Flaschen auffüllen."),
    ] + TAIL_STAGES,
)

# ---------------------------------------------------------------- MIUT Discover
DISCOVER = dict(
    id="discover", name="MIUT Discover", route="Boaventura → Machico", layer="MIUT_DISCOVER",
    start_iso="2027-04-24T08:00:00Z", start_time="09:00", date_label="Sa, 24.04.2027", default_target="11:30",
    page="MIUT_Discover_Vorbereitung.html", gpx="MIUT2026_DISCOVER_Strecke.gpx", kml="MIUT_Discover_3D-Flug_GoogleEarth.kml",
    race_url="https://miutmadeira.com/miut-discover-56km-2810d-madeira/",
    dropbox="https://www.dropbox.com/scl/fi/1jfvsnitovy0rym67xbz6/MIUT2026_DISCOVER_final.gpx?rlkey=rwzgmd4xhae129ajzfat7v27y&dl=0",
    official={"distance_km": 56.2, "gain": 2810, "loss": 3055, "cutoff": "00:00", "max_time_h": 15},
    official_sections=[(6.2, 470, 250), (10.5, 1500, 210), (9.6, 480, 760), (11.9, 95, 975), (5.1, 35, 315), (12.9, 230, 545)],
    official_images=[(OFFICIAL_UPLOADS + "2025/10/elevation_discover_EN.png", "Höhenprofil"),
                     ("https://miutmadeira.com/wp-content/uploads/2026/09/Time_MIUT_DISCOVER_EN2.png", "Cut-offs"),
                     (OFFICIAL_UPLOADS + "2025/10/distances_discover_EN.png", "Distanzen"),
                     (OFFICIAL_UPLOADS + "2025/10/map_MIUT_discover_25.png", "Karte")],
    official_photos=[OFFICIAL_PHOTO_BASE + f for f in
                     ["intro_discover.jpg", "DSC9469.jpg", "DSC07790.jpg", "DSC07808.jpg", "DSC01123.jpg", "DSC9566.jpg"]],
    eyebrow="Madeira Island Ultra-Trail® · MIUT Discover",
    lead="Interaktive Karte, Höhenprofil, Street-View-Bilderstrecke, 3D-Flug, Roadbook und Pace-Planer – von der Nordküste über "
         "Pico Ruivo und Pico do Areeiro bis an die Ostküste.",
    notice="Gesperrt: Der Abschnitt Boca das Torrinhas – Pico Ruivo – Pico do Areeiro ist laut Veranstalter wegen Wegearbeiten "
           "für die Öffentlichkeit gesperrt und nur am Renntag für Läufer:innen zugänglich. Nicht zum Training betreten – "
           "zum Kennenlernen Street View, 3D-Flug und Fotos dieser Seite nutzen.",
    sv_sub="Panoramen entlang der Strecke, jeweils mit Blick in Laufrichtung. Auf Trails stammen sie meist von Wanderern "
           "(Photospheres) – u. a. rund um Pico Ruivo und Pico do Areeiro sowie auf Vereda do Larano, Boca do Risco und Levada do Caniçal.",
    gear=GEAR[:10] + ["Schüssel (an den VPs gibt es weder Teller noch Besteck)"] + GEAR[10:],
    schedule=[("07:00", "Treffpunkt Shuttle in Machico (Parking D. Pedro) – Abfahrt 07:30"),
              ("07:30", "Treffpunkt Shuttle in Funchal (SAM Busterminal, Edifício 2000) – Abfahrt 07:50"),
              ("09:00", "Start in Boaventura (São Vicente), Startschluss 09:15"),
              ("", "Cut-offs: Lombo do Urzal 10:20 · Pico Ruivo 14:00 · Chão da Lagoa 17:00 · Portela 19:30 · Zielschluss 24:00")],
    cps=[
        dict(id="start", name="Start Boaventura", short="Start Boaventura", kml="MIUT Discover Start", official_km=0.0,
             official_ele=250, fast="09:00", slow=None, cutoff="09:15", services="Start (Startschluss 09:15)", food=None),
        dict(id="urzal", name="Lombo do Urzal", short="Lombo do Urzal", kml="CP - Lombo do Urzal", official_km=6.2, official_ele=470,
             fast="09:35", slow="10:15", cutoff="10:20", services="Getränke · Essen", food=FOOD_URZAL),
        dict(id="ruivo", name="Pico Ruivo", short="Pico Ruivo", kml="CP - Pico Ruivo", official_km=16.7, official_ele=1760,
             fast="11:05", slow="13:55", cutoff="14:00", services="Getränke · Essen · Sanitäter", food=FOOD_RUIVO),
        dict(id="cdl", name="Chão da Lagoa", short="Chão da Lagoa", kml="CP - Chão da Lagoa", official_km=26.3, official_ele=None,
             fast="12:06", slow="16:55", cutoff="17:00", services="Getränke · Essen · AP · Sanitäter · Arzt", food=FOOD_CDL),
        dict(TAIL_CPS[0], official_km=38.2, official_ele=600, fast="13:03", slow="19:25", cutoff="19:30",
             services="Getränke · Essen · Sanitäter", food=FOOD_FULL),
        dict(TAIL_CPS[1], official_km=43.3, official_ele=320, fast="13:33", slow="20:55", cutoff=None,
             services="Getränke · Essen · AP · Sanitäter · Arzt", food=FOOD_FULL),
        dict(TAIL_CPS[2], official_km=56.2, official_ele=5, fast="14:38", slow="23:25", cutoff="00:00",
             services="Getränke · Essen · Sanitäter · Arzt", food=FOOD_FINISH),
    ],
    extras=[RIBEIRA],
    pois=[
        ("Talquerung bei Boaventura", 2.0, "Tiefster Punkt im Tal (≈200 m): über eine Brücke und den gestuften Caminho do Serrado wieder hinauf."),
        ("Vereda do Urzal (PR 2)", 6.53, "Historischer Nord-Süd-Verbindungsweg – ab hier ≈1.000 Hm Anstieg am Stück bis Boca das Torrinhas."),
        ("Boca das Torrinhas (≈1.450 m)", 12.49, "Pass zwischen Nord- und Südseite der Insel; weiter auf dem Gratweg Vereda da Encumeada. "
                                                  "Ab hier bis Pico do Areeiro derzeit für die Öffentlichkeit gesperrt."),
        ("Pico Ruivo (1.862 m)", 16.81, "Höchster Berg Madeiras – höchster Punkt der Strecke (≈1.850 m) knapp unter dem Gipfel."),
        ("Pedra Rija (PR 1)", 20.71, "Felsiger Abschnitt des PR 1 mit vielen Stufen und weitem Blick über die Gipfel."),
        ("Pico do Areeiro (≈1.820 m)", 21.93, "Gipfel mit Radarkuppel und Aussichtspunkt – Ende des PR 1, danach Abstieg Richtung Chão da Lagoa."),
        ("Poço da Neve", 23.82, "Historischer Eiskeller (Schneegrube) auf ≈1.600 m nahe der Straße zum Pico do Areeiro."),
    ] + TAIL_POIS,
    stages=[
        (0.0, ("cp", "urzal"), "Boaventura → Lombo do Urzal (Verpflegung)",
         "Start in Boaventura (≈265 m) an der Nordküste. Über Stufen, Straße und Pfad hinunter ins Tal (tiefster Punkt ≈200 m bei km 2), "
         "über eine Brücke und den gestuften Caminho do Serrado wieder hinauf, dann im Wechsel Pfade, Wirtschaftswege und Stücke der "
         "ER220 bis zum Dorf Lombo do Urzal (Verpflegung, ≈480 m).",
         "Achtung: Der erste Cut-off (10:20) kommt schon 1:20 h nach dem Start – zügig, aber kontrolliert laufen. An der VP alle "
         "Flaschen für den langen Anstieg füllen."),
        (("cp", "urzal"), 12.49, "Vereda do Urzal (PR 2): der große Anstieg",
         "Auf dem historischen Verbindungsweg Vereda do Urzal (PR 2) ≈1.000 Hm am Stück bergauf – von ≈480 m bis auf ≈1.450 m an der "
         "Boca das Torrinhas. Steilste Kilometer: km 7–8 (+233 m) und km 9–10 (+252 m). Überwiegend schmaler Bergpfad mit Stufen, "
         "kurz vorbei an der Levada dos Tornos.",
         "Längste Steigung des Rennens (für viele 2–3 h): gleichmäßig steigen, Puls kontrollieren, früh und regelmäßig essen."),
        (12.49, ("cp", "ruivo"), "Grat Vereda da Encumeada → Pico Ruivo (Verpflegung)",
         "Ab der Boca das Torrinhas auf dem gepflasterten Gratweg Vereda da Encumeada (PR 1.3) nach Osten: welliges Auf und Ab zwischen ≈1.450 "
         "und 1.660 m, dann der Schlussanstieg über Stufen bis knapp unter den Gipfel des Pico Ruivo (1.862 m) – mit ≈1.850 m der höchste "
         "Punkt der Strecke. Verpflegung an der Hütte Casa de Abrigo do Pico Ruivo. Abschnitt derzeit für Wanderer gesperrt.",
         "Hochgebirge: Wind, Nebel und Kälte möglich – Jacke griffbereit. An der Hütte gibt es Kaffee und Tee."),
        (("cp", "ruivo"), 21.93, "PR 1 Vereda do Areeiro: Pico Ruivo → Pico do Areeiro",
         "Der berühmte Höhenweg PR 1: vom Pico Ruivo zunächst bergab auf ≈1.560 m (km 18,5), dann über Grate und laut OpenStreetMap "
         "durch Tunnelpassagen (km 19–20) wieder hinauf. Viele Treppen (u. a. bei Pedra Rija) und zum Schluss ein gestufter Anstieg zum "
         "Pico do Areeiro (≈1.820 m) mit Radarkuppel. Teils ausgesetzt. Derzeit wegen Wegearbeiten gesperrt.",
         "Technik vor Tempo: Stufen rhythmisch gehen, in Tunneln Stirnlampe nutzen, bei Nebel auf die Markierungen achten."),
        (21.93, ("cp", "cdl"), "Pico do Areeiro → Chão da Lagoa (Verpflegung)",
         "Vom Pico do Areeiro auf gestuften Pfaden (PR 3 Vereda do Burro) ≈220 Hm hinunter (bis km 23), vorbei am historischen Eiskeller "
         "Poço da Neve und kurzen Levada-Stücken (Levada da Negra, PR 4 Levada do Barreiro), dann auf Pfaden und Forstwegen weiter bergab "
         "bis ≈1.460 m und leicht wellig zur Verpflegung Chão da Lagoa – mit warmem Essen. Ab hier ist die Strecke identisch mit dem MIUT Marathon.",
         "Nach dem harten Gebirgsteil Beine lockern; an der VP in Ruhe essen – bis Portela sind es noch ≈12 km."),
    ] + TAIL_STAGES,
)

RACES = {"marathon": MARATHON, "discover": DISCOVER}
