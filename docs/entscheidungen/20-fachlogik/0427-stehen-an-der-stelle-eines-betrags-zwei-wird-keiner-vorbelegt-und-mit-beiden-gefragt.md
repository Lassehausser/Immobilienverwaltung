---
id: 0427
titel: Stehen an der Stelle eines Betrags im Mietvertrag zwei, wird keiner vorbelegt und mit beiden gefragt; bei der Gesamtmiete gilt die Summenprobe mit der, die aufgeht
status: entschieden
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - lib/beleg/zwei-betraege.ts
  - lib/server/vertragsvorschlag.ts
  - lib/rueckfragen.ts
  - lib/lesezustand.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - lib/beleg/pruefung.ts
grundlage: []
verwandt: [0219, 0281, 0339, 0421, 0423]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issues #1317 und #1239, Nachprüfung vom 2026-10-27 an den gesicherten
Lesungen des Testlaufs vom 2026-10-22. Eine Streichung kommt in keiner Lesung
an. Zwei Fälle sind gemessen:

- Die Kaution: „Mietsicherheit in Höhe von 2000 € 1260,- €“. Gedruckt standen
  2.000 €, von Hand berichtigt 1.260 €. Am 2026-10-16 nahm das Modell die
  2.000 €, am 2026-10-22 die 1.260 €. Was übernommen wurde, hing am Modell.
- Die Gesamtmiete: in der Tabelle „zusammen | 480,00“, darunter eine Zeile nur
  mit „470.-“. Die Teile ergeben 470 €. Der schwere Befund „470 gegen 480“
  stand da, obwohl die Berichtigung auf dem Blatt steht.

Lasse am 2026-10-28 (Wunschrunde, Frage 2): ja zu der Regel „Stehen an einer
Stelle zwei Beträge, übernimmt das System keinen von selbst und fragt mit
beiden zur Wahl“.

Die Einzelheiten unten und Punkt 4 hat Claude getroffen. **Von Claude
getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

1. **Zwei Beträge an einer Stelle** sind zwei Fälle, beide ohne Modell
   festgestellt (`betraegeAnDerStelle`): im Ausschnitt eines Betrags stehen
   zwei Beträge unmittelbar hintereinander, höchstens mit einem
   Währungszeichen dazwischen; oder in der Tabellenzeile direkt unter der
   Zeile des Betrags steht nur ein Betrag, ohne Beschriftung. Gleiche Beträge
   zählen nicht, ein Leerzeichen als Tausendertrenner auch nicht.
2. **Bei Kaution, Kaltmiete und den beiden Vorauszahlungen wird keiner
   vorbelegt.** Das Feld bleibt leer, trägt beide Beträge in der Reihenfolge
   auf dem Blatt (`betraege_zur_wahl`) und gilt als zu prüfen, nicht als
   fehlend. Ein Befund zur Höhe der Kaution fällt dann weg; er galt einem der
   beiden.
3. **Gefragt wird mit beiden.** Die Rückfrage (`betragsfrage`) nennt beide
   Beträge, hat kein „Stimmt“ und nimmt als Antwort einen der beiden oder
   einen eigenen Betrag. Ihr Bezug sind beide Beträge.
4. **Die Gesamtmiete** ist kein eigenes Feld und wird nicht übernommen. Dort
   gibt es nichts zu wählen. Geht die Summenprobe mit einem der beiden Beträge
   auf, gilt sie als bestanden, und ein leichter Hinweis nennt beide und den,
   der passt. Geht sie mit keinem auf, bleibt es beim gelesenen Betrag und
   beim schweren Befund, dazu der Hinweis.
5. **Nicht bei einem Vertrag in Mark.** Dort wird kein Betrag übernommen.

## Begründung

Die Regel trifft genau die beiden gemessenen Stellen und an den übrigen 19
Verträgen des Laufs keine (Nachbau am 2026-10-28). Sie setzt nichts voraus,
was die Lesung nicht liefert: die Streichung selbst ist nicht zu sehen, nur
dass zwei Beträge dastehen. Welcher gilt, weiß nur der Vermieter.

## Verworfene Alternativen

- **Der zweite Betrag gilt, weil er die Berichtigung ist.** Am Blatt nicht zu
  belegen: bei der Kaution stand die Berichtigung hinter der gedruckten
  Zahl, bei der Gesamtmiete darunter, und eine Lesung kann die Reihenfolge
  vertauschen.
- **Bei der Gesamtmiete die Summe der Teile statt der Warnung**, ohne auf die
  zweite Zahl zu achten (im Kommentar der Nachprüfung als möglich genannt).
  Sie hätte jede echte Abweichung zwischen Teilen und Summe zugedeckt.
- **Eine Modellfrage nach Streichungen.** Am 2026-10-18 gemessen und verworfen
  (ADR 0339, Offene Punkte).

## Folgen

- Die Oberfläche zeigt an einem Feld mit `betraege_zur_wahl` beide Beträge zur
  Wahl, auf der Prüfseite wie in der Rückfrage (`Rueckfrage.betraege`). Das ist
  Nicos Hälfte; der Typ in `app/anbindung/typen.ts` braucht das Feld.
- Tests in `tests/zwei-betraege.test.ts`.

## Offene Punkte

- Ob die Regel auch an Rechnung, Mietanpassung und eigener Abrechnung gelten
  soll. Dort ist kein Fall gemessen.
