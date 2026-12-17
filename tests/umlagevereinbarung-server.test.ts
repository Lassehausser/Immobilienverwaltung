// Die Serverseite der Umlagevereinbarung (ADR 0433), gegen einen Nachbau des
// Clients, der die Filter selbst anwendet.

import { describe, expect, it } from 'vitest';
import { beantworteUmlage, setzeUmlageAusVertrag, setzeUmlagevereinbarung } from '@/lib/server/umlagevereinbarung';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let filter: ((z: Zeile) => boolean)[] = [];
      let vorgang: { art: 'lesen' } | { art: 'aendern'; werte: Zeile } | { art: 'loeschen' } = { art: 'lesen' };
      const kette: Record<string, unknown> = {};
      const passt = (z: Zeile) => filter.every((f) => f(z));
      const nimm = (f: (z: Zeile) => boolean) => { filter = [...filter, f]; return kette; };
      const fuehreAus = () => {
        const getroffen = alle.filter(passt);
        if (vorgang.art === 'aendern') for (const z of getroffen) Object.assign(z, vorgang.werte);
        if (vorgang.art === 'loeschen') tabellen[tabelle] = alle.filter((z) => !passt(z));
        return getroffen;
      };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        update: (werte: Zeile) => { vorgang = { art: 'aendern', werte }; return kette; },
        delete: () => { vorgang = { art: 'loeschen' }; return kette; },
        insert: (neu: Zeile[]) => { alle.push(...neu.map((z) => ({ ...z }))); return Promise.resolve({ data: null, error: null }); },
        upsert: (neu: Zeile[]) => {
          for (const z of neu) {
            const da = alle.find((a) => a.mietverhaeltnis_id === z.mietverhaeltnis_id && a.kostenart_id === z.kostenart_id);
            if (da) Object.assign(da, z); else alle.push({ ...z });
          }
          return Promise.resolve({ data: null, error: null });
        },
        maybeSingle: async () => ({ data: fuehreAus()[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: fuehreAus(), error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const KOSTENARTEN = ['grundsteuer', 'muellbeseitigung', 'hauswart', 'heizung', 'rohrreinigung']
  .map((code) => ({ id: `ka-${code}`, code, benutzer_id: null }));

function bestand(art: string | null, zeilen: Zeile[] = []): Record<string, Zeile[]> {
  return {
    mietverhaeltnis: [{ id: 'mv', umlagevereinbarung: art }],
    mietverhaeltnis_kostenart: zeilen,
    kostenart: KOSTENARTEN,
  };
}

describe('Aus dem Mietvertrag (ADR 0433, Punkt 2 und 3)', () => {
  it('schreibt Art und Einzelliste und ersetzt, was vorher stand', async () => {
    const t = bestand('keine', [{ mietverhaeltnis_id: 'mv', kostenart_id: 'ka-hauswart', quelle: 'vermieter', umlegen: false }]);
    const f = await setzeUmlageAusVertrag(datenbank(t), 'mv', {
      art: 'einzeln', kostenarten: [{ code: 'grundsteuer', wortlaut: 'Grundsteuer' }, { code: 'unbekannt', wortlaut: 'X' }], ohneKostenart: [],
    });
    expect(f).toBeNull();
    expect(t.mietverhaeltnis[0].umlagevereinbarung).toBe('einzeln');
    expect(t.mietverhaeltnis_kostenart).toEqual([
      { mietverhaeltnis_id: 'mv', kostenart_id: 'ka-grundsteuer', quelle: 'vertrag', umlegen: true, wortlaut: 'Grundsteuer' },
    ]);
  });

  it('eine leere Lesung laesst stehen, was da ist', async () => {
    const t = bestand('pauschal');
    expect(await setzeUmlageAusVertrag(datenbank(t), 'mv', { art: null, kostenarten: [], ohneKostenart: [] })).toBeNull();
    expect(t.mietverhaeltnis[0].umlagevereinbarung).toBe('pauschal');
  });
});

describe('Die Antworten des Vermieters', () => {
  const vertrag = { mietverhaeltnis_id: 'mv', kostenart_id: 'ka-grundsteuer', quelle: 'vertrag', umlegen: true, wortlaut: 'Grundsteuer' };

  it('nimmt eine Antwort auf eine nicht vereinbarte Kostenart', async () => {
    const t = bestand('einzeln', [{ ...vertrag }]);
    const s = await beantworteUmlage(datenbank(t), 'mv', { antworten: [{ kostenart_code: 'muellbeseitigung', umlegen: false }] });
    expect(s).toMatchObject({ ok: true, umlagevereinbarung: 'einzeln' });
    expect(s.ok && s.kostenarten.find((k) => k.kostenart_code === 'muellbeseitigung')).toMatchObject({ quelle: 'vermieter', umlegen: false });
  });

  it('weist eine vereinbarte, eine nicht gefragte und eine unbekannte Kostenart ab', async () => {
    const db = () => datenbank(bestand('einzeln', [{ ...vertrag }]));
    for (const code of ['grundsteuer', 'heizung']) {
      expect(await beantworteUmlage(db(), 'mv', { antworten: [{ kostenart_code: code, umlegen: true }] }))
        .toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'frage_erledigt' });
    }
    expect(await beantworteUmlage(db(), 'mv', { antworten: [{ kostenart_code: 'gibt_es_nicht', umlegen: true }] }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'kostenart_nicht_zugeordnet' });
  });

  it('nimmt bei unbekannter Vereinbarung keine Antwort mehr an, auch nicht zu Nr. 17 (ADR 0495, Punkt 4)', async () => {
    // Bis zum 2026-11-13 nahm dieser Weg die Antwort der Rechnung zu Nr. 17
    // (ADR 0482). Seither antwortet die Rechnung ueber die eigene Route.
    for (const code of ['rohrreinigung', 'muellbeseitigung']) {
      const t = bestand(null);
      expect(await beantworteUmlage(datenbank(t), 'mv', { antworten: [{ kostenart_code: code, umlegen: true }] }))
        .toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'frage_erledigt' });
      expect(t.mietverhaeltnis_kostenart).toEqual([]);
    }
  });

  it('weist einen kaputten Rumpf ab und ein fehlendes Mietverhaeltnis', async () => {
    const db = datenbank(bestand('einzeln'));
    expect(await beantworteUmlage(db, 'mv', { antworten: [] })).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await beantworteUmlage(db, 'mv', { antworten: [{ kostenart_code: 'hauswart' }] })).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await beantworteUmlage(db, 'anderes', { antworten: [{ kostenart_code: 'hauswart', umlegen: true }] }))
      .toMatchObject({ ok: false, code: 'position_nicht_gefunden', kennung: 'gibt_es_nicht_mehr' });
  });

  it('eine neue Art nimmt die Antworten weg, und ohne einzeln auch die Einzelliste', async () => {
    const zeilen = () => [{ ...vertrag }, { mietverhaeltnis_id: 'mv', kostenart_id: 'ka-hauswart', quelle: 'vermieter', umlegen: false }];
    const t = bestand('pauschal', zeilen());
    expect(await setzeUmlagevereinbarung(datenbank(t), 'mv', { umlagevereinbarung: 'einzeln' })).toMatchObject({ ok: true });
    expect(t.mietverhaeltnis_kostenart.map((z) => z.quelle)).toEqual(['vertrag']);
    const u = bestand('einzeln', zeilen());
    expect(await setzeUmlagevereinbarung(datenbank(u), 'mv', { umlagevereinbarung: 'keine' })).toMatchObject({ ok: true, umlagevereinbarung: 'keine' });
    expect(u.mietverhaeltnis_kostenart).toEqual([]);
  });

  it('eine Antwort ueberschreibt nie eine Zeile aus dem Vertrag', async () => {
    const t = bestand('keine', [{ ...vertrag }]);
    expect(await beantworteUmlage(datenbank(t), 'mv', { antworten: [{ kostenart_code: 'grundsteuer', umlegen: true }] }))
      .toMatchObject({ ok: false, kennung: 'frage_erledigt' });
    expect(t.mietverhaeltnis_kostenart).toEqual([vertrag]);
  });

  it('dieselbe Art aendert nichts, eine falsche wird abgewiesen', async () => {
    const t = bestand('einzeln', [{ mietverhaeltnis_id: 'mv', kostenart_id: 'ka-hauswart', quelle: 'vermieter', umlegen: false }]);
    expect(await setzeUmlagevereinbarung(datenbank(t), 'mv', { umlagevereinbarung: 'einzeln' })).toMatchObject({ ok: true });
    expect(t.mietverhaeltnis_kostenart).toHaveLength(1);
    expect(await setzeUmlagevereinbarung(datenbank(t), 'mv', { umlagevereinbarung: 'alles' })).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });
});
