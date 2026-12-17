-- =============================================================================
-- Ergaenzung des Kostenart-Katalogs: Wartung der Heizungsanlage
--
-- Anlass: der Nutzer erfasst eine Rechnung ueber die Heizungswartung. Der
-- Katalog kannte dafuer nur 'wartung_unbestimmt', die Auffangposition fuer
-- Wartungsrechnungen ohne Nennung des Gewerks. Bei einer so haeufigen Position
-- ist das zu unscharf: sie waere nicht von einer beliebigen anderen Wartung zu
-- unterscheiden.
--
-- umlagefaehigkeit = 'klaerung_erforderlich', und zwar aus demselben Grund wie
-- beim Hauswart: die Bezeichnung entscheidet nicht. Eine Wartungsrechnung
-- enthaelt regelmaessig neben der Wartung auch Ersatzteile oder Instandsetzung,
-- und diese beiden Anteile sind unterschiedlich zu behandeln. Die Frage an den
-- Nutzer ist genau diese Trennung.
--
-- ist_heizkosten = true, weil die Position zum Betrieb der Heizungsanlage
-- gehoert und damit in die HeizkostenV-Logik laufen wuerde. ACHTUNG: das ist
-- eine Festlegung mit Folgen fuer die spaetere Verteilung und wie alle
-- Rechtsbezuege im Repository NICHT anwaltlich geprueft.
--
-- Als neue Migration, nicht als Aenderung an 0002 (AGENTS.md Regel 4).
-- =============================================================================

insert into kostenart (
  benutzer_id, code, bezeichnung, betrkv_ziffer,
  umlagefaehigkeit, rechtsgrundlage, klaerungshinweis,
  ist_heizkosten, ist_warmwasser, quelle_ausserhalb_weg, standard_schluessel
) values

(null, 'heizung_wartung', 'Wartung der Heizungsanlage', '§ 2 Nr. 4',
 'klaerung_erforderlich', '§ 2 Nr. 4 BetrKV',
 'Umlagefähig ist die Wartung, nicht die Reparatur. Enthält die Rechnung Ersatzteile, Austausch von Bauteilen oder Instandsetzung, gehören diese Beträge heraus und werden als eigene Zeile unter "Instandhaltung und Instandsetzung" erfasst. Steht auf der Rechnung nur eine Summe, fordern Sie eine Aufschlüsselung an.',
 true, false, false, 'wohnflaeche')

on conflict do nothing;
