// Die Kette vom Byte bis zum geprueften Vorschlag.
//
// Geprueft wird die Reihenfolge und nicht das Lesen: Sortierung, E-Rechnung
// und Gegenrechnung haben ihre eigenen Tests. Hier geht es um die eine Frage,
// die diese Datei entscheidet — **wann laeuft ein Modell und wann nicht**.
//
// Der Modellaufruf wird gezaehlt, statt gestellt zu werden. Ein Test, der die
// Zusicherung „das Modell wird hier nicht gefragt" nicht nachweisen kann, ist
// fuer diese Datei wertlos: genau diese Zusicherung ist ihr Zweck (ADR 0038)
// und kostet bei jedem Verstoss Geld und eine Uebermittlung an einen Dritten.
//
// Belege werden gebaut und nicht mitgeliefert, wie in sortierung.test.ts.

import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import {
  verarbeiteBeleg, geprueftesAus, kopflieferant, type Modellaufruf, ordneEin, leseMit, ordneNachBestaetigung,
  pruefeNach,
} from '@/lib/beleg/verarbeitung';
import type {
  RohBeleg, RohEigeneAbrechnung, RohMessdienst, RohMietvertrag, RohMietanpassung,
} from '@/lib/beleg/pruefung';
import { festeArtDesDokuments, urteilAus, type Artaufruf } from '@/lib/beleg/art';
import { istKostenbeleg } from '@/lib/server/belege';
import { unklaresDerArt } from '@/lib/lesezustand';
import type { Dokumentart } from '@/lib/beleg/feldverzeichnis';

/** Ein CII mit Summen und einer Position — genug fuer zeilenImXml. */
const CII_MIT_ZEILEN = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100">
  <rsm:ExchangedDocument>
    <ram:ID>2025-004711</ram:ID>
    <ram:IssueDateTime><udt:DateTimeString format="102"
      xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">20250314</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:SpecifiedTradeProduct><ram:Name>Hausreinigung</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeSettlement>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>100.00</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty><ram:Name>Musterdienst GmbH</ram:Name></ram:SellerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:TaxBasisTotalAmount>100.00</ram:TaxBasisTotalAmount>
        <ram:GrandTotalAmount>119.00</ram:GrandTotalAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

/** Dasselbe ohne Position: Summen ja, Zeilen nein — MINIMUM oder BASIC WL. */
const CII_OHNE_ZEILEN = CII_MIT_ZEILEN.replace(
  /<ram:IncludedSupplyChainTradeLineItem>[\s\S]*?<\/ram:IncludedSupplyChainTradeLineItem>/,
  '',
);

/** Ein PDF-Geruest mit gepacktem Anhang, wie in sortierung.test.ts. */
function zugferd(xml: string): Uint8Array {
  const inhalt = deflateSync(Buffer.from(xml, 'utf8'));
  return Buffer.concat([
    Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Filespec /F (factur-x.xml) >>\nendobj\n'
      + `2 0 obj\n<< /Length ${inhalt.length} /Filter /FlateDecode >>\nstream\n`),
    inhalt,
    Buffer.from('\nendstream\nendobj\n%%EOF\n'),
  ]);
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(32).fill(0)]);

const AUS_DEM_MODELL: RohBeleg = {
  dokumentart: 'rechnung',
  lieferant: 'Aus dem Bild',
  lieferant_fundstelle: 'Aus dem Bild',
  rechnungsnummer: 'B-1',
  rechnungsdatum: '2025-03-14',
  nettobetrag: '100,00',
  bruttobetrag: '119,00',
  ust_satz: '19',
  positionen: [{ bezeichnung: 'Hausreinigung', betrag: '100,00', fundstelle: 'Hausreinigung 100,00' }],
  anmerkung: null,
} as unknown as RohBeleg;

const VERTRAG_AUS_DEM_MODELL = {
  dokumentart: 'mietvertrag',
  vermieter: 'Aus dem Bild',
  vermieter_fundstelle: 'Aus dem Bild',
  mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel' }],
  objekt_strasse: 'Musterweg', objekt_hausnummer: '7',
  objekt_plz: '12345', objekt_ort: 'Musterstadt',
  einheit_lage: null, einheit_etage: null, zimmer: null,
  wohnflaeche_m2: '78,50', nutzungsart: null,
  mietbeginn: '2024-08-01', mietende: null,
  kaltmiete: '620,00',
  vorauszahlung_betriebskosten: '140,00', vorauszahlung_heizkosten: '90,00',
  gesamtmiete: '850,00', kaution: '1.860,00',
  mieter_iban: null, mieter_email: null, mieter_telefon: null,
  personenzahl_bei_einzug: null, anmerkung: null,
} as unknown as RohMietvertrag;

const ANPASSUNG_AUS_DEM_MODELL = {
  dokumentart: 'mietanpassung', anmerkung: null, anlass: 'mieterhoehung',
  vermieter: 'Aus dem Bild', vermieter_fundstelle: 'Aus dem Bild',
  mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel' }],
  objekt_strasse: 'Musterweg', objekt_hausnummer: '7', objekt_plz: '12345', objekt_ort: 'Musterstadt',
  einheit_lage: null,
  schreiben_datum: '2025-04-24', gilt_ab: '2025-07-01',
  kaltmiete_alt: '970,00', kaltmiete_neu: '1.160,00',
  vorauszahlung_betriebskosten_alt: '360,00', vorauszahlung_betriebskosten_neu: '360,00',
  vorauszahlung_heizkosten_alt: null, vorauszahlung_heizkosten_neu: null,
  gesamtmiete_alt: '1.330,00', gesamtmiete_neu: '1.520,00',
  zustimmung_erforderlich: true, zustimmung_datum: '2025-05-23',
} as unknown as RohMietanpassung;

const PAKET_AUS_DEM_MODELL = {
  dokumentart: 'messdienstabrechnung',
  anmerkung: null,
  lieferant: 'Aus dem Bild',
  lieferant_fundstelle: 'Aus dem Bild',
  liegenschaft: null,
  abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
  gesamtkosten: [{ kostenart_text: 'Heizung', betrag: '200,00', fundstelle: 'Heizung 200,00' }],
  einheitsbetraege: [
    { einheit_bezeichnung: 'Einheit 1', kostenart_text: 'Heizung', betrag: '100,00', anteil_text: null, fundstelle: 'Einheit 1 100,00' },
    { einheit_bezeichnung: 'Einheit 2', kostenart_text: 'Heizung', betrag: '100,00', anteil_text: null, fundstelle: 'Einheit 2 100,00' },
  ],
} as unknown as RohMessdienst;

/**
 * Was der Anbieter neben dem Fragebogen liefert: den Seitentext und die
 * Sicherheit je Wort. Ohne diese beiden gibt es nichts zu verankern, und der
 * Stub sah bis zum 2026-09-11 so aus, als gaebe es sie nie.
 */
const SEITENTEXT = 'Aus dem Bild\n\nErika Beispiel\nHeizung 200,00\nEinheit 1 100,00\nEinheit 2 100,00\nHausreinigung 100,00';

function stubAntwort(): unknown {
  const woerter: { text: string; confidence: number; startIndex: number }[] = [];
  const muster = /\s*\S+/g;
  let treffer: RegExpExecArray | null;
  while ((treffer = muster.exec(SEITENTEXT)) !== null) {
    woerter.push({ text: treffer[0], confidence: 0.97, startIndex: treffer.index });
  }
  return {
    quelle: 'stub',
    pages: [{ markdown: SEITENTEXT, confidenceScores: { wordConfidenceScores: woerter } }],
  };
}

/**
 * Zaehlt die Aufrufe mit und laesst sich auf Fehlschlag stellen.
 *
 * Seit ADR 0073 sind es zwei Durchgaenge, und der Stub muss beide bedienen:
 * auf `einordnung` antwortet er mit einer Dokumentart, danach mit dem Beleg.
 * `aufrufe` haelt beide fest, als "medientyp/fragebogen" — nur so ist im Test
 * zu sehen, dass wirklich zweimal und mit dem richtigen Bogen gefragt wurde.
 */
function stub(antwort: unknown = AUS_DEM_MODELL, art = 'rechnung') {
  const aufrufe: string[] = [];
  const modell: Modellaufruf = async (_daten, medientyp, fragebogen) => {
    aufrufe.push(`${medientyp}/${fragebogen}`);
    if (fragebogen === 'einordnung') {
      return { rohantwort: stubAntwort(), gelesen: { dokumentart: art, begruendung_fundstelle: null, anmerkung: null } };
    }
    return antwort === null ? null : { rohantwort: stubAntwort(), gelesen: antwort };
  };
  return { modell, aufrufe };
}

describe('Wann das Modell nicht gefragt wird', () => {
  it('nicht, wenn alles im XML steht', async () => {
    const { modell, aufrufe } = stub();
    const v = await verarbeiteBeleg(zugferd(CII_MIT_ZEILEN), 'rechnung.pdf', modell);
    expect(v.herkunft).toBe('xml');
    expect(aufrufe).toEqual([]);
    expect(v.rohantwort).toBeNull();
    expect(v.geprueft).not.toBeNull();
  });

  it('nicht, wenn die Datei abgelehnt ist', async () => {
    const { modell, aufrufe } = stub();
    const v = await verarbeiteBeleg(Buffer.from('nur Text, kein Beleg'), 'notiz.txt', modell);
    expect(v.herkunft).toBe('abgelehnt');
    expect(aufrufe).toEqual([]);
    expect(v.gelesen).toBeNull();
  });

  // Der Kern dieser Datei. Eine XRechnung ist reines XML; es gibt keine Seite,
  // die ein Modell ansehen koennte. Bis zum 2026-09-05 haette der Ordnerlauf
  // sie trotzdem geschickt.
  it('nicht bei einer XRechnung ohne Zeilen, denn es gibt kein Blatt', async () => {
    const { modell, aufrufe } = stub();
    const v = await verarbeiteBeleg(Buffer.from(CII_OHNE_ZEILEN, 'utf8'), 'xrechnung.xml', modell);
    expect(v.herkunft).toBe('ohne-bildquelle');
    expect(aufrufe).toEqual([]);
    // Was im XML stand, bleibt erhalten und ist exakt.
    expect(v.gelesen?.rechnungsnummer).toBe('2025-004711');
  });
});

describe('Was nicht auf dem Blatt steht, gilt nicht als gelesen (ADR 0363)', () => {
  it('verwirft beim Lesen einer Rechnung den Nettobetrag, der nicht im Text steht, und die Web-Adresse im Namen', async () => {
    const { modell } = stub({
      ...AUS_DEM_MODELL,
      lieferant: 'Aus dem Bild www.aus-dem-bild.de',
      nettobetrag: '84,03', nettobetrag_fundstelle: 'Netto 84,03',
    });
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell);
    expect(v.gelesen).toMatchObject({ lieferant: 'Aus dem Bild', nettobetrag: null, nettobetrag_fundstelle: null });
    expect(v.geprueft).toMatchObject({ lieferant: 'Aus dem Bild', nettobetragCent: null });
    expect(kopflieferant(v)).toBe('Aus dem Bild');
    // Was verworfen ist, wird auch nicht gesucht.
    expect(v.verankerung?.nettobetrag?.gesucht).toBe(false);
    // Die Rohantwort bleibt, wie der Anbieter sie geliefert hat.
    expect(v.rohantwort).toEqual(stubAntwort());
  });

  it('laesst einen Nettobetrag, der dasteht', async () => {
    const v = await verarbeiteBeleg(PNG, 'foto.png', stub().modell);
    expect(v.gelesen?.nettobetrag).toBe('100,00');
    expect(v.geprueft?.nettobetragCent).toBe(10_000);
  });
});

describe('Wann es gefragt wird', () => {
  it('bei einem Bild zweimal: erst die Art, dann das Blatt', async () => {
    const { modell, aufrufe } = stub();
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell);
    expect(v.herkunft).toBe('modell');
    expect(aufrufe).toEqual(['image/png/einordnung', 'image/png/rechnung']);
    expect(v.einordnung?.dokumentart).toBe('rechnung');
    expect(v.weiche?.schema).toBe('rechnung');
    expect(v.gelesen?.lieferant).toBe('Aus dem Bild');
    expect(v.rohantwort).toEqual(stubAntwort());
  });

  it('bei einem ZUGFeRD ohne Zeilen, und der Kopf bleibt der aus dem XML', async () => {
    const { modell, aufrufe } = stub();
    const v = await verarbeiteBeleg(zugferd(CII_OHNE_ZEILEN), 'rechnung.pdf', modell);
    expect(v.herkunft).toBe('xml-und-modell');
    // Nur ein Aufruf: dass eine E-Rechnung eine Rechnung ist, steht im
    // eingebetteten XML. Dafuer die Einordnung zu fragen waere Geld fuer eine
    // Auskunft, die schon vorliegt.
    expect(aufrufe).toEqual(['application/pdf/rechnung']);
    expect(v.einordnung).toBeNull();
    expect(v.weiche?.schema).toBe('rechnung');
    // verschmelze: Kopfdaten exakt aus dem XML, Zeilen aus dem Bild.
    expect(v.gelesen?.rechnungsnummer).toBe('2025-004711');
    expect(v.gelesen?.positionen).toHaveLength(1);
  });

  it('hoechstens einmal', async () => {
    const { modell, aufrufe } = stub();
    await verarbeiteBeleg(zugferd(CII_OHNE_ZEILEN), 'rechnung.pdf', modell);
    expect(aufrufe).toHaveLength(1);
  });
});

describe('Wenn der Aufruf scheitert', () => {
  it('bleibt der Sortierbefund erhalten', async () => {
    const { modell } = stub(null);
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell);
    expect(v.herkunft).toBe('modellfehler');
    expect(v.sortierung.weg).toBe('modell');
    expect(v.gelesen).toBeNull();
  });

  // Der Fall, der Geld wert ist: bei einem ZUGFeRD mit reduziertem Profil sind
  // Nummer, Datum und Summen bereits exakt bekannt. Ein gescheiterter Aufruf
  // darf sie nicht mitnehmen.
  it('bleibt beim ZUGFeRD der exakte Kopf aus dem XML erhalten', async () => {
    const { modell } = stub(null);
    const v = await verarbeiteBeleg(zugferd(CII_OHNE_ZEILEN), 'rechnung.pdf', modell);
    expect(v.herkunft).toBe('modellfehler');
    expect(v.gelesen?.rechnungsnummer).toBe('2025-004711');
    expect(v.geprueft).not.toBeNull();
  });
});

// Der zweite Durchgang aus ADR 0073. Was hier geprueft wird, ist die Folge:
// erst die Art, dann der Fragebogen dieser Art — und gar kein zweiter Aufruf,
// wo nichts zu holen ist.
describe('Zwei Durchgaenge, und wann der zweite ausfaellt', () => {
  it('liest einen Mietvertrag mit dem Vertragsbogen', async () => {
    const { modell, aufrufe } = stub(VERTRAG_AUS_DEM_MODELL, 'mietvertrag');
    const v = await verarbeiteBeleg(PNG, 'vertrag.png', modell);
    expect(aufrufe).toEqual(['image/png/einordnung', 'image/png/mietvertrag']);
    expect(v.mietvertrag).not.toBeNull();
    expect(v.geprueft).toBeNull();
  });

  it('liest eine Mietanpassung mit ihrem eigenen Bogen, nicht als Vertrag', async () => {
    // Der Fall aus ADR 0085: bis dahin wurde ein Erhoehungsschreiben als
    // Mietvertrag gelesen, mit der alten Miete als Kaltmiete.
    const { modell, aufrufe } = stub(ANPASSUNG_AUS_DEM_MODELL, 'mietanpassung');
    const v = await verarbeiteBeleg(PNG, 'erhoehung.png', modell);
    expect(aufrufe).toEqual(['image/png/einordnung', 'image/png/mietanpassung']);
    expect(v.mietanpassung?.kaltmieteNeuCent).toBe(116_000);
    expect(v.mietvertrag).toBeNull();
    expect(v.geprueft).toBeNull();
    expect(geprueftesAus(v)?.form).toBe('mietanpassung');
    expect(v.verankerung?.kaltmiete_neu.gesucht).toBe(true);
  });

  it('liest ein Messdienstpaket mit seinem eigenen Bogen', async () => {
    const { modell, aufrufe } = stub(PAKET_AUS_DEM_MODELL, 'messdienstabrechnung');
    const v = await verarbeiteBeleg(PNG, 'paket.png', modell);
    expect(aufrufe).toEqual(['image/png/einordnung', 'image/png/messdienstabrechnung']);
    expect(v.messdienst).not.toBeNull();
    expect(v.geprueft).toBeNull();
  });

  it('nennt fuer die Kopfzeile den Messdienst als Absender, Issue #586', async () => {
    // Bis zum 2026-10-02 nahm die Kopfzeile den Absender nur aus `gelesen`,
    // und ein Messdienstpaket hat keines: die Liste stand ohne Absender da.
    const { modell } = stub(PAKET_AUS_DEM_MODELL, 'messdienstabrechnung');
    const v = await verarbeiteBeleg(PNG, 'paket.png', modell);
    expect(v.gelesen).toBeNull();
    expect(kopflieferant(v)).toBe('Aus dem Bild');
  });

  it('fragt kein zweites Mal, wo nichts zu holen ist', async () => {
    // Ein Kontoauszug ist ein Sperrfach ohne Feldliste. Ein zweiter Aufruf
    // kostet Geld und braechte nichts.
    const { modell, aufrufe } = stub(AUS_DEM_MODELL, 'kontoauszug');
    const v = await verarbeiteBeleg(PNG, 'auszug.png', modell);
    expect(aufrufe).toEqual(['image/png/einordnung']);
    expect(v.herkunft).toBe('nur-eingeordnet');
    expect(v.gelesen).toBeNull();
  });

  it('sagt beim Sperrfach, dass daraus keine Kostenzeile entsteht', async () => {
    // Das Angebot steht hier stellvertretend fuer die Sperrfaecher OHNE eigenen
    // Fragebogen. Bis zum 2026-09-14 stand hier die eigene Abrechnung; seit
    // ADR 0098 wird die gelesen, und der Satz kommt bei ihr aus
    // pruefeVollstaendigkeit statt aus der Weiche. Wortgleich bleibt er.
    const { modell } = stub(AUS_DEM_MODELL, 'angebot');
    const v = await verarbeiteBeleg(PNG, 'angebot.png', modell);
    expect(v.weiche?.befunde[0].text).toContain('keine Kostenzeile');
  });

  it('liest die eigene Abrechnung mit ihrem eigenen Fragebogen', async () => {
    // ADR 0098: das Sperrfach wird gelesen und nie gebucht. Zwei Aufrufe, und
    // der zweite fragt den richtigen Bogen.
    const { modell, aufrufe } = stub(AUS_DEM_MODELL, 'eigene_abrechnung');
    const v = await verarbeiteBeleg(PNG, 'abrechnung.png', modell);
    expect(aufrufe).toEqual(['image/png/einordnung', 'image/png/eigene_abrechnung']);
    expect(v.eigeneAbrechnung).not.toBeNull();
    expect(v.eigeneAbrechnung?.form).toBe('eigene_abrechnung');
    // Und die anderen vier Formen bleiben leer: hoechstens eine ist gesetzt.
    expect(v.geprueft).toBeNull();
    expect(v.messdienst).toBeNull();
    expect(v.mietvertrag).toBeNull();
    expect(v.mietanpassung).toBeNull();
  });

  it('meldet den Widerspruch zur Uploadstufe', async () => {
    const { modell } = stub(AUS_DEM_MODELL, 'rechnung');
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell, 'mietvertrag');
    expect(v.weiche?.widerspruch).toBe(true);
    expect(v.weiche?.befunde[0].text).toContain('falschen Stufe');
    // Gelesen wird trotzdem nach dem Blatt, nicht nach der Stufe.
    expect(v.weiche?.schema).toBe('rechnung');
  });

  it('meldet nichts, wenn Stufe und Blatt sich einig sind', async () => {
    const { modell } = stub(AUS_DEM_MODELL, 'rechnung');
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell, 'rechnung');
    expect(v.weiche?.widerspruch).toBe(false);
    expect(v.weiche?.befunde).toEqual([]);
  });

  it('haelt an, wenn die Einordnung scheitert', async () => {
    const aufrufe: string[] = [];
    const modell: Modellaufruf = async (_d, _m, fragebogen) => {
      aufrufe.push(fragebogen);
      return null;
    };
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell);
    expect(aufrufe).toEqual(['einordnung']);
    expect(v.herkunft).toBe('modellfehler');
    expect(v.weiche).toBeNull();
  });
});

// Die Verankerung nach ADR 0083. Geprueft wird nicht, wie sie sucht — das tut
// verankerung.test.ts —, sondern **dass sie laeuft**, und zwar bei jedem
// Fragebogen und bei keinem Weg ohne Blatt.
describe('Die Sicherheit je Feld', () => {
  it('entsteht bei einer Rechnung aus dem Bild', async () => {
    const { modell } = stub();
    const v = await verarbeiteBeleg(PNG, 'foto.png', modell);
    expect(v.verankerung?.lieferant.gefunden).toBe(true);
    expect(v.verankerung?.['position.1.betrag'].gefunden).toBe(true);
  });

  it('entsteht auch bei einem Mietvertrag', async () => {
    const { modell } = stub(VERTRAG_AUS_DEM_MODELL, 'mietvertrag');
    const v = await verarbeiteBeleg(PNG, 'vertrag.png', modell);
    expect(v.verankerung?.vermieter.gefunden).toBe(true);
    expect(v.verankerung?.['mieter.1'].gefunden).toBe(true);
  });

  it('entsteht auch bei einem Messdienstpaket', async () => {
    const { modell } = stub(PAKET_AUS_DEM_MODELL, 'messdienstabrechnung');
    const v = await verarbeiteBeleg(PNG, 'paket.png', modell);
    expect(v.verankerung?.lieferant.gefunden).toBe(true);
    expect(v.verankerung?.['einheitsbetrag.2'].gefunden).toBe(true);
  });

  it('bleibt leer, wo kein Blatt gelesen wurde', async () => {
    // Vier Wege ohne zweiten Durchgang. Keiner hat eine Seite, auf der ein
    // Wort stuende — eine Verankerung dort waere eine Behauptung ueber etwas,
    // das nie angesehen wurde.
    const wege: [Uint8Array, string, ReturnType<typeof stub>][] = [
      [zugferd(CII_MIT_ZEILEN), 'rechnung.pdf', stub()],
      [Buffer.from('nur Text'), 'notiz.txt', stub()],
      [Buffer.from(CII_OHNE_ZEILEN, 'utf8'), 'xrechnung.xml', stub()],
      [PNG, 'auszug.png', stub(AUS_DEM_MODELL, 'kontoauszug')],
      [PNG, 'foto.png', stub(null)],
    ];
    for (const [daten, name, s] of wege) {
      const v = await verarbeiteBeleg(daten, name, s.modell);
      expect(v.verankerung, `${name} (${v.herkunft})`).toBeNull();
    }
  });

  it('verankert beim ZUGFeRD das Bild und nicht das XML', async () => {
    // Der Kopf kommt hier aus dem XML und ist exakt; er stand nie auf einer
    // Seite mit Woertern. Verankert wird deshalb, was das Modell gelesen hat.
    const { modell } = stub();
    const v = await verarbeiteBeleg(zugferd(CII_OHNE_ZEILEN), 'rechnung.pdf', modell);
    expect(v.herkunft).toBe('xml-und-modell');
    expect(v.gelesen?.rechnungsnummer).toBe('2025-004711');
    // Die Nummer aus dem XML steht nicht im Seitentext des Stubs.
    expect(v.verankerung?.rechnungsnummer.gefunden).toBe(false);
    expect(v.verankerung?.lieferant.gefunden).toBe(true);
  });
});

// Welche der drei Formen vorliegt, sagt ihr Feld `form`. Ohne das muesste die
// Ablage an den vorhandenen Feldern raten, und ein Mietvertrag stuende bis
// zum 2026-09-11 ueberhaupt nicht in ihr. Siehe ADR 0083.
describe('Das geprueffte Ergebnis, gleich welcher Form', () => {
  it('gibt bei einer Rechnung die Rechnung', async () => {
    const { modell } = stub();
    const g = geprueftesAus(await verarbeiteBeleg(PNG, 'foto.png', modell));
    expect(g?.form).toBe('rechnung');
  });

  it('gibt bei einem Mietvertrag den Vertrag', async () => {
    const { modell } = stub(VERTRAG_AUS_DEM_MODELL, 'mietvertrag');
    const g = geprueftesAus(await verarbeiteBeleg(PNG, 'vertrag.png', modell));
    expect(g?.form).toBe('mietvertrag');
    expect(g?.konfidenz).toBeGreaterThan(0);
  });

  it('gibt bei einem Messdienstpaket das Paket', async () => {
    const { modell } = stub(PAKET_AUS_DEM_MODELL, 'messdienstabrechnung');
    const g = geprueftesAus(await verarbeiteBeleg(PNG, 'paket.png', modell));
    expect(g?.form).toBe('messdienstabrechnung');
  });

  it('gibt nichts, wo nichts geprueft wurde', async () => {
    const { modell } = stub(AUS_DEM_MODELL, 'kontoauszug');
    expect(geprueftesAus(await verarbeiteBeleg(PNG, 'auszug.png', modell))).toBeNull();
  });

  it('setzt immer hoechstens eine der vier Formen', async () => {
    const { modell } = stub(VERTRAG_AUS_DEM_MODELL, 'mietvertrag');
    const v = await verarbeiteBeleg(PNG, 'vertrag.png', modell);
    const gesetzt = [v.geprueft, v.messdienst, v.mietvertrag, v.mietanpassung].filter((x) => x !== null);
    expect(gesetzt).toHaveLength(1);
  });
});

// --- Die beiden Schritte einzeln --------------------------------------------
//
// Seit ADR 0088 ist `verarbeiteBeleg` die Hintereinanderschaltung von
// `ordneEin` und `leseMit`. Der Server ruft sie einzeln, weil zwischen beiden
// zu entscheiden ist, ob das Blatt an ein laufendes Dokument gehoert. Diese
// Tests halten fest, dass die Teile dasselbe tun wie das Ganze — und dass der
// Text aus dem ersten Durchgang jetzt herauskommt, statt weggeworfen zu werden.

describe('Der erste Durchgang fuer sich', () => {
  it('gibt den Seitentext heraus und nennt den naechsten Fragebogen', () => {
    // Bis zum 2026-09-11 war diese Rohantwort weg, und mit ihr der einzige
    // Text, an dem ein Blatt einem Dokument zuzuordnen ist.
    const { modell, aufrufe } = stub();
    return ordneEin(PNG, 'beleg.png', modell).then((v) => {
      expect(aufrufe).toEqual(['image/png/einordnung']);
      expect(v.bogen).toBe('rechnung');
      expect(v.fertig).toBeNull();
      expect(v.seitentexte).toHaveLength(1);
      expect(v.seitentexte[0]).toBe(SEITENTEXT);
      expect(v.einordnung?.dokumentart).toBe('rechnung');
    });
  });

  it('haelt den Text auch fest, wenn das Blatt dabei belassen wird', () => {
    // `sonstiges` bekommt keinen zweiten Fragebogen — es ist das Eingestaendnis,
    // keine Art gefunden zu haben. Das Blatt kann trotzdem die zweite Seite
    // eines Dokuments sein, und dann braucht der Server genau diesen Text.
    // (Ein `informationsblatt` waere hier der falsche Fall: es wird sehr wohl
    // gelesen, naemlich mit dem Rechnungsschema.)
    const { modell, aufrufe } = stub(AUS_DEM_MODELL, 'sonstiges');
    return ordneEin(PNG, 'blatt.png', modell).then((v) => {
      expect(aufrufe).toEqual(['image/png/einordnung']);
      expect(v.bogen).toBeNull();
      expect(v.fertig?.herkunft).toBe('nur-eingeordnet');
      expect(v.seitentexte[0]).toBe(SEITENTEXT);
    });
  });

  it('kommt bei einer E-Rechnung ohne ersten Durchgang aus', () => {
    const { modell, aufrufe } = stub();
    return ordneEin(zugferd(CII_OHNE_ZEILEN), 'rechnung.pdf', modell).then((v) => {
      expect(aufrufe).toEqual([]);
      expect(v.bogen).toBe('rechnung');
      expect(v.seitentexte).toEqual([]);
    });
  });

  it('ist bei einer abgelehnten Datei sofort fertig', () => {
    const { modell, aufrufe } = stub();
    return ordneEin(new Uint8Array([1, 2, 3]), 'unbekannt.xyz', modell).then((v) => {
      expect(aufrufe).toEqual([]);
      expect(v.fertig?.herkunft).toBe('abgelehnt');
      expect(v.bogen).toBeNull();
    });
  });
});

describe('Der zweite Durchgang mit einem anderen Fragebogen', () => {
  it('liest ein dabei belassenes Blatt doch noch, wenn der Kopf es verlangt', () => {
    // Das ist der Kern von ADR 0088: Seite 2 eines Erhoehungsschreibens traegt
    // fuer sich nichts, was sie als Anpassung ausweist. Mit dem Fragebogen des
    // Kopfes gelesen, gibt sie das Datum der Zustimmung her.
    const { modell, aufrufe } = stub(ANPASSUNG_AUS_DEM_MODELL, 'informationsblatt');
    return ordneEin(PNG, 'seite2.png', modell)
      .then((v) => leseMit(v, 'mietanpassung', modell))
      .then((ergebnis) => {
        expect(aufrufe).toEqual(['image/png/einordnung', 'image/png/mietanpassung']);
        expect(ergebnis.mietanpassung?.zustimmungDatum).toBe('2025-05-23');
        expect(ergebnis.herkunft).toBe('modell');
      });
  });

  it('behaelt die Befunde der Weiche aus dem ersten Durchgang', () => {
    // Die Stufe sagt Mietvertrag, das Blatt ist eine Rechnung. Der Widerspruch
    // gehoert zum Blatt und nicht zum Fragebogen, mit dem es gelesen wurde.
    const { modell } = stub();
    return ordneEin(PNG, 'beleg.png', modell, 'mietvertrag')
      .then((v) => leseMit(v, 'rechnung', modell))
      .then((ergebnis) => {
        expect(ergebnis.weiche?.widerspruch).toBe(true);
        expect(ergebnis.weiche?.befunde.some((b) => b.feld === 'dokumentart')).toBe(true);
      });
  });

  it('gibt das Fertige zurueck, wenn die Datei gar nicht ans Modell geht', () => {
    const { modell, aufrufe } = stub();
    return ordneEin(new Uint8Array([1, 2, 3]), 'unbekannt.xyz', modell)
      .then((v) => leseMit(v, 'rechnung', modell))
      .then((ergebnis) => {
        expect(ergebnis.herkunft).toBe('abgelehnt');
        expect(aufrufe).toEqual([]);
      });
  });
});

describe('Nach einer bestaetigten Art: nur der zweite Durchgang (ADR 0234)', () => {
  it('ordnet nicht ein und liest einmal mit dem Fragebogen der bestaetigten Art', async () => {
    const { modell, aufrufe } = stub(VERTRAG_AUS_DEM_MODELL, 'sonstiges');
    const vorlauf = ordneNachBestaetigung(PNG, 'foto.png', 'mietvertrag', 'mietvertrag');
    expect(aufrufe).toEqual([]);
    expect(vorlauf.bogen).toBe('mietvertrag');
    expect(vorlauf.seitentexte).toEqual([]);
    const v = await leseMit(vorlauf, 'mietvertrag', modell);
    expect(aufrufe).toEqual(['image/png/mietvertrag']);
    expect(geprueftesAus(v)?.form).toBe('mietvertrag');
  });

  it('hat ohne Fragebogen nichts zu lesen', () => {
    const vorlauf = ordneNachBestaetigung(PNG, 'foto.png', 'sonstiges', null);
    expect(vorlauf.bogen).toBeNull();
    expect(vorlauf.fertig?.herkunft).toBe('nur-eingeordnet');
  });

  it('liest eine XRechnung ohne Blatt auch dann nicht, wenn ein anderer Fragebogen bestaetigt ist', async () => {
    const { modell, aufrufe } = stub(VERTRAG_AUS_DEM_MODELL);
    const vorlauf = ordneNachBestaetigung(Buffer.from(CII_OHNE_ZEILEN, 'utf8'), 'x.xml', 'mietvertrag', null);
    const v = await leseMit(vorlauf, 'mietvertrag', modell);
    expect(aufrufe).toEqual([]);
    expect(v.herkunft).toBe('ohne-bildquelle');
  });
});

// --- ADR 0321: die Art bestimmt das Textmodell --------------------------------
//
// Der Aufruf an das Textmodell wird gefaelscht wie der Modellaufruf: er
// antwortet, was der Fall vorgibt, und zaehlt mit. Gedeutet wird die Antwort in
// lib/beleg/art.ts, und genau das soll hier mitlaufen.

/** Eine Antwort des Textmodells, wie sie als Zeichenkette zurueckkommt. */
function textmodellAntwort(ueber: Record<string, unknown> = {}): string {
  return JSON.stringify({
    absender_rolle: 'vermieter', empfaenger_rolle: 'mieter', kostenaufstellung: true, aenderung_ab_stichtag: false,
    objekt_anschrift: {
      strasse: 'Musterweg', hausnummer: '7', plz: '12345', ort: 'Musterstadt', fundstelle: 'Objekt: Musterweg 7',
    },
    begruendung: 'Nachgebaut.', dokumentart: 'eigene_abrechnung', ...ueber,
  });
}

function textmodell(antwort: unknown) {
  const gefragt: string[][] = [];
  const aufruf: Artaufruf = async (seitentexte) => {
    gefragt.push(seitentexte);
    if (antwort instanceof Error) throw antwort;
    return antwort;
  };
  return { aufruf, gefragt };
}

/** Eine eigene Abrechnung aus dem Fragebogen, mit dem Feld `dokumentart` wie in #783. */
const EIGENE_AUS_DEM_MODELL = {
  dokumentart: 'messdienstabrechnung', anmerkung: null,
  absender: 'Aus dem Bild', absender_fundstelle: 'Aus dem Bild',
  objekt_strasse: 'Musterweg', objekt_hausnummer: '7', objekt_plz: '12345', objekt_ort: 'Musterstadt',
  einheit_bezeichnung: 'EG', abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
  erstellt_am: '2025-05-01', gesamtflaeche: '200,00', bezugsgroesse_einheit: '50,00',
  vorauszahlung: '100,00', saldo: '100,00', gesamtkosten: '800,00',
  kostenarten: [{
    kostenart_text: 'Heizung', gesamtbetrag: '800,00', schluessel_text: 'Wohnfläche', grundanteil_prozent: null,
    bezugsgroesse_gesamt: '200,00', bezugsgroesse_einheit: '50,00', betrag_einheit: '200,00',
    fundstelle: 'Heizung 200,00',
  }],
} as unknown as RohEigeneAbrechnung;

describe('Die Art bestimmt das Textmodell (ADR 0321)', () => {
  it('stellt die Weiche nach dem Textmodell und laesst die Einordnung daneben stehen', async () => {
    // Der Fall aus #785: beide Durchgaenge sagten eigene_abrechnung, das
    // Textmodell sah keine Kostenaufstellung und eine Aenderung ab Stichtag.
    const { modell } = stub(ANPASSUNG_AUS_DEM_MODELL, 'eigene_abrechnung');
    const t = textmodell(textmodellAntwort({ kostenaufstellung: false, aenderung_ab_stichtag: true }));
    const v = await ordneEin(PNG, 'schreiben.png', modell, null, t.aufruf);
    expect(t.gefragt).toEqual([[SEITENTEXT]]);
    expect(v.bogen).toBe('mietanpassung');
    expect(v.einordnung?.dokumentart).toBe('eigene_abrechnung');
    expect(v.einordnung?.textmodell).toMatchObject({
      art: 'mietanpassung', dokumentart: 'eigene_abrechnung', regel: true,
      absender_rolle: 'vermieter', empfaenger_rolle: 'mieter', kostenaufstellung: false, aenderung_ab_stichtag: true,
      objekt_anschrift: { strasse: 'Musterweg', hausnummer: '7', plz: '12345', ort: 'Musterstadt' },
    });
  });

  it('gibt das Urteil bis an die Lesung weiter', async () => {
    const { modell } = stub(ANPASSUNG_AUS_DEM_MODELL, 'eigene_abrechnung');
    const t = textmodell(textmodellAntwort({ kostenaufstellung: false, aenderung_ab_stichtag: true }));
    const v = await verarbeiteBeleg(PNG, 'schreiben.png', modell, null, t.aufruf);
    expect(v.mietanpassung).not.toBeNull();
    expect(v.weiche?.art).toBe('mietanpassung');
    expect(v.einordnung?.textmodell?.art).toBe('mietanpassung');
  });

  it('faellt auf die Einordnung zurueck, wenn das Textmodell ausfaellt', async () => {
    const { modell } = stub(AUS_DEM_MODELL, 'rechnung');
    const t = textmodell(null);
    const v = await ordneEin(PNG, 'beleg.png', modell, null, t.aufruf);
    expect(t.gefragt).toHaveLength(1);
    expect(v.bogen).toBe('rechnung');
    expect(v.einordnung?.textmodell).toBeNull();
    expect(v.einordnung?.textmodell_grund).toBe('Keine Antwort des Textmodells.');
  });

  it('faellt auch zurueck, wenn die Antwort nicht zu nehmen ist oder der Aufruf wirft', async () => {
    for (const antwort of ['kein JSON', textmodellAntwort({ dokumentart: 'kein_dokument' }), new Error('weg')]) {
      const { modell } = stub(AUS_DEM_MODELL, 'rechnung');
      const v = await ordneEin(PNG, 'beleg.png', modell, null, textmodell(antwort).aufruf);
      expect(v.bogen).toBe('rechnung');
      expect(v.einordnung?.textmodell).toBeNull();
    }
  });

  it('fragt das Textmodell nicht ohne Text, und ohne Aufruf bleibt alles wie vorher', async () => {
    const ohneText: Modellaufruf = async () => ({
      rohantwort: { pages: [] }, gelesen: { dokumentart: 'rechnung', begruendung_fundstelle: null, anmerkung: null },
    });
    const t = textmodell(textmodellAntwort());
    const v = await ordneEin(PNG, 'leer.png', ohneText, null, t.aufruf);
    expect(t.gefragt).toEqual([]);
    expect(v.einordnung).not.toHaveProperty('textmodell');

    const { modell } = stub();
    const ohneAufruf = await ordneEin(PNG, 'beleg.png', modell);
    expect(ohneAufruf.einordnung).not.toHaveProperty('textmodell');
  });

  it('behaelt bei der eigenen Abrechnung aus #783 die gelesenen Werte (Punkt 3)', async () => {
    const { modell } = stub(EIGENE_AUS_DEM_MODELL, 'eigene_abrechnung');
    const vorlauf = await ordneEin(PNG, 'abrechnung.png', modell, 'betriebskostenabrechnung',
      textmodell(textmodellAntwort()).aufruf);
    const v = await leseMit(vorlauf, 'eigene_abrechnung', modell);
    expect(v.eigeneAbrechnung?.istEigeneAbrechnung).toBe(true);
    expect(v.eigeneAbrechnung?.kostenarten).toHaveLength(1);
    expect(v.eigeneAbrechnung?.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab' && b.gewicht === 'leicht'))
      .toBe(true);
  });

  it('sperrt dieselbe Lesung im Rueckfall wie bisher', async () => {
    const { modell } = stub(EIGENE_AUS_DEM_MODELL, 'eigene_abrechnung');
    const vorlauf = await ordneEin(PNG, 'abrechnung.png', modell, 'betriebskostenabrechnung', textmodell(null).aufruf);
    const v = await leseMit(vorlauf, 'eigene_abrechnung', modell);
    expect(v.eigeneAbrechnung?.istEigeneAbrechnung).toBe(false);
    expect(v.eigeneAbrechnung?.kostenarten).toEqual([]);
  });

  it('sperrt eine eigene Abrechnung, deren Absender laut Textmodell ein Messdienst ist', async () => {
    const { modell } = stub({ ...EIGENE_AUS_DEM_MODELL, dokumentart: 'eigene_abrechnung' }, 'eigene_abrechnung');
    const vorlauf = await ordneEin(PNG, 'abrechnung.png', modell, null,
      textmodell(textmodellAntwort({ absender_rolle: 'messdienst' })).aufruf);
    const v = await leseMit(vorlauf, 'eigene_abrechnung', modell);
    expect(v.eigeneAbrechnung?.istEigeneAbrechnung).toBe(false);
    expect(v.eigeneAbrechnung?.befunde[0].text).toContain('Rechnungen');
  });

  it('nimmt beim Fragebogen der Rechnung die Art des Textmodells fuer `dokumentart` (Punkt 5 der Umsetzung)', async () => {
    // Bis zum 2026-10-07 ueberschrieb das Feld des Rechnungsfragebogens die
    // Art. Der Wert des Fragebogens bleibt in der Rohantwort.
    const { modell } = stub(AUS_DEM_MODELL, 'rechnung');
    const vorlauf = await ordneEin(PNG, 'beleg.png', modell, null, textmodell(textmodellAntwort({
      dokumentart: 'hausgeldabrechnung', absender_rolle: 'verwalter_der_weg', empfaenger_rolle: 'wohnungseigentuemer',
    })).aufruf);
    expect(vorlauf.bogen).toBe('rechnung');
    const v = await leseMit(vorlauf, 'rechnung', modell);
    expect(v.gelesen?.dokumentart).toBe('hausgeldabrechnung');
    expect(v.geprueft?.dokumentart).toBe('hausgeldabrechnung');
    expect(v.geprueft?.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(true);
  });

  it('laesst ohne feste Art das Feld des Rechnungsfragebogens gelten, wie bisher', async () => {
    const { modell } = stub(AUS_DEM_MODELL, 'hausgeldabrechnung');
    const v = await leseMit(await ordneEin(PNG, 'beleg.png', modell), 'rechnung', modell);
    expect(v.gelesen?.dokumentart).toBe('rechnung');
    expect(v.geprueft?.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(false);
  });

  it('gilt nicht fuer ein Blatt, das mit dem Fragebogen eines anderen Dokuments liest', async () => {
    // Seite 2 eines Erhoehungsschreibens, vom Textmodell als
    // Informationsblatt gelesen, mit dem Fragebogen des Kopfes gelesen.
    const { modell } = stub({ ...ANPASSUNG_AUS_DEM_MODELL, dokumentart: 'sonstiges' }, 'informationsblatt');
    const vorlauf = await ordneEin(PNG, 'seite2.png', modell, null,
      textmodell(textmodellAntwort({ dokumentart: 'informationsblatt', kostenaufstellung: false })).aufruf);
    const v = await leseMit(vorlauf, 'mietanpassung', modell);
    expect(v.mietanpassung?.istMietanpassung).toBe(false);
    expect(v.mietanpassung?.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(false);
  });

  it('sieht eine bestaetigte Art als fest an', async () => {
    const { modell } = stub(EIGENE_AUS_DEM_MODELL, 'sonstiges');
    const vorlauf = ordneNachBestaetigung(PNG, 'abrechnung.png', 'eigene_abrechnung', null);
    const v = await leseMit(vorlauf, 'eigene_abrechnung', modell);
    expect(v.eigeneAbrechnung?.istEigeneAbrechnung).toBe(true);
    expect(v.eigeneAbrechnung?.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(true);
  });
});

/* Die Gegenprobe der Kosten (Durchsicht vom 2026-10-07): die feste Art ersetzt
   das Feld des Rechnungsfragebogens nur, wenn beide Kosten tragen oder beide
   nicht. */
describe('Feste Art und Fragebogen ueber Kreuz (ADR 0321, Gegenprobe der Kosten)', () => {
  const sperrfachAusDemBild = {
    ...AUS_DEM_MODELL, dokumentart: 'eigene_abrechnung', bruttobetrag: '1.200,00', nettobetrag: null, ust_satz: null,
  } as unknown as RohBeleg;

  it('laesst bei Textmodell rechnung und Fragebogen eigene_abrechnung den Fragebogen stehen, ohne Betrag', async () => {
    const { modell } = stub(sperrfachAusDemBild, 'rechnung');
    const vorlauf = await ordneEin(PNG, 'beleg.png', modell, null, textmodell(textmodellAntwort({
      dokumentart: 'rechnung', absender_rolle: 'versorger_oder_dienstleister', empfaenger_rolle: 'vermieter',
    })).aufruf);
    expect(vorlauf.bogen).toBe('rechnung');
    const v = await leseMit(vorlauf, 'rechnung', modell);
    expect(v.gelesen?.dokumentart).toBe('eigene_abrechnung');
    expect(v.geprueft?.dokumentart).toBe('eigene_abrechnung');
    expect(v.geprueft?.bruttobetragCent).toBeNull();
    const hinweis = v.geprueft?.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab') ?? [];
    expect(hinweis.map((b) => b.gewicht)).toEqual(['schwer']);
    expect(v.geprueft?.konfidenz).toBeLessThan(0.5);
    // Die Art, die beleg.dokumentart bekommt, ist die des Fragebogens; aus ihr
    // entsteht keine Kostenzeile.
    expect(istKostenbeleg(v.gelesen?.dokumentart as Dokumentart, null)).toBe(false);
    expect(istKostenbeleg(v.gelesen?.dokumentart as Dokumentart, 'rechnung')).toBe(false);
  });

  it('laesst auch die Gegenrichtung stehen, mit schwerem Befund', async () => {
    // Textmodell: Begleitschreiben ohne Geld; Fragebogen: eine Rechnung.
    const { modell } = stub(AUS_DEM_MODELL, 'rechnung');
    const vorlauf = await ordneEin(PNG, 'beleg.png', modell, null,
      textmodell(textmodellAntwort({ dokumentart: 'informationsblatt', kostenaufstellung: false })).aufruf);
    const v = await leseMit(vorlauf, 'rechnung', modell);
    expect(v.gelesen?.dokumentart).toBe('rechnung');
    expect(v.geprueft?.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab').map((b) => b.gewicht))
      .toEqual(['schwer']);
  });

  it('nimmt die feste Art, wenn beide keine Kosten tragen, mit leichtem Befund', async () => {
    const { modell } = stub({ ...AUS_DEM_MODELL, dokumentart: 'eigene_abrechnung' }, 'informationsblatt');
    const vorlauf = await ordneEin(PNG, 'beleg.png', modell, null,
      textmodell(textmodellAntwort({ dokumentart: 'informationsblatt', kostenaufstellung: false })).aufruf);
    const v = await leseMit(vorlauf, 'rechnung', modell);
    expect(v.gelesen?.dokumentart).toBe('informationsblatt');
    expect(v.geprueft?.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab').map((b) => b.gewicht))
      .toEqual(['leicht']);
  });

  it('prueft die vereinigte Lesung nach derselben Regel', () => {
    const g = pruefeNach('rechnung', sperrfachAusDemBild as unknown as Record<string, unknown>,
      { art: 'rechnung', absenderRolle: 'versorger_oder_dienstleister' });
    expect(g.form === 'rechnung' && g.dokumentart).toBe('eigene_abrechnung');
    expect(g.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab' && b.gewicht === 'schwer')).toBe(true);
  });
});

/* Fest heisst bestaetigt oder geurteilt (Durchsicht vom 2026-10-07). Das
   Nachlesen nach dem Zusammenfuegen (lib/server/zusammenfuegen.ts `liesNeu`)
   und die vereinigte Lesung (`bildeKopfNeu`) nehmen die Art des Dokuments nur
   mit einem Urteil des Textmodells zu ihr als fest. Hier derselbe Weg ohne
   Datenbank: `festeArtDesDokuments`, `ordneNachBestaetigung`, `leseMit`,
   `pruefeNach`. */
describe('Nachlesen einer eigenen Abrechnung mit der Art des Dokuments', () => {
  const ohneUrteil = [{ dokumentart: 'eigene_abrechnung', begruendung_fundstelle: null, anmerkung: null }];
  const mitUrteil = [{
    ...ohneUrteil[0],
    textmodell: urteilAus({
      dokumentart: 'eigene_abrechnung', absender_rolle: 'vermieter', empfaenger_rolle: 'mieter',
      kostenaufstellung: true, aenderung_ab_stichtag: false, objekt_anschrift: null, begruendung: '',
    }),
  }];

  it('sperrt ohne Urteil, wenn der Fragebogen messdienstabrechnung sagt, wie bisher', async () => {
    const feste = festeArtDesDokuments('eigene_abrechnung', ohneUrteil);
    expect(feste).toBeNull();
    const { modell } = stub(EIGENE_AUS_DEM_MODELL, 'sonstiges');
    const v = await leseMit(ordneNachBestaetigung(PNG, 'seite.png', 'eigene_abrechnung', null, feste), 'eigene_abrechnung', modell);
    expect(v.eigeneAbrechnung?.istEigeneAbrechnung).toBe(false);
    expect(v.eigeneAbrechnung?.kostenarten).toEqual([]);
    expect(v.eigeneAbrechnung?.befunde[0].text).toContain('Art des Dokuments');
    expect(v.eigeneAbrechnung?.befunde[0].text).not.toContain('Rechnungen');
    // Die vereinigte Lesung ebenso.
    const g = pruefeNach('eigene_abrechnung', EIGENE_AUS_DEM_MODELL as unknown as Record<string, unknown>, feste);
    expect(g.form === 'eigene_abrechnung' && g.istEigeneAbrechnung).toBe(false);
  });

  it('behaelt die Werte mit einem Urteil zu dieser Art', async () => {
    const feste = festeArtDesDokuments('eigene_abrechnung', mitUrteil);
    expect(feste).toEqual({ art: 'eigene_abrechnung', absenderRolle: 'vermieter' });
    const { modell } = stub(EIGENE_AUS_DEM_MODELL, 'sonstiges');
    const v = await leseMit(ordneNachBestaetigung(PNG, 'seite.png', 'eigene_abrechnung', null, feste), 'eigene_abrechnung', modell);
    expect(v.eigeneAbrechnung?.istEigeneAbrechnung).toBe(true);
  });
});

/* Gegenprobe beim Fragebogen der Messdienstabrechnung (Durchsicht vom
   2026-10-07): steht die Art fest und sagt der Fragebogen etwas anderes,
   ist der Befund schwer. */
describe('Feste Messdienstabrechnung, Fragebogen anderer Meinung', () => {
  it('liest weiter, mit schwerem Befund und Konfidenz unter der Haelfte', async () => {
    const { modell } = stub({ ...PAKET_AUS_DEM_MODELL, dokumentart: 'nicht_messdienstabrechnung' }, 'messdienstabrechnung');
    const vorlauf = await ordneEin(PNG, 'paket.png', modell, null, textmodell(textmodellAntwort({
      dokumentart: 'messdienstabrechnung', absender_rolle: 'messdienst', empfaenger_rolle: 'vermieter',
    })).aufruf);
    expect(vorlauf.bogen).toBe('messdienstabrechnung');
    const v = await leseMit(vorlauf, 'messdienstabrechnung', modell);
    expect(v.messdienst?.istMessdienstabrechnung).toBe(true);
    expect(v.messdienst?.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab').map((b) => b.gewicht))
      .toEqual(['schwer']);
    expect(v.messdienst?.konfidenz).toBeLessThan(0.5);
    expect(unklaresDerArt(v.messdienst?.befunde)).toEqual(['dokumentart']);
  });

  it('sperrt ein unlesbares Paket weiter', async () => {
    const { modell } = stub({ ...PAKET_AUS_DEM_MODELL, dokumentart: 'unlesbar' }, 'messdienstabrechnung');
    const vorlauf = await ordneEin(PNG, 'paket.png', modell, null, textmodell(textmodellAntwort({
      dokumentart: 'messdienstabrechnung', absender_rolle: 'messdienst', empfaenger_rolle: 'vermieter',
    })).aufruf);
    const v = await leseMit(vorlauf, 'messdienstabrechnung', modell);
    expect(v.messdienst?.istMessdienstabrechnung).toBe(false);
    expect(v.messdienst?.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(false);
  });
});

