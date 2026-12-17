// Einmalzahlungen im Mietvertrag und Antworten auf Hinweise. ADR 0256 und
// 0257, Issues #589 und #590.
//
// Der Ausgangsfall vom 2026-10-02: Kaltmiete 780,00, Vorauszahlung
// Betriebskosten 160,00, Gesamtmiete 940,00 und eine Zeile
// "Elektrogeraete-Abloese 600,00". Die Summenprobe rechnete die Abloese als
// Miete und meldete schwer, 1.540 ergaeben nicht 940.

import { describe, expect, it } from 'vitest';
import { istEinmalzahlung } from '@/lib/beleg/einmalzahlung';
import {
  antwortErlaubt, artAusSchluessel, liesAntworten, schluesselZu, type Hinweisantworten,
} from '@/lib/beleg/hinweisantworten';
import { pruefeMietvertrag, summenprobe, type RohMietsache, type RohMietvertrag } from '@/lib/beleg/pruefung';
import { baueVorschlag, mitAntworten, summeMitAntworten } from '@/lib/server/vertragsvorschlag';

function vertrag(aenderung: Partial<RohMietvertrag> = {}): RohMietvertrag {
  return {
    dokumentart: 'mietvertrag',
    anmerkung: null,
    vermieter: 'Erika Mustermann GbR',
    mieter: [{ vorname: 'Maria', nachname: 'Schulz', fundstelle: 'Frau Maria Schulz' }],
    objekt_strasse: 'Musterstrasse',
    objekt_hausnummer: '12a',
    objekt_plz: '76133',
    objekt_ort: 'Karlsruhe',
    einheit_lage: 'Erdgeschoss links',
    einheit_etage: null,
    zimmer: '3',
    wohnflaeche_m2: '74,30',
    nutzungsart: 'wohnen',
    mietbeginn: '2019-10-01',
    mietende: null,
    kaltmiete: '780,00',
    vorauszahlung_betriebskosten: '160,00',
    vorauszahlung_heizkosten: null,
    mietsachen: [],
    gesamtmiete: '940,00',
    kaution: '1.560,00',
    umlagevereinbarung: [],
    verteilerschluessel: [],
    mieter_iban: null,
    mieter_email: null,
    mieter_telefon: null,
    personenzahl_bei_einzug: '2',
    befristung: null,
    waehrung: null,
    ...aenderung,
  } as RohMietvertrag;
}

const sache = (art: string, bezeichnung: string | null, betrag: string, fundstelle: string | null = null): RohMietsache =>
  ({ art, bezeichnung, betrag, fundstelle }) as RohMietsache;

const ABLOESE = sache('sonstiges', 'Elektrogeräte-Ablöse', '600,00', 'Elektrogeräte-Ablöse 600,00 €');
const OHNE_WORT = sache('sonstiges', 'Elektrogeräte', '600,00', 'Elektrogeräte 600,00 €');

describe('Der Riegel: eindeutige Woerter in der Zeile selbst (ADR 0257, Punkt 2)', () => {
  it('erkennt die Abloese in der Bezeichnung, auch als Teil eines Wortes und ohne Umlaut', () => {
    expect(istEinmalzahlung({ bezeichnung: 'Elektrogeräte-Ablöse', fundstelle: null })).toBe(true);
    expect(istEinmalzahlung({ bezeichnung: 'Kuechenabloese', fundstelle: null })).toBe(true);
    expect(istEinmalzahlung({ bezeichnung: 'Garagenkaution', fundstelle: null })).toBe(true);
    expect(istEinmalzahlung({ bezeichnung: 'Kaufpreis Einbauküche', fundstelle: null })).toBe(true);
  });

  it('liest die Fundstelle, wenn dort nur dieser eine Betrag steht', () => {
    expect(istEinmalzahlung({ bezeichnung: null, fundstelle: 'Abstandszahlung an Vormieter: 1.200,00 EUR' })).toBe(true);
  });

  it('liest sie nicht, wenn die Zeile zwei Posten traegt', () => {
    // Eine Tabellenzeile: das Wort gehoert zur Kaution, nicht zur Garage.
    expect(istEinmalzahlung({ bezeichnung: 'Nr. 4', fundstelle: 'Garage 50,00 | Kaution 1.500,00' })).toBe(false);
  });

  it('liest die Fundstelle nicht, wenn das Modell eine vermietete Sache erkannt hat', () => {
    // Eine Garagenmiete mit Nachsatz (Durchsicht vom 2026-10-02).
    expect(istEinmalzahlung({ art_code: 'garage', bezeichnung: null, fundstelle: 'Garage 50,00 EUR zzgl. Kaution' })).toBe(false);
    expect(istEinmalzahlung({ art_code: 'stellplatz', bezeichnung: null, fundstelle: 'Stellplatz 25,00 Euro (Kaution 3 Monatsmieten)' })).toBe(false);
    expect(istEinmalzahlung({ art_code: 'sonstiges', bezeichnung: null, fundstelle: 'Küchenablöse 800,00 €' })).toBe(true);
  });

  it('erkennt zerlegte Umlaute aus einer PDF-Textebene und den Plural', () => {
    expect(istEinmalzahlung({ bezeichnung: 'Ablo\u0308se', fundstelle: null })).toBe(true);
    expect(istEinmalzahlung({ bezeichnung: 'Mietrückstände', fundstelle: null })).toBe(true);
  });

  it('nimmt ein verneinendes Wort nicht als Treffer', () => {
    expect(istEinmalzahlung({ bezeichnung: 'Garage (provisionsfrei)', fundstelle: null })).toBe(false);
  });

  it('laesst Monatszeilen mit mehrdeutigen Woertern stehen', () => {
    expect(istEinmalzahlung({ bezeichnung: null, fundstelle: 'Einbauküche monatlich 25,00 €' })).toBe(false);
    expect(istEinmalzahlung({ bezeichnung: 'Kabelpauschale', fundstelle: null })).toBe(false);
    expect(istEinmalzahlung({ bezeichnung: 'Gartenanteil', fundstelle: null })).toBe(false);
    expect(istEinmalzahlung({ bezeichnung: null, fundstelle: 'in regelmäßigen Abständen, 30,00 €' })).toBe(false);
  });
});

describe('Die Gegenrechnung beim Lesen (ADR 0257)', () => {
  it('nimmt die Abloese aus der Summe und sagt es leise', () => {
    const g = pruefeMietvertrag(vertrag({ mietsachen: [ABLOESE] }));
    expect(g.befunde.find((b) => b.art === 'vertrag_gesamtmiete')).toBeUndefined();
    expect(g.befunde.find((b) => b.art === 'vertrag_einmalzahlung')).toMatchObject({
      feld: 'mietsache.1',
      gewicht: 'leicht',
      bezug: 'mietsache.1:60000',
      text: '„Elektrogeräte-Ablöse“ (600,00 Euro) ist eine einmalige Zahlung und zählt nicht zur Miete.',
    });
  });

  it('fragt an der Zeile, wenn die Summe genau ohne sie aufgeht, statt schwer an der Gesamtmiete', () => {
    const g = pruefeMietvertrag(vertrag({ mietsachen: [OHNE_WORT] }));
    expect(g.befunde.find((b) => b.art === 'vertrag_gesamtmiete')).toBeUndefined();
    expect(g.befunde.find((b) => b.art === 'vertrag_einmalzahlung_frage')).toEqual({
      feld: 'mietsache.1',
      gewicht: 'leicht',
      art: 'vertrag_einmalzahlung_frage',
      herkunft: 'nur_auffaellig',
      bezug: 'mietsache.1:60000',
      text: 'Ohne „Elektrogeräte“ (600,00 Euro) ergeben Kaltmiete (780,00 Euro) und Vorauszahlung '
        + 'Betriebskosten (160,00 Euro) genau die Gesamtmiete von 940,00 Euro. Gehört diese Zeile zur monatlichen Miete?',
    });
  });
});

describe('Die Summenprobe fragt nur, wenn genau eine Position in Frage kommt', () => {
  const grund = { kaltmieteCent: 78_000, vorauszahlungBetriebskostenCent: 16_000, vorauszahlungHeizkostenCent: null };

  it('bleibt schwer bei zwei Zeilen mit demselben Betrag', () => {
    const p = summenprobe({
      ...grund, gesamtmieteCent: 99_000,
      sachen: [{ schluessel: 'mietsache.1', name: 'Garage', cent: 5_000 }, { schluessel: 'mietsache.2', name: 'Keller', cent: 5_000 }],
    });
    expect(p.ohneZeile).toBeNull();
    expect(p.befunde.map((b) => [b.art, b.gewicht])).toEqual([['vertrag_gesamtmiete', 'schwer']]);
  });

  it('bleibt schwer, wenn eine Vorauszahlung denselben Betrag hat (der Fall vom 2026-09-29)', () => {
    const p = summenprobe({
      kaltmieteCent: 30_000, vorauszahlungBetriebskostenCent: 5_000, vorauszahlungHeizkostenCent: null,
      gesamtmieteCent: 35_000, sachen: [{ schluessel: 'sonstige_miete', name: 'sonstige Miete', cent: 5_000 }],
    });
    expect(p.befunde.map((b) => b.art)).toEqual(['vertrag_gesamtmiete']);
  });

  it('besteht wie bisher, wenn die Summe aufgeht', () => {
    expect(summenprobe({ ...grund, gesamtmieteCent: 94_000, sachen: [] })).toMatchObject({ geprueft: true, bestanden: true, befunde: [] });
  });
});

describe('Die Antworten des Vermieters entscheiden, ob eine Zeile zaehlt (ADR 0257, Punkt 5)', () => {
  const mit = (zeile: RohMietsache) => {
    const roh = vertrag({ mietsachen: [zeile] });
    return { roh, geprueft: pruefeMietvertrag(roh) };
  };

  it('nimmt eine Zeile ohne Antwort heraus, wenn die Summe ohne sie aufgeht (vorgeschlagen ist Nein)', () => {
    const { roh, geprueft } = mit(OHNE_WORT);
    const s = summeMitAntworten(geprueft, roh, {});
    expect([...s.ausgenommen]).toEqual(['mietsache.1']);
    expect(s.sonstigeMieteCent).toBeNull();
    expect(s.befunde.map((b) => b.art)).toEqual(['vertrag_einmalzahlung_frage']);
  });

  it('nimmt sie zurueck in die Miete, wenn er monatlich antwortet, und meldet dann nichts Schweres', () => {
    const { roh, geprueft } = mit(OHNE_WORT);
    const antworten: Hinweisantworten = {
      'vertrag_einmalzahlung_frage|mietsache.1:60000': { antwort: 'monatlich', am: '2026-10-02T12:00:00Z' },
    };
    const s = summeMitAntworten(geprueft, roh, antworten);
    expect(s.ausgenommen.size).toBe(0);
    expect(s.sonstigeMieteCent).toBe(60_000);
    expect(s.befunde.map((b) => [b.art, b.gewicht])).toEqual([['vertrag_einmalzahlung_frage', 'leicht']]);
  });

  it('nimmt auch eine Zeile mit Wort zurueck, ohne eine zweite Frage zu stellen', () => {
    const { roh, geprueft } = mit(ABLOESE);
    const antworten: Hinweisantworten = {
      'vertrag_einmalzahlung|mietsache.1:60000': { antwort: 'monatlich', am: '2026-10-02T12:00:00Z' },
    };
    const s = summeMitAntworten(geprueft, roh, antworten);
    expect(s.ausgenommen.size).toBe(0);
    expect(s.befunde.map((b) => b.art)).toEqual(['vertrag_einmalzahlung']);
  });

  it('gilt nicht mehr, wenn sich der Betrag der Zeile aendert', () => {
    // Beantwortet war die Zeile mit 600,00; neu gelesen steht 500,00 da, und
    // die Summe ginge auch ohne sie nicht auf. Die alte Antwort gilt nicht:
    // die Frage steht offen, und vorgeschlagen ist wieder Nein.
    const roh = vertrag({ mietsachen: [sache('sonstiges', 'Elektrogeräte', '500,00')], gesamtmiete: '940,00' });
    const s = summeMitAntworten(pruefeMietvertrag(roh), roh, {
      'vertrag_einmalzahlung_frage|mietsache.1:60000': { antwort: 'monatlich', am: '2026-10-02T12:00:00Z' },
    });
    expect(s.befunde.map((b) => b.bezug)).toEqual(['mietsache.1:50000']);
    expect([...s.ausgenommen]).toEqual(['mietsache.1']);
  });
});

describe('Der Vorschlag zeigt, was zaehlt (ADR 0257, Punkt 6)', () => {
  it('fuehrt die Abloese nicht unter den Sachen und nicht in der Summe', () => {
    const roh = vertrag({ mietsachen: [ABLOESE] });
    const v = baueVorschlag(pruefeMietvertrag(roh), roh as unknown as Record<string, unknown>, {});
    expect(v.mietsachen).toEqual([]);
    expect(v.felder.sonstige_miete_cent.wert).toBeNull();
    expect(v.befunde.map((b) => b.art)).toContain('vertrag_einmalzahlung');
    expect(v.befunde.map((b) => b.art)).not.toContain('vertrag_gesamtmiete');
  });

  it('wirkt auch auf eine Gegenrechnung, die vor ADR 0257 abgelegt wurde', () => {
    // So liegt der Vertrag vom 2026-10-02 da: die Abloese als Sache, der
    // schwere Befund abgelegt.
    const roh = vertrag({ mietsachen: [ABLOESE] });
    const alt = {
      ...pruefeMietvertrag(roh),
      sonstigeMieteCent: 60_000,
      befunde: [{ feld: 'gesamtmiete', gewicht: 'schwer' as const, art: 'vertrag_gesamtmiete' as const, text: '... 1540,00 Euro ...' }],
    };
    const v = baueVorschlag(alt, roh as unknown as Record<string, unknown>, {});
    expect(v.befunde.map((b) => b.art)).toEqual(['vertrag_einmalzahlung']);
    expect(v.felder.sonstige_miete_cent.wert).toBeNull();
  });

  it('nimmt eine Abloese auch bei einem Vertrag in Mark heraus, ohne Summenprobe', () => {
    const roh = vertrag({
      waehrung: 'DM', kaltmiete: '1.200,- DM', vorauszahlung_betriebskosten: '200,- DM', gesamtmiete: '1.400,- DM',
      mietsachen: [sache('sonstiges', 'Küchenablöse', '1.500,- DM')],
    });
    const v = baueVorschlag(pruefeMietvertrag(roh), roh as unknown as Record<string, unknown>, {});
    expect(v.mietsachen).toEqual([]);
    expect(v.befunde.filter((b) => b.art === 'vertrag_einmalzahlung')).toHaveLength(1);
    expect(v.befunde.map((b) => b.art)).not.toContain('vertrag_gesamtmiete');
  });

  it('nimmt eine Garage, die zur Summe gehoert, unveraendert mit', () => {
    const roh = vertrag({ mietsachen: [sache('garage', 'Nr. 4', '50,00')], gesamtmiete: '990,00' });
    const v = baueVorschlag(pruefeMietvertrag(roh), roh as unknown as Record<string, unknown>, {});
    expect(v.mietsachen.map((s) => s.betrag_cent)).toEqual([5_000]);
    expect(v.felder.sonstige_miete_cent.wert).toBe(5_000);
    expect(v.befunde.filter((b) => b.art?.startsWith('vertrag_einmalzahlung') || b.art === 'vertrag_gesamtmiete')).toEqual([]);
  });
});

describe('Antworten auf Hinweise (ADR 0256)', () => {
  it('kennt die zulaessigen Antworten je Art', () => {
    // Seit ADR 0389 eine Rolle statt der zwei fast gleichen Antworten.
    expect(antwortErlaubt('vertrag_anderer_vermieter', 'frueherer_eigentuemer')).toBe(true);
    expect(antwortErlaubt('vertrag_anderer_vermieter', 'frueherer_eigentuemer_wohnt')).toBe(false);
    expect(antwortErlaubt('vertrag_anderer_vermieter', 'monatlich')).toBe(false);
    expect(antwortErlaubt('vertrag_lage_vorhanden', 'andere_einheit')).toBe(true);
  });

  it('liest die Art aus dem Schluessel und nur aus einem vollstaendigen', () => {
    expect(artAusSchluessel('vertrag_mieter_laeuft_schon|mv-1')).toBe('vertrag_mieter_laeuft_schon');
    expect(artAusSchluessel('vertrag_mieter_laeuft_schon|')).toBeNull();
    expect(artAusSchluessel('vertrag_gesamtmiete|x')).toBeNull();
  });

  it('bildet keinen Schluessel ohne Bezug oder fuer einen Befund ohne Frage', () => {
    expect(schluesselZu({ art: 'vertrag_anderer_vermieter', bezug: undefined })).toBeNull();
    expect(schluesselZu({ art: 'vertrag_gesamtmiete', bezug: 'x' })).toBeNull();
    expect(schluesselZu({ art: 'vertrag_anderer_vermieter', bezug: 'erich vormann' })).toBe('vertrag_anderer_vermieter|erich vormann');
  });

  it('ueberliest in der Spalte, was keine Antwort ist', () => {
    expect(liesAntworten({ a: { antwort: 'x', am: 't' }, b: { antwort: 1 }, c: null })).toEqual({ a: { antwort: 'x', am: 't' } });
    expect(liesAntworten(null)).toEqual({});
    expect(liesAntworten([])).toEqual({});
  });

  it('haengt die Antwort an ihren Hinweis und laesst die uebrigen Befunde, wie sie sind', () => {
    const befunde = mitAntworten([
      { feld: 'vermieter', gewicht: 'leicht', art: 'vertrag_anderer_vermieter', bezug: 'erich vormann', text: '…' },
      { feld: 'kaution', gewicht: 'leicht', art: 'vertrag_kaution_hoch', text: '…' },
    ], { 'vertrag_anderer_vermieter|erich vormann': { antwort: 'frueherer_eigentuemer_wohnt', am: '2026-10-02T12:00:00Z' } });
    expect(befunde[0]).toMatchObject({
      schluessel: 'vertrag_anderer_vermieter|erich vormann',
      antwort: { antwort: 'frueherer_eigentuemer_wohnt' },
      antworten: ['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd'],
    });
    expect(befunde[1]).not.toHaveProperty('schluessel');
  });

  it('gibt eine offene Frage mit antwort null aus, damit die Oberflaeche sie von einer beantworteten unterscheidet', () => {
    const [b] = mitAntworten([{ feld: 'einheit', gewicht: 'leicht', art: 'vertrag_lage_vorhanden', bezug: 'e1', text: '…' }], {});
    expect(b.antwort).toBeNull();
  });
});
