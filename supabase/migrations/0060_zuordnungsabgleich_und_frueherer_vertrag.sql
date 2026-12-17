-- =============================================================================
-- Haus und Wohnung wiedererkennen: der Messwert und der fruehere Vertrag
--
-- Nach ADR 0213, Issue #432. Zwei Dinge, die zusammen entstehen und zusammen
-- gebraucht werden.
--
-- **1. Der Zuordnungsabgleich.** Seit ADR 0213 schlaegt der Server vor,
-- welches vorhandene Haus und welche vorhandene Wohnung ein Mietvertrag meint,
-- auch wenn der Strassenname nur ungefaehr passt. Die Schwellen dafuer --
-- wie viele Lesefehler im Namensteil, welche Lagen als gleich gelten -- sind
-- gesetzt und nicht gemessen. Diese Tabelle haelt je Uebernahme fest, was
-- gelesen wurde, was vorgeschlagen war, was der Vermieter gewaehlt hat und
-- wie weit das auseinanderlag. Daran lassen sich die Schwellen spaeter
-- nachstellen.
--
-- Der wertvollste Messpunkt ist der **verpasste Vorschlag**: kein Vorschlag,
-- aber der Vermieter waehlt ein vorhandenes Haus. Er zeigt, wo die Schwelle zu
-- eng ist. Deshalb entsteht auch dann eine Zeile, wenn nichts vorgeschlagen
-- war.
--
-- **Getrennt von `feldabgleich`.** Jener misst je Feld, ob das Modell richtig
-- gelesen hat. Hier geht es um eine Folgerung aus zwei Zeilen -- dem
-- Gelesenen und dem Bestand --, und die Spalten sind andere: Lesefehler im
-- Namensteil, die zurueckgefuehrte Endung. ADR 0173 haelt den Feldabgleich
-- bei der Wahl eines vorhandenen Hauses ausdruecklich leer ("wer ein
-- vorhandenes waehlt, hat die gelesene Anschrift uebergangen, nicht
-- bestaetigt"); genau diese Luecke schliesst diese Tabelle.
--
-- Keine Verweise auf `objekt` oder `einheit`: festgehalten wird der Wortlaut,
-- wie er beim Uebernehmen dastand. Ein Haus, das spaeter umbenannt oder
-- geloescht wird, soll den Messwert nicht mitnehmen oder aendern.
--
-- Wie beim Feldabgleich gibt es nur `select` und `insert`: ein Messwert, der
-- sich nachtraeglich aendern laesst, ist keiner.
--
-- **2. Der fruehere Vertrag.** Ein Mietvertrag, der aelter ist als ein
-- Mietverhaeltnis derselben Wohnung, dessen Beginn vor dem Stichtag liegt
-- (1. Januar des Vorjahres), wird nicht uebernommen. Er bleibt als Dokument
-- stehen, gekennzeichnet, und wirkt auf nichts. Die Kennzeichnung ist diese
-- Spalte. Sie ist kein Zustand neben `vom_nutzer_geprueft`: der Vertrag bleibt
-- ungeprueft, weil niemand seine Werte angesehen hat.
--
-- AGENTS.md Regel 6: Zugriffsregel unten in der Form aus ADR 0192,
-- Isolationstest in tests/isolation.test.ts, Abschnitt "Zuordnungsabgleich",
-- im selben Commit.
-- =============================================================================

create table zuordnungsabgleich (
  id              uuid primary key default gen_random_uuid(),
  benutzer_id     uuid not null references profil(id) on delete cascade,

  -- Der Kopf des Dokuments (ADR 0088), nicht die einzelne Seite.
  beleg_id        uuid not null references beleg(id) on delete cascade,

  -- haus oder wohnung.
  art             text not null,

  -- Vier Wortlaute. Beim Haus die Anschrift als eine Zeile ("Brakonistrasse 5,
  -- 12345"), bei der Wohnung die Lage mit dem Geschoss ("UG links").
  --
  --   gelesen        was der Vertrag nennt
  --   vorgeschlagen  was der Server vorgeschlagen hat. Null: nichts.
  --   gewaehlt       das vorhandene, das der Vermieter gewaehlt hat. Null: neu.
  --   eingegeben     was er fuer ein neues eingetippt hat. Null: keines neu.
  gelesen         text,
  vorgeschlagen   text,
  gewaehlt        text,
  eingegeben      text,

  -- Was daraus geworden ist:
  --   bestaetigt               vorgeschlagen und so gewaehlt
  --   anders_gewaehlt          vorgeschlagen, aber ein anderes vorhandenes gewaehlt
  --   getrennt                 vorgeschlagen, aber ein neues angelegt
  --   ohne_vorschlag_gewaehlt  nichts vorgeschlagen, ein vorhandenes gewaehlt
  --   ohne_vorschlag_neu       nichts vorgeschlagen, ein neues angelegt
  ausgang         text not null,

  -- Beim Haus: Lesefehler im Namensteil zwischen gelesen und dem gewaehlten
  -- oder, wenn neu, dem vorgeschlagenen. Null: nicht vergleichbar oder nichts
  -- da. Bei der Wohnung stets null.
  fehler_name     smallint,

  -- Die Endung, wie sie gelesen wurde, und die bekannte, auf die sie
  -- zurueckgefuehrt wurde ("strafse", "strasse"). Beide null, wenn nichts
  -- zurueckgefuehrt wurde.
  endung_gelesen  text,
  endung_gesetzt  text,

  -- Der Satz, den der Vermieter als Grund gesehen hat.
  grund           text,

  erstellt_am     timestamptz not null default now(),

  constraint zuordnungsabgleich_art_bekannt check (art in ('haus', 'wohnung')),
  constraint zuordnungsabgleich_ausgang_bekannt check (ausgang in (
    'bestaetigt', 'anders_gewaehlt', 'getrennt', 'ohne_vorschlag_gewaehlt', 'ohne_vorschlag_neu'
  )),
  constraint zuordnungsabgleich_fehler_nicht_negativ check (fehler_name is null or fehler_name >= 0)
);

-- ADR 0192, Punkt 6: jeder Fremdschluessel hat einen Index.
create index zuordnungsabgleich_beleg_id_idx on zuordnungsabgleich (beleg_id, erstellt_am);
create index zuordnungsabgleich_benutzer_id_idx on zuordnungsabgleich (benutzer_id);

alter table zuordnungsabgleich enable row level security;

create policy zuordnungsabgleich_eigene_lesen on zuordnungsabgleich
  for select
  to authenticated
  using (benutzer_id = (select intern.mandant()));

-- `with check` prueft zusaetzlich den Elternschluessel (ADR 0035): Postgres
-- prueft Fremdschluessel an der Zugriffsregel vorbei, und ohne die
-- Unterabfrage koennte B einen Abgleich an den Beleg von A haengen.
create policy zuordnungsabgleich_eigene_schreiben on zuordnungsabgleich
  for insert
  to authenticated
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
  );

comment on table zuordnungsabgleich is
  'Je Uebernahme eines Mietvertrags und je Haus und Wohnung: was gelesen, was '
  'vorgeschlagen und was gewaehlt wurde, und wie weit das auseinanderlag. Auch '
  'ohne Vorschlag, als Messpunkt fuer die Schwellen aus ADR 0213. Nur '
  'einfuegen und lesen. Geschrieben aus lib/server/wiedererkennung.ts.';

comment on column zuordnungsabgleich.ausgang is
  'bestaetigt, anders_gewaehlt, getrennt, ohne_vorschlag_gewaehlt oder '
  'ohne_vorschlag_neu.';

-- --- Der fruehere Vertrag ---------------------------------------------------

alter table beleg add column frueherer_vertrag boolean not null default false;

comment on column beleg.frueherer_vertrag is
  'Ein Mietvertrag, der nicht uebernommen wurde, weil ein juengeres '
  'Mietverhaeltnis derselben Wohnung vor dem Stichtag begann (ADR 0213, '
  'Punkt 4). Er bleibt ungeprueft, traegt sein Haus und wirkt auf nichts.';
