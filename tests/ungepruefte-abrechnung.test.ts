// Eine Betriebskostenabrechnung wird nicht berechnet und nicht freigegeben,
// solange ein ungepruefter Vertrag in ihren Zeitraum faellt. ADR 0206,
// Punkt 7, und Folgen vom 2026-09-24.
//
// Ohne Datenbank, mit einem Nachbau des Clients, der je Tabelle eine feste
// Antwort gibt. Gemessen wird nicht die Abfrage -- die laeuft in
// tests/uebernahme.test.ts gegen eine echte Datenbank --, sondern was aus
// ihrer Antwort wird: welches Mietverhaeltnis genannt wird, und dass die
// Freigabe nichts schreibt, wenn sie anhaelt.

import { describe, expect, it } from 'vitest';
import { ungepruefteMietverhaeltnisse } from '@/lib/server/abrechnung';
import { praxismaengel, uebernimmPraxis } from '@/lib/server/eigene-abrechnung';
import { gibFrei } from '@/lib/server/schnappschuss';
import { bestaetigeUebernahme } from '@/lib/server/uebernahme';
import type { Angemeldet } from '@/lib/server/supabase';

/** Ein Client, der je Tabelle dieselbe Antwort gibt, und sich merkt, was gefragt und geschrieben wurde. */
function nachbau(antworten: Record<string, unknown>) {
  const gefragt: string[] = [];
  const geschrieben: string[] = [];
  const client = {
    from(tabelle: string) {
      gefragt.push(tabelle);
      const antwort = { data: antworten[tabelle] ?? [], error: null };
      const kette: Record<string, unknown> = {};
      for (const name of ['select', 'eq', 'in', 'lte', 'or', 'not', 'neq', 'is', 'order', 'limit']) {
        kette[name] = () => kette;
      }
      kette.update = () => { geschrieben.push(tabelle); return kette; };
      kette.maybeSingle = async () => antwort;
      kette.then = (fertig: (a: unknown) => unknown) => Promise.resolve(antwort).then(fertig);
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: 'a@example.invalid', token: '' } as unknown as Angemeldet;
  return { angemeldet, gefragt, geschrieben };
}

describe('Ein ungeprueftes Mietverhaeltnis haelt die Abrechnung an', () => {
  it('nennt das Mietverhaeltnis und seinen Vertrag, und nur das mit ungeprueftem Blatt', async () => {
    const { angemeldet } = nachbau({ beleg: [{ id: 'vertrag-1' }] });
    const gruende = await ungepruefteMietverhaeltnisse(angemeldet, [
      { id: 'mv-1', beleg_id: 'vertrag-1' },
      { id: 'mv-2', beleg_id: 'vertrag-2' },
      { id: 'mv-3', beleg_id: null },
    ]);
    expect(gruende).toEqual([{ art: 'mietverhaeltnis_ungeprueft', mietverhaeltnis: 'mv-1', beleg: 'vertrag-1' }]);
  });

  /* Ein von Hand angelegtes Mietverhaeltnis hat kein Blatt und gilt als
     geprueft (ADR 0206, Punkt 1). Dann wird gar nicht erst gefragt. */
  it('fragt nicht, wenn kein Mietverhaeltnis ein Blatt hat', async () => {
    const { angemeldet, gefragt } = nachbau({});
    expect(await ungepruefteMietverhaeltnisse(angemeldet, [{ id: 'mv-1', beleg_id: null }])).toEqual([]);
    expect(gefragt).toEqual([]);
  });
});

describe('Ein ungeprueftes Mietverhaeltnis haelt die Freigabe an', () => {
  const stand = {
    id: 'abrechnung-1', status: 'entwurf', objekt_id: 'haus-1',
    zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
  };

  it('geht nicht nach geprueft und schreibt nichts', async () => {
    const { angemeldet, geschrieben } = nachbau({
      abrechnung: stand,
      einheit: [{ id: 'wohnung-1' }],
      mietverhaeltnis: [{ id: 'mv-1', beleg_id: 'vertrag-1' }],
      beleg: [{ id: 'vertrag-1' }],
    });
    const antwort = await gibFrei(angemeldet, 'abrechnung-1', 'geprueft');
    expect(antwort).toMatchObject({
      ok: false, code: 'nicht_rechenbar',
      gruende: [{ art: 'mietverhaeltnis_ungeprueft', mietverhaeltnis: 'mv-1', beleg: 'vertrag-1' }],
    });
    expect(geschrieben).toEqual([]);
  });

  /* Ersetzen bleibt moeglich: wer den Stand verwirft, gibt nichts frei. */
  // Seit dem 2026-10-20 mit dem Nachbau weiter unten, der Filter anwendet:
  // das Setzen fragt zurueck, welche Zeile es geaendert hat.
  it('laesst einen Entwurf ersetzen, auch wenn ein Vertrag ungeprueft ist', async () => {
    const d = datenbank({
      abrechnung: [{ ...stand }],
      mietverhaeltnis: [{ id: 'mv-1', beleg_id: 'vertrag-1' }],
      beleg: [{ id: 'vertrag-1', vom_nutzer_geprueft: false }],
      abrechnung_position: [],
    });
    const antwort = await gibFrei(d.angemeldet, 'abrechnung-1', 'ersetzt');
    expect(antwort.ok).toBe(true);
    expect(d.geschrieben.map((w) => [w.tabelle, w.filter])).toEqual([
      ['abrechnung', [['id', 'abrechnung-1'], ['status', 'entwurf']]],
    ]);
  });
});

// --- Die Umlage bestaetigt nur, was gesehen ist, und keines zweimal ----------
//
// Durchsicht von #509, 2026-09-30. Zwei Zusagen, ohne Datenbank gemessen:
//
//   1. Die Bestaetigung der Umlage bestaetigt nur die Blaetter, die die
//      Anfrage als gesehen nennt (`gesehene_blaetter`). Ohne Liste keines,
//      und eine Kennung, die hier nicht offen ist, wird uebergangen.
//   2. Der Haken wird nur gesetzt, wo er noch fehlt. War eine gleichzeitige
//      Anfrage schneller, entsteht kein zweiter Abgleich und kein Vermerk.
//
// Der Nachbau wendet die Filter selbst an und schreibt in seine Tabellen,
// damit eine Bedingung am `update` wirklich greift und nicht nur dasteht.

type Zeile = Record<string, unknown>;
type Schreibvorgang = { tabelle: string; art: 'update' | 'insert' | 'upsert'; werte: unknown; filter: [string, unknown][] };

function datenbank(tabellen: Record<string, Zeile[]>, beimUpdate: (tabelle: string) => void = () => {}) {
  const geschrieben: Schreibvorgang[] = [];
  const gelesen: string[] = [];
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      const filter: [string, unknown][] = [];
      let schreiben: { art: Schreibvorgang['art']; werte: unknown } | null = null;
      const ausfuehren = () => {
        if (!schreiben) {
          gelesen.push(tabelle);
          return { data: zeilen, error: null };
        }
        geschrieben.push({ tabelle, art: schreiben.art, werte: schreiben.werte, filter });
        if (schreiben.art !== 'update') return { data: null, error: null };
        for (const z of zeilen) Object.assign(z, schreiben.werte);
        return { data: zeilen.map((z) => ({ id: z.id })), error: null };
      };
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean, s?: string, w?: unknown) => {
        zeilen = zeilen.filter(f);
        if (s !== undefined) filter.push([s, w]);
        return kette;
      };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w, s, w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        update: (werte: unknown) => { beimUpdate(tabelle); schreiben = { art: 'update', werte }; return kette; },
        insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
        upsert: (werte: unknown) => { schreiben = { art: 'upsert', werte }; return kette; },
        maybeSingle: async () => {
          gelesen.push(tabelle);
          return { data: zeilen[0] ?? null, error: null };
        },
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, geschrieben, gelesen, tabellen };
}

/** Ein Haus mit zwei ungeprueften Blaettern 2027, einem 2026 und einem gepruefften 2027. */
function bestandMitBlaettern(): Record<string, Zeile[]> {
  const blatt = (id: string, geprueft = false): Zeile => ({
    // `geltende_art` ist in der Datenbank generiert (Migration 0066); der
    // Nachbau fuehrt sie als gewoehnliche Spalte.
    id, teil_von: null, dokumentart: 'eigene_abrechnung', geltende_art: 'eigene_abrechnung', vom_nutzer_geprueft: geprueft,
    automatisch_uebernommen_am: '2026-09-30T10:00:00Z', objekt_id: 'haus-1',
  });
  const abrechnung = (id: string, bis: string): Zeile => ({
    id: `ea-${id}`, beleg_id: id, objekt_id: 'haus-1', zeitraum_von: `${bis.slice(0, 4)}-01-01`, zeitraum_bis: bis,
  });
  const abgleich = (belegId: string): Zeile => ({
    beleg_id: belegId, bogen: 'eigene_abrechnung', angesehen: false, extraktion_id: `x-${belegId}`,
    feld: 'zeitraum_von', gelesen: '2027-01-01', vorgeschlagen: '2027-01-01', eingegeben: '2027-01-01',
    ausgang: 'bestaetigt', sicherheit: 0.97, verankert: true, fundstelle: null, erstellt_am: '2026-09-30T10:00:00Z',
  });
  return {
    kostenart: [{ id: 'k-1', code: 'entwaesserung' }],
    umlagepraxis: [],
    beleg: [blatt('b-1'), blatt('b-2'), blatt('b-3'), blatt('b-4', true)],
    eigene_abrechnung: [
      abrechnung('b-1', '2027-12-31'), abrechnung('b-2', '2027-12-31'),
      abrechnung('b-3', '2026-12-31'), abrechnung('b-4', '2027-12-31'),
    ],
    feldabgleich: [abgleich('b-1'), abgleich('b-2')],
  };
}

const PRAXIS = {
  jahr: 2027,
  zeilen: [{
    kostenart_code: 'entwaesserung', schluessel: 'wohnflaeche' as const, herkunft: 'eigene_abrechnung' as const,
    begruendung: 'So steht es auf der Abrechnung.',
  }],
};

const abgehakt = (d: ReturnType<typeof datenbank>) =>
  d.geschrieben.filter((w) => w.tabelle === 'beleg' && w.art === 'update');
const zweiteAbgleiche = (d: ReturnType<typeof datenbank>) =>
  d.geschrieben.filter((w) => w.tabelle === 'feldabgleich' && w.art === 'insert');

describe('Die Bestaetigung der Umlage bestaetigt nur die gesehenen Blaetter', () => {
  it('prueft die Form der Liste', () => {
    expect(praxismaengel({ ...PRAXIS, gesehene_blaetter: ['b-1'] })).toEqual([]);
    for (const falsch of ['b-1', [1], { b: 1 }]) {
      expect(praxismaengel({ ...PRAXIS, gesehene_blaetter: falsch as never }))
        .toEqual(['Die gesehenen Abrechnungen haben nicht die erwartete Form, eine Liste von Kennungen.']);
    }
  });

  it('bestaetigt ohne Liste keines und liest die Blaetter gar nicht erst', async () => {
    const d = datenbank(bestandMitBlaettern());
    const antwort = await uebernimmPraxis(d.angemeldet, 'haus-1', PRAXIS);
    expect(antwort).toMatchObject({ ok: true, bestaetigte_blaetter: [] });
    expect(abgehakt(d)).toEqual([]);
    expect(d.gelesen).not.toContain('eigene_abrechnung');
    expect(d.geschrieben.map((w) => w.tabelle)).toEqual(['umlagepraxis']);
  });

  it('bestaetigt nur die genannten offenen und uebergeht die anderen Kennungen', async () => {
    const d = datenbank(bestandMitBlaettern());
    const antwort = await uebernimmPraxis(d.angemeldet, 'haus-1', {
      ...PRAXIS, gesehene_blaetter: ['b-1', 'b-3', 'b-4', 'gibt-es-nicht'],
    });
    expect(antwort).toMatchObject({ ok: true, bestaetigte_blaetter: ['b-1'] });
    const blatt = (id: string) => d.tabellen.beleg.find((b) => b.id === id)!.vom_nutzer_geprueft;
    expect([blatt('b-1'), blatt('b-2'), blatt('b-3')]).toEqual([true, false, false]);
    expect(abgehakt(d).map((w) => w.filter)).toEqual([[['id', 'b-1'], ['vom_nutzer_geprueft', false]]]);
    expect(zweiteAbgleiche(d)).toHaveLength(1);
  });
});

describe('Eine zweite Bestaetigung desselben Blattes schreibt nichts', () => {
  /* Die andere Anfrage setzt den Haken zwischen Lesen und Schreiben. */
  const schneller = (tabellen: Record<string, Zeile[]>) => (tabelle: string) => {
    if (tabelle === 'beleg') tabellen.beleg.find((b) => b.id === 'b-1')!.vom_nutzer_geprueft = true;
  };

  it('in der Umlage: nicht in der Antwort, kein zweiter Abgleich', async () => {
    const tabellen = bestandMitBlaettern();
    const d = datenbank(tabellen, schneller(tabellen));
    const antwort = await uebernimmPraxis(d.angemeldet, 'haus-1', { ...PRAXIS, gesehene_blaetter: ['b-1'] });
    expect(antwort).toMatchObject({ ok: true, bestaetigte_blaetter: [] });
    expect(abgehakt(d)).toHaveLength(1);
    expect(zweiteAbgleiche(d)).toEqual([]);
  });

  it('am einzelnen Blatt: wie ein schon bestaetigtes, ohne zweiten Abgleich', async () => {
    const tabellen = bestandMitBlaettern();
    const d = datenbank(tabellen, schneller(tabellen));
    const antwort = await bestaetigeUebernahme(d.angemeldet, 'b-1', true);
    expect(antwort).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(zweiteAbgleiche(d)).toEqual([]);
  });

  it('ohne andere Anfrage wie bisher: Haken und ein zweiter Abgleich mit angesehen', async () => {
    const d = datenbank(bestandMitBlaettern());
    const antwort = await bestaetigeUebernahme(d.angemeldet, 'b-1', true);
    expect(antwort).toMatchObject({ ok: true, beleg_id: 'b-1', eigene_abrechnung_id: 'ea-b-1' });
    const [abgleich] = zweiteAbgleiche(d);
    expect((abgleich.werte as Zeile[]).every((z) => z.angesehen === true)).toBe(true);
  });
});

// --- Die Freigabe setzt nur aus dem Zustand, den sie gelesen hat ------------
//
// Gesamtpruefung 2026-10-19: `gibFrei` las den Zustand und setzte danach den
// neuen ohne Bedingung darauf. Ein gleichzeitiges „ersetzt“ konnte so wieder
// auf `geprueft` springen, und zwei gleichzeitige Freigaben fuehrten ihre
// Folgeschritte doppelt aus. Gemessen mit dem Nachbau oben: die andere Anfrage
// setzt den Zustand zwischen Lesen und Schreiben.

describe('Ein gleichzeitig geaenderter Zustand haelt die Freigabe an', () => {
  const freigegeben = (): Record<string, Zeile[]> => ({
    abrechnung: [{
      id: 'abrechnung-1', status: 'geprueft', objekt_id: 'haus-1',
      zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
    }],
    abrechnung_position: [{ id: 'p-1', abrechnung_id: 'abrechnung-1', mietverhaeltnis_id: 'mv-1', freigegeben_am: '2026-10-01T10:00:00Z' }],
  });
  const dazwischen = (tabellen: Record<string, Zeile[]>, zustand: string) => (tabelle: string) => {
    if (tabelle === 'abrechnung') tabellen.abrechnung[0].status = zustand;
  };

  it('eine eben ersetzte Abrechnung springt nicht zurueck', async () => {
    const tabellen = freigegeben();
    const d = datenbank(tabellen, dazwischen(tabellen, 'ersetzt'));
    const antwort = await gibFrei(d.angemeldet, 'abrechnung-1', 'versendet');
    expect(antwort).toMatchObject({
      ok: false, code: 'zustand_unmoeglich', kennung: 'abrechnung_im_zustand', werte: { zustand: 'ersetzt' },
    });
    expect(tabellen.abrechnung[0].status).toBe('ersetzt');
    expect(tabellen.abrechnung[0].versandt_am).toBeUndefined();
    // Keine Folgeschritte: die Freigaben der Ergebnisse werden nicht mehr gelesen.
    expect(d.gelesen).not.toContain('abrechnung_position');
  });

  it('von zwei gleichzeitigen Schritten gilt nur der erste', async () => {
    const tabellen = freigegeben();
    const d = datenbank(tabellen, dazwischen(tabellen, 'versendet'));
    const antwort = await gibFrei(d.angemeldet, 'abrechnung-1', 'versendet');
    expect(antwort).toMatchObject({ ok: false, kennung: 'abrechnung_im_zustand', werte: { zustand: 'versendet' } });
    expect(tabellen.abrechnung[0].versandt_am).toBeUndefined();
  });

  it('ohne andere Anfrage wie bisher', async () => {
    const tabellen = freigegeben();
    const d = datenbank(tabellen);
    const antwort = await gibFrei(d.angemeldet, 'abrechnung-1', 'versendet');
    expect(antwort).toMatchObject({ ok: true, status: 'versendet', freigegeben: ['mv-1'] });
    expect(tabellen.abrechnung[0].status).toBe('versendet');
  });
});
