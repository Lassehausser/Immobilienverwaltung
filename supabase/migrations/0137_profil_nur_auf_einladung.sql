-- =============================================================================
-- Ein Profil entsteht nur fuer ein Konto, das der Betreiber angelegt hat.
-- ADR 0396, Issue #1175 Punkt 2.
--
-- Bis hierher liess `profil_eigenes` (Migration 0001, Form aus 0059) jeden
-- Angemeldeten seine eigene Profilzeile anlegen, und `speichereProfil` tut das
-- beim ersten Speichern per `upsert`. Wer an ein Konto kam, ohne eingeladen zu
-- sein -- solange die Registrierung offen war, mit Projektadresse und
-- oeffentlichem Schluessel --, hatte damit nach einem Speichern ein volles
-- Konto. ADR 0067 hatte den Schaden damit begrenzt, dass so ein Konto kein
-- Profil hat; seit das Profil beim ersten Speichern entsteht, traegt das nicht
-- mehr.
--
-- Die Registrierung ist seit dem 2026-10-18 im Dashboard aus. Diese Migration
-- ist die zweite Sicherung dahinter: ohne Kennzeichnung kein Profil, und ohne
-- Profil greift keine Zugriffsregel, weil jede Zeile auf `profil(id)` zeigt.
--
-- **Die Kennzeichnung** ist `eingeladen: true` in `auth.users.raw_app_meta_data`
-- (in der Schnittstelle `app_metadata`). Setzen kann sie nur der
-- Dienstschluessel: ein Nutzer aendert ueber `auth.updateUser` allein seine
-- `user_metadata`. `scripts/lege-person-an.mjs` setzt sie beim Anlegen.
--
-- **Nur am Anlegen, nicht in `intern.mandant()`.** Eine zusaetzliche Regel
-- `as restrictive` fuer `insert`: sie gilt neben `profil_eigenes` und muss
-- zusaetzlich erfuellt sein. `profil_eigenes` bleibt, wie sie ist; Lesen,
-- Aendern und Loeschen des eigenen Profils gehen wie bisher. Ein `upsert`
-- prueft die Regeln fuers Anlegen auch dann, wenn die Zeile schon steht:
-- Postgres haelt die vorgeschlagene Zeile gegen sie, bevor es nach einem
-- Konflikt sucht. Ein Konto mit Profil, aber ohne Kennzeichnung, koennte sein
-- Profil per `upsert` deshalb nicht mehr aendern; `speichereProfil` aendert
-- darum zuerst und legt nur an, wenn keine Zeile da ist (ADR 0396). In
-- `intern.mandant()` haette die Sperre jede Regel jeder Tabelle getroffen,
-- auch fuer Konten, die schon ein Profil haben.
--
-- **Gelesen wird an `auth.users` und nicht am Anmeldezeichen.** Das Zeichen
-- traegt `app_metadata` auch, aber in der Fassung seiner Ausstellung; eine
-- nachgetragene Kennzeichnung gilt dort erst nach der naechsten Erneuerung.
-- Die Funktion liest die Zeile des Kontos und sagt nur Ja oder Nein, nach dem
-- Muster von `intern.beleg_kopf_gehoert_mir` (ADR 0192, Punkt 4 und 5).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: keine neue Tabelle; die neue Regel an `profil` pruefen
-- die Faelle unter "Profil nur auf Einladung" in tests/isolation.test.ts.
-- =============================================================================


-- 1. Ob das angemeldete Konto eingeladen ist ------------------------------------
--
-- `security definer`, weil `authenticated` `auth.users` nicht lesen darf, und
-- deshalb in `intern` (ADR 0192, Punkt 5). Wessen Konto, sagt auch hier
-- `intern.mandant()`: das Profil traegt dieselbe Kennung.

create function intern.eingeladen()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select u.raw_app_meta_data ->> 'eingeladen' = 'true'
    from auth.users u
    where u.id = intern.mandant()
  ), false)
$$;

revoke all on function intern.eingeladen() from public, anon;
grant execute on function intern.eingeladen() to authenticated;

comment on function intern.eingeladen() is
  'Ob das angemeldete Konto vom Betreiber angelegt ist: eingeladen = true in '
  'auth.users.raw_app_meta_data, gesetzt nur mit dem Dienstschluessel '
  '(scripts/lege-person-an.mjs). Traegt die Regel profil_anlegen_nur_eingeladen. '
  'ADR 0396.';


-- 2. Die Regel ------------------------------------------------------------------

create policy profil_anlegen_nur_eingeladen on profil
  as restrictive
  for insert
  to authenticated
  with check ((select intern.eingeladen()));

comment on policy profil_anlegen_nur_eingeladen on profil is
  'Zusaetzlich zu profil_eigenes: eine Profilzeile legt nur ein eingeladenes '
  'Konto an. Aendern und Lesen bleiben bei profil_eigenes. ADR 0396, Issue #1175.';


-- 3. Die Konten, die es schon gibt ----------------------------------------------
--
-- Jedes vorhandene echte Konto bekommt die Kennzeichnung einmal, **die
-- Testkonten nicht** (Lasse am 2026-10-18). Gezaehlt am selben Tag: 595
-- Konten, 593 davon mit einer Adresse auf `@example.invalid`; ihre Passwoerter
-- folgen in tests/isolation.test.ts einem Muster aus der Adresse, wer die
-- Adresse kennt, kennt das Passwort. Sie bekommen deshalb kein Recht, ein
-- Profil anzulegen. Ein Test, der ein Konto braucht, das sein Profil selbst
-- anlegt, setzt die Kennzeichnung beim Anlegen selbst (tests/isolation.test.ts,
-- tests/profil.test.ts, tests/ausgang.test.ts); die uebrigen legen das Profil
-- mit dem Dienstschluessel an. Alle echten und nicht nur die mit Profil: das
-- Zuruecksetzen eines Kontos (Migration 0083) loescht das Profil, und das
-- Konto legt es beim naechsten Durchlauf wieder an.
--
-- Darf die Migration `auth.users` nicht schreiben, bricht sie nicht ab, sondern
-- meldet es; dann traegt `scripts/lege-person-an.mjs <adresse> <name>` die
-- Kennzeichnung je Konto nach. In der wegwerfbaren Datenbank der CI gibt es
-- noch kein Konto, dort aendert dieser Schritt nichts.

do $$
begin
  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"eingeladen": true}'::jsonb
   where coalesce(raw_app_meta_data ->> 'eingeladen', '') <> 'true'
     and lower(coalesce(email, '')) not like '%@example.invalid';
exception when insufficient_privilege then
  raise notice 'auth.users ist hier nicht zu schreiben; die Kennzeichnung traegt scripts/lege-person-an.mjs je Konto nach.';
end $$;
