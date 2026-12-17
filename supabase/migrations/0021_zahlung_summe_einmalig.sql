-- =============================================================================
-- Genau eine bestaetigte Summe je Mietverhaeltnis und Zeitraumende.
--
-- Ohne diesen Index legte ein zweites Bestaetigen eine zweite Zeile an, und die
-- Summe waere doppelt. `setzeZahlung` in lib/server/pruefung.ts verlaesst sich
-- darauf: es schreibt mit `upsert` und `onConflict`, und ohne den Index gibt es
-- keinen Konflikt, an dem das greifen koennte.
--
-- **Warum eine eigene Datei.** Der Wert `vermieter_bestaetigt` entsteht in
-- Migration 0020. Postgres laesst einen neu angelegten Enum-Wert in derselben
-- Transaktion nicht benutzen, und die Bedingung dieses Index benutzt ihn:
--
--   ERROR: unsafe use of new value "vermieter_bestaetigt" of enum type
--   zahlungsart (SQLSTATE 55P04)
--
-- Gefunden beim ersten `supabase db push` am 2026-09-08. 0020 lief dabei
-- vollstaendig zurueck und ist deshalb nirgends angewendet worden; die
-- Trennung ist eine Aenderung an einer Datei, die es in keinem
-- zusammengefuehrten Stand gab. Regel 4 bleibt unberuehrt.
--
-- Ein Ausweg waere gewesen, in der Bedingung `art::text` zu vergleichen statt
-- den Enum-Wert. Verworfen: der Vergleich saehe aus wie eine Nachlaessigkeit,
-- und die Absicht dahinter stuende in keiner Zeile.
-- =============================================================================

create unique index zahlung_bestaetigte_summe_einmalig
  on zahlung (mietverhaeltnis_id, datum)
  where art = 'vermieter_bestaetigt';
