-- Migration 0111: der Verlauf haelt auch die Vermerke an der Wohnung fest.
--
-- Migration 0110 hat die Tabelle einheit_vermerk ohne den Ausloeser aus
-- ADR 0265 angelegt. Die Pruefung des Schemas gegen ADR 0192
-- (scripts/schema.mjs --pruefe) hat es gemeldet. 0110 ist schon eingespielt
-- und wird deshalb nicht geaendert (Regel 4); der Ausloeser kommt hier.

create trigger verlauf_haelt_fest before update or delete on public.einheit_vermerk
  for each row execute function intern.halte_vorher_fest();
