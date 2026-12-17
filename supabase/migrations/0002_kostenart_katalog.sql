-- =============================================================================
-- Systemkatalog der Kostenarten, orientiert an § 2 BetrKV
--
-- Zwei Teile: erst ein Fehler im Ausgangsschema, dann die Stammdaten.
--
-- ACHTUNG: alle Paragraphenbezüge sind nicht anwaltlich geprüft. Sie stehen in
-- der Spalte rechtsgrundlage, damit sie prüfbar sind, nicht weil sie geprüft
-- wären. Vor der Nutzung in einer echten Abrechnung gegenlesen.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Eindeutigkeit des Systemkatalogs herstellen
--
-- `unique (benutzer_id, code)` schuetzt den Systemkatalog nicht: dort ist
-- benutzer_id NULL, und Postgres behandelt NULL-Werte in einem
-- Unique-Constraint als voneinander verschieden. Derselbe Code liess sich
-- damit beliebig oft eintragen. Nachgewiesen mit drei Zeilen 'grundsteuer'.
-- Ein partieller Index über code deckt genau den Systemkatalog ab.
-- -----------------------------------------------------------------------------

create unique index if not exists kostenart_systemkatalog_code_uniq
  on kostenart (code) where benutzer_id is null;

-- -----------------------------------------------------------------------------
-- 2. Katalog
--
-- Aufnahmekriterium: eine Position gehoert in den Katalog, wenn sie in einer
-- realen Abrechnung auftaucht. Nicht umlagefaehige Positionen sind deshalb
-- ausdruecklich enthalten, denn sie muessen erkannt und ausgesondert werden.
--
-- umlagefaehigkeit = 'klaerung_erforderlich' ist der Default des Schemas und
-- hier bewusst gesetzt, wo der Kontoname allein nicht entscheidet. Der
-- klaerungshinweis ist dann die Frage an den Nutzer.
-- -----------------------------------------------------------------------------

insert into kostenart (
  benutzer_id, code, bezeichnung, betrkv_ziffer,
  umlagefaehigkeit, rechtsgrundlage, klaerungshinweis,
  ist_heizkosten, ist_warmwasser, quelle_ausserhalb_weg, standard_schluessel
) values

-- Umlagefaehig, unstrittig -----------------------------------------------------
(null, 'grundsteuer', 'Grundsteuer', '§ 2 Nr. 1',
 'ja', '§ 2 Nr. 1 BetrKV', null,
 false, false, true, 'wohnflaeche'),

(null, 'wasserversorgung', 'Wasserversorgung', '§ 2 Nr. 2',
 'ja', '§ 2 Nr. 2 BetrKV', null,
 false, false, false, 'verbrauch'),

(null, 'entwaesserung', 'Entwässerung, Schmutzwasser', '§ 2 Nr. 3',
 'ja', '§ 2 Nr. 3 BetrKV', null,
 false, false, false, 'verbrauch'),

(null, 'niederschlagswasser', 'Niederschlagswasser, Regenwasser', '§ 2 Nr. 3',
 'ja', '§ 2 Nr. 3 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'heizung', 'Heizung', '§ 2 Nr. 4',
 'ja', '§ 2 Nr. 4 BetrKV, HeizkostenV', null,
 true, false, false, 'externe_abrechnung'),

(null, 'warmwasser', 'Warmwasserversorgung', '§ 2 Nr. 5',
 'ja', '§ 2 Nr. 5 BetrKV, HeizkostenV', null,
 true, true, false, 'externe_abrechnung'),

(null, 'heizung_warmwasser_verbunden', 'Verbundene Heizungs- und Warmwasseranlage', '§ 2 Nr. 6',
 'ja', '§ 2 Nr. 6 BetrKV, § 9 HeizkostenV', null,
 true, true, false, 'externe_abrechnung'),

(null, 'aufzug', 'Aufzug', '§ 2 Nr. 7',
 'ja', '§ 2 Nr. 7 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'strassenreinigung', 'Straßenreinigung und Winterdienst', '§ 2 Nr. 8',
 'ja', '§ 2 Nr. 8 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'muellbeseitigung', 'Müllbeseitigung', '§ 2 Nr. 8',
 'ja', '§ 2 Nr. 8 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'gebaeudereinigung', 'Gebäudereinigung und Ungezieferbekämpfung', '§ 2 Nr. 9',
 'ja', '§ 2 Nr. 9 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'gartenpflege', 'Gartenpflege', '§ 2 Nr. 10',
 'ja', '§ 2 Nr. 10 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'allgemeinstrom', 'Beleuchtung, Allgemeinstrom', '§ 2 Nr. 11',
 'ja', '§ 2 Nr. 11 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'schornsteinfeger', 'Schornsteinreinigung', '§ 2 Nr. 12',
 'ja', '§ 2 Nr. 12 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'versicherung_gebaeude', 'Sachversicherung Gebäude', '§ 2 Nr. 13',
 'ja', '§ 2 Nr. 13 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'versicherung_haftpflicht', 'Haftpflichtversicherung', '§ 2 Nr. 13',
 'ja', '§ 2 Nr. 13 BetrKV', null,
 false, false, false, 'wohnflaeche'),

(null, 'gemeinschaftsantenne', 'Gemeinschaftsantenne, Breitbandanschluss', '§ 2 Nr. 15',
 'ja', '§ 2 Nr. 15 BetrKV', null,
 false, false, false, 'einheiten'),

(null, 'waschkueche', 'Wascheinrichtungen', '§ 2 Nr. 16',
 'ja', '§ 2 Nr. 16 BetrKV', null,
 false, false, false, 'einheiten'),

(null, 'messdienst', 'Messdienst: Ablesung, Berechnung, Aufteilung', '§ 2 Nr. 2',
 'ja', '§ 7 Abs. 2 HeizkostenV, § 2 Nr. 2 BetrKV', null,
 false, false, false, 'wohnflaeche'),

-- Umlagefaehig nur bei ausdruecklicher Vereinbarung ----------------------------
(null, 'rauchwarnmelder_wartung', 'Wartung Rauchwarnmelder', '§ 2 Nr. 17',
 'ja', '§ 2 Nr. 17 BetrKV', 'Nur umlagefähig, wenn sonstige Betriebskosten im Mietvertrag ausdrücklich vereinbart sind. Prüfen.',
 false, false, false, 'einheiten'),

-- Nicht umlagefaehig -----------------------------------------------------------
(null, 'verwaltervverguetung', 'Verwaltervergütung', null,
 'nein', '§ 1 Abs. 2 Nr. 1 BetrKV, § 26 II. BV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'weg_jahresabrechnung', 'Erstellung der WEG-Jahresabrechnung', null,
 'nein', '§ 1 Abs. 2 Nr. 1 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'instandhaltungsruecklage', 'Zuführung zur Instandhaltungsrücklage', null,
 'nein', '§ 1 Abs. 2 Nr. 2 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'instandhaltung', 'Instandhaltung und Instandsetzung', null,
 'nein', '§ 1 Abs. 2 Nr. 2 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'bankgebuehren', 'Bankgebühren, Kontoführung', null,
 'nein', 'nicht im Katalog des § 2 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'rechtsverfolgung', 'Rechtsverfolgungskosten', null,
 'nein', 'nicht im Katalog des § 2 BetrKV', null,
 false, false, false, 'nicht_umlagefaehig'),

(null, 'rauchwarnmelder_miete', 'Miete Rauchwarnmelder', null,
 'nein', 'BGH, Aktenzeichen offen: Miete ersetzt Anschaffungskosten', 'Aktenzeichen beschaffen und Einordnung prüfen. Wartung ist getrennt zu behandeln.',
 false, false, false, 'nicht_umlagefaehig'),

-- Klaerungsbeduerftig: der Kontoname allein entscheidet nicht ------------------
(null, 'abrechnungsdienst', 'Abrechnungsdienst (unklar)', null,
 'klaerung_erforderlich', '§ 7 Abs. 2 HeizkostenV oder § 1 Abs. 2 Nr. 1 BetrKV', 'Messdienst wie Techem, ista, Brunata oder Minol (umlagefähig) oder Gebühr für die Erstellung der WEG-Jahresabrechnung (Verwaltungskosten, nicht umlagefähig)? Belegeinsicht nach § 18 Abs. 4 WEG anfordern.',
 false, false, false, 'wohnflaeche'),

(null, 'hauswart', 'Hauswart, Hausmeister', '§ 2 Nr. 14',
 'klaerung_erforderlich', '§ 2 Nr. 14 BetrKV', 'Umlagefähig ist nur der Anteil für Hauswartstätigkeiten. Instandhaltung und Reparaturen durch den Hausmeister müssen heraus. Ist der Betrag schon getrennt?',
 false, false, false, 'wohnflaeche'),

(null, 'sonstige_betriebskosten', 'Sonstige Betriebskosten (unaufgeschlüsselt)', '§ 2 Nr. 17',
 'klaerung_erforderlich', '§ 2 Nr. 17 BetrKV', 'Aufschlüsselung anfordern. Ohne Kenntnis der einzelnen Positionen ist keine Umlage möglich, und § 2 Nr. 17 setzt eine Vereinbarung im Mietvertrag voraus.',
 false, false, false, 'wohnflaeche'),

(null, 'wartung_unbestimmt', 'Wartung ohne Nennung des Gewerks', null,
 'klaerung_erforderlich', 'abhängig vom Gewerk', 'Welches Gewerk? Wartung ist je nach Gewerk umlagefähig, Instandsetzung nie.',
 false, false, false, 'wohnflaeche')

on conflict do nothing;
