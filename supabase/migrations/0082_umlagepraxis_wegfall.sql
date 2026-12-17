-- =============================================================================
-- Was aus der Umlagepraxis eines Hauses weggefallen ist, und warum.
-- ADR 0263, Issue #570.
--
-- Seit ADR 0263 laesst sich das Haus einer uebernommenen eigenen Abrechnung
-- berichtigen. Wechselt es, fallen beim alten Haus die Zeilen der
-- `umlagepraxis` weg, deren Quelle (`quelle_beleg_id`) dieses Blatt ist: eine
-- Praxis, die aus der Abrechnung eines anderen Hauses stammt, ist hier
-- schlicht falsch. Die naechste Betriebskostenabrechnung des alten Hauses soll
-- das sagen und um neue Verteilerschluessel bitten (Punkt 5).
--
-- **Festgehalten, weil die Loeschung sonst spurlos waere.** Nach dem Wegfall
-- steht in `umlagepraxis` nichts mehr, und aus dem, was fehlt, laesst sich
-- nicht ablesen, dass vorher etwas da war. Das Protokoll haelt fest, was
-- geschah, aber keine Abfrage des Produkts liest es (ADR 0263, Verworfene
-- Alternativen). Diese Tabelle liest die Abrechnungspruefung
-- (`ladePruefung` in lib/server/pruefung.ts).
--
-- **Je weggefallener Zeile eine Zeile**, mit dem, was sie sagte: Kostenart,
-- Jahr, Schluessel und Grundanteil. Dazu das Blatt und das neue Haus als
-- Grund, und der Zeitpunkt. `gilt_ab_jahr` und `grundanteil_hundertstel`
-- nennt ADR 0263 nicht ausdruecklich; sie gehoeren zur weggefallenen Aussage
-- wie der Schluessel selbst, und am Jahr misst die Pruefung, ob fuer die
-- Kostenart wieder eine Praxis besteht.
--
-- **Ob der Hinweis noch steht, wird gerechnet, nicht hier gefuehrt.** Er
-- steht, bis fuer das alte Haus eine Abrechnung ueber den Entwurf hinaus ist
-- oder fuer jede genannte Kostenart wieder eine Praxis besteht. Beides steht
-- in anderen Tabellen; eine Spalte "erledigt" hier waere eine zweite Stelle
-- fuer dieselbe Aussage, und die zweite ist die, die veraltet.
--
-- **Nur einfuegen und lesen**, wie `feldabgleich` (0055) und
-- `zuordnungsabgleich` (0060): was weggefallen ist, wird nicht nachtraeglich
-- anders. Das Loeschen des Kontos nimmt die Zeilen mit (`cascade` ueber
-- `profil`), das Loeschen des alten Hauses ebenso -- dann gibt es keine
-- Pruefung mehr, die den Hinweis zeigen koennte.
--
-- **Blatt und neues Haus duerfen verschwinden** (`set null`): der Wegfall
-- bleibt wahr, auch wenn sein Grund spaeter entfernt wird. Die Kostenart
-- ohne Regel beim Loeschen, wie in `umlagepraxis` (0039).
--
-- AGENTS.md Regel 6: Zugriffsregel unten in der Form aus ADR 0192,
-- Isolationstest in tests/isolation.test.ts, Abschnitt "Wegfall der
-- Umlagepraxis", im selben Commit.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

create table umlagepraxis_wegfall (
  id                      uuid primary key default gen_random_uuid(),
  benutzer_id             uuid not null references profil(id) on delete cascade,

  -- Das alte Haus: hier galt die Praxis, und hier faellt sie weg.
  objekt_id               uuid not null references objekt(id) on delete cascade,

  -- Was die weggefallene Zeile sagte.
  kostenart_id            uuid not null references kostenart(id),
  gilt_ab_jahr            integer not null,
  schluessel              umlageschluessel not null,
  grundanteil_hundertstel integer,

  -- Der Grund: dieses Blatt gehoert jetzt zu jenem Haus.
  beleg_id                uuid references beleg(id) on delete set null,
  neues_objekt_id         uuid references objekt(id) on delete set null,

  weggefallen_am          timestamptz not null default now(),

  constraint upw_jahr_plausibel check (gilt_ab_jahr between 1900 and 2200),
  constraint upw_grundanteil_in_spanne check (
    grundanteil_hundertstel is null
    or grundanteil_hundertstel between 0 and 10000
  ),
  -- Ein Wegfall hat ein anderes Haus als Grund, nie dasselbe.
  constraint upw_anderes_haus check (
    neues_objekt_id is null or neues_objekt_id <> objekt_id
  )
);

-- ADR 0192, Punkt 6: jeder Fremdschluessel hat einen Index. Die Pruefung liest
-- je altem Haus, deshalb dort mit dem Zeitpunkt.
create index umlagepraxis_wegfall_objekt_id_idx on umlagepraxis_wegfall (objekt_id, weggefallen_am);
create index umlagepraxis_wegfall_benutzer_id_idx on umlagepraxis_wegfall (benutzer_id);
create index umlagepraxis_wegfall_kostenart_id_idx on umlagepraxis_wegfall (kostenart_id);
create index umlagepraxis_wegfall_beleg_id_idx on umlagepraxis_wegfall (beleg_id);
create index umlagepraxis_wegfall_neues_objekt_id_idx on umlagepraxis_wegfall (neues_objekt_id);

alter table umlagepraxis_wegfall enable row level security;

create policy umlagepraxis_wegfall_eigene_lesen on umlagepraxis_wegfall
  for select
  to authenticated
  using (benutzer_id = (select intern.mandant()));

-- `with check` prueft jeden Verweis auf Bestand mit Eigentuemer (ADR 0035,
-- ADR 0192 Punkt 4): Postgres prueft Fremdschluessel an der Zugriffsregel
-- vorbei, und ohne die Unterabfragen koennte B einen Wegfall an ein Haus, ein
-- Blatt oder eine eigene Kostenart von A haengen. Die Kostenart wie bei
-- `umlagepraxis_eigene`: der Systemkatalog gehoert niemandem.
create policy umlagepraxis_wegfall_eigene_schreiben on umlagepraxis_wegfall
  for insert
  to authenticated
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
    and (
      neues_objekt_id is null
      or exists (
        select 1 from objekt o
        where o.id = neues_objekt_id and o.benutzer_id = (select intern.mandant())
      )
    )
  );

comment on table umlagepraxis_wegfall is
  'Je Zeile der Umlagepraxis, die beim alten Haus weggefallen ist, weil ihr '
  'Blatt (eine uebernommene eigene Abrechnung) jetzt zu einem anderen Haus '
  'gehoert: was sie sagte, das Blatt, das neue Haus, der Zeitpunkt. Die '
  'Abrechnungspruefung des alten Hauses nennt den Wegfall. Nur einfuegen und '
  'lesen. ADR 0263, Migration 0082. Geschrieben aus '
  'lib/server/eigene-abrechnung.ts (berichtigeAbrechnung).';

comment on column umlagepraxis_wegfall.objekt_id is
  'Das alte Haus, bei dem die Praxis weggefallen ist.';

comment on column umlagepraxis_wegfall.neues_objekt_id is
  'Das Haus, zu dem das Blatt jetzt gehoert. Null, wenn es inzwischen '
  'entfernt wurde.';
