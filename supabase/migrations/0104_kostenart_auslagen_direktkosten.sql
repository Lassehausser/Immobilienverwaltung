-- =============================================================================
-- Ergaenzung des Kostenart-Katalogs: Auslagenpauschale, Direktkosten Eigentuemer
--
-- Anlass: Issue #789. Die Hausgeldabrechnung des Testlaufs vom 2026-10-06
-- fuehrt unter "Sonstige Kosten" zwei Zeilen, fuer die der Katalog keinen
-- Eintrag hatte: "Auslagenpauschale" (23,80) und "Direktkosten Eigentuemer"
-- (146,67). Ohne Kostenart laesst sich eine Zeile nicht bestaetigen
-- (`maengel()` in lib/server/bestaetigen.ts), der Vermieter haette sie
-- oeffnen und eine waehlen muessen.
--
-- Entscheidung von Lasse am 2026-10-07 (Issue #789, ADR 0319, Punkt 7):
--
--   - Auslagenpauschale ist eine eigene Kostenart und NICHT die
--     Verwaltervergütung.
--   - Direktkosten Eigentümer heisst genau so.
--   - Beide sind nicht umlagefaehig, Standardschluessel nicht_umlagefaehig.
--
-- Aufnahmekriterium nach ADR 0015: eine Position gehoert in den Katalog, wenn
-- sie in einer realen Abrechnung auftauchen kann. Das ist hier belegt.
--
-- Rechtsgrundlage: "§ 1 Abs. 2 Nr. 1 BetrKV" (Verwaltungskosten, wie bei der
-- Verwaltervergütung) und "§ 1 Abs. 2 BetrKV" (Kosten nur dieses
-- Eigentuemers), so wie Lasse sie genannt hat. BEIDE UNGEPRUEFT, nicht
-- anwaltlich und nicht am Wortlaut gelesen. In docs/fachwissen/umlage.md
-- stehen sie deshalb auf `ungeprueft`, und die scharfe Pruefregel
-- `nicht_umlagefaehig_verteilt` schweigt fuer sie (lib/umlagepruefung.ts,
-- ADR 0319).
--
-- Als neue Migration, nicht als Aenderung an 0002 (AGENTS.md Regel 4).
-- benutzer_id bleibt null, wie beim gesamten Systemkatalog. Keine neue
-- Tabelle, keine neue Zugriffsregel.
-- =============================================================================

insert into kostenart (
  benutzer_id, code, bezeichnung, betrkv_ziffer,
  umlagefaehigkeit, rechtsgrundlage, klaerungshinweis,
  ist_heizkosten, ist_warmwasser, quelle_ausserhalb_weg, standard_schluessel
) values

(null, 'auslagenpauschale', 'Auslagenpauschale', null,
 'nein', '§ 1 Abs. 2 Nr. 1 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'direktkosten_eigentuemer', 'Direktkosten Eigentümer', null,
 'nein', '§ 1 Abs. 2 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig')

on conflict do nothing;
