// Was ein Lauf festhaelt. ADR 0265, Migration 0084.
//
// Die Zusagen, auf die es ankommt:
//   1. Was ueberschrieben oder geloescht wird, steht danach im Verlauf, auch
//      wenn es per Kaskade an der Anwendung vorbei geht -- beim
//      Mietverhaeltnis samt seinen Mietern.
//   2. Faellt das Konto, bleibt nichts zurueck, und das Loeschen geht durch.
//   3. Eine entfernte Belegdatei liegt danach unter entfernt/ und ist nicht weg.
//   4. Eine abgewiesene Anfrage steht im Protokoll, mit Pfad, Code und Feld.
//   5. Ordnet der Vermieter einen Beleg aus dem Eingang zu, steht neben dem
//      beim Lesen vorgeschlagenen Objekt, ob er es genommen hat.
//   6. Der Vermerk `lesen_seit` (Migration 0098, ADR 0311) nimmt ein Blatt
//      nur einmal, und Nehmen und Freigeben hinterlassen keinen Verlauf.
//
// Die Kontoverwaltung ist die aus tests/laeufe.test.ts.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { legeObjektAn } from '@/lib/server/stammdaten';
import type { Objektaenderung } from '@/lib/server/stammdaten';
import { entferneBeleg, ordneBelegZu } from '@/lib/server/belege';
import { beiseitePfad } from '@/lib/server/beiseite';
import { gibBlattFrei, nimmBlatt } from '@/lib/server/lesen';
import { PUT as vorwegabzug } from '@/app/api/objekte/[id]/vorwegabzug/[jahr]/route';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
type Angemeldet = { client: SupabaseClient; benutzerId: string; email: string; token: string };
const konto = { id: '', email: `verlauf-${kennung}@example.invalid`, passwort: `V!${kennung}aaa` };
let als: Angemeldet;
let objektId = '';
let zweitesObjektId = '';
let mvId = '';

function beispiel(hausnummer: string): Objektaenderung {
  return {
    bezeichnung: `Verlauf ${kennung} ${hausnummer}`,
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

async function verlauf(tabelle: string, zeileId: string) {
  const { data, error } = await dienst!.from('verlauf')
    .select('vorgang, vorher, benutzer_id').eq('tabelle', tabelle).eq('zeile_id', zeileId).order('am');
  if (error) throw new Error(`Verlauf: ${error.message}`);
  return data as { vorgang: string; vorher: Record<string, unknown>; benutzer_id: string }[];
}

/** Der Vermerk einer Absage wird nicht abgewartet; also kurz danach fragen. */
async function vermerkNach(handlung: string, pfadTeil: string) {
  for (let i = 0; i < 20; i += 1) {
    const { data } = await dienst!.from('protokoll').select('einzelheiten')
      .eq('benutzer_id', konto.id).eq('handlung', handlung);
    const treffer = (data ?? []).find((z) => String((z.einzelheiten as { pfad?: string }).pfad ?? '').includes(pfadTeil));
    if (treffer) return treffer.einzelheiten as Record<string, unknown>;
    await new Promise((f) => setTimeout(f, 150));
  }
  return null;
}

beforeAll(async () => {
  if (!laufen) return;
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;
  const pf = await dienst!.from('profil').insert({ id: konto.id, anzeigename: 'Verlauf' });
  if (pf.error) throw new Error(`Profil: ${pf.error.message}`);

  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  als = { client, benutzerId: konto.id, email: konto.email, token: an.data.session?.access_token ?? '' };

  const eins = await legeObjektAn(als, beispiel('31'));
  if (!eins.ok) throw new Error(`Objekt: ${eins.meldung}`);
  objektId = eins.objekt.id;
  mvId = eins.objekt.einheiten[0].mietverhaeltnisse[0].id;
  const zwei = await legeObjektAn(als, beispiel('33'));
  if (!zwei.ok) throw new Error(`Objekt: ${zwei.meldung}`);
  zweitesObjektId = zwei.objekt.id;
}, 60_000);

afterAll(async () => {
  if (!laufen || !konto.id) return;
  const { data } = await dienst!.storage.from('belege').list(`${konto.id}/entfernt`);
  if (data?.length) await dienst!.storage.from('belege').remove(data.map((d) => `${konto.id}/entfernt/${d.name}`));
  await dienst!.auth.admin.deleteUser(konto.id);
});

describe.runIf(laufen)('Der Verlauf', () => {
  it('haelt den Stand vor einer Aenderung fest, nicht eine Aenderung ohne Wirkung', async () => {
    // Was das Anlegen selbst hinterlassen hat, zaehlt nicht mit.
    const vorher = (await verlauf('objekt', objektId)).length;
    const ohne = await als.client.from('objekt').update({ ort: 'Uebungsstadt' }).eq('id', objektId);
    expect(ohne.error).toBeNull();
    expect(await verlauf('objekt', objektId)).toHaveLength(vorher);

    const mit = await als.client.from('objekt').update({ ort: 'Andere Stadt' }).eq('id', objektId);
    expect(mit.error).toBeNull();
    const eintraege = await verlauf('objekt', objektId);
    expect(eintraege).toHaveLength(vorher + 1);
    expect(eintraege.at(-1)).toMatchObject({ vorgang: 'update', benutzer_id: konto.id, vorher: { ort: 'Uebungsstadt' } });
  });

  it('haelt per Kaskade Geloeschtes fest, das Mietverhaeltnis samt seinen Mietern', async () => {
    const mieter = await dienst!.from('mietverhaeltnis_mieter').select('mieter_id').eq('mietverhaeltnis_id', mvId);
    expect(mieter.data!.length).toBeGreaterThan(0);

    const weg = await als.client.from('objekt').delete().eq('id', objektId);
    expect(weg.error).toBeNull();

    expect((await verlauf('objekt', objektId)).at(-1)!.vorgang).toBe('delete');
    const mv = (await verlauf('mietverhaeltnis', mvId)).filter((v) => v.vorgang === 'delete');
    expect(mv).toHaveLength(1);
    expect((mv[0].vorher._mieter as { mieter_id: string }[]).map((m) => m.mieter_id).sort())
      .toEqual(mieter.data!.map((m) => m.mieter_id).sort());
  });
});

describe.runIf(laufen)('Was sonst verloren ging', () => {
  it('legt die Datei eines entfernten Belegs beiseite', async () => {
    const pfad = `${konto.id}/eingang/${kennung}.pdf`;
    const abgelegt = await dienst!.storage.from('belege')
      .upload(pfad, new Blob(['%PDF-1.4 verlauf'], { type: 'application/pdf' }), { upsert: true });
    expect(abgelegt.error).toBeNull();
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, datei_pfad: pfad, original_dateiname: 'rechnung.pdf',
    }).select('id').single();
    expect(beleg.error).toBeNull();

    const entfernt = await entferneBeleg(als, beleg.data!.id);
    expect(entfernt.ok).toBe(true);

    const beiseite = await dienst!.storage.from('belege').download(beiseitePfad(konto.id, pfad));
    expect(beiseite.error).toBeNull();
    const amAltenOrt = await dienst!.storage.from('belege').download(pfad);
    expect(amAltenOrt.data).toBeNull();
    expect((await verlauf('beleg', beleg.data!.id)).map((v) => v.vorgang)).toContain('delete');
  });

  it('haelt fest, ob das beim Lesen vorgeschlagene Objekt genommen wurde', async () => {
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, datei_pfad: null, original_dateiname: 'rechnung.pdf',
    }).select('id').single();
    expect(beleg.error).toBeNull();
    const lesung = await dienst!.from('beleg_extraktion').insert({
      // Wie ein Blatt, das nur eingeordnet wurde: ohne Vorschlag, mit Objektvorschlag.
      benutzer_id: konto.id, beleg_id: beleg.data!.id, herkunft: 'nur-eingeordnet',
      objektvorschlag: { vorschlag: { objekt_id: zweitesObjektId, grund: 'strasse_und_hausnummer' }, passende: [] },
    });
    expect(lesung.error).toBeNull();

    const zugeordnet = await ordneBelegZu(als, beleg.data!.id, zweitesObjektId);
    expect(zugeordnet.ok).toBe(true);

    const { data } = await dienst!.from('zuordnungsabgleich')
      .select('art, ausgang, vorgeschlagen, gewaehlt, grund').eq('beleg_id', beleg.data!.id);
    expect(data).toEqual([{
      art: 'haus', ausgang: 'bestaetigt',
      vorgeschlagen: 'Uebungsweg 33, 34117 Uebungsstadt', gewaehlt: 'Uebungsweg 33, 34117 Uebungsstadt',
      grund: 'strasse_und_hausnummer',
    }]);
  });

  it('haelt fest, ob das Objekt nur vorbelegt war (Migration 0103, Issue #794)', async () => {
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, datei_pfad: null, original_dateiname: 'rechnung-vorbelegt.pdf',
    }).select('id').single();
    expect(beleg.error).toBeNull();
    const lesung = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konto.id, beleg_id: beleg.data!.id, herkunft: 'nur-eingeordnet',
      objektvorschlag: { vorschlag: { objekt_id: zweitesObjektId, grund: 'strasse_und_hausnummer' }, passende: [] },
    });
    expect(lesung.error).toBeNull();

    const zugeordnet = await ordneBelegZu(als, beleg.data!.id, zweitesObjektId, true);
    expect(zugeordnet.ok).toBe(true);

    const { data } = await dienst!.from('zuordnungsabgleich')
      .select('ausgang, vorbelegt').eq('beleg_id', beleg.data!.id);
    expect(data).toEqual([{ ausgang: 'bestaetigt', vorbelegt: true }]);
  });

  it('nimmt ein Blatt zum Lesen nur einmal und haelt das nicht im Verlauf fest', async () => {
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, datei_pfad: `${konto.id}/eingang/${kennung}-lesen.pdf`, original_dateiname: 'blatt.pdf',
    }).select('id').single();
    expect(beleg.error).toBeNull();
    const id = beleg.data!.id as string;

    const erstes = await nimmBlatt(als.client as never, id);
    expect(erstes).toEqual(expect.any(String));
    expect(await nimmBlatt(als.client as never, id)).toBe(false);
    await gibBlattFrei(als.client as never, id, erstes as string, true);
    const zweites = await nimmBlatt(als.client as never, id);
    expect(zweites).toEqual(expect.any(String));
    await gibBlattFrei(als.client as never, id, zweites as string);
    expect(await verlauf('beleg', id)).toEqual([]);

    // Aendert dieselbe Anweisung noch etwas anderes, steht die Zeile wie bisher im Verlauf.
    await als.client.from('beleg').update({ notiz: 'erste' }).eq('id', id);
    await als.client.from('beleg').update({ notiz: 'zweite', lesen_seit: new Date().toISOString() }).eq('id', id);
    expect((await verlauf('beleg', id)).map((v) => v.vorher.notiz)).toEqual(['erste']);
  });

  it('vermerkt eine abgewiesene Anfrage mit Pfad, Code und Feld', async () => {
    const antwort = await vorwegabzug(
      new Request(`http://pruefung.invalid/api/objekte/${zweitesObjektId}/vorwegabzug/abcd`, {
        method: 'PUT', headers: { Authorization: `Bearer ${als.token}`, 'content-type': 'application/json' }, body: '{}',
      }),
      { params: Promise.resolve({ id: zweitesObjektId, jahr: 'abcd' }) },
    );
    expect(antwort.status).toBe(422);

    const vermerk = await vermerkNach('anfrage.abgewiesen', '/vorwegabzug/abcd');
    expect(vermerk).toMatchObject({ methode: 'PUT', status: 422, code: 'rumpf_ungueltig', feld: 'jahr' });
  });
});

describe.runIf(laufen)('Faellt das Konto', () => {
  it('geht das Loeschen durch, und vom Verlauf bleibt nichts', async () => {
    const vorher = await dienst!.from('verlauf').select('id', { count: 'exact', head: true }).eq('benutzer_id', konto.id);
    expect(vorher.count).toBeGreaterThan(0);

    const weg = await dienst!.from('profil').delete().eq('id', konto.id);
    expect(weg.error).toBeNull();
    const nachher = await dienst!.from('verlauf').select('id', { count: 'exact', head: true }).eq('benutzer_id', konto.id);
    expect(nachher.count).toBe(0);
  });
});
