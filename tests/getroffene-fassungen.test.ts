// Eine freigegebene Abrechnung sperrt keinen Beleg mehr; die Antwort nennt,
// welche Fassung ihn noch traegt. ADR 0287, Issue #674.
//
// Ohne Datenbank: die Regel ist rein, und die beiden Schreibwege laufen gegen
// einen Nachbau des Clients, der die Filter selbst anwendet und schreibt. Der
// Fall aus #674 ist der erste unter `nimmBestaetigungZurueck`: ein Haus mit
// einer freigegebenen Abrechnung, und daneben ein Mietvertrag ohne
// Kostenzeilen und eine Rechnung eines anderen Jahres.

import { describe, expect, it } from 'vitest';
import { getroffeneFassungen, ladeGetroffeneFassungen } from '@/lib/server/getroffene-fassungen';
import { aenderePosition, nimmBestaetigungZurueck } from '@/lib/server/bestaetigen';
import type { Angemeldet } from '@/lib/server/supabase';
import { rpcUeber } from './schritte-nachbau';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet und schreibt. */
function datenbank(tabellen: Record<string, Zeile[]>) {
  const gelesen: string[] = [];
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let schreiben: { art: 'update' | 'delete'; werte: unknown } | null = null;
      const ausfuehren = () => {
        if (!schreiben) return { data: zeilen, error: null };
        if (schreiben.art === 'update') for (const z of zeilen) Object.assign(z, schreiben.werte);
        else for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
        return { data: zeilen, error: null };
      };
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => { gelesen.push(tabelle); return kette; },
        order: () => kette,
        limit: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
        delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
        maybeSingle: async () => ({ data: ausfuehren().data[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  // Seit ADR 0397 schreibt die Ruecknahme in einem Zug ueber `rpc`.
  Object.assign(client, { rpc: rpcUeber(client) });
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, tabellen, gelesen };
}

/** Das festgehaltene Ergebnis eines Mietverhaeltnisses, so weit es hier zaehlt. */
const ergebnis = (mv: string, bezeichnung: string, kostenzeilen: string[]) => ({
  mietverhaeltnisId: mv, bezeichnung, zeilen: kostenzeilen.map((id) => ({ kostenzeileId: id, anteilCent: 100 })),
});

const STAND_2025 = { id: 'a-2025', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31' };

describe('getroffeneFassungen', () => {
  const ergebnisse = [
    { abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-eg', detail_snapshot: ergebnis('mv-eg', 'EG, Meier', ['kp-wasser']) },
    { abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-og', detail_snapshot: ergebnis('mv-og', 'OG, Schulz', ['kp-wasser']) },
  ];
  const fassung = (id: string, mv: string, zustand: string) => ({
    id, abrechnung_id: 'a-2025', mietverhaeltnis_id: mv, fassung: 1, zustand,
  });

  it('nennt jede freigegebene Fassung, deren Ergebnis eine Kostenzeile des Belegs traegt', () => {
    const getroffen = getroffeneFassungen(
      [STAND_2025], [fassung('f-og', 'mv-og', 'versendet'), fassung('f-eg', 'mv-eg', 'geprueft')], ergebnisse, ['kp-wasser'],
    );
    expect(getroffen).toEqual([
      {
        fassung_id: 'f-eg', abrechnung_id: 'a-2025', jahr: 2025, zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
        mietverhaeltnis_id: 'mv-eg', bezeichnung: 'EG, Meier', fassung: 1, zustand: 'geprueft', beleg: 'enthalten',
      },
      {
        fassung_id: 'f-og', abrechnung_id: 'a-2025', jahr: 2025, zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
        mietverhaeltnis_id: 'mv-og', bezeichnung: 'OG, Schulz', fassung: 1, zustand: 'versendet', beleg: 'enthalten',
      },
    ]);
  });

  it('eine Rechnung, die nicht im Ergebnis steht, trifft nichts, auch im selben Jahr', () => {
    expect(getroffeneFassungen([STAND_2025], [fassung('f-eg', 'mv-eg', 'geprueft')], ergebnisse, ['kp-andere'])).toEqual([]);
  });

  it('ein Entwurf und eine abgeloeste Fassung zaehlen nicht', () => {
    expect(getroffeneFassungen(
      [STAND_2025], [fassung('f-1', 'mv-eg', 'entwurf'), fassung('f-2', 'mv-eg', 'ersetzt')], ergebnisse, ['kp-wasser'],
    )).toEqual([]);
  });

  it('eine Fassung, deren Stand nicht mehr gilt, zaehlt nicht', () => {
    expect(getroffeneFassungen([], [fassung('f-eg', 'mv-eg', 'geprueft')], ergebnisse, ['kp-wasser'])).toEqual([]);
  });

  it('faellt der Beleg erst jetzt in ihr Jahr, fehlt er ihr', () => {
    const getroffen = getroffeneFassungen([STAND_2025], [fassung('f-eg', 'mv-eg', 'geprueft')], ergebnisse, ['kp-neu'], [2025]);
    expect(getroffen.map((f) => [f.fassung_id, f.beleg])).toEqual([['f-eg', 'fehlt']]);
    expect(getroffeneFassungen([STAND_2025], [fassung('f-eg', 'mv-eg', 'geprueft')], ergebnisse, ['kp-neu'], [2026])).toEqual([]);
  });

  it('ein Stand, der vor dem 2026-10-01 festgehalten ist, ohne Ergebnis je Mieter, trifft nichts', () => {
    expect(getroffeneFassungen(
      [STAND_2025], [fassung('f-eg', 'mv-eg', 'geprueft')],
      [{ abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-eg', detail_snapshot: null }], ['kp-wasser'],
    )).toEqual([]);
  });
});

describe('ladeGetroffeneFassungen', () => {
  it('ein Mietvertrag ohne Kostenzeilen fragt die Datenbank gar nicht erst', async () => {
    const d = datenbank({});
    expect(await ladeGetroffeneFassungen(d.angemeldet, 'haus', [])).toEqual([]);
    expect(d.gelesen).toEqual([]);
  });

  it('ohne Haus ist nichts getroffen', async () => {
    const d = datenbank({});
    expect(await ladeGetroffeneFassungen(d.angemeldet, null, ['kp-wasser'])).toEqual([]);
  });
});

/**
 * Der Fall aus #674: ein Haus mit einer freigegebenen Abrechnung 2025. Der
 * Stand traegt noch den alten Zustand `geprueft`, wie ein Altstand aus der
 * Zeit vor ADR 0243; bis zum 2026-10-05 sperrte er jedes Dokument des Hauses.
 */
function hausMitFreigabe() {
  return datenbank({
    objekt: [{ id: 'haus', abrechnungsprinzip: 'abfluss' }],
    beleg: [
      { id: 'wasser', objekt_id: 'haus', vom_nutzer_geprueft: true },
      {
        id: 'hausmeister', objekt_id: 'haus', vom_nutzer_geprueft: true, geltende_art: 'rechnung',
        rechnungsdatum: '2025-03-01', zahlungsdatum: null, bezahlt_im_jahr: 2025,
      },
      { id: 'rechnung-2026', objekt_id: 'haus', vom_nutzer_geprueft: true },
      { id: 'mietvertrag', objekt_id: 'haus', vom_nutzer_geprueft: true },
    ],
    kostenposition: [
      { id: 'kp-wasser', beleg_id: 'wasser', objekt_id: 'haus', umlageschluessel: 'wohnflaeche', einheit_id: null },
      { id: 'kp-2026', beleg_id: 'rechnung-2026', objekt_id: 'haus', umlageschluessel: 'wohnflaeche', einheit_id: null },
      {
        id: 'kp-hm', beleg_id: 'hausmeister', objekt_id: 'haus', umlageschluessel: 'nicht_umlagefaehig', einheit_id: null,
        leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
      },
    ],
    abrechnung: [{ ...STAND_2025, objekt_id: 'haus', status: 'geprueft' }],
    abrechnung_position: [
      { abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-eg', detail_snapshot: ergebnis('mv-eg', 'EG, Meier', ['kp-wasser']) },
    ],
    ausgangsfassung: [{
      id: 'f-eg', abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-eg', fassung: 2, zustand: 'versendet',
      art: 'betriebskostenabrechnung',
    }],
  });
}

describe('nimmBestaetigungZurueck (#674)', () => {
  it('nimmt zurueck, obwohl das Haus eine freigegebene Abrechnung hat, und nennt die Fassung', async () => {
    const d = hausMitFreigabe();
    const r = await nimmBestaetigungZurueck(d.angemeldet, 'wasser');
    expect(r).toMatchObject({ ok: true, beleg_id: 'wasser', positionen: 1 });
    if (!r.ok) return;
    expect((r as { freigegebene_fassungen?: unknown[] }).freigegebene_fassungen).toEqual([
      expect.objectContaining({ fassung_id: 'f-eg', jahr: 2025, bezeichnung: 'EG, Meier', fassung: 2, beleg: 'enthalten' }),
    ]);
    expect(d.tabellen.beleg.find((b) => b.id === 'wasser')).toMatchObject({ vom_nutzer_geprueft: false });
    expect(d.tabellen.kostenposition.map((k) => k.id)).toEqual(['kp-2026', 'kp-hm']);
    // Die Fassung und ihr Stand bleiben, wie sie sind.
    expect(d.tabellen.ausgangsfassung[0]).toMatchObject({ zustand: 'versendet', abrechnung_id: 'a-2025' });
    expect(d.tabellen.abrechnung[0]).toMatchObject({ status: 'geprueft' });
  });

  it('eine Rechnung eines anderen Jahres: zurueckgenommen, nichts getroffen', async () => {
    const d = hausMitFreigabe();
    const r = await nimmBestaetigungZurueck(d.angemeldet, 'rechnung-2026');
    expect(r).toMatchObject({ ok: true, positionen: 1, freigegebene_fassungen: [] });
  });

  it('ein Mietvertrag ohne Kostenzeilen: zurueckgenommen, nichts getroffen', async () => {
    const d = hausMitFreigabe();
    const r = await nimmBestaetigungZurueck(d.angemeldet, 'mietvertrag');
    expect(r).toMatchObject({ ok: true, positionen: 0, freigegebene_fassungen: [] });
    expect(d.tabellen.beleg.find((b) => b.id === 'mietvertrag')).toMatchObject({ vom_nutzer_geprueft: false });
  });
});

describe('aenderePosition nach der Freigabe', () => {
  it('aendert den Schluessel und nennt die Fassung, die mit dem bisherigen gerechnet ist', async () => {
    const d = hausMitFreigabe();
    const r = await aenderePosition(d.angemeldet, 'kp-wasser', { umlageschluessel: 'einheiten' });
    expect(r).toMatchObject({ ok: true, umlageschluessel: 'einheiten' });
    if (!r.ok) return;
    expect((r as { freigegebene_fassungen: { fassung_id: string }[] }).freigegebene_fassungen.map((f) => f.fassung_id))
      .toEqual(['f-eg']);
    expect(d.tabellen.kostenposition.find((k) => k.id === 'kp-wasser')).toMatchObject({ umlageschluessel: 'einheiten' });
  });

  it('derselbe Schluessel noch einmal trifft nichts', async () => {
    const d = hausMitFreigabe();
    const r = await aenderePosition(d.angemeldet, 'kp-wasser', { umlageschluessel: 'wohnflaeche' });
    expect(r).toMatchObject({ ok: true, freigegebene_fassungen: [] });
  });

  it('eine Zeile, die in keiner Fassung steht, trifft nichts', async () => {
    const d = hausMitFreigabe();
    const r = await aenderePosition(d.angemeldet, 'kp-2026', { umlageschluessel: 'einheiten' });
    expect(r).toMatchObject({ ok: true, freigegebene_fassungen: [] });
  });

  /* Durchsicht der Einreichung, Befund 2: eine Zeile, die bisher nicht
     umgelegt wurde, steht in keinem Ergebnis eines Mieters. Wird sie jetzt
     umgelegt, fehlt sie der freigegebenen Fassung ihres Jahres. */
  it('eine bisher nicht umgelegte Zeile, die jetzt umgelegt wird, fehlt der Fassung ihres Jahres', async () => {
    const d = hausMitFreigabe();
    const r = await aenderePosition(d.angemeldet, 'kp-hm', { umlageschluessel: 'einheiten' });
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    expect((r as { freigegebene_fassungen: { fassung_id: string; beleg: string }[] }).freigegebene_fassungen
      .map((f) => [f.fassung_id, f.beleg])).toEqual([['f-eg', 'fehlt']]);
  });

  it('bezahlt in einem Jahr ohne geltenden Stand: nichts', async () => {
    const d = hausMitFreigabe();
    d.tabellen.beleg.find((b) => b.id === 'hausmeister')!.bezahlt_im_jahr = 2026;
    const r = await aenderePosition(d.angemeldet, 'kp-hm', { umlageschluessel: 'einheiten' });
    expect(r).toMatchObject({ ok: true, freigegebene_fassungen: [] });
  });
});
