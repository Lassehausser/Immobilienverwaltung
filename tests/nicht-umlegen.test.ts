// Die Wahl „nicht umlegen“ im Zweifelsfall gegen die Datenbank. ADR 0376,
// Issue #1066, Migration 0129.
//
// Was die Regel erkennt und was die Abrechnung daraus macht, steht ohne
// Datenbank in tests/messdienstposten.test.ts und
// tests/abrechnung-im-messdienst.test.ts. Hier wird gemessen, was nur die
// Datenbank zeigt: dass die Spalte `nicht_umlegen_am` da ist und sich unter
// den Zugriffsregeln des Vermieters schreiben laesst, dass die Route sie
// setzt, an den anderen Kandidaten leert und zuruecknimmt, und dass ein
// Fremder sie nicht erreicht.
//
// Laeuft nur gegen die Uebungsdatenbank (ISOLATIONSTEST=ja). Das Geruest ist
// aus tests/doch-umlegen.test.ts uebernommen und danach per `diff`
// dagegengehalten.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DELETE, POST } from '@/app/api/kostenpositionen/[id]/nicht-umlegen/route';
import { POST as DOCH_UMLEGEN } from '@/app/api/kostenpositionen/[id]/doch-umlegen/route';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `nicht-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `nicht-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };
const zeilen = { kf: '', ws1: '', ws2: '' };

/**
 * Die Messdienstabrechnung mit einem Posten „Frischwasser 788,04“ und dem
 * Schornsteinfeger. Zwei Rechnungen der Stadtwerke ueber je 788,04 Euro
 * passen zum ersten (Zweifelsfall), die Rechnung des Schornsteinfegers allein
 * zum zweiten (eindeutig).
 */
const GELESEN = {
  abrechnungszeitraum_von: '2025-08-01',
  abrechnungszeitraum_bis: '2026-07-31',
  gesamtkosten: [{ kostenart_text: 'Heizkosten', betrag: '7.291,95', fundstelle: null }],
  gesamtkosten_posten: [
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte', betrag: '140,25', fundstelle: null },
    { gruppe: 'Ausgaben zur gesonderten Verteilung', bezeichnung: 'Frischwasser', betrag: '788,04', fundstelle: null },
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
      .insert({ id: data.user.id, anzeigename: `Nicht umlegen ${s}` });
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
  zeilen.kf = await zeile(kf, 'schornsteinfeger', 14_025, '2026-04-16', '2026-04-16');
  const ws1 = await beleg('rechnung', 'Stadtwerke', '2025-12-31');
  zeilen.ws1 = await zeile(ws1, 'wasserversorgung', 78_804, '2025-08-01', '2026-07-31');
  const ws2 = await beleg('rechnung', 'Stadtwerke', '2026-06-30');
  zeilen.ws2 = await zeile(ws2, 'wasserversorgung', 78_804, '2025-08-01', '2026-07-31');
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

function anfrage(id: string, methode: 'POST' | 'DELETE', token?: string, weg = 'nicht-umlegen'): [Request, { params: Promise<{ id: string }> }] {
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  return [
    new Request(`http://pruefung.invalid/api/kostenpositionen/${id}/${weg}`, { method: methode, headers: kopf }),
    { params: Promise.resolve({ id }) },
  ];
}

async function gespeichert(id: string): Promise<string | null> {
  const z = await dienst!.from('kostenposition').select('nicht_umlegen_am').eq('id', id).single();
  if (z.error) throw new Error(z.error.message);
  return z.data.nicht_umlegen_am;
}

describe.runIf(laufen)('Im Zweifelsfall waehlen, und zuruecknehmen', () => {
  it('setzt den Zeitpunkt an der gewaehlten Kostenzeile', async () => {
    const antwort = await POST(...anfrage(zeilen.ws1, 'POST', konten.a.token));
    expect(antwort.status).toBe(200);
    const k = await antwort.json();
    expect(k).toMatchObject({ ok: true, id: zeilen.ws1 });
    expect(k.nicht_umlegen_am).not.toBeNull();
    expect(await gespeichert(zeilen.ws1)).not.toBeNull();
    expect(await gespeichert(zeilen.ws2)).toBeNull();
  });

  it('eine Wahl je Posten: die andere zu waehlen, leert die erste', async () => {
    const antwort = await POST(...anfrage(zeilen.ws2, 'POST', konten.a.token));
    expect(antwort.status).toBe(200);
    expect(await gespeichert(zeilen.ws2)).not.toBeNull();
    expect(await gespeichert(zeilen.ws1)).toBeNull();
  });

  it('nimmt die Wahl zurueck', async () => {
    const antwort = await DELETE(...anfrage(zeilen.ws2, 'DELETE', konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).nicht_umlegen_am).toBeNull();
    expect(await gespeichert(zeilen.ws2)).toBeNull();
  });

  it('weist eine eindeutig erkannte Kostenzeile ab, und schreibt nichts', async () => {
    const antwort = await POST(...anfrage(zeilen.kf, 'POST', konten.a.token));
    expect(antwort.status).toBe(409);
    expect((await antwort.json()).kennung).toBe('im_messdienst_ohne_wahl');
    expect(await gespeichert(zeilen.kf)).toBeNull();
  });

  it('„doch umlegen“ im Zweifelsfall wird abgewiesen', async () => {
    const antwort = await DOCH_UMLEGEN(...anfrage(zeilen.ws1, 'POST', konten.a.token, 'doch-umlegen'));
    expect(antwort.status).toBe(409);
    expect((await antwort.json()).kennung).toBe('im_messdienst_zu_waehlen');
  });

  it('ohne Token: 401', async () => {
    expect((await POST(...anfrage(zeilen.ws1, 'POST'))).status).toBe(401);
    expect((await DELETE(...anfrage(zeilen.ws1, 'DELETE'))).status).toBe(401);
  });

  it('ein Fremder erreicht die Zeile nicht und schreibt nichts', async () => {
    const setzen = await POST(...anfrage(zeilen.ws1, 'POST', konten.b.token));
    expect(setzen.status).toBe(404);
    expect((await setzen.json()).kennung).toBe('gibt_es_nicht_mehr');
    expect(await gespeichert(zeilen.ws1)).toBeNull();

    await dienst!.from('kostenposition').update({ nicht_umlegen_am: '2026-10-15T08:00:00Z' }).eq('id', zeilen.ws1);
    const zuruecknehmen = await DELETE(...anfrage(zeilen.ws1, 'DELETE', konten.b.token));
    expect(zuruecknehmen.status).toBe(404);
    expect(await gespeichert(zeilen.ws1)).not.toBeNull();
  });
});
