// Zwei Pruefungen, die die Maske beim Tippen fragen kann (#1648 Teil A,
// #1649 Punkt 1).
//
// Beide lagen nur am Server: die Summenprobe der Gesamtmiete wurde einmal
// beim Lesen gerechnet, und ein korrigierter Betrag liess ihren Satz stehen;
// die Bildguete rief niemand. Seit dem 2026-11-11 gibt lib/rechnen.ts sie frei,
// wie die Kautionsregel schon. Geprueft wird hier, was die Maske davon
// bekommt: dieselbe Regel wie am Server, die Werte, die sie dafuer braucht,
// und die Saetze aus dem Katalog.
//
// Der Fall ist der Testfall der Eigentumswohnung aus #1649, ohne Namen:
// gelesen Kaltmiete 500 statt 900 Euro, Vorauszahlung 190 Euro fuer
// Betriebs- und Heizkosten zusammen, Garage 75 Euro, Gesamtmiete 1.165 Euro,
// Kaution 1.950 Euro.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  beurteile, gesamtmieteGehtAuf, kautionUeberGrenze, type Bild, type Eingetippte, type Pruefwerte,
} from '@/lib/rechnen';
import { pruefeMietvertrag, type RohMietsache, type RohMietvertrag } from '@/lib/beleg/pruefung';
import { MELDUNGEN, satzZu } from '@/lib/meldungen';
import { baueVorschlag } from '@/lib/server/vertragsvorschlag';

function vertrag(aenderung: Partial<RohMietvertrag> = {}): RohMietvertrag {
  return {
    dokumentart: 'mietvertrag', anmerkung: null, vermieter: 'Beispiel GbR',
    mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Frau Erika Beispiel' }],
    objekt_strasse: 'Musterweg', objekt_hausnummer: '1', objekt_plz: '12345', objekt_ort: 'Musterstadt',
    einheit_lage: 'EG rechts', einheit_etage: null, zimmer: '3', wohnflaeche_m2: '80,00', nutzungsart: 'wohnen',
    mietbeginn: '2020-01-01', mietende: null,
    kaltmiete: '500,00', vorauszahlung_betriebskosten: '190,00', vorauszahlung_heizkosten: null,
    mietsachen: [sache('garage', null, '75,00')], gesamtmiete: '1.165,00', kaution: '1.950,00',
    umlagevereinbarung: [], verteilerschluessel: [], mieter_iban: null, mieter_email: null, mieter_telefon: null,
    personenzahl_bei_einzug: '1', befristung: null, waehrung: null,
    ...aenderung,
  } as RohMietvertrag;
}

function sache(art: string, bezeichnung: string | null, betrag: string): RohMietsache {
  return { art, bezeichnung, betrag, fundstelle: null } as RohMietsache;
}

function vorschlagZu(roh: RohMietvertrag) {
  return baueVorschlag(pruefeMietvertrag(roh), roh as unknown as Record<string, unknown>, {});
}

/** Die Felder der Maske, so wie der Vorschlag sie vorbelegt; `aenderung` ist das Getippte. */
function maske(v: ReturnType<typeof vorschlagZu>, aenderung: Partial<Eingetippte> = {}): Eingetippte {
  const cent = (f: { wert: unknown } | undefined) => (typeof f?.wert === 'number' ? f.wert : null);
  return {
    kaltmieteCent: cent(v.felder.kaltmiete_cent),
    vorauszahlungBetriebskostenCent: cent(v.felder.vorauszahlung_betriebskosten_cent),
    vorauszahlungHeizkostenCent: cent(v.felder.vorauszahlung_heizkosten_cent),
    gemeinsam: v.felder.vorauszahlung_gemeinsam?.wert === 'ja',
    sachenCent: v.mietsachen.map((s) => s.betrag_cent),
    ...aenderung,
  };
}

const SUMMENBEFUNDE = ['vertrag_gesamtmiete', 'vertrag_kaltmiete_gerechnet'];
const meldetSumme = (v: ReturnType<typeof vorschlagZu>) => v.befunde.some((b) => SUMMENBEFUNDE.includes(b.art ?? ''));

describe('Die Summenprobe am eingetippten Wert (#1649, Sollwert 1)', () => {
  it('stellt mit den vorbelegten Feldern dieselbe Entscheidung wie der Server: 500 Euro gehen nicht auf', () => {
    const v = vorschlagZu(vertrag());
    expect(meldetSumme(v)).toBe(true);
    expect(v.pruefwerte.gesamtmiete.cent).toBe(116_500);
    expect(gesamtmieteGehtAuf(v.pruefwerte, maske(v))).toBe(false);
  });

  it('geht mit den eingetippten 900 Euro auf, wie am Server mit einem richtig gelesenen Vertrag', () => {
    const v = vorschlagZu(vertrag());
    expect(gesamtmieteGehtAuf(v.pruefwerte, maske(v, { kaltmieteCent: 90_000 }))).toBe(true);
    const richtig = vorschlagZu(vertrag({ kaltmiete: '900,00' }));
    expect(meldetSumme(richtig)).toBe(false);
    expect(gesamtmieteGehtAuf(richtig.pruefwerte, maske(richtig))).toBe(true);
  });

  it('laesst die Frage an eine Zeile beim Server und zaehlt die Zeile nicht mit (ADR 0257)', () => {
    // 900 + 190 + 75 ergeben genau 1.165; die Kueche ueber 600 ist gefragt
    // und ohne Antwort herausgenommen. Die Maske verwirft nur die zwei
    // Summenbefunde, die Frage bleibt.
    const v = vorschlagZu(vertrag({
      kaltmiete: '900,00', mietsachen: [sache('garage', null, '75,00'), sache('sonstiges', 'Einbauküche', '600,00')],
    }));
    expect(v.befunde.map((b) => b.art)).toContain('vertrag_einmalzahlung_frage');
    expect(v.pruefwerte.weitere_sachen).toEqual([]);
    expect(gesamtmieteGehtAuf(v.pruefwerte, maske(v))).toBe(true);
  });

  it('gibt bei einem Vertrag in Mark keine Probe', () => {
    const v = vorschlagZu(vertrag({
      waehrung: 'DM', kaltmiete: '1.200,- DM', vorauszahlung_betriebskosten: '200,- DM', gesamtmiete: '1.400,- DM', mietsachen: [],
    }));
    expect(v.pruefwerte.gesamtmiete.cent).toBeNull();
    expect(gesamtmieteGehtAuf(v.pruefwerte, maske(v, { kaltmieteCent: 60_000 }))).toBeNull();
  });

  it('gibt ohne gelesene Gesamtmiete keine Probe, auch wenn der Wert fehlt statt null ist', () => {
    const v = vorschlagZu(vertrag({ gesamtmiete: null }));
    expect(v.pruefwerte.gesamtmiete.cent).toBeNull();
    const ohne = { gesamtmiete: {}, mehrwertsteuer: false } as unknown as Pruefwerte;
    expect(gesamtmieteGehtAuf(ohne, maske(v))).toBeNull();
  });
});

describe('Was gesamtmieteGehtAuf ausser den Feldern beachtet', () => {
  const p: Pruefwerte = { gesamtmiete: { cent: 116_500, betraege_zur_wahl: [] }, mehrwertsteuer: false, weitere_sachen: [] };
  const e: Eingetippte = {
    kaltmieteCent: 90_000, vorauszahlungBetriebskostenCent: 19_000, vorauszahlungHeizkostenCent: null,
    gemeinsam: false, sachenCent: [7_500],
  };

  it('zaehlt eine Sache, die die Maske nicht zeigt, wie der Server mit (ADR 0401)', () => {
    const leer = { ...p, weitere_sachen: [{ cent: 7_500, leer: 0 }] };
    expect(gesamtmieteGehtAuf(leer, { ...e, sachenCent: [] })).toBe(true);
    expect(gesamtmieteGehtAuf(p, { ...e, sachenCent: [] })).toBe(false);
    // Legt der Vermieter sie doch an, steht sie in der Maske und zaehlt nur einmal.
    expect(gesamtmieteGehtAuf(leer, { ...e, sachenCent: [7_500], angelegteLeere: [0] })).toBe(true);
    expect(gesamtmieteGehtAuf(leer, { ...e, sachenCent: [7_500] })).toBe(false);
  });

  it('bricht ohne Liste der Sachen nicht ab', () => {
    const ohne = { ...e, sachenCent: undefined } as unknown as Eingetippte;
    expect(gesamtmieteGehtAuf({ ...p, gesamtmiete: { cent: 109_000, betraege_zur_wahl: [] } }, ohne)).toBe(true);
  });

  it('genuegt einer von zwei Betraegen an der Stelle der Gesamtmiete (ADR 0427)', () => {
    const zwei = { ...p, gesamtmiete: { cent: 109_000, betraege_zur_wahl: [109_000, 116_500] } };
    expect(gesamtmieteGehtAuf(zwei, e)).toBe(true);
    expect(gesamtmieteGehtAuf({ ...p, gesamtmiete: { cent: 109_000, betraege_zur_wahl: [] } }, e)).toBe(false);
  });

  it('nimmt mit Haken nur den gemeinsamen Betrag, wie beim Uebernehmen (ADR 0344)', () => {
    const mitHeizkosten = { ...e, vorauszahlungHeizkostenCent: 5_000 };
    expect(gesamtmieteGehtAuf(p, mitHeizkosten)).toBe(false);
    expect(gesamtmieteGehtAuf(p, { ...mitHeizkosten, gemeinsam: true })).toBe(true);
    expect(gesamtmieteGehtAuf(p, { ...e, vorauszahlungBetriebskostenCent: null, vorauszahlungHeizkostenCent: 19_000, gemeinsam: true })).toBe(true);
  });

  it('laesst netto zuzueglich Mehrwertsteuer eine hoehere Gesamtmiete gelten (ADR 0341)', () => {
    const brutto = { ...p, gesamtmiete: { cent: 138_635, betraege_zur_wahl: [] } };
    expect(gesamtmieteGehtAuf(brutto, e)).toBe(false);
    expect(gesamtmieteGehtAuf({ ...brutto, mehrwertsteuer: true }, e)).toBe(true);
  });

  it('geht ohne Kaltmiete nie auf', () => {
    expect(gesamtmieteGehtAuf(p, { ...e, kaltmieteCent: null })).toBe(false);
  });

  it('laedt im Browser nichts von der Gegenrechnung', () => {
    // Zur Laufzeit liest lib/beleg/summenprobe.ts nur zwei Dateien ohne
    // Importe; aus lib/beleg/pruefung.ts kommen allein Typen, und die fallen
    // beim Bauen weg.
    const importe = readFileSync('lib/beleg/summenprobe.ts', 'utf8').split('\n').filter((z) => /^import\s/.test(z));
    expect(importe).toEqual([
      "import type { Befund, Befundart, Herkunft } from './pruefung.ts';",
      "import { aufzaehlung, inEuro, zeilenbezug } from './befundtext.ts';",
      "import { gemeinsamerBetrag } from '../vorauszahlung-gemeinsam.ts';",
    ]);
    for (const datei of ['lib/beleg/befundtext.ts', 'lib/vorauszahlung-gemeinsam.ts']) {
      expect(readFileSync(datei, 'utf8')).not.toMatch(/^import\s/m);
    }
  });
});

describe('Die Kautionsregel am eingetippten Wert (#1649, Sollwert 1 und 5)', () => {
  it('meldet 1.950 Euro bei 500 Euro, nicht bei 900 Euro', () => {
    expect(kautionUeberGrenze(195_000, 50_000)).toBe(true);
    expect(kautionUeberGrenze(195_000, 90_000)).toBe(false);
  });
});

/** Ein Blatt mit Zeilen dunkler Schrift, gleichmaessig, wie im Test der Bildguete. */
function blatt(grund: number, breite = 1600, hoehe = 1200): Bild {
  const daten = new Uint8ClampedArray(breite * hoehe * 4);
  for (let y = 0; y < hoehe; y += 1) {
    for (let x = 0; x < breite; x += 1) {
      const tinte = y % 40 < 6 && x % 9 < 6;
      const w = tinte ? 20 : grund;
      const i = (y * breite + x) * 4;
      daten[i] = w; daten[i + 1] = w; daten[i + 2] = w; daten[i + 3] = 255;
    }
  }
  return { breite, hoehe, daten };
}

describe('Die Bildguete fuer die Oberflaeche (#1648 Teil A)', () => {
  it('nennt je Befund die Kennung, und der Satz ist der aus dem Katalog', () => {
    const g = beurteile(blatt(40, 800, 600));
    expect(g.befunde.length).toBeGreaterThan(0);
    for (const b of g.befunde) {
      expect(MELDUNGEN[b.kennung]).toBeDefined();
      expect(b.text).toBe(satzZu(b.kennung, {}));
    }
    expect(g.befunde.map((b) => b.kennung)).toEqual(expect.arrayContaining(['bild_zu_klein', 'bild_zu_dunkel']));
  });

  it('meldet bei einem guten Blatt nichts', () => {
    expect(beurteile(blatt(235)).befunde).toEqual([]);
  });

  it('stuft schwer als zu pruefen und leicht als zur Kenntnis ein', () => {
    expect(MELDUNGEN.bild_unscharf.stufe).toBe('zu_pruefen');
    expect(MELDUNGEN.bild_zu_klein.stufe).toBe('zu_pruefen');
    expect(MELDUNGEN.bild_zu_dunkel.stufe).toBe('zu_pruefen');
    expect(MELDUNGEN.bild_sehr_hell.stufe).toBe('zur_kenntnis');
    expect(MELDUNGEN.bild_flau.stufe).toBe('zur_kenntnis');
    expect(MELDUNGEN.bild_spiegelt.stufe).toBe('zur_kenntnis');
  });
});
