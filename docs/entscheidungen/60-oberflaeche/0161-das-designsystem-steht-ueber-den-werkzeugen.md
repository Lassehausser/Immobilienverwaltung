---
id: 0161
titel: Das Designsystem steht über den Werkzeugen
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - docs/oberflaeche/ARBEITSWEISE.md
  - docs/oberflaeche/designsystem.md
verwandt: [0005, 0060, 0153, 0154]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-09-21 ist die Oberfläche umgestaltet worden: kühle Palette, Flächen aus
Glas, eine Schrift (ADR 0153), Dunkel als Vorgabe (ADR 0154). Dafür hat der
Projektinhaber zwei externe Werkzeuge eingerichtet — das Plugin `ui-ux-pro-max`
in Version 2.13.0 mit sieben Skills und den MCP-Server `21st` mit sieben
weiteren. Beide sind Gestaltungswerkzeuge und bringen eigene Vorgaben mit; das
Plugin nennt in seiner eigenen Beschreibung 79 Stile, 192 Paletten und 74
Schriftpaarungen.

Am 2026-09-22 ist aufgefallen, dass **keine der beiden Unterlagen der Oberfläche
geladen wird**. `CLAUDE.md` importiert `AGENTS.md` und `ABLAUF.md`, sonst nichts.
`AGENTS.md` erwähnt `docs/oberflaeche/ARBEITSWEISE.md` im Fließtext, und diese
erwähnt `docs/oberflaeche/designsystem.md` ebenso. Zwei Erwähnungen, kein Import.
Das Dokument, das von sich sagt, es sei die verbindliche Quelle und stehe über
allem, ist das einzige, das nie von selbst in den Kontext kommt.

Die Folge war sichtbar: ein ganzer Tag Gestaltungsarbeit lief an beiden Dateien
vorbei. Danach stand in `designsystem.md` an drei Stellen das Gegenteil dessen,
was im Code steht — „Kein Weichzeichnen, keine Milchglasflächen" neben einem
neuen Abschnitt über Glas, ein Beige-Grund für die Einrichtung, den es nicht mehr
gibt, und eine Markierung der Hauptnavigation über eine Tönung, die dort nicht
mehr benutzt wird. `docs/oberflaeche/projekt.md` war seit dem 2026-09-20 nicht
angefasst.

Damit standen zwei Quellen für dieselbe Frage nebeneinander: die Werkzeuge, die
bei jedem Aufruf im Kontext sind, und die Unterlagen, die es nie sind.

## Entscheidung

**Die beiden Werkzeuge werden benutzt, und sie schlagen vor. Entschieden wird im
Designsystem.**

1. `ui-ux-pro-max` und `21st` liefern Aufbau, Zustände, Interaktionsmuster und
   Vorlagen für Bausteine, die es hier noch nicht gibt.
2. Sie liefern **keine Werte**. Jeder Hex-Code, jede Schriftfamilie, jede Dauer
   und jeder Abstand wird auf die Variablen aus `app/globals.css` umgeschrieben,
   bevor etwas in den Baum kommt. Bei jedem Widerspruch gilt
   `docs/oberflaeche/designsystem.md`.
3. **Kein fremder Baustein kommt als Abhängigkeit herein.** Vorlagen werden
   nachgebaut, nicht eingefügt.
4. Vor jeder Arbeit an der Oberfläche werden `ARBEITSWEISE.md` und
   `designsystem.md` von Hand gelesen, solange sie nicht importiert werden.

Die Arbeitsweise dazu steht in `docs/oberflaeche/ARBEITSWEISE.md`, Abschnitt
„Womit gebaut wird". Diese Entscheidung sagt, was gilt; jene sagt, wie.

## Begründung

**Die Werkzeuge sind im Aufbau gut und in der Farbe beliebig.** Was sie können,
ist die Anordnung eines Bildschirms, die Vollständigkeit der Zustände, die
Abstandslogik. Was sie mitbringen, ist eine allgemeine Palette für ein
allgemeines Produkt. Dieses Produkt hat seit dem 2026-09-21 eine **gemessene**
Palette: 29 Textstellen je Darstellung, keine unter der Schwelle, im Browser über
den tatsächlich gerenderten Glasflächen ermittelt. Eine vorgeschlagene Farbe
ersetzt keine gemessene.

**Eine eingefügte Vorlage ist eine Abhängigkeitsentscheidung, die wie eine
Gestaltungsentscheidung aussieht.** Unter `dependencies` stehen `next`, `react`,
`react-dom`, `@supabase/supabase-js`, `@mistralai/mistralai`, `@xmldom/xmldom`,
`heic-decode` und `sharp` — keine einzige UI-Bibliothek. Kein shadcn/ui, kein
Radix, kein Lucide, keine Animationsbibliothek; die Icons sind von Hand
gezeichnet und liegen zusammen in `components/icons.tsx`. Eine kopierte Vorlage
bringt ihre Pakete mit, und `package.json` ist nach Regel 7 freigabepflichtig.
Ohne diese Entscheidung würde die Freigabepflicht durch die Hintertür umgangen —
nicht aus Absicht, sondern weil niemand beim Einfügen einer Komponente an
`package.json` denkt.

**Der Vorrang muss aufgeschrieben sein, weil die Aufmerksamkeit ungleich
verteilt ist.** Die Werkzeuge sind bei jedem Aufruf da. Die Unterlagen sind es
nie. Ohne eine ausdrückliche Rangfolge gewinnt am Ende das, was lauter im
Kontext steht, und nicht das, was gilt.

## Verworfene Alternativen

**Die Werkzeuge nicht benutzen.** Hätte den Grund für ihre Einrichtung
weggeworfen. Ihre Stärke — Vollständigkeit der Zustände, Aufbau eines
Bildschirms — ist genau das, was in dieser Anwendung wiederholt gefehlt hat.

**Die Vorgaben der Werkzeuge übernehmen und das Designsystem nachziehen.** Hätte
die Reihenfolge umgedreht: erst bauen, dann begründen. Und es hätte die Messung
aus ADR 0153 entwertet, die der teuerste Teil dieser Gestaltung war.

**Eine eigene Unterlage nur für die Werkzeuge anlegen.** Wäre die vierte Datei
gewesen, die niemand lädt, und hätte das Problem vergrößert, das diese
Entscheidung auslöst. Die Regel gehört in die Datei, die die Arbeitsweise führt.

**Die Importzeile in `CLAUDE.md` einfach setzen.** `/CLAUDE.md` gehört nach
`.github/CODEOWNERS` dem Gründer. Ein Zweig von hier, der sie anfasst, wartet auf
seine Freigabe und hält die Oberflächenarbeit so lange auf. Der Weg dorthin ist
ein Issue, nicht dieser Zweig.

## Folgen

2026-09-22 `docs/oberflaeche/ARBEITSWEISE.md` trägt den Abschnitt „Womit gebaut
wird": die beiden Werkzeuge mit ihren Skills, der Vorrang des Designsystems, das
Verbot neuer Abhängigkeiten über Vorlagen und die Reihenfolge in fünf Schritten.

2026-09-22 Beide Unterlagen sagen jetzt an ihrem Kopf ausdrücklich, dass sie
nicht von selbst laden. Das ist ein Hinweis und kein Riegel — er wirkt erst,
wenn jemand die Datei liest, also genau dann nicht, wenn es darauf ankäme.

2026-09-22 Die drei widersprüchlichen Stellen in `designsystem.md` sind
berichtigt, jeweils mit dem Datum und dem Baustein, der sie umsetzt. Die Sätze
sind nicht gelöscht, sondern als hinfällig gekennzeichnet: wer den alten Stand
im Kopf hat, soll lesen, warum er nicht mehr gilt.

2026-09-22 Zwei veraltete Verweise auf `CLAUDE.md` in `designsystem.md` zeigen
jetzt auf `docs/oberflaeche/ARBEITSWEISE.md`. Der Verweis in der historischen
Überschrift „Beim Umzug aus CLAUDE.md aufgefallen" bleibt, weil er ein Ereignis
benennt und keine geltende Datei.

## Offene Punkte

2026-09-22 **Die Importzeile fehlt.** Solange `CLAUDE.md` nicht
`@docs/oberflaeche/ARBEITSWEISE.md` importiert, hängt diese Entscheidung daran,
dass jemand daran denkt. Sie gehört dem Gründer; der Weg ist ein Issue mit der
Vorlage `aenderungswunsch.md`. Bis dahin ist die Regel eine Absprache und kein
Riegel.

2026-09-22 **`docs/oberflaeche/projekt.md` ist nicht nachgezogen.** Sie steht
seit dem 2026-09-20 unverändert und beschreibt eine Oberfläche, die es so nicht
mehr gibt.

2026-09-22 **Der Rest von `designsystem.md` ist nicht durchgesehen.** Berichtigt
sind die drei Stellen, die beim Lesen der ersten 250 Zeilen aufgefallen sind. Die
übrigen rund 900 Zeilen — Layout, Zustände, Komponenten — sind nicht gegen den
Code gehalten worden.

2026-09-22 **Ob die Kontextmarke aus Regel 0 mitwandert, ist offen.** Sie bezeugt
heute `AGENTS.md`, also die Datei, die die Oberflächenregeln gerade nicht
enthält. Ein Signal, das die falsche Datei bewacht, ist schwächer als keines.
Entscheidung des Projektinhabers, gemeinsam mit dem Gründer.
