-- Was beim Lesen eines Belegs herauskam, roh und geprueft.
--
-- Getrennt von beleg, weil ein Beleg mehrfach gelesen werden kann und die
-- Rohantwort des Anbieters gross ist. Ein Feld an beleg haette die Zeile bei
-- jeder Abfrage mitgeschleppt.
--
-- Der Vorschlag ist ausdruecklich NICHT die Kostenposition. Eine Modellantwort
-- kennt weder die Kostenart noch den Umlageschluessel; beides sind
-- Nutzerentscheidungen (ADR 0021, ADR 0028). Das Bestaetigen ist deshalb ein
-- eigener Schritt mit einer eigenen Route. Siehe ADR 0051.

create table beleg_extraktion (
  id              uuid primary key default gen_random_uuid(),
  benutzer_id     uuid not null references profil(id) on delete cascade,
  beleg_id        uuid not null references beleg(id) on delete cascade,

  -- Woher die Zahlen stammen. Die gueltige Liste steht in
  -- lib/beleg/verarbeitung.ts als Typ Herkunft und wird hier bewusst NICHT
  -- als Bedingung wiederholt: zwei Listen an zwei Orten laufen auseinander,
  -- und die Abweichung faellt genau dann auf, wenn sie schadet.
  herkunft        text not null,
  modell          text,

  rohantwort      jsonb,   -- unveraendert, wie der Anbieter geantwortet hat
  vorschlag       jsonb,   -- der geprueffte Beleg, GepruefterBeleg aus lib/beleg/pruefung.ts
  befunde         jsonb,   -- die Gegenrechnung nach ADR 0037
  konfidenz       numeric(3,2),

  -- Gesetzt, wenn der Aufruf gescheitert ist. Die Zeile entsteht trotzdem:
  -- die Datei liegt dann bereits im Bucket, und ein Beleg ohne jede Spur des
  -- Fehlversuchs saehe aus wie ein nie gelesener.
  fehler          text,

  erstellt_am     timestamptz not null default now()
);

create index on beleg_extraktion (beleg_id);

comment on table beleg_extraktion is
  'Ergebnis eines Lesevorgangs zu einem Beleg. Mehrere Zeilen je Beleg sind '
  'zulaessig: ein zweiter Versuch loescht den ersten nicht.';

alter table beleg_extraktion enable row level security;

-- Muster wie in 0011 und 0012: using prueft die eigene Spalte, with check
-- zusaetzlich den Elternschluessel. Postgres prueft Fremdschluessel intern mit
-- umgangener Zugriffsregel; ohne die exists-Unterabfrage koennte B eine
-- Extraktion an den Beleg von A haengen.
drop policy if exists beleg_extraktion_eigene on beleg_extraktion;

create policy beleg_extraktion_eigene on beleg_extraktion
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = auth.uid()
    )
  );

-- Ein hochgeladener Beleg hat noch keinen gelesenen Bruttobetrag.
--
-- bruttobetrag_cent war seit 0001 not null. Damit liess sich ein Beleg erst
-- anlegen, wenn der Betrag feststand — also nach dem Lesen. Der Weg
-- "erst ablegen, dann lesen" aus ADR 0050 braucht die Zeile aber vorher: geht
-- der Modellaufruf schief, ist die Datei sonst im Bucket und nirgends
-- verzeichnet.
--
-- Die Pflicht wandert an den Freigabezustand. Unbestaetigt darf ein Beleg
-- unvollstaendig sein, bestaetigt nicht. Das ist strenger als vorher, nicht
-- lockerer: bisher konnte ein Beleg mit vom_nutzer_geprueft = true jeden
-- anderen Pflichtwert vermissen lassen.
alter table beleg alter column bruttobetrag_cent drop not null;

alter table beleg add constraint beleg_geprueft_hat_bruttobetrag
  check (not vom_nutzer_geprueft or bruttobetrag_cent is not null);
