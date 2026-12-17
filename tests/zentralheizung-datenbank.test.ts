// Heizkosten direkt an den Versorger gegen die echte Datenbank (Issue #1651,
// ADR 0487, Migration 0157). Laeuft nur in der CI, wie jeder Fall mit
// `describe.runIf(laufen)`.
//
// Zwei Einheiten, EG an der Zentralheizung, OG mit eigener Therme. Eine
// Gasrechnung nach Wohnflaeche geht ganz an das EG; die Schornsteinreinigung
// der Therme, dem OG direkt zugeordnet, haelt an, bis die Frage beantwortet
// ist, und folgt dann der Antwort. Kein Personenbezug: Beispieldaten.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { beantworteThermeWartung } from '@/lib/server/zentralheizung';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
type Angemeldet = { client: SupabaseClient; benutzerId: string; email: string; token: string };
const konten = {
  a: { id: '', email: `heiz-a-${kennung}@example.invalid`, passwort: `H!${kennung}aaa` },
  b: { id: '', email: `heiz-b-${kennung}@example.invalid`, passwort: `H!${kennung}bbb` },
};
let alsA: Angemeldet;
let alsB: Angemeldet;
let objektId = '';
const einheit = { eg: '', og: '' };
const mv = { eg: '', og: '' };
let thermeId = '';

const JAHR = 2025;
const VON = '2025-01-01';
const BIS = '2025-12-31';
/** Im laufenden Zeitraum: gerechnet wird mit der vereinbarten Vorauszahlung (#928). */
const STICHTAG = '2025-06-30';

async function melde(seite: 'a' | 'b'): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konten[seite].email, password: konten[seite].passwort });
  if (an.error) throw new Error(`Anmeldung ${seite}: ${an.error.message}`);
  return { client, benutzerId: konten[seite].id, email: konten[seite].email, token: an.data.session?.access_token ?? '' };
}

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Beispiel ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  alsB = await melde('b');

  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: `Beispiel ${kennung}`, strasse: 'Beispielweg',
    hausnummer: '3', plz: '34117', ort: 'Beispielstadt', heizungsart: 'zentral_gas', abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  // EG ohne Angabe: die Vorgabe der Migration ist ja. OG mit eigener Therme.
  for (const [schluessel, felder] of [
    ['eg', { bezeichnung: 'EG', wohnflaeche_m2: 60 }],
    ['og', { bezeichnung: 'OG', wohnflaeche_m2: 40, an_zentralheizung: false, warmwasser_zentral: false }],
  ] as const) {
    const e = await dienst!.from('einheit').insert({ benutzer_id: konten.a.id, objekt_id: objektId, ...felder }).select('id').single();
    if (e.error) throw new Error(`Einheit: ${e.error.message}`);
    einheit[schluessel] = e.data.id;
    const m = await dienst!.from('mietverhaeltnis').insert({
      benutzer_id: konten.a.id, einheit_id: e.data.id, beginn: VON, ende: null,
      umlagevereinbarung: 'pauschal',
    }).select('id').single();
    if (m.error) throw new Error(`Mietverhaeltnis: ${m.error.message}`);
    mv[schluessel] = m.data.id;
    const vz = await dienst!.from('vorauszahlung_zeitraum').insert({
      benutzer_id: konten.a.id, mietverhaeltnis_id: m.data.id, gueltig_ab: VON,
      betriebskosten_cent: 10_000, heizkosten_cent: schluessel === 'og' ? 4_000 : 8_000,
    });
    if (vz.error) throw new Error(`Vorauszahlung: ${vz.error.message}`);
  }

  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, lieferant: 'Beispiel Energie',
    bruttobetrag_cent: 209_000, vom_nutzer_geprueft: true, dokumentart: 'rechnung',
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
  const arten = await dienst!.from('kostenart').select('id, code').is('benutzer_id', null).in('code', ['heizung', 'schornsteinfeger']);
  if (arten.error) throw new Error(`Kostenart: ${arten.error.message}`);
  const art = (code: string) => arten.data.find((a) => a.code === code)!.id;
  const gas = await dienst!.from('kostenposition').insert({
    benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId, kostenart_id: art('heizung'),
    betrag_cent: 200_000, leistungszeitraum_von: VON, leistungszeitraum_bis: BIS, umlageschluessel: 'wohnflaeche',
  });
  if (gas.error) throw new Error(`Kostenposition: ${gas.error.message}`);
  const therme = await dienst!.from('kostenposition').insert({
    benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId, kostenart_id: art('schornsteinfeger'),
    betrag_cent: 9_000, leistungszeitraum_von: VON, leistungszeitraum_bis: BIS, umlageschluessel: 'direktzuordnung',
    einheit_id: einheit.og,
  }).select('id').single();
  if (therme.error) throw new Error(`Kostenposition: ${therme.error.message}`);
  thermeId = therme.data.id;
}, 40_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Eine Einheit mit eigener Therme (Migration 0157)', () => {
  it('traegt die Vorgabe ja und nimmt keine andere Antwort als die beiden', async () => {
    const eg = await alsA.client.from('einheit').select('an_zentralheizung, warmwasser_zentral').eq('id', einheit.eg).single();
    expect(eg.data).toEqual({ an_zentralheizung: true, warmwasser_zentral: true });
    const falsch = await alsA.client.from('mietverhaeltnis').update({ wartung_eigene_therme: 'irgendwer' }).eq('id', mv.og);
    expect(falsch.error).not.toBeNull();
  });

  it('haelt an der Frage nach Wartung und Schornsteinfeger der Therme an', async () => {
    const befund = await ladeUndRechne(alsA, objektId, JAHR, STICHTAG);
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toContainEqual(expect.objectContaining({
      art: 'rechenkern', kennung: 'therme_wartung_frage', mietverhaeltnis_id: mv.og, einheit_id: einheit.og,
    }));
  });

  it('B beantwortet die Frage an A’s Mietverhaeltnis nicht', async () => {
    const r = await beantworteThermeWartung(alsB, mv.og, { wartung_eigene_therme: 'mieter_selbst' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.kennung).toBe('gibt_es_nicht_mehr');
  });

  it('„Mieter tragen selbst“: das Gas geht ganz an das EG, die Therme an den Vermieter', async () => {
    const r = await beantworteThermeWartung(alsA, mv.og, { wartung_eigene_therme: 'mieter_selbst' });
    expect(r).toEqual({ ok: true, mietverhaeltnis_id: mv.og, einheit_id: einheit.og, an_zentralheizung: false, wartung_eigene_therme: 'mieter_selbst' });
    const befund = await ladeUndRechne(alsA, objektId, JAHR, STICHTAG);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    const eg = befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === mv.eg)!;
    const og = befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === mv.og)!;
    // 2.000,00 € auf 60 m²: alles beim EG; das OG traegt nichts davon.
    expect(eg.summeCent).toBe(200_000);
    expect(og.summeCent).toBe(0);
    expect(og.zeilen.find((z) => z.kostenzeileId === thermeId)).toMatchObject({ anteilCent: 0, nichtUmgelegtCent: 9_000 });
    expect(befund.abrechnung.vermieterCent).toBe(9_000);
    // Gutgeschrieben wird die Vorauszahlung Heizkosten trotzdem, und die Hinweise stehen da.
    expect(og.vorauszahlungHeizkostenCent).toBe(48_000);
    expect(befund.hinweise_abrechnung?.map((h) => h.art)).toEqual(expect.arrayContaining([
      'heizkosten_vorauszahlung_ohne_zentralheizung', 'co2_selbstversorger',
    ]));
  });

  it('„Vermieter legt um“: die Therme geht an das OG', async () => {
    const r = await beantworteThermeWartung(alsA, mv.og, { wartung_eigene_therme: 'vermieter_legt_um' });
    expect(r.ok).toBe(true);
    const befund = await ladeUndRechne(alsA, objektId, JAHR, STICHTAG);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    const og = befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === mv.og)!;
    expect(og.summeCent).toBe(9_000);
    expect(befund.abrechnung.vermieterCent).toBe(0);
  });

  it('weist eine Antwort ab, die keine der beiden ist', async () => {
    const r = await beantworteThermeWartung(alsA, mv.og, { wartung_eigene_therme: 'ja' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.feld).toBe('wartung_eigene_therme');
  });
});
