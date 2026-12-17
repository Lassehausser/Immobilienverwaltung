// Der vorgezogene Fragebogen. ADR 0444.
//
// Geprueft wird zweierlei: dass er wirklich vor dem Ende der Einordnung
// beginnt (sonst spart er nichts), und dass am Ergebnis nichts anders ist als
// ohne ihn, gleich ob die Vermutung stimmt oder nicht.

import { describe, expect, it } from 'vitest';
import { greifeVor, leseMit, ordneEin, verarbeiteBeleg, type Modellaufruf } from '@/lib/beleg/verarbeitung';
import { vermuteterBogen } from '@/lib/beleg/weiche';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(32).fill(0)]);

const SEITENTEXT = 'Mietvertrag\nErika Beispiel\nMusterweg 7';

function antwort(gelesen: unknown) {
  return { rohantwort: { pages: [{ markdown: SEITENTEXT }] }, gelesen };
}

const VERTRAG = { dokumentart: 'mietvertrag', mieter: [], anmerkung: null };
const ANPASSUNG = { dokumentart: 'mietanpassung', mieter: [], anmerkung: null };

/** Ein Modell, das jeden Aufruf festhaelt und auf die Einordnung `art` antwortet. */
function modellMit(art: string, protokoll: string[], name: string): Modellaufruf {
  return async (_d, _m, fragebogen) => {
    protokoll.push(`${name}:${fragebogen}`);
    if (fragebogen === 'einordnung') return antwort({ dokumentart: art, begruendung_fundstelle: null, anmerkung: null });
    return antwort(fragebogen === 'mietanpassung' ? ANPASSUNG : VERTRAG);
  };
}

/** Wie `lieseBeleg` in lib/server/belege.ts: Vorgriff, Einordnung, zweiter Durchgang. */
async function liesMitVorgriff(art: string, stufe: 'mietvertrag' | 'stammdaten' | null) {
  const protokoll: string[] = [];
  const modell = modellMit(art, protokoll, 'modell');
  const vorgriff = greifeVor(PNG, 'blatt.png', stufe, modellMit(art, protokoll, 'vorab'));
  const vorlauf = await ordneEin(PNG, 'blatt.png', modell, stufe);
  const v = vorlauf.bogen === null
    ? vorlauf.fertig
    : await leseMit(vorlauf, vorlauf.bogen, vorgriff === null ? modell : vorgriff.modell(modell));
  await vorgriff?.abgeschlossen();
  return { v, protokoll, vorgriff };
}

describe('Welchen Fragebogen eine Stufe vermuten laesst', () => {
  it('nennt je Station die erste erwartete Art', () => {
    expect(vermuteterBogen('mietvertrag')).toBe('mietvertrag');
    expect(vermuteterBogen('betriebskostenabrechnung')).toBe('eigene_abrechnung');
    expect(vermuteterBogen('rechnung')).toBe('rechnung');
  });

  it('vermutet nichts ohne Stufe und in den Unterlagen zum Objekt', () => {
    expect(vermuteterBogen(null)).toBeNull();
    expect(vermuteterBogen('stammdaten')).toBeNull();
  });
});

describe('Wann vorgegriffen wird', () => {
  const nie: Modellaufruf = async () => { throw new Error('darf nicht gerufen werden'); };

  it('nicht ohne Stufe und nicht in den Unterlagen zum Objekt', () => {
    expect(greifeVor(PNG, 'blatt.png', null, nie)).toBeNull();
    expect(greifeVor(PNG, 'blatt.png', 'stammdaten', nie)).toBeNull();
  });

  it('nicht bei einer abgelehnten Datei', () => {
    expect(greifeVor(new Uint8Array(), 'leer.pdf', 'mietvertrag', nie)).toBeNull();
  });

  it('beginnt sofort, vor dem Ende der Einordnung', async () => {
    const protokoll: string[] = [];
    let einordnungFertig: () => void = () => {};
    const einordnung = new Promise<void>((f) => { einordnungFertig = f; });
    const modell: Modellaufruf = async (d, m, fragebogen) => {
      protokoll.push(`modell:${fragebogen}`);
      if (fragebogen === 'einordnung') await einordnung;
      return modellMit('mietvertrag', [], 'x')(d, m, fragebogen);
    };
    const vorgriff = greifeVor(PNG, 'blatt.png', 'mietvertrag', modellMit('mietvertrag', protokoll, 'vorab'));
    const vorlauf = ordneEin(PNG, 'blatt.png', modell, 'mietvertrag');
    await Promise.resolve();
    expect(protokoll).toEqual(['vorab:mietvertrag', 'modell:einordnung']);
    einordnungFertig();
    await vorlauf;
    expect(vorgriff?.bogen).toBe('mietvertrag');
  });
});

describe('Was dabei herauskommt', () => {
  it('nimmt den vorgezogenen Fragebogen, wenn die Einordnung ihn bestaetigt, und fragt nicht noch einmal', async () => {
    const { v, protokoll, vorgriff } = await liesMitVorgriff('mietvertrag', 'mietvertrag');
    expect(protokoll).toEqual(['vorab:mietvertrag', 'modell:einordnung']);
    expect(vorgriff?.genommen()).toBe(true);
    expect(v?.mietvertrag).not.toBeNull();
  });

  it('liest neu und verwirft den vorgezogenen, wenn die Einordnung etwas anderes sagt', async () => {
    const { v, protokoll, vorgriff } = await liesMitVorgriff('mietanpassung', 'mietvertrag');
    expect(protokoll).toEqual(['vorab:mietvertrag', 'modell:einordnung', 'modell:mietanpassung']);
    expect(vorgriff?.genommen()).toBe(false);
    expect(v?.mietanpassung).not.toBeNull();
    expect(v?.mietvertrag).toBeNull();
  });

  it('gibt dasselbe Ergebnis wie ohne Vorgriff', async () => {
    for (const art of ['mietvertrag', 'mietanpassung', 'sonstiges']) {
      const ohne = await verarbeiteBeleg(PNG, 'blatt.png', modellMit(art, [], 'modell'), 'mietvertrag');
      const { v: mit } = await liesMitVorgriff(art, 'mietvertrag');
      expect(mit).toEqual(ohne);
    }
  });

  it('reicht ein Scheitern des genommenen Aufrufs weiter', async () => {
    const gemeldet: unknown[] = [];
    const modell = modellMit('mietvertrag', [], 'modell');
    const vorgriff = greifeVor(PNG, 'blatt.png', 'mietvertrag', async () => null, (e) => gemeldet.push(e));
    const vorlauf = await ordneEin(PNG, 'blatt.png', modell, 'mietvertrag');
    const v = await leseMit(vorlauf, vorlauf.bogen!, vorgriff!.modell(modell));
    expect(v.herkunft).toBe('modellfehler');
    expect(gemeldet).toEqual([null]);
  });

  it('meldet einen verworfenen Aufruf nicht, auch wenn er scheitert', async () => {
    const gemeldet: unknown[] = [];
    const modell = modellMit('mietanpassung', [], 'modell');
    const vorgriff = greifeVor(PNG, 'blatt.png', 'mietvertrag', async () => null, (e) => gemeldet.push(e));
    const vorlauf = await ordneEin(PNG, 'blatt.png', modell, 'mietvertrag');
    const v = await leseMit(vorlauf, vorlauf.bogen!, vorgriff!.modell(modell));
    await vorgriff!.abgeschlossen();
    expect(v.mietanpassung).not.toBeNull();
    expect(gemeldet).toEqual([]);
  });
});
