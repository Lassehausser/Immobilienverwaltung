---
id: 0407
titel: Klar gelesene Mieterhöhungsschreiben und neue Vorauszahlungen werden ohne Klick übernommen, und die Zustimmung des Mieters gilt als erteilt
status: entschieden
datum: 2026-10-20
bereich: fachlogik
betrifft:
  - lib/mietanpassung.ts
  - lib/server/schreiben-selbst-anwenden.ts
  - lib/server/mietanpassung.ts
  - lib/server/archiv.ts
  - lib/server/lesen.ts
  - app/api/belege/[id]/uebernahme/route.ts
  - lib/server/vorauszahlungsaenderung.ts
  - lib/server/eigene-abrechnung.ts
  - components/anpassungspruefung.tsx
  - components/miete-anpassen.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
grundlage: []
verwandt: [0119, 0206, 0213, 0226, 0227, 0325, 0329, 0392, 0406]
ersetzt:
geprueft: entfaellt
---

## Kontext

Lasse hat am 2026-10-19 und 2026-10-20 den Wochenrückblick durchgesehen und
dabei gefragt, was ihn überhaupt füllt. Drei Arten von Zeilen standen dort,
weil die Software auf einen Klick wartete, der nichts entschied:

- **Mieterhöhungsschreiben.** Aus keinem Schreiben wurde eine Stufe, ohne
  dass der Vermieter „Anwenden“ drückte (ADR 0227: keine Miete ändert sich
  von selbst). Dabei schlug die Belegseite in den meisten Fällen genau ein
  Mietverhältnis vor, mit Stichtag und Betrag. Dazu stand ein Schreiben von
  2010 neben der Frist dieses Jahres, und ein Schreiben mit zwei Briefen
  schlug den älteren vor.
- **Die Zustimmung zur Mieterhöhung.** Nach jeder angewendeten Erhöhung auf
  die Vergleichsmiete fragte die Software „Hat der Mieter zugestimmt?“
  (ADR 0119). Die Anpassung galt schon vorher sofort; die Frage änderte keine
  Zahl, sie stand nur als offener Punkt da.
- **Die neue Vorauszahlung aus einer eigenen Abrechnung.** Sie wurde
  vorgeschlagen und erst auf Klick eingetragen (ADR 0325). Lasse hatte das am
  2026-10-07 so entschieden.

AGENTS.md, Regel 9, sagt für jedes gelesene Dokument: klar gelesen ist
fertig. Für Schreiben und Vorauszahlungen galt das bisher nicht.

## Entscheidung

**1. Die Zustimmung des Mieters gilt als erteilt.** Nach keiner Anpassung
fragt die Software, ob der Mieter zugestimmt hat. Lehnt er ab, trägt der
Vermieter das von Hand ein, wie bisher mit dem Zurücknehmen der Kaltmiete
oder dem vereinbarten Betrag.

**2. Ein klar gelesenes Mieterhöhungsschreiben wendet die Software selbst
an**, wenn es noch in die Zeit reicht, die zählt. Klar heißt: Die Belegseite
würde genau ein Mietverhältnis vorauswählen, weil Empfänger, Anschrift und
Datum passen (ADR 0226). Dazu gibt es einen Stichtag ohne offene Frage und
einen Betrag in Euro. Die Zeit, die zählt, beginnt am Stichtag aus ADR 0213.

- Je Mietverhältnis geht es vom jüngsten Schreiben zum ältesten. Ein älteres,
  das ein jüngeres schon vor diesem Stichtag überholt hat, wird keine Stufe.
  Ein einzelnes kommt ins Archiv (`ueberholt`), ein Brief in einer Datei mit
  mehreren wird ohne Stufe erledigt.
- Ein älteres, das noch in die Zeit reicht, die zählt, wird ebenfalls
  angewendet: Es trägt die Miete eines Jahres, das noch abzurechnen ist.
- Was nicht klar ist, bleibt Aufgabe auf dem Start.

**3. Eine klar gelesene neue Vorauszahlung trägt die Übernahme der eigenen
Abrechnung gleich ein**, mit oder ohne Karte. Klar heißt: ein Vorschlag an
genau einem Mietverhältnis, mit Tag, mit mindestens einem neuen Betrag und
ohne Hinweis. Ein Hinweis entsteht, wenn der alte Betrag laut Blatt vom
gespeicherten abweicht oder der neue nach einem Jahresbetrag aussieht. Alles
andere bleibt offen, wie bisher; spätestens die nächste Abrechnung fragt
danach.

Was die Software so übernimmt, trägt den Vermerk, dass es ohne Blick
übernommen wurde (`automatisch_uebernommen_am`, Messung mit `angesehen:
false`), wie der Vertrag nach ADR 0206 und ADR 0329. Zurücknehmen lässt sich
jede Stufe wie eine von Hand angewendete.

## Begründung

Ein Klick, der nichts entscheidet, ist eine Bestätigungsabfrage, und
AGENTS.md, Regel 9, schafft sie für gelesene Dokumente ab. Die Belegseite
wählt nur vor, wenn alle drei Zeichen auf genau ein Mietverhältnis zeigen.
Dieselbe Vorauswahl, die ein Mensch bisher mit einem Klick bestätigte,
übernimmt jetzt die Software.

Die Zustimmung änderte schon vorher keine Zahl (Entscheidung vom
2026-09-19, ADR 0119): Die neue Miete galt ab dem Stichtag, auch ohne
Antwort. Die Frage war damit nur eine Erinnerung, und die meisten Mieter
stimmen zu oder zahlen einfach. Wer ablehnt, ist dem Vermieter bekannt, und
dieses Nein lässt sich eintragen.

Vom jüngsten Schreiben zum ältesten, weil erst die neue Miete zeigt, was sie
überholt. Umgekehrt entstünde aus jedem alten Schreiben eine Stufe, die nur
Vergangenes ändert.

## Verworfene Alternativen

- **Nur das jüngste Schreiben je Mietverhältnis übernehmen.** Lasses erster
  Vorschlag. Ein Schreiben ab März 2025 neben einem ab Juli 2026 trägt die
  Vorauszahlungen für März bis Dezember 2025, und die Abrechnung 2025 braucht
  sie. Ins Archiv kommt deshalb nur, was vor der Zeit überholt ist, die zählt.
- **Die Zustimmung mit ihrer Frist zeigen.** Dafür hätte die Software die
  Fristen für Zustimmung und Klage kennen müssen; Lasse hat die Frage ganz
  abgeschafft.
- **Den Stand `offen` lassen und nur nicht mehr anzeigen.** Dann stünde in den
  Daten eine Frage, die niemand stellt. Gespeichert wird `nicht_noetig`, wie
  schon bei einer Erhöhung, die mit ihrem Vertrag bestätigt ist und schon galt
  (ADR 0226). Er heißt: Es steht keine Frage offen.
- **Die Vorauszahlung nur mit Karte eintragen.** Ohne Karte übernommen ist
  eine eigene Abrechnung ungeprüft (ADR 0206). Lasse: „Klar ausgelesen sollte
  sie rein.“

## Folgen

- `zustimmungsstand` gibt für jeden Anlass `nicht_noetig`. `antwortMoeglich`
  bleibt, wie es ist, also lässt sich ein Nein zu einer Mieterhöhung weiter
  eintragen. Die Frage „Ob der Mieter zugestimmt hat“ fällt aus der
  Mieterhöhungskarte, aus „Miete anpassen“, vom Start und aus dem
  Wochenrückblick.
- Anpassungen, die vor diesem Tag mit `offen` gespeichert wurden, bleiben
  `offen` und erscheinen weiter als Frage. Die Testkonten werden vor jedem
  Durchlauf geleert.
- `wendeSchreibenSelbstAn` läuft im Hintergrund nach dem Lesen, hinter dem
  Ablegen der Vormieter, und nach der Übernahme eines Vertrags. `wendeAnpassungAn`
  hat dafür die Angabe `ohneBlick`. Die Einstufung bleibt berechnet und
  schreibt nichts.
- Der Archivgrund `ueberholt` (lib/server/archiv.ts): eine spätere Stufe je
  geändertem Betrag, die spätestens am Stichtag aus ADR 0213 beginnt.
- `trageKlareAenderungEin` läuft am Ende von `uebernimmAbrechnung`. Wie die
  übrigen Folgeschritte kippt es die Übernahme nicht.
- Die Dokumentseite zeigt bei einem offenen Mieterhöhungsschreiben die Karte
  zum Anwenden, wie die Rechnungsseite. Start und Rückblick führten dorthin,
  und bis dahin gab es dort nichts zu tun.
- Das ändert ADR 0119 (die Frage nach der Zustimmung), ADR 0227 (keine Miete
  ändert sich von selbst) für klar gelesene Schreiben, und ADR 0325, Punkte 5
  und 9 (erst der Klick trägt ein), für klar gelesene Vorauszahlungen.

## Offene Punkte

- Die Grenze ist hier der Stichtag aus ADR 0213, der 1. Januar des Vorjahres.
  ADR 0392, Punkt 6, misst „vor dem Abrechnungsjahr“ am Abrechnungsjahr des
  Hauses (`grenzeFuerHaus`). Beide sollten eine Grenze werden.
- Ob ein Hinweis zur Vorauszahlung (alter Betrag weicht ab) das Eintragen
  sperren muss oder nur anzeigen soll, ist so entschieden, dass er sperrt. Ob
  das zu oft greift, zeigt der nächste Testlauf.
