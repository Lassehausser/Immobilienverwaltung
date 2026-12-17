-- =============================================================================
-- Ergaenzung des Kostenart-Katalogs: Feuerversicherung
--
-- Anlass: die Betriebskostenabrechnung des Nutzers fuehrt Feuerversicherung und
-- Gebaeudeversicherung als zwei getrennte Positionen. Der Katalog kannte nur
-- 'versicherung_gebaeude'. Beide auf denselben code zu legen wuerde die
-- Gegenueberstellung mit der bestehenden Abrechnung an dieser Stelle unmoeglich
-- machen: zwei Zeilen im Original stuenden einer Zeile im System gegenueber.
--
-- Aufnahmekriterium nach ADR 0015: eine Position gehoert in den Katalog, wenn
-- sie in einer realen Abrechnung auftauchen kann. Nicht die Umlagefaehigkeit
-- entscheidet ueber die Aufnahme, sondern das Vorkommen.
--
-- Sachlich fallen Feuer- und Wohngebaeudeversicherung beide unter
-- § 2 Nr. 13 BetrKV. Historisch war die Feuerversicherung eine eigene Police;
-- heute buendeln Wohngebaeudeversicherungen Feuer, Sturm und Leitungswasser.
-- Wo ein Vermieter beide getrennt fuehrt, muss das Produkt beide abbilden
-- koennen, statt ihn zum Zusammenlegen zu zwingen.
--
-- Als neue Migration, nicht als Aenderung an 0002 (AGENTS.md Regel 4).
--
-- Rechtsgrundlage wie im gesamten Repository NICHT anwaltlich geprueft.
-- =============================================================================

insert into kostenart (
  benutzer_id, code, bezeichnung, betrkv_ziffer,
  umlagefaehigkeit, rechtsgrundlage, klaerungshinweis,
  ist_heizkosten, ist_warmwasser, quelle_ausserhalb_weg, standard_schluessel
) values

(null, 'versicherung_feuer', 'Feuerversicherung', '§ 2 Nr. 13',
 'ja', '§ 2 Nr. 13 BetrKV', null,
 false, false, false, 'wohnflaeche')

on conflict do nothing;
