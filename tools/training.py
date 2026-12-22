"""Profile-specific training cards per race (texts with numbers from the course analysis)."""
import datetime as dt
from decimal import ROUND_HALF_UP, Decimal


def de(x, d=1):
    # Round the shortest decimal repr half-up like the browser's Intl.NumberFormat (12.95 -> "13,0", not "12,9").
    q = Decimal(repr(float(x))).quantize(Decimal(1).scaleb(-d), rounding=ROUND_HALF_UP)
    return f"{q:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def m(x):
    return de(round(x), 0)


def pct(g):
    r = round(g)
    return ("+" if r > 0 else "−" if r < 0 else "±") + de(abs(r), 0) + " %"


def hm(minutes):
    return f"{int(minutes // 60)}:{int(minutes % 60):02d}"


def stage(ctx, title_part, exact=False):
    return next(s for s in ctx["stages"] if (s["title"] == title_part if exact else title_part in s["title"]))


def timeline(race_day):
    f = lambda d: d.strftime("%d.%m.%Y")  # noqa: E731
    back = lambda days: race_day - dt.timedelta(days=days)  # noqa: E731
    return {"icon": "🗓️", "title": "Grober Zeitplan bis zum Rennen",
            "why": f"Renntermin laut Website: Sa, {f(race_day)}. Rückwärts geplant:",
            "items": [f"bis {f(back(84))}: Grundlage – Umfang aufbauen, Kraft & Technik, erste Treppen-Einheiten.",
                      f"{f(back(84))} – {f(back(42))}: Aufbau – lange Läufe mit vielen Höhenmetern, Bergintervalle, Bergab-Training.",
                      f"{f(back(42))} – {f(back(12))}: spezifisch – Streckensimulation, Generalprobe mit Rennausrüstung & -verpflegung.",
                      f"ab {f(back(12))}: Tapering – Umfang deutlich reduzieren, Spritzigkeit erhalten, Schlaf & Kohlenhydrate."]}


def dark_hint(ctx, start_hhmm):
    h, mi = map(int, start_hhmm.split(":"))
    limit = ctx["sunset"] - (h * 60 + mi)
    return f"Sonnenuntergang am Renntag ≈ {hm(ctx['sunset'])} Uhr – wer länger als ≈{hm(limit)} h braucht, läuft am Ende im Dunkeln."


def cards(race_id, ctx):
    T, steep, secs, cps = ctx["totals"], ctx["steepest"], ctx["sections"], ctx["cps"]
    flat = sum(h["km"] for h in T["grade_hist"] if h["label"] == "−2…+2 %")
    steps, levada = T["surface_km"].get("steps", 0), T["surface_km"].get("levada", 0)
    plateau, portela, funduras = stage(ctx, "Hochplateau"), stage(ctx, "Abstieg nach Portela"), stage(ctx, "Funduras")
    degolada, larano, canical, final = (stage(ctx, "Degolada"), stage(ctx, "Vereda do Larano"),
                                        stage(ctx, "Levada do Caniçal", exact=True), stage(ctx, "Schlussabstieg"))
    out = []
    if race_id == "marathon":
        s1 = ctx["stages"][0]
        out.append({"icon": "⛰️", "title": "Langer, steiler Startanstieg",
                    "why": f"Bis Chão da Lagoa {de(secs[0]['dist'])} km mit ↑{m(secs[0]['gain'])} m. Allein die ersten {de(s1['dist'])} km: "
                           f"↑{m(s1['gain'])} m (Ø {pct(s1['net_grade'])}), Rampen bis {pct(steep['100']['up'][0]['grade'])} und viele Stufen.",
                    "items": ["Wöchentlich ein langer Anstieg (45–90 min) im zügigen Gehen/Laufen – Ziel: gleichmäßig 600–900 Hm/h.",
                              "Treppen-Intervalle (z. B. 6–10 × 3–4 min Treppe hoch, locker runter) – der Caminho Real do Monte ist ein langer Stufenweg.",
                              "Power-Hiking auf 15–30 % üben: Hände auf Oberschenkel, kurze Schritte, ruhiger Puls.",
                              "Einige Einheiten direkt mit einem harten Anstieg beginnen – so wie im Rennen ab Startschuss."]})
        why_down = (f"Insgesamt ↓{m(T['loss'])} m: ↓{m(portela['loss'])} m am Stück nach Portela, ↓{m(degolada['loss'])} m auf "
                    f"{de(degolada['dist'])} km im Caminho da Degolada (bis {pct(steep['200']['down'][0]['grade'])} auf 200 m) und "
                    f"↓{m(final['loss'])} m Schlussabstieg.")
    else:
        urzal, ridge, pr1 = stage(ctx, "Vereda do Urzal"), stage(ctx, "Pico Ruivo (Verpflegung)"), stage(ctx, "PR 1")
        out.append({"icon": "⛰️", "title": "Der große Anstieg: Lombo do Urzal → Pico Ruivo",
                    "why": f"{de(secs[1]['dist'])} km mit ↑{m(secs[1]['gain'])} m: erst {de(urzal['dist'])} km Vereda do Urzal "
                           f"(↑{m(urzal['gain'])} m, Ø {pct(urzal['net_grade'])}), dann der Grat bis auf {m(T['ele_max'])} m – "
                           f"insgesamt ↑{m(T['gain'])} m auf der Strecke.",
                    "items": ["Lange, gleichmäßige Anstiege von 90–150 min trainieren (zügiges Gehen + Laufen im Wechsel).",
                              "Treppen- und Steilstück-Intervalle (15–30 %) – Vereda do Urzal und PR 1 haben viele Stufen.",
                              "Back-to-back-Bergtage (z. B. Sa 1.500 Hm, So 1.000 Hm), um die Belastung des Rennens zu simulieren.",
                              "Nach Lombo do Urzal nicht überpacen: der Anstieg dauert für die meisten 3–4 h."]})
        out.append({"icon": "🏔️", "title": "Hochgebirge & Grat (PR 1)",
                    "why": f"Grat Boca das Torrinhas → Pico Ruivo ({de(ridge['dist'])} km) und PR 1 Vereda do Areeiro ({de(pr1['dist'])} km) "
                           f"auf 1.450–1.850 m: Stufen, Felspassagen, ausgesetzte Stellen. Aktuell für die Öffentlichkeit gesperrt – kein Probelauf möglich.",
                    "items": ["Technische Bergpfade mit Stufen, Fels und Tritten regelmäßig laufen – auch bergab.",
                              "Kälteschutz einplanen: auf 1.800 m kann es neblig, windig und deutlich kühler sein als an der Küste.",
                              "Stirnlampe griffbereit (Pflicht) – auf dem Abschnitt liegen laut OSM Tunnelpassagen.",
                              "Streckenkenntnis über Street View, 3D-Flug und Fotos dieser Seite aufbauen."]})
        why_down = (f"Insgesamt ↓{m(T['loss'])} m: vom Pico do Areeiro über Chão da Lagoa bis Portela fast nur bergab, "
                    f"↓{m(portela['loss'])} m am Stück nach Portela, ↓{m(degolada['loss'])} m im Caminho da Degolada "
                    f"(bis {pct(steep['200']['down'][0]['grade'])} auf 200 m) und ↓{m(final['loss'])} m Schlussabstieg nach über 50 km.")
    out.append({"icon": "🦵", "title": "Abstiegsfestigkeit (Oberschenkel)", "why": why_down,
                "items": ["Bergab-Wiederholungen auf Trail und Treppen (ab ~8 Wochen vorher steigern).",
                          "Exzentrisches Krafttraining 2×/Woche: langsame Kniebeugen, Bulgarian Split Squats, Step-downs, Ausfallschritte.",
                          "Lange Läufe mit dem Großteil der Höhenmeter bergab am Ende – müde Beine bergab simulieren.",
                          "Treppen bergab mit hoher Schrittfrequenz üben (Blick voraus, leichte Schritte)."]})
    out.append({"icon": "🏃", "title": "Laufen, wenn es flach wird",
                "why": f"≈{de(flat)} km sind nahezu flach (−2…+2 %): Hochplateau (Etappe {plateau['no']}), Serra das Funduras "
                       f"(Etappe {funduras['no']}) und Levada do Caniçal (Etappe {canical['no']}) – die letzten beiden nach über "
                       f"{int(funduras['km0'])} bzw. {int(canical['km0'])} km.",
                "items": ["Lange Läufe mit zügigem Schlussdrittel (Progressionsläufe).",
                          "Back-to-back-Wochenenden (z. B. Sa lang mit Hm, So mittellang flach) für Laufökonomie unter Ermüdung.",
                          "Tempodauerläufe auf welligem Trail, um nach Abstiegen schnell wieder in den Laufrhythmus zu finden."]})
    out.append({"icon": "🧗", "title": "Technik & Trittsicherheit",
                "why": f"≈{de(steps)} km Treppen, ≈{de(levada)} km schmale Levada-Wege und {de(larano['dist'])} km Klippenpfad "
                       f"(Vereda do Larano, teils ausgesetzt).",
                "items": ["Regelmäßig technische Trails, Wurzeln, Steine und Stufen laufen – auch bei Nässe.",
                          "Koordination/Balance: Einbeinstand, Sprunggelenk-Stabi, Agility-Drills (2–3×/Woche, 10 min).",
                          "Schwindelfreiheit an Kanten trainieren; im Rennen an ausgesetzten Stellen konzentriert und kontrolliert bleiben."]})
    longest = max(secs, key=lambda s: s["dist"])
    if race_id == "marathon":
        out.append({"icon": "🥤", "title": "Verpflegung, Wärme & Ausrüstung",
                    "why": f"Start um 11:00 → Rennen über die Mittagshitze. Vor km {de(cps[1]['km'])} und auf den letzten "
                           f"{de(longest['dist'])} km ({longest['from']} → Ziel) keine Verpflegung. {dark_hint(ctx, '11:00')}",
                    "items": ["Rennverpflegung im Training testen (an den VPs gibt es u. a. Maurten Drink Mix 160, Cola, Obst, Salziges).",
                              "Lange Einheiten mit vollem Rucksack (Pflichtausrüstung, 1–1,5 l) und Becher absolvieren.",
                              "Essen beim Bergaufgehen üben; Salz/Elektrolyte bei Wärme einplanen.",
                              "Schuhe mit gutem Grip auf nassem Fels/Basalt und Treppen wählen und vorher einlaufen."]})
    else:
        out.append({"icon": "🔦", "title": "Lange Renndauer, Dunkelheit & Verpflegung",
                    "why": f"Zeitlimit 15 h (Zielschluss 24:00). {dark_hint(ctx, '09:00')} {len(cps) - 2} Verpflegungspunkte, "
                           f"längste Lücke: {longest['from']} → {longest['to']} ({de(longest['dist'])} km).",
                    "items": ["Laufen mit Stirnlampe auf technischem Untergrund üben (Treppen, Levada-Kanten).",
                              "Verpflegung für 10–15 h trainieren: regelmäßig Kohlenhydrate, Salz, warme Pause in Chão da Lagoa einplanen.",
                              "Becher und Schüssel sind Pflicht – an den VPs gibt es weder Becher noch Teller/Besteck.",
                              "Kleidungssystem für 0–1.850 m: Sonne an der Küste, Wind/Kälte am Gipfel, Nacht am Ende."]})
    out.append(timeline(ctx["race_day"]))
    return out
