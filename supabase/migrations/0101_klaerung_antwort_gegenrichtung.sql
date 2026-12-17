-- =============================================================================
-- Die Antwort „umlagefaehig“ steht nie neben dem Schluessel
-- `nicht_umlagefaehig`. ADR 0317 (Folgen 2026-10-07), Issue #790.
--
-- Migration 0100 haelt nur eine Richtung: „nicht umlagefaehig“ verlangt den
-- Schluessel `nicht_umlagefaehig`. Die Durchsicht vom 2026-10-07 hat die
-- andere gefunden: Der Vermieter beantwortet die Rueckfrage mit
-- „umlagefaehig“ und waehlt danach im Schluessel „Nicht umlagefaehig, traegt
-- der Vermieter“. Gespeichert wurde beides, und die Durchsicht der Abrechnung
-- zeigte „umlagefaehig“ an einer Zeile, die nicht umgelegt wird.
--
-- Der Server weist das beim Bestaetigen ab (`klaerungsmaengel` in
-- lib/klaerung.ts). Die Bedingung haelt dasselbe in der Datenbank. Ein leerer
-- Schluessel bleibt erlaubt (ADR 0254): `is distinct from` laesst null durch.
--
-- Eigene Datei statt einer Aenderung an 0100 (AGENTS.md Regel 4). Keine neue
-- Tabelle, keine neue Zugriffsregel.
-- =============================================================================

alter table kostenposition
  add constraint kp_umlagefaehig_nicht_beim_vermieter
    check (klaerung_antwort is distinct from 'umlagefaehig'
      or umlageschluessel is distinct from 'nicht_umlagefaehig');
