// Die Finanzen unter der Annahme „seit der letzten Bestaetigung alles
// bezahlt“. Issue #1234, ADR 0399, Folgen vom 2026-10-18. Rein.

import { describe, expect, it } from 'vitest';
import { rechneObjekt, type Finanzeingabe, type Zahlungseingang } from '../kennzahlen';

/** Eine Wohnung, 800 € kalt und 200 € Vorauszahlung im Monat, das Jahr 2026. */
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

const miete = (teile: Partial<Zahlungseingang> = {}): Zahlungseingang => ({
  tag: '2026-12-31', betragCent: 300_000, mietverhaeltnisId: 'mv-eg', umfang: 'miete', vollstaendig: false,
  bestaetigtBis: '2026-03-31', ...teile,
});

describe('unter der Annahme „seit der letzten Bestätigung alles bezahlt“ (#1234)', () => {
  it('nimmt April und Mai als bezahlt an: 5.000 € gegen 5.000 € (Beispiel aus dem Issue)', () => {
    const e = haus();
    e.zahlungen = [miete()];
    const r = rechneObjekt(e);
    // Bestaetigt: bis Maerz 3.000 € gegen das Soll bis Maerz.
    expect(r.kennzahlen.istCent).toBe(300_000);
    expect(r.kennzahlen.sollBisHeuteCent).toBe(300_000);
    expect(r.unterAnnahme).not.toBeNull();
    expect(r.unterAnnahme!.kennzahlen.istCent).toBe(500_000);
    expect(r.unterAnnahme!.kennzahlen.sollBisHeuteCent).toBe(500_000);
    expect(r.unterAnnahme!.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(r.unterAnnahme!.angenommenAb).toBe('2026-04-01');
    // Der bestaetigte Stand bleibt, wie er war.
    expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
  });

  it('haelt einen zu niedrigen bestaetigten Betrag fest und nimmt nur die Monate danach an', () => {
    const e = haus();
    e.zahlungen = [miete({ betragCent: 250_000 })];
    const a = rechneObjekt(e).unterAnnahme!;
    expect(a.kennzahlen.istCent).toBe(450_000);
    expect(a.kennzahlen.abweichungVomSollCent).toBe(-50_000);
  });

  it('nimmt ohne jede Bestaetigung das ganze Soll bis heute als eingegangen an', () => {
    const r = rechneObjekt(haus());
    expect(r.kennzahlen.zahlungenErfasst).toBe(false);
    expect(r.kennzahlen.abweichungVomSollCent).toBeNull();
    const a = r.unterAnnahme!;
    expect(a.kennzahlen.istCent).toBe(500_000);
    expect(a.kennzahlen.sollBisHeuteCent).toBe(500_000);
    expect(a.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(a.angenommenAb).toBe('2026-01-01');
  });

  it('nimmt bei nur bestaetigter Vorauszahlung die Kaltmiete der begonnenen Monate an', () => {
    const e = haus();
    e.zahlungen = [{ tag: '2026-12-31', betragCent: 0, mietverhaeltnisId: 'mv-eg', umfang: 'vorauszahlung', vollstaendig: true }];
    const r = rechneObjekt(e);
    expect(r.kennzahlen.kaltmieteNichtErfasstCent).toBe(400_000);
    const a = r.unterAnnahme!;
    expect(a.kennzahlen.istCent).toBe(500_000);
    expect(a.kennzahlen.kaltmieteNichtErfasstCent).toBe(0);
    expect(a.angenommenAb).toBe('2026-01-01');
  });

  it('ist null, wenn bis heute alles bestaetigt ist', () => {
    const e = haus();
    e.zahlungen = [miete({ vollstaendig: true, betragCent: 0, bestaetigtBis: '2026-05-31' })];
    expect(rechneObjekt(e).unterAnnahme).toBeNull();
  });

  it('ist null in einem abgeschlossenen und ganz bestaetigten Jahr', () => {
    const e = haus();
    e.zeitraum = { von: '2025-01-01', bis: '2025-12-31' };
    e.heute = '2026-05-15';
    e.zahlungen = [miete({ tag: '2025-12-31', vollstaendig: true, betragCent: 0, bestaetigtBis: '2025-12-31' })];
    expect(rechneObjekt(e).unterAnnahme).toBeNull();
  });

  it('nimmt bei Einzelzahlungen der Bank nichts an', () => {
    const e = haus();
    e.zahlungen = [{ tag: '2026-01-03', betragCent: 100_000, mietverhaeltnisId: 'mv-eg', einzeln: true }];
    expect(rechneObjekt(e).unterAnnahme).toBeNull();
  });

  it('ist null ohne heute', () => {
    const e = haus();
    delete e.heute;
    expect(rechneObjekt(e).unterAnnahme).toBeNull();
  });

  it('nimmt nichts aus der Zeit vor dem Zeitraum an', () => {
    const e = haus();
    e.zahlungen = [miete({ betragCent: 0, bestaetigtBis: '2025-11-30' })];
    const a = rechneObjekt(e).unterAnnahme!;
    expect(a.angenommenAb).toBe('2026-01-01');
    expect(a.kennzahlen.istCent).toBe(500_000);
  });

  it('ist null, wenn das Jahr noch nicht begonnen hat', () => {
    const e = haus();
    e.zeitraum = { von: '2027-01-01', bis: '2027-12-31' };
    expect(rechneObjekt(e).unterAnnahme).toBeNull();
  });
});
