// Die bestaetigte Art gegen die Datenbank. ADR 0234, Migration 0066.
//
// Was der Nachbau in lib/server/__tests__/dokumentgrenzen.test.ts nicht
// pruefen kann: die Pruefregeln und die generierte Spalte aus Migration 0066,
// die Zugriffsregeln, und dass die Route schreibt, was sie verspricht, samt
// Protokoll. Das Lesen mit einem neuen Fragebogen steht dort; hier kommen nur
// Faelle vor, in denen kein Modell gefragt wird -- faende eines statt, stuende
// `lesen` auf `gescheitert`, denn in der CI gibt es keinen Schluessel.
//
// Geruest aus tests/bestaetigen.test.ts.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { POST, DELETE } from '@/app/api/belege/[id]/art/route';
import { GET as LISTE } from '@/app/api/belege/route';
import { POST as BESTAETIGEN } from '@/app/api/belege/[id]/bestaetigen/route';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `art-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `art-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
let objektId = '';
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };

async function melde(email: string, passwort: string): Promise<{ client: SupabaseClient; token: string }> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: passwort });
  if (error || !data.session) throw new Error(`Anmeldung: ${error?.message}`);
  return { client, token: data.session.access_token };
}

/**
 * Ein gelesener Beleg von A: die gelesene Art in der Zeile, eine fehlerfreie
 * Lesung mit dem Vorschlag in der Form ihres Fragebogens daneben.
 */
async function gelesenerBeleg(dokumentart: string, form: string | null, stufe: string | null = null): Promise<string> {
  const b = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, dokumentart, erklaerte_art: stufe,
  }).select('id').single();
  if (b.error) throw new Error(`Beleg: ${b.error.message}`);
  const e = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konten.a.id, beleg_id: b.data.id, herkunft: form === null ? 'nur-eingeordnet' : 'modell',
    vorschlag: form === null ? null : { form }, fehler: null,
  });
  if (e.error) throw new Error(`Lesung: ${e.error.message}`);
  return b.data.id;
}

function anfrage(belegId: string, methode: 'POST' | 'DELETE', rumpf: unknown, token?: string): [Request, { params: Promise<{ id: string }> }] {
  const kopf: Record<string, string> = { 'content-type': 'application/json' };
  if (token) kopf.Authorization = `Bearer ${token}`;
  return [
    new Request(`http://pruefung.invalid/api/belege/${belegId}/art`, {
      method: methode, headers: kopf, ...(methode === 'POST' ? { body: JSON.stringify(rumpf) } : {}),
    }),
    { params: Promise.resolve({ id: belegId }) },
  ];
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
      .insert({ id: data.user.id, anzeigename: `Art ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    const angemeldet = await melde(konten[s].email, konten[s].passwort);
    konten[s].token = angemeldet.token;
    clients[s] = angemeldet.client;
  }

  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Art', strasse: 'Teststr.',
    hausnummer: '1', plz: '12345', ort: 'Teststadt', heizungsart: 'zentral_gas',
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

describe.runIf(laufen)('Die Spalten aus Migration 0066', () => {
  it('fuehrt die geltende Art: bestaetigt vor gelesen', async () => {
    const id = await gelesenerBeleg('sonstiges', null);
    const vorher = await dienst!.from('beleg').select('geltende_art').eq('id', id).single();
    expect(vorher.data!.geltende_art).toBe('sonstiges');
    const gesetzt = await dienst!.from('beleg')
      .update({ bestaetigte_art: 'mietvertrag', art_bestaetigt_am: new Date().toISOString() })
      .eq('id', id).select('dokumentart, bestaetigte_art, geltende_art').single();
    expect(gesetzt.error).toBeNull();
    expect(gesetzt.data).toEqual({ dokumentart: 'sonstiges', bestaetigte_art: 'mietvertrag', geltende_art: 'mietvertrag' });
  });

  it('nimmt unlesbar, eine unbekannte Art und eine Art ohne Zeitpunkt nicht an', async () => {
    const id = await gelesenerBeleg('sonstiges', null);
    const jetzt = new Date().toISOString();
    for (const [art, am] of [['unlesbar', jetzt], ['quittung', jetzt], ['mietvertrag', null]] as const) {
      const r = await dienst!.from('beleg').update({ bestaetigte_art: art, art_bestaetigt_am: am }).eq('id', id);
      expect(r.error?.message ?? '', `${art}`).toMatch(/check constraint/);
    }
    const nurZeit = await dienst!.from('beleg').update({ art_bestaetigt_am: jetzt }).eq('id', id);
    expect(nurZeit.error?.message ?? '').toMatch(/beleg_bestaetigte_art_mit_zeitpunkt/);
  });

  it('nimmt sie an einer Folgeseite nicht an', async () => {
    const kopf = await gelesenerBeleg('mietvertrag', 'mietvertrag');
    const teil = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, teil_von: kopf, seite: 2,
    }).select('id').single();
    expect(teil.error).toBeNull();
    const r = await dienst!.from('beleg')
      .update({ bestaetigte_art: 'mietvertrag', art_bestaetigt_am: new Date().toISOString() })
      .eq('id', teil.data!.id);
    expect(r.error?.message ?? '').toMatch(/beleg_bestaetigte_art_am_kopf/);
  });

  it('nimmt im Zuordnungsabgleich die Mehrheit an', async () => {
    const id = await gelesenerBeleg('mietvertrag', 'mietvertrag');
    const r = await dienst!.from('zuordnungsabgleich').insert({
      benutzer_id: konten.a.id, beleg_id: id, art: 'mehrheit', gelesen: 'Barkomistraße',
      vorgeschlagen: 'Brakonistraße', eingegeben: 'Brakonistraße', ausgang: 'bestaetigt',
    });
    expect(r.error).toBeNull();
    const falsch = await dienst!.from('zuordnungsabgleich').insert({
      benutzer_id: konten.a.id, beleg_id: id, art: 'strasse', ausgang: 'bestaetigt',
    });
    expect(falsch.error?.message ?? '').toMatch(/zuordnungsabgleich_art_bekannt/);
  });
});

describe.runIf(laufen)('Bestaetigen und zuruecknehmen ueber die Route', () => {
  it('bestaetigt ohne neues Lesen, wenn der Fragebogen bleibt, und vermerkt es', async () => {
    const id = await gelesenerBeleg('rechnung', 'rechnung', 'rechnung');
    const antwort = await POST(...anfrage(id, 'POST', { art: 'abschlagsrechnung' }, konten.a.token));
    expect(antwort.status).toBe(200);
    expect(await antwort.json()).toMatchObject({
      ok: true, beleg_id: id, dokumentart: 'rechnung', bestaetigte_art: 'abschlagsrechnung',
      geltende_art: 'abschlagsrechnung', kostenbeleg: true, lesen: 'unveraendert', lesefehler: null,
    });

    const zeile = await clients.a!.from('beleg').select('dokumentart, bestaetigte_art, art_bestaetigt_am')
      .eq('id', id).single();
    expect(zeile.data!.dokumentart).toBe('rechnung');
    expect(zeile.data!.bestaetigte_art).toBe('abschlagsrechnung');
    expect(zeile.data!.art_bestaetigt_am).not.toBeNull();

    const vermerk = await clients.a!.from('protokoll').select('handlung, einzelheiten')
      .eq('gegenstand_id', id).eq('handlung', 'beleg.art_bestaetigt');
    expect(vermerk.data).toHaveLength(1);
    expect(vermerk.data![0].einzelheiten).toMatchObject({
      gelesen: 'rechnung', bestaetigt: 'abschlagsrechnung', vorher: null, lesen: 'unveraendert',
    });
  });

  it('fuehrt die drei Arten in der Liste, und kostenbeleg nach der geltenden', async () => {
    const id = await gelesenerBeleg('mietvertrag', 'mietvertrag', 'rechnung');
    await POST(...anfrage(id, 'POST', { art: 'sonstiges' }, konten.a.token));
    const antwort = await LISTE(new Request('http://pruefung.invalid/api/belege', {
      headers: { Authorization: `Bearer ${konten.a.token}` },
    }));
    const liste = await antwort.json() as { belege: Record<string, unknown>[] };
    expect(liste.belege.find((b) => b.id === id)).toMatchObject({
      dokumentart: 'mietvertrag', bestaetigte_art: 'sonstiges', geltende_art: 'sonstiges',
    });
  });

  it('nimmt die Bestaetigung zurueck und vermerkt auch das', async () => {
    const id = await gelesenerBeleg('rechnung', 'rechnung');
    await POST(...anfrage(id, 'POST', { art: 'mahnung' }, konten.a.token));
    const antwort = await DELETE(...anfrage(id, 'DELETE', null, konten.a.token));
    expect(antwort.status).toBe(200);
    expect(await antwort.json()).toMatchObject({
      ok: true, bestaetigte_art: null, art_bestaetigt_am: null, geltende_art: 'rechnung', lesen: 'unveraendert',
    });
    const vermerk = await clients.a!.from('protokoll').select('einzelheiten')
      .eq('gegenstand_id', id).eq('handlung', 'beleg.art_zurueckgenommen');
    expect(vermerk.data).toHaveLength(1);
    expect(vermerk.data![0].einzelheiten).toMatchObject({ gelesen: 'rechnung', bestaetigt: null, vorher: 'mahnung' });
  });

  it('verlangt aus dem Sperrfach in eine Art mit Kosten den Satz der Sperre', async () => {
    const id = await gelesenerBeleg('angebot', null);
    const antwort = await POST(...anfrage(id, 'POST', { art: 'abschlagsrechnung' }, konten.a.token));
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ code: 'sperrfach_verlassen', feld: 'sperrfach_gesehen' });
    const zeile = await clients.a!.from('beleg').select('bestaetigte_art').eq('id', id).single();
    expect(zeile.data!.bestaetigte_art).toBeNull();
  });

  it('aendert nichts, woraus schon etwas uebernommen ist', async () => {
    const id = await gelesenerBeleg('mietvertrag', 'mietvertrag');
    const mv = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'EG', wohnflaeche_m2: 50,
    }).select('id').single();
    expect(mv.error).toBeNull();
    const verhaeltnis = await dienst!.from('mietverhaeltnis').insert({
      benutzer_id: konten.a.id, einheit_id: mv.data!.id, beginn: '2024-01-01', beleg_id: id,
    });
    expect(verhaeltnis.error).toBeNull();
    const antwort = await POST(...anfrage(id, 'POST', { art: 'sonstiges' }, konten.a.token));
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ code: 'bereits_bestaetigt' });
  });

  it('laesst niemanden die Art eines fremden Belegs bestaetigen', async () => {
    const id = await gelesenerBeleg('rechnung', 'rechnung');
    const antwort = await POST(...anfrage(id, 'POST', { art: 'mahnung' }, konten.b.token));
    expect(antwort.status).toBe(404);
    const direkt = await clients.b!.from('beleg')
      .update({ bestaetigte_art: 'mahnung', art_bestaetigt_am: new Date().toISOString() }).eq('id', id).select('id');
    expect(direkt.data ?? []).toEqual([]);
    const zeile = await dienst!.from('beleg').select('bestaetigte_art').eq('id', id).single();
    expect(zeile.data!.bestaetigte_art).toBeNull();
  });

  it('weist unlesbar ab und antwortet ohne Anmeldung nicht', async () => {
    const id = await gelesenerBeleg('sonstiges', null);
    const unlesbar = await POST(...anfrage(id, 'POST', { art: 'unlesbar' }, konten.a.token));
    expect(unlesbar.status).toBe(422);
    const ohne = await POST(...anfrage(id, 'POST', { art: 'mietvertrag' }));
    expect(ohne.status).toBe(401);
  });
});

describe.runIf(laufen)('Die bestaetigte Art entscheidet kostenbeleg (Lasse, 2026-09-30)', () => {
  async function liste(): Promise<Record<string, unknown>[]> {
    const antwort = await LISTE(new Request('http://pruefung.invalid/api/belege', {
      headers: { Authorization: `Bearer ${konten.a.token}` },
    }));
    return (await antwort.json() as { belege: Record<string, unknown>[] }).belege;
  }

  it('nimmt eine als sonstiges bestaetigte Datei aus der Stufe Rechnungen aus den Kostenbelegen', async () => {
    const id = await gelesenerBeleg('sonstiges', null, 'rechnung');
    expect((await liste()).find((b) => b.id === id)?.kostenbeleg).toBe(true);
    const antwort = await POST(...anfrage(id, 'POST', { art: 'sonstiges' }, konten.a.token));
    expect(await antwort.json()).toMatchObject({ ok: true, kostenbeleg: false });
    expect((await liste()).find((b) => b.id === id)?.kostenbeleg).toBe(false);
  });

  it('legt aus einem Dokument, das kein Kostenbeleg ist, keine Kostenzeile an', async () => {
    const id = await gelesenerBeleg('rechnung', 'rechnung', 'rechnung');
    await POST(...anfrage(id, 'POST', { art: 'sonstiges' }, konten.a.token));
    const [anfrageBestaetigen, zusammenhang] = anfrage(id, 'POST', null, konten.a.token);
    const antwort = await BESTAETIGEN(new Request(anfrageBestaetigen.url.replace('/art', '/bestaetigen'), {
      method: 'POST', headers: anfrageBestaetigen.headers,
      body: JSON.stringify({
        lieferant: 'Musterdienst GmbH', rechnungsnummer: 'R-1', rechnungsdatum: '2025-03-14',
        bruttobetrag_cent: 11_900, nettobetrag_cent: 10_000,
        positionen: [{
          kostenart_code: 'gebaeudereinigung', betrag_cent: 10_000,
          leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'wohnflaeche',
        }],
      }),
    }), zusammenhang);
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ code: 'falsche_art' });
    const positionen = await dienst!.from('kostenposition').select('id').eq('beleg_id', id);
    expect(positionen.data).toEqual([]);
  });

  it('bestaetigt einen gepruefften Kostenbeleg nicht auf eine andere Art um', async () => {
    const id = await gelesenerBeleg('rechnung', 'rechnung', 'rechnung');
    const geprueft = await dienst!.from('beleg')
      .update({ vom_nutzer_geprueft: true, bruttobetrag_cent: 11_900 }).eq('id', id);
    expect(geprueft.error).toBeNull();
    const antwort = await POST(...anfrage(id, 'POST', { art: 'sonstiges' }, konten.a.token));
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ code: 'bereits_bestaetigt' });
  });

  it('verlangt den Bruttobetrag nach der geltenden Art (Migration 0067)', async () => {
    // Nicht eingeordnet, als Mietvertrag bestaetigt: geprueft ohne Betrag geht.
    const vertrag = await gelesenerBeleg('sonstiges', null);
    const ohneArt = await dienst!.from('beleg').update({ dokumentart: null }).eq('id', vertrag);
    expect(ohneArt.error).toBeNull();
    const bestaetigt = await dienst!.from('beleg').update({
      bestaetigte_art: 'mietvertrag', art_bestaetigt_am: new Date().toISOString(), vom_nutzer_geprueft: true,
    }).eq('id', vertrag);
    expect(bestaetigt.error).toBeNull();

    // Als Mietvertrag gelesen, als Rechnung bestaetigt: geprueft braucht den Betrag.
    const rechnung = await gelesenerBeleg('mietvertrag', 'mietvertrag');
    const ohneBetrag = await dienst!.from('beleg').update({
      bestaetigte_art: 'rechnung', art_bestaetigt_am: new Date().toISOString(), vom_nutzer_geprueft: true,
    }).eq('id', rechnung);
    expect(ohneBetrag.error?.message ?? '').toMatch(/beleg_geprueft_hat_bruttobetrag/);
  });
});
