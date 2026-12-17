// Was fuer ein Blatt ist das, und was muss darauf stehen, damit es taugt.
//
// Warum es das gibt. Die Gegenrechnung in pruefung.ts behandelte bis zum
// 2026-09-02 jedes Dokument wie eine Rechnung. Bei einem Wartungsprotokoll
// meldete sie "kein Gesamtbetrag gelesen" — einen Mangel, der keiner ist, denn
// ein Wartungsprotokoll traegt nie Geld. Umgekehrt fiel nicht auf, wenn einer
// eigenen ausgehenden Abrechnung ein Betrag entnommen und als Kosten gebucht
// wurde.
//
// Ohne die Arten kann eine Vollstaendigkeitspruefung nicht wissen, was
// vollstaendig heisst. Das ist der Grund, warum ADR 0040 die Artenliste und
// diese Pruefung in einem Zug entscheidet.
//
// Die Liste ist nicht am Schreibtisch entstanden, sondern aus 124 echten
// Aufnahmen aus dem Bestand des Gruenders, ausgewertet in
// docs/fachwissen/belegarten.md.
//
// Reine Daten und reine Funktionen. Kein Netz, keine Uhr, kein Modell.

/**
 * Wie ein Dokument zum Geld steht. Das ist die wichtigste Unterscheidung
 * ueberhaupt, wichtiger als die Art selbst.
 */
export type Kategorie =
  /** Kann eine Kostenzeile tragen. */
  | 'traegt_kosten'
  /**
   * Traegt nie Geld. Ein fehlender Betrag ist hier kein Mangel, sondern die
   * Natur des Dokuments.
   */
  | 'ohne_geld'
  /**
   * Sperrfach. Aus einem solchen Dokument darf **nie** eine Kostenzeile
   * entstehen. Lesen ist erlaubt und erwuenscht — Namen, Verteilerschluessel
   * und Bezugsgroessen sind wertvoll —, buchen nicht. Siehe ADR 0040.
   */
  | 'sperrfach'
  /** Weder das eine noch das andere. Es ist nichts weiter zu behaupten. */
  | 'unklar';

export type Dokumentart =
  | 'rechnung'
  | 'abschlagsrechnung'
  | 'gebuehrenbescheid'
  | 'versicherungsbeitrag'
  | 'mahnung'
  | 'messdienstabrechnung'
  | 'hausgeldabrechnung'
  | 'leistungsnachweis'
  | 'lieferschein'
  | 'informationsblatt'
  | 'eigene_notiz'
  | 'eigene_abrechnung'
  | 'mietvertrag'
  | 'mietanpassung'
  | 'angebot'
  | 'kontoauszug'
  | 'wirtschaftsplan'
  | 'sonstiges'
  | 'unlesbar';

/**
 * Ein Feld und wofuer es gebraucht wird.
 *
 * Das `wozu` ist nicht Beiwerk. "Leistungszeitraum fehlt" ist eine
 * Fehlermeldung, "Leistungszeitraum fehlt, sonst faellt die Zeile in keine
 * Abrechnung" ist eine Handlungsanweisung. Der Satz geht unveraendert an den
 * Nutzer.
 */
export type Feldbedarf = {
  feld: string;
  wozu: string;
};

export type Artbeschreibung = {
  kategorie: Kategorie;
  /** Ein Satz fuer den Nutzer und fuer die Feldbeschreibung im Schema. */
  was: string;
  /** Ohne diese Felder ist das Dokument fuer seinen Zweck nicht verwendbar. */
  muss: Feldbedarf[];
  /** Diese koennen darauf stehen. Ihr Fehlen ist kein Mangel. */
  kann: Feldbedarf[];
  /**
   * Ob diese Art mit einem eigenen Ausgabeschema gelesen wird.
   *
   * Drei tun das: die Messdienstabrechnung (ADR 0056), der Mietvertrag
   * (ADR 0072) und die Mietanpassung (ADR 0085). Alle werden in einem zweiten
   * Durchgang gelesen, nachdem der erste die Art bestimmt hat.
   *
   * Das Kennzeichen steht hier und nicht als Name in pruefung.ts, weil das
   * Verzeichnis nach ADR 0040 die einzige Liste ist. Wer es uebersieht, prueft
   * die Felder des einen Schemas gegen die Pflichtangaben des anderen und
   * meldet alles als fehlend.
   */
  eigenesSchema?: true;
};

/**
 * Ein Wert, der nur aus seiner Beschriftung besteht oder aus einem Platzhalter.
 *
 * Der Anlass ist eine Messung an den eigenen Belegen: "Objekt:" ohne etwas
 * dahinter wurde als Treffer gezaehlt. Ein Feld gilt damit als gefuellt, die
 * Vollstaendigkeitspruefung meldet nichts, und niemand erfaehrt, dass dort
 * nichts steht. Ein Treffer ohne Inhalt ist schlechter als kein Treffer: er
 * sieht aus wie Erfolg.
 *
 * Ebenfalls gefunden: das Modell traegt gelegentlich die Zeichenkette "null"
 * ein statt eines leeren Feldes.
 *
 * Bewusst eng gefasst. Erkannt wird nur, was sicher kein Wert ist:
 *
 * 1. Ein Doppelpunkt, hinter dem nichts Bedeutungstragendes mehr steht.
 * 2. Ein Platzhalter wie "keine Angabe", "n/a", "null", "-", "entfaellt".
 * 3. Eine blosse Beschriftung ohne Doppelpunkt, aus einer kurzen Liste.
 *
 * Was nicht erkannt wird, bleibt ein Wert. "Hausmeister" ist eine gueltige
 * Positionsbezeichnung und keine Beschriftung, auch wenn es wie eine aussieht.
 */
const PLATZHALTER = new Set([
  'null', 'nan', 'n/a', 'na', 'k.a.', 'ka', 'keine angabe', 'keine angaben',
  'nicht angegeben', 'nicht vorhanden', 'entfaellt', 'entfällt', 'unbekannt',
  'siehe oben', 'wie oben', 'dito', '--', '---', '—', '–', '-', '.', '/',
]);

/** Blosse Beschriftungen, die ohne Doppelpunkt als Wert auftauchen koennen. */
const BESCHRIFTUNGEN = new Set([
  'objekt', 'liegenschaft', 'verbrauchsstelle', 'gebaeude', 'gebäude',
  'datum', 'rechnungsdatum', 'belegdatum', 'betreff', 'betrifft',
  'rechnungsnummer', 'rechnungsnr', 'rechnungs-nr', 'belegnummer', 'kundennummer',
  'kunden-nr', 'kundennr', 'vertragskonto', 'vertragsnummer', 'kassenzeichen',
  'lieferant', 'empfaenger', 'empfänger', 'rechnungsempfaenger', 'rechnungsempfänger',
  'iban', 'bic', 'telefon', 'fax', 'e-mail', 'email', 'internet',
  'nettobetrag', 'bruttobetrag', 'gesamtbetrag', 'summe', 'zwischensumme',
  'menge', 'betrag', 'bezeichnung', 'position', 'pos', 'zeitraum',
  'leistungszeitraum', 'abrechnungszeitraum', 'ust', 'mwst', 'steuersatz',
]);

export function nurBeschriftung(wert: string | null | undefined): boolean {
  if (wert === null || wert === undefined) return false;

  // Auszeichnung des Markdowns weg, Leerraum zusammenfassen.
  const roh = wert.replace(/[*_`#|]/g, ' ').replace(/\s+/g, ' ').trim();
  if (roh === '') return false; // Leer ist leer, das faengt schon leer().

  const klein = roh.toLowerCase();
  if (PLATZHALTER.has(klein)) return true;

  // Der Doppelpunktfall: alles bis zum letzten Doppelpunkt ist die
  // Beschriftung, dahinter muesste der Wert stehen.
  const doppelpunkt = roh.lastIndexOf(':');
  if (doppelpunkt !== -1) {
    const dahinter = roh.slice(doppelpunkt + 1).trim();
    if (dahinter === '' || PLATZHALTER.has(dahinter.toLowerCase())) return true;
    // Nur noch Satzzeichen dahinter zaehlt auch als nichts.
    if (!/[A-Za-zÄÖÜäöüß0-9]/.test(dahinter)) return true;
    return false;
  }

  return BESCHRIFTUNGEN.has(klein.replace(/[.:]$/, ''));
}

// --- Bausteine, die mehrfach vorkommen ---------------------------------------

const LIEFERANT: Feldbedarf = {
  feld: 'lieferant',
  wozu: 'ohne den Rechnungssteller lässt sich das Dokument keinem Vorgang zuordnen',
};
const DATUM: Feldbedarf = {
  feld: 'rechnungsdatum',
  wozu: 'ordnet das Dokument zeitlich ein, wenn kein Leistungszeitraum dasteht',
};
const BRUTTO: Feldbedarf = {
  feld: 'bruttobetrag',
  wozu: 'ohne Gesamtbetrag entsteht keine Kostenzeile',
};
const POSITIONEN: Feldbedarf = {
  feld: 'positionen',
  wozu: 'eine Rechnung ohne Zeilen lässt sich nicht auf Kostenarten aufteilen',
};
const NUMMER: Feldbedarf = {
  feld: 'rechnungsnummer',
  wozu: 'macht Doppelbuchungen desselben Dokuments auffindbar',
};
/**
 * Wer der Beleg adressiert ist.
 *
 * Bis zum 2026-09-04 gab es dafuer kein Feld, obwohl der Baustein auf 85
 * Prozent der Belege steht. Er ist der einzige, an dem sich ein eingehender
 * Beleg von einer eigenen ausgehenden Abrechnung unterscheiden laesst — und
 * genau diese Verwechslung ist im eigenen Bestand neun Mal vorgekommen.
 *
 * Kann und nicht Muss: wie oft er gelesen wird, ist nicht gemessen, und ein
 * neues Pflichtfeld wuerde bis dahin die halbe Ablage unvollstaendig melden.
 */
const EMPFAENGER: Feldbedarf = {
  feld: 'empfaenger',
  wozu: 'unterscheidet das eingehende Dokument von der eigenen ausgehenden Abrechnung',
};
const NETTO: Feldbedarf = {
  feld: 'nettobetrag',
  wozu: 'trägt die Steuerprobe und die Aufteilung nach Lohnkostenanteil',
};
const ZEITRAUM: Feldbedarf = {
  feld: 'leistungszeitraum',
  wozu: 'entscheidet, in welches Abrechnungsjahr die Zeile fällt',
};
const GEZAHLT: Feldbedarf = {
  feld: 'bereits_gezahlt',
  wozu: 'trennt den Kostenbetrag vom Zahlbetrag, sonst wird der falsche gebucht',
};
const STEUER: Feldbedarf = {
  feld: 'steueraufteilung',
  wozu: 'eine Rechnung mit zwei Steuersätzen braucht zwei Bemessungsgrundlagen',
};

// --- Das Verzeichnis ---------------------------------------------------------

export const VERZEICHNIS: Record<Dokumentart, Artbeschreibung> = {
  // --- traegt Kosten ---------------------------------------------------------

  rechnung: {
    kategorie: 'traegt_kosten',
    was: 'Rechnung eines Handwerkers, Versorgers oder Dienstleisters',
    muss: [LIEFERANT, DATUM, BRUTTO, POSITIONEN],
    kann: [NUMMER, EMPFAENGER, NETTO, STEUER, ZEITRAUM, GEZAHLT,
      { feld: 'skonto_betrag', wozu: 'der ermäßigte Betrag ist bedingt und nie der Rechnungsbetrag' },
      { feld: 'lohnkostenanteil', wozu: 'nach § 35a EStG steuerlich absetzbar' }],
  },

  abschlagsrechnung: {
    kategorie: 'traegt_kosten',
    was: 'Teilrechnung, auf die später eine Schlussrechnung folgt',
    // Ohne eigenes Fach wird sie einmal beim Abschlag und einmal bei der
    // Schlussrechnung gebucht. Genau das ist an vier Sanierungsrechnungen
    // aufgefallen.
    muss: [LIEFERANT, DATUM, BRUTTO],
    kann: [NUMMER, EMPFAENGER, NETTO, STEUER, ZEITRAUM, POSITIONEN, GEZAHLT],
  },

  gebuehrenbescheid: {
    kategorie: 'traegt_kosten',
    was: 'Bescheid einer Behörde, etwa Grundsteuer, Abfall oder Entwässerung',
    // Traegt eine Widerspruchsfrist statt eines Zahlungsziels, meist keine
    // Umsatzsteuer, und der ausgewiesene Betrag ist oft schon um
    // Vorauszahlungen gekuerzt.
    muss: [LIEFERANT, DATUM, BRUTTO],
    kann: [EMPFAENGER, ZEITRAUM, GEZAHLT, POSITIONEN,
      { feld: 'kassenzeichen', wozu: 'die Behörde ordnet die Zahlung darüber zu, nicht über eine Rechnungsnummer' }],
  },

  versicherungsbeitrag: {
    kategorie: 'traegt_kosten',
    was: 'Beitragsrechnung einer Versicherung',
    // Versicherungsteuer ist keine Umsatzsteuer. Ohne dieses Fach meldet die
    // Steuerprobe bei allen fuenf Belegen einen Fehler, der keiner ist.
    muss: [LIEFERANT, BRUTTO, ZEITRAUM],
    kann: [DATUM, NUMMER, EMPFAENGER, NETTO,
      { feld: 'versicherungsteuer', wozu: 'sie ist keine Umsatzsteuer und darf nicht gegen den Steuersatz geprüft werden' }],
  },

  mahnung: {
    kategorie: 'traegt_kosten',
    was: 'Mahnung zu einer bereits vorliegenden Rechnung',
    // Der Beitrag ist umlagefaehig, die Mahnkosten nicht. Deshalb muessen sie
    // getrennt lesbar sein.
    muss: [LIEFERANT, BRUTTO],
    kann: [DATUM, NUMMER,
      { feld: 'mahnkosten', wozu: 'Mahnkosten sind nicht umlagefähig und müssen getrennt stehen' },
      { feld: 'bezugsrechnung', wozu: 'zeigt, welche Rechnung gemeint ist, und verhindert die doppelte Buchung' }],
  },

  messdienstabrechnung: {
    kategorie: 'traegt_kosten',
    eigenesSchema: true,
    was: 'Abrechnungspaket eines Messdienstes über Heizung, Warm- und Kaltwasser',
    // Das dichteste und teuerste Dokument im ganzen Bestand: 52 Prozent der
    // umlagefaehigen Jahreskosten. Es hat ein eigenes Ausgabeschema, weil ein
    // Rechnungsschema es nicht fasst — es traegt keinen Endbetrag, sondern
    // Betraege je Nutzer. Siehe messdienst-schema.json und ADR 0020.
    muss: [
      LIEFERANT,
      { feld: 'abrechnungszeitraum', wozu: 'ohne ihn ist nicht zu sagen, in welche Abrechnung das Paket gehört' },
      { feld: 'einheiten', wozu: 'die verteilten Beträge je Einheit sind der Zweck dieses Dokuments' },
    ],
    kann: [
      { feld: 'gesamtkosten', wozu: 'die Summe je Kostenart, gegen die sich die Einzelbeträge prüfen lassen' },
      { feld: 'verteilerschluessel', wozu: 'der Messdienst gibt ihn vor; er ist ein Nachweis und keine eigene Wahl' },
      { feld: 'zaehler', wozu: 'Zählernummer und Stände belegen den Verbrauch gegenüber dem Mieter' },
      { feld: 'co2', wozu: 'Menge, Kostenanteil und Emissionsfaktor nach CO2KostAufG' },
      { feld: 'brennstoff', wozu: 'Menge und Bestände tragen die Abgrenzung über den Jahreswechsel' },
      { feld: 'lohnkosten_35a', wozu: 'die Lohnkosten nach § 35a je Einheit, wie gedruckt, für die Seite im Brief (ADR 0403)' },
    ],
  },

  hausgeldabrechnung: {
    kategorie: 'traegt_kosten',
    was: 'Jahresabrechnung des WEG-Verwalters an einen Wohnungseigentümer, je Kostenart Gesamt und Ihr Anteil',
    // Eine Rechnung mit eigenem Namen (ADR 0242): Rechnungsbetrag sind die
    // eigenen Gesamtkosten, bereits gezahlt das Hausgeld, Zahlbetrag die
    // Nachzahlung. Je Zeile ist der Betrag "Ihr Anteil"; Gesamtbetrag und die
    // beiden Mengen daneben pruefen nach, dass es der Anteil ist.
    muss: [LIEFERANT, BRUTTO, POSITIONEN, ZEITRAUM],
    kann: [DATUM, EMPFAENGER, GEZAHLT],
  },

  // --- traegt nie Geld -------------------------------------------------------

  leistungsnachweis: {
    kategorie: 'ohne_geld',
    was: 'Arbeitsbericht, Wartungs- oder Messprotokoll, Prüfbescheinigung, Laborbefund',
    // Zweitgroesste Klasse im Bestand: 28 Aufnahmen. Traegt nie Geld, belegt
    // aber die Leistung gegenueber dem Mieter.
    muss: [LIEFERANT],
    kann: [DATUM, ZEITRAUM,
      { feld: 'bezugsrechnung', wozu: 'verbindet den Nachweis mit der Rechnung, die dieselbe Leistung berechnet' }],
  },

  lieferschein: {
    kategorie: 'ohne_geld',
    was: 'Lieferschein: belegt die Menge, nicht die Kosten',
    // Im Bestand liegt ein Lieferschein ueber 5000 Liter Heizoel neben der
    // Rechnung ueber dieselben 5000 Liter. Ohne eigenes Fach wird zweimal
    // gebucht.
    muss: [LIEFERANT],
    kann: [DATUM, { feld: 'menge', wozu: 'die gelieferte Menge trägt die Abgrenzung, nicht den Betrag' }],
  },

  informationsblatt: {
    kategorie: 'ohne_geld',
    was: 'Information, Hinweis, Anschreiben ohne Zahlungsaufforderung',
    // Damit "geprueft und belanglos" von "uebersehen" unterscheidbar wird.
    muss: [],
    kann: [LIEFERANT, DATUM],
  },

  eigene_notiz: {
    kategorie: 'ohne_geld',
    was: 'Eigene Notiz: Zählerstand, Ölbestand, Merkzettel',
    muss: [],
    kann: [DATUM,
      { feld: 'zaehler', wozu: 'ein handschriftlich notierter Stand ist oft die einzige Bezugsgröße' }],
  },

  // --- Sperrfach -------------------------------------------------------------

  eigene_abrechnung: {
    kategorie: 'sperrfach',
    eigenesSchema: true,
    was: 'Eigene ausgehende Betriebskostenabrechnung an einen Mieter',
    // Im Bestand enthaelt sie 345,20 Euro Heizungswartung und 382,03 Euro
    // Gebaeudeversicherung, die beide zusaetzlich als Eingangsrechnung
    // vorliegen. Ohne Sperrfach wird beides doppelt gebucht.
    //
    // Lesen ist ausdruecklich erwuenscht: Objektadresse, Einheiten,
    // Verteilerschluessel und Bezugsgroessen stehen darauf und sind beim
    // Einrichten wertvoll. Nur eine Kostenzeile darf daraus nie entstehen.
    //
    // Bis zum 2026-09-14 stand hier eine leere Mussliste und kein eigenes
    // Schema. Die Absicht war damit beschrieben und nicht umgesetzt: ohne
    // Fragebogen wurde nach keinem dieser Felder je gefragt. ADR 0098 dreht
    // das auf, und das Sperrfach bleibt, wo es ist — es haengt an der
    // Kategorie und nicht am fehlenden Schema.
    //
    // Kein Geld unter `muss`. Was das Sperrfach sperrt, ist Geld, und die drei
    // Pflichtangaben tragen keines: ohne sie ist nur nicht zu sagen, WESSEN
    // Praxis fuer WELCHES Haus und WELCHES Jahr hier steht.
    muss: [
      { feld: 'abrechnungszeitraum', wozu: 'ohne ihn ist nicht zu sagen, für welches Jahr diese Praxis galt' },
      { feld: 'objekt_strasse', wozu: 'ohne Anschrift ist nicht zu sagen, zu welchem Objekt die Abrechnung gehört' },
      { feld: 'absender', wozu: 'die Gegenprobe zur Dokumentart: steht dort ein Messdienst, ist es keine eigene Abrechnung' },
    ],
    kann: [
      { feld: 'verteilerschluessel', wozu: 'das Vorjahr ist ein Nachweis für die eigene Praxis, keine Vorgabe' },
      { feld: 'bezugsgroessen', wozu: 'Gesamtfläche, Personenzahl und Einheitenzahl beim Einrichten' },
      { feld: 'einheit_bezeichnung', wozu: 'sagt, für welche Einheit diese Abrechnung gilt; je Einheit liegt eine vor' },
      { feld: 'kostenarten', wozu: 'die tatsächlich umgelegte Liste, gegen die der nächste Lauf seine Vollständigkeit hält' },
      { feld: 'gesamtbetrag', wozu: 'der Vergleichsmaßstab für das nächste Jahr; springt eine Position, fällt es auf' },
      { feld: 'betrag_einheit', wozu: 'trägt die Summenprobe, die eine ausgelassene Einheit fängt' },
      { feld: 'gesamtkosten', wozu: 'die Kosten dieser Einheit zusammen, wie sie in der Abrechnung stehen; sie tragen die Zusammenfassung nach ADR 0279' },
      { feld: 'vorauszahlung', wozu: 'die Höhe der laufenden Vorauszahlung, die sonst von Hand eingetragen wird' },
      { feld: 'saldo', wozu: 'die zweite Rechenprobe in der Abrechnung: Kosten minus Vorauszahlung' },
      { feld: 'erstellt_am', wozu: 'trägt später die Frage, ob die Abrechnung rechtzeitig erteilt wurde' },
      { feld: 'co2', wozu: 'Menge und Kostenanteile nach CO2KostAufG, soweit ausgewiesen' },
      // ADR 0369, Punkt 4: das Konto des Vermieters, auf das die Mieter
      // zahlen. Vorgeschlagen, wenn im Profil keines steht; gespeichert nur
      // auf den Klick des Vermieters.
      { feld: 'zahlungskonto', wozu: 'das Bankkonto, auf das die Mieter zahlen; fehlt es in den Profildaten, wird es in der Abrechnung vorgeschlagen' },
    ],
  },

  mietvertrag: {
    kategorie: 'sperrfach',
    eigenesSchema: true,
    was: 'Mietvertrag über eine Einheit, zum Wohnen oder als Gewerbe',
    // Sperrfach bleibt es: aus einem Mietvertrag entsteht nie eine Kostenzeile,
    // auch wenn Betraege darauf stehen. Miete ist keine Betriebskosten.
    //
    // Er ist trotzdem das wichtigste Dokument im Haus, und als einziges nicht
    // fuer die Abrechnung, sondern fuer die Einrichtung: aus ihm gehen Haus,
    // Wohnung und Mietverhaeltnis in einem Zug hervor. Jede andere Belegart
    // setzt voraus, dass diese drei schon da sind.
    //
    // Bis zum 2026-09-09 stand hier eine leere Liste, weil ADR 0016 Stufe A
    // hochgeladene Vertraege ausschloss. Die Sperre ist mit ADR 0072 gefallen
    // und kehrt mit dem ersten fremden Vermieter zurueck.
    //
    // Was hier NICHT steht, steht mit Absicht nicht hier: Geburtsdatum,
    // Ausweisnummer, Angaben zum Arbeitgeber, Buergschaften, die Anschrift der
    // Vorwohnung. Sie stehen auf vielen Vertraegen und keines davon braucht
    // diese Software. Art. 5 Abs. 1 lit. c DSGVO.
    muss: [
      { feld: 'mietbeginn', wozu: 'ohne Beginn hat das Mietverhältnis keinen Zeitraum und fällt in keine Abrechnung' },
      { feld: 'objekt_strasse', wozu: 'ohne Anschrift ist nicht zu sagen, zu welchem Objekt der Vertrag gehört' },
      { feld: 'mieter', wozu: 'ohne den Namen des Hauptmieters hat die Abrechnung keinen Empfänger' },
    ],
    kann: [
      // Bis zum 2026-09-11 stand die Wohnflaeche unter `muss`. Sie ist es
      // nicht: gemessen am eigenen Bestand fragt der verbreitete Vordruck des
      // Verlags fuer Hausbesitzer sie gar nicht ab — er fragt Zimmer, Kueche,
      // Bad und Balkon. Ein Vertrag ohne Quadratmeter ist kein mangelhafter
      // Vertrag, und ihn als unvollstaendig zu melden hiesse, dem Vermieter
      // einen Fehler vorzuhalten, den das Formular gemacht hat.
      //
      // Die Zahl kommt dann aus einer frueheren Betriebskostenabrechnung, und
      // steht sie auch dort nicht, wird sie spaetestens beim Rechnen verlangt
      // — dort, wo sie gebraucht wird. Siehe ADR 0090.
      { feld: 'wohnflaeche_m2', wozu: 'Standardschlüssel fast jeder Umlage; fehlt sie hier, kommt sie aus einer früheren Abrechnung oder wird vor dem Rechnen eingetragen' },
      // Die Gegenprobe ist seit ADR 0223 gebaut: `vermieterhinweis` in
      // lib/server/vertragsvorschlag.ts haelt den Namen gegen das Profil
      // (`vergleicheVermieter`, lib/beleg/personen.ts) und gibt einen
      // leichten Hinweis, wenn der Vertrag keine Partei nennt, die das Profil
      // kennt. Bis zum 2026-09-29 stand hier nur der Zweck, und umgesetzt war
      // er nirgends (Issue #468).
      { feld: 'vermieter', wozu: 'die Gegenprobe, ob der Vertrag überhaupt zu diesem Vermieter gehört' },
      // --- Haus und Wohnung ---
      { feld: 'objekt_hausnummer', wozu: 'trennt zwei Objekte derselben Straße' },
      { feld: 'objekt_plz', wozu: 'ordnet den Vertrag einem vorhandenen Objekt zu, wenn die Straße mehrfach vorkommt' },
      { feld: 'objekt_ort', wozu: 'wie die Postleitzahl, siehe ADR 0069' },
      { feld: 'einheit_lage', wozu: 'wird zur Bezeichnung der Einheit, wenn der Vertrag keine Nummer nennt' },
      // Seit ADR 0507: ein ganz vermietetes Haus hat keine Lage im Haus.
      { feld: 'mietgegenstand_haus', wozu: 'sagt, dass das Objekt als Ganzes an einen Mieter vermietet ist; die Einheit heißt dann wie im Vertrag, und nach der Lage wird nicht gefragt' },
      { feld: 'einheit_etage', wozu: 'unterscheidet gleich geschnittene Einheiten im selben Objekt' },
      { feld: 'zimmer', wozu: 'steht auf fast jedem Vertrag und hilft beim Wiedererkennen der Einheit' },
      { feld: 'nutzungsart', wozu: 'Gewerbe wird anders umgelegt und anders besteuert' },
      // --- Mietverhaeltnis ---
      // Bis zum 2026-09-29 hiess ein leeres Mietende zweierlei: unbefristet
      // laut Vertrag, oder nicht gefunden. Seit ADR 0219 sagt `befristung`,
      // was der Vertrag angekreuzt oder gestrichen hat.
      { feld: 'befristung', wozu: 'sagt, ob ein leeres Mietende unbefristet heißt oder nicht gefunden; auf Vordrucken entscheidet das Kreuz oder die Streichung' },
      { feld: 'mietende', wozu: 'nur bei einem befristeten Vertrag; ob er es ist, sagt die Befristung' },
      // Seit ADR 0219. Steht der Vertrag in Mark, wird keiner seiner
      // Mietbetraege als Euro uebernommen.
      { feld: 'waehrung', wozu: 'ein Betrag in Mark ist kein Betrag in Euro; die heutige Miete steht dann in einem späteren Schreiben' },
      { feld: 'kaltmiete', wozu: 'geht in keine Betriebskostenabrechnung ein, sondern in den Abgleich der Zahlungseingänge' },
      { feld: 'vorauszahlung_betriebskosten', wozu: 'ohne sie hat die Abrechnung nichts, wogegen sie den Saldo bildet' },
      { feld: 'vorauszahlung_heizkosten', wozu: 'getrennt geführt, weil viele Verträge sie getrennt ausweisen' },
      { feld: 'mietsachen', wozu: 'Garage, Keller oder Möblierung stecken in der Gesamtmiete, jede mit ihrer Zeile; ohne sie schlägt die Summenprobe auf einem richtigen Vertrag an' },
      { feld: 'gesamtmiete', wozu: 'steht sie im Vertrag, muss sie die Summe der übrigen Beträge sein; das ist die stärkste Probe, die ein Vertrag zulässt' },
      { feld: 'kaution', wozu: 'nach § 551 BGB auf drei Kaltmieten begrenzt, das ist eine Gegenrechnung' },
      // --- Personen ---
      { feld: 'mieter_iban', wozu: 'ordnet einen Zahlungseingang einem Mietverhältnis zu' },
      { feld: 'mieter_email', wozu: 'Zustellweg der Abrechnung' },
      { feld: 'mieter_telefon', wozu: 'Rückfrage bei einer strittigen Position' },
      { feld: 'personenzahl_bei_einzug', wozu: 'Anfangswert der Zeitreihe für den Verteilerschlüssel Personen' },
      // --- Umlage ---
      { feld: 'umlagevereinbarung', wozu: 'ohne Vereinbarung ist nichts umlagefähig; fehlt sie hier, ist sie aus einer früheren Abrechnung nachzutragen' },
      { feld: 'verteilerschluessel', wozu: 'ein im Vertrag genannter Verteilerschlüssel schlägt den Standard des Objekts' },
    ],
  },

  mietanpassung: {
    kategorie: 'sperrfach',
    eigenesSchema: true,
    was: 'Mietanpassung: ein Schreiben, das Miete oder Vorauszahlung ab einem Stichtag ändert',
    // Sperrfach wie der Vertrag: Miete ist keine Betriebskosten, und aus einem
    // Erhoehungsschreiben entsteht nie eine Kostenzeile.
    //
    // Anlass ist ein gemessener Fall vom 2026-09-11. Ein Erhoehungsschreiben
    // wurde als Mietvertrag eingeordnet und als solcher gelesen: die ALTE Miete
    // als Kaltmiete, Konfidenz 1, jedes Feld verankert. Die neue Miete ab dem
    // Stichtag, der einzige Grund fuer das Blatt, kam nirgends an — und ein
    // bestaetigtes Blatt haette die Mietgeschichte auf den alten Wert gesetzt
    // (Issue #47, ADR 0077). Die Art fehlte, nicht das Lesen. ADR 0085.
    //
    // Was hier gelesen wird, geht in die Stufenreihen aus ADR 0077: Kaltmiete
    // und Vorauszahlungen mit Stichtag. Jeder Betrag steht deshalb zweimal,
    // alt und neu; ein einzelner Betrag auf so einem Blatt ist mehrdeutig.
    muss: [
      { feld: 'gilt_ab', wozu: 'ohne Stichtag ist nicht zu sagen, ab wann der neue Betrag gilt, und die Stufe hat keinen Anfang' },
      { feld: 'mieter', wozu: 'ohne den Namen ist nicht zu sagen, zu welchem Mietverhältnis die Anpassung gehört' },
      { feld: 'objekt_strasse', wozu: 'ohne Anschrift ist nicht zu sagen, zu welchem Objekt das Schreiben gehört' },
    ],
    kann: [
      { feld: 'anlass', wozu: 'eine Anpassung der Vorauszahlung und eine Anpassung der Kaltmiete folgen verschiedenen Regeln und werden verschieden geprüft' },
      // Beim Mietvertrag ist die Gegenprobe seit ADR 0223 gebaut. An Schreiben
      // wird sie nicht angeschlossen (ADR 0226): wer unterschreibt, ist oft ein
      // Verwalter, und Eigentuemer, Profilinhaber und Unterzeichner koennen
      // drei verschiedene sein. Zugeordnet wird ueber Anschrift, Empfaenger
      // und Datum.
      { feld: 'vermieter', wozu: 'wer das Schreiben abgesandt hat; für die Zuordnung zählt es nicht (ADR 0226)' },
      { feld: 'objekt_hausnummer', wozu: 'trennt zwei Objekte derselben Straße' },
      { feld: 'objekt_plz', wozu: 'ordnet das Schreiben einem vorhandenen Objekt zu, wenn die Straße mehrfach vorkommt' },
      { feld: 'objekt_ort', wozu: 'wie die Postleitzahl, siehe ADR 0069' },
      { feld: 'einheit_lage', wozu: 'unterscheidet die Einheit, wenn im Objekt mehrere vermietet sind' },
      { feld: 'schreiben_datum', wozu: 'ordnet das Schreiben zeitlich ein und ist der Bezug für die Zustimmungsfrist' },
      { feld: 'kaltmiete_alt', wozu: 'die Gegenprobe gegen die bisherige Stufe: passt der alte Wert nicht zum Bestand, ist etwas verlesen oder es fehlt eine Anpassung dazwischen' },
      { feld: 'kaltmiete_neu', wozu: 'die neue Stufe der Miete ab dem Stichtag, siehe ADR 0077' },
      { feld: 'vorauszahlung_betriebskosten_alt', wozu: 'Gegenprobe gegen die bisherige Vorauszahlung' },
      { feld: 'vorauszahlung_betriebskosten_neu', wozu: 'die neue Stufe der Vorauszahlung; ohne sie hat die nächste Abrechnung nichts, wogegen sie den Saldo bildet' },
      { feld: 'vorauszahlung_heizkosten_alt', wozu: 'Gegenprobe, wenn das Schreiben die Heizkosten getrennt führt' },
      { feld: 'vorauszahlung_heizkosten_neu', wozu: 'die neue Stufe, wenn getrennt geführt' },
      { feld: 'gesamtmiete_alt', wozu: 'steht sie da, muss sie die Summe der alten Beträge sein; das ist eine Gegenrechnung' },
      { feld: 'gesamtmiete_neu', wozu: 'steht sie da, muss sie die Summe der neuen Beträge sein; das ist die stärkste Probe dieses Schreibens' },
      // Seit ADR 0226. Der einzige Betrag, der nur einmal gefragt wird: er ist
      // eine Differenz und keine Spalte, und aus ihm entsteht keine Stufe.
      { feld: 'erhoehung_betrag', wozu: 'zeigt, um wie viel die Kaltmiete steigt, wo das Schreiben es nennt („um 50 EUR auf 590 EUR“)' },
      { feld: 'nur_bestaetigung', wozu: 'eine reine Bestätigung der Miethöhe ändert nichts; weicht ein Betrag ab, gilt er ab dem Datum des Schreibens' },
      { feld: 'zustimmung_erforderlich', wozu: 'eine Erhöhung, die Zustimmung braucht, gilt erst mit ihr; eine Anpassung der Vorauszahlung gilt mit dem Schreiben' },
      { feld: 'zustimmung_datum', wozu: 'ohne Datum der Zustimmung ist nicht zu sagen, ob die Erhöhung wirksam ist' },
    ],
  },

  angebot: {
    kategorie: 'sperrfach',
    was: 'Angebot oder Kostenvoranschlag',
    // Im Bestand kein einziges Mal vorgekommen. Traegt aber Betraege und sieht
    // einer Rechnung aehnlich; ohne eigenes Fach wird ein Angebot als Kosten
    // gebucht.
    muss: [],
    kann: [],
  },

  kontoauszug: {
    kategorie: 'sperrfach',
    was: 'Kontoauszug',
    // Wie angebot: nie vorgekommen, traegt aber Betraege. Ein Kontoauszug
    // belegt eine Zahlung, nicht eine Kosten. Er ist ausserdem das Dokument mit
    // den meisten fremden Personendaten je Blatt.
    muss: [],
    kann: [],
  },

  wirtschaftsplan: {
    kategorie: 'sperrfach',
    was: 'Wirtschaftsplan der Eigentümergemeinschaft: Planzahlen und neues Hausgeld für das kommende Jahr',
    // Seit ADR 0250 (Issue #577). Zwei Wirtschaftsplaene der WEG-Verwaltung
    // wurden als hausgeldabrechnung gelesen und standen damit als Rechnung zu
    // pruefen da. Die Verwaltung schaetzt darin die Kosten des kommenden
    // Jahres und setzt daraus das Hausgeld fest: Planzahlen, keine
    // angefallenen Kosten. Absender, Spalten und Schluessel sind dieselben wie
    // bei der Jahresabrechnung; unterschieden wird an der Ueberschrift, am
    // Zeitraum und am Ergebnis (neues Hausgeld statt Nachzahlung).
    //
    // Sperrfach und nicht ohne_geld: auf dem Blatt stehen Betraege, und sie
    // sind etwas wert, das neue Hausgeld und die Zufuehrung zur Ruecklage.
    // Gelesen werden sie heute nicht, so wie beim Angebot; ob das neue
    // Hausgeld in die Finanzen geht, ist nicht entschieden (ADR 0250, Offene
    // Punkte). Bekommt die Art eine Feldliste, bekommt sie einen Fragebogen.
    muss: [],
    kann: [],
  },

  // --- Rest ------------------------------------------------------------------

  sonstiges: {
    kategorie: 'unklar',
    was: 'Nichts von alledem',
    // Wird dieser Wert haeufig, fehlt ein Fach. Das ist die eigentliche
    // Aufgabe dieses Werts: als Messgroesse dafuer zu dienen, ob die Liste
    // ausreicht.
    muss: [],
    kann: [],
  },

  unlesbar: {
    kategorie: 'unklar',
    was: 'Nicht lesbar',
    // Eine ehrliche Absage ist besser als geratene Zahlen.
    muss: [],
    kann: [],
  },
};

export const DOKUMENTARTEN = Object.keys(VERZEICHNIS) as Dokumentart[];

export function istDokumentart(wert: string | null): wert is Dokumentart {
  return wert !== null && Object.prototype.hasOwnProperty.call(VERZEICHNIS, wert);
}

/**
 * Die Arten, die der Vermieter fuer ein Dokument bestaetigen kann. ADR 0234.
 *
 * Alle bis auf `unlesbar`: das sagt etwas ueber die Aufnahme und nicht ueber
 * die Art, und der Weg dafuer bleibt "neu aufnehmen". Dieselbe Liste steht in
 * Migration 0066 als Pruefregel an `beleg.bestaetigte_art`; ein Test haelt
 * beide gegeneinander.
 */
export const BESTAETIGBARE_ARTEN: readonly Dokumentart[] = DOKUMENTARTEN.filter((a) => a !== 'unlesbar');

export function istBestaetigbar(wert: string | null | undefined): wert is Dokumentart {
  return typeof wert === 'string' && (BESTAETIGBARE_ARTEN as readonly string[]).includes(wert);
}

// --- Die Vollstaendigkeitspruefung -------------------------------------------

/**
 * Wie ein Dokument dasteht.
 *
 * Drei Ausgaenge und nicht zwei. Der dritte ist der wichtige: "traegt nie Geld"
 * ist keine Beanstandung, sondern eine Einordnung. Ohne ihn sieht ein
 * Wartungsprotokoll aus wie eine misslungene Rechnung.
 */
export type Ausgang =
  | 'vollstaendig'
  | 'unvollstaendig'
  | 'ohne_geld'
  | 'gesperrt'
  | 'unbekannt';

export type Vollstaendigkeit = {
  art: Dokumentart | null;
  kategorie: Kategorie;
  ausgang: Ausgang;
  /** Was fehlt, jeweils mit dem Satz, wofuer es gebraucht wird. */
  fehlend: Feldbedarf[];
  /** Ein Satz fuer den Nutzer. */
  text: string;
};

/**
 * Prueft, ob ein gelesenes Dokument die Felder traegt, die seine Art braucht.
 *
 * `vorhanden` ist die Menge der Feldnamen, die tatsaechlich einen Wert tragen.
 * Wer sie bildet, entscheidet der Aufrufer: pruefung.ts leitet sie aus der
 * Rohfassung ab, nachdem sie durch euroZuCent gelaufen ist. Hier wird nicht
 * gerechnet und nichts umgewandelt.
 */
/**
 * Ob diese Art mit einem eigenen Ausgabeschema gelesen wird.
 *
 * Der erste Durchgang benutzt sie, um ein solches Blatt weiterzureichen,
 * statt es mit dem Rechnungsschema zu bewerten.
 */
export function hatEigenesSchema(art: string | null): boolean {
  return istDokumentart(art) && VERZEICHNIS[art].eigenesSchema === true;
}

export function pruefeVollstaendigkeit(
  art: string | null,
  vorhanden: Iterable<string>,
  /**
   * Ob die genannten Felder aus dem eigenen Schema dieser Art stammen.
   *
   * Falsch heisst: sie kommen aus dem Rechnungsschema des ersten Durchgangs.
   * Dann ist ueber die Vollstaendigkeit einer Art mit eigenem Schema nichts zu
   * sagen — ihre Pflichtfelder stehen dort gar nicht zur Verfuegung, und sie
   * alle als fehlend zu melden waere eine Falschmeldung.
   */
  ausEigenemSchema = false,
): Vollstaendigkeit {
  if (!istDokumentart(art)) {
    return {
      art: null,
      kategorie: 'unklar',
      ausgang: 'unbekannt',
      fehlend: [],
      text: art === null
        ? 'Das Modell hat keine Dokumentart genannt.'
        : `Unbekannte Dokumentart "${art}". Das Schema kennt sie nicht.`,
    };
  }

  const beschreibung = VERZEICHNIS[art];
  const menge = new Set(vorhanden);

  // Ein Sperrfach wird trotzdem auf Vollstaendigkeit geprueft. Bis zum
  // 2026-09-09 stand hier `fehlend: []`, weil kein Sperrfach Pflichtfelder
  // hatte; die Abkuerzung war damals folgenlos und ist es seit ADR 0072 nicht
  // mehr. Aus einem Mietvertrag gehen Haus, Wohnung und Mietverhaeltnis
  // hervor, und eine fehlende Wohnflaeche ist ein Mangel, den der Vermieter
  // sehen muss.
  //
  // `gesperrt` sagt etwas ueber das Geld, nicht ueber die Vollstaendigkeit.
  // Beides nebeneinander, in derselben Bauart wie bei `ohne_geld` unten.
  if (beschreibung.kategorie === 'sperrfach') {
    const fehlendImSperrfach = beschreibung.eigenesSchema && !ausEigenemSchema
      ? []
      : beschreibung.muss.filter((f) => !menge.has(f.feld));
    return {
      art,
      kategorie: 'sperrfach',
      ausgang: fehlendImSperrfach.length === 0 ? 'gesperrt' : 'unvollstaendig',
      fehlend: fehlendImSperrfach,
      text: fehlendImSperrfach.length === 0
        ? `${beschreibung.was}. Daraus entsteht keine Kostenzeile, auch wenn Beträge darauf stehen.`
        : `${beschreibung.was}. Daraus entsteht keine Kostenzeile. Es fehlt: ${fehlendImSperrfach.map((f) => `${f.feld} (${f.wozu})`).join('; ')}.`,
    };
  }

  if (beschreibung.kategorie === 'unklar') {
    return {
      art,
      kategorie: 'unklar',
      ausgang: 'unbekannt',
      fehlend: [],
      text: art === 'unlesbar'
        ? 'Das Dokument war nicht lesbar. Neu aufnehmen, mit mehr Licht und ohne Schatten.'
        : 'Das Dokument ließ sich keiner bekannten Art zuordnen. Kommt das häufiger vor, fehlt ein Fach.',
    };
  }

  const fehlend = beschreibung.muss.filter((f) => !menge.has(f.feld));

  if (beschreibung.kategorie === 'ohne_geld') {
    return {
      art,
      kategorie: 'ohne_geld',
      ausgang: fehlend.length === 0 ? 'ohne_geld' : 'unvollstaendig',
      fehlend,
      text: fehlend.length === 0
        ? `${beschreibung.was}. Trägt nie Geld — ein fehlender Betrag ist hier kein Mangel.`
        : `${beschreibung.was}. Es fehlt: ${fehlend.map((f) => f.feld).join(', ')}.`,
    };
  }

  return {
    art,
    kategorie: 'traegt_kosten',
    ausgang: fehlend.length === 0 ? 'vollstaendig' : 'unvollstaendig',
    fehlend,
    text: fehlend.length === 0
      ? `${beschreibung.was}. Alle Pflichtangaben gelesen.`
      : `${beschreibung.was}. Es fehlt: ${fehlend.map((f) => `${f.feld} (${f.wozu})`).join('; ')}.`,
  };
}
