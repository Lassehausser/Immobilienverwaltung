// Was Geld oder Geschichte traegt, wird nicht mitgeloescht. ADR 0191,
// Migration 0058.
//
// Der Code loescht seit dem 2026-09-23 nicht mehr, wo er vorher still Zahlungen,
// Mietanpassungen und Garagenbetraege mitnahm; das pruefen
// tests/stammdaten.test.ts und tests/mietanpassung.test.ts. Hier steht die
// zweite Linie: dass die Datenbank selbst sich weigert, wenn ein Schreibweg es
// doch versucht. Jeder Fall loescht deshalb **direkt** ueber die Schnittstelle,
// am Server vorbei, so wie es der naechste Schreibweg taete, an den niemand
// gedacht hat.
//
// Und die Gegenprobe, ohne die jede Sperre wertlos waere: ein Konto laesst sich
// weiterhin als Ganzes loeschen, mit allem, was daran haengt.
//
// Gefahren wird gegen die Uebungsdatenbank oder die wegwerfbare der CI, mit
// denselben Voraussetzungen wie tests/isolation.test.ts.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { legeObjektAn } from '@/lib/server/stammdaten';
import type { Objektaenderung } from '@/lib/server/stammdaten';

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
  a: { id: '', email: `geschichte-a-${kennung}@example.invalid`, passwort: `G!${kennung}aaa` },
  c: { id: '', email: `geschichte-c-${kennung}@example.invalid`, passwort: `G!${kennung}ccc` },
};

/** Ein Objekt mit einer Einheit und einem Mietverhaeltnis, dessen Garage je Stufe steht. */
function beispiel(bezeichnung: string, hausnummer: string): Objektaenderung {
  return {
    bezeichnung,
    strasse: 'Uebungsweg', hausnummer, plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas',
    warmwasser_verbunden: true,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: 1974,
    ist_weg: false,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    einheiten: [{
      bezeichnung: 'Einheit 1',
      etage: 'EG', wohnflaeche_m2: 76, miteigentumsanteil: null, zimmer: 3,
      nutzungsart: 'wohnen', wird_vermietet: true, hat_feuerstaette: false,
      mietverhaeltnisse: [{
        bezeichnung: '',
        hauptmieter: { vorname: 'Erfunden', nachname: 'Beispielmieter' },
        beginn: '2024-01-01', ende: null,
        kaltmiete_cent: 0,
        kaltmieten: [{ gueltig_ab: '2024-01-01', betrag_cent: 65_000, sonstige_miete_cent: 4_500 }],
        sonstige_miete_bezeichnung: 'Garage',
        kaution_cent: 0,
        vorauszahlungen: [{ gueltig_ab: '2024-01-01', betriebskosten_cent: 15_000, heizkosten_cent: 8_000 }],
        personenzahlen: [{ gueltig_ab: '2024-01-01', personen_hundertstel: 100 }],
      }],
    }],
  };
}

async function melde(seite: 'a' | 'c'): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({
    email: konten[seite].email, password: konten[seite].passwort,
  });
  if (an.error) throw new Error(`Anmeldung ${seite}: ${an.error.message}`);
  return { client, benutzerId: konten[seite].id, email: konten[seite].email, token: an.data.session?.access_token ?? '' };
}

/** Legt fuer ein Konto an, was nicht verloren gehen darf, und gibt die Kennungen zurueck. */
async function bestand(als: Angemeldet, benutzerId: string, hausnummer: string) {
  const angelegt = await legeObjektAn(als, beispiel(`Geschichte ${kennung}`, hausnummer));
  if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);
  const objektId = angelegt.objekt.id;
  const mv = angelegt.objekt.einheiten[0].mietverhaeltnisse[0];
  const stufeId = mv.kaltmieten![0].id;

  const zahlung = await dienst!.from('zahlung').insert({
    benutzer_id: benutzerId, mietverhaeltnis_id: mv.id, datum: '2024-02-01',
    betrag_cent: 69_500, art: 'miete',
  });
  if (zahlung.error) throw new Error(`Zahlung: ${zahlung.error.message}`);

  // Direkt als versendet: der Weg dorthin ueber Festhalten und Freigabe steht
  // in tests/abrechnungslauf.test.ts. Hier zaehlt nur, dass es sie gibt.
  const versendet = await dienst!.from('abrechnung').insert({
    benutzer_id: benutzerId, objekt_id: objektId, zeitraum_von: '2024-01-01',
    zeitraum_bis: '2024-12-31', status: 'versendet', engine_version: 'geschichte-test',
  }).select('id').single();
  if (versendet.error) throw new Error(`Abrechnung: ${versendet.error.message}`);

  const entwurf = await dienst!.from('abrechnung').insert({
    benutzer_id: benutzerId, objekt_id: objektId, zeitraum_von: '2025-01-01',
    zeitraum_bis: '2025-12-31', status: 'entwurf', engine_version: 'geschichte-test',
  }).select('id').single();
  if (entwurf.error) throw new Error(`Entwurf: ${entwurf.error.message}`);

  return { objektId, mvId: mv.id, stufeId, versendetId: versendet.data.id, entwurfId: entwurf.data.id };
}

let alsA: Angemeldet;
let a: Awaited<ReturnType<typeof bestand>>;

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'c'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Geschichte ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  a = await bestand(alsA, konten.a.id, '11');
}, 40_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'c'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Die Datenbank loescht keine Geschichte', () => {
  it('verweigert das Loeschen einer versendeten Abrechnung', async () => {
    const { error } = await alsA.client.from('abrechnung').delete().eq('id', a.versendetId);
    expect(error).not.toBeNull();
    expect(error!.message).toContain('wird nicht geloescht');

    const noch = await dienst!.from('abrechnung').select('status').eq('id', a.versendetId);
    expect(noch.data).toEqual([{ status: 'versendet' }]);
  });

  it('laesst einen Entwurf loeschen', async () => {
    const { error } = await alsA.client.from('abrechnung').delete().eq('id', a.entwurfId);
    expect(error).toBeNull();
    const noch = await dienst!.from('abrechnung').select('id').eq('id', a.entwurfId);
    expect(noch.data).toEqual([]);
  });

  it('verweigert das Loeschen eines Mietverhaeltnisses mit erfasster Zahlung', async () => {
    const { error } = await alsA.client.from('mietverhaeltnis').delete().eq('id', a.mvId);
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23503');

    const noch = await dienst!.from('zahlung').select('betrag_cent').eq('mietverhaeltnis_id', a.mvId);
    expect(noch.data).toEqual([{ betrag_cent: 69_500 }]);
  });

  it('verweigert das Loeschen einer Mietstufe, an der ein Garagenbetrag haengt', async () => {
    const { error } = await alsA.client.from('kaltmiete_zeitraum').delete().eq('id', a.stufeId);
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23503');

    const noch = await dienst!.from('mietsache_betrag').select('betrag_cent').eq('stufe_id', a.stufeId);
    expect(noch.data).toEqual([{ betrag_cent: 4_500 }]);
  });

  it('verweigert auch das Loeschen des ganzen Objekts', async () => {
    const { error } = await alsA.client.from('objekt').delete().eq('id', a.objektId);
    expect(error).not.toBeNull();

    const noch = await dienst!.from('objekt').select('id').eq('id', a.objektId);
    expect(noch.data).toHaveLength(1);
  });

  it('laesst den Dienstschluessel eine versendete Abrechnung wegraeumen', async () => {
    // Die Ausnahme fuer Tests und Skripte (Migration 0058, Abschnitt 3). Der
    // Dienstschluessel steht nie im Server (ADR 0045).
    const { error } = await dienst!.from('abrechnung').delete().eq('id', a.versendetId);
    expect(error).toBeNull();
  });
});

describe.runIf(laufen)('Ein Konto laesst sich trotzdem als Ganzes loeschen', () => {
  it('nimmt Abrechnung, Zahlung und Garagenbetrag mit', async () => {
    const alsC = await melde('c');
    await bestand(alsC, konten.c.id, '13');

    const { error } = await dienst!.auth.admin.deleteUser(konten.c.id);
    expect(error).toBeNull();

    for (const tabelle of ['abrechnung', 'zahlung', 'mietsache_betrag', 'mietverhaeltnis', 'objekt'] as const) {
      const rest = await dienst!.from(tabelle).select('benutzer_id').eq('benutzer_id', konten.c.id);
      expect(rest.data, tabelle).toEqual([]);
    }
    konten.c.id = '';
  });
});
