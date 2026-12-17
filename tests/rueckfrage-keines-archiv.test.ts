// „Keines davon“ auf die Frage nach dem Objekt einer eigenen Abrechnung legt
// sie ins Archiv, ohne Umweg ueber die Pruefseite (ADR 0391, #942).
//
// Gemessen an `beantworteRueckfrage`, mit einem Nachbau der eigenen Abrechnung
// (Stand der Rueckfragen, Ablegen) und des Clients; und an der Route, ob das
// Ablegen im Protokoll steht.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  archiviert: [] as string[],
  reihenfolge: [] as string[],
  scheitert: false,
  /** Die Antwort steht schon: der Stand fragt nicht mehr, er fuehrt auf die Pruefseite. */
  erledigt: false,
  uebernahmeVersucht: [] as string[],
  vermerkt: [] as { handlung: string; einzelheiten: unknown }[],
}));

vi.mock('@/lib/server/eigene-abrechnung', () => ({
  abrechnungsrueckfragen: async (_a: unknown, kopfId: string) => ({
    beleg_id: kopfId,
    stand: nachbau.erledigt ? {
      weg: 'pruefseite', offen: 0, felder: ['objekt'], sperrend: [], rueckfragen: [], sprungziele: [],
      gruende: ['Die Abrechnung gehört nach Ihrer Antwort zu keinem Ihrer Objekte.'],
    } : {
      weg: 'fragen', offen: 1, felder: [], sperrend: [], gruende: [], sprungziele: [],
      rueckfragen: [{
        schluessel: 'rueckfrage_haus|fremdstrasse;40;99999;anderswo@-', art: 'rueckfrage_haus', feld: 'objekt',
        satz: 'Zu welchem Ihrer Objekte gehört die Abrechnung?', begruendung: null, gelesen: null, form: null,
        kandidat: null, auswahl: [{ objekt_id: 'haus-a', name: 'Musterweg 12' }], abweichungen: [], berichtigen: false,
        antworten: ['dieses', 'keines'], antwort: null, zaehlt: true,
      }],
    },
  }),
  legeAbrechnungInsArchiv: async (_a: unknown, kopfId: string) => {
    nachbau.reihenfolge.push('archiv');
    if (nachbau.scheitert) return { ok: false, code: 'serverfehler', meldung: 'gesperrt' };
    nachbau.archiviert.push(kopfId);
    return { ok: true, beleg_id: kopfId, im_archiv: true, war_uebernommen: false, praxis_weggefallen: 0 };
  },
  nachDemLesenVermerkt: async (_a: unknown, kopfId: string) => {
    nachbau.uebernahmeVersucht.push(kopfId);
    return { stand: null, alle: [] };
  },
}));

import { beantworteRueckfrage } from '@/lib/server/rueckfragen';
import type { Angemeldet } from '@/lib/server/supabase';

const SCHLUESSEL = 'rueckfrage_haus|fremdstrasse;40;99999;anderswo@-';

/** Ein Client: der Kopf ist eine eigene Abrechnung, das Speichern der Antwort gelingt. */
function client(antworten: Record<string, unknown> = {}) {
  const geschrieben: unknown[] = [];
  const angemeldet = {
    benutzerId: 'nutzer-1',
    client: {
      from() {
        let update: unknown = null;
        const kette: Record<string, unknown> = {};
        kette.select = () => kette;
        kette.eq = () => kette;
        kette.update = (daten: unknown) => {
          update = daten; geschrieben.push(daten); nachbau.reihenfolge.push('antwort'); return kette;
        };
        kette.maybeSingle = async () => ({
          data: { id: 'kopf', teil_von: null, geltende_art: 'eigene_abrechnung', hinweis_antworten: antworten }, error: null,
        });
        kette.then = (weiter: (x: unknown) => unknown) =>
          Promise.resolve({ data: update === null ? [] : [{ id: 'kopf' }], error: null }).then(weiter);
        return kette;
      },
    },
  } as unknown as Angemeldet;
  return { angemeldet, geschrieben };
}

beforeEach(() => {
  nachbau.archiviert = [];
  nachbau.reihenfolge = [];
  nachbau.scheitert = false;
  nachbau.erledigt = false;
  nachbau.uebernahmeVersucht = [];
});

describe('„Keines davon“ zum Objekt einer eigenen Abrechnung (ADR 0391)', () => {
  it('speichert die Antwort und legt die Abrechnung ins Archiv, ohne Uebernahmeversuch', async () => {
    const c = client();
    const r = await beantworteRueckfrage(c.angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'keines' });
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(nachbau.archiviert).toEqual(['kopf']);
    expect(nachbau.uebernahmeVersucht).toEqual([]);
    expect(r.abrechnung_archiviert).toMatchObject({ im_archiv: true, war_uebernommen: false });
    expect(r.rueckfragen).toBeNull();
    expect(r.eigene_abrechnung).toBeNull();
    // Die Antwort selbst steht wie jede andere.
    expect(JSON.stringify(c.geschrieben[0])).toContain('"antwort":"keines"');
  });

  it('„dieses“ legt nichts ab und versucht wie bisher die Uebernahme', async () => {
    const c = client();
    const r = await beantworteRueckfrage(c.angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'dieses', wert: 'haus-a' });
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(nachbau.archiviert).toEqual([]);
    expect(nachbau.uebernahmeVersucht).toEqual(['kopf']);
    expect(r.abrechnung_archiviert).toBeUndefined();
  });

  /* Befund 2 der Durchsicht: erst ablegen, dann die Antwort speichern. Sonst
     stuende „keines“ da, und der Stand fragte nie wieder. */
  it('legt erst ab und speichert dann; scheitert das Ablegen, bleibt die Antwort ungespeichert', async () => {
    const c = client();
    await beantworteRueckfrage(c.angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'keines' });
    expect(nachbau.reihenfolge).toEqual(['archiv', 'antwort']);

    nachbau.reihenfolge = [];
    nachbau.scheitert = true;
    const d = client();
    const r = await beantworteRueckfrage(d.angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'keines' });
    expect(r.ok).toBe(false);
    expect(d.geschrieben).toEqual([]);
  });

  it('steht „keines“ schon gespeichert, ohne Archiv, legt dieselbe Antwort sie nachtraeglich ab', async () => {
    nachbau.erledigt = true;
    const c = client({ [SCHLUESSEL]: { antwort: 'keines', am: '2026-10-16T09:00:00Z', wert: null } });
    const r = await beantworteRueckfrage(c.angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'keines' });
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(nachbau.archiviert).toEqual(['kopf']);
    expect(r.abrechnung_archiviert).toMatchObject({ im_archiv: true });
    expect(r.antwort).toEqual({ antwort: 'keines', wert: null, am: '2026-10-16T09:00:00Z' });
  });
});
