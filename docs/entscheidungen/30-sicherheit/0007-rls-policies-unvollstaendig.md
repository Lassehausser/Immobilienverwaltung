---
id: 0007
titel: RLS-Policies und Rollenrechte sind für die meisten Tabellen noch offen
status: ersetzt
datum: 2026-08-06
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - tests/isolation.test.ts
grundlage:
  - "Art. 32 DSGVO"
verwandt: [0008, 0010]
ersetzt:
geprueft: nein
---

## Kontext

Das Ausgangsschema aktiviert Row Level Security auf allen Tabellen, definiert
aber nur vier Policies: `objekt`, `profil`, `mietverhaeltnis_mieter`,
`mietverhaeltnis_kostenart` und lesend `kostenart`.

RLS ohne Policy verweigert jeden Zugriff. Für alle übrigen Tabellen liefert
jede Abfrage aktuell null Zeilen:

`einheit`, `mietverhaeltnis`, `mieter`, `personenzahl_zeitraum`, `beleg`,
`kostenposition`, `zaehler`, `zaehlerstand`, `abrechnung`,
`abrechnung_position`, `zahlung`.

Das ist der sichere Ausgangszustand und kein Fehler. Es ist aber unfertig, und
der Zustand sieht bei der ersten Abfrage nach einem Bug aus. Die Gefahr ist,
dass in dem Moment die naheliegende falsche Lösung gewählt wird: RLS
abschalten, damit es läuft.

## Was zu entwickeln ist

**Stand 2026-09-05 zu Punkt 1:** dreizehn der neunzehn Tabellen haben eine
Regel. Zuletzt `beleg_extraktion` (Migration 0013) und `personenzahl_zeitraum`
(Migration 0014). Die zweite ist ein Lehrstück: sie stand seit 0001 mit
Zugriffsschutz und ohne Regel da, und es ist niemandem aufgefallen, weil bis
dahin nur der Browser rechnete. Serverseitig wäre der Umlageschlüssel
„personen" schlicht ohne Daten gelaufen — die Abrechnung wäre **durchgegangen**,
nur mit falschen Zahlen. Aufgefallen ist es allein, weil
`tests/abrechnung-server.test.ts` Referenzfall 1 gegen den Golden Test hält.
Ohne Regel liefert eine Tabelle null Zeilen, und null Zeilen sehen aus wie
„nichts erfasst". Siehe ADR 0047.

Ohne Regel bleiben sechs: `abrechnung`, `abrechnung_position`, `mieter`,
`zaehler`, `zaehlerstand`, `zahlung`.

**Stand 2026-09-08 zu Punkt 1:** fünfzehn der neunzehn Tabellen haben eine
Regel. `abrechnung` und `abrechnung_position` sind mit Migration
`0015_abrechnung_festhalten.sql` dazugekommen. Ohne Regel bleiben vier:
`mieter`, `zaehler`, `zaehlerstand`, `zahlung`. Gemessen mit
`scripts/pruefe-rls.mjs`, das dieselbe Zahl führt wie `tabellen_mit_regel` in
`docs/STAND.md`.

1. **Eine Policy pro Tabelle.** Für alle Tabellen mit eigener `benutzer_id`
   nach dem Muster von `objekt_eigene`. Für Join- und Kindtabellen ohne eigene
   `benutzer_id` über `exists`-Prüfung auf die Elterntabelle.
2. **Getrennte Rechte pro Operation.** Bisher steht überall `for all`. Zu
   prüfen, wo `select`, `insert`, `update` und `delete` unterschiedlich
   behandelt werden müssen. Konkreter Fall: eine finalisierte `abrechnung` darf
   nicht mehr geändert werden, das ist eher eine Policy als eine
   Anwendungsregel.
3. **Rollen und GRANT.** Mit aktivem "Automatically expose new tables" vergibt
   Supabase Rechte an `anon` und `authenticated` automatisch. Zu prüfen, ob
   `anon` überhaupt Rechte auf fachlichen Tabellen braucht. Vermutlich nicht,
   dann sind die GRANTs für `anon` zu entziehen.
4. **Storage-Policies.** Belegdateien liegen in Supabase Storage, nicht in der
   Datenbank. Storage hat ein eigenes Policy-System, das hier noch gar nicht
   angefasst ist. Ohne Policy ist ein Bucket entweder gesperrt oder offen, und
   offen wäre ein Datenleck mit Mietverträgen und Rechnungen.

   **Stand 2026-09-08: erledigt.** Migration `0011_belegablage.sql` legt den
   Bucket `belege` nicht öffentlich an und setzt vier Regeln auf
   `storage.objects`, getrennt nach `select`, `insert`, `update` und `delete`,
   jeweils `to authenticated` und gebunden an
   `(storage.foldername(name))[1] = auth.uid()::text`. Bei `update` stehen
   `using` und `with check`, damit eine eigene Datei nicht in einen fremden
   Ordner umgehängt werden kann.

   Das ist zugleich die erste der beiden Bedingungen von ADR 0016 Stufe B. Sie
   ist damit erfüllt; offen bleibt dort allein die zweite, der geübte
   Rücksprung aus einer Sicherung aus ADR 0003.
5. **Isolationstest pro Tabelle.** Nach AGENTS.md Regel 6 Pflicht. Ein Test,
   der als Nutzer A auf Daten von Nutzer B zugreift und fehlschlägt, wenn es
   gelingt.

## Warum offen

Nicht mehr offen. Am 2026-10-28 nachgesehen: Punkte 1 bis 5 sind erledigt,
vier Tabellen bleiben mit Grund ohne Regel. Es gilt ADR 0432.

## Nächster Schritt

Keiner hier. Die externe Prüfung vor dem ersten fremden Vermieter steht als
offener Punkt in ADR 0432.

## Folgen

2026-10-28: Ersetzt durch ADR 0432, die den Stand vom 2026-10-28 festhält.

## Falle

Wenn ein Werkzeug vorschlägt, RLS zu deaktivieren, damit eine Abfrage
funktioniert, ist das immer die falsche Antwort. Die richtige Antwort ist eine
Policy.
