// Mehrere Antworten der Abrechnung in einer Anfrage, gegen die Datenbank.
// ADR 0374, Issue #976.
//
// tests/listenantworten.test.ts prueft die Wege gegen einen Nachbau. Was nur
// die Datenbank sagen kann, steht hier:
//
//   1. Der `upsert` ueber bestehende Einheiten und Rechnungen geht unter den
//      Zugriffsregeln und Bedingungen der Tabellen durch: Postgres prueft den
//      ganzen Satz, bevor es den Konflikt sieht, und der Nachbau kann sich
//      dort irren.
//   2. Die Buendel stehen in der Pruefung, und nach den Antworten sind ihre
//      Hindernisse weg.
//   3. Ein anderer Vermieter erreicht mit fremden Kennungen nichts.
//
// Ein Objekt nach dem Abflussprinzip mit zwei Einheiten: eine ohne Flaeche
// und ohne Vorauszahlung, eine Rechnung ohne jede Zahlungsangabe, eine
// Rechnung vom Mai mit zwei Zeilen ohne Schluessel.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ladePruefung } from '@/lib/server/pruefung';
import { katalogVorschlag } from '@/lib/schluesselvorlage';
import {
  setzeBelegzahlungen, setzeFlaechenUndAnteile, setzeSchluesselJeKostenart, trageVorauszahlungenEin,
} from '@/lib/server/listenantworten';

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
  a: { id: '', email: `liste-a-${kennung}@example.invalid`, passwort: `L!${kennung}aaa` },
  b: { id: '', email: `liste-b-${kennung}@example.invalid`, passwort: `L!${kennung}bbb` },
};
let alsA: Angemeldet;
let alsB: Angemeldet;
const ids = { objekt: '', e1: '', e2: '', mv1: '', mv2: '', ohneZahlung: '', mitEntwurf: '', mai: '', p1: '', p2: '', p3: '' };

const JAHR = 2025;
const VON = '2025-01-01';

async function melde(seite: 'a' | 'b'): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konten[seite].email, password: konten[seite].passwort });
  if (an.error) throw new Error(`Anmeldung ${seite}: ${an.error.message}`);
  return { client, benutzerId: konten[seite].id, email: konten[seite].email, token: an.data.session?.access_token ?? '' };
}

async function einfuegen(tabelle: string, zeile: Record<string, unknown>): Promise<string> {
  const r = await dienst!.from(tabelle).insert({ benutzer_id: konten.a.id, ...zeile }).select('id').single();
  if (r.error) throw new Error(`${tabelle}: ${r.error.message}`);
  return String(r.data.id);
}

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Liste ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  alsB = await melde('b');

  ids.objekt = await einfuegen('objekt', {
    bezeichnung: `Liste ${kennung}`, strasse: 'Uebungsweg', hausnummer: '12', plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas', abrechnungsprinzip: 'abfluss', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  });
  ids.e1 = await einfuegen('einheit', { objekt_id: ids.objekt, bezeichnung: 'EG links', wohnflaeche_m2: null });
  ids.e2 = await einfuegen('einheit', { objekt_id: ids.objekt, bezeichnung: 'OG rechts', wohnflaeche_m2: 61.5 });
  ids.mv1 = await einfuegen('mietverhaeltnis', { einheit_id: ids.e1, beginn: '2024-03-01', ende: null });
  ids.mv2 = await einfuegen('mietverhaeltnis', { einheit_id: ids.e2, beginn: VON, ende: null });
  await einfuegen('vorauszahlung_zeitraum', {
    mietverhaeltnis_id: ids.mv2, gueltig_ab: VON, betriebskosten_cent: 10_000, heizkosten_cent: 0,
  });

  const muell = await dienst!.from('kostenart').select('id').is('benutzer_id', null).eq('code', 'muellbeseitigung').single();
  if (muell.error) throw new Error(`Kostenart: ${muell.error.message}`);

  // Ohne jede Zahlungsangabe und ohne Rechnungsdatum: beim Abflussprinzip
  // faellt sie in kein Jahr (`zahlungsangabe_fehlt`).
  ids.ohneZahlung = await einfuegen('beleg', {
    objekt_id: ids.objekt, lieferant: 'Stadtwerke', bruttobetrag_cent: 30_000, vom_nutzer_geprueft: true, dokumentart: 'rechnung',
  });
  await einfuegen('kostenposition', {
    beleg_id: ids.ohneZahlung, objekt_id: ids.objekt, kostenart_id: muell.data.id, betrag_cent: 30_000,
    leistungszeitraum_von: VON, leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten',
  });
  // Ungeprueft, mit gespeichertem Entwurf: der Entwurf zieht mit.
  ids.mitEntwurf = await einfuegen('beleg', {
    objekt_id: ids.objekt, lieferant: 'Gasversorger', dokumentart: 'rechnung', vom_nutzer_geprueft: false,
    entwurf: { lieferant: 'Gasversorger', bezahlt_im_monat: null }, entwurf_geaendert_am: '2026-10-01T10:00:00Z',
  });
  // Eine Rechnung vom Mai, zwei Zeilen ohne Schluessel, eine mit.
  ids.mai = await einfuegen('beleg', {
    objekt_id: ids.objekt, lieferant: 'Entsorger', rechnungsdatum: '2025-05-10', bruttobetrag_cent: 9_000,
    vom_nutzer_geprueft: true, dokumentart: 'rechnung',
  });
  const zeile = (umlageschluessel: string | null) => einfuegen('kostenposition', {
    beleg_id: ids.mai, objekt_id: ids.objekt, kostenart_id: muell.data.id, betrag_cent: 3_000,
    leistungszeitraum_von: VON, leistungszeitraum_bis: '2025-12-31', umlageschluessel,
    // Ohne Schluessel keine Herkunft (kp_herkunft_genau_mit_schluessel, Migration
    // 0078); die Spalte hat 'vermieter' als Vorgabe.
    schluessel_herkunft: umlageschluessel === null ? null : 'vermieter',
  });
  ids.p1 = await zeile(null);
  ids.p2 = await zeile(null);
  ids.p3 = await zeile('einheiten');
}, 60_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Mehrere Antworten in einer Anfrage', () => {
  it('die Pruefung nennt die Buendel neben den Hindernissen', async () => {
    const p = await ladePruefung(alsA, ids.objekt, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.hindernisse).toContainEqual({ art: 'keine_vorauszahlung', mietverhaeltnis: ids.mv1 });
    expect(p.gebuendelt).toContainEqual({ art: 'vorauszahlungen_fehlen', mietverhaeltnisse: [ids.mv1] });
    const zahlung = p.gebuendelt?.find((b) => b.art === 'zahlungsmonate_fehlen');
    expect(zahlung && zahlung.art === 'zahlungsmonate_fehlen' && zahlung.belege)
      .toEqual([{ beleg: ids.ohneZahlung, lieferant: 'Stadtwerke', betrag_cent: 30_000 }]);
    expect(zahlung && zahlung.art === 'zahlungsmonate_fehlen' && zahlung.monate.length).toBeGreaterThan(0);
    const schluessel = p.gebuendelt?.find((b) => b.art === 'schluessel_je_kostenart');
    expect(schluessel && schluessel.art === 'schluessel_je_kostenart' && [...schluessel.positionen].sort())
      .toEqual([ids.p1, ids.p2].sort());
    // Kein Schluessel bekannt, keine Rueckfrage: das Angebot des Katalogs
    // fuer die Muellbeseitigung, wie an der Rechnung (ADR 0368, Punkt 3).
    expect(schluessel && schluessel.art === 'schluessel_je_kostenart' && schluessel.katalog_vorschlag)
      .toBe(katalogVorschlag('muellbeseitigung'));
  });

  it('ein anderer Vermieter erreicht mit fremden Kennungen nichts', async () => {
    const f = await setzeFlaechenUndAnteile(alsB, ids.objekt, { antworten: [{ einheit_id: ids.e1, wohnflaeche_m2: 1 }] });
    expect(f.ok).toBe(false);
    const v = await trageVorauszahlungenEin(alsB, ids.objekt, '2025', { antworten: [{ mietverhaeltnis_id: ids.mv1, betriebskosten_cent: 1 }] });
    expect(v.ok).toBe(false);
    const z = await setzeBelegzahlungen(alsB, ids.objekt, { antworten: [{ beleg_id: ids.ohneZahlung, bezahlt_im_monat: '2025-03' }] });
    expect(z.ok).toBe(false);
    const s = await setzeSchluesselJeKostenart(alsB, ids.objekt, '2025', { kostenart_code: 'muellbeseitigung', umlageschluessel: 'einheiten' });
    expect(s.ok).toBe(false);

    const e1 = await dienst!.from('einheit').select('wohnflaeche_m2').eq('id', ids.e1).single();
    expect(e1.data?.wohnflaeche_m2).toBeNull();
    const vz = await dienst!.from('vorauszahlung_zeitraum').select('id').eq('mietverhaeltnis_id', ids.mv1);
    expect(vz.data).toEqual([]);
    const kp = await dienst!.from('kostenposition').select('umlageschluessel').eq('id', ids.p1).single();
    expect(kp.data?.umlageschluessel).toBeNull();
  });

  it('setzt Flaeche und Anteil mehrerer Einheiten mit einem upsert', async () => {
    const r = await setzeFlaechenUndAnteile(alsA, ids.objekt, {
      antworten: [
        { einheit_id: ids.e1, wohnflaeche_m2: 72.5, miteigentumsanteil: 120.25 },
        { einheit_id: ids.e2, miteigentumsanteil: 98 },
      ],
    });
    if (!r.ok) throw new Error(r.meldung);
    const zeilen = await dienst!.from('einheit')
      .select('id, bezeichnung, wohnflaeche_m2, miteigentumsanteil, wohnflaeche_herkunft').eq('objekt_id', ids.objekt).order('bezeichnung');
    expect(zeilen.data?.map((e) => [e.bezeichnung, Number(e.wohnflaeche_m2), Number(e.miteigentumsanteil), e.wohnflaeche_herkunft]))
      .toEqual([['EG links', 72.5, 120.25, 'hand'], ['OG rechts', 61.5, 98, null]]);
  });

  it('traegt die Vorauszahlung mit einem insert ein, und das Hindernis ist weg', async () => {
    const r = await trageVorauszahlungenEin(alsA, ids.objekt, '2025', {
      antworten: [{ mietverhaeltnis_id: ids.mv1, betriebskosten_cent: 15_000, heizkosten_cent: 5_000 }],
    });
    if (!r.ok) throw new Error(r.meldung);
    const vz = await dienst!.from('vorauszahlung_zeitraum')
      .select('gueltig_ab, gueltig_bis, betriebskosten_cent, heizkosten_cent, herkunft').eq('mietverhaeltnis_id', ids.mv1);
    // Ab Zeitraumbeginn, nicht ab Mietbeginn (2024-03-01): ueber 2024 sagt sie nichts.
    expect(vz.data).toEqual([{ gueltig_ab: '2025-01-01', gueltig_bis: null, betriebskosten_cent: 15_000, heizkosten_cent: 5_000, herkunft: 'hand' }]);
    // 2025 haelt deshalb nicht mehr an, 2024 fragt wieder.
    const p2025 = await ladePruefung(alsA, ids.objekt, 2025);
    if (!p2025.ok) throw new Error(p2025.meldung);
    expect(p2025.hindernisse.map((h) => h.art)).not.toContain('keine_vorauszahlung');
    expect(p2025.hindernisse.map((h) => h.art)).not.toContain('rechenkern');
    const p2024 = await ladePruefung(alsA, ids.objekt, 2024);
    if (!p2024.ok) throw new Error(p2024.meldung);
    expect(p2024.hindernisse).toContainEqual({ art: 'keine_vorauszahlung', mietverhaeltnis: ids.mv1 });

    const nochmal = await trageVorauszahlungenEin(alsA, ids.objekt, '2025', {
      antworten: [{ mietverhaeltnis_id: ids.mv1, betriebskosten_cent: 1 }],
    });
    expect(!nochmal.ok && nochmal.code).toBe('stand_geaendert');
  });

  it('setzt die Zahlung mehrerer Rechnungen mit einem upsert, der Entwurf zieht mit', async () => {
    const r = await setzeBelegzahlungen(alsA, ids.objekt, {
      antworten: [{ beleg_id: ids.ohneZahlung, bezahlt_im_monat: '2025-03' }, { beleg_id: ids.mitEntwurf, bezahlt_im_monat: '2025-04' }],
    });
    if (!r.ok) throw new Error(r.meldung);
    const belege = await dienst!.from('beleg')
      .select('id, bezahlt_im_monat, vom_nutzer_geprueft, entwurf, entwurf_geaendert_am, lieferant').in('id', [ids.ohneZahlung, ids.mitEntwurf]);
    const nach = new Map((belege.data ?? []).map((b) => [b.id, b]));
    expect(nach.get(ids.ohneZahlung)).toMatchObject({ bezahlt_im_monat: '2025-03-01', vom_nutzer_geprueft: true, entwurf: null, lieferant: 'Stadtwerke' });
    expect(nach.get(ids.mitEntwurf)).toMatchObject({
      bezahlt_im_monat: '2025-04-01', vom_nutzer_geprueft: false,
      entwurf: { lieferant: 'Gasversorger', bezahlt_im_monat: '2025-04', bezahlt_im_jahr: null, zahlungsdatum: null },
    });
    expect(Date.parse(String(nach.get(ids.mitEntwurf)?.entwurf_geaendert_am))).toBe(Date.parse('2026-10-01T10:00:00Z'));
  });

  it('setzt den Schluessel fuer alle Zeilen der Kostenart ohne Schluessel, die anderen bleiben', async () => {
    const r = await setzeSchluesselJeKostenart(alsA, ids.objekt, '2025', { kostenart_code: 'muellbeseitigung', umlageschluessel: 'wohnflaeche' });
    if (!r.ok) throw new Error(r.meldung);
    expect([...r.positionen].sort()).toEqual([ids.p1, ids.p2].sort());
    const zeilen = await dienst!.from('kostenposition').select('id, umlageschluessel, schluessel_herkunft').in('id', [ids.p1, ids.p2, ids.p3]);
    const nach = new Map((zeilen.data ?? []).map((z) => [z.id, [z.umlageschluessel, z.schluessel_herkunft]]));
    expect(nach.get(ids.p1)).toEqual(['wohnflaeche', 'vermieter']);
    expect(nach.get(ids.p2)).toEqual(['wohnflaeche', 'vermieter']);
    expect(nach.get(ids.p3)?.[0]).toBe('einheiten');
  });

  it('danach steht keines der Buendel mehr in der Pruefung', async () => {
    const p = await ladePruefung(alsA, ids.objekt, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.gebuendelt ?? []).toEqual([]);
    expect(p.hindernisse.map((h) => h.art)).not.toContain('keine_vorauszahlung');
    expect(p.hindernisse.map((h) => h.art)).not.toContain('kein_schluessel');
    expect(p.hindernisse.map((h) => h.art)).not.toContain('zahlungsangabe_fehlt');
  });
});
