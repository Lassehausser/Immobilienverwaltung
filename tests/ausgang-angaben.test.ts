// Was aus Stammdaten und Stand auf das Dokument an den Mieter kommt.
// ADR 0246. Ohne Datenbank; Namen und Anschriften erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import {
  ausgangsmaengel, bezugText, empfaenger, fristhinweis, gleicherName, kontoinhaberAbweichung, MANGELSATZ,
  nichtDruckbarMangel, type Bezugsangaben,
} from '@/lib/ausgang/angaben';

const basis: Omit<Bezugsangaben, 'schluessel' | 'gesamt' | 'wohnung'> = { personenSkala: 100, zeitraumTage: 365 };

describe('bezugText', () => {
  it('Wohnflaeche in m² mit einer Nachkommastelle', () => {
    expect(bezugText({ ...basis, schluessel: 'wohnflaeche', gesamt: 4800, wohnung: 1205 }))
      .toEqual({ gesamt: '480,0 m²', wohnung: '120,5 m²' });
    expect(bezugText({ ...basis, schluessel: 'wohnflaeche', gesamt: 123_450, wohnung: 705 })?.gesamt).toBe('12.345,0 m²');
  });

  it('Wohnungen als Anzahl', () => {
    expect(bezugText({ ...basis, schluessel: 'einheiten', gesamt: 4, wohnung: 1 }))
      .toEqual({ gesamt: '4 Wohnungen', wohnung: '1' });
  });

  it('Verbrauch in Kubikmetern laut Ablesung, gespeichert in Litern (ADR 0289)', () => {
    expect(bezugText({ ...basis, schluessel: 'verbrauch', gesamt: 130_000, wohnung: 42_500 }))
      .toEqual({ gesamt: '130 m³ laut Ablesung', wohnung: '42,5 m³' });
    expect(bezugText({ ...basis, schluessel: 'verbrauch', gesamt: 1_234_125, wohnung: 0 }))
      .toEqual({ gesamt: '1.234,125 m³ laut Ablesung', wohnung: '0 m³' });
  });

  it('ganze Personen ohne Nachkomma und ohne „im Mittel“ (Lasse, 2026-11-17, #1763)', () => {
    // Je Wohnung eine Person das ganze Jahr, die Werkstatt ausgenommen: 1 von 2.
    expect(bezugText({ ...basis, schluessel: 'personen', gesamt: 73_000, wohnung: 36_500 }))
      .toEqual({ gesamt: '2 Personen', wohnung: '1' });
    expect(bezugText({ ...basis, schluessel: 'personen', gesamt: 36_500, wohnung: 36_500 }))
      .toEqual({ gesamt: '1 Person', wohnung: '1' });
  });

  it('nach Anzahl mit dem, was gezaehlt wird (ADR 0510)', () => {
    expect(bezugText({
      ...basis, schluessel: 'direktzuordnung', gesamt: 5, wohnung: 3, anteileHerkunft: 'hand', anteileBezeichnung: 'Rauchwarnmelder',
    })).toEqual({ gesamt: '5', wohnung: '3', anzahl: 'Rauchwarnmelder' });
  });

  it('Personen im Mittel des Zeitraums, auf ein Zehntel gerundet', () => {
    // 73.000 Personentage-Hundertstel / (100 × 365) = 2,0; 54.900 / 36.500 = 1,504 -> 1,5.
    expect(bezugText({ ...basis, schluessel: 'personen', gesamt: 127_900, wohnung: 54_900 }))
      .toEqual({ gesamt: '3,5 Personen im Mittel', wohnung: '1,5' });
  });

  it('Personen ohne Skala (alter Stand) ergeben keine Angabe', () => {
    expect(bezugText({ ...basis, personenSkala: undefined, schluessel: 'personen', gesamt: 1, wohnung: 1 })).toBeNull();
  });

  it('Miteigentumsanteile aus den Stammdaten, nicht die gekuerzten Gewichte', () => {
    expect(bezugText({
      ...basis, schluessel: 'miteigentumsanteile', gesamt: 143, wohnung: 83,
      miteigentum: { gesamt: 3_575_000, wohnung: 2_075_000 },
    })).toEqual({ gesamt: '357,5 Anteilen', wohnung: '207,5' });
  });

  it('Miteigentumsanteile aus dem Stand, wenn die Stammdaten seither ein anderes Verhaeltnis haben', () => {
    // Gerechnet mit 83 von 143; heute steht 200 von 357,5 in den Stammdaten.
    expect(bezugText({
      ...basis, schluessel: 'miteigentumsanteile', gesamt: 143, wohnung: 83,
      miteigentum: { gesamt: 3_575_000, wohnung: 2_000_000 },
    })).toEqual({ gesamt: '143 Anteilen', wohnung: '83' });
  });

  it('nennt die Anteile des Hauses und sagt, dass der Betrag schon geteilt ist (#784, Weg b)', () => {
    // Eine Wohnung des Vermieters, 207 von 1.000 im Haus.
    expect(bezugText({
      ...basis, schluessel: 'miteigentumsanteile', gesamt: 1, wohnung: 1,
      miteigentum: { gesamt: 2_070_000, wohnung: 2_070_000, haus: 10_000_000 },
    })).toEqual({
      gesamt: '1.000 Anteilen am Haus', wohnung: '207',
      hinweis: 'Die Kosten sind schon der Anteil Ihrer Wohnung laut Hausgeldabrechnung',
    });
    // Zwei Wohnungen des Vermieters: geteilt wird zwischen ihnen (ADR 0230).
    expect(bezugText({
      ...basis, schluessel: 'miteigentumsanteile', gesamt: 357, wohnung: 207,
      miteigentum: { gesamt: 3_570_000, wohnung: 2_070_000, haus: 10_000_000 },
    })).toEqual({
      gesamt: '357 Anteilen (das Haus hat 1.000)', wohnung: '207',
      hinweis: 'Die Kosten sind schon der Anteil dieser 357 Anteile laut Hausgeldabrechnung',
    });
    // Ohne Anteile des Hauses, oder wenn sie nicht groesser sind: wie bisher.
    expect(bezugText({
      ...basis, schluessel: 'miteigentumsanteile', gesamt: 1, wohnung: 1,
      miteigentum: { gesamt: 2_070_000, wohnung: 2_070_000 },
    })).toEqual({ gesamt: '207 Anteilen', wohnung: '207' });
  });

  it('keine Angabe ohne Groesse oder bei einem Stand von vor dem 2026-10-01', () => {
    expect(bezugText({ ...basis, schluessel: 'direktzuordnung', gesamt: null, wohnung: null })).toBeNull();
    expect(bezugText({ ...basis, schluessel: 'wohnflaeche', gesamt: undefined, wohnung: undefined })).toBeNull();
    expect(bezugText({ ...basis, schluessel: 'externe_abrechnung', gesamt: 5, wohnung: 1 })).toBeNull();
  });
});

describe('empfaenger', () => {
  const mieter = [
    { vorname: 'Anna', nachname: 'Beispiel', adresse_nach_auszug: null },
    { vorname: 'Bernd', nachname: 'Beispiel', adresse_nach_auszug: null },
  ];
  const wohnungsanschrift = ['Probestraße 12', '34117 Uebungsstadt'];

  it('geht an die Wohnung, solange kein Auszug erklaert ist', () => {
    expect(empfaenger({ mieter, wohnungsanschrift, ende: null, datum: '2026-10-01' }))
      .toEqual({ ok: true, namen: ['Anna Beispiel', 'Bernd Beispiel'], anschrift: wohnungsanschrift });
  });

  it('geht an die Wohnung, wenn das Ende noch nicht erreicht ist', () => {
    expect(empfaenger({ mieter, wohnungsanschrift, ende: '2026-12-31', datum: '2026-10-01' }))
      .toMatchObject({ ok: true, anschrift: wohnungsanschrift });
  });

  it('verlangt die Anschrift nach Auszug, wenn der Mieter ausgezogen ist, und raet sie nie', () => {
    const an = empfaenger({ mieter, wohnungsanschrift, ende: '2026-06-30', datum: '2026-10-01' });
    expect(an).toEqual({
      ok: false,
      mangel: 'Anna Beispiel und Bernd Beispiel sind ausgezogen. Tragen Sie die Anschrift nach dem Auszug ein, damit die Abrechnung ankommt.',
      // Seit ADR 0316, Punkt 1: die Art und die Kennungen; diese Mieter tragen keine.
      art: 'anschrift_nach_auszug',
      mieter: [],
      ende: '2026-06-30',
    });
  });

  it('nimmt die Anschrift nach Auszug, zeilenweise oder mit Kommas', () => {
    const mit = [{ ...mieter[0], adresse_nach_auszug: 'Gartenweg 3, 79100 Freiburg' }, mieter[1]];
    expect(empfaenger({ mieter: mit, wohnungsanschrift, ende: '2026-06-30', datum: '2026-10-01' }))
      .toEqual({ ok: true, namen: ['Anna Beispiel', 'Bernd Beispiel'], anschrift: ['Gartenweg 3', '79100 Freiburg'] });
  });

  it('ohne Namen entsteht kein Dokument', () => {
    expect(empfaenger({ mieter: [], wohnungsanschrift, ende: null, datum: '2026-10-01' }).ok).toBe(false);
  });
});

// --- ADR 0316 ---------------------------------------------------------------

const MIT_KENNUNG = [
  { id: 'm-anna', vorname: 'Anna', nachname: 'Beispiel', adresse_nach_auszug: null },
  { id: 'm-bernd', vorname: 'Bernd', nachname: 'Beispiel', adresse_nach_auszug: null },
];
const WOHNUNG = ['Probestraße 12', '34117 Uebungsstadt'];

describe('Ausweg: nach dem Auszug an die bisherige Anschrift der Wohnung (ADR 0316, Punkt 3)', () => {
  it('der Mangel entfaellt, und Empfaenger ist die Anschrift der Wohnung', () => {
    expect(empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: '2026-06-30', datum: '2026-10-01', anWohnungsanschrift: true }))
      .toEqual({ ok: true, namen: ['Anna Beispiel', 'Bernd Beispiel'], anschrift: WOHNUNG });
  });

  it('eine eingetragene Anschrift geht der Wahl vor', () => {
    const mit = [{ ...MIT_KENNUNG[0], adresse_nach_auszug: 'Gartenweg 3\n79100 Freiburg' }, MIT_KENNUNG[1]];
    expect(empfaenger({ mieter: mit, wohnungsanschrift: WOHNUNG, ende: '2026-06-30', datum: '2026-10-01', anWohnungsanschrift: true }))
      .toMatchObject({ ok: true, anschrift: ['Gartenweg 3', '79100 Freiburg'] });
  });

  it('ohne die Wahl bleibt der Mangel, mit allen Mietern und dem Ende', () => {
    expect(empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: '2026-06-30', datum: '2026-10-01', anWohnungsanschrift: false }))
      .toMatchObject({ ok: false, art: 'anschrift_nach_auszug', mieter: ['m-anna', 'm-bernd'], ende: '2026-06-30' });
  });

  it('ohne Ende kein Mangel, wie bisher, mit und ohne Wahl', () => {
    for (const anWohnungsanschrift of [undefined, false, true]) {
      expect(empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: null, datum: '2026-10-01', anWohnungsanschrift }))
        .toEqual({ ok: true, namen: ['Anna Beispiel', 'Bernd Beispiel'], anschrift: WOHNUNG });
    }
  });

  it('ein Ende am Tag des Dokuments ist noch kein Auszug', () => {
    expect(empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: '2026-10-01', datum: '2026-10-01' }).ok).toBe(true);
  });
});

describe('Jeder Mangel beim Erzeugen hat seine Kennung (ADR 0316, Punkt 1)', () => {
  const mv = 'mv-1';
  const objekt = 'haus-1';
  const gut = empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: null, datum: '2026-10-01' });

  it('profil_fehlt, und ohne Profil wird nach dem Konto nicht gefragt', () => {
    expect(ausgangsmaengel({ profil: false, zahlungskonto: false, empfaenger: gut, objekt, mietverhaeltnis: mv }))
      .toEqual([{ art: 'profil_fehlt', satz: 'Ihr Profil fehlt. Ohne Absender entsteht kein Dokument.' }]);
  });

  it('kein_zahlungskonto mit dem Objekt, an dem es fehlen kann', () => {
    expect(ausgangsmaengel({ profil: true, zahlungskonto: false, empfaenger: gut, objekt, mietverhaeltnis: mv }))
      .toEqual([{
        art: 'kein_zahlungskonto', objekt,
        satz: 'Es ist kein Bankkonto hinterlegt, weder in den Profildaten noch an diesem Objekt.',
      }]);
  });

  it('kein_mieter mit dem Mietverhaeltnis und den Mietern ohne Namen', () => {
    const ohneNamen = empfaenger({
      mieter: [{ id: 'm-leer', vorname: ' ', nachname: '', adresse_nach_auszug: null }],
      wohnungsanschrift: WOHNUNG, ende: null, datum: '2026-10-01',
    });
    expect(ausgangsmaengel({ profil: true, zahlungskonto: true, empfaenger: ohneNamen, objekt, mietverhaeltnis: mv }))
      .toEqual([{
        art: 'kein_mieter', mietverhaeltnis: mv, mieter: ['m-leer'],
        satz: 'Zu diesem Mietverhältnis ist kein Mieter mit Namen erfasst.',
      }]);
  });

  it('anschrift_nach_auszug mit dem Mietverhaeltnis, allen Mietern und dem Ende', () => {
    const ausgezogen = empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: '2026-06-30', datum: '2026-10-01' });
    expect(ausgangsmaengel({ profil: true, zahlungskonto: true, empfaenger: ausgezogen, objekt, mietverhaeltnis: mv }))
      .toEqual([{
        art: 'anschrift_nach_auszug', mietverhaeltnis: mv, mieter: ['m-anna', 'm-bernd'], ende: '2026-06-30',
        satz: 'Anna Beispiel und Bernd Beispiel sind ausgezogen. Tragen Sie die Anschrift nach dem Auszug ein, damit die Abrechnung ankommt.',
      }]);
  });

  it('nicht_druckbar mit den Zeichen', () => {
    expect(nichtDruckbarMangel(['☃', '→'])).toEqual({
      art: 'nicht_druckbar', zeichen: ['☃', '→'],
      satz: 'Diese Zeichen lassen sich nicht drucken: ☃ →. Ändern Sie die Angabe, in der sie stehen.',
    });
  });

  it('nichts fehlt: leer', () => {
    expect(ausgangsmaengel({ profil: true, zahlungskonto: true, empfaenger: gut, objekt, mietverhaeltnis: mv })).toEqual([]);
  });

  /* Die alte Form `maengel` ist die Liste der Saetze. Sie bleibt Wort fuer
     Wort und in der Reihenfolge von vorher: Konto, dann Empfaenger. Die Saetze
     stehen hier ausgeschrieben, nicht aus MANGELSATZ, damit eine Aenderung
     dort auffaellt. */
  it('die Saetze sind die von vorher, in derselben Reihenfolge', () => {
    const ausgezogen = empfaenger({ mieter: MIT_KENNUNG, wohnungsanschrift: WOHNUNG, ende: '2026-06-30', datum: '2026-10-01' });
    expect(ausgangsmaengel({ profil: true, zahlungskonto: false, empfaenger: ausgezogen, objekt, mietverhaeltnis: mv })
      .map((m) => m.satz)).toEqual([
      'Es ist kein Bankkonto hinterlegt, weder in den Profildaten noch an diesem Objekt.',
      'Anna Beispiel und Bernd Beispiel sind ausgezogen. Tragen Sie die Anschrift nach dem Auszug ein, damit die Abrechnung ankommt.',
    ]);
    expect(MANGELSATZ.profil_fehlt).toBe('Ihr Profil fehlt. Ohne Absender entsteht kein Dokument.');
  });
});

describe('fristhinweis (warnen, nicht sperren)', () => {
  const frist = '2026-12-31';
  it('schweigt vor dem Ende der Frist', () => {
    expect(fristhinweis({ fristEnde: frist, heute: '2026-12-31', ergebnisCent: 5_000, bisherCent: null })).toBeNull();
  });
  it('schweigt bei einem Guthaben oder einer kleineren Nachzahlung', () => {
    expect(fristhinweis({ fristEnde: frist, heute: '2027-02-01', ergebnisCent: -5_000, bisherCent: null })).toBeNull();
    expect(fristhinweis({ fristEnde: frist, heute: '2027-02-01', ergebnisCent: 3_000, bisherCent: 5_000 })).toBeNull();
  });
  it('warnt bei einer Nachzahlung nach der Frist, wenn noch nichts versendet war', () => {
    expect(fristhinweis({ fristEnde: frist, heute: '2027-02-01', ergebnisCent: 100, bisherCent: null }))
      .toMatch(/^Die Frist für diese Abrechnung endete am 31\.12\.2026\. Nach § 556 Abs\. 3 BGB/);
  });
  it('warnt, wenn eine Korrektur nach der Frist mehr verlangt als bisher', () => {
    expect(fristhinweis({ fristEnde: frist, heute: '2027-02-01', ergebnisCent: 6_000, bisherCent: 5_000 })).not.toBeNull();
    // Ein frueheres Guthaben zaehlt als null: jede Nachzahlung ist dann mehr.
    expect(fristhinweis({ fristEnde: frist, heute: '2027-02-01', ergebnisCent: 1, bisherCent: -2_000 })).not.toBeNull();
  });
});

describe('Kontoinhaber und Absender (#1196): dieselbe Regel wie die Bankzeile im Brief', () => {
  it('Sollwert 1: andere Reihenfolge der Namen ist eine Abweichung', () => {
    expect(kontoinhaberAbweichung('A und B eGbR', { kontoinhaber: 'B und A eGbR' }))
      .toEqual({ absender: 'A und B eGbR', kontoinhaber: 'B und A eGbR' });
  });
  it('Sollwert 2: nur Gross- und Kleinschreibung oder doppelte Leerzeichen anders: keine', () => {
    expect(kontoinhaberAbweichung('A und B eGbR', { kontoinhaber: 'a und  b EGBR' })).toBeNull();
    expect(gleicherName(' Muster  GbR ', 'muster gbr')).toBe(true);
  });
  it('Sollwert 3: kein Kontoinhaber eingetragen oder kein Konto: keine, der Absender gilt', () => {
    expect(kontoinhaberAbweichung('A und B eGbR', { kontoinhaber: null })).toBeNull();
    expect(kontoinhaberAbweichung('A und B eGbR', { kontoinhaber: '  ' })).toBeNull();
    expect(kontoinhaberAbweichung('A und B eGbR', null)).toBeNull();
  });
});
