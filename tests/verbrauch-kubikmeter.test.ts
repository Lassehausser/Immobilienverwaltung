// Selbst abgelesene Wassermengen (ADR 0289, Issue #671).
//
// Ein Haus ohne Messdienst, etwa mit Gastherme je Wohnung: der Vermieter liest
// die Wasserzaehler selbst ab und hat Kubikmeter. Das System verteilt die
// Rechnung des Versorgers im Verhaeltnis dieser Mengen, Wasser wie Abwasser
// mit denselben Zahlen. Bis zum 2026-10-05 brach jede Abrechnung nach
// Verbrauch ab, weil sich keine Mengen eintragen liessen.
//
// Vier Ebenen: die Umwandlung der Eingabe (rein), der Rechenkern (rein), die
// Pruefung der Mengen beim Speichern (rein) und der Anschluss an
// `ladeUndRechne` gegen einen Nachbau der Datenbank.

import { describe, expect, it } from 'vitest';
import { kubikmeterText, kubikmeterZuLiter } from '@/lib/menge';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '@/lib/abrechnung/abrechnung';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { mengenmaengel } from '@/lib/server/verbrauchsmengen';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

describe('Kubikmeter als Text, hin und zurueck', () => {
  it('liest Komma und Punkt als Dezimalzeichen, hoechstens drei Stellen', () => {
    expect(kubikmeterZuLiter('42,5')).toBe(42_500);
    expect(kubikmeterZuLiter('42.5')).toBe(42_500);
    expect(kubikmeterZuLiter('42,125')).toBe(42_125);
    expect(kubikmeterZuLiter(' 42 m³')).toBe(42_000);
    expect(kubikmeterZuLiter('0')).toBe(0);
    // Wie die Wasseruhr es zeigt, nicht 42.500 Kubikmeter.
    expect(kubikmeterZuLiter('42.500')).toBe(42_500);
  });

  it('weist ab, was keine Menge ist', () => {
    for (const falsch of ['', '-3', '42,1234', 'zwoelf', '1.234,5', '42,']) {
      expect(kubikmeterZuLiter(falsch), falsch).toBeNull();
    }
  });

  it('schreibt Liter als Kubikmeter', () => {
    expect(kubikmeterText(42_500)).toBe('42,5 m³');
    expect(kubikmeterText(42_000)).toBe('42 m³');
    expect(kubikmeterText(125)).toBe('0,125 m³');
    expect(kubikmeterText(1_234_000)).toBe('1.234 m³');
  });
});

// --- Der Rechenkern -----------------------------------------------------------

const EINHEITEN = [
  { id: 'og', wohnflaecheZehntel: 600, miteigentumsanteil: 0 },
  { id: 'eg', wohnflaecheZehntel: 600, miteigentumsanteil: 0 },
];

function mv(id: string, einheitId: string, von: string, bis: string): Mietverhaeltnis {
  return { id, einheitId, bezeichnung: id, von, bis, belegungen: [], vorauszahlungen: [{ abTag: von, betriebskostenCent: 0, heizkostenCent: 0 }] };
}

const MIETER = [
  mv('alt', 'og', '2020-01-01', '2025-06-30'),
  mv('neu', 'og', '2025-07-01', '9999-12-31'),
  mv('unten', 'eg', '2019-01-01', '9999-12-31'),
];

function summen(zeilen: Kostenzeile[]): Record<string, number> {
  const a = rechneAbrechnung(JAHR, EINHEITEN, MIETER, zeilen);
  return Object.fromEntries(a.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m.summeCent]));
}

describe('Der Rechenkern verteilt nach Kubikmetern', () => {
  it('teilt die Rechnung im Verhaeltnis der Wohnungen und beim Wechsel nach den Mengen je Mieter', () => {
    // 60 m³ oben (40 beim alten, 20 beim neuen Mieter), 40 m³ unten.
    const s = summen([{
      id: 'wasser', bezeichnung: 'Wasser', betragCent: 100_000, schluessel: 'verbrauch',
      vorgabe: {
        verbrauchJeEinheit: { og: 60_000, eg: 40_000 },
        verbrauchJeNutzung: {
          og: [
            { von: '2025-01-01', bis: '2025-06-30', menge: 40_000 },
            { von: '2025-07-01', bis: '2025-12-31', menge: 20_000 },
          ],
        },
      },
    }]);
    expect(s).toEqual({ alt: 40_000, neu: 20_000, unten: 40_000 });
  });

  it('ohne Zwischenablesung nach Tagen, wie bei jedem anderen Schluessel', () => {
    const s = summen([{
      id: 'wasser', bezeichnung: 'Wasser', betragCent: 100_000, schluessel: 'verbrauch',
      vorgabe: { verbrauchJeEinheit: { og: 60_000, eg: 40_000 } },
    }]);
    // 60.000 Cent oben, 181 und 184 von 365 Tagen.
    expect(s).toEqual({ alt: 29_753, neu: 30_246, unten: 40_000 });
  });

  it('weist Mengen je Zeitraum ab, die nicht zur Menge der Wohnung passen', () => {
    expect(() => summen([{
      id: 'wasser', bezeichnung: 'Wasser', betragCent: 100_000, schluessel: 'verbrauch',
      vorgabe: {
        verbrauchJeEinheit: { og: 60_000, eg: 40_000 },
        verbrauchJeNutzung: { og: [{ von: '2025-01-01', bis: '2025-06-30', menge: 50_000 }] },
      },
    }])).toThrow('müssen übereinstimmen');
  });

  it('laesst den Rundungsrest beim Vermieter und verliert keinen Cent', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, MIETER, [{
      id: 'wasser', bezeichnung: 'Wasser', betragCent: 100_001, schluessel: 'verbrauch',
      vorgabe: {
        verbrauchJeEinheit: { og: 30_000, eg: 30_000 },
        verbrauchJeNutzung: {
          og: [
            { von: '2025-01-01', bis: '2025-06-30', menge: 10_000 },
            { von: '2025-07-01', bis: '2025-12-31', menge: 20_000 },
          ],
        },
      },
    }]);
    const mieter = a.jeMietverhaeltnis.reduce((n, m) => n + m.summeCent, 0);
    expect(mieter + a.vermieterCent).toBe(100_001);
  });
});

// --- Die Pruefung beim Speichern ---------------------------------------------

describe('Die Pruefung der Mengen beim Speichern', () => {
  const m = (einheit: string, menge: number, von: string | null = null, bis: string | null = null) => ({
    einheit_id: einheit, menge_liter: menge, nutzung_von: von, nutzung_bis: bis,
  });

  it('laesst je Wohnung eine Menge oder eine je Nutzungszeitraum durch, dazu den Hauptzaehler', () => {
    expect(mengenmaengel({
      hauptzaehler_liter: 100_000,
      mengen: [m('og', 40_000, '2025-01-01', '2025-06-30'), m('og', 20_000, '2025-07-01', '2025-12-31'), m('eg', 0)],
    }, ['og', 'eg'])).toEqual([]);
  });

  it('weist eine fremde Einheit, eine negative und eine gebrochene Menge ab', () => {
    const t = mengenmaengel({ mengen: [m('fremd', 1), m('og', -1), m('eg', 1.5)] }, ['og', 'eg']).join(' ');
    expect(t).toContain('gehört nicht zu diesem Objekt');
    expect(t).toContain('Zeile 2: die Menge');
    expect(t).toContain('Zeile 3: die Menge');
  });

  it('weist dieselbe Wohnung zweimal ohne Zeitraum und ueberschneidende Zeitraeume ab', () => {
    expect(mengenmaengel({ mengen: [m('og', 1), m('og', 2)] }, ['og']).join(' ')).toContain('zweimal');
    expect(mengenmaengel({
      mengen: [m('og', 1, '2025-01-01', '2025-07-01'), m('og', 2, '2025-07-01', '2025-12-31')],
    }, ['og']).join(' ')).toContain('überschneiden');
  });

  it('weist einen halben, einen verdrehten und einen falsch geschriebenen Zeitraum ab', () => {
    expect(mengenmaengel({ mengen: [m('og', 1, '2025-01-01', null)] }, ['og']).join(' ')).toContain('Beginn und Ende');
    expect(mengenmaengel({ mengen: [m('og', 1, '2025-06-30', '2025-01-01')] }, ['og']).join(' ')).toContain('vor seinem Beginn');
    expect(mengenmaengel({ mengen: [m('og', 1, '2025-02-30', '2025-12-31')] }, ['og']).join(' ')).toContain('kein Zeitraum');
  });

  it('weist einen Hauptzaehler ab, der keine Menge ist', () => {
    expect(mengenmaengel({ mengen: [], hauptzaehler_liter: -5 }, []).join(' ')).toContain('Hauptzählers');
  });
});

// --- Angeschlossen -------------------------------------------------------------

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Liest nur. Wie in tests/messdienst-je-mieter.test.ts. */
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

const vz = (id: string, mv: string, ab: string) => ({
  id, mietverhaeltnis_id: mv, gueltig_ab: ab, gueltig_ab_fruehestens: null, betriebskosten_cent: 5_000, heizkosten_cent: 0,
});

const menge = (einheit: string | null, liter: number, von: string | null = null, bis: string | null = null) => ({
  objekt_id: 'haus', jahr: 2025, einheit_id: einheit, nutzung_von: von, nutzung_bis: bis, menge_liter: liter,
});

/** Zwei Wohnungen, oben ein Mieterwechsel am 30.06., Wasser und Abwasser auf einer Rechnung der Stadtwerke. */
function haus(mengen: Zeile[]): Record<string, Zeile[]> {
  const position = (id: string, art: string, cent: number) => ({
    id, beleg_id: 'sw', objekt_id: 'haus', kostenart_id: art, betrag_cent: cent,
    leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis, umlageschluessel: 'verbrauch',
    einheit_id: null, schluessel_herkunft: null, schluessel_durchgesehen_am: null,
  });
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung' }],
    einheit: [
      { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '60', miteigentumsanteil: null },
      { id: 'og', objekt_id: 'haus', bezeichnung: 'OG', wohnflaeche_m2: '60', miteigentumsanteil: null },
    ],
    mietverhaeltnis: [
      { id: 'unten', einheit_id: 'eg', beginn: '2019-01-01', ende: null, beleg_id: null },
      { id: 'alt', einheit_id: 'og', beginn: '2020-01-01', ende: '2025-06-30', beleg_id: null },
      { id: 'neu', einheit_id: 'og', beginn: '2025-07-01', ende: null, beleg_id: null },
    ],
    vorauszahlung_zeitraum: [vz('v1', 'unten', '2019-01-01'), vz('v2', 'alt', '2020-01-01'), vz('v3', 'neu', '2025-07-01')],
    zahlung: vollstaendigGezahlt(['unten', 'alt', 'neu']),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: [{
      id: 'sw', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'rechnung',
      bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Stadtwerke', rechnungsdatum: '2026-01-20',
      zahlungsdatum: null, bruttobetrag_cent: 160_000, automatisch_uebernommen_am: null, erstellt_am: 'sw',
    }],
    kostenposition: [position('frisch', 'wasser', 100_000), position('schmutz', 'abwasser', 60_000)],
    kostenposition_einheit: [],
    kostenart: [
      { id: 'wasser', code: 'wasserversorgung', bezeichnung: 'Wasserversorgung', benutzer_id: null },
      { id: 'abwasser', code: 'entwaesserung', bezeichnung: 'Entwässerung, Schmutzwasser', benutzer_id: null },
    ],
    verbrauchsmenge: mengen,
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

function anteile(befund: Awaited<ReturnType<typeof ladeUndRechne>>): Record<string, number> {
  if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
  return Object.fromEntries(befund.abrechnung.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m.summeCent]));
}

describe('Angeschlossen: die Abrechnung rechnet mit den abgelesenen Mengen', () => {
  it('Wasser und Abwasser nach denselben Kubikmetern, oben je Mieter', async () => {
    // 60 m³ oben (40 + 20), 40 m³ unten, Hauptzaehler 100 m³.
    const befund = await ladeUndRechne(datenbank(haus([
      menge('og', 40_000, '2025-01-01', '2025-06-30'), menge('og', 20_000, '2025-07-01', '2025-12-31'),
      menge('eg', 40_000), menge(null, 100_000),
    ])), 'haus', 2025);
    // Wasser 1.000 Euro: 400 / 200 / 400. Abwasser 600 Euro: 240 / 120 / 240.
    expect(anteile(befund)).toEqual({ unten: 64_000, alt: 64_000, neu: 32_000 });
    expect(befund.ok && befund.hinweise_abrechnung).toEqual([]);
  });

  it('haelt an, wenn fuer eine Einheit die Menge fehlt, und nennt beide Zeilen', async () => {
    const befund = await ladeUndRechne(datenbank(haus([menge('og', 60_000)])), 'haus', 2025);
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toEqual([{ art: 'verbrauch_ohne_mengen', positionen: ['frisch', 'schmutz'], einheiten: ['eg'] }]);
  });

  it('haelt an, wenn bei einer Zwischenablesung ein Mieter ohne Menge bleibt', async () => {
    // Nur der alte Mieter eingetragen: der neue truege sonst still nichts.
    const befund = await ladeUndRechne(datenbank(haus([
      menge('og', 40_000, '2025-01-01', '2025-06-30'), menge('eg', 40_000),
    ])), 'haus', 2025);
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toEqual([expect.objectContaining({ art: 'verbrauch_ohne_mengen', einheiten: ['og'] })]);
  });

  it('nimmt einen leeren Monat zwischen zwei Mietern ohne Menge hin', async () => {
    const tabellen = haus([
      menge('og', 40_000, '2025-01-01', '2025-06-30'), menge('og', 15_000, '2025-08-01', '2025-12-31'), menge('eg', 40_000),
    ]);
    tabellen.mietverhaeltnis = tabellen.mietverhaeltnis.map((m) => (m.id === 'neu' ? { ...m, beginn: '2025-08-01' } : m));
    tabellen.vorauszahlung_zeitraum = tabellen.vorauszahlung_zeitraum.map((v) => (v.id === 'v3' ? { ...v, gueltig_ab: '2025-08-01' } : v));
    // Kein Hindernis; 95 m³ im Haus, oben 40 zu 15. Hoechstens Rundungscent
    // bleiben beim Vermieter.
    const s = anteile(await ladeUndRechne(datenbank(tabellen), 'haus', 2025));
    expect(s.alt + s.neu + s.unten).toBeGreaterThan(159_990);
    expect(s.alt + s.neu + s.unten).toBeLessThanOrEqual(160_000);
    expect(s.neu).toBeGreaterThan(0);
    expect(s.alt).toBeGreaterThan(s.neu);
  });

  it('nennt im Dokument die Menge des Mieters und keine Tage (nachZwischenablesung)', async () => {
    const befund = await ladeUndRechne(datenbank(haus([
      menge('og', 40_000, '2025-01-01', '2025-06-30'), menge('og', 20_000, '2025-07-01', '2025-12-31'), menge('eg', 40_000),
    ])), 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    const alt = befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'alt')!;
    expect(alt.zeilen.map((z) => [z.bezugWohnung, z.bezugGesamt, z.nachZwischenablesung]))
      .toEqual([[40_000, 100_000, true], [40_000, 100_000, true]]);
    const unten = befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'unten')!;
    expect(unten.zeilen[0].nachZwischenablesung).toBeUndefined();
  });

  it('nimmt 0 als Menge: eine Wohnung ohne Verbrauch traegt nichts', async () => {
    const befund = await ladeUndRechne(datenbank(haus([menge('og', 60_000), menge('eg', 0)])), 'haus', 2025);
    expect(anteile(befund).unten).toBe(0);
  });

  it('sagt "Aufgeteilt nach Tagen", wenn oben eine Menge fuer das ganze Jahr steht', async () => {
    const befund = await ladeUndRechne(datenbank(haus([menge('og', 60_000), menge('eg', 40_000)])), 'haus', 2025);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.hinweise_abrechnung).toEqual([expect.objectContaining({
      art: 'verbrauch_nach_tagen', einheit_id: 'og', menge_liter: 60_000, mietverhaeltnis_ids: ['alt', 'neu'], beleg_id: null,
    })]);
    expect(befund.hinweise_abrechnung![0].meldung).toMatch(/^Aufgeteilt nach Tagen: /);
    expect(befund.hinweise_abrechnung![0].meldung).toContain('60 m³');
  });

  it('meldet eine Abweichung zum Hauptzaehler ueber 20 %, und rechnet trotzdem', async () => {
    const mit = (haupt: number) => ladeUndRechne(datenbank(haus([
      menge('og', 40_000, '2025-01-01', '2025-06-30'), menge('og', 20_000, '2025-07-01', '2025-12-31'),
      menge('eg', 40_000), menge(null, haupt),
    ])), 'haus', 2025);
    const arten = async (haupt: number) => {
      const b = await mit(haupt);
      expect(b.ok).toBe(true);
      return b.ok ? (b.hinweise_abrechnung ?? []).map((h) => h.art) : [];
    };
    // 100 m³ in den Wohnungen. Bei 125 weichen sie um genau ein Fuenftel des
    // Hauptzaehlers ab, bei 126 um mehr.
    expect(await arten(125_000)).toEqual([]);
    expect(await arten(126_000)).toEqual(['hauptzaehler_abweichung']);
    expect(await arten(83_000)).toEqual(['hauptzaehler_abweichung']);
    expect(await arten(84_000)).toEqual([]);
  });

  it('fragt nicht nach Mengen, wo nichts nach Verbrauch geht', async () => {
    const tabellen = haus([]);
    tabellen.kostenposition = tabellen.kostenposition.map((p) => ({ ...p, umlageschluessel: 'wohnflaeche' }));
    expect(anteile(await ladeUndRechne(datenbank(tabellen), 'haus', 2025))).toEqual({ unten: 80_000, alt: 39_670, neu: 40_328 });
  });
});
