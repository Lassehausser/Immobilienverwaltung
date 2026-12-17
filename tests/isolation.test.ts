// Isolationstest nach AGENTS.md Regel 6 und ADR 0010.
//
// Beweist, dass ein Vermieter nicht an die Daten eines anderen kommt. Das ist
// nach ADR 0010 "der wichtigste Test im Projekt, vor jeder Rechenlogik": die
// Mandantentrennung liegt in der Datenbank, und der Gruender liest keinen Code,
// kann eine fehlerhafte Abfrage also nicht erkennen.
//
// Der Test laeuft gegen eine beliebige Supabase-Instanz. In der CI ist das eine
// wegwerfbare, die im Lauf entsteht und danach verschwindet; lokal die
// Uebungsdatenbank aus ADR 0017.
//
// Er liegt bewusst NICHT unter lib/abrechnung/__tests__/: Regel 2 verbietet dort
// jede Abhaengigkeit, und dieser Test braucht den Supabase-Client. ADR 0007 und
// ADR 0010 nannten frueher jenen Pfad; seit dem 2026-09-01 tragen beide unter
// betrifft den richtigen. Der Vorgang ist in ADR 0024 unter Folgen vermerkt.
//
// Der Dienstschluessel umgeht RLS und wird ausschliesslich zum Anlegen und
// Aufraeumen der Testnutzer benutzt. Geprueft wird immer ueber den oeffentlichen
// Schluessel als angemeldeter Nutzer, also auf demselben Weg wie die Anwendung.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const freigabe = process.env.ISOLATIONSTEST;

function fehlendeVoraussetzung(): string | null {
  if (!url || !anonSchluessel || !dienstSchluessel) {
    return 'NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY und SUPABASE_SERVICE_ROLE_KEY müssen gesetzt sein.';
  }
  // Die Projekt-URL traegt keinen Pfad. Wer versehentlich die REST-Adresse
  // aus dem Dashboard kopiert, bekommt sonst nur "Invalid path specified in
  // request URL" und sucht an der falschen Stelle.
  try {
    const geparst = new URL(url!);
    if (geparst.pathname !== '' && geparst.pathname !== '/') {
      return [
        `NEXT_PUBLIC_SUPABASE_URL enthält einen Pfad: ${geparst.pathname}`,
        'Erwartet wird die reine Projekt-URL, also https://<kennung>.supabase.co',
        'ohne /rest/v1 und ohne abschließenden Schrägstrich. Der Client hängt die',
        'Pfade selbst an.',
      ].join('\n');
    }
  } catch {
    return 'NEXT_PUBLIC_SUPABASE_URL ist keine gültige URL.';
  }

  if (freigabe !== 'ja') {
    return [
      'ISOLATIONSTEST ist nicht auf "ja" gesetzt.',
      '',
      'Dieser Test legt zwei Nutzer an, schreibt Daten und löscht beides wieder.',
      'Er darf deshalb nur gegen die Übungsdatenbank laufen, nie gegen echte',
      'Mieterdaten (ADR 0016, ADR 0017). Die Freigabe ist bewusst eine Handlung:',
      'setze ISOLATIONSTEST=ja in .env, wenn dort die Übungsdatenbank steht.',
    ].join('\n');
  }
  return null;
}

const hindernis = fehlendeVoraussetzung();

// Inhalt der Testdatei. Bewusst kein echter Beleg: geprueft wird der Zugriff
// auf die Datei, nicht ihr Inhalt. Die ersten Bytes machen daraus ein
// formal erkennbares PDF, damit nichts an einer Typpruefung haengenbleibt.
const BELEGINHALT = '%PDF-1.4\nIsolationstest, kein echter Beleg.\n%%EOF\n';

// Kein stilles Ueberspringen: ein Test, der sich selbst abschaltet, meldet
// gruen und prueft nichts. Genau davor warnt ADR 0013.
describe('Mandantentrennung', () => {
  if (hindernis) {
    it('ist nicht prüfbar, weil die Voraussetzungen fehlen', () => {
      throw new Error(hindernis);
    });
    return;
  }

  const dienst = createClient(url!, dienstSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const kennung = Math.random().toString(36).slice(2, 10);
  const nutzer: Record<'a' | 'b', { id: string; email: string; passwort: string }> = {
    a: { id: '', email: `isolation-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz` },
    b: { id: '', email: `isolation-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz` },
  };

  let alsA: SupabaseClient;
  let alsB: SupabaseClient;
  let positionsId = '';
  let einheitsId = '';
  let mietverhaeltnisId = '';
  let stufeId = '';
  let mietsacheId = '';
  let objektId = '';
  let belegId = '';
  let belegPfad = '';
  // Die Datei der freigegebenen Fassung von A im Bucket `ausgang`.
  const ausgangPfad = () => `${nutzer.a.id}/abrechnung/isolation.pdf`;
  let mieterId = '';
  let bankkontoId = '';
  let kontoumsatzId = '';
  let systemKostenartId = '';
  let eigeneKostenartId = '';
  let umlagepraxisId = '';
  let eigeneAbrechnungId = '';
  let abrechnungspositionId = '';
  let anschaffungId = '';
  let darlehenId = '';
  let mietanpassungId = '';
  // Ein Haus fuer B, und eine Kostenart, die A selbst gehoert. Beide gibt es
  // nur wegen eines einzigen Falls: "B kann keine Umlagepraxis an die eigene
  // Kostenart von A haengen". Ohne eigenes Haus liefe B schon an der
  // Hauspruefung auf, und der Versuch bewiese ueber die Kostenart nichts —
  // dieselbe Falle wie beim zweiten Mietverhaeltnis unten.
  let objektIdB = '';
  // Zweite Wohnung und zweites Mietverhaeltnis, beide ohne Folgezeilen. Sie
  // sind die freien Ziele fuer die Schreibversuche von B: greift der Versuch
  // eine Kombination an, die A schon belegt, scheitert er an der unique- oder
  // der Exclusion-Bedingung und beweist ueber die Zugriffsregel nichts.
  let zweiteEinheitId = '';
  let zweitesMietverhaeltnisId = '';
  let ausgangsfassungId = '';
  let wegfallId = '';

  async function melde(email: string, passwort: string): Promise<SupabaseClient> {
    const c = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await c.auth.signInWithPassword({ email, password: passwort });
    if (error) throw new Error(`Anmeldung fehlgeschlagen: ${error.message}`);
    return c;
  }

  beforeAll(async () => {
    for (const schluessel of ['a', 'b'] as const) {
      // Eingeladen, wie jedes Konto aus scripts/lege-person-an.mjs (ADR 0396).
      const { data, error } = await dienst.auth.admin.createUser({
        email: nutzer[schluessel].email,
        password: nutzer[schluessel].passwort,
        email_confirm: true,
        app_metadata: { eingeladen: true },
      });
      if (error) throw new Error(`Nutzer ${schluessel} anlegen: ${error.message}`);
      nutzer[schluessel].id = data.user.id;

      const { error: profilFehler } = await dienst
        .from('profil')
        .insert({ id: data.user.id, anzeigename: `Isolationstest ${schluessel}` });
      if (profilFehler) throw new Error(`Profil ${schluessel}: ${profilFehler.message}`);
    }

    // Vollstaendige Kette fuer Nutzer A, angelegt ueber den Dienstschluessel.
    const objekt = await dienst.from('objekt').insert({
      benutzer_id: nutzer.a.id, bezeichnung: 'Isolationstest', strasse: 'Teststr.',
      hausnummer: '1', plz: '12345', ort: 'Teststadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
    objektId = objekt.data.id;

    const einheit = await dienst.from('einheit').insert({
      benutzer_id: nutzer.a.id, objekt_id: objekt.data.id,
      bezeichnung: 'EG', wohnflaeche_m2: 100,
    }).select('id').single();
    if (einheit.error) throw new Error(`Einheit: ${einheit.error.message}`);
    einheitsId = einheit.data.id;

    const beleg = await dienst.from('beleg').insert({
      benutzer_id: nutzer.a.id, objekt_id: objekt.data.id, bruttobetrag_cent: 10_000,
    }).select('id').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    belegId = beleg.data.id;
    // Der Pfad traegt die Trennung, siehe Migration 0011:
    // {benutzer_id}/{objekt_id}/{beleg_id}.{ext}
    belegPfad = `${nutzer.a.id}/${objekt.data.id}/${beleg.data.id}.pdf`;

    const kostenart = await dienst.from('kostenart')
      .select('id').is('benutzer_id', null).eq('code', 'heizung').single();
    if (kostenart.error) throw new Error(`Kostenart: ${kostenart.error.message}`);
    systemKostenartId = kostenart.data.id;

    const position = await dienst.from('kostenposition').insert({
      benutzer_id: nutzer.a.id, beleg_id: beleg.data.id, objekt_id: objekt.data.id,
      kostenart_id: kostenart.data.id, betrag_cent: 10_000,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'externe_abrechnung',
    }).select('id').single();
    if (position.error) throw new Error(`Kostenposition: ${position.error.message}`);
    positionsId = position.data.id;

    const jeEinheit = await dienst.from('kostenposition_einheit').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: position.data.id,
      einheit_id: einheit.data.id, betrag_cent: 10_000,
    });
    if (jeEinheit.error) throw new Error(`Betrag je Einheit: ${jeEinheit.error.message}`);

    // Eine Extraktionszeile, damit die neue Tabelle aus Migration 0013 im
    // Isolationstest vorkommt (AGENTS.md Regel 6, ADR 0051).
    const extraktion = await dienst.from('beleg_extraktion').insert({
      benutzer_id: nutzer.a.id, beleg_id: beleg.data.id,
      herkunft: 'xml', konfidenz: 1,
      vorschlag: { lieferant: 'Musterdienst GmbH' },
    }).select('id').single();
    if (extraktion.error) throw new Error(`Extraktion: ${extraktion.error.message}`);

    // Ein Feldabgleich, damit die Tabelle aus Migration 0055 im
    // Isolationstest vorkommt (AGENTS.md Regel 6, ADR 0173).
    const abgleich = await dienst.from('feldabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: beleg.data.id, extraktion_id: extraktion.data.id,
      bogen: 'rechnung', feld: 'lieferant',
      gelesen: 'Musterdienst GmbH', vorgeschlagen: 'Musterdienst GmbH', eingegeben: 'Musterdienst',
      ausgang: 'korrigiert', sicherheit: 0.87, verankert: true,
      angesehen: true, // Migration 0064: not null, ohne Vorgabe
    });
    if (abgleich.error) throw new Error(`Feldabgleich: ${abgleich.error.message}`);

    // Ein Zuordnungsabgleich, damit die Tabelle aus Migration 0060 im
    // Isolationstest vorkommt (AGENTS.md Regel 6, ADR 0213).
    const zuordnungsabgleich = await dienst.from('zuordnungsabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: beleg.data.id, art: 'haus',
      gelesen: 'Barkomistrasse 5, 12345', vorgeschlagen: 'Brakonistraße 5, 12345',
      gewaehlt: 'Brakonistraße 5, 12345', ausgang: 'bestaetigt', fehler_name: 2,
    });
    if (zuordnungsabgleich.error) {
      throw new Error(`Zuordnungsabgleich: ${zuordnungsabgleich.error.message}`);
    }

    // Mietverhaeltnis und Vorauszahlung, damit die neue Tabelle aus
    // Migration 0010 im Isolationstest vorkommt (AGENTS.md Regel 6).
    const mietverhaeltnis = await dienst.from('mietverhaeltnis').insert({
      benutzer_id: nutzer.a.id, einheit_id: einheit.data.id, beginn: '2024-01-01',
    }).select('id').single();
    if (mietverhaeltnis.error) throw new Error(`Mietverhaeltnis: ${mietverhaeltnis.error.message}`);
    mietverhaeltnisId = mietverhaeltnis.data.id;

    // Ein Mieter fuer A. Die Tabelle hat ihre Zugriffsregel seit Migration
    // 0018; bis dahin lieferte sie jede Abfrage als null Zeilen, und ein Test
    // haette nichts bewiesen. Der Name ist erfunden — bis Stufe B aus ADR 0016
    // steht in der Uebungsdatenbank kein echter.
    const mieter = await dienst.from('mieter').insert({
      benutzer_id: nutzer.a.id, vorname: 'Erfundene', nachname: 'Beispielperson',
    }).select('id').single();
    if (mieter.error) throw new Error(`Mieter: ${mieter.error.message}`);
    mieterId = mieter.data.id;

    const zuordnung = await dienst.from('mietverhaeltnis_mieter').insert({
      mietverhaeltnis_id: mietverhaeltnisId, mieter_id: mieterId, rolle: 'hauptmieter',
    });
    if (zuordnung.error) throw new Error(`Mieterzuordnung: ${zuordnung.error.message}`);


    const vorauszahlung = await dienst.from('vorauszahlung_zeitraum').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnis.data.id,
      gueltig_ab: '2024-01-01', betriebskosten_cent: 12_000, heizkosten_cent: 8_000,
    });
    if (vorauszahlung.error) throw new Error(`Vorauszahlung: ${vorauszahlung.error.message}`);

    // Kaltmiete, seit Migration 0028 eine Zeitreihe (ADR 0075).
    const kaltmiete = await dienst.from('kaltmiete_zeitraum').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnis.data.id,
      gueltig_ab: '2024-01-01', betrag_cent: 65_000,
    }).select('id').single();
    if (kaltmiete.error) throw new Error(`Kaltmiete: ${kaltmiete.error.message}`);
    stufeId = kaltmiete.data.id;

    // Eine mitvermietete Sache und was sie in dieser Stufe kostet.
    // Migration 0056, ADR 0181.
    const sache = await dienst.from('mietsache').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnis.data.id,
      art_code: 'tiefgaragenstellplatz', bezeichnung: 'Nr. 4',
    }).select('id').single();
    if (sache.error) throw new Error(`Mietsache: ${sache.error.message}`);
    mietsacheId = sache.data.id;

    const sachenbetrag = await dienst.from('mietsache_betrag').insert({
      benutzer_id: nutzer.a.id, mietsache_id: sache.data.id,
      stufe_id: kaltmiete.data.id, betrag_cent: 4_500,
    });
    if (sachenbetrag.error) throw new Error(`Mietsachenbetrag: ${sachenbetrag.error.message}`);

    // Personenzahl, seit Migration 0014 mit eigener Zugriffsregel
    // (AGENTS.md Regel 6, ADR 0047).
    const personenzahl = await dienst.from('personenzahl_zeitraum').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnis.data.id,
      gueltig_ab: '2024-01-01', personen_hundertstel: 200,
    });
    if (personenzahl.error) throw new Error(`Personenzahl: ${personenzahl.error.message}`);

    const zweiteEinheit = await dienst.from('einheit').insert({
      benutzer_id: nutzer.a.id, objekt_id: objekt.data.id,
      bezeichnung: 'OG', wohnflaeche_m2: 100,
    }).select('id').single();
    if (zweiteEinheit.error) throw new Error(`Zweite Einheit: ${zweiteEinheit.error.message}`);
    zweiteEinheitId = zweiteEinheit.data.id;

    const zweitesMietverhaeltnis = await dienst.from('mietverhaeltnis').insert({
      benutzer_id: nutzer.a.id, einheit_id: zweiteEinheit.data.id, beginn: '2024-01-01',
    }).select('id').single();
    if (zweitesMietverhaeltnis.error) {
      throw new Error(`Zweites Mietverhaeltnis: ${zweitesMietverhaeltnis.error.message}`);
    }
    zweitesMietverhaeltnisId = zweitesMietverhaeltnis.data.id;

    // Eine freigegebene Fassung eines Dokuments an den Mieter von A, damit die
    // Tabelle aus Migration 0072 im Isolationstest vorkommt (AGENTS.md
    // Regel 6, ADR 0246). Ohne Datei: geprueft wird die Zeile, nicht die
    // Ablage. Freigegeben und nicht als Entwurf, damit auch der Ausloeser
    // gegen das Aendern geprueft werden kann.
    const fassung = await dienst.from('ausgangsfassung').insert({
      benutzer_id: nutzer.a.id, art: 'betriebskostenabrechnung', mietverhaeltnis_id: mietverhaeltnisId,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', zustand: 'geprueft', fassung: 1,
      freigegeben_am: '2025-03-01T10:00:00Z', datei_pfad: ausgangPfad(),
      pruefsumme: 'a'.repeat(64), groesse_bytes: 1000, inhalt: { datum: '2025-03-01' },
    }).select('id').single();
    if (fassung.error) throw new Error(`Ausgangsfassung: ${fassung.error.message}`);
    ausgangsfassungId = fassung.data.id;

    // Bankkonto, Abdeckung, Umsatz und Zahlung, damit die Tabellen aus den
    // Migrationen 0018 und 0019 im Isolationstest vorkommen (AGENTS.md Regel 6,
    // ADR 0061). Die IBAN steht nur maskiert da, wie das Schema es vorsieht.
    const bankkonto = await dienst.from('bankkonto').insert({
      benutzer_id: nutzer.a.id, bezeichnung: 'Mietkonto',
      iban_maskiert: 'DE•• •••• 4412',
    }).select('id').single();
    if (bankkonto.error) throw new Error(`Bankkonto: ${bankkonto.error.message}`);
    bankkontoId = bankkonto.data.id;

    const abdeckung = await dienst.from('kontoabdeckung').insert({
      benutzer_id: nutzer.a.id, bankkonto_id: bankkonto.data.id,
      von: '2024-01-01', bis: '2024-03-31', beleg_id: beleg.data.id,
    });
    if (abdeckung.error) throw new Error(`Abdeckung: ${abdeckung.error.message}`);

    const umsatz = await dienst.from('kontoumsatz').insert({
      benutzer_id: nutzer.a.id, bankkonto_id: bankkonto.data.id,
      buchungstag: '2024-02-01', betrag_cent: 23_000, herkunft: 'datei',
      quelle_kennung: 'isolationstest-1', verwendungszweck: 'Nebenkosten Februar',
      beleg_id: beleg.data.id,
    }).select('id').single();
    if (umsatz.error) throw new Error(`Kontoumsatz: ${umsatz.error.message}`);
    kontoumsatzId = umsatz.data.id;

    const zahlung = await dienst.from('zahlung').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnis.data.id,
      datum: '2024-02-01', betrag_cent: 23_000, art: 'nebenkosten',
      herkunft: 'kontoumsatz', kontoumsatz_id: umsatz.data.id,
    });
    if (zahlung.error) throw new Error(`Zahlung: ${zahlung.error.message}`);

    // Umlagepraxis, gelesene Abrechnung und ihre Positionen, damit die drei
    // Tabellen aus Migration 0039 im Isolationstest vorkommen (AGENTS.md
    // Regel 6, ADR 0099).
    //
    // Eine eigene Kostenart von A. Das Schema sieht sie seit 0001 vor
    // (unique (benutzer_id, code), benutzer_id null = Systemkatalog), und sie
    // ist der zweite Elternteil der Umlagepraxis — derjenige, den man vergisst.
    const eigeneKostenart = await dienst.from('kostenart').insert({
      benutzer_id: nutzer.a.id, code: 'isolationstest_eigene',
      bezeichnung: 'Eigene Kostenart im Isolationstest',
    }).select('id').single();
    if (eigeneKostenart.error) throw new Error(`Eigene Kostenart: ${eigeneKostenart.error.message}`);
    eigeneKostenartId = eigeneKostenart.data.id;

    const objektB = await dienst.from('objekt').insert({
      benutzer_id: nutzer.b.id, bezeichnung: 'Haus von B', strasse: 'Andere Str.',
      hausnummer: '2', plz: '54321', ort: 'Anderstadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    if (objektB.error) throw new Error(`Objekt B: ${objektB.error.message}`);
    objektIdB = objektB.data.id;

    const praxis = await dienst.from('umlagepraxis').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: kostenart.data.id,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', herkunft: 'eigene_abrechnung',
      quelle_beleg_id: belegId, begruendung: 'So stand es auf der Abrechnung 2023.',
    }).select('id').single();
    if (praxis.error) throw new Error(`Umlagepraxis: ${praxis.error.message}`);
    umlagepraxisId = praxis.data.id;

    // Ein Wegfall der Umlagepraxis, damit die Tabelle aus Migration 0082 im
    // Isolationstest vorkommt (AGENTS.md Regel 6, ADR 0263). Das neue Haus
    // bleibt leer: A hat hier nur eines, und geprueft wird der Zugriff auf
    // die Zeile, nicht ihr Grund.
    const wegfall = await dienst.from('umlagepraxis_wegfall').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: kostenart.data.id,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', beleg_id: belegId, neues_objekt_id: null,
    }).select('id').single();
    if (wegfall.error) throw new Error(`Wegfall der Umlagepraxis: ${wegfall.error.message}`);
    wegfallId = wegfall.data.id;

    // Ein Vorwegabzug fuer A: 200,00 EUR der Muellkosten entfallen auf den
    // Laden im Erdgeschoss, belegt durch dessen eigene Rechnung. ADR 0148.
    const abzug = await dienst.from('vorwegabzug').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: kostenart.data.id,
      jahr: 2024, betrag_cent: 20_000, quelle: 'eigene_rechnung',
      bemerkung: 'Der Laden hat einen eigenen Muellvertrag.',
    });
    if (abzug.error) throw new Error(`Vorwegabzug: ${abzug.error.message}`);

    // Selbst abgelesene Wassermengen fuer A: 42,5 Kubikmeter in der Wohnung,
    // 50 am Hauptzaehler. ADR 0289, Migration 0092.
    const mengen = await dienst.from('verbrauchsmenge').insert([
      { benutzer_id: nutzer.a.id, objekt_id: objektId, jahr: 2024, einheit_id: einheitsId, menge_liter: 42_500 },
      { benutzer_id: nutzer.a.id, objekt_id: objektId, jahr: 2024, einheit_id: null, menge_liter: 50_000 },
    ]);
    if (mengen.error) throw new Error(`Verbrauchsmengen: ${mengen.error.message}`);

    // Ein Vermerk an der Wohnung von A: zwei Kellerraeume, ohne Betrag.
    // ADR 0339, Migration 0110.
    const vermerk = await dienst.from('einheit_vermerk').insert({
      benutzer_id: nutzer.a.id, einheit_id: einheitsId, art_code: 'keller', anzahl: 2, beleg_id: belegId,
    });
    if (vermerk.error) throw new Error(`Vermerk: ${vermerk.error.message}`);

    // Die Nummer des Messdienstes an der Wohnung von A, mit seiner Firma.
    // ADR 0340, Punkt 2, Migration 0112.
    const messdienstnummer = await dienst.from('einheit_messdienstnummer').insert({
      benutzer_id: nutzer.a.id, einheit_id: einheitsId, firma: 'Musterdienst GmbH', nummer: '05', beleg_id: belegId,
    });
    if (messdienstnummer.error) throw new Error(`Messdienstnummer: ${messdienstnummer.error.message}`);

    const abrechnung = await dienst.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId,
      einheit_id: einheitsId, zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31',
      gesamtflaeche_m2: 100, bezugsgroesse_einheit_m2: 100,
      vorauszahlung_cent: 120_000, saldo_cent: 4_500,
    }).select('id').single();
    if (abrechnung.error) throw new Error(`Eigene Abrechnung: ${abrechnung.error.message}`);
    eigeneAbrechnungId = abrechnung.data.id;

    const abrechnungsposition = await dienst.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_id: abrechnung.data.id,
      kostenart_text: 'Heizung', kostenart_id: kostenart.data.id,
      schluessel_text: '30 % nach Flaeche, 70 % nach Verbrauch',
      schluessel: 'externe_abrechnung', grundanteil_hundertstel: 3000,
      gesamt_cent: 100_000, betrag_einheit_cent: 100_000,
      bezugsgroesse_text: '100,00 m2',
    }).select('id').single();
    if (abrechnungsposition.error) {
      throw new Error(`Abrechnungsposition: ${abrechnungsposition.error.message}`);
    }
    abrechnungspositionId = abrechnungsposition.data.id;

    // Dieselbe Zuordnung in der Tabelle aus Migration 0063, damit sie im
    // Isolationstest vorkommt (AGENTS.md Regel 6, ADR 0215).
    const kostenartZuordnung = await dienst.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_position_id: abrechnungspositionId,
      kostenart_id: kostenart.data.id,
    });
    if (kostenartZuordnung.error) throw new Error(`Zuordnung der Position: ${kostenartZuordnung.error.message}`);

    // Kaufpreis und ein Darlehen, damit die zwei Tabellen aus Migration 0040
    // im Isolationstest vorkommen (AGENTS.md Regel 6, ADR 0109). Erfundene
    // Zahlen; was ein fremdes Haus gekostet hat und was darauf lastet, gehoert
    // zu den Angaben, die am wenigsten nach draussen duerfen.
    const anschaffung = await dienst.from('anschaffung').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId,
      kaufpreis_cent: 30_000_000, nebenkosten_cent: 3_000_000, gekauft_am: '2020-01-01',
    }).select('id').single();
    if (anschaffung.error) throw new Error(`Anschaffung: ${anschaffung.error.message}`);
    anschaffungId = anschaffung.data.id;

    const darlehen = await dienst.from('darlehen').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bezeichnung: 'Hausbank',
      darlehenssumme_cent: 24_000_000, auszahlung_am: '2020-01-01', zins_hundertstel: 300,
      rate_monat_cent: 100_000, restschuld_cent: 20_000_000, restschuld_am: '2024-12-31',
    }).select('id').single();
    if (darlehen.error) throw new Error(`Darlehen: ${darlehen.error.message}`);
    darlehenId = darlehen.data.id;

    const anpassung = await dienst.from('mietanpassung').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnisId,
      anlass: 'mieterhoehung', gilt_ab: '2025-07-01',
      kaltmiete_alt_cent: 90_000, kaltmiete_neu_cent: 95_000,
      zustimmung: 'offen',
    }).select('id').single();
    if (anpassung.error) throw new Error(`Mietanpassung: ${anpassung.error.message}`);
    mietanpassungId = anpassung.data.id;

    alsA = await melde(nutzer.a.email, nutzer.a.passwort);
    alsB = await melde(nutzer.b.email, nutzer.b.passwort);

    // Die Belegdatei legt A selbst ab, nicht der Dienstschluessel. Sonst waere
    // die insert-Regel des Buckets nie durchlaufen und der Test wuerde nur die
    // Leseseite pruefen.
    const abgelegt = await alsA.storage
      .from('belege')
      .upload(belegPfad, new Blob([BELEGINHALT], { type: 'application/pdf' }), {
        contentType: 'application/pdf',
      });
    if (abgelegt.error) {
      throw new Error(
        `Belegdatei ablegen: ${abgelegt.error.message}\n` +
          'Fehlt der Bucket "belege", ist Migration 0011 nicht angewendet.',
      );
    }

    // Die Datei zur freigegebenen Fassung oben, ebenfalls von A selbst
    // abgelegt: so laeuft die insert-Regel des Buckets `ausgang` mit
    // (Befund M6 der Sicherheitspruefung vom 2026-10-20).
    const ausgangAbgelegt = await alsA.storage
      .from('ausgang')
      .upload(ausgangPfad(), new Blob([BELEGINHALT], { type: 'application/pdf' }), {
        contentType: 'application/pdf',
      });
    if (ausgangAbgelegt.error) {
      throw new Error(
        `Ausgangsdatei ablegen: ${ausgangAbgelegt.error.message}\n` +
          'Fehlt der Bucket "ausgang", ist Migration 0072 nicht angewendet.',
      );
    }
  });

  afterAll(async () => {
    // Storage haengt nicht am Nutzer: das Loeschen des Kontos raeumt die
    // Datenbankzeilen ueber on delete cascade ab, die Datei im Bucket bleibt
    // liegen. Sie wird deshalb ausdruecklich entfernt, und zwar zuerst.
    if (belegPfad) await dienst.storage.from('belege').remove([belegPfad]);
    if (nutzer.a.id) await dienst.storage.from('ausgang').remove([ausgangPfad()]);

    for (const schluessel of ['a', 'b'] as const) {
      if (nutzer[schluessel].id) {
        await dienst.auth.admin.deleteUser(nutzer[schluessel].id);
      }
    }
  });

  it('Nutzer A sieht seine eigene Vorauszahlung', async () => {
    const { data, error } = await alsA.from('vorauszahlung_zeitraum')
      .select('betriebskosten_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betriebskosten_cent).toBe(12_000);
  });

  it('Nutzer B sieht die Vorauszahlung von Nutzer A nicht', async () => {
    // Die Vorauszahlung sagt, was ein fremder Mieter monatlich zahlt. Sie
    // gehoert zu den Angaben, die am wenigsten nach draussen duerfen.
    const { data, error } = await alsB.from('vorauszahlung_zeitraum')
      .select('betriebskosten_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Vorauszahlung an ein fremdes Mietverhältnis hängen', async () => {
    // Ziel ist das zweite Mietverhaeltnis von A, das noch keine Vorauszahlung
    // traegt. Auf dem ersten haette der Exclusion-Constraint auf
    // (mietverhaeltnis_id, gueltigkeit) zugeschlagen, bevor die Zugriffsregel
    // ueberhaupt zum Zug kommt: der Test war damit gruen, ohne die Regel je zu
    // beruehren, und waere auch bei "with check (true)" gruen geblieben.
    //
    // Die alte Begruendung an dieser Stelle, der Fremdschluessel greife ins
    // Leere, weil das Mietverhaeltnis fuer B nicht sichtbar ist, war ausserdem
    // falsch. Postgres prueft Fremdschluessel mit umgangener Zugriffsregel.
    // Siehe ADR 0035 und Migration 0012.
    const { error } = await alsB.from('vorauszahlung_zeitraum').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: zweitesMietverhaeltnisId,
      gueltig_ab: '2024-01-01', betriebskosten_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Vorauszahlung von Nutzer A nicht ändern', async () => {
    const { error } = await alsB.from('vorauszahlung_zeitraum')
      .update({ betriebskosten_cent: 1 })
      .eq('mietverhaeltnis_id', mietverhaeltnisId);
    expect(error).toBeNull(); // Kein Fehler, aber auch keine getroffene Zeile.
    const { data } = await alsA.from('vorauszahlung_zeitraum').select('betriebskosten_cent');
    expect(data![0].betriebskosten_cent).toBe(12_000);
  });

  // --- Kaltmiete (Migration 0028, ADR 0075) ---------------------------------

  it('Nutzer A sieht seine eigene Kaltmiete', async () => {
    const { data, error } = await alsA.from('kaltmiete_zeitraum').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betrag_cent).toBe(65_000);
  });

  it('Nutzer B sieht die Kaltmiete von Nutzer A nicht', async () => {
    // Was ein fremder Mieter an Miete zahlt, gehoert zu den Angaben, die am
    // wenigsten nach draussen duerfen -- wie die Vorauszahlung darueber.
    const { data, error } = await alsB.from('kaltmiete_zeitraum').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Kaltmiete an ein fremdes Mietverhältnis hängen', async () => {
    // Ziel ist das zweite Mietverhaeltnis von A, das noch keine Kaltmiete
    // traegt. Auf dem ersten haette der Exclusion-Constraint auf
    // (mietverhaeltnis_id, gueltigkeit) zugeschlagen, bevor die Zugriffsregel
    // zum Zug kommt -- derselbe Fallstrick wie bei der Vorauszahlung, und dort
    // steht die lange Begruendung.
    const { error } = await alsB.from('kaltmiete_zeitraum').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: zweitesMietverhaeltnisId,
      gueltig_ab: '2024-01-01', betrag_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Kaltmiete von Nutzer A nicht ändern', async () => {
    const { error } = await alsB.from('kaltmiete_zeitraum')
      .update({ betrag_cent: 1 })
      .eq('mietverhaeltnis_id', mietverhaeltnisId);
    expect(error).toBeNull(); // Kein Fehler, aber auch keine getroffene Zeile.
    const { data } = await alsA.from('kaltmiete_zeitraum').select('betrag_cent');
    expect(data![0].betrag_cent).toBe(65_000);
  });

  it('Nutzer A sieht seinen eigenen Betrag je Einheit', async () => {
    const { data, error } = await alsA.from('kostenposition_einheit').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betrag_cent).toBe(10_000);
  });

  it('Nutzer B sieht die Daten von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('kostenposition_einheit').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer A sieht seine eigene Personenzahl', async () => {
    const { data, error } = await alsA.from('personenzahl_zeitraum').select('personen_hundertstel');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].personen_hundertstel).toBe(200);
  });

  it('Nutzer B sieht die Personenzahl von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('personenzahl_zeitraum').select('personen_hundertstel');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Personenzahl an ein fremdes Mietverhaeltnis haengen', async () => {
    const { error } = await alsB.from('personenzahl_zeitraum').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: mietverhaeltnisId,
      gueltig_ab: '2024-01-01', personen_hundertstel: 100,
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer A sieht seine eigene Extraktion', async () => {
    const { data, error } = await alsA.from('beleg_extraktion').select('herkunft, vorschlag');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].herkunft).toBe('xml');
  });

  it('Nutzer B sieht die Extraktion von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('beleg_extraktion').select('herkunft');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // Die Elternpruefung in with check. Postgres prueft Fremdschluessel intern
  // mit umgangener Zugriffsregel; ohne die exists-Unterabfrage koennte B eine
  // eigene Extraktion an den Beleg von A haengen.
  it('Nutzer B kann keine Extraktion an den Beleg von Nutzer A haengen', async () => {
    const { error } = await alsB.from('beleg_extraktion').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegId, herkunft: 'modell',
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann keine Extraktion unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('beleg_extraktion').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, herkunft: 'modell',
    });
    expect(error).not.toBeNull();
  });

  // --- mieter und mietverhaeltnis_mieter, Migration 0018 -------------------
  //
  // Die Regel entsteht, weil die Einrichtung Vor- und Nachname des
  // Hauptmieters als Pflichtfeld abfragt. Sie ist nicht die Erlaubnis, echte
  // Namen einzutragen: das bleibt an Stufe B aus ADR 0016 gebunden, und die
  // Bedingung dafuer — eine einmal geuebte Ruecksicherung — steht aus.

  it('Nutzer A sieht seinen eigenen Mieter', async () => {
    const { data, error } = await alsA.from('mieter').select('vorname, nachname');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].nachname).toBe('Beispielperson');
  });

  it('Nutzer B sieht den Mieter von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('mieter').select('nachname');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Mieter unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('mieter').insert({
      benutzer_id: nutzer.a.id, vorname: 'Fremd', nachname: 'Untergeschoben',
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann den Mieter von Nutzer A nicht aendern', async () => {
    const { error, count } = await alsB.from('mieter')
      .update({ nachname: 'Ueberschrieben' }, { count: 'exact' }).eq('id', mieterId);
    // Kein Fehler, aber auch keine Zeile: `using` blendet sie aus, statt
    // abzuweisen. Dieselbe Form wie bei den anderen Aenderungsversuchen.
    expect(error).toBeNull();
    expect(count).toBe(0);
  });

  it('Nutzer B sieht die Mieterzuordnung von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('mietverhaeltnis_mieter').select('rolle');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // Die Verknuepfungstabelle hat keine eigene benutzer_id. Ihre Regel prueft
  // seit Migration 0018 **beide** Seiten; vorher stand dort nur `using`, und
  // bei `for all` ohne eigenes `with check` gilt derselbe Ausdruck auch beim
  // Schreiben — die Seite des Mieters wurde also nirgends geprueft.
  it('Nutzer B kann kein Mietverhaeltnis an den Mieter von A haengen', async () => {
    const { error } = await alsB.from('mietverhaeltnis_mieter').insert({
      mietverhaeltnis_id: zweitesMietverhaeltnisId, mieter_id: mieterId, rolle: 'mitmieter',
    });
    expect(error).not.toBeNull();
  });

  // Der Fremdschluessel wird intern mit umgangener Zugriffsregel geprueft.
  // Ohne die zweite Haelfte der Regel unterschiede sich "diese Kennung gibt es
  // nicht" von "sie gehoert einem anderen", und das waere eine Auskunft ueber
  // fremden Bestand.
  it('Nutzer B erfaehrt an der Absage nicht, ob die Kennung ein Mieter ist', async () => {
    const erfunden = '00000000-0000-4000-8000-000000000000';
    const mitFremdem = await alsB.from('mietverhaeltnis_mieter').insert({
      mietverhaeltnis_id: zweitesMietverhaeltnisId, mieter_id: mieterId, rolle: 'mitmieter',
    });
    const mitErfundenem = await alsB.from('mietverhaeltnis_mieter').insert({
      mietverhaeltnis_id: zweitesMietverhaeltnisId, mieter_id: erfunden, rolle: 'mitmieter',
    });
    expect(mitFremdem.error).not.toBeNull();
    expect(mitErfundenem.error).not.toBeNull();
    // Beide werden von der Zugriffsregel abgewiesen, nicht die eine von ihr
    // und die andere vom Fremdschluessel.
    expect(mitFremdem.error!.code).toBe(mitErfundenem.error!.code);
  });

  it('Nutzer B sieht auch das Objekt von Nutzer A nicht', async () => {
    // Bis zum 2026-09-14 stand hier `toEqual([])`, und das ging nur gut, weil
    // Nutzer B zufaellig nichts besass. Seit Migration 0039 hat er ein eigenes
    // Haus — es wird fuer den Fall gebraucht, dass er seine Umlagepraxis an die
    // eigene Kostenart von A haengen will, und ohne eigenes Haus liefe jener
    // Versuch schon an der Hauspruefung auf und bewiese ueber die Kostenart
    // nichts.
    //
    // Die Zusage lautet deshalb jetzt, was sie immer meinte: B sieht seines und
    // nicht das von A. Sie haengt damit auch nicht mehr an der Reihenfolge der
    // Faelle — weiter unten legt B ohnehin ein zweites Haus an.
    const { data, error } = await alsB.from('objekt').select('bezeichnung');
    expect(error).toBeNull();
    const namen = (data ?? []).map((o) => o.bezeichnung);
    expect(namen).not.toContain('Isolationstest');
    expect(namen).toContain('Haus von B');
  });

  // Migration 0160 (ADR 0495, Punkt 6): eine Kostenzeile ohne Kostenart, nur
  // neben `nicht_umlagefaehig`. Die Zugriffsregel prueft die Kostenart nur, wo
  // eine steht; Beleg und Objekt prueft sie weiter.
  it('Nutzer A kann eine eigene Kostenzeile ohne Kostenart anlegen, wenn sie nicht umgelegt wird', async () => {
    const { data, error } = await alsA.from('kostenposition').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: null, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-01-01', umlageschluessel: 'nicht_umlagefaehig',
    }).select('id').single();
    expect(error).toBeNull();
    await dienst.from('kostenposition').delete().eq('id', data!.id);
  });

  it('Eine Kostenzeile ohne Kostenart wird nie verteilt', async () => {
    const { error } = await alsA.from('kostenposition').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: null, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-01-01', umlageschluessel: 'wohnflaeche',
    });
    expect(error).not.toBeNull();
    // 23514: die Bedingung kp_ohne_kostenart_nicht_umlagefaehig, nicht die Regel.
    expect(error!.code).toBe('23514');
  });

  // Migration 0161 (ADR 0510, #1763): Einheiten, die bei einer Kostenzeile
  // nicht mitzaehlen. Eine Liste ohne Fremdschluessel; dass jede Einheit eine
  // eigene ist, prueft die Zugriffsregel.
  it('Nutzer A kann eine eigene Einheit von einer Kostenzeile ausnehmen, eine fremde nicht', async () => {
    const zeile = (ohne: string[]) => ({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: systemKostenartId, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-01-01', umlageschluessel: 'personen' as const,
      ohne_einheiten: ohne,
    });
    const eigen = await alsA.from('kostenposition').insert(zeile([zweiteEinheitId])).select('id').single();
    expect(eigen.error).toBeNull();
    await dienst.from('kostenposition').delete().eq('id', eigen.data!.id);

    const fremd = await alsA.from('kostenposition').insert(zeile(['00000000-0000-4000-8000-000000000000']));
    expect(fremd.error).not.toBeNull();
    expect(fremd.error!.code).toBe('42501');
  });

  it('Eine Ausnahme gibt es nur bei einem Schlüssel nach einer Größe, eine Bezeichnung nur bei Anteilen', async () => {
    const basis = {
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: systemKostenartId, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-01-01',
    };
    const direkt = await alsA.from('kostenposition').insert({
      ...basis, umlageschluessel: 'direktzuordnung', einheit_id: einheitsId, ohne_einheiten: [zweiteEinheitId],
    });
    expect(direkt.error?.code).toBe('23514');
    const bezeichnung = await alsA.from('kostenposition').insert({
      ...basis, umlageschluessel: 'wohnflaeche', anteile_bezeichnung: 'Rauchwarnmelder',
    });
    expect(bezeichnung.error?.code).toBe('23514');
  });

  it('Eine Kostenzeile ohne Kostenart und ohne Schlüssel wird abgewiesen (Durchsicht 1, Befund 4)', async () => {
    const { error } = await alsA.from('kostenposition').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: null, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-01-01', umlageschluessel: null,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  it('Nutzer B kann keine Kostenzeile ohne Kostenart an den Beleg von Nutzer A hängen', async () => {
    const { error } = await alsB.from('kostenposition').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegId, objekt_id: objektId, kostenart_id: null, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-01-01', umlageschluessel: 'nicht_umlagefaehig',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  // Frueher stand hier einheit_id: nutzer.a.id, also eine Nutzerkennung statt
  // einer Einheitenkennung. Der Einfuegeversuch scheiterte damit am
  // Fremdschluessel und nicht an der Zugriffsregel: der Fall waere auch bei
  // "with check (true)" gruen geblieben und konnte gar nicht rot werden.
  it('Nutzer B kann keinen Betrag unter fremder Kennung einfügen', async () => {
    const { error } = await alsB.from('kostenposition_einheit').insert({
      benutzer_id: nutzer.a.id,
      kostenposition_id: positionsId,
      einheit_id: einheitsId,
      betrag_cent: 1,
    });
    expect(error).not.toBeNull();
    // Nachweis, dass es die Regel war und nicht ein Fremdschluessel: Postgres
    // meldet einen Verstoss gegen row-level security mit dem Code 42501.
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann sich nicht an eine fremde Kostenzeile anhängen', async () => {
    // Eigene Kennung, aber Kostenzeile und Wohnung aus fremdem Bestand. Das ist
    // der eigentliche Pruefstein, denn die Regel sah frueher nur benutzer_id an.
    //
    // Gezielt auf die zweite Wohnung: mit einheitsId waere die Kombination
    // (kostenposition_id, einheit_id) dieselbe wie die von A, und die
    // unique-Bedingung haette den Versuch abgewiesen, bevor die Zugriffsregel
    // gefragt wurde. Der Test war damit gruen, ohne etwas zu beweisen. Seit
    // Migration 0012 prueft with check beide Eltern; siehe ADR 0035.
    const { error } = await alsB.from('kostenposition_einheit').insert({
      benutzer_id: nutzer.b.id,
      kostenposition_id: positionsId,
      einheit_id: zweiteEinheitId,
      betrag_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann den Betrag von Nutzer A nicht ändern', async () => {
    const { data, error } = await alsB
      .from('kostenposition_einheit')
      .update({ betrag_cent: 1 })
      .eq('kostenposition_id', positionsId)
      .select();
    expect(error).toBeNull();
    expect(data).toEqual([]);
    // Gegenprobe am Bestand: der Wert von A ist unveraendert.
    const nachher = await dienst
      .from('kostenposition_einheit')
      .select('betrag_cent')
      .eq('kostenposition_id', positionsId);
    expect(nachher.data![0].betrag_cent).toBe(10_000);
  });

  it('Nutzer B kann den Betrag von Nutzer A nicht löschen', async () => {
    await alsB.from('kostenposition_einheit').delete().eq('kostenposition_id', positionsId);
    const nachher = await dienst
      .from('kostenposition_einheit')
      .select('betrag_cent')
      .eq('kostenposition_id', positionsId);
    expect(nachher.data).toHaveLength(1);
  });

  it('Ein nicht angemeldeter Zugriff liefert nichts', async () => {
    const ohneAnmeldung = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohneAnmeldung.from('kostenposition_einheit').select('betrag_cent');
    expect(data ?? []).toEqual([]);
    // Seit Migration 0136 schon am fehlenden Recht (Entscheidung 8).
    expect(error?.code).toBe('42501');
  });

  // Migration 0090 (ADR 0291): je Kostenzeile und Wohnung ein Betrag, oder
  // einer je Nutzungszeitraum, ohne Ueberschneidung. Die Eindeutigkeit ist
  // ein Ausschluss geworden und meldet sich deshalb als 23P01 statt 23505.
  it('Dieselbe Wohnung zweimal ohne Nutzungszeitraum weist die Datenbank ab', async () => {
    const doppelt = await alsA.from('kostenposition_einheit').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: positionsId, einheit_id: einheitsId, betrag_cent: 1,
    });
    expect(doppelt.error).not.toBeNull();
    expect(doppelt.error!.code).toBe('23P01');
  });

  it('Dieselbe Wohnung je Nutzungszeitraum geht, sich ueberschneidend nicht', async () => {
    const zwei = await alsA.from('kostenposition_einheit').insert([
      { benutzer_id: nutzer.a.id, kostenposition_id: positionsId, einheit_id: zweiteEinheitId, betrag_cent: 1,
        nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30' },
      { benutzer_id: nutzer.a.id, kostenposition_id: positionsId, einheit_id: zweiteEinheitId, betrag_cent: 1,
        nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' },
    ]);
    expect(zwei.error).toBeNull();

    const ueber = await alsA.from('kostenposition_einheit').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: positionsId, einheit_id: zweiteEinheitId, betrag_cent: 1,
      nutzung_von: '2024-06-30', nutzung_bis: '2024-07-01',
    });
    expect(ueber.error).not.toBeNull();
    expect(ueber.error!.code).toBe('23P01');

    const halb = await alsA.from('kostenposition_einheit').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: positionsId, einheit_id: zweiteEinheitId, betrag_cent: 1,
      nutzung_von: '2025-01-01',
    });
    expect(halb.error).not.toBeNull();
    expect(halb.error!.code).toBe('23514');

    await dienst.from('kostenposition_einheit').delete()
      .eq('kostenposition_id', positionsId).eq('einheit_id', zweiteEinheitId);
  });

  // ===========================================================================
  // Beleg und Kostenposition, Zugriffsregeln aus Migration 0011
  //
  // Diese beiden Tabellen tragen den Belegweg. beleg fuehrt Lieferant,
  // Rechnungsnummer und Betrag, kostenposition die abrechenbaren Zeilen daraus.
  // Beides gehoert zu den Angaben, die am wenigsten nach draussen duerfen: aus
  // ihnen laesst sich ablesen, welche Handwerker an welchem Haus waren und was
  // sie gekostet haben.
  // ===========================================================================

  it('Nutzer A sieht seinen eigenen Beleg', async () => {
    const { data, error } = await alsA.from('beleg').select('bruttobetrag_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].bruttobetrag_cent).toBe(10_000);
  });

  it('Nutzer B sieht den Beleg von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('beleg').select('bruttobetrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Beleg unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('beleg').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bruttobetrag_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keinen Beleg an ein fremdes Objekt haengen', async () => {
    // Eigene Kennung, fremdes Objekt. Die Regel sieht nur benutzer_id an, also
    // ist dieser Fall der eigentliche Pruefstein: abgewiesen wird er vom
    // Fremdschluessel, weil das Objekt fuer B nicht sichtbar ist.
    const { error } = await alsB.from('beleg').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, bruttobetrag_cent: 1,
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann den Beleg von Nutzer A nicht aendern', async () => {
    const { data, error } = await alsB
      .from('beleg')
      .update({ bruttobetrag_cent: 1, datei_pfad: 'fremd/pfad.pdf' })
      .eq('id', belegId)
      .select();
    expect(error).toBeNull(); // Kein Fehler, aber auch keine getroffene Zeile.
    expect(data).toEqual([]);
    const nachher = await dienst.from('beleg').select('bruttobetrag_cent').eq('id', belegId);
    expect(nachher.data![0].bruttobetrag_cent).toBe(10_000);
  });

  // --- Seiten eines Dokuments, ADR 0087 --------------------------------------
  //
  // Seit Migration 0034 kann ein Beleg ueber `teil_von` auf einen anderen
  // zeigen. Das ist ein Verweis auf dieselbe Tabelle, und damit ein Weg, an
  // fremde Zeilen heranzukommen: haengte B sein Blatt an den Kopf von A, stuende
  // sein Blatt in A's Dokument und seine Werte gingen in A's vereinigte Lesung
  // ein. Die Elternpruefung aus ADR 0035 verhindert das, seit 0035 ohne
  // Rekursion.

  it('Nutzer B kann sein Blatt nicht an den Beleg von Nutzer A haengen', async () => {
    const { error } = await alsB.from('beleg').insert({
      benutzer_id: nutzer.b.id, teil_von: belegId, seite: 2, bruttobetrag_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann einen eigenen Beleg nicht nachtraeglich anhaengen', async () => {
    const eigener = await alsB.from('beleg')
      .insert({ benutzer_id: nutzer.b.id, bruttobetrag_cent: 1 })
      .select('id').single();
    expect(eigener.error).toBeNull();

    const { data, error } = await alsB.from('beleg')
      .update({ teil_von: belegId, seite: 2 })
      .eq('id', eigener.data!.id)
      .select();
    // Die Regel greift in `with check`: die Zeile ist B's eigene, der Kopf ist
    // es nicht.
    expect(error === null ? data : []).toEqual([]);

    await dienst.from('beleg').delete().eq('id', eigener.data!.id);
  });

  it('Nutzer A kann sein eigenes Blatt an seinen eigenen Kopf haengen', async () => {
    // Die Gegenprobe: die Regel sperrt nicht den erlaubten Fall. Ohne sie
    // waere der Test oben auch dann gruen, wenn gar nichts mehr ginge — und
    // genau so war es zwischen Migration 0034 und 0035, wo die Regel sich
    // selbst aufrief und jeden Insert abwies.
    const blatt = await alsA.from('beleg')
      .insert({ benutzer_id: nutzer.a.id, objekt_id: objektId, teil_von: belegId, seite: 2 })
      .select('id, teil_von, seite').single();
    expect(blatt.error).toBeNull();
    expect(blatt.data!.teil_von).toBe(belegId);
    expect(blatt.data!.seite).toBe(2);

    // Und der Kopf nimmt seine Seiten mit, wenn er geht.
    await dienst.from('beleg').delete().eq('id', blatt.data!.id);
  });

  it('Nutzer B kann den Beleg von Nutzer A nicht loeschen', async () => {
    await alsB.from('beleg').delete().eq('id', belegId);
    const nachher = await dienst.from('beleg').select('id').eq('id', belegId);
    expect(nachher.data).toHaveLength(1);
  });

  // --- Der Entwurf am Beleg, Migration 0079 ----------------------------------
  //
  // Keine neue Tabelle: `beleg_eigene` deckt die Spalte. Geprueft wird es
  // trotzdem, weil im Entwurf Betraege und Lieferanten stehen, bevor jemand
  // sie bestaetigt hat. Dazu die beiden Zusagen, die nur die Datenbank haelt:
  // die Bestaetigung raeumt ihn weg, und neben einer Bestaetigung gibt es
  // keinen. ADR 0255.

  const ENTWURF = { lieferant: 'Isolationstest', bruttobetrag_cent: 11_851, positionen: [] };

  it('Nutzer A legt an seinem Beleg einen Entwurf ab und liest ihn', async () => {
    const gesetzt = await alsA.from('beleg')
      .update({ entwurf: ENTWURF, entwurf_geaendert_am: new Date().toISOString() })
      .eq('id', belegId).select('entwurf').single();
    expect(gesetzt.error).toBeNull();
    expect(gesetzt.data!.entwurf).toEqual(ENTWURF);
  });

  it('Nutzer B sieht den Entwurf von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('beleg').select('entwurf').eq('id', belegId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Entwurf an den Beleg von Nutzer A schreiben', async () => {
    const { data, error } = await alsB.from('beleg')
      .update({ entwurf: { lieferant: 'fremd' }, entwurf_geaendert_am: new Date().toISOString() })
      .eq('id', belegId).select();
    expect(error === null ? data : []).toEqual([]);
    const nachher = await dienst.from('beleg').select('entwurf').eq('id', belegId).single();
    expect(nachher.data!.entwurf).toEqual(ENTWURF);
  });

  it('Die Bestaetigung raeumt den Entwurf weg, und daneben nimmt die Datenbank keinen an', async () => {
    const eigener = await dienst.from('beleg').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bruttobetrag_cent: 11_851,
      entwurf: ENTWURF, entwurf_geaendert_am: new Date().toISOString(),
    }).select('id').single();
    expect(eigener.error).toBeNull();
    const id = eigener.data!.id;

    const bestaetigt = await alsA.from('beleg').update({ vom_nutzer_geprueft: true })
      .eq('id', id).select('entwurf, entwurf_geaendert_am').single();
    expect(bestaetigt.error).toBeNull();
    expect(bestaetigt.data).toEqual({ entwurf: null, entwurf_geaendert_am: null });

    const daneben = await alsA.from('beleg')
      .update({ entwurf: ENTWURF, entwurf_geaendert_am: new Date().toISOString() })
      .eq('id', id);
    expect(daneben.error?.code).toBe('23514');

    await dienst.from('beleg').delete().eq('id', id);
  });

  it('Ein Entwurf ist ein Objekt und hat seinen Zeitpunkt', async () => {
    const liste = await alsA.from('beleg')
      .update({ entwurf: [], entwurf_geaendert_am: new Date().toISOString() }).eq('id', belegId);
    expect(liste.error?.code).toBe('23514');
    const ohneZeit = await alsA.from('beleg').update({ entwurf: ENTWURF, entwurf_geaendert_am: null }).eq('id', belegId);
    expect(ohneZeit.error?.code).toBe('23514');

    // Aufraeumen: die Faelle danach kennen den Beleg ohne Entwurf.
    await dienst.from('beleg').update({ entwurf: null, entwurf_geaendert_am: null }).eq('id', belegId);
  });

  // --- Der Name von Hand, Migration 0087 -------------------------------------
  //
  // Keine neue Tabelle: `beleg_eigene` deckt die Spalte. Geprueft wird es,
  // weil ein Name den eines Mieters tragen kann. Dazu die Zusage, die nur die
  // Datenbank haelt: nie leer. ADR 0277.

  it('Nutzer A gibt seinem Beleg einen Namen von Hand, und Nutzer B kann ihn weder lesen noch setzen', async () => {
    const gesetzt = await alsA.from('beleg').update({ name_von_hand: 'Mietvertrag Isolationstest' })
      .eq('id', belegId).select('name_von_hand').single();
    expect(gesetzt.error).toBeNull();
    expect(gesetzt.data!.name_von_hand).toBe('Mietvertrag Isolationstest');

    const gelesen = await alsB.from('beleg').select('name_von_hand').eq('id', belegId);
    expect(gelesen.error).toBeNull();
    expect(gelesen.data).toEqual([]);

    const fremd = await alsB.from('beleg').update({ name_von_hand: 'fremd' }).eq('id', belegId).select();
    expect(fremd.error === null ? fremd.data : []).toEqual([]);
    const nachher = await dienst.from('beleg').select('name_von_hand').eq('id', belegId).single();
    expect(nachher.data!.name_von_hand).toBe('Mietvertrag Isolationstest');
  });

  it('Ein Name von Hand ist nie leer und nie nur Leerraum', async () => {
    for (const leer of ['', '   ']) {
      const abgewiesen = await alsA.from('beleg').update({ name_von_hand: leer }).eq('id', belegId);
      expect(abgewiesen.error?.code).toBe('23514');
    }
    // Aufraeumen: null heisst "nach der Regel".
    const zurueck = await alsA.from('beleg').update({ name_von_hand: null }).eq('id', belegId);
    expect(zurueck.error).toBeNull();
  });

  it('Nutzer A sieht seine eigene Kostenposition', async () => {
    const { data, error } = await alsA.from('kostenposition').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betrag_cent).toBe(10_000);
  });

  it('Nutzer B sieht die Kostenposition von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('kostenposition').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann sich nicht an einen fremden Beleg haengen', async () => {
    const kostenart = await dienst.from('kostenart')
      .select('id').is('benutzer_id', null).eq('code', 'heizung').single();
    const { error } = await alsB.from('kostenposition').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegId, objekt_id: objektId,
      kostenart_id: kostenart.data!.id, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'wohnflaeche',
    });
    expect(error).not.toBeNull();
  });

  // ===========================================================================
  // Der Bucket, Regeln aus Migration 0011
  //
  // Storage hat ein eigenes Regelsystem, unabhaengig von dem der Tabellen. Eine
  // dichte Tabelle beweist deshalb nichts ueber den Bucket. ADR 0007 Punkt 4:
  // "offen waere ein Datenleck mit Mietvertraegen und Rechnungen".
  //
  // Die Trennung haengt am Pfad, {benutzer_id}/... Alle Faelle unten greifen
  // deshalb denselben Pfad an, aus dem falschen Konto.
  // ===========================================================================

  it('Nutzer A kann seine Belegdatei wieder lesen', async () => {
    const { data, error } = await alsA.storage.from('belege').download(belegPfad);
    expect(error).toBeNull();
    expect(await data!.text()).toContain('Isolationstest');
  });

  it('Nutzer B kann die Belegdatei von Nutzer A nicht lesen', async () => {
    const { data, error } = await alsB.storage.from('belege').download(belegPfad);
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it('Nutzer B kann den Ordner von Nutzer A nicht auflisten', async () => {
    // Auch die blosse Auskunft, dass es dort Dateien gibt, ist eine Auskunft:
    // der Dateiname traegt die Objekt- und die Belegkennung.
    const { data, error } = await alsB.storage.from('belege').list(nutzer.a.id);
    expect(error).toBeNull();
    expect(data ?? []).toEqual([]);
  });

  it('Nutzer B kann keine Datei in den Ordner von Nutzer A legen', async () => {
    const { error } = await alsB.storage
      .from('belege')
      .upload(`${nutzer.a.id}/${objektId}/untergeschoben.pdf`,
        new Blob([BELEGINHALT], { type: 'application/pdf' }),
        { contentType: 'application/pdf' });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann die Belegdatei von Nutzer A nicht ueberschreiben', async () => {
    const { error } = await alsB.storage
      .from('belege')
      .upload(belegPfad, new Blob(['ersetzt'], { type: 'application/pdf' }), {
        contentType: 'application/pdf',
        upsert: true,
      });
    expect(error).not.toBeNull();
    // Gegenprobe am Bestand: der Inhalt von A ist unveraendert.
    const nachher = await alsA.storage.from('belege').download(belegPfad);
    expect(await nachher.data!.text()).toContain('Isolationstest');
  });

  it('Nutzer B kann die Belegdatei von Nutzer A nicht loeschen', async () => {
    await alsB.storage.from('belege').remove([belegPfad]);
    // remove meldet keinen Fehler, wenn nichts getroffen wurde. Der Nachweis
    // liegt deshalb im Bestand, nicht in der Rueckgabe.
    const nachher = await alsA.storage.from('belege').download(belegPfad);
    expect(nachher.error).toBeNull();
  });

  it('Ein nicht angemeldeter Zugriff auf die Belegdatei scheitert', async () => {
    const ohneAnmeldung = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohneAnmeldung.storage.from('belege').download(belegPfad);
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  // --- Der Bucket `ausgang`, Migration 0072 ----------------------------------
  //
  // Dort liegen die Abrechnungen an die Mieter, mit Namen, Anschriften und
  // Betraegen. Bis zum 2026-10-20 prueften die Faelle oben nur `belege`; eine
  // Migration, die die Regeln von `ausgang` lockert, waere gruen geblieben
  // (Befund M6 der Sicherheitspruefung). Dieselben Angriffe, dazu einer, den
  // es nur hier gibt: die Datei einer freigegebenen Fassung loescht auch A
  // nicht.

  it('Nutzer A kann die Datei seiner Fassung lesen', async () => {
    const { data, error } = await alsA.storage.from('ausgang').download(ausgangPfad());
    expect(error).toBeNull();
    expect(await data!.text()).toContain('Isolationstest');
  });

  it('Nutzer B kann die Datei einer Fassung von A nicht lesen', async () => {
    const { data, error } = await alsB.storage.from('ausgang').download(ausgangPfad());
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it('Nutzer B kann den Ausgangsordner von Nutzer A nicht auflisten', async () => {
    const { data, error } = await alsB.storage.from('ausgang').list(`${nutzer.a.id}/abrechnung`);
    expect(error).toBeNull();
    expect(data ?? []).toEqual([]);
  });

  it('Nutzer B kann keine Datei in den Ausgangsordner von A legen', async () => {
    const { error } = await alsB.storage
      .from('ausgang')
      .upload(`${nutzer.a.id}/abrechnung/untergeschoben.pdf`,
        new Blob([BELEGINHALT], { type: 'application/pdf' }),
        { contentType: 'application/pdf' });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann die Datei einer Fassung von A nicht ueberschreiben', async () => {
    const { error } = await alsB.storage
      .from('ausgang')
      .upload(ausgangPfad(), new Blob(['ersetzt'], { type: 'application/pdf' }), {
        contentType: 'application/pdf',
        upsert: true,
      });
    expect(error).not.toBeNull();
    const nachher = await alsA.storage.from('ausgang').download(ausgangPfad());
    expect(await nachher.data!.text()).toContain('Isolationstest');
  });

  it('Nutzer B kann die Datei einer Fassung von A nicht loeschen', async () => {
    await alsB.storage.from('ausgang').remove([ausgangPfad()]);
    // remove meldet nichts, wenn nichts getroffen wurde: Nachweis am Bestand.
    const nachher = await alsA.storage.from('ausgang').download(ausgangPfad());
    expect(nachher.error).toBeNull();
  });

  it('Auch Nutzer A loescht die Datei einer freigegebenen Fassung nicht', async () => {
    // Regel "ausgang loeschen nur eigene entwuerfe": die Fassung oben ist
    // `geprueft`, ihre Datei ist damit das, was an den Mieter ging.
    await alsA.storage.from('ausgang').remove([ausgangPfad()]);
    const nachher = await alsA.storage.from('ausgang').download(ausgangPfad());
    expect(nachher.error).toBeNull();
  });

  it('Ein nicht angemeldeter Zugriff auf eine Ausgangsdatei scheitert', async () => {
    const ohneAnmeldung = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohneAnmeldung.storage.from('ausgang').download(ausgangPfad());
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  // ===========================================================================
  // Einheit und Mietverhaeltnis, Zugriffsregeln aus Migration 0012
  //
  // Beide waren bis dahin ohne Regel und lieferten null Zeilen. Sie kommen
  // hinzu, weil vorauszahlung_zeitraum ohne sie nicht zu berichtigen war: eine
  // Unterabfrage auf eine Tabelle ohne Regel ist immer leer. Siehe ADR 0035.
  //
  // mietverhaeltnis traegt Kaltmiete und Kaution. Das gehoert zu den Angaben,
  // die am wenigsten nach draussen duerfen.
  // ===========================================================================

  it('Nutzer A sieht seine eigenen Wohnungen', async () => {
    const { data, error } = await alsA.from('einheit').select('bezeichnung');
    expect(error).toBeNull();
    expect(data?.map((e) => e.bezeichnung).sort()).toEqual(['EG', 'OG']);
  });

  it('Nutzer B sieht die Wohnungen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('einheit').select('bezeichnung');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Wohnung in ein fremdes Objekt legen', async () => {
    const { error } = await alsB.from('einheit').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId,
      bezeichnung: 'Untergeschoben', wohnflaeche_m2: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer A sieht sein eigenes Mietverhältnis', async () => {
    // kaution_cent statt kaltmiete_cent: die Kaltmiete ist mit Migration 0028
    // in eine eigene Zeitreihe gewandert, die Kaution bleibt am Vertrag.
    const { data, error } = await alsA.from('mietverhaeltnis').select('kaution_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(2);
  });

  it('Nutzer B sieht das Mietverhältnis von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('mietverhaeltnis').select('kaution_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann kein Mietverhältnis an eine fremde Wohnung hängen', async () => {
    const { error } = await alsB.from('mietverhaeltnis').insert({
      benutzer_id: nutzer.b.id, einheit_id: zweiteEinheitId, beginn: '2030-01-01',
    });
    // Beginn 2030, damit der Exclusion-Constraint auf (einheit_id, gueltigkeit)
    // nicht vorher zuschlaegt. Abgewiesen werden soll die Zugriffsregel, nicht
    // eine Terminueberschneidung.
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann das Mietverhältnis von Nutzer A nicht ändern', async () => {
    const { data, error } = await alsB
      .from('mietverhaeltnis')
      .update({ kaution_cent: 1 })
      .eq('id', mietverhaeltnisId)
      .select();
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // --- Woher ein Mietverhältnis kommt, Migration 0038 und ADR 0092 -----------
  //
  // Seit der Übernahme eines gelesenen Mietvertrags zeigt `beleg_id` auf das
  // Blatt, aus dem das Mietverhältnis entstanden ist. Das ist ein zweiter Weg
  // an fremde Zeilen heran: zeigte B sein eigenes Mietverhältnis auf den Beleg
  // von A, sagte er damit aus, dieser fremde Vertrag gehöre ihm — und der
  // Prüfbildschirm zeigte ihm dessen Blatt.
  //
  // Die Elternprüfung nach ADR 0035 hält dagegen. Anders als bei `teil_von`
  // gibt es hier keine Rekursion: die Regel sitzt auf `mietverhaeltnis`, die
  // Unterabfrage geht auf `beleg`.

  /**
   * Ein eigenes Haus mit einer Wohnung für B. Der Aufrufer räumt die Wohnung
   * weg, das Haus bleibt. Jedes an eigener Hausnummer: seit Migration 0145
   * trägt eine Anschrift an derselben Stelle nur ein Haus (ADR 0416).
   */
  let eigeneHausnummer = 1;
  async function eigeneWohnungFuerB(): Promise<string> {
    eigeneHausnummer += 1;
    const objekt = await alsB.from('objekt').insert({
      benutzer_id: nutzer.b.id, bezeichnung: 'Eigenes Haus', strasse: 'Eigenstr.',
      hausnummer: String(eigeneHausnummer), plz: '54321', ort: 'Eigenstadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    expect(objekt.error).toBeNull();

    const einheit = await alsB.from('einheit').insert({
      benutzer_id: nutzer.b.id, objekt_id: objekt.data!.id,
      bezeichnung: 'Eigene Wohnung', wohnflaeche_m2: 80,
    }).select('id, objekt_id').single();
    expect(einheit.error).toBeNull();
    return einheit.data!.id;
  }

  it('Nutzer B kann sein Mietverhältnis nicht auf den Beleg von Nutzer A zeigen lassen', async () => {
    const einheitId = await eigeneWohnungFuerB();

    const { error } = await alsB.from('mietverhaeltnis').insert({
      benutzer_id: nutzer.b.id, einheit_id: einheitId, beginn: '2030-01-01',
      beleg_id: belegId,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');

    await dienst.from('einheit').delete().eq('id', einheitId);
  });

  // ADR 0346, Migration 0113: die Verbindung einer Garage zur Wohnung ist der
  // dritte Verweis mit Eigentuemer (ADR 0192, Punkt 4).
  it('Nutzer B kann sein Mietverhältnis nicht mit dem von Nutzer A verbinden', async () => {
    const einheitId = await eigeneWohnungFuerB();

    const neu = await alsB.from('mietverhaeltnis').insert({
      benutzer_id: nutzer.b.id, einheit_id: einheitId, beginn: '2030-01-01', verbunden_mit: mietverhaeltnisId,
    });
    expect(neu.error).not.toBeNull();
    expect(neu.error!.code).toBe('42501');

    const eigenes = await alsB.from('mietverhaeltnis')
      .insert({ benutzer_id: nutzer.b.id, einheit_id: einheitId, beginn: '2030-01-01' })
      .select('id').single();
    expect(eigenes.error).toBeNull();
    const { data, error } = await alsB.from('mietverhaeltnis').update({ verbunden_mit: mietverhaeltnisId })
      .eq('id', eigenes.data!.id).select();
    // Wie beim fremden Beleg: die Regel greift in `with check`. Ein anderer
    // Fehler als die Absage der Regel waere selbst ein Befund.
    if (error) expect(error.code).toBe('42501');
    else expect(data).toEqual([]);

    await dienst.from('einheit').delete().eq('id', einheitId);
  });

  it('Nutzer A kann sein Mietverhältnis mit seinem eigenen verbinden', async () => {
    // Die Gegenprobe: die Regel sieht im eigenen Bestand nach, ohne sich
    // selbst erneut auszuloesen (intern.mietverhaeltnis_gehoert_mir).
    const { data, error } = await alsA.from('mietverhaeltnis').update({ verbunden_mit: mietverhaeltnisId })
      .eq('id', zweitesMietverhaeltnisId).select('verbunden_mit');
    expect(error).toBeNull();
    expect(data).toEqual([{ verbunden_mit: mietverhaeltnisId }]);
    const zurueck = await alsA.from('mietverhaeltnis').update({ verbunden_mit: null }).eq('id', zweitesMietverhaeltnisId);
    expect(zurueck.error).toBeNull();
  });

  it('Nutzer B kann ein eigenes Mietverhältnis nicht nachträglich auf den fremden Beleg umhängen', async () => {
    const einheitId = await eigeneWohnungFuerB();

    const eigenes = await alsB.from('mietverhaeltnis')
      .insert({ benutzer_id: nutzer.b.id, einheit_id: einheitId, beginn: '2030-01-01' })
      .select('id').single();
    expect(eigenes.error).toBeNull();

    const { data, error } = await alsB.from('mietverhaeltnis')
      .update({ beleg_id: belegId })
      .eq('id', eigenes.data!.id)
      .select();
    // Die Regel greift in `with check`: die Zeile ist B's eigene, der Beleg
    // ist es nicht.
    expect(error === null ? data : []).toEqual([]);

    await dienst.from('einheit').delete().eq('id', einheitId);
  });

  it('Nutzer A kann sein Mietverhältnis auf seinen eigenen Beleg zeigen lassen', async () => {
    // Die Gegenprobe. Ohne sie wäre der Test oben auch dann grün, wenn gar
    // nichts mehr ginge — genau die Lage zwischen Migration 0034 und 0035.
    const { data, error } = await alsA.from('mietverhaeltnis')
      .update({ beleg_id: belegId })
      .eq('id', zweitesMietverhaeltnisId)
      .select('id, beleg_id');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].beleg_id).toBe(belegId);

    await dienst.from('mietverhaeltnis')
      .update({ beleg_id: null }).eq('id', zweitesMietverhaeltnisId);
  });

  // --- Woher eine Personenzahl kommt, Migration 0105 und ADR 0323 ------------
  //
  // Eine Stufe, die der Server still aus einer eigenen Abrechnung eingetragen
  // hat, nennt deren Beleg. Derselbe zweite Weg an fremde Zeilen wie oben:
  // zeigte B seine Stufe auf den Beleg von A, stuende an seinem Mieter „aus
  // Ihrer Abrechnung“ mit einem fremden Blatt.

  it('Nutzer B kann seine Personenzahl nicht auf den Beleg von Nutzer A zeigen lassen', async () => {
    const einheitId = await eigeneWohnungFuerB();
    const eigenes = await alsB.from('mietverhaeltnis')
      .insert({ benutzer_id: nutzer.b.id, einheit_id: einheitId, beginn: '2030-01-01' })
      .select('id').single();
    expect(eigenes.error).toBeNull();

    const { error } = await alsB.from('personenzahl_zeitraum').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: eigenes.data!.id,
      gueltig_ab: '2030-01-01', personen_hundertstel: 100, aus_beleg_id: belegId,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');

    await dienst.from('einheit').delete().eq('id', einheitId);
  });

  it('Nutzer A kann seine Personenzahl auf seinen eigenen Beleg zeigen lassen', async () => {
    // Die Gegenprobe, wie beim Mietverhältnis.
    const { data, error } = await alsA.from('personenzahl_zeitraum')
      .update({ aus_beleg_id: belegId })
      .eq('mietverhaeltnis_id', mietverhaeltnisId)
      .select('aus_beleg_id');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].aus_beleg_id).toBe(belegId);

    await dienst.from('personenzahl_zeitraum')
      .update({ aus_beleg_id: null }).eq('mietverhaeltnis_id', mietverhaeltnisId);
  });

  // --- Woher eine Wohnflaeche kommt, Migration 0125 und ADR 0356 ------------
  //
  // Eine Flaeche, die der Server aus einer eigenen Abrechnung eingetragen hat,
  // nennt deren Beleg. Derselbe zweite Weg an fremde Zeilen wie bei der
  // Personenzahl: zeigte B seine Wohnung auf den Beleg von A, stuende an ihr
  // „aus Ihrer Abrechnung“ mit einem fremden Dokument.

  it('Nutzer B kann die Wohnflaeche seiner Wohnung nicht auf den Beleg von Nutzer A zeigen lassen', async () => {
    const einheitId = await eigeneWohnungFuerB();
    const { data, error } = await alsB.from('einheit')
      .update({ wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: belegId })
      .eq('id', einheitId)
      .select('id');
    expect(data ?? []).toHaveLength(0);
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');

    await dienst.from('einheit').delete().eq('id', einheitId);
  });

  it('Nutzer A kann die Wohnflaeche seiner Wohnung auf seinen eigenen Beleg zeigen lassen', async () => {
    // Die Gegenprobe, wie bei der Personenzahl.
    const { data, error } = await alsA.from('einheit')
      .update({ wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: belegId })
      .eq('id', einheitsId)
      .select('wohnflaeche_aus_beleg_id');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].wohnflaeche_aus_beleg_id).toBe(belegId);

    await dienst.from('einheit')
      .update({ wohnflaeche_herkunft: null, wohnflaeche_aus_beleg_id: null }).eq('id', einheitsId);
  });

  // --- Die behaltene Flaeche, Migration 0133 und ADR 0385 -------------------
  //
  // Die Antwort „behalten“ nennt die Abrechnung, gegen die behalten wurde.
  // Derselbe zweite Weg wie bei der Herkunft der Flaeche: zeigte B seine
  // Wohnung auf den Beleg von A, stuende an ihr eine Antwort zu einem fremden
  // Dokument.

  it('Nutzer B kann die behaltene Flaeche seiner Wohnung nicht auf den Beleg von Nutzer A zeigen lassen', async () => {
    const einheitId = await eigeneWohnungFuerB();
    const { data, error } = await alsB.from('einheit')
      .update({ wohnflaeche_behalten_m2: 70, wohnflaeche_behalten_abrechnung_m2: 72.5, wohnflaeche_behalten_beleg_id: belegId })
      .eq('id', einheitId)
      .select('id');
    expect(data ?? []).toHaveLength(0);
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');

    await dienst.from('einheit').delete().eq('id', einheitId);
  });

  it('Nutzer A kann die behaltene Flaeche seiner Wohnung auf seinen eigenen Beleg zeigen lassen', async () => {
    // Die Gegenprobe.
    const { data, error } = await alsA.from('einheit')
      .update({ wohnflaeche_behalten_m2: 70, wohnflaeche_behalten_abrechnung_m2: 72.5, wohnflaeche_behalten_beleg_id: belegId })
      .eq('id', einheitsId)
      .select('wohnflaeche_behalten_beleg_id');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].wohnflaeche_behalten_beleg_id).toBe(belegId);

    await dienst.from('einheit').update({
      wohnflaeche_behalten_m2: null, wohnflaeche_behalten_abrechnung_m2: null, wohnflaeche_behalten_beleg_id: null,
    }).eq('id', einheitsId);
  });

  // --- Protokoll (Migration 0026, ADR 0068) ----------------------------------
  //
  // Zwei Zusagen, und die zweite ist die ungewoehnliche. Erstens sieht B die
  // Vermerke von A nicht — dieselbe Trennung wie ueberall. Zweitens kann
  // **niemand** einen Vermerk aendern oder loeschen, auch nicht den eigenen:
  // die Tabelle traegt nur eine select- und eine insert-Regel, und was keine
  // Regel hat, ist gesperrt. Ein Protokoll, das sich aufraeumen laesst, waere
  // keines.

  it('Nutzer A sieht seinen eigenen Vermerk', async () => {
    const { error: schreibFehler } = await alsA.from('protokoll').insert({
      benutzer_id: nutzer.a.id,
      handlung: 'objekt.angelegt',
      gegenstand: 'objekt',
      gegenstand_id: objektId,
      einzelheiten: { bezeichnung: 'Haus von A' },
    });
    expect(schreibFehler).toBeNull();

    const { data, error } = await alsA.from('protokoll').select('handlung, einzelheiten');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].handlung).toBe('objekt.angelegt');
  });

  it('Nutzer B sieht den Vermerk von Nutzer A nicht', async () => {
    // Das Protokoll traegt Bezeichnungen von Haeusern und Dateinamen von
    // Belegen. Es gehoert zu den Tabellen, die am wenigsten nach draussen
    // duerfen — es beschreibt die anderen mit.
    const { data, error } = await alsB.from('protokoll').select('handlung');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Vermerk unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('protokoll').insert({
      benutzer_id: nutzer.a.id, handlung: 'objekt.geloescht',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer A kann seinen eigenen Vermerk nicht aendern', async () => {
    // Kein Fehler, sondern null Zeilen: ohne update-Regel ist keine Zeile
    // sichtbar, die geaendert werden koennte. Dieselbe Form wie bei einem
    // fremden Datensatz — nur ist der Datensatz hier der eigene.
    const { data, error } = await alsA
      .from('protokoll')
      .update({ handlung: 'objekt.geaendert' })
      .eq('gegenstand_id', objektId)
      .select();
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer A kann seinen eigenen Vermerk nicht loeschen', async () => {
    const { data, error } = await alsA
      .from('protokoll')
      .delete()
      .eq('gegenstand_id', objektId)
      .select();
    expect(error).toBeNull();
    expect(data).toEqual([]);

    // Und er steht danach noch da. Ohne diese Nachfrage waere der Test auch
    // gruen, wenn delete die Zeile entfernt und nur nichts zurueckgegeben
    // haette.
    const { data: danach } = await alsA.from('protokoll').select('id');
    expect(danach).toHaveLength(1);
  });

  it('Ein nicht angemeldeter Zugriff sieht kein Protokoll', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohne.from('protokoll').select('handlung');
    // Seit Migration 0136 (Entscheidung 8 vom 2026-10-18) hat anon kein Recht
    // auf die Tabelle: die Anfrage scheitert, statt leer zu antworten.
    expect(error?.code).toBe('42501');
    expect(data ?? []).toEqual([]);
  });

  // Issue #1176, Punkt 4: auch schreiben kann anon nirgends, nicht erst an der
  // Zugriffsregel, sondern schon am fehlenden Recht.
  it('Ein nicht angemeldeter Zugriff schreibt in keine Tabelle', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await ohne.from('objekt').insert({ benutzer_id: nutzer.a.id, bezeichnung: 'von aussen' });
    expect(error?.code).toBe('42501');
    expect(error?.message).toContain('permission denied');
  });

  // --- Verlauf (Migration 0084, ADR 0265) -----------------------------------
  //
  // Dieselben Zusagen wie beim Protokoll, mit einer dritten: auch A selbst
  // schreibt nie hinein. Den Verlauf fuellt allein der Ausloeser, und er
  // traegt den Stand vor jeder Aenderung -- also auch, was A geloescht hat.

  it('Nutzer A sieht den Stand vor seiner eigenen Aenderung', async () => {
    const vorher = await alsA.from('objekt').select('bezeichnung').eq('id', objektId).single();
    expect(vorher.error).toBeNull();
    const geaendert = await alsA.from('objekt').update({ bezeichnung: 'Haus von A, umbenannt' }).eq('id', objektId);
    expect(geaendert.error).toBeNull();

    const { data, error } = await alsA.from('verlauf')
      .select('tabelle, zeile_id, vorgang, vorher').eq('zeile_id', objektId).eq('tabelle', 'objekt')
      .order('am');
    expect(error).toBeNull();
    const letzter = data!.at(-1)!;
    expect(letzter.vorgang).toBe('update');
    expect((letzter.vorher as { bezeichnung: string }).bezeichnung).toBe(vorher.data!.bezeichnung);

    await alsA.from('objekt').update({ bezeichnung: vorher.data!.bezeichnung }).eq('id', objektId);
  });

  it('Nutzer B sieht den Verlauf von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('verlauf').select('id').eq('zeile_id', objektId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Niemand schreibt selbst in den Verlauf, auch A nicht unter eigener Kennung', async () => {
    const { error } = await alsA.from('verlauf').insert({
      benutzer_id: nutzer.a.id, tabelle: 'objekt', zeile_id: objektId, vorgang: 'delete', vorher: {},
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer A kann seinen Verlauf weder aendern noch loeschen', async () => {
    const geaendert = await alsA.from('verlauf').update({ vorher: {} }).eq('zeile_id', objektId).select();
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    const geloescht = await alsA.from('verlauf').delete().eq('zeile_id', objektId).select();
    expect(geloescht.error).toBeNull();
    expect(geloescht.data).toEqual([]);

    const { data: danach } = await alsA.from('verlauf').select('id').eq('zeile_id', objektId);
    expect(danach!.length).toBeGreaterThan(0);
  });

  it('Ein nicht angemeldeter Zugriff sieht keinen Verlauf', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohne.from('verlauf').select('id');
    // Seit Migration 0136 (Entscheidung 8 vom 2026-10-18) hat anon kein Recht
    // auf die Tabelle: die Anfrage scheitert, statt leer zu antworten.
    expect(error?.code).toBe('42501');
    expect(data ?? []).toEqual([]);
  });

  // --- Feldabgleich (Migration 0055, ADR 0173) ------------------------------
  //
  // Dieselben zwei Zusagen wie beim Protokoll: B sieht die Abgleiche von A
  // nicht, und niemand aendert oder loescht einen -- auch nicht den eigenen.
  // Dazu die Elternpruefung wie bei der Extraktion: B kann keinen Abgleich an
  // den Beleg von A haengen. Die Zeilen tragen gelesene Werte vom Blatt --
  // Lieferanten, Mieternamen, Betraege --, sie gehoeren zu dem, was am
  // wenigsten nach draussen darf.

  it('Nutzer A sieht seinen eigenen Feldabgleich', async () => {
    const { data, error } = await alsA.from('feldabgleich').select('feld, ausgang, gelesen');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ feld: 'lieferant', ausgang: 'korrigiert' });
  });

  it('Nutzer B sieht den Feldabgleich von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('feldabgleich').select('feld');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Feldabgleich an den Beleg von Nutzer A haengen', async () => {
    const { error } = await alsB.from('feldabgleich').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegId,
      bogen: 'rechnung', feld: 'lieferant', ausgang: 'bestaetigt',
      angesehen: true, // Migration 0064: not null, ohne Vorgabe
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann keinen Feldabgleich unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('feldabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId,
      bogen: 'rechnung', feld: 'lieferant', ausgang: 'bestaetigt',
      angesehen: true, // Migration 0064: not null, ohne Vorgabe
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Die Datenbank kennt nur die vier Ausgaenge', async () => {
    const { error } = await dienst.from('feldabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId,
      bogen: 'rechnung', feld: 'lieferant', ausgang: 'geraten',
      angesehen: true, // Migration 0064: not null, ohne Vorgabe
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  it('Nutzer A kann seinen eigenen Feldabgleich nicht aendern', async () => {
    // Null Zeilen, kein Fehler: ohne update-Regel ist nichts sichtbar, was
    // geaendert werden koennte -- ein Messwert bleibt, wie er gemessen wurde.
    const { data, error } = await alsA.from('feldabgleich')
      .update({ ausgang: 'bestaetigt' }).eq('beleg_id', belegId).select();
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer A kann seinen eigenen Feldabgleich nicht loeschen', async () => {
    const { data, error } = await alsA.from('feldabgleich')
      .delete().eq('beleg_id', belegId).select();
    expect(error).toBeNull();
    expect(data).toEqual([]);
    const { data: danach } = await alsA.from('feldabgleich').select('id');
    expect(danach).toHaveLength(1);
  });

  it('Ein nicht angemeldeter Zugriff sieht keinen Feldabgleich', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohne.from('feldabgleich').select('feld');
    // Seit Migration 0136 (Entscheidung 8 vom 2026-10-18) hat anon kein Recht
    // auf die Tabelle: die Anfrage scheitert, statt leer zu antworten.
    expect(error?.code).toBe('42501');
    expect(data ?? []).toEqual([]);
  });

  // --- Zuordnungsabgleich (Migration 0060, ADR 0213) ------------------------
  //
  // Dieselben Zusagen wie beim Feldabgleich: B sieht die Zeilen von A nicht,
  // haengt keine an den Beleg von A, und niemand aendert oder loescht eine.
  // Die Zeilen tragen Anschriften und Lagen aus den Vertraegen.

  it('Nutzer A sieht seinen eigenen Zuordnungsabgleich', async () => {
    const { data, error } = await alsA.from('zuordnungsabgleich').select('art, ausgang, fehler_name');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ art: 'haus', ausgang: 'bestaetigt', fehler_name: 2 });
  });

  it('Nutzer B sieht den Zuordnungsabgleich von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('zuordnungsabgleich').select('art');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Zuordnungsabgleich an den Beleg von Nutzer A haengen', async () => {
    const { error } = await alsB.from('zuordnungsabgleich').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegId, art: 'haus', ausgang: 'ohne_vorschlag_neu',
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann keinen Zuordnungsabgleich unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('zuordnungsabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, art: 'haus', ausgang: 'ohne_vorschlag_neu',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Die Datenbank kennt nur die fuenf Ausgaenge und die zwei Arten', async () => {
    const ausgang = await dienst.from('zuordnungsabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, art: 'haus', ausgang: 'geraten',
    });
    expect(ausgang.error).not.toBeNull();
    expect(ausgang.error!.code).toBe('23514');
    const art = await dienst.from('zuordnungsabgleich').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, art: 'strasse', ausgang: 'bestaetigt',
    });
    expect(art.error).not.toBeNull();
    expect(art.error!.code).toBe('23514');
  });

  it('Nutzer A kann seinen eigenen Zuordnungsabgleich weder aendern noch loeschen', async () => {
    const geaendert = await alsA.from('zuordnungsabgleich')
      .update({ ausgang: 'getrennt' }).eq('beleg_id', belegId).select();
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    const geloescht = await alsA.from('zuordnungsabgleich').delete().eq('beleg_id', belegId).select();
    expect(geloescht.error).toBeNull();
    expect(geloescht.data).toEqual([]);
    const { data: danach } = await alsA.from('zuordnungsabgleich').select('id');
    expect(danach).toHaveLength(1);
  });

  it('Der Bucket ist nicht oeffentlich', async () => {
    // Der Kern der Ablage. Waere public = true, waere jede Datei ueber ihre URL
    // ohne Anmeldung abrufbar und alle Regeln oben waeren wirkungslos.
    const { data, error } = await dienst.storage.getBucket('belege');
    expect(error).toBeNull();
    expect(data!.public).toBe(false);
  });

  it('Der Bucket ausgang ist nicht oeffentlich', async () => {
    const { data, error } = await dienst.storage.getBucket('ausgang');
    expect(error).toBeNull();
    expect(data!.public).toBe(false);
  });

  // --- Bankkonten, Abdeckung, Umsaetze und Zahlungen -------------------------
  //
  // Migration 0018 und 0019, nach ADR 0061. Die Umsatzzeilen tragen Namen und
  // IBANs von Mietern; sie sind damit die empfindlichsten Daten im Schema nach
  // den Belegdateien.

  it('Nutzer A sieht sein eigenes Bankkonto', async () => {
    const { data, error } = await alsA.from('bankkonto').select('bezeichnung, iban_maskiert');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].bezeichnung).toBe('Mietkonto');
  });

  it('Nutzer B sieht das Bankkonto von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('bankkonto').select('bezeichnung');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann kein Bankkonto unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('bankkonto').insert({
      benutzer_id: nutzer.a.id, bezeichnung: 'Fremd', iban_maskiert: 'DE•• •••• 0000',
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann das Bankkonto von Nutzer A nicht aendern', async () => {
    const { data, error } = await alsB.from('bankkonto')
      .update({ bezeichnung: 'Uebernommen' }).eq('id', bankkontoId).select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer A sieht seine eigene Abdeckung', async () => {
    const { data, error } = await alsA.from('kontoabdeckung').select('von, bis');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].von).toBe('2024-01-01');
  });

  it('Nutzer B sieht die Abdeckung von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('kontoabdeckung').select('von');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // Die Elternpruefung in with check. Ohne die exists-Unterabfrage koennte B
  // eine eigene Abdeckung an das Konto von A haengen.
  it('Nutzer B kann keine Abdeckung an ein fremdes Konto haengen', async () => {
    const { error } = await alsB.from('kontoabdeckung').insert({
      benutzer_id: nutzer.b.id, bankkonto_id: bankkontoId,
      von: '2024-04-01', bis: '2024-06-30',
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer A sieht seinen eigenen Umsatz', async () => {
    const { data, error } = await alsA.from('kontoumsatz')
      .select('betrag_cent, verwendungszweck');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betrag_cent).toBe(23_000);
  });

  it('Nutzer B sieht den Umsatz von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('kontoumsatz').select('verwendungszweck');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Umsatz an ein fremdes Konto haengen', async () => {
    const { error } = await alsB.from('kontoumsatz').insert({
      benutzer_id: nutzer.b.id, bankkonto_id: bankkontoId,
      buchungstag: '2024-02-02', betrag_cent: 1_000, herkunft: 'datei',
      quelle_kennung: 'fremd-1',
    });
    expect(error).not.toBeNull();
  });

  // Die zweite Elternpruefung, seit Migration 0020. Ohne sie koennte B seine
  // eigene Umsatzzeile an den Beleg von A haengen — der Fremdschluessel faengt
  // das nicht ab, weil Postgres ihn mit umgangener Zugriffsregel prueft.
  //
  // Anders als bei zahlung isoliert dieser Fall die Bedingung wirklich: B legt
  // ein eigenes Bankkonto an, damit die erste Bedingung erfuellt ist und nur
  // noch die Belegpruefung greifen kann.
  it('Nutzer B kann keinen Umsatz an den Beleg von Nutzer A haengen', async () => {
    const eigenes = await alsB.from('bankkonto').insert({
      benutzer_id: nutzer.b.id, bezeichnung: 'Eigenes Konto',
      iban_maskiert: 'DE•• •••• 9900',
    }).select('id').single();
    expect(eigenes.error).toBeNull();

    const { error } = await alsB.from('kontoumsatz').insert({
      benutzer_id: nutzer.b.id, bankkonto_id: eigenes.data!.id,
      buchungstag: '2024-02-03', betrag_cent: 500, herkunft: 'datei',
      quelle_kennung: 'fremder-beleg-1', beleg_id: belegId,
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann den Umsatz von Nutzer A nicht loeschen', async () => {
    const { data, error } = await alsB.from('kontoumsatz')
      .delete().eq('id', kontoumsatzId).select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer A sieht seine eigene Zahlung', async () => {
    const { data, error } = await alsA.from('zahlung').select('betrag_cent, herkunft');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].herkunft).toBe('kontoumsatz');
  });

  it('Nutzer B sieht die Zahlung von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('zahlung').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // zahlung haengt an zwei Eltern, und beide werden in with check geprueft.
  //
  // Was diese beiden Faelle NICHT leisten: sie zeigen nicht, welche der beiden
  // Unterabfragen gegriffen hat. Nutzer B hat in diesem Bestand kein eigenes
  // Mietverhaeltnis, also scheitert auch der zweite Versuch schon an der
  // ersten Bedingung. Bewiesen ist "B kann nicht schreiben", nicht "die
  // Umsatzpruefung greift".
  //
  // Ausdruecklich gesagt und nicht verschwiegen, aus demselben Grund wie der
  // Vermerk an kostenposition_einheit in Migration 0011: ein Test, der aus dem
  // falschen Grund gruen ist, behauptet eine Sicherung, die er nicht leistet.
  // Ein eigener Bestand fuer B waere der Weg dorthin und gehoert in denselben
  // Umbau wie die uebrigen Faelle, nicht in diesen Commit.
  it('Nutzer B kann keine Zahlung an ein fremdes Mietverhaeltnis haengen', async () => {
    const { error } = await alsB.from('zahlung').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: mietverhaeltnisId,
      datum: '2024-02-01', betrag_cent: 1_000,
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann keine Zahlung an einen fremden Umsatz haengen', async () => {
    const { error } = await alsB.from('zahlung').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: zweitesMietverhaeltnisId,
      datum: '2024-02-01', betrag_cent: 1_000,
      herkunft: 'kontoumsatz', kontoumsatz_id: kontoumsatzId,
    });
    expect(error).not.toBeNull();
  });

  // --- Uploadabschluss (Migration 0031, ADR 0080) ----------------------------
  //
  // Dieselbe Form wie beim Protokoll, und aus demselben Grund: nur select und
  // insert. Ein Abschluss, den man zuruecknehmen kann, waere kein Abschluss —
  // und er haengt an Geld, weil er das Lesen freigibt.
  //
  // Die Trennung ist hier mehr als Ordnung: saehe B die Stationen von A, wuesste
  // er, wie weit ein fremder Vermieter mit seiner Einrichtung ist.

  it('Nutzer A schliesst eine Station ab und sieht sie', async () => {
    const { error: schreibFehler } = await alsA.from('upload_abschluss').insert({
      benutzer_id: nutzer.a.id, stufe: 'mietvertrag',
    });
    expect(schreibFehler).toBeNull();

    const { data, error } = await alsA.from('upload_abschluss').select('stufe');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].stufe).toBe('mietvertrag');
  });

  it('Nutzer B sieht die Station von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('upload_abschluss').select('stufe');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Station unter fremder Kennung abschliessen', async () => {
    const { error } = await alsB.from('upload_abschluss').insert({
      benutzer_id: nutzer.a.id, stufe: 'rechnung',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer A kann seinen Abschluss nicht zuruecknehmen', async () => {
    // Kein Fehler, sondern null Zeilen: ohne delete-Regel ist keine Zeile
    // sichtbar, die zu loeschen waere.
    const { data, error } = await alsA
      .from('upload_abschluss').delete().eq('stufe', 'mietvertrag').select();
    expect(error).toBeNull();
    expect(data).toEqual([]);

    const { data: danach } = await alsA.from('upload_abschluss').select('stufe');
    expect(danach).toHaveLength(1);
  });

  it('Eine unbekannte Station weist die Datenbank ab', async () => {
    // Die Regel aus Migration 0031. Sie ist die dritte Stelle, an der die vier
    // Stufen stehen — die beiden anderen sind Code und werden vom Uebersetzer
    // gehalten, diese haelt die Datenbank.
    const { error } = await alsA.from('upload_abschluss').insert({
      benutzer_id: nutzer.a.id, stufe: 'teilungserklaerung',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  it('Ein nicht angemeldeter Zugriff sieht keinen Abschluss', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohne.from('upload_abschluss').select('stufe');
    // Seit Migration 0136 (Entscheidung 8 vom 2026-10-18) hat anon kein Recht
    // auf die Tabelle: die Anfrage scheitert, statt leer zu antworten.
    expect(error?.code).toBe('42501');
    expect(data ?? []).toEqual([]);
  });

  // --- Umlagepraxis (Migration 0039, ADR 0099) -------------------------------
  //
  // Die Tabelle traegt eine Entscheidung des Vermieters ueber sein Haus, mit
  // Begruendung. Saehe B sie, wuesste er, wie ein fremder Vermieter abrechnet
  // und warum.
  //
  // Sie hat DREI Elternteile, und das ist der Grund, aus dem hier mehr Faelle
  // stehen als bei den uebrigen Tabellen: Haus, Kostenart und — optional — der
  // Beleg, aus dem die Entscheidung stammt.

  it('Nutzer A sieht seine eigene Umlagepraxis', async () => {
    const { data, error } = await alsA
      .from('umlagepraxis').select('schluessel, gilt_ab_jahr, begruendung');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].schluessel).toBe('wohnflaeche');
    expect(data![0].gilt_ab_jahr).toBe(2024);
  });

  it('Nutzer B sieht die Umlagepraxis von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('umlagepraxis').select('schluessel');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Umlagepraxis an ein fremdes Haus haengen', async () => {
    const { error } = await alsB.from('umlagepraxis').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'personen', herkunft: 'vermieter',
      begruendung: 'Versuch.',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Umlagepraxis an die eigene Kostenart von A haengen', async () => {
    // Der Fall, den sonst niemand schreibt. B nimmt SEIN eigenes Haus, damit
    // die Hauspruefung durchlaeuft und nur noch die Kostenart abweisen kann.
    // Der Systemkatalog steht allen offen; eine eigene Kostenart nicht.
    const { error } = await alsB.from('umlagepraxis').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: eigeneKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', herkunft: 'vermieter',
      begruendung: 'Versuch.',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Umlagepraxis an einen fremden Beleg haengen', async () => {
    // Der Zeiger auf das Blatt ist freiwillig. Steht einer drin, muss er dem
    // Nutzer gehoeren: sonst verriete die eigene Zeile ueber die Existenz eines
    // fremden Belegs mehr, als sie soll. Dieselbe Bauart wie bei
    // kontoabdeckung_eigene aus Migration 0023.
    const { error } = await alsB.from('umlagepraxis').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', herkunft: 'eigene_abrechnung',
      quelle_beleg_id: belegId, begruendung: 'Versuch.',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  /* Seit Migration 0088 nennt eine Direktzuordnung ihre Wohnung (ADR 0280).
     Der vierte Verweis wird beim Schreiben geprueft wie die anderen drei. */
  it('Nutzer B kann keine Umlagepraxis an eine fremde Wohnung haengen', async () => {
    const { error } = await alsB.from('umlagepraxis').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2097, schluessel: 'direktzuordnung', herkunft: 'eigene_abrechnung',
      einheit_id: einheitsId, begruendung: 'Versuch.',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('weist eine Wohnung an einer Praxis ab, die keine Direktzuordnung ist', async () => {
    const { error } = await alsA.from('umlagepraxis').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2097, schluessel: 'wohnflaeche', herkunft: 'vermieter',
      einheit_id: einheitsId, begruendung: 'Versuch.',
    });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('up_einheit_nur_bei_direktzuordnung');
  });

  // --- vorwegabzug (Migration 0048, ADR 0148) -------------------------------
  //
  // Was je Haus, Kostenart und Jahr auf eine gewerbliche Einheit entfaellt.
  // Zwei Elternteile wie die Umlagepraxis, nur ohne den Beleg: Haus und
  // Kostenart. Die Regel ist wortgleich mit umlagepraxis_eigene, und die
  // Faelle hier halten sie fest -- eine Zeile, die Geld zwischen Gewerbe und
  // Wohnungen verschiebt, darf nicht an einem fremden Haus haengen.

  it('Nutzer A sieht seinen eigenen Vorwegabzug', async () => {
    const { data, error } = await alsA
      .from('vorwegabzug').select('betrag_cent, jahr, quelle');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betrag_cent).toBe(20_000);
    expect(data![0].quelle).toBe('eigene_rechnung');
  });

  it('Nutzer B sieht den Vorwegabzug von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('vorwegabzug').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // --- verbrauchsmenge (Migration 0092, ADR 0289) ----------------------------
  //
  // Selbst abgelesene Wassermengen je Haus, Jahr und Wohnung. Zwei Verweise
  // mit Eigentuemer, Haus und Wohnung; beide werden beim Schreiben geprueft
  // (ADR 0192, Punkt 4). Eine Menge verschiebt Geld zwischen Mietern.

  it('Nutzer A sieht seine eigenen Wassermengen', async () => {
    const { data, error } = await alsA
      .from('verbrauchsmenge').select('menge_liter, einheit_id').order('menge_liter');
    expect(error).toBeNull();
    expect(data!.map((z) => z.menge_liter)).toEqual([42_500, 50_000]);
  });

  it('Nutzer B sieht die Wassermengen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('verbrauchsmenge').select('menge_liter');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Wassermenge an ein fremdes Haus haengen', async () => {
    const { error } = await alsB.from('verbrauchsmenge').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, jahr: 2024, einheit_id: null, menge_liter: 1_000,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann seine Wassermenge nicht der Wohnung von A zuordnen', async () => {
    const { error } = await alsB.from('verbrauchsmenge').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, jahr: 2024, einheit_id: einheitsId, menge_liter: 1_000,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Wassermengen von A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('verbrauchsmenge').update({ menge_liter: 0 }).eq('objekt_id', objektId).select('id');
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('verbrauchsmenge').delete().eq('objekt_id', objektId).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('verbrauchsmenge').select('menge_liter').order('menge_liter');
    expect(data!.map((z) => z.menge_liter)).toEqual([42_500, 50_000]);
  });

  // --- einheit_vermerk (Migration 0110, ADR 0339) ----------------------------
  //
  // Was ohne eigenen Betrag zur Wohnung gehoert. Zwei Verweise mit
  // Eigentuemer, Wohnung und Dokument; beide werden beim Schreiben geprueft
  // (ADR 0192, Punkt 4).

  it('Nutzer A sieht die Vermerke an seiner Wohnung', async () => {
    const { data, error } = await alsA.from('einheit_vermerk').select('art_code, anzahl');
    expect(error).toBeNull();
    expect(data).toEqual([{ art_code: 'keller', anzahl: 2 }]);
  });

  it('Nutzer B sieht die Vermerke von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('einheit_vermerk').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Vermerk an die Wohnung von A haengen', async () => {
    const eigener = await alsB.from('einheit_vermerk').insert({
      benutzer_id: nutzer.b.id, einheit_id: einheitsId, art_code: 'garage',
    });
    expect(eigener.error).not.toBeNull();
    expect(eigener.error!.code).toBe('42501');
    const fremder = await alsB.from('einheit_vermerk').insert({
      benutzer_id: nutzer.a.id, einheit_id: einheitsId, art_code: 'garage',
    });
    expect(fremder.error).not.toBeNull();
    expect(fremder.error!.code).toBe('42501');
  });

  it('Nutzer B kann die Vermerke von A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('einheit_vermerk').update({ anzahl: 9 }).eq('einheit_id', einheitsId).select('id');
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('einheit_vermerk').delete().eq('einheit_id', einheitsId).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('einheit_vermerk').select('anzahl');
    expect(data).toEqual([{ anzahl: 2 }]);
  });

  // --- einheit_messdienstnummer (Migration 0112, ADR 0340) ------------------
  //
  // Die Nummer des Messdienstes an der Wohnung. Zwei Verweise mit
  // Eigentuemer, Wohnung und Dokument; beide werden beim Schreiben geprueft
  // (ADR 0192, Punkt 4).

  it('Nutzer A sieht die Messdienstnummer seiner Wohnung', async () => {
    const { data, error } = await alsA.from('einheit_messdienstnummer').select('firma, nummer');
    expect(error).toBeNull();
    expect(data).toEqual([{ firma: 'Musterdienst GmbH', nummer: '05' }]);
  });

  it('Nutzer B sieht die Messdienstnummern von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('einheit_messdienstnummer').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Messdienstnummer an die Wohnung von A haengen', async () => {
    const eigener = await alsB.from('einheit_messdienstnummer').insert({
      benutzer_id: nutzer.b.id, einheit_id: einheitsId, firma: 'Anderer Dienst', nummer: '7',
    });
    expect(eigener.error).not.toBeNull();
    expect(eigener.error!.code).toBe('42501');
    const fremder = await alsB.from('einheit_messdienstnummer').insert({
      benutzer_id: nutzer.a.id, einheit_id: einheitsId, firma: 'Anderer Dienst', nummer: '7',
    });
    expect(fremder.error).not.toBeNull();
    expect(fremder.error!.code).toBe('42501');
  });

  it('Nutzer B kann das Dokument von A nicht an eine eigene Messdienstnummer haengen', async () => {
    const eigeneEinheit = await eigeneWohnungFuerB();
    const fremdesDokument = await alsB.from('einheit_messdienstnummer').insert({
      benutzer_id: nutzer.b.id, einheit_id: eigeneEinheit, firma: 'Anderer Dienst', nummer: '7', beleg_id: belegId,
    });
    expect(fremdesDokument.error).not.toBeNull();
    expect(fremdesDokument.error!.code).toBe('42501');

    await dienst.from('einheit').delete().eq('id', eigeneEinheit);
  });

  it('Nutzer B kann die Messdienstnummern von A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('einheit_messdienstnummer').update({ nummer: '99' }).eq('einheit_id', einheitsId).select('id');
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('einheit_messdienstnummer').delete().eq('einheit_id', einheitsId).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('einheit_messdienstnummer').select('nummer');
    expect(data).toEqual([{ nummer: '05' }]);
  });

  it('je Wohnung und Firma eine Nummer, auch in anderer Schreibweise', async () => {
    const zweite = await dienst.from('einheit_messdienstnummer').insert({
      benutzer_id: nutzer.a.id, einheit_id: einheitsId, firma: ' musterdienst gmbh', nummer: '06',
    });
    expect(zweite.error?.code).toBe('23505');
  });

  /* Die Bedingungen der Migration, einmal gegen die Datenbank. Ein eigenes
     Jahr, damit die Zeilen aus dem Aufbau unberuehrt bleiben. */
  it('nimmt den Hauptzaehler je Haus und Jahr nur einmal und nie mit Zeitraum', async () => {
    const zweiter = await alsA.from('verbrauchsmenge').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, jahr: 2024, einheit_id: null, menge_liter: 1_000,
    });
    expect(zweiter.error).not.toBeNull();
    expect(zweiter.error!.message).toContain('vm_hauptzaehler_einmal');

    const mitZeitraum = await alsA.from('verbrauchsmenge').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, jahr: 2097, einheit_id: null, menge_liter: 1_000,
      nutzung_von: '2097-01-01', nutzung_bis: '2097-06-30',
    });
    expect(mitZeitraum.error).not.toBeNull();
    expect(mitZeitraum.error!.message).toContain('vm_hauptzaehler_ohne_nutzung');
  });

  it('nimmt eine Wohnung je Nutzungszeitraum, aber nicht ueberschneidend', async () => {
    const zeile = (von: string, bis: string) => ({
      benutzer_id: nutzer.a.id, objekt_id: objektId, jahr: 2097, einheit_id: einheitsId, menge_liter: 1_000,
      nutzung_von: von, nutzung_bis: bis,
    });
    const zwei = await alsA.from('verbrauchsmenge').insert([zeile('2097-01-01', '2097-06-30'), zeile('2097-07-01', '2097-12-31')]);
    expect(zwei.error).toBeNull();
    const { error } = await alsA.from('verbrauchsmenge').insert(zeile('2097-06-01', '2097-08-31'));
    expect(error).not.toBeNull();
    expect(error!.message).toContain('vm_je_wohnung_und_nutzung_einmal');
    await alsA.from('verbrauchsmenge').delete().eq('jahr', 2097);
  });

  it('weist eine negative Menge ab', async () => {
    const { error } = await alsA.from('verbrauchsmenge').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, jahr: 2097, einheit_id: einheitsId, menge_liter: -1,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('vm_menge_nicht_negativ');
  });

  // --- entfernung (Migration 0107, ADR 0330) ---------------------------------
  //
  // Je Entfernen das Zeitfenster und die Kennungen, mit denen zurueckgeholt
  // wird. Kein Verweis mit Eigentuemer ausser dem Konto. Wer eine fremde Zeile
  // lesen koennte, saehe, was ein anderer entfernt hat; wer sie schreiben
  // koennte, verschoebe dessen Fenster.

  it('Nutzer A legt ein Entfernen an, und das erste Fortschreiben setzt das Ende', async () => {
    const angelegt = await alsA.from('entfernung')
      .insert({ benutzer_id: nutzer.a.id, kopf: null }).select('id, begonnen_am, fertig_am').single();
    expect(angelegt.error).toBeNull();
    expect(angelegt.data!.fertig_am).toBeNull();

    const fertig = await alsA.from('entfernung')
      .update({ entfernt: [angelegt.data!.id], begonnen_am: '2000-01-01T00:00:00Z' })
      .eq('id', angelegt.data!.id).select('begonnen_am, fertig_am').single();
    expect(fertig.error).toBeNull();
    expect(fertig.data!.fertig_am).not.toBeNull();
    // Der Beginn bleibt, wie die Datenbank ihn gesetzt hat.
    expect(new Date(fertig.data!.begonnen_am).getTime()).toBe(new Date(angelegt.data!.begonnen_am).getTime());

    const spaeter = await alsA.from('entfernung')
      .update({ wiederhergestellt_am: new Date().toISOString() })
      .eq('id', angelegt.data!.id).select('fertig_am').single();
    expect(spaeter.data!.fertig_am).toBe(fertig.data!.fertig_am);
  });

  it('Nutzer B sieht die Entfernungen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('entfernung').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann kein Entfernen im Konto von A anlegen', async () => {
    const { error } = await alsB.from('entfernung').insert({ benutzer_id: nutzer.a.id });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Entfernungen von A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('entfernung')
      .update({ wiederhergestellt_am: new Date().toISOString() }).eq('benutzer_id', nutzer.a.id).select('id');
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('entfernung').delete().eq('benutzer_id', nutzer.a.id).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('entfernung').select('id');
    expect(data!.length).toBeGreaterThan(0);
  });

  // --- Direktes Schreiben, Migration 0143 -----------------------------------
  //
  // Befunde 3, 7 und 13 der zweiten Sicherheitspruefung vom 2026-10-22: was A
  // mit dem eigenen Token an lib/server vorbei schreibt. Keine fremden Daten,
  // aber Pruefungen und Vermerke des Servers, die so umgangen wurden.

  it('Nutzer A legt mit dem Begonnen-Zeitpunkt nichts fest: das Fenster beginnt jetzt', async () => {
    const vorher = Date.now() - 60_000;
    const angelegt = await alsA.from('entfernung')
      .insert({ benutzer_id: nutzer.a.id, kopf: null, begonnen_am: '2000-01-01T00:00:00Z', fertig_am: '2000-01-02T00:00:00Z' })
      .select('begonnen_am, fertig_am').single();
    expect(angelegt.error).toBeNull();
    expect(new Date(angelegt.data!.begonnen_am).getTime()).toBeGreaterThan(vorher);
    expect(angelegt.data!.fertig_am).toBeNull();
  });

  it('Nutzer A legt keine Abrechnung direkt als versendet an', async () => {
    const { error } = await alsA.from('abrechnung').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, zeitraum_von: '2019-01-01',
      zeitraum_bis: '2019-12-31', status: 'versendet', engine_version: 'isolation-0143',
    });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('entsteht als entwurf');
  });

  it('Nutzer A setzt den Pfad seines Belegs nicht in den Ordner von B', async () => {
    const geaendert = await alsA.from('beleg')
      .update({ datei_pfad: `${nutzer.b.id}/${objektIdB}/untergeschoben.pdf` }).eq('id', belegId).select('id');
    expect(geaendert.error).not.toBeNull();
    expect(geaendert.error!.code).toBe('23514');
    const { data } = await dienst.from('beleg').select('datei_pfad').eq('id', belegId).single();
    // Unveraendert: der Beleg traegt hier keine Datei, und der Ordner von B steht nicht drin.
    expect(String(data!.datei_pfad ?? '')).not.toContain(nutzer.b.id);
  });

  it('Nutzer A legt keinen Beleg an, der in den Ordner von B zeigt', async () => {
    const { error } = await alsA.from('beleg').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bruttobetrag_cent: 1, datei_pfad: `${nutzer.b.id}/x/y.pdf`,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  // --- kaufbewertung (Migration 0119, ADR 0349) -----------------------------
  //
  // Die Annahmen zu einem Objekt, das der Vermieter kaufen will. Kein Verweis
  // mit Eigentuemer ausser dem Konto. Wer eine fremde Zeile lesen koennte,
  // saehe Kaufpreis und Eigenkapital eines anderen.

  it('Nutzer A legt eine Kaufbewertung an und liest sie', async () => {
    const angelegt = await alsA.from('kaufbewertung')
      .insert({ benutzer_id: nutzer.a.id, bezeichnung: 'Musterstraße 1', eingaben: { kaufpreisCent: 20_000_000 } })
      .select('id').single();
    expect(angelegt.error).toBeNull();
    const { data, error } = await alsA.from('kaufbewertung').select('bezeichnung');
    expect(error).toBeNull();
    expect(data!.map((z) => z.bezeichnung)).toContain('Musterstraße 1');
  });

  it('Nutzer B sieht die Kaufbewertungen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('kaufbewertung').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Kaufbewertung im Konto von A anlegen', async () => {
    const { error } = await alsB.from('kaufbewertung')
      .insert({ benutzer_id: nutzer.a.id, bezeichnung: 'fremd', eingaben: {} });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Kaufbewertungen von A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('kaufbewertung')
      .update({ bezeichnung: 'uebernommen' }).eq('benutzer_id', nutzer.a.id).select('id');
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('kaufbewertung').delete().eq('benutzer_id', nutzer.a.id).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('kaufbewertung').select('bezeichnung');
    expect(data!.map((z) => z.bezeichnung)).toContain('Musterstraße 1');
  });

  it('Die Datenbank setzt geaendert_am und haelt erstellt_am fest (Migration 0120)', async () => {
    const angelegt = await alsA.from('kaufbewertung')
      .insert({ benutzer_id: nutzer.a.id, bezeichnung: 'Uhr', eingaben: {} })
      .select('id, erstellt_am, geaendert_am').single();
    expect(angelegt.error).toBeNull();
    const geaendert = await alsA.from('kaufbewertung')
      .update({ bezeichnung: 'Uhr 2', erstellt_am: '2000-01-01T00:00:00Z', geaendert_am: '2000-01-01T00:00:00Z' })
      .eq('id', angelegt.data!.id).select('erstellt_am, geaendert_am').single();
    expect(geaendert.error).toBeNull();
    expect(new Date(geaendert.data!.erstellt_am).getTime()).toBe(new Date(angelegt.data!.erstellt_am).getTime());
    expect(new Date(geaendert.data!.geaendert_am).getTime()).toBeGreaterThan(new Date('2001-01-01').getTime());
  });

  it('Eine Kaufbewertung braucht eine Bezeichnung und ein Dokument als Eingabe', async () => {
    const leer = await alsA.from('kaufbewertung')
      .insert({ benutzer_id: nutzer.a.id, bezeichnung: '  ', eingaben: {} });
    expect(leer.error!.message).toContain('kb_bezeichnung_nicht_leer');
    const liste = await alsA.from('kaufbewertung')
      .insert({ benutzer_id: nutzer.a.id, bezeichnung: 'Liste', eingaben: [] });
    expect(liste.error!.message).toContain('kb_eingaben_ist_objekt');
  });

  // --- bekannter_name (Migration 0134, ADR 0389) ----------------------------
  //
  // Wer ein Name auf Vertraegen und Abrechnungen ist, je Account. Kein Verweis
  // mit Eigentuemer ausser dem Konto. Wer eine fremde Zeile lesen koennte,
  // saehe, wen ein anderer vertritt; wer sie schreiben koennte, legte dessen
  // Vertraege ins Archiv (Rolle `fremd`).

  it('Nutzer A merkt einen Namen und liest ihn', async () => {
    const angelegt = await alsA.from('bekannter_name')
      .insert({ benutzer_id: nutzer.a.id, name: 'Erich Vormann', schluessel: 'erich vormann', rolle: 'vertrete_ich' })
      .select('id').single();
    expect(angelegt.error).toBeNull();
    const { data, error } = await alsA.from('bekannter_name').select('name, rolle');
    expect(error).toBeNull();
    expect(data).toContainEqual({ name: 'Erich Vormann', rolle: 'vertrete_ich' });
  });

  it('Nutzer B sieht die bekannten Namen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('bekannter_name').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Namen im Konto von A merken', async () => {
    const { error } = await alsB.from('bekannter_name')
      .insert({ benutzer_id: nutzer.a.id, name: 'Fremd', schluessel: 'fremd', rolle: 'fremd' });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die bekannten Namen von A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('bekannter_name')
      .update({ rolle: 'fremd' }).eq('benutzer_id', nutzer.a.id).select('id');
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('bekannter_name').delete().eq('benutzer_id', nutzer.a.id).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('bekannter_name').select('rolle');
    expect(data!.map((z) => z.rolle)).toContain('vertrete_ich');
  });

  it('Je Account ein Eintrag je Name, nur bekannte Rollen, und die Datenbank setzt geaendert_am', async () => {
    const doppelt = await alsA.from('bekannter_name')
      .insert({ benutzer_id: nutzer.a.id, name: 'Vormann Erich', schluessel: 'erich vormann', rolle: 'fremd' });
    expect(doppelt.error!.message).toContain('bn_schluessel_je_account');
    const rolle = await alsA.from('bekannter_name')
      .insert({ benutzer_id: nutzer.a.id, name: 'Kurt', schluessel: 'kurt', rolle: 'mieter' });
    expect(rolle.error!.message).toContain('bn_rolle_bekannt');
    const angelegt = await alsA.from('bekannter_name')
      .insert({ benutzer_id: nutzer.a.id, name: 'Uhr', schluessel: 'uhr', rolle: 'bin_ich' })
      .select('id, erstellt_am').single();
    expect(angelegt.error).toBeNull();
    const geaendert = await alsA.from('bekannter_name')
      .update({ rolle: 'hausverwaltung', erstellt_am: '2000-01-01T00:00:00Z', geaendert_am: '2000-01-01T00:00:00Z' })
      .eq('id', angelegt.data!.id).select('erstellt_am, geaendert_am').single();
    expect(geaendert.error).toBeNull();
    expect(new Date(geaendert.data!.erstellt_am).getTime()).toBe(new Date(angelegt.data!.erstellt_am).getTime());
    expect(new Date(geaendert.data!.geaendert_am).getTime()).toBeGreaterThan(new Date('2001-01-01').getTime());
  });

  // --- mietsache, mietsache_art, mietsache_betrag (Migration 0056, ADR 0181)
  //
  // Die Sache haengt am Mietverhaeltnis, ihr Betrag zusaetzlich an der
  // Mietstufe. Zwei Elternteile beim Betrag heisst zwei Wege, ihn an fremde
  // Daten zu haengen, und beide werden hier geschlossen.
  //
  // Der Katalog ist der Gegenfall: er ist fuer jeden lesbar und fuer niemanden
  // schreibbar. Er traegt keine Mieterdaten, und er waechst ueber Migrationen.

  it('Nutzer A sieht seine eigene mitvermietete Sache', async () => {
    const { data, error } = await alsA
      .from('mietsache').select('art_code, bezeichnung');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].art_code).toBe('tiefgaragenstellplatz');
    expect(data![0].bezeichnung).toBe('Nr. 4');
  });

  it('Nutzer B sieht die mitvermietete Sache von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('mietsache').select('art_code');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Sache an ein fremdes Mietverhaeltnis haengen', async () => {
    const { error } = await alsB.from('mietsache').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: mietverhaeltnisId,
      art_code: 'garage',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer A sieht den Betrag seiner Sache', async () => {
    const { data, error } = await alsA
      .from('mietsache_betrag').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].betrag_cent).toBe(4_500);
  });

  it('Nutzer B sieht den Betrag von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('mietsache_betrag').select('betrag_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Betrag an eine fremde Sache haengen', async () => {
    const { error } = await alsB.from('mietsache_betrag').insert({
      benutzer_id: nutzer.b.id, mietsache_id: mietsacheId,
      stufe_id: stufeId, betrag_cent: 1_000,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('der Katalog ist fuer jeden lesbar', async () => {
    const { data, error } = await alsB
      .from('mietsache_art').select('code').eq('code', 'garage');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });

  it('der Katalog ist fuer niemanden schreibbar', async () => {
    const { error } = await alsA.from('mietsache_art').insert({
      code: 'pferdebox', bezeichnung: 'Pferdebox', gruppe: 'rest', sortierung: 500,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('weist eine Sache mit unbekannter Art ab', async () => {
    // Der Fremdschluessel auf den Katalog ist die Stelle, an der ein
    // unbekanntes Wort auffaellt. Der Uebernahmeweg faengt es vorher ab und
    // macht sonstiges daraus -- aber die Datenbank haelt die Grenze selbst.
    const { error } = await alsA.from('mietsache').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnisId,
      art_code: 'bootsliegeplatz',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23503');
  });

  it('weist einen negativen Betrag ab', async () => {
    const { error } = await alsA.from('mietsache_betrag').insert({
      benutzer_id: nutzer.a.id, mietsache_id: mietsacheId,
      stufe_id: stufeId, betrag_cent: -100,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  it('Nutzer B kann keinen Vorwegabzug an ein fremdes Haus haengen', async () => {
    const { error } = await alsB.from('vorwegabzug').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      jahr: 2024, betrag_cent: 5_000, quelle: 'flaeche',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keinen Vorwegabzug an die eigene Kostenart von A haengen', async () => {
    // Eigenes Haus, damit die Hauspruefung durchlaeuft und nur noch die
    // Kostenart abweisen kann. Der Systemkatalog steht allen offen.
    const { error } = await alsB.from('vorwegabzug').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: eigeneKostenartId,
      jahr: 2024, betrag_cent: 5_000, quelle: 'flaeche',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  /* Die vier Bedingungen der Migration, einmal gegen die Datenbank. Sie
     stehen dort und nicht nur im Servercode: eine Anwendung vergisst sie an
     der zweiten Stelle. */
  it('weist einen Abzug von null ab', async () => {
    const { error } = await alsA.from('vorwegabzug').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      jahr: 2099, betrag_cent: 0, quelle: 'flaeche',
    });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('vwa_betrag_positiv');
  });

  it('weist eine erfundene Quelle ab', async () => {
    const { error } = await alsA.from('vorwegabzug').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      jahr: 2099, betrag_cent: 1_000, quelle: 'nach_gefuehl',
    });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('vwa_quelle_bekannt');
  });

  /* Seit Migration 0085 je Kostenart, Jahr und Einheit einmal (ADR 0266).
     Ein eigenes Jahr, damit die Zeile aus dem Aufbau unberuehrt bleibt; die
     erste Zeile wird danach wieder entfernt. */
  it('nimmt dieselbe Kostenart im selben Jahr je Einheit nur einmal', async () => {
    const zeile = {
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      jahr: 2098, betrag_cent: 9_999, quelle: 'flaeche', einheit_id: einheitsId,
    };
    const erste = await alsA.from('vorwegabzug').insert(zeile);
    expect(erste.error).toBeNull();
    const { error } = await alsA.from('vorwegabzug').insert(zeile);
    expect(error).not.toBeNull();
    expect(error!.message).toContain('vwa_je_einheit_einmal');
    await alsA.from('vorwegabzug').delete().eq('jahr', 2098);
  });

  /* Zeilen ohne Einheit duerfen sich wiederholen: so stehen sie da, wenn
     zwei Gewerbeeinheiten mit Abzuegen derselben Kostenart geloescht werden,
     und eine Eindeutigkeit ueber null verweigerte das Loeschen. */
  it('nimmt eine zweite Zeile ohne Einheit fuer dieselbe Kostenart an', async () => {
    const { error } = await alsA.from('vorwegabzug').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      jahr: 2024, betrag_cent: 9_999, quelle: 'flaeche',
    });
    expect(error).toBeNull();
    await alsA.from('vorwegabzug').delete().eq('jahr', 2024).eq('betrag_cent', 9_999);
  });

  /* Der Verweis auf die Einheit aus Migration 0085 wird beim Schreiben
     geprueft (ADR 0192, Punkt 4): ein Abzug am eigenen Haus darf nicht auf
     die Einheit eines anderen zeigen. */
  it('Nutzer B kann seinen Vorwegabzug nicht der Einheit von A zuordnen', async () => {
    const { error } = await alsB.from('vorwegabzug').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      jahr: 2024, betrag_cent: 5_000, quelle: 'flaeche', einheit_id: einheitsId,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Umlagepraxis unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('umlagepraxis').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2025, schluessel: 'einheiten', herkunft: 'vermieter',
      begruendung: 'Versuch.',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Umlagepraxis von Nutzer A nicht aendern', async () => {
    // Kein Fehler, sondern null Zeilen: was B nicht sieht, kann er nicht
    // treffen. Der Nachweis ist deshalb der Wert danach, gelesen als A.
    const { data, error } = await alsB
      .from('umlagepraxis').update({ schluessel: 'personen' })
      .eq('id', umlagepraxisId).select();
    expect(error).toBeNull();
    expect(data).toEqual([]);

    const { data: danach } = await alsA
      .from('umlagepraxis').select('schluessel').eq('id', umlagepraxisId).single();
    expect(danach!.schluessel).toBe('wohnflaeche');
  });

  it('Eine leere Begruendung weist die Datenbank ab', async () => {
    // ADR 0097: auch "ich mache es weiter so" ist eine Handlung mit
    // Begruendung. Die Regel steht in der Datenbank und nicht nur in der
    // Anwendung, weil eine Anwendung sie an der zweiten Stelle vergisst.
    const { error } = await alsA.from('umlagepraxis').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: eigeneKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', herkunft: 'vermieter',
      begruendung: '   ',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  it('Dieselbe Kostenart darf im naechsten Jahr einen anderen Schluessel haben', async () => {
    // Das ist der Zweck von gilt_ab_jahr im Eindeutigkeitsschluessel: die
    // Vorjahreszeile bleibt stehen, und damit bleibt die Tatsache feststellbar,
    // DASS der Schluessel gewechselt hat.
    const { error } = await alsA.from('umlagepraxis').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2025, schluessel: 'personen', herkunft: 'vermieter',
      begruendung: 'Ab 2025 nach Personen, weil Wohnungszaehler eingebaut wurden.',
    });
    expect(error).toBeNull();

    const { data } = await alsA.from('umlagepraxis')
      .select('gilt_ab_jahr, schluessel')
      .eq('kostenart_id', systemKostenartId).order('gilt_ab_jahr');
    expect(data).toHaveLength(2);
    expect(data![0].schluessel).toBe('wohnflaeche');
    expect(data![1].schluessel).toBe('personen');
  });

  // --- Die gelesene eigene Abrechnung (Migration 0039, ADR 0098) -------------

  it('Nutzer A sieht sein eigenes Abrechnungsblatt', async () => {
    const { data, error } = await alsA
      .from('eigene_abrechnung').select('zeitraum_von, zeitraum_bis, saldo_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].saldo_cent).toBe(4_500);
  });

  it('Nutzer B sieht das Abrechnungsblatt von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('eigene_abrechnung').select('zeitraum_von');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann kein Abrechnungsblatt an den Beleg von A haengen', async () => {
    const { error } = await alsB.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegId, objekt_id: objektIdB,
      zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann kein Abrechnungsblatt an eine fremde Wohnung haengen', async () => {
    // Die Wohnung ist freiwillig, und genau deshalb muss sie geprueft werden:
    // ein nicht gesetzter Wert darf durch, ein fremder nicht. B braucht dafuer
    // einen eigenen Beleg, sonst weist schon die Belegpruefung ab.
    const eigenerBeleg = await dienst.from('beleg').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, bruttobetrag_cent: 5_000,
    }).select('id').single();
    expect(eigenerBeleg.error).toBeNull();

    const { error } = await alsB.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.b.id, beleg_id: eigenerBeleg.data!.id, objekt_id: objektIdB,
      einheit_id: einheitsId,
      zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Zwei Blaetter fuer dieselbe Wohnung und denselben Zeitraum weist die Datenbank ab', async () => {
    // Und zwei ohne zugeordnete Wohnung nicht. Das ist die Entscheidung aus
    // ADR 0099: je Wohnung ein Blatt, aber beliebig viele noch nicht
    // zugeordnete — Postgres zaehlt null bei `=` als verschieden, und die
    // Zuordnung entsteht erst im Pruefschritt.
    //
    // Seit Migration 0086 (ADR 0272) ist die Regel ein Ausschluss je
    // Nutzungszeitraum statt einer unique-Bedingung. Zwei Blaetter ohne
    // Nutzungszeitraum ueberschneiden sich im ganzen Jahr; die Absage kommt
    // deshalb als 23P01 (exclusion_violation) statt 23505.
    const zweiterBeleg = await dienst.from('beleg').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bruttobetrag_cent: 1_000,
    }).select('id').single();
    expect(zweiterBeleg.error).toBeNull();

    const doppelt = await alsA.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.a.id, beleg_id: zweiterBeleg.data!.id, objekt_id: objektId,
      einheit_id: einheitsId, zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31',
    });
    expect(doppelt.error).not.toBeNull();
    expect(doppelt.error!.code).toBe('23P01');

    const ohneWohnung = await alsA.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.a.id, beleg_id: zweiterBeleg.data!.id, objekt_id: objektId,
      zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31',
    });
    expect(ohneWohnung.error).toBeNull();
  });

  // --- Die Positionen der Abrechnung (Migration 0039) ------------------------

  it('Nutzer A sieht seine eigene Abrechnungsposition', async () => {
    const { data, error } = await alsA
      .from('eigene_abrechnung_position')
      .select('kostenart_text, schluessel_text, gesamt_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].kostenart_text).toBe('Heizung');
  });

  it('Nutzer B sieht die Abrechnungsposition von Nutzer A nicht', async () => {
    const { data, error } = await alsB
      .from('eigene_abrechnung_position').select('kostenart_text');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Position an ein fremdes Abrechnungsblatt haengen', async () => {
    const { error } = await alsB.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_id: eigeneAbrechnungId,
      kostenart_text: 'Versuch',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Position unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_id: eigeneAbrechnungId,
      kostenart_text: 'Versuch',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keinen Vorschlag auf die eigene Kostenart von A setzen', async () => {
    // Migration 0062, ADR 0214. Der Vorschlag ist ein zweiter Verweis auf
    // `kostenart`, und die Zugriffsregel muss ihn so pruefen wie die Wahl
    // (ADR 0035). B braucht dafuer ein eigenes Blatt, sonst scheiterte der
    // Versuch schon am fremden Elternteil und bewiese ueber die Kostenart
    // nichts.
    const belegB = await dienst.from('beleg').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB,
    }).select('id').single();
    expect(belegB.error).toBeNull();
    const blattB = await dienst.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegB.data!.id, objekt_id: objektIdB,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    }).select('id').single();
    expect(blattB.error).toBeNull();

    const fremd = await alsB.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_id: blattB.data!.id,
      kostenart_text: 'Versuch', kostenart_vorschlag_id: eigeneKostenartId,
      kostenart_vorschlag_kandidaten: [],
    });
    expect(fremd.error).not.toBeNull();
    expect(fremd.error!.code).toBe('42501');

    // Die Gegenprobe: derselbe Schreibversuch mit einer Kostenart des
    // Systemkatalogs geht durch.
    const system = await alsB.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_id: blattB.data!.id,
      kostenart_text: 'Gegenprobe', kostenart_vorschlag_id: systemKostenartId,
      kostenart_vorschlag_kandidaten: [],
    });
    expect(system.error).toBeNull();
  });

  // --- Mehrere Kostenarten je Zeile (Migration 0063) -------------------------

  it('Nutzer A sieht die Kostenarten seiner eigenen Position', async () => {
    const { data, error } = await alsA
      .from('eigene_abrechnung_position_kostenart').select('kostenart_id');
    expect(error).toBeNull();
    expect(data).toEqual([{ kostenart_id: systemKostenartId }]);
  });

  it('Nutzer B sieht die Kostenarten einer fremden Position nicht', async () => {
    const { data, error } = await alsB
      .from('eigene_abrechnung_position_kostenart').select('kostenart_id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Kostenart an eine fremde Position haengen', async () => {
    const { error } = await alsB.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_position_id: abrechnungspositionId,
      kostenart_id: eigeneKostenartId,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Kostenart unter fremder Kennung zuordnen', async () => {
    const { error } = await alsB.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_position_id: abrechnungspositionId,
      kostenart_id: eigeneKostenartId,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann seine Position nicht der eigenen Kostenart von A zuordnen', async () => {
    // B braucht dafuer eine eigene Position auf einem eigenen Blatt, sonst
    // scheiterte der Versuch schon an der fremden Zeile und bewiese ueber die
    // Kostenart nichts. Dieselbe Bauart wie beim Vorschlag oben.
    const belegB = await dienst.from('beleg').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB,
    }).select('id').single();
    expect(belegB.error).toBeNull();
    const blattB = await dienst.from('eigene_abrechnung').insert({
      benutzer_id: nutzer.b.id, beleg_id: belegB.data!.id, objekt_id: objektIdB,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    }).select('id').single();
    expect(blattB.error).toBeNull();
    const positionB = await dienst.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_id: blattB.data!.id,
      kostenart_text: 'Frisch- und Abwasser',
    }).select('id').single();
    expect(positionB.error).toBeNull();

    const fremd = await alsB.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_position_id: positionB.data!.id,
      kostenart_id: eigeneKostenartId,
    });
    expect(fremd.error).not.toBeNull();
    expect(fremd.error!.code).toBe('42501');

    // Die Gegenprobe: eine Kostenart des Systemkatalogs geht durch.
    const system = await alsB.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.b.id, eigene_abrechnung_position_id: positionB.data!.id,
      kostenart_id: systemKostenartId,
    });
    expect(system.error).toBeNull();
  });

  it('Dieselbe Kostenart zweimal in einer Position weist die Datenbank ab', async () => {
    const { error } = await alsA.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_position_id: abrechnungspositionId,
      kostenart_id: systemKostenartId,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23505');
  });

  it('Eine Position darf mehrere Kostenarten tragen', async () => {
    const { error } = await alsA.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_position_id: abrechnungspositionId,
      kostenart_id: eigeneKostenartId,
    });
    expect(error).toBeNull();
  });

  it('Eine Position ohne zugeordnete Kostenart ist erlaubt', async () => {
    // "Keine Zuordnung moeglich" ist der ehrliche Fall und kein Fehler.
    // Verworfen wird nie etwas: der Text bleibt stehen, damit die Summenprobe
    // ueber ALLE Positionen laufen kann und eine uebergangene auffaellt.
    const { error } = await alsA.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_id: eigeneAbrechnungId,
      kostenart_text: 'Sonstiges laut Blatt', gesamt_cent: 2_500,
    });
    expect(error).toBeNull();

    const { data } = await alsA.from('eigene_abrechnung_position')
      .select('kostenart_text, kostenart_id').eq('kostenart_text', 'Sonstiges laut Blatt');
    expect(data).toHaveLength(1);
    expect(data![0].kostenart_id).toBeNull();
  });

  it('Derselbe Kostenarttext zweimal auf einem Blatt weist die Datenbank ab', async () => {
    // Eindeutig ist der Text und nicht die Kennung: zwei Texte duerfen auf
    // denselben Katalogeintrag zeigen ("Muell" und "Muellabfuhr"), derselbe
    // Text nicht zweimal.
    const { error } = await alsA.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_id: eigeneAbrechnungId,
      kostenart_text: 'Heizung', gesamt_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23505');
  });

  it('Zwei Texte auf dieselbe Kostenart sind erlaubt', async () => {
    const { error } = await alsA.from('eigene_abrechnung_position').insert({
      benutzer_id: nutzer.a.id, eigene_abrechnung_id: eigeneAbrechnungId,
      kostenart_text: 'Heizkosten laut Messdienst', kostenart_id: systemKostenartId,
      gesamt_cent: 3_000,
    });
    expect(error).toBeNull();
  });

  // --- Wegfall der Umlagepraxis (Migration 0082, ADR 0263) -------------------
  //
  // Was beim alten Haus weggefallen ist, sieht nur sein Vermieter. B haengt
  // keinen Wegfall an ein Haus, ein Blatt oder ein Ziel von A, und auch A
  // aendert oder loescht einen festgehaltenen Wegfall nicht: es gibt nur
  // Lesen und Einfuegen.

  it('Nutzer A sieht seinen Wegfall der Umlagepraxis', async () => {
    const { data, error } = await alsA.from('umlagepraxis_wegfall').select('id, gilt_ab_jahr');
    expect(error).toBeNull();
    expect(data).toEqual([{ id: wegfallId, gilt_ab_jahr: 2024 }]);
  });

  it('Nutzer B sieht den Wegfall von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('umlagepraxis_wegfall').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Wegfall an ein Haus von Nutzer A haengen', async () => {
    const { error } = await alsB.from('umlagepraxis_wegfall').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  /* Am eigenen Haus von B, damit der Versuch nicht schon an der Hauspruefung
     scheitert und ueber die anderen Verweise nichts bewiese. */
  it('Nutzer B kann an sein Haus keinen Wegfall mit Blatt, Ziel oder Kostenart von Nutzer A haengen', async () => {
    const versuch = (ueber: Record<string, unknown>) => alsB.from('umlagepraxis_wegfall').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', ...ueber,
    });
    for (const ueber of [{ beleg_id: belegId }, { neues_objekt_id: objektId }, { kostenart_id: eigeneKostenartId }]) {
      const { error } = await versuch(ueber);
      expect(error).not.toBeNull();
      expect(error!.code).toBe('42501');
    }
  });

  it('Nutzer B kann keinen Wegfall unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('umlagepraxis_wegfall').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      gilt_ab_jahr: 2024, schluessel: 'wohnflaeche',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Auch Nutzer A aendert und loescht einen festgehaltenen Wegfall nicht', async () => {
    const geaendert = await alsA.from('umlagepraxis_wegfall').update({ gilt_ab_jahr: 2025 })
      .eq('id', wegfallId).select('id');
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    const geloescht = await alsA.from('umlagepraxis_wegfall').delete().eq('id', wegfallId).select('id');
    expect(geloescht.error).toBeNull();
    expect(geloescht.data).toEqual([]);
    const { data } = await alsA.from('umlagepraxis_wegfall').select('gilt_ab_jahr').eq('id', wegfallId);
    expect(data).toEqual([{ gilt_ab_jahr: 2024 }]);
  });

  it('Ein nicht angemeldeter Zugriff sieht keinen Wegfall der Umlagepraxis', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohne.from('umlagepraxis_wegfall').select('id');
    // Seit Migration 0136 (Entscheidung 8 vom 2026-10-18) hat anon kein Recht
    // auf die Tabelle: die Anfrage scheitert, statt leer zu antworten.
    expect(error?.code).toBe('42501');
    expect(data ?? []).toEqual([]);
  });

  it('Ein nicht angemeldeter Zugriff sieht keine Umlagepraxis', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await ohne.from('umlagepraxis').select('schluessel');
    // Seit Migration 0136 (Entscheidung 8 vom 2026-10-18) hat anon kein Recht
    // auf die Tabelle: die Anfrage scheitert, statt leer zu antworten.
    expect(error?.code).toBe('42501');
    expect(data ?? []).toEqual([]);
  });

  // ===========================================================================
  // Anschaffung und Darlehen, Zugriffsregeln aus Migration 0040 (ADR 0109)
  //
  // Beide tragen benutzer_id und pruefen den Elternteil ausdruecklich
  // (ADR 0035). Der Kaufpreis eines fremden Hauses und die Restschuld darauf
  // sind Angaben, die niemanden etwas angehen.
  // ===========================================================================

  it('Nutzer A sieht seine eigene Anschaffung', async () => {
    const { data, error } = await alsA.from('anschaffung').select('kaufpreis_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].kaufpreis_cent).toBe(30_000_000);
  });

  it('Nutzer B sieht die Anschaffung von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('anschaffung').select('kaufpreis_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Kaufpreis an das Haus von Nutzer A haengen', async () => {
    // Eigene Kennung, fremdes Haus. Die unique-Bedingung auf objekt_id griffe
    // erst nach der Zugriffsregel; abgewiesen werden soll die Regel, mit 42501.
    const { error } = await alsB.from('anschaffung').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, kaufpreis_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Anschaffung unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('anschaffung').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektIdB, kaufpreis_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Anschaffung von Nutzer A nicht aendern', async () => {
    const { data, error } = await alsB.from('anschaffung')
      .update({ kaufpreis_cent: 1 }).eq('id', anschaffungId).select();
    expect(error).toBeNull();
    expect(data).toEqual([]);
    const { data: danach } = await alsA.from('anschaffung')
      .select('kaufpreis_cent').eq('id', anschaffungId).single();
    expect(danach!.kaufpreis_cent).toBe(30_000_000);
  });

  it('Nutzer A kann sein eigenes Haus mit einem Kaufpreis versehen', async () => {
    // Die Gegenprobe: die Regel sperrt nicht den erlaubten Fall. Das Haus von
    // B dient hier nicht; A braucht ein zweites eigenes, weil die unique-
    // Bedingung je Haus nur eine Anschaffung zulaesst.
    const zweites = await alsA.from('objekt').insert({
      benutzer_id: nutzer.a.id, bezeichnung: 'Zweites Haus', strasse: 'Nebenstr.',
      hausnummer: '3', plz: '12345', ort: 'Teststadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    expect(zweites.error).toBeNull();

    const { error } = await alsA.from('anschaffung').insert({
      benutzer_id: nutzer.a.id, objekt_id: zweites.data!.id, kaufpreis_cent: 12_000_000,
    });
    expect(error).toBeNull();

    const doppelt = await alsA.from('anschaffung').insert({
      benutzer_id: nutzer.a.id, objekt_id: zweites.data!.id, kaufpreis_cent: 1,
    });
    expect(doppelt.error).not.toBeNull();
    expect(doppelt.error!.code).toBe('23505');

    await dienst.from('objekt').delete().eq('id', zweites.data!.id);
  });

  it('Einen Kaufpreis von null weist die Datenbank ab', async () => {
    const { error } = await alsA.from('anschaffung').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektIdB, kaufpreis_cent: 0,
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer A sieht sein eigenes Darlehen', async () => {
    const { data, error } = await alsA.from('darlehen').select('bezeichnung, restschuld_cent');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].restschuld_cent).toBe(20_000_000);
  });

  it('Nutzer B sieht das Darlehen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('darlehen').select('bezeichnung');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann kein Darlehen an das Haus von Nutzer A haengen', async () => {
    const { error } = await alsB.from('darlehen').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektId, bezeichnung: 'Versuch',
      darlehenssumme_cent: 1, auszahlung_am: '2024-01-01', zins_hundertstel: 100,
      rate_monat_cent: 1, restschuld_cent: 1, restschuld_am: '2024-01-01',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann kein Darlehen unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('darlehen').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektIdB, bezeichnung: 'Versuch',
      darlehenssumme_cent: 1, auszahlung_am: '2024-01-01', zins_hundertstel: 100,
      rate_monat_cent: 1, restschuld_cent: 1, restschuld_am: '2024-01-01',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann das Darlehen von Nutzer A nicht aendern oder loeschen', async () => {
    const { data, error } = await alsB.from('darlehen')
      .update({ restschuld_cent: 1 }).eq('id', darlehenId).select();
    expect(error).toBeNull();
    expect(data).toEqual([]);

    await alsB.from('darlehen').delete().eq('id', darlehenId);
    const { data: danach } = await alsA.from('darlehen')
      .select('restschuld_cent').eq('id', darlehenId).single();
    expect(danach!.restschuld_cent).toBe(20_000_000);
  });

  it('Eine Restschuld ueber der Darlehenssumme weist die Datenbank ab', async () => {
    const { error } = await alsA.from('darlehen').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bezeichnung: 'Zu viel',
      darlehenssumme_cent: 100, auszahlung_am: '2024-01-01', zins_hundertstel: 100,
      rate_monat_cent: 1, restschuld_cent: 101, restschuld_am: '2024-01-01',
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('23514');
  });

  it('Ein nicht angemeldeter Zugriff sieht weder Anschaffung noch Darlehen', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const a = await ohne.from('anschaffung').select('kaufpreis_cent');
    const d = await ohne.from('darlehen').select('bezeichnung');
    expect(a.data ?? []).toEqual([]);
    expect(d.data ?? []).toEqual([]);
    // Seit Migration 0136 schon am fehlenden Recht (Entscheidung 8).
    expect([a.error?.code, d.error?.code]).toEqual(['42501', '42501']);
  });
  // ===========================================================================
  // Mietanpassung, Zugriffsregel aus Migration 0042 (ADR 0119)
  //
  // Sie traegt benutzer_id und prueft das Mietverhaeltnis ausdruecklich
  // (ADR 0035). Was ein fremder Mieter zahlt und ob er einer Erhoehung
  // zugestimmt hat, geht niemanden etwas an — und eine Anpassung, die sich an
  // ein fremdes Mietverhaeltnis haengen liesse, aenderte dessen Miete.
  // ===========================================================================

  it('Nutzer A sieht seine eigene Mietanpassung', async () => {
    const { data, error } = await alsA.from('mietanpassung')
      .select('anlass, kaltmiete_neu_cent, zustimmung');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].kaltmiete_neu_cent).toBe(95_000);
    expect(data![0].zustimmung).toBe('offen');
  });

  it('Nutzer B sieht die Mietanpassung von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('mietanpassung').select('kaltmiete_neu_cent');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Anpassung an das Mietverhaeltnis von Nutzer A haengen', async () => {
    // Eigene Kennung, fremdes Mietverhaeltnis. Genau der Fall aus ADR 0035:
    // ohne die ausdrueckliche Pruefung des Elternteils stuende die Zeile da,
    // obwohl B das Mietverhaeltnis nie zu sehen bekommt.
    const { error } = await alsB.from('mietanpassung').insert({
      benutzer_id: nutzer.b.id, mietverhaeltnis_id: mietverhaeltnisId,
      anlass: 'mieterhoehung', gilt_ab: '2026-01-01', kaltmiete_neu_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keine Anpassung unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('mietanpassung').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnisId,
      anlass: 'mieterhoehung', gilt_ab: '2026-02-01', kaltmiete_neu_cent: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Zustimmung von Nutzer A nicht setzen', async () => {
    // Der gefaehrlichste Schreibfall: nicht die Miete aendern, sondern die
    // Frage beantworten, die dem anderen gestellt ist.
    const { data, error } = await alsB.from('mietanpassung')
      .update({ zustimmung: 'erteilt', zustimmung_am: '2025-08-01' })
      .eq('id', mietanpassungId).select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);

    const nach = await alsA.from('mietanpassung').select('zustimmung').eq('id', mietanpassungId);
    expect(nach.data![0].zustimmung).toBe('offen');
  });

  it('Ein nicht angemeldeter Zugriff sieht keine Mietanpassung', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const m = await ohne.from('mietanpassung').select('kaltmiete_neu_cent');
    expect(m.data ?? []).toEqual([]);
    expect(m.error?.code).toBe('42501'); // seit Migration 0136
  });

  // --- Fassungen der Dokumente an Mieter (Migration 0072, ADR 0246) ----------
  //
  // Was hinausgeht, gehoert nur dem, der es schreibt: B sieht keine Fassung
  // von A, haengt keine an ein Mietverhaeltnis von A, und auch A aendert eine
  // freigegebene Fassung nicht mehr.

  it('Nutzer A sieht seine Fassung', async () => {
    const { data, error } = await alsA.from('ausgangsfassung').select('id, zustand, fassung');
    expect(error).toBeNull();
    expect(data).toEqual([{ id: ausgangsfassungId, zustand: 'geprueft', fassung: 1 }]);
  });

  it('Nutzer B sieht die Fassungen von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('ausgangsfassung').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Fassung an ein Mietverhaeltnis von Nutzer A haengen', async () => {
    const { error } = await alsB.from('ausgangsfassung').insert({
      benutzer_id: nutzer.b.id, art: 'betriebskostenabrechnung', mietverhaeltnis_id: zweitesMietverhaeltnisId,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', datei_pfad: `${nutzer.b.id}/abrechnung/x.pdf`,
      pruefsumme: 'b'.repeat(64), groesse_bytes: 1000, inhalt: {},
    });
    expect(error).not.toBeNull();
  });

  it('Nutzer B kann keine Fassung unter fremder Kennung anlegen', async () => {
    const { error } = await alsB.from('ausgangsfassung').insert({
      benutzer_id: nutzer.a.id, art: 'betriebskostenabrechnung', mietverhaeltnis_id: zweitesMietverhaeltnisId,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', datei_pfad: `${nutzer.a.id}/abrechnung/x.pdf`,
      pruefsumme: 'b'.repeat(64), groesse_bytes: 1000, inhalt: {},
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann die Fassung von Nutzer A weder aendern noch loeschen', async () => {
    const geaendert = await alsB.from('ausgangsfassung').update({ versandweg: 'post', versendet_am: '2025-03-02', zustand: 'versendet' })
      .eq('id', ausgangsfassungId).select('id');
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    const geloescht = await alsB.from('ausgangsfassung').delete().eq('id', ausgangsfassungId).select('id');
    expect(geloescht.error).toBeNull();
    expect(geloescht.data).toEqual([]);
  });

  it('Auch Nutzer A aendert und loescht eine freigegebene Fassung nicht', async () => {
    const geaendert = await alsA.from('ausgangsfassung').update({ pruefsumme: 'c'.repeat(64) }).eq('id', ausgangsfassungId);
    expect(geaendert.error).not.toBeNull();
    const geloescht = await alsA.from('ausgangsfassung').delete().eq('id', ausgangsfassungId);
    expect(geloescht.error).not.toBeNull();
    const { data } = await alsA.from('ausgangsfassung').select('pruefsumme').eq('id', ausgangsfassungId);
    expect(data).toEqual([{ pruefsumme: 'a'.repeat(64) }]);
  });

  it('Auch Nutzer A legt keine Fassung gleich als freigegeben an', async () => {
    // Freigegeben wird durch einen Uebergang aus dem Entwurf, nie an ihm
    // vorbei (Ausloeser aus 0072). Das zweite Mietverhaeltnis ist frei, damit
    // keine Eindeutigkeit den Versuch vorher abfaengt.
    const { error } = await alsA.from('ausgangsfassung').insert({
      benutzer_id: nutzer.a.id, art: 'betriebskostenabrechnung', mietverhaeltnis_id: zweitesMietverhaeltnisId,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', zustand: 'geprueft', fassung: 1,
      freigegeben_am: '2025-03-01T10:00:00Z', datei_pfad: `${nutzer.a.id}/abrechnung/vorbei.pdf`,
      pruefsumme: 'd'.repeat(64), groesse_bytes: 1000, inhalt: {},
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('P0001');
  });

  it('Ein nicht angemeldeter Zugriff sieht keine Fassung', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const f = await ohne.from('ausgangsfassung').select('id');
    expect(f.data ?? []).toEqual([]);
    expect(f.error?.code).toBe('42501'); // seit Migration 0136
  });

  // --- Anteile einer Direktzuordnung (Migration 0126, ADR 0357) -------------
  //
  // Zwei Tabellen: die Anteile an einer Kostenzeile (Elternteile Kostenzeile
  // und Wohnung) und die gemerkten Anteile des Hauses (Haus, Kostenart, Blatt
  // und Wohnung, wie die Umlagepraxis). Die Zeile von A entsteht hier, nicht
  // im gemeinsamen Aufbau oben: die Faelle davor zaehlen die Kostenzeilen von A.

  let anteilPositionId = '';

  it('Nutzer A legt eine Direktzuordnung mit Anteilen an und liest sie', async () => {
    // Seit 0126 steht an einer Direktzuordnung mit Anteilen keine Wohnung.
    const position = await dienst.from('kostenposition').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId,
      kostenart_id: systemKostenartId, betrag_cent: 2_374,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'direktzuordnung', einheit_id: null,
    }).select('id').single();
    expect(position.error).toBeNull();
    anteilPositionId = position.data!.id;

    const angelegt = await alsA.from('kostenposition_anteil').insert([
      { benutzer_id: nutzer.a.id, kostenposition_id: anteilPositionId, einheit_id: einheitsId, anteil: 3 },
      { benutzer_id: nutzer.a.id, kostenposition_id: anteilPositionId, einheit_id: zweiteEinheitId, anteil: 2 },
    ]);
    expect(angelegt.error).toBeNull();
    const { data, error } = await alsA.from('kostenposition_anteil').select('anteil').eq('kostenposition_id', anteilPositionId);
    expect(error).toBeNull();
    expect(data!.map((z) => z.anteil).sort()).toEqual([2, 3]);
  });

  it('Nutzer B sieht die Anteile von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('kostenposition_anteil').select('anteil');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Anteil unter fremder Kennung einfügen', async () => {
    const { error } = await alsB.from('kostenposition_anteil').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: anteilPositionId, einheit_id: einheitsId, anteil: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
  });

  it('Nutzer B kann keinen Anteil an eine fremde Kostenzeile hängen', async () => {
    // Eigene Kennung, fremde Kostenzeile und Wohnung. Die Kombination ist
    // neu, damit nicht die Eindeutigkeit abweist statt der Regel.
    const neu = await dienst.from('einheit').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, bezeichnung: 'DG', wohnflaeche_m2: 50,
    }).select('id').single();
    expect(neu.error).toBeNull();
    const { error } = await alsB.from('kostenposition_anteil').insert({
      benutzer_id: nutzer.b.id, kostenposition_id: anteilPositionId, einheit_id: neu.data!.id, anteil: 1,
    });
    expect(error).not.toBeNull();
    expect(error!.code).toBe('42501');
    await dienst.from('einheit').delete().eq('id', neu.data!.id);
  });

  it('Nutzer B kann die Anteile von Nutzer A weder ändern noch löschen', async () => {
    const geaendert = await alsB.from('kostenposition_anteil').update({ anteil: 99 })
      .eq('kostenposition_id', anteilPositionId).select();
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    await alsB.from('kostenposition_anteil').delete().eq('kostenposition_id', anteilPositionId);
    const nachher = await dienst.from('kostenposition_anteil').select('anteil').eq('kostenposition_id', anteilPositionId);
    expect(nachher.data!.map((z) => z.anteil).sort()).toEqual([2, 3]);
  });

  it('Ein Anteil unter 0 und dieselbe Wohnung zweimal weist die Datenbank ab', async () => {
    const negativ = await alsA.from('kostenposition_anteil').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: anteilPositionId, einheit_id: einheitsId, anteil: -1,
    });
    expect(negativ.error).not.toBeNull();
    const doppelt = await alsA.from('kostenposition_anteil').insert({
      benutzer_id: nutzer.a.id, kostenposition_id: anteilPositionId, einheit_id: einheitsId, anteil: 1,
    });
    expect(doppelt.error).not.toBeNull();
    expect(doppelt.error!.code).toBe('23505');
  });

  it('Eine Wohnung steht nur an einer Direktzuordnung', async () => {
    const { error } = await dienst.from('kostenposition').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, objekt_id: objektId,
      kostenart_id: systemKostenartId, betrag_cent: 1,
      leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'wohnflaeche', einheit_id: einheitsId,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('kp_einheit_nur_bei_direktzuordnung');
  });

  it('Mit der Kostenzeile fallen ihre Anteile', async () => {
    await dienst.from('kostenposition').delete().eq('id', anteilPositionId);
    const { data } = await dienst.from('kostenposition_anteil').select('id').eq('kostenposition_id', anteilPositionId);
    expect(data).toEqual([]);
  });

  it('Nutzer A merkt sich Anteile seines Hauses und liest sie', async () => {
    const angelegt = await alsA.from('umlagepraxis_anteil').insert([
      { benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId, einheit_id: einheitsId,
        anteil: 1_390, herkunft: 'abrechnung', quelle_beleg_id: belegId, zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31' },
      { benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: systemKostenartId, einheit_id: zweiteEinheitId,
        anteil: 927, herkunft: 'abrechnung', quelle_beleg_id: belegId, zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31' },
    ]);
    expect(angelegt.error).toBeNull();
    const { data, error } = await alsA.from('umlagepraxis_anteil').select('anteil, herkunft');
    expect(error).toBeNull();
    expect(data!.map((z) => z.anteil).sort((a, b) => a - b)).toEqual([927, 1_390]);
  });

  it('Nutzer B sieht die gemerkten Anteile von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('umlagepraxis_anteil').select('anteil');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Anteile an ein fremdes Haus, eine fremde Wohnung oder ein fremdes Blatt hängen', async () => {
    const versuch = (ueber: Record<string, unknown>) => alsB.from('umlagepraxis_anteil').insert({
      benutzer_id: nutzer.b.id, objekt_id: objektIdB, kostenart_id: systemKostenartId,
      einheit_id: null, anteil: 1, herkunft: 'hand', ...ueber,
    });
    for (const ueber of [
      { objekt_id: objektId },
      { einheit_id: einheitsId },
      { kostenart_id: eigeneKostenartId },
      { herkunft: 'abrechnung', quelle_beleg_id: belegId, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31' },
      { benutzer_id: nutzer.a.id, objekt_id: objektId },
    ]) {
      const { error } = await versuch(ueber);
      expect(error, JSON.stringify(ueber)).not.toBeNull();
      expect(error!.code, JSON.stringify(ueber)).toBe('42501');
    }
  });

  it('Nutzer B kann die gemerkten Anteile von Nutzer A weder ändern noch löschen', async () => {
    const geaendert = await alsB.from('umlagepraxis_anteil').update({ anteil: 1 }).eq('objekt_id', objektId).select();
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    const geloescht = await alsB.from('umlagepraxis_anteil').delete().eq('objekt_id', objektId).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await alsA.from('umlagepraxis_anteil').select('anteil');
    expect(data).toHaveLength(2);
  });

  it('Aus der Abrechnung nur mit Zeitraum, von Hand nur ohne', async () => {
    const ohneZeitraum = await alsA.from('umlagepraxis_anteil').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: eigeneKostenartId,
      einheit_id: einheitsId, anteil: 1, herkunft: 'abrechnung',
    });
    expect(ohneZeitraum.error).not.toBeNull();
    expect(ohneZeitraum.error!.message).toContain('upa_zeitraum_genau_aus_abrechnung');
    const vonHandMitZeitraum = await alsA.from('umlagepraxis_anteil').insert({
      benutzer_id: nutzer.a.id, objekt_id: objektId, kostenart_id: eigeneKostenartId,
      einheit_id: einheitsId, anteil: 1, herkunft: 'hand', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    });
    expect(vonHandMitZeitraum.error).not.toBeNull();
  });

  it('Ein nicht angemeldeter Zugriff sieht keine Anteile', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const a = await ohne.from('kostenposition_anteil').select('id');
    expect(a.data ?? []).toEqual([]);
    const b = await ohne.from('umlagepraxis_anteil').select('id');
    expect(b.data ?? []).toEqual([]);
    expect([a.error?.code, b.error?.code]).toEqual(['42501', '42501']); // seit Migration 0136
  });

  // --- Profil nur auf Einladung. ADR 0396, Migration 0137 ---------------------
  //
  // Ein Konto legt seine Profilzeile nur an, wenn es die Kennzeichnung
  // `eingeladen` in `app_metadata` traegt, die allein der Dienstschluessel
  // setzt. Aendern bleibt, auch fuer ein Konto ohne sie.

  /** Ein drittes Konto fuer genau einen Fall, danach wieder entfernt. */
  async function mitKonto(
    name: string,
    eingeladen: boolean,
    fall: (als: SupabaseClient, id: string) => Promise<void>,
    profilVorher = false,
  ): Promise<void> {
    const email = `isolation-${name}-${kennung}@example.invalid`;
    const passwort = `${name.toUpperCase()}!${kennung}xyz`;
    const { data, error } = await dienst.auth.admin.createUser({
      email, password: passwort, email_confirm: true,
      ...(eingeladen ? { app_metadata: { eingeladen: true } } : {}),
    });
    if (error) throw new Error(`Konto ${name}: ${error.message}`);
    try {
      if (profilVorher) {
        const pf = await dienst.from('profil').insert({ id: data.user.id, anzeigename: `Isolationstest ${name}` });
        if (pf.error) throw new Error(`Profil ${name}: ${pf.error.message}`);
      }
      await fall(await melde(email, passwort), data.user.id);
    } finally {
      await dienst.auth.admin.deleteUser(data.user.id);
    }
  }

  it('Ein Konto ohne Kennzeichnung legt sich kein Profil an, auch nicht ueber seine eigenen Angaben', async () => {
    await mitKonto('c', false, async (als, id) => {
      // Was der Nutzer selbst setzen kann, landet in user_metadata und zaehlt nicht.
      const selbst = await als.auth.updateUser({ data: { eingeladen: true } });
      expect(selbst.error).toBeNull();
      const angelegt = await als.from('profil').insert({ id, anzeigename: 'Ohne Einladung' });
      expect(angelegt.error).not.toBeNull();
      expect(angelegt.error!.code).toBe('42501');
      const upsert = await als.from('profil').upsert({ id, anzeigename: 'Ohne Einladung' });
      expect(upsert.error).not.toBeNull();
      const { data } = await dienst.from('profil').select('id').eq('id', id);
      expect(data).toEqual([]);
    });
  });

  it('Ein eingeladenes Konto legt sein Profil an und aendert es', async () => {
    await mitKonto('d', true, async (als, id) => {
      const angelegt = await als.from('profil').upsert({ id, anzeigename: 'Eingeladen' });
      expect(angelegt.error).toBeNull();
      const geaendert = await als.from('profil').update({ anzeigename: 'Eingeladen, geaendert' }).eq('id', id).select('anzeigename');
      expect(geaendert.error).toBeNull();
      expect(geaendert.data).toEqual([{ anzeigename: 'Eingeladen, geaendert' }]);
    });
  });

  it('Ein Konto mit Profil und ohne Kennzeichnung aendert sein Profil weiter', async () => {
    await mitKonto('e', false, async (als, id) => {
      // Ueber `update`, wie `speichereProfil` es seit ADR 0396 zuerst versucht:
      // die Regel fuers Anlegen gilt dort nicht.
      const geaendert = await als.from('profil').update({ anzeigename: 'Schon da, geaendert' }).eq('id', id).select('anzeigename');
      expect(geaendert.error).toBeNull();
      expect(geaendert.data).toEqual([{ anzeigename: 'Schon da, geaendert' }]);
    }, true);
  });

  it('Nutzer B legt kein Profil unter der Kennung von A an, auch eingeladen nicht', async () => {
    const { error } = await alsB.from('profil').insert({ id: nutzer.a.id, anzeigename: 'Fremd' });
    expect(error).not.toBeNull();
  });

  // --- Leseverbrauch. ADR 0397, Migration 0138 --------------------------------

  it('Nutzer A zaehlt sein Lesen und liest den Zaehler, Nutzer B sieht davon nichts', async () => {
    const erst = await alsA.rpc('zaehle_lesen', { aufrufe: 2, seiten: 3 });
    expect(erst.error).toBeNull();
    expect(erst.data).toMatchObject({ aufrufe: 2, seiten: 3 });
    const dann = await alsA.rpc('zaehle_lesen', { aufrufe: 1, seiten: 0 });
    expect(dann.data).toMatchObject({ aufrufe: 3, seiten: 3 });

    const { data, error } = await alsA.from('leseverbrauch').select('benutzer_id, aufrufe, seiten');
    expect(error).toBeNull();
    expect(data).toEqual([{ benutzer_id: nutzer.a.id, aufrufe: 3, seiten: 3 }]);

    const fremd = await alsB.from('leseverbrauch').select('benutzer_id');
    expect(fremd.error).toBeNull();
    expect(fremd.data).toEqual([]);
  });

  it('Niemand schreibt den Zaehler selbst, auch A nicht', async () => {
    const angelegt = await alsA.from('leseverbrauch').insert({ benutzer_id: nutzer.a.id, tag: '2020-01-01' });
    expect(angelegt.error).not.toBeNull();
    const geaendert = await alsA.from('leseverbrauch').update({ seiten: 0 }).eq('benutzer_id', nutzer.a.id).select();
    expect(geaendert.error).not.toBeNull();
    const geloescht = await alsA.from('leseverbrauch').delete().eq('benutzer_id', nutzer.a.id).select();
    expect(geloescht.error).not.toBeNull();
    const fremd = await alsB.from('leseverbrauch').insert({ benutzer_id: nutzer.a.id, tag: '2020-01-01' });
    expect(fremd.error).not.toBeNull();

    // Nur aufwaerts: eine negative Zahl nimmt die Funktion nicht.
    const weniger = await alsA.rpc('zaehle_lesen', { aufrufe: -1, seiten: 0 });
    expect(weniger.error).not.toBeNull();
    expect(weniger.error!.code).toBe('22023');

    const { data } = await alsA.from('leseverbrauch').select('aufrufe, seiten');
    expect(data).toEqual([{ aufrufe: 3, seiten: 3 }]);
  });

  it('Ohne Anmeldung wird nichts gezaehlt und nichts gelesen', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const gezaehlt = await ohne.rpc('zaehle_lesen', { aufrufe: 1, seiten: 1 });
    expect(gezaehlt.error).not.toBeNull();
    const { data } = await ohne.from('leseverbrauch').select('tag');
    expect(data ?? []).toEqual([]);
  });

  // --- In einem Zug. ADR 0397, Migration 0139 ---------------------------------
  //
  // Die Funktionen schreiben mit den Rechten des Aufrufers. Was B ueber sie
  // versucht, scheitert genau wie ueber die Schnittstelle: eine fremde Zeile
  // trifft er nicht, eine Zeile unter fremder Kennung weist die Regel ab.

  it('Ueber den Zug aendert B kein Mietverhaeltnis von A, und mit mindestens faellt alles', async () => {
    const vorher = await dienst.from('mietverhaeltnis').select('ende, kaution_cent').eq('id', zweitesMietverhaeltnisId).single();
    const still = await alsB.rpc('speichere_mietverhaeltnisse', {
      schritte: [{ art: 'aendern', tabelle: 'mietverhaeltnis', werte: { kaution_cent: 1 }, wo: { id: zweitesMietverhaeltnisId } }],
    });
    expect(still.error).toBeNull();
    expect(still.data).toEqual({ ok: true, zeilen: [0] });

    const mindestens = await alsB.rpc('speichere_mietverhaeltnisse', {
      schritte: [{
        art: 'aendern', tabelle: 'mietverhaeltnis', werte: { kaution_cent: 1 },
        wo: { id: zweitesMietverhaeltnisId }, mindestens: 1,
      }],
    });
    expect(mindestens.data).toMatchObject({ ok: false, schritt: 1, code: 'P0002' });

    const nachher = await dienst.from('mietverhaeltnis').select('ende, kaution_cent').eq('id', zweitesMietverhaeltnisId).single();
    expect(nachher.data).toEqual(vorher.data);
  });

  it('Ueber den Zug legt B nichts unter fremder Kennung und nichts an fremdem Bestand an', async () => {
    const unterA = await alsB.rpc('speichere_mietverhaeltnisse', {
      schritte: [{ art: 'anlegen', tabelle: 'mietverhaeltnis', zeilen: [{ benutzer_id: nutzer.a.id, einheit_id: zweiteEinheitId, beginn: '2031-01-01' }] }],
    });
    expect(unterA.error).toBeNull();
    expect(unterA.data).toMatchObject({ ok: false, schritt: 1, code: '42501' });

    const anFremderWohnung = await alsB.rpc('speichere_mietverhaeltnisse', {
      schritte: [{ art: 'anlegen', tabelle: 'mietverhaeltnis', zeilen: [{ benutzer_id: nutzer.b.id, einheit_id: zweiteEinheitId, beginn: '2031-01-01' }] }],
    });
    expect(anFremderWohnung.data).toMatchObject({ ok: false, schritt: 1, code: '42501' });

    const anFremdemMieter = await alsB.rpc('speichere_mietverhaeltnisse', {
      schritte: [{ art: 'anlegen', tabelle: 'mietverhaeltnis_mieter', zeilen: [{ mietverhaeltnis_id: zweitesMietverhaeltnisId, mieter_id: mieterId, rolle: 'mitmieter' }] }],
    });
    expect(anFremdemMieter.data).toMatchObject({ ok: false, schritt: 1, code: '42501' });

    const { data } = await dienst.from('mietverhaeltnis').select('id').eq('einheit_id', zweiteEinheitId).gte('beginn', '2031-01-01');
    expect(data).toEqual([]);
  });

  it('Ueber den Zug nimmt B keine Bestaetigung von A zurueck', async () => {
    const r = await alsB.rpc('nimm_bestaetigung_zurueck', {
      schritte: [
        { art: 'entfernen', tabelle: 'kostenposition', wo: { beleg_id: belegId } },
        { art: 'aendern', tabelle: 'beleg', werte: { notiz: 'fremd' }, wo: { id: belegId } },
      ],
    });
    expect(r.error).toBeNull();
    expect(r.data).toEqual({ ok: true, zeilen: [0, 0] });
    const { data } = await dienst.from('kostenposition').select('id').eq('id', positionsId);
    expect(data).toEqual([{ id: positionsId }]);
    const beleg = await dienst.from('beleg').select('notiz').eq('id', belegId).single();
    expect(beleg.data?.notiz ?? null).not.toBe('fremd');
  });

  it('Ein Zug schreibt nur an seinen Tabellen und nie ohne Bedingung', async () => {
    const fremdeTabelle = await alsA.rpc('nimm_bestaetigung_zurueck', {
      schritte: [{ art: 'entfernen', tabelle: 'mietverhaeltnis', wo: { id: zweitesMietverhaeltnisId } }],
    });
    expect(fremdeTabelle.data).toMatchObject({ ok: false, schritt: 1, code: '42501' });
    const ohneBedingung = await alsA.rpc('speichere_mietverhaeltnisse', {
      schritte: [{ art: 'entfernen', tabelle: 'mieter', wo: {} }],
    });
    expect(ohneBedingung.data).toMatchObject({ ok: false, schritt: 1, code: '22023' });

    const mv = await dienst.from('mietverhaeltnis').select('id').eq('id', zweitesMietverhaeltnisId);
    expect(mv.data).toHaveLength(1);
    const mieter = await dienst.from('mieter').select('id').eq('id', mieterId);
    expect(mieter.data).toHaveLength(1);
  });

  it('Ein Zug schreibt ganz oder gar nicht', async () => {
    const vorher = await dienst.from('mietverhaeltnis').select('kaution_cent').eq('id', zweitesMietverhaeltnisId).single();
    const r = await alsA.rpc('speichere_mietverhaeltnisse', {
      schritte: [
        { art: 'aendern', tabelle: 'mietverhaeltnis', werte: { kaution_cent: (vorher.data?.kaution_cent ?? 0) + 4_242 }, wo: { id: zweitesMietverhaeltnisId } },
        { art: 'anlegen', tabelle: 'kaltmiete_zeitraum', zeilen: [{ benutzer_id: nutzer.a.id, mietverhaeltnis_id: zweitesMietverhaeltnisId, gueltig_ab: 'kein Datum', betrag_cent: 1 }] },
      ],
    });
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ ok: false, schritt: 2 });
    const nachher = await dienst.from('mietverhaeltnis').select('kaution_cent').eq('id', zweitesMietverhaeltnisId).single();
    expect(nachher.data).toEqual(vorher.data);
  });

  it('Ein Zug von A legt an, aendert und entfernt in seiner Reihenfolge', async () => {
    const id = crypto.randomUUID();
    const r = await alsA.rpc('speichere_mietverhaeltnisse', {
      schritte: [
        { art: 'anlegen', tabelle: 'mieter', zeilen: [{ id, benutzer_id: nutzer.a.id, vorname: 'Zug', nachname: 'Probe' }] },
        { art: 'aendern', tabelle: 'mieter', werte: { email: null, telefon: '0' }, wo: { id }, mindestens: 1 },
        { art: 'entfernen', tabelle: 'mieter', wo: { id: [id] } },
      ],
    });
    expect(r.error).toBeNull();
    expect(r.data).toEqual({ ok: true, zeilen: [1, 1, 1] });
    const { data } = await dienst.from('mieter').select('id').eq('id', id);
    expect(data).toEqual([]);
  });

  it('Ohne Anmeldung ist kein Zug aufrufbar', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const r = await ohne.rpc('speichere_mietverhaeltnisse', { schritte: [] });
    expect(r.error).not.toBeNull();
    const z = await ohne.rpc('nimm_bestaetigung_zurueck', { schritte: [] });
    expect(z.error).not.toBeNull();
  });

  // --- Lohnkosten des Messdienstes (Migration 0141, ADR 0403) ---------------
  //
  // Elternteile Beleg und Wohnung, beide mit Eigentuemer. Die Zeile von A
  // entsteht hier, wie bei den Anteilen oben.

  const LOHN = { bezeichnung: 'Kaminreinigung', art: 'handwerk', gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907 };

  it('Nutzer A legt Lohnkosten des Messdienstes an und liest sie', async () => {
    const angelegt = await alsA.from('messdienst_lohnkosten').insert({
      benutzer_id: nutzer.a.id, beleg_id: belegId, einheit_id: einheitsId, reihe: 0, ...LOHN,
    });
    expect(angelegt.error).toBeNull();
    const { data, error } = await alsA.from('messdienst_lohnkosten').select('bezeichnung, anteil_cent').eq('beleg_id', belegId);
    expect(error).toBeNull();
    expect(data).toEqual([{ bezeichnung: 'Kaminreinigung', anteil_cent: 1_907 }]);
  });

  it('Nutzer B sieht die Lohnkosten des Messdienstes von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('messdienst_lohnkosten').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keine Lohnkosten unter fremder Kennung, an einen fremden Beleg oder eine fremde Wohnung hängen', async () => {
    for (const ueber of [
      { benutzer_id: nutzer.a.id },
      { benutzer_id: nutzer.b.id },
      { benutzer_id: nutzer.b.id, einheit_id: zweiteEinheitId },
    ]) {
      const { error } = await alsB.from('messdienst_lohnkosten').insert({
        beleg_id: belegId, einheit_id: einheitsId, reihe: 1, ...LOHN, ...ueber,
      });
      expect(error, JSON.stringify(ueber)).not.toBeNull();
      expect(error!.code, JSON.stringify(ueber)).toBe('42501');
    }
  });

  it('Nutzer B kann die Lohnkosten von Nutzer A weder ändern noch löschen', async () => {
    const geaendert = await alsB.from('messdienst_lohnkosten').update({ anteil_cent: 1 }).eq('beleg_id', belegId).select();
    expect(geaendert.error).toBeNull();
    expect(geaendert.data).toEqual([]);
    const geloescht = await alsB.from('messdienst_lohnkosten').delete().eq('beleg_id', belegId).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await dienst.from('messdienst_lohnkosten').select('anteil_cent').eq('beleg_id', belegId);
    expect(data).toEqual([{ anteil_cent: 1_907 }]);
  });

  // Seit Migration 0141 faellt `messdienst_lohnkosten` im Zug der Ruecknahme
  // (`nimm_bestaetigung_zurueck`, ADR 0397). Auch dort trifft B keine Zeile von A.
  it('Über den Zug der Rücknahme entfernt Nutzer B keine Lohnkosten von Nutzer A', async () => {
    const r = await alsB.rpc('nimm_bestaetigung_zurueck', {
      schritte: [{ art: 'entfernen', tabelle: 'messdienst_lohnkosten', wo: { beleg_id: belegId } }],
    });
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ ok: true, zeilen: [0] });
    const { data } = await dienst.from('messdienst_lohnkosten').select('anteil_cent').eq('beleg_id', belegId);
    expect(data).toEqual([{ anteil_cent: 1_907 }]);
  });

  it('Ein Anteil über den Lohnkosten, eine unbekannte Art und ein halber Zeitraum weist die Datenbank ab', async () => {
    const zeile = { benutzer_id: nutzer.a.id, beleg_id: belegId, einheit_id: einheitsId, reihe: 2, ...LOHN };
    const zuViel = await alsA.from('messdienst_lohnkosten').insert({ ...zeile, anteil_cent: 20_000 });
    expect(zuViel.error?.message).toContain('mlk_anteil_in_lohnkosten');
    const art = await alsA.from('messdienst_lohnkosten').insert({ ...zeile, art: 'minijob' });
    expect(art.error?.message).toContain('mlk_art_bekannt');
    const halb = await alsA.from('messdienst_lohnkosten').insert({ ...zeile, nutzung_von: '2025-01-01' });
    expect(halb.error?.message).toContain('mlk_nutzung_ganz');
  });

  it('Ein nicht angemeldeter Zugriff sieht keine Lohnkosten des Messdienstes', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const a = await ohne.from('messdienst_lohnkosten').select('id');
    expect(a.data ?? []).toEqual([]);
    await dienst.from('messdienst_lohnkosten').delete().eq('beleg_id', belegId);
  });

  // --- Klickspur. ADR 0441, Migration 0148 ------------------------------------
  //
  // Ein Konto legt nur eigene Zeilen an und liest keine, auch die eigenen nicht.
  // Gelesen wird mit dem Dienstschluessel.

  const SPUR = {
    sitzung: '00000000-0000-4000-8000-000000000148',
    folge: 0,
    art: 'browser',
    ereignisse: [{ t: 1_761_744_000_000, art: 'klick', beschriftung: 'Weiter' }],
  };

  it('Nutzer A legt seine Klickspur an und liest sie nicht, Nutzer B sieht sie auch nicht', async () => {
    const angelegt = await alsA.from('klickspur').insert({ ...SPUR, benutzer_id: nutzer.a.id });
    expect(angelegt.error).toBeNull();

    const eigen = await alsA.from('klickspur').select('id');
    expect(eigen.data ?? []).toEqual([]);
    const fremd = await alsB.from('klickspur').select('id');
    expect(fremd.data ?? []).toEqual([]);

    const { data } = await dienst.from('klickspur').select('benutzer_id, art').eq('sitzung', SPUR.sitzung);
    expect(data).toEqual([{ benutzer_id: nutzer.a.id, art: 'browser' }]);
  });

  it('Nutzer B legt keine Klickspur unter dem Namen von A an', async () => {
    const fremd = await alsB.from('klickspur').insert({ ...SPUR, folge: 1, benutzer_id: nutzer.a.id });
    expect(fremd.error).not.toBeNull();
  });

  it('Niemand aendert oder loescht eine Klickspur, auch A nicht', async () => {
    const geaendert = await alsA.from('klickspur').update({ art: 'ladezeit' }).eq('sitzung', SPUR.sitzung).select();
    expect(geaendert.error).not.toBeNull();
    const geloescht = await alsA.from('klickspur').delete().eq('sitzung', SPUR.sitzung).select();
    expect(geloescht.error).not.toBeNull();

    const { data } = await dienst.from('klickspur').select('art').eq('sitzung', SPUR.sitzung);
    expect(data).toEqual([{ art: 'browser' }]);
  });

  it('Ein Paket ohne Liste, mit unbekannter Art oder negativer Folge weist die Datenbank ab', async () => {
    const zeile = { ...SPUR, benutzer_id: nutzer.a.id };
    const ohneListe = await alsA.from('klickspur').insert({ ...zeile, folge: 2, ereignisse: { t: 1 } });
    expect(ohneListe.error?.message).toContain('klickspur_ereignisse_liste');
    const art = await alsA.from('klickspur').insert({ ...zeile, folge: 3, art: 'maus' });
    expect(art.error?.message).toContain('klickspur_art_bekannt');
    const folge = await alsA.from('klickspur').insert({ ...zeile, folge: -1 });
    expect(folge.error?.message).toContain('klickspur_folge_nicht_negativ');
  });

  it('Ohne Anmeldung wird keine Klickspur angelegt und keine gelesen', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const angelegt = await ohne.from('klickspur').insert({ ...SPUR, folge: 4, benutzer_id: nutzer.a.id });
    expect(angelegt.error).not.toBeNull();
    const { data } = await ohne.from('klickspur').select('id');
    expect(data ?? []).toEqual([]);

    await dienst.from('klickspur').delete().eq('sitzung', SPUR.sitzung);
    await dienst.from('verlauf').delete().eq('tabelle', 'klickspur');
  });

  // --- Feedback. ADR 0442, Migration 0149 -------------------------------------
  //
  // Wie die Klickspur: ein Konto legt nur eigenes Feedback an und liest keines,
  // auch das eigene nicht. Gelesen wird mit dem Dienstschluessel.

  const FEEDBACK = { text: 'Hier fehlt mir die Kaution.', seite: '/einrichtung/vertraege' };

  it('Nutzer A legt Feedback an und liest es nicht, Nutzer B sieht es auch nicht', async () => {
    const angelegt = await alsA.from('feedback').insert({ ...FEEDBACK, benutzer_id: nutzer.a.id });
    expect(angelegt.error).toBeNull();

    const eigen = await alsA.from('feedback').select('id');
    expect(eigen.data ?? []).toEqual([]);
    const fremd = await alsB.from('feedback').select('id');
    expect(fremd.data ?? []).toEqual([]);

    const { data } = await dienst.from('feedback').select('benutzer_id, text').eq('benutzer_id', nutzer.a.id);
    expect(data).toEqual([{ benutzer_id: nutzer.a.id, text: FEEDBACK.text }]);
  });

  it('Nutzer B legt kein Feedback unter dem Namen von A an', async () => {
    const fremd = await alsB.from('feedback').insert({ ...FEEDBACK, benutzer_id: nutzer.a.id });
    expect(fremd.error).not.toBeNull();
  });

  it('Niemand aendert oder loescht Feedback, auch A nicht', async () => {
    const geaendert = await alsA.from('feedback').update({ text: 'anders' }).eq('benutzer_id', nutzer.a.id).select();
    expect(geaendert.error).not.toBeNull();
    const geloescht = await alsA.from('feedback').delete().eq('benutzer_id', nutzer.a.id).select();
    expect(geloescht.error).not.toBeNull();

    const { data } = await dienst.from('feedback').select('text').eq('benutzer_id', nutzer.a.id);
    expect(data).toEqual([{ text: FEEDBACK.text }]);
  });

  it('Leeres Feedback und ein halber Verweis auf die Klickspur weist die Datenbank ab', async () => {
    const zeile = { ...FEEDBACK, benutzer_id: nutzer.a.id };
    const leer = await alsA.from('feedback').insert({ ...zeile, text: '   ' });
    expect(leer.error?.message).toContain('feedback_text_nicht_leer');
    const halb = await alsA.from('feedback').insert({ ...zeile, klickspur_folge: 3 });
    expect(halb.error?.message).toContain('feedback_klickspur_beides');
  });

  it('Ohne Anmeldung wird kein Feedback angelegt und keines gelesen', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const angelegt = await ohne.from('feedback').insert({ ...FEEDBACK, benutzer_id: nutzer.a.id });
    expect(angelegt.error).not.toBeNull();
    const { data } = await ohne.from('feedback').select('id');
    expect(data ?? []).toEqual([]);

    await dienst.from('feedback').delete().eq('benutzer_id', nutzer.a.id);
    await dienst.from('verlauf').delete().eq('tabelle', 'feedback');
  });

  // --- Tagesgrenzen. ADR 0464, Migrationen 0150 und 0155 ---------------------
  //
  // Ein Konto legt je Tag hoechstens 200 Rueckmeldungen an; die 201. weist die
  // Datenbank mit HV429 ab. Ein anderes Konto merkt davon nichts. Dieselbe
  // Funktion haelt protokoll (5000) und beleg (500); geprueft wird hier die
  // kleinste Grenze. Seit 0155 setzt die Datenbank die Zeit an feedback und
  // protokoll selbst, und eine Zeile, die es schon gibt, ist beim Upsert
  // keine neue.

  it('Eine Rueckmeldung und ein Vermerk tragen die Zeit der Datenbank, auch wenn ein altes Datum mitkommt', async () => {
    const alt = '2000-01-01T00:00:00Z';
    const vorEinerStunde = Date.now() - 60 * 60 * 1000;
    const rueckmeldung = await alsA.from('feedback').insert({
      ...FEEDBACK, benutzer_id: nutzer.a.id, text: 'Rückdatiert (0155)', erstellt_am: alt,
    });
    expect(rueckmeldung.error).toBeNull();
    const { data: gelesen } = await dienst.from('feedback').select('erstellt_am')
      .eq('benutzer_id', nutzer.a.id).eq('text', 'Rückdatiert (0155)');
    expect(gelesen).toHaveLength(1);
    expect(new Date(gelesen![0].erstellt_am).getTime()).toBeGreaterThan(vorEinerStunde);

    const vermerk = await alsA.from('protokoll')
      .insert({ benutzer_id: nutzer.a.id, handlung: 'beleg.hochgeladen', zeitpunkt: alt })
      .select('id, zeitpunkt').single();
    expect(vermerk.error).toBeNull();
    expect(new Date(vermerk.data!.zeitpunkt).getTime()).toBeGreaterThan(vorEinerStunde);

    await dienst.from('feedback').delete().eq('benutzer_id', nutzer.a.id);
    await dienst.from('verlauf').delete().eq('tabelle', 'feedback');
    await dienst.from('protokoll').delete().eq('id', vermerk.data!.id);
  });

  it('Nach 200 Rueckmeldungen an einem Tag nimmt die Datenbank von A keine mehr an, von B schon', async () => {
    const zeile = { ...FEEDBACK, benutzer_id: nutzer.a.id };
    // In einer einzigen Anweisung zaehlt jede Zeile die vor ihr mit: 201 auf
    // einmal gehen nicht, und keine davon bleibt liegen.
    const zweihunderteins = await alsA.from('feedback').insert(Array.from({ length: 201 }, () => zeile));
    expect(zweihunderteins.error?.code).toBe('HV429');
    const zweihundert = await alsA.from('feedback').insert(Array.from({ length: 200 }, () => zeile));
    expect(zweihundert.error).toBeNull();
    const zuviel = await alsA.from('feedback').insert(zeile);
    expect(zuviel.error?.code).toBe('HV429');
    const vonB = await alsB.from('feedback').insert({ ...FEEDBACK, benutzer_id: nutzer.b.id });
    expect(vonB.error).toBeNull();

    // Ein Upsert auf eine Zeile, die es schon gibt, legt nichts an und geht
    // auch an der Grenze durch (0155; so speichert lib/server/listenantworten.ts
    // die Zahlungen an beleg).
    const { data: eine } = await dienst.from('feedback').select('id').eq('benutzer_id', nutzer.a.id).limit(1).single();
    const upsert = await dienst.from('feedback').upsert({ ...zeile, id: eine!.id }, { onConflict: 'id' });
    expect(upsert.error).toBeNull();

    const { count } = await dienst.from('feedback').select('id', { count: 'exact', head: true }).eq('benutzer_id', nutzer.a.id);
    expect(count).toBe(200);
    await dienst.from('feedback').delete().in('benutzer_id', [nutzer.a.id, nutzer.b.id]);
    await dienst.from('verlauf').delete().eq('tabelle', 'feedback');
  });

  it('Die Zaehlung der Tagesgrenze ist nicht von aussen aufrufbar', async () => {
    const aufruf = await alsA.schema('intern' as 'public').rpc('tagesgrenze' as never);
    expect(aufruf.error).not.toBeNull();
  });

  // --- Miete je Monat (Migration 0151, ADR 0466) -------------------------------
  //
  // Elternteil ist das Mietverhaeltnis von A. Ein Monat einmal je
  // Mietverhaeltnis, immer der Erste.

  it('Nutzer A setzt einen Monat auf bezahlt und liest ihn', async () => {
    const angelegt = await alsA.from('miete_monat').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnisId, monat: '2026-10-01', bezahlt: true,
    });
    expect(angelegt.error).toBeNull();
    const { data, error } = await alsA.from('miete_monat').select('monat, bezahlt').eq('mietverhaeltnis_id', mietverhaeltnisId);
    expect(error).toBeNull();
    expect(data).toEqual([{ monat: '2026-10-01', bezahlt: true }]);
  });

  it('Nutzer B sieht die Monate von Nutzer A nicht', async () => {
    const { data, error } = await alsB.from('miete_monat').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('Nutzer B kann keinen Monat unter fremder Kennung oder an ein fremdes Mietverhältnis hängen', async () => {
    for (const benutzer of [nutzer.a.id, nutzer.b.id]) {
      const { error } = await alsB.from('miete_monat').insert({
        benutzer_id: benutzer, mietverhaeltnis_id: mietverhaeltnisId, monat: '2026-09-01', bezahlt: true,
      });
      expect(error).not.toBeNull();
    }
  });

  it('Nutzer B kann die Monate von Nutzer A weder ändern noch entfernen', async () => {
    const geaendert = await alsB.from('miete_monat').update({ bezahlt: false }).eq('mietverhaeltnis_id', mietverhaeltnisId).select();
    expect(geaendert.data ?? []).toEqual([]);
    const geloescht = await alsB.from('miete_monat').delete().eq('mietverhaeltnis_id', mietverhaeltnisId).select('id');
    expect(geloescht.data ?? []).toEqual([]);
    const { data } = await dienst.from('miete_monat').select('bezahlt').eq('mietverhaeltnis_id', mietverhaeltnisId);
    expect(data).toEqual([{ bezahlt: true }]);
  });

  it('Ein Monat nicht am Ersten und derselbe Monat zweimal weist die Datenbank ab', async () => {
    const zeile = { benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnisId, bezahlt: true };
    const mitte = await alsA.from('miete_monat').insert({ ...zeile, monat: '2026-10-15' });
    expect(mitte.error?.message).toContain('miete_monat_am_ersten');
    const doppelt = await alsA.from('miete_monat').insert({ ...zeile, monat: '2026-10-01' });
    expect(doppelt.error?.message).toContain('miete_monat_einmal');
  });

  it('Ohne Anmeldung wird kein Monat gesetzt und keiner gelesen', async () => {
    const ohne = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const angelegt = await ohne.from('miete_monat').insert({
      benutzer_id: nutzer.a.id, mietverhaeltnis_id: mietverhaeltnisId, monat: '2026-08-01', bezahlt: true,
    });
    expect(angelegt.error).not.toBeNull();
    const { data } = await ohne.from('miete_monat').select('id');
    expect(data ?? []).toEqual([]);
  });
});
