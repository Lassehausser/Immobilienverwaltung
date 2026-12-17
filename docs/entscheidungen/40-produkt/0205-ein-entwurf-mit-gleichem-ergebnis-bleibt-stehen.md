---
id: 0205
titel: Ein Rechenstand wird als Entwurf festgehalten, bleibt bei gleichem Ergebnis stehen und wird in drei Schritten freigegeben
status: entschieden
datum: 2026-09-24
bereich: produkt
betrifft:
  - lib/server/schnappschuss.ts
  - lib/vertrag.ts
  - app/api/abrechnungen/
  - app/anbindung/http.ts
  - app/anbindung/typen.ts
grundlage: []
verwandt: [0002, 0007, 0047, 0066, 0111, 0191]
ersetzt: 0054
geprueft: entfaellt
---

## Kontext

ADR 0054 hat am 2026-09-05 festgelegt, wie ein Rechenstand festgehalten und
freigegeben wird. Einer ihrer Sätze lautet: „`halteFest` überschreibt einen
freigegebenen Stand nicht. Einen Entwurf schon." Die Begründung dazu: „Ein
Entwurf ist nichts, was jemand freigegeben hat; ihn zu schützen wäre
Umständlichkeit ohne Gewinn."

Das stimmte an dem Tag. Seitdem hängt zweierlei an einem Entwurf, das ein
Mensch getan hat:

- **Die Freigabe je Mietverhältnis.** Seit Migration 0020 und ADR 0066 trägt
  `abrechnung_position.freigegeben_am` den Haken „Geprüft und gelesen" je
  Ergebnis — an Positionen eines Standes, der noch `entwurf` ist. Erst wenn
  keines mehr offen ist, geht die Abrechnung nach `geprueft`.
- **Die Bestätigung der Einnahmen.** Seit Migration 0030 an der Zeile in
  `abrechnung` selbst (`einnahmen_bestaetigt_am`, `einnahmen_bestaetigt_soll_cent`).

`halteFest` löscht den vorhandenen Entwurf desselben Zeitraums und legt einen
neuen an (`lib/server/schnappschuss.ts`). Die Positionen hängen mit
`on delete cascade` an der Abrechnung (Migration 0001), und mit ihnen gehen die
Haken; die Einnahmenbestätigung geht mit der Zeile.

Die Oberfläche hält oft fest. `abrechnungRechnen` in `app/anbindung/http.ts`
rechnet und hält danach fest, und es läuft nach jedem Haken
(`abrechnungMietverhaeltnisFreigeben`) sowie beim Öffnen der Schritte
„Bestätigen" und „Abschluss". Issue #382, Befund von Lasse vom 2026-09-24, am
Code nachgesehen: im Serverweg bleibt kein Haken stehen, der Abschluss meldet
jedes Ergebnis als nicht freigegeben, und eine bestätigte Einnahme hält nur bis
zum nächsten Seitenwechsel. Der Pflichtschritt aus Regel 8 lässt sich dort
nicht abschließen.

ADR 0066 nennt den Wegfall der Freigaben beim Neurechnen unter Folgen als
gewollt: „Wer neu rechnet, bekommt einen neuen Entwurf, und die Freigaben
fallen dabei weg." Gemeint war ein Neurechnen, weil sich etwas geändert hat —
nicht eines, das jeder Seitenwechsel auslöst.

Diese Entscheidung ändert eine von fünf Festlegungen aus ADR 0054. Weil eine
ADR entweder gilt oder ersetzt ist (ADR 0097), führt sie die vier
unveränderten mit.

## Entscheidung

Ein Rechenstand wird als **Schnappschuss** festgehalten: das Ergebnis, wie es
zum Zeitpunkt des Rechnens war, mitsamt der Fassung des Rechenkerns in
`engine_version`. Unverändert aus ADR 0054.

Er entsteht **immer als Entwurf**. Nie als freigegeben. Unverändert.

Die Freigabe geht in einer Richtung und ohne Sprung:
`entwurf -> geprueft -> versendet`, und aus jedem Zustand nach `ersetzt`.
Unverändert.

**Ab `geprueft` ist der Inhalt unveränderlich**, durchgesetzt von einem
Auslöser in der Datenbank und nicht von der Anwendung. Unverändert.

**Neu:** `halteFest` überschreibt einen freigegebenen Stand nicht. Einen
Entwurf ersetzt es **nur, wenn sich das Ergebnis geändert hat.**

- Gleich heißt: dasselbe `ergebnis_snapshot` und dieselbe `engine_version`.
  Verglichen wird der Inhalt, nicht die Schreibweise — die Reihenfolge der
  Schlüssel eines JSON-Objekts zählt nicht.
- Bei gleichem Ergebnis bleibt der vorhandene Entwurf stehen, samt seinen
  Positionen, deren Haken und seiner Einnahmenbestätigung. `halteFest` gibt
  seine Kennung zurück.
- Bei verschiedenem Ergebnis wird ersetzt wie bisher, und die Haken fallen
  weg. Geprüft wurde ein Ergebnis, das nicht mehr gilt.

**Die Antwort des Festhaltens nennt die Freigaben.** `Festgehalten` trägt die
Mietverhältnisse, deren Ergebnis freigegeben ist, und die Anbindung reicht sie
an die Seiten durch.

## Begründung

**Die Freigabe gilt einem Ergebnis, nicht einem Datensatz.** Ist das Ergebnis
gleich, hat der Vermieter genau das geprüft, was jetzt dasteht. Ihn noch
einmal prüfen zu lassen, wäre die Bestätigungsabfrage, die ADR 0002
ausschließt: ein Klick ohne neuen Inhalt. Ist es verschieden, hat er es nicht
geprüft, und ein stehengebliebener Haken wäre eine falsche Aussage neben
Zahlen, die niemand angesehen hat.

**An der Stelle, an der der Verlust entsteht.** Der Vergleich in `halteFest`
deckt alle drei Auslöser — den Haken, das Öffnen von „Bestätigen", das Öffnen
von „Abschluss" — und jeden künftigen, ohne dass eine Seite davon wissen muss.
Die Seiten dürfen weiter so oft festhalten, wie sie wollen.

**Der Satz aus ADR 0054 war richtig und ist es nicht mehr.** Ein Entwurf trug
damals nichts, was jemand getan hatte. Heute trägt er zwei Handlungen des
Vermieters. Die Umständlichkeit, vor der ADR 0054 warnt, entsteht hier nicht:
ein Entwurf mit anderem Ergebnis wird weiter ohne Rückfrage ersetzt.

Die übrigen vier Festlegungen tragen dieselbe Begründung wie in ADR 0054.

## Verworfene Alternativen

**Nach dem Haken den festgehaltenen Stand lesen statt neu festhalten**
(Weg 1 in Issue #382). Behebt den Haken, nicht das Öffnen der Seiten. Lesen
auch die Seiten nur, bleibt offen, wann neu festgehalten wird — nach einer
Änderung im Schritt Kosten stünden Haken neben Zahlen, die niemand geprüft hat.
Das hieße, den Freigabeweg neu zu entwerfen.

**Je Mietverhältnis vergleichen und nur die Haken geänderter Ergebnisse
fallen lassen.** Genauer, aber ein Eingriff in den Freigabeweg, der mit dem
erzeugten Brief ohnehin neu gedacht wird. Als offener Punkt vermerkt.

**Den Entwurf nie ersetzen, sondern fortschreiben.** Hieße, Positionen
einzeln zu aktualisieren und die Frage „welche Haken gelten noch" an jeder
Zeile neu zu beantworten. Ein Schnappschuss ist gerade das Gegenteil davon.

**Den Vergleich über einen Hash in einer neuen Spalte.** Bräuchte eine
Migration für etwas, das der Vergleich der vorhandenen Spalte ebenso leistet.

## Folgen

2026-09-24: ADR 0054 steht auf `ersetzt`. ADR 0066 trägt eine Folgen-Zeile:
die Freigaben fallen beim Neurechnen nur noch weg, wenn sich das Ergebnis
geändert hat.

2026-09-24: **Gebaut** (Issue #382). `halteFest` in
`lib/server/schnappschuss.ts` liest `ergebnis_snapshot` und `engine_version`
des vorhandenen Entwurfs und behält ihn, wenn beide gleich sind
(`gleicherInhalt`, ohne Abhängigkeit, unabhängig von der Schlüsselreihenfolge).
Sonst ersetzt es ihn und prüft dabei den Fehler des Löschens, den es vorher
nicht ansah. `Festgehalten` in `lib/vertrag.ts` trägt `freigegeben` und
`beibehalten`; `gibFrei` und `gibErgebnisFrei` füllen beide ebenfalls. Der
Protokolleintrag `abrechnung.festgehalten` nennt `beibehalten`.
`abrechnungRechnen` in `app/anbindung/http.ts` reicht `freigegeben` aus der
Antwort des Festhaltens an die Seiten durch. Getestet in
`tests/schnappschuss.test.ts`: die beiden Fälle aus dem Issue umgekehrt, der
Gegenfall mit geändertem Ergebnis und `gleicherInhalt` ohne Datenbank.

2026-09-30: ADR 0231 baut darauf auf, ohne den Kern zu ändern: ein Entwurf mit
gleichem Ergebnis bleibt samt Haken stehen. Das Öffnen von „Bestätigen“ und
„Abschluss“ hält aber nicht mehr fest; festgehalten wird mit der ersten
Handlung, und nur, wenn deren Fingerabdruck zum neu gerechneten Ergebnis passt.
Der Satz, die Seiten dürften so oft festhalten, wie sie wollen, gilt nur noch
für den Übergang, bis die Anbindung umgestellt ist. Der Protokolleintrag
`abrechnung.festgehalten` entsteht nur noch, wenn ein neuer Entwurf geschrieben
wurde, und nennt `beibehalten` deshalb nicht mehr.

## Offene Punkte

2026-09-24: **Je Mietverhältnis statt je Stand.** Ändert sich das Ergebnis
eines einzigen Mieters, fallen alle Haken weg, auch die der übrigen. Ob der
Vergleich feiner werden soll, gehört zum Entwurf des Freigabewegs am erzeugten
Brief.

2026-09-24: **Die Einnahmenbestätigung bei geändertem Ergebnis.** Sie fällt mit
dem Entwurf weg, auch wenn sich das Soll der Einnahmen nicht geändert hat.
`einnahmen_bestaetigt_soll_cent` hielte die Probe dafür bereit; ob sie
übertragen wird, ist nicht entschieden.

2026-09-24: Aus ADR 0054 übernommen und dort weiter offen: der
Eindeutigkeitsschlüssel, der je Zeitraum nur ein `ersetzt` zulässt; die
Heizkosten, die im Schnappschuss bei null stehen; das fehlende Dokument, das
`versendet` zu einer Behauptung macht; und dass der Freigabeschritt keine
Vorbedingung außer dem Zustand hat.
