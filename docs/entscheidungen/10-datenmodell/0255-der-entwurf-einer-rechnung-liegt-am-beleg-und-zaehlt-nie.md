---
id: 0255
titel: Der Entwurf einer Rechnung liegt auf dem Server am Beleg und zählt nie
status: entschieden
datum: 2026-10-02
bereich: datenmodell
betrifft:
  - supabase/migrations/0079_entwurf_am_beleg.sql
  - lib/belegentwurf.ts
  - lib/server/belegentwurf.ts
  - app/api/belege/[id]/entwurf/route.ts
  - lib/server/belege.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - tests/belegentwurf.test.ts
  - tests/isolation.test.ts
grundlage: []
verwandt: [0021, 0045, 0052, 0088, 0097, 0104, 0186, 0192]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf des Belegwegs am 2026-10-02 (Issue #580) hat Lasse eine Rechnung
ohne den Haken „Geprüft“ gespeichert. Über dem Knopf stand: „Sie können
trotzdem speichern; in die Abrechnung geht die Rechnung erst, wenn nichts
mehr offen ist.“ Gespeichert wurde nichts. Ohne Haken schickt die Seite nur
„Bestätigung zurücknehmen“; Positionen, Verteilerschlüssel, Objekt,
Zahlungsdatum und Notiz gehen nicht an den Server. Beim erneuten Öffnen ist
die Position leer.

Ein Entwurf existiert bisher nur in der Einrichtung, im Browser
(`app/entwurf.ts`, ADR 0104 und 0186). Dort ist der Browser begründet: ein
Formular, das Minuten lebt, und ein Server, der Unvollständiges nicht annimmt.
Für Rechnungen trägt das nicht. Mit dem Sammel-Prüfbildschirm (#579) wird ein
Stapel über Tage und an verschiedenen Geräten abgearbeitet, und die
Rechnungsliste soll „angefangen“ zeigen.

Lasse hat am 2026-10-02 entschieden, wörtlich: „ja aber sag mir wenn im
browser die für dne nutzer flüssigere und skalierbarere Lösung ist ich will
alles einmal richtig bauen.“, danach „7 Server ja“. Die Migration hat er mit
„4 ja“ erlaubt.

## Entscheidung

**Wer eine Rechnung ohne den Haken „Geprüft“ speichert, legt den Stand des
Formulars als Entwurf auf dem Server ab, in der Spalte `beleg.entwurf`. Ein
Entwurf zählt nie: keine Abrechnung, keine Finanzen und keine Prüfung lesen
ihn. Zahlen macht weiterhin nur die Bestätigung.**

Im Einzelnen:

1. **Am Beleg, je Beleg einer.** Zwei Spalten an `beleg`: `entwurf` (jsonb)
   und `entwurf_geaendert_am`. Ein neues Speichern ersetzt den vorigen ganz.
2. **Nur am Kopf und nur ungeprüft.** An einer angehängten Datei weist der
   Server ab (`zustand_unmoeglich`), an einem bestätigten Beleg ebenso
   (`bereits_bestaetigt`). Wer an einem bestätigten Beleg weiterarbeiten
   will, nimmt erst die Bestätigung zurück (ADR 0021). Der Entwurf tut das
   nicht nebenbei.
3. **Nur die Form wird geprüft, nicht die Vollständigkeit.** Ein Entwurf ist
   per Konstruktion unvollständig. Geprüft werden Typen, Cent als ganze Zahl,
   ein Datum als JJJJ-MM-TT, das es gibt, bekannte Verteilerschlüssel, Texte
   ohne Zeichen, die die Datenbank nicht ablegt,
   Kennungen als uuid, keine unbekannten Felder, höchstens 200 Positionen
   und 64 KiB (`lib/belegentwurf.ts`). Abgewiesen wird mit allen Mängeln auf
   einmal (`rumpf_ungueltig`).
4. **Dieselben Felder wie die Bestätigung**, dazu die Notiz, und jedes darf
   leer sein (`Belegentwurf` in `lib/vertrag.ts`). Eine leere Wahl
   (Kostenart, Schlüssel, Einheit, Objekt, Datum) kommt als `null` zurück.
   Bekommt die Bestätigung ein Feld, schlägt die Zusage
   `EntwurfWieBestaetigung` an, bis der Entwurf es auch trägt.
5. **Er verschwindet bei der Bestätigung**, gleich auf welchem Weg der Beleg
   auf geprüft geht. Ein Auslöser leert ihn im selben Schreiben; eine
   Bedingung weist jeden Entwurf an einem bestätigten Beleg ab. Beim
   Entfernen geht er mit der Zeile.
6. **Die Rechnungsliste nennt je Beleg `entwurf_geaendert_am`**, nie den
   Inhalt. Den holt die Rechnungsseite einzeln über
   `GET /api/belege/[id]/entwurf`. Gespeichert wird mit `PUT`, verworfen mit
   `DELETE` an derselben Adresse.

## Begründung

**Server und nicht Browser.** Auf Lasses Frage nach dem flüssigeren und
skalierbareren Weg: Der Browser speichert ohne Netz und damit etwas
schneller. Gespeichert wird aber auf Knopfdruck und nicht bei jedem
Tastendruck, und eine Anfrage je Speichern merkt niemand. Was der Browser
nicht kann, ist der Kern des Falls: der Entwurf auf einem zweiten Gerät, und
„angefangen“ in einer Liste, die vom Server kommt. Skalieren muss hier nichts
Großes: ein Entwurf ist auf 64 KiB begrenzt und liegt in einer Zeile, die
es ohnehin gibt. Für die Rechnung ist der Server die richtige Wahl, für die
Einrichtung bleibt es der Browser.

**Eine Spalte und keine eigene Tabelle.** Es gibt je Beleg höchstens einen
Entwurf, und er lebt und stirbt mit ihm. Als Spalte:

- geht er beim Entfernen des Belegs ohne Weiteres mit,
- gilt die Zugriffsregel `beleg_eigene` (Migration 0059) für ihn, wie für
  `bestaetigte_art` (0066) und `zurueckgeholt_am` (0069),
- ist „kein Entwurf neben einer Bestätigung“ eine Bedingung an derselben
  Zeile, und der Auslöser leert ihn im selben Schreiben, in dem der Beleg
  auf geprüft geht. Mit zwei Tabellen wären das zwei Schreibvorgänge, und
  dazwischen gäbe es beides.

**Der Auslöser statt sechs Stellen im Code.** `vom_nutzer_geprueft` wird an
sechs Stellen gesetzt: beim Bestätigen einer Rechnung, beim Übernehmen eines
Mietvertrags (zweimal), einer Anpassung und einer eigenen Abrechnung
(zweimal). Ein Beleg kann einen Entwurf haben und danach als etwas anderes
übernommen werden, wenn seine Art bestätigt wird. Eine Regel, die jede dieser
Stellen kennen muss, ist an der nächsten falsch.

**Nur die Form**, weil die Mängel der Bestätigung gerade das sind, was beim
Entwurf noch fehlt. Ohne Formprüfung wäre die Spalte ein Ablageplatz für
beliebiges JSON. Was dort steht, kommt beim nächsten Öffnen in das Formular
zurück und muss deshalb dieselbe Form haben, die das Formular kennt.

**Abweisen statt zurücknehmen** am bestätigten Beleg, weil ein Speichern, das
Kostenzeilen löscht, mehr tut, als sein Name sagt. Zurücknehmen hat eine
eigene Sperre (eine freigegebene Abrechnung hält es auf) und einen eigenen
Vermerk.

## Verworfene Alternativen

**Im Browser, wie in der Einrichtung.** Von Lasse am 2026-10-02 verworfen.
Kein zweites Gerät, keine Anzeige „angefangen“ in der Liste.

**Eine eigene Tabelle `beleg_entwurf`.** Gleich gut abgegrenzt, aber mit
eigener Zugriffsregel, eigener Prüfung des Elternschlüssels, eigenem Index und
zwei Schreibvorgängen beim Bestätigen. Sie hätte nur dann einen Vorteil, wenn
es mehrere Entwürfe je Beleg oder Entwürfe ohne Beleg gäbe. Beides ist nicht
vorgesehen.

**Die Positionen als Kostenzeilen mit einem Merkmal „Entwurf“.** Dann müsste
jeder Leser von `kostenposition` das Merkmal kennen, und einer, der es
vergisst, rechnet mit einem Entwurf. Genau das verbietet ADR 0052.
Ausserdem sind `kostenart_id`, `umlageschluessel` und der Leistungszeitraum
dort `not null`, und ein Entwurf hat sie gerade nicht.

**Die Kopfwerte (Lieferant, Betrag, Datum) beim Entwurf schon in die Spalten
des Belegs schreiben.** Dann änderte ein Entwurf, was die Liste, die Namen und
die Doppelprüfung lesen, und ein verworfener Entwurf ließe sie verändert
zurück. Der Entwurf berührt keine andere Spalte.

**Beim Speichern eines Entwurfs die Bestätigung selbst zurücknehmen.** Spart
der Oberfläche einen Aufruf, lässt aber ein Speichern Kostenzeilen löschen.
Siehe Begründung.

## Folgen

- Migration 0079: zwei Spalten, vier Bedingungen, ein Auslöser
  (`intern.beleg_entwurf_endet`). Keine neue Tabelle, keine neue
  Zugriffsregel. Die Fälle für die Spalte stehen trotzdem in
  `tests/isolation.test.ts`: B sieht und schreibt keinen Entwurf von A, die
  Bestätigung räumt ihn weg, daneben nimmt die Datenbank keinen an.
- `GET`, `PUT` und `DELETE` unter `/api/belege/[id]/entwurf`, im Vertrag als
  `belegEntwurfLesen`, `belegEntwurfSpeichern` und `belegEntwurfVerwerfen`.
  Antwort `BelegentwurfStand`, Abweisung `EntwurfAbgewiesen`.
- `Beleg.entwurf_geaendert_am` in der Rechnungsliste.
- Zwei Vermerke im Protokoll, `beleg.entwurf_gespeichert` und
  `beleg.entwurf_verworfen`, ohne Inhalt.
- `tests/belegentwurf.test.ts` hält fest, dass außer
  `lib/server/belegentwurf.ts` kein Leser unter `lib/` und `app/api/` die
  Spalte `entwurf` auswählt.
- Für die Oberfläche: „Speichern“ ohne Haken schickt `PUT …/entwurf`. Ist der
  Beleg bestätigt, prüft der Server trotzdem zuerst die Form: 422 heißt, der
  Entwurf würde nicht angenommen, und es wird nichts zurückgenommen; erst ein
  409 `bereits_bestaetigt` führt zu `DELETE …/bestaetigen` und einem zweiten
  `PUT …/entwurf`. So löscht ein Entwurf, den der Server ablehnt, nie die
  Kostenzeilen. Es bleibt der Abriss der Verbindung zwischen beiden
  Aufrufen. Beim
  Öffnen füllt der Entwurf das Formular, wenn einer vorliegt, sonst das
  Gespeicherte wie bisher. Der Satz „Sie können trotzdem speichern“ wird
  damit wahr. Das baut, wem die Seite gehört.
- Entscheidung und Code stehen in derselben Einreichung, als Ausnahme von
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen
  Code“), die Lasse am 2026-10-02 für diese Runde festgelegt hat.

## Offene Punkte

- **Zwei Geräte zugleich.** Wer zuletzt speichert, gewinnt. Eine Warnung,
  dass auf einem anderen Gerät inzwischen gespeichert wurde, gibt es nicht.
  `geaendert_am` wäre die Grundlage dafür.
- **Ein Entwurf verfällt nicht**, anders als der der Einrichtung (ADR 0186).
  Er lebt, bis bestätigt, verworfen oder der Beleg entfernt wird. Ob alte
  Entwürfe nach einer Frist verschwinden sollen, ist nicht entschieden.
- **Die Antwort auf eine Rückfrage zur Kostenart** (`klaerung_antwort`)
  steht nicht im Entwurf, wie sie auch an keiner bestätigten Position steht
  (ADR 0015, 0021). Ist der Schlüssel gewählt, folgt sie daraus. Ist er es
  nicht, fragt die Seite beim Wiederöffnen noch einmal.
  2026-10-07: Serverhälfte mit ADR 0317 (Issue #790). Die Antwort hat eine
  Spalte an der Kostenposition und steht als Feld `klaerung_antwort` auch in
  jeder Position des Entwurfs; ein Entwurf, der vor dem Feld gespeichert wurde,
  bleibt lesbar und bringt sie leer zurück. Offen bleibt die Seite: sie
  schickt das Feld im Entwurf noch nicht mit und liest es beim Wiederöffnen
  nicht (`alsEntwurf`, `positionAusEntwurf` in `components/rechnungsmaske.tsx`),
  bis dahin fragt sie weiter noch einmal. Abhaken, wenn das auf `main` ist.
- **Nur die Rechnungsseite.** Die Prüfbildschirme für Mietverträge,
  Anpassungen und die eigene Abrechnung haben andere Felder und keinen
  Entwurf.
- **Ein Kopf mit Entwurf, der an ein anderes Dokument angehängt wird**,
  behält den Entwurf, unsichtbar, bis er wieder abgespalten wird.
- **Ändert sich die Form**, etwa weil es einen Verteilerschlüssel nicht mehr
  gibt, liefert der Server einen gespeicherten Entwurf, der nicht mehr passt,
  nicht aus und sagt es (`unlesbar`). Eine Umwandlung alter Entwürfe gibt es
  nicht.
