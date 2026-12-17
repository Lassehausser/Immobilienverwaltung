-- =============================================================================
-- Wie gross die abgelegte Datei ist
--
-- Aus dem Testdurchlauf vom 2026-09-18: die Belegliste zeigt fuer jedes
-- hochgeladene Dokument "0 B". Die Groesse wird beim Annehmen geprueft — eine
-- leere Datei wird abgewiesen, eine ueber 25 MiB auch — und danach fallen
-- gelassen. Sie steht nirgends, und was nirgends steht, kann die Liste nicht
-- zeigen.
--
-- Die Zahl im Protokoll ist nicht dieselbe Auskunft. `app/api/belege/route.ts`
-- vermerkt sie beim Ereignis `beleg.hochgeladen` im `daten`-Feld des
-- Protokolls. Das ist ein Ereignisstrom und kein Bestand: er beantwortet "was
-- ist damals passiert" und nicht "wie gross ist dieser Beleg". Eine Liste von
-- Belegen daraus zusammenzusetzen hiesse, je Zeile das Protokoll zu
-- durchsuchen.
--
-- **Nur eine Spalte, nicht zwei.** Der Medientyp fehlt der Oberflaeche an
-- derselben Stelle und bekommt trotzdem keine: er steht schon da. Der abgelegte
-- Pfad endet auf die Endung, die `ERLAUBT` in lib/server/belege.ts dem Typ
-- zugeordnet hat, und lib/server/blatt.ts bildet diese Zuordnung seit ADR 0092
-- ohnehin zurueck. Eine Spalte waere ein zweiter Ort fuer dieselbe Auskunft und
-- koennte auseinanderlaufen — dasselbe Argument, mit dem `status` und
-- `kostenbeleg` abgeleitet sind und keine Spalte haben.
--
-- Die Groesse ist der andere Fall: sie steht in keiner anderen Spalte. Zu holen
-- waere sie nur bei der Ablage, mit einem Aufruf je Beleg. Eine Liste mit
-- vierzig Belegen waere damit vierzig Netzabfragen fuer eine Zahl, die beim
-- Annehmen zwei Zeilen ueber dem Einfuegen schon in der Hand liegt.
--
-- Keine neue Tabelle, keine geaenderte Zugriffsregel. `beleg_eigenes` aus
-- Migration 0001 gilt je Zeile und deckt jede Spalte darin; die neue braucht
-- keine eigene Regel und keinen eigenen Isolationstest.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001 nicht, sie traegt nach.
-- AGENTS.md Regel 6: RLS steht an `beleg` seit 0001 und bleibt unberuehrt.
-- =============================================================================


alter table beleg add column groesse_bytes bigint;

-- Null heisst: nicht festgehalten. Das trifft jeden Beleg, der vor dieser
-- Migration abgelegt wurde, und jeden von Hand erfassten ohne Datei. Es heisst
-- ausdruecklich **nicht** "null Bytes" — die Ablage nimmt eine leere Datei gar
-- nicht an, und wer null anzeigt, wo nichts festgehalten ist, behauptet etwas.
alter table beleg add constraint beleg_groesse_positiv
  check (groesse_bytes is null or groesse_bytes > 0);

-- Keine obere Schranke. Die Hoechstgroesse von 25 MiB steht am Bucket und in
-- HOECHSTGROESSE in lib/server/belege.ts; sie hier ein drittes Mal zu nennen
-- hiesse, sie bei jeder Aenderung an drei Stellen nachziehen zu muessen.
comment on column beleg.groesse_bytes is
  'Wie gross die abgelegte Datei ist, in Bytes. Beim Annehmen aus den Bytes '
  'genommen, die ohnehin in der Hand liegen (lib/server/belege.ts, '
  'nimmBelegAn). Null heisst: nicht festgehalten — vor dieser Migration '
  'abgelegt oder ohne Datei erfasst, und nicht null Bytes. Der Medientyp steht '
  'bewusst in keiner Spalte daneben: er ergibt sich aus der Endung in '
  'datei_pfad.';
