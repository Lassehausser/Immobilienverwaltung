---
id: 0014
titel: Der Systemkatalog wird über einen partiellen Index eindeutig gehalten
status: entschieden
datum: 2026-08-07
bereich: datenmodell
betrifft:
  - supabase/migrations/0002_kostenart_katalog.sql
grundlage: []
verwandt: [0015]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Tabelle `kostenart` führt zwei Sorten Zeilen: den ausgelieferten
Systemkatalog mit `benutzer_id IS NULL` und eigene Einträge einzelner Nutzer mit
gesetzter `benutzer_id`. Das Ausgangsschema sicherte die Eindeutigkeit mit

    unique (benutzer_id, code)

Diese Zusage gilt für den Systemkatalog nicht. Postgres behandelt NULL-Werte in
einem Unique-Constraint als voneinander verschieden, weil NULL keine
Gleichheitsprüfung erlaubt. Derselbe `code` lässt sich damit beliebig oft
eintragen, solange `benutzer_id` NULL ist.

Gegen eine laufende Postgres-Instanz nachgewiesen: drei Zeilen mit
`code = 'grundsteuer'` und `benutzer_id IS NULL` wurden alle drei angenommen.

Die Folge wäre kein Absturz, sondern ein stiller Fehler. Ein Beleg könnte zwei
verschiedenen Kostenarten mit demselben Code zugeordnet werden, und die Umlage
würde von der Zuordnung abhängen, die die Datenbank gerade zurückgibt.

## Entscheidung

Die Eindeutigkeit des Systemkatalogs wird über einen partiellen Index
hergestellt:

    create unique index kostenart_systemkatalog_code_uniq
      on kostenart (code) where benutzer_id is null;

Der bestehende Constraint `unique (benutzer_id, code)` bleibt und deckt weiter
die nutzereigenen Einträge ab. Beide zusammen ergeben die vollständige Zusage.

## Begründung

Der partielle Index greift genau dort, wo der Constraint versagt, und lässt den
funktionierenden Teil unberührt. Er ist auf jeder Postgres-Version verfügbar.

## Verworfene Alternativen

**`unique nulls not distinct (benutzer_id, code)`.** Löst dasselbe in einer
Zeile, verlangt aber Postgres 15 oder neuer. Supabase erfüllt das heute, und
trotzdem ist eine Versionsabhängigkeit für diesen Zweck unnötig.

**Statt NULL eine feste UUID als Systemnutzer.** Würde den Sonderfall
auflösen, verlangt aber eine Zeile in `profil`, die keinem echten Nutzer
entspricht, und macht jede RLS-Policy komplizierter.

**Eine eigene Tabelle für den Systemkatalog.** Sauberer im Modell, verdoppelt
aber jede Abfrage, die Kostenarten liest, und der Nutzen ist gering, weil
eigene Einträge nach demselben Schema funktionieren müssen.

## Folgen

Der Index sieht wie eine Doppelung des Constraints aus und ist keine. Er darf
nicht als Aufräumkandidat entfernt werden.

Die allgemeine Lehre gilt über diesen Fall hinaus: ein Unique-Constraint über
eine Spalte, die NULL sein kann, sichert für die NULL-Fälle gar nichts. Bei
jeder weiteren Tabelle mit demselben Muster ist das zu prüfen.

## Offene Punkte

Keine weiteren Tabellen führen derzeit ein Feld, das für einen Systemdatensatz
NULL sein darf. Kommt eines dazu, gilt dieselbe Prüfung.
