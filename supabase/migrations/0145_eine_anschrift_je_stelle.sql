-- =============================================================================
-- An einer Anschrift traegt jede Stelle genau ein Haus. ADR 0416, Issue #1320.
--
-- Zwei Vertraege desselben neuen Hauses, kurz nacheinander uebernommen,
-- ergaben zwei Haeuser mit derselben Anschrift: beide Anfragen lasen einen
-- leeren Bestand, rechneten `anschrift_nr = 1` und legten an (Testlauf vom
-- 2026-10-22, 0,8 s Abstand). Die Pruefung in `legeObjektAn` liest erst und
-- schreibt dann; dazwischen hilft nur die Datenbank.
--
-- **Kein Verbot eines zweiten Gebaeudes.** ADR 0147 verwirft einen eindeutigen
-- Index auf die Anschrift allein, weil es Vorderhaus und Hinterhaus gibt. Der
-- Index hier nimmt `anschrift_nr` dazu: ein zweites Haus an derselben
-- Anschrift steht weiter, mit der 2. Nur zwei Haeuser an derselben Stelle
-- gibt es nicht mehr.
--
-- **Die Anschrift wird vereinheitlicht wie in `lib/anschrift.ts`**
-- (`vereinheitlichteAnschrift`, ADR 0228 und 0364): "Musterstr. 5",
-- "Muster-Straße 5" und "Musterstrasse 5" sind eine Anschrift, die Punkte
-- eines Umlauts zaehlen nicht, die Hausnummer ohne Leerraum und mit einerlei
-- Strich, die Postleitzahl getrimmt. Lesefehler zaehlen hier nicht.
--
-- Die Rechnung steht als Ausdruck im Index und nicht in einer Funktion: nach
-- ADR 0005 kommen keine Datenbankfunktionen dazu. Sie steht deshalb zweimal in
-- dieser Datei, unten im Nachziehen und im Index, und muss gleich bleiben.
-- Eine Aenderung an der Regel in `lib/anschrift.ts` braucht eine neue
-- Migration.
--
-- **Vorhandene Doppel.** Wer heute schon zwei Haeuser an derselben Stelle hat
-- (so geschrieben, dass die alte buchstabengleiche Zaehlung aus 0053 sie fuer
-- zwei Anschriften hielt, oder gleichzeitig angelegt), behaelt beide Haeuser.
-- Das juengere bekommt die naechste freie Stelle, in der Reihenfolge des
-- Anlegens. Zusammengelegt wird nichts. Die Stelle aendert sich damit einmal,
-- entgegen 0053; sie ist dem Vermieter nicht gezeigt und steht nur an den
-- Namen der Dokumente, wo zwei Haeuser buchstabengleich dieselbe Anschrift
-- tragen.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

with vereinheitlicht as (
  select id,
         benutzer_id,
         anschrift_nr,
         erstellt_am,
         replace(replace(replace(
           regexp_replace(
             regexp_replace(
               regexp_replace(
                 regexp_replace(
                   regexp_replace(
                     regexp_replace(
                       translate(
                         replace(replace(replace(replace(
                           lower(regexp_replace(strasse, '^\s+|\s+$', '', 'g')),
                           'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'),
                         'éèêáàâ', 'eeeaaa'),
                       'str\.?\s*$', 'strasse'),
                     'pl\.\s*$', 'platz'),
                   'prom\.\s*$', 'promenade'),
                 '^str(\.\s*|\s+)(?=(des|der)\y)', 'strasse '),
               '^pl\.\s*(?=(des|der)\y)', 'platz '),
             '[^a-z0-9]+', '', 'g'),
           'ae', 'a'), 'oe', 'o'), 'ue', 'u') as strasse_v,
         regexp_replace(translate(lower(hausnummer), '‐‑‒–—−', '------'), '\s+', '', 'g') as hausnummer_v,
         lower(regexp_replace(plz, '^\s+|\s+$', '', 'g')) as plz_v
    from objekt
),
gerangt as (
  select v.*,
         row_number() over (
           partition by benutzer_id, strasse_v, hausnummer_v, plz_v, anschrift_nr
           order by erstellt_am, id
         ) as rang_an_der_stelle,
         max(anschrift_nr) over (
           partition by benutzer_id, strasse_v, hausnummer_v, plz_v
         ) as hoechste
    from vereinheitlicht v
),
neu as (
  select id,
         hoechste + row_number() over (
           partition by benutzer_id, strasse_v, hausnummer_v, plz_v
           order by erstellt_am, id
         ) as nr
    from gerangt
   where rang_an_der_stelle > 1
)
update objekt o
   set anschrift_nr = neu.nr
  from neu
 where o.id = neu.id;

create unique index objekt_ein_haus_je_stelle on objekt (
  benutzer_id,
  (replace(replace(replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(
                translate(
                  replace(replace(replace(replace(
                    lower(regexp_replace(strasse, '^\s+|\s+$', '', 'g')),
                    'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'),
                  'éèêáàâ', 'eeeaaa'),
                'str\.?\s*$', 'strasse'),
              'pl\.\s*$', 'platz'),
            'prom\.\s*$', 'promenade'),
          '^str(\.\s*|\s+)(?=(des|der)\y)', 'strasse '),
        '^pl\.\s*(?=(des|der)\y)', 'platz '),
      '[^a-z0-9]+', '', 'g'),
    'ae', 'a'), 'oe', 'o'), 'ue', 'u')),
  (regexp_replace(translate(lower(hausnummer), '‐‑‒–—−', '------'), '\s+', '', 'g')),
  (lower(regexp_replace(plz, '^\s+|\s+$', '', 'g'))),
  anschrift_nr
);

comment on index objekt_ein_haus_je_stelle is
  'Je Konto, vereinheitlichter Anschrift (lib/anschrift.ts, vereinheitlichteAnschrift) und Stelle '
  'anschrift_nr genau ein Haus. Ein zweites Gebaeude an derselben Anschrift bekommt die naechste Stelle. '
  'ADR 0416, Issue #1320.';
