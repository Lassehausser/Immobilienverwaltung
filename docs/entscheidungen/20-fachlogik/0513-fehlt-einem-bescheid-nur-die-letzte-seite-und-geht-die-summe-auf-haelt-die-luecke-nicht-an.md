---
id: 0513
titel: Fehlen einem Bescheid nur die letzten Seiten und geht die Summe mit den vorhandenen auf, hält die Lücke die Übernahme nicht an
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/beleg/fehlende-letzte-seite.ts
  - lib/server/fehlende-seiten.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
  - components/fehlende-seite.tsx
grundlage: []
verwandt: [0478, 0446, 0306, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1746. Seit ADR 0478, Punkt 4, hält jede fehlende Seite eine
Übernahme ohne Klick auf. Im Testlauf vom 2026-11-10 hielt das acht
Dokumente an, bei drei davon war es der einzige Grund. Fast alle waren
Bescheide mit „Seite 1 von 2“ (oder „von 8“), dazu eine Handwerkerrechnung.
Bei den Grundsteuer- und Grundbesitzbescheiden ging die Summe schon auf der
ersten Seite auf; die fehlende Rückseite trug die Rechtsbehelfsbelehrung.

Lasse am 2026-11-16: „die Rechtsbehelfsbelehrung ist friction im Produkt.
Idealerweise können wir die oft rausnehmen.“ Am 2026-11-16/17 hat er die
Bedingungen festgelegt: nur Bescheide, keine Rechnungen; ein leiser Satz am
Dokument.

Vor dem Bau geprüft (2026-11-17) an den gesicherten Läufen vom 2026-10-04,
2026-11-09, 2026-11-10 und 2026-11-15, an jedem Bescheid, dessen Rückseite
dort vorliegt: auf keiner stehen Kosten, die auf der ersten Seite fehlen. Die
Rückseiten tragen Rechtsbehelfsbelehrung, Hinweise, Fälligkeiten oder die
Herleitung derselben Beträge.

## Entscheidung

Eine fehlende Seite hält die Übernahme ohne Klick nicht an, wenn alles gilt:

1. Das Dokument ist ein Bescheid (heute die Art `gebuehrenbescheid`:
   Grundsteuer, Abfall, Grundbesitzabgaben und ähnliche), keine Rechnung.
2. Der Betrag ist klar gelesen, und die gelesenen Zeilen ergeben ihn auf den
   Cent.
3. Es fehlen nur die letzten Seiten, ohne Sprung hinter der höchsten
   vorhandenen; keine aus der Mitte oder vom Anfang.
4. Auf den vorhandenen Seiten zeigt nichts auf weitere Beträge:
   „Übertrag“, „Fortsetzung“, „Zwischensumme“, „bitte wenden“, „weitere
   Gebühren“, „Summe siehe Rückseite“ und ähnliche.

Dann steht am Dokument statt des Hinweises mit „prüfen“ ein Satz zur
Kenntnis, ohne Knopf: „Seite 2 fehlt, für die Abrechnung ist sie nicht
nötig.“ Sonst bleibt es bei ADR 0478, Punkt 4.

## Begründung

Lasse: Die Rückseite eines Bescheids trägt fast immer die
Rechtsbehelfsbelehrung, und kaum ein Vermieter fotografiert sie mit. Eine
Aufforderung, sie nachzureichen, kostet ihn je Haus und Jahr mehrere Schritte
und bringt der Abrechnung nichts.

Die vier Bedingungen halten den Grund von ADR 0478 aufrecht: eine fehlende
Seite kann einen Betrag tragen. Geht die Summe mit den vorhandenen Zeilen auf
den Cent auf und verweist nichts auf eine Fortsetzung, steht der Betrag
vollständig da. Fehlt eine Seite vorne oder in der Mitte, ist das nicht zu
sagen. Eine Rechnung trägt auf der Rückseite öfter Positionen als ein
Bescheid, deshalb nur Bescheide.

Der Satz statt nichts: Der Vermieter sieht, dass die Lücke bemerkt ist, und
muss nichts tun (Regel 9, ADR 0306).

## Verworfene Alternativen

**Auch Rechnungen.** Ihre Rückseite trägt öfter Positionen oder den Übertrag;
die Summenprobe fängt das nur, wenn der Übertrag als solcher gelesen ist.

**Gar kein Satz am Dokument.** Dann sähe der Vermieter auf dem Blatt „Seite 1
von 2“ und am Dokument nichts dazu und müsste selbst schließen, dass es
gleichgültig ist.

**Fehlende Seiten nur noch als Hinweis, nie als Halt.** Hebt ADR 0478,
Punkt 4 ganz auf, auch für die Rechnung mit Übertrag auf Seite 2.

**Die Rückseite am Inhalt erkennen (Rechtsbehelfsbelehrung).** Die fehlende
Seite liegt nicht vor; erkennen ließe sich nur, was auf der vorhandenen über
sie steht, und das ist die vierte Bedingung.

## Folgen

- `entbehrlicheSeiten`, `kommtOhneLetzteSeiteInFrage`, `fehlenNurDieLetzten`,
  `verweistAufWeitereBetraege`, `summeGehtAuf` und `istBescheid` in
  `lib/beleg/fehlende-letzte-seite.ts`, rein. Die Summenprobe ist
  `summenpruefung` aus `lib/zeilensumme.ts`, an den Zeilenbeträgen der Lesung
  (nicht der Vorbelegung: bei einer einzigen Zeile trägt die Vorbelegung den
  Rechnungsbetrag selbst).
- `fehlendeSeiteZu` (`GET /api/belege/[id]/fehlende-seiten`) liefert dann
  `hinweis: null` und `entbehrlich: { seiten, text }`. Betrag und Zeilen holt
  es nur, wenn die Seiten allein die Regel schon zulassen.
  `uebernimmRechnungOhneKarte` hält weiter an `hinweis`; damit gilt dieselbe
  Quelle für Maske und Übernahme wie in ADR 0478.
- Kennung `seite_entbehrlich` in `lib/meldungen.ts`, Stufe zur Kenntnis.
- Ein Dokument mit gespeichertem Entwurf oder ein geprüftes hat keine
  Vorbelegung; dort bleibt der Hinweis wie bisher.
- Die Anzeige des Satzes baut Nico (#1607).
- Keine Migration.
- 2026-11-17: Was nach dieser Regel weiter anhält, ist seit ADR 0523 eine
  Frage mit „nachreichen“ oder „so übernehmen“. Eine Lücke, die hier leise
  ist, fragt nichts.

## Offene Punkte

- 2026-11-17: Bescheide einer Stadt mit „Seite 2 von 8“ und „Seite 3 von 8“
  zählen über einen Versand mehrerer Objekte; ihnen fehlt die erste Seite, und
  sie halten weiter an. Ob dafür eine eigene Regel gilt, ist nicht
  entschieden.
- 2026-11-17: Bei einem Bescheid mit einer einzigen Zeile ist die Summenprobe
  schwach: Zeile und Betrag sind oft dieselbe gedruckte Zahl.
- 2026-11-17: Von den Bescheiden einer Gemeinde mit „Seite 1 von 3“ liegen in
  keinem Lauf die Seiten 2 und 3 vor; was dort steht, ist nicht gesehen.
