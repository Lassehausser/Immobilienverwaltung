// Der Leistungszeitraum einer Rechnung mit weggefallenen Zeilen. Issue #1600,
// Nachpruefung vom 2026-11-10, ADR 0475 (Folgen).
//
// Der Fall der Sanitaerrechnung aus dem Testlauf vom 2026-11-09, ohne Namen
// und mit erfundenen Betraegen: Einsaetze am 03.07. und 10.07.2026, die
// Kulanzzeile ueber 0,00 Euro am 17.07.2026. Gearbeitet wurde bis zum 17.07.;
// der Betrag der Kulanzzeile zaehlt nicht, ihr Tag schon.
//
// Seit ADR 0484, Punkt 6 wird nur zusammengefasst, was eine Kostenart traegt;
// die Einsaetze nennen deshalb die Reparatur.

import { describe, expect, it } from 'vitest';
import { vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import type { GepruefterBeleg, GeprueftePosition } from '@/lib/beleg/pruefung';

const KOPF: Belegkopf = {
  objekt_id: 'b0000000-0000-4000-8000-000000000001',
  lieferant: 'Sanitärbetrieb',
  rechnungsnummer: 'R-1',
  rechnungsdatum: '2026-07-20',
  zahlungsdatum: null,
  bezahlt_im_jahr: null,
  bruttobetrag_cent: null,
  nettobetrag_cent: null,
  notiz: null,
};

function zeile(bezeichnung: string, betragCent: number | null, tag: string | null): GeprueftePosition {
  return { bezeichnung, betragCent, von: tag, bis: tag, fundstelle: bezeichnung };
}

function rechnung(positionen: GeprueftePosition[], dokumentart = 'rechnung'): GepruefterBeleg {
  const summe = positionen.reduce((s, p) => s + (p.betragCent ?? 0), 0);
  return {
    form: 'rechnung', istRechnung: true, dokumentart, bruttobetragCent: summe, nettobetragCent: null, positionen,
  } as GepruefterBeleg;
}

describe('Das Datum einer weggefallenen Zeile zaehlt zum Zeitraum', () => {
  it('Sanitaer: drei Einsaetze, der letzte als Kulanz, eine Position vom 03.07. bis 17.07.2026', () => {
    const v = vorbelegungAus(rechnung([
      zeile('Reparatur Armatur, Arbeitszeit Monteur', 12_000, '2026-07-03'),
      zeile('Reparatur Armatur, Arbeitszeit Monteur', 8_000, '2026-07-10'),
      zeile('Nachkontrolle auf Kulanz', 0, '2026-07-17'),
    ]), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({
      betrag_cent: 20_000, // 120,00 + 80,00, die Kulanzzeile traegt nichts
      leistungszeitraum_von: '2026-07-03',
      leistungszeitraum_bis: '2026-07-17',
    });
    expect(v.zeilen[0].einzelzeilen?.map((z) => z.wegfall ?? null)).toEqual([null, null, 'kulanz']);
  });

  it('bleibt nur eine Zeile, zaehlt der Tag der weggefallenen ebenso', () => {
    const v = vorbelegungAus(rechnung([
      zeile('Austausch Eckventil', 9_500, '2026-07-03'),
      zeile('Anfahrt', 0, '2026-07-08'),
    ]), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({
      betrag_cent: 9_500, leistungszeitraum_von: '2026-07-03', leistungszeitraum_bis: '2026-07-08',
    });
  });

  it('ein frueherer Tag der weggefallenen Zeile verschiebt den Anfang', () => {
    const v = vorbelegungAus(rechnung([
      zeile('Besichtigung auf Kulanz', 0, '2026-06-29'),
      zeile('Reparatur Armatur, Arbeitszeit Monteur', 12_000, '2026-07-03'),
      zeile('Reparatur Armatur, Arbeitszeit Monteur', 8_000, '2026-07-10'),
    ]), KOPF)!;
    expect(v.entwurf.positionen[0]).toMatchObject({ leistungszeitraum_von: '2026-06-29', leistungszeitraum_bis: '2026-07-10' });
  });

  it('ohne Tag an der weggefallenen Zeile bleibt der Zeitraum, wie er ist', () => {
    const v = vorbelegungAus(rechnung([
      zeile('Reparatur Armatur, Arbeitszeit Monteur', 12_000, '2026-07-03'),
      zeile('Reparatur Armatur, Arbeitszeit Monteur', 8_000, '2026-07-10'),
      zeile('Kulanz', 0, null),
    ]), KOPF)!;
    expect(v.entwurf.positionen[0]).toMatchObject({ leistungszeitraum_von: '2026-07-03', leistungszeitraum_bis: '2026-07-10' });
  });

  it('bleiben mehrere Positionen, bekommt keine den Tag', () => {
    // Zwei Gewerke: jede Zeile bleibt ihre Position, und der Tag der
    // Kulanzzeile gehoert zu keiner bestimmten.
    const v = vorbelegungAus(rechnung([
      zeile('Schornsteinfeger Kehren und Prüfen', 8_000, '2026-07-03'),
      zeile('Heizungswartung', 12_000, '2026-07-10'),
      zeile('Nachkontrolle auf Kulanz', 0, '2026-07-17'),
    ]), KOPF)!;
    expect(v.entwurf.positionen.map((p) => [p.leistungszeitraum_von, p.leistungszeitraum_bis])).toEqual([
      ['2026-07-03', '2026-07-03'],
      ['2026-07-10', '2026-07-10'],
    ]);
  });
});
