-- =============================================================================
-- Zwei Haeuser an einer Anschrift bekommen ein Merkmal
--
-- Bis heute laesst sich dieselbe Anschrift beliebig oft anlegen, und nichts im
-- Kern sagt etwas dazu. Zwei Objekte mit derselben Anschrift sehen in jeder
-- Liste gleich aus; der Vermieter traegt Wohnungen in das eine und Rechnungen
-- zum anderen, und keine Pruefung schlaegt an. → Issue #276, ADR 0147
--
-- `anschrift_nr` ist die **Stelle** dieses Hauses unter den Haeusern derselben
-- Anschrift, nicht deren Zahl. Sie aendert sich nie -- auch nicht, wenn das
-- erste Haus spaeter entfernt wird. Der Server vergibt sie beim Anlegen als
-- groesste vorhandene plus eins; die Oberflaeche nie. Zwei offene Fenster
-- bekaemen sonst dieselbe, und niemand merkte es.
--
-- **Kein unique-Index auf die Anschrift.** ADR 0147 verwirft ihn ausdruecklich:
-- er verbietet den Fall, statt ihn zu fuehren. Vorderhaus und Hinterhaus gibt
-- es wirklich.
-- =============================================================================

alter table objekt
  add column anschrift_nr integer not null default 1;

alter table objekt
  add constraint objekt_anschrift_nr_ab_eins check (anschrift_nr >= 1);

comment on column objekt.anschrift_nr is
  'Die Stelle dieses Hauses unter den Haeusern derselben Anschrift, nicht deren '
  'Zahl. Vom Server vergeben, nie von der Oberflaeche, und dem Vermieter nicht '
  'gezeigt. Aendert sich nie. Siehe ADR 0147.';

-- Bestand nachziehen: wer heute schon zwei Haeuser an einer Anschrift hat,
-- bekommt laufende Nummern in der Reihenfolge des Anlegens. Alle anderen
-- behalten die 1 aus dem Default.
--
-- Verglichen wird getrimmt und ohne Ruecksicht auf Gross- und Kleinschreibung,
-- ueber dieselben drei Felder wie in der Oberflaeche. Dass "Musterstrasse" und
-- "Musterstraße" dabei nicht zusammenfallen, ist der offene Punkt aus ADR 0147
-- und wird hier nicht nebenbei entschieden.
with nummeriert as (
  select id,
         row_number() over (
           partition by benutzer_id,
                        lower(trim(strasse)),
                        lower(trim(hausnummer)),
                        lower(trim(plz))
           order by erstellt_am, id
         ) as nr
    from objekt
)
update objekt o
   set anschrift_nr = n.nr
  from nummeriert n
 where o.id = n.id
   and n.nr > 1;
