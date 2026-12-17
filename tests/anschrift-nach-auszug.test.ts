// Wohin die Abrechnung nach dem Auszug geht: eine Anschrift oder die bisherige
// Anschrift der Wohnung, und nie beides. ADR 0246, ADR 0316, Punkt 3 (#797).
//
// Gegen einen Nachbau der Datenbank, der die Filter selbst anwendet, wie in
// tests/nicht-still-weiterrechnen.test.ts: gemessen wird, was die beiden
// Wege schreiben. Der ganze Weg bis zum Dokument laeuft gegen die echte
// Datenbank in tests/ausgang.test.ts (nur in der CI). Namen und Anschriften
// erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import { setzeAnschriftNachAuszug, setzeNachAuszugAnWohnungsanschrift } from '@/lib/server/mieter';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let aenderung: Zeile | null = null;
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      const wende = () => {
        if (aenderung) for (const z of zeilen) Object.assign(z, aenderung);
        return zeilen;
      };
      Object.assign(kette, {
        select: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        update: (werte: Zeile) => { aenderung = werte; return kette; },
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: wende(), error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

function bestand(): Record<string, Zeile[]> {
  return {
    mietverhaeltnis: [{ id: 'mv-1', ende: '2025-06-30', nach_auszug_an_wohnungsanschrift: false }],
    mietverhaeltnis_mieter: [
      { mietverhaeltnis_id: 'mv-1', mieter_id: 'm-anna' },
      { mietverhaeltnis_id: 'mv-1', mieter_id: 'm-bernd' },
    ],
    mieter: [
      { id: 'm-anna', adresse_nach_auszug: 'Gartenweg 3\n79100 Freiburg' },
      { id: 'm-bernd', adresse_nach_auszug: 'Gartenweg 3\n79100 Freiburg' },
      { id: 'm-fremd', adresse_nach_auszug: 'Fremdweg 1' },
    ],
  };
}

describe('Die Wahl „an die bisherige Anschrift der Wohnung“ (ADR 0316, Punkt 3)', () => {
  it('wird je Mietverhaeltnis gemerkt, und eine gespeicherte Anschrift faellt bei allen seinen Mietern weg', async () => {
    const b = bestand();
    const antwort = await setzeNachAuszugAnWohnungsanschrift(datenbank(b), 'mv-1', true);
    expect(antwort).toEqual({ ok: true, anschrift: null, an_wohnungsanschrift: true, ohne_ende: false });
    expect(b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift).toBe(true);
    expect(b.mieter.map((m) => m.adresse_nach_auszug)).toEqual([null, null, 'Fremdweg 1']);
  });

  it('mit false wird nur die Wahl zurueckgenommen, eine Anschrift bleibt', async () => {
    const b = bestand();
    b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift = true;
    const antwort = await setzeNachAuszugAnWohnungsanschrift(datenbank(b), 'mv-1', false);
    expect(antwort).toEqual({ ok: true, anschrift: 'Gartenweg 3\n79100 Freiburg', an_wohnungsanschrift: false, ohne_ende: false });
    expect(b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift).toBe(false);
  });

  it('eine Anschrift nimmt die Wahl zurueck', async () => {
    const b = bestand();
    b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift = true;
    const antwort = await setzeAnschriftNachAuszug(datenbank(b), 'mv-1', 'Neuer Weg 5, 10115 Berlin');
    expect(antwort).toEqual({ ok: true, anschrift: 'Neuer Weg 5, 10115 Berlin', an_wohnungsanschrift: false, ohne_ende: false });
    expect(b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift).toBe(false);
  });

  it('null nimmt beides zurueck: die Frage ist wieder offen', async () => {
    const b = bestand();
    b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift = true;
    const antwort = await setzeAnschriftNachAuszug(datenbank(b), 'mv-1', null);
    expect(antwort).toEqual({ ok: true, anschrift: null, an_wohnungsanschrift: false, ohne_ende: false });
    expect(b.mietverhaeltnis[0].nach_auszug_an_wohnungsanschrift).toBe(false);
    expect(b.mieter.filter((m) => m.id !== 'm-fremd').map((m) => m.adresse_nach_auszug)).toEqual([null, null]);
  });

  it('nimmt nur true oder false', async () => {
    expect(await setzeNachAuszugAnWohnungsanschrift(datenbank(bestand()), 'mv-1', 'ja'))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'an_wohnungsanschrift' });
  });

  it('ein Mietverhaeltnis, das es nicht gibt', async () => {
    expect(await setzeNachAuszugAnWohnungsanschrift(datenbank(bestand()), 'mv-fehlt', true))
      .toMatchObject({ ok: false, code: 'position_nicht_gefunden' });
  });

  /* Ohne Ende wirkt die Antwort nicht (`empfaenger`). Sie wird nicht
     abgelehnt, aber die Antwort sagt es, damit die Oberflaeche warnt: die
     Mieter koennen einen zweiten Wohnsitz haben (Lasse, 2026-10-07,
     ADR 0316). */
  it('ohne Ende wird die Wahl nicht abgelehnt, aber gemeldet', async () => {
    const b = bestand();
    b.mietverhaeltnis[0].ende = null;
    expect(await setzeNachAuszugAnWohnungsanschrift(datenbank(b), 'mv-1', true))
      .toEqual({ ok: true, anschrift: null, an_wohnungsanschrift: true, ohne_ende: true });
  });

  it('ohne Ende wird auch eine Anschrift nicht abgelehnt, aber gemeldet', async () => {
    const b = bestand();
    b.mietverhaeltnis[0].ende = null;
    expect(await setzeAnschriftNachAuszug(datenbank(b), 'mv-1', 'Zweitweg 2, 79100 Freiburg'))
      .toEqual({ ok: true, anschrift: 'Zweitweg 2, 79100 Freiburg', an_wohnungsanschrift: false, ohne_ende: true });
  });

  it('ohne Ende meldet das Entfernen nichts: es ist keine Antwort gespeichert', async () => {
    const b = bestand();
    b.mietverhaeltnis[0].ende = null;
    expect(await setzeAnschriftNachAuszug(datenbank(b), 'mv-1', null)).toMatchObject({ ok: true, ohne_ende: false });
  });
});
