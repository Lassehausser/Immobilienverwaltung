-- =============================================================================
-- Eine Einheit hat im selben Abrechnungszeitraum eine eigene Abrechnung je
-- Nutzungszeitraum. ADR 0272, Issue #632.
--
-- Bis hierher war eine uebernommene eigene Abrechnung je Objekt, Einheit und
-- Abrechnungszeitraum eindeutig (`ea_je_wohnung_und_zeitraum_einmal`, 0039).
-- Gedacht gegen eine doppelt hochgeladene Abrechnung. Bei einem Mieterwechsel
-- im Jahr gibt es aber zwei Abrechnungen fuer dieselbe Einheit und denselben
-- Abrechnungszeitraum, eine je Mieter, und die zweite liess sich nie
-- uebernehmen -- die Absage kam als Serverfehler.
--
-- **`nutzung_von`, `nutzung_bis`**: der Zeitraum, fuer den dieser Mieter
-- abgerechnet wird, vom Blatt gelesen. Leer heisst: der ganze
-- Abrechnungszeitraum. Beide oder keiner, und er liegt im
-- Abrechnungszeitraum.
--
-- **Die Eindeutigkeit wird ein Ausschluss**: dieselbe Einheit, derselbe
-- Abrechnungszeitraum, und die Nutzungszeitraeume ueberschneiden sich. Ohne
-- Nutzungszeitraum belegt eine Abrechnung den ganzen, also ist das genau die
-- alte Regel, gelockert um den Mieterwechsel. Bestehende Zeilen tragen keinen
-- Nutzungszeitraum und verletzen den Ausschluss deshalb nur, wo sie schon die
-- alte Eindeutigkeit verletzt haetten -- also nie. Eine Abrechnung ohne
-- zugeordnete Einheit bleibt frei, wie bisher (Postgres zaehlt null nicht als
-- gleich).
--
-- Der Server sieht vorher selbst nach und nennt die vorhandene Abrechnung
-- (lib/server/eigene-abrechnung.ts). Der Ausschluss ist der Riegel dahinter.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6.
-- `btree_gist` ist seit 0001 eingeschaltet (`mv_keine_ueberlappung`).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table eigene_abrechnung
  add column nutzung_von date,
  add column nutzung_bis date;

alter table eigene_abrechnung
  add constraint ea_nutzung_beide_oder_keiner check (
    (nutzung_von is null) = (nutzung_bis is null)
  ),
  add constraint ea_nutzung_im_zeitraum check (
    nutzung_von is null
    or (nutzung_von >= zeitraum_von and nutzung_bis <= zeitraum_bis and nutzung_bis >= nutzung_von)
  );

comment on column eigene_abrechnung.nutzung_von is
  'Beginn des Zeitraums, fuer den dieser Mieter abgerechnet wird, vom Blatt '
  'gelesen. Leer: der ganze Abrechnungszeitraum (ADR 0272).';

comment on column eigene_abrechnung.nutzung_bis is
  'Ende des Nutzungszeitraums, wie nutzung_von.';

alter table eigene_abrechnung drop constraint ea_je_wohnung_und_zeitraum_einmal;

alter table eigene_abrechnung
  add constraint ea_je_wohnung_und_nutzung_einmal exclude using gist (
    objekt_id with =,
    einheit_id with =,
    zeitraum_von with =,
    zeitraum_bis with =,
    daterange(coalesce(nutzung_von, zeitraum_von), coalesce(nutzung_bis, zeitraum_bis), '[]') with &&
  );
