---
id: 0009
titel: Erzeugte Dateien, die verglichen werden, enthalten nichts Nichtreproduzierbares
status: entschieden
datum: 2026-08-07
bereich: betrieb
betrifft:
  - scripts/karte.mjs
  - .github/workflows/pruefe.yml
grundlage: []
verwandt: []
ersetzt:
geprueft: entfaellt
---

## Kontext

`docs/entscheidungen/KARTE.md` wird von `scripts/karte.mjs` erzeugt. Die CI
prüft die Aktualität, indem sie die Datei neu erzeugt und gegen die committete
Fassung vergleicht. Weicht sie ab, ist die Karte veraltet.

Die erste Fassung des Skripts schrieb das jeweils aktuelle Datum in den Kopf
der Datei. Damit unterschied sich die neu erzeugte Fassung an jedem neuen
Kalendertag von der committeten, unabhängig davon, ob sich an den ADRs etwas
geändert hatte. Der Prüfschritt wäre dauerhaft rot gewesen.

Eine zweite Fassung führte pro ADR das Änderungsdatum aus `git log`. Auch das
ist nicht reproduzierbar: wird eine ADR bearbeitet und die Karte vor dem
Commit erzeugt, liefert `git log` das Datum des vorherigen Commits, im CI nach
dem Commit das neue.

## Entscheidung

Eine erzeugte Datei, deren Inhalt maschinell verglichen wird, enthält
ausschließlich Werte, die sich aus ihren Quelldateien ergeben. Keine
Zeitstempel, keine Zufallswerte, keine Umgebungsvariablen, keine aus Git
abgeleiteten Zeitangaben.

Ein Generator muss zweimal hintereinander am unveränderten Stand dieselbe Datei
erzeugen. Dieser Test gehört zur Abnahme jedes Generators.

## Begründung

Ohne Determinismus ist der Vergleich kein Prüfsignal, sondern Rauschen. Ein
Prüfschritt, der ohne Anlass rot wird, wird binnen Tagen ignoriert, und damit
ist auch die echte Abweichung nicht mehr sichtbar.

## Verworfene Alternativen

**Die Karte im CI automatisch neu erzeugen und zurückcommitten.** Verwandelt
das Prüfsignal in eine stille Reparatur. Danach ist nicht mehr erkennbar, wenn
die Karte von den ADRs abweicht, und genau das sollte die Prüfung leisten.

**Zeitzeilen beim Vergleich ausklammern.** Verschiebt das Problem in eine
Filterregel, die bei der nächsten Formatänderung bricht.

**Auf den Prüfschritt verzichten und die Datumsspalte behalten.** Von beiden ist
die Prüfung wertvoller. Wann sich eine ADR geändert hat, beantwortet die
Git-Historie der Datei genauer, in GitHub über History und Blame.

## Folgen

Aus `KARTE.md` sind der Zeitstempel im Kopf und der Abschnitt "Zuletzt bewegt"
entfernt. Die Spalte zeigt statt eines Datums nur noch, ob eine ADR nach
ihrem Entscheidungsdatum fortgeschrieben wurde. Dieser Vergleich ist stabil,
das Datum selbst nicht.

Wann etwas dazugekommen ist, steht weiterhin sichtbar in der Datei selbst:
Ergänzungen unter Folgen beginnen mit ihrem Datum.

## Offene Punkte

Weitere Generatoren gibt es noch nicht. Sobald einer dazukommt, gilt dieselbe
Regel, und der Doppellauf-Test gehört in seine Abnahme.

2026-08-24: **Ein Verstoß gegen diese Entscheidung ist eingetreten und
behoben.** `scripts/karte.mjs` leitete die Spalte „Fortgeschrieben" weiterhin
aus `git log` ab. Der Doppellauf-Test bestand trotzdem, weil er zweimal
denselben Git-Zustand sieht. Rot wurde es erst beim ersten Push: Wer eine ADR
ändert und die Karte **vor** dem Commit erzeugt, bekommt das alte
Änderungsdatum; nach dem Commit liefert Git ein anderes, die CI erzeugt neu und
der Aktualitätsvergleich schlägt fehl, ohne dass jemand etwas falsch gemacht
hat. Genau dieser Restfall war in `docs/STAND.md` als Beobachtung ohne
Fehlerstand vermerkt.

Die Spalte wird jetzt aus dem Dateiinhalt abgeleitet: eine Entscheidung gilt
als fortgeschrieben, wenn ihr Text eine Zeile enthält, die mit einem Datum
beginnt — genau die Form, die `docs/entscheidungen/README.md` für Ergänzungen
unter Folgen und Offene Punkte vorschreibt. `karte.mjs` ruft damit überhaupt
kein Git mehr auf.

Gegengeprüft: die neue Ableitung stimmt für alle 27 Entscheidungen mit dem
tatsächlichen Dateiinhalt überein. Die alte lag in beide Richtungen falsch.

**Lehre für künftige Generatoren:** Der Doppellauf-Test allein reicht nicht. Er
findet Zufall und Uhrzeit, aber nichts, das von außerhalb der Quelldateien
stammt und sich zwischen zwei Läufen ändern kann.
