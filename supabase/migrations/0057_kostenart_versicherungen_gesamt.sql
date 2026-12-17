-- =============================================================================
-- Ergaenzung des Kostenart-Katalogs: Gesammelte Versicherungen
--
-- Anlass: die Abrechnung einer WEG-Verwaltung fuehrt Versicherungen in einer
-- einzigen Zeile, und die heisst schlicht "Versicherung". Welche Policen darin
-- stecken, steht nicht darauf. Der Katalog kannte nur die drei Einzelarten
-- 'versicherung_gebaeude', 'versicherung_feuer' und 'versicherung_haftpflicht'.
-- Ohne eine Sammelposition muesste der Vermieter raten, welche gemeint ist:
-- eine Zeile im Original stuende drei moeglichen im System gegenueber.
--
-- Es ist der Fall von Migration 0006, nur andersherum. Dort fehlte das
-- Aufgeteilte, hier fehlt das Zusammengefasste.
--
-- Aufnahmekriterium nach ADR 0015: eine Position gehoert in den Katalog, wenn
-- sie in einer realen Abrechnung auftauchen kann. Nicht die Umlagefaehigkeit
-- entscheidet ueber die Aufnahme, sondern das Vorkommen.
--
-- 'klaerung_erforderlich' und NICHT 'ja', aus drei Gruenden (ADR 0189):
--
--   1. Eine Sammelzeile kann eine Police enthalten, die keine Betriebskosten
--      sind -- die Rechtsschutzversicherung der Gemeinschaft ist der Regelfall.
--      'ja' waere eine Behauptung ueber einen Inhalt, den niemand gesehen hat.
--   2. lib/server/pruefung.ts nimmt alle Positionen mit 'ja' als erwartet und
--      mahnt sie an, wenn sie fehlen. Ein 'ja' hiesse, dass die Software jeden
--      Vermieter auffordert, neben seinen drei sauber gefuehrten Einzelzeilen
--      noch eine Sammelzeile anzulegen. Derselbe Fehler, den ADR 0151 beim
--      Kabelanschluss abgestellt hat.
--   3. Die Position ist die Schwester von 'sonstige_betriebskosten' und
--      'abrechnungsdienst'. Beide stehen auf 'klaerung_erforderlich', beide
--      verweisen im Hinweis auf eine Aufschluesselung.
--
-- Damit laeuft sie auch an der Pruefregel 'nicht_umlagefaehig_verteilt'
-- vorbei: die feuert allein bei 'nein'. Das ist beabsichtigt -- ueber eine
-- Zeile, deren Inhalt unbekannt ist, laesst sich nicht sagen, der Vermieter
-- haette sie nicht umlegen duerfen.
--
-- betrkv_ziffer bleibt null. Welche Ziffer gilt, ist genau das, was das
-- Dokument nicht sagt: nur Sach- und Haftpflicht ist § 2 Nr. 13 BetrKV, ein
-- Rechtsschutzanteil ist nach § 1 Abs. 1 BetrKV gar keine Betriebskosten-
-- position. Dasselbe Muster wie bei 'abrechnungsdienst'.
--
-- Als neue Migration, nicht als Aenderung an 0002 oder 0006 (AGENTS.md
-- Regel 4). benutzer_id bleibt null, wie beim gesamten Systemkatalog.
--
-- Rechtsgrundlage wie im gesamten Repository NICHT anwaltlich geprueft.
-- =============================================================================

insert into kostenart (
  benutzer_id, code, bezeichnung, betrkv_ziffer,
  umlagefaehigkeit, rechtsgrundlage, klaerungshinweis,
  ist_heizkosten, ist_warmwasser, quelle_ausserhalb_weg, standard_schluessel
) values

(null, 'versicherung_gesamt', 'Gesammelte Versicherungen', null,
 'klaerung_erforderlich', '§ 2 Nr. 13 BetrKV oder § 1 Abs. 1 BetrKV',
 'Die Abrechnung nennt nur eine Summe für Versicherungen. Umlagefähig sind Sach- und Haftpflichtversicherung nach § 2 Nr. 13 BetrKV. Enthält die Summe auch eine Rechtsschutzversicherung der Gemeinschaft, gehört dieser Anteil heraus: er ist nach § 1 Abs. 1 BetrKV keine Betriebskostenposition. Welche Policen in der Summe stecken, sagt nur die Belegeinsicht nach § 18 Abs. 4 WEG. Fordern Sie eine Aufschlüsselung an.',
 false, false, false, 'wohnflaeche')

on conflict do nothing;
