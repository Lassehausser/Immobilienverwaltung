---
id: 0047
titel: Die Abrechnung rechnet auf dem Server, aus Datenbankzeilen statt aus dem Browserbestand
status: entschieden
datum: 2026-09-05
bereich: betrieb
betrifft:
  - lib/server/abrechnung.ts
  - lib/rechnen.ts
  - lib/abrechnung/abrechnung.ts
grundlage: []
verwandt: [0004, 0019, 0045, 0046]
ersetzt:
geprueft: entfaellt
---

## Kontext

Heute rechnet der Browser. `app/erfassung.tsx` ruft `rechne()` aus
`lib/rechnen.ts`, und das nimmt einen `Bestand` entgegen — die Form, in der die
Erfassung ihre Daten im `localStorage` haelt. Dort ist jedes Feld eine
Zeichenkette, weil es aus einem Formularfeld kommt.

Wenn die Daten in der Datenbank liegen, stellt sich die Frage neu. Zeilen aus
Postgres sind bereits typisiert: `betrag_cent` ist `bigint`,
`wohnflaeche_m2` ist `numeric(10,2)`, `beginn` ist `date`, `anzahl_personen` ist
`integer`.

## Entscheidung

Die Abrechnung rechnet auf dem Server. `lib/server/abrechnung.ts` liest die
Zeilen unter den Zugriffsregeln des angemeldeten Nutzers und ruft
`rechneAbrechnung()` aus dem Rechenkern.

Die Umsetzung geht **von der Zeile unmittelbar in den Kerntyp**, nicht ueber den
`Bestand` der Oberflaeche.

In die Tabellen `abrechnung` und `abrechnung_position` wird dabei **nichts
geschrieben**. Das Ergebnis wird berechnet und zurueckgegeben; das Festhalten
eines Standes ist der Freigabeschritt nach Regel 8 und eine eigene Entscheidung.

## Begruendung

Der Weg Zeile -> `Bestand` -> Kerntyp waere der kuerzeste Umbau und der
schlechteste: er nimmt eine typisierte Zahl, macht eine Zeichenkette daraus und
liest sie wieder als Zahl. Jede dieser Umwandlungen ist eine Gelegenheit fuer den
Fehler, den `lib/beleg/erechnung.ts` bereits einmal behandeln musste — „1.234"
ist je nach Lesart tausendzweihundertvierunddreissig oder eins Komma zwei drei
vier. Regel 1 verlangt ganze Cent; ein Umweg ueber Text ist genau die Stelle, an
der aus ganzen Cent etwas anderes wird.

Auf dem Server und nicht im Browser, weil sonst alle Daten eines Objekts ueber
die Leitung gehen muessten, damit der Browser sie zusammensetzen kann.
Serverseitig verlaesst nur das Ergebnis die Maschine.

Der Rechenkern bleibt unberuehrt. `lib/abrechnung/` bekommt keinen neuen
Aufrufweg und keine Datenbankkenntnis; Regel 2 gilt unveraendert. Was entsteht,
ist ein zweiter Umsetzer neben `lib/rechnen.ts`, nicht ein zweiter Rechenweg.

Kein Schreiben in `abrechnung`, weil dort ein Freigabezustand haengt. Nach
Regel 8 verlaesst kein Dokument das System ohne ausdrueckliche Pruefung durch den
Vermieter. Ein Rechenergebnis, das nebenbei gespeichert wird, waere ein Stand,
den niemand freigegeben hat.

## Verworfene Alternativen

**Zeile -> `Bestand` -> `rechne()`.** Der kuerzeste Weg. Siehe Begruendung: er
fuehrt typisierte Werte durch eine Textform und wieder zurueck.

**Im Browser rechnen und die Daten holen.** Weniger Umbau, weil `rechne()` bliebe
wie es ist. Verlangt aber, alle Belege, Positionen, Mietverhaeltnisse und
Vorauszahlungen eines Objekts an den Browser zu geben, damit er daraus einen
`Bestand` baut. Mehr Daten unterwegs, ohne Gewinn.

**`lib/rechnen.ts` beide Formen beibringen.** Haette einen Umsetzer gespart und
die Datei zu einem Ding mit zwei Gesichtern gemacht: Browserform und Zeilenform,
mit Verzweigungen an jeder Stelle. Zwei getrennte Umsetzer auf denselben Kern
sind leichter zu lesen und einzeln zu pruefen.

**Das Ergebnis gleich in `abrechnung` schreiben.** Naheliegend und
regelwidrig — siehe Begruendung.

## Folgen

`abrechnungszeitraum()` in `lib/rechnen.ts` nimmt heute ein Browser-`Objekt`
entgegen und wird auf einfache Werte umgestellt, damit beide Umsetzer sie
benutzen koennen. `wirksamerSchluessel()` ist bereits zeichenkettengebunden und
wird unveraendert wiederverwendet.

Die Verifikation haengt an Referenzfall 1. Er liegt als Golden Test auf dem Kern
unter `lib/abrechnung/__tests__/referenzfall-1.test.ts`. Derselbe Fall wird als
Zeilen in die Uebungsdatenbank geladen, ueber den Server gerechnet, und das
Ergebnis muss zeichengleich dasselbe sein. Weicht ein Cent ab, ist der Umsetzer
falsch und nicht der Test — Regel 5.

Der erste Datenzugriff der Anwendung entsteht damit unter `lib/server/`, also im
Schluesselraum nach ADR 0045, und nicht verstreut unter `app/`.

## Offene Punkte

**Der Freigabeschritt fehlt.** `abrechnung` und `abrechnung_position` haben
Row Level Security **ohne Regel** und liefern jede Abfrage als null Zeilen. Ein
gespeicherter Stand braucht Regeln, einen Isolationstest und einen
Freigabezustand. Eigener Bauteil, eigene Entscheidung.

**Die Vollstaendigkeitspruefung wird nachgebaut, nicht geteilt.**
`hindernisse()` in `lib/rechnen.ts` prueft den Browserbestand. Serverseitig
pruefen die Datenbankbedingungen bereits einen Teil davon, ein anderer Teil
fehlt dort. Die beiden Listen koennen auseinanderlaufen; ob sie
zusammengefuehrt werden, ist offen.

**`numeric` kommt als Zeichenkette aus Postgres.** Die Umsetzung muss das
ausdruecklich behandeln, sonst entsteht genau der Fehler, den diese Entscheidung
vermeiden will. Beim Bau zu pruefen, nicht anzunehmen.

2026-09-05: **gebaut**, in `lib/server/abrechnung.ts`. Der Nachweis ist
`tests/abrechnung-server.test.ts`: Referenzfall 1 als Datenbankzeilen, gerechnet
ueber den Server, Ergebnis zeichengleich mit dem Golden Test auf dem Kern —
326.185 / 420.505 / 619.615 Cent, Gesamtbetrag 1.366.322, Vermieteranteil 17
Cent Rundung.

Zwei Fehler, die dabei aufgefallen sind und ohne diesen Vergleich nicht
aufgefallen waeren:

**`personenzahl_zeitraum` hatte Zugriffsschutz ohne Regel.** Sie lieferte jede
Abfrage als null Zeilen, seit 0001, als sicherer Ausgangszustand nach ADR 0007.
Solange nur der Browser rechnete, ist das niemandem aufgefallen — die Zahlen
lagen im `localStorage`. Serverseitig waere der Umlageschluessel „personen"
schlicht ohne Daten gelaufen, und **die Abrechnung waere durchgegangen**, nur
mit falschen Zahlen. Migration `0014_personenzahl_zugriffsregel.sql` schliesst
das, mit Elternpruefung und Isolationstest im selben Commit. Das ist Punkt 2 aus
ADR 0007 fuer diese eine Tabelle; die uebrigen sechs bleiben ohne Regel.

**Die Personenzahl steht bereits in Hundertsteln.** Migration 0010 hat die
Spalte dafuer umbenannt. Der erste Entwurf hat sie noch einmal mit hundert
multipliziert. Beide Fehler waeren still geblieben: eine Abrechnung mit
falschen Personenanteilen sieht aus wie eine richtige.

Nicht uebernommen aus dem urspruenglichen Plan: `abrechnungszeitraum()` in
`lib/rechnen.ts` bleibt unveraendert. Statt eine Funktion zu bauen, die beide
Eingabeformen kennt, steht die Rechnung ein zweites Mal in
`wirtschaftsjahr()` — auf Zahlen statt auf Formularfeldern. Zwei kurze
Funktionen mit je einem Sollwert sind leichter zu pruefen als eine mit
Verzweigung, und der Golden Test haelt beide.
