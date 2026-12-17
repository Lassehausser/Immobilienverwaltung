// Eine Rechnung ohne Datei, gegen einen Nachbau des Clients. ADR 0383,
// Durchsicht vom 2026-10-16.
//
// Was sich ohne Datenbank am Ablauf festhalten laesst:
//
// 1. Dieselbe Kennung bucht nicht zweimal (Befund 1): steht die Rechnung
//    schon da, wird nichts angelegt und nichts bestaetigt, und die Antwort
//    sagt `schon_erfasst`. Kommt eine andere Anfrage beim Anlegen zuvor, gilt
//    dasselbe. Eine Kennung, unter der ein Dokument mit Datei liegt, wird
//    abgewiesen.
// 2. Eine Ausnahme nach dem Anlegen raeumt die Zeile weg (Befund 3), und
//    scheitert auch das, steht es im Protokoll.
//
// Der Nachbau kennt nur, was dieser Weg fragt; was die Datenbank selbst
// haelt, steht in tests/rechnung-ohne-datei-datenbank.test.ts.

import { describe, expect, it } from 'vitest';
import { erfasseRechnungOhneDatei } from '@/lib/server/rechnung-ohne-datei';
import type { Angemeldet } from '@/lib/server/supabase';
import type { BelegBestaetigt, Fehler } from '@/lib/vertrag';

const NUTZER = 'a0000000-0000-4000-8000-000000000001';
const OBJEKT = 'b0000000-0000-4000-8000-000000000001';
const BELEG = 'c0000000-0000-4000-8000-000000000001';

type Zeile = Record<string, unknown>;
type Vorgabe = {
  /** Tabelle, deren Abfrage wirft, statt zu antworten. */
  wirft?: string;
  /** Tabelle und Art, deren Schreiben mit diesem Fehler antwortet. */
  scheitert?: { tabelle: string; art: 'insert' | 'delete'; fehler: { message: string; code?: string } };
  /** Vor dem Anlegen eingeschoben: eine andere Anfrage legt dieselbe Zeile zuerst an. */
  zuvor?: Zeile;
};

function nachbau(tabellen: Record<string, Zeile[]>, vorgabe: Vorgabe = {}) {
  const geschrieben: { tabelle: string; art: string; werte: unknown }[] = [];
  const from = (tabelle: string) => {
    const alle = (tabellen[tabelle] ??= []);
    let zeilen = [...alle];
    let schreiben: { art: 'insert' | 'update' | 'delete'; werte: unknown } | null = null;
    const ausfuehren = () => {
      if (vorgabe.wirft === tabelle) throw new Error(`${tabelle} nicht erreichbar`);
      if (!schreiben) return { data: zeilen, error: null };
      const s = vorgabe.scheitert;
      if (s && s.tabelle === tabelle && s.art === schreiben.art) return { data: null, error: s.fehler };
      geschrieben.push({ tabelle, art: schreiben.art, werte: schreiben.werte });
      if (schreiben.art === 'delete') {
        for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
        return { data: zeilen, error: null };
      }
      if (schreiben.art === 'update') {
        for (const z of zeilen) Object.assign(z, schreiben.werte);
        return { data: zeilen, error: null };
      }
      const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte]) as Zeile[];
      if (tabelle === 'beleg' && vorgabe.zuvor) {
        alle.push(vorgabe.zuvor);
        return { data: null, error: { message: 'duplicate key value violates unique constraint', code: '23505' } };
      }
      // Die erzeugte Spalte der Datenbank (Migration 0066).
      alle.push(...neu.map((w) => (tabelle === 'beleg'
        ? { ...w, geltende_art: w.bestaetigte_art ?? w.dokumentart ?? null } : { id: `z${alle.length}`, ...w })));
      return { data: neu, error: null };
    };
    const kette: Record<string, unknown> = {};
    const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
    Object.assign(kette, {
      select: () => kette,
      order: () => kette,
      limit: () => kette,
      eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
      neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
      in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
      is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
      not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
      insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
      update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
      delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
      maybeSingle: async () => { const r = ausfuehren(); return { data: r.data?.[0] ?? null, error: r.error }; },
      single: async () => { const r = ausfuehren(); return { data: r.data?.[0] ?? null, error: r.error }; },
      then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
        Promise.resolve().then(ausfuehren).then(fertig, fehlt),
    });
    return kette;
  };
  const angemeldet = { client: { from }, benutzerId: NUTZER, email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, geschrieben, tabellen };
}

function rumpf(ueber: Record<string, unknown> = {}) {
  return {
    beleg_id: BELEG,
    objekt_id: OBJEKT,
    lieferant: 'Papierdienst GmbH',
    rechnungsnummer: null,
    rechnungsdatum: '2025-03-14',
    bruttobetrag_cent: 23_800,
    positionen: [{
      kostenart_code: 'gebaeudereinigung', betrag_cent: 23_800,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: null,
    }],
    ...ueber,
  };
}

const erfasst: Zeile = {
  id: BELEG, benutzer_id: NUTZER, objekt_id: OBJEKT, datei_pfad: null, vom_nutzer_geprueft: true,
  entwurf_geaendert_am: null, lieferant: 'Papierdienst GmbH', rechnungsnummer: null, rechnungsdatum: '2025-03-14',
  bruttobetrag_cent: 23_800, geltende_art: 'rechnung', teil_von: null, datei_sha256: null,
};

function bestand(beleg: Zeile[] = []) {
  return {
    objekt: [{ id: OBJEKT }],
    beleg,
    kostenposition: beleg.length ? [{ id: 'k1', beleg_id: BELEG, betrag_cent: 23_800 }] : [],
    kostenart: [{ id: 'ka1', code: 'gebaeudereinigung', benutzer_id: null }],
  };
}

describe('Dieselbe Kennung bucht nicht zweimal (Befund 1)', () => {
  it('steht die Rechnung schon da, antwortet der Server mit ihr und schreibt nichts', async () => {
    const n = nachbau(bestand([{ ...erfasst }]));
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026);
    expect(a.ok).toBe(true);
    expect(a).toMatchObject({ beleg_id: BELEG, positionen: 1, schon_erfasst: true, doppelverdacht: [], zeilenluecke: null });
    expect(n.geschrieben).toEqual([]);
    expect(n.tabellen.beleg).toHaveLength(1);
  });

  it('kommt eine andere Anfrage beim Anlegen zuvor und hat schon bestaetigt, gilt dasselbe', async () => {
    const n = nachbau(bestand(), { zuvor: { ...erfasst } });
    n.tabellen.kostenposition.push({ id: 'k1', beleg_id: BELEG, betrag_cent: 23_800 });
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026);
    expect(a).toMatchObject({ ok: true, beleg_id: BELEG, schon_erfasst: true });
    expect(n.geschrieben.filter((g) => g.tabelle === 'kostenposition')).toEqual([]);
    expect(n.tabellen.beleg).toHaveLength(1);
  });

  it('eine Kennung mit Datei wird abgewiesen, und nichts wird geschrieben', async () => {
    const n = nachbau(bestand([{ ...erfasst, datei_pfad: `${NUTZER}/${OBJEKT}/${BELEG}.pdf` }]));
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026) as Fehler;
    expect(a).toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'kennung_vergeben', feld: 'beleg_id' });
    expect(n.geschrieben).toEqual([]);
  });

  it('eine zurueckgenommene Rechnung mit Entwurf wird hier nicht gespeichert', async () => {
    const n = nachbau(bestand([{ ...erfasst, vom_nutzer_geprueft: false, entwurf_geaendert_am: '2026-10-16T10:00:00Z' }]));
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026) as Fehler;
    expect(a).toMatchObject({ ok: false, code: 'stand_geaendert', kennung: 'stand_geaendert' });
    expect(n.geschrieben).toEqual([]);
  });

  it('eine Kennung eines anderen Kontos: das Anlegen scheitert am Schluessel, und es gibt eine Absage', async () => {
    const n = nachbau(bestand(), {
      scheitert: { tabelle: 'beleg', art: 'insert', fehler: { message: 'duplicate key', code: '23505' } },
    });
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026) as Fehler;
    expect(a).toMatchObject({ ok: false, kennung: 'kennung_vergeben' });
  });
});

describe('Eine Ausnahme nach dem Anlegen (Befund 3)', () => {
  it('raeumt die angelegte Zeile weg und antwortet mit einem Serverfehler', async () => {
    const n = nachbau(bestand(), { wirft: 'kostenart' });
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026);
    expect(!a.ok && a.code).toBe('serverfehler');
    expect(n.tabellen.beleg).toEqual([]);
    expect(n.geschrieben.map((g) => `${g.tabelle}.${g.art}`)).toEqual(['beleg.insert', 'beleg.delete']);
    expect(n.tabellen.protokoll ?? []).toEqual([]);
  });

  it('scheitert auch das Wegraeumen, steht es im Protokoll', async () => {
    const n = nachbau(bestand(), {
      wirft: 'kostenart',
      scheitert: { tabelle: 'beleg', art: 'delete', fehler: { message: 'Leitung weg' } },
    });
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026);
    expect(!a.ok && a.code).toBe('serverfehler');
    expect(n.tabellen.beleg).toHaveLength(1);
    expect(n.tabellen.protokoll).toEqual([expect.objectContaining({
      benutzer_id: NUTZER, handlung: 'beleg.ohne_datei_nicht_weggeraeumt', gegenstand: 'beleg', gegenstand_id: BELEG,
      einzelheiten: { anlass: 'ausnahme', grund: 'Leitung weg' },
    })]);
  });

  it('eine Absage der Uebernahme raeumt ebenso weg', async () => {
    const n = nachbau(bestand());
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf({
      positionen: [{ ...rumpf().positionen[0], kostenart_code: 'gibt_es_nicht' }],
    }), 2026) as Fehler;
    expect(a.code).toBe('kostenart_unbekannt');
    expect(n.tabellen.beleg).toEqual([]);
  });

  it('nimmt keine Zeile weg, die eine andere Anfrage inzwischen bestaetigt hat', async () => {
    // Die Uebernahme hier sagt `bereits_bestaetigt`, weil die andere zuerst
    // war: dann ist die Rechnung erfasst, nicht gescheitert.
    const n = nachbau(bestand());
    const vorher = n.angemeldet.client.from.bind(n.angemeldet.client);
    let belegAbfragen = 0;
    (n.angemeldet.client as unknown as { from: (t: string) => unknown }).from = (t: string) => {
      if (t === 'beleg') {
        belegAbfragen += 1;
        // Nach dem Anlegen, vor dem Bestaetigen: die andere Anfrage bestaetigt.
        if (belegAbfragen === 3) Object.assign(n.tabellen.beleg[0], { vom_nutzer_geprueft: true, bruttobetrag_cent: 23_800 });
      }
      return vorher(t as never);
    };
    const a = await erfasseRechnungOhneDatei(n.angemeldet, rumpf(), 2026) as BelegBestaetigt;
    expect(a).toMatchObject({ ok: true, beleg_id: BELEG, schon_erfasst: true });
    expect(n.tabellen.beleg).toHaveLength(1);
    expect(n.geschrieben.some((g) => g.tabelle === 'beleg' && g.art === 'delete')).toBe(false);
  });
});
