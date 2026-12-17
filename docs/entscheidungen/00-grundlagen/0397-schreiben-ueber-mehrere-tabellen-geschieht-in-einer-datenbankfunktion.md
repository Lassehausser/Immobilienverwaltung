---
id: 0397
titel: Was über mehrere Tabellen schreibt, geschieht in einer Funktion der Datenbank, ganz oder gar nicht, mit den Rechten des Nutzers; was der Nutzer nicht selbst schreiben darf, zählt eine Funktion, an der er nur lesen kann; gezählt wird jetzt, begrenzt später
status: entschieden
datum: 2026-10-18
bereich: grundlagen
betrifft:
  - lib/server/stammdaten.ts
  - lib/server/bestaetigen.ts
  - lib/server/uebernahme.ts
  - lib/server/lesen.ts
  - lib/server/modell.ts
  - supabase/migrations/
  - tests/isolation.test.ts
  - lib/database.types.ts
grundlage: []
verwandt: [0003, 0005, 0008, 0010, 0045, 0050, 0064, 0191, 0192, 0193, 0264, 0265, 0395, 0396]
ersetzt:
geprueft: entfaellt
---

## Kontext

**Halb geschriebene Mietverhältnisse (Issue #700).** Kein Schreibvorgang über
mehrere Tabellen ist atomar. Im ganzen Code steht kein `.rpc(` (am
2026-10-18 auf `origin/main` e6487840 nachgesehen, 0 Treffer). Die schlimmsten
Stellen, am Code nachgesehen:

- `ersetzeMietverhaeltnisse` (`lib/server/stammdaten.ts:2176`) löscht zuerst
  (`:2269`) und ändert oder legt danach an (`:2309`). Scheitert ein späterer
  Schritt, ist das gelöschte Mietverhältnis weg, samt Mietstufen,
  Personenzahl und Vertragsverweis.
- `aendereMietverhaeltnis` (`stammdaten.ts:1383`) löst alle Mieter und
  schreibt sie danach neu.
- `legeMietverhaeltnisAn` (`stammdaten.ts:1294`) schreibt in fünf Tabellen
  nacheinander und räumt bei einem Fehler nicht auf.
- `nimmBestaetigungZurueck` (`lib/server/bestaetigen.ts:1489`) löscht die
  Positionen (`:1529`) und setzt danach den Beleg zurück. Scheitert der
  zweite Schritt, steht ein geprüfter Beleg ohne Positionen da.

**Ein Zähler, den der Nutzer nicht fälschen kann (Issue #1175, Punkt 3).**
Lesen kostet je Seite beim Anbieter, und nichts zählt es je Konto. Eine
Zählertabelle, in die der Nutzer selbst schreibt, wäre kein Zähler: mit dem
öffentlichen Schlüssel und seinem Token setzt er sie über die Data API auf
null (ADR 0008: Data API an).

**Was ADR 0003 und ADR 0005 sagen.** „Kein Gebrauch von
Supabase-spezifischen Funktionen jenseits von Auth, Storage und RLS“, damit
der Umzug auf selbst gehostetes Postgres möglich bleibt
(`docs/entscheidungen/00-grundlagen/0003-postgres-ueber-supabase.md:64-67`,
ADR 0005, Tabelle der Ausschlüsse). Eine Funktion der Datenbank über `.rpc`
aufzurufen, sieht auf den ersten Blick nach einer solchen aus.

Im Bestand gibt es schon Funktionen der Datenbank: alle Auslöser, die
Hilfsfunktionen der Regeln in `intern` (ADR 0192, Punkt 5) und
`laeufe.archiviere_und_leere` (`supabase/migrations/0083_laeufe.sql:108`),
die ein Konto in einer Transaktion archiviert und leert (ADR 0264). Diese
wird über `psql` aufgerufen, nicht über `.rpc`.

Lasse am 2026-10-18 (Antwort 16): #700 jetzt richtig, als Funktionen der
Datenbank, atomar, „lieber einmal richtig“. Und (Antwort 15): jetzt nur
zählen je Konto, mit einem Zähler, den der Nutzer nicht selbst schreiben kann;
Sperre und Anmeldegrenze später.

## Entscheidung

**Was über mehrere Tabellen schreibt und nur ganz oder gar nicht stimmt,
geschieht in einer Funktion der Datenbank, in einer Transaktion. Der Server
ruft sie über `.rpc` auf, mit dem Token des Nutzers.**

1. **Eine Funktion der Datenbank ist gewöhnliches Postgres.** Sie ist keine
   Supabase-spezifische Funktion im Sinn von ADR 0003 und ADR 0005. Der
   Ausweichpfad auf selbst gehostetes Postgres bleibt offen.
2. **Schreibfunktionen laufen mit den Rechten des Nutzers** (`security
   invoker`). Die Zugriffsregeln greifen in ihr wie bei jeder Abfrage; die
   Funktion kann nichts, was der Nutzer nicht auch mit einzelnen Abfragen
   dürfte. Sie hat einen festen `search_path = ''` und nennt jede Tabelle mit
   Schema.
3. **Zuerst diese vier Stellen** (Strang a2): `ersetzeMietverhaeltnisse`,
   `aendereMietverhaeltnis`, `legeMietverhaeltnisAn` und
   `nimmBestaetigungZurueck`. Die Prüfung der Eingaben, die Meldungen und der
   Vermerk im Protokoll bleiben im Server; die Funktion schreibt nur.
4. **Was der Nutzer nicht selbst schreiben darf, zählt eine Funktion, an der er
   nur lesen kann.** Die Zählertabelle hat für `authenticated` nur eine
   Leseregel, wie `verlauf` (`supabase/migrations/0084_verlauf.sql:78`). Die
   zählende Funktion liegt in `intern` (ADR 0192, Punkt 5), läuft als
   `security definer` mit `search_path = ''`, zählt immer für
   `intern.mandant()` und nimmt keine Kennung eines Kontos entgegen. Sie zählt
   nur aufwärts. Aufgerufen wird sie aus einem Auslöser oder über eine
   öffentliche Funktion mit den Rechten des Nutzers; welcher Weg, legt der Bau
   fest.
5. **Gezählt wird jetzt, begrenzt später.** Je Konto und Monat zählt das
   System die gelesenen Seiten und die Aufrufe beim Anbieter. Nichts hält
   deswegen an. Eine Grenze fürs Lesen und eine Anmeldegrenze je Absender
   (#699) werden erst festgelegt, wenn echte Monate gezählt sind.

## Begründung

**Postgres, nicht Supabase.** `.rpc` ist ein Aufruf über PostgREST, und
PostgREST ist dieselbe offene Schicht, über die heute jede Abfrage mit
`.from()` läuft. Eine Funktion in PL/pgSQL läuft in jedem Postgres; auf einem
selbst gehosteten wird sie mit `select` oder über ein selbst betriebenes
PostgREST aufgerufen, ohne dass sie sich ändert. Ausgeschlossen bleibt, was
nur Supabase kann: Edge Functions, Realtime, die Vektorsuche als Dienst. Das
meinte ADR 0003, und es steht dort ausdrücklich: „Keine Edge Functions als Ort
für Fachlogik.“

**`security invoker` für das Schreiben**, weil die Mandantentrennung in den
Regeln liegt (ADR 0010) und nicht in der Funktion. Eine Funktion mit den
Rechten ihres Eigentümers müsste jede Regel selbst noch einmal prüfen; das
wären zwei Stellen, an denen dieselbe Regel stimmen muss. Wer die Funktion mit
seinem Token direkt aufruft, statt über den Server, kann damit nicht mehr als
mit einzelnen Abfragen, die er heute schon direkt stellen kann.

**`security definer` für den Zähler**, weil der Sinn des Zählers ist, dass der
Nutzer ihn nicht schreiben kann. Ohne eigene Rechte der Funktion käme sein
Schreiben nicht an der Regel vorbei. Damit es nicht mehr kann als zählen:
festes `search_path`, nur für `intern.mandant()`, nur aufwärts. Wer seinen
eigenen Zähler hochtreibt, schadet nur sich.

**„Lieber einmal richtig“ (Lasse, Antwort 16)** statt erst anlegen und zuletzt
löschen. Die Umstellung der Reihenfolge verkleinert den Schaden, beseitigt ihn
nicht: ein Abbruch hinterlässt dann einen Eintrag zu viel, und den sieht der
Vermieter als doppeltes Mietverhältnis. Eine Transaktion hinterlässt nichts.

**Die Prüfung bleibt im Server**, weil dort die Meldungen mit Kennung entstehen
(ADR 0334) und dort der Vertrag mit der Oberfläche liegt (ADR 0045). Was die
Funktion prüft, ist allein, was die Datenbank ohnehin erzwingt.

**Zählen vor Begrenzen**, weil eine Grenze ohne gezählte Monate geraten wäre.
Eine zu niedrige hält einen echten Jahresabschluss an, eine zu hohe schützt
nicht.

## Verworfene Alternativen

**Erst anlegen und prüfen, zuletzt löschen** (zweiter Vorschlag in #700, und
die drei Zeilen zu #700 vom 2026-10-18 vor Lasses Antwort). Siehe
Begründung.

**Transaktionen im Server über eine direkte Verbindung zu Postgres.** Brauchte
eine zweite Verbindung neben dem Client mit dem Token des Nutzers und damit
einen Weg an den Zugriffsregeln vorbei, oder das Setzen der Rolle von Hand je
Anfrage. Beides ist eine zweite Stelle für die Mandantentrennung.

**Schreibfunktionen als `security definer`.** Siehe Begründung.

**Eine Zählertabelle, in die der Server mit dem Token des Nutzers schreibt.**
Der Nutzer könnte sie selbst zurücksetzen. Siehe Kontext.

**Zählen mit dem Dienstschlüssel im Server.** Hält den Zähler aus der Hand des
Nutzers, führt aber den Dienstschlüssel in den Leseweg, wo er heute nicht
steht (ADR 0003: er umgeht jede Regel).

**Sofort eine Sperre je Monat.** Siehe Begründung, und Lasse, Antwort 15.

## Folgen

- Je Stelle eine Funktion in einer Migration (Strang a2: der Zähler in
  Migration 0138, das Schreiben in einem Zug in Migration 0139), mit Tests gegen die Datenbank: ein Fehler mitten in der Funktion
  hinterlässt den Stand von vorher. Die Datenbanktests laufen nur in der CI.
- Die Funktionen stehen in `public`, weil PostgREST nur freigegebene Schemata
  aufruft. Ausgeführt werden dürfen sie nur von `authenticated`, nie von
  `anon` (ADR 0396, Punkt 4).
- Die erzeugten Typen (`lib/database.types.ts`) bekommen die
  Funktionen; `.rpc` ist damit typisiert wie `.from()`.
- Die selbstgebauten Rücknahmen in `bestaetigen.ts` und `uebernahme.ts`, die
  ihre eigenen Fehler nicht prüfen (#700), entfallen an den Stellen, die eine
  Funktion übernimmt; die übrigen bleiben bis zu einem eigenen Schritt.
- Die Zählertabelle braucht eine Leseregel und einen Isolationstest im selben
  Commit (Regel 6). Ein Test zeigt, dass der Nutzer sie weder ändern noch
  löschen kann.
- `scripts/schema.mjs --pruefe` (ADR 0193) prüft die Form der Regeln; ob es
  Funktionen mit `security definer` außerhalb von `intern` meldet, ist beim
  Bau nachzusehen.

## Offene Punkte

- 2026-10-18: Die Höhe der Grenze fürs Lesen je Konto und Monat und die
  Anmeldegrenze je Absender. Nach zwei bis drei gezählten Monaten.
- 2026-10-18: Welche weiteren Abläufe über mehrere Tabellen eine Funktion
  bekommen. Die Gesamtprüfung nennt auch die Übernahme
  (`lib/server/uebernahme.ts`); sie ist hier nicht mitentschieden.
- 2026-10-18: Ob die Zählung der Seiten am Dokument (vor dem Aufruf) oder an
  der Antwort des Anbieters (`usageInfo.pagesProcessed`,
  `lib/server/modell.ts:240`) geschieht. Die Antwort ist genauer, kommt aber
  erst nach den Kosten; für die spätere Grenze zählt die Zahl vor dem Aufruf.
