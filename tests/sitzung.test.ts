// Die Testsitzung nach ADR 0046.
//
// Geprueft wird die eine Zusage, auf der alles Weitere steht: **die Sitzung ist
// echt**. Ein Token aus dieser Route fuehrt zu einem Client, fuer den die
// Zugriffsregeln aus ADR 0010 unveraendert gelten. Waere sie es nicht — etwa
// weil irgendwo der Dienstschluessel eingesetzt wuerde —, saehe man das an
// keiner Stelle der Oberflaeche, und die Mandantentrennung waere erst beim
// ersten fremden Vermieter zum ersten Mal ernst gemeint.
//
// Der Test legt seine eigenen Nutzer an, wie tests/isolation.test.ts, und
// setzt die Umgebungsvariablen selbst. Er braucht die beiden Dauerbestaende
// aus .env also nicht: die stehen dort fuer den Betrieb, nicht fuer die
// Pruefung.
//
// Laeuft nur mit Datenbank. Ohne Voraussetzungen bricht er ab statt still
// durchzugehen — dieselbe Haltung wie im Isolationstest.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { GET, POST } from '@/app/api/sitzung/route';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const freigabe = process.env.ISOLATIONSTEST;

const laufen = Boolean(url && anonSchluessel && dienstSchluessel && freigabe === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

// Math.random ist hier richtig: zwei Laeufe duerfen sich nicht ins Gehege
// kommen, und die Kennung geht in keine Zusicherung ein.
const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `sitzung-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz` },
  b: { id: '', email: `sitzung-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz` },
};
let objektId = '';

function anfrage(rumpf: unknown, token?: string): Request {
  const kopf: Record<string, string> = { 'content-type': 'application/json' };
  if (token) kopf.Authorization = `Bearer ${token}`;
  return new Request('http://pruefung.invalid/api/sitzung', {
    method: rumpf === undefined ? 'GET' : 'POST',
    headers: kopf,
    body: rumpf === undefined ? undefined : JSON.stringify(rumpf),
  });
}

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    const { error: pf } = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Sitzungstest ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
  }

  // Ein Objekt fuer A. Es dient dem Nachweis, dass B es nicht sieht.
  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Sitzungstest', strasse: 'Teststr.',
    hausnummer: '1', plz: '12345', ort: 'Teststadt',
    heizungsart: 'zentral_gas',
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  process.env.TESTBESTAND_A_EMAIL = konten.a.email;
  process.env.TESTBESTAND_A_PASSWORT = konten.a.passwort;
  process.env.TESTBESTAND_B_EMAIL = konten.b.email;
  process.env.TESTBESTAND_B_PASSWORT = konten.b.passwort;
  process.env.TESTSITZUNG = 'ja';
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

describe.runIf(laufen)('Die Testsitzung ist eine echte Sitzung', () => {
  it('gibt fuer Bestand A ein Token', async () => {
    const antwort = await POST(anfrage({ bestand: 'a' }));
    expect(antwort.status).toBe(200);
    const d = await antwort.json();
    expect(d.ok).toBe(true);
    expect(d.bestand).toBe('a');
    expect(typeof d.token).toBe('string');
  });

  // Seit ADR 0063 reisen Kennung und Adresse mit. Die Oberflaeche benutzt diese
  // Route als Anmeldung und zeigt an, wer angemeldet ist; ohne die beiden
  // Felder braeuchte sie dafuer einen zweiten Aufruf.
  it('nennt zugleich, wer angemeldet wurde', async () => {
    const d = await (await POST(anfrage({ bestand: 'a' }))).json();
    expect(d.benutzer_id).toBe(konten.a.id);
    expect(d.email).toBe(konten.a.email);
  });

  it('fuehrt das Token zu genau diesem Nutzer', async () => {
    const d = await (await POST(anfrage({ bestand: 'a' }))).json();
    const wer = await (await GET(anfrage(undefined, d.token))).json();
    expect(wer.ok).toBe(true);
    expect(wer.benutzer_id).toBe(konten.a.id);
    expect(wer.email).toBe(konten.a.email);
  });

  // Der Kern. Waere die Sitzung nur vorgetaeuscht — etwa ueber den
  // Dienstschluessel —, saehe B hier das Objekt von A.
  it('sieht Bestand B nichts von Bestand A', async () => {
    const alsB = await (await POST(anfrage({ bestand: 'b' }))).json();
    const client = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${alsB.token}` } },
    });
    const { data, error } = await client.from('objekt').select('id').eq('id', objektId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('sieht Bestand A sein eigenes Objekt', async () => {
    const alsA = await (await POST(anfrage({ bestand: 'a' }))).json();
    const client = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${alsA.token}` } },
    });
    const { data } = await client.from('objekt').select('id').eq('id', objektId);
    expect(data).toHaveLength(1);
  });
});

describe.runIf(laufen)('Was die Route abweist', () => {
  it('ohne Token: 401', async () => {
    expect((await GET(anfrage(undefined))).status).toBe(401);
  });

  it('mit erfundenem Token: 401', async () => {
    expect((await GET(anfrage(undefined, 'kein.echtes.token'))).status).toBe(401);
  });

  it('mit unbekanntem Bestand: 422, in der Form aus dem Vertrag', async () => {
    const antwort = await POST(anfrage({ bestand: 'c' }));
    expect(antwort.status).toBe(422);
    const d = await antwort.json();
    expect(d).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'bestand' });
    expect(typeof d.meldung).toBe('string');
  });

  // Zwei Bedingungen, nicht eine: die Absicht und die Tatsache.
  it('ohne TESTSITZUNG=ja: 404, und zwar auf beiden Verben', async () => {
    const vorher = process.env.TESTSITZUNG;
    process.env.TESTSITZUNG = '';
    try {
      expect((await POST(anfrage({ bestand: 'a' }))).status).toBe(404);
      expect((await GET(anfrage(undefined))).status).toBe(404);
    } finally {
      process.env.TESTSITZUNG = vorher;
    }
  });

  it('in einer produktiven Umgebung: 404, auch mit TESTSITZUNG=ja', async () => {
    const vorher = process.env.NODE_ENV;
    // process.env nimmt nur vollstaendige Datenbeschreibungen an; ohne
    // writable und enumerable wirft node.
    const setze = (wert: string | undefined) => Object.defineProperty(
      process.env, 'NODE_ENV',
      { value: wert, configurable: true, writable: true, enumerable: true },
    );
    setze('production');
    try {
      expect((await POST(anfrage({ bestand: 'a' }))).status).toBe(404);
    } finally {
      setze(vorher);
    }
  });
});
