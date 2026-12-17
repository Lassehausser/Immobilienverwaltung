---
id: 0420
titel: Ein Ausfall des Lesedienstes ist ein eigener Zustand mit eigenem Satz, ohne Wiederholungen im Hintergrund, er hält die Einrichtung nicht an, und ein neuer Anstoß antwortet sofort
status: entschieden
datum: 2026-10-26
bereich: betrieb
betrifft:
  - lib/beleg/lesezustand.ts
  - lib/server/lesen.ts
  - lib/server/belege.ts
  - lib/server/upload.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0310, 0311, 0326, 0334, 0361, 0362]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1321, Testlauf vom 2026-10-22, Notizen 1 bis 4, 23, 24 und B1. Ab 14:43
Uhr antwortete der Lesedienst auf jeden Aufruf mit 402 („Customer monthly
spending limit reached“). Der Server behandelte das wie jeden anderen Fehler:
vier Versuche je Blatt im Abstand von 30, 60 und 120 Sekunden (ADR 0311),
danach aufgegeben (ADR 0310). An drei Dokumenten kamen 36 Absagen zusammen;
die Prüfseite öffnete fünf Minuten später. „Wiederholen“ hing danach 24
Sekunden bis vier Minuten, weil ein Anstoß auf ein Blatt in einer laufenden
Reihe bis zu 240 Sekunden wartete. Die Karte riet, neu hochzuladen oder zu
entfernen, ein falscher Rat bei einem Ausfall.

Lasse am 2026-10-22: ein Ausfall bekommt den Satz „Das System ist gerade nicht
erreichbar. Versuchen Sie es später erneut oder kontaktieren Sie uns.“ Am
2026-10-26 (Wunschrunde): ein eigener Zustand, ohne Wiederholungen ins Leere;
dabei ändern sich ADR 0310 und ADR 0311. Die Kontaktadresse ist offen und muss
vor dem Livegang stehen, als Platzhalter. Ein Ausfall hält die Einrichtung
nicht an; nach der Lesefrist geht es weiter wie bei einer Abrechnung.

Die Einzelheiten unten hat Claude getroffen. **Von Claude getroffen, zur
Bestätigung durch Lasse.**

## Entscheidung

**Lehnt der Anbieter einen Aufruf mit 401, 402 oder 403 ab, oder fehlt der
Schlüssel, ist der Lesedienst ausgefallen.**

1. **Eigene Kennung.** `lesedienst_ausgefallen` in `lib/meldungen.ts`, mit
   Lasses Satz, ohne Anbieter und ohne Grund. Wohin „kontaktieren Sie uns“
   führt, steht in `KONTAKT_BEI_AUSFALL`; das ist ein Platzhalter (null),
   offen und vor dem Livegang zu setzen.
2. **Am Fehler der Lesung erkennbar.** Der festgehaltene Fehler trägt dann
   den Vorspann `AUSFALL_VORSPANN`. Daran erkennen das Lesen im Hintergrund,
   die Liste der Dokumente und der Lesestand den Ausfall später wieder.
3. **Keine Wiederholung.** Ein Ausfall beendet die Reihe mit dem ersten
   Versuch, das Blatt ist aufgegeben. Es wird nicht von selbst wieder
   aufgenommen.
4. **Er hält nichts an.** Ein aufgegebenes Blatt hält seine Station nicht an
   (ADR 0310): der Rest wird zusammengefügt und übernommen, die Einrichtung
   geht weiter. Wartet sie auf das Lesen der Verträge (#1325), endet das
   Warten am Blatt im Ausfall sofort, und an jedem anderen nach der Lesefrist
   (`LESEFRIST_MINUTEN`), wie bei der Abrechnung.
5. **Ein neuer Anstoß antwortet sofort.** Liegt der Ausfall weniger als fünf
   Minuten zurück (`AUSFALL_FRISCH_MS`), antwortet „Wiederholen“ mit dem
   Ausfall, ohne den Lesedienst zu rufen; danach mit einem Versuch. Wartet
   eine Reihe nur auf ihren nächsten Versuch, sagt die Antwort das gleich, mit
   dem Zeitpunkt. Gewartet wird nur noch auf einen Versuch, der gerade läuft.
6. **Der Lesestand nennt es.** Je Station `ausgefallen` (die Blätter im
   Ausfall) und `nicht_lesbar_dokumente` (jedes nicht lesbare Dokument mit
   Namen und ob es ein Ausfall war), für das Ergebnis am Ende der Warteseite.
7. **Die Sätze zum Stand eines Blattes kommen aus dem Katalog:**
   `lesen_aufgegeben`, `lesen_naechster_versuch`, `lesen_laeuft`
   (ADR 0334).

## Begründung

Ein abgelehnter Schlüssel, ein gesperrtes Konto oder eine erreichte
Ausgabegrenze ändern sich nicht in dreieinhalb Minuten. Jede Wiederholung
kostet Zeit, und im schlimmsten Fall Geld. Der Satz sagt dem Vermieter, dass
es nicht an seinem Dokument liegt.

Aufgegeben statt wartend, weil ein wartendes Blatt seine Station anhielte,
bis der Ausfall vorbei ist, und damit die Einrichtung. Lasse: ein Ausfall hält
sie nicht an.

Ohne Wiederaufnahme von selbst, weil der Lesestand abgefragt wird, solange die
Warteseite steht: jede Abfrage riefe den Lesedienst noch einmal, ins Leere.
Der Satz sagt „später erneut“; das tut der Vermieter.

Fünf Minuten, weil „Wiederholen“ gleich danach dieselbe Absage brächte, und
wer später wiederkommt, lesen können soll.

## Verworfene Alternativen

**Ein Blatt im Ausfall wartet auf den Lesedienst** (Vorschlag im Issue). Hielte
die Station und die Einrichtung an, solange der Ausfall dauert.

**Wiederaufnahme beim nächsten Abruf des Lesestands.** Siehe Begründung.

**Den Betreiber benachrichtigen.** Im Issue angeregt, nicht entschieden; ein
Dienst dafür fehlt (ADR 0005, ADR 0299).

**Den Grund nennen** („Ausgabegrenze erreicht“). Lasse am 2026-10-22: nicht
sagen, dass es keine Credits mehr gibt.

## Folgen

- ADR 0310 und ADR 0311 (in ADR 0362 fortgeführt) gelten für einen Ausfall
  nur noch mit den Punkten 3 und 5 oben; ihre Folgen nennen das.
- Die Oberfläche (Nico, #1321): der Satz statt des Rats „neu hochladen,
  entfernen“, „Wiederholen“ übernimmt die sofortige Antwort, das Ergebnis am
  Ende aus `nicht_lesbar_dokumente`, der Zähler zählt aufgegebene Blätter nicht
  als gelesen, echte Schritte, kein Fehlersatz während des Lesens, kein
  „Zuletzt gefunden“ (ADR 0326 liegt bei Nico).
- `KONTAKT_BEI_AUSFALL` ist null: vor dem Livegang setzen (#705).
- 2026-10-26: Lasses Satz enthält „Versuchen Sie es später erneut“, und die
  Satzregeln aus ADR 0334 sperren genau diese Wendung (`nochmal`: der Weg ist
  der Knopf „Wiederholen“). Weil Lasse den Satz ausdrücklich festgelegt hat,
  später als die Regel, steht er; `scripts/satzregeln-bestand.json` lässt in
  `lib/meldungen.ts` diese eine Stelle zu. Lasse ist am selben Tag gefragt;
  die andere Fassung wäre „Kommen Sie später wieder oder kontaktieren Sie
  uns.“

## Offene Punkte

- Die Kontaktadresse: offen, vor dem Livegang (#1321, #705).
- Fünf Minuten sind gesetzt, nicht gemessen.
- Ob Lasse die Punkte 3 bis 6 so will: von Claude getroffen, zur Bestätigung
  durch Lasse.
