// Ein Testlauf wird archiviert, bevor das Konto geleert wird. ADR 0264,
// Migration 0083.
//
// Die Zusagen, auf die es ankommt:
//   1. Fehlt die Kopie einer Datei, wird nichts geloescht.
//   2. Danach hat das Konto nichts mehr, und jede verschwundene Zeile steht im
//      Archiv: auch die Messdaten (feldabgleich) und Zeilen ohne benutzer_id,
//      die nur per Kaskade am Konto haengen (mietverhaeltnis_mieter).
//   3. Ein zweites Konto ist unberuehrt.
//   4. Kein angemeldeter Nutzer kommt an das Archiv, weder an die Tabellen noch
//      an die Dateien (AGENTS.md Regel 6).
//
// Die Funktion liegt in einem Schema, das die Schnittstelle nicht kennt; sie
// wird deshalb wie im Skript ueber die Supabase-CLI aufgerufen, gegen die
// Datenbank, auf die auch NEXT_PUBLIC_SUPABASE_URL zeigt. Das Geruest ist das
// aus tests/konto-zuruecksetzen.test.ts.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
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
  a: { id: '', email: `laeufe-a-${kennung}@example.invalid`, passwort: `L!${kennung}aaa` },
  b: { id: '', email: `laeufe-b-${kennung}@example.invalid`, passwort: `L!${kennung}bbb` },
};
type Seite = keyof typeof konten;
const LAUF = randomUUID();

/** SQL ueber die CLI, an dieselbe Datenbank wie die Clients. */
function sql(abfrage: string): { zeilen: Record<string, unknown>[]; fehler?: string } {
  const ziel = ['127.0.0.1', 'localhost'].includes(new URL(url!).hostname) ? '--local' : '--linked';
  const direkt = spawnSync('supabase', ['--version'], { encoding: 'utf8' });
  const befehl = direkt.status === 0 ? 'supabase' : 'npx';
  const vorne = direkt.status === 0 ? [] : ['--no-install', 'supabase'];
  const lauf = spawnSync(befehl, [...vorne, 'db', 'query', ziel, '--output-format', 'json', abfrage], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  if (lauf.status !== 0) return { zeilen: [], fehler: `${lauf.stdout}\n${lauf.stderr}` };
  const start = lauf.stdout.search(/[[{]/);
  if (start < 0) return { zeilen: [] };
  const antwort = JSON.parse(lauf.stdout.slice(start));
  return { zeilen: Array.isArray(antwort) ? antwort : (antwort.rows ?? []) };
}

function archiviere(benutzerId: string, dateienPruefen: boolean) {
  return sql(`select laeufe.archiviere_und_leere('${LAUF}', '${benutzerId}', 'Test ${kennung}', 'test', ${dateienPruefen}) as gepackt`);
}

function beispiel(hausnummer: string): Objektaenderung {
  return {
    bezeichnung: `Laeufe ${kennung} ${hausnummer}`,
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

async function melde(seite: Seite): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({
    email: konten[seite].email, password: konten[seite].passwort,
  });
  if (an.error) throw new Error(`Anmeldung ${seite}: ${an.error.message}`);
  return { client, benutzerId: konten[seite].id, email: konten[seite].email, token: an.data.session?.access_token ?? '' };
}

const TABELLEN = ['profil', 'objekt', 'einheit', 'mietverhaeltnis', 'mieter', 'beleg', 'feldabgleich', 'protokoll'] as const;

async function zeilen(benutzerId: string): Promise<Record<string, number>> {
  const raus: Record<string, number> = {};
  for (const tabelle of TABELLEN) {
    const spalte = tabelle === 'profil' ? 'id' : 'benutzer_id';
    const { count, error } = await dienst!.from(tabelle)
      .select('*', { count: 'exact', head: true }).eq(spalte, benutzerId);
    if (error) throw new Error(`${tabelle}: ${error.message}`);
    raus[tabelle] = count ?? 0;
  }
  return raus;
}

const pfad = (benutzerId: string) => `${benutzerId}/eingang/${kennung}.pdf`;

async function bestand(als: Angemeldet): Promise<void> {
  const angelegt = await legeObjektAn(als, beispiel(als.benutzerId.slice(0, 4)));
  if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);

  const abgelegt = await dienst!.storage.from('belege')
    .upload(pfad(als.benutzerId), new Blob(['%PDF-1.4 laeufe'], { type: 'application/pdf' }), { upsert: true });
  if (abgelegt.error) throw new Error(`Datei: ${abgelegt.error.message}`);
  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: als.benutzerId, datei_pfad: pfad(als.benutzerId), original_dateiname: 'rechnung.pdf',
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);

  const abgleich = await dienst!.from('feldabgleich').insert({
    benutzer_id: als.benutzerId, beleg_id: beleg.data.id, bogen: 'rechnung', feld: 'bruttobetrag_cent',
    gelesen: '11900', vorgeschlagen: '11900', eingegeben: '11990', ausgang: 'korrigiert', angesehen: true,
  });
  if (abgleich.error) throw new Error(`Feldabgleich: ${abgleich.error.message}`);
  const protokoll = await dienst!.from('protokoll').insert({ benutzer_id: als.benutzerId, handlung: 'beleg.hochgeladen' });
  if (protokoll.error) throw new Error(`Protokoll: ${protokoll.error.message}`);
}

let alsB: Angemeldet;
let vorherB: Record<string, number>;

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Laeufe ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  await bestand(await melde('a'));
  alsB = await melde('b');
  await bestand(alsB);
  vorherB = await zeilen(konten.b.id);
}, 60_000);

afterAll(async () => {
  if (!laufen) return;
  sql(`delete from laeufe.lauf where id = '${LAUF}'`);
  await dienst!.storage.from('laeufe').remove([`${LAUF}/belege/${pfad(konten.a.id)}`]);
  for (const seite of ['a', 'b'] as const) {
    if (!konten[seite].id) continue;
    await dienst!.storage.from('belege').remove([pfad(konten[seite].id)]);
    await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Einen Lauf archivieren', () => {
  it('nimmt als Probe alles zurueck und sagt, was mitginge', async () => {
    const probe = sql(`select laeufe.archiviere_und_leere('${LAUF}', '${konten.a.id}', 'probe', 'test', false, true)`);
    expect(probe.fehler).toMatch(/PROBE [^"\\]*feldabgleich=1/);
    expect(sql(`select count(*)::int n from laeufe.lauf where id = '${LAUF}'`).zeilen[0].n).toBe(0);
    expect((await zeilen(konten.a.id)).objekt).toBe(1);
  });

  it('loescht nichts, solange eine Datei ohne Kopie ist', () => {
    const ergebnis = archiviere(konten.a.id, true);
    expect(ergebnis.fehler).toMatch(/1 Dateien ohne gleich grosse Kopie/);
    expect(sql(`select count(*)::int n from laeufe.lauf where id = '${LAUF}'`).zeilen[0].n).toBe(0);
  });

  it('archiviert alles und leert das Konto', async () => {
    const vorher = await zeilen(konten.a.id);
    expect(vorher.objekt).toBe(1);

    const kopie = await dienst!.storage.from('belege')
      .copy(pfad(konten.a.id), `${LAUF}/belege/${pfad(konten.a.id)}`, { destinationBucket: 'laeufe' });
    expect(kopie.error).toBeNull();

    const ergebnis = archiviere(konten.a.id, true);
    expect(ergebnis.fehler).toBeUndefined();
    const gepackt = ergebnis.zeilen[0].gepackt as Record<string, number>;
    for (const tabelle of TABELLEN) expect(gepackt[tabelle], tabelle).toBe(vorher[tabelle]);
    expect(gepackt.mietverhaeltnis_mieter).toBeGreaterThan(0);
    expect(gepackt['storage.objects']).toBe(1);

    const rest = await zeilen(konten.a.id);
    for (const tabelle of TABELLEN) expect(rest[tabelle], tabelle).toBe(0);
  });

  it('haelt die Messdaten unveraendert fest', () => {
    const { zeilen: z } = sql(`select zeile->>'gelesen' gelesen, zeile->>'eingegeben' eingegeben, zeile->>'ausgang' ausgang
      from laeufe.zeile where lauf_id = '${LAUF}' and tabelle = 'feldabgleich'`);
    expect(z).toEqual([{ gelesen: '11900', eingegeben: '11990', ausgang: 'korrigiert' }]);
    const lauf = sql(`select email, notiz from laeufe.lauf where id = '${LAUF}'`).zeilen[0];
    expect(lauf).toEqual({ email: konten.a.email, notiz: `Test ${kennung}` });
  });

  it('laesst das zweite Konto unberuehrt', async () => {
    expect(await zeilen(konten.b.id)).toEqual(vorherB);
    const { data } = await dienst!.storage.from('belege').list(`${konten.b.id}/eingang`);
    expect((data ?? []).map((d) => d.name)).toEqual([`${kennung}.pdf`]);
  });
});

describe.runIf(laufen)('Das Archiv ist fuer angemeldete Nutzer nicht erreichbar', () => {
  // Die Schnittstelle allein beweist wenig: in der gehosteten Datenbank stehen
  // die freigegebenen Schemata im Dashboard und nicht in config.toml.
  it('keine Rolle ausser dem Eigentuemer hat ein Recht', () => {
    const { zeilen: [rechte], fehler } = sql(`select
      bool_or(has_schema_privilege(r, 'laeufe', 'usage')) schema,
      bool_or(has_table_privilege(r, 'laeufe.lauf', 'select,insert,update,delete')) lauf,
      bool_or(has_table_privilege(r, 'laeufe.zeile', 'select,insert,update,delete')) zeile,
      bool_or(has_function_privilege(r, 'laeufe.archiviere_und_leere(uuid,uuid,text,text,boolean,boolean)', 'execute')) funktion
      from unnest(array['anon', 'authenticated']) r`);
    expect(fehler).toBeUndefined();
    expect(rechte).toEqual({ schema: false, lauf: false, zeile: false, funktion: false });
  });

  it('keine Tabelle ueber die Schnittstelle', async () => {
    for (const tabelle of ['lauf', 'zeile']) {
      const { data, error } = await alsB.client.schema('laeufe').from(tabelle).select('*');
      expect(error, tabelle).not.toBeNull();
      expect(data, tabelle).toBeNull();
    }
  });

  it('keine Datei im Eimer', async () => {
    const { data, error } = await alsB.client.storage.from('laeufe').download(`${LAUF}/belege/${pfad(konten.a.id)}`);
    expect(error).not.toBeNull();
    expect(data).toBeNull();
    const liste = await alsB.client.storage.from('laeufe').list(LAUF);
    expect(liste.data ?? []).toEqual([]);
  });
});
