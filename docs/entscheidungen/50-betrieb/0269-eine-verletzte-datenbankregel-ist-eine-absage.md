---
id: 0269
titel: Eine Datenbankregel, die eine Eingabe abweist, ist eine Absage mit Satz und kein Serverfehler
status: entschieden
datum: 2026-10-04
bereich: betrieb
betrifft:
  - lib/server/supabase.ts
  - lib/vertrag.ts
  - lib/server/stammdaten.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/bestaetigen.ts
grundlage:
verwandt: [0265, 0191]
ersetzt:
geprueft: nein
---

## Kontext

Der Server führt an rund 180 Stellen `fehler('serverfehler', …)` mit der
Meldung der Datenbank darin. Nach außen geht dann seit Issue #348 der Satz
„Beim Server ist etwas schiefgegangen, nicht bei Ihren Angaben. Bitte versuchen
Sie es in einem Moment noch einmal.“

Für einen echten Serverfehler stimmt das. Für eine Datenbankregel, die eine
Eingabe abweist, sagt es das Gegenteil dessen, was los ist, und „noch einmal
versuchen“ hilft nie. Am 2026-10-04 an einem Fall gefunden: ein Mietende vor
dem Mietbeginn auf der Seite „Mietverhältnisse“ (Issue #630). Der Objektweg
prüft das vorher, der Weg über `PUT /api/einheiten/[id]/mietverhaeltnisse`
nicht.

Eine Durchsicht aller Regeln der Datenbank am selben Tag: die meisten prüft der
Server vorher und nennt sie beim Namen. Ohne Vorabprüfung waren unter anderem
der Zeitraum eines Mietverhältnisses auf dem genannten Weg, ein Grundanteil
über 100 Prozent, null Einheiten oder negative Personen auf einer eigenen
Abrechnung, dieselbe Einheit zweimal an einer Rechnungszeile und Daten wie der
31. April, die nur auf ihre Form geprüft wurden. Dazu Regeln, die die
Oberfläche heute nie verletzt, ein anderer Aufrufer aber schon: doppelte
Stichtage und negative Beträge in den Stufen eines Mietverhältnisses.

Festlegung des Projektinhabers am 2026-10-04: der eine Fall wird beim Namen
genannt und blockiert; für die übrigen gilt ein allgemeiner Satz.

## Entscheidung

**Erstens: wo eine Regel eine Eingabe des Vermieters betrifft, prüft der
Server sie vor dem Schreiben und nennt sie beim Namen** (`angaben_unvollstaendig`
mit Mängeln). Für die gefundenen Lücken heißt das: der Zeitraum eines
Mietverhältnisses auf jedem Weg und als echtes Kalenderdatum, der Grundanteil,
Einheiten und Personen der eigenen Abrechnung, die Einheiten einer
Rechnungszeile.

**Zweitens: jede übrige Verletzung einer Datenbankregel geht als eigene
Absage `regel_verletzt` hinaus** (422), mit einem allgemeinen Satz statt
„nicht bei Ihren Angaben“:

- Bedingung verletzt, Zeitraum verkehrt herum: „Eine Angabe lässt sich so
  nicht speichern, zum Beispiel ein Ende vor dem Beginn oder ein Betrag unter
  null. Bitte prüfen Sie Ihre Eingaben.“
- Eindeutigkeit verletzt: „Diesen Eintrag gibt es schon. Bitte prüfen Sie, ob
  er doppelt angelegt ist.“
- Ausschluss verletzt: „Der Eintrag überschneidet sich mit einem vorhandenen.
  Bitte prüfen Sie die Zeiträume.“
- Ein Datum, das es nicht gibt: „Ein Datum gibt es so nicht, zum Beispiel den
  31. April. Bitte prüfen Sie Ihre Eingaben.“

Erkannt wird das an **einer** Stelle, in `antwortFehler`, am Wortlaut der
Datenbank. Die Ursache geht wie bisher ins Protokoll.

**Drittens: Fremdschlüssel und fehlende Pflichtspalten bleiben Serverfehler.**
Die entstehen nicht an einer Eingabe, sondern an einem Weg, der etwas vergessen
hat.

## Begründung

**Warum vorher prüfen, wo es geht.** Nur dort lässt sich sagen, welche Angabe
an welchem Mietverhältnis nicht stimmt. Der allgemeine Satz nennt die Stelle
nicht.

**Warum trotzdem ein allgemeiner Satz.** Eine Regel, die der Server nicht
selbst prüft, wird es immer wieder geben — jede neue Migration kann eine
bringen. Der allgemeine Satz ist nicht genau, aber er ist wahr, und er sagt,
was hilft. Der Serverfehler ist weder das eine noch das andere.

**Warum an einer Stelle und am Wortlaut.** Die 180 Stellen geben nur die
Meldung weiter, nicht den Code der Datenbank. Jede einzelne umzubauen, hieße
180 Gelegenheiten, eine zu vergessen. `antwortFehler` ist der eine Ausgang,
durch den jede Absage geht. Ändert sich der Wortlaut, fällt die Absage auf den
Serverfehler zurück, also auf den Stand vor dieser Entscheidung.

**Warum ein eigener Code.** Die Oberfläche ersetzt jeden `serverfehler` durch
ihren eigenen Satz (`app/texte/serverfehler.ts`). Unter diesem Code käme der
neue Satz nie an. Jeden anderen Code zeigt sie mit dem Satz des Servers.

## Verworfene Alternativen

**Nur die eine Stelle aus #630.** Die übrigen Lücken blieben mit dem falschen
Satz stehen, und die nächste fiele wieder erst einem Vermieter auf.

**Den Code der Datenbank an allen 180 Stellen weiterreichen.** Genauer, aber
ein Umbau an jeder Stelle, deren Ergebnis derselbe Satz wäre.

**Unter `angaben_unvollstaendig` statt eines eigenen Codes.** Unvollständig ist
an einem Ende vor dem Beginn nichts, und Mängel je Feld gibt es hier nicht.

## Folgen

- `Fehlercode` bekommt `regel_verletzt` mit Status 422; die Oberfläche zeigt
  den Satz des Servers, ohne dass sie etwas ändern muss.
- `zeitraummaengel` in `lib/server/stammdaten.ts` prüft echte Kalenderdaten
  und läuft auch auf dem Weg über die Liste der Mietverhältnisse.
- Was die Durchsicht sonst noch fand und hier nicht entschieden ist, steht
  unter Offene Punkte.

## Offene Punkte

- `gibFrei` (`lib/server/schnappschuss.ts`) reicht die rohe Meldung der
  Datenbank unter `zustand_unmoeglich` an den Vermieter weiter, wenn ein
  Zeitraum zum zweiten Mal ersetzt wird.
- Auf dem Weg über die Liste schreibt `ersetzeMietverhaeltnisse` die
  Mietverhältnisse einzeln. Überschneiden sich zwei, kommt die Absage
  `ueberschneidung` richtig, aber ein Teil ist dann schon geschrieben.
