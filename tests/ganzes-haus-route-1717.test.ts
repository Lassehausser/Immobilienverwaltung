// Die Angabe „Das ganze Haus ist an einen Mieter vermietet“ am Server
// (ADR 0507, Punkt 4): ueber das Kaestchen und als Antwort auf die Frage nach
// der Lage, beide in dieselbe Angabe. Mit Nachbauten fuer Datenbank,
// Antwortspalte und Vorschlag.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  kopf: {} as Record<string, unknown>,
  spalte: {} as Record<string, unknown>,
  geschrieben: 0,
  vorschlaege: 0,
}));

vi.mock('@/lib/server/antwortspalte', () => ({
  schreibeAntworten: async (_a: unknown, _k: string, aendern: (spalte: unknown) => { spalte: Record<string, unknown> }) => {
    nachbau.spalte = aendern(nachbau.spalte).spalte;
    nachbau.geschrieben += 1;
    return { ok: true, gefunden: true, geschrieben: true, fassung: nachbau.geschrieben, spalte: nachbau.spalte, neu_gelesen: false };
  },
}));
vi.mock('@/lib/server/vertragsvorschlag', async (original) => ({
  ...(await original<typeof import('@/lib/server/vertragsvorschlag')>()),
  vertragsvorschlag: async () => {
    nachbau.vorschlaege += 1;
    const gilt = (nachbau.spalte.angabe_ganzes_haus as { antwort?: string } | undefined)?.antwort === 'ja';
    return {
      ok: true, beleg_id: 'kopf',
      ganzes_haus: { gilt, gelesen: false, angabe: gilt ? true : null, bezeichnung: null, ausschnitt: null, fundstelle: null },
      rueckfragen: { weg: 'ohne_pruefseite', rueckfragen: [], offen: 0, felder: [], sperrend: [], gruende: [], sprungziele: [], offene_punkte: [] },
    };
  },
}));

import { setzeGanzesHaus } from '@/lib/server/ganzes-haus';
import { beantworteRueckfrage } from '@/lib/server/rueckfragen';
import type { Angemeldet } from '@/lib/server/supabase';

/** Ein Client, der fuer jede Zeile von `beleg` den Kopf liefert. */
const angemeldet = {
  benutzerId: 'nutzer-1',
  client: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'kopf', teil_von: null, ...nachbau.kopf }, error: null }) }) }),
    }),
  },
} as unknown as Angemeldet;

beforeEach(() => {
  nachbau.kopf = { geltende_art: 'mietvertrag', vom_nutzer_geprueft: false, automatisch_uebernommen_am: null, frueherer_vertrag: false };
  nachbau.spalte = { 'rueckfrage_wert|beginn|2019-03-01': { antwort: 'stimmt', am: 'x' } };
  nachbau.geschrieben = 0;
  nachbau.vorschlaege = 0;
});

describe('Das Kaestchen ueber PUT /api/belege/[id]/ganzes-haus', () => {
  it('setzt die Angabe, laesst die anderen Antworten stehen und liefert den Stand danach', async () => {
    const r = await setzeGanzesHaus(angemeldet, 'kopf', { ganzes_haus: true });
    expect(r).toMatchObject({ ok: true, beleg_id: 'kopf', schluessel: 'angabe_ganzes_haus', antwort: 'ja', fassung: 1 });
    expect(r.ok && r.ganzes_haus?.gilt).toBe(true);
    expect(nachbau.spalte).toMatchObject({ angabe_ganzes_haus: { antwort: 'ja' }, 'rueckfrage_wert|beginn|2019-03-01': { antwort: 'stimmt' } });
  });

  it('waehlt ab und nimmt zurueck', async () => {
    await setzeGanzesHaus(angemeldet, 'kopf', { ganzes_haus: false });
    expect(nachbau.spalte.angabe_ganzes_haus).toMatchObject({ antwort: 'nein' });
    const r = await setzeGanzesHaus(angemeldet, 'kopf', { ganzes_haus: null });
    expect(r).toMatchObject({ ok: true, antwort: null });
    expect(nachbau.spalte.angabe_ganzes_haus).toBeUndefined();
  });

  it('weist einen falschen Rumpf ab, ohne zu schreiben', async () => {
    const r = await setzeGanzesHaus(angemeldet, 'kopf', { ganzes_haus: 'ja' });
    expect(r).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'ganzes_haus' });
    expect(nachbau.geschrieben).toBe(0);
  });

  it('nimmt an einem uebernommenen Vertrag und an einer Rechnung nichts an', async () => {
    nachbau.kopf.vom_nutzer_geprueft = true;
    expect(await setzeGanzesHaus(angemeldet, 'kopf', { ganzes_haus: true })).toMatchObject({ ok: false, kennung: 'frage_erledigt' });
    nachbau.kopf = { geltende_art: 'rechnung' };
    expect(await setzeGanzesHaus(angemeldet, 'kopf', { ganzes_haus: true })).toMatchObject({ ok: false, code: 'falsche_art' });
    expect(nachbau.geschrieben).toBe(0);
  });
});

describe('Die Antwort „ganzes_haus“ auf die Frage nach der Lage', () => {
  it('wird als Angabe gespeichert, nicht als Wert der Frage', async () => {
    const schluessel = 'rueckfrage_wert|einheit_bezeichnung|';
    const r = await beantworteRueckfrage(angemeldet, 'kopf', { schluessel, antwort: 'ganzes_haus' });
    expect(r).toMatchObject({
      ok: true, schluessel, art: 'rueckfrage_wert', feld: 'einheit_bezeichnung', antwort: { antwort: 'ganzes_haus', wert: null },
    });
    expect(nachbau.spalte.angabe_ganzes_haus).toMatchObject({ antwort: 'ja' });
    expect(nachbau.spalte[schluessel]).toBeUndefined();
  });

  it('an einer anderen Frage gilt sie nicht als Angabe', async () => {
    await beantworteRueckfrage(angemeldet, 'kopf', { schluessel: 'rueckfrage_wert|beginn|2019-03-01', antwort: 'ganzes_haus' });
    expect(nachbau.spalte.angabe_ganzes_haus).toBeUndefined();
  });
});
