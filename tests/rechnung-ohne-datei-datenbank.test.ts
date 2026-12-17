// Eine Rechnung ohne Datei, gegen die Datenbank. ADR 0383, Issue #1153.
//
// tests/rechnung-ohne-datei.test.ts prueft die Maengel und die Zeile ohne
// Datenbank. Was nur die Datenbank sagen kann, steht hier:
//
//   1. Der Weg geht unter den Zugriffsregeln und Bedingungen der Tabelle
//      `beleg` durch, ohne Datei und mit bestaetigter Art, und die Rechnung
//      steht danach geprueft da: mit Kostenzeile, ohne Lesung, ohne
//      Feldabgleich.
//   2. Jede Stelle, die heute eine Datei voraussetzt, geht mit ihr um: die
//      Liste sagt `ohne_datei`, die Blattansicht hat keine Seite, das Lesen
//      sagt ab, Zuruecknehmen und Entfernen gehen wie bei jeder Rechnung.
//   3. Der Doppelverdacht ueber Lieferant, Datum und Betrag (ADR 0130) laeuft.
//   4. Eine Absage hinterlaesst keine Zeile, und ein fremdes Objekt gibt es
//      fuer den anderen Vermieter nicht.
//   5. Durchsicht vom 2026-10-16: dieselbe Kennung zweimal bucht einmal und
//      vermerkt einmal (Befund 1); nach dem Zuruecknehmen ist die Rechnung zu
//      pruefen und traegt ihren Stand als Entwurf (Befund 2); sie liegt in
//      keiner Station und steht im Lesestand nicht (Befund 5).

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { POST } from '@/app/api/belege/ohne-datei/route';
import { entferneBeleg, lieseBeleg, listeBelege } from '@/lib/server/belege';
import { nimmBestaetigungZurueck } from '@/lib/server/bestaetigen';
import { blattansicht } from '@/lib/server/blatt';
import { ladeLesestand } from '@/lib/server/upload';
import type { Angemeldet } from '@/lib/server/supabase';
import type { BelegBestaetigt, MaengelGefunden, RechnungOhneDateiEingang } from '@/lib/vertrag';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `ohnedatei-a-${kennung}@example.invalid`, passwort: `O!${kennung}aaa`, token: '' },
  b: { id: '', email: `ohnedatei-b-${kennung}@example.invalid`, passwort: `O!${kennung}bbb`, token: '' },
};
let alsA: Angemeldet;
let objektId = '';

async function melde(seite: 'a' | 'b'): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konten[seite].email, password: konten[seite].passwort });
  if (an.error || !an.data.session) throw new Error(`Anmeldung ${seite}: ${an.error?.message}`);
  konten[seite].token = an.data.session.access_token;
  return {
    client: client as unknown as Angemeldet['client'], benutzerId: konten[seite].id, email: konten[seite].email,
    token: an.data.session.access_token,
  } as Angemeldet;
}

function anfrage(rumpf: unknown, token: string): Request {
  return new Request('http://pruefung.invalid/api/belege/ohne-datei', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: typeof rumpf === 'string' ? rumpf : JSON.stringify(rumpf),
  });
}

function rechnung(ueber: Partial<RechnungOhneDateiEingang> = {}): RechnungOhneDateiEingang {
  return {
    beleg_id: randomUUID(),
    objekt_id: objektId,
    lieferant: 'Papierdienst GmbH',
    rechnungsnummer: null,
    rechnungsdatum: '2025-03-14',
    bruttobetrag_cent: 23_800,
    notiz: null,
    positionen: [{
      kostenart_code: 'gebaeudereinigung',
      betrag_cent: 23_800,
      leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: 'wohnflaeche',
    }],
    ...ueber,
  };
}

async function belegeVonA(): Promise<number> {
  const { count, error } = await dienst!.from('beleg').select('id', { count: 'exact', head: true })
    .eq('benutzer_id', konten.a.id);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Ohne Datei ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  await melde('b');

  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: `Ohne Datei ${kennung}`, strasse: 'Uebungsweg',
    hausnummer: '3', plz: '34117', ort: 'Uebungsstadt', heizungsart: 'zentral_gas',
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;
  const e = await dienst!.from('einheit').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'EG', wohnflaeche_m2: 80,
  });
  if (e.error) throw new Error(`Einheit: ${e.error.message}`);
});

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Eine Rechnung ohne Datei', () => {
  let ersteId = '';

  it('entsteht geprueft, mit Kostenzeile und ohne Datei', async () => {
    const antwort = await POST(anfrage(rechnung(), konten.a.token));
    expect(antwort.status).toBe(201);
    const a = (await antwort.json()) as BelegBestaetigt;
    expect(a.ok).toBe(true);
    expect(a.positionen).toBe(1);
    expect(a.doppelverdacht).toEqual([]);
    ersteId = a.beleg_id;

    const zeile = await dienst!.from('beleg')
      .select('datei_pfad, original_dateiname, datei_sha256, vom_nutzer_geprueft, geltende_art, erklaerte_art, '
        + 'erfassungsquelle, bruttobetrag_cent, lieferant, objekt_id, automatisch_uebernommen_am')
      .eq('id', ersteId).single();
    if (zeile.error) throw new Error(zeile.error.message);
    expect(zeile.data).toEqual({
      datei_pfad: null, original_dateiname: null, datei_sha256: null, vom_nutzer_geprueft: true,
      geltende_art: 'rechnung', erklaerte_art: null, erfassungsquelle: 'manuell',
      bruttobetrag_cent: 23_800, lieferant: 'Papierdienst GmbH', objekt_id: objektId,
      automatisch_uebernommen_am: null,
    });

    const zeilen = await dienst!.from('kostenposition').select('betrag_cent, objekt_id').eq('beleg_id', ersteId);
    expect(zeilen.data).toEqual([{ betrag_cent: 23_800, objekt_id: objektId }]);
  });

  it('hat keine Lesung und keinen Feldabgleich', async () => {
    const lesungen = await dienst!.from('beleg_extraktion').select('id').eq('beleg_id', ersteId);
    expect(lesungen.data).toEqual([]);
    const abgleich = await dienst!.from('feldabgleich').select('id').eq('beleg_id', ersteId);
    expect(abgleich.data).toEqual([]);
  });

  it('steht in der Liste als geprueft und ohne Datei', async () => {
    const liste = await listeBelege(alsA);
    if (!liste.ok) throw new Error(liste.meldung);
    const b = liste.belege.find((x) => x.id === ersteId);
    expect(b).toMatchObject({
      ohne_datei: true, status: 'geprueft', vom_nutzer_geprueft: true, kostenbeleg: true,
      medientyp: null, groesse_bytes: null, original_dateiname: null, geltende_art: 'rechnung',
    });
    expect(b?.name).not.toBe('');
  });

  it('hat in der Blattansicht keine Seite', async () => {
    const blatt = await blattansicht(alsA, ersteId);
    expect(blatt.ok && blatt.seiten).toEqual([]);
  });

  it('wird nicht gelesen, mit Kennung', async () => {
    const gelesen = await lieseBeleg(alsA, ersteId);
    expect(gelesen.ok).toBe(false);
    if (!gelesen.ok) {
      expect(gelesen.code).toBe('nicht_lesbar');
      expect(gelesen.kennung).toBe('keine_datei');
    }
  });

  it('steht in keiner Station des Lesestands (Befund 5)', async () => {
    const stand = await ladeLesestand(alsA);
    if (!('stationen' in stand)) throw new Error(stand.meldung);
    expect(stand.stationen.reduce((n, s) => n + s.insgesamt, 0)).toBe(0);
  });

  it('dieselbe Kennung zweimal bucht einmal und vermerkt einmal (Befund 1)', async () => {
    const e = rechnung({ lieferant: 'Doppelklick GmbH', rechnungsdatum: '2025-05-02' });
    const [eins, zwei] = await Promise.all([POST(anfrage(e, konten.a.token)), POST(anfrage(e, konten.a.token))]);
    const antworten = [(await eins.json()) as BelegBestaetigt, (await zwei.json()) as BelegBestaetigt];
    expect(antworten.map((a) => a.ok)).toEqual([true, true]);
    expect(antworten.map((a) => a.beleg_id)).toEqual([e.beleg_id, e.beleg_id]);
    const drei = (await (await POST(anfrage(e, konten.a.token))).json()) as BelegBestaetigt;
    expect(drei).toMatchObject({ ok: true, beleg_id: e.beleg_id, positionen: 1, schon_erfasst: true });

    const belege = await dienst!.from('beleg').select('id').eq('lieferant', 'Doppelklick GmbH');
    expect(belege.data).toHaveLength(1);
    const zeilen = await dienst!.from('kostenposition').select('id').eq('beleg_id', e.beleg_id);
    expect(zeilen.data).toHaveLength(1);
    const vermerkt = await dienst!.from('protokoll').select('id')
      .eq('handlung', 'beleg.ohne_datei_erfasst').eq('gegenstand_id', e.beleg_id);
    expect(vermerkt.data).toHaveLength(1);
  });

  it('nennt eine zweite mit Lieferant, Datum und Betrag als Doppelverdacht', async () => {
    const antwort = await POST(anfrage(rechnung(), konten.a.token));
    expect(antwort.status).toBe(201);
    const a = (await antwort.json()) as BelegBestaetigt;
    expect(a.doppelverdacht.map((d) => d.belegId)).toContain(ersteId);

    // Wie jede bestaetigte Rechnung: zuruecknehmen, dann entfernen.
    const zurueck = await nimmBestaetigungZurueck(alsA, a.beleg_id);
    expect(zurueck.ok).toBe(true);

    // Befund 2: zu pruefen, nicht „abgelegt“, und der Stand liegt als Entwurf da.
    const liste = await listeBelege(alsA);
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.belege.find((x) => x.id === a.beleg_id)).toMatchObject({
      status: 'gelesen', vom_nutzer_geprueft: false, ohne_datei: true, liest_gerade: false,
    });
    const entwurf = await dienst!.from('beleg').select('entwurf, entwurf_geaendert_am').eq('id', a.beleg_id).single();
    expect(entwurf.data?.entwurf_geaendert_am).not.toBeNull();
    expect(entwurf.data?.entwurf).toMatchObject({
      lieferant: 'Papierdienst GmbH', rechnungsdatum: '2025-03-14', bruttobetrag_cent: 23_800,
      positionen: [expect.objectContaining({ kostenart_code: 'gebaeudereinigung', betrag_cent: 23_800 })],
    });
    // Ueber diese Route laesst sie sich danach nicht noch einmal anlegen.
    const nochmal = await POST(anfrage(rechnung({ beleg_id: a.beleg_id }), konten.a.token));
    expect(nochmal.status).toBe(409);
    expect(((await nochmal.json()) as { kennung?: string }).kennung).toBe('stand_geaendert');

    const weg = await entferneBeleg(alsA, a.beleg_id);
    expect(weg.ok).toBe(true);
    const noch = await dienst!.from('beleg').select('id').eq('id', a.beleg_id);
    expect(noch.data).toEqual([]);
  });

  it('ueber 0,00 Euro ist sie eine Unterlage ohne Kostenzeile', async () => {
    const antwort = await POST(anfrage(rechnung({ lieferant: 'Nullamt', bruttobetrag_cent: 0, positionen: [] }), konten.a.token));
    expect(antwort.status).toBe(201);
    const a = (await antwort.json()) as BelegBestaetigt;
    expect(a.positionen).toBe(0);
    const zeilen = await dienst!.from('kostenposition').select('id').eq('beleg_id', a.beleg_id);
    expect(zeilen.data).toEqual([]);
  });
});

describe.runIf(laufen)('Was abgewiesen wird, hinterlaesst nichts', () => {
  it('ohne Objekt: Maengel, und kein Beleg', async () => {
    const vorher = await belegeVonA();
    const antwort = await POST(anfrage(rechnung({ objekt_id: null }), konten.a.token));
    expect(antwort.status).toBe(422);
    const a = (await antwort.json()) as MaengelGefunden;
    expect(a.maengel_mit_kennung?.map((m) => m.feld)).toContain('objekt_id');
    expect(await belegeVonA()).toBe(vorher);
  });

  it('kein JSON: abgewiesen, weil die Kennung fehlt', async () => {
    const antwort = await POST(anfrage('keine Rechnung', konten.a.token));
    expect(antwort.status).toBe(422);
    expect(((await antwort.json()) as { feld?: string }).feld).toBe('beleg_id');
  });

  it('eine unbekannte Kostenart: die eben angelegte Zeile geht wieder', async () => {
    const vorher = await belegeVonA();
    const e = rechnung({ lieferant: 'Unbekannt GmbH' });
    e.positionen[0].kostenart_code = 'gibt_es_nicht';
    const antwort = await POST(anfrage(e, konten.a.token));
    expect(antwort.status).toBeGreaterThanOrEqual(400);
    expect(((await antwort.json()) as { code: string }).code).toBe('kostenart_unbekannt');
    expect(await belegeVonA()).toBe(vorher);
  });

  it('ein fremdes Objekt gibt es nicht', async () => {
    const antwort = await POST(anfrage(rechnung(), konten.b.token));
    expect(antwort.status).toBe(404);
    expect(((await antwort.json()) as { code: string; kennung?: string }).kennung).toBe('gibt_es_nicht_mehr');
    const bei = await dienst!.from('beleg').select('id').eq('benutzer_id', konten.b.id);
    expect(bei.data).toEqual([]);
  });

  it('ohne Anmeldung nichts', async () => {
    const antwort = await POST(new Request('http://pruefung.invalid/api/belege/ohne-datei', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(rechnung()),
    }));
    expect(antwort.status).toBe(401);
  });
});
