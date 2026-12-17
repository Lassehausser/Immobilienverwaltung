// Mietbetraege in Mark, in der Schreibweise "1.458.-", und netto zuzueglich
// Mehrwertsteuer. ADR 0341 und ADR 0343, Issues #907 und #937. Die Betraege
// und Schreibweisen sind die gemessenen der Laeufe vom 2026-10-08; Namen gibt
// es hier keine.

import { describe, expect, it } from 'vitest';
import {
  markvorschlaege, mehrwertsteuerVereinbart, pruefeMietvertrag, summenprobe, type RohMietvertrag,
} from '@/lib/beleg/pruefung';
import { betragImText } from '@/lib/beleg/vertragsangaben';
import { baueVorschlag } from '@/lib/server/vertragsvorschlag';
import { dmZuEuroCent } from '@/lib/abrechnung/geld';

const vertrag = (felder: Partial<RohMietvertrag>): RohMietvertrag => ({
  dokumentart: 'mietvertrag',
  mieter: [{ vorname: 'Erika', nachname: 'Muster', fundstelle: 'Erika Muster' }],
  mietbeginn: '1997-04-01',
  mietbeginn_fundstelle: 'ab 01.04.1997',
  mietsachen: [],
  ...felder,
} as RohMietvertrag);

describe('Die Schreibweise mit Punkt vor dem Strich (ADR 0341)', () => {
  it('liest „1.458.-“ und „80.-“ als Betrag', () => {
    expect(pruefeMietvertrag(vertrag({ kaltmiete: '1.458.- €' })).kaltmieteCent).toBe(145_800);
    expect(pruefeMietvertrag(vertrag({ kaltmiete: '80.-' })).kaltmieteCent).toBe(8_000);
  });

  it('findet „1.458.-“ im Text, damit die Pacht nicht als nicht gelesen geleert wird', () => {
    expect(betragImText(145_800, ['1.458.- € zzgl. ges. MwSt.'])).toBe(true);
    expect(betragImText(8_000, ['Miete 80.- einschließlich Nebenkosten'])).toBe(true);
  });
});

describe('Mietbeträge in Mark bekommen die Umrechnung als Vorschlag (ADR 0343)', () => {
  const inMark = vertrag({
    kaltmiete: '1.050,- DM', kaltmiete_fundstelle: 'Miete monatlich 1.050,- DM',
    vorauszahlung_betriebskosten: '180,-- DM', vorauszahlung_betriebskosten_fundstelle: 'Vorauszahlung 180,-- DM',
    waehrung: 'DM',
  });

  it('rechnet nur, wo das Markzeichen an der Zahl steht', () => {
    const m = markvorschlaege(inMark);
    expect(m.kaltmiete).toEqual({ pfennig: 105_000, cent: dmZuEuroCent(105_000) });
    expect(m.vorauszahlung_betriebskosten).toEqual({ pfennig: 18_000, cent: dmZuEuroCent(18_000) });
    expect(m.kaltmiete.cent).toBe(53_686);
  });

  it('erkennt das Markzeichen auch hinter „550.--“ (Vertrag von 1982)', () => {
    const alt = vertrag({ kaltmiete: '550,--', kaltmiete_fundstelle: 'Die Miete beträgt monatlich Fünfhundertfünfzig 550.-- DM' });
    expect(markvorschlaege(alt).kaltmiete).toEqual({ pfennig: 55_000, cent: 28_121 });
  });

  it('rechnet nicht, wenn nur der Fragebogen „DM“ sagt', () => {
    expect(markvorschlaege(vertrag({ kaltmiete: '550,00', kaltmiete_fundstelle: 'Miete 550,00', waehrung: 'DM' }))).toEqual({});
  });

  it('lässt die Felder leer und legt den Vorschlag daneben', () => {
    const v = baueVorschlag(pruefeMietvertrag(inMark), inMark, {});
    expect(v.felder.kaltmiete_cent.wert).toBeNull();
    expect(v.felder.kaltmiete_cent.rechnerisch).toBe(53_686);
    expect(v.felder.kaltmiete_cent.aus_dm_pfennig).toBe(105_000);
    expect(v.felder.vorauszahlung_betriebskosten_cent.wert).toBeNull();
    expect(v.felder.vorauszahlung_betriebskosten_cent.rechnerisch).toBe(dmZuEuroCent(18_000));
    // Der Hinweis zur Mark steht nur an der Kaltmiete (#1525, ADR 0455):
    // die Vorauszahlung sagt es mit ihrem Vorschlag selbst.
    expect(v.befunde.filter((b) => b.art === 'vertrag_waehrung_dm').map((b) => b.feld))
      .toEqual(['kaltmiete']);
  });

  it('gibt einen Vertrag in Euro unverändert weiter', () => {
    const euro = vertrag({ kaltmiete: '620,00 €', kaltmiete_fundstelle: 'Miete 620,00 €' });
    const v = baueVorschlag(pruefeMietvertrag(euro), euro, {});
    expect(v.felder.kaltmiete_cent.wert).toBe(62_000);
    expect(v.felder.kaltmiete_cent.aus_dm_pfennig).toBeNull();
  });
});

describe('Netto zuzüglich Mehrwertsteuer (ADR 0341)', () => {
  const pacht = vertrag({
    kaltmiete: '1.458.- €', kaltmiete_fundstelle: '1.458.- € zzgl. ges. MwSt.',
    vorauszahlung_betriebskosten: '80.- €', vorauszahlung_heizkosten: '140.- €',
    mietsachen: [{ art: 'stellplatz', bezeichnung: 'Miete Stellplatz', betrag: '70.- €', fundstelle: 'Miete Stellplatz 70.- € zzgl ges. MwSt.' }],
    gesamtmiete: '2.080,12 €', gesamtmiete_fundstelle: '2.080,12 € (Brutto-Pacht)',
  });

  it('erkennt die Vereinbarung am Ausschnitt eines Betrags und in einer Zeile der Seite', () => {
    expect(mehrwertsteuerVereinbart(pacht)).toBe(true);
    expect(mehrwertsteuerVereinbart(vertrag({ kaltmiete: '600,00' }), ['Miete Stellplatz 70.- € zzgl ges. MwSt.'])).toBe(true);
    expect(mehrwertsteuerVereinbart(vertrag({ kaltmiete: '600,00' }), ['Die Mehrwertsteuer ist im Gesetz geregelt.'])).toBe(false);
  });

  it('meldet sie leicht und nimmt die Bruttosumme nicht als Widerspruch', () => {
    const g = pruefeMietvertrag(pacht);
    expect(g.befunde.map((b) => b.art)).toContain('vertrag_mehrwertsteuer');
    expect(g.befunde.map((b) => b.art)).not.toContain('vertrag_gesamtmiete');
    expect(g.kaltmieteCent).toBe(145_800);
  });

  it('meldet einen echten Widerspruch weiter, wenn die Gesamtmiete unter der Summe liegt', () => {
    const p = summenprobe({
      kaltmieteCent: 145_800, vorauszahlungBetriebskostenCent: 8_000, vorauszahlungHeizkostenCent: 14_000,
      sachen: [], gesamtmieteCent: 100_000, brutto: true,
    });
    expect(p.befunde.map((b) => b.art)).toEqual(['vertrag_gesamtmiete']);
  });
});

describe('Ein Betrag, der die Gesamtmiete ist (ADR 0344, Folge vom 2026-10-11)', () => {
  // Der Vertrag aus Haus A, 2. OG: Miete 1.050,- DM nicht gelesen, die Summe
  // 1.230,- DM als Betriebskosten, 180,- DM als Heizkosten, zusammen 1.230,- DM.
  const verrutscht = vertrag({
    vorauszahlung_betriebskosten: '1.230,- DM', vorauszahlung_heizkosten: '180,- DM',
    gesamtmiete: '1.230,- DM', gesamtmiete_fundstelle: 'zusammen 1.230,- DM', waehrung: 'DM',
  });
  const seiten = [{ nummer: 1, datei: 'kopf', text: '| 1.050,- | DM |\n| 180,- | DM |\n| 1.230,- | DM |' }];

  it('schlägt für die Summe keine Umrechnung vor, für die übrige Vorauszahlung schon', () => {
    const v = baueVorschlag(pruefeMietvertrag(verrutscht), verrutscht, {}, {}, seiten);
    expect(v.felder.vorauszahlung_betriebskosten_cent.rechnerisch).toBeNull();
    expect(v.felder.vorauszahlung_heizkosten_cent.rechnerisch).toBe(dmZuEuroCent(18_000));
    const summe = v.befunde.find((b) => b.art === 'vertrag_betrag_ist_summe');
    expect(summe?.feld).toBe('vorauszahlung_betriebskosten');
    expect(summe?.text).toContain('1230,00 DM');
  });

  it('leert die Kaltmiete nie, auch wenn sie allein die Gesamtmiete ist', () => {
    const allein = vertrag({ kaltmiete: '550,00 €', gesamtmiete: '550,00 €' });
    const v = baueVorschlag(pruefeMietvertrag(allein), allein, {}, {}, [{ nummer: 1, datei: 'kopf', text: '550,00 €' }]);
    expect(v.felder.kaltmiete_cent.wert).toBe(55_000);
  });

  it('greift nur, wenn daneben ein weiterer Betrag steht', () => {
    const nur = vertrag({ vorauszahlung_betriebskosten: '200,00 €', gesamtmiete: '200,00 €' });
    const v = baueVorschlag(pruefeMietvertrag(nur), nur, {}, {}, [{ nummer: 1, datei: 'kopf', text: '200,00 €' }]);
    expect(v.befunde.map((b) => b.art)).not.toContain('vertrag_betrag_ist_summe');
  });
});

describe('Aus der Durchsicht vom 2026-10-11', () => {
  it('lässt brutto nur bis zur Mehrwertsteuer über der Summe zu', () => {
    const p = (gesamt: number) => summenprobe({
      kaltmieteCent: 100_000, vorauszahlungBetriebskostenCent: 20_000, vorauszahlungHeizkostenCent: null,
      sachen: [], gesamtmieteCent: gesamt, brutto: true,
    }).befunde.map((b) => b.art);
    expect(p(142_800)).toEqual([]);
    expect(p(200_000)).toEqual(['vertrag_gesamtmiete']);
  });

  it('erkennt weitere Formulierungen der Mehrwertsteuer', () => {
    for (const s of ['zzgl. gesetzlicher MwSt.', 'zzgl. 19 % MwSt', 'zuzüglich der jeweils gültigen Umsatzsteuer', '600,00 € + MwSt']) {
      expect(mehrwertsteuerVereinbart(vertrag({ kaltmiete: '600,00 €', kaltmiete_fundstelle: `Miete 600,00 € ${s}` })), s).toBe(true);
    }
    expect(mehrwertsteuerVereinbart(vertrag({ kaltmiete: '600,00' }), ['Mahnkosten 5,00 € zzgl. MwSt.'])).toBe(false);
  });

  it('leert keine Vorauszahlung, wenn eine Kaltmiete gelesen ist, und nie eine Sache', () => {
    const a = vertrag({ kaltmiete: '500,00 €', vorauszahlung_betriebskosten: '150,00 €', gesamtmiete: '150,00 €' });
    const v = baueVorschlag(pruefeMietvertrag(a), a, {}, {}, [{ nummer: 1, datei: 'kopf', text: '500,00 € 150,00 €' }]);
    expect(v.felder.vorauszahlung_betriebskosten_cent.wert).toBe(15_000);
    const b = vertrag({
      mietsachen: [{ art: 'gewerbeanteil', bezeichnung: 'Büro', betrag: '1.000,00 €', fundstelle: 'Büro 1.000,00 €' }],
      vorauszahlung_betriebskosten: '200,00 €', gesamtmiete: '1.000,00 €',
    });
    const w = baueVorschlag(pruefeMietvertrag(b), b, {}, {}, [{ nummer: 1, datei: 'kopf', text: 'Büro 1.000,00 € 200,00 €' }]);
    expect(w.mietsachen.map((s) => s.betrag_cent)).toEqual([100_000]);
  });

  it('liest „Abs. 5.-“ und „1.- Vertragsgegenstand“ nicht als Betrag', () => {
    expect(betragImText(500, ['gemäß Abs. 5.- des Vertrags'])).toBe(false);
    expect(betragImText(100, ['1.- Vertragsgegenstand'])).toBe(false);
  });
});

