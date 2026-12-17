// Tests zum Feldabgleich.
//
// Der Anlass steht im Kopf von abgleich.ts: beim Uebernehmen ging verloren,
// ob der Vermieter einen gelesenen Wert berichtigt hat. Diese Tests halten
// fest, dass die vier Ausgaenge richtig fallen und dass der Vergleich nichts
// gleichmacht, was verschieden ist.

import { describe, expect, it } from 'vitest';
import {
  alsText, ausgangVon, vergleiche, zusammenfassung, AUSGAENGE,
} from '@/lib/beleg/abgleich';
import type { Fundstelle } from '@/lib/beleg/bloecke';

const STELLE: Fundstelle = {
  seite: 2,
  beleg_id: 'b-1',
  kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 },
  sicherheit: 0.87,
  woerter: 5,
  text: 'Kaltmiete 900,00 EUR',
  art: 'text',
};

describe('alsText', () => {
  it('trimmt Text und fasst Leerraum zusammen', () => {
    expect(alsText('  Beate   Frey \n')).toBe('Beate Frey');
  });

  it('macht aus leerem Text null', () => {
    expect(alsText('')).toBeNull();
    expect(alsText('   ')).toBeNull();
    expect(alsText(null)).toBeNull();
    expect(alsText(undefined)).toBeNull();
  });

  it('schreibt Zahlen als Dezimalzahl', () => {
    expect(alsText(90_000)).toBe('90000');
    expect(alsText(10_400)).toBe('10400');
    expect(alsText(0)).toBe('0');
  });

  it('kennt keine Zahl, die keine ist', () => {
    expect(alsText(Number.NaN)).toBeNull();
    expect(alsText(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('macht aus einem Objekt keinen Feldwert', () => {
    expect(alsText({ a: 1 })).toBeNull();
    expect(alsText([1, 2])).toBeNull();
  });
});

describe('ausgangVon', () => {
  it('leer blieb leer: bestaetigt', () => {
    expect(ausgangVon(null, null)).toBe('bestaetigt');
  });

  it('gleicher Wert: bestaetigt', () => {
    expect(ausgangVon('90000', '90000')).toBe('bestaetigt');
  });

  it('anderer Wert: korrigiert', () => {
    expect(ausgangVon('90000', '95000')).toBe('korrigiert');
  });

  it('leer und dann gefuellt: ergaenzt', () => {
    expect(ausgangVon(null, '2010-06-01')).toBe('ergaenzt');
  });

  it('gefuellt und dann geleert: geleert', () => {
    expect(ausgangVon('2010-06-01', null)).toBe('geleert');
  });

  it('die vier Worte sind die aus der Migration', () => {
    expect([...AUSGAENGE].sort()).toEqual(['bestaetigt', 'ergaenzt', 'geleert', 'korrigiert']);
  });
});

describe('vergleiche', () => {
  it('gibt je Feld eine Zeile mit den drei Werten als Text', () => {
    const zeilen = vergleiche([
      { feld: 'kaltmiete_cent', gelesen: 90_000, eingegeben: 90_000, sicherheit: 0.98, verankert: true, fundstelle: STELLE },
      { feld: 'kaution_cent', gelesen: 180_000, eingegeben: 200_000, sicherheit: 0.71, verankert: true },
      { feld: 'ende', gelesen: null, eingegeben: '2030-12-31' },
      { feld: 'mieter_email', gelesen: 'x@example.invalid', eingegeben: '' },
    ]);
    expect(zeilen.map((z) => [z.feld, z.ausgang])).toEqual([
      ['kaltmiete_cent', 'bestaetigt'],
      ['kaution_cent', 'korrigiert'],
      ['ende', 'ergaenzt'],
      ['mieter_email', 'geleert'],
    ]);
    expect(zeilen[0]).toMatchObject({
      gelesen: '90000', vorgeschlagen: '90000', eingegeben: '90000',
      sicherheit: 0.98, verankert: true, fundstelle: STELLE,
    });
    expect(zeilen[2]).toMatchObject({ gelesen: null, eingegeben: '2030-12-31', sicherheit: null, verankert: false, fundstelle: null });
  });

  it('nimmt vorgeschlagen, wenn es dasteht -- auch wenn es null ist', () => {
    // Der Fall, fuer den die Spalte da ist: gelesen, aber zurueckgehalten.
    // Tippt der Vermieter denselben Wert, ist das gemessen an dem, was er
    // sah, eine Ergaenzung -- und `gelesen` sagt daneben, dass das Modell
    // recht hatte.
    const [z] = vergleiche([
      { feld: 'kaltmiete_cent', gelesen: 90_000, vorgeschlagen: null, eingegeben: 90_000, sicherheit: 0.6 },
    ]);
    expect(z.gelesen).toBe('90000');
    expect(z.vorgeschlagen).toBeNull();
    expect(z.ausgang).toBe('ergaenzt');
  });

  it('macht aus Leerraum keinen Unterschied', () => {
    const [z] = vergleiche([{ feld: 'lieferant', gelesen: 'Stadtwerke  Karlsruhe ', eingegeben: 'Stadtwerke Karlsruhe' }]);
    expect(z.ausgang).toBe('bestaetigt');
  });

  it('unterscheidet Gross- und Kleinschreibung', () => {
    // "mueller" zu "Mueller" ist eine Berichtigung, keine Schreibweise.
    const [z] = vergleiche([{ feld: 'mieter_nachname', gelesen: 'frey', eingegeben: 'Frey' }]);
    expect(z.ausgang).toBe('korrigiert');
  });

  it('laesst ein Feld ohne Namen weg', () => {
    expect(vergleiche([{ feld: '', gelesen: 1, eingegeben: 1 }])).toEqual([]);
  });

  it('nimmt eine Sicherheit nur als endliche Zahl', () => {
    const [z] = vergleiche([{ feld: 'a', gelesen: 1, eingegeben: 1, sicherheit: Number.NaN }]);
    expect(z.sicherheit).toBeNull();
  });
});

describe('zusammenfassung', () => {
  it('zaehlt je Ausgang und nennt die Raender der Sicherheit', () => {
    const zeilen = vergleiche([
      { feld: 'a', gelesen: 1, eingegeben: 1, sicherheit: 0.95 },
      { feld: 'b', gelesen: 2, eingegeben: 2, sicherheit: 0.80 },
      { feld: 'c', gelesen: 3, eingegeben: 4, sicherheit: 0.91 },
      { feld: 'd', gelesen: 5, eingegeben: 6, sicherheit: 0.50 },
      { feld: 'e', gelesen: null, eingegeben: 7 },
      { feld: 'f', gelesen: null, eingegeben: null, sicherheit: 0.1 },
    ]);
    const z = zusammenfassung(zeilen);
    expect(z.je).toEqual({ bestaetigt: 3, korrigiert: 2, ergaenzt: 1, geleert: 0 });
    // Das leere Feld f zaehlt als bestaetigt, aber seine Sicherheit sagt
    // nichts ueber einen Wert, der stehen blieb.
    expect(z.schwaechsteBestaetigt).toBe(0.80);
    expect(z.staerksteKorrigiert).toBe(0.91);
  });

  it('ohne Sicherheiten bleiben die Raender null', () => {
    const z = zusammenfassung(vergleiche([{ feld: 'a', gelesen: 1, eingegeben: 2 }]));
    expect(z.schwaechsteBestaetigt).toBeNull();
    expect(z.staerksteKorrigiert).toBeNull();
  });
});
