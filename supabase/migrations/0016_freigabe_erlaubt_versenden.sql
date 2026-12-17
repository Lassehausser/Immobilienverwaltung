-- Berichtigt den Auslöser aus 0015.
--
-- Die erste Fassung hat jeden Statuswechsel aus geprueft heraus verboten,
-- ausser nach ersetzt. Damit war auch der Weg geprueft -> versendet gesperrt,
-- also genau der Schritt, den ADR 0002 als dritten nennt. Aufgefallen beim
-- ersten Lauf von tests/schnappschuss.test.ts.
--
-- 0015 ist bereits angewendet und wird nach Regel 4 nicht geaendert. Diese
-- Datei ersetzt die Funktion; der Auslöser selbst bleibt, wie er ist, und
-- zeigt danach auf die neue Fassung.
--
-- Was gilt: der Weg geht in eine Richtung.
--
--   entwurf   -> geprueft, ersetzt
--   geprueft  -> versendet, ersetzt
--   versendet -> ersetzt
--   ersetzt   -> nichts
--
-- Unveraenderlich ist ab geprueft der **Inhalt**, nicht der Zustand. Wer sich
-- vertan hat, ersetzt den Stand und rechnet neu.

create or replace function abrechnung_freigegeben_unveraenderlich()
returns trigger
language plpgsql
as $$
declare
  erlaubt text[];
begin
  if old.status not in ('geprueft', 'versendet') then
    return new;
  end if;

  erlaubt := case old.status
    when 'geprueft'  then array['geprueft', 'versendet', 'ersetzt']
    when 'versendet' then array['versendet', 'ersetzt']
  end;

  if not (new.status::text = any (erlaubt)) then
    raise exception
      'Aus dem Zustand % geht es nicht nach %. Moeglich waere: %.',
      old.status, new.status, array_to_string(erlaubt, ', ');
  end if;

  if new.ergebnis_snapshot is distinct from old.ergebnis_snapshot
     or new.zeitraum_von is distinct from old.zeitraum_von
     or new.zeitraum_bis is distinct from old.zeitraum_bis
     or new.objekt_id is distinct from old.objekt_id
     or new.engine_version is distinct from old.engine_version then
    raise exception
      'Der Stand einer freigegebenen Abrechnung ist unveraenderlich. Ersetze sie und rechne neu.';
  end if;

  return new;
end;
$$;
