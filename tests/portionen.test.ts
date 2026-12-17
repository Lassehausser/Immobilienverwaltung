// Keine Liste endet still an der Zeilengrenze. ADR 0298, Punkt 4.
//
// Ohne Datenbank: ein nachgebautes `fetch` spielt die Datenbank und schneidet
// wie sie nach `ZEILENGRENZE` Zeilen ab. Der letzte Fall geht durch den
// echten Client aus supabase-js, damit feststeht, dass dessen Abfragen
// ueberhaupt durch dieses `fetch` laufen und die zusammengesetzte Antwort
// lesen koennen.

import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { festeReihenfolge, ohneAbschneiden, ZEILENGRENZE } from '../lib/server/portionen.ts';

const BASIS = 'http://datenbank.test/rest/v1';

type Gesehen = { url: URL; methode: string; kopf: Headers };

/** Eine Datenbank mit `anzahl` Zeilen, die je Antwort hoechstens ZEILENGRENZE herausgibt. */
function datenbank(anzahl: number, absage?: (url: URL) => Response | null) {
  const gesehen: Gesehen[] = [];
  const zeilen = Array.from({ length: anzahl }, (_, i) => ({ id: `z${String(i).padStart(5, '0')}` }));
  const holen: typeof fetch = async (eingabe, init) => {
    const url = new URL(String(eingabe));
    gesehen.push({ url, methode: init?.method ?? 'GET', kopf: new Headers(init?.headers) });
    const fertig = absage?.(url);
    if (fertig) return fertig;
    const von = Number(url.searchParams.get('offset') ?? 0);
    const wieviel = Math.min(Number(url.searchParams.get('limit') ?? ZEILENGRENZE), ZEILENGRENZE);
    const stueck = zeilen.slice(von, von + wieviel);
    const bereich = stueck.length === 0 ? '*/*' : `${von}-${von + stueck.length - 1}/*`;
    return new Response(JSON.stringify(stueck), {
      status: 200, headers: { 'content-type': 'application/json', 'content-range': bereich },
    });
  };
  return { holen, gesehen };
}

describe('Eine Liste unter der Grenze', () => {
  it('geht unveraendert durch, mit einer einzigen Anfrage', async () => {
    const { holen, gesehen } = datenbank(999);
    const antwort = await ohneAbschneiden(holen)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect((await antwort.json()).length).toBe(999);
    expect(gesehen).toHaveLength(1);
  });
});

describe('Eine Liste an der Grenze', () => {
  it('wird ganz geholt: 2500 Zeilen statt 1000', async () => {
    const { holen } = datenbank(2500);
    const antwort = await ohneAbschneiden(holen)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    const alle = await antwort.json() as { id: string }[];
    expect(alle).toHaveLength(2500);
    expect(new Set(alle.map((z) => z.id)).size).toBe(2500);
    expect(antwort.headers.get('content-range')).toBe('0-2499/*');
  });

  it('holt genau 1000 Zeilen mit einer Anfrage zu viel, nicht mit einer Schleife', async () => {
    const { holen, gesehen } = datenbank(1000);
    const antwort = await ohneAbschneiden(holen)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect((await antwort.json()).length).toBe(1000);
    // Die erste, dann von vorn: 0 bis 999 voll, 1000 leer.
    expect(gesehen).toHaveLength(3);
  });

  it('holt die Portionen in fester Reihenfolge, die des Aufrufers zuerst', async () => {
    const { holen, gesehen } = datenbank(1500);
    await ohneAbschneiden(holen)(`${BASIS}/beleg?select=id&order=erstellt_am.asc`, { method: 'GET' });
    const portionen = gesehen.slice(1);
    expect(portionen.map((g) => g.url.searchParams.get('order'))).toEqual([
      'erstellt_am.asc,id.asc', 'erstellt_am.asc,id.asc',
    ]);
    expect(portionen.map((g) => g.url.searchParams.get('offset'))).toEqual(['0', '1000']);
    expect(portionen.every((g) => g.url.searchParams.get('limit') === String(ZEILENGRENZE))).toBe(true);
  });

  it('verwirft den Rumpf der ersten, vollen Antwort', async () => {
    const { holen } = datenbank(1500);
    let verworfen = false;
    const mitBeobachtung: typeof fetch = async (eingabe, init) => {
      const antwort = await holen(eingabe, init);
      if (new URL(String(eingabe)).searchParams.has('offset')) return antwort;
      const text = await antwort.text();
      const rumpf = new ReadableStream({
        pull(steuerung) { steuerung.enqueue(new TextEncoder().encode(text)); steuerung.close(); },
        cancel() { verworfen = true; },
      }, { highWaterMark: 0 });
      return new Response(rumpf, { status: antwort.status, headers: antwort.headers });
    };
    await ohneAbschneiden(mitBeobachtung)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect(verworfen).toBe(true);
  });

  it('nimmt die Kopfzeilen des Aufrufers mit in jede Portion', async () => {
    const { holen, gesehen } = datenbank(1200);
    await ohneAbschneiden(holen)(`${BASIS}/beleg?select=id`, {
      method: 'GET', headers: { Authorization: 'Bearer traeger' },
    });
    expect(gesehen.every((g) => g.kopf.get('authorization') === 'Bearer traeger')).toBe(true);
  });

  it('gibt eine Absage der Datenbank weiter statt eines gekuerzten Ergebnisses', async () => {
    const { holen } = datenbank(1500, (url) => (url.searchParams.get('offset') === '1000'
      ? Response.json({ message: 'column beleg.id does not exist' }, { status: 400 })
      : null));
    const antwort = await ohneAbschneiden(holen)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect(antwort.status).toBe(400);
  });
});

describe('Was nicht nachgeholt wird', () => {
  const faelle: [string, string, RequestInit][] = [
    ['eine eigene Grenze', `${BASIS}/beleg?select=id&limit=5`, { method: 'GET' }],
    ['ein eigener Bereich', `${BASIS}/beleg?select=id&offset=0&limit=1000`, { method: 'GET' }],
    ['single()', `${BASIS}/beleg?select=id`, { method: 'GET', headers: { Accept: 'application/vnd.pgrst.object+json' } }],
    ['csv()', `${BASIS}/beleg?select=id`, { method: 'GET', headers: { Accept: 'text/csv' } }],
    ['ein Schreiben', `${BASIS}/beleg?select=id`, { method: 'POST', body: '[]' }],
    ['ein Funktionsaufruf', `${BASIS}/rpc/irgendwas`, { method: 'GET' }],
    ['der Speicher', 'http://datenbank.test/storage/v1/object/belege/a.pdf', { method: 'GET' }],
  ];
  for (const [name, url, init] of faelle) {
    it(name, async () => {
      const { holen, gesehen } = datenbank(1500);
      await ohneAbschneiden(holen)(url, init);
      expect(gesehen).toHaveLength(1);
    });
  }
});

describe('Die feste Reihenfolge', () => {
  it('haengt id an, wenn der Aufrufer keine nennt', () => {
    expect(festeReihenfolge('beleg', null)).toBe('id.asc');
  });

  it('haengt id nicht doppelt an', () => {
    expect(festeReihenfolge('beleg', 'id.desc')).toBe('id.desc');
  });

  it('nimmt bei einer Tabelle ohne id ihren Schluessel', () => {
    expect(festeReihenfolge('mietverhaeltnis_mieter', 'mieter_id.desc'))
      .toBe('mieter_id.desc,mietverhaeltnis_id.asc');
  });
});

describe('Die Grenze', () => {
  it('ist dieselbe wie max_rows in supabase/config.toml', () => {
    const text = readFileSync('supabase/config.toml', 'utf8');
    const wert = /^max_rows\s*=\s*(\d+)/m.exec(text);
    expect(wert && Number(wert[1])).toBe(ZEILENGRENZE);
  });

});

describe('Durch den Client aus supabase-js', () => {
  it('bekommt eine Liste ueber der Grenze ganz', async () => {
    const { holen } = datenbank(2345);
    const client = createClient('http://datenbank.test', 'schluessel', {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { fetch: ohneAbschneiden(holen) },
    });
    const { data, error } = await client.from('beleg').select('id').order('erstellt_am');
    expect(error).toBeNull();
    expect(data).toHaveLength(2345);
  });
});
