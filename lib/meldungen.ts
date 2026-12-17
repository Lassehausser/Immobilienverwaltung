// Der Katalog der Meldungen (ADR 0334).
//
// Jede Ursache, die der Vermieter als Satz liest, hat hier genau einen Eintrag:
// eine Kennung, die Stufe nach ADR 0307 und den Satz. Server und Oberflaeche
// lesen dieselbe Datei. Der Server schickt mit einer Absage die Kennung und die
// Werte, die im Satz vorkommen, und den fertigen Satz als Ersatz; die
// Oberflaeche erkennt den Fall an der Kennung und setzt Stufe, Feld und Weg.
//
// Den Wortlaut aendert, wer die Oberflaeche baut (ADR 0049, ADR 0334). Die
// Saetze folgen dem Meldungskatalog (docs/oberflaeche/meldungskatalog.md),
// den Lasse am 2026-10-10 freigegeben hat.
//
// Die Datei liegt unter lib/ und nicht unter app/texte/, weil lib/ nichts aus
// app/ liest (ADR 0045) und der Server sie braucht. Sie ist rein: keine
// Importe, nur Saetze.
//
// Was hier noch fehlt, steht als freier Satz an seiner Stelle im Server. Die
// Ursachen kommen buendelweise dazu.

/**
 * Wohin „kontaktieren Sie uns“ im Satz `lesedienst_ausgefallen` fuehrt: eine
 * Adresse, die die Oberflaeche als Verweis an diese Worte setzt.
 *
 * **Platzhalter: offen und vor dem Livegang zu setzen** (Lasse, 2026-10-26;
 * Issue #1321, #705). Solange null, steht der Satz ohne Verweis da.
 */
export const KONTAKT_BEI_AUSFALL: string | null = null;

/** Die Werte, die in einem Satz vorkommen. Nur, was die Oberflaeche auch anzeigen darf. */
export type Meldungswerte = Readonly<Record<string, string | number | null>>;

/** Die Stufe nach ADR 0307, dazu die Frage, deren Antworten die Knoepfe sind. */
export type Meldungsstufe = 'haelt_an' | 'zu_pruefen' | 'zur_kenntnis' | 'erledigt' | 'systemfehler' | 'frage';

/** Wovon ein Satz handelt. Der Artikel steht dabei, damit der Satz ihn nicht raten muss. */
export const GEGENSTAND = {
  dokument: { dieser: 'Dieses Dokument', der: 'das Dokument' },
  rechnung: { dieser: 'Diese Rechnung', der: 'die Rechnung' },
  mietvertrag: { dieser: 'Dieser Mietvertrag', der: 'der Mietvertrag' },
  schreiben: { dieser: 'Dieses Schreiben', der: 'das Schreiben' },
  abrechnung: { dieser: 'Diese Abrechnung', der: 'die Abrechnung' },
  objekt: { dieser: 'Dieses Objekt', der: 'das Objekt' },
  einheit: { dieser: 'Diese Einheit', der: 'die Einheit' },
  mietverhaeltnis: { dieser: 'Dieses Mietverhältnis', der: 'das Mietverhältnis' },
  position: { dieser: 'Diese Position', der: 'die Position' },
  kaufbewertung: { dieser: 'Diese Bewertung', der: 'die Bewertung' },
  // Ein Eintrag der Liste bekannter Namen (ADR 0389).
  name: { dieser: 'Dieser Name', der: 'der Name' },
  // Seit dem 2026-10-21: eine kaputte Adresse unter /api/mietanpassungen/
  // bekam bis dahin einen Serverfehler, weil es diesen Gegenstand nicht gab
  // (offene Frage 1 an PR #1271).
  mietanpassung: { dieser: 'Diese Mietanpassung', der: 'die Mietanpassung' },
  // Seit dem 2026-11-04: eine Stufe der Vorauszahlung, nach der gefragt war.
  vorauszahlung: { dieser: 'Diese Vorauszahlung', der: 'die Vorauszahlung' },
} as const;

export type Gegenstand = keyof typeof GEGENSTAND;

/**
 * Wie eine Angabe im Satz heisst, klein und mit Artikel. Die Schluessel sind
 * Namen der Angabe, nicht immer die des Felds: `mietbeginn` steht am Feld
 * `…beginn`, `objekt_bezeichnung` am Feld `bezeichnung`. Welches Feld gemeint
 * ist, sagt allein `Mangel.feld` (#983).
 */
export const ANGABE = {
  lieferant: 'der Absender der Rechnung',
  rechnungsdatum: 'das Rechnungsdatum',
  zahlungsdatum: 'das Zahlungsdatum',
  bruttobetrag_cent: 'der Rechnungsbetrag',
  kostenart_code: 'die Kostenart',
  betrag_cent: 'der Betrag',
  lohnkosten_cent: 'die Lohnkosten',
  leistungszeitraum: 'der Leistungszeitraum',
  umlageschluessel: 'der Verteilerschlüssel',
  einheit_id: 'die Einheit',
  betraege_je_einheit: 'die Beträge je Einheit',
  anteile_je_einheit: 'die Anteile je Einheit',
  objekt_bezeichnung: 'die Bezeichnung des Objekts',
  bezeichnung: 'die Bezeichnung',
  mietbeginn: 'der Mietbeginn',
  mietende: 'das Mietende',
  vorname: 'der Vorname',
  nachname: 'der Nachname',
  rechnungsadresse: 'die Rechnungsadresse',
  strasse: 'die Straße',
  hausnummer: 'die Hausnummer',
  plz: 'die Postleitzahl',
  ort: 'der Ort',
  gesellschaft_name: 'der Name der Gesellschaft',
  abrechnungsprinzip: 'das Abrechnungsprinzip',
  beleg_id: 'das Dokument',
  // Die Rechnung ohne Datei (ADR 0383): ohne Objekt entsteht sie nicht.
  objekt_id: 'das Objekt',
  // Die Listen mit einem Speichern (ADR 0374).
  antworten: 'die Antworten',
  antwort: 'die Antwort',
  jahr: 'das Jahr',
  wohnflaeche_m2: 'die Wohnfläche',
  miteigentumsanteil: 'der Miteigentumsanteil',
  vorauszahlung_betriebskosten: 'die Vorauszahlung für Betriebskosten',
  vorauszahlung_heizkosten: 'die Vorauszahlung für Heizkosten',
  // Die Lohnkosten, die der Messdienst je Wohnung druckt (ADR 0403).
  lohnart: 'die Art der Lohnkosten',
  nutzungszeitraum: 'der Nutzungszeitraum',
  // Seit dem 2026-11-04 (Abbau des Bestands der Satzregeln).
  versandtag: 'der Tag des Versands',
  eingegangene_summe: 'die eingegangene Summe',
  iban: 'die IBAN',
  antworttag: 'der Tag der Antwort',
  vereinbarte_kaltmiete: 'die vereinbarte Kaltmiete',
} as const;

/** Angaben in der Mehrzahl: „fehlen“ statt „fehlt“. */
const MEHRZAHL: ReadonlySet<string> = new Set(['betraege_je_einheit', 'anteile_je_einheit', 'antworten', 'lohnkosten_cent']);

export type Angabe = keyof typeof ANGABE;

/** Gross am Satzanfang. */
function gross(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Die Angabe am Satzanfang. Gehoert sie zu einer Position oder einer Stelle
 * im Objekt („Einheit 2, Mietverhältnis 1“), steht diese davor.
 */
function angabeVorn(w: { angabe: Angabe; position?: number; ort?: string }): string {
  const vorn = w.position ? `Position ${w.position}` : w.ort ?? null;
  return vorn ? `${vorn}: ${ANGABE[w.angabe]}` : gross(ANGABE[w.angabe]);
}

type Eintrag<W> = { stufe: Meldungsstufe; satz: (w: W) => string };

function eintrag<W>(stufe: Meldungsstufe, satz: (w: W) => string): Eintrag<W> {
  return { stufe, satz };
}

export const MELDUNGEN = {
  /**
   * Die Pruefseite kommt, weil zu viele Angaben nicht sicher gelesen sind, um
   * einzeln danach zu fragen (ADR 0297). Die Zahl ist die der offenen Punkte,
   * wie sie `offene_punkte` nennt, nie die Grenze (ADR 0417, Issue #1319).
   * Ersetzt „Es sind N Angaben offen, mehr als 3.“ Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  angaben_zu_pruefen: eintrag<{ wo: 'mietvertrag' | 'abrechnung' | 'dokument'; anzahl: number }>(
    'zu_pruefen',
    (w) => `${w.wo === 'mietvertrag' ? 'Im Mietvertrag' : w.wo === 'dokument' ? 'Im Dokument' : 'In der Abrechnung'} `
      + `${w.anzahl === 1 ? 'ist eine Angabe' : `sind ${w.anzahl} Angaben`} zu prüfen.`,
  ),
  /** Die Seite oder die Handlung meint etwas, das es nicht (mehr) gibt. Katalog U18. */
  gibt_es_nicht_mehr: eintrag<{ gegenstand: Gegenstand }>(
    // Zur Kenntnis und keine Panne: meist hat der Vermieter es selbst
    // entfernt, etwa in einem zweiten Fenster (#983).
    'zur_kenntnis',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} gibt es nicht mehr.`,
  ),
  /** Der Stand hat sich geaendert, seit die Seite geladen wurde. Katalog U83. */
  stand_geaendert: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} hat sich inzwischen geändert.`,
  ),
  /** Die Zahlen der Abrechnung haben sich seit dem Erzeugen des Dokuments geaendert. Katalog U83. */
  zahlen_seit_erzeugen_geaendert: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Zahlen der Abrechnung haben sich seit dem Erstellen des Dokuments geändert.',
  ),
  /**
   * Zwei Aufrufe haben dieselbe Abrechnung gleichzeitig neu festgehalten, und
   * auch der zweite Versuch traf auf einen anderen Stand (Issue #1194). Ein
   * neuer Versuch hilft; die Absage traegt `voruebergehend`. Ersetzt fuer
   * diesen Fall „Diesen Eintrag gibt es schon.“, der hier nicht stimmte.
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  abrechnung_gleichzeitig: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Abrechnung wurde gerade an anderer Stelle neu berechnet.',
  ),
  /**
   * Die Bezeichnung einer Position passt zu keiner Kostenart der Wortliste.
   * Katalog U21. Ersetzt „Diese Bezeichnung kennt das System nicht. Bitte
   * ordnen Sie …“ (Lasse, 2026-10-16, #1192).
   */
  kostenart_nicht_zugeordnet: eintrag<{ bezeichnung?: string | null }>(
    'zu_pruefen',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Bezeichnung'} ließ sich keiner Kostenart zuordnen.`,
  ),
  /**
   * Die Bezeichnung einer Position nennt mehrere Kostenarten. Katalog U21;
   * die Kostenarten sind die Antworten. Ersetzt „Diese Zeile nennt mehrere
   * Kostenarten: … Bitte ordnen Sie …“ (#1192).
   */
  kostenart_mehrere: eintrag<{ bezeichnung?: string | null; kostenarten?: string | null }>(
    'frage',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Bezeichnung'} passt zu `
      + `${w.kostenarten?.trim() || 'mehreren Kostenarten'}. Zu welcher gehört sie hier?`,
  ),
  /**
   * Der Verteilerschluessel einer Zeile der eigenen Abrechnung laesst sich
   * mit keinem der acht Werte abbilden, etwa „nach Garage“ fuer einen Teil
   * der Einheiten (ADR 0400, Punkt 5; #941). Vorbelegt wird nichts, und die
   * Praxis lernt ihn nicht. Platzhalter vom Server-Zweig: der Wortlaut geht
   * ueber die Meldungsdurchsicht.
   */
  schluessel_noch_nicht_moeglich: eintrag<{ schluessel?: string | null }>(
    'zu_pruefen',
    (w) => `Den Verteilerschlüssel ${w.schluessel?.trim() ? `„${w.schluessel.trim()}“` : 'dieser Zeile'} gibt es im System noch nicht. `
      + 'Wählen Sie selbst, wie diese Kosten verteilt werden.',
  ),
  /**
   * Eine mitvermietete Sache mit Betrag, deren Kaestchen im Vertrag sichtbar
   * leer ist: sie ist nicht angelegt (ADR 0401, #1145). Ein leichter Hinweis,
   * der nichts sperrt; gibt es die Sache doch, legt der Vermieter sie an.
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  mietsache_kaestchen_leer: eintrag<{ sache?: string | null; betrag?: string | null }>(
    'zur_kenntnis',
    (w) => `${w.sache?.trim() ? `„${w.sache.trim()}“` : 'Diese Sache'} ist nicht angelegt: im Mietvertrag ist das Kästchen leer`
      + `${w.betrag?.trim() ? `, gelesen ist aber ein Betrag von ${w.betrag.trim()}` : ''}.`,
  ),
  /**
   * Ein Rabatt auf einer Rechnung mit Zeilen verschiedener Kostenarten, oder
   * ein Prozentsatz auf die Summe: die Minuszeile bekommt keine vorbelegte
   * Kostenart (ADR 0402, Offene Punkte, nach Empfehlung). Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  /**
   * Die Kostenart einer Zeile ohne eigenes Gewerk kommt aus der
   * gekennzeichneten Ueberschrift des Dokuments (ADR 0475, #1600). Ein
   * Vorschlag, deshalb „prüfen“.
   */
  kostenart_aus_ueberschrift: eintrag<{ ueberschrift: string }>(
    'zu_pruefen',
    (w) => `Die Kostenart kommt aus der Überschrift „${w.ueberschrift.trim()}“.`,
  ),
  /** Wie oben, aus dem Gewerk im Briefkopf (ADR 0475, Punkt 2; seit ADR 0484 ueber die kurze Liste). */
  kostenart_aus_briefkopf: eintrag<{ gewerk: string }>(
    'zu_pruefen',
    (w) => `Die Kostenart kommt aus dem Briefkopf „${w.gewerk.trim()}“.`,
  ),
  /**
   * Wie oben, aus dem Betreff oder dem Satz zur Leistung darunter (ADR 0484,
   * Punkt 1). Nur, wo der Betreff die Kostenart nicht klar macht.
   */
  kostenart_aus_betreff: eintrag<{ betreff?: string | null }>(
    'zu_pruefen',
    (w) => (w.betreff?.trim() ? `Die Kostenart kommt aus dem Betreff „${w.betreff.trim()}“.` : 'Die Kostenart kommt aus dem Betreff.'),
  ),
  /** Wie oben, aus dem Abschnitt des Blattes, unter dem die Zeile steht (ADR 0484, Punkt 1). */
  kostenart_aus_abschnitt: eintrag<{ abschnitt?: string | null }>(
    'zu_pruefen',
    (w) => (w.abschnitt?.trim() ? `Die Kostenart kommt aus dem Abschnitt „${w.abschnitt.trim()}“.` : 'Die Kostenart kommt aus dem Abschnitt des Blattes.'),
  ),
  /**
   * Wie oben, aus den Zeilen derselben Rechnung, die selbst eine Kostenart
   * nennen, alle dieselbe (ADR 0484, Punkt 1).
   */
  kostenart_aus_nachbarzeilen: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Kostenart kommt aus den übrigen Zeilen dieser Rechnung.',
  ),
  /** Wie oben, vom Absender, wenn er ein bekannter Messdienst ist (ADR 0484, Punkt 4). */
  kostenart_aus_messdienst: eintrag<{ absender?: string | null }>(
    'zu_pruefen',
    (w) => `Die Kostenart kommt vom Absender${w.absender?.trim() ? ` „${w.absender.trim()}“` : ''}, einem Messdienst.`,
  ),
  /**
   * „Versicherung“ ohne Art, ausser auf einer Hausgeldabrechnung (ADR 0486,
   * Punkt 4): vorgeschlagen ist „Versicherung umlegbar“, mit „pruefen“.
   */
  kostenart_versicherung_ohne_art: eintrag<{ bezeichnung?: string | null }>(
    'zu_pruefen',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Zeile'} nennt nicht, welche Versicherung es ist. `
      + 'Eine Rechtsschutzversicherung wird nicht umgelegt.',
  ),
  /** Dasselbe fuer „Haftpflicht“ ohne Haus oder Gebaeude (ADR 0486, Folgen vom 2026-11-11). */
  kostenart_haftpflicht_ohne_art: eintrag<{ bezeichnung?: string | null }>(
    'zu_pruefen',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Zeile'} nennt nicht, wessen Haftpflicht es ist. `
      + 'Die private Haftpflicht des Vermieters wird nicht umgelegt.',
  ),
  /**
   * „Strom“ ohne Art, etwa die Jahresrechnung eines Versorgers (ADR 0516,
   * #1726): vorgeschlagen ist „Allgemeinstrom“, mit „pruefen“.
   */
  kostenart_strom_ohne_art: eintrag<{ bezeichnung?: string | null }>(
    'zu_pruefen',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Zeile'} nennt nicht, wofür der Strom ist. `
      + 'Der Strom einer Wohnung oder Werkstatt ist kein Allgemeinstrom, der einer Wärmepumpe gehört zur Heizung.',
  ),
  /** Dasselbe fuer Gas (ADR 0516, Lasse 2026-11-17): vorgeschlagen ist „Heizung“, mit „pruefen“. */
  kostenart_gas_ohne_art: eintrag<{ bezeichnung?: string | null }>(
    'zu_pruefen',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Zeile'} nennt nicht, wofür das Gas ist. `
      + 'Das Gas für die Etagenheizung einer Wohnung gehört nicht zur Heizung des Hauses.',
  ),
  /**
   * Die Kostenart kommt von einer frueher bestaetigten Rechnung desselben
   * Lieferanten (ADR 0517, #1745). `datum` als TT.MM.JJJJ.
   */
  kostenart_wie_rechnung: eintrag<{ datum?: string | null }>(
    'zu_pruefen',
    (w) => `Die Kostenart ist dieselbe wie bei der Rechnung${w.datum?.trim() ? ` vom ${w.datum.trim()}` : ''} desselben Lieferanten.`,
  ),
  /**
   * Die Kostenart vom Blatt steht mit aehnlichem Betrag auch in der letzten
   * Abrechnung des Hauses und ist damit klar (ADR 0525, Punkt 2). Zum Zeigen am Feld.
   */
  kostenart_klar_durch_vorjahr: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Stand mit ähnlichem Betrag auch in der letzten Abrechnung.',
  ),
  /**
   * Die Kostenart steht auch im Vorjahr, der Betrag passt aber nicht oder zaehlt
   * nicht (ADR 0525, Punkt 4). `betrag` in Euro, der des Vorjahres.
   */
  kostenart_im_vorjahr: eintrag<{ betrag?: string | null }>(
    'zu_pruefen',
    (w) => `Stand auch in der letzten Abrechnung${w.betrag?.trim() ? `, dort mit ${w.betrag.trim()}` : ''}.`,
  ),
  /** Von mehreren Kandidaten steht genau einer im Vorjahr (ADR 0525, Punkt 5). */
  kostenart_einzige_im_vorjahr: eintrag<{ kostenart?: string | null }>(
    'zu_pruefen',
    (w) => `Von den möglichen Kostenarten stand nur ${w.kostenart?.trim() || 'eine'} in der letzten Abrechnung.`,
  ),
  /**
   * Eine Zeile mit Verzugskosten traegt nie eine Kostenart ohne „pruefen“
   * (Durchsicht vom 2026-11-11 zu ADR 0484, Punkt 2).
   */
  kostenart_verzug: eintrag<{ bezeichnung?: string | null }>(
    'zu_pruefen',
    (w) => `${w.bezeichnung?.trim() ? `„${w.bezeichnung.trim()}“` : 'Diese Zeile'} nennt Verzugskosten wie einen Säumniszuschlag oder eine Mahngebühr.`,
  ),
  /**
   * Eine Elektronikversicherung ohne Hinweis auf die Solaranlage (ADR 0486,
   * Punkt 3): vorgeschlagen ist „Versicherung nicht umlegbar“, mit „pruefen“.
   */
  kostenart_elektronikversicherung: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Eine Elektronikversicherung der Solaranlage wird nicht umgelegt. Dient sie der Haustechnik aller Mieter, kann sie umlegbar sein.',
  ),
  /**
   * Eine Zeile ist ein Ersatzteil und als Instandhaltung vorgeschlagen
   * (ADR 0476, #1603). Recherchiert, nicht anwaltlich geprueft; im Produkt
   * ohne Zusatz (Lasse, 2026-11-09).
   */
  ersatzteil_nicht_umlegbar: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Ersatzteile gehören zur Reparatur, und Reparaturen zahlt der Vermieter selbst. Umlegbar ist nur die Wartung, also Prüfen, Reinigen und Einstellen.',
  ),
  /**
   * An einer Kostenart der sonstigen Betriebskosten (ADR 0482, #1604): die
   * Mietvertraege aller betroffenen Mietverhaeltnisse nennen sie.
   */
  klausel_vereinbart: eintrag<{ kostenart?: string | null }>(
    'zur_kenntnis',
    (w) => `${w.kostenart?.trim() ? `„${w.kostenart.trim()}“` : 'Diese Kostenart'} ist laut Mietvertrag vereinbart und wird umgelegt.`,
  ),
  /**
   * Dasselbe, wenn mindestens ein Vertrag sie nicht nennt oder nur pauschal
   * auf die Verordnung verweist. `wohnungen` nur, wenn es nicht alle sind.
   */
  klausel_nicht_vereinbart: eintrag<{ kostenart?: string | null; wohnungen?: string | null }>(
    'zur_kenntnis',
    (w) => `${w.kostenart?.trim() ? `„${w.kostenart.trim()}“` : 'Diese Kostenart'} ist laut Mietvertrag${w.wohnungen?.trim() ? ` für ${w.wohnungen.trim()}` : ''} nicht vereinbart und wird nicht umgelegt.`,
  ),
  /**
   * Der Titel des Kastens zur Umlegbarkeit an einer Position (ADR 0495,
   * Punkt 8; Lasse, 2026-11-10, Notiz 25), statt „Rueckfrage“. Dieselbe Frage
   * im Objekt mit einer Einheit statt „Wie wird verteilt?“ (ADR 0496).
   */
  umlegbar_frage: eintrag<Record<string, never>>(
    'frage',
    () => 'Darf die Rechnung auf den Mieter umgelegt werden?',
  ),
  /**
   * Eine Kostenart mit Rueckfrage zur Umlagefaehigkeit (ADR 0317, Punkt 3)
   * ist beim Uebernehmen nicht beantwortet. Steht an der Frage selbst
   * (#1724, Notiz 16; Wortlaut von Lasse in #1749). Bis dahin ein freier Satz aus lib/klaerung.ts, mit
   * „Rückfrage“ und „umlagefähig“ statt der Worte der Frage.
   */
  umlegen_unbeantwortet: eintrag<{ kostenart?: string | null }>(
    'haelt_an',
    (w) => `Beantworten Sie, ob ${w.kostenart?.trim() ? `„${w.kostenart.trim()}“` : 'diese Kostenart'} auf den Mieter umgelegt werden darf.`,
  ),
  /**
   * Die Antwort auf die Vertragsfrage kam an einer Position, an der nicht nach
   * dem Mietvertrag gefragt ist (ADR 0495, Punkt 4): „nicht umlagefaehig“,
   * offene Rueckfrage, Haus mit einer Einheit oder kein unbekannter Vertrag.
   * Gespeichert ist nichts.
   */
  vertragsfrage_nicht_gestellt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Zu dieser Position ist nicht nach dem Mietvertrag gefragt. Die Antwort ist nicht gespeichert.',
  ),
  /**
   * „Reparatur, trage ich selbst“ an einem Dokument, das keine gewoehnliche
   * Rechnung ist (ADR 0495, Punkt 7; Durchsicht 1 zu A3, Befund 11).
   */
  selbst_tragen_nur_rechnung: eintrag<Record<string, never>>(
    'haelt_an',
    () => '„Reparatur, trage ich selbst“ gibt es nur an einer Rechnung.',
  ),
  /** Die eine Frage, wenn ein Vertrag dazu nicht bekannt ist. Knoepfe „Umlegen“ und „Nicht umlegen“. */
  klausel_unbekannt: eintrag<{ kostenart?: string | null; wohnungen?: string | null }>(
    'frage',
    (w) => `Ob der Mietvertrag${w.wohnungen?.trim() ? ` für ${w.wohnungen.trim()}` : ''} ${w.kostenart?.trim() ? `„${w.kostenart.trim()}“` : 'diese Kostenart'} nennt, ist nicht bekannt. Umlegen?`,
  ),
  /** An der Instandhaltung von Rauchwarnmeldern (ADR 0476, #1603), wie der Hinweis im Katalog. */
  rauchwarnmelder_ersatz: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Die jährliche Prüfung der Rauchwarnmelder kann umgelegt werden, wenn der Mietvertrag sie nennt. Kauf, Miete und Ersatz eines defekten Melders werden nie umgelegt.',
  ),
  /**
   * Unter einem Betrag, den die Vorbelegung von netto auf den
   * Rechnungsbetrag gebracht hat (ADR 0358, #1602, Frage 14). Die Zahlen
   * kommen vom Server.
   */
  betrag_netto_auf_brutto: eintrag<{ netto: string; brutto: string }>(
    'zur_kenntnis',
    (w) => `Auf dem Dokument steht netto ${w.netto}; mit Umsatzsteuer anteilig ${w.brutto}.`,
  ),
  /** Die Positionen tragen den gezahlten Betrag laut Zahlvermerk (ADR 0475, #1602). */
  betrag_gezahlt: eintrag<{ betrag: string; rechnungsbetrag: string }>(
    'zu_pruefen',
    (w) => `Laut Zahlvermerk gezahlt: ${w.betrag} statt des Rechnungsbetrags ${w.rechnungsbetrag}.`,
  ),
  nachlass_ohne_kostenart: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Für diesen Rabatt ist keine Kostenart vorbelegt. Wählen Sie die Kostenart der Leistung, die er mindert.',
  ),
  /** Etwas soll noch einmal uebernommen werden. Katalog U38, U54. */
  schon_uebernommen: eintrag<{ gegenstand: Gegenstand }>(
    'zur_kenntnis',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} ist schon übernommen.`,
  ),
  /** Eine Handlung verlangt ein uebernommenes Dokument. Katalog U121. */
  noch_nicht_uebernommen: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} ist noch nicht übernommen.`,
  ),
  /**
   * Das Lesen ist am Lesedienst gescheitert, aus einem Grund, den der
   * Vermieter nicht beheben kann. Ersetzt den freien Satz „Die Datei liegt.
   * Gelesen werden konnte sie gerade nicht. Bitte später …“ (#1057, ADR 0334).
   */
  lesen_gescheitert: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Das Dokument ließ sich gerade nicht lesen.',
  ),
  /**
   * Der Lesedienst ist ausgefallen (ADR 0420, Issue #1321): der Anbieter
   * lehnt jeden Aufruf ab (401, 402, 403), oder es gibt keinen Schluessel.
   * Der Satz ist Lasses vom 2026-10-22, ohne Anbieter und ohne Grund. Wohin
   * „kontaktieren Sie uns“ fuehrt, steht in `KONTAKT_BEI_AUSFALL`.
   */
  lesedienst_ausgefallen: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Das System ist gerade nicht erreichbar. Versuchen Sie es später erneut oder kontaktieren Sie uns.',
  ),
  /**
   * Jeder Versuch einer Reihe ist gescheitert (ADR 0310). Ersetzt „Die Datei
   * liegt. Gelesen werden konnte sie auch nach mehreren Versuchen nicht. Sie
   * koennen sie noch einmal lesen lassen oder entfernen.“ (ADR 0420). Wie es
   * weitergeht, sagen die Knoepfe. Platzhalter vom Server-Zweig: der Wortlaut
   * geht ueber die Meldungsdurchsicht.
   */
  lesen_aufgegeben: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Das Dokument ließ sich auch nach mehreren Versuchen nicht lesen.',
  ),
  /**
   * Der Server wartet zwischen zwei Versuchen und liest gleich noch einmal
   * (ADR 0311, ADR 0420). Wann, sagt `naechster_versuch`. Platzhalter vom
   * Server-Zweig.
   */
  lesen_naechster_versuch: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Das Dokument wird gleich noch einmal gelesen.',
  ),
  /** Der Server liest das Dokument gerade (ADR 0420). Platzhalter vom Server-Zweig. */
  lesen_laeuft: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Das Dokument wird gerade gelesen.',
  ),
  /**
   * Warum ein Garagenvertrag nicht ohne Blick uebernommen wird (ADR 0346,
   * Punkt 4): ein Satz, der sagt, was zu tun ist (#1322, Notiz 19; Lasse am
   * 2026-10-26). Bis dahin „Ein Vertrag über eine Garage wird mit Blick
   * übernommen.“, als feste Zeichenkette in lib/rueckfragen.ts.
   */
  garage_mit_blick: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Bei einer Garage legen Sie fest, zu welcher Einheit sie gehört.',
  ),
  /**
   * Im Mietvertrag ist Mehrwertsteuer vereinbart (ADR 0341, Punkt 2), und
   * uebernommen sind die Betraege ohne sie. Kuerzer als bis zum 2026-10-26
   * (Issue #1317, Notiz 28). Platzhalter vom Server-Zweig: der Wortlaut geht
   * ueber die Meldungsdurchsicht.
   */
  vertrag_mehrwertsteuer: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Im Vertrag ist Mehrwertsteuer vereinbart. Übernommen sind die Beträge ohne Mehrwertsteuer.',
  ),
  /** Der Lesedienst hat mit 429 abgesagt; Warten hilft (Issue #318). */
  lesedienst_ueberlastet: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Der Lesedienst nimmt gerade keine weiteren Dokumente an.',
  ),
  /** Das Lesen hat die Zeitgrenze seines Fragebogens ueberschritten (ADR 0361, #1035). */
  lesen_zu_lange: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Das Dokument ließ sich nicht lesen. Das Lesen hat zu lange gedauert.',
  ),
  /**
   * Ein angemeldetes Konto ohne Einladung will sein Profil anlegen (ADR 0396,
   * #1175). Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  account_nicht_freigeschaltet: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Dieser Account ist nicht freigeschaltet.',
  ),
  /**
   * Der Anmeldedienst war beim Anmelden, Erneuern oder Pruefen der Sitzung
   * gerade nicht zu erreichen: ein Abriss, ein kranker Dienst oder 429, zu
   * viele Anfragen (`voruebergehend` in lib/server/anmeldung.ts). Ueber
   * Adresse, Passwort oder Sitzung ist damit nichts gesagt. Bis zum
   * 2026-10-22 an drei Stellen als freier Satz (Regel 10; Lasse an #1305 zu
   * #1298). Platzhalter vom Server-Zweig: der Wortlaut ist der bisherige.
   */
  anmeldung_nicht_erreicht: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Anmeldung war gerade nicht zu erreichen.',
  ),
  /**
   * Die Abmeldung hat den Anmeldedienst nicht erreicht; die Sitzung kann am
   * Server noch gelten (ADR 0396, #699). Platzhalter vom Server-Zweig: der
   * Wortlaut geht ueber die Meldungsdurchsicht.
   */
  abmelden_nicht_erreicht: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Sitzung ließ sich am Server gerade nicht beenden.',
  ),
  /**
   * Zu viele falsche Anmeldungen vom selben Absender oder fuer dieselbe
   * Adresse (ADR 0452, #699). `anzahl` sind die Minuten bis zum naechsten
   * Versuch. Sagt nicht, ob es die Adresse gibt.
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  anmeldung_gesperrt: eintrag<{ anzahl: number }>(
    'haelt_an',
    ({ anzahl }) => `Zu viele falsche Anmeldungen. Die nächste ist in ${anzahl} ${anzahl === 1 ? 'Minute' : 'Minuten'} möglich.`,
  ),
  /**
   * Ein Konto hat fuer heute so viele Dokumente oder Rueckmeldungen abgelegt,
   * wie ein Tag erlaubt (#1549, ADR 0464). Ab Mitternacht deutscher Zeit geht
   * es weiter. Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  tagesgrenze_erreicht: eintrag<{ was?: 'dokumente' | 'rueckmeldungen' | null }>(
    'haelt_an',
    ({ was }) => was === 'rueckmeldungen'
      ? 'Für heute sind keine weiteren Rückmeldungen möglich. Ab Mitternacht geht es wieder.'
      : 'Für heute nimmt die Ablage keine weiteren Dokumente an. Ab Mitternacht geht es wieder.',
  ),
  /** Das neue Passwort ist kuerzer als verlangt (ADR 0396, Punkt 3; ADR 0452). Platzhalter vom Server-Zweig. */
  passwort_zu_kurz: eintrag<{ anzahl: number }>(
    'haelt_an',
    ({ anzahl }) => `Das Passwort ist zu kurz. Es braucht mindestens ${anzahl} Zeichen.`,
  ),
  /**
   * Das neue Passwort ist laenger als 72 Bytes, die Grenze von bcrypt
   * (scripts/lege-person-an.mjs). Platzhalter vom Server-Zweig.
   */
  passwort_zu_lang: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Das Passwort ist zu lang. Umlaute und Sonderzeichen zählen dabei doppelt.',
  ),
  /**
   * Der Anmeldedienst nimmt das neue Passwort nicht an, etwa weil es das
   * bisherige ist (ADR 0452). Platzhalter vom Server-Zweig.
   */
  passwort_abgelehnt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Das Passwort wurde nicht angenommen. Es darf nicht das bisherige sein.',
  ),
  /**
   * Ein Blatt, das beim Entfernen seines Kopfes frei wurde, ist waehrend des
   * Lesens an sein Dokument zurueckgekommen (ADR 0330); seine eigene Lesung
   * wird nicht geschrieben. Vorher frei in lib/server/belege.ts (#1150).
   */
  datei_wieder_im_dokument: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Datei gehört inzwischen wieder zu einem Dokument und wird mit ihm gelesen.',
  ),
  /**
   * Ein Vertrag, der vor dem Einzug eines Nachfolgers derselben Einheit
   * endet, und der Nachfolger zog vor der Grenze des Hauses ein (ADR 0336,
   * Punkt 2): die Rueckfrage `rueckfrage_frueher` statt der Pruefseite (#913,
   * #1150). Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  frueherer_vertrag_frage: eintrag<{ einheit?: string | null; mieter?: string | null; ab?: string | null }>(
    'frage',
    (w) => `Ist das ein früherer Vertrag ${w.einheit?.trim() ? `der Einheit „${w.einheit.trim()}“` : 'dieser Einheit'}`
      + `${w.mieter?.trim() && w.ab?.trim() ? `, vor dem von ${w.mieter.trim()} ab ${w.ab.trim()}` : ''}?`,
  ),
  /**
   * Eine Mieterhoehung ohne lesbaren Stichtag (ADR 0392): gefragt wird
   * immer, gleich wie alt das Schreiben ist; kein Datum wird geraten.
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  ab_wann_frage: eintrag<{ datum?: string | null }>(
    'frage',
    (w) => `Ab wann gilt die neue Miete aus dem Schreiben${w.datum?.trim() ? ` vom ${w.datum.trim()}` : ''}?`,
  ),
  /**
   * Eine reine Bestaetigung ohne Stichtag, deren Datum im noch nicht
   * abgerechneten Zeitraum liegt (ADR 0392): seit wann sie gilt, zaehlt fuer
   * die naechste Abrechnung. Davor gilt sie ohne Frage spaetestens ab ihrem
   * Datum. Platzhalter wie oben.
   *
   * Drei Antworten (Lasse, 2026-10-16, Frage 37): ein Datum eintragen, das
   * Schreiben abwaehlen, oder der Knopf `KNOPF_AB_BRIEFDATUM` mit dem Datum
   * des Schreibens klein darunter. Er schickt `gilt_ab_briefdatum: true` mit
   * dem Briefdatum als `gilt_ab`; der Betrag gilt dann spaetestens seit
   * diesem Tag. Nur hier, nie bei „Ab wann?“.
   */
  seit_wann_frage: eintrag<{ datum?: string | null }>(
    'frage',
    (w) => `Seit wann gelten die Beträge aus dem Schreiben${w.datum?.trim() ? ` vom ${w.datum.trim()}` : ''}?`,
  ),
  /**
   * Die Bestaetigung sagt „Ab Briefdatum“ (`gilt_ab_briefdatum`) zu einem
   * Schreiben, das nicht „Seit wann?“ fragt, oder mit einem anderen Tag als
   * seinem Datum (ADR 0392, Frage 37). Ein Fehler der Seite. Platzhalter vom
   * Server-Zweig.
   */
  ab_briefdatum_nur_seit_wann: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Ab dem Datum des Schreibens gilt nur eine Bestätigung, die nach dem Tag fragt.',
  ),
  /**
   * Die Uebernahme nennt in `abgewaehlt` einen Brief, der nicht offen unter
   * diesem Vertrag steht: unbekannt, oder schon zu einer Mietstufe geworden
   * (ADR 0392). Ein Fehler der Seite. Platzhalter vom Server-Zweig.
   */
  /**
   * Eine Bestaetigung nennt keinen Brief (`schreiben_id`), und die Datei
   * traegt mehrere (ADR 0392). Welcher gemeint ist, wird nicht geraten. Ein
   * Fehler der Seite. Platzhalter vom Server-Zweig.
   */
  brief_nicht_genannt: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Diese Datei enthält mehrere Schreiben, und die Bestätigung nennt keines davon.',
  ),
  /**
   * Aus der Datei ist schon eine Mietanpassung entstanden, die keinem ihrer
   * Briefe zuzuordnen ist (eine Zeile von vor Migration 0135, ADR 0392). Der
   * Brief bleibt offen, angewendet wird nichts, damit keine Stufe zweimal
   * entsteht. Platzhalter vom Server-Zweig.
   */
  brief_angewendet_unklar: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Aus dieser Datei ist schon eine Mietanpassung entstanden, die keinem Schreiben darin zuzuordnen ist.',
  ),
  abgewaehlt_nicht_offen: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Ein abgewähltes Schreiben steht nicht offen unter diesem Mietvertrag.',
  ),
  // --- Rueckfragen an einem Kostendokument (ADR 0522, ADR 0523, Issue #1742) ---
  // Platzhalter vom Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
  /**
   * Die Kostenart einer Gruppe von Positionen mit derselben offenen Kostenart
   * (ADR 0522, Punkt 2; Lasse: eine Antwort fuer alle). `kostenart` ist die
   * vorgeschlagene, wie der Katalog sie nennt, `wortlaut` die Zeile vom
   * Dokument, `anzahl` die Zahl der Positionen.
   */
  kostenart_frage: eintrag<{ kostenart?: string | null; wortlaut?: string | null; anzahl?: number }>(
    'frage',
    (w) => {
      const mehrere = (w.anzahl ?? 1) > 1;
      if (w.kostenart?.trim()) {
        return `Wir haben als Kostenart „${w.kostenart.trim()}“ gelesen${mehrere ? ` für ${w.anzahl} Positionen` : ''}, aber nicht sicher. Stimmt das?`;
      }
      const zeile = w.wortlaut?.trim() ? ` „${w.wortlaut.trim()}“` : '';
      return mehrere ? `Welche Kostenart haben die ${w.anzahl} Positionen${zeile}?` : `Welche Kostenart hat die Position${zeile}?`;
    },
  ),
  /** Die Antwort „anders“ auf die Frage oben traegt keine Kostenart des Katalogs. */
  kostenart_aus_der_liste: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Wählen Sie eine Kostenart aus der Liste.',
  ),
  /** Das Objekt eines Kostendokuments, das unter keinem liegt (ADR 0522, Punkt 2). */
  objekt_des_dokuments_frage: eintrag<{ objekt?: string | null }>(
    'frage',
    (w) => (w.objekt?.trim() ? `Gehört das Dokument zum Objekt „${w.objekt.trim()}“?` : 'Zu welchem Ihrer Objekte gehört das Dokument?'),
  ),
  /** Ohne Kandidaten fragt das Dokument nicht nach dem Objekt (ADR 0522, Punkt 2). */
  dokument_ohne_passendes_objekt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Anschrift auf dem Dokument passt zu keinem Ihrer Objekte.',
  ),
  /** Wie oben, ohne gelesene Anschrift. */
  dokument_ohne_anschrift: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Auf dem Dokument ist keine Anschrift gelesen.',
  ),
  /** „Keines davon“ auf die Frage nach dem Objekt eines Kostendokuments: die Maske. */
  dokument_zu_keinem_objekt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Das Dokument gehört nach Ihrer Antwort zu keinem Ihrer Objekte.',
  ),
  /**
   * Der Doppelverdacht als Frage (ADR 0522, Punkt 2). Die Werte sind die des
   * anderen Dokuments, schon als Text: Lieferant, Datum TT.MM.JJJJ, Betrag in Euro.
   */
  doppelverdacht_frage: eintrag<{ lieferant?: string | null; datum?: string | null; betrag?: string | null }>(
    'frage',
    (w) => {
      const teile = [w.lieferant?.trim(), w.datum?.trim() ? `vom ${w.datum.trim()}` : null, w.betrag?.trim() ? `über ${w.betrag.trim()}` : null]
        .filter((t): t is string => !!t);
      return `Ein anderes Dokument sieht aus wie dieses${teile.length > 0 ? ` (${teile.join(' ')})` : ''}. Ist es dasselbe Dokument?`;
    },
  ),
  /** Ja auf die Frage oben: es wird nicht uebernommen, die Maske kommt. */
  doppelverdacht_bejaht: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Nach Ihrer Antwort liegt dieses Dokument schon vor. Entfernen Sie die Kopie, oder ändern Sie Ihre Antwort.',
  ),
  /**
   * Die fehlende Seite als Frage (ADR 0523). Welche Seite fehlt, steht als
   * Satz des Hinweises daneben (`Rueckfrage.begruendung`), damit die Frage bei
   * zwei Saetzen bleibt.
   */
  seiten_fehlen_frage: eintrag<Record<string, never>>(
    'frage',
    () => 'Dem Dokument fehlt eine Seite. Reichen Sie sie nach, oder übernehmen Sie das Dokument so?',
  ),
  /** Nach einem Betrag laesst sich nicht fragen, weil die Gegenprobe danach nicht zu rechnen ist (ADR 0522, Folgen). */
  betraege_nicht_pruefbar: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Beträge lassen sich nicht gegen den Rechnungsbetrag prüfen.',
  ),
  /** Die Gegenprobe nach den Antworten zu den Betraegen (ADR 0522, Punkt 6). */
  summe_geht_nicht_auf: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Positionen ergeben zusammen nicht den Rechnungsbetrag.',
  ),
  /** Was an einem Kostendokument keine Frage ist (ADR 0522, Punkt 3). */
  keine_position_gelesen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Auf dem Dokument ist keine Position gelesen.',
  ),
  art_nicht_sicher: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Ob das Dokument Kosten trägt, war nicht sicher zu erkennen.',
  ),
  summen_der_abschnitte: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Summen der Abschnitte auf dem Dokument gehen nicht auf.',
  ),
  schluessel_aus_abschnitt: eintrag<{ position?: number | null }>(
    'haelt_an',
    (w) => `${w.position ? `Position ${w.position}` : 'Eine Position'}: der Verteilerschlüssel kommt aus einem Abschnitt des Dokuments.`,
  ),
  entwurf_gespeichert: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Zu diesem Dokument ist ein Entwurf gespeichert.',
  ),
  keine_vorbelegung: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Das Dokument ließ sich nicht vorbelegen.',
  ),
  betrag_gerechnet: eintrag<{ position?: number | null }>(
    'haelt_an',
    (w) => `${w.position ? `Position ${w.position}` : 'Eine Position'}: der Betrag ist gerechnet, nicht gelesen.`,
  ),
  /** ADR 0522, Offene Punkte: die Rueckfrage traegt schon „nicht umlagefaehig“, und gefragt wird nichts. */
  umlegbarkeit_vorbelegt: eintrag<{ position?: number | null }>(
    'haelt_an',
    (w) => `${w.position ? `Position ${w.position}` : 'Eine Position'} ist als nicht umlagefähig vorbelegt.`,
  ),
  dokument_braucht_durchsicht: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Dieses Dokument braucht eine Durchsicht.',
  ),
  /**
   * Die kurze Frage zum Objekt eines Mietvertrags (ADR 0390, Issue #936):
   * genau ein Objekt liegt nahe, die Anschrift passt aber nicht sicher.
   * Antworten Ja und „Nein, ein anderes Objekt“. Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  dasselbe_objekt_frage: eintrag<{ gelesen?: string | null; objekt?: string | null }>(
    'frage',
    (w) => `${w.gelesen?.trim() ? `Gelesen: „${w.gelesen.trim()}“. ` : ''}Ist das dasselbe Objekt wie `
      + `${w.objekt?.trim() ? `„${w.objekt.trim()}“` : 'das vorgeschlagene'}?`,
  ),
  /**
   * Die Postleitzahl fuer ein neues Objekt aus einem anderen Dokument
   * derselben Anschrift (ADR 0390, Issue #911). Ein Vorschlag am leeren
   * Feld. Platzhalter wie oben.
   */
  plz_aus_anderem_dokument: eintrag<{ plz?: string | null }>(
    'zu_pruefen',
    (w) => (w.plz?.trim()
      ? `Ein anderes Dokument mit derselben Anschrift nennt die Postleitzahl ${w.plz.trim()}.`
      : 'Ein anderes Dokument mit derselben Anschrift nennt eine Postleitzahl.'),
  ),
  /**
   * Die Lage eines Vertrags, dessen Vordruck die Seiten zur Wahl druckt:
   * welche gilt, liess sich nicht lesen (ADR 0390, Issue #911). Platzhalter
   * wie oben.
   */
  lage_seite_offen: eintrag<{ lage?: string | null; seiten?: string | null }>(
    'frage',
    (w) => `${w.lage?.trim() ? `Bei „${w.lage.trim()}“ war nicht zu erkennen, welche Seite gilt.` : 'Welche Seite gilt, war nicht zu erkennen.'}`
      + ` Welche ist es${w.seiten?.trim() ? `: ${w.seiten.trim()}` : ''}?`,
  ),
  /**
   * An der Stelle eines Betrags im Mietvertrag stehen zwei, etwa ein
   * gestrichener und ein neuer (ADR 0427). Vorbelegt ist keiner. `was` ist der
   * Name des Feldes („Kaution“), `betraege` beide in Euro, „2.000,00 € oder
   * 1.260,00 €“. Wortlaut seit dem 2026-10-29 von Nico (#1317); bis dahin
   * „Bei der Kaution stehen zwei Beträge, vermutlich ist einer gestrichen.“
   */
  zwei_betraege_an_einer_stelle: eintrag<{ was?: string | null; betraege?: string | null }>(
    'frage',
    (w) => `Das System hat zwei verschiedene Werte für die ${w.was?.trim() || 'Angabe'} gefunden.`
      + ` Welcher gilt${w.betraege?.trim() ? `: ${w.betraege.trim()}` : ''}?`,
  ),
  /**
   * Als Kaltmiete war die Gesamtmiete gelesen, und eine Vorauszahlung steht
   * daneben (Issue #1239): die Frage mit dem Vorschlag, den der Server rechnet.
   * Die Betraege in Euro, schon als Text. Platzhalter wie oben.
   */
  kaltmiete_statt_gesamtmiete: eintrag<{ gesamtmiete?: string | null; kaltmiete?: string | null }>(
    'frage',
    (w) => `Als Kaltmiete stand die Gesamtmiete von ${w.gesamtmiete ?? 'unbekannt'} da. `
      + `Beträgt die Kaltmiete ${w.kaltmiete ?? 'den Rest'}, also die Gesamtmiete ohne die Vorauszahlung?`,
  ),
  /** Auf die Frage oben mit Nein geantwortet: dann die Pruefseite. Platzhalter wie oben. */
  frueherer_vertrag_verneint: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Nach Ihrer Antwort ist das kein früherer Vertrag dieser Einheit. Wählen Sie die Einheit auf der Prüfseite, oder ändern Sie Ihre Antwort.',
  ),
  /**
   * Die Antwort Ja auf die Frage nach dem frueheren Vertrag soll zurueckgenommen
   * oder geaendert werden, aber der Vertrag ist schon abgelegt (#913, #1150).
   * Aufgehoben wird die Ablage nur ueber das Archiv (ADR 0227, Punkt 10).
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  frueherer_vertrag_abgelegt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Dieser Mietvertrag ist schon als früherer Vertrag abgelegt. Zurückholen können Sie ihn im Archiv.',
  ),
  /**
   * Die Anschrift auf der Abrechnung passt nicht zum gewaehlten Objekt, und die
   * Bestaetigung `objekt_trotz_anschrift` fehlt (ADR 0391, #942). Die Antworten
   * sind die Knoepfe: trotzdem dieses Objekt, oder ein anderes waehlen. Wortlaut
   * vom Server-Zweig, die Meldungsdurchsicht kann ihn berichtigen.
   */
  objekt_trotz_anschrift: eintrag<Record<string, never>>(
    'frage',
    () => 'Die Anschrift auf der Abrechnung passt nicht zu diesem Objekt. Gehört die Abrechnung trotzdem dazu?',
  ),
  /**
   * Eine Abrechnung im Archiv soll uebernommen werden (ADR 0391). Sie liegt
   * dort, weil sie nach dem Vermieter zu keinem Objekt gehoert. Wortlaut wie
   * oben vom Server-Zweig.
   */
  abrechnung_im_archiv: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese Abrechnung liegt im Archiv. Zurückholen können Sie sie dort.',
  ),
  /**
   * Eine Berichtigung leert das Objekt (die Abrechnung geht ins Archiv) und
   * will daneben noch etwas berichtigen; das ginge mit dem Archiv verloren
   * (ADR 0391). Wortlaut wie oben.
   */
  archiv_ohne_weitere_angaben: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Ohne Objekt geht die Abrechnung ins Archiv. Andere Angaben lassen sich dabei nicht berichtigen.',
  ),
  /**
   * Eine Zeile der Umlagepraxis nennt als Quelle eine Abrechnung, die nicht bei
   * diesem Objekt uebernommen ist: eine fremde, eine im Archiv oder eine eines
   * anderen Objekts (ADR 0391). Wortlaut wie oben.
   */
  praxis_aus_fremder_abrechnung: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Eine Zeile stammt aus einer Abrechnung, die nicht bei diesem Objekt übernommen ist.',
  ),
  /** Ins Archiv „zu keinem Objekt“ geht nur eine eigene Abrechnung (ADR 0391). Wortlaut wie oben. */
  nicht_als_abrechnung_eingeordnet: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Dieses Dokument ist nicht als Abrechnung eingeordnet.',
  ),
  /** Eine Handlung verlangt ein gelesenes Dokument. Katalog U130. */
  noch_nicht_gelesen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Dieses Dokument ist noch nicht gelesen.',
  ),
  /**
   * Zum Dokument liegt keine Datei, also gibt es nichts zu lesen (ADR 0383).
   * Zur Kenntnis: es ist so gewollt, eine Rechnung ohne Datei ist von Hand
   * erfasst. Wortlaut vom Server-Zweig, die Meldungsdurchsicht kann ihn
   * berichtigen.
   */
  keine_datei: eintrag<{ gegenstand: Gegenstand }>(
    'zur_kenntnis',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} ist ohne Datei erfasst.`,
  ),
  /**
   * Die Kennung, unter der eine Rechnung ohne Datei entstehen soll, gehoert
   * schon einem anderen Dokument (ADR 0383, Folgen vom 2026-10-16). Die Maske
   * erzeugt sie einmal beim Oeffnen; trifft sie etwas anderes, ist das ein
   * Fehler der Seite und nichts, was der Vermieter beheben kann.
   */
  kennung_vergeben: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Unter dieser Kennung liegt schon ein anderes Dokument.',
  ),
  /**
   * Beim Mietverhaeltnis liegt nur ein Dokument, aus dem nichts uebernommen
   * wird (ADR 0480, Punkt 6). Seit Issue #1609.
   */
  ablage_nur_ohne_wirkung: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Beim Mietverhältnis ablegen lässt sich nur ein Dokument, aus dem nichts übernommen wird. Ändern Sie zuerst seine Art.',
  ),
  /** Die Art laesst sich erst nach dem Lesen bestaetigen. Katalog U130. */
  art_erst_nach_lesen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Art lässt sich erst bestätigen, wenn das Dokument gelesen ist.',
  ),
  /** Aus einem Schreiben ist schon eine Mietanpassung entstanden. Katalog U28. */
  schreiben_schon_angewendet: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Aus diesem Schreiben ist schon eine Mietanpassung entstanden.',
  ),
  /** Ein Schreiben ist ohne Mietanpassung als erledigt vermerkt. Katalog U28. */
  schreiben_ohne_anpassung_erledigt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Dieses Schreiben ist schon als erledigt vermerkt, ohne dass eine Mietanpassung daraus entstanden ist.',
  ),
  /**
   * Die Frage der Abrechnung, wenn ein uebernommenes Schreiben eine andere
   * bisherige Vorauszahlung nennt (Hindernis `bisheriger_betrag_offen`,
   * ADR 0519, Issue #1718). `davor_moeglich` „nein“: der Betrag kann nicht vor
   * `vor_dem` gegolten haben, gefragt wird nur nach dem Monat. Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  bisheriger_betrag_frage: eintrag<{ datum: string; betrag: string; eingetragen: string; vor_dem: string; davor_moeglich: 'ja' | 'nein' }>(
    'frage',
    (w) => `Das Schreiben vom ${w.datum} nennt als bisherige Vorauszahlung ${w.betrag}, eingetragen sind ${w.eingetragen}. `
      + (w.davor_moeglich === 'ja' ? `Galt sie schon vor dem ${w.vor_dem}?` : 'Ab welchem Monat galt sie?'),
  ),
  /**
   * Die Antwort nennt keinen Monat aus der Liste der Frage (ADR 0519). Die
   * Liste hat immer mindestens zwei Monate: bei nur einem wird nicht gefragt.
   */
  bisheriger_betrag_monat_waehlen: eintrag<{ von: string; bis: string }>(
    'haelt_an',
    (w) => `Wählen Sie für die Vorauszahlung einen Monat von ${w.von} bis ${w.bis}.`,
  ),
  /**
   * Hinweis beim Uebernehmen eines Schreibens (ADR 0519, Entscheidung 2 vom
   * 2026-11-17): es nennt fuer eine mitvermietete Sache einen anderen
   * bisherigen Betrag, und er gilt jetzt ab dem Monat des Schreibens.
   * `sache` ist der Name der Art aus dem Katalog („Garage“). Platzhalter vom
   * Server-Zweig.
   */
  bisherige_sache_uebernommen: eintrag<{ datum: string; sache: string; betrag: string; vorher: string; monat: string }>(
    'zur_kenntnis',
    (w) => `Das Schreiben vom ${w.datum} nennt als bisherigen Betrag für ${w.sache} ${w.betrag}, eingetragen waren ${w.vorher}. `
      + `Die ${w.betrag} gelten jetzt ab ${w.monat}.`,
  ),
  /**
   * Hinweis der Abrechnung (`bisheriger_betrag_belegt`, ADR 0519, Punkt 4):
   * der Zeitraum beginnt nach dem Schreiben, ab seinem Monat ist mit dem
   * Betrag laut Schreiben gerechnet. Platzhalter vom Server-Zweig.
   */
  bisheriger_betrag_belegt: eintrag<{ datum: string; betrag: string; eingetragen: string; monat: string }>(
    'zur_kenntnis',
    (w) => `Das Schreiben vom ${w.datum} nennt als bisherige Vorauszahlung ${w.betrag}, eingetragen sind ${w.eingetragen}. `
      + `Ab ${w.monat} ist mit ${w.betrag} gerechnet.`,
  ),
  /**
   * Hinweis beim Uebernehmen eines Schreibens (ADR 0519, Punkt 5): es nennt
   * eine andere bisherige Kaltmiete, und sie gilt jetzt ab dem Monat des
   * Schreibens. Platzhalter vom Server-Zweig.
   */
  bisherige_kaltmiete_uebernommen: eintrag<{ datum: string; betrag: string; vorher: string; monat: string }>(
    'zur_kenntnis',
    (w) => `Das Schreiben vom ${w.datum} nennt als bisherige Kaltmiete ${w.betrag}, eingetragen waren ${w.vorher}. `
      + `Die ${w.betrag} gelten jetzt ab ${w.monat}.`,
  ),
  /** Eine Frage hat sich erledigt, waehrend sie beantwortet wurde. Katalog U66. */
  frage_erledigt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Die Frage hat sich erledigt.',
  ),
  /** Eine Pflichtangabe fehlt. Katalog Muster „Pflichtangabe fehlt“. */
  angabe_fehlt: eintrag<{ angabe: Angabe; position?: number; ort?: string }>(
    'haelt_an',
    (w) => `${angabeVorn(w)} ${MEHRZAHL.has(w.angabe) ? 'fehlen' : 'fehlt'}.`,
  ),
  /** Eine Angabe ist kein Datum. Katalog U14. */
  kein_datum: eintrag<{ angabe: Angabe; position?: number; ort?: string }>(
    'haelt_an',
    (w) => `${angabeVorn(w)} ${MEHRZAHL.has(w.angabe) ? 'sind keine Daten' : 'ist kein Datum'}.`,
  ),
  /** Eine Angabe ist kein Betrag. Katalog U11. */
  kein_betrag: eintrag<{ angabe: Angabe; position?: number; ort?: string }>(
    'haelt_an',
    (w) => `${angabeVorn(w)} ${MEHRZAHL.has(w.angabe) ? 'sind keine Beträge' : 'ist kein Betrag'} in Euro.`,
  ),
  /**
   * Eine Angabe ist keine Zahl, etwa eine Wohnfläche als Text (ADR 0374).
   * Platzhalter vom Server-Zweig: der Wortlaut geht über die
   * Meldungsdurchsicht.
   */
  keine_zahl: eintrag<{ angabe: Angabe; position?: number; ort?: string }>(
    'haelt_an',
    (w) => `${angabeVorn(w)} ${MEHRZAHL.has(w.angabe) ? 'sind keine Zahlen' : 'ist keine Zahl'}.`,
  ),
  /** Ein Zeitraum endet vor seinem Beginn. Katalog U24. */
  ende_vor_beginn: eintrag<{ angabe: Angabe; position?: number; ort?: string }>(
    'haelt_an',
    (w) => `${angabeVorn(w)} endet vor seinem Beginn.`,
  ),
  /** Das Mietende liegt vor dem Mietbeginn. Katalog U24, Wortlaut nach Lasse (2026-10-10). */
  mietende_vor_mietbeginn: eintrag<{ ort?: string; mietbeginn?: string }>(
    'haelt_an',
    (w) => `${w.ort ? `${w.ort}: das` : 'Das'} Mietende liegt vor dem Mietbeginn${w.mietbeginn ? ` (${w.mietbeginn})` : ''}.`,
  ),
  /**
   * Eine Uebernahme oder Eingabe hat Maengel; die einzelnen stehen in der Liste
   * daneben, je mit Kennung und Feld. Vorher an 17 Stellen frei (#1059).
   */
  angaben_unvollstaendig: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Angaben sind nicht vollständig.',
  ),
  /**
   * Ohne Profil laesst sich nichts hochladen: der Beleg verweist auf das
   * Profil (Migration 0001). Bis zum 2026-10-16 ein Serverfehler, etwa nach
   * dem Zuruecksetzen eines Kontos (#1154, Lasse am 2026-10-16).
   */
  profil_fehlt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Zuerst Ihre Profildaten.',
  ),
  /** Eine Rechnung ohne eine einzige Position. */
  keine_position: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Rechnung hat keine Position.',
  ),
  /** Die Positionen ergeben mehr als der Rechnungsbetrag. Katalog U9. */
  positionen_ueber_rechnungsbetrag: eintrag<{ summe: string; rechnungsbetrag: string }>(
    'haelt_an',
    (w) => `Die Positionen ergeben zusammen ${w.summe} und damit mehr als der Rechnungsbetrag von ${w.rechnungsbetrag}.`,
  ),
  /**
   * Die Lohnkosten einer Position liegen ueber ihrem Betrag (ADR 0379).
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  lohnkosten_ueber_betrag: eintrag<{ position: number; lohnkosten: string; betrag: string }>(
    'haelt_an',
    (w) => `Position ${w.position}: die Lohnkosten von ${w.lohnkosten} sind höher als der Betrag von ${w.betrag}.`,
  ),
  /**
   * Die Lohnkosten der Rechnung sind hoeher als die Summe ihrer Positionen
   * (#1193). Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  lohnkosten_ueber_rechnung: eintrag<{ lohnkosten?: string | null; summe?: string | null }>(
    'haelt_an',
    (w) => `Die Lohnkosten${w.lohnkosten ? ` von ${w.lohnkosten}` : ''} sind höher als die Summe der Positionen`
      + `${w.summe ? ` von ${w.summe}` : ''}.`,
  ),
  /**
   * Die Lohnkosten der Rechnung lassen sich nicht verteilen: die Positionen
   * haben verschiedene Kostenarten, oder eine traegt keinen Betrag ab null
   * (Lasse, 2026-10-16, #1193: „verteilt nichts und fragt einmal“).
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  lohnkosten_je_position: eintrag<{ lohnkosten?: string | null }>(
    'haelt_an',
    (w) => `Die Lohnkosten${w.lohnkosten ? ` von ${w.lohnkosten}` : ''} verteilen sich nicht von selbst auf diese Positionen. `
      + 'Tragen Sie sie je Position ein.',
  ),
  /**
   * Die Lohnkosten der Rechnung gleichen genau ihrer Umsatzsteuer (Lasse,
   * 2026-10-16, #1193). Ein Hinweis, keine Sperre. Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  lohnkosten_wie_umsatzsteuer: eintrag<{ lohnkosten?: string | null }>(
    'zu_pruefen',
    (w) => `Die Lohnkosten${w.lohnkosten ? ` von ${w.lohnkosten}` : ''} gleichen der Umsatzsteuer der Rechnung.`,
  ),
  /** Die Betraege je Einheit ergeben nicht den Betrag der Position. Katalog U9. */
  je_einheit_ungleich_position: eintrag<{ position: number; summe: string; betrag: string }>(
    'haelt_an',
    (w) => `Position ${w.position}: die Beträge je Einheit ergeben ${w.summe}, die Position nennt ${w.betrag}.`,
  ),
  /*
   * Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357, #864).
   * Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  /** Die Anteile je Einheit sind keine Liste aus Einheit und Anteil. */
  anteile_ungeformt: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: die Anteile je Einheit sind keine Liste aus Einheit und Anteil.`,
  ),
  /** Ein Anteil ist keine ganze Zahl ab 0. */
  anteil_keine_ganze_zahl: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: ein Anteil je Einheit ist keine ganze Zahl ab 0.`,
  ),
  /** Ein Anteil ueber der Obergrenze (`ANTEIL_HOECHSTENS` in lib/server/bestaetigen.ts). */
  anteil_zu_gross: eintrag<{ position: number; hoechstens?: string }>(
    'haelt_an',
    (w) => `Position ${w.position}: ein Anteil je Einheit ist größer als ${w.hoechstens ?? '1.000.000'}.`,
  ),
  /** Kein Anteil ist groesser als 0: keine Einheit truege etwas. */
  anteile_alle_null: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: jeder Anteil je Einheit ist 0, also trägt keine Einheit die Kosten.`,
  ),
  /** Dieselbe Einheit steht zweimal bei den Anteilen. */
  anteil_einheit_doppelt: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: eine Einheit steht bei den Anteilen zweimal.`,
  ),
  /** Eine Einheit oder Anteile, nicht beides. */
  einheit_oder_anteile: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: eine Direktzuordnung nennt eine Einheit oder Anteile je Einheit, nicht beides.`,
  ),
  /** Anteile an einer Position, die keine Direktzuordnung ist. */
  anteile_nur_bei_direktzuordnung: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: Anteile je Einheit gibt es nur bei einer Direktzuordnung.`,
  ),
  /*
   * Einheiten von einer Position ausnehmen und was nach Anzahl gezaehlt wird
   * (ADR 0510, #1763). Platzhalter vom Server-Zweig wie die Anteile darueber.
   */
  /** Die herausgenommenen Einheiten sind keine Liste von Kennungen. */
  ohne_einheiten_ungeformt: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: die herausgenommenen Einheiten sind keine Liste von Einheiten.`,
  ),
  /** Herausnehmen bei einem Schluessel, der nicht nach einer Groesse verteilt. */
  ohne_einheiten_nur_nach_groesse: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: Einheiten herausnehmen geht nur bei Verteilung nach Fläche, Wohnungen, Miteigentumsanteilen, Verbrauch oder Personen.`,
  ),
  /** Eine herausgenommene Einheit gehoert nicht zum Objekt der Rechnung. */
  ohne_einheit_fremd: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: eine herausgenommene Einheit gehört nicht zu diesem Objekt.`,
  ),
  /** Jede Einheit des Objekts ist herausgenommen: keine truege etwas. */
  ohne_einheiten_alle: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: alle Einheiten sind herausgenommen, also trägt keine Einheit die Kosten.`,
  ),
  /** Was gezaehlt wird, ohne Anteile oder zu lang. */
  anteile_bezeichnung_ungueltig: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: was gezählt wird, steht nur neben Anteilen je Einheit und hat höchstens 60 Zeichen.`,
  ),
  /** Eine Einheit der Anteile gehoert nicht zum Objekt der Rechnung. */
  anteil_einheit_fremd: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: eine Einheit bei den Anteilen gehört nicht zu diesem Objekt.`,
  ),
  /*
   * Die Lohnkosten nach § 35a, die der Messdienst je Wohnung druckt (ADR
   * 0403, #1172). `ort` ist „Lohnkosten des Messdienstes 2“. Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  /** Die Lohnkosten des Messdienstes sind keine Liste aus Eintraegen. */
  messdienstlohn_ungeformt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Lohnkosten des Messdienstes sind keine Liste aus Einheit, Kostenposition und Betrag.',
  ),
  /** Lohnkosten des Messdienstes an einem Dokument, das keine Messdienstabrechnung ist. */
  messdienstlohn_nur_am_messdienst: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Lohnkosten des Messdienstes gibt es nur an einer Messdienstabrechnung.',
  ),
  /** Der Anteil der Wohnung liegt ueber den Lohnkosten des Hauses. */
  messdienstlohn_anteil_ueber_lohnkosten: eintrag<{ ort?: string; anteil?: string; lohnkosten?: string }>(
    'haelt_an',
    (w) => `${w.ort ?? 'Lohnkosten des Messdienstes'}: der Anteil der Wohnung${w.anteil ? ` von ${w.anteil}` : ''} `
      + `ist höher als die Lohnkosten${w.lohnkosten ? ` von ${w.lohnkosten}` : ''}.`,
  ),
  /** Die Lohnkosten des Hauses liegen ueber dem Betrag der Kostenposition. */
  messdienstlohn_ueber_betrag: eintrag<{ ort?: string; lohnkosten?: string; betrag?: string }>(
    'haelt_an',
    (w) => `${w.ort ?? 'Lohnkosten des Messdienstes'}: die Lohnkosten${w.lohnkosten ? ` von ${w.lohnkosten}` : ''} `
      + `sind höher als der Betrag${w.betrag ? ` von ${w.betrag}` : ''}.`,
  ),
  /** Die Einheit gehoert nicht zum Objekt der Messdienstabrechnung. */
  messdienstlohn_einheit_fremd: eintrag<{ ort?: string }>(
    'haelt_an',
    (w) => `${w.ort ?? 'Lohnkosten des Messdienstes'}: die Einheit gehört nicht zu diesem Objekt.`,
  ),
  /** Eine Garage traegt keinen Anteil (ADR 0346). */
  anteil_an_garage: eintrag<{ position: number }>(
    'haelt_an',
    (w) => `Position ${w.position}: eine Garage trägt keinen Anteil.`,
  ),
  /**
   * Eine Direktzuordnung ohne Einheit und ohne Anteile haelt die Abrechnung an
   * (ADR 0357). Kommt nur vor, wenn eine Zeile an Bestaetigen und Aendern
   * vorbei so geschrieben wurde.
   */
  direktzuordnung_ohne_einheit: eintrag<{ lieferant?: string | null; kostenart?: string | null }>(
    'haelt_an',
    (w) => `${w.lieferant?.trim() || 'Eine Rechnung'}: bei ${w.kostenart?.trim() || 'einer Kostenart'} fehlt, welche Einheit die Kosten trägt.`,
  ),
  /**
   * Der Abrechnungszeitraum laeuft noch; gerechnet ist mit den vereinbarten
   * Vorauszahlungen (Hinweis `vorauszahlung_angenommen`). Wortlaut Lasse,
   * 2026-10-11 (#987): „Die wichtige Information ist, der Abrechnungszeitraum
   * laeuft noch. Fertig.“
   */
  /**
   * Das Zahlungskonto laeuft auf einen anderen Namen als den Absender
   * (`kontoinhaber_weicht_ab` an Pruefung und Profil, #1196). Ein Hinweis in
   * Schritt 1 und in den Einstellungen, nichts haelt an (ADR 0380, Punkt 2).
   * Platzhalter: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  kontoinhaber_weicht_ab: eintrag<{ absender: string; kontoinhaber: string }>(
    'zur_kenntnis',
    (w) => `Das Bankkonto läuft auf „${w.kontoinhaber}“, der Absender heißt „${w.absender}“. Auf der Abrechnung steht deshalb „Kontoinhaber ${w.kontoinhaber}“.`,
  ),
  vorauszahlung_angenommen: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Der Abrechnungszeitraum läuft noch.',
  ),
  /**
   * Messdienstzeilen derselben Art beruehren den Zeitraum der Heizkostenzeile
   * einer Hausgeldabrechnung, decken ihn aber nicht (Hinweis
   * `heizkosten_teilweise_gedeckt`, Durchsicht Befund N2). Vorher frei im
   * Server mit „Bitte prüfen.“ am Ende (#1150, Punkt 11). Platzhalter vom
   * Server-Zweig: der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  heizkosten_teilweise_gedeckt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Die Heizkosten können doppelt zählen: die Abrechnung des Messdienstes deckt den Zeitraum der '
      + 'Heizkosten aus der Hausgeldabrechnung nur teilweise.',
  ),
  /**
   * Ob das Objekt zu einer Eigentuemergemeinschaft gehoert, ist noch offen
   * (Hinweis `eigentuemergemeinschaft_offen`, ADR 0337, Punkt 4; #914). Die
   * Antworten sind die Knoepfe „Ja“ und „Nein“. Platzhalter vom Server-Zweig:
   * der Wortlaut geht ueber die Meldungsdurchsicht.
   */
  eigentuemergemeinschaft_offen: eintrag<Record<string, never>>(
    'frage',
    () => 'Gehört das Objekt zu einer Eigentümergemeinschaft?',
  ),
  /**
   * Der Abrechnungsdienst einer Hausgeldabrechnung ergibt auf den Cent die
   * Verbrauchserfassung der Messdienstabrechnung desselben Hauses (ADR 0360,
   * #858). Ein Vorschlag neben der Rueckfrage, der Knopf heisst „Nicht
   * umlegen“; die Antwort gibt der Vermieter. `posten` nur, wenn der Betrag
   * die Summe mehrerer Posten ist. Platzhalter vom Server-Zweig: der Wortlaut
   * geht ueber die Meldungsdurchsicht.
   */
  nicht_umlegen_wie_messdienst: eintrag<{ betrag: string; posten?: string | null }>(
    'frage',
    (w) => `Nicht auf die Mieter umlegen: dieselben ${w.betrag} stehen schon in der Abrechnung des Messdienstes${w.posten ? `, dort als ${w.posten}` : ''}.`,
  ),
  /*
   * Eine Kostenzeile steckt schon in einem Posten der Messdienstabrechnung
   * desselben Hauses (ADR 0372). Platzhalter vom Server-Zweig: der Wortlaut
   * geht ueber die Meldungsdurchsicht, Satz und Knopf zusammen (Punkt 7).
   */
  /**
   * Sie geht nicht in die Abrechnung ein. Am Hinweis steht der Knopf „Doch
   * umlegen“, und der Satz sagt, was er aufhebt. `summe` nur, wenn erst die
   * Summe mehrerer Kostenzeilen dieser Kostenart den Posten ergibt.
   */
  im_messdienst_enthalten: eintrag<{ kostenart?: string | null; betrag: string; lieferant?: string | null; summe?: string | null }>(
    'zur_kenntnis',
    (w) => `${w.kostenart?.trim() || 'Diese Kosten'} über ${w.betrag}${w.lieferant?.trim() ? ` von ${w.lieferant.trim()}` : ''}`
      + ' steht schon in der Abrechnung des Messdienstes und ist hier nicht umgelegt.'
      + (w.summe ? ` Dort steht sie mit weiteren Kosten derselben Art zusammen als ${w.summe}.` : ''),
  ),
  /** Der Vermieter hat sie doch umgelegt; die Antwort laesst sich zuruecknehmen. */
  im_messdienst_doch_umgelegt: eintrag<{ kostenart?: string | null; betrag: string; lieferant?: string | null }>(
    'zur_kenntnis',
    (w) => `${w.kostenart?.trim() || 'Diese Kosten'} über ${w.betrag}${w.lieferant?.trim() ? ` von ${w.lieferant.trim()}` : ''}`
      + ' ist umgelegt, obwohl sie schon in der Abrechnung des Messdienstes steht.',
  ),
  /**
   * Der Zweifelsfall (ADR 0376): derselbe Posten passt zu mehr als einer
   * Position, und keine wird still ausgelassen. Am Hinweis steht der Knopf,
   * der diese als die waehlt, die nicht umgelegt wird.
   */
  im_messdienst_zweifel: eintrag<{ kostenart?: string | null; betrag: string; lieferant?: string | null }>(
    'zu_pruefen',
    (w) => `${w.kostenart?.trim() || 'Diese Kosten'} über ${w.betrag}${w.lieferant?.trim() ? ` von ${w.lieferant.trim()}` : ''}`
      + ' steht vielleicht schon in der Abrechnung des Messdienstes. Derselbe Betrag passt dort auch zu einer anderen Position.',
  ),
  /** „Nicht umlegen“ an einer Position, bei der nichts zu waehlen ist (ADR 0376). */
  im_messdienst_ohne_wahl: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Bei dieser Position ist nichts zu wählen.',
  ),
  /** „Doch umlegen“ an einer Position im Zweifelsfall, die schon umgelegt wird (ADR 0376). */
  im_messdienst_zu_waehlen: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Position wird umgelegt, solange nicht gewählt ist, welche Position der Messdienst schon trägt.',
  ),
  /** „Doch umlegen“ an einer Position, die in keinem Posten des Messdienstes steckt. */
  nicht_im_messdienst: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Position steht in keiner Abrechnung des Messdienstes.',
  ),
  /**
   * Speichern an einer uebernommenen Rechnung ist gescheitert, und der Stand
   * davor ist wiederhergestellt (ADR 0359, Punkt 1.3). Kein zweiter Satz:
   * „nicht gespeichert“ sagt, dass der vorige Stand gilt.
   */
  aenderung_nicht_gespeichert: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Änderung ist nicht gespeichert.',
  ),
  /**
   * Dasselbe, und auch der Stand davor liess sich nicht wiederherstellen
   * (ADR 0359, Punkt 1.3). Die Rechnung kann dann ohne Kostenzeilen oder
   * nicht mehr als uebernommen dastehen; der Satz sagt, was zu tun ist.
   */
  alter_stand_nicht_wiederhergestellt: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Änderung ist nicht gespeichert, und der vorige Stand der Rechnung ließ sich nicht wiederherstellen. '
      + 'Prüfen Sie die Rechnung und übernehmen Sie sie neu.',
  ),
  /**
   * Die Wohnflaeche aus einer eigenen Abrechnung soll uebernommen werden, aber
   * die Einheit hat inzwischen eine. Eine vorhandene wird nie ueberschrieben
   * (ADR 0356, Punkt 2).
   */
  wohnflaeche_schon_eingetragen: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Einheit hat schon eine Wohnfläche.',
  ),
  /**
   * Die Wohnflaeche aus einer eigenen Abrechnung soll uebernommen werden, aber
   * die Abrechnung bringt sie nicht mehr mit: entfernt, einer anderen Einheit
   * zugeordnet oder nicht mehr die juengste ganzjaehrige (ADR 0356, Punkt 2).
   */
  wohnflaeche_vorschlag_entfallen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Abrechnung nennt für diese Einheit keine Wohnfläche mehr.',
  ),
  /**
   * Die Wohnflaeche einer oder mehrerer Einheiten weicht von ihrer juengsten
   * ganzjaehrigen eigenen Abrechnung ab (Hinweis `wohnflaeche_weicht_ab` in
   * Schritt 1 der Abrechnung, ADR 0385). Die Antworten sind „Übernehmen“,
   * „Behalten“ und eine eigene Zahl. Platzhalter vom Server-Zweig: der
   * Wortlaut geht ueber die Meldungsdurchsicht.
   */
  wohnflaeche_weicht_ab: eintrag<{ anzahl?: number }>(
    'frage',
    (w) => `${Number(w.anzahl) > 1 ? `Bei ${Number(w.anzahl)} Einheiten` : 'Bei einer Einheit'} nennt Ihre letzte Abrechnung `
      + 'eine andere Wohnfläche als eingetragen. Welche gilt?',
  ),
  /**
   * Fuer ein oder mehrere Mietverhaeltnisse ist ein Mietvertrag uebernommen,
   * aber nicht bekannt, was er zur Umlage vereinbart (Hinweis in Schritt 1
   * der Abrechnung, ADR 0433). Platzhalter vom Server-Zweig: der Wortlaut geht
   * ueber die Meldungsdurchsicht.
   */
  umlagevereinbarung_unbekannt: eintrag<{ anzahl?: number }>(
    'zur_kenntnis',
    (w) => `${Number(w.anzahl) > 1 ? `Bei ${Number(w.anzahl)} Mietverhältnissen` : 'Bei einem Mietverhältnis'} ist nicht bekannt, `
      + 'welche Kosten der Mietvertrag zur Umlage vereinbart. Das System prüft dort nicht, was umgelegt werden darf.',
  ),
  /**
   * Eine Antwort darauf, aber die Einheit weicht inzwischen von keiner oder
   * einer anderen Abrechnung ab (ADR 0385): die Seite ist veraltet.
   */
  wohnflaeche_abweichung_entfallen: eintrag<{ ort?: string }>(
    'haelt_an',
    (w) => `${w.ort?.trim() ? `${w.ort.trim()}: die` : 'Die'} Wohnfläche weicht inzwischen nicht mehr so von der Abrechnung ab.`,
  ),
  /*
   * Mehrere Antworten in einer Anfrage, ganz oder gar nicht (ADR 0374).
   * Platzhalter vom Server-Zweig: der Wortlaut geht über die
   * Meldungsdurchsicht.
   */
  /** Derselbe Fall steht zweimal in einer Liste von Antworten. */
  doppelt_beantwortet: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${gross(GEGENSTAND[w.gegenstand].der)} steht zweimal in den Antworten.`,
  ),
  /** Ein Mietverhältnis, das den Abrechnungszeitraum nicht berührt. */
  nicht_im_zeitraum: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} liegt nicht im Abrechnungszeitraum.`,
  ),
  /** Eine Einheit, ein Mietverhältnis oder eine Rechnung aus einem anderen Objekt. */
  nicht_in_diesem_objekt: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} gehört nicht zu diesem Objekt.`,
  ),
  /**
   * Die Kaution eines Mietverhaeltnisses fuer Wohnraum liegt ueber drei
   * Grundmieten am Mietbeginn (ADR 0167, Regel in lib/kaution.ts). Ein
   * Hinweis, kein Hindernis: gespeichert wird trotzdem. Katalog U153, ohne
   * Rechenweg und Rechtshinweis; § 551 BGB ist nicht anwaltlich geprueft.
   * `grenze` ist der Betrag von drei Kaltmieten (#1178, Punkt 2).
   */
  kaution_ueber_drei_kaltmieten: eintrag<{ kaution: string; grenze: string }>(
    'zu_pruefen',
    (w) => `Die Kaution von ${w.kaution} liegt über drei Kaltmieten (${w.grenze}).`,
  ),
  /**
   * Ein Mietvertrag, dessen Vermieter der Vermieter als „jemand anderes“
   * beantwortet hat: er steht im Archiv, und es entsteht kein
   * Mietverhaeltnis (ADR 0389, Punkt 9). Platzhalter vom Server-Zweig: der
   * Wortlaut geht über die Meldungsdurchsicht.
   */
  vermieter_ist_jemand_anderes: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Dieser Mietvertrag ist laut Ihren Angaben der eines anderen Vermieters und wird nicht übernommen.',
  ),
  /**
   * Eine Antwort auf die Frage nach einem Namen gilt in allen Dokumenten und
   * wird in der Liste bekannter Namen zurueckgenommen, nicht am Dokument
   * (ADR 0389). Platzhalter vom Server-Zweig: der Wortlaut geht über die
   * Meldungsdurchsicht.
   */
  rolle_in_der_liste_entfernen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese Antwort gilt für den Namen in allen Dokumenten. Zurückgenommen wird sie, indem Sie den Namen aus der Liste bekannter Namen entfernen.',
  ),
  /**
   * Ein Mietvertrag steht im Archiv, weil sein Vermieter in der Liste
   * bekannter Namen als „jemand anderes“ steht (ADR 0389, Punkt 9). Zurueck
   * kommt er nur dort. Platzhalter vom Server-Zweig.
   */
  im_archiv_ueber_die_liste: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Dieser Mietvertrag steht im Archiv, weil sein Vermieter in der Liste bekannter Namen als jemand anderes steht. Zurück kommt er, wenn Sie dort die Antwort ändern oder den Namen entfernen.',
  ),
  /** Ein freigegebener Stand wird nicht ueberschrieben. Katalog U33. */
  freigegeben_unveraenderlich: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese Abrechnung ist freigegeben und lässt sich nicht mehr ändern. Ersetzen Sie sie durch eine neue Fassung.',
  ),
  /**
   * Eine XML-Datei, die keine Rechnung nach XRechnung oder ZUGFeRD ist, etwa
   * ein SVG oder eine Webseite. Abgewiesen, bevor sie abgelegt ist (Issue
   * #1174, Punkt 3; ADR 0395, Entscheidung 7). `datei` ist der Dateiname, wie
   * der Vermieter ihn hochgeladen hat. Platzhalter vom Server-Zweig: der
   * Wortlaut geht über die Meldungsdurchsicht.
   */
  xml_keine_rechnung: eintrag<{ datei?: string | null }>(
    'haelt_an',
    (w) => `${w.datei?.trim() ? `„${w.datei.trim()}“` : 'Diese Datei'} ist eine XML-Datei, aber keine `
      + 'elektronische Rechnung. Sie ist nicht abgelegt.',
  ),
  /**
   * „Daten herunterladen" (Issue #1348): alles zusammen ist groesser, als ein
   * ZIP ohne ZIP64 fassen kann (4 GB, lib/server/zip.ts). Ein neuer Versuch
   * hilft nicht.
   */
  daten_zu_gross_fuer_download: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Ihre Daten sind zusammen größer als 4 GB. So viel lässt sich noch nicht in einer Datei herunterladen.',
  ),
  /**
   * „Daten herunterladen" (Issue #1348): mehr Dateien, als ein ZIP ohne
   * ZIP64 fassen kann (65.535 Eintraege, lib/server/zip.ts). Eigene Meldung,
   * weil „größer als 4 GB“ dann nicht stimmt (Lasse an #1372).
   */
  zu_viele_dateien_fuer_download: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Sie haben mehr als 65.000 Dateien. So viele lassen sich noch nicht in einer Datei herunterladen.',
  ),
  /**
   * Eine Datei ist groesser, als die Ablage annimmt: allgemein 25 MiB
   * (`HOECHSTGROESSE` in lib/server/belege.ts), eine XML-Rechnung 2 MiB
   * (`HOECHSTENS_XML_ZEICHEN` in lib/beleg/erechnung.ts, Befund 1 der zweiten
   * Sicherheitspruefung vom 2026-10-22). `grenze_mib` ist die Grenze, die
   * gegriffen hat, `groesse_mib` die gemessene Groesse (fehlt, wenn das Lesen
   * abgebrochen wurde), `typ` ist 'xml' bei der XML-Grenze, `datei` der
   * Dateiname.
   *
   * Die Groesse wird auf eine Stelle nach dem Komma **aufgerundet**: gerundet
   * hiessen 2,3 MiB sonst „2 MiB“, und das laese sich neben „mehr als 2 MiB“
   * wie ein Widerspruch (Lasse an #1305). Aufgerundet liegt die Zahl immer
   * ueber der Grenze. Eine ganze Zahl steht ohne Komma. Platzhalter vom
   * Server-Zweig.
   */
  datei_zu_gross: eintrag<{
    grenze_mib?: number | null; groesse_mib?: number | null; typ?: 'xml' | null; datei?: string | null;
  }>(
    'haelt_an',
    (w) => {
      const welche = w.datei?.trim() ? `„${w.datei.trim()}“` : 'Die Datei';
      const grenze = w.grenze_mib ?? 25;
      const auf = w.groesse_mib == null ? null : Math.ceil(w.groesse_mib * 10) / 10;
      const wie = auf === null
        ? `größer als ${grenze} MiB`
        : `${Number.isInteger(auf) ? String(auf) : auf.toFixed(1).replace('.', ',')} MiB groß`;
      return w.typ === 'xml'
        ? `${welche} ist ${wie}. Eine XML-Rechnung nimmt die Ablage nur bis ${grenze} MiB an.`
        : `${welche} ist ${wie}. Mehr als ${grenze} MiB nimmt die Ablage nicht an.`;
    },
  ),
  /**
   * Ein PDF hat mehr Seiten, als gelesen werden: dieselbe Grenze wie fuer die
   * Anzeige (`HOECHSTENS_SEITEN` in lib/server/anzeige.ts; Issue #1175,
   * Punkt 3; ADR 0395). Ein neuer Versuch hilft nicht. Platzhalter vom
   * Server-Zweig.
   *
   * Seit dem 2026-10-18 (Lasse, Frage 42) rät der Satz nicht mehr pauschal,
   * in Teilen hochzuladen: bei einem einzigen langen Dokument hilft Teilen
   * nicht, nur wenn die Datei mehrere Dokumente enthält (ADR 0395, Offene
   * Punkte).
   */
  zu_viele_seiten: eintrag<{ hoechstens?: number | null }>(
    'haelt_an',
    (w) => (w.hoechstens
      ? `Das Dokument hat mehr als ${w.hoechstens} Seiten und wird deshalb nicht gelesen. Enthält die Datei mehrere Dokumente, laden Sie diese einzeln hoch.`
      : 'Das Dokument hat zu viele Seiten und wird deshalb nicht gelesen. Enthält die Datei mehrere Dokumente, laden Sie diese einzeln hoch.'),
  ),
  /**
   * Das Ablegen einer hochgeladenen Datei ist an der Ablage gescheitert. Die
   * Ursache (Status, Abriss) geht nur ins Protokoll (Issue #1176, Punkt 1).
   * Platzhalter vom Server-Zweig.
   */
  datei_nicht_hochgeladen: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Datei ließ sich gerade nicht hochladen.',
  ),
  /**
   * Die abgelegte Datei eines Dokuments war zum Lesen nicht zu holen. Bis zum
   * 2026-10-18 stand die Antwort der Ablage im Satz (Issue #1176, Punkt 1).
   * Platzhalter vom Server-Zweig.
   */
  datei_nicht_zu_laden: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Datei dieses Dokuments ließ sich gerade nicht laden.',
  ),
  /**
   * Das Dokument sollte zu einem anderen Objekt oder in den Eingang, und die
   * Datei liess sich nicht mitnehmen; die Zuordnung bleibt dann, wie sie war.
   * Bis zum 2026-10-18 mit dem Pfad der Ablage im Satz (Issue #1176,
   * Punkt 1). Platzhalter vom Server-Zweig.
   */
  zuordnung_nicht_geaendert: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Zuordnung ist nicht geändert, weil sich die Datei des Dokuments gerade nicht verschieben ließ.',
  ),
  /**
   * Das PDF einer Abrechnung je Mietverhaeltnis liess sich nicht ablegen
   * (lib/server/ausgang.ts). Bis zum 2026-10-18 mit der Antwort der Ablage im
   * Satz (Issue #1176, Punkt 1). Platzhalter vom Server-Zweig.
   */
  abrechnungsdokument_nicht_gespeichert: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Das Dokument zur Abrechnung ließ sich gerade nicht speichern.',
  ),
  /**
   * Der Freigabeweg einer Abrechnung erlaubt den gewuenschten Schritt aus
   * ihrem Zustand nicht, etwa Versenden vor dem Freigeben. `zustand` ist der
   * heutige: entwurf, geprueft, versendet oder ersetzt. Bis zum 2026-10-18
   * standen diese Namen roh im Satz (Issue #1176, Punkt 1). Platzhalter vom
   * Server-Zweig.
   */
  abrechnung_im_zustand: eintrag<{ zustand?: string | null }>(
    'haelt_an',
    (w) => ({
      entwurf: 'Diese Abrechnung ist noch nicht freigegeben.',
      geprueft: 'Diese Abrechnung ist schon freigegeben.',
      versendet: 'Diese Abrechnung ist schon versendet.',
      ersetzt: 'Diese Abrechnung ist durch eine neue Fassung ersetzt.',
    } as Record<string, string>)[w.zustand ?? ''] ?? 'Dieser Schritt ist für diese Abrechnung nicht mehr möglich.',
  ),
  /**
   * Ein Dokument soll freigegeben werden, das schon freigegeben ist, auch wenn
   * ein zweiter Aufruf zwischen Lesen und Setzen schneller war. Bis zum
   * 2026-10-21 stand der Satz frei in `gibFassungFrei`, und der zweite Aufruf
   * bekam einen Serverfehler (offene Frage an PR #1269).
   */
  dokument_schon_freigegeben: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Dieses Dokument ist schon freigegeben. Korrigiert wird über einen neuen Entwurf.',
  ),
  /**
   * Die Abrechnung soll freigegeben werden, und die Datenbank weist es ab,
   * weil Ergebnisse einzelner Mietverhaeltnisse noch nicht freigegeben sind
   * (Ausloeser aus Migration 0020). `anzahl` aus der Meldung des Ausloesers.
   * Platzhalter vom Server-Zweig.
   */
  ergebnisse_nicht_freigegeben: eintrag<{ anzahl?: number | null }>(
    'haelt_an',
    (w) => (w.anzahl === 1
      ? 'Ein Ergebnis dieser Abrechnung ist noch nicht freigegeben.'
      : w.anzahl
        ? `${w.anzahl} Ergebnisse dieser Abrechnung sind noch nicht freigegeben.`
        : 'Ergebnisse dieser Abrechnung sind noch nicht freigegeben.'),
  ),
  /**
   * Der Zustand einer Abrechnung liess sich nicht setzen, aus einem Grund,
   * den die Datenbank nennt und der Vermieter nicht beheben kann. Die Ursache
   * geht nur ins Protokoll (Issue #1176, Punkt 1). Platzhalter vom
   * Server-Zweig.
   */
  zustand_nicht_geaendert: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Der Zustand dieser Abrechnung ließ sich gerade nicht ändern.',
  ),
  // --- Seit dem 2026-11-04: Abbau des Bestands der Satzregeln ------------------
  //
  // Jede Kennung hier ersetzt einen freien Satz im Server, mit demselben Sinn.
  // Alle sind Platzhalter vom Server-Zweig: den Wortlaut setzt, wer die
  // Oberflaeche baut. Wo der alte Satz schon den Regeln folgte, steht er
  // unveraendert da.

  /**
   * Die Anfrage hat nicht die Form, die der Server erwartet: ein Feld fehlt,
   * hat den falschen Typ oder einen Wert, den es nicht gibt. Das ist ein
   * Fehler der Oberflaeche, nie einer des Vermieters; welches Feld, sagt
   * `feld` der Absage und das Protokoll. Ersetzt rund achtzig Saetze wie
   * „Der Rumpf ist kein Objekt.“ oder „fingerabdruck muss eine Zeichenkette
   * sein.“ (Lasse, 2026-11-04: eine Kennung fuer alle).
   */
  anfrage_ungeformt: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Anfrage ließ sich nicht verarbeiten.',
  ),
  /** Ein Jahr in der Adresse oder der Anfrage ist keine vierstellige Jahreszahl. */
  kein_jahr: eintrag<{ jahr?: string | number | null }>(
    'systemfehler',
    (w) => (w.jahr !== undefined && w.jahr !== null && String(w.jahr).trim() !== ''
      ? `„${String(w.jahr).trim()}“ ist keine Jahreszahl.`
      : 'Die Jahreszahl fehlt.'),
  ),
  /** Die Anmeldung ist abgelaufen oder liess sich nicht verlaengern. */
  sitzung_abgelaufen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Ihre Anmeldung ist abgelaufen. Melden Sie sich neu an.',
  ),
  /** Adresse oder Passwort stimmen nicht. Bewusst ein Satz fuer beide Faelle (ADR 0452). */
  anmeldedaten_falsch: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese E-Mail-Adresse und dieses Passwort passen nicht zusammen.',
  ),
  /** Beim Anmelden fehlt die Adresse oder das Passwort. */
  anmeldung_unvollstaendig: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Für die Anmeldung werden E-Mail-Adresse und Passwort gebraucht.',
  ),
  /** Dem Server fehlen seine Zugangsdaten zur Datenbank. Was fehlt, steht im Protokoll. */
  server_nicht_eingerichtet: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Der Server ist nicht vollständig eingerichtet.',
  ),
  /** Ein Dokument wurde entfernt, waehrend es gelesen wurde. */
  waehrend_lesen_entfernt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Dieses Dokument ist entfernt worden, während es gelesen wurde.',
  ),
  /** Die hochgeladene Datei hat keinen Inhalt. */
  datei_leer: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese Datei ist leer.',
  ),
  /**
   * Ein Schritt, der dem ganzen Dokument gilt (lesen, aufteilen, umbenennen,
   * verbinden, die Art bestaetigen, die Zahlung, der Entwurf), kam an einer
   * Seite an, die an einem anderen Dokument haengt.
   */
  angehaengte_seite: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese Seite hängt an einem anderen Dokument. Der Schritt geht nur an dessen erster Seite.',
  ),
  /** Zu einer Seite eines Dokuments liegt keine Datei in der Ablage. */
  seite_ohne_datei: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Zu einer Seite dieses Dokuments liegt keine Datei.',
  ),
  /** Ein bestaetigtes Dokument soll aufgeteilt, umgehaengt oder entfernt werden. */
  erst_bestaetigung_zuruecknehmen: eintrag<{ schritt: 'aufteilen' | 'zuordnen' | 'entfernen' }>(
    'haelt_an',
    (w) => `Dieses Dokument ist bestätigt. Nehmen Sie die Bestätigung zurück, bevor Sie es ${
      ({ aufteilen: 'aufteilen', zuordnen: 'einem anderen Objekt zuordnen', entfernen: 'entfernen' } as Record<string, string>)[w.schritt]
      ?? 'ändern'}.`,
  ),
  /** Ein Dokument soll bestaetigt werden, das noch keinem Objekt zugeordnet ist. */
  dokument_im_eingang: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Dieses Dokument liegt noch im Eingang. Ordnen Sie es einem Objekt zu, bevor Sie es bestätigen.',
  ),
  /** Ohne Pruefbildschirm wird nur eine Rechnung mit Objekt und Kosten uebernommen (ADR 0383). */
  ohne_pruefung_nur_rechnung: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Ohne Prüfung wird nur eine Rechnung mit Objekt und Kosten übernommen.',
  ),
  /** Aus einer Hausgeldabrechnung ist eine andere Spalte als „Ihr Anteil“ uebernommen. */
  hausgeld_ihr_anteil: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'In der Hausgeldabrechnung ist die Spalte „Ihr Anteil“ zu übernehmen.',
  ),
  /** Eine Kostenart, die der Katalog nicht kennt. */
  kostenart_unbekannt: eintrag<{ kostenart?: string | null }>(
    'systemfehler',
    (w) => `Die Kostenart${w.kostenart?.trim() ? ` „${w.kostenart.trim()}“` : ''} gibt es im Katalog nicht.`,
  ),
  /** Eine Kostenzeile, die nicht umgelegt wird, soll bestaetigt werden. */
  kostenzeile_nicht_umgelegt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Kostenzeile wird nicht auf die Mieter verteilt. Hier ist nichts zu bestätigen.',
  ),
  /** Bestaetigt werden soll eine Kostenart, die nicht als nie umlagefaehig gilt. */
  kostenart_nicht_nie_umlagefaehig: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Kostenart ist nicht als nie umlagefähig eingestuft. Hier ist nichts zu bestätigen.',
  ),
  /** Unter den genannten Kostenzeilen ist eine, die es bei diesem Objekt nicht gibt. */
  kostenzeilen_fehlen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Mindestens eine dieser Kostenzeilen gibt es bei diesem Objekt nicht. Durchgesehen wurde nichts.',
  ),
  /** Ein Dokument ist schon als geprueft gespeichert; ein zweites Bestaetigen wuerde verdoppeln. */
  schon_geprueft: eintrag<{ gegenstand: Gegenstand }>(
    'zur_kenntnis',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} ist schon als geprüft gespeichert.`,
  ),
  /** Ein Dokument ist nicht durchweg klar gelesen und muss erst geprueft werden. */
  nicht_klar_gelesen: eintrag<{ gegenstand: Gegenstand }>(
    'zu_pruefen',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} ist nicht durchweg klar gelesen und wartet auf Ihre Prüfung.`,
  ),
  /** Ein Mietvertrag kam aus dem Archiv zurueck und wird vor dem Uebernehmen geprueft. */
  aus_archiv_zurueckgeholt: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Dieser Mietvertrag ist aus dem Archiv zurückgeholt und wartet auf Ihre Prüfung.',
  ),
  /** Die Art soll geaendert werden, wo das Dokument schon uebernommen ist. `grund` nennt, wo. */
  art_beim_uebernommenen_aendern: eintrag<{ grund?: string | null }>(
    'haelt_an',
    (w) => `${w.grund?.trim() ? `${w.grund.trim()} ` : ''}Die Art wird jetzt dort geändert, wo das Übernommene steht.`,
  ),
  /** Ein Dokument verlaesst ein Sperrfach in eine Art, die Kosten traegt (ADR 0261). */
  sperrfach_verlassen: eintrag<{ grund?: string | null; art?: string | null }>(
    'frage',
    (w) => `${w.grund?.trim() ? `${w.grund.trim()} ` : ''}Als ${w.art?.trim() || 'diese Art'} bestätigt, kann aus ihm eine Kostenzeile entstehen.`,
  ),
  /** Fuer dieses Mietverhaeltnis gibt es zum Tag schon eine Anpassung. */
  anpassung_zum_tag_vorhanden: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Für dieses Mietverhältnis gibt es zu diesem Tag schon eine Anpassung.',
  ),
  /** Die eigene Abrechnung ist automatisch uebernommen und wartet auf die Bestaetigung in der Umlage. */
  wartet_auf_umlage: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Diese Abrechnung ist schon übernommen und wartet auf Ihre Bestätigung in der Umlage.',
  ),
  /** Die uebernommenen Werte einer eigenen Abrechnung sind nicht mehr da. */
  keine_uebernommenen_werte: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Zu dieser Abrechnung gibt es keine übernommenen Werte mehr. Übernehmen Sie sie auf der Karte.',
  ),
  /** Fuer den Zeitraum ist noch kein Stand der Abrechnung gespeichert. */
  kein_stand_gespeichert: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Für diesen Zeitraum ist noch kein Stand der Abrechnung gespeichert.',
  ),
  /** Rueckfragen gibt es nur an einem Mietvertrag oder einer eigenen Abrechnung. */
  rueckfragen_nur_vertrag_abrechnung: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Rückfragen gibt es nur zu einem Mietvertrag, einer eigenen Abrechnung oder einem Dokument mit Kosten.',
  ),
  /** Eine Mietanpassung ohne gewaehltes Mietverhaeltnis. */
  kein_mietverhaeltnis_gewaehlt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Es ist kein Mietverhältnis gewählt, dessen Miete sich ändert.',
  ),
  /** Das gewaehlte Mietverhaeltnis steht nicht unter den Vorschlaegen zum Schreiben. */
  mietverhaeltnis_nicht_vorgeschlagen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Dieses Mietverhältnis steht nicht unter den Vorschlägen zu diesem Schreiben.',
  ),
  /** Ein Schreiben ohne Objekt soll archiviert werden. `grund` sagt, warum kein Objekt feststeht. */
  ohne_objekt_nicht_archivierbar: eintrag<{ grund?: string | null }>(
    'haelt_an',
    (w) => `${w.grund?.trim() || 'Zu diesem Schreiben steht kein Objekt fest.'} Ordnen Sie es zuerst einem Objekt zu, dann lässt es sich archivieren.`,
  ),
  /** Die Antwort auf eine Mietanpassung liess sich nicht setzen. */
  antwort_nicht_eingetragen: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Die Antwort ließ sich nicht eintragen.',
  ),
  /** Im Objekt gibt es kein Mietverhaeltnis, dessen Miete sich aendern koennte. */
  kein_mietverhaeltnis_im_objekt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Für dieses Objekt ist noch kein Mietverhältnis angelegt, dessen Miete sich ändern könnte.',
  ),
  /** Die Anschrift nach dem Auszug ist laenger als erlaubt. */
  anschrift_zu_lang: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Anschrift nach dem Auszug ist zu lang.',
  ),
  /** Zum Mietverhaeltnis ist kein Mieter erfasst. */
  kein_mieter_erfasst: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Zu diesem Mietverhältnis ist kein Mieter erfasst.',
  ),
  /** Die Einrichtung schliesst nur mit ausdruecklicher Bestaetigung. */
  einrichtung_erst_bestaetigen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Einrichtung wird erst abgeschlossen, wenn Sie die Angaben ausdrücklich bestätigen.',
  ),
  /** Ein Uebernommenes wird nur mit ausdruecklicher Bestaetigung bestaetigt. */
  angaben_erst_bestaetigen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Bestätigt wird erst, wenn Sie die Angaben ausdrücklich bestätigen.',
  ),
  /** Die Einrichtung braucht mindestens ein Objekt. */
  mindestens_ein_objekt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Legen Sie mindestens ein Objekt an. Alles Weitere können Sie später ergänzen.',
  ),
  /** Ein Mietverhaeltnis gehoert nicht zum Objekt oder liegt ausserhalb des Abrechnungszeitraums. */
  nicht_im_objekt_oder_zeitraum: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} gehört nicht zu diesem Objekt oder liegt nicht im Abrechnungszeitraum.`,
  ),
  /** Das Mietverhaeltnis kommt in der Abrechnung nicht vor oder hat dort kein Ergebnis. */
  nicht_in_der_abrechnung: eintrag<{ gegenstand: Gegenstand }>(
    'haelt_an',
    (w) => `${GEGENSTAND[w.gegenstand].dieser} kommt in dieser Abrechnung nicht vor.`,
  ),
  /** Der Tag des Versands liegt in der Zukunft. */
  versand_in_zukunft: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Der Tag des Versands liegt in der Zukunft.',
  ),
  /** Der Tag des Versands liegt vor der Freigabe. */
  versand_vor_freigabe: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Der Tag des Versands liegt vor der Freigabe.',
  ),
  /** Das Dokument zur Abrechnung laesst sich noch nicht erzeugen; was fehlt, steht in den Maengeln. */
  dokument_nicht_erzeugbar: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Das Dokument lässt sich so noch nicht erzeugen.',
  ),
  /** Die Angabe zur Zahlung einer Rechnung passt nicht; was, steht in den Maengeln. */
  zahlung_passt_nicht: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Angabe zur Zahlung passt nicht.',
  ),
  /** Nach dem Dokument laesst sich an der Anschrift des Objekts nichts berichtigen. */
  nichts_zu_berichtigen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Nach diesem Dokument lässt sich am Objekt nichts berichtigen.',
  ),
  /** Die gelesene Anschrift ist laenger, als das Objekt sie fasst. */
  angabe_zu_lang_fuer_objekt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Angabe auf dem Dokument ist zu lang, um sie am Objekt einzutragen.',
  ),
  /**
   * Die Frage an einer Grenze zwischen zwei Seiten, die das Zusammenfuegen
   * nicht sicher entscheidet (ADR 0524, Issue #1777). Knoepfe „Ja“ und
   * „Nein“; dazu die beiden Seiten. Lasses Wortlaut war „Blätter“; „Blatt“
   * ist nach ADR 0145 im Nutzertext nicht vorgesehen, daher „Seiten“, bis
   * Nico es bestaetigt.
   */
  seiten_zusammen_frage: eintrag<Record<string, never>>(
    'frage',
    () => 'Gehören diese beiden Seiten zusammen?',
  ),
  /**
   * Zwei Dokumente sollen verbunden werden, die bei verschiedenen Objekten
   * liegen. Hat nur eines ein Objekt, wird verbunden, und das andere kommt
   * dorthin (ADR 0524).
   */
  dokumente_verschiedene_objekte: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die beiden Dokumente liegen bei verschiedenen Objekten.',
  ),
  /** Ein Dokument soll mit sich selbst verbunden werden. */
  nicht_mit_sich_selbst: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Ein Dokument lässt sich nicht mit sich selbst verbinden.',
  ),
  /** Ein geprueftes oder uebernommenes Dokument nimmt keine weitere Seite. */
  verbinden_gesperrt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Ein geprüftes oder übernommenes Dokument wird nicht mehr verbunden.',
  ),
  /** Auf dem Dokument steht fuer dieses Objekt kein Verbrauchsanteil. */
  kein_verbrauchsanteil: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Auf diesem Dokument steht für dieses Objekt kein Verbrauchsanteil.',
  ),
  /** Der gelesene Verbrauchsanteil liegt ausserhalb von 50 bis 70 Prozent. */
  verbrauchsanteil_ausserhalb: eintrag<{ anteil?: string | null }>(
    'haelt_an',
    (w) => `Auf dem Dokument stehen ${w.anteil ?? 'ein Anteil'} nach Verbrauch. Erlaubt sind 50 bis 70 %.`,
  ),
  /** Der gelesene Verbrauchsanteil ist kein ganzer Prozentwert. */
  verbrauchsanteil_nicht_ganz: eintrag<{ anteil?: string | null }>(
    'haelt_an',
    (w) => `Auf dem Dokument stehen ${w.anteil ?? 'ein Anteil'} nach Verbrauch. Am Objekt lassen sich nur ganze Prozent speichern.`,
  ),
  /** Aus einem der Schreiben ist schon eine Mietanpassung entstanden. */
  ein_schreiben_schon_angewendet: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Aus einem der Schreiben ist schon eine Mietanpassung entstanden.',
  ),
  /**
   * Eines der Schreiben ist als geprueft vermerkt, ohne dass eine
   * Mietanpassung daraus entstanden ist. Der Satz nennt beide Lesarten, weil
   * die Datenbank sie nicht unterscheidet (`GEPRUEFT_OHNE_STUFE`).
   */
  ein_schreiben_ohne_anpassung_erledigt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Eines der Schreiben ist schon als geprüft vermerkt, ohne dass eine Mietanpassung daraus entstanden ist: '
      + 'ohne Mietanpassung erledigt, oder nach einem Fehler, der sich nicht ganz zurücknehmen ließ, so stehen geblieben.',
  ),
  /** Ein bestaetigtes Schreiben gehoert nicht zu den Mietanpassungen dieses Vertrags. */
  schreiben_nicht_unter_vertrag: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Ein bestätigtes Schreiben steht nicht unter den Mietanpassungen zu diesem Mietvertrag.',
  ),
  /** Eine Aenderung der Vorauszahlung gibt es nur an einer eigenen Abrechnung. */
  vorauszahlungsaenderung_nur_abrechnung: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Eine Änderung der Vorauszahlung gibt es hier nur an einer eigenen Abrechnung.',
  ),
  /** Die Abrechnung spricht keine Aenderung der Vorauszahlung aus. */
  keine_vorauszahlungsaenderung: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Diese Abrechnung spricht keine Änderung der Vorauszahlung aus.',
  ),
  /** Die Aenderung der Vorauszahlung aus der Abrechnung ist schon eingetragen. */
  vorauszahlungsaenderung_eingetragen: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Die Änderung der Vorauszahlung aus dieser Abrechnung ist schon eingetragen.',
  ),
  /** Am Tag gilt schon die neue Vorauszahlung. */
  vorauszahlung_gilt_schon: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Am Mietverhältnis gilt an diesem Tag schon die neue Vorauszahlung.',
  ),
  /** Die Abrechnung nennt nicht, ab wann die neue Vorauszahlung gilt. */
  ab_wann_fehlt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Die Abrechnung nennt nicht, ab wann die neue Vorauszahlung gilt. Geben Sie den Tag an.',
  ),
  /** Ohne neuen Betrag entsteht keine neue Vorauszahlung. */
  neuer_betrag_fehlt: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Der neue Betrag der Vorauszahlung fehlt.',
  ),
  /** Das Ende des Mietverhaeltnisses ist nicht mehr vorlaeufig. */
  mietende_steht_fest: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Das Ende dieses Mietverhältnisses steht schon fest.',
  ),
  /** Der Auszug liegt vor dem Mietbeginn. */
  auszug_vor_mietbeginn: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Der Auszug liegt vor dem Beginn des Mietverhältnisses.',
  ),
  /** Der Auszug liegt nach dem Einzug des naechsten Mieters. */
  auszug_nach_folgemieter: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Der Auszug liegt nach dem Einzug des nächsten Mieters.',
  ),
  /** Zu einer Kennung gibt es kein Entfernen, das sich zurueckholen liesse. */
  entfernen_unbekannt: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Zu diesem Entfernen gibt es keinen Eintrag.',
  ),
  /** Das Entfernen laeuft noch. Ein neuer Versuch hilft gleich. */
  entfernen_laeuft: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Das Entfernen ist noch nicht abgeschlossen.',
  ),
  /** Die Frist zum Zurueckholen ist vorbei. */
  nicht_mehr_zurueckzuholen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Das Dokument lässt sich nicht mehr zurückholen. Laden Sie es neu hoch.',
  ),
  /** Bei einer Garage aus eigenem Vertrag: endet sie mit dem Mietverhaeltnis? `datum` als TT.MM.JJJJ. */
  garage_endet_mit_frage: eintrag<{ datum?: string | null }>(
    'frage',
    (w) => `Mit diesem Mietverhältnis ist eine Garage aus eigenem Vertrag verbunden. Endet sie${w.datum?.trim() ? ` am ${w.datum.trim()}` : ''} mit?`,
  ),
  /**
   * Mit einer wegfallenden Einheit gingen ihre Mietverhaeltnisse (ADR 0493).
   * `mitgehend` nennt sie mit ihren Mietern, etwa „das Mietverhältnis mit A
   * und B“; `anzahl` ist die Zahl der Mietverhaeltnisse. Wortlaut offen fuer
   * die Meldungsdurchsicht.
   */
  einheit_entfernen_bestaetigen: eintrag<{ mitgehend?: string | null; anzahl?: number | null }>(
    'frage',
    (w) => {
      const was = w.mitgehend?.trim() || ((w.anzahl ?? 1) > 1 ? 'die Mietverhältnisse dieser Einheit' : 'das Mietverhältnis dieser Einheit');
      return `Damit ${(w.anzahl ?? 1) > 1 ? 'werden' : 'wird'} ${was} entfernt. Bestätigen Sie das Entfernen.`;
    },
  ),
  /** Die Garage wartet auf den Vertrag der Einheit desselben Mieters. */
  erst_vertrag_der_einheit: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Der Mietvertrag der Einheit desselben Mieters ist noch nicht übernommen. Übernehmen Sie zuerst ihn, dann die Garage.',
  ),
  /**
   * Die Einheit hat schon ein Mietverhaeltnis, und die Zusammenlegung braucht
   * eine Bestaetigung. `plan` ist der Satz der Planung. Drei Saetze statt
   * hoechstens zwei: offen fuer die Meldungsdurchsicht.
   */
  zusammenlegung_bestaetigen: eintrag<{ plan?: string | null }>(
    'frage',
    (w) => `Diese Einheit hat schon ein Mietverhältnis. ${w.plan?.trim() ? `${w.plan.trim()} ` : ''}Bestätigen Sie die Zusammenlegung.`,
  ),
  /** Fuer die Uebernahme eines Mietvertrags fehlen Objekt, Einheit oder Mietbeginn. */
  vertrag_angaben_fehlen: eintrag<Record<string, never>>(
    'haelt_an',
    () => 'Es fehlen Objekt, Einheit oder der Mietbeginn.',
  ),
  /** Bestaetigt wird hier nur ein uebernommener Mietvertrag oder eine uebernommene eigene Abrechnung. */
  nur_vertrag_oder_abrechnung: eintrag<Record<string, never>>(
    'systemfehler',
    () => 'Bestätigt wird hier nur ein übernommener Mietvertrag oder eine übernommene eigene Abrechnung.',
  ),
  /*
   * Die Bildguete beim Hochladen (ADR 0057, #1648 Teil A): ein Satz je
   * Merkmal aus `beurteile` in lib/beleg/bildguete.ts. Bis zum 2026-11-11
   * standen sie dort ohne Kennung; die beiden mit drei Saetzen sind auf zwei
   * gekuerzt, die anderen unveraendert. Ein schwerer Befund ist `zu_pruefen`
   * (hochgeladen wird trotzdem, wenn der Vermieter will), ein leichter
   * `zur_kenntnis`. Platzhalter vom Server-Zweig: der Wortlaut geht ueber
   * die Meldungsdurchsicht.
   */
  /** Weniger Bildpunkte, als ein Blatt in A4 braucht. */
  bild_zu_klein: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Aufnahme ist zu klein, auf einer Seite in A4 bleibt für eine Ziffer zu wenig übrig. '
      + 'Näher herangehen oder in höherer Auflösung aufnehmen.',
  ),
  /**
   * Nach dem Lesen: an einer Bildkante stossen viele Textbloecke an, die Seite
   * ist abgeschnitten (ADR 0492, Punkt 9, #1648 Teil B). Ihre Betraege tragen
   * „pruefen“. Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  blatt_abgeschnitten: eintrag<{ blattseiten: number[] }>(
    'zu_pruefen',
    (w) => `${w.blattseiten.length === 1 ? `Seite ${w.blattseiten[0]} ist` : `Die Seiten ${w.blattseiten.join(', ')} sind`} am Bildrand abgeschnitten, `
      + 'die Beträge dort sind zu prüfen. Ein neues Foto mit Rand um das ganze Blatt hilft.',
  ),
  /**
   * Nach dem Lesen: die Seite ist schon auf dem Papier links abgeschnitten,
   * am Zeilenanfang stehen Wortreste von Kostenarten (ADR 0520, #1747). Nur
   * ein Hinweis; die Betraege bleiben, wie sie gelesen sind.
   */
  blatt_auf_papier_abgeschnitten: eintrag<{ blattseiten: number[] }>(
    'zu_pruefen',
    (w) => `${w.blattseiten.length === 1 ? `Seite ${w.blattseiten[0]} ist` : `Die Seiten ${w.blattseiten.join(', ')} sind`} auf dem Papier links abgeschnitten, `
      + 'den Kostenarten fehlen Buchstaben. Neu kopieren oder fotografieren, oder die Rechnung von Hand eingeben.',
  ),
  /**
   * Einem Bescheid fehlen nur die letzten Seiten, die Summe geht mit den
   * vorhandenen auf, der Betrag ist klar gelesen, und nichts zeigt auf
   * weitere Betraege (ADR 0513, Issue #1746). Die Luecke haelt nichts an und
   * traegt kein „pruefen“ (Regel 9). Wortlaut sinngemaess von Lasse
   * (2026-11-17); die Seiten stehen lueckenlos, also „2 bis 8“.
   */
  seite_entbehrlich: eintrag<{ blattseiten: number[] }>(
    'zur_kenntnis',
    (w) => {
      const s = w.blattseiten;
      if (s.length === 1) return `Seite ${s[0]} fehlt, für die Abrechnung ist sie nicht nötig.`;
      const welche = s.length === 2 ? `${s[0]} und ${s[1]}` : `${s[0]} bis ${s[s.length - 1]}`;
      return `Die Seiten ${welche} fehlen, für die Abrechnung sind sie nicht nötig.`;
    },
  ),
  /** Zu wenig Kanten: verwackelt oder nicht scharf gestellt. */
  bild_unscharf: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Aufnahme ist unscharf. Das Handy kurz stillhalten, bis es scharf stellt, und noch einmal aufnehmen.',
  ),
  /** Im Mittel zu dunkel. */
  bild_zu_dunkel: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Aufnahme ist zu dunkel. Mehr Licht, oder näher ans Fenster.',
  ),
  /** Im Mittel sehr hell. */
  bild_sehr_hell: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Die Aufnahme ist sehr hell. Blasse Schrift kann dabei verschwinden.',
  ),
  /** Zu wenig Kontrast. */
  bild_flau: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Die Aufnahme ist flau. Meist liegt ein Schatten auf dem Dokument oder die Beleuchtung ist '
      + 'ungleichmäßig; das Dokument anders hinlegen hilft mehr als heller stellen.',
  ),
  /** Ein Teil der Bildpunkte ist ausgebrannt: Spiegelung oder Blitz. */
  bild_spiegelt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Eine Stelle spiegelt oder ist ausgebrannt, dort kann Text fehlen. Aus einem anderen Winkel aufnehmen, ohne Blitz.',
  ),
  // --- Ohne Objekt nach „Objekt anlegen“ (ADR 0485, Punkt 4) ----------------
  // Warum ein Dokument des Stapels ohne Objekt bleibt, in `StapelZugeordnet`
  // (`ohne_objekt`). Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
  // Meldungsdurchsicht.
  /**
   * Die Anschrift passt zu keinem Objekt, oder nur ungefaehr und der Name des
   * Mieters zu keinem Mietverhaeltnis dort (Lasse, 2026-11-10: das Nachbarhaus).
   */
  objekt_nicht_angelegt: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Zu der Anschrift auf diesem Dokument ist kein Objekt angelegt.',
  ),
  /**
   * Die Anschrift passt zu einem Objekt, aber der Name passt dort zu keinem
   * Mieter: bei einer eigenen Abrechnung ein lesbarer Mietername (ADR 0491);
   * bei einer Mietanpassung trifft das
   * Schreiben dort keinen Mieter eindeutig (ADR 0226).
   */
  mieter_passt_nicht: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Anschrift passt zu einem Objekt, aber kein Mieter dort passt zum Namen auf dem Dokument.',
  ),
  /**
   * Eine eigene Abrechnung: die Anschrift passt zu einem Objekt mit mehreren
   * Einheiten, aber weder der Mietername noch die Lage zeigen eindeutig auf
   * eine (ADR 0491).
   */
  einheit_nicht_eindeutig: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Anschrift passt zu einem Objekt mit mehreren Einheiten, aber weder Mieter noch Lage auf dem Dokument zeigen eindeutig auf eine davon.',
  ),
  /** Der Empfaenger des Schreibens steht genau in einem Mietvertrag, der noch nicht uebernommen ist. */
  mieter_in_offenem_vertrag: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Der Mieter steht in einem Mietvertrag, der noch nicht übernommen ist.',
  ),
  /** Die Anschrift passt nur ungefaehr zu einem Objekt, dessen Mieter den Namen traegt. */
  anschrift_nicht_sicher: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Die Anschrift passt nur ungefähr zu einem Objekt.',
  ),
  /** Die Anschrift passt zu mehreren Objekten, oder die Schreiben einer Datei zeigen auf verschiedene. */
  mehrere_objekte: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Das Dokument passt zu mehreren Objekten.',
  ),
  /**
   * Keine Anschrift gelesen, die erkennbar die eines Objekts ist. Im freien
   * Text, etwa im Briefkopf, kann trotzdem eine stehen; sie zaehlt nicht
   * (ADR 0352), und der Satz behauptet nicht, es stehe keine da.
   */
  keine_anschrift: eintrag<Record<string, never>>(
    'zu_pruefen',
    () => 'Das Dokument nennt keine Anschrift, die erkennbar die eines Objekts ist.',
  ),
  /**
   * Die Frage nach Wartung und Schornsteinfeger der eigenen Therme, einmal je
   * Mietverhaeltnis einer Einheit, die nicht an der Zentralheizung haengt (ADR
   * 0487, Punkt 2). Der zweite Satz sagt, was im Zweifel anzugeben ist: eine
   * unklare Formularklausel geht zu Lasten des Vermieters (§ 305c Abs. 2 BGB,
   * ungeprueft). Die Antworten: „Mieter tragen selbst“ und „Vermieter legt
   * um“. Platzhalter vom Server-Zweig: der Wortlaut geht ueber die
   * Meldungsdurchsicht.
   */
  therme_wartung_frage: eintrag<{ einheit?: string | null }>(
    'frage',
    (w) => `Tragen die Mieter ${w.einheit?.trim() ? `in „${w.einheit.trim()}“ ` : ''}Wartung und Schornsteinfeger ihrer `
      + 'eigenen Therme selbst? Steht im Mietvertrag nur, dass sie die Heizkosten direkt zahlen, gilt im Zweifel: ja, sie tragen sie selbst.',
  ),
  /**
   * Heiz- und Warmwasserkosten in einem Betrag, in einem Objekt mit einer
   * Einheit, die nur an einem der beiden haengt (ADR 0487, Punkt 6, eigene
   * Festlegung): der Betrag laesst sich nicht teilen und haelt an.
   * Platzhalter vom Server-Zweig.
   */
  heizkosten_verbunden_getrennt: eintrag<{ lieferant?: string | null; einheit?: string | null }>(
    'haelt_an',
    (w) => `${w.lieferant?.trim() ? `Die Rechnung von ${w.lieferant.trim()}` : 'Eine Rechnung'} nennt Heiz- und `
      + `Warmwasserkosten in einem Betrag, und ${w.einheit?.trim() ? `„${w.einheit.trim()}“` : 'eine Einheit'} hängt nur an einem `
      + 'der beiden. Geben Sie Heizung und Warmwasser getrennt an.',
  ),
  /**
   * Eine Rechnung der Zentralanlage, an deren Kreis keine Einheit haengt (ADR
   * 0487, eigene Festlegung): sie traegt der Vermieter, und der Hinweis nennt
   * den Weg fuer die eigene Therme. Platzhalter vom Server-Zweig.
   */
  zentralanlage_ohne_einheit: eintrag<{ lieferant?: string | null; kostenart?: string | null; betrag: string }>(
    'zur_kenntnis',
    (w) => `${w.kostenart?.trim() || 'Eine Rechnung'} über ${w.betrag}${w.lieferant?.trim() ? ` von ${w.lieferant.trim()}` : ''}`
      + ' gehört zur Zentralheizung, an der keine Einheit hängt, und wird nicht umgelegt. Betrifft sie die eigene Therme einer'
      + ' Einheit, ordnen Sie sie dieser Einheit direkt zu.',
  ),
  /**
   * Eine Vorauszahlung fuer Heizkosten ueber 0 € bei einer Einheit, die nicht
   * an der Zentralheizung haengt (ADR 0487, Punkt 3). Nichts wird auf 0
   * gesetzt; gutgeschrieben wird sie immer. Platzhalter vom Server-Zweig.
   */
  heizkosten_vorauszahlung_ohne_zentralheizung: eintrag<{ einheit?: string | null; betrag: string }>(
    'zu_pruefen',
    (w) => `Die Vorauszahlung für Heizkosten von ${w.betrag} passt nicht dazu, dass `
      + `${w.einheit?.trim() ? `„${w.einheit.trim()}“` : 'die Einheit'} nicht an der Zentralheizung hängt. Gutgeschrieben wird sie trotzdem.`,
  ),
  /**
   * Mieter, die ihre Heizung selbst bezahlen, koennen einen Teil der
   * CO2-Kosten zurueckverlangen (§ 6 Abs. 2 CO2KostAufG, ungeprueft; ADR 0487,
   * Punkt 4). Nur ein Hinweis; eine Gutschrift in der Abrechnung kommt mit
   * einem eigenen Issue. Platzhalter vom Server-Zweig.
   */
  co2_selbstversorger: eintrag<Record<string, never>>(
    'zur_kenntnis',
    () => 'Mieter, die ihre Heizung selbst bezahlen, können von Ihnen einen Teil der CO2-Kosten ihrer Rechnung zurückverlangen,'
      + ' in Textform binnen zwölf Monaten. Verrechnen dürfen Sie das mit der nächsten Abrechnung.',
  ),
  /**
   * Eine Einheit bekommt nur das Warmwasser aus der Zentralanlage und traegt
   * Wartung und Schornsteinfeger der Anlage voll mit, wie beim Messdienst
   * (ADR 0487, Punkt 12; Lasse, 2026-11-11). Nur ein Hinweis; die Aufteilung
   * nach dem Warmwasseranteil kommt mit einem eigenen Issue. Platzhalter vom
   * Server-Zweig.
   */
  anlage_nur_warmwasser: eintrag<{ einheit?: string | null }>(
    'zur_kenntnis',
    (w) => `${w.einheit?.trim() ? `„${w.einheit.trim()}“` : 'Eine Einheit'} bekommt nur das Warmwasser aus der Zentralanlage und `
      + 'trägt Wartung und Schornsteinfeger der Anlage voll mit. Weil diese Kosten auch die Heizung betreffen, trägt sie womöglich zu viel.',
  ),
} as const;

export type Meldungskennung = keyof typeof MELDUNGEN;

/**
 * Der Knopf an der Frage „Seit wann?“ (`seit_wann_frage`): der Betrag gilt
 * ab dem Datum des Schreibens, gekennzeichnet als spaetestens seit diesem
 * Tag. ADR 0392, Frage 37. Platzhalter; den Wortlaut setzt die Oberflaeche.
 */
export const KNOPF_AB_BRIEFDATUM = 'Ab Briefdatum';

/**
 * Ein Mangel in einer Liste, mit Kennung und Feld (ADR 0334). Dasselbe Muster
 * wie `maengel_mit_art` beim Erzeugen der Abrechnung (ADR 0316): die Liste der
 * Saetze bleibt, wie sie war, und diese Liste steht daneben, in derselben
 * Reihenfolge. `kennung` ist null, wo ein Mangel noch keinen Katalogeintrag
 * hat; `satz` ist dann der freie Satz der Stelle.
 */
export type Mangel = {
  kennung: Meldungskennung | null;
  werte: Meldungswerte;
  /**
   * Das Feld der Anfrage, an dem der Mangel steht, etwa `rechnungsdatum` oder
   * `position.2.betrag_cent`. Listen zaehlen hier ab 1, wie im Satz
   * („Position 2: …“), nicht ab 0 wie die Formulare (#983).
   */
  feld: string | null;
  satz: string;
};

/** Die Werte, die eine Kennung braucht. */
export type WerteZu<K extends Meldungskennung> = Parameters<(typeof MELDUNGEN)[K]['satz']>[0];

/** Der Satz zu einer Kennung. */
export function satzZu<K extends Meldungskennung>(kennung: K, werte: WerteZu<K>): string {
  return (MELDUNGEN[kennung].satz as (w: WerteZu<K>) => string)(werte);
}

/** Ein Mangel mit Kennung, Satz aus dem Katalog. */
export function mangel<K extends Meldungskennung>(kennung: K, werte: WerteZu<K>, feld: string | null = null): Mangel {
  return { kennung, werte: werte as Meldungswerte, feld, satz: satzZu(kennung, werte) };
}

/** Ein Mangel, der noch keinen Katalogeintrag hat. */
export function freierMangel(satz: string, feld: string | null = null): Mangel {
  return { kennung: null, werte: {}, feld, satz };
}
