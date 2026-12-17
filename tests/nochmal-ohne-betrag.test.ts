import { afterEach, describe, expect, it, vi } from 'vitest';
import { modellaufruf, NOCHMAL_NUR_BIS_MS, NOCHMAL_OHNE_BETRAG, type Aufruf } from '../lib/server/modell.ts';

/* ===========================================================================
   ADR 0497: eine Rechnung ohne jeden Betrag, obwohl ihr Text Geld nennt, wird
   bis zu NOCHMAL_OHNE_BETRAG-mal neu gelesen; die erste Lesung mit Betrag
   gilt. Ohne Netz: der Lesedienst ist ein nachgebautes `fetch`, das der Reihe
   nach die vorbereiteten Antworten gibt.
   =========================================================================== */

function antwort(annotation: Record<string, unknown>, markdown = '| Gesamtsumme | 414,12 |') {
  return new Response(JSON.stringify({
    pages: [{ index: 0, markdown, images: [], dimensions: { dpi: 200, height: 4032, width: 3024 } }],
    model: 'mistral-ocr-4-1',
    usage_info: { pages_processed: 1, doc_size_bytes: 3 },
    document_annotation: JSON.stringify(annotation),
  }), { status: 200, headers: { 'content-type': 'application/json' } });
}

const LEER = { dokumentart: 'rechnung', bruttobetrag: null, nettobetrag: null, zahlbetrag: null, positionen: [], zwischensummen: [] };
const VOLL = { ...LEER, bruttobetrag: '414,12' };

function lesedienst(...antworten: (() => Response | Promise<Response>)[]) {
  let n = 0;
  const fetch = vi.fn(async () => {
    const naechste = antworten[Math.min(n, antworten.length - 1)];
    n += 1;
    return naechste();
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('Eine Rechnung ohne Betrag wird neu gelesen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('nimmt die erste Lesung mit Betrag', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    const fetch = lesedienst(() => antwort(LEER), () => antwort(VOLL));
    const aufrufe: Aufruf[] = [];
    const r = await modellaufruf(() => {}, (a) => aufrufe.push(a))(new Uint8Array([1, 2, 3]), 'image/jpeg', 'rechnung');
    expect((r?.gelesen as { bruttobetrag: string }).bruttobetrag).toBe('414,12');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(aufrufe).toHaveLength(2);
  });

  it('liest hoechstens NOCHMAL_OHNE_BETRAG-mal neu und gibt dann die letzte Lesung', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    const fetch = lesedienst(() => antwort(LEER));
    const r = await modellaufruf()(new Uint8Array([1, 2, 3]), 'image/jpeg', 'rechnung');
    expect(r?.gelesen).toEqual(LEER);
    expect(fetch).toHaveBeenCalledTimes(1 + NOCHMAL_OHNE_BETRAG);
  });

  it('liest nicht neu, wenn der Betrag da ist oder der Text kein Geld nennt', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    let fetch = lesedienst(() => antwort(VOLL));
    await modellaufruf()(new Uint8Array([1, 2, 3]), 'image/jpeg', 'rechnung');
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
    fetch = lesedienst(() => antwort(LEER, 'Seite 2 von 3'));
    await modellaufruf()(new Uint8Array([1, 2, 3]), 'image/jpeg', 'rechnung');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('behaelt die erste Lesung, wenn die neue scheitert', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    let grund: string | null = null;
    lesedienst(() => antwort(LEER), () => new Response(JSON.stringify({ message: 'Unauthorized' }), {
      status: 401, headers: { 'content-type': 'application/json' },
    }));
    const r = await modellaufruf((g) => { grund = g; })(new Uint8Array([1, 2, 3]), 'image/jpeg', 'rechnung');
    expect(r?.gelesen).toEqual(LEER);
    expect(grund).toBeNull();
  });

  it('liest nicht neu, wenn die bisherigen Lesungen schon zu lange gedauert haben', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    const jetzt = Date.now();
    const uhr = vi.spyOn(Date, 'now');
    // Die erste Lesung endet erst nach der Grenze.
    uhr.mockReturnValue(jetzt);
    const fetch = lesedienst(() => {
      uhr.mockReturnValue(jetzt + NOCHMAL_NUR_BIS_MS);
      return antwort(LEER);
    });
    const r = await modellaufruf()(new Uint8Array([1, 2, 3]), 'image/jpeg', 'rechnung');
    uhr.mockRestore();
    expect(r?.gelesen).toEqual(LEER);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
