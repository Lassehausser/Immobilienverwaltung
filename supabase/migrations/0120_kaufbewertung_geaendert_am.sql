-- =============================================================================
-- Kaufbewertung: die Datenbank setzt geaendert_am, nicht der Server. ADR 0349.
--
-- Migration 0119 laesst `erstellt_am` von der Datenbank setzen und
-- `geaendert_am` beim Aendern vom Server (lib/server/kaufbewertung.ts). Zwei
-- Uhren an einer Zeile: genau das vermeidet `entfernung` (Migration 0107,
-- ADR 0330) mit einem Ausloeser. Durchsicht von Lasse an #1051.
--
-- Der Ausloeser setzt `geaendert_am` bei jeder Aenderung auf die Uhr der
-- Datenbank und haelt `erstellt_am` fest, was immer der Aufrufer schickt.
--
-- AGENTS.md Regel 4: neue Datei, 0119 bleibt, wie sie ist.
-- =============================================================================

create function intern.kaufbewertung_geaendert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.geaendert_am := clock_timestamp();
  new.erstellt_am := old.erstellt_am;
  return new;
end;
$$;

revoke all on function intern.kaufbewertung_geaendert() from public, anon, authenticated;

create trigger kaufbewertung_geaendert before update on public.kaufbewertung
  for each row execute function intern.kaufbewertung_geaendert();
