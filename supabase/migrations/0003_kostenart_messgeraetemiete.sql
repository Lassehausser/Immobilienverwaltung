-- =============================================================================
-- Ergaenzung des Kostenart-Katalogs: Miete von Messgeraeten
--
-- Anlass: die erste erfasste Messdienstabrechnung (Minol) fuehrt Positionen,
-- die der Katalog nicht kennt: Miete der Heizkostenverteiler, Miete des
-- Warmwasserzaehlers und Miete des Kaltwasserzaehlers.
--
-- Nach ADR 0015 kommen neue Positionen als weitere Migration dazu, nie als
-- Aenderung an einer bestehenden (AGENTS.md Regel 4).
--
-- Warum drei Eintraege und nicht einer:
-- ist_heizkosten und ist_warmwasser steuern, in welche Rechenlogik eine
-- Position laeuft. Heizkostenverteiler gehoeren in die HeizkostenV-Logik,
-- Warmwasserzaehler in die Warmwasserabgrenzung nach § 9 HeizkostenV,
-- Kaltwasserzaehler in keine von beiden. Ein einzelner Sammeleintrag
-- "Messgeraetemiete" koennte diese drei Wege nicht auseinanderhalten.
--
-- Voreingestellter Schluessel ist externe_abrechnung, weil diese Positionen
-- praktisch immer auf einer Messdienstabrechnung stehen und dort bereits auf
-- die Einheiten verteilt sind. Siehe ADR 0020.
--
-- ACHTUNG, Rechtsgrundlagen: die Paragraphen sind wie im gesamten Repository
-- NICHT anwaltlich geprueft. Sie stehen hier, damit sie pruefbar sind, nicht
-- weil sie geprueft waeren. Der Pruefstatus in docs/fachwissen/umlage.md ist
-- fuer alle drei "ungeprueft".
-- =============================================================================

insert into kostenart (
  benutzer_id, code, bezeichnung, betrkv_ziffer,
  umlagefaehigkeit, rechtsgrundlage, klaerungshinweis,
  ist_heizkosten, ist_warmwasser, quelle_ausserhalb_weg, standard_schluessel
) values

(null, 'messgeraetemiete_heizung', 'Miete Heizkostenverteiler oder Wärmezähler', '§ 2 Nr. 4',
 'ja', '§ 7 Abs. 2 HeizkostenV', null,
 true, false, false, 'externe_abrechnung'),

(null, 'messgeraetemiete_warmwasser', 'Miete Warmwasserzähler', '§ 2 Nr. 5',
 'ja', '§ 8 Abs. 2 HeizkostenV, § 7 Abs. 2 HeizkostenV', null,
 false, true, false, 'externe_abrechnung'),

(null, 'messgeraetemiete_kaltwasser', 'Miete Kaltwasserzähler', '§ 2 Nr. 2',
 'ja', '§ 2 Nr. 2 BetrKV', null,
 false, false, false, 'externe_abrechnung')

on conflict do nothing;
