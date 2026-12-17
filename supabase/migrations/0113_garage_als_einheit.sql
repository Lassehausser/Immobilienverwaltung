-- Migration 0113: die Garage als eigene Einheit mit eigenem Mietverhaeltnis.
--
-- ADR 0346: ein eigener Garagenvertrag wird ein eigenes Mietverhaeltnis an
-- einer Einheit mit der Nutzung `garage`, die bei keiner Verteilung der
-- Betriebskosten zaehlt, und wird mit dem Mietverhaeltnis der Wohnung
-- desselben Mieters verbunden. Die Betriebskosten der Garage sind eine
-- Pauschale: sie geht in die Sollmiete und wird nicht abgerechnet.
--
-- Der Bestand wird nicht umgewandelt (Lasse, 2026-10-10: er wird vor dem
-- naechsten Durchlauf geleert).


-- 1. Die Nutzung `garage` ------------------------------------------------------
--
-- Der neue Wert wird in dieser Datei nirgends benutzt: Postgres laesst einen
-- mit `add value` angelegten Wert erst nach dem Ende der Transaktion zu.

alter type nutzungsart add value if not exists 'garage';


-- 2. Die Verbindung zur Wohnung ------------------------------------------------

alter table mietverhaeltnis
  add column verbunden_mit uuid references mietverhaeltnis(id) on delete set null,
  add constraint mv_nicht_mit_sich_selbst check (verbunden_mit is null or verbunden_mit <> id);

create index mietverhaeltnis_verbunden_mit_idx on mietverhaeltnis (verbunden_mit);

comment on column mietverhaeltnis.verbunden_mit is
  'Nur am Mietverhaeltnis einer Garage: das Mietverhaeltnis der Wohnung '
  'desselben Mieters, mit dem es verbunden ist. Null: keine Verbindung, etwa '
  'bei einer Garage an einen Nachbarn. Endet die Wohnung, endet die Garage '
  'nicht von selbst; gefragt wird. ADR 0346.';

-- Die Zugriffsregel waechst um den dritten Verweis (ADR 0192, Punkt 4): auch
-- das verbundene Mietverhaeltnis muss dem Mandanten gehoeren. Sonst wie in
-- Migration 0059.
alter policy mietverhaeltnis_eigenes on mietverhaeltnis
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
    and (
      verbunden_mit is null
      or exists (
        select 1 from mietverhaeltnis w
        where w.id = verbunden_mit and w.benutzer_id = (select intern.mandant())
      )
    )
  );


-- 3. Die Betriebskostenpauschale ----------------------------------------------
--
-- Eine Art im Katalog der Sachen neben der Kaltmiete (Migration 0056). Dort
-- gilt schon, was die Pauschale braucht: Betrag je Mietstufe, im Abgleich der
-- Zahlungseingaenge, in keiner Betriebskostenabrechnung (ADR 0181, achte
-- Festlegung). Angenommen wird sie nur am Mietverhaeltnis einer Garage; das
-- prueft der Server.

insert into mietsache_art (code, bezeichnung, gruppe, sortierung) values
  ('betriebskostenpauschale', 'Betriebskostenpauschale', 'zuschlag', 140);
