// Die Antwort „doch umlegen“ gegen die Datenbank. ADR 0372, Punkt 7,
// Issue #1066, Migration 0129.
//
// Was die Regel erkennt und was die Abrechnung daraus macht, steht ohne
// Datenbank in tests/messdienstposten.test.ts und
// tests/abrechnung-im-messdienst.test.ts. Hier wird gemessen, was nur die
// Datenbank zeigt: dass die Spalte `doch_umlegen_am` da ist und sich unter den
// Zugriffsregeln des Vermieters schreiben laesst, dass die Route sie setzt
// und leert, und dass ein Fremder sie nicht erreicht.
//
// Laeuft nur gegen die Uebungsdatenbank (ISOLATIONSTEST=ja). Das Geruest ist
// aus tests/vorwegabzug.test.ts uebernommen und danach per `diff`
// dagegengehalten.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DELETE, POST } from '@/app/api/kostenpositionen/[id]/doch-umlegen/route';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `doch-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `doch-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };
const zeilen = { kf1: '', kf2: '', grundsteuer: '' };

/** Seite 3 der Messdienstabrechnung aus dem Lauf vom 2026-10-12, wie das Lesen sie ablegt. */
const GELESEN = {
  abrechnungszeitraum_von: '2025-08-01',
  abrechnungszeitraum_bis: '2026-07-31',
  gesamtkosten: [{ kostenart_text: 'Heizkosten', betrag: '7.291,95', fundstelle: null }],
  gesamtkosten_posten: [
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte', betrag: '140,25', fundstelle: null },
  ],
};

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    // Keine Trigger auf auth.users: die Profilzeile entsteht nicht von selbst,
    // und `objekt.benutzer_id` zeigt auf `profil(id)`.
    const { error: pf } = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Doch umlegen ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    const client = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const an = await client.auth.signInWithPassword({
      email: konten[s].email, password: konten[s].passwort,
    });
    if (an.error || !an.data.session) throw new Error(`Anmeldung ${s}: ${an.error?.message}`);
    konten[s].token = an.data.session.access_token;
    clients[s] = client;
  }

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Haus mit Messdienst', strasse: 'Kaminweg',
    hausnummer: '1', plz: '10115', ort: 'Berlin', heizungsart: 'zentral_gas',
    wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung',
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  const objektId = objekt.data.id;

  const arten = await dienst!.from('kostenart').select('id, code').is('benutzer_id', null);
  if (arten.error) throw new Error(`Kostenarten: ${arten.error.message}`);
  const nachCode = new Map(arten.data.map((a) => [a.code, a.id]));

  const beleg = async (dokumentart: string, lieferant: string, rechnungsdatum: string) => {
    const b = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, dokumentart, lieferant, rechnungsdatum,
      bruttobetrag_cent: 1, vom_nutzer_geprueft: true,
    }).select('id').single();
    if (b.error) throw new Error(`Beleg ${lieferant}: ${b.error.message}`);
    return b.data.id as string;
  };
  const zeile = async (belegId: string, code: string, betrag: number, von: string, bis: string) => {
    const kp = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: nachCode.get(code)!,
      betrag_cent: betrag, leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel: 'wohnflaeche',
    }).select('id').single();
    if (kp.error) throw new Error(`Position ${code}: ${kp.error.message}`);
    return kp.data.id as string;
  };

  const md = await beleg('messdienstabrechnung', 'Messdienst', '2026-09-30');
  await zeile(md, 'heizung', 729_195, '2025-08-01', '2026-07-31');
  const lesung = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konten.a.id, beleg_id: md, herkunft: 'modell',
    vorschlag: { form: 'messdienstabrechnung' }, gelesen: GELESEN, fehler: null,
  });
  if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);

  const kf = await beleg('rechnung', 'Bezirksschornsteinfeger', '2026-04-16');
  zeilen.kf1 = await zeile(kf, 'schornsteinfeger', 10_105, '2026-04-16', '2026-04-16');
  zeilen.kf2 = await zeile(kf, 'schornsteinfeger', 3_920, '2026-04-16', '2026-04-16');
  const gst = await beleg('gebuehrenbescheid', 'Gemeinde', '2025-08-15');
  zeilen.grundsteuer = await zeile(gst, 'grundsteuer', 60_008, '2025-08-01', '2026-07-31');
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

function anfrage(id: string, methode: 'POST' | 'DELETE', token?: string): [Request, { params: Promise<{ id: string }> }] {
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  return [
    new Request(`http://pruefung.invalid/api/kostenpositionen/${id}/doch-umlegen`, { method: methode, headers: kopf }),
    { params: Promise.resolve({ id }) },
  ];
}

async function gespeichert(id: string): Promise<string | null> {
  const z = await dienst!.from('kostenposition').select('doch_umlegen_am').eq('id', id).single();
  if (z.error) throw new Error(z.error.message);
  return z.data.doch_umlegen_am;
}

describe.runIf(laufen)('Doch umlegen, und zuruecknehmen', () => {
  it('setzt den Zeitpunkt an einer Kostenzeile, die im Messdienst steckt', async () => {
    const antwort = await POST(...anfrage(zeilen.kf1, 'POST', konten.a.token));
    expect(antwort.status).toBe(200);
    const k = await antwort.json();
    expect(k).toMatchObject({ ok: true, id: zeilen.kf1 });
    expect(k.doch_umlegen_am).not.toBeNull();
    expect(await gespeichert(zeilen.kf1)).not.toBeNull();
    // Nur diese Zeile: die andere Haelfte derselben Rechnung bleibt ohne Antwort.
    expect(await gespeichert(zeilen.kf2)).toBeNull();
  });

  it('ein zweites Setzen laesst den ersten Zeitpunkt stehen', async () => {
    const vorher = await gespeichert(zeilen.kf1);
    const antwort = await POST(...anfrage(zeilen.kf1, 'POST', konten.a.token));
    expect(antwort.status).toBe(200);
    expect(await gespeichert(zeilen.kf1)).toBe(vorher);
  });

  it('nimmt die Antwort zurueck', async () => {
    const antwort = await DELETE(...anfrage(zeilen.kf1, 'DELETE', konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).doch_umlegen_am).toBeNull();
    expect(await gespeichert(zeilen.kf1)).toBeNull();
  });

  it('weist eine Kostenzeile ab, die in keinem Posten steckt, und schreibt nichts', async () => {
    const antwort = await POST(...anfrage(zeilen.grundsteuer, 'POST', konten.a.token));
    expect(antwort.status).toBe(409);
    expect((await antwort.json()).kennung).toBe('nicht_im_messdienst');
    expect(await gespeichert(zeilen.grundsteuer)).toBeNull();
  });

  it('ohne Token: 401', async () => {
    expect((await POST(...anfrage(zeilen.kf2, 'POST'))).status).toBe(401);
    expect((await DELETE(...anfrage(zeilen.kf2, 'DELETE'))).status).toBe(401);
  });

  it('ein Fremder erreicht die Zeile nicht und schreibt nichts', async () => {
    const setzen = await POST(...anfrage(zeilen.kf2, 'POST', konten.b.token));
    expect(setzen.status).toBe(404);
    expect((await setzen.json()).kennung).toBe('gibt_es_nicht_mehr');
    expect(await gespeichert(zeilen.kf2)).toBeNull();

    await dienst!.from('kostenposition').update({ doch_umlegen_am: '2026-10-15T08:00:00Z' }).eq('id', zeilen.kf2);
    const zuruecknehmen = await DELETE(...anfrage(zeilen.kf2, 'DELETE', konten.b.token));
    expect(zuruecknehmen.status).toBe(404);
    expect(await gespeichert(zeilen.kf2)).not.toBeNull();
  });
});
