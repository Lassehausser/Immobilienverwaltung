// Eine uebernommene eigene Abrechnung wieder oeffnen: Kostenart und Schluessel
// einer Zeile berichtigen, eine fehlende Zeile von Hand nachtragen (ADR 0309,
// Issue #732).
//
// Rein und ohne Datenbank: was an einer Berichtigung nicht stimmt
// (`berichtigungsmaengel`), was sie an den Zeilen aendert (`berichtigung`,
// `zeilenberichtigung`), welche Praxis daraus folgt (`praxisAusBerichtigung`)
// und die Rechenprobe danach (`rechenprobeDerZeilen`). Das Schreiben laeuft
// nur gegen eine echte Datenbank in der CI. Alle Texte sind erfunden
// (ADR 0018).

import { describe, expect, it } from 'vitest';
import {
  BEGRUENDUNG_BERICHTIGT, berichtigung, berichtigungsmaengel, praxisAusBerichtigung, rechenprobeDerZeilen,
  zeilenberichtigung, type GespeichertesBlatt,
} from '../lib/server/eigene-abrechnung.ts';

/** Das Blatt aus dem Testlauf vom 2026-10-05, verkuerzt: eine Zeile ohne Kostenart. */
function blatt(): GespeichertesBlatt {
  return {
    objekt_id: 'haus-1', einheit_id: null, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    vorauszahlung_cent: 300_000, saldo_cent: 50_000,
    positionen: [
      { kostenart_text: 'Grundsteuer', gesamt_cent: 23_078, betrag_einheit_cent: 23_078,
        kostenart_codes: ['grundsteuer'], schluessel: 'wohnflaeche', schluessel_text: 'Fläche', von_hand: false },
      { kostenart_text: 'Kosten Heizung / Warmwassererzeugung / Kaltwasser', gesamt_cent: 280_363, betrag_einheit_cent: 280_363,
        kostenart_codes: [], schluessel: null, schluessel_text: 'Direktzuord.', von_hand: false },
      { kostenart_text: 'Gartenpflege', gesamt_cent: 12_000, betrag_einheit_cent: 12_000,
        kostenart_codes: ['gartenpflege'], schluessel: 'wohnflaeche', schluessel_text: null, von_hand: true },
    ],
  };
}

const HEIZUNG = 'Kosten Heizung / Warmwassererzeugung / Kaltwasser';

describe('Was an einer Berichtigung der Zeilen nicht stimmt', () => {
  it('nimmt Kostenarten aus dem Katalog und einen Schluessel', () => {
    expect(berichtigungsmaengel(blatt(), {
      positionen: [{ kostenart_text: HEIZUNG, kostenart_codes: ['heizung', 'warmwasser', 'wasserversorgung'], schluessel: 'externe_abrechnung' }],
    })).toEqual([]);
  });

  it('weist eine unbekannte oder doppelte Kostenart und einen unbekannten Schluessel ab', () => {
    const m = berichtigungsmaengel(blatt(), {
      positionen: [{ kostenart_text: HEIZUNG, kostenart_codes: ['heizung', 'heizung', 'fantasie'], schluessel: 'irgendwie' as never }],
    });
    expect(m).toEqual([
      'Zeile 1: "fantasie" gibt es im Kostenartkatalog nicht.',
      'Zeile 1: eine Kostenart ist zweimal genannt.',
      'Zeile 1: "irgendwie" ist kein Schlüssel.',
    ]);
  });

  it('nimmt eine nachgetragene Zeile mit Betrag, Kostenart und Schluessel', () => {
    expect(berichtigungsmaengel(blatt(), {
      neue_positionen: [{ kostenart_text: '  Schornsteinfeger ', gesamt_cent: 8_900, kostenart_codes: ['schornsteinfeger'], schluessel: 'einheiten' }],
    })).toEqual([]);
  });

  it('weist eine nachgetragene Zeile ohne Bezeichnung, ohne Betrag, ohne Kostenart oder mit vorhandenem Text ab', () => {
    const m = berichtigungsmaengel(blatt(), {
      neue_positionen: [
        { kostenart_text: ' ', gesamt_cent: 100, kostenart_codes: ['aufzug'], schluessel: 'einheiten' },
        { kostenart_text: 'grundsteuer', gesamt_cent: 100, kostenart_codes: ['grundsteuer'], schluessel: 'wohnflaeche' },
        { kostenart_text: 'Aufzug', kostenart_codes: [], schluessel: null as never },
      ],
    });
    expect(m).toEqual([
      'Nachgetragene Zeile 1: die Bezeichnung fehlt.',
      'Nachgetragene Zeile 2: „grundsteuer“ steht schon auf dieser Abrechnung.',
      'Nachgetragene Zeile 3: es fehlt ein Betrag, der des ganzen Objekts oder der dieser Einheit.',
      'Nachgetragene Zeile 3: es fehlt die Kostenart.',
      'Nachgetragene Zeile 3: es fehlt der Schlüssel.',
    ]);
  });

  it('weist eine Zeile ab, die entfernt und zugleich berichtigt wird', () => {
    expect(berichtigungsmaengel(blatt(), {
      entfernte_positionen: ['Gartenpflege'], positionen: [{ kostenart_text: 'Gartenpflege', schluessel: 'einheiten' }],
    })).toEqual(['„Gartenpflege“ wird entfernt und zugleich berichtigt; beides zugleich geht nicht.']);
  });

  it('entfernt nur eine von Hand nachgetragene Zeile', () => {
    expect(berichtigungsmaengel(blatt(), { entfernte_positionen: ['Gartenpflege'] })).toEqual([]);
    expect(berichtigungsmaengel(blatt(), { entfernte_positionen: ['Grundsteuer', 'Gibt es nicht'] })).toEqual([
      '„Grundsteuer“ steht auf der Abrechnung und lässt sich nicht entfernen.',
      '"Gibt es nicht" steht nicht auf dieser Abrechnung.',
    ]);
  });
});

describe('Was eine Berichtigung an den Zeilen aendert', () => {
  it('traegt der vergessenen Zeile Kostenart und Schluessel nach, mit Feldabgleich', () => {
    const was = berichtigung(blatt(), {
      positionen: [{ kostenart_text: HEIZUNG, kostenart_codes: ['heizung', 'warmwasser'], schluessel: 'externe_abrechnung' }],
    }, new Map());
    expect(was.zuordnungen).toEqual([{ kostenart_text: HEIZUNG, codes: ['heizung', 'warmwasser'] }]);
    expect(was.schluessel).toEqual([{ kostenart_text: HEIZUNG, schluessel: 'externe_abrechnung' }]);
    expect(was.fuerPraxis).toEqual([{
      kostenart_text: HEIZUNG, codes: ['heizung', 'warmwasser'], schluessel: 'externe_abrechnung', schluessel_text: 'Direktzuord.',
      grundanteil_hundertstel: null,
    }]);
    expect(was.zeilen.map((z) => [z.feld, z.vorgeschlagen, z.eingegeben, z.ausgang])).toEqual([
      [`position.${HEIZUNG}.kostenart_codes`, null, 'heizung,warmwasser', 'ergaenzt'],
      [`position.${HEIZUNG}.schluessel`, null, 'externe_abrechnung', 'ergaenzt'],
    ]);
  });

  it('aendert nichts, wenn Kostenart und Schluessel wie gespeichert genannt sind', () => {
    const was = zeilenberichtigung(blatt(), {
      positionen: [{ kostenart_text: 'Grundsteuer', kostenart_codes: ['grundsteuer'], schluessel: 'wohnflaeche' }],
    });
    expect(was).toEqual({ zuordnungen: [], schluessel: [], neu: [], entfernt: [], fuerPraxis: [], verloren: [] });
  });

  it('meldet eine verlorene Kostenart nur, wenn keine andere Zeile sie weiter traegt', () => {
    const b = blatt();
    expect(zeilenberichtigung(b, { positionen: [{ kostenart_text: 'Grundsteuer', kostenart_codes: ['strassenreinigung'] }] }).verloren)
      .toEqual(['grundsteuer']);
    expect(zeilenberichtigung(b, {
      positionen: [{ kostenart_text: 'Grundsteuer', kostenart_codes: ['strassenreinigung'] }],
      neue_positionen: [{ kostenart_text: 'Grundsteuer B', gesamt_cent: 1, kostenart_codes: ['grundsteuer'], schluessel: 'wohnflaeche' }],
    }).verloren).toEqual([]);
    expect(zeilenberichtigung(b, { entfernte_positionen: ['Gartenpflege'] }).verloren).toEqual(['gartenpflege']);
  });

  it('nimmt eine nachgetragene Zeile mit getrimmtem Text in die Praxis und haelt sie im Feldabgleich fest', () => {
    const was = berichtigung(blatt(), {
      neue_positionen: [{ kostenart_text: ' Schornsteinfeger ', gesamt_cent: 8_900, kostenart_codes: ['schornsteinfeger'], schluessel: 'einheiten' }],
    }, new Map());
    expect(was.neu).toEqual([{ kostenart_text: 'Schornsteinfeger', gesamt_cent: 8_900, kostenart_codes: ['schornsteinfeger'], schluessel: 'einheiten' }]);
    expect(was.fuerPraxis).toEqual([{ kostenart_text: 'Schornsteinfeger', codes: ['schornsteinfeger'], schluessel: 'einheiten', schluessel_text: null }]);
    expect(was.zeilen.map((z) => z.feld)).toEqual([
      'position.Schornsteinfeger.gesamt_cent', 'position.Schornsteinfeger.kostenart_codes', 'position.Schornsteinfeger.schluessel',
    ]);
    expect(was.zeilen.every((z) => z.gelesen === null)).toBe(true);
  });

  it('haelt eine entfernte Zeile als geleert im Feldabgleich fest', () => {
    const was = berichtigung(blatt(), { entfernte_positionen: ['Gartenpflege'] }, new Map());
    expect(was.entfernt).toEqual(['Gartenpflege']);
    expect(was.zeilen.map((z) => [z.feld, z.ausgang])).toEqual([
      ['position.Gartenpflege.gesamt_cent', 'geleert'], ['position.Gartenpflege.betrag_einheit_cent', 'geleert'],
      ['position.Gartenpflege.kostenart_codes', 'geleert'], ['position.Gartenpflege.schluessel', 'geleert'],
    ]);
  });
});

describe('Die Praxis aus der Berichtigung (ADR 0309, Punkt 4)', () => {
  it('macht aus jeder Kostenart der Zeile eine Praxiszeile des Vermieters mit dem Blatt als Quelle', () => {
    const r = praxisAusBerichtigung(
      [{ kostenart_text: HEIZUNG, codes: ['heizung', 'warmwasser'], schluessel: 'externe_abrechnung', schluessel_text: 'Direktzuord.' }],
      null, 'blatt-1',
    );
    expect(r.ausgelassen).toEqual([]);
    expect(r.zeilen).toEqual([
      { kostenart_code: 'heizung', schluessel: 'externe_abrechnung', grundanteil_hundertstel: null, herkunft: 'vermieter', quelle_beleg_id: 'blatt-1', begruendung: BEGRUENDUNG_BERICHTIGT, einheit_id: null },
      { kostenart_code: 'warmwasser', schluessel: 'externe_abrechnung', grundanteil_hundertstel: null, herkunft: 'vermieter', quelle_beleg_id: 'blatt-1', begruendung: BEGRUENDUNG_BERICHTIGT, einheit_id: null },
    ]);
  });

  it('leitet ohne gewaehlten Schluessel aus "Direktzuord." ab und braucht fuer eine Direktzuordnung die Wohnung', () => {
    const zeile = [{ kostenart_text: 'Hausstrom', codes: ['allgemeinstrom'], schluessel: null, schluessel_text: 'Direktzuord.' }];
    expect(praxisAusBerichtigung(zeile, null, 'blatt-1').ausgelassen)
      .toEqual([{ kostenart_text: 'Hausstrom', kostenart_code: 'allgemeinstrom', grund: 'ohne_wohnung' }]);
    expect(praxisAusBerichtigung(zeile, 'wohnung-1', 'blatt-1').zeilen)
      .toEqual([expect.objectContaining({ kostenart_code: 'allgemeinstrom', schluessel: 'direktzuordnung', einheit_id: 'wohnung-1' })]);
  });

  it('reicht den Grundanteil der Zeile an die Praxis weiter', () => {
    const b = blatt();
    b.positionen[1].grundanteil_hundertstel = 3_000;
    const was = zeilenberichtigung(b, { positionen: [{ kostenart_text: HEIZUNG, kostenart_codes: ['heizung'], schluessel: 'verbrauch' }] });
    expect(praxisAusBerichtigung(was.fuerPraxis, null, 'blatt-1').zeilen)
      .toEqual([expect.objectContaining({ kostenart_code: 'heizung', schluessel: 'verbrauch', grundanteil_hundertstel: 3_000 })]);
  });

  it('nimmt dieselbe Kostenart einmal und nennt die zweite mit anderem Schluessel', () => {
    const r = praxisAusBerichtigung([
      { kostenart_text: 'Garten A', codes: ['gartenpflege'], schluessel: 'wohnflaeche', schluessel_text: null },
      { kostenart_text: 'Garten B', codes: ['gartenpflege'], schluessel: 'einheiten', schluessel_text: null },
    ], null, 'blatt-1');
    expect(r.zeilen).toHaveLength(1);
    expect(r.ausgelassen).toEqual([{ kostenart_text: 'Garten B', kostenart_code: 'gartenpflege', grund: 'doppelt' }]);
  });
});

describe('Die Rechenprobe nach dem Nachtragen (ADR 0309, Punkt 6)', () => {
  it('geht auf, wenn die Zeilen minus Vorauszahlung das Ergebnis ergeben', () => {
    expect(rechenprobeDerZeilen([230_000, 120_000], 300_000, 50_000)).toBe(true);
    expect(rechenprobeDerZeilen([230_000], 300_000, 50_000)).toBe(false);
  });

  it('ist nicht pruefbar, wenn ein Betrag, die Vorauszahlung oder das Ergebnis fehlt', () => {
    expect(rechenprobeDerZeilen([230_000, null], 300_000, 50_000)).toBeNull();
    expect(rechenprobeDerZeilen([230_000], null, 50_000)).toBeNull();
    expect(rechenprobeDerZeilen([], 300_000, 50_000)).toBeNull();
  });
});
