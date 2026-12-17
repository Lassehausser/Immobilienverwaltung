// Ja auf die Frage nach dem frueheren Vertrag legt ihn ab (#913, #1150).
//
// Lasse am 2026-10-16: statt die Uebernahme mit `frueherer_vertrag`
// abzubrechen, fragt die Kurzabfrage; auf Ja wird der Vertrag abgelegt wie auf
// der Pruefseite (`legeAlsFruehererVertragAb`). Geprueft ohne Datenbank: der
// Vorschlag und das Ablegen sind Nachbauten, die festhalten, womit sie
// gerufen werden.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fruehererVertragFrage, standAus } from '@/lib/rueckfragen';
import type { Hinweisantworten } from '@/lib/beleg/hinweisantworten';
import type { Antwortprobe } from '@/lib/server/vertragsvorschlag';

const nachbau = vi.hoisted(() => ({
  spalte: {} as Record<string, unknown>,
  abgelegt: [] as unknown[],
  /** `beleg.frueherer_vertrag` am Kopf. */
  frueher: false,
  /** Laesst das Ablegen absagen. */
  ablegenScheitert: false,
}));

const WOHNUNG = { einheit_id: 'og', name: '1. OG links', mieter: 'Anna Muster', beginn: '2019-05-01' };
const stand = (antworten: Hinweisantworten) => standAus([fruehererVertragFrage(WOHNUNG, antworten)], []);

vi.mock('@/lib/server/vertragsvorschlag', () => ({
  vertragsvorschlag: async (_a: unknown, _id: string, probe?: Antwortprobe) => {
    const bisher = nachbau.spalte as Hinweisantworten;
    if (probe) {
      const danach = probe.nach(stand(bisher), bisher);
      probe.stand = danach === null ? null : stand(danach);
    }
    return { ok: true, beleg_id: 'kopf', rueckfragen: stand(bisher), felder: { beginn: { wert: '2015-03-01' } } };
  },
}));

vi.mock('@/lib/server/uebernahme', () => ({
  legeAlsFruehererVertragAb: async (_a: unknown, kopfId: string, eingang: unknown) => {
    // Was beim Ablegen schon gespeichert war: es soll noch nichts sein.
    nachbau.abgelegt.push({ kopfId, eingang, antwortenVorher: { ...nachbau.spalte } });
    if (nachbau.ablegenScheitert) {
      return { ok: false, code: 'zustand_unmoeglich', meldung: 'Dieser Vertrag wird nicht als früherer abgelegt.' };
    }
    nachbau.frueher = true;
    return { ok: true, beleg_id: kopfId, objekt_id: 'haus', einheit_id: 'og', nachfolger_id: 'mv-og', auszug: null, auszug_noch_offen: null };
  },
}));

import { beantworteRueckfrage } from '@/lib/server/rueckfragen';
import type { Angemeldet } from '@/lib/server/supabase';

function angemeldet(): Angemeldet {
  const client = {
    from: (tabelle: string) => {
      if (tabelle === 'einheit') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ error: null, data: { objekt_id: 'haus' } }) }) }) };
      }
      expect(tabelle).toBe('beleg');
      return {
        select: () => ({
          eq: (_spalte: string, id: string) => ({
            maybeSingle: async () => ({
              error: null,
              data: id === 'kopf'
                ? { id, teil_von: null, geltende_art: 'mietvertrag', hinweis_antworten: nachbau.spalte, frueherer_vertrag: nachbau.frueher, objekt_id: nachbau.frueher ? 'haus' : null }
                : null,
            }),
          }),
        }),
        update: (werte: { hinweis_antworten: Record<string, unknown> }) => ({
          eq: () => ({
            // Seit ADR 0419 bedingt geschrieben: die Fassung steht als zweite Bedingung dabei.
            eq() { return this; },
            select: async () => {
              nachbau.spalte = werte.hinweis_antworten;
              return { error: null, data: [{ id: 'kopf' }] };
            },
          }),
        }),
      };
    },
  };
  return { client } as unknown as Angemeldet;
}

const SCHLUESSEL = 'rueckfrage_frueher|og/2019-05-01';

beforeEach(() => {
  nachbau.spalte = {};
  nachbau.abgelegt = [];
  nachbau.frueher = false;
  nachbau.ablegenScheitert = false;
});

describe('Die Frage nach dem frueheren Vertrag', () => {
  it('legt ihn auf Ja ab, unter der gefragten Einheit und ihrem Haus, mit dem Beginn nach den Antworten', async () => {
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'ja' });
    expect(r).toMatchObject({
      ok: true, art: 'rueckfrage_frueher', feld: 'einheit', antwort: { antwort: 'ja', wert: null }, rueckfragen: null,
      frueherer_vertrag: { objekt_id: 'haus', einheit_id: 'og', nachfolger_id: 'mv-og', schon_abgelegt: false },
    });
    // Erst abgelegt, dann gespeichert (Durchsicht, Befund 2).
    expect(nachbau.abgelegt).toEqual([{
      kopfId: 'kopf', eingang: { objekt_id: 'haus', einheit_id: 'og', beginn: '2015-03-01' }, antwortenVorher: {},
    }]);
    expect(nachbau.spalte[SCHLUESSEL]).toMatchObject({ antwort: 'ja' });
  });

  it('speichert die Antwort nicht, wenn das Ablegen absagt, und gibt die Absage zurueck', async () => {
    nachbau.ablegenScheitert = true;
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'ja' });
    expect(r).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(nachbau.spalte).toEqual({});
  });

  // Durchsicht, Befund 1: das Ja ist endgueltig, die Ablage wird nicht still aufgehoben.
  describe('ist der Vertrag abgelegt', () => {
    beforeEach(async () => {
      await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'ja' });
      nachbau.abgelegt = [];
    });

    it('lehnt Zuruecknehmen und Aendern ab, und die Antwort bleibt', async () => {
      for (const antwort of [null, 'nein']) {
        const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort });
        expect(r).toMatchObject({
          ok: false, code: 'zustand_unmoeglich', kennung: 'frueherer_vertrag_abgelegt',
          meldung: 'Dieser Mietvertrag ist schon als früherer Vertrag abgelegt. Zurückholen können Sie ihn im Archiv.',
        });
      }
      expect(nachbau.spalte[SCHLUESSEL]).toMatchObject({ antwort: 'ja' });
      expect(nachbau.frueher).toBe(true);
    });

    it('nimmt ein wiederholtes Ja als Erfolg, ohne noch einmal abzulegen', async () => {
      nachbau.spalte = {};
      const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'ja' });
      expect(r).toMatchObject({ ok: true, rueckfragen: null, frueherer_vertrag: { objekt_id: 'haus', schon_abgelegt: true } });
      expect(nachbau.abgelegt).toEqual([]);
      // Fehlte die Antwort, steht sie jetzt da.
      expect(nachbau.spalte[SCHLUESSEL]).toMatchObject({ antwort: 'ja' });
    });
  });

  // Dass danach die Pruefseite kommt, steht in tests/wohnung-erkennen.test.ts
  // (`rueckfragenZumVertrag`); der Nachbau hier rechnet den Stand nur aus der Frage.
  it('legt auf Nein nichts ab', async () => {
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'nein' });
    expect(r).toMatchObject({ ok: true, antwort: { antwort: 'nein' } });
    expect(r.ok && r.frueherer_vertrag).toBeFalsy();
    expect(r.ok && r.rueckfragen).not.toBeNull();
    expect(nachbau.abgelegt).toEqual([]);
  });
});
