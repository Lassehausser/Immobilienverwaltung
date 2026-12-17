---
id: 0157
titel: Zahlungen werden über den Zeitraum summiert statt am Ende gesucht — und Einzelzahlungen schlagen die bestätigte Summe
status: entschieden
datum: 2026-09-21
bereich: datenmodell
betrifft:
  - lib/server/pruefung.ts
  - lib/mietabgleich.ts
  - supabase/migrations/0021_zahlung_summe_einmalig.sql
grundlage: []
verwandt: [0156]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0156 entscheidet, dass der Abgleich einer Mietanpassung mit den Zahlungen
eine Meldung an den Vermieter ist. Sie hält zugleich fest, dass er zunächst
still bleiben wird: in `zahlung` steht überwiegend eine vom Vermieter
bestätigte Jahressumme und keine einzelne Überweisung.

Daraufhin der Vorschlag am 2026-09-21: „wir sollten die Zahlungstabelle auf
monatlich umstellen oder sogar täglich wenn möglich und nicht die Komplexität
wahnsinnig erhöht."

**Die Messung zeigt, dass die Tabelle das bereits kann.** `zahlung` führt seit
Migration 0001 `datum`, `betrag_cent`, `art` und `verwendungszweck` — eine
Zeile je Zahlung, nicht je Zeitraum. Der eindeutige Index aus Migration 0021
ist **partiell**: er gilt nur `where art = 'vermieter_bestaetigt'` und
beschränkt einzelne Mietzahlungen nicht.

Eng sind zwei Stellen, nicht das Schema:

| Stelle | heute |
|---|---|
| `pruefung.ts`, Leser | `.eq('art','vermieter_bestaetigt').eq('datum', zeitraum.bis)` — genau eine Zeile |
| `pruefung.ts`, `setzeZahlung` | schreibt genau diese eine Zeile, `null` löscht sie |
| `finanzen.ts` | summiert bereits über alles außer Kaution |

## Entscheidung

**1. Keine Migration. Die Tabelle bleibt, wie sie ist.** Sie trägt die feinere
Auflösung schon; was fehlt, ist ein Leser, der sie sieht.

**2. Der Leser summiert über den Zeitraum**, statt eine Zeile am Zeitraumende
zu suchen. Damit tragen dieselben Zeilen Code alle drei Fälle: eine bestätigte
Jahressumme, zwölf Monatszeilen, dreihundert Kontobuchungen.

**3. Einzelzahlungen schlagen die bestätigte Summe.** Liegen für den Zeitraum
Zahlungen mit einer anderen Art als `vermieter_bestaetigt` vor, gelten diese.
Nur wenn keine vorliegen, gilt die bestätigte Summe. **Beide Quellen werden
nie addiert.**

**4. „Nichts bestätigt" bleibt von „null bestätigt" unterscheidbar.** Der
Zahlungsstand `offen` heißt, dass niemand etwas eingetragen hat. Eine Summe
über null Zeilen ist null und darf nicht als Rückstand in voller Höhe
erscheinen.

**5. Die Jahressumme bleibt dem Vermieter erhalten.** Sie wird nicht durch
zwölf Eingaben ersetzt. Für die Abrechnung genügt der Gesamtbetrag, und eine
Eingabe ist billiger als zwölf.

## Begründung

**Der billigste Weg, der nichts verbaut.** Die feinere Auflösung wird
ermöglicht, ohne sie zu erzwingen. Niemand muss heute entscheiden, ob Zahlungen
monatlich oder täglich eintreffen — beides passt durch dieselbe Regel, und der
Kontoimport findet sie vor, wenn er kommt. Genau das war die Auflage: nicht die
Komplexität wahnsinnig erhöhen.

**Punkt 3 verhindert dieselbe Doppelzählung, an der Issue #137 hängt.** Eine
bestätigte Jahressumme und die Buchungen desselben Jahres beschreiben *dasselbe
Geld*. Wer sie addiert, verdoppelt es — und weil beide Zahlen für sich
plausibel sind, fällt es niemandem auf. Der Vorrang ist die einzige Stelle, an
der das entschieden wird; sie steht deshalb hier und nicht im Code als
Nebenbemerkung.

**Punkt 4, weil der Fehler still wäre.** Ohne die Unterscheidung stünde bei
jedem Mietverhältnis, das noch niemand angefasst hat, ein Rückstand in Höhe
der Jahresmiete. Das ist kein Absturz, sondern eine falsche Zahl, die aussieht
wie eine richtige.

## Verworfene Alternativen

**Die Tabelle auf monatliche Zeilen umstellen.** Verworfen: sie trägt bereits
beliebige Zeilen. Eine Migration schriebe ein Format vor, wo heute keines
nötig ist — und legte sich auf „monatlich" fest, obwohl der Kontoimport
tageweise liefert.

**Den Vermieter monatlich eintragen lassen.** Verworfen: zwölf Zahlen je
Mietverhältnis und Jahr statt einer. Das ist mehr Arbeit für ihn und bringt
ihm nichts, solange die Abrechnung nur die Summe braucht.

**Beide Quellen addieren und Doppelungen hinterher erkennen.** Verworfen: das
ist die teure Fassung derselben Entscheidung, und sie erzeugt genau die
Doppelzählung, gegen die an anderer Stelle eine eigene Regel gebaut wird.

**Eine Spalte „Auflösung" an der Zahlung.** Verworfen: `art` sagt bereits, wo
eine Zeile herkommt, und eine zweite Angabe daneben liefe auseinander.

## Folgen

- 2026-09-21: Der Zahlungsabgleich aus ADR 0156 funktioniert ohne
  Kontoanbindung — er sieht dann nur wenig. Kommt sie, sieht er alles, ohne
  dass eine Zeile geändert wird.
- 2026-09-21: Die Vorauszahlungsprüfung liest dieselben Zahlen wie bisher,
  solange nur die bestätigte Summe vorliegt. Ihr Ergebnis ändert sich nicht.

## Offene Punkte

- 2026-09-21: **Ob eine bestätigte Jahressumme stehen bleiben soll, wenn
  später Einzelzahlungen eintreffen.** Nach Punkt 3 wird sie dann nicht mehr
  gelesen — sie bleibt aber als Aussage des Vermieters stehen. Ob das
  verwirrt oder nützt, ist nicht entschieden.
- 2026-09-21: **Was gilt, wenn Einzelzahlungen nur einen Teil des Zeitraums
  abdecken** — etwa weil der Kontoimport erst im Juli beginnt. Nach Punkt 3
  schlügen sie die Jahressumme und ließen das erste Halbjahr leer aussehen.
  Die Abgrenzung ist zu treffen, bevor der Import gebaut wird.
