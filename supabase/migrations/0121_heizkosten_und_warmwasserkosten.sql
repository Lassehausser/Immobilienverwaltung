-- =============================================================================
-- Die Kostenarten der Heizung heissen nach dem, was sie kosten. Issue #1052.
--
-- Lasse am 2026-10-13: „in der BKA soll es eine position geben die
-- Heizkosten heißt“, und auf die Frage „‚Heizung‘ wie heute oder
-- ‚Heizkosten‘ überall?“: „‚Heizkosten‘ überall“. Passend dazu (Frage 7 der
-- Wunschrunde, „ja“):
--
-- - heizung:                       Heizung                 -> Heizkosten
-- - warmwasser:                    Warmwasserversorgung    -> Warmwasserkosten
-- - heizung_warmwasser_verbunden:  Verbundene Heizungs- und Warmwasseranlage
--                                                          -> Heiz- und Warmwasserkosten
--
-- Nur die Bezeichnung der Systemzeilen. Der Code bleibt, und damit jede
-- Kostenposition, jede Umlagepraxis und jede Wortliste, die ueber ihn geht.
-- `lib/katalog.ts` traegt dieselben Namen; tests/katalog.test.ts haelt beide
-- gegeneinander.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

update kostenart set bezeichnung = 'Heizkosten'
  where code = 'heizung' and benutzer_id is null;

update kostenart set bezeichnung = 'Warmwasserkosten'
  where code = 'warmwasser' and benutzer_id is null;

update kostenart set bezeichnung = 'Heiz- und Warmwasserkosten'
  where code = 'heizung_warmwasser_verbunden' and benutzer_id is null;
