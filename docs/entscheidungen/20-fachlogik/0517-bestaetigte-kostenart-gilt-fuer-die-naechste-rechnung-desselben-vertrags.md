---
id: 0517
titel: Die bestätigte Kostenart einer Rechnung gilt für die nächste desselben Lieferanten und Vertrags; klar nur bei gleicher Nummer und gleichem Wortlaut, ohne Nummer nur im selben Haus, die letzte Wahl gilt
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/gemerkte-kostenart.ts
  - lib/belegvorbelegung.ts
  - lib/server/belegentwurf.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
grundlage: []
verwandt: [0306, 0484, 0492, 0495, 0516]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1745. Wählt der Vermieter an einer Rechnung die Kostenart, fragt das
System bei der nächsten Rechnung desselben Absenders dieselbe Frage noch
einmal, jedes Jahr: Stromversorger, Hausmeisterdienst, Wartung der Heizung.
Im Lauf vom 2026-11-10 kamen mehrere Lieferanten zwei- bis sechsmal im selben
Stapel vor. ADR 0492, Punkt 1b nutzt einen bestätigten Lieferanten nur dafür,
dass sein Name als klar gilt.

Lasse hat den Punkt am 2026-11-16 für den Testnutzer-Start ausgewählt und
am 2026-11-17 entschieden (Fragen 4 bis 6): klar bei gleichem Lieferanten,
gleicher Vertrags-, Kunden- oder Zählernummer und gleichem Wortlaut der
Zeile, ohne Nummer nur Vorschlag mit „prüfen“; wählt der Vermieter einmal
anders, gilt die letzte Wahl; mit Nummer gilt das Gemerkte in jedem Haus,
ohne Nummer nur im selben.

## Entscheidung

1. **Gemerkt ist, was an den bestätigten Rechnungen steht.** Es gibt keine
   eigene Tabelle. Gefragt werden die Rechnungen desselben Lieferanten (in
   Suchform, wie ADR 0492, Punkt 1b), die der Vermieter selbst bestätigt hat,
   nie eine ohne Klick übernommene, nie das Dokument selbst; die jüngsten fünf
   nach Rechnungsdatum.
2. **Nur eine Rechnung mit einer einzigen Kostenart.** Tragen ihre
   Kostenpositionen mehrere Kostenarten, ist nicht festgehalten, welche
   gelesene Zeile zu welcher gehörte; sie zählt nicht.
3. **Der Schlüssel.** Die Nummern sind die beschrifteten Kunden-, Vertrags-
   und Zählernummern und das Kassenzeichen im Text des Dokuments
   (`nummernAus`), der Wortlaut ist der der gelesenen Zeile ohne Zahlen
   (`wortlautform`: „499 kWh“ ändert sich jedes Jahr). Je Zeile gilt die
   jüngste Rechnung, die passt:
   - Tragen beide Nummern und teilen eine: die Kostenart dieser Rechnung,
     **klar**, wenn der Wortlaut gleich ist, sonst mit „prüfen“.
   - Tragen beide Nummern, aber keine gleiche: ein anderer Vertrag, weiter
     zur nächsten.
   - Fehlt die Nummer an einer der beiden: nur im selben Haus und nur bei
     gleichem Wortlaut, mit „prüfen“.
4. **Die gewählte Kostenart gilt vor der Wortliste und dem Blatt.** Sie
   ersetzt eine Kostenart aus der Zeile, der Überschrift oder dem Briefkopf
   (ADR 0484) und den Vorschlag „Allgemeinstrom“ (ADR 0516). Nicht an einem
   Rabatt, einer eingeklappten Zeile, einem Ersatzteil und an Verzugskosten.
5. **Die Herkunft steht am Feld.** Die Zeile trägt `kostenart_gemerkt` mit
   der Rechnung und dem Satz „Die Kostenart ist dieselbe wie bei der Rechnung
   vom … desselben Lieferanten.“ (`kostenart_wie_rechnung`). Mit „prüfen“
   steht der Satz auch in `warum`.
6. **Die Umlegbarkeit wird nie gemerkt** (ADR 0495). Schlüssel, Rückfrage und
   Vertragslage folgen weiter ihren eigenen Regeln, nur aus der neuen
   Kostenart.

## Begründung

Aus den bestätigten Rechnungen zu lesen, statt eine Liste zu führen, hält
die Wahl genau dort, wo der Vermieter sie getroffen hat: nimmt er eine
Bestätigung zurück oder ändert die Kostenart, gilt sofort das Neue. Eine
eigene Tabelle müsste bei jedem dieser Wege mitgepflegt werden.

Die jüngste Rechnung zuerst setzt „die letzte Wahl gilt“ um, ohne einen
Zeitpunkt der Bestätigung, den der Beleg nicht führt. Das Rechnungsdatum ist
dafür gut genug: wer seine Meinung ändert, ändert sie an der neuesten
Rechnung.

Der Lieferant allein ist nie der Schlüssel: ein Versorger liefert
Allgemeinstrom und Wohnungsstrom, ein Handwerker macht Wartung und
Reparatur. Die Nummer trennt die Verträge, der Wortlaut die Leistungen. Ohne
Nummer bleibt nur der Wortlaut, und der ist über Häuser hinweg zu schwach:
derselbe Versorger liefert im einen Haus Allgemeinstrom und im anderen den
Strom einer Wärmepumpe.

Verglichen wird Text; gerechnet wird nichts, und kein Modell entscheidet
(Regel 3).

## Verworfene Alternativen

**Eine Tabelle Lieferant zu Kostenart.** Ein zweiter Ort für dieselbe
Auskunft, der beim Zurücknehmen einer Bestätigung veralten würde, dazu eine
Migration mit Zugriffsregel.

**Auch ohne Klick übernommene Rechnungen merken.** Dann bestätigte sich ein
Fehler selbst, Jahr für Jahr.

**Bei einer Rechnung mit mehreren Kostenarten nach dem Betrag zuordnen.**
Beträge ändern sich jedes Jahr; ein Treffer wäre Zufall.

## Folgen

- Eine wiederkehrende Rechnung mit Nummer kommt ab dem zweiten Mal mit
  klarer Kostenart. Ohne Nummer bleibt „prüfen“, aber mit der Kostenart, die
  der Vermieter zuletzt gewählt hat.
- Die Maske zeigt den Satz heute nur mit „prüfen“, über `warum`. Den Satz an
  einer klaren Kostenart zu zeigen (`kostenart_gemerkt.satz`), ist Sache der
  Oberfläche.
- Je Vorbelegung kommen Abfragen dazu: die bestätigten Belege, ihre
  Kostenpositionen und je Rechnung desselben Lieferanten Lesung und Text,
  höchstens fünf, nebeneinander.

## Offene Punkte

- Eine Rechnung mit mehreren Kostenarten wird nicht gemerkt (Punkt 2). Das
  ginge erst, wenn die Kostenposition ihren gelesenen Wortlaut führt.
- Eine Nummer mit Leerzeichen („4711 008“) wird nur bis zum Leerzeichen
  gelesen; an beiden Rechnungen gleich, deshalb ohne Folgen, solange der
  Versorger seine Schreibweise behält.
