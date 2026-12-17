-- =============================================================================
-- Feedback: was ein Tester uns im System sagt, an einem Element oder
-- allgemein. ADR 0442, Issue #1429.
--
-- Tester, die allein weiterarbeiten (ADR 0438), hatten keinen Weg, uns im
-- System zu sagen, was sie stoert. Lasse, 2026-10-29: ein Knopf „Feedback“;
-- danach ein Textfeld, oder mit der Maus ein Element waehlen und dort
-- schreiben.
--
-- **Eine Zeile je Feedback.** Der Text, die Seite, das gewaehlte Element
-- (Beschriftung, Art, Lage), die Fenstergroesse, die Uhr des Geraets und der
-- Verweis auf das letzte Paket der Klickspur (Migration 0148), damit zu sehen
-- ist, was davor geschah. Ohne Element ist es allgemeines Feedback.
--
-- **Kein Fremdschluessel auf `klickspur`.** Die Spur wird nach einem Jahr
-- geloescht (ADR 0441), das Feedback nicht unbedingt mit ihr; und das Paket
-- mit dieser Folge kann noch unterwegs sein, wenn das Feedback ankommt. Der
-- Verweis ist Sitzung und Folge, wie die Spur selbst sie fuehrt.
--
-- **Schreiben ja, lesen nie**, wie bei `klickspur`. Ein Konto legt nur eigene
-- Zeilen an. Gelesen wird mit dem Dienstschluessel, am eigenen Rechner
-- (scripts/feedback.mjs). Auf GitHub geht nur die Zahl (ADR 0442, Punkt 4).
--
-- **Der Verlauf.** Der Ausloeser `verlauf_haelt_fest` ist Pflicht (ADR 0265)
-- und schreibt nur, wenn wir mit dem Dienstschluessel loeschen. Wer das tut,
-- raeumt die Eintraege zu `feedback` im Verlauf mit ab.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit, die Faelle
-- unter "Feedback" in tests/isolation.test.ts.
-- =============================================================================

create table feedback (
  id                 uuid primary key default gen_random_uuid(),
  benutzer_id        uuid not null references profil(id) on delete cascade,

  text               text not null,
  -- Der Pfad der Seite, ohne Rechner und ohne Suchteil.
  seite              text not null,
  -- Das gewaehlte Element: { beschriftung, art, lage: { x, y, breite, hoehe } }.
  -- Null heisst allgemeines Feedback.
  element            jsonb,
  -- { breite, hoehe } des Fensters in Pixeln.
  fenster            jsonb,

  -- Der Verweis auf die Klickspur: die Sitzung und die Folge des letzten
  -- Pakets vor dem Feedback. Beide oder keines.
  klickspur_sitzung  uuid,
  klickspur_folge    integer,

  -- Die Uhr des Geraets beim Senden, und die der Datenbank beim Empfang.
  geraet_zeit        timestamptz,
  erstellt_am        timestamptz not null default now(),

  constraint feedback_text_nicht_leer check (length(btrim(text)) > 0),
  constraint feedback_text_begrenzt check (length(text) <= 5000),
  constraint feedback_seite_begrenzt check (length(seite) <= 500),
  constraint feedback_element_objekt check (element is null or jsonb_typeof(element) = 'object'),
  constraint feedback_fenster_objekt check (fenster is null or jsonb_typeof(fenster) = 'object'),
  constraint feedback_klickspur_beides check (
    (klickspur_sitzung is null) = (klickspur_folge is null)
    and (klickspur_folge is null or klickspur_folge >= 0)
  )
);

create index feedback_je_konto on feedback (benutzer_id, erstellt_am);
create index feedback_nach_eingang on feedback (erstellt_am);

alter table feedback enable row level security;

create policy feedback_eigenes_anlegen on feedback
  for insert
  to authenticated
  with check (benutzer_id = (select intern.mandant()));

-- Wie bei `klickspur` (Migration 0148): lesen, aendern und loeschen haelt Row
-- Level Security ohnehin auf, TRUNCATE nicht.
revoke select, update, delete, truncate, trigger, references on feedback from anon, authenticated;
revoke insert on feedback from anon;

create trigger verlauf_haelt_fest
  before update or delete on public.feedback
  for each row execute function intern.halte_vorher_fest();

comment on table feedback is
  'Feedback eines Kontos im System, an einem gewaehlten Element oder allgemein, '
  'mit Seite, Fenster und Verweis auf die Klickspur. Ein Konto legt nur eigene '
  'Zeilen an und liest keine; gelesen wird mit scripts/feedback.mjs. ADR 0442, '
  'Issue #1429.';
