// Ein frisches Anmeldezeichen, das die Datenbank fuer eines aus der Zukunft
// haelt, wird einmal wiederholt. Issue #944, Punkt 5.
//
// Ohne Datenbank: ein nachgebautes `fetch` spielt die Schnittstelle. Der
// letzte Fall geht durch den echten Client aus supabase-js, damit feststeht,
// dass dessen Abfragen durch dieses `fetch` laufen und die Absage ohne
// Wiederholung als Fehler mit dem Wortlaut ankommt, an dem `alsUhrversatz`
// sie erkennt.

import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { nachUhrversatz, WARTEN_MS } from '../lib/server/uhrversatz.ts';
import { ohneAbschneiden } from '../lib/server/portionen.ts';
import { alsUhrversatz, fehler } from '../lib/server/supabase.ts';

const BASIS = 'http://datenbank.test/rest/v1';

/** Die Absage, wie PostgREST sie schickt. */
const ausDerZukunft = () => new Response(
  JSON.stringify({ code: 'PGRST303', details: null, hint: null, message: 'JWT issued at future' }),
  { status: 401, headers: { 'content-type': 'application/json' } },
);
const zeilen = () => new Response(JSON.stringify([{ id: 'b-1' }]), {
  status: 200, headers: { 'content-type': 'application/json', 'content-range': '0-0/*' },
});

/** Eine Schnittstelle, die die vorgegebenen Antworten der Reihe nach gibt. */
function schnittstelle(...antworten: (() => Response)[]) {
  const gesehen: { url: string; rumpf: unknown }[] = [];
  const holen: typeof fetch = async (eingabe, init) => {
    gesehen.push({ url: String(eingabe instanceof Request ? eingabe.url : eingabe), rumpf: init?.body });
    const naechste = antworten[Math.min(gesehen.length - 1, antworten.length - 1)];
    return naechste();
  };
  return { holen, gesehen };
}

const gewartet: number[] = [];
const warte = async (ms: number) => { gewartet.push(ms); };

describe('nachUhrversatz', () => {
  it('wartet einmal und wiederholt dieselbe Anfrage', async () => {
    gewartet.length = 0;
    const { holen, gesehen } = schnittstelle(ausDerZukunft, zeilen);
    const antwort = await nachUhrversatz(holen, warte)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect(antwort.status).toBe(200);
    expect(await antwort.json()).toEqual([{ id: 'b-1' }]);
    expect(gesehen).toHaveLength(2);
    expect(gesehen[1].url).toBe(gesehen[0].url);
    expect(gewartet).toEqual([WARTEN_MS]);
  });

  it('wiederholt nur einmal: bleibt die Absage, kommt sie durch', async () => {
    gewartet.length = 0;
    const { holen, gesehen } = schnittstelle(ausDerZukunft);
    const antwort = await nachUhrversatz(holen, warte)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect(antwort.status).toBe(401);
    expect(((await antwort.json()) as { message: string }).message).toBe('JWT issued at future');
    expect(gesehen).toHaveLength(2);
  });

  it('wiederholt eine Schreibanfrage mit demselben Rumpf', async () => {
    const { holen, gesehen } = schnittstelle(ausDerZukunft, () => new Response(null, { status: 201 }));
    const rumpf = JSON.stringify({ notiz: 'x' });
    const antwort = await nachUhrversatz(holen, warte)(`${BASIS}/beleg`, { method: 'POST', body: rumpf });
    expect(antwort.status).toBe(201);
    expect(gesehen.map((g) => g.rumpf)).toEqual([rumpf, rumpf]);
  });

  it('wiederholt keinen Datenstrom: der ist nach dem ersten Senden verbraucht', async () => {
    const { holen, gesehen } = schnittstelle(ausDerZukunft, zeilen);
    const strom = new ReadableStream({ start(s) { s.close(); } });
    const antwort = await nachUhrversatz(holen, warte)(`${BASIS}/beleg`, { method: 'POST', body: strom });
    expect(antwort.status).toBe(401);
    expect(gesehen).toHaveLength(1);
  });

  it('laesst jede andere Absage unveraendert durch, auch ein abgelaufenes Zeichen', async () => {
    const abgelaufen = () => new Response(JSON.stringify({ code: 'PGRST301', message: 'JWT expired' }), { status: 401 });
    const { holen, gesehen } = schnittstelle(abgelaufen, zeilen);
    const antwort = await nachUhrversatz(holen, warte)(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect(antwort.status).toBe(401);
    expect(((await antwort.json()) as { message: string }).message).toBe('JWT expired');
    expect(gesehen).toHaveLength(1);
  });

  it('greift auch unter dem Holen in Portionen, wie im Client zusammengesetzt', async () => {
    const { holen, gesehen } = schnittstelle(ausDerZukunft, zeilen);
    const antwort = await ohneAbschneiden(nachUhrversatz(holen, warte))(`${BASIS}/beleg?select=id`, { method: 'GET' });
    expect(antwort.status).toBe(200);
    expect(gesehen).toHaveLength(2);
  });
});

describe('Durch den echten Client', () => {
  const client = (holen: typeof fetch) => createClient('http://datenbank.test', 'anon', {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: ohneAbschneiden(nachUhrversatz(holen, warte)) },
  });

  it('kommt nach der Wiederholung mit den Zeilen an', async () => {
    const { holen } = schnittstelle(ausDerZukunft, zeilen);
    const { data, error } = await client(holen).from('beleg').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([{ id: 'b-1' }]);
  });

  it('bleibt die Absage, traegt der Fehler den Wortlaut, an dem die Route 503 antwortet', async () => {
    const { holen } = schnittstelle(ausDerZukunft);
    const { error } = await client(holen).from('beleg').select('id');
    expect(error?.message).toBe('JWT issued at future');
    const f = fehler('serverfehler', `Beleg nachschlagen: ${error?.message}`);
    expect(alsUhrversatz(f)?.code).toBe('anmeldedienst_nicht_erreichbar');
  });
});
