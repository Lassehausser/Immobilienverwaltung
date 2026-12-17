// Der Abrechnungslauf ueber den Server, ADR 0066.
//
// Drei Zusagen, und sie sind verschieden:
//
//   1. Was der Vermieter aussagt, ueberlebt einen Browserwechsel. Die
//      Bestaetigungen im Schritt Pruefen und die eingegangene Summe sind
//      Aktenvermerke und keine Notizzettel.
//   2. Die Freigabe geht je Mietverhaeltnis, und die Abrechnung als Ganzes
//      geht erst nach geprueft, wenn keine mehr offen ist. Das haelt ein
//      Ausloeser in der Datenbank und nicht die Anwendung.
//   3. Ab geprueft ist auch die Position unveraenderlich. 0015 haelt den Stand
//      an der Abrechnung fest; die Zahlen stehen aber daneben.
//
// Der Fall ist bewusst klein: ein Haus, eine Wohnung, ein Mietverhaeltnis, eine
// Rechnung. Referenzfall 1 mit seinen elf Kostenzeilen steht in
// tests/abrechnung-server.test.ts und prueft etwas anderes — dort geht es um
// die Zahlen, hier um den Weg.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ladePruefung, ladeZahlungen, ladeEntwuerfe, setzePruefbestaetigung, setzeZahlung } from '@/lib/server/pruefung';
import { gibErgebnisFrei, gibFrei, halteFest } from '@/lib/server/schnappschuss';
import { ladeUndRechne } from '@/lib/server/abrechnung';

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
  a: { id: '', email: `lauf-a-${kennung}@example.invalid`, passwort: `L!${kennung}aaa` },
  b: { id: '', email: `lauf-b-${kennung}@example.invalid`, passwort: `L!${kennung}bbb` },
};
let alsA: Angemeldet;
let alsB: Angemeldet;
let objektId = '';
let einheitId = '';
let mvId = '';

const JAHR = 2025;
const VON = '2025-01-01';
const BIS = '2025-12-31';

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
      .insert({ id: data.user.id, anzeigename: `Lauf ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  alsB = await melde('b');

  // Wirtschaftsjahr ab 1. Januar, damit Jahr und Zeitraum zusammenfallen.
  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: `Lauf ${kennung}`, strasse: 'Uebungsweg',
    hausnummer: '9', plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas', abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  const e = await dienst!.from('einheit').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'Einheit 1',
    wohnflaeche_m2: 80,
  }).select('id').single();
  if (e.error) throw new Error(`Einheit: ${e.error.message}`);
  einheitId = e.data.id;

  const m = await dienst!.from('mietverhaeltnis').insert({
    benutzer_id: konten.a.id, einheit_id: einheitId, beginn: VON, ende: null,
  }).select('id').single();
  if (m.error) throw new Error(`Mietverhaeltnis: ${m.error.message}`);
  mvId = m.data.id;

  const vz = await dienst!.from('vorauszahlung_zeitraum').insert({
    benutzer_id: konten.a.id, mietverhaeltnis_id: mvId, gueltig_ab: VON,
    betriebskosten_cent: 10_000, heizkosten_cent: 0,
  });
  if (vz.error) throw new Error(`Vorauszahlung: ${vz.error.message}`);

  const pz = await dienst!.from('personenzahl_zeitraum').insert({
    benutzer_id: konten.a.id, mietverhaeltnis_id: mvId, gueltig_ab: VON,
    personen_hundertstel: 200,
    // Bestaetigt (ADR 0338): sonst haelt die Abrechnung an der Frage nach der Personenzahl.
    bestaetigt_bis: '2099-12-31',
  });
  if (pz.error) throw new Error(`Personenzahl: ${pz.error.message}`);

  // Eine Rechnung, damit gerechnet werden kann.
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
}, 40_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe.runIf(laufen)('Schritt Pruefen', () => {
  it('nennt Zeitraum und Frist aus dem Wirtschaftsjahr', async () => {
    const p = await ladePruefung(alsA, objektId, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zeitraum_von).toBe(VON);
    expect(p.zeitraum_bis).toBe(BIS);
    // Zwoelf Monate nach dem Ende, wie die generierte Spalte es rechnet.
    expect(p.frist_ende).toBe('2026-12-31');
  });

  it('zeigt das Mietverhaeltnis mit seinen Anfangsstufen', async () => {
    const p = await ladePruefung(alsA, objektId, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.mietverhaeltnisse).toHaveLength(1);
    const m = p.mietverhaeltnisse[0];
    expect(m.personen_hundertstel).toBe(200);
    expect(m.vorauszahlung_monat_cent).toBe(10_000);
    expect(m.nutzung_von).toBe(VON);
    // Seit ADR 0369, Punkt 1, gibt es kein "Stimmt" je Mietverhaeltnis mehr;
    // das veraltete Feld ist immer wahr. Bis zum 2026-10-15 stand hier false
    // -- eine neue Entscheidung, keine Testanpassung.
    expect(m.bestaetigt).toBe(true);
  });

  // Im ersten Jahr gibt es kein Vorjahr, also dient der Katalog als Anhalt.
  // Er nennt, was es geben kann, und nicht, was es geben muss.
  it('vergleicht ohne Vorjahr mit dem Katalog', async () => {
    const p = await ladePruefung(alsA, objektId, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.vollstaendigkeit.quelle).toBe('katalog');
    expect(p.vollstaendigkeit.fehlend.length).toBeGreaterThan(0);
    // Grundsteuer ist erfasst und fehlt deshalb nicht.
    expect(p.vollstaendigkeit.fehlend).not.toContain('grundsteuer');
  });

  it('nimmt die bestaetigte Umlagepraxis vor Vorjahr und Katalog', async () => {
    // ADR 0097: die Praxis ist nicht abgeleitet, sondern bestaetigt und
    // begruendet. Sie schlaegt deshalb beide anderen Quellen — den Vermieter
    // nach etwas zu fragen, das er schon gesagt hat, ist keine Pruefung.
    const art = await dienst!.from('kostenart')
      .select('id').is('benutzer_id', null).eq('code', 'gartenpflege').single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);

    const gesetzt = await dienst!.from('umlagepraxis').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, kostenart_id: art.data.id,
      gilt_ab_jahr: JAHR, schluessel: 'wohnflaeche', herkunft: 'eigene_abrechnung',
      begruendung: 'Steht so auf der Abrechnung des Vorjahres.',
    }).select('id').single();
    if (gesetzt.error) throw new Error(`Umlagepraxis: ${gesetzt.error.message}`);

    const p = await ladePruefung(alsA, objektId, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.vollstaendigkeit.quelle).toBe('praxis');
    // Erwartet wird genau die bestaetigte Kostenart, und sie fehlt, weil zu ihr
    // keine Kostenzeile erfasst ist. Der Katalog wuerde hier zwei Dutzend
    // nennen; das ist der ganze Unterschied.
    expect(p.vollstaendigkeit.fehlend).toEqual(['gartenpflege']);

    // Wieder weg. Sonst entschiede die Reihenfolge der Faelle hier darueber,
    // was die spaeteren sehen — dieselbe Falle, die am 2026-09-14 einen
    // Isolationstest gebrochen hat.
    await dienst!.from('umlagepraxis').delete().eq('id', gesetzt.data.id);

    const danach = await ladePruefung(alsA, objektId, JAHR);
    if (!danach.ok) throw new Error(danach.meldung);
    expect(danach.vollstaendigkeit.quelle).toBe('katalog');
  });

  it('haelt eine bestaetigte Luecke fest', async () => {
    const gesetzt = await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'luecke', schluessel: 'allgemeinstrom', bestaetigt: true,
    });
    if (!gesetzt.ok) throw new Error(gesetzt.meldung);
    expect(gesetzt.vollstaendigkeit.bestaetigt).toContain('allgemeinstrom');

    // Eine bestaetigte Luecke bleibt eine Luecke. Sie ist beantwortet, nicht
    // verschwunden — das ist der Unterschied zu einer Bestaetigungsabfrage.
    expect(gesetzt.vollstaendigkeit.fehlend).toContain('allgemeinstrom');
  });

  it('nimmt eine Bestaetigung zurueck, indem sie verschwindet', async () => {
    await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'luecke', schluessel: 'allgemeinstrom', bestaetigt: false,
    });
    const p = await ladePruefung(alsA, objektId, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.vollstaendigkeit.bestaetigt).not.toContain('allgemeinstrom');
  });

  /* ADR 0369, Punkt 1: die Bestaetigung je Mietverhaeltnis wird noch
     angenommen, aber nicht mehr gelesen. Bis zum 2026-10-15 hielt dieser
     Fall fest, dass sie wirkt. */
  it('nimmt die Bestaetigung eines Mietverhaeltnisses an, aber sie wirkt nicht mehr', async () => {
    const gesetzt = await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'mietverhaeltnis', schluessel: mvId, bestaetigt: true,
    });
    if (!gesetzt.ok) throw new Error(gesetzt.meldung);
    expect(gesetzt.mietverhaeltnisse[0].bestaetigt).toBe(true);
    const zurueck = await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'mietverhaeltnis', schluessel: mvId, bestaetigt: false,
    });
    if (!zurueck.ok) throw new Error(zurueck.meldung);
    expect(zurueck.mietverhaeltnisse[0].bestaetigt).toBe(true);
    // Eine Bestaetigung je Mietverhaeltnis ist keine Luecke.
    expect(zurueck.vollstaendigkeit.bestaetigt).not.toContain(mvId);
  });

  /* Issue #1626, ADR 0488, Migration 0157: „Eingetragene behalten“ ist eine
     dritte Art. Ohne eigene Abrechnung gibt es hier keinen Vergleich, also
     nichts zu behalten; die Bedingung an `art` nimmt die neue Art an. Der
     Weg mit Vergleich steht in tests/vorauszahlung-behalten-1626.test.ts. */
  it('nimmt die Art vorauszahlung_behalten an und speichert ohne Abweichung nichts', async () => {
    const gesetzt = await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'vorauszahlung_behalten', schluessel: mvId, bestaetigt: true,
    });
    if (!gesetzt.ok) throw new Error(gesetzt.meldung);
    expect(gesetzt.mietverhaeltnisse[0].vorauszahlung_vergleich ?? null).toBeNull();
    const nichts = await alsA.client.from('abrechnung_pruefung').select('schluessel')
      .eq('objekt_id', objektId).eq('art', 'vorauszahlung_behalten');
    expect(nichts.data).toEqual([]);

    const zeile = await alsA.client.from('abrechnung_pruefung').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, jahr: JAHR, art: 'vorauszahlung_behalten',
      schluessel: `${mvId}|120000|150000`,
    }).select('id').single();
    expect(zeile.error).toBeNull();
    const zurueck = await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'vorauszahlung_behalten', schluessel: mvId, bestaetigt: false,
    });
    if (!zurueck.ok) throw new Error(zurueck.meldung);
    const weg = await alsA.client.from('abrechnung_pruefung').select('schluessel')
      .eq('objekt_id', objektId).eq('art', 'vorauszahlung_behalten');
    expect(weg.data).toEqual([]);
  });

  it('weist eine unbekannte Art ab', async () => {
    const versuch = await setzePruefbestaetigung(alsA, objektId, JAHR, {
      art: 'erfunden' as 'luecke', schluessel: 'x', bestaetigt: true,
    });
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.feld).toBe('art');
  });
});

describe.runIf(laufen)('Schritt Kosten', () => {
  it('rechnet das Soll aus den Stufen', async () => {
    const z = await ladeZahlungen(alsA, objektId, JAHR);
    if (!z.ok) throw new Error(z.meldung);
    expect(z.bank_angebunden).toBe(false);
    expect(z.mietverhaeltnisse).toHaveLength(1);
    // Zwoelf Monate zu 100 Euro.
    expect(z.mietverhaeltnisse[0].soll_cent).toBe(120_000);
    expect(z.mietverhaeltnisse[0].ist_cent).toBeNull();
    expect(z.mietverhaeltnisse[0].stand).toBe('offen');
  });

  it('nimmt die eingegangene Summe entgegen und rechnet die Differenz', async () => {
    const z = await setzeZahlung(alsA, objektId, JAHR, {
      mietverhaeltnis_id: mvId, ist_cent: 110_000,
    });
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0].ist_cent).toBe(110_000);
    expect(z.mietverhaeltnisse[0].differenz_cent).toBe(-10_000);
    expect(z.mietverhaeltnisse[0].stand).toBe('rueckstand');
  });

  // Ohne den eindeutigen Index aus Migration 0020 legte ein zweites
  // Bestaetigen eine zweite Zeile an, und die Summe waere doppelt.
  it('legt beim zweiten Eintragen keine zweite Zeile an', async () => {
    await setzeZahlung(alsA, objektId, JAHR, { mietverhaeltnis_id: mvId, ist_cent: 120_000 });
    const zeilen = await alsA.client.from('zahlung')
      .select('id').eq('mietverhaeltnis_id', mvId).eq('art', 'vermieter_bestaetigt');
    expect(zeilen.data).toHaveLength(1);

    const z = await ladeZahlungen(alsA, objektId, JAHR);
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0].stand).toBe('vollstaendig');
  });

  it('loescht die Summe, wenn null eingetragen wird', async () => {
    const z = await setzeZahlung(alsA, objektId, JAHR, { mietverhaeltnis_id: mvId, ist_cent: null });
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0].ist_cent).toBeNull();
  });

  // ADR 0303: abgezogen wird die geleistete Vorauszahlung. Ohne Angabe haelt
  // die Abrechnung an, ein Betrag wird abgezogen, "vollstaendig" folgt dem Soll.
  it('rechnet mit dem, was geleistet ist, und haelt ohne Angabe an', async () => {
    const ohne = await ladeUndRechne(alsA, objektId, JAHR);
    expect(ohne.ok).toBe(false);
    if (!ohne.ok) expect(ohne.gruende).toContainEqual({ art: 'vorauszahlung_geleistet_offen', mietverhaeltnis: mvId });

    await setzeZahlung(alsA, objektId, JAHR, { mietverhaeltnis_id: mvId, ist_cent: 110_000 });
    const betrag = await ladeUndRechne(alsA, objektId, JAHR);
    if (!betrag.ok) throw new Error(betrag.meldung);
    expect(betrag.abrechnung.jeMietverhaeltnis[0]).toMatchObject({
      vorauszahlungBetriebskostenCent: 120_000, vorauszahlungGeleistetCent: 110_000, vorauszahlungCent: 110_000,
    });

    const z = await setzeZahlung(alsA, objektId, JAHR, { mietverhaeltnis_id: mvId, vollstaendig: true });
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0]).toMatchObject({ ist_cent: 120_000, stand: 'vollstaendig', vollstaendig: true });
    const voll = await ladeUndRechne(alsA, objektId, JAHR);
    if (!voll.ok) throw new Error(voll.meldung);
    expect(voll.abrechnung.jeMietverhaeltnis[0].vorauszahlungCent).toBe(120_000);
    expect(voll.abrechnung.jeMietverhaeltnis[0].vorauszahlungGeleistetCent).toBeUndefined();
  });

  it('laesst "vollstaendig gezahlt" dem berichtigten Vertrag folgen', async () => {
    await dienst!.from('vorauszahlung_zeitraum').update({ betriebskosten_cent: 11_000 }).eq('mietverhaeltnis_id', mvId);
    try {
      const z = await ladeZahlungen(alsA, objektId, JAHR);
      if (!z.ok) throw new Error(z.meldung);
      expect(z.mietverhaeltnisse[0]).toMatchObject({ soll_cent: 132_000, ist_cent: 132_000, differenz_cent: 0, vollstaendig: true });
    } finally {
      await dienst!.from('vorauszahlung_zeitraum').update({ betriebskosten_cent: 10_000 }).eq('mietverhaeltnis_id', mvId);
    }
  });

  it('weist "vollstaendig" zusammen mit einem Betrag ab', async () => {
    const versuch = await setzeZahlung(alsA, objektId, JAHR, { mietverhaeltnis_id: mvId, vollstaendig: true, ist_cent: 100 });
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.feld).toBe('ist_cent');
  });

  it('weist einen negativen Betrag ab', async () => {
    const versuch = await setzeZahlung(alsA, objektId, JAHR, {
      mietverhaeltnis_id: mvId, ist_cent: -1,
    });
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.feld).toBe('ist_cent');
  });

  it('weist ein fremdes Mietverhaeltnis ab', async () => {
    const versuch = await setzeZahlung(alsA, objektId, JAHR, {
      mietverhaeltnis_id: '00000000-0000-4000-8000-000000000000', ist_cent: 100,
    });
    expect(versuch.ok).toBe(false);
  });
});

describe.runIf(laufen)('Die Entwuerfe, die die Seite Abrechnungen zeigt', () => {
  it('leitet einen Entwurf je Objekt und Jahr aus den Belegen ab', async () => {
    const e = await ladeEntwuerfe(alsA);
    if (!e.ok) throw new Error(e.meldung);
    const meiner = e.entwuerfe.find((x) => x.id === `${objektId}:${JAHR}`);
    expect(meiner).toBeDefined();
    expect(meiner!.zeitraum_von).toBe(VON);
    expect(meiner!.positionen).toHaveLength(1);
    expect(meiner!.positionen[0].kostenart_code).toBe('grundsteuer');
    expect(meiner!.positionen[0].umlagefaehig).toBe(true);
    expect(meiner!.status).toBe('entwurf');
    // Ohne freigegebene Fassung ist nichts abgeschlossen (ADR 0283).
    expect(meiner!.abgeschlossen).toBe(false);
    expect(meiner!.doppelbefunde).toEqual([]);
  });

  // Issue #491: die Objekte-Seite liest die Frist aus der Liste statt aus
  // einer Pruefung je Haus. Beide muessen dasselbe sagen.
  it('traegt dieselbe Frist wie die Pruefung', async () => {
    const e = await ladeEntwuerfe(alsA);
    if (!e.ok) throw new Error(e.meldung);
    const p = await ladePruefung(alsA, objektId, JAHR);
    if (!p.ok) throw new Error(p.meldung);
    const meiner = e.entwuerfe.find((x) => x.id === `${objektId}:${JAHR}`)!;
    expect(meiner.frist_ende).toBe('2026-12-31');
    expect({
      frist_ende: meiner.frist_ende,
      frist_abgelaufen: meiner.frist_abgelaufen,
      tage_bis_frist: meiner.tage_bis_frist,
    }).toEqual({
      frist_ende: p.frist_ende,
      frist_abgelaufen: p.frist_abgelaufen,
      tage_bis_frist: p.tage_bis_frist,
    });
  });

  // Issue #137, Punkt 3: dieselbe Rechnung als zweiter Beleg erfasst. Die
  // Zeilen werden danach wieder entfernt, weil die Freigabe unten mit genau
  // einer Position rechnet.
  it('meldet dieselbe Rechnung auf zwei Belegen als Doppelbefund', async () => {
    const zweiter = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, lieferant: 'Uebungsdienst',
      bruttobetrag_cent: 120_000, vom_nutzer_geprueft: true, dokumentart: 'rechnung',
    }).select('id').single();
    if (zweiter.error) throw new Error(`Beleg: ${zweiter.error.message}`);
    try {
      const art = await dienst!.from('kostenart')
        .select('id').is('benutzer_id', null).eq('code', 'grundsteuer').single();
      if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
      const kp = await dienst!.from('kostenposition').insert({
        benutzer_id: konten.a.id, beleg_id: zweiter.data.id, objekt_id: objektId,
        kostenart_id: art.data.id, betrag_cent: 120_000,
        leistungszeitraum_von: VON, leistungszeitraum_bis: BIS,
        umlageschluessel: 'wohnflaeche',
      });
      if (kp.error) throw new Error(`Kostenposition: ${kp.error.message}`);

      const e = await ladeEntwuerfe(alsA);
      if (!e.ok) throw new Error(e.meldung);
      const meiner = e.entwuerfe.find((x) => x.id === `${objektId}:${JAHR}`)!;
      expect(meiner.positionen).toHaveLength(2);
      expect(meiner.doppelbefunde).toHaveLength(1);
      expect(meiner.doppelbefunde[0].kostenartId).toBe('grundsteuer');
      expect(meiner.doppelbefunde[0].betragCent).toBe(120_000);
      expect([...meiner.doppelbefunde[0].positionen].sort())
        .toEqual(meiner.positionen.map((p) => p.id).sort());
      expect(meiner.doppelbefunde[0].belege).toContain(zweiter.data.id);
    } finally {
      await dienst!.from('kostenposition').delete().eq('beleg_id', zweiter.data.id);
      await dienst!.from('beleg').delete().eq('id', zweiter.data.id);
    }
  });

  it('sieht B nichts davon', async () => {
    const e = await ladeEntwuerfe(alsB);
    if (!e.ok) throw new Error(e.meldung);
    expect(e.entwuerfe).toEqual([]);
  });
});

describe.runIf(laufen)('Die Freigabe geht je Mietverhaeltnis', () => {
  let abrechnungId = '';

  it('haelt einen Stand fest, immer als Entwurf', async () => {
    const fest = await halteFest(alsA, objektId, JAHR);
    if (!fest.ok) throw new Error(`Nicht festgehalten: ${fest.meldung}`);
    abrechnungId = fest.abrechnung_id;
    expect(fest.status).toBe('entwurf');
    expect(fest.positionen).toBe(1);

    const positionen = await alsA.client.from('abrechnung_position')
      .select('freigegeben_am').eq('abrechnung_id', abrechnungId);
    expect(positionen.data![0].freigegeben_am).toBeNull();
  });

  // Der Kern dieser Entscheidung: die Abrechnung als Ganzes geht nicht nach
  // geprueft, solange ein Ergebnis offen ist. Das haelt ein Ausloeser und
  // nicht die Anwendung — der naechste Schreibweg ist immer der, an den
  // niemand gedacht hat.
  it('laesst die Abrechnung nicht nach geprueft, solange ein Ergebnis offen ist', async () => {
    const versuch = await gibFrei(alsA, abrechnungId, 'geprueft');
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.meldung).toContain('nicht freigegeben');
  });

  it('setzt den Zeitstempel je Mietverhaeltnis', async () => {
    const frei = await gibErgebnisFrei(alsA, abrechnungId, mvId, true);
    if (!frei.ok) throw new Error(frei.meldung);
    expect(frei.positionen).toBe(1);

    const positionen = await alsA.client.from('abrechnung_position')
      .select('freigegeben_am').eq('abrechnung_id', abrechnungId);
    expect(positionen.data![0].freigegeben_am).not.toBeNull();
  });

  it('nimmt ein Haekchen zurueck, solange die Abrechnung Entwurf ist', async () => {
    const zurueck = await gibErgebnisFrei(alsA, abrechnungId, mvId, false);
    if (!zurueck.ok) throw new Error(zurueck.meldung);
    expect(zurueck.positionen).toBe(0);
    await gibErgebnisFrei(alsA, abrechnungId, mvId, true);
  });

  it('geht nach geprueft, wenn keines mehr offen ist', async () => {
    const geprueft = await gibFrei(alsA, abrechnungId, 'geprueft');
    if (!geprueft.ok) throw new Error(geprueft.meldung);
    expect(geprueft.status).toBe('geprueft');
  });

  // 0015 haelt den Stand an der Abrechnung fest. Die Zahlen stehen aber in
  // abrechnung_position, und ohne den Ausloeser aus 0020 liesse sich ein Saldo
  // aendern, waehrend die Abrechnung unberuehrt bleibt.
  it('macht die Position ab geprueft unveraenderlich', async () => {
    const versuch = await alsA.client.from('abrechnung_position')
      .update({ saldo_cent: 1 }).eq('abrechnung_id', abrechnungId);
    expect(versuch.error).not.toBeNull();
  });

  it('nimmt auch das Haekchen ab geprueft nicht mehr zurueck', async () => {
    const versuch = await gibErgebnisFrei(alsA, abrechnungId, mvId, false);
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.code).toBe('bereits_freigegeben');
  });

  it('geht von geprueft nach versendet', async () => {
    const versendet = await gibFrei(alsA, abrechnungId, 'versendet');
    if (!versendet.ok) throw new Error(versendet.meldung);
    expect(versendet.status).toBe('versendet');
    await gibFrei(alsA, abrechnungId, 'ersetzt');
  });
});

describe.runIf(laufen)('Die Trennung haelt auch hier', () => {
  it('sieht B die Pruefung von A nicht', async () => {
    const p = await ladePruefung(alsB, objektId, JAHR);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.code).toBe('objekt_nicht_gefunden');
  });

  it('sieht B die Bestaetigungen von A nicht', async () => {
    const { data, error } = await alsB.client.from('abrechnung_pruefung').select('schluessel');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('kann B keine Bestaetigung an das Objekt von A haengen', async () => {
    const { error } = await alsB.client.from('abrechnung_pruefung').insert({
      benutzer_id: konten.b.id, objekt_id: objektId, jahr: JAHR,
      art: 'luecke', schluessel: 'untergeschoben',
    });
    expect(error).not.toBeNull();
  });

  it('sieht B die Zahlungen von A nicht', async () => {
    const { data, error } = await alsB.client.from('zahlung').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('kann B keine Zahlung an das Mietverhaeltnis von A haengen', async () => {
    const { error } = await alsB.client.from('zahlung').insert({
      benutzer_id: konten.b.id, mietverhaeltnis_id: mvId, datum: BIS,
      betrag_cent: 1, art: 'sonstige',
    });
    expect(error).not.toBeNull();
  });
});
