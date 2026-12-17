-- Die Serverfehler der letzten 24 Stunden, ueber alle Konten. ADR 0514,
-- Issue #1740.
--
-- Der naechtliche Lauf .github/workflows/serverfehler.yml laesst das gegen die
-- Datenbank der Tester laufen und gibt jede Zeile an
-- scripts/serverfehler-zaehlen.mjs, das zaehlt und die Zusammenfassung
-- schreibt. Eine Zeile JSON je Fehler.
--
-- Gezaehlt wird, was der Vermieter als "Beim Server ist etwas
-- schiefgegangen" liest:
--   - `anfrage.gescheitert`: ein `serverfehler` aus `antwortFehler()` und
--     seit ADR 0514 ein Absturz aus `instrumentation.ts` (Code `absturz`);
--   - `anfrage.abgewiesen` mit Status 5xx, etwa `ablage_gescheitert`: die
--     geht nicht als `serverfehler` ins Protokoll, der Vermieter liest aber
--     denselben Satz (lib/server/supabase.ts, `antwortFehler`).
--
-- Die Ursache bleibt hier draussen: sie kann Inhalte des Kontos tragen, und
-- die Zusammenfassung bei GitHub liest jeder mit Zugang zum Repository. Das
-- Konto geht nur mit, damit das Skript die betroffenen Konten zaehlen kann;
-- ausgegeben wird es nie.
--
-- Nur lesend.

select json_build_object(
  'konto', benutzer_id,
  'handlung', handlung,
  'methode', einzelheiten ->> 'methode',
  'pfad', einzelheiten ->> 'pfad',
  'status', einzelheiten ->> 'status',
  'code', einzelheiten ->> 'code',
  'kennung', einzelheiten -> 'weiteres' ->> 'kennung',
  'meldung', einzelheiten ->> 'meldung'
)
from public.protokoll
where zeitpunkt > now() - interval '24 hours'
  and (
    handlung = 'anfrage.gescheitert'
    or (handlung = 'anfrage.abgewiesen' and coalesce(einzelheiten ->> 'status', '') ~ '^5[0-9][0-9]$')
  )
order by zeitpunkt;
