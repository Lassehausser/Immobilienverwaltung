// Die Finanzen lesen bezahlte Monate (ADR 0466, Punkt 7). Rein.
//
// Eine Wohnung, 800 € kalt und 200 € Vorauszahlung im Monat, das Jahr 2026,
// heute der 15. Mai: begonnen sind Januar bis Mai, Soll bis heute 5.000 €.

import { describe, expect, it } from 'vitest';
import { rechneObjekt, type Finanzeingabe, type Zahlungseingang } from '../kennzahlen';

function haus(): Finanzeingabe {
  return {
    zeitraum: { von: '2026-01-01', bis: '2026-12-31' },
    einheiten: [{ id: 'eg', wohnflaecheZehntel: 800 }],
    mietverhaeltnisse: [{
      id: 'mv-eg', einheitId: 'eg', von: '2020-01-01', bis: '9999-12-31',
      kaltmieten: [{ abTag: '2020-01-01', betragCent: 80_000 }],
      vorauszahlungen: [{ abTag: '2020-01-01', betragCent: 20_000 }],
    }],
    zahlungen: [],
    kosten: [],
    anschaffung: null,
    darlehen: [],
    heute: '2026-05-15',
  };
}

const monat = (m: string, teile: Partial<Zahlungseingang> = {}): Zahlungseingang => ({
  tag: `${m}-01`, betragCent: 0, mietverhaeltnisId: 'mv-eg', umfang: 'monat', vollstaendig: true, ...teile,
});

describe('bezahlte Monate in den Finanzen', () => {
  it('zaehlt die Gesamtmiete der bezahlten unter den begonnenen Monaten gegen das Soll bis heute', () => {
    const e = haus();
    e.zahlungen = ['2026-01', '2026-02', '2026-04'].map((m) => monat(m));
    const r = rechneObjekt(e);
    expect(r.kennzahlen.istCent).toBe(300_000);
    expect(r.kennzahlen.sollBisHeuteCent).toBe(500_000);
    expect(r.kennzahlen.abweichungVomSollCent).toBe(-200_000);
    // Je Monat steht, was kam.
    expect(r.monate.slice(0, 5).map((m) => m.istCent)).toEqual([100_000, 100_000, 0, 100_000, 0]);
    expect(r.kennzahlen.zahlungenMonatlich).toBe(true);
  });

  it('zaehlt einen im Voraus bezahlten Monat erst, wenn er begonnen hat', () => {
    const e = haus();
    e.zahlungen = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'].map((m) => monat(m));
    const r = rechneObjekt(e);
    expect(r.kennzahlen.istCent).toBe(500_000);
    expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(r.mieteOffen).toEqual([]);
  });

  it('ist ohne bezahlten Monat unbekannt und nicht null', () => {
    const r = rechneObjekt(haus());
    expect(r.kennzahlen.zahlungenErfasst).toBe(false);
    expect(r.kennzahlen.abweichungVomSollCent).toBeNull();
  });

  it('fragt nach dem Mietverhaeltnis, solange ein begonnener Monat fehlt, mit dem lueckenlosen Stand', () => {
    const e = haus();
    e.zahlungen = ['2026-01', '2026-02', '2026-04'].map((m) => monat(m));
    expect(rechneObjekt(e).mieteOffen).toEqual([
      { mietverhaeltnisId: 'mv-eg', bestaetigtBis: '2026-02-28', vorauszahlungBestaetigt: false },
    ]);
  });

  it('nimmt unter der Annahme jeden fehlenden begonnenen Monat als bezahlt an (#1234)', () => {
    const e = haus();
    e.zahlungen = ['2026-01', '2026-02', '2026-04'].map((m) => monat(m));
    const a = rechneObjekt(e).unterAnnahme!;
    expect(a.kennzahlen.istCent).toBe(500_000);
    expect(a.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(a.angenommenAb).toBe('2026-03-01');
  });

  it('laesst Einzelzahlungen vorgehen und addiert nie (ADR 0157)', () => {
    const e = haus();
    e.zahlungen = [monat('2026-01'), monat('2026-02'), { tag: '2026-01-03', betragCent: 70_000, einzeln: true, mietverhaeltnisId: 'mv-eg' }];
    const r = rechneObjekt(e);
    expect(r.kennzahlen.istCent).toBe(70_000);
  });

  it('liest einen Monat im Wirtschaftsjahr ab dem 15. nur mit dem Teil im Zeitraum', () => {
    const e = haus();
    e.zeitraum = { von: '2026-01-15', bis: '2027-01-14' };
    e.heute = '2026-02-20';
    e.zahlungen = [monat('2026-01'), monat('2026-02')];
    const r = rechneObjekt(e);
    // Januar vom 15. bis 31.: 17 von 31 Tagen, aufgerundet je Betrag.
    const januar = 43_871 + 10_968;
    expect(r.kennzahlen.istCent).toBe(januar + 100_000);
    expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
  });
});
