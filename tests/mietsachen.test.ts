// Mehrere mitvermietete Sachen je Vertrag, gelesen als Liste. Issue #96 (Rest),
// ADR 0181, sechste Festlegung.
//
// Bis hierher las der Fragebogen **ein** Feld `sonstige_miete`: wer Garage und
// Keller hatte, bekam die groessere, der Rest stand in der Anmerkung, und die
// Summenprobe ging nicht auf. Jetzt liest er `mietsachen`, eine Zeile je
// Sache, mit Art, Bezeichnung, Betrag und Fundstelle.
//
// Die Faelle laufen durch den ganzen Weg ohne Datenbank und ohne Modell:
// Rohantwort in der Form des Schemas, Gegenrechnung, Verankerung, Vorschlag.
// Und die zweite Form: eine Lesung von davor, wie sie abgelegt ist -- sie
// wird nicht neu gelesen (Entscheidung von Lasse vom 2026-09-30) und muss
// weiter tragen.

import { describe, expect, it } from 'vitest';
import schema from '@/lib/beleg/mietvertrag-schema.json';
import { mietsachenAus, ohnePreisAus, pruefeMietvertrag, type RohMietvertrag } from '@/lib/beleg/pruefung';
import { FELDTABELLEN, feldsuchen, verankereGelesenes } from '@/lib/beleg/verankerung';
import { doppelteBetraege } from '@/lib/beleg/vertragsangaben';
import { SCHEMATA } from '@/lib/beleg/schemata';
import { MIETSACHEN } from '@/lib/katalog';
import { baueVorschlag, mietsachenDesVertrags, vermerkeDesVertrags, vermerkeOhneSachen } from '@/lib/server/vertragsvorschlag';

/**
 * Eine Rohantwort in der Form des Fragebogens, wie das Modell sie nach
 * `mietvertrag-schema.json` liefert: jedes Pflichtfeld da, Betraege als
 * Zeichenketten in der Schreibweise des Blattes. Der Vordruck ist der des
 * Verlags fuer Hausbesitzer, an dem ADR 0084 gemessen wurde: "a) Wohnung",
 * "b) Geschaeftsraeume", "c) Sonstiges (Garage, Stellplatz)", dann die
 * Vorauszahlungen und "zusammen".
 */
function rohantwort(aenderung: Partial<RohMietvertrag> = {}): RohMietvertrag & Record<string, unknown> {
  return {
    dokumentart: 'mietvertrag',
    anmerkung: null,
    vermieter: 'Erika und Max Mustermann GbR',
    vermieter_fundstelle: 'Erika und Max Mustermann GbR',
    mieter: [{ vorname: 'Beate', nachname: 'Frey', fundstelle: 'Frau Beate Frey' }],
    objekt_strasse: 'Gruenleswiesen',
    objekt_hausnummer: '21',
    objekt_plz: '70619',
    objekt_ort: 'Stuttgart',
    anschrift_fundstelle: 'Gruenleswiesen 21, 70619 Stuttgart',
    einheit_lage: '2. OG links',
    einheit_lage_fundstelle: 'im 2. OG links',
    einheit_etage: null,
    zimmer: '4',
    zimmer_fundstelle: '4 Zimmer',
    wohnflaeche_m2: '104',
    wohnflaeche_fundstelle: 'ca. 104 qm',
    nutzungsart: 'wohnen',
    nutzungsart_fundstelle: 'zu Wohnzwecken',
    mietbeginn: '2010-06-01',
    mietbeginn_fundstelle: '01.06.2010',
    befristung: 'unbefristet',
    befristung_fundstelle: '☒ auf unbestimmte Zeit',
    mietende: null,
    mietende_fundstelle: null,
    waehrung: 'EUR',
    waehrung_fundstelle: 'a) Wohnung 900,00 EURO',
    kaltmiete: '900,00',
    kaltmiete_fundstelle: 'a) Wohnung 900,00 EURO',
    vorauszahlung_betriebskosten: '160,00',
    vorauszahlung_betriebskosten_fundstelle: 'e) sonstige Betriebskosten-Vorauszahlungen 160,00 EURO',
    vorauszahlung_heizkosten: null,
    vorauszahlung_heizkosten_fundstelle: null,
    mietsachen: [
      { art: 'garage', bezeichnung: 'Nr. 4', betrag: '45,00', fundstelle: 'c) Sonstiges (Garage Nr. 4) 45,00 EURO' },
      { art: 'keller', bezeichnung: null, betrag: '15,00', fundstelle: 'Kellerraum 15,00 EURO' },
      { art: 'moeblierung', bezeichnung: 'Einbauschrank', betrag: '20,00', fundstelle: 'Moeblierungszuschlag 20,00 EURO' },
    ],
    gesamtmiete: '1.140,00',
    gesamtmiete_fundstelle: 'zusammen 1.140,00 EURO',
    kaution: '1.800,00',
    kaution_fundstelle: 'Kaution 1.800,00 EURO',
    umlagevereinbarung: [],
    verteilerschluessel: [],
    mieter_iban: null,
    mieter_iban_fundstelle: null,
    mieter_email: null,
    mieter_email_fundstelle: null,
    mieter_telefon: null,
    mieter_telefon_fundstelle: null,
    personenzahl_bei_einzug: '2',
    personenzahl_bei_einzug_fundstelle: '2 Personen',
    ...aenderung,
  };
}

/** Der Seitentext, in dem die Fundstellen oben stehen. */
const SEITE = [
  'Mietvertrag',
  'a) Wohnung 900,00 EURO',
  'c) Sonstiges (Garage Nr. 4) 45,00 EURO',
  'Kellerraum 15,00 EURO',
  'Moeblierungszuschlag 20,00 EURO',
  'e) sonstige Betriebskosten-Vorauszahlungen 160,00 EURO',
  'zusammen 1.140,00 EURO',
].join('\n');

describe('Der Fragebogen liest eine Liste', () => {
  const eigenschaften = schema.schema.properties as Record<string, { items?: { properties: Record<string, { enum?: string[] }>; required: string[] } }>;

  it('fragt mietsachen ab und die eine sonstige Miete nicht mehr', () => {
    expect(schema.schema.required).toContain('mietsachen');
    expect(Object.keys(eigenschaften).filter((f) => f.startsWith('sonstige_miete'))).toEqual([]);
  });

  it('jede Zeile hat Art, Bezeichnung, Betrag und Fundstelle, alle Pflicht', () => {
    expect([...eigenschaften.mietsachen.items!.required].sort()).toEqual(['art', 'betrag', 'bezeichnung', 'fundstelle']);
  });

  it('die Arten sind die des Katalogs, nicht mehr und nicht weniger', () => {
    expect([...eigenschaften.mietsachen.items!.properties.art.enum!].sort())
      .toEqual(MIETSACHEN.map((a) => a.code).sort());
  });

  it('das Modell bekommt die Liste ueber die eine vorhandene Stelle', () => {
    const beimModell = SCHEMATA.mietvertrag.schema as { properties: Record<string, { description?: string }> };
    expect(beimModell.properties.mietsachen.description).toContain('Addiere nichts zusammen');
  });

  it('die Verankerung sucht je Zeile eine Stelle', () => {
    expect(FELDTABELLEN.mietvertrag.listen.find((l) => l.liste === 'mietsachen'))
      .toEqual({ liste: 'mietsachen', praefix: 'mietsache', nachsatz: '', wert: 'betrag' });
  });
});

describe('Garage, Keller und Moeblierung in einem Vertrag', () => {
  const g = pruefeMietvertrag(rohantwort());

  it('die Summenprobe geht auf: 900 + 45 + 15 + 20 + 160 sind 1.140', () => {
    expect(g.befunde.filter((b) => b.feld === 'gesamtmiete')).toEqual([]);
  });

  it('fuehrt jede Sache mit ihrem Betrag, und die Summe fuer aeltere Leser', () => {
    expect(g.mietsachen).toEqual([
      { art_code: 'garage', bezeichnung: 'Nr. 4', betragCent: 4_500, schluessel: 'mietsache.1' },
      { art_code: 'keller', bezeichnung: null, betragCent: 1_500, schluessel: 'mietsache.2' },
      { art_code: 'moeblierung', bezeichnung: 'Einbauschrank', betragCent: 2_000, schluessel: 'mietsache.3' },
    ]);
    expect(g.sonstigeMieteCent).toBe(8_000);
    // Bei mehreren Sachen steht die Bezeichnung je Sache, nicht zusammen.
    expect(g.sonstigeMieteBezeichnung).toBeNull();
  });

  it('nennt jede Sache mit Betrag, wenn die Probe nicht aufgeht', () => {
    const b = pruefeMietvertrag(rohantwort({ gesamtmiete: '1.200,00' })).befunde.find((x) => x.feld === 'gesamtmiete');
    expect(b?.text).toContain('Garage Nr. 4 (45,00 Euro)');
    expect(b?.text).toContain('Keller (15,00 Euro)');
    expect(b?.text).toContain('Möblierung Einbauschrank (20,00 Euro)');
    expect(b?.text).toContain('ergeben zusammen 1140,00 Euro');
  });

  it('zieht jede Sache ab, wenn die Kaltmiete zurueckgerechnet wird', () => {
    const r = pruefeMietvertrag(rohantwort({ kaltmiete: null, kaltmiete_fundstelle: null }));
    expect(r.kaltmieteRechnerischCent).toBe(90_000);
  });

  it('ein unlesbarer Betrag hat seinen Befund an seiner Zeile', () => {
    const r = pruefeMietvertrag(rohantwort({
      mietsachen: [
        { art: 'garage', bezeichnung: null, betrag: '45,00', fundstelle: null },
        { art: 'keller', bezeichnung: null, betrag: 'fuenfzehn', fundstelle: null },
      ],
      gesamtmiete: null,
    }));
    expect(r.befunde.map((b) => [b.feld, b.art])).toContainEqual(['mietsache.2', 'vertrag_betrag_unlesbar']);
  });

  it('ein Wort, das der Katalog nicht kennt, wird sonstiges und bleibt als Bezeichnung', () => {
    const r = mietsachenAus({ mietsachen: [{ art: 'werbeflaeche', bezeichnung: null, betrag: '30,00', fundstelle: null }] });
    expect(r.map((s) => [s.art_code, s.bezeichnung])).toEqual([['sonstiges', 'werbeflaeche']]);
  });

  it('ohne Zeile ist die Liste leer, und nichts wird addiert', () => {
    const r = pruefeMietvertrag(rohantwort({ mietsachen: [], gesamtmiete: '1.060,00' }));
    expect(r.mietsachen).toEqual([]);
    expect(r.sonstigeMieteCent).toBeNull();
    expect(r.befunde.filter((b) => b.feld === 'gesamtmiete')).toEqual([]);
  });

  it('in Mark bleiben alle Betraege leer', () => {
    const r = pruefeMietvertrag(rohantwort({ waehrung: 'DM', kaltmiete: '1.760,00 DM' }));
    expect(r.mietsachen?.map((s) => s.betragCent)).toEqual([null, null, null]);
  });

  it('dieselbe Zeile als Garage und als Vorauszahlung faellt auf', () => {
    const doppelt = rohantwort({
      mietsachen: [{ art: 'garage', bezeichnung: null, betrag: '160,00', fundstelle: 'e) sonstige Betriebskosten-Vorauszahlungen 160,00 EURO' }],
    });
    const befunde = doppelteBetraege(doppelt, [SEITE]);
    expect(befunde.map((b) => [b.feld, b.art])).toEqual([['vorauszahlung_betriebskosten', 'vertrag_betrag_doppelt']]);
    expect(befunde[0].text).toContain('Garage');
  });
});

describe('Ein Abstellplatz ohne eigenen Preis (#787)', () => {
  // Der Vertrag aus dem Lauf vom 2026-10-06: "Stellplatz 1" unter Ausstattung,
  // ein Strich bei "Stellplatz/Nr.", die Garage durchgestrichen und deshalb
  // gar nicht gelesen, keine eigene Mietzeile.
  const ohne = (eintraege: unknown[]) => pruefeMietvertrag(rohantwort({
    mietsachen: [], gesamtmiete: '1.060,00', mitvermietet_ohne_preis: eintraege as never,
  }));

  it('wird eine mitvermietete Sache ohne Betrag, ausserhalb der Summenprobe', () => {
    const r = ohne([{ art: 'stellplatz', bezeichnung: '1', zeichen: 'anzahl_oder_nummer', fundstelle: 'Stellplatz 1' }]);
    expect(r.mietsachen).toEqual([{ art_code: 'stellplatz', bezeichnung: '1', betragCent: null, schluessel: 'ohne_preis.1' }]);
    expect(r.sonstigeMieteCent).toBeNull();
    expect(r.befunde.filter((b) => b.feld === 'gesamtmiete')).toEqual([]);
    expect(r.befunde.filter((b) => b.art === 'vertrag_mitvermietet_strich')).toEqual([]);
  });

  it('ein blosser Strich wird vorgeschlagen, mit einem leichten Hinweis', () => {
    const r = ohne([{ art: 'stellplatz', bezeichnung: null, zeichen: 'strich', fundstelle: 'Stellplatz/Nr. –' }]);
    expect(r.mietsachen?.map((m) => m.art_code)).toEqual(['stellplatz']);
    const b = r.befunde.find((x) => x.art === 'vertrag_mitvermietet_strich');
    expect(b).toMatchObject({ feld: 'ohne_preis.1', gewicht: 'leicht' });
    expect(b?.text).toContain('Stellplatz');
  });

  it('nimmt nur Abstellplaetze, keine unbekannte Art, und nichts doppelt', () => {
    const r = ohne([
      { art: 'keller', bezeichnung: '2', zeichen: 'anzahl_oder_nummer', fundstelle: 'Keller 2' },
      { art: 'boot', bezeichnung: null, zeichen: 'kreuz', fundstelle: null },
      { art: 'carport', bezeichnung: null, zeichen: 'kreuz', fundstelle: 'Carport [x]' },
      { art: 'carport', bezeichnung: null, zeichen: 'kreuz', fundstelle: 'Carport' },
    ]);
    expect(r.mietsachen?.map((m) => [m.art_code, m.schluessel])).toEqual([['carport', 'ohne_preis.3']]);
  });

  it('steht dieselbe Art schon mit Preis da, kommt sie nicht noch einmal', () => {
    const r = pruefeMietvertrag(rohantwort({
      mitvermietet_ohne_preis: [{ art: 'garage', bezeichnung: 'Nr. 4', zeichen: 'kreuz', fundstelle: 'Garage Nr. 4' }],
    }));
    expect(r.mietsachen?.filter((m) => m.art_code === 'garage').map((m) => m.betragCent)).toEqual([4_500]);
  });

  it('eine Lesung ohne das Feld bleibt, wie sie war', () => {
    expect(ohnePreisAus({}, [])).toEqual({ sachen: [], befunde: [] });
  });

  it('der Fragebogen fragt danach, nur nach Abstellplaetzen, und nimmt Durchgestrichenes ausdruecklich aus', () => {
    const feld = (schema as unknown as { schema: { required: string[]; properties: Record<string, { description: string; items: { properties: { art: { enum: string[] } } } }> } }).schema;
    expect(feld.required).toContain('mitvermietet_ohne_preis');
    expect(feld.properties.mitvermietet_ohne_preis.items.properties.art.enum)
      .toEqual(['garage', 'tiefgaragenstellplatz', 'stellplatz', 'carport', 'duplexparker']);
    expect(feld.properties.mitvermietet_ohne_preis.description).toContain('durchgestrichenes');
  });
});

describe('Der Vorschlag zeigt jede Sache einzeln', () => {
  const roh = rohantwort();
  const g = pruefeMietvertrag(roh);
  const seiten = [{ markdown: SEITE, confidenceScores: { wordConfidenceScores: [] } }];
  const verankerung = verankereGelesenes('mietvertrag', roh, seiten as never);

  it('verankert jede Zeile unter ihrem eigenen Schluessel', () => {
    expect(feldsuchen('mietvertrag', roh).map((f) => f.schluessel))
      .toEqual(expect.arrayContaining(['mietsache.1', 'mietsache.2', 'mietsache.3']));
    expect(verankerung['mietsache.1']?.gefunden).toBe(true);
  });

  it('mit Art, Bezeichnung, Nummer, Betrag und Stelle', () => {
    const v = baueVorschlag(g, roh, verankerung);
    // „Nr. 4“ ist die Nummer, nicht die Bezeichnung (#927, #1150).
    expect(v.mietsachen.map((s) => [s.art_code, s.bezeichnung, s.nummer, s.betrag_cent, s.verankert])).toEqual([
      ['garage', null, '4', 4_500, true],
      ['keller', null, null, 1_500, true],
      ['moeblierung', 'Einbauschrank', null, 2_000, true],
    ]);
    // Fuer eine Oberflaeche, die die Liste nicht kennt: die Summe am alten Feld.
    expect(v.felder.sonstige_miete_cent.wert).toBe(8_000);
  });

  // Bis ADR 0339 (2026-10-10) wurde ein Abstellplatz ohne Preis aus der
  // Lesung des Modells als Sache ohne Betrag vorgeschlagen (#787). Gemessen
  // waren davon 42 von 55 falsch. Seither steht er nur noch als Vermerk da,
  // und nur, wenn im Text der Erkennung eine Marke vor dem Wort steht. Das
  // ist die bewusste Aenderung dieser Entscheidung, keine Testanpassung.
  const mitStellplatz = { ...roh, mitvermietet_ohne_preis: [
    { art: 'stellplatz', bezeichnung: '1', zeichen: 'anzahl_oder_nummer', fundstelle: 'Stellplatz 1' },
  ] } as RohMietvertrag;

  it('schlägt einen Abstellplatz ohne Preis aus der Lesung des Modells nicht mehr vor (ADR 0339)', () => {
    const v = baueVorschlag(pruefeMietvertrag(mitStellplatz), mitStellplatz, verankerung);
    expect(v.mietsachen.map((s) => [s.art_code, s.betrag_cent])).toEqual([
      ['garage', 4_500], ['keller', 1_500], ['moeblierung', 2_000],
    ]);
    expect(v.vermerke).toEqual([]);
    expect(v.felder.sonstige_miete_cent.wert).toBe(8_000);
  });

  it('vermerkt ihn, wenn im Text eine Marke vor dem Wort steht (ADR 0339)', () => {
    const seiten = [{ nummer: 1, datei: 'kopf', text: '|   | separates WC | 1 | Stellplatz/Nr. |   |' }];
    const v = baueVorschlag(pruefeMietvertrag(mitStellplatz), mitStellplatz, verankerung, {}, seiten);
    expect(v.mietsachen.map((s) => s.art_code)).not.toContain('stellplatz');
    expect(v.vermerke).toMatchObject([{ art_code: 'stellplatz', anzahl: 1, herkunft: 'marke' }]);
  });
});

/*
 * Eine Lesung von vor der Liste, so wie sie abgelegt ist: die Rohantwort
 * traegt `sonstige_miete`, die Gegenrechnung `sonstigeMieteCent` und kein
 * `mietsachen`, und die Verankerung den Schluessel `sonstige_miete`.
 */
describe('Eine Lesung von vor der Liste bleibt lesbar', () => {
  const { mietsachen: _neu, ...ohneListe } = rohantwort();
  void _neu;
  const alteRoh = {
    ...ohneListe,
    sonstige_miete: '45,00',
    sonstige_miete_bezeichnung: 'Garage',
    sonstige_miete_fundstelle: 'c) Sonstiges (Garage Nr. 4) 45,00 EURO',
    gesamtmiete: '1.105,00',
  };
  // Die Gegenrechnung, wie sie damals abgelegt wurde: ohne `mietsachen`.
  const { mietsachen: _liste, ...abgelegt } = pruefeMietvertrag(alteRoh as RohMietvertrag);
  void _liste;

  it('die Gegenrechnung von damals wird eine Sache der Art sonstiges', () => {
    expect(mietsachenDesVertrags(abgelegt)).toEqual([
      { art_code: 'sonstiges', bezeichnung: 'Garage', betragCent: 4_500, schluessel: 'sonstige_miete' },
    ]);
  });

  it('der Vorschlag zeigt sie mit ihrer alten Stelle', () => {
    const seiten = [{ markdown: SEITE, confidenceScores: { wordConfidenceScores: [] } }];
    const verankerung = verankereGelesenes('mietvertrag', alteRoh, seiten as never);
    expect(verankerung.sonstige_miete?.gefunden).toBe(true);
    const v = baueVorschlag(abgelegt, alteRoh, verankerung);
    expect(v.mietsachen).toMatchObject([{ art_code: 'sonstiges', bezeichnung: 'Garage', betrag_cent: 4_500, verankert: true }]);
    expect(v.felder.sonstige_miete_cent.wert).toBe(4_500);
    expect(v.felder.sonstige_miete_bezeichnung.wert).toBe('Garage');
  });

  it('nochmals gegengerechnet, rechnet sie wie damals', () => {
    const neu = pruefeMietvertrag(alteRoh as RohMietvertrag);
    expect(neu.sonstigeMieteCent).toBe(4_500);
    expect(neu.befunde.filter((b) => b.feld === 'gesamtmiete')).toEqual([]);
  });

  it('eine Lesung ganz ohne sonstige Miete hat keine Sache', () => {
    expect(mietsachenDesVertrags({ sonstigeMieteCent: null, sonstigeMieteBezeichnung: null })).toEqual([]);
  });
});

/*
 * Was ohne eigenen Betrag zur Wohnung gehoert, steht als Vermerk da (ADR 0339),
 * und die Nummer vor der Lage wird getrennt (ADR 0340). Die Seiten sind der
 * Text der Erkennung in der Form der Vordrucke vom 2026-10-08.
 */
describe('Vermerke und Wohnungsnummer im Vorschlag', () => {
  const seite = (text: string) => [{ nummer: 1, datei: 'kopf', text }];

  it('vermerkt Keller und Garten mit Marke, nicht die Garage ohne', () => {
    const v = vermerkeDesVertrags(['☑ Keller/Nr.\nAbstellraum/Nr.\n☑ Garten/Nr.\nStellplatz/Nr.\nGarage/Nr.'], [], [], {});
    expect(v.map((x) => x.art_code).sort()).toEqual(['garten', 'keller']);
    expect(v.every((x) => x.herkunft === 'marke')).toBe(true);
  });

  it('vermerkt keine Art, die schon als Sache mit Betrag dasteht', () => {
    const garage = { art_code: 'garage', bezeichnung: null, betrag_cent: 5_000, sicherheit: 1, verankert: true, fundstelle: null };
    const v = vermerkeDesVertrags(['|  1 | Balkon/Terrasse | 1 | Garage/Nr. |   |\n| 1 | Keller/Nr. |'], [garage], [], {});
    expect(v.map((x) => x.art_code)).toEqual(['keller']);
  });

  it('vermerkt Wohnungszubehör nur, wenn sein Wortlaut auf dem Blatt steht', () => {
    const text = 'Sonstiges/Wohnungszubehör (z.B. Einbauküche)\nKüchenmöbel';
    const v = vermerkeDesVertrags([text], [], [], {
      wohnungszubehoer: [
        { art: 'einbaukueche', wortlaut: 'Küchenmöbel', fundstelle: 'Küchenmöbel' },
        { art: 'moeblierung', wortlaut: 'Sofa und Bett', fundstelle: null },
      ],
    });
    expect(v).toMatchObject([{ art_code: 'einbaukueche', bezeichnung: 'Küchenmöbel', herkunft: 'zubehoer' }]);
  });

  it('nimmt bei einer älteren Lesung die Küche mit 0 € als Vermerk, wenn ihre Bezeichnung dasteht', () => {
    const text = 'neu eingebaute Küche\n\n(Küchenmöbel, Dunstabzug,\n\nGasherd).';
    const kueche = { art_code: 'einbaukueche', bezeichnung: 'neu eingebaute Küche (Küchenmöbel, Dunstabzug, Gasherd)', betragCent: 0, schluessel: 'mietsache.1' };
    const v = vermerkeDesVertrags([text], [], [kueche], {});
    expect(v).toMatchObject([{ art_code: 'einbaukueche', herkunft: 'zubehoer' }]);
  });

  it('schlägt eine Sache mit 0 € nicht als Mietsache vor (ADR 0339, Punkt 3)', () => {
    const mitNull = rohantwort({ mietsachen: [{ art: 'einbaukueche', bezeichnung: null, betrag: '0,00', fundstelle: 'c) Einbauküche/Möblierung 0,00 €' }] });
    const v = baueVorschlag(pruefeMietvertrag(mitNull), mitNull, {});
    expect(v.mietsachen.map((s) => s.art_code)).not.toContain('einbaukueche');
  });

  // Nachpruefung #909 (2026-10-15): die Probe hiess `betragCent !== 0`, und
  // eine Sache ganz ohne Betrag ging als Sache durch. Gefunden an Nicos Lauf
  // vom 2026-10-08: eine Einbaukueche „(siehe Anm.)“, die der Mieter vom
  // Vormieter uebernimmt.
  it('schlägt eine Sache ohne Betrag nicht als Mietsache vor (Nachprüfung #909)', () => {
    const ohne = rohantwort({ mietsachen: [
      { art: 'garage', bezeichnung: null, betrag: '45,00', fundstelle: null },
      { art: 'einbaukueche', bezeichnung: 'Einbau-Küche (siehe Anm.)', betrag: null, fundstelle: 'Einbau-Küche (siehe Anm.)' },
    ] });
    const v = baueVorschlag(pruefeMietvertrag(ohne), ohne, {});
    expect(v.mietsachen.map((s) => s.art_code)).toEqual(['garage']);
  });

  it('behält eine Sache, deren Betrag dasteht, aber nicht lesbar ist, mit ihrem Befund', () => {
    const unlesbar = rohantwort({ mietsachen: [{ art: 'keller', bezeichnung: null, betrag: 'fuenfzehn', fundstelle: null }], gesamtmiete: null });
    const v = baueVorschlag(pruefeMietvertrag(unlesbar), unlesbar, {});
    expect(v.mietsachen.map((s) => s.art_code)).toEqual(['keller']);
    expect(v.befunde.map((b) => [b.feld, b.art])).toContainEqual(['mietsache.1', 'vertrag_betrag_unlesbar']);
  });

  it('nimmt bei einer älteren Lesung die Küche ohne Betrag als Vermerk, wenn ihre Bezeichnung dasteht', () => {
    const text = 'neu eingebaute Küche\n\n(Küchenmöbel, Dunstabzug,\n\nGasherd).';
    const kueche = { art_code: 'einbaukueche', bezeichnung: 'neu eingebaute Küche (Küchenmöbel, Dunstabzug, Gasherd)', betragCent: null, schluessel: 'mietsache.1' };
    const v = vermerkeDesVertrags([text], [], [kueche], {});
    expect(v).toMatchObject([{ art_code: 'einbaukueche', herkunft: 'zubehoer' }]);
  });

  it('trennt die Wohnungsnummer vor der Lage ab (ADR 0340)', () => {
    const mitNummer = rohantwort({ einheit_lage: '20 DG rechts', einheit_lage_fundstelle: 'Wohnung Nr: 20 DG rechts' });
    const v = baueVorschlag(pruefeMietvertrag(mitNummer), mitNummer, {}, {}, seite('Wohnung Nr: 20 DG rechts'));
    expect(v.felder.einheit_bezeichnung.wert).toBe('DG rechts');
    expect(v.felder.wohnungsnummer.wert).toBe('20');
  });

  it('nimmt die Erläuterung des Vordrucks nie als Lage (ADR 0340, Punkt 3)', () => {
    const erlaeutert = rohantwort({ einheit_lage: 'nicht spezifiziert (Vorderhaus, Seitenflügel, Queregebäude, Stockwerk, rechts, links, Mitte)' });
    const v = baueVorschlag(pruefeMietvertrag(erlaeutert), erlaeutert, {});
    expect(v.felder.einheit_bezeichnung.wert).toBeNull();
    expect(v.felder.wohnungsnummer.wert).toBeNull();
  });
});

// #927, #1150 (Lasse, 2026-10-16): traegt der Vermieter am Vermerk einen
// Betrag ein, schickt die Maske die Sache in `mietsachen`, und der Vermerk
// dazu entfaellt bei der Uebernahme.
describe('Ein Vermerk mit Betrag wird eine Sache', () => {
  const vermerke = [
    { art_code: 'garage', nummer: '4', bezeichnung: null, anzahl: null },
    { art_code: 'keller', nummer: null, bezeichnung: null, anzahl: null },
    { art_code: 'sonstiges', nummer: null, bezeichnung: 'Gartenhaus', anzahl: null },
  ];
  const garage = (nummer: string | null, cent: number) =>
    ({ art_code: 'garage', nummer, betraege: [{ gueltig_ab: '2020-01-01', betrag_cent: cent }] });

  it('laesst den Vermerk weg, aus dem die Sache entstanden ist', () => {
    expect(vermerkeOhneSachen(vermerke, [garage('4', 7_000)]).map((v) => v.art_code)).toEqual(['keller', 'sonstiges']);
    expect(vermerkeOhneSachen(vermerke, [garage(null, 7_000)]).map((v) => v.art_code)).toEqual(['keller', 'sonstiges']);
    expect(vermerkeOhneSachen(vermerke, [{ art_code: 'sonstiges', bezeichnung: 'gartenhaus', betraege: [{ gueltig_ab: '2020-01-01', betrag_cent: 1_000 }] }])
      .map((v) => v.art_code)).toEqual(['garage', 'keller']);
  });

  // Durchsicht zu #1150, Befund 4: eine Sache verbraucht hoechstens einen Vermerk.
  it('zaehlt bei „2 Stellplätze“ und einem Stellplatz Nr. 4 mit Betrag einen herunter', () => {
    const zwei = [{ art_code: 'stellplatz', nummer: null, bezeichnung: null, anzahl: 2 }];
    const stellplatz = { art_code: 'stellplatz', nummer: '4', betraege: [{ gueltig_ab: '2020-01-01', betrag_cent: 3_000 }] };
    expect(vermerkeOhneSachen(zwei, [stellplatz])).toEqual([{ art_code: 'stellplatz', nummer: null, bezeichnung: null, anzahl: 1 }]);
    expect(vermerkeOhneSachen(zwei, [stellplatz, stellplatz])).toEqual([]);
  });

  it('verbraucht bei Garage Nr. 4 und Nr. 5 und einer Garage ohne Nummer genau einen', () => {
    const zwei = [
      { art_code: 'garage', nummer: '4', bezeichnung: null, anzahl: null },
      { art_code: 'garage', nummer: '5', bezeichnung: null, anzahl: null },
    ];
    expect(vermerkeOhneSachen(zwei, [garage(null, 7_000)])).toEqual([{ art_code: 'garage', nummer: '5', bezeichnung: null, anzahl: null }]);
    // Mit Nummer die passende, auch wenn sie nicht die erste ist.
    expect(vermerkeOhneSachen(zwei, [garage('5', 7_000)])).toEqual([{ art_code: 'garage', nummer: '4', bezeichnung: null, anzahl: null }]);
  });

  it('behaelt ihn bei einer anderen Nummer und bei einer Sache ohne Betrag', () => {
    expect(vermerkeOhneSachen(vermerke, [garage('5', 7_000)]).map((v) => v.art_code)).toEqual(['garage', 'keller', 'sonstiges']);
    expect(vermerkeOhneSachen(vermerke, [garage('4', 0)]).map((v) => v.art_code)).toEqual(['garage', 'keller', 'sonstiges']);
  });
});
