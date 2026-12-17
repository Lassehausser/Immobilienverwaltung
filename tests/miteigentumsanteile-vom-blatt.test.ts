// Die Miteigentumsanteile aus der alten Betriebskostenabrechnung. ADR 0300,
// Issue #735.
//
// Am 2026-10-05 wurde aus "Gesamteinheiten 1.000,00 MEA" ein Haus mit einer
// Einheit und aus "Ihre Miteigentumsanteile 207,00" eine Wohnung mit 207 m2.
// Der erste Teil haelt die reinen Schritte fest: Zahl lesen, Blatt pruefen,
// Vorschlag bilden, Eingabe pruefen. Der zweite laeuft gegen eine Datenbank,
// von der Uebernahme bis zum Objektformular, weil ein Spaltenname nirgends
// sonst auffaellt (siehe tests/eigene-abrechnung.test.ts, Kopf).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  festkommaAus, pruefeEigeneAbrechnung, type RohEigeneAbrechnung,
} from '../lib/beleg/pruefung.ts';
import { anteilsvorschlaege, mitWohnungDesBlattes, type GeleseneAnteile } from '../lib/anteilsvorschlag.ts';
import {
  abrechnungBerichtigt, abrechnungsmaengel, eingabeOhneKarte, uebernimmAbrechnung,
} from '../lib/server/eigene-abrechnung.ts';
import { ladeObjektbaeume } from '../lib/server/stammdaten.ts';
import type { AbrechnungUebernahmeeingabe, GespeicherteAbrechnung } from '../lib/vertrag.ts';

/* Das Blatt vom 2026-10-05, so weit es hier zaehlt: acht von zwoelf
   Kostenarten nach Miteigentumsanteilen, eine Zeile reicht. */
function blatt(ueber: Partial<RohEigeneAbrechnung> = {}): RohEigeneAbrechnung {
  return {
    dokumentart: 'eigene_abrechnung',
    anmerkung: null,
    absender: 'Hausverwaltung Beispiel GbR',
    objekt_strasse: 'Teststraße', objekt_hausnummer: '12', objekt_plz: '12345', objekt_ort: 'Teststadt',
    einheit_bezeichnung: 'DG rechts',
    abrechnungszeitraum_von: '2024-01-01',
    abrechnungszeitraum_bis: '2024-12-31',
    erstellt_am: '2025-06-30',
    gesamtflaeche: null,
    gesamt_personen: null,
    einheiten_gesamt: null,
    bezugsgroesse_einheit: null,
    miteigentumsanteile_gesamt: '1.000,00',
    miteigentumsanteil_einheit: '207,00',
    miteigentumsanteile_fundstelle: 'Ihre Miteigentumsanteile 207,00',
    vorauszahlung: null,
    saldo: null,
    kostenarten: [{
      kostenart_text: 'Grundsteuer',
      gesamtbetrag: '2.400,00',
      schluessel_text: 'MEA',
      grundanteil_prozent: null,
      bezugsgroesse_gesamt: 'Gesamteinheiten 1.000,00 MEA',
      bezugsgroesse_einheit: '207,00 MEA',
      betrag_einheit: '496,80',
      fundstelle: 'Grundsteuer 2.400,00 Gesamteinheiten 1.000,00 MEA 207,00 496,80',
    }],
    co2_menge_kg: null,
    co2_kostenanteil_vermieter: null,
    co2_kostenanteil_mieter: null,
    ...ueber,
  };
}

describe('Eine Zahl in deutscher Schreibweise', () => {
  it('liest den Tausenderpunkt als Tausenderpunkt', () => {
    expect(festkommaAus('1.000,00', 0)).toBe(1000);
    expect(festkommaAus('1.000', 0)).toBe(1000);
    expect(festkommaAus('Gesamteinheiten 1.000,00 MEA', 0)).toBe(1000);
  });

  it('liest kleine Zahlen wie bisher', () => {
    expect(festkommaAus('6', 0)).toBe(6);
    expect(festkommaAus('6 Einheiten', 0)).toBe(6);
  });

  it('gibt fuer eine Anzahl mit echten Nachkommastellen nichts', () => {
    expect(festkommaAus('6,5', 0)).toBeNull();
  });

  it('liest Anteile auf vier Stellen genau', () => {
    expect(festkommaAus('207,00', 4)).toBe(2_070_000);
    expect(festkommaAus('207,5', 4)).toBe(2_075_000);
    expect(festkommaAus('207.5', 4)).toBe(2_075_000);
    expect(festkommaAus('12,34567', 4)).toBeNull();
    expect(festkommaAus('1.000,00', 4)).toBe(10_000_000);
  });

  it('haelt Randfaelle aus der Durchsicht', () => {
    expect(festkommaAus('0.500', 4)).toBe(5_000);
    expect(festkommaAus('Whg 3 2 Zimmer', 0)).toBe(3);
    expect(festkommaAus('1.000.', 0)).toBe(1000);
    expect(festkommaAus('1,000.50', 2)).toBeNull();
  });

  it('gibt fuer Leeres und Unlesbares nichts', () => {
    expect(festkommaAus(null, 0)).toBeNull();
    expect(festkommaAus('', 0)).toBeNull();
    expect(festkommaAus('keine', 0)).toBeNull();
    expect(festkommaAus('1.00.0', 0)).toBeNull();
  });
});

describe('Das Blatt vom 2026-10-05', () => {
  it('liest die Anteile in eigene Felder', () => {
    const g = pruefeEigeneAbrechnung(blatt());
    expect(g.miteigentumsanteileGesamtZehntausendstel).toBe(10_000_000);
    expect(g.miteigentumsanteilEinheitZehntausendstel).toBe(2_070_000);
    expect(g.einheitenGesamt).toBeNull();
    expect(g.bezugsgroesseEinheitHundertstel).toBeNull();
  });

  it('nimmt dieselbe Zahl aus Einheiten und Flaeche, wenn sie auch als Anteil gelesen ist', () => {
    const g = pruefeEigeneAbrechnung(blatt({ einheiten_gesamt: '1.000,00', bezugsgroesse_einheit: '207,00' }));
    expect(g.einheitenGesamt).toBeNull();
    expect(g.bezugsgroesseEinheitHundertstel).toBeNull();
    expect(g.miteigentumsanteileGesamtZehntausendstel).toBe(10_000_000);
  });

  it('laesst die Flaeche stehen, wenn die Anteile die Flaeche sind und das Blatt eine Gesamtflaeche nennt', () => {
    const g = pruefeEigeneAbrechnung(blatt({
      gesamtflaeche: '340,50', bezugsgroesse_einheit: '72,50',
      miteigentumsanteile_gesamt: '340,50', miteigentumsanteil_einheit: '72,50',
    }));
    expect(g.bezugsgroesseEinheitHundertstel).toBe(7_250);
    expect(g.miteigentumsanteilEinheitZehntausendstel).toBe(725_000);
  });

  it('fuehrt keinen Anteil, den die Spalte nicht fasst', () => {
    expect(pruefeEigeneAbrechnung(blatt({ miteigentumsanteile_gesamt: '999.999.999,00' }))
      .miteigentumsanteileGesamtZehntausendstel).toBeNull();
  });

  it('laesst eine andere Zahl bei Einheiten und Flaeche stehen', () => {
    const g = pruefeEigeneAbrechnung(blatt({ einheiten_gesamt: '6', bezugsgroesse_einheit: '72,50' }));
    expect(g.einheitenGesamt).toBe(6);
    expect(g.bezugsgroesseEinheitHundertstel).toBe(7_250);
  });

  it('liest bei einer aelteren Lesung ohne die Felder "1.000,00" als tausend Einheiten, nicht als eine', () => {
    const alt = blatt({ einheiten_gesamt: '1.000,00' });
    delete alt.miteigentumsanteile_gesamt;
    delete alt.miteigentumsanteil_einheit;
    delete alt.miteigentumsanteile_fundstelle;
    const g = pruefeEigeneAbrechnung(alt);
    expect(g.einheitenGesamt).toBe(1000);
    expect(g.miteigentumsanteileGesamtZehntausendstel).toBeNull();
  });

  it('meldet einen Anteil der Wohnung ueber dem des Hauses, leicht', () => {
    const g = pruefeEigeneAbrechnung(blatt({ miteigentumsanteil_einheit: '2.070,00' }));
    const befund = g.befunde.find((b) => b.feld === 'miteigentumsanteil_einheit');
    expect(befund?.gewicht).toBe('leicht');
  });

  it('meldet nichts, wenn der Anteil passt', () => {
    const g = pruefeEigeneAbrechnung(blatt());
    expect(g.befunde.find((b) => b.feld === 'miteigentumsanteil_einheit')).toBeUndefined();
  });
});

describe('Der Vorschlag an Haus und Wohnung', () => {
  const zeile = (ueber: Partial<GeleseneAnteile>): GeleseneAnteile => ({
    objekt_id: 'haus', einheit_id: 'dg', beleg_id: 'b1', zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31',
    miteigentumsanteile_gesamt: '1000.0000', miteigentumsanteil_einheit: '207.0000', ...ueber,
  });

  it('nimmt die juengste Abrechnung, die einen Anteil nennt', () => {
    const { jeObjekt, jeEinheit } = anteilsvorschlaege([
      zeile({ beleg_id: 'b1' }),
      zeile({ beleg_id: 'b2', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', miteigentumsanteil_einheit: '208.5' }),
      zeile({ beleg_id: 'b3', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', miteigentumsanteil_einheit: null, miteigentumsanteile_gesamt: null }),
    ]);
    expect(jeEinheit.get('dg')).toEqual({ anteil: 208.5, beleg_id: 'b2', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31' });
    expect(jeObjekt.get('haus')?.beleg_id).toBe('b2');
  });

  it('macht ohne Wohnung keinen Vorschlag fuer eine Wohnung, wohl aber fuers Haus', () => {
    const { jeObjekt, jeEinheit } = anteilsvorschlaege([zeile({ einheit_id: null })]);
    expect(jeEinheit.size).toBe(0);
    expect(jeObjekt.get('haus')?.anteil).toBe(1000);
  });

  it('findet die Wohnung einer ohne Blick uebernommenen Abrechnung aus der Lage des Blattes (#784)', () => {
    const einheiten = [
      { id: 'dg', objekt_id: 'haus', bezeichnung: 'DG rechts', wird_vermietet: true, etage: null },
      { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG links', wird_vermietet: true, etage: null },
      { id: 'fremd', objekt_id: 'anderes', bezeichnung: 'DG rechts', wird_vermietet: true, etage: null },
    ];
    const ohne = zeile({ einheit_id: null });
    const [mit] = mitWohnungDesBlattes([ohne], einheiten, new Map([['b1', 'DG rechts']]));
    expect(mit.einheit_id).toBe('dg');
    expect(anteilsvorschlaege([mit]).jeEinheit.get('dg')?.anteil).toBe(207);
    // Zwei vermietete und keine Lage: keine Wohnung, also kein Vorschlag fuer sie.
    expect(mitWohnungDesBlattes([ohne], einheiten, new Map())[0].einheit_id).toBeNull();
    // Eine gewaehlte Wohnung bleibt, auch wenn die Lage eine andere nennt.
    expect(mitWohnungDesBlattes([zeile({})], einheiten, new Map([['b1', 'EG links']]))[0].einheit_id).toBe('dg');
  });

  it('nimmt null und Unsinn nicht als Anteil', () => {
    const { jeObjekt, jeEinheit } = anteilsvorschlaege([
      zeile({ miteigentumsanteile_gesamt: 0, miteigentumsanteil_einheit: 'abc' }),
    ]);
    expect(jeObjekt.size).toBe(0);
    expect(jeEinheit.size).toBe(0);
  });
});

describe('Die Eingabe bei der Uebernahme', () => {
  const eingang = (ueber: Partial<AbrechnungUebernahmeeingabe> = {}): AbrechnungUebernahmeeingabe => ({
    angesehen: true, objekt_id: 'haus', einheit_id: null, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    positionen: [{
      kostenart_text: 'Grundsteuer', kostenart_code: 'grundsteuer', schluessel_text: 'MEA',
      schluessel: 'miteigentumsanteile', grundanteil_hundertstel: null, gesamt_cent: 240_000,
      betrag_einheit_cent: 49_680, bezugsgroesse_text: '207,00 MEA',
    }],
    ...ueber,
  });

  it('nimmt ganze Zehntausendstel ueber null an', () => {
    expect(abrechnungsmaengel(eingang({
      miteigentumsanteile_gesamt_zehntausendstel: 10_000_000, miteigentumsanteil_einheit_zehntausendstel: 2_070_000,
    }))).toEqual([]);
  });

  it('weist null, Bruchteile und Negatives ab', () => {
    expect(abrechnungsmaengel(eingang({ miteigentumsanteile_gesamt_zehntausendstel: 0 }))).toHaveLength(1);
    expect(abrechnungsmaengel(eingang({ miteigentumsanteil_einheit_zehntausendstel: 207.5 }))).toHaveLength(1);
    expect(abrechnungsmaengel(eingang({ miteigentumsanteil_einheit_zehntausendstel: -1 }))).toHaveLength(1);
  });

  it('reicht die gelesenen Anteile ohne Karte durch', () => {
    const e = eingabeOhneKarte(pruefeEigeneAbrechnung(blatt()), 'haus');
    expect(e.miteigentumsanteile_gesamt_zehntausendstel).toBe(10_000_000);
    expect(e.miteigentumsanteil_einheit_zehntausendstel).toBe(2_070_000);
  });

  it('zaehlt einen anderen Anteil nicht als Berichtigung: die Karte reicht ihn heute nicht mit', () => {
    const g = pruefeEigeneAbrechnung(blatt());
    const gespeichert = (anteil: number): GespeicherteAbrechnung => ({
      eigene_abrechnung_id: 'ea', objekt_id: 'haus', einheit_id: null,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', nutzung_von: null, nutzung_bis: null,
      versandt_am: '2025-06-30', gesamtflaeche_hundertstel: null, personen_gesamt_hundertstel: null,
      einheiten_gesamt: null, bezugsgroesse_einheit_hundertstel: null,
      miteigentumsanteile_gesamt_zehntausendstel: 10_000_000, miteigentumsanteil_einheit_zehntausendstel: anteil,
      vorauszahlung_cent: null, saldo_cent: null,
      positionen: [],
    });
    const ohneZeilen = { ...g, kostenarten: [] };
    expect(abrechnungBerichtigt(gespeichert(2_070_000), ohneZeilen)).toBe(false);
    expect(abrechnungBerichtigt(gespeichert(2_080_000), ohneZeilen)).toBe(false);
  });
});

// --- Mit Datenbank: von der Uebernahme bis zum Objektformular ---------------

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konto = { id: '', email: `mea-${kennung}@example.invalid`, passwort: `M!${kennung}xyz`, token: '' };
let client: SupabaseClient | null = null;
let objektId = '';
let einheitId = '';
let blattId = '';

function angemeldet() {
  return { client: client!, benutzerId: konto.id, email: konto.email, token: konto.token };
}

beforeAll(async () => {
  if (!laufen) return;
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;
  const { error: pf } = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: 'MEA' });
  if (pf) throw new Error(`Profil: ${pf.message}`);
  client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error || !an.data.session) throw new Error(`Anmeldung: ${an.error?.message}`);
  konto.token = an.data.session.access_token;

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: konto.id, bezeichnung: 'WEG-Haus', strasse: 'Teststraße',
    hausnummer: '12', plz: '12345', ort: 'Teststadt', ist_weg: true,
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  objektId = objekt.data.id;

  const einheit = await dienst!.from('einheit').insert({
    benutzer_id: konto.id, objekt_id: objektId, bezeichnung: 'DG rechts',
  }).select('id').single();
  if (einheit.error) throw new Error(`Einheit: ${einheit.error.message}`);
  einheitId = einheit.data.id;

  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: konto.id, objekt_id: objektId, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
  blattId = beleg.data.id;

  const lesung = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konto.id, beleg_id: blattId, herkunft: 'modell', konfidenz: 1,
    vorschlag: pruefeEigeneAbrechnung(blatt()),
    gelesen: { dokumentart: 'eigene_abrechnung' },
  }).select('id').single();
  if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
});

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) await dienst!.auth.admin.deleteUser(konto.id);
});

describe.runIf(laufen)('Von der Uebernahme bis zum Objektformular (ADR 0300)', () => {
  it('speichert die Anteile mit der Abrechnung', async () => {
    const eingang: AbrechnungUebernahmeeingabe = {
      ...eingabeOhneKarte(pruefeEigeneAbrechnung(blatt()), objektId),
      einheit_id: einheitId,
      angesehen: true,
    };
    const antwort = await uebernimmAbrechnung(angemeldet(), blattId, eingang);
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);

    const kopf = await client!.from('eigene_abrechnung')
      .select('miteigentumsanteile_gesamt, miteigentumsanteil_einheit, einheiten_gesamt, bezugsgroesse_einheit_m2')
      .eq('beleg_id', blattId).single();
    expect(Number(kopf.data!.miteigentumsanteile_gesamt)).toBe(1000);
    expect(Number(kopf.data!.miteigentumsanteil_einheit)).toBe(207);
    expect(kopf.data!.einheiten_gesamt).toBeNull();
    expect(kopf.data!.bezugsgroesse_einheit_m2).toBeNull();
  });

  it('schlaegt sie an Haus und Wohnung vor, solange dort nichts steht', async () => {
    const liste = await ladeObjektbaeume(angemeldet());
    if (!liste.ok) throw new Error(`Absage: ${JSON.stringify(liste)}`);
    const haus = liste.objekte.find((o) => o.id === objektId)!;
    expect(haus.miteigentumsanteile_gesamt).toBeNull();
    expect(haus.miteigentumsanteile_gesamt_vorschlag).toMatchObject({ anteil: 1000, beleg_id: blattId });
    const dg = haus.einheiten.find((e) => e.id === einheitId)!;
    expect(dg.miteigentumsanteil_vorschlag).toMatchObject({ anteil: 207, beleg_id: blattId });
  });

  it('schlaegt den Anteil der Wohnung auch vor, wenn die Abrechnung ohne Wohnung uebernommen wurde (#784)', async () => {
    // Ohne Blick setzt der Server keine Wohnung (ADR 0206); die Lage steht nur
    // in der Lesung ("DG rechts").
    const ohne = await dienst!.from('eigene_abrechnung').update({ einheit_id: null }).eq('beleg_id', blattId);
    if (ohne.error) throw new Error(`Wohnung leeren: ${ohne.error.message}`);
    const liste = await ladeObjektbaeume(angemeldet());
    if (!liste.ok) throw new Error(`Absage: ${JSON.stringify(liste)}`);
    const dg = liste.objekte.find((o) => o.id === objektId)!.einheiten.find((e) => e.id === einheitId)!;
    expect(dg.miteigentumsanteil_vorschlag).toMatchObject({ anteil: 207, beleg_id: blattId });
    // Eingetragen wird nichts.
    const kopf = await client!.from('eigene_abrechnung').select('einheit_id').eq('beleg_id', blattId).single();
    expect(kopf.data!.einheit_id).toBeNull();
  });

  it('schlaegt nichts vor, wo ein Anteil eingetragen ist, und ueberschreibt ihn nicht', async () => {
    await dienst!.from('objekt').update({ miteigentumsanteile_gesamt: 10_000 }).eq('id', objektId);
    await dienst!.from('einheit').update({ miteigentumsanteil: 2_070 }).eq('id', einheitId);
    const liste = await ladeObjektbaeume(angemeldet());
    if (!liste.ok) throw new Error(`Absage: ${JSON.stringify(liste)}`);
    const haus = liste.objekte.find((o) => o.id === objektId)!;
    expect(haus.miteigentumsanteile_gesamt).toBe(10_000);
    expect(haus.miteigentumsanteile_gesamt_vorschlag).toBeNull();
    expect(haus.einheiten.find((e) => e.id === einheitId)!.miteigentumsanteil_vorschlag).toBeNull();
  });
});
