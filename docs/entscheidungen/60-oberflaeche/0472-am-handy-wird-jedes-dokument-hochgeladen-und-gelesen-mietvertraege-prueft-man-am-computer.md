---
id: 0472
titel: Am Handy wird jedes Dokument hochgeladen und gelesen, Mietverträge prüft und übernimmt man am Computer oder Tablet
status: entschieden
datum: 2026-11-09
bereich: oberflaeche
betrifft:
  - components/handy.tsx
  - components/rechnungsmaske.tsx
  - components/start-uebersicht.tsx
  - app/(anwendung)/dokumente/page.tsx
  - app/anbindung/mock.ts
grundlage: []
verwandt: [0454, 0468, 0470]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit #1519 (2026-11-03) und ADR 0468 hiess es am Handy „Rechnungen
hochladen und pruefen“. Der Knopf zum Hochladen fuehrte auf die
Rechnungsseite und sprach nur von Rechnungen. Der Server liest aber jede
Datei und ordnet sie ohne Vorauswahl selbst ein, auch einen Mietvertrag.
Offen war, ob das am Handy gewollt ist und was mit einem gelesenen
Mietvertrag dort geschieht (#1578).

Der Pruefbildschirm der Mietvertraege fragt unsicher Gelesenes als Feld ab.
Am Handy wird nach ADR 0468 und 0470 nichts von Hand eingetragen.

## Entscheidung

**Von Nico entschieden (2026-11-09, #1578):**

1. **Am Handy wird jedes Dokument hochgeladen und gelesen,** nicht nur
   Rechnungen. Dort heisst es deshalb „Dokument hinzufügen“, „Dokument
   hochladen“ und „Dokument fotografieren oder Datei auswählen“. Am Computer
   und Tablet bleibt es bei „Rechnung“, weil derselbe Knopf dort auch zur
   Eingabe von Hand fuehrt (ADR 0454).
2. **Ein Mietvertrag geht am Handy durch:** er wird hochgeladen, gelesen und
   steht in den Dokumenten mit eigener Leseansicht und dem Stand „zu
   prüfen“.
3. **Geprueft und uebernommen wird ein Mietvertrag am Computer oder
   Tablet.** Die Seite „Mietverträge prüfen“ ist am Handy gesperrt und sagt
   „Mietverträge prüfen Sie am Computer oder Tablet.“; der Knopf „Alle
   Mietverträge prüfen“ steht dort nicht.

## Begründung

Wer am Handy fotografiert, sortiert nicht vorher. Ein Knopf, der nur
Rechnungen nennt, laesst den Vermieter mit dem Mietvertrag in der Hand
ratlos, obwohl die Software ihn lesen kann.

Die Pruefung eines Mietvertrags ist Eingabe: unsichere Angaben werden als
Feld bestaetigt oder berichtigt, und daraus entstehen Einheiten und
Mietverhaeltnisse. Das passt nicht zur Leseansicht am Handy, und es
eilt nicht: der Vertrag liegt danach sicher in den Dokumenten.

## Verworfene Alternativen

- **Am Handy nur Rechnungen annehmen** und anderes abweisen: der Vermieter
  muesste vorher wissen, was er in der Hand hat, und das Lesen kann es
  ohnehin.
- **Mietvertraege auch am Handy pruefen:** braeuchte Eingabefelder am
  Handy, gegen ADR 0468 und 0470.
- **Ueberall „Dokument“ statt „Rechnung“:** am Computer fuehrt der Knopf
  auch zur Eingabe von Hand, und dort gibt es nur Rechnungen.

## Folgen

- Gebaut in #1581: `RechnungOderDokument` in `components/handy.tsx` (per
  CSS, damit beim ersten Zeichnen nichts springt), `/dokumente/vertraege`
  nicht mehr in `AM_HANDY`, ein eigener Satz in der Sperre.
- Der Nachbau setzt nach dem Lesen `kostenbeleg` aus der Art, wie der
  Server mit `istKostenbeleg`.

## Offene Punkte

- Auf der Hochladen-Seite steht am Handy beim ersten Zeichnen kurz
  „Rechnung erfassen“, weil die Erkennung des Handys erst danach greift.
- Dort stehen am Handy weiter „Zu den Rechnungen“ und „Alle Rechnungen
  prüfen“.
- Ob Lasse zustimmt, steht in #1578 noch aus.
