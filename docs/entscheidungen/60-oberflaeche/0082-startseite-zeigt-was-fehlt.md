---
id: 0082
titel: Die Anwendung beginnt auf einer Startseite, die zeigt, was noch fehlt
status: ersetzt
datum: 2026-09-10
bereich: oberflaeche
betrifft:
  - app/page.tsx
  - app/(anwendung)/start/page.tsx
  - app/anbindung/index.ts
  - components/hauptnavigation.tsx
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0060, 0076]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach der Einrichtung führte die Weiche in `app/page.tsx` geradewegs auf
`/objekte`. Die Objektliste war damit die Startseite, ohne dass sie dafür
entworfen worden wäre: der Vermieter stand vor einer Liste seiner Häuser und
musste sich selbst zusammensuchen, was noch fehlt und wo er weitermacht.

ADR 0076 hat dieselbe Lücke beschrieben und mit dem geführten Rundgang
beantwortet. Der Rundgang erklärt die Bereiche aber **einmal**, beim ersten
Mal. Offen blieb die Frage, die sich bei **jedem** Aufruf stellt: was ist heute
zu tun.

Dazu kommt die Richtung des Produkts. Der Umfang ist heute die
Betriebskostenabrechnung; ADR 0002 nennt drei weitere Bereiche als spätere
Kandidaten. Sobald es mehr als einen gibt, braucht es einen Ort, an dem sie
zusammenlaufen. Ohne ihn wird der zuerst gebaute Bereich zur Startseite der
ganzen Software — genau das ist mit `/objekte` schon einmal passiert.

## Entscheidung

Die Anwendung beginnt auf `/start`. Die Seite zeigt in einer Liste, welche
Angaben für die erste Abrechnung noch fehlen, und hebt den nächsten offenen
Punkt hervor. Sie trägt den **ersten Punkt der Hauptnavigation**, mit dem
Tacho-Zeichen, das im Set schon für die Übersicht gezeichnet war.

## Begründung

**Sie zeigt Aufgaben, keine Kennzahlen.** Was auf der Seite steht, ist entweder
ein offener Punkt mit einem Weg dorthin oder der Rückweg in eine angefangene
Abrechnung. Kein Kachelband, keine Summen, keine Diagramme. Ein
selbstverwaltender Vermieter mit ein bis fünf Objekten weiß, wie viele Häuser er
hat; er weiß nicht, warum die Abrechnung noch nicht läuft.

**Jeder offene Punkt nennt seinen Grund und sein Ziel.** „Ohne Mietverhältnis:
1. OG. Die Abrechnung braucht je Wohnung, wer dort wann gewohnt hat." — Satz
und Verweis gehören zusammen. Ein Hinweis ohne Weg dorthin ist ein Vorwurf.

**Genau ein nächster Schritt.** Der Kasten oben trägt den einzigen primären
Knopf der Seite und nennt nur, welcher Punkt dran ist; die Begründung steht in
der Liste darunter. Zweimal derselbe Satz auf einem Bildschirm liest sich wie
ein Fehler.

**Keine Zahl zum zweiten Mal.** Der Zähler an „Belege" in der Navigation und die
Statusmarken auf den Objektkarten bleiben die Wahrheit. Die einzige eigene Zahl
der Seite ist der Fortschritt der Einrichtung. `ABLAUF.md` beschreibt an
`docs/STAND.md`, wohin doppelt geführte Zahlen führen.

**Freiwilliges zählt nicht mit.** Das Bankkonto steht in der Liste, aber nicht
im Fortschritt — sonst stünde die Einrichtung dauerhaft bei „5 von 6", weil
etwas fehlt, das niemand verlangt hat.

**Ein Punkt, der noch nicht beurteilbar ist, erscheint nicht.** Vorauszahlung
und Personenzahl hängen am Mietverhältnis. Solange eines fehlt, ist der Punkt
nicht offen, sondern unentscheidbar; ihn trotzdem zu zeigen wäre eine
Falschmeldung.

## Verworfene Alternativen

**Die Wortmarke als einziger Weg zurück.** Zuerst so gebaut: die Leiste führte
fünf Punkte, und ein sechster kostet eine Änderung am Designsystem. Am selben
Tag verworfen, Entscheidung des Projektinhabers — die anklickbare Wortmarke ist
ein Muster aus dem Netz und keines, das ein Vermieter sucht. Eine Seite, die den
Einstieg trägt und in der Leiste nicht vorkommt, ist verwirrend. Der Punkt ist
den Weg gegangen, den `components/hauptnavigation.tsx` vorschreibt: erst die
Entscheidung, dann das Designsystem, dann der Code.

Die Wortmarke ist damit wieder ein Schriftzug. Zwei Wege zum selben Ziel
übereinander wären nicht falsch, aber beide zugleich als „hier sind Sie" zu
markieren hieße, die aktive Stelle zweimal anzuzeigen.

**Die Objektliste um einen Kopfbereich erweitern.** Das hätte die Lücke
geschlossen, ohne eine Seite zu kosten — aber die Objektliste ist die Seite der
Objekte. Sobald ein zweiter Bereich dazukommt, gehörte sein Stand dort ebenso
wenig hin wie heute der Stand der Einrichtung.

**Den geführten Rundgang erweitern.** Er beantwortet die Frage nach dem *Was ist
das hier* und tut das gut. Die Frage nach dem *Was ist heute dran* stellt sich
bei jedem Aufruf und lässt sich nicht mit etwas beantworten, das sich nach einer
Unterbrechung bewusst nicht von allein zurückmeldet (ADR 0076).

**Die offenen Punkte vom Server holen.** `abrechnungPruefungLaden` liefert mit
`hindernisse` genau diese Liste, im Wortlaut des Kerns. Für den ersten Entwurf
verworfen, weil sie an einer Abrechnung hängt: ohne Objekt gibt es keine
Abrechnung und damit keine Hindernisse — ausgerechnet im leersten Zustand wäre
die Seite stumm. Bleibt als offener Punkt.

## Folgen

- `app/page.tsx` zeigt nach abgeschlossener Einrichtung auf `/start` statt auf
  `/objekte`.
- Die Hauptnavigation führt sechs Punkte statt fünf, „Start" zuerst. Das
  Designsystem nennt ihn an beiden Stellen, an denen es die Leiste beschreibt.
- Die Prüfungen auf Vollständigkeit stehen in
  `app/(anwendung)/start/page.tsx`. Es sind Prüfungen auf Vorhandensein, keine
  Rechnung — die Regel „die Oberfläche rechnet nie" bleibt unberührt.

## Offene Punkte

- 2026-09-11: Der Punkt „Ein Bankkonto" erscheint nur, wenn
  `bankverbindungenAuflisten` am Server hängt. In der Stellung „gemischt" tut
  er das nicht: der Mock gibt immer dieselben zwei erfundenen Konten zurück,
  und die Zeile stand damit bei jedem Vermieter auf „erledigt". Verbinden kann
  heute ohnehin niemand — ein Anbieter ist nicht angebunden. Entschieden wird
  das über `amServer()` in `app/anbindung/index.ts`; sobald eine Route
  besteht, erscheint der Punkt von selbst. Der Projektinhaber hat am
  2026-09-10 festgehalten, dass die Bankverbindung steht, bevor Nutzer auf die
  Plattform kommen.
- 2026-09-10: Die Liste der offenen Punkte entsteht in der Oberfläche. Sobald
  `abrechnungPruefungLaden` auch ohne Abrechnung eine Antwort gibt, gehört sie
  vom Server.
- 2026-09-10: Der Rundgang beginnt auf `/objekte` und erklärt die Startseite
  nicht — also gerade die Seite, auf der der Vermieter steht, wenn er ihn
  startet.
- 2026-09-10: Es gibt keine Stelle, an der das Profil nach der Einrichtung
  geändert wird. Der Punkt „Ihre Anschrift" verweist deshalb zurück in den
  Einrichtungsschritt `/einrichtung/profil`.
- 2026-09-10: Die Abrechnungsfrist steht nicht auf der Seite. Sie wäre der
  nächste Kandidat, ist aber eine Aussage zum Mietrecht und vorher in
  `docs/fachwissen/` zu prüfen.
