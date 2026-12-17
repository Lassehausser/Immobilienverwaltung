---
id: 0054
titel: Ein Rechenstand wird als Entwurf festgehalten und in drei Schritten freigegeben
status: ersetzt
datum: 2026-09-05
bereich: produkt
betrifft:
  - supabase/migrations/0015_abrechnung_festhalten.sql
  - supabase/migrations/0016_freigabe_erlaubt_versenden.sql
  - lib/server/schnappschuss.ts
  - app/api/abrechnungen/
grundlage: []
verwandt: [0002, 0007, 0027, 0047, 0052]
ersetzt:
geprueft: entfaellt
---

## Kontext

Mit ADR 0047 rechnet der Server, gibt das Ergebnis aber nur zurueck und
schreibt nichts. Damit gibt es kein Dokument, das freigegeben werden koennte —
und Regel 8 verlangt genau das: kein Dokument verlaesst das System ohne
Freigabe, und der Uebergang zu geprueft ist immer eine Nutzerhandlung.

`abrechnung` und `abrechnung_position` standen seit Migration 0001 mit
Row Level Security und **ohne Regel** da. Der Enum kennt die vier Zustaende
`entwurf`, `geprueft`, `versendet`, `ersetzt` seit 0001 und seit 0009 unter den
heutigen Namen. Was gefehlt hat, war jede Moeglichkeit, sie zu benutzen.

## Entscheidung

Ein Rechenstand wird als **Schnappschuss** festgehalten: das Ergebnis, wie es
zum Zeitpunkt des Rechnens war, mitsamt der Fassung des Rechenkerns in
`engine_version`.

Er entsteht **immer als Entwurf**. Nie als freigegeben.

Die Freigabe geht in einer Richtung und ohne Sprung:
`entwurf -> geprueft -> versendet`, und aus jedem Zustand nach `ersetzt`.

**Ab `geprueft` ist der Inhalt unveraenderlich**, durchgesetzt von einem
Auslöser in der Datenbank und nicht von der Anwendung.

`halteFest` ueberschreibt einen freigegebenen Stand nicht. Einen Entwurf schon.

## Begruendung

Als Datenbankregel und nicht als Anwendungsregel, weil eine Anwendungsregel
voraussetzt, dass jeder Schreibweg sie kennt — und der naechste Schreibweg ist
immer der, an den niemand gedacht hat. ADR 0007 nennt genau diesen Fall unter
Punkt 2 als Beispiel dafuer, wo getrennte Rechte je Operation noetig sind.

Ein Schnappschuss und keine Neuberechnung beim Ansehen, weil ein Dokument, das
dem Mieter zugegangen ist, sich nicht rueckwirkend anders rechnen laesst.
Aendert sich spaeter eine Zahl im Bestand, aendert sich der freigegebene Stand
nicht mit. `engine_version` beantwortet die Frage, die bei einer alten
Abrechnung als erste kommt: **womit** wurde das gerechnet.

Immer als Entwurf, weil ein Stand, der beim Anlegen schon freigegeben waere,
die Freigabe uebersprungen haette — und die ist der Zweck.

Kein Sprung ueber eine Stufe: wer versenden will, muss vorher gelesen haben.
Das ist der Unterschied zwischen einer Freigabe und einer
Bestaetigungsabfrage, den ADR 0002 macht.

Einen **Entwurf** darf ein neuer Lauf ersetzen. Ein Entwurf ist nichts, was
jemand freigegeben hat; ihn zu schuetzen waere Umstaendlichkeit ohne Gewinn.

## Verworfene Alternativen

**Beim Ansehen jedes Mal neu rechnen.** Spart die Tabellen und macht jede alte
Abrechnung zu einer Behauptung ueber den heutigen Bestand. Wer im Maerz eine
Nachzahlung verschickt und im Juni eine Zahl korrigiert, haette ruecklaufend
eine andere Abrechnung verschickt.

**Die Freigabe als Feld an der Abrechnung ohne Auslöser.** Genau die
Anwendungsregel, die der naechste Schreibweg nicht kennt.

**Freie Zustandswechsel.** Haette `versendet -> entwurf` erlaubt, also das
Zuruecknehmen eines zugegangenen Dokuments durch Umschalten. Ein zugegangenes
Dokument wird nicht zurueckgenommen, es wird ersetzt.

**Den Schnappschuss nur als `jsonb` an der Abrechnung.** Waere kuerzer und
haette keine Zeile je Mietverhaeltnis ergeben. `abrechnung_position` gibt es
seit 0001, sie traegt die Salden je Mietverhaeltnis, und eine Abfrage
„welche Mieter haben eine Nachzahlung" braucht Zeilen und kein JSON.

## Folgen

Migration 0015 gibt beiden Tabellen ihre Zugriffsregeln, mit Elternpruefung
gegen `objekt` beziehungsweise `abrechnung` **und** `mietverhaeltnis`. Damit
haben fuenfzehn der neunzehn Tabellen eine Regel; ohne bleiben vier.

Migration 0016 berichtigt den Auslöser aus 0015. Die erste Fassung hat jeden
Wechsel aus `geprueft` heraus verboten ausser nach `ersetzt` — also auch den
Schritt nach `versendet`, den ADR 0002 als dritten nennt. Aufgefallen beim
ersten Lauf der Tests. 0015 war bereits angewendet und wird nach Regel 4 nicht
geaendert.

Zwei Routen: `POST /api/abrechnungen` haelt fest, `POST
/api/abrechnungen/{id}/freigabe` gibt frei. Getrennt, damit der Schritt aus
Regel 8 nicht nebenbei mitgesetzt werden kann.

Acht Testfaelle, darunter der Nachweis, dass ein freigegebener Stand sich nicht
mehr aendern laesst — der Versuch bekommt eine Fehlermeldung aus der Datenbank,
nicht aus der Anwendung.

2026-09-08: **Der HTTP-Status steht nicht mehr im Rumpf.** `Festhalten` trug im
Fehlerfall ein Feld `status` mit der Zahl 409 und im Erfolgsfall dasselbe Feld
mit dem Wort `geprueft` — ein Name, zwei Bedeutungen, in einem Typ. Die Absage
hat jetzt die Form aus ADR 0063, und welcher Status zu welchem Code gehoert,
sagt eine Tabelle im Vertrag. Am Ablauf und an der Freigabekette aendert sich
nichts.

2026-09-08: **Die Freigabe geht jetzt zuerst je Mietverhaeltnis.**
`abrechnung_position.freigegeben_am` traegt den Zeitstempel je Ergebnis; die
Abrechnung als Ganzes geht erst nach `geprueft`, wenn keines mehr offen ist.
Das haelt ein zweiter Ausloeser (Migration 0020), aus demselben Grund wie der
erste. Der Weg der Zustaende bleibt unveraendert.

2026-09-08: **Auch die Position ist ab `geprueft` unveraenderlich.** Der
Ausloeser aus 0015 haelt den Stand an der Abrechnung fest; die Zahlen stehen
aber in `abrechnung_position`, und ohne den zweiten Ausloeser liesse sich ein
Saldo aendern, waehrend die Abrechnung unberuehrt bleibt. Das Dokument beim
Mieter und die Zeile in der Datenbank saehen dann verschieden aus. Siehe
ADR 0066.

2026-09-23: **Das Löschen ab `geprueft` war nicht gesperrt, nur das Ändern.**
Migration 0058 legt den Auslöser `abrechnung_loeschen_verweigert` an.
Ausgenommen sind Entwürfe, das Löschen des ganzen Kontos und der
Dienstschlüssel. → ADR 0191

## Offene Punkte

**Der Eindeutigkeitsschluessel laesst je Zeitraum genau ein `ersetzt` zu.**
`unique (objekt_id, zeitraum_von, zeitraum_bis, status)` aus Migration 0001
enthaelt den Status. Ein zweiter Ersatzlauf fuer denselben Zeitraum kollidiert
damit. Beim Schreiben der Tests aufgefallen; sie raeumen deshalb mit dem
Dienstschluessel auf, statt zu ersetzen. Fuer den ersten echten Fall reicht es,
fuer den zweiten nicht. Zu loesen entweder ueber `ersetzt_id` und einen
Teilindex, der nur die nicht ersetzten eindeutig haelt, oder ueber eine
Generationsnummer.

**Heizkosten stehen im Schnappschuss bei null.** `abrechnung_position` trennt
`summe_betriebskosten_cent` und `summe_heizkosten_cent`; das Ergebnis des
Rechenkerns trennt sie noch nicht. Bis es das tut, traegt die Summe die
Betriebskosten. Das ist sichtbar falsch, sobald HeizkostenV gerechnet wird.

**Kein Dokument.** Was hier entsteht, sind Zeilen. Das Blatt, das der Mieter
bekommt, gibt es nicht — weder als Ansicht noch als PDF. `versendet` ist
deshalb heute eine Behauptung ueber etwas, das ausserhalb des Systems passiert
ist.

**Der Freigabeschritt hat keine Vorbedingung ausser dem Zustand.** Ob der
Vermieter das Ergebnis tatsaechlich angesehen hat, weiss niemand. Eine Freigabe
ohne Ansicht ist genau die Bestaetigungsabfrage, die ADR 0002 ausschliesst; sie
zu verhindern braucht die Ansicht, die es noch nicht gibt.
