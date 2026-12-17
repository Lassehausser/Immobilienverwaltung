// Vom Wort auf dem Blatt zum Begriff, gemessen.
//
// **Jede Zeichenkette hier steht so in einer echten Aufnahme.** Sie sind am
// 2026-09-14 aus den Rohantworten des Modells unter testdaten/belege/_roh
// gezogen, zu neun eigenen Betriebskostenabrechnungen und zwei
// Messdienstpaketen. Die Aufnahmen selbst liegen nicht im Repository (ADR 0018
// und .gitignore); was hier steht, ist die Spaltenbeschriftung und die
// Kostenartbezeichnung, also genau das, was keine Person benennt.
//
// Der Test ist damit die Messung, die synonyme.json mit seinem Feld `gesehen`
// verlangt. Ein Eintrag, der hier keine Entsprechung hat, ist geraten.

import { describe, expect, it } from 'vitest';
import { KATALOG, SCHLUESSEL_TEXT } from '../../katalog.ts';
import {
  deuteKostenart, deuteSchluessel, vergleichsform, ZUORDNUNGSWORTE,
} from '../zuordnung.ts';

/** Die acht Werte des Enums, aus dem Klartext abgeleitet statt noch einmal genannt. */
const SCHLUESSEL = Object.keys(SCHLUESSEL_TEXT);

describe('Der Verteilerschluessel, wie er wirklich dasteht', () => {
  it('heisst auf allen vier Abrechnungen schlicht "Fläche"', () => {
    // Der wichtigste einzelne Befund der Messung. Wer nur "Wohnfläche" führt,
    // trifft keines der Blätter — und das ist die Spalte, wegen der das
    // Dokument überhaupt gelesen wird.
    expect(deuteSchluessel('Fläche').schluessel).toBe('wohnflaeche');
  });

  it.each([
    ['Personen', 'personen'],
    ['Nutzeinheiten', 'einheiten'],
    ['m² Nutzfläche', 'wohnflaeche'],
    ['Miteigentumsanteile', 'miteigentumsanteile'],
    ['Verbrauch', 'verbrauch'],
  ] as const)('%s wird zu %s', (text, erwartet) => {
    expect(deuteSchluessel(text).schluessel).toBe(erwartet);
  });

  it('entscheidet "Einheiten" allein NICHT', () => {
    // Gemessen in beide Richtungen. Beim Messdienst stehen in der Zeile
    // "Verbrauchskosten Heizung | Einheiten" 8.557,20 Einheiten — das sind
    // Heizkostenverteiler und kein Wohnungszähler. Bei der
    // Treppenhausreinigung stehen 3,00 Stk.NE, also drei Wohnungen.
    const d = deuteSchluessel('Einheiten');
    expect(d.schluessel).toBeNull();
    expect(d.mehrdeutig).toEqual(['verbrauch', 'einheiten']);
    expect(d.warum).toContain('8.557,20');
  });

  it('unterscheidet "Nutzeinheiten" davon', () => {
    // Das lange Wort ist eindeutig. Ohne diese Trennung waere die haeufigste
    // eindeutige Zeile mit der haeufigsten mehrdeutigen in einen Topf geraten.
    expect(deuteSchluessel('Nutzeinheiten').schluessel).toBe('einheiten');
    expect(deuteSchluessel('Nutzeinheiten').mehrdeutig).toEqual([]);
  });

  it('deutet "Messgeräte" als fremde Verteilung', () => {
    // ADR 0101. Die Miete der Heizkostenverteiler wird nach der Zahl der
    // Geraete verteilt — 33 im Haus, 10 in einer Wohnung. Dafuer braucht das
    // Enum keinen eigenen Wert: eine Verteilung nach Geraetezahl ist immer die
    // Rechnung eines Dienstleisters, und der Betrag je Wohnung steht bereits
    // auf dem Blatt. Genau das heisst externe_abrechnung (ADR 0020).
    //
    // Ob er auch VORBELEGT wird, entscheidet nicht diese Deutung, sondern
    // vorlagen() in lib/umlagepraxis.ts: nur wenn die Betraege je Wohnung
    // wirklich gelesen wurden.
    const d = deuteSchluessel('Messgeräte');
    expect(d.schluessel).toBe('externe_abrechnung');
    expect(d.mehrdeutig).toEqual([]);
  });

  it('laesst jedes andere Wort bei seiner woertlichen Bedeutung', () => {
    // Die Gegenprobe zu ADR 0101: nicht das Wort sagt, ob eine fremde
    // Verteilung vorliegt, sondern ob die Betraege dastehen.
    expect(deuteSchluessel('Verbrauch').schluessel).toBe('verbrauch');
    expect(deuteSchluessel('Fläche').schluessel).toBe('wohnflaeche');
  });

  it('deutet nichts, wo nichts steht', () => {
    expect(deuteSchluessel(null).schluessel).toBeNull();
    expect(deuteSchluessel('  ').schluessel).toBeNull();
    expect(deuteSchluessel('Summe der verteilten Kosten').schluessel).toBeNull();
  });
});

describe('Die Kostenarten, wie sie wirklich dastehen', () => {
  it.each([
    ['Allgemeinstrom', 'allgemeinstrom'],
    ['Entwässerung', 'entwaesserung'],
    ['Feuerversicherungen', 'versicherung_umlegbar'],
    ['Gebäudeversicherung', 'versicherung_umlegbar'],
    ['Grundsteuer', 'grundsteuer'],
    ['Haftpflichtversicherung', 'versicherung_umlegbar'],
    ['Kaminfeger (Betriebskosten)', 'schornsteinfeger'],
    ['Müllabfuhr', 'muellbeseitigung'],
    ['Treppenhausreinigung', 'gebaeudereinigung'],
    ['Wartung Heizung', 'heizung_wartung'],
  ] as const)('%s wird zu %s', (text, erwartet) => {
    expect(deuteKostenart(text).code).toBe(erwartet);
  });

  it.each([
    ['Grundkosten Heizung', 'heizung'],
    ['Verbrauchskosten Heizung', 'heizung'],
    ['Grundkosten Warmwasser', 'warmwasser'],
    ['Verbrauchskosten Warmwasser', 'warmwasser'],
    ['Verbrauchskosten Kaltwasser', 'wasserversorgung'],
    ['Abrechnungsservice Kaltwasser', 'messdienst'],
    ['Miete Heizkostenverteiler (Heizung)', 'messgeraetemiete_heizung'],
  ] as const)('auf dem Messdienstpaket: %s wird zu %s', (text, erwartet) => {
    expect(deuteKostenart(text).code).toBe(erwartet);
  });

  // Die Heizkostenabrechnung eines Messdienstes, gelesen im Testlauf vom
  // 2026-10-12 (Issue #1038, ADR 0363 Punkt 10). Bis dahin blieben die beiden
  // mit Klammer mehrdeutig: "(Warmwasser)" traf die Warmwasserkosten,
  // "(Kaltwasser)" die Wasserversorgung, als zweite Stelle in der Zeile.
  it.each([
    ['Miete Warmwasserzähler (Warmwasser)', 'messgeraetemiete_warmwasser'],
    ['Miete Kaltwasserzähler (Kaltwasser)', 'messgeraetemiete_kaltwasser'],
    ['Miete Warmwasserzähler', 'messgeraetemiete_warmwasser'],
    ['Miete Kaltwasserzähler', 'messgeraetemiete_kaltwasser'],
  ] as const)('die Zaehlermiete mit und ohne Klammer: %s wird eindeutig zu %s', (text, erwartet) => {
    const d = deuteKostenart(text);
    expect(d.code).toBe(erwartet);
    expect(d.mehrdeutig).toEqual([]);
  });

  // Die Schreibweise einer Hausverwaltung, gelesen im Testlauf vom 2026-10-06
  // (#788). Bis dahin blieben die ersten fuenf ohne Kostenart, und
  // "Versicherung Haftpflicht" fiel auf die Sammelposition mit Rueckfrage.
  // Seit ADR 0486 fuehren alle Versicherungswoerter zu den zwei Sammelarten.
  it.each([
    ['Rauchmelder Miete', 'rauchwarnmelder_miete'],
    ['Wartung Rauchmelder', 'rauchwarnmelder_wartung'],
    ['Versicherung Haftpflicht', 'versicherung_umlegbar'],
    ['Verw.Vergüt.', 'verwalterverguetung'],
    ['Reparaturen', 'instandhaltung'],
    ['Nebenkosten d. Geldverkehrs', 'bankgebuehren'],
    ['Versicherung Gebäude', 'versicherung_umlegbar'],
  ] as const)('auf der Hausgeldabrechnung: %s wird zu %s', (text, erwartet) => {
    expect(deuteKostenart(text).code).toBe(erwartet);
  });

  it('liest den Trennstrich, den das Modell einbaut', () => {
    // Gemessen: auf beiden Lohnkostenblaettern gibt das Modell den Umbruch des
    // Blattes als "Rauchwarn-melder" zurueck. Ohne diese Form blieben zwei
    // Zeilen unzugeordnet, und niemand haette den Grund gesehen.
    expect(deuteKostenart('Funktionsprüfung Rauchwarn-melder').code)
      .toBe('rauchwarnmelder_wartung');
    expect(deuteKostenart('Funktionsprüfung Rauchwarnmelder').code)
      .toBe('rauchwarnmelder_wartung');
  });

  it('nimmt das laengere Wort, wenn beide passen', () => {
    // "Wartung Heizung" enthaelt "Heizung". Ohne die Laengenregel wuerde aus
    // einer Position mit Rueckfrage eine ohne — und der Katalog fuehrt genau
    // diese als klaerung_erforderlich.
    expect(deuteKostenart('Wartung Heizung').code).toBe('heizung_wartung');
    expect(deuteKostenart('Heizung').code).toBe('heizung');
  });

  it('loest eine Rueckfrage nicht auf, sondern fuehrt sie herbei', () => {
    // Drei der gemessenen Bezeichnungen treffen Katalogpositionen, die der
    // Katalog dem Vermieter vorbehaelt. Das ist das richtige Ergebnis und kein
    // Mangel der Zuordnung, ADR 0015.
    for (const text of ['Wartung Heizung', 'Abrechnungsdienst', 'Hauswart']) {
      const code = deuteKostenart(text).code;
      const eintrag = KATALOG.find((k) => k.code === code);
      expect(eintrag?.umlagefaehigkeit, text).toBe('klaerung_erforderlich');
    }
  });

  it('trennt den Abrechnungsservice mit Gewerk von dem ohne', () => {
    // Mit Gewerk ist es der Messdienst. Ohne kann es auch die Gebuehr fuer die
    // WEG-Jahresabrechnung sein, und dann entscheidet der Vermieter.
    expect(deuteKostenart('Abrechnungsservice Kaltwasser').code).toBe('messdienst');
    expect(deuteKostenart('Abrechnungsservice').code).toBe('abrechnungsdienst');
  });

  it('deutet nichts, wo nichts passt', () => {
    expect(deuteKostenart('Summe der verteilten Kosten').code).toBeNull();
    expect(deuteKostenart(null).code).toBeNull();
  });
});

describe('Die Vergleichsform', () => {
  it('macht Umlaute und hochgestellte Zeichen vergleichbar', () => {
    // Dasselbe Blatt schreibt einmal "Entwässerung" und einmal
    // "Entwaesserung", je nachdem wie die Texterkennung den Buchstaben liest.
    expect(deuteKostenart('Entwaesserung').code).toBe('entwaesserung');
    expect(deuteKostenart('Entwässerung').code).toBe('entwaesserung');
    expect(vergleichsform('m² Nutzfläche')).toBe('m2 nutzflaeche');
  });

  it('faengt kein Wort mitten in einem anderen', () => {
    // Ohne die Wortgrenze faende "mea" jedes "Gemeinschaftsantenne".
    expect(deuteSchluessel('Gemeinschaftsantenne').schluessel).toBeNull();
  });
});

describe('Die Wortliste passt zu ihren anderen Orten', () => {
  it('kennt nur Umlageschluessel, die es gibt', () => {
    for (const name of Object.keys(ZUORDNUNGSWORTE.schluessel)) {
      expect(SCHLUESSEL, name).toContain(name);
    }
    for (const eintrag of Object.values(ZUORDNUNGSWORTE.schluessel_mehrdeutig)) {
      for (const k of eintrag.kandidaten) expect(SCHLUESSEL, k).toContain(k);
    }
  });

  it('kennt nur Kostenarten, die es im Katalog gibt', () => {
    const codes = KATALOG.map((k) => k.code);
    for (const code of Object.keys(ZUORDNUNGSWORTE.kostenart)) {
      expect(codes, code).toContain(code);
    }
  });

  it('fuehrt zu jedem Eintrag, der aus einer Messung stammt, seine Aufnahme', () => {
    // ADR 0084: ein Eintrag kommt aus einer Messung und nicht aus einer
    // Vermutung. Wo `gesehen` leer ist, steht der Eintrag als Vermutung da —
    // erlaubt, aber abzaehlbar.
    const ohneMessung = Object.entries(ZUORDNUNGSWORTE.kostenart)
      .filter(([, e]) => (e.gesehen ?? []).length === 0)
      .map(([code]) => code);
    // Seit dem 2026-09-28 (ADR 0214) traegt jeder Eintrag bis auf einen eine
    // Fundstelle. Der eine, "Miete Kaltwasserzähler", stand am 2026-10-12 auf
    // der Heizkostenabrechnung eines Messdienstes aus dem Bestand (ADR 0363,
    // Punkt 10); seitdem traegt jeder eine.
    expect(ohneMessung).toEqual([]);
  });

  it('fuehrt auch zu jedem Grundwort seine Aufnahme', () => {
    // ADR 0214: ein Grundwort oeffnet die Suche am Anfang eines Wortes. Eines,
    // das nie auf einem Blatt stand, oeffnet sie auf Verdacht.
    expect(ZUORDNUNGSWORTE.grundwoerter.worte.length).toBeGreaterThan(0);
    expect(ZUORDNUNGSWORTE.grundwoerter.gesehen?.length).toBeGreaterThan(0);
  });
});

describe('Zusammengesetzte Woerter und Sammelzeilen (ADR 0214)', () => {
  it.each([
    ['Wohngebäudeversicherung', 'versicherung_umlegbar'],
    ['Heizungskosten', 'heizung'],
    ['Niederschlagwasser', 'niederschlagswasser'],
    ['Versicherung Gebäude', 'versicherung_umlegbar'],
    ['Versicherung Brand', 'versicherung_umlegbar'],
    ['Versicherung', 'versicherung_umlegbar'],
    ['Gerätemiete Rauchwarnmelder', 'rauchwarnmelder_miete'],
  ] as const)('gemessen an den objego-Blaettern: %s wird zu %s', (text, erwartet) => {
    expect(deuteKostenart(text).code).toBe(erwartet);
  });

  it.each([
    ['Heizung, Warm/Kaltwasser', ['heizung', 'wasserversorgung']],
    ['Kosten Heizung / Warmwassererzeugung / Kaltwasser', ['heizung', 'wasserversorgung']],
    ['Heizung, Warm- und Kaltwasser Abrechnungsjahr lt. Minol', ['heizung', 'wasserversorgung']],
  ] as const)('laesst die Sammelzeile %s offen', (text, kandidaten) => {
    // Bis zum 2026-09-28 wurden alle drei zur Wasserversorgung, weil
    // "Kaltwasser" das laengste passende Wort war. Ein falscher Vorschlag
    // sieht aus wie eine Antwort.
    const d = deuteKostenart(text);
    expect(d.code).toBeNull();
    expect(d.mehrdeutig).toEqual(kandidaten);
  });

  it('laesst die Laengenregel unter ineinander steckenden Woertern gelten', () => {
    // "Heizung" steckt in "Wartung Heizung", "Versicherung" in
    // "Wohngebäudeversicherung". Das ist keine Sammelzeile.
    expect(deuteKostenart('Wartung Heizung').code).toBe('heizung_wartung');
    expect(deuteKostenart('Wohngebäudeversicherung').code).toBe('versicherung_umlegbar');
    expect(deuteKostenart('Warmwasserversorgung').code).toBe('warmwasser');
    // Seit #1052 heissen die Kostenarten so; ihr eigener Name muss sie finden.
    expect(deuteKostenart('Heizkosten').code).toBe('heizung');
    expect(deuteKostenart('Warmwasserkosten').code).toBe('warmwasser');
  });

  it.each([
    // Am Anfang steht das Bestimmungswort, und das kann taeuschen.
    'Heizkostenverteilermiete',
    'Warmwasserzählermiete',
    // Kurze Woerter zaehlen am Ende nicht.
    'Fußbodenheizung',
  ])('ordnet %s nicht ueber einen Wortanfang oder ein kurzes Ende zu', (text) => {
    expect(deuteKostenart(text).code).toBeNull();
  });

  it.each([
    // Die drei Beispiele aus Issue #437.
    ['Wohngebäudeversicherung', 'versicherung_umlegbar'],
    ['Schmutzwassergebühr', 'entwaesserung'],
    ['Müllgebühren', 'muellbeseitigung'],
    // Von fremden Blaettern und Bescheiden, ADR 0214 Punkt 4.
    ['Niederschlagswassergebühr', 'niederschlagswasser'],
    ['Abfallgebühren', 'muellbeseitigung'],
    ['Straßenreinigungskosten', 'strassenreinigung'],
    ['Aufzugskosten', 'aufzug'],
    ['Heizungsreparatur', 'instandhaltung'],
    ['Erhaltungsrücklage', 'instandhaltungsruecklage'],
    ['Brandversicherung', 'versicherung_umlegbar'],
    ['Gebäude Haftpflicht Versicherung', 'versicherung_umlegbar'],
  ] as const)('von einem fremden Blatt: %s wird zu %s', (text, erwartet) => {
    expect(deuteKostenart(text).code).toBe(erwartet);
  });

  it('haelt das laengere Wort gegen ein falsches Ende', () => {
    // "Oberflächenentwässerung" endet auf "entwässerung" und ist Regenwasser.
    expect(deuteKostenart('Oberflächenentwässerung').code).toBe('niederschlagswasser');
    // "Versicherung" zaehlt nur ganz; das genauere Wort traegt die Zeile.
    expect(deuteKostenart('Feuerversicherungen').code).toBe('versicherung_umlegbar');
  });

  it.each([
    ['Sielbenutzungsgebühr', ['entwaesserung', 'niederschlagswasser']],
    ['Wasser/Abwasser', ['entwaesserung', 'wasserversorgung']],
    ['Straßenreinigung und Müllabfuhr', ['muellbeseitigung', 'strassenreinigung']],
    ['Heizungs- und Warmwasserkosten', ['heizung', 'heizung_warmwasser_verbunden', 'warmwasser']],
    ['Gerätemiete', [
      'messgeraetemiete_heizung', 'messgeraetemiete_kaltwasser',
      'messgeraetemiete_warmwasser', 'rauchwarnmelder_miete',
    ]],
    ['Emissionsmessung', ['heizung', 'schornsteinfeger']],
    ['Abgaswegüberprüfung Warmwassertherme in Whg.', ['heizung', 'schornsteinfeger']],
    ['Betriebsstrom', ['aufzug', 'gemeinschaftsantenne', 'heizung', 'waschkueche']],
    ['Außenanlagen', ['allgemeinstrom', 'gartenpflege', 'gebaeudereinigung', 'strassenreinigung']],
    ['Wartungskosten', ['heizung_wartung', 'rauchwarnmelder_wartung', 'wartung_unbestimmt']],
    ['Grundbesitzabgaben', ['entwaesserung', 'grundsteuer', 'muellbeseitigung', 'niederschlagswasser', 'strassenreinigung']],
  ] as const)('laesst %s offen, weil es mehrere meint', (text, kandidaten) => {
    const d = deuteKostenart(text);
    expect(d.code).toBeNull();
    expect(d.mehrdeutig).toEqual(kandidaten);
  });

  it('laesst "Versicherung" nur als ganzes Wort gelten', () => {
    // Am Ende eines laengeren Wortes haette es jede unbekannte
    // "Irgendwas-versicherung" zur Sammelposition gemacht. So geschehen am
    // 2026-09-28 mit "Brandversicherung", bevor das Wort eingetragen war.
    // Seit ADR 0486 ist die Sammelart die umlegbare, und die
    // Rechtsschutzversicherung hat ihr eigenes Wort bei der nicht umlegbaren.
    expect(deuteKostenart('Versicherung').code).toBe('versicherung_umlegbar');
    expect(deuteKostenart('Irgendeineversicherung').code).toBeNull();
    expect(deuteKostenart('Rechtsschutzversicherung').code).toBe('versicherung_nicht_umlegbar');
    expect(deuteKostenart('Gebäude Haftpflicht Versicherung').code).toBe('versicherung_umlegbar');
  });

  it('nimmt ein bekannt mehrdeutiges Wort nur, wenn nichts Genaueres dasteht', () => {
    expect(deuteKostenart('Gerätemiete Rauchwarnmelder').code).toBe('rauchwarnmelder_miete');
    expect(deuteKostenart('Betriebsstrom Heizung').code).toBe('heizung');
    expect(deuteKostenart('Außenanlagen Rasenfläche').code).toBe('gartenpflege');
    // "Wartung" zaehlt nur als ganze Zeile: "Wartung Heizung" nennt die Anlage.
    expect(deuteKostenart('Wartung Heizung').code).toBe('heizung_wartung');
  });

  it('gilt nicht fuer den Verteilerschluessel', () => {
    // Die Regel ist fuer Kostenarten gemacht. "fläche" stuende sonst am Ende
    // jeder "Wohnfläche" und "Grundstücksfläche".
    expect(deuteSchluessel('Grundstücksfläche').schluessel).toBeNull();
  });
});

describe('Der Satz zu einer Zeile ohne Vorschlag (ADR 0214)', () => {
  // Seit #1513 ohne „Bitte“ (ADR 0484, Punkt 9; ADR 0334).
  const BITTE = 'Wählen Sie die Kostenart, die der Leistung entspricht.';

  it('schweigt, wo ein Vorschlag steht', () => {
    expect(deuteKostenart('Grundsteuer').warum).toBeNull();
    expect(deuteKostenart('Hauswart').warum).toBeNull();
  });

  // Neuer Wortlaut nach Katalog U21 (Lasse, 2026-10-16, #1192): ohne
  // „Bitte“ und ohne „System“, die Bezeichnung beim Namen.
  it('sagt bei einer unbekannten Bezeichnung, dass sie sich nicht zuordnen liess', () => {
    expect(deuteKostenart('Summe der verteilten Kosten').warum)
      .toBe('„Summe der verteilten Kosten“ ließ sich keiner Kostenart zuordnen.');
  });

  it('nennt bei einer Sammelzeile die Kostenarten beim Namen und fragt', () => {
    expect(deuteKostenart('Heizung, Warm/Kaltwasser').warum)
      .toBe('„Heizung, Warm/Kaltwasser“ passt zu Heizkosten oder Wasserversorgung. Zu welcher gehört sie hier?');
  });

  it.each([
    ['Betriebsstrom', `Betriebsstrom kann je nach Anlage z. B. zur Heizung, zum Aufzug oder zur Waschküche gehören. ${BITTE}`],
    ['Wartungskosten', `Welche Anlage wurde gewartet? ${BITTE}`],
    ['Sielbenutzungsgebühr', BITTE],
    ['Frisch- und Abwasser', `Frischwasser und Abwasser stehen hier in einer Zeile. ${BITTE}`],
  ] as const)('traegt zu %s den eigenen Satz', (text, satz) => {
    expect(deuteKostenart(text).warum).toBe(satz);
  });

  it('kennt nur Kandidaten, die es im Katalog gibt, und fuehrt zu jedem Wort eine Fundstelle', () => {
    const codes = KATALOG.map((k) => k.code);
    for (const [name, h] of Object.entries(ZUORDNUNGSWORTE.kostenart_mehrdeutig)) {
      for (const k of h.kandidaten) expect(codes, `${name}: ${k}`).toContain(k);
      expect(h.gesehen?.length, name).toBeGreaterThan(0);
      expect(h.warum.endsWith(BITTE), name).toBe(true);
    }
  });
});

// Die Wartungsrechnung der Rauchwarnmelder vom Testlauf 2026-10-15 (#1192).
// Lasse: „RWM“ nur als eigenes Wort, dazu „Ferninspektion“.
describe('RWM und Ferninspektion (#1192)', () => {
  it('ordnet die Zeile der Wartungsrechnung der Wartung der Rauchwarnmelder zu', () => {
    expect(deuteKostenart('60010319 RWM jährliche Ferninspektion Minol Connect').code).toBe('rauchwarnmelder_wartung');
    expect(deuteKostenart('RWM').code).toBe('rauchwarnmelder_wartung');
    expect(deuteKostenart('Ferninspektion').code).toBe('rauchwarnmelder_wartung');
  });

  it('erkennt RWM nicht als Teil eines anderen Wortes', () => {
    expect(deuteKostenart('RWMX').code).toBeNull();
    expect(deuteKostenart('xRWM').code).toBeNull();
    expect(deuteKostenart('RWMX').warum).toBe('„RWMX“ ließ sich keiner Kostenart zuordnen.');
  });
});

/* ADR 0400, Punkt 5 (#941): die Schluessel der Abrechnung aus dem Testlauf vom
   2026-10-08, im Wortlaut ihrer Spalte. */
describe('Die Schluessel aus #941', () => {
  it('kennt "Wohneinheit" in der Einzahl als Einheiten', () => {
    expect(deuteSchluessel('Wohneinheit').schluessel).toBe('einheiten');
    expect(deuteSchluessel('Laut Abrechnung: Wohneinheit').schluessel).toBe('einheiten');
    expect(deuteSchluessel('Wohneinheiten').schluessel).toBe('einheiten');
  });

  it('kennt "Heizk. Abr." und "Heizkostenabrechnung" als externe Abrechnung', () => {
    expect(deuteSchluessel('Heizk. Abr.').schluessel).toBe('externe_abrechnung');
    expect(deuteSchluessel('Heizk.Abr.').schluessel).toBe('externe_abrechnung');
    expect(deuteSchluessel('lt. Heizkostenabrechnung').schluessel).toBe('externe_abrechnung');
  });

  it('laesst einen laengeren Text mit eigenem Schluessel der Suche', () => {
    expect(deuteSchluessel('Heizkostenabrechnung nach Verbrauch').schluessel).toBe('verbrauch');
    expect(deuteSchluessel('Heizkostenabrechnung m² Wohnfläche').schluessel).toBe('wohnflaeche');
  });

  it('entscheidet "Einh." nicht, wie "Einheiten" allein', () => {
    const d = deuteSchluessel('Einh.');
    expect(d.schluessel).toBeNull();
    expect(d.mehrdeutig.sort()).toEqual(['einheiten', 'verbrauch']);
    expect(d.warum).toBeTruthy();
  });

  it('nennt "nach Garage" als noch nicht moeglich, statt etwas zu waehlen', () => {
    for (const text of ['Garage', 'Verteilt nach Garage', 'nach Garagen', 'Stellplätze', 'Tiefgarage']) {
      const d = deuteSchluessel(text);
      expect(d.schluessel, text).toBeNull();
      expect(d.mehrdeutig, text).toEqual([]);
      expect(d.kennung, text).toBe('schluessel_noch_nicht_moeglich');
      expect(d.warum, text).toContain('gibt es im System noch nicht');
    }
  });

  // Steht ein bekannter Schluessel daneben, gilt er; das Garagenwort ist dann
  // nur ein Zusatz (Durchsicht vom 2026-10-18).
  it('laesst einen bekannten Schluessel daneben gelten', () => {
    expect(deuteSchluessel('m² Wohnfläche (ohne Garage)').schluessel).toBe('wohnflaeche');
    expect(deuteSchluessel('Miteigentumsanteile Garage').schluessel).toBe('miteigentumsanteile');
    expect(deuteSchluessel('m² Wohnfläche (ohne Garage)').kennung).toBeUndefined();
  });

  it('laesst ein Wort, das nur so anfaengt, in Ruhe', () => {
    expect(deuteSchluessel('Wohnfläche').kennung).toBeUndefined();
    expect(deuteSchluessel('Garagentorwartung nach Wohnfläche').kennung).toBeUndefined();
  });
});
