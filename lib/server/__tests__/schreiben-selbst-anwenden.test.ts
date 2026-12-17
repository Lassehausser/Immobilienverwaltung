// Klar gelesene Mieterhoehungsschreiben wendet die Software selbst an.
// ADR 0407, Punkt 2 (Lasse, 2026-10-20).
//
// Geprueft wird ohne Datenbank: Einstufung, Vorschlag, Bestand und das
// Anwenden kommen aus Nachbauten. Der Fall ist der vom 2026-10-19: eine Datei
// mit zwei Briefen, 2019 (700 ab 01.07.2019) und 2009 (620 ab 01.01.2010).
// Die neue Miete wird angewendet, die alte ist danach ueberholt und wird ohne
// Stufe erledigt.

import { beforeEach, describe, expect, it, vi } from 'vitest';

type Brief = { gilt_ab: string; kaltmiete: number; klar?: boolean };

const nachbau = vi.hoisted(() => ({
  einstufungen: [] as unknown[],
  /** Je Kopf die offenen Briefe, der erste ist der, den der Vorschlag nimmt. */
  briefe: new Map<string, Brief[]>(),
  stufen: [] as { gueltig_ab: string; gueltig_bis: null; betrag_cent: number }[],
  angewendet: [] as { beleg: string; angaben: unknown; ohneBlick: boolean | undefined }[],
}));

vi.mock('@/lib/server/archiv', async (original) => ({
  ...(await original<typeof import('@/lib/server/archiv')>()),
  ladeEinstufungen: async () => ({ ok: true, einstufungen: nachbau.einstufungen }),
}));
vi.mock('@/lib/server/mietanpassung', async (original) => ({
  ...(await original<typeof import('@/lib/server/mietanpassung')>()),
  anpassungsvorschlag: async (_a: unknown, kopf: string) => {
    const b = nachbau.briefe.get(kopf)?.[0];
    if (!b) return { ok: false, code: 'zustand_unmoeglich', meldung: 'kein Brief offen' };
    return {
      ok: true, beleg_id: kopf, gilt_ab: b.gilt_ab, betrag_fehlt: false, frage: null, angewendet_unklar: false,
      vorauswahl: b.klar === false ? null : 'mv-eg',
      neu: { kaltmiete_cent: b.kaltmiete, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
    };
  },
  wendeAnpassungAn: async (_a: unknown, kopf: string, _mv: string, angaben: { ohne_stufe?: boolean }, o?: { ohneBlick?: boolean }) => {
    const b = nachbau.briefe.get(kopf)!.shift()!;
    nachbau.angewendet.push({ beleg: kopf, angaben, ohneBlick: o?.ohneBlick });
    if (!angaben.ohne_stufe) nachbau.stufen.push({ gueltig_ab: b.gilt_ab, gueltig_bis: null, betrag_cent: b.kaltmiete });
    return { ok: true };
  },
}));
vi.mock('@/lib/server/stammdaten', () => ({
  ladeObjektbaeume: async () => ({
    ok: true,
    objekte: [{ einheiten: [{ mietverhaeltnisse: [{ id: 'mv-eg', kaltmieten: nachbau.stufen, vorauszahlungen: [] }] }] }],
  }),
}));

import { klarGelesen, reihenfolge, wendeSchreibenSelbstAn } from '@/lib/server/schreiben-selbst-anwenden';
import type { Angemeldet } from '@/lib/server/supabase';

const ANGEMELDET = {} as Angemeldet;
const aufgabe = (beleg_id: string) => ({ beleg_id, archiv: false, grund: 'aendert_miete' });

beforeEach(() => {
  nachbau.einstufungen = [];
  nachbau.briefe = new Map();
  nachbau.stufen = [{ gueltig_ab: '1982-10-01', gueltig_bis: null, betrag_cent: 30_000 }];
  nachbau.angewendet = [];
});

describe('Klar gelesen', () => {
  const v = (x: object) => ({
    vorauswahl: 'mv', gilt_ab: '2019-07-01', betrag_fehlt: false, frage: null, angewendet_unklar: false, ...x,
  }) as Parameters<typeof klarGelesen>[0];
  it('mit Vorauswahl, Stichtag und Betrag', () => expect(klarGelesen(v({}))).toBe(true));
  it('nicht ohne Vorauswahl, ohne Stichtag, ohne Betrag, mit offener Frage oder unklarer Anwendung', () => {
    expect(klarGelesen(v({ vorauswahl: null }))).toBe(false);
    expect(klarGelesen(v({ gilt_ab: null }))).toBe(false);
    expect(klarGelesen(v({ betrag_fehlt: true }))).toBe(false);
    expect(klarGelesen(v({ frage: { art: 'ab_wann' } }))).toBe(false);
    expect(klarGelesen(v({ angewendet_unklar: true }))).toBe(false);
  });
  it('die juengste Datei zuerst', () => {
    expect(reihenfolge([{ gilt_ab: '2010-01-01' }, { gilt_ab: '2019-07-01' }]).map((x) => x.gilt_ab)).toEqual(['2019-07-01', '2010-01-01']);
  });
});

describe('Anwenden ohne Blick', () => {
  it('eine Datei mit zwei Briefen: die neue Miete mit Stufe, die alte ohne, beide ohne Blick', async () => {
    nachbau.einstufungen = [aufgabe('schmitz')];
    nachbau.briefe.set('schmitz', [{ gilt_ab: '2019-07-01', kaltmiete: 70_000 }, { gilt_ab: '2010-01-01', kaltmiete: 62_000 }]);
    expect(await wendeSchreibenSelbstAn(ANGEMELDET)).toEqual(['schmitz']);
    expect(nachbau.angewendet).toEqual([
      { beleg: 'schmitz', angaben: {}, ohneBlick: true },
      { beleg: 'schmitz', angaben: { ohne_stufe: true }, ohneBlick: true },
    ]);
    expect(nachbau.stufen.map((s) => s.gueltig_ab)).toEqual(['1982-10-01', '2019-07-01']);
  });

  it('zwei Dateien desselben Mietverhaeltnisses: die juengere zuerst, die aeltere ist danach ueberholt', async () => {
    nachbau.einstufungen = [aufgabe('alt'), aufgabe('neu')];
    nachbau.briefe.set('alt', [{ gilt_ab: '2010-01-01', kaltmiete: 62_000 }]);
    nachbau.briefe.set('neu', [{ gilt_ab: '2019-07-01', kaltmiete: 70_000 }]);
    await wendeSchreibenSelbstAn(ANGEMELDET);
    expect(nachbau.angewendet.map((a) => [a.beleg, a.angaben])).toEqual([['neu', {}], ['alt', { ohne_stufe: true }]]);
  });

  it('ein Schreiben, das noch ins offene Jahr reicht, wird angewendet, auch neben einem juengeren', async () => {
    nachbau.einstufungen = [aufgabe('maerz'), aufgabe('juli')];
    nachbau.briefe.set('maerz', [{ gilt_ab: '2025-03-01', kaltmiete: 65_000 }]);
    nachbau.briefe.set('juli', [{ gilt_ab: '2026-07-01', kaltmiete: 70_000 }]);
    await wendeSchreibenSelbstAn(ANGEMELDET);
    expect(nachbau.angewendet.map((a) => [a.beleg, a.angaben])).toEqual([['juli', {}], ['maerz', {}]]);
  });

  it('ein unklares bleibt Aufgabe, und ein Archiveintrag wird nicht angefasst', async () => {
    nachbau.einstufungen = [aufgabe('unklar'), { beleg_id: 'archiv', archiv: true, grund: 'ueberholt' }];
    nachbau.briefe.set('unklar', [{ gilt_ab: '2019-07-01', kaltmiete: 70_000, klar: false }]);
    nachbau.briefe.set('archiv', [{ gilt_ab: '2010-01-01', kaltmiete: 62_000 }]);
    expect(await wendeSchreibenSelbstAn(ANGEMELDET)).toEqual([]);
    expect(nachbau.angewendet).toEqual([]);
  });
});
