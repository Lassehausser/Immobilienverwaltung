// Den Entwurf des Dokuments an einen Mieter erzeugen und ablegen, gegen die
// Datenbank. ADR 0246, Migration 0072.
//
// Laeuft nur gegen die Uebungsdatenbank (ISOLATIONSTEST=ja), wie die anderen
// Datenbanktests; hier ohne `.env` uebersprungen, in der CI ausgefuehrt.
//
// Der Stand wird aus echten Daten festgehalten (`halteFest`): ein Beleg mit
// einer Kostenzeile, Vorauszahlung und Personenzahl. `erzeugeEntwurf` liest
// den Stand und rechnet nicht neu; die Freigabe rechnet seit Issue #701 nach,
// und ein von Hand gesetzter Stand truege dann nicht, was herauskommt.
//
// Namen und Anschriften erfunden (ADR 0018), die IBAN ist das
// Lehrbuchbeispiel.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { AUSGANG, erzeugeEntwurf, freigabePfad, gibFassungFrei, ladeFassungsdatei, listeFassungen, traegeVersandEin } from '@/lib/server/ausgang';
import { setzeAnschriftNachAuszug, setzeNachAuszugAnWohnungsanschrift } from '@/lib/server/mieter';
import { speichereProfil } from '@/lib/server/profil';
import { setzeProfilZahlungskonto } from '@/lib/server/zahlungskonto';
import { halteFest } from '@/lib/server/schnappschuss';
// Der Kalendertag, wie der Server ihn nimmt: nach deutscher Zeit. Das
// UTC-Datum aus `toISOString()` ist zwischen Mitternacht und 1 Uhr (Sommer:
// 2 Uhr) noch der Vortag; so lief der Fall unten am 2026-10-28 um 23:33 UTC rot.
import { heute as tagDesServers } from '@/lib/server/heute';
import { vollstaendigGezahltZeilen } from './vollstaendig-gezahlt';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konto = { id: '', email: `ausgang-${kennung}@example.invalid`, passwort: `P!${kennung}xyz` };
let alsA: { client: SupabaseClient; benutzerId: string; email: string; token: string };
let abrechnungId = '';
let mietverhaeltnisId = '';
let kostenpositionId = '';
let objektId = '';
let mieterId = '';

const ZEITRAUM = { von: '2025-01-01', bis: '2025-12-31' };

beforeAll(async () => {
  if (!laufen) return;
  // Eingeladen (ADR 0396): ohne die Kennzeichnung legt das Konto sein Profil nicht an.
  const angelegt = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true, app_metadata: { eingeladen: true },
  });
  if (angelegt.error) throw new Error(`Nutzer: ${angelegt.error.message}`);
  konto.id = angelegt.data.user.id;
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  alsA = { client, benutzerId: konto.id, email: konto.email, token: an.data.session?.access_token ?? '' };

  const profil = await speichereProfil(alsA, {
    vorname: 'Erfundene', nachname: 'Vermieterin', telefon: null, email_weitere: null,
    rechtsform: 'gesellschaft', gesellschaft: { name: 'Muster GbR', form: 'gbr', registernummer: null },
    rechnungsadresse: { strasse: 'Uebungsweg', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt' },
  });
  if (!profil.ok) throw new Error(`Profil: ${profil.meldung}`);

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: konto.id, bezeichnung: 'Probestraße 12', strasse: 'Probestraße', hausnummer: '12',
    plz: '34117', ort: 'Uebungsstadt', heizungsart: 'zentral_gas', abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  objektId = objekt.data.id;
  const einheit = await dienst!.from('einheit').insert({
    benutzer_id: konto.id, objekt_id: objekt.data.id, bezeichnung: 'EG links', wohnflaeche_m2: 120,
  }).select('id').single();
  if (einheit.error) throw new Error(`Einheit: ${einheit.error.message}`);
  const mv = await dienst!.from('mietverhaeltnis').insert({
    benutzer_id: konto.id, einheit_id: einheit.data.id, beginn: '2024-01-01',
  }).select('id').single();
  if (mv.error) throw new Error(`Mietverhaeltnis: ${mv.error.message}`);
  mietverhaeltnisId = mv.data.id;
  const mieter = await dienst!.from('mieter').insert({
    benutzer_id: konto.id, vorname: 'Anna', nachname: 'Beispiel',
  }).select('id').single();
  if (mieter.error) throw new Error(`Mieter: ${mieter.error.message}`);
  mieterId = mieter.data.id;
  const zuordnung = await dienst!.from('mietverhaeltnis_mieter').insert({
    mietverhaeltnis_id: mietverhaeltnisId, mieter_id: mieter.data.id, rolle: 'hauptmieter',
  });
  if (zuordnung.error) throw new Error(`Zuordnung: ${zuordnung.error.message}`);

  // Was der Rechenkern braucht, damit er rechnet; dasselbe Geruest wie in
  // tests/schnappschuss.test.ts, ein Jahr spaeter.
  const v = await dienst!.from('vorauszahlung_zeitraum').insert({
    benutzer_id: konto.id, mietverhaeltnis_id: mietverhaeltnisId,
    gueltig_ab: '2024-01-01', betriebskosten_cent: 2_000, heizkosten_cent: 0,
  });
  if (v.error) throw new Error(`Vorauszahlung: ${v.error.message}`);
  const pz = await dienst!.from('personenzahl_zeitraum').insert({
    benutzer_id: konto.id, mietverhaeltnis_id: mietverhaeltnisId,
    gueltig_ab: '2024-01-01', personen_hundertstel: 100,
    // Bestaetigt (ADR 0338): sonst haelt die Abrechnung an der Frage nach der Personenzahl.
    bestaetigt_bis: '2099-12-31',
  });
  if (pz.error) throw new Error(`Personenzahl: ${pz.error.message}`);
  // Seit ADR 0303 haelt die Abrechnung ohne Angabe zur geleisteten
  // Vorauszahlung an: "vollstaendig gezahlt", wie in tests/schnappschuss.test.ts.
  const gezahlt = await dienst!.from('zahlung').insert(vollstaendigGezahltZeilen(konto.id, [mietverhaeltnisId]));
  if (gezahlt.error) throw new Error(`Zahlung: ${gezahlt.error.message}`);
  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: konto.id, objekt_id: objekt.data.id, lieferant: 'Musterdienst',
    rechnungsdatum: '2025-06-01', bruttobetrag_cent: 120_000, vom_nutzer_geprueft: true,
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
  const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
    .eq('code', 'gebaeudereinigung').single();
  if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
  const kp = await dienst!.from('kostenposition').insert({
    benutzer_id: konto.id, beleg_id: beleg.data.id, objekt_id: objekt.data.id,
    kostenart_id: art.data.id, betrag_cent: 120_000,
    leistungszeitraum_von: ZEITRAUM.von, leistungszeitraum_bis: ZEITRAUM.bis,
    umlageschluessel: 'wohnflaeche',
  }).select('id').single();
  if (kp.error) throw new Error(`Kostenposition: ${kp.error.message}`);
  kostenpositionId = kp.data.id;

  // Der Stand samt der Position, an der der Haken des Abschlusses haengt
  // (ADR 0066); die Freigabe der Fassung setzt ihn mit.
  const fest = await halteFest(alsA, objekt.data.id, 2025);
  if (!fest.ok) throw new Error(`Nicht festgehalten: ${fest.meldung}`);
  abrechnungId = fest.abrechnung_id;
}, 60_000);

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) {
    const liste = await dienst!.storage.from(AUSGANG).list(`${konto.id}/abrechnung/${ZEITRAUM.von}/${mietverhaeltnisId}`);
    const pfade = (liste.data ?? []).map((d) => `${konto.id}/abrechnung/${ZEITRAUM.von}/${mietverhaeltnisId}/${d.name}`);
    if (pfade.length) await dienst!.storage.from(AUSGANG).remove(pfade);
    await dienst!.auth.admin.deleteUser(konto.id);
  }
});

describe.runIf(laufen)('Den Entwurf erzeugen', () => {
  it('verweigert ohne Zahlungskonto und nennt den Mangel', async () => {
    const ergebnis = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(ergebnis).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect((ergebnis as { maengel: string[] }).maengel.join(' ')).toContain('kein Bankkonto hinterlegt');
    // Dieselben Maengel mit Kennung (ADR 0316, Punkt 1).
    expect((ergebnis as { maengel_mit_art: unknown[] }).maengel_mit_art)
      .toEqual([{ art: 'kein_zahlungskonto', objekt: objektId, satz: (ergebnis as { maengel: string[] }).maengel[0] }]);
  });

  it('erzeugt mit Zahlungskonto einen Entwurf ohne Nummer und legt die Datei ab', async () => {
    const konto = await setzeProfilZahlungskonto(alsA, { iban: 'DE89 3704 0044 0532 0130 00', kontoinhaber: null });
    expect(konto.ok).toBe(true);

    const ergebnis = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.fassung).toMatchObject({ zustand: 'entwurf', fassung: null, mietverhaeltnis_id: mietverhaeltnisId });
    expect(ergebnis.fassung.pruefsumme).toMatch(/^[0-9a-f]{64}$/);

    const datei = await ladeFassungsdatei(alsA, ergebnis.fassung.id);
    expect(datei.ok).toBe(true);
    if (!datei.ok) return;
    const roh = Buffer.from(datei.bytes).toString('latin1');
    expect(roh.startsWith('%PDF-1.7')).toBe(true);
    expect(datei.dateiname).toBe('Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung 2025 - Entwurf.pdf');
    expect(datei.disposition).toContain("filename*=UTF-8''Probestra%C3%9Fe%2012");

    // Gezeigt wird die Vorschau, daneben liegt die Fassung ohne Vermerk (ADR 0431).
    const zeile = await alsA.client.from('ausgangsfassung').select('datei_pfad').eq('id', ergebnis.fassung.id).single();
    const daneben = await alsA.client.storage.from(AUSGANG).exists(freigabePfad(String(zeile.data!.datei_pfad)));
    expect(daneben.data).toBe(true);
    expect(createHash('sha256').update(Buffer.from(datei.bytes)).digest('hex')).toBe(ergebnis.fassung.pruefsumme);
  }, 30_000);

  it('ersetzt den Entwurf beim naechsten Erzeugen und raeumt die alte Datei weg', async () => {
    const vorher = await alsA.client.from('ausgangsfassung').select('id, datei_pfad');
    expect(vorher.data).toHaveLength(1);

    const ergebnis = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;

    const nachher = await alsA.client.from('ausgangsfassung').select('id, datei_pfad');
    expect(nachher.data).toHaveLength(1);
    expect(nachher.data![0].id).toBe(vorher.data![0].id);
    expect(nachher.data![0].datei_pfad).not.toBe(vorher.data![0].datei_pfad);

    const alt = await alsA.client.storage.from(AUSGANG).download(String(vorher.data![0].datei_pfad));
    expect(alt.data).toBeNull();
    const altDaneben = await alsA.client.storage.from(AUSGANG).exists(freigabePfad(String(vorher.data![0].datei_pfad)));
    expect(altDaneben.data).toBe(false);
  }, 30_000);

  it('nennt ein Mietverhaeltnis, das in der Abrechnung nicht vorkommt', async () => {
    const ergebnis = await erzeugeEntwurf(alsA, abrechnungId, '00000000-0000-0000-0000-000000000000');
    expect(ergebnis).toMatchObject({ ok: false, code: 'position_nicht_gefunden' });
  });
});

describe.runIf(laufen)('Freigeben, versenden, korrigieren', () => {
  let ersteId = '';

  it('gibt nur die Datei frei, die der Vermieter gesehen hat', async () => {
    const liste = await listeFassungen(alsA, abrechnungId);
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    const entwurf = liste.reihen[0].entwurf!;
    ersteId = entwurf.id;

    const falsch = await gibFassungFrei(alsA, entwurf.id, 'f'.repeat(64));
    expect(falsch).toMatchObject({ ok: false, code: 'stand_geaendert' });

    // Nach dem Erzeugen eine Kostenzeile geaendert, ohne festzuhalten: der
    // Entwurf steht noch da, traegt aber nicht mehr, was herauskommt. Das
    // alte Dokument geht nicht frei, und der Haken bleibt offen (#701).
    await dienst!.from('kostenposition').update({ betrag_cent: 130_000 }).eq('id', kostenpositionId);
    const veraltet = await gibFassungFrei(alsA, entwurf.id, entwurf.pruefsumme);
    expect(veraltet).toMatchObject({ ok: false, code: 'stand_geaendert' });
    const offen = await alsA.client.from('abrechnung_position').select('freigegeben_am').eq('abrechnung_id', abrechnungId);
    expect(offen.data![0].freigegeben_am).toBeNull();
    await dienst!.from('kostenposition').update({ betrag_cent: 120_000 }).eq('id', kostenpositionId);

    const vorschau = await alsA.client.from('ausgangsfassung').select('datei_pfad').eq('id', entwurf.id).single();
    const frei = await gibFassungFrei(alsA, entwurf.id, entwurf.pruefsumme);
    expect(frei).toMatchObject({ ok: true, abgeloest: null, fassung: { zustand: 'geprueft', fassung: 1 } });

    // Freigegeben ist die Fassung ohne Vermerk aus demselben Schritt, die
    // Vorschau ist fort (ADR 0431). Die Pruefsumme ist die der neuen Datei.
    const nachher = await alsA.client.from('ausgangsfassung').select('datei_pfad, pruefsumme').eq('id', entwurf.id).single();
    expect(nachher.data!.datei_pfad).toBe(freigabePfad(String(vorschau.data!.datei_pfad)));
    expect(nachher.data!.pruefsumme).not.toBe(entwurf.pruefsumme);
    const geladen = await ladeFassungsdatei(alsA, entwurf.id);
    if (!geladen.ok) throw new Error('Fassung laden');
    expect(createHash('sha256').update(Buffer.from(geladen.bytes)).digest('hex')).toBe(nachher.data!.pruefsumme);
    const fort = await alsA.client.storage.from(AUSGANG).exists(String(vorschau.data!.datei_pfad));
    expect(fort.data).toBe(false);

    // Der Haken an der Position ist mitgesetzt (ADR 0066).
    const pos = await alsA.client.from('abrechnung_position').select('freigegeben_am').eq('abrechnung_id', abrechnungId);
    expect(pos.data![0].freigegeben_am).not.toBeNull();

    const nochmal = await gibFassungFrei(alsA, entwurf.id, entwurf.pruefsumme);
    expect(nochmal).toMatchObject({ ok: false, code: 'bereits_freigegeben' });
  }, 30_000);

  // Der Weg ist freiwillig, das Datum Pflicht (ADR 0494, Migration 0159).
  it('traegt den Versand ein, auch ohne Weg, nicht in der Zukunft und nur einmal', async () => {
    const zukunft = await traegeVersandEin(alsA, ersteId, { versendet_am: '2999-01-01', versandweg: 'post' });
    expect(zukunft.ok).toBe(false);
    const heute = tagDesServers();
    const ohneTag = await traegeVersandEin(alsA, ersteId, { versandweg: 'post' });
    expect(ohneTag).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'versendet_am' });
    const unbekannt = await traegeVersandEin(alsA, ersteId, { versendet_am: heute, versandweg: 'whatsapp' });
    expect(unbekannt).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'versandweg' });
    const ok = await traegeVersandEin(alsA, ersteId, { versendet_am: heute, versandweg: null });
    expect(ok).toMatchObject({ ok: true, fassung: { zustand: 'versendet', versendet_am: heute, versandweg: null } });
    const zweimal = await traegeVersandEin(alsA, ersteId, { versendet_am: heute, versandweg: 'email' });
    expect(zweimal).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
  });

  it('eine Korrektur nennt die versendete Fassung und loest sie ab', async () => {
    const neu = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(neu.ok).toBe(true);
    if (!neu.ok) return;
    expect(neu.offen_ob_versendet).toBeNull();
    const inhalt = await alsA.client.from('ausgangsfassung').select('inhalt').eq('id', neu.fassung.id).single();
    expect((inhalt.data!.inhalt as { ersetzt: string | null }).ersetzt).toBe(tagDesServers());

    const frei = await gibFassungFrei(alsA, neu.fassung.id, neu.fassung.pruefsumme);
    expect(frei).toMatchObject({ ok: true, abgeloest: ersteId, fassung: { fassung: 2 } });

    const liste = await listeFassungen(alsA, abrechnungId);
    if (!liste.ok) throw new Error('Liste');
    expect(liste.reihen[0].entwurf).toBeNull();
    expect(liste.reihen[0].fassungen.map((f) => [f.fassung, f.zustand])).toEqual([[2, 'geprueft'], [1, 'ersetzt']]);

    // Eine abgeloeste Fassung wird nicht mehr verschickt.
    const alt = await traegeVersandEin(alsA, ersteId, { versendet_am: tagDesServers(), versandweg: 'post' });
    expect(alt).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });

    // Mit Weg stehen Datum und Weg beide da.
    const mitWeg = await traegeVersandEin(alsA, neu.fassung.id, { versendet_am: tagDesServers(), versandweg: 'post' });
    expect(mitWeg).toMatchObject({ ok: true, fassung: { zustand: 'versendet', versandweg: 'post' } });
  }, 30_000);

  it('verlangt nach erklaertem Auszug die Anschrift danach und nimmt sie dann', async () => {
    await dienst!.from('mietverhaeltnis').update({ ende: '2025-06-30' }).eq('id', mietverhaeltnisId);
    const ohne = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(ohne).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect((ohne as { maengel: string[] }).maengel.join(' ')).toContain('ausgezogen');

    const gesetzt = await setzeAnschriftNachAuszug(alsA, mietverhaeltnisId, 'Gartenweg 3\n79100 Freiburg');
    expect(gesetzt).toEqual({ ok: true, anschrift: 'Gartenweg 3\n79100 Freiburg', an_wohnungsanschrift: false, ohne_ende: false });
    const mit = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(mit.ok).toBe(true);
    if (!mit.ok) return;
    const inhalt = await alsA.client.from('ausgangsfassung').select('inhalt').eq('id', mit.fassung.id).single();
    expect((inhalt.data!.inhalt as { empfaenger: { anschrift: string[] } }).empfaenger.anschrift)
      .toEqual(['Gartenweg 3', '79100 Freiburg']);
  }, 30_000);

  it('nimmt den Ausweg: nach dem Auszug an die bisherige Anschrift der Wohnung (ADR 0316)', async () => {
    const offen = await setzeAnschriftNachAuszug(alsA, mietverhaeltnisId, null);
    expect(offen).toEqual({ ok: true, anschrift: null, an_wohnungsanschrift: false, ohne_ende: false });
    const ohne = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect((ohne as { maengel_mit_art: unknown[] }).maengel_mit_art).toEqual([{
      art: 'anschrift_nach_auszug', mietverhaeltnis: mietverhaeltnisId, mieter: [mieterId], ende: '2025-06-30',
      satz: (ohne as { maengel: string[] }).maengel[0],
    }]);

    const gewaehlt = await setzeNachAuszugAnWohnungsanschrift(alsA, mietverhaeltnisId, true);
    expect(gewaehlt).toEqual({ ok: true, anschrift: null, an_wohnungsanschrift: true, ohne_ende: false });
    const mit = await erzeugeEntwurf(alsA, abrechnungId, mietverhaeltnisId);
    expect(mit.ok).toBe(true);
    if (!mit.ok) return;
    const inhalt = await alsA.client.from('ausgangsfassung').select('inhalt').eq('id', mit.fassung.id).single();
    expect((inhalt.data!.inhalt as { empfaenger: { anschrift: string[] } }).empfaenger.anschrift)
      .toEqual(['Probestraße 12', '34117 Uebungsstadt']);
  }, 30_000);
});

// ADR 0494: was vor dem ersten Lesen abgewiesen wird, laeuft auch ohne Datenbank.
describe('Der Versand braucht ein echtes Datum, der Weg ist freiwillig', () => {
  const ohneDatenbank = { client: {}, benutzerId: 'x', email: '', token: '' } as unknown as Parameters<typeof traegeVersandEin>[0];

  it('weist einen Tag ab, den es nicht gibt, statt ihn zu verschieben', async () => {
    const r = await traegeVersandEin(ohneDatenbank, 'f', { versendet_am: '2026-02-31', versandweg: null });
    expect(r).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'versendet_am' });
  });

  it('weist einen fehlenden Tag und einen unbekannten Weg ab', async () => {
    expect(await traegeVersandEin(ohneDatenbank, 'f', { versandweg: 'post' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'versendet_am' });
    expect(await traegeVersandEin(ohneDatenbank, 'f', { versendet_am: '2026-01-05', versandweg: '' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'versandweg' });
  });
});
