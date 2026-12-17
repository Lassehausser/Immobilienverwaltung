// Die Gegenrichtung der Gegenrechnung (Issue #137).
//
// Geordnet nach dem, was schiefgehen kann. Der wichtigste Fall ist der
// unscheinbarste: eine Luecke von wenigen Cent darf nicht verschluckt werden,
// denn an ihr ist eine vergessene Zeile zu erkennen.

import { describe, expect, it } from 'vitest';
import { nettobetragDerLesung, zeilenluecke, zeilensummen } from '@/lib/zeilensumme';

describe('Wenn nichts zu melden ist', () => {
  it('schweigt bei einer aufgehenden Summe', () => {
    expect(zeilenluecke([800_00, 96_40], 896_40)).toBeNull();
  });

  it('schweigt, wenn die Zeilen mehr ergeben', () => {
    // Darum kuemmert sich der Mangel in bestaetigen.ts, und der sperrt.
    // Zwei Meldungen zu einer Sache waeren eine zu viel.
    expect(zeilenluecke([900_00], 896_40)).toBeNull();
  });

  it('schweigt ohne Zeilen', () => {
    // Ein Beleg ohne Positionen ist schon ein Mangel.
    expect(zeilenluecke([], 896_40)).toBeNull();
  });

  it('schweigt ohne Rechnungsbetrag', () => {
    expect(zeilenluecke([800_00], null)).toBeNull();
  });

  it('schweigt, wenn eine Zeile keinen Betrag hat', () => {
    // Eine Summe ueber ein Loch ist keine Summe. Lieber kein Hinweis als
    // einer, der eine Luecke meldet, die nur die fehlende Angabe ist.
    expect(zeilenluecke([800_00, null], 896_40)).toBeNull();
  });
});

describe('Wenn die Zeilen darunter bleiben', () => {
  it('nennt Summe, Betrag und Differenz', () => {
    expect(zeilenluecke([800_00], 896_40)).toEqual({
      summeCent: 800_00, betragCent: 896_40, luecke: 96_40,
    });
  });

  it('meldet auch einen einzigen Cent', () => {
    /* Der Fall, an dem sich entscheidet, ob die Regel etwas taugt. Eine
       Toleranz verschluckt genau die kleinen Luecken, an denen eine
       vergessene Zeile zu erkennen ist -- und Cent sind ganze Zahlen, es gibt
       hier keine Rundung zu verzeihen. → Regel 1, ADR 0004 */
    expect(zeilenluecke([896_39], 896_40)?.luecke).toBe(1);
  });

  it('rechnet die halbe Rechnung vor', () => {
    // Der gefaehrliche Fall: ein mehrseitiges Blatt, beim Trennen
    // auseinandergerissen. Blatt eins traegt die Haelfte der Zeilen.
    expect(zeilenluecke([120_00, 84_00], 412_50)).toEqual({
      summeCent: 204_00, betragCent: 412_50, luecke: 208_50,
    });
  });

  it('kommt mit einer Gutschrift in den Zeilen zurecht', () => {
    expect(zeilenluecke([900_00, -100_00], 896_40)?.luecke).toBe(96_40);
  });
});

// Issue #799: die Zusammenfassung nach dem Speichern zeigt Summe und Rest.
describe('zeilensummen', () => {
  it('zaehlt die Zeilen und nennt, was vom Gesamtbetrag nicht in ihnen steht', () => {
    expect(zeilensummen([{ betrag_cent: 400_000 }, { betrag_cent: 37_479 }], 544_410))
      .toEqual({ summe_positionen_cent: 437_479, nicht_uebernommen_cent: 106_931 });
  });
  it('steht auch bei 0 da', () => {
    expect(zeilensummen([{ betrag_cent: 100 }], 100)).toEqual({ summe_positionen_cent: 100, nicht_uebernommen_cent: 0 });
  });
  it('ohne Zeile nichts, ohne Gesamtbetrag kein Rest', () => {
    expect(zeilensummen([], 100)).toEqual({ summe_positionen_cent: null, nicht_uebernommen_cent: null });
    expect(zeilensummen([{ betrag_cent: 100 }], null)).toEqual({ summe_positionen_cent: 100, nicht_uebernommen_cent: null });
  });
});

// ADR 0358, Punkt 7: ein getippter Netto-Betrag wird nicht umgerechnet, aber
// der Hinweis sagt, dass die Zeilen genau den Betrag ohne Umsatzsteuer
// ergeben. Der Fall des Laufs vom 2026-10-12: 84,92 + 32,94 = 117,86 netto,
// die Rechnung nennt 140,25.
describe('Die Zeilen ergeben den Betrag ohne Umsatzsteuer', () => {
  it('dann traegt die Luecke die Art ohne_umsatzsteuer, mit denselben Zahlen', () => {
    expect(zeilenluecke([84_92, 32_94], 140_25, 117_86)).toEqual({
      summeCent: 117_86, betragCent: 140_25, luecke: 22_39, art: 'ohne_umsatzsteuer',
    });
  });

  it('trifft die Summe den Nettobetrag nicht, bleibt es eine Luecke der Erfassung', () => {
    expect(zeilenluecke([84_92], 140_25, 117_86)).toEqual({ summeCent: 84_92, betragCent: 140_25, luecke: 55_33 });
  });

  it('ohne Nettobetrag keine Aussage dazu', () => {
    expect(zeilenluecke([84_92, 32_94], 140_25)).toEqual({ summeCent: 117_86, betragCent: 140_25, luecke: 22_39 });
    expect(zeilenluecke([84_92, 32_94], 140_25, null)?.art).toBeUndefined();
  });

  it('ohne Luecke kein Hinweis, auch wenn der Nettobetrag gleich dem Rechnungsbetrag ist', () => {
    expect(zeilenluecke([100_00], 100_00, 100_00)).toBeNull();
  });
});

describe('nettobetragDerLesung', () => {
  it('der gelesene Nettobetrag, wenn es ihn gibt', () => {
    expect(nettobetragDerLesung(117_86, 140_25, [])).toBe(117_86);
    expect(nettobetragDerLesung(117_86, 140_25, [22_00])).toBe(117_86);
  });

  it('sonst der Rechnungsbetrag minus die gelesene Umsatzsteuer', () => {
    expect(nettobetragDerLesung(null, 140_25, [22_39])).toBe(117_86);
    expect(nettobetragDerLesung(undefined, 107_00, [5_00, 2_00])).toBe(100_00);
  });

  it('null, wenn sich nichts sagen laesst', () => {
    expect(nettobetragDerLesung(null, 140_25, [])).toBeNull();
    expect(nettobetragDerLesung(null, null, [22_39])).toBeNull();
    expect(nettobetragDerLesung(null, 140_25, [22_39, null])).toBeNull();
  });
});
