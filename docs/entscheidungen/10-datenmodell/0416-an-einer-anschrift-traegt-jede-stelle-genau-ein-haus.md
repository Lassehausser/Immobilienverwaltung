---
id: 0416
titel: An einer vereinheitlichten Anschrift trägt jede Stelle genau ein Haus, und ein während der Übernahme entstandenes Haus nimmt den Vertrag auf
status: entschieden
datum: 2026-10-26
bereich: datenmodell
betrifft:
  - supabase/migrations/0145_eine_anschrift_je_stelle.sql
  - lib/anschrift.ts
  - lib/server/stammdaten.ts
  - lib/server/uebernahme.ts
  - lib/server/anschrift-berichtigen.ts
  - tests/uebernahme.test.ts
  - tests/anschrift.test.ts
grundlage: []
verwandt: [0005, 0147, 0177, 0228, 0364]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1320, Testlauf vom 2026-10-22: zwei Klicks auf „Übernehmen“ für zwei
Verträge desselben neuen Hauses ergaben zwei Häuser mit derselben Anschrift,
0,8 s nacheinander angelegt, beide mit `anschrift_nr = 1`. `legeObjektAn` liest
den Bestand, rechnet die Stelle aus und legt erst dann an; beide Anfragen
lasen einen leeren Bestand. Die Datenbank kannte nur `anschrift_nr >= 1`
(Migration 0053), keine Eindeutigkeit.

Seit #1344 (2026-10-24) geht der erste Vertrag eines neuen Hauses ohne
Prüfseite durch; mehrere Verträge desselben Hauses laufen damit öfter zugleich.
Lasse am 2026-10-22: zwei Verträge desselben neuen Hauses ergeben ein Haus mit
beiden Wohnungen. Am 2026-10-26 (Wunschrunde, Auftrag): die Eindeutigkeit über
Konto, vereinheitlichte Anschrift und `anschrift_nr` in einer Migration, nach
derselben Regel wie `lib/anschrift.ts` („Str.“ gleich „Straße“), vorhandene
Doppel abgefangen; bei einem Konflikt hängt der Server den Vertrag an das eben
angelegte Haus, außer „zweites Gebäude“ ist gewählt.

Die Einzelheiten unten hat Claude getroffen, während Lasse unterwegs war.
**Von Claude getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

**Je Konto, vereinheitlichter Anschrift und Stelle `anschrift_nr` steht genau
ein Haus. Die Datenbank hält das.**

1. **Die Vereinheitlichung** ist `vereinheitlichteAnschrift` in
   `lib/anschrift.ts`: die Straße in der ganzen Form aus `zerlegeStrasse`
   (klein, Umlaute ausgeschrieben, „str.“ am Ende als „strasse“, ohne
   Leerzeichen und Striche) und ohne die Punkte eines Umlauts (ADR 0364), die
   Hausnummer nach `hausnummerform`, die Postleitzahl getrimmt und klein.
   Lesefehler zählen nicht, der Ort zählt nicht.
2. **Die Stelle zählt danach**, an jedem Weg, der ein Haus anlegt oder an eine
   andere Anschrift zieht: die größte vergebene an dieser Anschrift plus eins.
3. **Die Sperre aus ADR 0147** richtet sich beim Objektformular weiter nach
   dem buchstabengleichen Schlüssel; bei der Übernahme eines Vertrags nach der
   vereinheitlichten Anschrift, weil der Prüfbildschirm die Absage
   `anschrift_belegt` als Rückfrage mit Häkchen zeigt.
4. **Weist die Datenbank eine Stelle ab**, liest der Server neu, bis zu drei
   Mal. Mit „zweites Gebäude“ bekommt das Haus die nächste Stelle; ohne steht
   danach die Absage `anschrift_belegt` da.
5. **Bei der Übernahme mit „neues Haus“ und ohne „zweites Gebäude“** hängt der
   Server den Vertrag als weitere Wohnung an das Haus, wenn genau ein Haus an
   dieser Anschrift **entstanden ist, während die Anfrage lief**, also nicht
   unter den Häusern war, die sie zu Beginn gelesen hat. Ein Haus, das vorher
   schon dastand, bleibt die Rückfrage aus ADR 0147.
6. **Vorhandene Doppel** behalten beide Häuser; das jüngere bekommt die nächste
   freie Stelle. Zusammengelegt wird nichts.
7. **Die Rechnung steht als Ausdruck im Index**, nicht in einer Funktion
   (ADR 0005). Ändert sich die Regel in `lib/anschrift.ts`, braucht der Index
   eine neue Migration.

## Begründung

Die Lücke liegt zwischen Lesen und Schreiben, und nur die Datenbank sieht
beide Anfragen. Eine Sperre im Ablauf scheidet nach ADR 0005 aus, eine Reihe
in der Oberfläche allein hilft nicht gegen zwei Fenster oder zwei Geräte.

Die Stelle gehört in den Schlüssel, damit ADR 0147 gilt: ein zweites Gebäude an
derselben Anschrift bleibt möglich, nur nicht an derselben Stelle.

„Entstanden während der Anfrage“ unterscheidet den Fall aus #1320 von einer
bewussten Wahl: wer neben einem vorhandenen Haus „neues Haus“ wählt, hat es
gesehen und bekommt die Frage nach dem zweiten Gebäude wie bisher. Wer es nicht
sehen konnte, weil es eine Sekunde alt ist, meint dasselbe Haus.

Die Sperre beim Formular bleibt buchstabengleich, weil es seine Warnung nach
diesem Schlüssel zeigt und eine breitere Absage dort ohne Häkchen ankäme
(`lib/anschrift.ts`, ADR 0228, Offene Punkte). Die Stelle zählt trotzdem
vereinheitlicht: sonst wiese die Datenbank „Musterstr. 5“ neben „Musterstraße
5“ ab, statt ihm die 2 zu geben.

Ohne Ort, weil zwei Häuser derselben Straße, Hausnummer und Postleitzahl in
zwei Orten praktisch nicht vorkommen, ein Ortsteil im Ortsfeld aber oft
(ADR 0390). Ohne Lesefehler, weil ein Index nur gleich oder ungleich kennt.

## Verworfene Alternativen

**Ein eindeutiger Index auf die Anschrift allein.** ADR 0147 verwirft ihn: er
verbietet Vorderhaus und Hinterhaus.

**Buchstabengleich im Index, wie Migration 0053 zählt.** Zwei Lesungen
desselben Hauses schreiben die Straße oft verschieden („Str.“, „Straße“), und
gerade dieser Fall bliebe dann offen.

**Eine Spalte, die der Server füllt, statt eines Ausdrucks.** Jeder Weg, der
eine Anschrift schreibt, müsste sie mitführen, und das Nachziehen des Bestands
bräuchte dieselbe Rechnung in SQL ohnehin. Dazu eine neue Spalte in der
erzeugten Typdatei.

**Bei jedem Konflikt anhängen, auch an ein altes Haus.** Dann entschiede der
Server gegen eine ausdrückliche Wahl „neues Haus“, und die Frage nach dem
zweiten Gebäude fiele bei der Übernahme weg.

**Doppel in der Migration zusammenlegen.** Wohnungen, Verträge und Dokumente
hängen am Haus; das ist eine Entscheidung des Vermieters, keine der Migration.

## Folgen

- Zwei gleichzeitige Übernahmen derselben neuen Anschrift ergeben ein Haus mit
  beiden Wohnungen (TF11), auch wenn die Straße verschieden geschrieben ist.
  Mit „zweites Gebäude“ an beiden: zwei Häuser mit den Stellen 1 und 2.
- Bei der Übernahme fragt der Server jetzt auch dann nach dem zweiten Gebäude,
  wenn das vorhandene Haus nur anders geschrieben ist („Str.“ neben „Straße“).
  Der Kommentar am Prüfbildschirm, der Server vergleiche „genau wie hier“,
  stimmt damit nicht mehr; das ist Nicos Datei.
- Zieht ein Haus beim Ändern an eine Anschrift, an der schon eines steht,
  bekommt es dort die nächste Stelle, auch wenn nur die Postleitzahl nach einem
  Dokument berichtigt wird (`aendereMitStelle`). Gesperrt wird beim Ändern
  weiter nichts.
- Die Datenbanktests dazu stehen in `tests/uebernahme.test.ts` und laufen nur
  in der CI.
- 2026-10-28: TF11 war in der CI zeitweise rot. Ursache: Gewann die zweite
  von zwei gleichzeitigen Übernahmen das Anlegen des Hauses, hatte die erste
  ihre Wohnung womöglich schon angehängt (Punkt 5), und die zweite nahm als
  „ihre“ Wohnung die erste der nach Bezeichnung sortierten Liste. Das war die
  der anderen: entweder kam ein Serverfehler, oder ihr Beleg stand still am
  fremden Mietverhältnis. Jetzt nimmt sie ihre Wohnung nach Kennung.
- 2026-10-28: „Zu Beginn gelesen“ heißt jetzt wörtlich zu Beginn: die
  Übernahme liest die Häuser als erste Abfrage, neben dem Vertragskopf, und
  nicht erst mit dem Bestand nach mehreren Abfragen.
- 2026-10-30: Die Prüfseite kann mitschicken, welche Häuser sie beim Laden
  kannte (`bekannte_objekte`, Issue #1395). Dann gilt für Punkt 5 diese Liste
  statt der Häuser zu Beginn der Anfrage: ein Haus an derselben Anschrift,
  das die Seite nicht kannte, nimmt den Vertrag auf, gleich wie viel Zeit
  zwischen zwei Übernahmen liegt. Ohne Liste gilt Punkt 5 wie bisher. Eine
  Liste und keine Uhrzeit, weil die Uhr des Browsers nicht mit der der
  Datenbank geht. Mitschicken muss es die Prüfseite; das ist Nicos Teil.

## Offene Punkte

- Lesen zwei gleichzeitige Verträge dieselbe Straße und Hausnummer, aber nur
  einer eine Postleitzahl, sind es zwei Anschriften, und es entstehen zwei
  Häuser. Nicht gemessen, wie oft das vorkommt.
- Die Reihe in der Oberfläche (Lösungsvorschlag 3 in #1320: alle Übernahmen
  einer Seite nacheinander) ist nicht gebaut; sie gehört Nico.
- Ob Lasse die Punkte 3, 5 und 6 so will: von Claude getroffen, zur
  Bestätigung durch Lasse.
- 2026-10-28: Mit Abstand übernommen (die zweite Anfrage beginnt, wenn das
  erste Haus schon steht) gilt das Haus als vorher vorhanden, und es kommt die
  Rückfrage. Die Reihe in der Oberfläche machte daraus den Regelfall. Ob der
  Stand der Seite statt des Beginns der Anfrage zählen soll: Issue #1395.
- [x] 2026-10-30: Erledigt. Lasse hat am 2026-10-29 Weg 1 aus #1395 gewählt:
  es zählt, was die Prüfseite kannte (siehe Folgen). Die Reihe in der
  Oberfläche macht damit keine Rückfrage mehr zum Regelfall, sobald die Seite
  die Liste schickt.
