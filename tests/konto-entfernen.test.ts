// Ein Konto wird vollstaendig entfernt, ohne Archiv. Issue #1427,
// scripts/konto-entfernen.mjs.
//
// Die Zusagen, auf die es ankommt:
//   1. Die Probe zaehlt und aendert nichts.
//   2. Danach findet die Zaehlung nichts mehr: keine Zeile in einer Tabelle mit
//      `benutzer_id`, kein Lauf, keine Datei (auch nicht unter `entfernt/` und
//      nicht im Eimer `laeufe`), keine Anmeldung.
//   3. Ein zweites Konto ist unberuehrt.
//
// Die Laeufe liegen in einem Schema, das die Schnittstelle nicht kennt; die
// Zeilen gehen deshalb wie im Skript ueber die Supabase-CLI. Das Geruest ist
// das aus tests/laeufe.test.ts.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { legeObjektAn } from '@/lib/server/stammdaten';
import type { Objektaenderung } from '@/lib/server/stammdaten';
import { entferneKonto, uebrig, zaehle } from '../scripts/konto-entfernen.mjs';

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
  a: { id: '', email: `entfernen-a-${kennung}@example.invalid`, passwort: `E!${kennung}aaa` },
  b: { id: '', email: `entfernen-b-${kennung}@example.invalid`, passwort: `E!${kennung}bbb` },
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

function beispiel(hausnummer: string): Objektaenderung {
  return {
    bezeichnung: `Entfernen ${kennung} ${hausnummer}`,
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
        kaltmieten: [{ gueltig_ab: '2024-01-01', betrag_cent: 65_000, sonstige_miete_cent: 0 }],
        sonstige_miete_bezeichnung: null,
        kaution_cent: 0,
        vorauszahlungen: [{ gueltig_ab: '2024-01-01', betriebskosten_cent: 15_000, heizkosten_cent: 8_000 }],
        personenzahlen: [{ gueltig_ab: '2024-01-01', personen_hundertstel: 100 }],
      }],
    }],
  };
}

async function melde(seite: Seite): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konten[seite].email, password: konten[seite].passwort });
  if (an.error) throw new Error(`Anmeldung ${seite}: ${an.error.message}`);
  return { client, benutzerId: konten[seite].id, email: konten[seite].email, token: an.data.session?.access_token ?? '' };
}

const pdf = () => new Blob(['%PDF-1.4 entfernen'], { type: 'application/pdf' });
const dateien = (id: string) => [`${id}/eingang/${kennung}.pdf`, `${id}/entfernt/${kennung}.pdf`];

/** Ein Bestand mit allem, was ein Tester hinterlaesst. */
async function bestand(als: Angemeldet): Promise<void> {
  const angelegt = await legeObjektAn(als, beispiel(als.benutzerId.slice(0, 4)));
  if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);

  for (const pfad of dateien(als.benutzerId)) {
    const abgelegt = await dienst!.storage.from('belege').upload(pfad, pdf(), { upsert: true });
    if (abgelegt.error) throw new Error(`Datei ${pfad}: ${abgelegt.error.message}`);
  }
  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: als.benutzerId, datei_pfad: dateien(als.benutzerId)[0], original_dateiname: 'rechnung.pdf', lieferant: 'Vorher',
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
  // Eine Aenderung durch den Nutzer selbst: der Verlauf haelt den Stand davor fest.
  const geaendert = await als.client.from('beleg').update({ lieferant: 'Nachher' }).eq('id', beleg.data.id);
  if (geaendert.error) throw new Error(`Aendern: ${geaendert.error.message}`);

  const protokoll = await dienst!.from('protokoll').insert({ benutzer_id: als.benutzerId, handlung: 'beleg.hochgeladen' });
  if (protokoll.error) throw new Error(`Protokoll: ${protokoll.error.message}`);
  const spur = await als.client.from('klickspur').insert({
    benutzer_id: als.benutzerId, sitzung: randomUUID(), folge: 0, art: 'browser',
    ereignisse: [{ t: Date.now(), art: 'zeichen', feld: 'name', zeichen: 'M' }],
  });
  if (spur.error) throw new Error(`Klickspur: ${spur.error.message}`);
  const feedback = await als.client.from('feedback').insert({ benutzer_id: als.benutzerId, text: 'Nimm mich raus.', seite: '/' });
  if (feedback.error) throw new Error(`Feedback: ${feedback.error.message}`);
}

let vorherB: Record<string, number>;

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Entfernen ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
    await bestand(await melde(seite));
  }
  // Ein frueherer Lauf von A, mit einer Zeile und einer Dateikopie.
  const lauf = sql(`insert into laeufe.lauf (id, benutzer_id, email, notiz) values ('${LAUF}', '${konten.a.id}', '${konten.a.email}', 'Test ${kennung}')`);
  if (lauf.fehler) throw new Error(`Lauf: ${lauf.fehler}`);
  const zeile = sql(`insert into laeufe.zeile (lauf_id, tabelle, zeile) values ('${LAUF}', 'objekt', '{"bezeichnung":"alt"}')`);
  if (zeile.fehler) throw new Error(`Laufzeile: ${zeile.fehler}`);
  const kopie = await dienst!.storage.from('laeufe').upload(`${LAUF}/belege/${dateien(konten.a.id)[0]}`, pdf(), { upsert: true });
  if (kopie.error) throw new Error(`Laufkopie: ${kopie.error.message}`);

  vorherB = zaehle(sql, konten.b.id);
}, 90_000);

afterAll(async () => {
  if (!laufen) return;
  sql(`delete from laeufe.lauf where id = '${LAUF}'`);
  await dienst!.storage.from('laeufe').remove([`${LAUF}/belege/${dateien(konten.a.id)[0]}`]);
  for (const seite of ['a', 'b'] as const) {
    if (!konten[seite].id) continue;
    await dienst!.storage.from('belege').remove(dateien(konten[seite].id));
    await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Ein Konto vollstaendig entfernen', () => {
  it('zaehlt vorher alles, was zum Konto gehoert', () => {
    const vorher = zaehle(sql, konten.a.id);
    expect(vorher).toMatchObject({
      profil: 1, objekt: 1, beleg: 1, protokoll: 1, klickspur: 1, feedback: 1,
      'laeufe.lauf': 1, 'laeufe.zeile': 1, 'auth.users': 1, 'dateien.belege': 2, 'dateien.laeufe': 1,
    });
    expect(vorher.verlauf).toBeGreaterThanOrEqual(1);
  });

  it('entfernt alles und findet danach nichts mehr', async () => {
    const rest = await entferneKonto({ sql, speicher: dienst!.storage, admin: dienst!.auth.admin, id: konten.a.id });
    expect(rest).toEqual({});
    expect(uebrig(zaehle(sql, konten.a.id))).toEqual({});
    konten.a.id = '';
  });

  it('laesst das zweite Konto unberuehrt', () => {
    expect(zaehle(sql, konten.b.id)).toEqual(vorherB);
  });
});
