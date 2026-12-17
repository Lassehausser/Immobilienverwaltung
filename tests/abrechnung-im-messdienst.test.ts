// Der Weg durch den Server: eine Rechnung, die schon in der
// Heizkostenabrechnung steht, geht nicht zusaetzlich in die Abrechnung ein.
// ADR 0372, Issues #1066 und #1099.
//
// Die Regel selbst ist rein und steht in tests/messdienstposten.test.ts. Hier
// wird gemessen, ob sie **angeschlossen** ist: `ladeUndRechne`,
// `ladePruefung`, `ladeEntwuerfe` und die Antwort „doch umlegen“ laufen gegen
// einen Nachbau der Datenbank, der die Filter der Abfragen selbst anwendet,
// und das Ergebnis kommt aus dem echten Rechenkern. Gruene Tests einer reinen
// Funktion beweisen keinen Anschluss.
//
// Der Bestand stellt den Testfall „Abrechnung 2025/26“ vom 2026-10-12 nach,
// ohne Namen und ohne Anschrift: drei Wohnungen, Abrechnungszeitraum
// 01.08.2025–31.07.2026, die Messdienstabrechnung mit 7.291,95 € Heizkosten
// je Wohnung und den Heiznebenkosten auf Seite 3, die Rechnung des
// Schornsteinfegers vom 16.04.2026 ueber 140,25 € mit zwei Kostenzeilen
// (101,05 € und 39,20 €), und eine Grundsteuer. Die echten Daten liegen
// ausserhalb des Repositorys; Flaechen, Grundsteuer und Vorauszahlungen sind
// so gewaehlt, dass die Sollwerte des Testfalls herauskommen: Guthaben EG
// 1.046,41 €, 2. Geschoss 403,19 €, DG 314,42 €. Mit dem Schornsteinfeger
// doppelt waren es 70,31 €, 40,40 € und 29,52 € weniger (Issue #1066).

import { describe, expect, it } from 'vitest';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import {
  imMessdienstDesHauses, nimmDochUmlegenZurueck, nimmNichtUmlegenZurueck, setzeDochUmlegen, setzeNichtUmlegen,
} from '@/lib/server/im-messdienst';
import { ladeEntwuerfe, ladePruefung } from '@/lib/server/pruefung';
import { postenDerMessdienstabrechnung } from '@/lib/messdienstposten';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Schreibt nur mit `update`. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      let neu: Zeile | null = null;
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      const ergebnis = () => {
        if (neu !== null) for (const z of zeilen) Object.assign(z, neu);
        return zeilen.map((z) => ({ ...z }));
      };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        // Wie in tests/abrechnung-vorrang.test.ts: der Filter steht danach noch einmal.
        or: () => kette,
        update: (werte: Zeile) => { neu = werte; return kette; },
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        maybeSingle: async () => ({ data: ergebnis()[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: ergebnis(), error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const JAHR = 2025;
const ZEITRAUM = { von: '2025-08-01', bis: '2026-07-31' };
const WOHNUNGEN = [
  // Bezeichnung, Wohnflaeche, Heizkosten laut Messdienst, Vorauszahlung im Monat.
  { id: 'eg', bezeichnung: 'EG', flaeche: '90.5', heizung: 365_000, monat: 41_644 },
  { id: 'og2', bezeichnung: '2. Geschoss', flaeche: '52.0', heizung: 210_006, monat: 22_301 },
  { id: 'dg', bezeichnung: 'DG', flaeche: '38.0', heizung: 154_189, monat: 16_522 },
];

/** Seite 3 der Messdienstabrechnung, wie das Lesen sie ablegt. */
const LESUNG = {
  abrechnungszeitraum_von: ZEITRAUM.von,
  abrechnungszeitraum_bis: ZEITRAUM.bis,
  gesamtkosten: [{ kostenart_text: 'Heizkosten', betrag: '7.291,95', fundstelle: null }],
  gesamtkosten_posten: [
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte + Schorns', betrag: '140,25', fundstelle: null },
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Wartung Wartung Heizungsanlage', betrag: '345,20', fundstelle: null },
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Abrechnungsservice', betrag: '573,49', fundstelle: null },
    { gruppe: 'Ausgaben zur gesonderten Verteilung', bezeichnung: 'Frischwasser', betrag: '788,04', fundstelle: null },
  ],
};

function beleg(id: string, art: string, teile: Zeile = {}): Zeile {
  return {
    id, objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: art,
    bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: null, rechnungsdatum: '2026-07-31',
    zahlungsdatum: null, bruttobetrag_cent: 1, automatisch_uebernommen_am: null, erstellt_am: id, ...teile,
  };
}

function zeile(id: string, belegId: string, kostenart: string, betrag: number, teile: Zeile = {}): Zeile {
  return {
    id, beleg_id: belegId, objekt_id: 'haus', kostenart_id: kostenart, betrag_cent: betrag,
    leistungszeitraum_von: ZEITRAUM.von, leistungszeitraum_bis: ZEITRAUM.bis, umlageschluessel: 'wohnflaeche',
    einheit_id: null, doch_umlegen_am: null, nicht_umlegen_am: null, ...teile,
  };
}

const KOSTENARTEN = [
  { id: 'heizung', code: 'heizung', bezeichnung: 'Heizkosten', umlagefaehigkeit: 'ja' },
  { id: 'schornsteinfeger', code: 'schornsteinfeger', bezeichnung: 'Schornsteinreinigung', umlagefaehigkeit: 'ja' },
  { id: 'grundsteuer', code: 'grundsteuer', bezeichnung: 'Grundsteuer', umlagefaehigkeit: 'ja' },
  { id: 'wasserversorgung', code: 'wasserversorgung', bezeichnung: 'Wasserversorgung', umlagefaehigkeit: 'ja' },
].map((a) => ({ ...a, benutzer_id: null, rechtsgrundlage: null, klaerungshinweis: null }));

function bestand(teile: { lesung?: unknown; ohneMessdienst?: boolean; wasser?: number } = {}): Record<string, Zeile[]> {
  const messdienst = !teile.ohneMessdienst;
  // Rechnungen der Stadtwerke ueber je 788,04 Euro, so viel wie der Posten
  // „Frischwasser“: ab zweien der Zweifelsfall (ADR 0376).
  const wasser = Array.from({ length: teile.wasser ?? 0 }, (_, i) => `ws-${i + 1}`);
  return {
    objekt: [{
      id: 'haus', bezeichnung: 'Testhaus', wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1,
      abrechnungsprinzip: 'leistung', ist_weg: false,
    }],
    einheit: WOHNUNGEN.map((w) => ({
      id: w.id, objekt_id: 'haus', bezeichnung: w.bezeichnung, wohnflaeche_m2: w.flaeche, miteigentumsanteil: null, nutzungsart: 'wohnen',
    })),
    mietverhaeltnis: WOHNUNGEN.map((w) => ({ id: `mv-${w.id}`, einheit_id: w.id, beginn: '2020-01-01', ende: null, beleg_id: null })),
    vorauszahlung_zeitraum: WOHNUNGEN.map((w) => ({
      id: `vz-${w.id}`, mietverhaeltnis_id: `mv-${w.id}`, gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null,
      betriebskosten_cent: w.monat, heizkosten_cent: 0,
    })),
    zahlung: vollstaendigGezahlt(WOHNUNGEN.map((w) => `mv-${w.id}`)),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: [
      ...(messdienst ? [beleg('md', 'messdienstabrechnung', { lieferant: 'Messdienst' })] : []),
      beleg('kf', 'rechnung', { lieferant: 'Bezirksschornsteinfeger', rechnungsdatum: '2026-04-16' }),
      beleg('gst', 'gebuehrenbescheid', { lieferant: 'Gemeinde' }),
      ...wasser.map((id) => beleg(id, 'rechnung', { lieferant: 'Stadtwerke' })),
    ],
    kostenposition: [
      ...(messdienst ? [zeile('md-heiz', 'md', 'heizung', 729_195, { umlageschluessel: 'externe_abrechnung' })] : []),
      zeile('kf-1', 'kf', 'schornsteinfeger', 10_105, { leistungszeitraum_von: '2026-04-16', leistungszeitraum_bis: '2026-04-16' }),
      zeile('kf-2', 'kf', 'schornsteinfeger', 3_920, { leistungszeitraum_von: '2026-04-16', leistungszeitraum_bis: '2026-04-16' }),
      zeile('gst-1', 'gst', 'grundsteuer', 60_008),
      ...wasser.map((id) => zeile(`${id}-1`, id, 'wasserversorgung', 78_804)),
    ],
    kostenposition_einheit: messdienst
      ? WOHNUNGEN.map((w) => ({ id: `je-${w.id}`, kostenposition_id: 'md-heiz', einheit_id: w.id, betrag_cent: w.heizung, nutzung_von: null, nutzung_bis: null }))
      : [],
    beleg_extraktion: messdienst
      ? [{ id: 'l-md', beleg_id: 'md', gelesen: teile.lesung === undefined ? LESUNG : teile.lesung, erstellt_am: '2026-10-12T10:00:00Z' }]
      : [],
    kostenart: KOSTENARTEN,
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

async function gerechnet(b: Record<string, Zeile[]>) {
  const befund = await ladeUndRechne(datenbank(b), 'haus', JAHR, '2026-10-15');
  if (!befund.ok) throw new Error(`nicht gerechnet: ${JSON.stringify(befund.gruende)}`);
  return befund;
}

/** Das Guthaben je Wohnung in Cent, positiv. */
async function guthaben(b: Record<string, Zeile[]>): Promise<number[]> {
  const befund = await gerechnet(b);
  return WOHNUNGEN.map((w) => -befund.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === w.id)!.ergebnisCent);
}

describe('Der Schornsteinfeger steht schon in der Heizkostenabrechnung (Testfall 2025/26)', () => {
  it('rechnet die Sollwerte: Guthaben EG 1.046,41, 2. Geschoss 403,19, DG 314,42', async () => {
    expect(await guthaben(bestand())).toEqual([104_641, 40_319, 31_442]);
  });

  it('ohne Messdienstabrechnung geht die Rechnung ein, mit 70,31, 40,40 und 29,52 Euro', async () => {
    // Ohne Messdienst fehlen auch die Heizkosten; verglichen wird nur der Schornsteinfeger.
    const ohne = await gerechnet(bestand({ ohneMessdienst: true }));
    const schornstein = ohne.abrechnung.jeMietverhaeltnis.map((m) =>
      m.zeilen.filter((z) => z.bezeichnung.includes('Schornstein')).reduce((n, z) => n + z.anteilCent, 0));
    expect(schornstein).toEqual([7_031, 4_040, 2_952]);
  });

  it('nennt beide Kostenzeilen als ausgelassen, mit Betrag, Rechnung, Messdienstabrechnung und Posten', async () => {
    const befund = await gerechnet(bestand());
    expect(befund.ausgelassen).toEqual([
      expect.objectContaining({
        grund: 'im_messdienst_enthalten', position_id: 'kf-1', beleg_id: 'kf', kostenart_code: 'schornsteinfeger',
        betrag_cent: 10_105, messdienst_beleg_id: 'md', messdienst_belege: ['md'],
        posten_bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte + Schorns', posten_cent: 14_025, ueber_summe: true,
        kennung: 'im_messdienst_enthalten',
        werte: { kostenart: 'Schornsteinreinigung', betrag: '101,05 €', lieferant: 'Bezirksschornsteinfeger', summe: '140,25 €' },
      }),
      expect.objectContaining({ position_id: 'kf-2', betrag_cent: 3_920 }),
    ]);
    expect(befund.ausgelassen![0]).toMatchObject({
      satz: 'Schornsteinreinigung über 101,05 € von Bezirksschornsteinfeger steht schon in der Abrechnung des Messdienstes '
        + 'und ist hier nicht umgelegt. Dort steht sie mit weiteren Kosten derselben Art zusammen als 140,25 €.',
    });
  });

  it('bringt sie in die Abrechnungspruefung, als Hinweis und nicht als Hindernis', async () => {
    const pruefung = await ladePruefung(datenbank(bestand()), 'haus', JAHR);
    if (!pruefung.ok) throw new Error(pruefung.meldung);
    expect(pruefung.hindernisse).toEqual([]);
    expect(pruefung.ausgelassen?.map((a) => a.position_id)).toEqual(['kf-1', 'kf-2']);
  });

  it('die Entwurfsliste zaehlt sie nicht in die umlagefaehigen Kosten, wie der Rechenkern', async () => {
    const liste = await ladeEntwuerfe(datenbank(bestand()));
    if (!liste.ok) throw new Error(liste.meldung);
    const e = liste.entwuerfe.find((x) => x.jahr === JAHR)!;
    const befund = await gerechnet(bestand());
    expect(e.umlagefaehig_gesamt_cent).toBe(befund.abrechnung.gesamtCent - befund.abrechnung.nichtUmlagefaehigCent);
    expect(e.umlagefaehig_gesamt_cent).toBe(729_195 + 60_008);
  });

  it('nimmt die Rechnung wieder, wenn der Posten nicht mehr gelesen ist (ADR 0372, Punkt 5)', async () => {
    const ohnePosten = { ...LESUNG, gesamtkosten_posten: [] };
    const befund = await gerechnet(bestand({ lesung: ohnePosten }));
    expect(befund.ausgelassen).toEqual([]);
    expect(await guthaben(bestand({ lesung: ohnePosten }))).toEqual([104_641 - 7_031, 40_319 - 4_040, 31_442 - 2_952]);
  });

  it('eine Messdienstabrechnung, die in diesem Jahr nicht zaehlt, laesst nichts aus', async () => {
    const b = bestand();
    for (const p of b.kostenposition) {
      if (p.beleg_id === 'md') Object.assign(p, { leistungszeitraum_von: '2024-08-01', leistungszeitraum_bis: '2025-07-31' });
    }
    const befund = await ladeUndRechne(datenbank(b), 'haus', JAHR, '2026-10-15');
    expect(befund.ausgelassen ?? []).toEqual([]);
  });
});

describe('Die Antwort „doch umlegen“ (ADR 0372, Punkt 7)', () => {
  it('nimmt die Zeile in die Abrechnung und nennt sie unter den Hinweisen', async () => {
    const b = bestand();
    const d = datenbank(b);
    const antwort = await setzeDochUmlegen(d, 'kf-1');
    expect(antwort).toMatchObject({ ok: true, id: 'kf-1', beleg_id: 'kf' });
    if (!antwort.ok) return;
    expect(antwort.doch_umlegen_am).not.toBeNull();

    const befund = await gerechnet(b);
    // kf-2 bleibt ausgelassen: die Antwort an kf-1 holt die andere Haelfte nicht zurueck.
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['kf-2']);
    expect(befund.hinweise_abrechnung).toContainEqual(expect.objectContaining({
      art: 'im_messdienst_doch_umgelegt', position_id: 'kf-1', doch_umlegen_am: antwort.doch_umlegen_am,
      kennung: 'im_messdienst_doch_umgelegt',
      meldung: 'Schornsteinreinigung über 101,05 € von Bezirksschornsteinfeger ist umgelegt, '
        + 'obwohl sie schon in der Abrechnung des Messdienstes steht.',
    }));
    expect(befund.abrechnung.gesamtCent).toBe(729_195 + 60_008 + 10_105);
  });

  it('ein Zeitpunkt, der schon steht, bleibt stehen', async () => {
    const b = bestand();
    Object.assign(b.kostenposition.find((p) => p.id === 'kf-1')!, { doch_umlegen_am: '2026-10-15T08:00:00Z' });
    expect(await setzeDochUmlegen(datenbank(b), 'kf-1')).toEqual({
      ok: true, id: 'kf-1', beleg_id: 'kf', doch_umlegen_am: '2026-10-15T08:00:00Z',
    });
  });

  it('zuruecknehmen laesst die Zeile wieder aus', async () => {
    const b = bestand();
    Object.assign(b.kostenposition.find((p) => p.id === 'kf-1')!, { doch_umlegen_am: '2026-10-15T08:00:00Z' });
    expect(await nimmDochUmlegenZurueck(datenbank(b), 'kf-1')).toEqual({ ok: true, id: 'kf-1', beleg_id: 'kf', doch_umlegen_am: null });
    expect((await gerechnet(b)).ausgelassen?.map((a) => a.position_id)).toEqual(['kf-1', 'kf-2']);
    expect(await guthaben(b)).toEqual([104_641, 40_319, 31_442]);
  });

  it('weist eine Zeile ab, die in keinem Posten steckt', async () => {
    const b = bestand();
    expect(await setzeDochUmlegen(datenbank(b), 'gst-1')).toMatchObject({
      ok: false, code: 'zustand_unmoeglich', kennung: 'nicht_im_messdienst',
    });
    expect(b.kostenposition.find((p) => p.id === 'gst-1')!.doch_umlegen_am).toBeNull();
  });

  it('weist eine Zeile ab, die es nicht gibt', async () => {
    expect(await setzeDochUmlegen(datenbank(bestand()), 'gibt-es-nicht')).toMatchObject({
      ok: false, code: 'position_nicht_gefunden', kennung: 'gibt_es_nicht_mehr',
    });
    expect(await nimmDochUmlegenZurueck(datenbank(bestand()), 'gibt-es-nicht')).toMatchObject({
      ok: false, code: 'position_nicht_gefunden',
    });
  });
});

describe('An der Rechnung (ADR 0372, Punkt 6)', () => {
  const haus = (dochUmlegenAm: string | null = null) => {
    const b = bestand();
    return {
      prinzip: 'leistung',
      beginn: { monat: 8, tag: 1 },
      belege: b.beleg.map((x) => ({
        id: String(x.id), lieferant: (x.lieferant as string | null) ?? null, zahlungsdatum: null, bezahlt_im_monat: null,
        bezahlt_im_jahr: null, rechnungsdatum: (x.rechnungsdatum as string | null) ?? null, geltende_art: String(x.geltende_art),
      })),
      positionen: b.kostenposition.map((p) => ({
        id: String(p.id), beleg_id: String(p.beleg_id), kostenart_id: String(p.kostenart_id), betrag_cent: Number(p.betrag_cent),
        leistungszeitraum_von: String(p.leistungszeitraum_von), leistungszeitraum_bis: String(p.leistungszeitraum_bis),
        umlageschluessel: String(p.umlageschluessel), doch_umlegen_am: p.id === 'kf-2' ? dochUmlegenAm : null,
        nicht_umlegen_am: null,
      })),
      codeVon: (id: string) => id,
      bezeichnungVon: (id: string) => KOSTENARTEN.find((a) => a.id === id)?.bezeichnung ?? null,
      posten: new Map([['md', postenDerMessdienstabrechnung('md', LESUNG)]]),
    };
  };

  it('nennt an der Rechnung beide Kostenzeilen mit dem Jahr, in dem sie ausgelassen werden', () => {
    const r = imMessdienstDesHauses(haus());
    expect([...r.keys()]).toEqual(['kf']);
    expect(r.get('kf')!.map((m) => [m.position_id, m.jahr, m.kennung, m.posten_cent])).toEqual([
      ['kf-1', JAHR, 'im_messdienst_enthalten', 14_025],
      ['kf-2', JAHR, 'im_messdienst_enthalten', 14_025],
    ]);
  });

  it('mit Antwort steht der Satz, der sich zuruecknehmen laesst', () => {
    const kf2 = imMessdienstDesHauses(haus('2026-10-15T08:00:00Z')).get('kf')!.find((m) => m.position_id === 'kf-2')!;
    expect(kf2).toMatchObject({
      doch_umlegen_am: '2026-10-15T08:00:00Z', kennung: 'im_messdienst_doch_umgelegt',
      satz: 'Schornsteinreinigung über 39,20 € von Bezirksschornsteinfeger ist umgelegt, obwohl sie schon in der Abrechnung des Messdienstes steht.',
    });
  });

  it('ohne Abrechnungsprinzip faellt keine Rechnung in ein Jahr, also auch kein Hinweis', () => {
    expect(imMessdienstDesHauses({ ...haus(), prinzip: null }).size).toBe(0);
  });
});

/* Der Zweifelsfall, ADR 0376 (Lasse, 2026-10-15): zwei Rechnungen der
   Stadtwerke ueber je 788,04 Euro und ein Posten „Frischwasser 788,04“ auf
   der Messdienstabrechnung. Welche der Messdienst traegt, waere geraten. */
describe('Zwei Rechnungen passen zu demselben Posten (ADR 0376)', () => {
  const ohneWasser = [104_641, 40_319, 31_442];
  /** Was 788,04 Euro Wasser nach Wohnflaeche je Wohnung ausmachen. */
  const wasserJe = [39_511, 22_702, 16_590];
  /**
   * Was zweimal 788,04 Euro ausmachen: beide Zeilen gehen als eine in die
   * Verteilung (ADR 0371), also nicht das Doppelte von `wasserJe`.
   */
  const zweimalWasserJe = [79_022, 45_405, 33_180];

  it('legt keine still aus: beide gehen ein, jede mit dem Hinweis und der anderen', async () => {
    const befund = await gerechnet(bestand({ wasser: 2 }));
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['kf-1', 'kf-2']);
    const zweifel = (befund.hinweise_abrechnung ?? []).filter((h) => h.art === 'im_messdienst_zweifel');
    expect(zweifel).toEqual([
      expect.objectContaining({
        position_id: 'ws-1-1', beleg_id: 'ws-1', betrag_cent: 78_804, messdienst_beleg_id: 'md',
        posten_bezeichnung: 'Frischwasser', posten_cent: 78_804, kennung: 'im_messdienst_zweifel',
        andere_kandidaten: [{ position_id: 'ws-2-1', beleg_id: 'ws-2', betrag_cent: 78_804 }],
        meldung: 'Wasserversorgung über 788,04 € von Stadtwerke steht vielleicht schon in der Abrechnung des Messdienstes. '
          + 'Derselbe Betrag passt dort auch zu einer anderen Position.',
      }),
      expect.objectContaining({ position_id: 'ws-2-1', andere_kandidaten: [{ position_id: 'ws-1-1', beleg_id: 'ws-1', betrag_cent: 78_804 }] }),
    ]);
    expect(await guthaben(bestand({ wasser: 2 }))).toEqual(ohneWasser.map((g, i) => g - zweimalWasserJe[i]));
  });

  it('eine einzige Rechnung ueber den Betrag ist eindeutig und bleibt draussen', async () => {
    const befund = await gerechnet(bestand({ wasser: 1 }));
    expect(befund.ausgelassen?.map((a) => [a.position_id, a.grund === 'im_messdienst_enthalten' && a.gewaehlt_am]))
      .toEqual([['kf-1', null], ['kf-2', null], ['ws-1-1', null]]);
    expect(await guthaben(bestand({ wasser: 1 }))).toEqual(ohneWasser);
  });

  it('die gewaehlte bleibt draussen, die andere geht ohne Hinweis ein', async () => {
    const b = bestand({ wasser: 2 });
    const antwort = await setzeNichtUmlegen(datenbank(b), 'ws-2-1');
    expect(antwort).toMatchObject({ ok: true, id: 'ws-2-1', beleg_id: 'ws-2' });
    if (!antwort.ok) return;
    const befund = await gerechnet(b);
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['kf-1', 'kf-2', 'ws-2-1']);
    expect(befund.ausgelassen?.[2]).toMatchObject({
      grund: 'im_messdienst_enthalten', gewaehlt_am: antwort.nicht_umlegen_am,
      andere_kandidaten: [{ position_id: 'ws-1-1', beleg_id: 'ws-1', betrag_cent: 78_804 }],
    });
    expect((befund.hinweise_abrechnung ?? []).filter((h) => h.art === 'im_messdienst_zweifel')).toEqual([]);
    expect(await guthaben(b)).toEqual(ohneWasser.map((g, i) => g - wasserJe[i]));
  });

  it('eine Wahl je Posten: die andere zu waehlen, nimmt die erste zurueck', async () => {
    const b = bestand({ wasser: 2 });
    Object.assign(b.kostenposition.find((p) => p.id === 'ws-2-1')!, { nicht_umlegen_am: '2026-10-15T08:00:00Z' });
    expect(await setzeNichtUmlegen(datenbank(b), 'ws-1-1')).toMatchObject({ ok: true, id: 'ws-1-1' });
    expect(b.kostenposition.find((p) => p.id === 'ws-2-1')!.nicht_umlegen_am).toBeNull();
    expect((await gerechnet(b)).ausgelassen?.map((a) => a.position_id)).toEqual(['kf-1', 'kf-2', 'ws-1-1']);
  });

  it('zuruecknehmen bringt den Zweifel zurueck', async () => {
    const b = bestand({ wasser: 2 });
    Object.assign(b.kostenposition.find((p) => p.id === 'ws-2-1')!, { nicht_umlegen_am: '2026-10-15T08:00:00Z' });
    expect(await nimmNichtUmlegenZurueck(datenbank(b), 'ws-2-1'))
      .toEqual({ ok: true, id: 'ws-2-1', beleg_id: 'ws-2', nicht_umlegen_am: null });
    const befund = await gerechnet(b);
    expect((befund.hinweise_abrechnung ?? []).filter((h) => h.art === 'im_messdienst_zweifel').map((h) => h.position_id))
      .toEqual(['ws-1-1', 'ws-2-1']);
  });

  it('weist „nicht umlegen“ ab, wo nichts zu waehlen ist, und „doch umlegen“ im Zweifelsfall', async () => {
    const b = bestand({ wasser: 2 });
    expect(await setzeNichtUmlegen(datenbank(b), 'kf-1')).toMatchObject({
      ok: false, code: 'zustand_unmoeglich', kennung: 'im_messdienst_ohne_wahl',
    });
    expect(await setzeNichtUmlegen(datenbank(b), 'gst-1')).toMatchObject({ ok: false, kennung: 'im_messdienst_ohne_wahl' });
    expect(await setzeDochUmlegen(datenbank(b), 'ws-1-1')).toMatchObject({
      ok: false, code: 'zustand_unmoeglich', kennung: 'im_messdienst_zu_waehlen',
    });
    expect(await setzeNichtUmlegen(datenbank(b), 'gibt-es-nicht')).toMatchObject({ ok: false, code: 'position_nicht_gefunden' });
    expect(b.kostenposition.every((p) => p.nicht_umlegen_am === null && p.doch_umlegen_am === null)).toBe(true);
  });

  it('an der Rechnung: der Zweifel ohne Wahl, die Wahl als enthalten', async () => {
    const b = bestand({ wasser: 2 });
    Object.assign(b.kostenposition.find((p) => p.id === 'ws-2-1')!, { nicht_umlegen_am: '2026-10-15T08:00:00Z' });
    const haus = (positionen: Zeile[]) => ({
      prinzip: 'leistung',
      beginn: { monat: 8, tag: 1 },
      belege: b.beleg.map((x) => ({
        id: String(x.id), lieferant: (x.lieferant as string | null) ?? null, zahlungsdatum: null, bezahlt_im_monat: null,
        bezahlt_im_jahr: null, rechnungsdatum: (x.rechnungsdatum as string | null) ?? null, geltende_art: String(x.geltende_art),
      })),
      positionen: positionen.map((p) => ({
        id: String(p.id), beleg_id: String(p.beleg_id), kostenart_id: String(p.kostenart_id), betrag_cent: Number(p.betrag_cent),
        leistungszeitraum_von: String(p.leistungszeitraum_von), leistungszeitraum_bis: String(p.leistungszeitraum_bis),
        umlageschluessel: String(p.umlageschluessel), doch_umlegen_am: null, nicht_umlegen_am: (p.nicht_umlegen_am as string | null) ?? null,
      })),
      codeVon: (id: string) => id,
      bezeichnungVon: (id: string) => KOSTENARTEN.find((a) => a.id === id)?.bezeichnung ?? null,
      posten: new Map([['md', postenDerMessdienstabrechnung('md', LESUNG)]]),
    });
    const mitWahl = imMessdienstDesHauses(haus(b.kostenposition));
    expect(mitWahl.get('ws-2')!.map((m) => [m.kennung, m.nicht_umlegen_am])).toEqual([['im_messdienst_enthalten', '2026-10-15T08:00:00Z']]);
    expect(mitWahl.get('ws-1')).toBeUndefined();
    const ohne = imMessdienstDesHauses(haus(b.kostenposition.map((p) => ({ ...p, nicht_umlegen_am: null }))));
    expect(ohne.get('ws-1')!.map((m) => m.kennung)).toEqual(['im_messdienst_zweifel']);
    expect(ohne.get('ws-2')!.map((m) => m.kennung)).toEqual(['im_messdienst_zweifel']);
  });
});
