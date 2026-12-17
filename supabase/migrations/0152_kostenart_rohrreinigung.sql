-- =============================================================================
-- Ergaenzung des Kostenart-Katalogs: Rohrreinigung, und der Erklaersatz an
-- der Wartung der Rauchwarnmelder
--
-- Anlass: Issue #1603. Im Testlauf vom 2026-11-09 stand eine Rechnung eines
-- Rohrreinigungsbetriebs im Stapel, und der Katalog hatte keine Kostenart
-- dafuer; der Vermieter fragte, was das ueberhaupt fuer eine Kostenart sei.
-- Bei den Rauchwarnmeldern passte der Hinweis nicht zur Rechnung (Ersatz
-- eines defekten Melders, keine Miete).
--
-- Entscheidung von Lasse am 2026-11-09 (Issue #1603, ADR 0476):
--
--   - Rohrreinigung ist eine eigene Kostenart mit Rueckfrage: die Frage
--     erklaert, wann umgelegt werden darf, und bietet „umlegbar“ und „nicht
--     umlegbar“ an. Wird umgelegt, dann aufs ganze Haus (Wohnflaeche), wenn
--     das Dokument nichts anderes sagt.
--   - Der Erklaersatz steht im Produkt ohne den Zusatz „ungeprueft“.
--
-- Rechtsgrundlage: „§ 2 Nr. 17 BetrKV“ (sonstige Betriebskosten) fuer die
-- regelmaessige Reinigung. RECHERCHIERT, NICHT ANWALTLICH GEPRUEFT; so
-- gefuehrt in docs/fachwissen/rohrreinigung-und-ersatzteile.md und an
-- ADR 0476 (`geprueft: false`). Die Beseitigung einer Verstopfung ist
-- Instandsetzung (§ 1 Abs. 2 Nr. 2 BetrKV), ebenfalls ungeprueft.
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

(null, 'rohrreinigung', 'Rohrreinigung', '§ 2 Nr. 17',
 'klaerung_erforderlich', '§ 2 Nr. 17 BetrKV',
 'Eine Verstopfung zu beseitigen ist eine Reparatur und wird nie umgelegt. Regelmäßige, vorbeugende Reinigung lässt sich nur umlegen, wenn der Mietvertrag die Rohrreinigung ausdrücklich nennt, und auch dann ist sie umstritten.',
 false, false, false, 'wohnflaeche')

on conflict do nothing;

update kostenart
   set klaerungshinweis = 'Die jährliche Prüfung der Rauchwarnmelder kann umgelegt werden, wenn der Mietvertrag sie nennt. Kauf, Miete und Ersatz eines defekten Melders werden nie umgelegt.'
 where benutzer_id is null
   and code = 'rauchwarnmelder_wartung';
