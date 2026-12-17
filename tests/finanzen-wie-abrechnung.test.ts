// Die Finanzen zaehlen Kosten wie die Abrechnung. ADR 0398, Issues #702 und #750.
//
// Gemessen wird am Server (`ladeFinanzuebersicht`) gegen einen Nachbau der
// Datenbank, der die Filter der Abfragen selbst anwendet; gerechnet wird mit
// dem echten Rechenkern. Drei Regeln:
//
//  - Punkt 1: beim Leistungsprinzip zaehlt jede Zeile mit dem Teil, der nach
//    Tagen in das Abrechnungsjahr des Hauses faellt; Hausgeld ungeteilt in dem
//    Jahr, in dem sein Zeitraum endet (ADR 0290). Bis zum 2026-10-18 stand
//    eine Versicherung von Juli bis Juni in beiden Jahren ganz (#702, Punkt 2).
//  - Punkt 2: ein Abschlag oder eine Mahnung zaehlt nur, solange die Rechnung
//    fehlt, zu der er gehoert (#750).
//  - Punkt 3: ein Mietverhaeltnis aus einem unbestaetigten Vertrag zaehlt mit
//    und wird genannt (#702, Punkt 4).

import { describe, expect, it } from 'vitest';
import { ladeFinanzuebersicht } from '@/lib/server/finanzen';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Nur Lesen. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

function beleg(id: string, art: string, teile: Zeile = {}): Zeile {
  return {
    id, objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: art,
    lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null,
    bezahlt_im_monat: null, bezahlt_im_jahr: null, automatisch_uebernommen_am: null, ...teile,
  };
}

function zeile(id: string, belegId: string, kostenart: string, betrag: number, von: string, bis: string): Zeile {
  return {
    id, beleg_id: belegId, objekt_id: 'haus', kostenart_id: kostenart, betrag_cent: betrag,
    leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel: 'einheiten',
  };
}

function bestand(teile: {
  prinzip?: 'abfluss' | 'leistung' | null; beginnMonat?: number; belege?: Zeile[]; zeilen?: Zeile[];
  mietverhaeltnisse?: Zeile[]; einheiten?: Zeile[]; vertraege?: Zeile[]; kaltmieten?: Zeile[];
} = {}): Record<string, Zeile[]> {
  return {
    kaltmiete_zeitraum: teile.kaltmieten ?? [],
    objekt: [{
      id: 'haus', bezeichnung: 'Haus', wirtschaftsjahr_beginn_monat: teile.beginnMonat ?? 1, wirtschaftsjahr_beginn_tag: 1,
      abrechnungsprinzip: teile.prinzip === undefined ? 'leistung' : teile.prinzip,
    }],
    einheit: teile.einheiten ?? [{ id: 'og', objekt_id: 'haus', bezeichnung: 'OG', wohnflaeche_m2: '60', wird_vermietet: true }],
    mietverhaeltnis: teile.mietverhaeltnisse ?? [],
    beleg: [...(teile.belege ?? []), ...(teile.vertraege ?? [])],
    kostenposition: teile.zeilen ?? [],
    kostenart: ['versicherung_gebaeude', 'wasserversorgung', 'allgemeinstrom', 'gartenpflege']
      .map((code) => ({ id: code, code, bezeichnung: code })),
  };
}

const kostenIm = async (b: Record<string, Zeile[]>, jahr: number): Promise<number> => {
  const r = await ladeFinanzuebersicht(datenbank(b), jahr, '2026-10-18');
  if (!r.ok) throw new Error(r.meldung);
  return r.objekte[0].kennzahlen.kostenGesamtCent;
};

describe('Kosten ueber die Grenze des Abrechnungsjahres (ADR 0398, Punkt 1)', () => {
  const versicherung = (teile: Parameters<typeof bestand>[0] = {}) => bestand({
    belege: [beleg('vers', 'rechnung', { rechnungsdatum: '2025-06-20' })],
    zeilen: [zeile('v1', 'vers', 'versicherung_gebaeude', 120_000, '2025-07-01', '2026-06-30')],
    ...teile,
  });

  it('teilt eine Versicherung von Juli bis Juni nach Tagen, ohne verlorenen Cent', async () => {
    // 184 von 365 Tagen in 2025: 1.200 € mal 184/365 = 604,93 €. In 2026
    // 181/365 = 595,06 €, beide abgeschnitten. Der eine Cent, der dann fehlt,
    // geht in das Jahr mit der niedrigeren Summe: 595,07 €, in den Finanzen wie
    // in der Abrechnung. Neue Entscheidung (Lasse am 2026-10-18, Fragen 54 und
    // 61, ADR 0398, Punkt 5, ADR 0290, Folgen); bis dahin 595,06 €.
    expect(await kostenIm(versicherung(), 2025)).toBe(60_493);
    expect(await kostenIm(versicherung(), 2026)).toBe(59_507);
    expect(await kostenIm(versicherung(), 2024)).toBe(0);
    expect((await kostenIm(versicherung(), 2025)) + (await kostenIm(versicherung(), 2026))).toBe(120_000);
  });

  it('beginnt das Abrechnungsjahr des Hauses am 1. Juli, faellt sie ganz hinein', async () => {
    const b = versicherung({ beginnMonat: 7 });
    expect(await kostenIm(b, 2025)).toBe(120_000);
    expect(await kostenIm(b, 2024)).toBe(0);
    expect(await kostenIm(b, 2026)).toBe(0);
  });

  it('zaehlt ein Hausgeld ungeteilt in dem Jahr, in dem sein Zeitraum endet', async () => {
    const b = bestand({
      belege: [beleg('hg', 'hausgeldabrechnung', { rechnungsdatum: '2025-09-01' })],
      zeilen: [
        zeile('hg-1', 'hg', 'gartenpflege', 30_000, '2024-07-01', '2025-06-30'),
        zeile('hg-2', 'hg', 'allgemeinstrom', 6_000, '2024-07-01', '2025-06-30'),
      ],
    });
    expect(await kostenIm(b, 2025)).toBe(36_000);
    expect(await kostenIm(b, 2024)).toBe(0);
  });

  it('beim Abflussprinzip bleibt es beim Zahltag, ganz', async () => {
    const b = versicherung({ prinzip: 'abfluss' });
    b.beleg[0].zahlungsdatum = '2025-07-03';
    expect(await kostenIm(b, 2025)).toBe(120_000);
    expect(await kostenIm(b, 2026)).toBe(0);
  });

  it('bei offenem Prinzip ordnen die Finanzen weiter nach dem Zahltag (ADR 0353, Punkt 4)', async () => {
    const b = versicherung({ prinzip: null });
    b.beleg[0].zahlungsdatum = '2026-01-15';
    expect(await kostenIm(b, 2026)).toBe(120_000);
    expect(await kostenIm(b, 2025)).toBe(0);
  });
});

describe('Abschlag und Mahnung (ADR 0398, Punkt 2, #750)', () => {
  const stadtwerke = (mitRechnung: boolean, art = 'abschlagsrechnung') => bestand({
    prinzip: 'abfluss',
    belege: [
      beleg('abschlag', art, { lieferant: 'Stadtwerke Musterstadt', zahlungsdatum: '2025-03-01' }),
      ...(mitRechnung
        ? [beleg('schluss', 'rechnung', { lieferant: 'Stadtwerke Musterstadt', zahlungsdatum: '2025-12-15' })]
        : []),
    ],
    zeilen: [
      zeile('a1', 'abschlag', 'wasserversorgung', 20_000, '2025-01-01', '2025-03-31'),
      ...(mitRechnung ? [zeile('s1', 'schluss', 'wasserversorgung', 120_000, '2025-01-01', '2025-12-31')] : []),
    ],
  });

  it('zaehlt der Abschlag nicht, wenn seine Rechnung vorliegt: 1.200 € statt 1.400 €', async () => {
    expect(await kostenIm(stadtwerke(true), 2025)).toBe(120_000);
  });

  it('zaehlt der bezahlte Abschlag, solange die Rechnung fehlt', async () => {
    expect(await kostenIm(stadtwerke(false), 2025)).toBe(20_000);
  });

  it('eine Mahnung ebenso', async () => {
    expect(await kostenIm(stadtwerke(true, 'mahnung'), 2025)).toBe(120_000);
    expect(await kostenIm(stadtwerke(false, 'mahnung'), 2025)).toBe(20_000);
  });

  it('die Rechnung wird auch in einem anderen Jahr gefunden', async () => {
    // Die Schlussrechnung ist erst 2026 bezahlt: 2025 zeigt den Abschlag nicht
    // mehr, 2026 die ganze Rechnung (ADR 0398, letzte Folge).
    const b = stadtwerke(true);
    b.beleg.find((x) => x.id === 'schluss')!.zahlungsdatum = '2026-02-10';
    expect(await kostenIm(b, 2025)).toBe(0);
    expect(await kostenIm(b, 2026)).toBe(120_000);
  });

  it('ein Abschlag eines anderen Lieferanten bleibt stehen', async () => {
    const b = stadtwerke(true);
    b.beleg.find((x) => x.id === 'abschlag')!.lieferant = 'Gemeindewerke';
    expect(await kostenIm(b, 2025)).toBe(140_000);
  });
});

describe('Ein unbestaetigter Vertrag zaehlt mit und wird genannt (ADR 0398, Punkt 3, #702)', () => {
  const vertrag = (id: string, geprueft: boolean): Zeile => beleg(id, 'mietvertrag', {
    objekt_id: null, vom_nutzer_geprueft: geprueft, automatisch_uebernommen_am: geprueft ? null : '2026-09-01T10:00:00Z',
  });
  const mv = (id: string, einheit: string, belegId: string | null): Zeile => ({
    id, einheit_id: einheit, beginn: '2024-01-01', ende: null, beleg_id: belegId, kaltmiete_cent: 80_000,
  });
  const fall = () => bestand({
    einheiten: [
      { id: 'og', objekt_id: 'haus', bezeichnung: 'OG', wohnflaeche_m2: '60', wird_vermietet: true, nutzungsart: 'wohnen' },
      { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '60', wird_vermietet: true, nutzungsart: 'wohnen' },
      { id: 'gar', objekt_id: 'haus', bezeichnung: 'Garage 1', wohnflaeche_m2: null, wird_vermietet: true, nutzungsart: 'garage' },
    ],
    mietverhaeltnisse: [
      mv('mv-og', 'og', 'v-og'), mv('mv-eg', 'eg', 'v-eg'), mv('mv-gar', 'gar', 'v-gar'),
      { ...mv('mv-alt', 'og', 'v-alt'), beginn: '2020-01-01', ende: '2023-12-31' },
    ],
    vertraege: [vertrag('v-og', false), vertrag('v-eg', true), vertrag('v-gar', false), vertrag('v-alt', false)],
    kaltmieten: ['mv-og', 'mv-eg', 'mv-gar'].map((m) => ({
      id: `k-${m}`, mietverhaeltnis_id: m, gueltig_ab: '2024-01-01', betrag_cent: 80_000,
    })),
  });

  it('nennt das Mietverhaeltnis mit Wohnung und Blatt, auch eine Garage, und sein Soll zaehlt', async () => {
    const r = await ladeFinanzuebersicht(datenbank(fall()), 2025, '2026-10-18');
    if (!r.ok) throw new Error(r.meldung);
    const haus = r.objekte[0];
    // Seit Lasses Entscheidung vom 2026-10-18 (Frage 53, ADR 0398, Punkt 3)
    // steht die Garage mit da, anders als in der Abrechnung.
    expect(haus.vertrag_unbestaetigt).toEqual([{
      mietverhaeltnis_id: 'mv-og', einheit_id: 'og', einheit: 'OG', mieter: null,
      beginn: '2024-01-01', ende: null, beleg_id: 'v-og',
    }, {
      mietverhaeltnis_id: 'mv-gar', einheit_id: 'gar', einheit: 'Garage 1', mieter: null,
      beginn: '2024-01-01', ende: null, beleg_id: 'v-gar',
    }]);
    // Alle drei laufenden zaehlen im Soll, auch das unbestaetigte und die Garage.
    expect(haus.kennzahlen.sollKaltmieteCent).toBe(3 * 12 * 80_000);
  });

  it('ohne unbestaetigten Vertrag ist die Liste leer', async () => {
    const b = fall();
    for (const x of b.beleg) if (x.geltende_art === 'mietvertrag') Object.assign(x, { vom_nutzer_geprueft: true });
    const r = await ladeFinanzuebersicht(datenbank(b), 2025, '2026-10-18');
    if (!r.ok) throw new Error(r.meldung);
    expect(r.objekte[0].vertrag_unbestaetigt).toEqual([]);
  });
});
