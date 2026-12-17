---
id: 0017
titel: Uebungsdaten und echte Daten liegen in getrennten Datenbanken
status: entschieden
datum: 2026-08-21
bereich: betrieb
betrifft:
  - supabase/config.toml
  - .env.example
grundlage: []
verwandt: [0003, 0016]
ersetzt:
geprueft: entfaellt
---

## Kontext

Bisher gibt es genau ein verknuepftes Supabase-Projekt. Es ist zugleich der Ort,
an dem entwickelt wird, und der Ort, an dem Daten liegen wuerden.

Beim Bauen wird eine Datenbank anders behandelt als im Betrieb: Tabellen werden
geleert, Migrationen zurueckgesetzt, Testdatensaetze angelegt und wieder
verworfen. `supabase db reset` verwirft den gesamten Inhalt. Auf einer
Datenbank, die echte Mietvertragsdaten haelt, ist jede dieser Handlungen ein
Datenverlust.

Hinzu kommt die Arbeitsweise: der Code entsteht durch KI-Werkzeuge und wird
nicht gegengelesen. Ein Werkzeug, das zum Aufraeumen ansetzt, unterscheidet
nicht zwischen Uebungsbestand und echtem Bestand.

## Entscheidung

Es gibt zwei getrennte Datenbanken.

**Uebungsdatenbank.** Ort jeder Entwicklungsarbeit. Darf jederzeit
zurueckgesetzt, geleert und neu aufgebaut werden. Enthaelt ausschliesslich
Daten nach Stufe A aus ADR 0016: echte Zahlen, ersetzte Namen.

**Echtdatenbank.** Haelt den echten Bestand ab Stufe B. Wird nicht
zurueckgesetzt. Migrationen laufen dort erst, nachdem sie auf der
Uebungsdatenbank gelaufen sind.

Bis Stufe B aus ADR 0016 erreicht ist, wird ausschliesslich auf der
Uebungsdatenbank gearbeitet. Die Echtdatenbank existiert bis dahin nicht.

## Begruendung

Die Trennung ist die einzige Massnahme, die auch dann noch wirkt, wenn eine
Regel missachtet wird. Sie haengt nicht daran, dass ein Werkzeug oder ein
Mensch im richtigen Moment aufpasst, sondern daran, dass die echten Daten
schlicht nicht erreichbar sind.

Das ist dasselbe Muster wie bei ADR 0010: die Absicherung liegt in der
Infrastruktur, nicht in der Sorgfalt beim Zugriff.

Die Reihenfolge Uebung zuerst, Echtbestand danach macht aus jeder Migration
einen zweistufigen Vorgang mit einem Probelauf. Damit faellt ein Fehler in der
Strukturaenderung auf, bevor er echte Daten trifft.

## Verworfene Alternativen

**Eine Datenbank mit getrennten Schemata oder einem Kennzeichen je Zeile.**
Billiger einzurichten und wertlos an der entscheidenden Stelle: ein
`db reset` oder ein falsch gefasstes `delete` trifft beide Bestaende
gleichzeitig.

**Eine lokale Datenbank zum Entwickeln.** Waere zusaetzlich moeglich, ersetzt
die Trennung aber nicht, weil das verknuepfte Projekt trotzdem erreichbar
bliebe. Nicht ausgeschlossen, nur nicht ausreichend.

**Erst spaeter trennen, wenn echte Daten kommen.** Verlegt die Trennung auf den
Zeitpunkt, an dem es bereits etwas zu verlieren gibt. Eine Trennung, die man
nachtraeglich zieht, muss Daten umziehen.

## Folgen

Die Zugangsdaten beider Datenbanken sind verschieden und duerfen nie
gleichzeitig in derselben Umgebungsdatei stehen. Welche Datenbank gerade
verbunden ist, muss ohne Codelesen erkennbar sein.

Jede Migration laeuft zweimal: erst auf der Uebungsdatenbank, dann auf der
Echtdatenbank. ADR 0012 bleibt unberuehrt, die Typdatei wird weiterhin einmal
erzeugt und mitcommittet.

Der Weg zu Stufe B enthaelt damit einen zusaetzlichen Schritt: die
Echtdatenbank muss angelegt und mit dem vollstaendigen Migrationsstand versehen
werden, bevor der erste echte Name eingetragen wird.

2026-10-29: **Die Echtdatenbank entsteht früher als Stufe B**, für den
Testnutzer-Start (ADR 0438). Sie ist ein zweites, kostenloses Supabase-Projekt
in Frankfurt (ADR 0440). Jedes schreibende Skript nennt sein Ziel und
verweigert sie ohne ausdrückliche Angabe (#1425). Das ist die Absicherung, die
unter Offene Punkte fehlte; sie gilt als erledigt, sobald sie gebaut ist.

## Offene Punkte

Wie beim Umschalten sichergestellt wird, dass nicht versehentlich gegen die
Echtdatenbank gearbeitet wird. Eine maschinelle Absicherung dafuer gibt es
nicht. Zu entscheiden spaetestens mit Stufe B.

Ob die Uebungsdatenbank ein eigenes Supabase-Projekt wird oder eine lokale
Instanz. Beides erfuellt diese Entscheidung.
