// Der festgehaltene Stand und seine Freigabe, ADR 0054.
//
// Hier endet der Weg aus ADR 0002: entwurf, geprueft, versendet. Die Faelle
// unten pruefen vor allem die eine Zusage, auf der Regel 8 steht:
//
//   **Ein freigegebener Stand aendert sich nicht mehr.**
//
// Das haelt eine Datenbankregel und keine Anwendungsregel. Eine
// Anwendungsregel setzt voraus, dass jeder Schreibweg sie kennt — und der
// naechste Schreibweg ist immer der, an den niemand gedacht hat.
//
// Der Bestand ist derselbe wie in tests/abrechnung-server.test.ts, verkuerzt:
// eine Wohnung, ein Mietverhaeltnis, ein bestaetigter Beleg.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { bestaetigeSchluesseldurchsicht } from '@/lib/server/bestaetigen';
import {
  gibErgebnisFrei, gibFrei, gleicherInhalt, halteFest, ladeRechenansicht, RECHENSTAND, standFuerHandlung,
} from '@/lib/server/schnappschuss';
import { vollstaendigGezahltZeilen } from './vollstaendig-gezahlt';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `snap-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz` },
  b: { id: '', email: `snap-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz` },
};
let alsA: { client: SupabaseClient; benutzerId: string; email: string; token: string };
let alsB: { client: SupabaseClient; benutzerId: string; email: string; token: string };
let objektId = '';
let mvId = '';

async function melde(email: string, passwort: string, id: string) {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({ email, password: passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  return { client, benutzerId: id, email: '', token: an.data.session?.access_token ?? '' };
}

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: `Schnappschuss ${s}` });
    if (pf.error) throw new Error(`Profil ${s}: ${pf.error.message}`);
  }
  alsA = await melde(konten.a.email, konten.a.passwort, konten.a.id);
  alsB = await melde(konten.b.email, konten.b.passwort, konten.b.id);

  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Schnappschuss', strasse: 'Teststr.',
    hausnummer: '1', plz: '12345', ort: 'Teststadt',
    heizungsart: 'zentral_gas', abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  const e = await dienst!.from('einheit').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'EG', wohnflaeche_m2: 100,
  }).select('id').single();
  if (e.error) throw new Error(`Einheit: ${e.error.message}`);

  const m = await dienst!.from('mietverhaeltnis').insert({
    benutzer_id: konten.a.id, einheit_id: e.data.id, beginn: '2024-01-01', ende: '2024-12-31',
  }).select('id').single();
  if (m.error) throw new Error(`Mietverhaeltnis: ${m.error.message}`);
  mvId = m.data.id;

  const v = await dienst!.from('vorauszahlung_zeitraum').insert({
    benutzer_id: konten.a.id, mietverhaeltnis_id: m.data.id,
    gueltig_ab: '2024-01-01', betriebskosten_cent: 10_000, heizkosten_cent: 0,
  });
  if (v.error) throw new Error(`Vorauszahlung: ${v.error.message}`);
  // Die Vorauszahlung gilt als vollstaendig gezahlt (ADR 0303), sonst haelt
  // die Abrechnung an.
  const gezahlt = await dienst!.from('zahlung').insert(vollstaendigGezahltZeilen(konten.a.id, [m.data.id]));
  if (gezahlt.error) throw new Error(`Zahlung: ${gezahlt.error.message}`);

  const pz = await dienst!.from('personenzahl_zeitraum').insert({
    benutzer_id: konten.a.id, mietverhaeltnis_id: m.data.id,
    gueltig_ab: '2024-01-01', personen_hundertstel: 100,
    // Bestaetigt (ADR 0338): sonst haelt die Abrechnung an der Frage nach der Personenzahl.
    bestaetigt_bis: '2099-12-31',
  });
  if (pz.error) throw new Error(`Personenzahl: ${pz.error.message}`);

  const b = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, lieferant: 'Musterdienst',
    rechnungsdatum: '2024-06-01', bruttobetrag_cent: 120_000, vom_nutzer_geprueft: true,
  }).select('id').single();
  if (b.error) throw new Error(`Beleg: ${b.error.message}`);

  const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
    .eq('code', 'gebaeudereinigung').single();
  if (art.error) throw new Error(`Kostenart: ${art.error.message}`);

  const kp = await dienst!.from('kostenposition').insert({
    benutzer_id: konten.a.id, beleg_id: b.data.id, objekt_id: objektId,
    kostenart_id: art.data.id, betrag_cent: 120_000,
    leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
    umlageschluessel: 'wohnflaeche',
  });
  if (kp.error) throw new Error(`Position: ${kp.error.message}`);
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

/**
 * Ein frischer Entwurf, egal was vorher stand.
 *
 * Noetig, weil `halteFest` einen freigegebenen Stand ausdruecklich nicht
 * ueberschreibt — das ist der Sinn der Sache und nicht ein Hindernis der
 * Pruefung. Jeder Fall setzt den vorigen also erst auf ersetzt.
 */
async function frischerStand(): Promise<string> {
  // Geloescht und nicht auf ersetzt gesetzt: der Eindeutigkeitsschluessel
  // (objekt_id, zeitraum_von, zeitraum_bis, status) laesst je Zeitraum genau
  // EIN ersetzt zu. Ein zweiter Ersatzlauf kollidiert. Das ist eine Grenze des
  // Schemas aus Migration 0001 und in ADR 0054 als offener Punkt vermerkt;
  // hier wird sie mit dem Dienstschluessel umgangen, weil es Aufraeumen der
  // Pruefung ist und keine Produktfunktion.
  await dienst!.from('abrechnung').delete().eq('objekt_id', objektId);
  const fest = await halteFest(alsA, objektId, 2024);
  if (!fest.ok) throw new Error(`Nicht festgehalten: ${fest.meldung}`);
  return fest.abrechnung_id;
}

describe.runIf(laufen)('Ein Stand entsteht immer als Entwurf', () => {
  it('haelt das Ergebnis fest, mit der Fassung des Rechenkerns', async () => {
    const fest = await halteFest(alsA, objektId, 2024);
    if (!fest.ok) throw new Error(`Nicht festgehalten: ${fest.meldung}`);
    // Nie als freigegeben: ein Stand, der beim Anlegen schon geprueft waere,
    // haette die Freigabe uebersprungen.
    expect(fest.status).toBe('entwurf');
    expect(fest.positionen).toBe(1);

    const a = await alsA.client.from('abrechnung').select('*').eq('id', fest.abrechnung_id).single();
    expect(a.data!.engine_version).toBe(RECHENSTAND);
    expect(a.data!.zeitraum_von).toBe('2024-01-01');
    expect(a.data!.zeitraum_bis).toBe('2024-12-31');
    expect(a.data!.ergebnis_snapshot).not.toBeNull();

    const p = await alsA.client.from('abrechnung_position').select('*').eq('abrechnung_id', fest.abrechnung_id);
    expect(p.data).toHaveLength(1);
    expect(p.data![0].vorauszahlungen_cent).toBe(120_000);
    expect(p.data![0].saldo_cent).toBe(0);
  });

  it('ersetzt einen alten Entwurf, statt einen zweiten anzulegen', async () => {
    await halteFest(alsA, objektId, 2024);
    await halteFest(alsA, objektId, 2024);
    const alle = await alsA.client.from('abrechnung').select('id')
      .eq('objekt_id', objektId).neq('status', 'ersetzt');
    expect(alle.data).toHaveLength(1);
  });
});

/**
 * Alle Ergebnisse eines Standes abhaken.
 *
 * Seit ADR 0066 geht `entwurf -> geprueft` nur, wenn keine Position mehr offen
 * ist; ein Ausloeser aus Migration 0020 haelt das. Die Faelle hier pruefen den
 * Weg der Zustaende und nicht die Freigabe je Mietverhaeltnis — die steht in
 * tests/abrechnungslauf.test.ts. Sie hakten vorher nichts ab, weil es nichts
 * abzuhaken gab.
 *
 * Das ist eine Testanpassung an eine **neue Entscheidung** und keine an einen
 * abweichenden Wert. Regel 5 bleibt unberuehrt.
 */
async function alleAbhaken(abrechnungId: string): Promise<void> {
  const positionen = await alsA.client.from('abrechnung_position')
    .select('mietverhaeltnis_id').eq('abrechnung_id', abrechnungId);
  if (positionen.error) throw new Error(`Positionen: ${positionen.error.message}`);
  for (const p of positionen.data ?? []) {
    const frei = await gibErgebnisFrei(alsA, abrechnungId, p.mietverhaeltnis_id, true);
    if (!frei.ok) throw new Error(`Freigabe: ${frei.meldung}`);
  }
}

describe.runIf(laufen)('Der Freigabeweg', () => {
  it('geht entwurf, geprueft, versendet — und nicht darueber hinweg', async () => {
    const id = await frischerStand();

    // Kein Sprung: wer versenden will, muss vorher gelesen haben.
    const sprung = await gibFrei(alsA, id, 'versendet');
    expect(sprung.ok).toBe(false);
    // Der Code und nicht der Wortlaut: die Meldung darf umformuliert werden,
    // der Code steht im Vertrag und aendert sich nicht. Siehe ADR 0063.
    if (!sprung.ok) expect(sprung.code).toBe('zustand_unmoeglich');

    await alleAbhaken(id);
    expect((await gibFrei(alsA, id, 'geprueft')).ok).toBe(true);
    expect((await gibFrei(alsA, id, 'versendet')).ok).toBe(true);

    const a = await alsA.client.from('abrechnung').select('status, finalisiert_am, versandt_am')
      .eq('id', id).single();
    expect(a.data!.status).toBe('versendet');
    expect(a.data!.finalisiert_am).not.toBeNull();
    expect(a.data!.versandt_am).not.toBeNull();
  });

  // Die Zusage, auf der Regel 8 steht.
  it('laesst einen freigegebenen Stand nicht mehr aendern', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    await gibFrei(alsA, id, 'geprueft');

    const versuch = await alsA.client.from('abrechnung')
      .update({ ergebnis_snapshot: { erfunden: true } })
      .eq('id', id);
    expect(versuch.error).not.toBeNull();
    expect(versuch.error!.message).toContain('unveraenderlich');

    // Der Weg zurueck bleibt offen: ersetzen und neu rechnen.
    expect((await gibFrei(alsA, id, 'ersetzt')).ok).toBe(true);
  });

  it('rechnet nicht ueber einen freigegebenen Stand hinweg', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    await gibFrei(alsA, id, 'geprueft');

    const nochmal = await halteFest(alsA, objektId, 2024);
    expect(nochmal.ok).toBe(false);
    if (!nochmal.ok) {
      expect(nochmal.code).toBe('bereits_freigegeben');
      expect(nochmal.kennung).toBe('freigegeben_unveraenderlich');
    }
    await gibFrei(alsA, id, 'ersetzt');
  });
});

/**
 * ADR 0254, zweite Durchsicht (N4): die Freigabe und die Durchsicht am
 * Verteilerschluessel, gegen die Datenbank.
 *
 * `gibFrei` haelt ohne Fingerabdruck an, wenn nach dem Festhalten eine Zeile
 * ohne Schluessel in den Zeitraum kommt. Die Durchsicht hielt bis zum
 * 2026-10-05 an, wenn eine Zeile in den Zeitraum eines freigegebenen Stands
 * fiel (der Riegel aus N1). Seit ADR 0287 sperrt eine freigegebene
 * Abrechnung keinen Schreibweg an einem Beleg mehr, auch keinen Altstand;
 * die beiden Faelle des Riegels stehen hier deshalb umgekehrt. Die neue
 * Erwartung kommt mit der neuen Entscheidung.
 */
describe.runIf(laufen)('Der Verteilerschluessel an der Freigabe und an der Durchsicht', () => {
  async function neuerBeleg(teil: Record<string, unknown>): Promise<string> {
    const b = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, lieferant: 'Nachtrag',
      bruttobetrag_cent: 1_000, vom_nutzer_geprueft: true, ...teil,
    }).select('id').single();
    if (b.error) throw new Error(`Beleg: ${b.error.message}`);
    return b.data.id;
  }
  async function neueZeile(belegId: string, teil: Record<string, unknown>): Promise<string> {
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null).eq('code', 'grundsteuer').single();
    const kp = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: art.data!.id,
      betrag_cent: 1_000, ...teil,
    }).select('id').single();
    if (kp.error) throw new Error(`Position: ${kp.error.message}`);
    return kp.data.id;
  }
  /* Erst ersetzen, dann loeschen: ein freigegebener Stand ist
     unveraenderlich, und der naechste Fall braucht einen frischen. */
  async function aufraeumen(standId: string, belege: string[]): Promise<void> {
    await gibFrei(alsA, standId, 'ersetzt');
    await dienst!.from('beleg').delete().in('id', belege);
    await dienst!.from('abrechnung').delete().eq('objekt_id', objektId);
    await dienst!.from('objekt').update({ abrechnungsprinzip: 'leistung' }).eq('id', objektId);
  }

  it('gibFrei haelt ohne Fingerabdruck an, solange eine Zeile ohne Schluessel im Zeitraum steht', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    const beleg = await neuerBeleg({ rechnungsdatum: '2024-05-01' });
    try {
      await neueZeile(beleg, {
        leistungszeitraum_von: '2024-03-01', leistungszeitraum_bis: '2024-04-30',
        umlageschluessel: null, schluessel_herkunft: null,
      });
      const frei = await gibFrei(alsA, id, 'geprueft');
      expect(frei.ok).toBe(false);
      if (!frei.ok) {
        expect(frei.code).toBe('nicht_rechenbar');
        expect(((frei as { gruende?: { art: string }[] }).gruende ?? []).map((g) => g.art)).toContain('kein_schluessel');
      }
      const stand = await alsA.client.from('abrechnung').select('status').eq('id', id).single();
      expect(stand.data!.status).toBe('entwurf');
    } finally {
      await aufraeumen(id, [beleg]);
    }
  });

  it('gibFrei haelt ohne Fingerabdruck an, solange die geleistete Vorauszahlung fehlt (ADR 0303)', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    await dienst!.from('zahlung').delete().eq('mietverhaeltnis_id', mvId);
    try {
      const frei = await gibFrei(alsA, id, 'geprueft');
      expect(frei.ok).toBe(false);
      if (!frei.ok) {
        expect(frei.code).toBe('nicht_rechenbar');
        expect(((frei as { gruende?: { art: string }[] }).gruende ?? []).map((g) => g.art)).toEqual(['vorauszahlung_geleistet_offen']);
      }
      const stand = await alsA.client.from('abrechnung').select('status').eq('id', id).single();
      expect(stand.data!.status).toBe('entwurf');
    } finally {
      const wieder = await dienst!.from('zahlung').insert(vollstaendigGezahltZeilen(konten.a.id, [mvId]));
      if (wieder.error) throw new Error(`Zahlung: ${wieder.error.message}`);
      await aufraeumen(id, []);
    }
  });

  it('beim Leistungsprinzip haelt ein freigegebener Stand die Durchsicht nicht mehr auf (ADR 0287)', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    expect((await gibFrei(alsA, id, 'geprueft')).ok).toBe(true);
    const drin = await neuerBeleg({ rechnungsdatum: '2024-05-01' });
    const spaeter = await neuerBeleg({ rechnungsdatum: '2025-05-01' });
    try {
      const alt = { umlageschluessel: 'wohnflaeche', schluessel_herkunft: 'eigene_abrechnung' };
      const a = await neueZeile(drin, { ...alt, leistungszeitraum_von: '2024-03-01', leistungszeitraum_bis: '2024-04-30' });
      const b = await neueZeile(spaeter, { ...alt, leistungszeitraum_von: '2025-03-01', leistungszeitraum_bis: '2025-04-30' });
      const imFreigegebenen = await bestaetigeSchluesseldurchsicht(alsA, objektId, { position_ids: [a] });
      expect(imFreigegebenen.ok).toBe(true);
      const frei = await bestaetigeSchluesseldurchsicht(alsA, objektId, { position_ids: [b] });
      expect(frei.ok).toBe(true);
    } finally {
      await aufraeumen(id, [drin, spaeter]);
    }
  });

  /* Der Fall aus der zweiten Durchsicht (N1): Leistung ueber den
     Jahreswechsel, bezahlt im Folgejahr. Bis zum 2026-10-05 sperrte die im
     freigegebenen Jahr bezahlte Zeile, die im Folgejahr bezahlte nicht. Seit
     ADR 0287 sperrt keine. */
  it('beim Abflussprinzip haelt ein freigegebener Stand die Durchsicht nicht mehr auf (ADR 0287)', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    expect((await gibFrei(alsA, id, 'geprueft')).ok).toBe(true);
    await dienst!.from('objekt').update({ abrechnungsprinzip: 'abfluss' }).eq('id', objektId);
    const bezahlt2024 = await neuerBeleg({ rechnungsdatum: '2024-05-01', zahlungsdatum: '2024-05-10' });
    const bezahlt2025 = await neuerBeleg({ rechnungsdatum: '2024-12-15', bezahlt_im_jahr: 2025 });
    try {
      const alt = { umlageschluessel: 'wohnflaeche', schluessel_herkunft: 'eigene_abrechnung' };
      const a = await neueZeile(bezahlt2024, { ...alt, leistungszeitraum_von: '2024-03-01', leistungszeitraum_bis: '2024-04-30' });
      const b = await neueZeile(bezahlt2025, { ...alt, leistungszeitraum_von: '2024-11-01', leistungszeitraum_bis: '2025-02-28' });
      const imFreigegebenen = await bestaetigeSchluesseldurchsicht(alsA, objektId, { position_ids: [a] });
      expect(imFreigegebenen.ok).toBe(true);
      const frei = await bestaetigeSchluesseldurchsicht(alsA, objektId, { position_ids: [b] });
      expect(frei.ok).toBe(true);
    } finally {
      await aufraeumen(id, [bezahlt2024, bezahlt2025]);
    }
  });
});

/**
 * ADR 0205, Issue #382: erneutes Festhalten bei gleichem Ergebnis behaelt,
 * was am Entwurf haengt.
 *
 * Die Oberflaeche haelt beim Oeffnen von Bestaetigen und Abschluss neu fest,
 * und nach jedem Haken noch einmal (`abrechnungRechnen` in
 * app/anbindung/http.ts). Bis zum 2026-09-24 loeschte `halteFest` dabei den
 * Entwurf und legte einen neuen an; die Positionen gingen mit `on delete
 * cascade` (Migration 0001) und mit ihnen `freigegeben_am` (Migration 0020),
 * die Einnahmenbestaetigung ging mit der Zeile (Migration 0030).
 *
 * Die beiden ersten Faelle hat Lasse im Issue fuer den alten Stand
 * geschrieben, mit dem Hinweis, dass sie sich umkehren, wenn Weg 2 gewaehlt
 * wird. Hier stehen sie umgekehrt, und der dritte ist der Gegenfall. Die neue
 * Erwartung kommt mit der neuen Entscheidung, nicht mit einem abweichenden
 * Wert; Regel 5 bleibt unberuehrt.
 */
describe.runIf(laufen)('Ein Entwurf mit gleichem Ergebnis bleibt stehen', () => {
  it('laesst nach Haken und erneutem Festhalten freigegeben_am stehen', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);

    // Derselbe Aufruf wie POST /api/abrechnungen, bei unveraendertem Bestand.
    const nochmal = await halteFest(alsA, objektId, 2024);
    if (!nochmal.ok) throw new Error(`Nicht festgehalten: ${nochmal.meldung}`);
    expect(nochmal.abrechnung_id).toBe(id);
    expect(nochmal.beibehalten).toBe(true);
    expect(nochmal.freigegeben).toHaveLength(1);

    const positionen = await alsA.client.from('abrechnung_position')
      .select('freigegeben_am').eq('abrechnung_id', id);
    expect(positionen.data).toEqual([{ freigegeben_am: expect.any(String) }]);

    // Und damit laesst der Ausloeser aus Migration 0020 geprueft zu.
    expect((await gibFrei(alsA, id, 'geprueft')).ok).toBe(true);
  });

  it('laesst nach erneutem Festhalten die Einnahmenbestaetigung stehen', async () => {
    const id = await frischerStand();
    // Dieselben zwei Spalten, die lib/server/einnahmen.ts beim Bestaetigen
    // schreibt. Der Betrag ist beliebig; hier zaehlt nur, ob er bleibt.
    const bestaetigt = await alsA.client.from('abrechnung')
      .update({ einnahmen_bestaetigt_am: new Date().toISOString(), einnahmen_bestaetigt_soll_cent: 120_000 })
      .eq('id', id).select('einnahmen_bestaetigt_am');
    if (bestaetigt.error) throw new Error(`Einnahmen bestaetigen: ${bestaetigt.error.message}`);

    const nochmal = await halteFest(alsA, objektId, 2024);
    if (!nochmal.ok) throw new Error(`Nicht festgehalten: ${nochmal.meldung}`);
    expect(nochmal.abrechnung_id).toBe(id);

    const stand = await alsA.client.from('abrechnung')
      .select('einnahmen_bestaetigt_am, einnahmen_bestaetigt_soll_cent').eq('id', id).single();
    expect(stand.data).toEqual({
      einnahmen_bestaetigt_am: expect.any(String), einnahmen_bestaetigt_soll_cent: 120_000,
    });
  });

  // Der Gegenfall: geprueft wurde ein Ergebnis, das nicht mehr gilt.
  it('ersetzt den Entwurf und laesst die Haken fallen, wenn sich das Ergebnis aendert', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);

    const beleg = await dienst!.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('lieferant', 'Musterdienst').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
      .eq('code', 'gebaeudereinigung').single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
    const mehr = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId,
      kostenart_id: art.data.id, betrag_cent: 10_000,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'wohnflaeche',
    }).select('id').single();
    if (mehr.error) throw new Error(`Position: ${mehr.error.message}`);

    try {
      const nochmal = await halteFest(alsA, objektId, 2024);
      if (!nochmal.ok) throw new Error(`Nicht festgehalten: ${nochmal.meldung}`);
      expect(nochmal.abrechnung_id).not.toBe(id);
      expect(nochmal.beibehalten).toBe(false);
      expect(nochmal.freigegeben).toEqual([]);

      const neu = await alsA.client.from('abrechnung_position')
        .select('freigegeben_am').eq('abrechnung_id', nochmal.abrechnung_id);
      expect(neu.data).toEqual([{ freigegeben_am: null }]);
    } finally {
      await dienst!.from('kostenposition').delete().eq('id', mehr.data.id);
    }
  });
});

/**
 * Drei Karten "Neu erzeugen" kurz nacheinander (#1194): jeder Aufruf haelt
 * fest, und alle lesen denselben alten Entwurf. Am 2026-10-15 scheiterte
 * einer an der Regel "ein Stand je Zeitraum und Zustand".
 */
describe.runIf(laufen)('Gleichzeitiges Festhalten (#1194)', () => {
  it('drei gleichzeitige Aufrufe enden mit genau einem Entwurf und keinem Fehler', async () => {
    await frischerStand();
    const beleg = await dienst!.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('lieferant', 'Musterdienst').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
      .eq('code', 'gebaeudereinigung').single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
    // Ein anderes Ergebnis, damit jeder Aufruf den alten Entwurf ersetzen will.
    const mehr = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId,
      kostenart_id: art.data.id, betrag_cent: 7_000,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'wohnflaeche',
    }).select('id').single();
    if (mehr.error) throw new Error(`Position: ${mehr.error.message}`);

    try {
      const alle = await Promise.all([1, 2, 3].map(() => halteFest(alsA, objektId, 2024)));
      for (const r of alle) expect(r.ok, r.ok ? '' : r.meldung).toBe(true);
      expect(new Set(alle.map((r) => (r.ok ? r.abrechnung_id : ''))).size).toBe(1);
      const staende = await alsA.client.from('abrechnung').select('id')
        .eq('objekt_id', objektId).neq('status', 'ersetzt');
      expect(staende.data).toHaveLength(1);
    } finally {
      await dienst!.from('kostenposition').delete().eq('id', mehr.data.id);
    }
  });
});

/**
 * ADR 0231: Anschauen haelt nicht fest. Die erste Handlung tut es, und nur,
 * wenn die Zahlen noch die sind, die der Vermieter vor sich hatte.
 *
 * Neue Faelle zu einer neuen Entscheidung; die bisherigen oben bleiben, wie
 * sie sind, denn ohne Fingerabdruck gilt der alte Weg weiter (Regel 5).
 */
describe.runIf(laufen)('Anschauen haelt nicht fest', () => {
  /** Wie viele Staende dieses Objekts es gibt, in welchem Zustand auch immer. */
  async function staende(): Promise<string[]> {
    const alle = await dienst!.from('abrechnung').select('id').eq('objekt_id', objektId);
    if (alle.error) throw new Error(`Staende: ${alle.error.message}`);
    return (alle.data ?? []).map((a) => String(a.id));
  }

  async function ansehen() {
    const ansicht = await ladeRechenansicht(alsA, objektId, 2024);
    if (!ansicht.ok) throw new Error(`Nicht gerechnet: ${ansicht.meldung}`);
    return ansicht;
  }

  it('rechnet, nennt den Fingerabdruck und schreibt nichts', async () => {
    await dienst!.from('abrechnung').delete().eq('objekt_id', objektId);

    const ansicht = await ansehen();
    expect(ansicht.fingerabdruck).toMatch(/^[0-9a-f]{64}$/);
    expect(ansicht.freigegeben).toEqual([]);
    expect(ansicht.entwurf_abweichend).toBe(false);
    expect(ansicht.festgehalten).toBeNull();
    // Zweimal angesehen, und es steht immer noch nichts da.
    await ansehen();
    expect(await staende()).toEqual([]);
  });

  it('liest die Haken eines Entwurfs mit gleichem Ergebnis, ohne ihn anzufassen', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);

    const ansicht = await ansehen();
    expect(ansicht.freigegeben).toEqual([mvId]);
    expect(ansicht.festgehalten).toEqual({
      abrechnung_id: id, status: 'entwurf', gleiches_ergebnis: true, fingerabdruck: ansicht.fingerabdruck,
    });
    expect(ansicht.entwurf_abweichend).toBe(false);
    expect(await staende()).toEqual([id]);
  });

  it('haelt mit der ersten Handlung fest und setzt den Haken', async () => {
    await dienst!.from('abrechnung').delete().eq('objekt_id', objektId);
    const ansicht = await ansehen();

    const stand = await standFuerHandlung(alsA, `${objektId}:2024`, ansicht.fingerabdruck);
    if (!stand.ok) throw new Error(`Kein Stand: ${stand.meldung}`);
    expect(stand.festgehalten?.beibehalten).toBe(false);
    const frei = await gibErgebnisFrei(alsA, stand.abrechnung_id, mvId, true);
    expect(frei.ok).toBe(true);
    expect(await staende()).toEqual([stand.abrechnung_id]);

    // Die zweite Handlung an denselben Zahlen findet den Entwurf samt Haken.
    const nochmal = await standFuerHandlung(alsA, `${objektId}:2024`, ansicht.fingerabdruck);
    if (!nochmal.ok) throw new Error(`Kein Stand: ${nochmal.meldung}`);
    expect(nochmal.abrechnung_id).toBe(stand.abrechnung_id);
    expect(nochmal.festgehalten?.beibehalten).toBe(true);
    expect(nochmal.festgehalten?.freigegeben).toEqual([mvId]);
  });

  it('lehnt einen fremden Fingerabdruck ab und schreibt nichts', async () => {
    await dienst!.from('abrechnung').delete().eq('objekt_id', objektId);

    const stand = await standFuerHandlung(alsA, `${objektId}:2024`, '0'.repeat(64));
    expect(stand.ok).toBe(false);
    if (!stand.ok) expect(stand.code).toBe('stand_geaendert');
    expect(await staende()).toEqual([]);
  });

  it('lehnt ab, wenn sich die Zahlen seit dem Ansehen geaendert haben, und laesst die Haken stehen', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    const ansicht = await ansehen();

    const beleg = await dienst!.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('lieferant', 'Musterdienst').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
      .eq('code', 'gebaeudereinigung').single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
    const mehr = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId,
      kostenart_id: art.data.id, betrag_cent: 10_000,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'wohnflaeche',
    }).select('id').single();
    if (mehr.error) throw new Error(`Position: ${mehr.error.message}`);

    try {
      // Mit dem Abdruck von vorher, ueber die Kennung des Standes wie ueber
      // objekt:jahr: beide Male abgelehnt, und der alte Entwurf steht noch.
      for (const kennung of [id, `${objektId}:2024`]) {
        const stand = await standFuerHandlung(alsA, kennung, ansicht.fingerabdruck);
        expect(stand.ok).toBe(false);
        if (!stand.ok) expect(stand.code).toBe('stand_geaendert');
      }
      expect(await staende()).toEqual([id]);
      const positionen = await alsA.client.from('abrechnung_position')
        .select('freigegeben_am').eq('abrechnung_id', id);
      expect(positionen.data).toEqual([{ freigegeben_am: expect.any(String) }]);

      // Die neue Ansicht sagt, dass der Entwurf nicht mehr gilt.
      const neu = await ansehen();
      expect(neu.fingerabdruck).not.toBe(ansicht.fingerabdruck);
      expect(neu.entwurf_abweichend).toBe(true);
      expect(neu.freigegeben).toEqual([]);
      // Der gespeicherte Stand traegt weiter den Abdruck von vorher.
      expect(neu.festgehalten).toEqual({
        abrechnung_id: id, status: 'entwurf', gleiches_ergebnis: false, fingerabdruck: ansicht.fingerabdruck,
      });
    } finally {
      await dienst!.from('kostenposition').delete().eq('id', mehr.data.id);
    }
  });

  it('haelt mit passendem Fingerabdruck auch fest, was POST /api/abrechnungen festhaelt', async () => {
    await dienst!.from('abrechnung').delete().eq('objekt_id', objektId);
    const ansicht = await ansehen();

    const falsch = await halteFest(alsA, objektId, 2024, '0'.repeat(64));
    expect(falsch.ok).toBe(false);
    if (!falsch.ok) expect(falsch.code).toBe('stand_geaendert');
    expect(await staende()).toEqual([]);

    const richtig = await halteFest(alsA, objektId, 2024, ansicht.fingerabdruck);
    expect(richtig.ok).toBe(true);
  });

  it('gibt einen freigegebenen Stand nur mit seinem eigenen Abdruck weiter', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    expect((await gibFrei(alsA, id, 'geprueft')).ok).toBe(true);
    const ansicht = await ansehen();

    const stand = await standFuerHandlung(alsA, id, ansicht.fingerabdruck);
    if (!stand.ok) throw new Error(`Kein Stand: ${stand.meldung}`);
    expect(stand.abrechnung_id).toBe(id);
    expect(stand.festgehalten).toBeNull();

    const falsch = await standFuerHandlung(alsA, id, '0'.repeat(64));
    expect(falsch.ok).toBe(false);
    if (!falsch.ok) expect(falsch.code).toBe('stand_geaendert');
    await gibFrei(alsA, id, 'ersetzt');
  });

  /* Durchsicht von #509 (2026-09-30): ein freigegebener Stand aendert sich
     nicht mehr, die Daten darunter schon. Die Rechenansicht nennt deshalb den
     Abdruck des gespeicherten Ergebnisses, und mit ihm geht die Handlung am
     Stand weiter -- hier "ersetzt", der Ausweg fuer genau diesen Fall. Mit
     dem Abdruck der frischen Zahlen geht sie nicht, und ueber objekt:jahr
     auch nicht: dort rechnet der Server neu. */
  it('bedient einen freigegebenen Stand nach einer Datenaenderung mit dem Abdruck des gespeicherten', async () => {
    const id = await frischerStand();
    await alleAbhaken(id);
    expect((await gibFrei(alsA, id, 'geprueft')).ok).toBe(true);
    const vorher = await ansehen();

    const beleg = await dienst!.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('lieferant', 'Musterdienst').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
      .eq('code', 'gebaeudereinigung').single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
    const mehr = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId,
      kostenart_id: art.data.id, betrag_cent: 10_000,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'wohnflaeche',
    }).select('id').single();
    if (mehr.error) throw new Error(`Position: ${mehr.error.message}`);

    try {
      const neu = await ansehen();
      expect(neu.fingerabdruck).not.toBe(vorher.fingerabdruck);
      expect(neu.festgehalten).toEqual({
        abrechnung_id: id, status: 'geprueft', gleiches_ergebnis: false, fingerabdruck: vorher.fingerabdruck,
      });

      for (const [kennung, abdruck] of [[id, neu.fingerabdruck], [`${objektId}:2024`, neu.festgehalten!.fingerabdruck]]) {
        const falsch = await standFuerHandlung(alsA, kennung, abdruck);
        expect(falsch.ok).toBe(false);
        if (!falsch.ok) expect(falsch.code).toBe('stand_geaendert');
      }

      const stand = await standFuerHandlung(alsA, id, neu.festgehalten!.fingerabdruck);
      if (!stand.ok) throw new Error(`Kein Stand: ${stand.meldung}`);
      expect(stand).toEqual({ ok: true, abrechnung_id: id, festgehalten: null });
      expect((await gibFrei(alsA, stand.abrechnung_id, 'ersetzt')).ok).toBe(true);
    } finally {
      await dienst!.from('kostenposition').delete().eq('id', mehr.data.id);
    }
  });

  it('laesst Bestand B nicht an einem fremden Objekt festhalten', async () => {
    const ansicht = await ansehen();
    const stand = await standFuerHandlung(alsB, `${objektId}:2024`, ansicht.fingerabdruck);
    expect(stand.ok).toBe(false);
  });
});

// Rein und ohne Datenbank: der Vergleich, auf dem ADR 0205 steht.
describe('gleicherInhalt', () => {
  it('sieht von der Reihenfolge der Schluessel ab, wie jsonb sie umordnet', () => {
    expect(gleicherInhalt({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
  });

  it('nimmt die Reihenfolge einer Liste ernst', () => {
    expect(gleicherInhalt([1, 2], [2, 1])).toBe(false);
  });

  it('findet einen einzigen Cent Unterschied', () => {
    expect(gleicherInhalt({ saldoCent: 100 }, { saldoCent: 101 })).toBe(false);
  });

  it('unterscheidet fehlend, null und einen zusaetzlichen Schluessel', () => {
    expect(gleicherInhalt({ a: null }, {})).toBe(false);
    expect(gleicherInhalt({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(gleicherInhalt(null, {})).toBe(false);
    expect(gleicherInhalt([], {})).toBe(false);
  });
});

describe.runIf(laufen)('Die Trennung haelt auch hier', () => {
  it('sieht Bestand B weder Abrechnung noch Position', async () => {
    const id = await frischerStand();

    const a = await alsB.client.from('abrechnung').select('id').eq('id', id);
    expect(a.data).toEqual([]);
    const p = await alsB.client.from('abrechnung_position').select('id').eq('abrechnung_id', id);
    expect(p.data).toEqual([]);
  });

  it('kann Bestand B keine Abrechnung an ein fremdes Objekt haengen', async () => {
    const { error } = await alsB.client.from('abrechnung').insert({
      benutzer_id: konten.b.id, objekt_id: objektId,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', engine_version: 'x',
    });
    expect(error).not.toBeNull();
  });

  it('kann Bestand A keine Abrechnung unter fremder Kennung anlegen', async () => {
    const { error } = await alsA.client.from('abrechnung').insert({
      benutzer_id: konten.b.id, objekt_id: objektId,
      zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31', engine_version: 'x',
    });
    expect(error).not.toBeNull();
  });
});
