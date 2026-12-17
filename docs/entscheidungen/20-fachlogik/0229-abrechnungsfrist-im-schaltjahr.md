---
id: 0229
titel: Die Abrechnungsfrist endet ein Jahr nach dem Zeitraum, und ein 29. Februar endet am 28. Februar
status: entschieden
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - lib/abrechnung/zeit.ts
  - lib/server/pruefung.ts
  - lib/umlagepruefung.ts
  - supabase/migrations/0001_initial_schema.sql
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0100]
ersetzt:
geprueft: nein
---

## Kontext

Die Frist für die Betriebskostenabrechnung wurde an drei Stellen gerechnet,
und alle drei sagten von sich, sie rechneten wie die Datenbank. Gleich waren
sie nur, solange der Abrechnungszeitraum nicht am 29. Februar endet. Das tut
er bei einem Wirtschaftsjahr ab März in jedem Schaltjahr.

Für einen Zeitraum bis zum 29.02.2024 nannten sie:

- die Datenbank, generierte Spalte `abrechnung.frist_ende`
  (`zeitraum_bis + interval '1 year'`): den 28.02.2025;
- die Prüfung und die Liste der Entwürfe (`lib/server/pruefung.ts`, über
  `setUTCFullYear`): den 01.03.2025;
- die Prüfregeln für alte Abrechnungen (`lib/umlagepruefung.ts`): den
  29.02.2025, einen Tag, den es nicht gibt.

Der Vermieter hätte auf der Prüfseite einen Tag mehr gesehen, als die
Datenbank ihm zugesteht.

Lasse hat die Entscheidung am 2026-09-30 ausdrücklich an Claude übertragen.

## Entscheidung

Die Abrechnungsfrist endet am selben Tag ein Jahr nach dem Ende des
Abrechnungszeitraums; gibt es diesen Tag im Folgejahr nicht, endet sie am
letzten Tag des Monats, ein 29. Februar also am 28. Februar. Alle Stellen im
Code rechnen das mit derselben Funktion.

## Begründung

**Im Zweifel die frühere Frist.** Wer einen Tag früher abrechnet, verliert
nichts. Wer einen Tag zu spät abrechnet, kann nach § 556 Abs. 3 BGB seine
Nachforderung verlieren. Solange die Rechtslage für diesen Tag nicht geprüft
ist, trägt der frühere Tag kein Risiko, der spätere schon.

**Die Datenbank rechnet schon so.** Die generierte Spalte besteht seit der
ersten Migration. Diese Lesart zu nehmen heißt: keine Migration, und die beiden
Stellen im Code werden an die Datenbank angeglichen statt umgekehrt.

## Verworfene Alternativen

**Der 1. März.** Das, was `Date` in JavaScript von selbst tut. Die spätere
Frist, also die, die den Vermieter im Zweifel eine Nachforderung kostet. Sie
wäre außerdem nur mit einer Migration an der generierten Spalte zu haben.

**Das Ende des zwölften Monats als Monatsende.** Also jede Frist auf den
letzten Tag des Monats. Das verschöbe auch Zeiträume, die mitten im Monat enden
(Ende am 15.04., Frist am 30.04. statt am 15.04.), gibt dort ebenfalls die
spätere Frist und weicht von der Datenbank ab — wieder eine Migration.

## Folgen

- 2026-09-30: `fristEnde` in `lib/abrechnung/zeit.ts` ist die eine Stelle.
  Sie rechnet auf der Zeichenkette und nicht über `Date`, also ohne Zeitzone,
  und weist ein Datum ab, das es nicht gibt. `lib/server/pruefung.ts`
  (`fristZu`, für Prüfung und Liste) und `lib/umlagepruefung.ts` (Regel
  `frist_abgelaufen`) rufen sie auf. Sie liegt in `lib/abrechnung/`, weil dort
  die Kalenderarithmetik liegt und beide Seiten von dort importieren dürfen.
- 2026-09-30: Die Frist in der Liste und auf der Prüfseite springt für einen
  Zeitraum bis zum 29. Februar um einen Tag nach vorn, vom 1. März auf den
  28. Februar. Andere Zeiträume ändern sich nicht.
- 2026-09-30: Die Übungsdaten der Oberfläche (`app/anbindung/mock.ts`,
  `fristAus`) rechnen den 28. Februar schon, aber mit einer eigenen Funktion.
  Sie ist hier nicht angeglichen: die Datei gehört der Oberfläche.

## Offene Punkte

- 2026-09-30: **Anwaltlich ungeprüft.** Ob die Frist aus § 556 Abs. 3 BGB bei
  einem Zeitraum bis zum 29. Februar am 28. Februar endet, ist nicht geprüft.
  Die allgemeinen Regeln zur Fristberechnung (§§ 187, 188 BGB) sind dabei
  vermutlich einschlägig; das ist aus dem Gedächtnis und nicht nachgelesen.
- 2026-09-30: **`docs/fachwissen/fristen.md` fehlt.** Die Fachaussage zur
  Abrechnungsfrist hat keinen Ort; `docs/fachwissen/README.md` führt die Datei
  als geplant. Die Prüfung aus dem ersten Punkt gehört dorthin.
- 2026-09-30: **Welcher Tag „heute“ ist**, rechnen Server und Übungsdaten
  verschieden: der Server in Weltzeit, die Übungsdaten in Ortszeit. Nachts
  zwischen null und ein oder zwei Uhr sagt der Server bei den Tagen bis zur
  Frist einen mehr. Das ist nicht diese Entscheidung.
