// Lohnkosten nach § 35a EStG: vom Blatt an die Kostenzeile, durch den
// Rechenkern, in den Brief. ADR 0379.
//
// Die Sollwerte des Rechenkerns sind von Hand gerechnet und am Beispiel der
// Objego-Abrechnung 2025/26 desselben Testhauses gehalten: Treppenhaus
// 856,80 € mit 642,60 € Lohnkosten, ein Drittel je Wohnung (Objego: 214,20 €),
// Rauchmelder-Wartung 23,74 € mit 23,74 € Lohnkosten, davon 14,24 € direkt
// einer Wohnung (Objego: 14,24 €).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  lohnart, lohnkostenDerPositionen, lohnkostenDerRechnung, lohnkostenJePosition, lohnkostenWieUmsatzsteuer,
} from '@/lib/lohnkosten';
import { pruefe as pruefeBeleg, type RohBeleg } from '@/lib/beleg/pruefung';
import { vorbelegungAus } from '@/lib/belegvorbelegung';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '@/lib/abrechnung/abrechnung';
import { fasseKostenzeilenZusammen } from '@/lib/abrechnung/zusammenfassen';
import type { EinheitFuerUmlage } from '@/lib/abrechnung/umlage';
import { lohnkostenhinweis, lohnkostenhinweisMitNetto, maengelMitKennung, mitLohnkostenDerRechnung, wasGeaendert } from '@/lib/server/bestaetigen';
import type { Angemeldet } from '@/lib/server/supabase';
import type { BestaetigungEingang } from '@/lib/vertrag';
import {
  abrechnungsdokument, lohnkostengruppen, LOHNKOSTEN_HINWEIS, LOHNKOSTEN_UNBAR, MESSDIENST_LOHNKOSTEN_SATZ, STANDARDTEXT_OBEN, STANDARDTEXT_UNTEN,
  type Abrechnungsdokumentdaten,
} from '@/lib/ausgang/betriebskostenabrechnung';

describe('Lohnkosten je Position (lohnkostenJePosition)', () => {
  const p = (kostenart_code: string | null, betrag_cent: number | null) => ({ kostenart_code, betrag_cent });

  it('nimmt die Lohnkosten der Zeilen, wo das Blatt sie an der Zeile nennt', () => {
    expect(lohnkostenJePosition([7140, undefined], 99_999, [p('gebaeudereinigung', 7140), p('gartenpflege', 5000)]))
      .toEqual([7140, null]);
  });

  it('gibt die Summe der einzigen Position', () => {
    expect(lohnkostenJePosition([], 2374, [p('rauchwarnmelder_wartung', 2374)])).toEqual([2374]);
  });

  it('verteilt die Summe ohne Rest bei mehreren Positionen derselben Kostenart', () => {
    // 100 Cent im Verhaeltnis 1:2 -> 33,33.. und 66,66..; der fehlende Cent
    // geht an den groesseren Bruchteil (66,66.. hat ,66 gegen ,33).
    expect(lohnkostenJePosition([], 100, [p('gebaeudereinigung', 1000), p('gebaeudereinigung', 2000)]))
      .toEqual([33, 67]);
  });

  it('verteilt nichts bei verschiedenen Kostenarten', () => {
    expect(lohnkostenJePosition([], 1000, [p('gebaeudereinigung', 5000), p('gartenpflege', 5000)]))
      .toEqual([null, null]);
  });

  it('laesst sich von einer Rabatt-Minuszeile nicht aufhalten: sie traegt 0 Lohn (wie Frage 59)', () => {
    // Rauchmelder-Wartung: fuenf Zeilen zu 4,20 €, 5 % Rabatt als eigene Minuszeile
    // derselben Kostenart, Lohn laut Blatt 21,00 € nur als Summe. Bis zum
    // 2026-10-18 verhinderte die Minuszeile die Verteilung (jede Zeile null).
    const zeilen = [...Array.from({ length: 5 }, () => p('rauchwarnmelder_wartung', 420)), p('rauchwarnmelder_wartung', -105)];
    expect(lohnkostenJePosition([], 2_100, zeilen)).toEqual([420, 420, 420, 420, 420, 0]);
    expect(lohnkostenJePosition([], 1_500, zeilen)).toEqual([300, 300, 300, 300, 300, 0]);
    // Ueber der Summe der positiven Zeilen gibt es keinen Wert.
    expect(lohnkostenJePosition([], 2_101, zeilen)).toEqual([null, null, null, null, null, null]);
    // Eine Leistungszeile und ihr Rabatt ohne Kostenart: die Zeile traegt den Lohn.
    expect(lohnkostenJePosition([], 2_100, [p('rauchwarnmelder_wartung', 2_100), p(null, -105)])).toEqual([2_100, 0]);
  });

  it('schaetzt nie und nimmt nichts ueber dem Betrag', () => {
    expect(lohnkostenJePosition([], undefined, [p('gebaeudereinigung', 5000)])).toEqual([null]);
    expect(lohnkostenJePosition([], 6000, [p('gebaeudereinigung', 5000)])).toEqual([null]);
    expect(lohnkostenJePosition([6000], undefined, [p('gebaeudereinigung', 5000)])).toEqual([null]);
  });

  it('ordnet Reinigung, Garten, Hausmeister und Winterdienst als haushaltsnah ein, anderes als Handwerk', () => {
    expect(['gebaeudereinigung', 'gartenpflege', 'hauswart', 'strassenreinigung'].map(lohnart))
      .toEqual(['haushaltsnah', 'haushaltsnah', 'haushaltsnah', 'haushaltsnah']);
    expect(['rauchwarnmelder_wartung', 'schornsteinfeger', 'heizung_wartung'].map(lohnart))
      .toEqual(['handwerk', 'handwerk', 'handwerk']);
  });
});

describe('Vom Blatt in die Vorbelegung', () => {
  const roh = (aenderung: Partial<RohBeleg> = {}): RohBeleg => ({
    dokumentart: 'rechnung',
    lieferant: 'Rauchmelder Service GmbH',
    rechnungsnummer: 'R-1',
    rechnungsdatum: '2025-11-03',
    bruttobetrag: '23,74',
    nettobetrag: null,
    ust_satz: null,
    positionen: [{
      bezeichnung: 'Wartung Rauchwarnmelder', betrag: '23,74',
      leistungszeitraum_von: '2025-11-03', leistungszeitraum_bis: '2025-11-03', fundstelle: 'Wartung Rauchwarnmelder 23,74',
    }],
    anmerkung: null,
    ...aenderung,
  });

  it('liest die Summe der Lohnkosten in Cent und gibt sie der einzigen Position', () => {
    const g = pruefeBeleg(roh({ lohnkosten_gesamt: '23,74', lohnkosten_fundstelle: 'Lohnkosten enthalten: 23,74 €' }));
    if (g.form !== 'rechnung') throw new Error('keine Rechnung');
    expect(g.lohnkostenGesamtCent).toBe(2374);
    const v = vorbelegungAus(g, {
      objekt_id: null, lieferant: g.lieferant, rechnungsnummer: g.rechnungsnummer, rechnungsdatum: g.rechnungsdatum,
      zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 2374, nettobetrag_cent: null, notiz: null,
    });
    expect(v?.entwurf.positionen[0].lohnkosten_cent).toBe(2374);
  });

  it('laesst Lohnkosten ueber dem Rechnungsbetrag weg', () => {
    const g = pruefeBeleg(roh({ lohnkosten_gesamt: '237,40' }));
    if (g.form !== 'rechnung') throw new Error('keine Rechnung');
    expect(g.lohnkostenGesamtCent).toBeUndefined();
  });

  it('traegt ohne Lohnkosten auf dem Blatt kein Feld', () => {
    const g = pruefeBeleg(roh());
    if (g.form !== 'rechnung') throw new Error('keine Rechnung');
    expect('lohnkostenGesamtCent' in g).toBe(false);
    expect('lohnkostenCent' in g.positionen[0]).toBe(false);
  });
});

describe('Bestaetigen', () => {
  const eingang = (lohnkosten_cent: number | null | undefined) => ({
    lieferant: 'X', rechnungsnummer: null, rechnungsdatum: '2025-11-03', zahlungsdatum: null, bezahlt_im_jahr: 2025,
    bruttobetrag_cent: 2374, nettobetrag_cent: null,
    positionen: [{
      kostenart_code: 'rauchwarnmelder_wartung', betrag_cent: 2374, leistungszeitraum_von: '2025-11-03',
      leistungszeitraum_bis: '2025-11-03', umlageschluessel: null,
      ...(lohnkosten_cent !== undefined ? { lohnkosten_cent } : {}),
    }],
  });
  const kennungen = (l: number | null | undefined) =>
    maengelMitKennung(eingang(l) as never).map((m) => m.kennung).filter((k) => k === 'lohnkosten_ueber_betrag' || k === 'kein_betrag');

  it('nimmt Lohnkosten bis zum Betrag an, auch keine', () => {
    expect(kennungen(2374)).toEqual([]);
    expect(kennungen(0)).toEqual([]);
    expect(kennungen(null)).toEqual([]);
    expect(kennungen(undefined)).toEqual([]);
  });

  it('haelt eingetragene Lohnkosten an einer gespeicherten Rechnung fuer eine Aenderung (Testlauf 2026-10-15)', () => {
    const ohne = eingang(undefined) as never;
    expect(wasGeaendert(ohne, eingang(1424) as never)).toBe('mehr');
    expect(wasGeaendert(eingang(1424) as never, eingang(1424) as never)).toBe('nichts');
    // Kein Feld und null sind dasselbe: keine Lohnkosten.
    expect(wasGeaendert(ohne, eingang(null) as never)).toBe('nichts');
  });

  it('weist Lohnkosten ueber dem Betrag und Kommabetraege ab', () => {
    expect(kennungen(2375)).toEqual(['lohnkosten_ueber_betrag']);
    expect(kennungen(12.5)).toEqual(['kein_betrag']);
  });
});

/**
 * Lohnkosten einmal je Rechnung (#1193). Sollwerte aus dem Issue: der
 * Schornsteinfeger mit zwei Zeilen derselben Kostenart (brutto 101,05 € und
 * 39,20 €), die Rauchmelder-Wartung mit einer Zeile.
 */
describe('Lohnkosten der Rechnung (#1193)', () => {
  const p = (kostenart_code: string | null, betrag_cent: number | null, lohnkosten_cent?: number | null) =>
    ({ kostenart_code, betrag_cent, ...(lohnkosten_cent !== undefined ? { lohnkosten_cent } : {}) });
  const schornstein = [p('schornsteinreinigung', 10_105), p('schornsteinreinigung', 3_920)];

  it('gibt jeder Zeile ihren ganzen Betrag, wenn alles Lohn ist', () => {
    expect(lohnkostenDerRechnung(14_025, schornstein)).toEqual({ ok: true, jePosition: [10_105, 3_920] });
  });

  it('verteilt einen Teilbetrag im Verhaeltnis der Betraege, auf den Cent genau', () => {
    const r = lohnkostenDerRechnung(2_239, schornstein);
    expect(r).toEqual({ ok: true, jePosition: [1_613, 626] });
    // 1.613 + 626 = 2.239.
  });

  it('verteilt bei verschiedenen Kostenarten nichts und sagt es', () => {
    expect(lohnkostenDerRechnung(2_000, [p('hauswart', 5_000), p('gartenpflege', 3_000)]))
      .toEqual({ ok: false, grund: 'je_position', summeCent: 2_000 });
  });

  it('laesst die Zeilen, wenn sie schon dieselbe Summe tragen, auch bei verschiedenen Kostenarten', () => {
    const zeilen = [p('hauswart', 5_000, 1_500), p('gartenpflege', 3_000, 500)];
    expect(lohnkostenDerRechnung(2_000, zeilen)).toEqual({ ok: true, jePosition: [1_500, 500] });
    // Ein Blatt, das den Lohn je Zeile anders nennt als im Verhaeltnis: Speichern ohne Aenderung bleibt so.
    expect(lohnkostenDerRechnung(2_239, [p('schornsteinreinigung', 10_105, 2_000), p('schornsteinreinigung', 3_920, 239)]))
      .toEqual({ ok: true, jePosition: [2_000, 239] });
  });

  it('gibt einer Rabatt-Minuszeile null Lohnkosten und zieht vom Lohn nichts ab (Frage 59)', () => {
    // Rauchmelder-Wartung: fuenf Zeilen zu 4,20 €, dazu 5 % Rabatt als eigene
    // Minuszeile derselben Kostenart (ADR 0402), Lohn laut Blatt 21,00 €. Bis
    // zum 2026-10-18 verhinderte die Minuszeile die Verteilung (je_position).
    const zeilen = [...Array.from({ length: 5 }, () => p('rauchmelder', 420)), p('rauchmelder', -105)];
    expect(lohnkostenDerRechnung(2_100, zeilen)).toEqual({ ok: true, jePosition: [420, 420, 420, 420, 420, 0] });
    // Ein Teilbetrag verteilt sich nur ueber die positiven Zeilen.
    expect(lohnkostenDerRechnung(1_500, zeilen)).toEqual({ ok: true, jePosition: [300, 300, 300, 300, 300, 0] });
    // Mehr als die positiven Zeilen zusammen bleibt ueber der Summe.
    expect(lohnkostenDerRechnung(2_101, zeilen)).toEqual({ ok: false, grund: 'ueber_summe', summeCent: 2_101 });
    // Eine Zeile und ihr Rabatt: die Zeile traegt den ganzen Lohn.
    expect(lohnkostenDerRechnung(2_100, [p('rauchmelder', 2_100), p(null, -105)])).toEqual({ ok: true, jePosition: [2_100, 0] });
  });

  it('eine Zeile traegt die Summe bis zu ihrem Betrag', () => {
    expect(lohnkostenDerRechnung(2_374, [p('rauchwarnmelder_wartung', 2_374)])).toEqual({ ok: true, jePosition: [2_374] });
    expect(lohnkostenDerRechnung(2_375, [p('rauchwarnmelder_wartung', 2_374)]))
      .toEqual({ ok: false, grund: 'ueber_summe', summeCent: 2_375 });
  });

  it('null Cent heisst keine Lohnkosten; Kommabetraege und negative weist sie ab', () => {
    expect(lohnkostenDerRechnung(0, [p('hauswart', 5_000, 100)])).toEqual({ ok: true, jePosition: [null] });
    expect(lohnkostenDerRechnung(12.5, schornstein)).toMatchObject({ ok: false, grund: 'kein_betrag' });
    expect(lohnkostenDerRechnung(-1, schornstein)).toMatchObject({ ok: false, grund: 'kein_betrag' });
    expect(lohnkostenDerRechnung(14_026, schornstein)).toMatchObject({ ok: false, grund: 'ueber_summe' });
  });

  it('die Summe fuer das Feld der Maske: nur Addition, null ohne Lohnkosten', () => {
    expect(lohnkostenDerPositionen([p('a', 1, 1_613), p('a', 1, 626), p('b', 1, null)])).toBe(2_239);
    expect(lohnkostenDerPositionen([p('a', 1), p('a', 1, null)])).toBeNull();
  });

  const eingang = (positionen: ReturnType<typeof p>[], lohnkosten_rechnung_cent?: number | null): BestaetigungEingang => ({
    lieferant: 'X', rechnungsnummer: null, rechnungsdatum: '2025-11-03', zahlungsdatum: null, bezahlt_im_jahr: 2025,
    bruttobetrag_cent: 14_025, nettobetrag_cent: null,
    ...(lohnkosten_rechnung_cent !== undefined ? { lohnkosten_rechnung_cent } : {}),
    positionen: positionen.map((x) => ({
      ...x, kostenart_code: x.kostenart_code ?? '', betrag_cent: x.betrag_cent ?? 0,
      leistungszeitraum_von: '2025-11-03', leistungszeitraum_bis: '2025-11-03', umlageschluessel: null,
    })),
  });

  it('am Server: verteilt vor dem Bestaetigen und schreibt das Feld der Rechnung nicht mit', () => {
    const r = mitLohnkostenDerRechnung(eingang(schornstein, 2_239));
    expect('positionen' in r && r.positionen.map((x) => x.lohnkosten_cent)).toEqual([1_613, 626]);
    expect('lohnkosten_rechnung_cent' in r).toBe(false);
    // Ohne das Feld bleibt der Rumpf, wie er ist.
    const ohne = eingang(schornstein);
    expect(mitLohnkostenDerRechnung(ohne)).toBe(ohne);
    // Null heisst: nicht geschickt, die Positionen gelten; 0 heisst: keine.
    const mitLohn = [p('schornsteinreinigung', 10_105, 1_613), p('schornsteinreinigung', 3_920, 626)];
    const leer = mitLohnkostenDerRechnung(eingang(mitLohn, null));
    expect('positionen' in leer && leer.positionen.map((x) => x.lohnkosten_cent)).toEqual([1_613, 626]);
    const keine = mitLohnkostenDerRechnung(eingang(mitLohn, 0));
    expect('positionen' in keine && keine.positionen.map((x) => x.lohnkosten_cent)).toEqual([null, null]);
  });

  it('am Server: sagt bei verschiedenen Kostenarten einmal, was zu tun ist', () => {
    const r = mitLohnkostenDerRechnung(eingang([p('hauswart', 5_000), p('gartenpflege', 3_000)], 2_000));
    expect(r).toMatchObject({
      ok: false, code: 'angaben_unvollstaendig',
      maengel_mit_kennung: [{ kennung: 'lohnkosten_je_position', feld: 'lohnkosten_rechnung_cent' }],
    });
    expect('maengel' in r && r.maengel).toEqual([
      'Die Lohnkosten von 20,00 € verteilen sich nicht von selbst auf diese Positionen. Tragen Sie sie je Position ein.',
    ]);
  });

  it('geprueft: nur die Lohnsumme geaendert ist eine Aenderung, ein zweites Speichern ohne Aenderung keine', () => {
    const gespeichert = mitLohnkostenDerRechnung(eingang(schornstein, 2_239)) as BestaetigungEingang;
    const geaendert = mitLohnkostenDerRechnung(eingang(
      gespeichert.positionen.map((x) => p(x.kostenart_code, x.betrag_cent, x.lohnkosten_cent)), 14_025,
    )) as BestaetigungEingang;
    expect(wasGeaendert(gespeichert, geaendert)).toBe('mehr');
    const nochmal = mitLohnkostenDerRechnung(eingang(
      geaendert.positionen.map((x) => p(x.kostenart_code, x.betrag_cent, x.lohnkosten_cent)), 14_025,
    )) as BestaetigungEingang;
    expect(wasGeaendert(geaendert, nochmal)).toBe('nichts');
  });
});

/**
 * Lohnkosten gleich Umsatzsteuer (#1193, Frage 5, Lasse 2026-10-16): der
 * Schornsteinfeger mit netto 117,86 €, brutto 140,25 €, Umsatzsteuer 22,39 €.
 */
describe('Lohnkosten wie die Umsatzsteuer (#1193)', () => {
  it('erkennt den Fall aus dem Testlauf und nur ihn', () => {
    expect(lohnkostenWieUmsatzsteuer(2_239, 14_025, 11_786)).toBe(true);
    expect(lohnkostenWieUmsatzsteuer(2_240, 14_025, 11_786)).toBe(false);
    expect(lohnkostenWieUmsatzsteuer(14_025, 14_025, 11_786)).toBe(false);
  });

  it('sagt nichts ohne Nettobetrag, ohne Lohn oder ohne Steuer', () => {
    expect(lohnkostenWieUmsatzsteuer(2_239, 14_025, null)).toBe(false);
    expect(lohnkostenWieUmsatzsteuer(null, 14_025, 11_786)).toBe(false);
    expect(lohnkostenWieUmsatzsteuer(0, 11_786, 11_786)).toBe(false);
  });

  it('am Server: ein Hinweis am Feld der Rechnung, keine Sperre', () => {
    const eingang = {
      lieferant: 'X', rechnungsnummer: null, rechnungsdatum: '2025-11-03', zahlungsdatum: null, bezahlt_im_jahr: 2025,
      bruttobetrag_cent: 14_025, nettobetrag_cent: 11_786,
      positionen: [10_105, 3_920].map((betrag_cent, i) => ({
        kostenart_code: 'schornsteinreinigung', betrag_cent, lohnkosten_cent: i === 0 ? 1_613 : 626,
        leistungszeitraum_von: '2025-11-03', leistungszeitraum_bis: '2025-11-03', umlageschluessel: null,
      })),
    } as BestaetigungEingang;
    expect(lohnkostenhinweis(eingang)).toEqual({
      lohnkosten_hinweis: {
        kennung: 'lohnkosten_wie_umsatzsteuer', werte: { lohnkosten: '22,39 €' }, feld: 'lohnkosten_rechnung_cent',
        satz: 'Die Lohnkosten von 22,39 € gleichen der Umsatzsteuer der Rechnung.',
      },
    });
    expect(lohnkostenhinweis({ ...eingang, nettobetrag_cent: null })).toEqual({});
    // Seit dem 2026-10-21: ohne bestaetigten Nettobetrag der aus der Lesung
    // (#1297). Der bestaetigte geht vor.
    expect(lohnkostenhinweis({ ...eingang, nettobetrag_cent: null }, 11_786)).toEqual(lohnkostenhinweis(eingang));
    expect(lohnkostenhinweis(eingang, 13_000)).toEqual(lohnkostenhinweis(eingang));
    expect(lohnkostenhinweis({ ...eingang, nettobetrag_cent: null }, 13_000)).toEqual({});
    expect(maengelMitKennung(eingang).map((m) => m.kennung)).not.toContain('lohnkosten_wie_umsatzsteuer');
  });

  it('am Server: ohne Nettobetrag aus der Maske der aus der Lesung (#1297)', async () => {
    const eingang = {
      lieferant: 'X', rechnungsnummer: null, rechnungsdatum: '2025-11-03', zahlungsdatum: null, bezahlt_im_jahr: 2025,
      bruttobetrag_cent: 14_025, nettobetrag_cent: null,
      positionen: [{
        kostenart_code: 'schornsteinreinigung', betrag_cent: 14_025, lohnkosten_cent: 2_239,
        leistungszeitraum_von: '2025-11-03', leistungszeitraum_bis: '2025-11-03', umlageschluessel: null,
      }],
    } as unknown as BestaetigungEingang;
    // Ein Client, der nur die juengste Lesung kennt, und mitzaehlt.
    const gefragt: string[] = [];
    const mitLesung = (vorschlag: unknown): Angemeldet => {
      const antwort = { data: [{ id: 'l-1', vorschlag, gelesen: null, verankerung: null, rohantwort: null }], error: null };
      const kette: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order', 'limit']) kette[m] = () => kette;
      kette.then = (fertig: (a: unknown) => unknown) => Promise.resolve(antwort).then(fertig);
      return { client: { from: (t: string) => { gefragt.push(t); return kette; } } } as unknown as Angemeldet;
    };
    const rechnung = { form: 'rechnung', nettobetragCent: 11_786, bruttobetragCent: 14_025 };

    expect(await lohnkostenhinweisMitNetto(mitLesung(rechnung), 'beleg-1', eingang))
      .toMatchObject({ lohnkosten_hinweis: { kennung: 'lohnkosten_wie_umsatzsteuer', werte: { lohnkosten: '22,39 €' } } });
    expect(await lohnkostenhinweisMitNetto(mitLesung({ ...rechnung, nettobetragCent: 13_000 }), 'beleg-1', eingang)).toEqual({});
    // Ohne Lohnkosten wird nichts gelesen.
    gefragt.length = 0;
    const ohneLohn = { ...eingang, positionen: [{ ...eingang.positionen[0], lohnkosten_cent: null }] } as BestaetigungEingang;
    expect(await lohnkostenhinweisMitNetto(mitLesung(rechnung), 'beleg-1', ohneLohn)).toEqual({});
    expect(gefragt).toEqual([]);
  });
});

describe('Rechenkern (Golden Test, ADR 0379)', () => {
  const JAHR = { von: '2025-08-01', bis: '2026-07-31' };
  const EINHEITEN: EinheitFuerUmlage[] = [
    { id: 'eg', wohnflaecheZehntel: 1810, miteigentumsanteil: 1 },
    { id: 'og', wohnflaecheZehntel: 1040, miteigentumsanteil: 1 },
    { id: 'dg', wohnflaecheZehntel: 760, miteigentumsanteil: 1 },
  ];
  const mv = (id: string, einheitId: string): Mietverhaeltnis => ({
    id, einheitId, bezeichnung: id, von: JAHR.von, bis: JAHR.bis,
    belegungen: [{ von: JAHR.von, bis: JAHR.bis, personenHundertstel: 200 }],
    vorauszahlungen: [{ abTag: JAHR.von, betriebskostenCent: 10_000, heizkostenCent: 0 }],
  });
  const MVS = [mv('a', 'eg'), mv('b', 'og'), mv('c', 'dg')];
  const ZEILEN: Kostenzeile[] = [
    { id: 'treppe', bezeichnung: 'Gebäudereinigung', betragCent: 85_680, schluessel: 'einheiten', lohnkostenCent: 64_260, lohnart: 'haushaltsnah' },
    { id: 'rwm', bezeichnung: 'Wartung Rauchwarnmelder', betragCent: 1_424, schluessel: 'direktzuordnung', vorgabe: { einheitId: 'og' }, lohnkostenCent: 1_424, lohnart: 'handwerk' },
    { id: 'grund', bezeichnung: 'Grundsteuer', betragCent: 97_581, schluessel: 'wohnflaeche' },
  ];

  it('gibt jedem Mieter den Teil der Lohnkosten, der seinem Anteil an den Kosten entspricht', () => {
    const e = rechneAbrechnung(JAHR, EINHEITEN, MVS, ZEILEN);
    const b = e.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'b')!;
    // Treppenhaus: 85.680 / 3 = 28.560 je Wohnung; Lohnkosten 64.260 * 28.560 / 85.680 = 21.420 (214,20 €).
    const treppe = b.zeilen.find((z) => z.kostenzeileId === 'treppe')!;
    expect(treppe.anteilCent).toBe(28_560);
    expect(treppe.lohnkostenGesamtCent).toBe(64_260);
    expect(treppe.lohnkostenAnteilCent).toBe(21_420);
    expect(treppe.lohnart).toBe('haushaltsnah');
    // Rauchmelder: ganz der Wohnung og; 1.424 * 1.424 / 1.424 = 1.424 (14,24 €).
    expect(b.zeilen.find((z) => z.kostenzeileId === 'rwm')!.lohnkostenAnteilCent).toBe(1_424);
    // Grundsteuer traegt keine Lohnkosten und kein Feld dazu.
    expect('lohnkostenAnteilCent' in b.zeilen.find((z) => z.kostenzeileId === 'grund')!).toBe(false);
    expect(b.lohnkostenJeArt).toEqual([{ art: 'haushaltsnah', anteilCent: 21_420 }, { art: 'handwerk', anteilCent: 1_424 }]);
  });

  it('aendert keinen Betrag: Lohnkosten sind ein Teil der Kosten', () => {
    const mit = rechneAbrechnung(JAHR, EINHEITEN, MVS, ZEILEN);
    const ohne = rechneAbrechnung(JAHR, EINHEITEN, MVS, ZEILEN.map(({ lohnkostenCent: _l, lohnart: _a, ...z }) => z));
    expect(mit.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual(ohne.jeMietverhaeltnis.map((m) => m.summeCent));
    expect(ohne.jeMietverhaeltnis.every((m) => !('lohnkostenJeArt' in m))).toBe(true);
  });

  it('bringt einer Wohnung ohne Anteil keine Lohnkosten', () => {
    const e = rechneAbrechnung(JAHR, EINHEITEN, MVS, ZEILEN);
    const a = e.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'a')!;
    expect(a.lohnkostenJeArt).toEqual([{ art: 'haushaltsnah', anteilCent: 21_420 }]);
  });

  it('weist Lohnkosten ueber dem Betrag ab', () => {
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, MVS, [{ ...ZEILEN[0], lohnkostenCent: 85_681 }])).toThrow(/Lohnkosten/);
  });

  it('addiert die Lohnkosten zusammengefasster Zeilen wie ihre Betraege', () => {
    const zwei = fasseKostenzeilenZusammen([
      { id: 'x', bezeichnung: 'Gebäudereinigung', betragCent: 50_000, schluessel: 'einheiten', lohnkostenCent: 30_000, lohnart: 'haushaltsnah' },
      { id: 'y', bezeichnung: 'Gebäudereinigung', betragCent: 35_680, schluessel: 'einheiten' },
    ] as Kostenzeile[], () => 'g');
    expect(zwei).toHaveLength(1);
    expect(zwei[0].betragCent).toBe(85_680);
    expect(zwei[0].lohnkostenCent).toBe(30_000);
    expect(zwei[0].lohnart).toBe('haushaltsnah');
  });
});

describe('Die Seite im Brief', () => {
  const daten = (aenderung: Partial<Abrechnungsdokumentdaten> = {}): Abrechnungsdokumentdaten => ({
    absender: { name: 'Muster GbR', anschrift: ['Uebungsweg 7', '34117 Uebungsstadt'], kontakt: [] },
    empfaenger: { namen: ['Anna Beispiel'], anschrift: ['Probestraße 12', '34117 Uebungsstadt'] },
    datum: '2026-10-15',
    objekt: { bezeichnung: 'Probestraße 12' },
    einheit: { bezeichnung: 'OG' },
    abrechnungszeitraum: { von: '2025-08-01', bis: '2026-07-31' },
    nutzungszeitraum: { von: '2025-08-01', bis: '2026-07-31' },
    tage: { zeitraum: 365, genutzt: 365 },
    zeilen: [
      { bezeichnung: 'Gebäudereinigung und Ungezieferbekämpfung', schluessel: 'einheiten', gesamtCent: 85_680, vorwegabzugCent: 0, umgelegtCent: 85_680, bezug: { gesamt: '3 Wohnungen', wohnung: '1' }, anteilCent: 28_560, lohnkosten: { gesamtCent: 64_260, anteilCent: 21_420, art: 'haushaltsnah' } },
      { bezeichnung: 'Wartung Rauchwarnmelder', schluessel: 'direktzuordnung', gesamtCent: 1_424, vorwegabzugCent: 0, umgelegtCent: 1_424, bezug: null, anteilCent: 1_424, lohnkosten: { gesamtCent: 1_424, anteilCent: 1_424, art: 'handwerk' } },
      { bezeichnung: 'Heizkosten', schluessel: 'externe_abrechnung', gesamtCent: 441_035, vorwegabzugCent: 0, umgelegtCent: 441_035, bezug: null, anteilCent: 149_738 },
    ],
    summeCent: 179_722,
    vorauszahlungBetriebskostenCent: 180_000,
    vorauszahlungHeizkostenCent: 0,
    vorauszahlungCent: 180_000,
    ergebnisCent: -278,
    zahlungskonto: { iban: 'DE89370400440532013000', inhaber: 'Muster GbR' },
    texte: { oben: STANDARDTEXT_OBEN, unten: STANDARDTEXT_UNTEN },
    ersetzt: null,
    zahlungszielTage: 30,
    lohnkostenJeArt: [{ art: 'haushaltsnah', anteilCent: 21_420 }, { art: 'handwerk', anteilCent: 1_424 }],
    ...aenderung,
  });
  const text = (d: Abrechnungsdokumentdaten) => JSON.stringify(abrechnungsdokument(d).content);

  it('steht als eigene Seite mit je Art einer Gruppe und der Summe des Rechenkerns', () => {
    const g = lohnkostengruppen(daten());
    expect(g.map((x) => [x.titel, x.zeilen.length, x.summeCent])).toEqual([
      ['Haushaltsnahe Dienstleistungen', 1, 21_420],
      ['Handwerkerleistungen', 1, 1_424],
    ]);
    const t = text(daten());
    expect(t).toContain('Ihre Lohnkosten nach § 35a EStG');
    expect(t).toContain('214,20 €');
    expect(t).toContain('642,60 €');
    // Der kurze Name aus ADR 0380 auch hier.
    expect(t).toContain('"Gebäudereinigung"');
    expect(t).toContain(MESSDIENST_LOHNKOSTEN_SATZ);
  });

  it('traegt die Angaben aus Rdnr. 26 und 27 des BMF-Schreibens und steht fuer sich (ADR 0381)', () => {
    const t = text(daten());
    // Zeitraum, Vermieter, Mieter, Objekt und Wohnung auf der Seite selbst.
    expect(t).toContain('Anlage zur Betriebskostenabrechnung für den Zeitraum 01.08.2025 bis 31.07.2026');
    expect(t).toContain('Muster GbR, Uebungsweg 7, 34117 Uebungsstadt');
    expect(t).toContain('Anna Beispiel, Probestraße 12, 34117 Uebungsstadt');
    expect(t).toContain('Probestraße 12, Wohnung OG');
    // Unbar gezahlt, getrennt nach Art mit Fundstelle, Gesamtbetrag neben den Lohnkosten.
    expect(t).toContain(LOHNKOSTEN_UNBAR);
    expect(t).toContain('Haushaltsnahe Dienstleistungen (§ 35a Abs. 2 Satz 1 Alt. 2 EStG)');
    expect(t).toContain('Handwerkerleistungen (§ 35a Abs. 3 EStG)');
    expect(t).toContain('"Gesamtbetrag"');
    expect(t).toContain('856,80 €');
    // Datum und Vermieter, und der Hinweis aus dem Muster woertlich.
    // Seit dem 2026-11-17 (Lasse): Ort und Datum, darunter der Vermieter.
    expect(t).toContain('"stack":["Uebungsstadt, 15.10.2026","Muster GbR"]');
    expect(t).not.toContain('15.10.2026 · Muster GbR');
    expect(t).toContain(LOHNKOSTEN_HINWEIS);
    expect(LOHNKOSTEN_HINWEIS).toContain('obliegt ausschließlich der zuständigen Finanzbehörde.');
  });

  it('entfaellt ohne Lohnkosten; dann steht der Satz zum Messdienst unter der Aufteilung', () => {
    const ohne = daten({ zeilen: daten().zeilen.map(({ lohnkosten: _l, ...z }) => z), lohnkostenJeArt: undefined });
    expect(lohnkostengruppen(ohne)).toEqual([]);
    const t = text(ohne);
    expect(t).not.toContain('§ 35a');
    expect(t).toContain(MESSDIENST_LOHNKOSTEN_SATZ);
  });

  it('nennt den Messdienst nicht, wenn es keine Kosten des Messdienstes gibt', () => {
    const d = daten({ zeilen: daten().zeilen.filter((z) => z.schluessel !== 'externe_abrechnung') });
    expect(text(d)).toContain('§ 35a');
    expect(text(d)).not.toContain(MESSDIENST_LOHNKOSTEN_SATZ);
  });
});

describe('Zeilen in der Pruefmaske zusammenfassen (ADR 0370)', () => {
  it('addiert die Lohnkosten der Zeilen', async () => {
    const { fasseZeilenZusammen, KALENDERJAHR } = await import('@/lib/rechnen');
    const zeile = (betrag: number, lohn: number | undefined, tag: string) => ({
      kostenart_code: 'gebaeudereinigung', betrag_cent: betrag, leistungszeitraum_von: tag, leistungszeitraum_bis: tag,
      umlageschluessel: null, einheit_id: null, klaerung_antwort: null, betraege_je_einheit: [],
      ...(lohn !== undefined ? { lohnkosten_cent: lohn } : {}),
    });
    const e = fasseZeilenZusammen([zeile(9520, 7140, '2025-09-08'), zeile(9520, 7140, '2025-10-08'), zeile(9520, undefined, '2025-11-08')] as never, KALENDERJAHR);
    // 71,40 € + 71,40 €; die dritte Zeile nennt keine Lohnkosten und traegt nichts bei.
    expect(JSON.stringify(e)).toContain('"lohnkosten_cent":14280');
  });

  it('zeigt die Zeile „Lohnkosten“ in der Maske und schickt sie mit', () => {
    const quelle = readFileSync(join(process.cwd(), 'components/rechnungsmaske.tsx'), 'utf8');
    expect(quelle).toContain('beschriftung: "Lohnkosten"');
    // Seit #1193 je Position, was der Kern aus dem Feld der Rechnung verteilt.
    expect(quelle).toContain('lohnkosten_cent: lohnFuer(p)');
  });
});
