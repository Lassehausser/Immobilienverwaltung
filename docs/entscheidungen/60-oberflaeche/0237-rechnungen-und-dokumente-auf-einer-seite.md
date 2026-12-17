---
id: 0237
titel: Rechnungen und alle übrigen Dokumente stehen auf einer Seite „Dokumente", gefiltert über Schalter oben
status: entschieden
datum: 2026-09-30
bereich: oberflaeche
betrifft:
  - app/(anwendung)/dokumente/page.tsx
  - app/(anwendung)/belege/page.tsx
  - components/hauptnavigation.tsx
  - components/tour/schritte.ts
  - components/tour/anker.ts
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0070, 0078, 0113, 0130, 0141, 0145, 0227]
ersetzt: 0141
geprueft: entfaellt
---

## Kontext

Seit ADR 0141 trägt die Leiste zwei Punkte für Unterlagen. „Belege" ist die
Arbeitsliste der Kostenbelege (ADR 0078): Absender, Kostenarten, Stand, der
Haken „bezahlt" (ADR 0070), Betrag. „Dokumente" ist die Liste aller
abgelegten Dateien, gleich welcher Art, unter dem Namen aus dem Gelesenen
(ADR 0113), und ändert nichts.

Beim Durchgang am 2026-09-30 hat der Projektinhaber beide Punkte in der
Leiste gesehen und gebeten: „Kannst du Belege und Dokumente also eins machen,
so dass man einfach in Dokumenten filtern kann." Auf Nachfrage hat er
entschieden, dass die Seite beim Öffnen alle Dokumente zeigt und
„Dokumente" heißt.

Der Anlass ist die Frage, die zwei Punkte dem Vermieter stellen: er muss
wissen, ob ein Blatt als Rechnung zählt, bevor er weiß, wo er es suchen soll.
Eine Rechnung steht auf beiden Seiten, ein Mietvertrag nur auf einer. Wer
eine Datei hochgeladen hat, sucht sie an einem Ort.

## Entscheidung

**Es gibt eine Seite `/dokumente` für alles, was abgelegt ist, Rechnungen
eingeschlossen.** Oben stehen Schalter: „Alle", „Rechnungen" und danach je
Art ein Schalter, soweit sie im Bestand vorkommt. Jeder trägt seine Zahl.
Dazu kommt „Noch nicht gelesen" für Blätter ohne Art. Zur Rechnung zählt,
was der Server als Kostenbeleg führt (ADR 0078), nicht die gelesene Art.

**Beim Öffnen steht „Alle".** `?art=rechnung` öffnet gleich die Rechnungen,
`?objekt=` filtert auf ein Haus. Beides tragen die Verweise „Alle Rechnungen"
der Objektseite. Der Schalter schreibt sich in die Adresse, ohne einen
Schritt im Verlauf anzulegen.

**Je Schalter die Spalten, die zu ihm gehören.** Unter „Rechnungen" stehen
die Spalten der bisherigen Belegseite mit dem Haken „bezahlt", dem Hinweis
„n Rechnungen prüfen" und der Prüfung auf doppelt Erfasstes (ADR 0130).
Unter den übrigen Schaltern stehen die Spalten aus ADR 0141: Abgelegt,
Dokument, Art, Objekt, Stand.

**Die Leiste hat sieben Punkte:** Start, Objekte, Dokumente, Abrechnungen,
Finanzen, Einstellungen, Hilfe. „Belege" entfällt. Die Zahl der zu
prüfenden Rechnungen steht jetzt neben „Dokumente".

**`/belege` leitet nach `/dokumente?art=rechnung` weiter**, samt `objekt`,
damit Lesezeichen und alte Verweise tragen. Die Erfassung einer Rechnung
(`/belege/neu`) und die einzelne Rechnung (`/belege/[id]`) bleiben unter
ihren Adressen. Ihre Rückverweise führen zu den Rechnungen auf `/dokumente`.

**„Archiv" heißt nicht die ganze Seite.** Das Wort gehört seit ADR 0227 den
Dokumenten ohne Wirkung. Kommt diese Ansicht, ist sie ein weiterer Schalter
auf dieser Seite, keine eigene Seite.

## Begründung

**Ein Ort für jedes Blatt.** Der Vermieter lädt Papier hoch, nicht
Kostenbelege und Verträge. Ob ein Blatt als Rechnung zählt, entscheidet die
Software beim Lesen. Zwei Seiten verlangten diese Unterscheidung vom
Vermieter, bevor er suchen konnte.

**Das Argument aus ADR 0141 bleibt gewahrt, nur an anderer Stelle.** Dort
stand: eine Arbeitsliste mit Zeilen ohne Betrag und Absender wäre eine Liste
aus Strichen. Das gilt weiter. Deshalb wechseln mit dem Schalter die
Spalten. Die Trennung liegt jetzt zwischen zwei Ansichten einer Seite statt
zwischen zwei Seiten.

**Schalter statt Auswahlliste.** Die Arten, die vorkommen, sind wenige, und
ein Schalter mit Zahl zeigt auf einen Blick, was da ist. Eine Auswahlliste
versteckt das hinter einem Klick.

**„Alle" zuerst, auf Ansage des Projektinhabers.** Wer die Seite ohne Ziel
öffnet, will sehen, was da ist. Wer zu den Rechnungen will, kommt über
„Alle Rechnungen" an der Objektseite, über `/belege` oder über den Schalter
dorthin.

## Verworfene Alternativen

**Beide Seiten behalten, mit Verweisen zueinander.** Die Frage „wo liegt mein
Blatt" bliebe, nur mit einem Umweg mehr.

**Eine Tabelle mit allen Spalten für alle Dokumente.** Das ist die Liste aus
Strichen, die ADR 0141 zu Recht verworfen hat. Ein Mietvertrag hat keinen
Betrag und nichts zu bezahlen.

**„Rechnungen" als Schalter beim Öffnen.** Die Rechnungen sind die meiste
Arbeit, und der Rundgang erklärt ihre Spalten. Verworfen auf Ansage des
Projektinhabers. Solange der Rundgang läuft, steht der Schalter trotzdem auf
„Rechnungen", weil er deren Spalten zeigt.

**Die Seite „Belege" nennen und die übrigen Dokumente dort als Schalter
führen.** „Beleg" ist das Wort für eine Rechnung, die in die Abrechnung geht.
Ein Mietvertrag unter „Belege" wäre ein zweites Wort für dieselbe Sache, gegen
ADR 0145.

**Auch `/belege/[id]` nach `/dokumente/[id]` ziehen.** Dort wird eine
Rechnung erfasst, und die Dokumentseite zeigt nur das Blatt (ADR 0141). Zwei
verschiedene Seiten für zwei verschiedene Handlungen. Die Adresse ist keine
Beschriftung, der Vermieter liest sie nicht.

## Folgen

- 2026-09-30: Gebaut in der Einreichung #538 (Zweig
  `abrechnungslauf-ruhig`), getrennt von dieser Entscheidung, weil eine
  Einreichung mit Entscheidung keinen Code trägt.
  `app/(anwendung)/dokumente/page.tsx` führt Schalter und beide
  Spaltensätze. `app/(anwendung)/belege/page.tsx` ist nur noch die
  Weiterleitung. `components/hauptnavigation.tsx` hat sieben Punkte. Der
  Rundgang (`components/tour/`) zeigt auf `/dokumente`.
- 2026-09-30: Anders als ADR 0141 es für die Dokumente-Seite festgelegt
  hatte, ändert sie jetzt etwas: unter „Rechnungen" den Haken „bezahlt",
  wie vorher die Belegseite. Erfasst wird weiter nur auf `/belege/[id]`.
- 2026-09-30: `docs/oberflaeche/designsystem.md` nennt die sieben Punkte an
  beiden Stellen.

## Offene Punkte

- 2026-09-30: Die Ansicht „Archiv" aus ADR 0227 ist als Schalter vorgesehen,
  aber nicht gebaut. Ob die Dokumentgruppe aus ADR 0227 die Arten als
  Schalter ersetzt, entscheidet, wer die Ansicht baut.
- 2026-09-30: Die offenen Punkte aus ADR 0141 bleiben offen: kein Löschen
  auf dieser Seite, kein Herunterladen.
