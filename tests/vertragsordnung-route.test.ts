// Die geordnete Station "Mietvertraege" gegen die Datenbank. ADR 0235.
//
// Die Regel steht rein in tests/vertragsordnung.test.ts. Hier: dass der
// Server die Koepfe, ihre Lesungen und den Bestand richtig zusammenholt, dass
// die Mehrheit schweigt, sobald das Haus im Bestand steht, und dass niemand
// die Vertraege eines anderen geordnet bekommt.
//
// Geruest aus tests/bestaetigte-art.test.ts.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { GET } from '@/app/api/einrichtung/upload/mietvertraege/route';
import { pruefeMietvertrag, type RohMietvertrag } from '@/lib/beleg/pruefung';
import type { Vertragsordnung } from '@/lib/vertrag';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `ordnung-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `ordnung-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};

async function melde(email: string, passwort: string): Promise<string> {
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: passwort });
  if (error || !data.session) throw new Error(`Anmeldung: ${error?.message}`);
  return data.session.access_token;
}

/** Ein gelesener Mietvertrag von A in der Stufe "Mietvertraege". */
async function vertrag(strasse: string, lage: string, beginn: string): Promise<string> {
  const roh = {
    dokumentart: 'mietvertrag', objekt_strasse: strasse, objekt_hausnummer: '5', objekt_plz: null, objekt_ort: null,
    einheit_lage: lage, mietbeginn: beginn, mieter: [{ vorname: 'Anna', nachname: `Mieterin ${beginn}` }],
  } as unknown as RohMietvertrag;
  const b = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, dokumentart: 'mietvertrag', erklaerte_art: 'mietvertrag',
  }).select('id').single();
  if (b.error) throw new Error(`Beleg: ${b.error.message}`);
  const e = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konten.a.id, beleg_id: b.data.id, herkunft: 'modell',
    gelesen: JSON.parse(JSON.stringify(roh)), vorschlag: JSON.parse(JSON.stringify(pruefeMietvertrag(roh))),
  });
  if (e.error) throw new Error(`Lesung: ${e.error.message}`);
  return b.data.id;
}

async function ordnung(token: string): Promise<{ status: number; rumpf: Vertragsordnung }> {
  const antwort = await GET(new Request('http://pruefung.invalid/api/einrichtung/upload/mietvertraege', {
    headers: { Authorization: `Bearer ${token}` },
  }));
  return { status: antwort.status, rumpf: await antwort.json() as Vertragsordnung };
}

const ids: Record<string, string> = {};

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    const { error: pf } = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Ordnung ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    konten[s].token = await melde(konten[s].email, konten[s].passwort);
  }
  ids.dgNeu = await vertrag('Brakonistraße', 'DG', '2022-01-01');
  ids.eg = await vertrag('Brakonistraße', 'EG', '2019-01-01');
  ids.dgAlt = await vertrag('Barkomistraße', 'DG', '2012-01-01');
  ids.og = await vertrag('Brakonistraße', '1. OG', '2020-01-01');
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

describe.runIf(laufen)('Die Station "Mietvertraege", geordnet', () => {
  it('ordnet nach Haus und Wohnung, den neuesten zuerst, und schlaegt fuer die verlesene Strasse die Mehrheit vor', async () => {
    const { status, rumpf } = await ordnung(konten.a.token);
    expect(status).toBe(200);
    expect(rumpf.haeuser).toHaveLength(1);
    expect(rumpf.haeuser[0]).toMatchObject({ objekt_id: null, strasse: 'Brakonistraße', hausnummer: '5' });
    expect(rumpf.reihenfolge).toEqual([ids.eg, ids.og, ids.dgNeu, ids.dgAlt]);
    expect(rumpf.mehrheit).toEqual([expect.objectContaining({
      beleg_id: ids.dgAlt, gelesen: 'Barkomistraße', vorschlag: 'Brakonistraße', anzahl: 3, von: 4,
    })]);
  });

  it('gibt einem anderen Konto nichts davon', async () => {
    const { status, rumpf } = await ordnung(konten.b.token);
    expect(status).toBe(200);
    expect(rumpf.reihenfolge).toEqual([]);
    expect(rumpf.mehrheit).toEqual([]);
  });

  it('laesst die Mehrheit schweigen, sobald das Haus im Bestand steht', async () => {
    const o = await dienst!.from('objekt').insert({
      benutzer_id: konten.a.id, bezeichnung: 'Brakonistraße 5', strasse: 'Brakonistraße',
      hausnummer: '5', plz: '12345', ort: 'Teststadt', heizungsart: 'zentral_gas',
    }).select('id').single();
    expect(o.error).toBeNull();
    const { rumpf } = await ordnung(konten.a.token);
    expect(rumpf.haeuser).toHaveLength(1);
    expect(rumpf.haeuser[0].objekt_id).toBe(o.data!.id);
    expect(rumpf.mehrheit).toEqual([]);
  });

  it('nennt ein frisch hochgeladenes Blatt ungelesen und ein endgueltig gescheitertes unlesbar (Issue #904, Notiz 4)', async () => {
    // Wie nach dem Hochladen: keine Art, keine Lesung.
    const neu = await dienst!.from('beleg').insert({ benutzer_id: konten.a.id, erklaerte_art: 'mietvertrag' })
      .select('id').single();
    expect(neu.error).toBeNull();
    // Jeder Versuch gescheitert, die Reihe hat aufgegeben (ADR 0310).
    const kaputt = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, erklaerte_art: 'mietvertrag', lesen_aufgegeben_am: new Date().toISOString(),
    }).select('id').single();
    expect(kaputt.error).toBeNull();
    const l = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konten.a.id, beleg_id: kaputt.data!.id, herkunft: 'modellfehler', fehler: 'Lesedienst: 503',
    });
    expect(l.error).toBeNull();

    const { rumpf } = await ordnung(konten.a.token);
    expect(rumpf.ohne_zuordnung).toEqual(expect.arrayContaining([
      { beleg_id: neu.data!.id, grund: 'nicht_gelesen' },
      { beleg_id: kaputt.data!.id, grund: 'nicht_lesbar' },
    ]));
  });
});
