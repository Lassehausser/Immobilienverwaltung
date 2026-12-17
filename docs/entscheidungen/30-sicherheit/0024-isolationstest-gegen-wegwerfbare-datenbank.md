---
id: 0024
titel: Der Isolationstest laeuft gegen eine wegwerfbare Datenbank, nicht gegen das gehostete Projekt
status: entschieden
datum: 2026-08-21
bereich: sicherheit
betrifft:
  - tests/isolation.test.ts
  - vitest.config.ts
  - .github/workflows/pruefe.yml
  - scripts/pruefe-rls.mjs
grundlage:
  - "Art. 32 DSGVO"
verwandt: [0007, 0010, 0012, 0017]
ersetzt:
geprueft: nein
---

## Kontext

AGENTS.md Regel 6 und ADR 0010 verlangen zu jeder neuen Tabelle einen
Isolationstest im selben Commit: ein Test, der als Nutzer A auf Daten von
Nutzer B zugreift und fehlschlaegt, wenn es gelingt. ADR 0010 nennt ihn "den
wichtigsten Test im Projekt, vor jeder Rechenlogik".

Bis heute gab es keinen einzigen. `npm run pruefe:isolation` meldete Erfolg,
weil es nichts zu pruefen fand.

Der Grund war ein vermeintlicher Widerspruch: ein solcher Test braucht eine
laufende Datenbank, und ADR 0012 hatte Datenbankzugaenge in der CI abgelehnt.

Beim genauen Lesen loest sich der Widerspruch auf. ADR 0012 sagt woertlich:
"Die Typen im CI erzeugen und vergleichen. Waere vollstaendiger, verlangt aber
Datenbankzugangsdaten in der CI." Gemeint ist der Zugang zum **gehosteten
Projekt**, also zu Zugangsdaten, die dauerhaft gelten und echte Daten
erreichen. Es ist kein Verbot, in der CI ueberhaupt eine Datenbank zu benutzen.

## Entscheidung

Der Isolationstest laeuft gegen eine Supabase-Instanz, die im CI-Lauf entsteht
und danach verschwindet. Sie ist leer, ihre Schluessel sind bekannte
Standardwerte und damit keine Geheimnisse.

Der Test liegt unter `tests/`, nicht unter `lib/abrechnung/__tests__/`. Er ist
so geschrieben, dass er gegen jede Supabase-Instanz laeuft: in der CI gegen die
wegwerfbare, lokal gegen die Uebungsdatenbank aus ADR 0017.

Er ueberspringt sich **nie** selbst. Fehlt eine Voraussetzung, schlaegt er fehl
und nennt sie. Ein Test, der sich abschaltet, meldet gruen und prueft nichts.

Zusaetzlich prueft `scripts/pruefe-rls.mjs` statisch, dass jede Tabelle in den
Migrationen Row Level Security eingeschaltet hat. Das ist eine zweite Schicht,
keine Alternative: sie findet die vergessene Zeile, nicht die falsch
formulierte Regel.

## Begruendung

Eine wegwerfbare Datenbank hat nichts zu verlieren und nichts zu verraten. Der
Einwand von ADR 0012 trifft sie nicht.

Der Test geht denselben Weg wie die Anwendung: oeffentlicher Schluessel,
angemeldeter Nutzer, ueber die Data API. Ein Test, der stattdessen direkt auf
Postgres zugriffe, wuerde eine andere Strecke pruefen als die, die im Betrieb
benutzt wird. Der Dienstschluessel kommt nur beim Anlegen und Aufraeumen der
Testnutzer zum Einsatz, nie bei einer Pruefung.

Der Test enthaelt ein Gegensatzpaar: Nutzer A sieht seinen eigenen Datensatz,
Nutzer B sieht ihn nicht. Ohne den ersten Teil waere der zweite wertlos, weil
eine kaputte Abfrage ebenfalls nichts liefert.

Die ausdrueckliche Freigabe ueber `ISOLATIONSTEST=ja` ist eine Handlung, kein
Standardwert. Der Test legt Nutzer an und loescht sie wieder; gegen echte
Mieterdaten darf das nie laufen.

## Verworfene Alternativen

**Ein eigenes gehostetes Projekt fuer die CI.** Braucht dauerhafte
Zugangsdaten als Geheimnisse in der CI, also genau das, was ADR 0012 abgelehnt
hat. Zusaetzlich bleiben Rueckstaende zwischen Laeufen stehen.

**Nur die statische Pruefung.** Findet die vergessene Zeile, beweist aber
keine Isolation. Eine Regel kann vorhanden und falsch formuliert sein.

**Der Test ueberspringt sich, wenn keine Datenbank da ist.** Bequem und genau
die Schwaeche, die ADR 0013 fuer `--passWithNoTests` beschreibt: dasselbe
Ereignis bedeutet einmal "nichts zu tun" und einmal "kaputt", und die Pruefung
kann beides nicht unterscheiden.

**Direkt auf Postgres statt ueber die Data API.** Waere schneller und braucht
eine zusaetzliche Abhaengigkeit, die nach ADR 0005 freigabepflichtig ist.
Ausserdem prueft sie nicht den Weg, den die Anwendung nimmt.

## Folgen

`npm run pruefe` fuehrt den Isolationstest mit aus. Lokal verlangt das eine
gesetzte Freigabe und eine erreichbare Uebungsdatenbank. Das ist gewollt: die
Mandantentrennung ist die Zusage, die am schwersten wiegt, und sie soll bei
jeder Pruefung nachgewiesen werden, nicht nur gelegentlich.

`vitest.config.ts` liest `.env` und `.env.test` von Hand ein, weil Vitest das
nicht selbst tut und eine Bibliothek dafuer freigabepflichtig waere. Werte aus
der Umgebung haben Vorrang vor der Datei, damit die CI ohne `.env` auskommt.

ADR 0007 und ADR 0010 nennen als Ort `lib/abrechnung/__tests__/isolation.test.ts`.
Dieser Pfad ist falsch: Regel 2 verbietet in `lib/abrechnung/` jede
Abhaengigkeit, und der Test braucht den Supabase-Client. Der Widerspruch bleibt
in beiden ADRs stehen; er ist hier vermerkt, weil Kontext und Entscheidung dort
unveraenderlich sind.

2026-09-01: **Der Pfad ist berichtigt.** ADR 0007 und ADR 0010 tragen jetzt
`tests/isolation.test.ts` unter `betrifft`. Der Absatz darueber ging davon aus,
das Feld sei mitgeschuetzt. Es ist es nicht: `scripts/adr-unveraendert.mjs`
schuetzt die vier Abschnitte sowie `id` und `datum`, nicht `betrifft`.

## Offene Punkte

Der Test deckt heute `kostenposition_einheit` und `objekt` ab. Die uebrigen
zehn Tabellen ohne Zugriffsregel bekommen ihren Test, sobald sie eine Regel
bekommen. Das ist Punkt 5 aus ADR 0007 und bleibt dort offen.

Ab Stufe B aus ADR 0016 zeigt `.env` auf die Echtdatenbank. Dann darf die
Freigabe dort nicht mehr stehen, und der Test braucht eigene Zugangsdaten fuer
die Uebungsdatenbank, etwa ueber `.env.test`. Vor Stufe B zu regeln, nicht
danach.

Die CI-Einbindung ist noch nicht in einem echten Lauf beobachtet worden, weil
in dieser Umgebung kein Docker verfuegbar ist und nicht gepusht werden darf.
Der Test selbst ist gegen die Uebungsdatenbank nachgewiesen.
