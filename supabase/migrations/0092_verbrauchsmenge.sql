-- =============================================================================
-- Selbst abgelesene Wassermengen je Wohnung. ADR 0289, Issue #671.
--
-- Der Schluessel `verbrauch` verteilt eine Rechnung im Verhaeltnis der
-- abgelesenen Mengen. Eintragen liessen die sich bis hierher nirgends:
-- `zaehler` und `zaehlerstand` aus 0001 haben keine Zugriffsregel (ADR 0007),
-- und der Server uebergab dem Rechenkern nie Mengen.
--
-- **Mengen und keine Zaehlerstaende** (ADR 0289, Punkt 2): der Vermieter
-- traegt ein, was die Wohnung verbraucht hat, nicht was die Uhr zeigt. Eine
-- Zaehlerverwaltung mit Wechsel und Eichfrist braucht dafuer niemand.
--
-- **Je Haus und Abrechnungsjahr, nicht je Rechnung** (Punkt 3): dieselben
-- Kubikmeter gelten fuer Wasser und Abwasser, auch wenn die Gemeinde das
-- Abwasser mit einem eigenen Bescheid abrechnet. Abgelesen wird einmal im
-- Jahr, und einmal wird eingetragen. Das Jahr als Zahl wie bei `vorwegabzug`
-- (0048), aus demselben Grund: das Wirtschaftsjahr steht an `objekt`.
--
-- **`einheit_id` null ist der Hauptzaehler des Hauses** (Punkt 4), wie bei
-- `zaehler` aus 0001. Freiwillig, einmal je Haus und Jahr, ohne Zeitraum.
--
-- **`nutzung_von`, `nutzung_bis`**: bei einem Mieterwechsel mit
-- Zwischenablesung steht die Wohnung einmal je Nutzungszeitraum da, wie die
-- Betraege des Messdienstes seit 0090 (ADR 0291). Ohne Zeitraum gilt die
-- Menge fuer das ganze Jahr, und der Rechenkern teilt ihren Anteil nach Tagen
-- (Punkt 6). Beide oder keiner, und die Zeitraeume einer Wohnung
-- ueberschneiden sich nicht -- derselbe Ausschluss wie in 0090.
--
-- **In Litern**, als ganze Zahl: 42,5 Kubikmeter sind 42.500 Liter. Der
-- Rechenkern verteilt nach ganzen Zahlen (`verteile` in geld.ts), und eine
-- Wasseruhr zeigt drei Nachkommastellen.
--
-- Regel 6: Zugriffsregel in der Form aus ADR 0192 und Isolationstest im
-- selben Commit; der Ausloeser des Verlaufs wie auf jeder Tabelle (ADR 0265).
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

create table verbrauchsmenge (
  id             uuid primary key default gen_random_uuid(),
  benutzer_id    uuid not null references profil(id) on delete cascade,
  objekt_id      uuid not null references objekt(id) on delete cascade,
  jahr           integer not null,
  einheit_id     uuid references einheit(id) on delete cascade,
  nutzung_von    date,
  nutzung_bis    date,
  menge_liter    integer not null,
  eingetragen_am timestamptz not null default now(),

  constraint vm_jahr_plausibel check (jahr between 1900 and 2200),
  constraint vm_menge_nicht_negativ check (menge_liter >= 0),
  constraint vm_nutzung_beide_oder_keiner check (
    (nutzung_von is null) = (nutzung_bis is null)
  ),
  constraint vm_nutzung_in_ordnung check (
    nutzung_von is null or nutzung_bis >= nutzung_von
  ),
  -- Der Hauptzaehler gilt fuer das Haus und das ganze Jahr.
  constraint vm_hauptzaehler_ohne_nutzung check (
    einheit_id is not null or nutzung_von is null
  ),
  -- Ohne Zeitraum belegt eine Menge das ganze Jahr (`daterange(null, null)`
  -- ist unbegrenzt). Beim Hauptzaehler greift `=` auf null nie; fuer ihn gilt
  -- der Index darunter.
  constraint vm_je_wohnung_und_nutzung_einmal exclude using gist (
    objekt_id with =,
    jahr with =,
    einheit_id with =,
    daterange(nutzung_von, nutzung_bis, '[]') with &&
  )
);

create unique index vm_hauptzaehler_einmal on verbrauchsmenge (objekt_id, jahr)
  where einheit_id is null;

create index verbrauchsmenge_objekt_id_idx on verbrauchsmenge (objekt_id, jahr);
create index verbrauchsmenge_benutzer_id_idx on verbrauchsmenge (benutzer_id);
create index verbrauchsmenge_einheit_id_idx on verbrauchsmenge (einheit_id);

comment on table verbrauchsmenge is
  'Selbst abgelesene Wassermengen je Haus, Abrechnungsjahr und Wohnung, fuer '
  'den Schluessel verbrauch. Gelten fuer Wasser und Abwasser. einheit_id null '
  'ist der Hauptzaehler. ADR 0289.';

comment on column verbrauchsmenge.menge_liter is
  'Was die Wohnung im Jahr oder im Nutzungszeitraum verbraucht hat, in Litern. '
  'Null ist zulaessig: eine Wohnung ohne Verbrauch.';

comment on column verbrauchsmenge.nutzung_von is
  'Beginn des Zeitraums bei einem Mieterwechsel mit Zwischenablesung. Leer: '
  'die Menge gilt fuer das ganze Jahr und wird nach Tagen geteilt (ADR 0289).';

comment on column verbrauchsmenge.nutzung_bis is
  'Ende des Nutzungszeitraums, wie nutzung_von.';


-- --- Zugriff ------------------------------------------------------------------

alter table verbrauchsmenge enable row level security;

create policy verbrauchsmenge_eigene on verbrauchsmenge
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
      )
    )
  );


-- --- Verlauf (ADR 0265) -------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.verbrauchsmenge
  for each row execute function intern.halte_vorher_fest();
