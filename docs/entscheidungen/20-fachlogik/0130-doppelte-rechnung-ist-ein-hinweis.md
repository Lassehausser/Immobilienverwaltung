---
id: 0130
titel: Eine doppelt erfasste Rechnung ist ein Hinweis und keine Sperre
status: entschieden
datum: 2026-09-19
bereich: fachlogik
betrifft:
  - lib/doppelerfassung.ts
  - lib/vertrag.ts
  - lib/server/bestaetigen.ts
grundlage: []
verwandt: [0052, 0090, 0115]
ersetzt:
geprueft: entfaellt
---

## Kontext

Wird dieselbe Rechnung zweimal erfasst — als zwei Belege, oder weil ein
mehrseitiges Blatt falsch getrennt wurde —, fließt sie zweimal in die
Abrechnung, und nichts schlägt an. Issue #137, gefunden im Testdurchlauf vom
2026-09-18.

Drei Stellen, am Code nachgesehen:

- Die Summenprobe beim Bestätigen fragt nur, ob die Positionen den
  Rechnungsbetrag **übersteigen**. Eine Positionssumme, die kleiner ist, geht
  wortlos durch — und genau so sieht eine halbe Rechnung aus.
- Die Rechnungsnummer wird gespeichert und **nie gesucht**. Das Feldverzeichnis
  sagt selbst, sie mache Doppelbuchungen „auffindbar" — auffindbar, nicht
  verhindert.
- Die Abrechnung summiert die Kostenpositionen des Zeitraums; der Beleg ist
  eine mitgeführte Spalte, kein Kriterium. Zwei Blätter derselben Rechnung
  ergeben zwei Zeilen mit identischer Bezeichnung, unauffällig nebeneinander.

**Der gefährliche Fall ist nicht „derselbe Betrag zweimal".** Der fiele beim
Durchsehen vielleicht auf. Gefährlich ist: Blatt 1 trägt eine Zwischensumme,
Blatt 2 die Endsumme **einschließlich** dieser Zwischensumme. Der überlappende
Teil zählt doppelt, die Beträge sind verschieden, und keine einzige Zahl sieht
auffällig aus.

Es ist der einzige offene Punkt aus jenem Testdurchlauf, der die **fertige
Abrechnung** trifft und nicht die Bedienung.

## Entscheidung

**Erstens: ein Hinweis, keine Sperre.** Entscheidung des Projektinhabers vom
2026-09-19. Der Beleg wird bestätigt; die Software sagt daneben, welcher
vorhandene Beleg wie derselbe aussieht.

**Zweitens: beim Bestätigen.** Dort hat der Vermieter die Rechnung vor sich und
erkennt sofort, ob er sie schon einmal erfasst hat. Nicht vor der Freigabe der
Abrechnung — dort müsste er in einer langen Liste zwei gleich aussehende Zeilen
wiederfinden.

**Drittens: zwei Regeln, in `lib/doppelerfassung.ts`, rein und getrennt
geprüft.**

- **Dieselbe Rechnungsnummer** beim selben Haus. Sie genügt **allein**, auch
  bei verschiedenem Betrag — die falsch getrennte mehrseitige Rechnung trägt
  auf beiden Blättern dieselbe Nummer und verschiedene Summen. Verglichen wird
  der Kern der Nummer: Großbuchstaben, alles weg außer Buchstaben und Ziffern,
  damit „RE-2024/0815" und „RE 2024 0815" dieselbe Nummer sind. Genau diese
  Streuung erzeugt die Texterkennung.
- **Ohne brauchbare Nummer** auf mindestens einer Seite: Lieferant, Betrag und
  Rechnungsdatum müssen **alle drei** stimmen und alle drei dastehen.

Haben beide Seiten eine brauchbare Nummer und sind sie verschieden, schweigen
beide Regeln: es ist nicht dieselbe Rechnung.

**Viertens: nur Belege desselben Hauses.** Eine Handwerkerrechnung über zwei
Häuser wird zu Recht zweimal erfasst, einmal je Haus. Die Einschränkung steht
nicht in der Regel, sondern bei dem, der den Bestand holt.

**Fünftens: kein deutscher Satz.** Das Ergebnis ist eine Liste von Befunden mit
Kennung, Grund und den Angaben des **anderen** Belegs. Der Text steht in
`app/texte/`, wie bei `Serverhindernis`.

**Sechstens: der Hinweis darf die Bestätigung nicht gefährden.** Er wird zuletzt
geholt, und fällt die Abfrage aus, kommt eine leere Liste zurück. Der Beleg ist
zu diesem Zeitpunkt geschrieben; eine Absage wäre schlimmer als ein fehlender
Hinweis.

## Begründung

Eine Sperre hielte den Sonderfall auf, den es wirklich gibt: dieselbe Nummer
bei zwei Lieferanten, eine verlesene Nummer, eine zweimal gestellte Rechnung.
Und die Nummer, an der die stärkere Regel hängt, stammt selbst vom Blatt — sie
kann falsch gelesen sein. Eine Sperre auf eine verlesene Nummer hält eine
richtige Erfassung auf, und der Vermieter kommt nicht daran vorbei.

Die erste Regel verlangt bewusst **nicht** zusätzlich denselben Betrag. Das ist
die eine Stelle, an der diese Entscheidung sich vom naheliegenden Entwurf
unterscheidet: „gleiche Nummer **und** gleicher Betrag" fände die zwei
versehentlich doppelt erfassten Blätter und verfehlte genau den Fall, um den es
geht.

Die zweite Regel verlangt umgekehrt alle drei Angaben, und dass alle drei
dastehen. Zwei Belege ohne Lieferant und ohne Datum wären sonst allein durch
denselben Betrag verdächtig, und gleiche Beträge sind häufig.

Der Ort folgt daraus, wo der Vermieter etwas damit anfangen kann. Beim
Bestätigen liegt das Blatt vor ihm. Vor der Freigabe wäre es ein Befund unter
vielen, spät und ohne Bezug zu dem, was er gerade tut.

## Verworfene Alternativen

**Eine Sperre.** Ausdrücklich entschieden am 2026-09-19. Siehe oben.

**Die Summenprobe in beide Richtungen** — Stufe 1 des Lösungsvorschlags im
Issue. Sie ist die billigste und fängt den Fall nicht: sie meldet eine
Positionssumme unter dem Rechnungsbetrag, und das ist der **Normalfall** bei
jeder Rechnung mit nicht umlagefähigen Teilen, etwa Mahnkosten oder einem
Skontoabzug. Ein Hinweis, der bei jeder zweiten Rechnung kommt, wird nach zwei
Wochen weggeklickt — dasselbe Argument, mit dem ADR 0059 die allgemeine
Freigabepflicht abgeschafft hat.

**Eine Probe vor der Freigabe der Abrechnung** — Stufe 3. Fängt jeden Weg, auf
dem die Doppelung entstanden ist, auch das falsche Trennen. Kommt aber spät und
ohne Bezug zur gerade erfassten Rechnung. Bleibt als offener Punkt.

**Beides.** Vollständig und doppelt: derselbe Befund zweimal, und der zweite
wird weggeklickt, weil der erste ihn schon genannt hat.

**Den Hinweis als deutschen Satz vom Server schicken.** Kürzer und falsch am
Platz: die Oberfläche kann einen strukturierten Befund verlinken, einen Satz
nicht. `Serverhindernis` macht es seit jeher andersherum.

**Rechtsformen aus dem Lieferantennamen schneiden.** „Meier GmbH" und
„Meier KG" wären damit derselbe Lieferant. Sie können zwei Firmen sein.

## Folgen

- **2026-09-19** `BelegBestaetigt` führt `doppelverdacht`. Die Liste ist im
  Normalfall leer.
- **2026-09-19** Neu: `lib/doppelerfassung.ts`, rein, mit achtzehn Fällen in
  `tests/doppelerfassung.test.ts`.
- **2026-09-19** Sechs Fälle in `tests/bestaetigen.test.ts` prüfen die
  Verdrahtung gegen die Datenbank, darunter: der Hinweis hält nichts auf, und
  ein fremder Beleg taucht nicht auf.
- **2026-09-19** Beim ersten Lauf meldeten vier dieser Fälle einen Treffer zu
  viel. Der Code hatte recht: die übrigen Fälle derselben Testdatei bestätigen
  ebenfalls Belege, alle am selben Haus und alle mit derselben
  Rechnungsnummer. Die Fälle tragen jetzt eigene Nummern.
- **2026-09-19** Die Oberfläche zeigt den Hinweis nicht. Bis dahin ist er da
  und unsichtbar. Eigenes Issue.
- **2026-09-30** Überholt, was die Zeile darüber sagt: die Oberfläche zeigt den
  Hinweis beim Bestätigen (#191), und die Probe vor der Freigabe aus dem
  zweiten offenen Punkt ist gebaut (`doppelteKostenpositionen`, #285).
- **2026-09-30** Dazu kommt eine dritte Probe nach demselben Muster, Hinweis
  und keine Sperre: **dieselbe Datei zweimal** (Issue #436), erkannt an den
  Bytes (`beleg.datei_sha256`, Migration 0065). `BelegAngenommen`, die Liste,
  der Vertragsvorschlag und der Vorschlag zur alten Abrechnung tragen
  `dieselbe_datei` mit einem `grund`; die Regel ist `fruehereDateien` in
  `lib/doppelerfassung.ts`. Zwei Fälle:
  - `hochgeladen`: dieselbe Datei liegt schon **im selben Objekt**, oder eines
    der beiden Dokumente hat noch kein Objekt. Nur das spätere trägt den
    Hinweis.
  - `uebernommen`: dieselbe Datei liegt in einem **anderen** Objekt und ist
    dort schon bestätigt oder übernommen. Das Dokument, das noch zu prüfen
    ist, trägt die Warnung während der Prüfung; übernehmen darf der Vermieter
    trotzdem.

  „Viertens“ gilt unverändert: zwischen zwei Objekten, solange keines
  übernommen ist, gibt es keinen Hinweis — eine Rechnung, die mit Absicht je
  Haus einmal hochgeladen wurde, ist kein Doppel. Entschieden von Lasse am
  2026-09-30: „einverstanden, aber sobald die erste übernommen ist und die
  zweite geprüft wird, kommt die Warnung: Diese Rechnung wurde schon bei Haus
  XY übernommen. Übernehmen Sie sie nur hier, wenn sie für beide Immobilien
  gilt.“ Den Satz schreibt die Oberfläche (Fünftens).

- **2026-10-14** Den Hinweis `hochgeladen` und den Doppelverdacht trägt jetzt
  jedes Exemplar, das der Vermieter nicht bestätigt hat, nicht nur das
  spätere (ADR 0365, Issue #1037). Im Produkt heißt es „Duplikat“.

## Offene Punkte

- **2026-09-19** `NUMMER_MINDESTLAENGE` steht auf vier und ist **gesetzt, nicht
  gemessen**. Eine „7" käme in einem Bestand mehrfach vor, ohne dass etwas
  doppelt wäre; wo genau die Grenze liegt, sagt kein Bestand, weil es keinen
  gibt. Nachzusehen, sobald echte Belege vorliegen — dieselbe Messung, die
  `docs/fachwissen/belege-messstrecke.md` seit dem 2026-09-01 beschreibt und
  die nie gelaufen ist.
- **2026-09-19** Stufe 3 aus dem Issue bleibt offen: eine Probe vor der
  Freigabe, die zwei Positionen derselben Kostenart mit demselben Betrag im
  selben Zeitraum anzeigt. Sie fängt auch die Doppelung, die nicht über das
  Bestätigen kam.
- **2026-09-19** Der Hinweis nennt den anderen Beleg über seine Kennung. Ob die
  Oberfläche daraus einen Sprung zu jenem Beleg machen kann, ist nicht geprüft.
