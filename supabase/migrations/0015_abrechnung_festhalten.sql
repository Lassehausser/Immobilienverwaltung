-- Die Abrechnung bekommt ihre Zugriffsregeln und einen Freigabeweg.
--
-- `abrechnung` und `abrechnung_position` standen seit 0001 mit Row Level
-- Security und ohne Regel da — der sichere Ausgangszustand nach ADR 0007.
-- Solange nichts gerechnet wurde, war das folgenlos. Mit ADR 0047 rechnet der
-- Server, und was er ausrechnet, muss festgehalten werden koennen, sonst gibt
-- es kein Dokument, das freigegeben werden koennte.
--
-- Damit greift Regel 8: kein Dokument verlaesst das System ohne Freigabe, und
-- der Uebergang zu geprueft ist immer eine Nutzerhandlung. Der Enum kennt die
-- vier Zustaende seit 0001 und seit 0009 unter den heutigen Namen: entwurf,
-- geprueft, versendet, ersetzt. Was gefehlt hat, war die Sperre dagegen, einen
-- freigegebenen Stand nachtraeglich zu aendern.

drop policy if exists abrechnung_eigene on abrechnung;

create policy abrechnung_eigene on abrechnung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );

drop policy if exists abrechnung_position_eigene on abrechnung_position;

create policy abrechnung_position_eigene on abrechnung_position
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from abrechnung a
      where a.id = abrechnung_id and a.benutzer_id = auth.uid()
    )
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid()
    )
  );

-- Ein freigegebener Stand aendert sich nicht mehr.
--
-- Das ist eine Datenbankregel und keine Anwendungsregel, weil eine
-- Anwendungsregel voraussetzt, dass jeder Schreibweg sie kennt. ADR 0007 nennt
-- genau diesen Fall unter Punkt 2 als Beispiel dafuer, wo getrennte Rechte je
-- Operation noetig sind.
--
-- Der Weg zurueck bleibt offen: entwurf -> geprueft -> versendet, und aus
-- jedem Zustand nach ersetzt. Wer sich vertan hat, ersetzt den Stand und
-- rechnet neu; er aendert ihn nicht.
create or replace function abrechnung_freigegeben_unveraenderlich()
returns trigger
language plpgsql
as $$
begin
  if old.status in ('geprueft', 'versendet') then
    if new.status is distinct from old.status and new.status <> 'ersetzt' then
      raise exception
        'Eine Abrechnung im Zustand % kann nur noch auf ersetzt gehen, nicht auf %.',
        old.status, new.status;
    end if;
    if new.ergebnis_snapshot is distinct from old.ergebnis_snapshot
       or new.zeitraum_von is distinct from old.zeitraum_von
       or new.zeitraum_bis is distinct from old.zeitraum_bis
       or new.objekt_id is distinct from old.objekt_id then
      raise exception
        'Der Stand einer freigegebenen Abrechnung ist unveraenderlich. Ersetze sie und rechne neu.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists abrechnung_freigabe_haelt on abrechnung;

create trigger abrechnung_freigabe_haelt
  before update on abrechnung
  for each row
  execute function abrechnung_freigegeben_unveraenderlich();

comment on trigger abrechnung_freigabe_haelt on abrechnung is
  'Regel 8: der Uebergang zu geprueft ist eine Nutzerhandlung, und danach ist '
  'der Stand fest. Siehe ADR 0054.';
