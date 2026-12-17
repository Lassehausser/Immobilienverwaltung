---
id: 0396
titel: Bis zum Livegang entstehen Konten nur durch den Betreiber — ein Profil nur für ein von ihm angelegtes Konto, zehn Zeichen überall, Abmelden beendet die Sitzung am Server, die Seiten schicken Schutz-Kopfzeilen, der Testserver hört nur auf diesem Rechner; Registrierung, Zustimmung, „Passwort vergessen“ und Löschen kommen vor dem Livegang
status: entschieden
datum: 2026-10-18
bereich: sicherheit
betrifft:
  - supabase/config.toml
  - scripts/lege-person-an.mjs
  - lib/server/profil.ts
  - lib/server/anmeldung.ts
  - app/api/abmeldung/route.ts
  - next.config.ts
  - package.json
  - supabase/migrations/
  - tests/isolation.test.ts
  - app/anbindung/http.ts
grundlage: []
verwandt: [0008, 0010, 0016, 0045, 0059, 0067, 0068, 0112, 0160, 0192, 0395, 0397]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0067 (2026-09-08) hat festgelegt, dass Nutzer nicht durch
Selbstregistrierung entstehen, sondern durch `scripts/lege-person-an.mjs`. Der
Schaden einer trotzdem offenen Registrierung war dort begrenzt: ein so
entstandener Nutzer hat keine `profil`-Zeile und sieht nichts.

Die Sicherheitsdurchsicht vom 2026-10-15 (Issue #1175, `main` 83e3e300) und
die Gesamtprüfung vom 2026-10-05 (Issue #699) zeigen, dass diese Begrenzung
nicht mehr trägt. Am Code auf `origin/main` e6487840 nachgesehen:

- Die Regel `profil_eigenes` gilt `for all` mit
  `with check (id = (select intern.mandant()))`
  (`supabase/migrations/0059_zugriffsregeln_in_einer_form.sql:542-545`). Jeder
  Angemeldete darf also seine Profilzeile anlegen, und `lib/server/profil.ts:195`
  tut das per `upsert` beim ersten Speichern. Wer ein Konto am Dienst bekommt,
  hat danach ein volles Konto.
- `supabase/config.toml` steht lokal auf `enable_signup = true` (`:176`,
  `:221`), `minimum_password_length = 6` (`:182`), ohne Anforderungen (`:185`).
  `scripts/lege-person-an.mjs:67` verlangt acht Zeichen, die Seite „Konto
  erstellen“ zehn.
- Abmelden löscht nur im Browser (`sitzungVergessen` in
  `app/anbindung/http.ts`); der Erneuerungsschein bleibt am Server gültig.
  Adresse und Laufschritte bleiben im Browser liegen.
- `next.config.ts` setzt keine `headers()`; es gibt weder `middleware.ts` noch
  `proxy.ts`.
- `npm run dev` ist `next dev` ohne `-H` (`package.json:6`) und lauscht auf
  allen Schnittstellen. Mit `TESTSITZUNG=ja` gibt `/api/sitzung` außerhalb von
  Produktion jedem ein Token für die Testbestände (`lib/server/sitzung.ts`).
- ADR 0008, Offene Punkte: ob `anon` Rechte auf fachlichen Tabellen braucht.

Lasse am 2026-10-18 (Antworten 8 bis 14 und 17):

- Die Selbstregistrierung im gehosteten Projekt ist aus. Nachgesehen an
  `/auth/v1/settings`: `disable_signup: true`, `mailer_autoconfirm: false`
  (Kommentar an #1175).
- `anon` bekommt keine Rechte an Tabellen in `public`, auch nicht an künftigen
  (8).
- Mindestlänge des Passworts 10 (9). Im Dashboard setzt Lasse sie, das Skript
  zieht nach.
- Abmelden widerruft nur die eigene Sitzung, `local` (10).
- „Passwort vergessen“ kommt später (11).
- Der Testserver lauscht nur auf `127.0.0.1`; die Änderung an `package.json`
  ist freigegeben, Zweck: niemand im selben WLAN erreicht die Testsitzung (12).
- Registrierung, Zustimmung (#297) und Löschen/Herausgeben (#698) werden bis
  vor dem Livegang vertagt und nicht gebaut (13, 14, 17; Kommentare an #1042,
  #297 und #698 vom selben Tag).

## Entscheidung

**Bis zum Livegang entstehen Konten nur durch den Betreiber. Was ein
angemeldeter Fremder heute könnte, wird an der Datenbank verschlossen, nicht
nur am Dienst. Was erst ein fremder Vermieter braucht, wird vor dem Livegang
gebaut und nicht vorher.**

1. **Ein Profil entsteht nur für ein Konto, das der Betreiber angelegt hat.**
   `scripts/lege-person-an.mjs` setzt beim Anlegen eine Kennzeichnung in
   `app_metadata` des Kontos, die nur der Dienstschlüssel schreiben kann. Die
   Regel für das **Anlegen** der Profilzeile verlangt diese Kennzeichnung.
   Lesen, Ändern und alle anderen Tabellen bleiben, wie sie sind;
   `intern.mandant()` wird nicht angefasst. Die bestehenden Konten bekommen
   die Kennzeichnung nachgetragen.
2. **Die Selbstregistrierung bleibt aus**, am gehosteten Dienst (Lasse,
   2026-10-18) und in `supabase/config.toml` für die lokale Datenbank.
3. **Das Passwort hat überall mindestens zehn Zeichen**: im Dashboard, in
   `supabase/config.toml`, in `scripts/lege-person-an.mjs` und auf der Seite.
4. **`anon` hat keine Rechte an Tabellen in `public`**, auch nicht an
   künftigen (`alter default privileges`). Damit ist der offene Punkt aus ADR
   0008 beantwortet.
5. **Abmelden beendet die Sitzung auch am Server.** Eine Route widerruft mit
   dem Token des Abmeldenden genau diese Sitzung (`local`), nicht die Sitzungen
   auf anderen Geräten. Danach räumt der Browser Token, Erneuerungsschein,
   Adresse und Laufschritte weg (Nico).
6. **Die Seiten schicken Schutz-Kopfzeilen**: `X-Content-Type-Options: nosniff`,
   `Content-Security-Policy: frame-ancestors 'none'`, eine `Referrer-Policy`,
   die keine Pfade an fremde Herkunft gibt, und
   `Strict-Transport-Security`. Eine vollständige Content-Security-Policy
   kommt zuerst nur als `Content-Security-Policy-Report-Only`.
7. **Der Testserver hört nur auf `127.0.0.1`** (`next dev -H 127.0.0.1`).
8. **Vertagt bis vor den Livegang, ausdrücklich nicht jetzt gebaut:** eine
   echte Registrierung samt Antwort bei vorhandener Adresse (#1042, Teil 2),
   was bei ihr gespeichert wird, insbesondere die Zustimmung zu den AGB mit
   Zeitpunkt und Fassung (#297), „Passwort vergessen“ (#699), Löschen und
   Herausgeben der Daten mit Fristen für Verlauf, entfernte Dateien,
   Protokoll und Läufe, Fristen zuerst und mit Rechtsprüfung (#698), und eine
   Anmeldegrenze je Absender (#699, ADR 0397).

## Begründung

**An der Datenbank, weil der Dienst allein das Repository nicht kennt.** Der
Schalter im Dashboard ist eine Einstellung, die niemand im Repository sieht;
ADR 0067 hat ihn verlangt, und er stand trotzdem vom 2026-09-08 bis zum
2026-10-18 offen. Eine Regel in einer Migration ist geprüft
(`scripts/schema.mjs --pruefe`, `tests/isolation.test.ts`) und wandert mit
jeder Datenbank mit.

**An der Regel für das Anlegen, nicht in `intern.mandant()`.** `intern.mandant()`
steht in jeder Regel jeder Tabelle (ADR 0192, Punkt 1). Eine Prüfung dort
änderte alle Regeln zugleich, kostete in jeder Abfrage und sperrte ein
bestehendes Konto aus, dem die Kennzeichnung fehlt. Ohne Profil sieht ein
Konto nichts, weil jede Regel über `benutzer_id` auf `profil` zeigt; die eine
Stelle, an der ein Konto zu einem vollen wird, ist das Anlegen der Profilzeile.

**`app_metadata`, weil der Nutzer es nicht schreiben kann.** `user_metadata`
setzt jeder Angemeldete selbst; `app_metadata` nur der Dienstschlüssel, und den
hat nur das Anlegeskript.

**Zehn Zeichen (Lasse, Antwort 9), nicht zwölf.** Die Seite verspricht zehn
schon; zwölf hätte die Seite, das Skript und die bestehenden Passwörter
geändert, ohne dass ein Fremder sich anmelden kann.

**`local` (Lasse, Antwort 10).** Wer sich an einem Rechner abmeldet, will dort
abgemeldet sein, nicht auf seinem Telefon. Ein Abmelden überall braucht einen
eigenen Knopf und einen Anlass, etwa ein verlorenes Gerät.

**Report-Only zuerst.** Eine strenge Content-Security-Policy bricht still, was
sie nicht kennt: eingebettete Stile, Schriften, die Vorschau der Blätter über
signierte Adressen. Erst sehen, was sie melden würde, dann scharf stellen. Die
übrigen Kopfzeilen brechen nichts.

**Vertagen, weil es nur zwei Konten gibt.** Solange sich nur Lasse und Nico
anmelden können, schützt keine Registrierung, keine Zustimmung und kein
Löschweg jemanden. Gebaut ohne Rechtsprüfung, legten sie Felder an, deren
Bedeutung später nicht mehr stimmt (#297: ein Feld `datenschutz_akzeptiert`
für eine Kenntnisnahme). ADR 0016 nennt das Stufe C: vor dem ersten fremden
Vermieter.

## Verworfene Alternativen

**Die Kennzeichnung in `intern.mandant()` prüfen** (Vorschlag in #1175).
Siehe Begründung.

**Die Profilzeile nur durch das Anlegeskript entstehen lassen**, also gar kein
Anlegen durch den Nutzer. Das Profil entsteht heute beim ersten Speichern der
Einrichtung (ADR 0112); ein Umbau dorthin änderte den Weg durch die
Einrichtung für einen Fall, den die Kennzeichnung ebenso schließt.

**Mindestlänge 12** (Vorschlag in #699 und #1175). Siehe Begründung.

**Abmelden überall (`global`)** (Vorschlag in #699). Siehe Begründung.

**Die volle Content-Security-Policy sofort scharf.** Siehe Begründung.

**Die Registrierung jetzt bauen, weil die Seite „Konto erstellen“ dasteht.**
Das war schon in ADR 0067 verworfen und gilt weiter.

**Den Satz „Zugänge werden von Hand eingerichtet“ jetzt auf „Konto erstellen“
setzen** (drei Zeilen vom 2026-10-18 vor dem Bau). Mit dem Kommentar an #1042
vom selben Tag vertagt: die Seite erreicht ohne Registrierung niemand, der
nicht schon ein Konto hat.

## Folgen

- Eine Migration (Strang a2) trennt das Anlegen der Profilzeile aus
  `profil_eigenes` in eine eigene Regel in der Form aus ADR 0192, trägt die
  Kennzeichnung für die bestehenden Konten nach und entzieht `anon` die Rechte
  an `public`. Isolationstest im selben Commit (Regel 6): ein Konto ohne
  Kennzeichnung legt keine Profilzeile an.
- `scripts/lege-person-an.mjs` setzt die Kennzeichnung und verlangt zehn
  Zeichen.
- Eine neue Route zum Abmelden (vermutet `app/api/abmeldung/route.ts`) und das
  Aufräumen im Browser (`app/anbindung/http.ts`, Nico). Damit der Rückkehrer
  aus #1042, Teil 1, trotzdem auf „Anmelden“ landet, bleibt im Browser ein
  Merker ohne Adresse, dass hier schon jemand angemeldet war; das entscheidet
  Nico beim Bau.
- `next.config.ts` bekommt `headers()`. HSTS wirkt nur über HTTPS, am Rechner
  also nicht.
- `package.json`, Skript `dev`: `next dev -H 127.0.0.1`, mit
  `FREIGABE=ja` (Regel 7, Lasse, Antwort 12). Wer vom Telefon im WLAN testen
  will, startet den Server dafür eigens.
- Was Lasse im Dashboard setzt (Mindestlänge), lässt sich vom Repository aus
  nicht prüfen; es steht mit Datum in ADR 0008.
- 2026-10-21: `supabase/config.toml` steht jetzt auf `enable_signup = false`
  unter `[auth]` und `minimum_password_length = 10`. Unter `[auth.email]`
  bleibt `enable_signup = true`: die CLI schaltet damit die Anmeldung per
  E-Mail ganz ab, nicht nur die Registrierung.
  Bis dahin stand die lokale Datenbank noch auf offen und sechs Zeichen
  (Befund M5 der Sicherheitsprüfung vom 2026-10-20).

- 2026-10-22: Die Inhaltsrichtlinie wird durchgesetzt (`next.config.ts`),
  nicht mehr nur beobachtet. Vorher an einem Produktionsbuild mit dem Nachbau
  durchgegangen: 34 Seiten ohne Verstoß, das PDF im Rahmen aus einer
  blob:-Adresse nachgebaut, ohne Verstoß. Ein Produktionsbuild, der mit dem
  Server spricht, bricht ohne `NEXT_PUBLIC_SUPABASE_URL` ab, damit die Ablage
  in der Richtlinie nicht still fehlt. Befund M1 der Sicherheitsprüfung.

- 2026-10-30: Zwei Dinge aus Punkt 8 sind für den Testnutzer-Start
  vorgezogen, weil die Anwendung dafür online geht: die Anmeldegrenze je
  Absender und ein Link zum Passwort setzen, den Lasse selbst verschickt
  (ADR 0452). Registrierung, Zustimmung, Löschen und Herausgeben bleiben
  vertagt.

## Offene Punkte

- 2026-10-18: Die Mindestlänge 10 im Dashboard des gehosteten Projekts ist
  von Lasse zu setzen und danach an `/auth/v1/settings` nachzusehen.
- 2026-10-18: Der Erneuerungsschein liegt weiter im `localStorage` (ADR 0067,
  Offene Punkte); ein `httpOnly`-Cookie bleibt der richtige Ort.
- 2026-10-18: Wohin die Berichte der Content-Security-Policy gehen, ist nicht
  entschieden. Ohne Ziel stehen sie nur in der Konsole des Browsers.
- 2026-10-18: Wann der Livegang vorbereitet wird, ist nicht entschieden. Die
  Liste unter Punkt 8 ist dann der Anfang.
