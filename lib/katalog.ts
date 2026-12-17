// Kostenart-Katalog, wortgleich aus supabase/migrations/0002_kostenart_katalog.sql
// und den spaeteren Migrationen, zuletzt 0156 (ADR 0486).
// Wird hier gespiegelt, solange die Oberflaeche noch keine Datenbank liest.
// Aendert sich der Katalog, aendert er sich dort zuerst. Siehe ADR 0015.

import SUCHWORTAUSZUG from './kostenart-suchwoerter.json' with { type: 'json' };

export type Umlagefaehigkeit = 'ja' | 'nein' | 'klaerung_erforderlich';

export type Umlageschluessel =
  | 'wohnflaeche'
  | 'personen'
  | 'einheiten'
  | 'verbrauch'
  | 'miteigentumsanteile'
  | 'externe_abrechnung'
  | 'direktzuordnung'
  | 'nicht_umlagefaehig';

export type Kostenart = {
  code: string;
  bezeichnung: string;
  betrkvZiffer: string | null;
  umlagefaehigkeit: Umlagefaehigkeit;
  rechtsgrundlage: string | null;
  klaerungshinweis: string | null;
  standardSchluessel: Umlageschluessel;
};

/** Klartext fuer die Auswahl. Der Nutzer soll nie einen Code sehen muessen. */
export const SCHLUESSEL_TEXT: Record<Umlageschluessel, string> = {
  wohnflaeche: 'Nach Wohnfläche',
  personen: 'Nach Anzahl der Personen',
  einheiten: 'Zu gleichen Teilen je Wohnung',
  verbrauch: 'Nach gemessenem Verbrauch',
  miteigentumsanteile: 'Nach Miteigentumsanteilen',
  externe_abrechnung: 'Kommt fertig verteilt vom Messdienst',
  direktzuordnung: 'Trifft genau eine Wohnung',
  nicht_umlagefaehig: 'Nicht umlagefähig, trägt der Vermieter',
};

export const SCHLUESSEL_HILFE: Record<Umlageschluessel, string> = {
  wohnflaeche:
    'Die Kosten werden im Verhältnis der Quadratmeter verteilt. Eine Wohnung mit 80 m² in einem Haus mit 200 m² trägt 40 Prozent.',
  personen:
    'Die Kosten werden nach der Anzahl der Bewohner verteilt, monatsgenau. Zieht jemand im Juni ein, zählt er ab Juni mit. Üblich bei Müll und Wasser.',
  einheiten:
    'Jede Wohnung trägt den gleichen Betrag, unabhängig von ihrer Größe. Bei drei Wohnungen also je ein Drittel.',
  verbrauch:
    'Die Kosten werden nach abgelesenen Zählerständen verteilt. Setzt voraus, dass für jede Wohnung ein Zähler vorhanden ist und abgelesen wurde.',
  miteigentumsanteile:
    'Nur bei Eigentumswohnungen. Tragen Sie den Betrag aus der Spalte „Ihr Anteil“ der Hausgeldabrechnung ein, nicht den Betrag für das ganze Haus. Verteilt wird er nur auf Ihre eigenen Wohnungen, nach deren Miteigentumsanteilen.',
  externe_abrechnung:
    'Der Betrag kommt bereits fertig auf die Wohnungen verteilt vom Messdienst. Es wird nichts mehr gerechnet, die Zahlen werden übernommen.',
  direktzuordnung:
    'Die Kosten treffen genau eine Wohnung und werden nicht verteilt. Zum Beispiel eine Reparatur, die nur diese Wohnung betrifft.',
  nicht_umlagefaehig:
    'Diese Kosten dürfen nicht auf die Mieter umgelegt werden. Sie erscheinen in keiner Mieterabrechnung und bleiben beim Vermieter.',
};

export const KATALOG: Kostenart[] = [
  { code: 'grundsteuer', bezeichnung: 'Grundsteuer', betrkvZiffer: '§ 2 Nr. 1', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'wasserversorgung', bezeichnung: 'Wasserversorgung', betrkvZiffer: '§ 2 Nr. 2', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 2 BetrKV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'entwaesserung', bezeichnung: 'Entwässerung, Schmutzwasser', betrkvZiffer: '§ 2 Nr. 3', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 3 BetrKV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'niederschlagswasser', bezeichnung: 'Niederschlagswasser, Regenwasser', betrkvZiffer: '§ 2 Nr. 3', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 3 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'heizung', bezeichnung: 'Heizkosten', betrkvZiffer: '§ 2 Nr. 4', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 4 BetrKV, HeizkostenV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'warmwasser', bezeichnung: 'Warmwasserkosten', betrkvZiffer: '§ 2 Nr. 5', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 5 BetrKV, HeizkostenV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'heizung_warmwasser_verbunden', bezeichnung: 'Heiz- und Warmwasserkosten', betrkvZiffer: '§ 2 Nr. 6', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 6 BetrKV, § 9 HeizkostenV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'aufzug', bezeichnung: 'Aufzug', betrkvZiffer: '§ 2 Nr. 7', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 7 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'strassenreinigung', bezeichnung: 'Straßenreinigung und Winterdienst', betrkvZiffer: '§ 2 Nr. 8', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 8 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'muellbeseitigung', bezeichnung: 'Müllbeseitigung', betrkvZiffer: '§ 2 Nr. 8', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 8 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'gebaeudereinigung', bezeichnung: 'Gebäudereinigung und Ungezieferbekämpfung', betrkvZiffer: '§ 2 Nr. 9', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 9 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'gartenpflege', bezeichnung: 'Gartenpflege', betrkvZiffer: '§ 2 Nr. 10', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 10 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'allgemeinstrom', bezeichnung: 'Allgemeinstrom, Beleuchtung', betrkvZiffer: '§ 2 Nr. 11', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 11 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  // Bezeichnung seit Migration 0156 (ADR 0486, Punkt 8); der Code bleibt (ADR 0015).
  { code: 'schornsteinfeger', bezeichnung: 'Schornsteinfegerarbeiten', betrkvZiffer: '§ 2 Nr. 12', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 12 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'versicherung_gebaeude', bezeichnung: 'Sachversicherung Gebäude', betrkvZiffer: '§ 2 Nr. 13', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 13 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'versicherung_feuer', bezeichnung: 'Feuerversicherung', betrkvZiffer: '§ 2 Nr. 13', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 13 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'versicherung_haftpflicht', bezeichnung: 'Haftpflichtversicherung', betrkvZiffer: '§ 2 Nr. 13', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 13 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  // Die vier Versicherungsarten bis hierher werden seit ADR 0486 nicht mehr
  // angeboten (`NICHT_ANGEBOTEN`); sie bleiben, damit abgelegte Positionen,
  // Abrechnungen und die Rechentests weiter auf sie zeigen.
  { code: 'versicherung_gesamt', bezeichnung: 'Gesammelte Versicherungen', betrkvZiffer: null, umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 13 BetrKV oder § 1 Abs. 1 BetrKV', klaerungshinweis: 'Die Abrechnung nennt nur eine Summe für Versicherungen. Umlagefähig sind Sach- und Haftpflichtversicherung nach § 2 Nr. 13 BetrKV. Enthält die Summe auch eine Rechtsschutzversicherung der Gemeinschaft, gehört dieser Anteil heraus: er ist nach § 1 Abs. 1 BetrKV keine Betriebskostenposition. Welche Policen in der Summe stecken, sagt nur die Belegeinsicht nach § 18 Abs. 4 WEG. Fordern Sie eine Aufschlüsselung an.', standardSchluessel: 'wohnflaeche' },
  // Seit Migration 0156 (ADR 0486, Punkt 1). Recherchiert, nicht anwaltlich
  // geprueft (docs/fachwissen/umlage.md).
  { code: 'versicherung_umlegbar', bezeichnung: 'Versicherung umlegbar', betrkvZiffer: '§ 2 Nr. 13', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 13 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  { code: 'versicherung_nicht_umlegbar', bezeichnung: 'Versicherung nicht umlegbar', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'gemeinschaftsantenne', bezeichnung: 'Gemeinschaftsantenne, Breitbandanschluss', betrkvZiffer: '§ 2 Nr. 15', umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 15 BetrKV', klaerungshinweis: 'Seit dem 1. Juli 2024 sind Kabelweitersendung, das Nutzungsentgelt für eine fremde Antennenanlage und die laufende Grundgebühr für Breitband nicht mehr umlagefähig. Umlagefähig bleiben der Betriebsstrom und die regelmäßige Prüfung der Anlage, sowie das Bereitstellungsentgelt einer Glasfaser-Hausverteilung. Was steht auf der Rechnung, und wann wurde die Anlage errichtet? Bei Anlagen ab dem 1. Dezember 2021 gilt § 2 Nr. 15 a und b gar nicht.', standardSchluessel: 'einheiten' },
  { code: 'waschkueche', bezeichnung: 'Wascheinrichtungen', betrkvZiffer: '§ 2 Nr. 16', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 16 BetrKV', klaerungshinweis: null, standardSchluessel: 'einheiten' },
  { code: 'messdienst', bezeichnung: 'Messdienst: Ablesung, Berechnung, Aufteilung', betrkvZiffer: '§ 2 Nr. 2', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 7 Abs. 2 HeizkostenV, § 2 Nr. 2 BetrKV', klaerungshinweis: null, standardSchluessel: 'wohnflaeche' },
  // Erklaersatz seit Migration 0152 (ADR 0476, #1603), recherchiert, nicht anwaltlich geprueft.
  { code: 'rauchwarnmelder_wartung', bezeichnung: 'Wartung Rauchwarnmelder', betrkvZiffer: '§ 2 Nr. 17', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 17 BetrKV', klaerungshinweis: 'Die jährliche Prüfung der Rauchwarnmelder kann umgelegt werden, wenn der Mietvertrag sie nennt. Kauf, Miete und Ersatz eines defekten Melders werden nie umgelegt.', standardSchluessel: 'einheiten' },

  { code: 'messgeraetemiete_heizung', bezeichnung: 'Miete Heizkostenverteiler oder Wärmezähler', betrkvZiffer: '§ 2 Nr. 4', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 7 Abs. 2 HeizkostenV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'messgeraetemiete_warmwasser', bezeichnung: 'Miete Warmwasserzähler', betrkvZiffer: '§ 2 Nr. 5', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 8 Abs. 2 HeizkostenV, § 7 Abs. 2 HeizkostenV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },
  { code: 'messgeraetemiete_kaltwasser', bezeichnung: 'Miete Kaltwasserzähler', betrkvZiffer: '§ 2 Nr. 2', umlagefaehigkeit: 'ja', rechtsgrundlage: '§ 2 Nr. 2 BetrKV', klaerungshinweis: null, standardSchluessel: 'externe_abrechnung' },

  // Seit Migration 0156 (ADR 0486, Punkt 6): der Vermieter traegt sie, auch
  // wenn der Mietvertrag sie nennt. Recherchiert, nicht anwaltlich geprueft.
  { code: 'nutzerwechselgebuehr', bezeichnung: 'Nutzerwechselgebühr', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 1 BetrKV, BGH, Urteil vom 14.11.2007 – VIII ZR 19/07', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'verwalterverguetung', bezeichnung: 'Verwaltervergütung', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'weg_jahresabrechnung', bezeichnung: 'Erstellung der WEG-Jahresabrechnung', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'instandhaltungsruecklage', bezeichnung: 'Zuführung zur Instandhaltungsrücklage', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'instandhaltung', bezeichnung: 'Instandhaltung und Instandsetzung', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 2 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'bankgebuehren', bezeichnung: 'Bankgebühren, Kontoführung', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'rechtsverfolgung', bezeichnung: 'Rechtsverfolgungskosten', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'rauchwarnmelder_miete', bezeichnung: 'Miete Rauchwarnmelder', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: 'BGH, Urteil vom 11.05.2022 – VIII ZR 379/20', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  // Seit Migration 0104 (ADR 0319, Issue #789). Grundlage ungeprueft: die
  // scharfe Pruefregel schweigt fuer beide (NEIN_UNGEPRUEFT in
  // lib/umlagepruefung.ts).
  { code: 'auslagenpauschale', bezeichnung: 'Auslagenpauschale', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 1 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },
  { code: 'direktkosten_eigentuemer', bezeichnung: 'Direktkosten Eigentümer', betrkvZiffer: null, umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 BetrKV', klaerungshinweis: null, standardSchluessel: 'nicht_umlagefaehig' },

  { code: 'abrechnungsdienst', bezeichnung: 'Abrechnungsdienst (unklar)', betrkvZiffer: null, umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 7 Abs. 2 HeizkostenV oder § 1 Abs. 2 Nr. 1 BetrKV', klaerungshinweis: 'Messdienst wie Techem, ista, Brunata oder Minol (umlagefähig) oder Gebühr für die Erstellung der WEG-Jahresabrechnung (Verwaltungskosten, nicht umlagefähig)? Belegeinsicht nach § 18 Abs. 4 WEG anfordern.', standardSchluessel: 'wohnflaeche' },
  { code: 'heizung_wartung', bezeichnung: 'Wartung der Heizungsanlage', betrkvZiffer: '§ 2 Nr. 4', umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 4 BetrKV', klaerungshinweis: 'Umlagefähig ist die Wartung, nicht die Reparatur. Enthält die Rechnung Ersatzteile, Austausch von Bauteilen oder Instandsetzung, gehören diese Beträge heraus und werden als eigene Zeile unter "Instandhaltung und Instandsetzung" erfasst. Steht auf der Rechnung nur eine Summe, fordern Sie eine Aufschlüsselung an.', standardSchluessel: 'wohnflaeche' },
  { code: 'hauswart', bezeichnung: 'Hauswart, Hausmeister', betrkvZiffer: '§ 2 Nr. 14', umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 14 BetrKV', klaerungshinweis: 'Umlagefähig ist nur der Anteil für Hauswartstätigkeiten. Instandhaltung und Reparaturen durch den Hausmeister müssen heraus. Ist der Betrag schon getrennt?', standardSchluessel: 'wohnflaeche' },
  { code: 'sonstige_betriebskosten', bezeichnung: 'Sonstige Betriebskosten (unaufgeschlüsselt)', betrkvZiffer: '§ 2 Nr. 17', umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 17 BetrKV', klaerungshinweis: 'Sonstige Betriebskosten lassen sich nur umlegen, wenn der Mietvertrag sie einzeln nennt. Steht nur eine Summe ohne Aufschlüsselung da, ist keine Umlage möglich.', standardSchluessel: 'wohnflaeche' },
  // Seit Migration 0152 (ADR 0476, #1603). Recherchiert, nicht anwaltlich
  // geprueft (docs/fachwissen/rohrreinigung-und-ersatzteile.md).
  { code: 'rohrreinigung', bezeichnung: 'Rohrreinigung', betrkvZiffer: '§ 2 Nr. 17', umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 17 BetrKV', klaerungshinweis: 'Eine Verstopfung zu beseitigen ist eine Reparatur und wird nie umgelegt. Regelmäßige, vorbeugende Reinigung lässt sich nur umlegen, wenn der Mietvertrag die Rohrreinigung ausdrücklich nennt, und auch dann ist sie umstritten.', standardSchluessel: 'wohnflaeche' },
  { code: 'wartung_unbestimmt', bezeichnung: 'Wartung ohne Nennung des Gewerks', betrkvZiffer: null, umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: 'abhängig vom Gewerk', klaerungshinweis: 'Welches Gewerk? Wartung ist je nach Gewerk umlagefähig, Instandsetzung nie.', standardSchluessel: 'wohnflaeche' },
];

/**
 * Welche Einzelpositionen in einer Sammelposition stecken koennen.
 *
 * **Wofuer das da ist.** Steht auf einem Blatt eine Sammelposition und
 * daneben eine ihrer Einzelarten, gibt es zwei Lesarten: die Verwaltung hat
 * eine Police getrennt ausgewiesen und den Rest zusammengefasst -- dann sind
 * es zwei verschiedene Betraege -- oder die Einzelzeile steckt **auch** in der
 * Summe, und der Vermieter legt sie zweimal um. Welche gilt, sagt nur das
 * Dokument. `fasseBlaetterZusammen()` in lib/beleg/praxis.ts fragt deshalb
 * nach, statt zu entscheiden. → ADR 0189
 *
 * Die Zuordnung steht hier und nicht dort, weil sie eine Aussage ueber den
 * **Katalog** ist und keine ueber Arithmetik. Eine zweite Sammelposition
 * traegt hier eine zweite Zeile ein, und die Probe gilt ohne weiteres Zutun.
 *
 * `sonstige_betriebskosten` steht bewusst **nicht** darin: die Position ist
 * nicht die Summe bestimmter Katalogarten, sondern der Rest von allem.
 */
export const SAMMELPOSITIONEN: Record<string, readonly string[]> = {
  versicherung_gesamt: [
    'versicherung_gebaeude',
    'versicherung_feuer',
    'versicherung_haftpflicht',
  ],
};

/**
 * Kostenarten, auf deren Rechnungen ueblicherweise Lohnkosten stehen (ADR
 * 0379). Nur fuer die Pruefmaske: dort steht bei ihnen die Zeile
 * „Lohnkosten“ auch leer, bei jeder anderen nur, wenn eine gelesen ist.
 * Gerechnet und eingeordnet wird damit nichts.
 */
export const LOHNKOSTEN_UEBLICH: ReadonlySet<string> = new Set([
  'gebaeudereinigung', 'gartenpflege', 'hauswart', 'strassenreinigung',
  'rauchwarnmelder_wartung', 'schornsteinfeger', 'heizung_wartung', 'wartung_unbestimmt', 'aufzug',
]);

/**
 * Kostenarten, die im Katalog bleiben, aber nicht mehr angeboten werden (ADR
 * 0486, Punkt 2): die vier bisherigen Versicherungsarten. Abgelegte
 * Positionen, Abrechnungen und Rechentests zeigen weiter auf sie, und
 * `kostenart()` findet sie; in keiner Auswahl stehen sie mehr, kein Wort der
 * Wortliste fuehrt zu ihnen, und die Lueckenpruefung erwartet sie nicht.
 */
export const NICHT_ANGEBOTEN: ReadonlySet<string> = new Set([
  'versicherung_gebaeude', 'versicherung_feuer', 'versicherung_haftpflicht', 'versicherung_gesamt',
]);

/** Der Katalog, wie er zur Wahl steht: ohne `NICHT_ANGEBOTEN`, in derselben Reihenfolge. */
export const ANGEBOTEN: readonly Kostenart[] = KATALOG.filter((k) => !NICHT_ANGEBOTEN.has(k.code));

/**
 * Eine Kostenzeile ohne Kostenart (ADR 0495, Punkt 6; Migration 0160): nur
 * neben `nicht_umlagefaehig`. Die Leser der Datenbank fuehren sie mit diesem
 * leeren Code, damit jede Nachschlagetabelle auf ihren Ersatz faellt, und
 * zeigen sie unter `OHNE_KOSTENART_TEXT` als eigene Zeile.
 */
export const OHNE_KOSTENART = '';
export const OHNE_KOSTENART_TEXT = 'Ohne Kostenart';

export function kostenart(code: string): Kostenart | undefined {
  return KATALOG.find((k) => k.code === code);
}

// --- Suchwoerter je Kostenart, Issue #448 ------------------------------------

/**
 * Die Woerter, unter denen eine Kostenart auf Blaettern vorkommt. Fuer das
 * Suchfeld der Oberflaeche: wer "Hausmeister" oder "Wohngebaeudeversicherung"
 * tippt, findet die Kostenart, auch wenn ihr Name anders lautet.
 *
 * Gelesen aus einem Auszug, `lib/kostenart-suchwoerter.json`, nicht aus der
 * Wortliste der Zuordnung selbst: die liegt in lib/beleg/, das die Oberflaeche
 * nicht laden darf (ADR 0045), und bringt 26 KB mit, wo die Woerter 5 KB sind.
 * Die Wortliste bleibt die Quelle. Den Auszug erzeugt
 * `node scripts/suchwoerter.mjs`; dass er ihr folgt, prueft
 * components/__tests__/kostenartwahl.test.ts (Punkt 6 der Durchsicht zu #452).
 *
 * Gesucht wird in beide Richtungen und ohne Bindestrich und Leerraum
 * (`trifft` in components/kostenartwahl.tsx, #1603): "Wohngebäude",
 * "wohngeb" und "Wohngebäude-Versicherung" finden seit ADR 0486 die
 * Versicherung umlegbar. Bis zum 2026-11-09 fand nur ein Teil eines
 * Listenwortes etwas.
 *
 * Fuer die Suche gilt die Strenge der Zuordnung nicht (ADR 0214): ein falscher
 * Treffer dort kostet einen Blick, kein falsches Ergebnis.
 */
export function suchwoerter(code: string): readonly string[] {
  return SUCHWOERTER[code] ?? [];
}

const SUCHWOERTER: Record<string, readonly string[]> = SUCHWORTAUSZUG;

// --- Mitvermietetes, ADR 0181 --------------------------------------------------

/** Die Gruppen der Auswahl, wie `mietsache_art.gruppe` sie fuehrt. */
export type Mietsachengruppe = 'fahrzeug' | 'raum' | 'aussen' | 'einrichtung' | 'zuschlag' | 'rest';

export type Mietsachenart = {
  code: string;
  bezeichnung: string;
  gruppe: Mietsachengruppe;
  sortierung: number;
};

/**
 * Was neben der Wohnung mitvermietet sein kann, wortgleich aus
 * `supabase/migrations/0056_mitvermietetes.sql`.
 *
 * Gespiegelt aus demselben Grund wie der Kostenartkatalog oben: die Maske
 * braucht die Auswahl, und es gibt keine Route, die den Katalog liest. Die
 * Tabelle ist die Quelle; dass beide gleich sind, haelt
 * tests/katalog.test.ts fest. Issue #287.
 */
export const MIETSACHEN: readonly Mietsachenart[] = [
  { code: 'garage', bezeichnung: 'Garage', gruppe: 'fahrzeug', sortierung: 10 },
  { code: 'tiefgaragenstellplatz', bezeichnung: 'Tiefgaragenstellplatz', gruppe: 'fahrzeug', sortierung: 20 },
  { code: 'stellplatz', bezeichnung: 'Stellplatz', gruppe: 'fahrzeug', sortierung: 30 },
  { code: 'carport', bezeichnung: 'Carport', gruppe: 'fahrzeug', sortierung: 40 },
  { code: 'duplexparker', bezeichnung: 'Duplexparker', gruppe: 'fahrzeug', sortierung: 50 },
  { code: 'keller', bezeichnung: 'Keller', gruppe: 'raum', sortierung: 60 },
  { code: 'dachboden', bezeichnung: 'Dachboden', gruppe: 'raum', sortierung: 70 },
  { code: 'abstellraum', bezeichnung: 'Abstellraum', gruppe: 'raum', sortierung: 80 },
  { code: 'garten', bezeichnung: 'Garten', gruppe: 'aussen', sortierung: 90 },
  { code: 'einbaukueche', bezeichnung: 'Einbauküche', gruppe: 'einrichtung', sortierung: 100 },
  { code: 'moeblierung', bezeichnung: 'Möblierung', gruppe: 'einrichtung', sortierung: 110 },
  { code: 'untermietzuschlag', bezeichnung: 'Untermietzuschlag', gruppe: 'zuschlag', sortierung: 120 },
  { code: 'gewerbeanteil', bezeichnung: 'Gewerbeanteil', gruppe: 'zuschlag', sortierung: 130 },
  { code: 'sonstiges', bezeichnung: 'Sonstiges', gruppe: 'rest', sortierung: 999 },
];

/**
 * Die Betriebskostenpauschale einer Garage, aus Migration 0113. Sie steht in
 * derselben Tabelle wie die Arten oben, aber nicht in ihrer Auswahl: sie gibt
 * es nur am Mietverhaeltnis einer Garage, und dort setzt sie die Uebernahme
 * des Garagenvertrags (ADR 0346). Der Fragebogen des Mietvertrags kennt sie
 * nicht, und an einer Wohnung nimmt der Server sie nicht an.
 */
export const GARAGENPAUSCHALE: Mietsachenart = {
  code: 'betriebskostenpauschale', bezeichnung: 'Betriebskostenpauschale', gruppe: 'zuschlag', sortierung: 140,
};
