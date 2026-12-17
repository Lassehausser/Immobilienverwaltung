-- =============================================================================
-- Kostenart-Katalog: zwei Sammelarten fuer Versicherungen, die
-- Nutzerwechselgebuehr, der Name der Schornsteinfegerarbeiten und der
-- Erklaersatz der sonstigen Betriebskosten
--
-- Anlass: Issues #1644 und #1642, Testlauf „Objekt anlegen“ vom 2026-11-10.
-- Entscheidung: ADR 0486 (Lasse, 2026-11-10 und 2026-11-11).
--
--   - Versicherungen stehen in der Auswahl nur noch als zwei Sammelarten,
--     „Versicherung umlegbar“ und „Versicherung nicht umlegbar“. Die
--     bisherigen Arten 'versicherung_gebaeude', 'versicherung_feuer',
--     'versicherung_haftpflicht' und 'versicherung_gesamt' bleiben hier
--     unveraendert stehen, damit abgelegte Positionen und Abrechnungen weiter
--     auf sie zeigen; angeboten werden sie nicht mehr (lib/katalog.ts).
--   - Die Nutzerwechselgebuehr eines Messdienstes ist eine eigene Kostenart,
--     nicht umlagefaehig: der Vermieter traegt sie, auch wenn der Mietvertrag
--     sie nennt.
--   - „Schornsteinreinigung“ heisst „Schornsteinfegerarbeiten“. Nur die
--     Bezeichnung aendert sich, der Code bleibt (ADR 0015), wie in Migration
--     0005.
--   - Der Erklaersatz der sonstigen Betriebskosten passt auch zu einer
--     wiederkehrenden Pruefung wie dem E-Check. Der E-Check bekommt keine
--     eigene Kostenart; er ist ein Suchwort (lib/beleg/zuordnung-worte.json).
--
-- Rechtsgrundlagen: RECHERCHIERT, NICHT ANWALTLICH GEPRUEFT.
--   - § 2 Nr. 13 BetrKV fuer die umlegbare Sammelart: Sach- und
--     Haftpflichtversicherung fuer das Gebaeude.
--   - § 1 Abs. 1 BetrKV fuer die nicht umlegbare: Policen, die vor allem das
--     Vermoegen des Vermieters schuetzen, sind keine Betriebskosten.
--   - § 1 Abs. 2 Nr. 1 BetrKV und BGH VIII ZR 19/07 (14.11.2007) fuer die
--     Nutzerwechselgebuehr: Verwaltungskosten, nicht laufend entstehend.
-- Gefuehrt an ADR 0486 (`geprueft: nein`) und in docs/fachwissen/umlage.md.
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

(null, 'versicherung_umlegbar', 'Versicherung umlegbar', '§ 2 Nr. 13',
 'ja', '§ 2 Nr. 13 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'versicherung_nicht_umlegbar', 'Versicherung nicht umlegbar', null,
 'nein', '§ 1 Abs. 1 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'nutzerwechselgebuehr', 'Nutzerwechselgebühr', null,
 'nein', '§ 1 Abs. 2 Nr. 1 BetrKV, BGH, Urteil vom 14.11.2007 – VIII ZR 19/07', null,
 false, false, false, 'nicht_umlagefaehig')

on conflict do nothing;

update kostenart
   set bezeichnung = 'Schornsteinfegerarbeiten'
 where benutzer_id is null
   and code = 'schornsteinfeger';

update kostenart
   set klaerungshinweis = 'Sonstige Betriebskosten lassen sich nur umlegen, wenn der Mietvertrag sie einzeln nennt. Steht nur eine Summe ohne Aufschlüsselung da, ist keine Umlage möglich.'
 where benutzer_id is null
   and code = 'sonstige_betriebskosten';
