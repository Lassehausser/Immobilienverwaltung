// Die Nummer des Messdienstes an der Wohnung, ADR 0340, Punkt 2. Die
// Bezeichnungen stammen aus den Laeufen vom 2026-10-08 und 2026-10-09 (#685,
// #927); Firmen und Kennungen sind erfunden.

import { describe, expect, it } from 'vitest';
import { ersetztGespeicherte, messdienstnummerAus, messdienstnummernJeEinheit } from '../lib/messdienstnummer.ts';
import { schreibeMessdienstnummern } from '../lib/server/messdienstnummer.ts';
import type { Angemeldet } from '../lib/server/supabase.ts';
import { messdienstvorbelegungAus, type Belegkopf } from '../lib/belegvorbelegung.ts';

describe('Die Nummer in der Bezeichnung', () => {
  it('liest die Nummer vor der Lage, auch mit Strich', () => {
    expect(messdienstnummerAus('5-DG rechts')).toBe('5');
    expect(messdienstnummerAus('09 EG rechts')).toBe('09');
  });

  it('liest die Nummer hinter „Nutzer“', () => {
    expect(messdienstnummerAus('Nutzer 04')).toBe('04');
    expect(messdienstnummerAus('Nutzer-Nr. 0012/5')).toBe('0012/5');
    expect(messdienstnummerAus('Nutzernummer: 17')).toBe('17');
  });

  it('liest keine, wo keine steht', () => {
    expect(messdienstnummerAus('EG links')).toBeNull();
    expect(messdienstnummerAus('1 OG links')).toBeNull();
    expect(messdienstnummerAus('Whg. 3')).toBeNull();
    expect(messdienstnummerAus('')).toBeNull();
    expect(messdienstnummerAus(null)).toBeNull();
    expect(messdienstnummerAus(42 as unknown as string)).toBeNull();
  });

  it('liest keine hinter dem Wort des Vermieters und kein Datum (Durchsicht vom 2026-10-12)', () => {
    expect(messdienstnummerAus('Whg. 3 DG')).toBeNull();
    expect(messdienstnummerAus('WE 004 EG')).toBeNull();
    expect(messdienstnummerAus('Wohnung Nr: 09 EG rechts')).toBeNull();
    expect(messdienstnummerAus('Nutzer 12.03.2024')).toBeNull();
    expect(messdienstnummerAus('Nutzer 5 EG')).toBe('5');
    expect(messdienstnummerAus('Westflügel 12 EG')).toBeNull();
  });
});

describe('Je Wohnung eine Nummer', () => {
  it('nimmt beim Mieterwechsel die Nummer des jüngsten Nutzers', () => {
    const m = messdienstnummernJeEinheit([
      { einheit_id: 'dgr', bezeichnung: '5-DG rechts', nutzung_bis: '2024-06-30' },
      { einheit_id: 'dgr', bezeichnung: '7-DG rechts', nutzung_bis: '2024-12-31' },
    ]);
    expect([...m]).toEqual([['dgr', '7']]);
  });

  it('nimmt die Zeile ohne Zeitraum, wenn die Wohnung keine mit Zeitraum hat', () => {
    const m = messdienstnummernJeEinheit([
      { einheit_id: 'eg', bezeichnung: 'Nutzer 04' },
      { einheit_id: 'og', bezeichnung: 'Nutzer 05', nutzung_bis: '2024-12-31' },
    ]);
    expect([...m]).toEqual([['eg', '04'], ['og', '05']]);
  });

  it('zählt eine Zeile ohne Zeitraum nicht, wenn die Wohnung Zeilen mit Zeitraum hat', () => {
    // Heizung mit beiden Nutzern je Zeitraum, Kaltwasser zusammengefasst unter der alten Nummer.
    const m = messdienstnummernJeEinheit([
      { einheit_id: 'dgr', bezeichnung: '5-DG rechts', nutzung_bis: '2024-06-30' },
      { einheit_id: 'dgr', bezeichnung: '7-DG rechts', nutzung_bis: '2024-12-31' },
      { einheit_id: 'dgr', bezeichnung: '5-DG rechts' },
    ]);
    expect(m.get('dgr')).toBe('7');
  });

  it('gibt keine, wenn zwei Nummern denselben jüngsten Zeitraum haben', () => {
    const m = messdienstnummernJeEinheit([
      { einheit_id: 'eg', bezeichnung: 'Nutzer 03' },
      { einheit_id: 'eg', bezeichnung: 'Nutzer 04' },
    ]);
    expect(m.has('eg')).toBe(false);
  });

  it('nimmt dieselbe Nummer bei jeder Kostenart einmal', () => {
    const m = messdienstnummernJeEinheit([
      { einheit_id: 'eg', bezeichnung: 'Nutzer 03' },
      { einheit_id: 'eg', bezeichnung: 'Nutzer 03' },
      { einheit_id: 'og', bezeichnung: 'OG' },
      { einheit_id: 'dg' },
    ]);
    expect([...m]).toEqual([['eg', '03']]);
  });
});

describe('Die Vorbelegung gibt die Bezeichnung mit', () => {
  const kopf: Belegkopf = {
    objekt_id: 'o1', lieferant: 'Musterdienst GmbH', rechnungsnummer: null, rechnungsdatum: null,
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
  };
  const zeile = (einheit: string, betragCent: number) => ({
    einheit, kostenart: 'Heizkosten', betragCent, nutzungVon: null, nutzungBis: null, fundstelle: null,
  });

  it('nur mit Nummer, und keine, wenn zusammengezählte Zeilen verschiedene tragen', () => {
    const v = messdienstvorbelegungAus(
      [zeile('5-DG rechts', 10_000), zeile('7-DG rechts', 20_000), zeile('EG links', 5_000)],
      kopf, { von: '2024-01-01', bis: '2024-12-31' },
      [{ id: 'dgr', bezeichnung: 'DG rechts', etage: null }, { id: 'egl', bezeichnung: 'EG links', etage: null }],
    )!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([
      { einheit_id: 'dgr', betrag_cent: 30_000, nutzung_von: null, nutzung_bis: null },
      { einheit_id: 'egl', betrag_cent: 5_000, nutzung_von: null, nutzung_bis: null },
    ]);
  });
});

describe('Eine ältere Abrechnung ersetzt keine jüngere', () => {
  it('vergleicht die Enden der Abrechnungszeiträume', () => {
    expect(ersetztGespeicherte('2024-12-31', '2023-12-31')).toBe(true);
    expect(ersetztGespeicherte('2024-12-31', '2024-12-31')).toBe(true);
    expect(ersetztGespeicherte('2022-12-31', '2023-12-31')).toBe(false);
    expect(ersetztGespeicherte(null, '2023-12-31')).toBe(true);
    expect(ersetztGespeicherte('2022-12-31', null)).toBe(true);
  });
});

/** Ein Nachbau der einen Tabelle, so weit der Weg sie braucht. */
function nachbau(zeilen: Record<string, unknown>[]) {
  const schluessel = (f: unknown) => String(f).trim().toLowerCase();
  const tabelle: Record<string, unknown>[] = zeilen.map((z) => ({ ...z, firma_schluessel: schluessel(z.firma) }));
  const client = {
    from: () => ({
      select: () => {
        let liste = tabelle;
        const kette = {
          in: (spalte: string, werte: unknown[]) => { liste = liste.filter((z) => werte.includes(z[spalte])); return kette; },
          eq: (spalte: string, wert: unknown) => { liste = liste.filter((z) => z[spalte] === wert); return kette; },
          then: (f: (a: { data: unknown; error: null }) => unknown) => Promise.resolve(f({ data: liste, error: null })),
        };
        return kette;
      },
      insert: (z: Record<string, unknown>) => {
        tabelle.push({ id: `neu-${tabelle.length}`, ...z, firma_schluessel: schluessel(z.firma) });
        return Promise.resolve({ error: null });
      },
      update: (werte: Record<string, unknown>) => ({
        eq: (_: string, id: unknown) => {
          const z = tabelle.find((t) => t.id === id)!;
          Object.assign(z, werte, { firma_schluessel: schluessel(werte.firma ?? z.firma) });
          return Promise.resolve({ error: null });
        },
      }),
    }),
  };
  return { tabelle, angemeldet: { client, benutzerId: 'nutzer-a' } as unknown as Angemeldet };
}

describe('Das Schreiben an die Wohnung', () => {
  it('legt je Wohnung die Nummer mit Firma und Dokument an', async () => {
    const { tabelle, angemeldet } = nachbau([]);
    const r = await schreibeMessdienstnummern(angemeldet, {
      belegId: 'b1', firma: 'Musterdienst GmbH', standBis: '2024-12-31',
      zeilen: [{ einheit_id: 'eg', bezeichnung: 'Nutzer 03' }, { einheit_id: 'og', bezeichnung: 'OG rechts' }],
    });
    expect(r).toEqual({ ok: true, geschrieben: 1 });
    expect(tabelle.map((z) => [z.einheit_id, z.firma, z.nummer, z.beleg_id, z.stand_bis]))
      .toEqual([['eg', 'Musterdienst GmbH', '03', 'b1', '2024-12-31']]);
  });

  it('ersetzt die Nummer derselben Firma aus einer jüngeren Abrechnung, auch in anderer Schreibweise', async () => {
    const { tabelle, angemeldet } = nachbau([{ id: 'x', einheit_id: 'eg', firma: 'Musterdienst GmbH', nummer: '03', stand_bis: '2023-12-31' }]);
    await schreibeMessdienstnummern(angemeldet, {
      belegId: 'b2', firma: 'MUSTERDIENST GMBH ', standBis: '2024-12-31', zeilen: [{ einheit_id: 'eg', bezeichnung: 'Nutzer 08' }],
    });
    expect(tabelle).toHaveLength(1);
    expect(tabelle[0]).toMatchObject({ nummer: '08', beleg_id: 'b2', stand_bis: '2024-12-31' });
  });

  it('zieht bei gleicher Nummer die Herkunft auf die jüngere Abrechnung nach', async () => {
    const { tabelle, angemeldet } = nachbau([{ id: 'x', einheit_id: 'eg', firma: 'Musterdienst GmbH', nummer: '03', stand_bis: '2023-12-31', beleg_id: 'b1' }]);
    const r = await schreibeMessdienstnummern(angemeldet, {
      belegId: 'b2', firma: 'Musterdienst GmbH', standBis: '2024-12-31', zeilen: [{ einheit_id: 'eg', bezeichnung: 'Nutzer 03' }],
    });
    expect(r).toEqual({ ok: true, geschrieben: 1 });
    expect(tabelle[0]).toMatchObject({ nummer: '03', beleg_id: 'b2', stand_bis: '2024-12-31' });
  });

  it('lässt die jüngere stehen, wenn eine ältere Abrechnung bestätigt wird', async () => {
    const { tabelle, angemeldet } = nachbau([{ id: 'x', einheit_id: 'eg', firma: 'Musterdienst GmbH', nummer: '08', stand_bis: '2024-12-31' }]);
    const r = await schreibeMessdienstnummern(angemeldet, {
      belegId: 'b0', firma: 'Musterdienst GmbH', standBis: '2023-12-31', zeilen: [{ einheit_id: 'eg', bezeichnung: 'Nutzer 03' }],
    });
    expect(r).toEqual({ ok: true, geschrieben: 0 });
    expect(tabelle[0].nummer).toBe('08');
  });

  it('nimmt eine neue Firma dazu und lässt die alte stehen', async () => {
    const { tabelle, angemeldet } = nachbau([{ id: 'x', einheit_id: 'eg', firma: 'Musterdienst GmbH', nummer: '03', stand_bis: '2023-12-31' }]);
    await schreibeMessdienstnummern(angemeldet, {
      belegId: 'b3', firma: 'Anderer Messdienst AG', standBis: '2024-12-31', zeilen: [{ einheit_id: 'eg', bezeichnung: '12-EG links' }],
    });
    expect(tabelle.map((z) => [z.firma, z.nummer])).toEqual([['Musterdienst GmbH', '03'], ['Anderer Messdienst AG', '12']]);
  });

  it('schreibt nichts ohne Firma', async () => {
    const { tabelle, angemeldet } = nachbau([]);
    await schreibeMessdienstnummern(angemeldet, { belegId: 'b1', firma: '  ', standBis: null, zeilen: [{ einheit_id: 'eg', bezeichnung: 'Nutzer 03' }] });
    expect(tabelle).toEqual([]);
  });
});
