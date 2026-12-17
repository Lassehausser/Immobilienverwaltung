// Die abweichende Wohnflaeche aus der eigenen Abrechnung, gegen die
// Datenbank. ADR 0385, Issue #1163.
//
// tests/listenantworten.test.ts prueft den Weg gegen einen Nachbau,
// tests/wohnflaeche.test.ts die Regel. Was nur die Datenbank sagen kann:
//
//   1. Der Hinweis `wohnflaeche_weicht_ab` steht in der Pruefung der
//      Abrechnung, und nach der Antwort „behalten“ nicht mehr, auch nicht im
//      Objektbaum.
//   2. Der `upsert` mit der gemerkten Antwort geht unter der Zugriffsregel
//      und der Bedingung aus Migration 0133 durch.
//   3. Ein anderer Vermieter erreicht mit fremden Kennungen nichts.
//
// Ein Objekt mit zwei Wohnungen, beide mit Flaeche aus dem Vertrag, und je
// einer eigenen Abrechnung 2024, die eine andere Flaeche nennt. Dazu eine
// Rechnung 2025, zuerst nach Einheiten, dann nach Wohnflaeche verteilt: der
// Hinweis steht nur, wo die Flaeche rechnet (ADR 0385, Punkt 1).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ladePruefung } from '@/lib/server/pruefung';
import { ladeObjektbaeume } from '@/lib/server/stammdaten';
import { beantworteFlaechenabweichungen } from '@/lib/server/listenantworten';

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
  a: { id: '', email: `flaeche-a-${kennung}@example.invalid`, passwort: `F!${kennung}aaa` },
  b: { id: '', email: `flaeche-b-${kennung}@example.invalid`, passwort: `F!${kennung}bbb` },
};
let alsA: Angemeldet;
let alsB: Angemeldet;
const ids = { objekt: '', eg: '', og: '', bEg: '', bOg: '', zeile: '' };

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

async function hinweis() {
  const p = await ladePruefung(alsA, ids.objekt, 2025);
  if (!p.ok) throw new Error(p.meldung);
  return (p.hinweise_abrechnung ?? []).find((h) => h.art === 'wohnflaeche_weicht_ab');
}

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Flaeche ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  alsB = await melde('b');

  ids.objekt = await einfuegen('objekt', {
    bezeichnung: `Flaeche ${kennung}`, strasse: 'Uebungsweg', hausnummer: '12', plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas', abrechnungsprinzip: 'abfluss', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  });
  ids.eg = await einfuegen('einheit', { objekt_id: ids.objekt, bezeichnung: 'EG links', wohnflaeche_m2: 70, wohnflaeche_herkunft: 'vertrag' });
  ids.og = await einfuegen('einheit', { objekt_id: ids.objekt, bezeichnung: 'OG rechts', wohnflaeche_m2: 61.5, wohnflaeche_herkunft: 'vertrag' });
  await einfuegen('mietverhaeltnis', { einheit_id: ids.eg, beginn: '2020-01-01', ende: null });
  await einfuegen('mietverhaeltnis', { einheit_id: ids.og, beginn: '2020-01-01', ende: null });

  const kopf = async (einheit: string, flaeche: number) => {
    const beleg = await einfuegen('beleg', { objekt_id: ids.objekt, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: true });
    await einfuegen('eigene_abrechnung', {
      beleg_id: beleg, objekt_id: ids.objekt, einheit_id: einheit, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
      gesamtflaeche_m2: 134.5, bezugsgroesse_einheit_m2: flaeche,
    });
    return beleg;
  };
  ids.bEg = await kopf(ids.eg, 72.5);
  ids.bOg = await kopf(ids.og, 62);

  const muell = await dienst!.from('kostenart').select('id').is('benutzer_id', null).eq('code', 'muellbeseitigung').single();
  if (muell.error) throw new Error(`Kostenart: ${muell.error.message}`);
  const rechnung = await einfuegen('beleg', {
    objekt_id: ids.objekt, lieferant: 'Entsorger', rechnungsdatum: '2025-05-10', bruttobetrag_cent: 9_000,
    vom_nutzer_geprueft: true, dokumentart: 'rechnung',
  });
  ids.zeile = await einfuegen('kostenposition', {
    beleg_id: rechnung, objekt_id: ids.objekt, kostenart_id: muell.data.id, betrag_cent: 9_000,
    leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten',
    schluessel_herkunft: 'vermieter',
  });
}, 60_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Die abweichende Wohnflaeche in der Abrechnung', () => {
  it('fehlt, solange nichts nach Wohnflaeche verteilt wird', async () => {
    expect(await hinweis()).toBeUndefined();
    const r = await dienst!.from('kostenposition').update({ umlageschluessel: 'wohnflaeche' }).eq('id', ids.zeile);
    if (r.error) throw new Error(r.error.message);
  });

  it('steht als ein Hinweis mit beiden Einheiten in der Pruefung, ohne Hindernis', async () => {
    const h = await hinweis();
    expect(h && h.art === 'wohnflaeche_weicht_ab' && h.einheiten.map((e) => [e.bezeichnung, e.eingetragen_hundertstel, e.abrechnung_hundertstel, e.beleg_id, e.wohnflaeche_herkunft]))
      .toEqual([['EG links', 7_000, 7_250, ids.bEg, 'vertrag'], ['OG rechts', 6_150, 6_200, ids.bOg, 'vertrag']]);
    const p = await ladePruefung(alsA, ids.objekt, 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(JSON.stringify(p.hindernisse)).not.toContain('wohnflaeche_weicht_ab');
  });

  it('ein anderer Vermieter erreicht mit fremden Kennungen nichts', async () => {
    const r = await beantworteFlaechenabweichungen(alsB, ids.objekt, {
      antworten: [{ einheit_id: ids.eg, beleg_id: ids.bEg, antwort: 'uebernehmen' }],
    });
    expect(r.ok).toBe(false);
    const eg = await dienst!.from('einheit').select('wohnflaeche_m2, wohnflaeche_behalten_m2').eq('id', ids.eg).single();
    expect([Number(eg.data?.wohnflaeche_m2), eg.data?.wohnflaeche_behalten_m2]).toEqual([70, null]);
  });

  it('behalten und uebernehmen in einer Anfrage, mit einem upsert', async () => {
    const r = await beantworteFlaechenabweichungen(alsA, ids.objekt, {
      antworten: [
        { einheit_id: ids.eg, beleg_id: ids.bEg, antwort: 'behalten' },
        { einheit_id: ids.og, beleg_id: ids.bOg, antwort: 'uebernehmen' },
      ],
    });
    if (!r.ok) throw new Error(r.meldung);
    const zeilen = await dienst!.from('einheit')
      .select('bezeichnung, wohnflaeche_m2, wohnflaeche_herkunft, wohnflaeche_aus_beleg_id, wohnflaeche_behalten_m2, wohnflaeche_behalten_abrechnung_m2, wohnflaeche_behalten_beleg_id')
      .eq('objekt_id', ids.objekt).order('bezeichnung');
    expect(zeilen.data?.map((e) => [
      e.bezeichnung, Number(e.wohnflaeche_m2), e.wohnflaeche_herkunft, e.wohnflaeche_aus_beleg_id,
      e.wohnflaeche_behalten_m2 === null ? null : Number(e.wohnflaeche_behalten_m2),
      e.wohnflaeche_behalten_abrechnung_m2 === null ? null : Number(e.wohnflaeche_behalten_abrechnung_m2),
      e.wohnflaeche_behalten_beleg_id,
    ])).toEqual([
      ['EG links', 70, 'vertrag', null, 70, 72.5, ids.bEg],
      ['OG rechts', 62, 'abrechnung', ids.bOg, null, null, null],
    ]);
  });

  it('danach steht der Hinweis nicht mehr da, auch nicht im Objektbaum', async () => {
    expect(await hinweis()).toBeUndefined();
    const baum = await ladeObjektbaeume(alsA);
    if (!baum.ok) throw new Error(baum.meldung);
    const einheiten = baum.objekte.find((o) => o.id === ids.objekt)?.einheiten ?? [];
    expect(einheiten.map((e) => e.wohnflaeche_abweichung ?? null)).toEqual([null, null]);
  });

  it('kommt wieder, wenn eine neuere Abrechnung eine andere Flaeche nennt', async () => {
    const beleg = await einfuegen('beleg', { objekt_id: ids.objekt, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: true });
    await einfuegen('eigene_abrechnung', {
      beleg_id: beleg, objekt_id: ids.objekt, einheit_id: ids.eg, zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
      gesamtflaeche_m2: 135, bezugsgroesse_einheit_m2: 73,
    });
    const h = await hinweis();
    expect(h && h.art === 'wohnflaeche_weicht_ab' && h.einheiten.map((e) => [e.einheit_id, e.abrechnung_hundertstel, e.beleg_id]))
      .toEqual([[ids.eg, 7_300, beleg]]);
  });
});
