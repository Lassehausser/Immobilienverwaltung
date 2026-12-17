---
id: 0225
titel: Die Oberfläche steht auf Marineblau, ohne Glas, mit einem Streifenschein dahinter
status: entschieden
datum: 2026-09-29
bereich: produkt
betrifft:
  - app/globals.css
  - components/dunkelgrund.tsx
  - components/knopf.tsx
  - components/hauptnavigation.tsx
  - components/tabs.tsx
  - components/umsatzliste.tsx
  - components/finanzen-ansicht.tsx
  - components/objekt-ansicht.tsx
  - docs/oberflaeche/designsystem.md
verwandt: [0109, 0133, 0154]
ersetzt: 0153
geprueft: nein
---

## Kontext

Seit ADR 0153 stand jede Fläche als durchscheinende Scheibe über einem
Leuchten in Indigo. Am 2026-09-29 hat der Projektinhaber das Ergebnis im
hellen Modus als „generisches, KI-generiertes SaaS-Template" beschrieben: ein
lila Verlauf im Hintergrund, zwölf gleich große Karten ohne Rangfolge, Lila am
aktiven Menüpunkt und an den Jahres-Reitern.

Ein erster Gegenentwurf am selben Tag („Abrechnungsblatt": Papier, Linien,
Petrol, Fira Sans) ist gebaut und verworfen worden. Der Projektinhaber hat die
Richtung dann selbst benannt: „wie eine bessere Version der Revolut-Anwendung".
Danach wurde in kleinen Schritten am Bildschirm entschieden — Farbe, Knöpfe,
Hintergrund, Karten —, jeweils mit Vorschau und Wahl.

## Entscheidung

Die Oberfläche folgt einer Banking-App: flacher Grund, deckende Karten ohne
Glas, Marineblau `#20273B` als Akzent, ein Lichthof mit schrägen Streifen
hinter der Seite, Knöpfe als Pillen mit demselben Streifenmuster, und je Seite
eine Hauptzahl auf einer Karte im Marineblau-Verlauf.

## Begründung

- **Marineblau statt Indigo.** Unter fünf gezeigten Paletten und den zwei
  Blautönen des Designsystems hat der Projektinhaber das alte Marineblau der
  Spezimen gewählt. Es ist kein Lila und trägt die Gesamtsumme einer Seite
  ruhig.
- **Deckende Karten statt Glas.** Ein Nachbau von Flüssigglas-Karten (Reflex,
  Glanzlinien, Punktraster) ist ausprobiert und auf Wunsch des Projektinhabers
  vollständig zurückgenommen worden. Glas braucht Farbe dahinter; mit einem
  flachen Grund bleibt davon nur Unruhe.
- **Ein Schein statt eines Leuchtens.** Der Hintergrund aus der Vorlage
  „Elegant Dark Pattern" — Lichthof oben links, fünf schräge, verblassende
  Streifen — gibt der Seite Tiefe, ohne einen Verlauf über die ganze Fläche.
  Im Dunkeln hell auf Schwarz, am Tag umgekehrt. Streifen in Marineblau statt
  Cyan, das Punktraster weggelassen: beides Wahl des Projektinhabers.
- **Hauptzahl zuerst.** Finanzen, Objektkarten und Objektseite stellen die eine
  Zahl groß auf den Verlauf (Cashflow, Kaltmiete je Monat) und ordnen den Rest
  darunter als Liste wie Kontoumsätze. Das ersetzt das Raster gleich
  gewichteter Kacheln, das die Rangfolge nicht zeigte.

## Verworfene Alternativen

- **Abrechnungsblatt** (Papier, Haarlinien, Petrol, Fira Sans, Doppelstrich
  unter der Summe): gebaut, vom Projektinhaber verworfen.
- **Revolut-Blau `#0666EB` mit Cyan-Verlauf**: erster Entwurf der Richtung; die
  Farben passten dem Projektinhaber nicht.
- **Nachtblau oder Graphit als dunkler Grund**: gezeigt, Schwarz gewählt.
- **Flüssigglas auf den Karten** (hell und dunkel): gebaut und zurückgenommen.
- **Die Frist der Abrechnung auf der Objektkarte**: gebaut und auf Wunsch
  wieder entfernt; der Server liefert sie heute nur je Prüfung (Issue #491).

## Folgen

- Die Namen der Glas-Variablen (`--glas-*`) bleiben stehen und tragen jetzt
  deckende Werte, damit nicht jeder Baustein umgeschrieben werden muss. Der
  Name ist die Rolle, nicht mehr das Material.
- Der Knopf hat eigene Farben (`--color-knopf*`, `--color-nebenknopf*`),
  getrennt vom Akzent für Links und Fokus: im Dunkeln ist der Hauptknopf hell
  mit dunkler Schrift, Links bleiben hell auf Schwarz.
- Die Ausnahme „höchstens ein Navy-Element je Ansicht" gilt für den gefüllten
  Hauptknopf weiter; der Kopf im Verlauf ist eine Fläche, kein Bedienelement.
- Der Hintergrund lädt keine Datei von einem fremden Server; die Rauschtextur
  der Vorlage ist deshalb weggelassen.
- Die Kontraste auf dem Verlauf sind aus den Farbwerten gerechnet, nicht im
  Browser gemessen.
- 2026-09-30 Die Karten sind wieder Glas, die Hauptzahl steht auf blau
  getöntem Glas statt auf dem Verlauf, und der Schein bewegt sich in den
  Farben der Morrie-Variante: ADR 0238. Marineblau als Akzent, die Knöpfe und
  „Hauptzahl zuerst" gelten weiter.

## Offene Punkte

- Die Seiten Start, Abrechnungen, Einstellungen und Hilfe tragen die neuen
  Farben und Knöpfe, sind aber nicht einzeln neu geordnet.
- Das gezeichnete Haus (`components/haus.tsx`) steht auf der Objektkarte nicht
  mehr; ob es woanders noch gebraucht wird, ist nicht geprüft.
- Der Auftritt einer Seite (ADR 0116) ist unverändert geblieben; ob er zur
  Richtung passt, ist nicht entschieden.
