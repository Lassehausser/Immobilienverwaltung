// Eine Zeile je Kostenart, vor dem Verteilen zusammengefasst, gleich von
// welchem Lieferanten. ADR 0371, die ADR 0347 ersetzt; Issues #1033 und #1063.
//
// Drei Ebenen: die Regeln fuer Bezeichnung, Gruppe und Rang (rein), der
// Anschluss an `ladeUndRechne` gegen einen Nachbau der Datenbank, und die
// getroffenen Fassungen. Was der Rechenkern beim Zusammenfassen tut, steht
// als Golden Test in lib/abrechnung/__tests__/zusammenfassen.test.ts.
//
// Namen und Betraege sind erfunden; die Betraege des Messdienstes folgen dem
// Muster aus dem Testlauf vom 2026-10-12: Grund- und Verbrauchskosten mit fast
// oder ganz gleicher Summe, aber verschiedenen Betraegen je Wohnung.

import { describe, expect, it } from 'vitest';
import { vergleicheZeilenrang, zeilenbezeichnung, zeilengruppe, zeilenrang } from '@/lib/kostenzeilen';
import { kostengruppen, ladeUndRechne, type Vorgabedaten } from '@/lib/server/abrechnung';
import { getroffeneFassungen } from '@/lib/server/getroffene-fassungen';
import { KATALOG } from '@/lib/katalog';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

// --- Bezeichnung, Gruppe, Rang ----------------------------------------------------

describe('Bezeichnung, Gruppe und Rang einer Zeile (ADR 0371)', () => {
  it('heisst wie die Kostenart, ohne Lieferant', () => {
    expect(zeilenbezeichnung('Heizkosten')).toBe('Heizkosten');
    expect(zeilenbezeichnung('Grundsteuer')).toBe('Grundsteuer');
  });

  it('gruppiert nach der Kostenart allein', () => {
    expect(zeilengruppe('k-heizung')).toBe(zeilengruppe('k-heizung'));
    expect(zeilengruppe('k-heizung')).not.toBe(zeilengruppe('k-warmwasser'));
  });

  it('ordnet nach Katalog, bei derselben Kostenart in fester Folge der Schluessel', () => {
    const raenge = [
      zeilenrang('gebaeudereinigung', 'Gebäudereinigung', 'einheiten'),
      zeilenrang('heizung', 'Heizung', 'externe_abrechnung'),
      zeilenrang('eigene_art', 'Eigene Kostenart', 'wohnflaeche'),
      zeilenrang('grundsteuer', 'Grundsteuer', 'einheiten'),
      zeilenrang('grundsteuer', 'Grundsteuer', 'wohnflaeche'),
      zeilenrang('grundsteuer', 'Grundsteuer', 'direktzuordnung'),
    ];
    const sortiert = [...raenge].sort(vergleicheZeilenrang);
    // Nicht nach dem Alphabet der Schluessel: Wohnflaeche vor Einheiten.
    expect(sortiert.map((r) => [r.kostenart, r.schluessel])).toEqual([
      ['Grundsteuer', 0],
      ['Grundsteuer', 3],
      ['Grundsteuer', 6],
      ['Heizung', 5],
      ['Gebäudereinigung', 3],
      ['Eigene Kostenart', 0],
    ]);
  });
});

// --- Angeschlossen: die Abrechnung ---------------------------------------------

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Liest nur. Wie in tests/messdienst-je-mieter.test.ts. */
function lesend(tabellen: Record<string, Zeile[]>): Angemeldet {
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

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };
const MIETER = ['m-eg', 'm-og', 'm-dg'];

const beleg = (id: string, lieferant: string, art = 'rechnung'): Zeile => ({
  id, objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: art, bestaetigte_art: null,
  erklaerte_art: null, lieferant, rechnungsdatum: '2026-02-15', zahlungsdatum: null, bruttobetrag_cent: 0,
  automatisch_uebernommen_am: null, erstellt_am: id,
});
const position = (id: string, belegId: string, code: string, betrag: number, schluessel: string): Zeile => ({
  id, beleg_id: belegId, objekt_id: 'haus', kostenart_id: `k-${code}`, betrag_cent: betrag,
  leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis, umlageschluessel: schluessel, einheit_id: null,
  schluessel_herkunft: null, schluessel_durchgesehen_am: null, umlage_bestaetigt_am: null,
});
const jeWohnung = (positionId: string, eg: number, og: number, dg: number): Zeile[] => [['e-eg', eg], ['e-og', og], ['e-dg', dg]]
  .map(([einheit, betrag]) => ({
    id: `${positionId}-${einheit}`, kostenposition_id: positionId, einheit_id: einheit, betrag_cent: betrag, nutzung_von: null, nutzung_bis: null,
  }));

/**
 * Ein Haus mit drei Wohnungen (181 / 104 / 76 m²), dem Hausdienst mit neun
 * Einsaetzen, der Stadt auf zwei Bescheiden (einer „über“ die Werke) und dem
 * Messdienst mit Grund- und Verbrauchskosten. Die Kennungen sind absichtlich
 * nicht in der Reihenfolge des Katalogs.
 */
function haus(): Record<string, Zeile[]> {
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung', ist_weg: false }],
    einheit: [
      { id: 'e-eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '181', miteigentumsanteil: null },
      { id: 'e-og', objekt_id: 'haus', bezeichnung: 'OG', wohnflaeche_m2: '104', miteigentumsanteil: null },
      { id: 'e-dg', objekt_id: 'haus', bezeichnung: 'DG', wohnflaeche_m2: '76', miteigentumsanteil: null },
    ],
    mietverhaeltnis: MIETER.map((id) => ({ id, einheit_id: `e-${id.slice(2)}`, beginn: '2020-01-01', ende: null, beleg_id: null })),
    vorauszahlung_zeitraum: MIETER.map((id) => ({
      id: `vz-${id}`, mietverhaeltnis_id: id, gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null, betriebskosten_cent: 10_000, heizkosten_cent: 0,
    })),
    zahlung: vollstaendigGezahlt(MIETER),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: [
      beleg('b-haus', 'Beispiel Hausdienst'),
      beleg('b-stadt-1', 'Beispielstadt', 'gebuehrenbescheid'),
      beleg('b-stadt-2', 'Beispielstadt (über Beispielwerke)', 'gebuehrenbescheid'),
      beleg('b-md', 'Beispiel Messdienst', 'messdienstabrechnung'),
    ],
    kostenposition: [
      ...Array.from({ length: 9 }, (_, i) => position(`z${9 - i}`, 'b-haus', 'gebaeudereinigung', 9_520, 'einheiten')),
      position('y1', 'b-stadt-1', 'grundsteuer', 50_000, 'wohnflaeche'),
      position('a1', 'b-stadt-2', 'grundsteuer', 20_000, 'wohnflaeche'),
      // Verbrauchs- und Grundkosten, je Kostenart eine Position, wie die Vorbelegung sie bildet.
      position('m4', 'b-md', 'heizung', 220_517, 'externe_abrechnung'),
      position('m3', 'b-md', 'warmwasser', 54_354, 'externe_abrechnung'),
      position('m2', 'b-md', 'heizung', 220_518, 'externe_abrechnung'),
      position('m1', 'b-md', 'warmwasser', 54_354, 'externe_abrechnung'),
    ],
    kostenposition_einheit: [
      ...jeWohnung('m4', 95_050, 86_209, 39_258),
      ...jeWohnung('m3', 15_271, 16_710, 22_373),
      ...jeWohnung('m2', 110_564, 63_529, 46_425),
      ...jeWohnung('m1', 27_252, 15_659, 11_443),
    ],
    kostenart: ['gebaeudereinigung', 'grundsteuer', 'heizung', 'warmwasser'].map((code) => {
      const k = KATALOG.find((x) => x.code === code)!;
      return { id: `k-${code}`, code, bezeichnung: k.bezeichnung, umlagefaehigkeit: k.umlagefaehigkeit, rechtsgrundlage: k.rechtsgrundlage, benutzer_id: null };
    }),
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

async function gerechnet(tabellen: Record<string, Zeile[]>) {
  const befund = await ladeUndRechne(lesend(tabellen), 'haus', 2025, '2026-03-01');
  if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
  return befund.abrechnung;
}

describe('Angeschlossen: die Abrechnung fasst vor dem Verteilen zusammen', () => {
  it('eine Zeile je Kostenart, nach dem Katalog geordnet, ohne Lieferant', async () => {
    const a = await gerechnet(haus());
    const eg = a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'm-eg')!;
    // ADR 0371, Punkt 6. Bis zum 2026-10-15 (ADR 0347) stand der Lieferant in
    // Klammern dahinter, etwa „Grundsteuer (Beispielstadt)“.
    expect(eg.zeilen.map((z) => z.bezeichnung)).toEqual([
      'Grundsteuer',
      'Heizkosten',
      'Warmwasserkosten',
      'Gebäudereinigung und Ungezieferbekämpfung',
    ]);
    // Auch an keiner anderen Stelle des Ergebnisses, aus dem das Dokument gesetzt wird.
    expect(JSON.stringify(a)).not.toMatch(/Beispiel Hausdienst|Beispiel Messdienst|Beispielstadt|Beispielwerke/);
  });

  it('der Anteil an der Summe: 856,80 Euro auf drei Wohnungen sind 285,60 Euro je Wohnung', async () => {
    const a = await gerechnet(haus());
    for (const m of a.jeMietverhaeltnis) {
      const reinigung = m.zeilen.find((z) => z.bezeichnung.startsWith('Gebäudereinigung'))!;
      expect(reinigung.betragGesamtCent).toBe(85_680);
      expect(reinigung.anteilCent).toBe(28_560);
      // Die Kennung der ersten Position im Katalog, und alle neun dazu.
      expect(reinigung.zusammengefasstAus).toHaveLength(9);
      expect(reinigung.zusammengefasstAus![0]).toBe(reinigung.kostenzeileId);
    }
  });

  it('die Stadt auf zwei Bescheiden, einer „über“ die Werke, ist eine Zeile', async () => {
    const a = await gerechnet(haus());
    const eg = a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'm-eg')!;
    const grundsteuer = eg.zeilen.filter((z) => z.bezeichnung.startsWith('Grundsteuer'));
    expect(grundsteuer).toHaveLength(1);
    // 70.000 * 1810 / 3610 = 35.096,95 -> 35.096
    expect(grundsteuer[0]).toMatchObject({ betragGesamtCent: 70_000, anteilCent: 35_096 });
    expect([...grundsteuer[0].zusammengefasstAus!].sort()).toEqual(['a1', 'y1']);
  });

  it('beim Messdienst Grund- und Verbrauchskosten als eine Zeile, jede Wohnung mit der Summe ihrer Betraege', async () => {
    const a = await gerechnet(haus());
    const zeile = (mv: string, name: string) => a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === mv)!
      .zeilen.filter((z) => z.bezeichnung.startsWith(name));
    // Heizung: 2.205,17 + 2.205,18; EG 950,50 + 1.105,64.
    expect(zeile('m-eg', 'Heizkosten').map((z) => [z.betragGesamtCent, z.anteilCent])).toEqual([[441_035, 205_614]]);
    expect(zeile('m-og', 'Heizkosten')[0].anteilCent).toBe(149_738);
    expect(zeile('m-dg', 'Heizkosten')[0].anteilCent).toBe(85_683);
    // Warmwasser: zweimal 543,54 mit verschiedenen Betraegen je Wohnung; EG 152,71 + 272,52.
    expect(zeile('m-eg', 'Warmwasserkosten').map((z) => [z.betragGesamtCent, z.anteilCent])).toEqual([[108_708, 42_523]]);
    expect(zeile('m-dg', 'Warmwasserkosten')[0].anteilCent).toBe(33_816);
    expect([...zeile('m-eg', 'Heizkosten')[0].zusammengefasstAus!].sort()).toEqual(['m2', 'm4']);
    // Beim Messdienst bleibt nichts beim Vermieter: jede Wohnung traegt, was er
    // ihr zuweist. Die 2 Cent stammen aus der Grundsteuer nach Wohnflaeche
    // (70.000 auf 181 / 104 / 76 m²: 35.096 + 20.166 + 14.736 = 69.998).
    expect(a.vermieterCent).toBe(2);
  });

  it('zwei Lieferanten derselben Kostenart sind eine Zeile, verteilt wird die Summe (ADR 0371)', async () => {
    // Zwei Hausdienste mit je 100,01 Euro nach Wohnungen auf drei Wohnungen.
    // Einzeln verteilt (bis ADR 0347): je Wohnung 100,01 / 3 = 33,33 Euro,
    // zweimal, also 66,66 Euro, und 2 Cent beim Vermieter. Zusammen: 200,02 / 3
    // = 66,67 Euro je Wohnung (66,6733 abgeschnitten), 1 Cent beim Vermieter.
    // Der Mieter traegt einen Cent mehr und nie mehr als seinen rechnerischen
    // Anteil an der Summe (ADR 0025, ADR 0371 Begruendung).
    const t = haus();
    t.beleg.push(beleg('b-haus-2', 'Zweiter Hausdienst'));
    t.kostenposition = [
      ...t.kostenposition.filter((p) => p.kostenart_id !== 'k-gebaeudereinigung'),
      position('r2', 'b-haus-2', 'gebaeudereinigung', 10_001, 'einheiten'),
      position('r1', 'b-haus', 'gebaeudereinigung', 10_001, 'einheiten'),
    ];
    const a = await gerechnet(t);
    for (const m of a.jeMietverhaeltnis) {
      const reinigung = m.zeilen.filter((z) => z.bezeichnung.startsWith('Gebäudereinigung'));
      expect(reinigung).toHaveLength(1);
      expect(reinigung[0]).toMatchObject({
        bezeichnung: 'Gebäudereinigung und Ungezieferbekämpfung', betragGesamtCent: 20_002, anteilCent: 6_667,
      });
      // Die kleinste Kennung traegt die Zeile, beide Positionen stehen darin (ADR 0287).
      expect(reinigung[0].kostenzeileId).toBe('r1');
      expect(reinigung[0].zusammengefasstAus).toEqual(['r1', 'r2']);
    }
    // 1 Cent aus der Reinigung (20.002 - 3 x 6.667), 2 Cent aus der Grundsteuer wie oben.
    expect(a.vermieterCent).toBe(3);
  });

  it('dieselbe Kostenart mit zwei Schluesseln: zwei Zeilen, Wohnflaeche vor Wohnungen', async () => {
    const t = haus();
    t.kostenposition = t.kostenposition.map((p) => (p.id === 'a1' ? { ...p, umlageschluessel: 'einheiten' } : p));
    const a = await gerechnet(t);
    const eg = a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'm-eg')!;
    const grundsteuer = eg.zeilen.filter((z) => z.bezeichnung === 'Grundsteuer');
    // Nach dem Alphabet stuende „einheiten“ vorn; die feste Folge sagt Wohnflaeche zuerst.
    expect(grundsteuer.map((z) => [z.schluessel, z.betragGesamtCent])).toEqual([['wohnflaeche', 50_000], ['einheiten', 20_000]]);
    // 50.000 * 1810 / 3610 = 25.069,25 -> 25.069; 20.000 / 3 = 6.666,67 -> 6.666.
    expect(grundsteuer.map((z) => z.anteilCent)).toEqual([25_069, 6_666]);
  });

  it('dieselben Positionen ergeben dieselbe Liste, in welcher Reihenfolge sie auch kommen', async () => {
    const vorwaerts = await gerechnet(haus());
    const t = haus();
    t.kostenposition = [...t.kostenposition].reverse();
    t.beleg = [...t.beleg].reverse();
    expect(JSON.stringify(await gerechnet(t))).toBe(JSON.stringify(vorwaerts));
  });
});

describe('Getroffene Fassungen (ADR 0287) kennen die zusammengefasste Zeile', () => {
  it('eine Aenderung an der zweiten Position trifft die Fassung, die die Zeile traegt', () => {
    const staende = [{ id: 'a-1', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31' }];
    const fassungen = [{ id: 'f-1', abrechnung_id: 'a-1', mietverhaeltnis_id: 'm-eg', fassung: 1, zustand: 'versendet' }];
    const ergebnisse = [{
      abrechnung_id: 'a-1', mietverhaeltnis_id: 'm-eg',
      detail_snapshot: { bezeichnung: 'EG', zeilen: [{ kostenzeileId: 'r1', zusammengefasstAus: ['r1', 'r2', 'r3'] }] },
    }];
    expect(getroffeneFassungen(staende, fassungen, ergebnisse, ['r2']).map((f) => [f.fassung_id, f.beleg]))
      .toEqual([['f-1', 'enthalten']]);
    expect(getroffeneFassungen(staende, fassungen, ergebnisse, ['r9'])).toEqual([]);
    // Ein Stand von vorher ohne das Feld: wie bisher die Kennung der Zeile.
    const alt = [{ ...ergebnisse[0], detail_snapshot: { zeilen: [{ kostenzeileId: 'r1' }] } }];
    expect(getroffeneFassungen(staende, fassungen, alt, ['r1'])).toHaveLength(1);
  });
});

describe('Die Gruppen der Kostenliste (#1196): dieselbe Regel wie der Brief', () => {
  const leer: Vorgabedaten = {
    jeNach: new Map(), jeNutzung: new Map(), anteileNach: new Map(), ausAbrechnung: new Map(),
    mengeJeEinheit: {}, mengeJeNutzung: {},
  };
  const zeile = (id: string, betrag: number, schluessel: string | null, art = 'heiz', einheit: string | null = null) => ({
    id, kostenart_id: art, kostenart_code: art, kostenart: art === 'heiz' ? 'Heizkosten' : 'Warmwasserkosten',
    betrag_cent: betrag, umlageschluessel: schluessel, einheit_id: einheit,
  });
  const messdienst: Vorgabedaten = {
    ...leer,
    jeNach: new Map([
      ['h1', { e1: 110_259, e2: 110_259 }], ['h2', { e1: 110_258, e2: 110_259 }],
      ['w1', { e1: 27_177, e2: 27_177 }], ['w2', { e1: 27_177, e2: 27_177 }],
    ]),
  };

  it('Sollwert 4: Heizkosten 2.205,18 + 2.205,17 und Warmwasser 543,54 + 543,54 sind je eine Gruppe mit der Summe', () => {
    const z = [zeile('h1', 220_518, 'externe_abrechnung'), zeile('h2', 220_517, 'externe_abrechnung'),
      zeile('w1', 54_354, 'externe_abrechnung', 'ww'), zeile('w2', 54_354, 'externe_abrechnung', 'ww')];
    const g = kostengruppen(z, new Set(z.map((x) => x.id)), messdienst);
    expect(g.get('h1')).toEqual({ erste: 'h1', ids: ['h1', 'h2'], summe_cent: 441_035 });
    expect(g.get('h2')).toBe(g.get('h1'));
    expect(g.get('w1')?.summe_cent).toBe(108_708);
  });
  it('Sollwert 5: verschiedener Schluessel oder andere Wohnung bleibt getrennt', () => {
    const z = [zeile('a', 100, 'wohnflaeche'), zeile('b', 200, 'personen'),
      zeile('c', 300, 'direktzuordnung', 'heiz', 'e1'), zeile('d', 400, 'direktzuordnung', 'heiz', 'e2')];
    expect(kostengruppen(z, new Set(z.map((x) => x.id)), leer).size).toBe(0);
  });
  it('ohne Schluessel oder nicht in der Abrechnung: fuer sich', () => {
    const z = [zeile('a', 100, 'wohnflaeche'), zeile('b', 200, 'wohnflaeche'), zeile('c', 300, null)];
    expect(kostengruppen(z, new Set(['a']), leer).size).toBe(0);
    expect(kostengruppen(z, new Set(['a', 'b', 'c']), leer).get('a')?.ids).toEqual(['a', 'b']);
  });
});

