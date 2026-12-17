// Der Einnahmenabgleich am Ende des Laufs, ADR 0095.
//
// Vier Zusagen:
//
//   1. Die Zahl vor dem Haken ist anteilig ueber die Stufen gerechnet. Eine
//      Mieterhoehung zum 1. Juli wirkt ab dem 1. Juli und nicht rueckwirkend.
//   2. Eine fehlende Mietstufe ist **unbekannt** und nicht null. Die Summe ist
//      dann unvollstaendig, und die Zeile sagt es.
//   3. Der Haken haelt den Betrag fest, der beim Abhaken dastand. Aendert sich
//      danach eine Stufe, ist die Bestaetigung daran als ueberholt zu erkennen.
//   4. Die Abrechnung eines anderen ist nicht zu lesen und nicht abzuhaken.
//
// Der Fall ist klein: ein Haus, eine Wohnung, ein Mietverhaeltnis. Die
// Kalenderarithmetik selbst prueft lib/abrechnung/__tests__; hier geht es um
// den Weg vom Datenbankstand bis zur Antwort.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ladeEinnahmen, setzeEinnahmenbestaetigung } from '@/lib/server/einnahmen';
import { halteFest } from '@/lib/server/schnappschuss';
import { vollstaendigGezahltZeilen } from './vollstaendig-gezahlt';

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
  a: { id: '', email: `einn-a-${kennung}@example.invalid`, passwort: `E!${kennung}aaa` },
  b: { id: '', email: `einn-b-${kennung}@example.invalid`, passwort: `E!${kennung}bbb` },
};
let alsA: Angemeldet;
let alsB: Angemeldet;
let objektId = '';
let mvId = '';
let abrechnungId = '';

const JAHR = 2025;
const VON = '2025-01-01';
const BIS = '2025-12-31';
const ERHOEHUNG = '2025-07-01';

// Sechs Monate zu 600,00 und sechs zu 660,00. Volle Monate, also ohne
// Division und ohne Rundung.
const KALTMIETE_JAHR = 6 * 60_000 + 6 * 66_000;
const BETRIEBSKOSTEN_JAHR = 12 * 10_000;
const HEIZKOSTEN_JAHR = 12 * 5_000;
const SOLL_JAHR = KALTMIETE_JAHR + BETRIEBSKOSTEN_JAHR + HEIZKOSTEN_JAHR;

async function melde(seite: 'a' | 'b'): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({
    email: konten[seite].email, password: konten[seite].passwort,
  });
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
    const pf = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Einnahmen ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  alsB = await melde('b');

  // Wirtschaftsjahr ab 1. Januar, damit Jahr und Zeitraum zusammenfallen.
  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: `Einnahmen ${kennung}`, strasse: 'Uebungsweg',
    hausnummer: '11', plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas', abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  const e = await dienst!.from('einheit').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'EG links',
    wohnflaeche_m2: 80,
  }).select('id').single();
  if (e.error) throw new Error(`Einheit: ${e.error.message}`);

  const m = await dienst!.from('mietverhaeltnis').insert({
    benutzer_id: konten.a.id, einheit_id: e.data.id, beginn: VON, ende: null,
  }).select('id').single();
  if (m.error) throw new Error(`Mietverhaeltnis: ${m.error.message}`);
  mvId = m.data.id;

  // Ein Hauptmieter, damit die Zeile einen Namen traegt und keine Kennung.
  const mieter = await dienst!.from('mieter').insert({
    benutzer_id: konten.a.id, vorname: 'Maria', nachname: 'Schulz',
  }).select('id').single();
  if (mieter.error) throw new Error(`Mieter: ${mieter.error.message}`);
  // Die Verknuepfungstabelle traegt keine eigene Benutzerkennung; sie haengt
  // an beiden Seiten und erbt darueber (Migration 0001).
  const verknuepft = await dienst!.from('mietverhaeltnis_mieter').insert({
    mietverhaeltnis_id: mvId, mieter_id: mieter.data.id, rolle: 'hauptmieter',
  });
  if (verknuepft.error) throw new Error(`Mieterzuordnung: ${verknuepft.error.message}`);

  const vz = await dienst!.from('vorauszahlung_zeitraum').insert({
    benutzer_id: konten.a.id, mietverhaeltnis_id: mvId, gueltig_ab: VON,
    betriebskosten_cent: 10_000, heizkosten_cent: 5_000,
  });
  if (vz.error) throw new Error(`Vorauszahlung: ${vz.error.message}`);
  // Die Vorauszahlung gilt als vollstaendig gezahlt (ADR 0303), sonst haelt
  // die Abrechnung an.
  const gezahlt = await dienst!.from('zahlung').insert(vollstaendigGezahltZeilen(konten.a.id, [mvId]));
  if (gezahlt.error) throw new Error(`Zahlung: ${gezahlt.error.message}`);

  const pz = await dienst!.from('personenzahl_zeitraum').insert({
    benutzer_id: konten.a.id, mietverhaeltnis_id: mvId, gueltig_ab: VON,
    personen_hundertstel: 200,
    // Bestaetigt (ADR 0338): sonst haelt die Abrechnung an der Frage nach der Personenzahl.
    bestaetigt_bis: '2099-12-31',
  });
  if (pz.error) throw new Error(`Personenzahl: ${pz.error.message}`);

  // Eine Rechnung, damit sich ein Stand festhalten laesst.
  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, lieferant: 'Uebungsdienst',
    bruttobetrag_cent: 120_000, vom_nutzer_geprueft: true, dokumentart: 'rechnung',
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);

  const art = await dienst!.from('kostenart')
    .select('id').is('benutzer_id', null).eq('code', 'grundsteuer').single();
  if (art.error) throw new Error(`Kostenart: ${art.error.message}`);

  const kp = await dienst!.from('kostenposition').insert({
    benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId,
    kostenart_id: art.data.id, betrag_cent: 120_000,
    leistungszeitraum_von: VON, leistungszeitraum_bis: BIS,
    umlageschluessel: 'wohnflaeche',
  });
  if (kp.error) throw new Error(`Kostenposition: ${kp.error.message}`);

  const fest = await halteFest(alsA, objektId, JAHR);
  if (!fest.ok) throw new Error(`Festhalten: ${'meldung' in fest ? fest.meldung : 'nicht gerechnet'}`);
  abrechnungId = fest.abrechnung_id;
}, 40_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

/** Der Tag davor, fuer das Ende einer Zeitscheibe. */
function tagDavor(t: string): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Die Mietstufen neu setzen. Gibt es keine, ist die Miete unbekannt.
 *
 * Jede Stufe endet am Tag vor der naechsten: Migration 0028 laesst zwei Mieten
 * fuer denselben Tag nicht zu, und zwei offene Stufen ueberlappen sich.
 */
async function setzeMietstufen(stufen: Array<{ ab: string; cent: number }>): Promise<void> {
  await dienst!.from('kaltmiete_zeitraum').delete().eq('mietverhaeltnis_id', mvId);
  if (stufen.length === 0) return;
  const geschrieben = await dienst!.from('kaltmiete_zeitraum').insert(
    stufen.map((s, i) => ({
      benutzer_id: konten.a.id, mietverhaeltnis_id: mvId,
      gueltig_ab: s.ab,
      gueltig_bis: stufen[i + 1] ? tagDavor(stufen[i + 1].ab) : null,
      betrag_cent: s.cent,
    })),
  );
  if (geschrieben.error) throw new Error(`Mietstufen: ${geschrieben.error.message}`);
}

describe.runIf(laufen)('Die Zahl vor dem Haken', () => {
  it('rechnet die Mieterhoehung ab ihrem Stichtag und nicht rueckwirkend', async () => {
    await setzeMietstufen([{ ab: VON, cent: 60_000 }, { ab: ERHOEHUNG, cent: 66_000 }]);

    const e = await ladeEinnahmen(alsA, abrechnungId);
    if (!e.ok) throw new Error(e.meldung);

    expect(e.zeilen).toHaveLength(1);
    const z = e.zeilen[0];
    expect(z.mieteBekannt).toBe(true);
    expect(z.kaltmieteCent).toBe(KALTMIETE_JAHR);
    expect(z.vorauszahlungBetriebskostenCent).toBe(BETRIEBSKOSTEN_JAHR);
    expect(z.vorauszahlungHeizkostenCent).toBe(HEIZKOSTEN_JAHR);
    expect(z.gesamtCent).toBe(SOLL_JAHR);
    expect(z.tage).toBe(365);

    // Der Server rechnet die Summe, nicht die Oberflaeche.
    expect(e.soll_cent).toBe(SOLL_JAHR);
  });

  it('beschriftet die Zeile mit Wohnung und Mieter, nie mit einer Kennung', async () => {
    const e = await ladeEinnahmen(alsA, abrechnungId);
    if (!e.ok) throw new Error(e.meldung);
    expect(e.zeilen[0].bezeichnung).toBe('Maria Schulz · EG links');
    expect(e.zeilen[0].bezeichnung).not.toContain(mvId);
    expect(e.zeilen[0].mietverhaeltnisId).toBe(mvId);
  });

  it('nennt eine fehlende Mietstufe unbekannt und laesst die Miete aus der Summe', async () => {
    await setzeMietstufen([]);

    const e = await ladeEinnahmen(alsA, abrechnungId);
    if (!e.ok) throw new Error(e.meldung);
    const z = e.zeilen[0];

    // Null heisst hier unbekannt. Ohne `mieteBekannt` waere es von "es war
    // nichts zu zahlen" nicht zu unterscheiden — genau die Falle, die ADR 0077
    // beschreibt.
    expect(z.mieteBekannt).toBe(false);
    expect(z.kaltmieteCent).toBe(0);
    expect(z.gesamtCent).toBe(BETRIEBSKOSTEN_JAHR + HEIZKOSTEN_JAHR);
    expect(e.soll_cent).toBe(BETRIEBSKOSTEN_JAHR + HEIZKOSTEN_JAHR);

    await setzeMietstufen([{ ab: VON, cent: 60_000 }, { ab: ERHOEHUNG, cent: 66_000 }]);
  });

  /* Issue #102: bis zum 2026-09-20 nahm ein Mietverhaeltnis ohne hinterlegte
     Vorauszahlung die ganze Ansicht weg — keine Zeile, keine Summe, kein
     Haken, nur ein Satz mit einer Kennung darin. → ADR 0142 */
  /* **Gestaffelt seit dem 2026-09-20.** ADR 0142 Teil vier will
     Teilergebnisse, und der Server rechnet sie auch -- herausgegeben werden
     sie erst, wenn die Oberflaeche `luecken` anzeigt. Bis dahin ist die
     Absage ehrlicher als eine Liste ohne die fehlende Wohnung, eine zu
     niedrige Summe darunter und ein Haken daneben. Was sofort wirkt: die
     Absage nennt die Wohnung und nicht mehr die Kennung -- der eigentliche
     Gegenstand von Issue #102. → ADR 0142, Folgen vom 2026-09-20 */
  it('weist bei einer fehlenden Vorauszahlung ab und nennt dabei die Wohnung', async () => {
    // Eine zweite Wohnung, deren Vorauszahlung absichtlich fehlt.
    const e2 = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'DG rechts',
      wohnflaeche_m2: 60,
    }).select('id').single();
    if (e2.error) throw new Error(`Einheit 2: ${e2.error.message}`);

    const m2 = await dienst!.from('mietverhaeltnis').insert({
      benutzer_id: konten.a.id, einheit_id: e2.data.id, beginn: VON, ende: null,
    }).select('id').single();
    if (m2.error) throw new Error(`Mietverhaeltnis 2: ${m2.error.message}`);

    try {
      const e = await ladeEinnahmen(alsA, abrechnungId);

      // Keine halbe Ansicht: solange eine Wohnung fehlt, gibt es keine Summe.
      expect(e.ok).toBe(false);
      if (e.ok) throw new Error('Haette abweisen muessen.');
      expect(e.code).toBe('nicht_rechenbar');

      // **Der Kern von #102:** die Absage nennt die Wohnung und nirgends die
      // sechsunddreissigstellige Kennung, die auf keinem Bildschirm des
      // Vermieters vorkommt.
      expect(e.meldung).toContain('DG rechts');
      expect(e.meldung).not.toContain(m2.data.id);

      // Und der Haken geht darueber nicht hinweg.
      const versuch = await setzeEinnahmenbestaetigung(alsA, abrechnungId, true);
      expect(versuch.ok).toBe(false);
      if (!versuch.ok) expect(versuch.code).toBe('nicht_rechenbar');
    } finally {
      await dienst!.from('mietverhaeltnis').delete().eq('id', m2.data.id);
      await dienst!.from('einheit').delete().eq('id', e2.data.id);
    }
  });

  it('ohne Luecke bleiben die Luecken leer', async () => {
    const e = await ladeEinnahmen(alsA, abrechnungId);
    if (!e.ok) throw new Error(e.meldung);
    expect(e.luecken).toEqual([]);
  });
});

describe.runIf(laufen)('Der Haken', () => {
  it('haelt den Betrag fest, der beim Abhaken dastand', async () => {
    const gesetzt = await setzeEinnahmenbestaetigung(alsA, abrechnungId, true);
    if (!gesetzt.ok) throw new Error(gesetzt.meldung);

    expect(gesetzt.bestaetigt_am).not.toBeNull();
    expect(gesetzt.bestaetigt_soll_cent).toBe(SOLL_JAHR);
    // Unmittelbar danach ist nichts ueberholt: beide Zahlen sind dieselbe.
    expect(gesetzt.bestaetigt_soll_cent).toBe(gesetzt.soll_cent);

    // Und er ueberlebt den Browser: derselbe Stand kommt beim Lesen zurueck.
    const erneut = await ladeEinnahmen(alsA, abrechnungId);
    if (!erneut.ok) throw new Error(erneut.meldung);
    expect(erneut.bestaetigt_am).toBe(gesetzt.bestaetigt_am);
    expect(erneut.bestaetigt_soll_cent).toBe(SOLL_JAHR);
  });

  it('wird von einer spaeteren Mietstufe ueberholt', async () => {
    await setzeMietstufen([{ ab: VON, cent: 60_000 }, { ab: ERHOEHUNG, cent: 70_000 }]);

    const e = await ladeEinnahmen(alsA, abrechnungId);
    if (!e.ok) throw new Error(e.meldung);

    // Der Haken steht noch, die Zahl daneben nicht mehr. Beide stehen
    // nebeneinander; das Urteil "ueberholt" faellt die Oberflaeche.
    expect(e.bestaetigt_am).not.toBeNull();
    expect(e.bestaetigt_soll_cent).toBe(SOLL_JAHR);
    expect(e.soll_cent).toBe(6 * 60_000 + 6 * 70_000 + BETRIEBSKOSTEN_JAHR + HEIZKOSTEN_JAHR);
    expect(e.soll_cent).not.toBe(e.bestaetigt_soll_cent);

    await setzeMietstufen([{ ab: VON, cent: 60_000 }, { ab: ERHOEHUNG, cent: 66_000 }]);
  });

  it('nimmt beides zusammen zurueck, nie nur die Haelfte', async () => {
    const weg = await setzeEinnahmenbestaetigung(alsA, abrechnungId, false);
    if (!weg.ok) throw new Error(weg.meldung);
    expect(weg.bestaetigt_am).toBeNull();
    expect(weg.bestaetigt_soll_cent).toBeNull();

    // Die Pruefregel aus Migration 0030 verlangt beides oder keines; die Zeile
    // in der Datenbank sagt dasselbe.
    const zeile = await dienst!.from('abrechnung')
      .select('einnahmen_bestaetigt_am, einnahmen_bestaetigt_soll_cent')
      .eq('id', abrechnungId).single();
    if (zeile.error) throw new Error(zeile.error.message);
    expect(zeile.data.einnahmen_bestaetigt_am).toBeNull();
    expect(zeile.data.einnahmen_bestaetigt_soll_cent).toBeNull();
  });

  it('weist eine Abrechnung ab, die es nicht gibt', async () => {
    const versuch = await ladeEinnahmen(alsA, '00000000-0000-4000-8000-000000000000');
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.code).toBe('abrechnung_nicht_gefunden');
  });
});

/**
 * ADR 0231: das Oeffnen haelt keinen Stand mehr fest. Gelesen wird deshalb
 * auch ueber `objekt:jahr`, und ohne gespeicherten Stand ist nichts
 * bestaetigt, statt dass die Seite `abrechnung_nicht_gefunden` bekommt.
 */
describe.runIf(laufen)('Lesen ueber Objekt und Jahr', () => {
  it('findet den gespeicherten Stand des Zeitraums', async () => {
    await setzeMietstufen([{ ab: VON, cent: 60_000 }]);
    const ueberStand = await ladeEinnahmen(alsA, abrechnungId);
    const ueberJahr = await ladeEinnahmen(alsA, `${objektId}:${JAHR}`);
    if (!ueberStand.ok || !ueberJahr.ok) throw new Error('Nicht gelesen');
    expect(ueberJahr).toEqual(ueberStand);
    expect(ueberJahr.abrechnung_id).toBe(abrechnungId);
  });

  it('sagt ohne gespeicherten Stand: nicht bestaetigt', async () => {
    // Fuer 2026 hat niemand etwas festgehalten.
    const e = await ladeEinnahmen(alsA, `${objektId}:${JAHR + 1}`);
    if (!e.ok) throw new Error(e.meldung);
    expect(e.abrechnung_id).toBeNull();
    expect(e.bestaetigt_am).toBeNull();
    expect(e.bestaetigt_soll_cent).toBeNull();
    expect(e.zeilen).toHaveLength(1);
    // Und es entsteht dabei keiner.
    const staende = await dienst!.from('abrechnung').select('id')
      .eq('objekt_id', objektId).eq('zeitraum_von', `${JAHR + 1}-01-01`);
    expect(staende.data).toEqual([]);
  });

  it('laesst ohne gespeicherten Stand nichts abhaken', async () => {
    const versuch = await setzeEinnahmenbestaetigung(alsA, `${objektId}:${JAHR + 1}`, true);
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.code).toBe('abrechnung_nicht_gefunden');
  });

  it('laesst B das Objekt von A auch so nicht lesen', async () => {
    const versuch = await ladeEinnahmen(alsB, `${objektId}:${JAHR}`);
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.code).toBe('objekt_nicht_gefunden');
  });
});

describe.runIf(laufen)('Mandantentrennung', () => {
  it('laesst B die Abrechnung von A nicht lesen', async () => {
    const versuch = await ladeEinnahmen(alsB, abrechnungId);
    expect(versuch.ok).toBe(false);
    // Nicht vorhanden und nicht sichtbar sind dieselbe Auskunft. Alles andere
    // verriete, dass es die Zeile gibt (ADR 0010).
    if (!versuch.ok) expect(versuch.code).toBe('abrechnung_nicht_gefunden');
  });

  it('laesst B die Einnahmen von A nicht abhaken', async () => {
    const versuch = await setzeEinnahmenbestaetigung(alsB, abrechnungId, true);
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.code).toBe('abrechnung_nicht_gefunden');

    // Gegenprobe: nach dem Versuch steht in der Zeile weiterhin nichts.
    const zeile = await dienst!.from('abrechnung')
      .select('einnahmen_bestaetigt_am').eq('id', abrechnungId).single();
    if (zeile.error) throw new Error(zeile.error.message);
    expect(zeile.data.einnahmen_bestaetigt_am).toBeNull();
  });
});
