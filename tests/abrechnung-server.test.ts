// Referenzfall 1, diesmal aus der Datenbank, ADR 0047.
//
// Der Golden Test unter lib/abrechnung/__tests__/referenzfall-1.test.ts gibt
// dem Rechenkern die Zahlen unmittelbar. Hier stehen **dieselben Zahlen als
// Datenbankzeilen**, und der serverseitige Umsetzer muss daraus dasselbe
// Ergebnis machen — auf den Cent.
//
// Weicht etwas ab, ist der Umsetzer falsch und nicht der Test (Regel 5). Das
// ist der eigentliche Zweck dieser Datei: der Umsetzer hat keinen eigenen
// Sollwert, er hat den des Kerns.
//
// Der Fall stammt aus einer echten Abrechnung mit ersetzten Namen (ADR 0016,
// Stufe A): drei Wohnungen, 76 / 104 / 181 m², Wirtschaftsjahr ab 1. August.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ladeUndRechne, wirtschaftsjahr } from '@/lib/server/abrechnung';
import { ladeEinnahmen } from '@/lib/server/einnahmen';
import { vollstaendigGezahltZeilen } from './vollstaendig-gezahlt';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konto = { id: '', email: `ref1-${kennung}@example.invalid`, passwort: `R!${kennung}xyz` };
let angemeldet: { client: SupabaseClient; benutzerId: string; email: string; token: string };
let objektId = '';
const einheitIds: Record<'e1' | 'e2' | 'e3', string> = { e1: '', e2: '', e3: '' };

/** Erwartete Summe je Wohnung, aus dem Golden Test. */
const SUMME: Record<'e1' | 'e2' | 'e3', number> = { e1: 326_185, e2: 420_505, e3: 619_615 };

/**
 * Die elf Kostenzeilen als Positionen.
 *
 * Der Code muss im Systemkatalog stehen; die Bezeichnung im Ergebnis kommt von
 * dort und nicht aus dieser Liste. Fuer das Ergebnis zaehlen Betrag und
 * Schluessel.
 */
const POSITIONEN: Array<{
  code: string; betrag: number; schluessel: string;
  einheit?: 'e1' | 'e2' | 'e3';
  je?: Record<'e1' | 'e2' | 'e3', number>;
}> = [
  { code: 'heizung_warmwasser_verbunden', betrag: 726_435, schluessel: 'externe_abrechnung',
    je: { e1: 182_711, e2: 221_754, e3: 321_970 } },
  { code: 'allgemeinstrom', betrag: 73_859, schluessel: 'personen' },
  { code: 'versicherung_feuer', betrag: 125_207, schluessel: 'wohnflaeche' },
  { code: 'schornsteinfeger', betrag: 27_088, schluessel: 'wohnflaeche' },
  { code: 'schornsteinfeger', betrag: 1_680, schluessel: 'direktzuordnung', einheit: 'e3' },
  { code: 'versicherung_gebaeude', betrag: 38_203, schluessel: 'wohnflaeche' },
  { code: 'heizung_wartung', betrag: 34_520, schluessel: 'wohnflaeche' },
  { code: 'grundsteuer', betrag: 146_188, schluessel: 'wohnflaeche' },
  { code: 'niederschlagswasser', betrag: 15_762, schluessel: 'wohnflaeche' },
  { code: 'muellbeseitigung', betrag: 67_140, schluessel: 'personen' },
  { code: 'gebaeudereinigung', betrag: 110_240, schluessel: 'einheiten' },
];

beforeAll(async () => {
  if (!laufen) return;
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;
  const pf = await dienst!.from('profil').insert({ id: konto.id, anzeigename: 'Referenzfall 1' });
  if (pf.error) throw new Error(`Profil: ${pf.error.message}`);

  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  angemeldet = { client, benutzerId: konto.id, email: konto.email ?? '', token: an.data.session?.access_token ?? '' };

  // Wirtschaftsjahr ab 1. August: 2024-08-01 bis 2025-07-31.
  const o = await dienst!.from('objekt').insert({
    benutzer_id: konto.id, bezeichnung: 'Referenzfall 1', strasse: 'Uebungsweg',
    hausnummer: '3', plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas', abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1,
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  const flaechen: Array<['e1' | 'e2' | 'e3', number, boolean]> = [
    ['e1', 76, false], ['e2', 104, false], ['e3', 181, true],
  ];
  for (const [schluessel, flaeche, feuerstaette] of flaechen) {
    const e = await dienst!.from('einheit').insert({
      benutzer_id: konto.id, objekt_id: objektId, bezeichnung: `Einheit ${schluessel.slice(1)}`,
      wohnflaeche_m2: flaeche, hat_feuerstaette: feuerstaette,
    }).select('id').single();
    if (e.error) throw new Error(`Einheit ${schluessel}: ${e.error.message}`);
    einheitIds[schluessel] = e.data.id;
  }

  // Drei Mietverhaeltnisse, durchgehend vermietet, kein Leerstand.
  const vorauszahlung: Record<'e1' | 'e2' | 'e3', number> = { e1: 23_000, e2: 29_750, e3: 51_667 };
  const personen: Record<'e1' | 'e2' | 'e3', Array<[string, string | null, number]>> = {
    // Hundertstel Personen, wie die Spalte sie fuehrt: 1 Person ist 100.
    e1: [['2024-08-01', null, 100]],
    e2: [['2024-08-01', null, 200]],
    e3: [['2024-08-01', '2025-02-28', 300], ['2025-03-01', null, 200]],
  };
  for (const s of ['e1', 'e2', 'e3'] as const) {
    const m = await dienst!.from('mietverhaeltnis').insert({
      benutzer_id: konto.id, einheit_id: einheitIds[s],
      beginn: '2024-08-01', ende: '2025-07-31',
    }).select('id').single();
    if (m.error) throw new Error(`Mietverhaeltnis ${s}: ${m.error.message}`);

    const v = await dienst!.from('vorauszahlung_zeitraum').insert({
      benutzer_id: konto.id, mietverhaeltnis_id: m.data.id, gueltig_ab: '2024-08-01',
      betriebskosten_cent: vorauszahlung[s], heizkosten_cent: 0,
    });
    if (v.error) throw new Error(`Vorauszahlung ${s}: ${v.error.message}`);
    // Die Vorauszahlung gilt als vollstaendig gezahlt (ADR 0303), sonst haelt
    // die Abrechnung an.
    const gezahlt = await dienst!.from('zahlung').insert(vollstaendigGezahltZeilen(konto.id, [m.data.id]));
    if (gezahlt.error) throw new Error(`Zahlung: ${gezahlt.error.message}`);

    for (const [ab, bis, anzahl] of personen[s]) {
      const p = await dienst!.from('personenzahl_zeitraum').insert({
        benutzer_id: konto.id, mietverhaeltnis_id: m.data.id,
        gueltig_ab: ab, gueltig_bis: bis, personen_hundertstel: anzahl,
        // Bestaetigt (ADR 0338): sonst haelt die Abrechnung an der Frage nach der Personenzahl.
        bestaetigt_bis: '2099-12-31',
      });
      if (p.error) throw new Error(`Personenzahl ${s}: ${p.error.message}`);
    }
  }

  // Ein bestaetigter Beleg mit elf Positionen.
  const b = await dienst!.from('beleg').insert({
    benutzer_id: konto.id, objekt_id: objektId, lieferant: 'Sammelbeleg',
    rechnungsdatum: '2025-08-15', bruttobetrag_cent: 1_366_322,
    vom_nutzer_geprueft: true,
  }).select('id').single();
  if (b.error) throw new Error(`Beleg: ${b.error.message}`);

  const arten = await dienst!.from('kostenart').select('id, code').is('benutzer_id', null);
  if (arten.error) throw new Error(`Kostenarten: ${arten.error.message}`);
  const nachCode = new Map(arten.data.map((a) => [a.code, a.id]));

  for (const p of POSITIONEN) {
    const kp = await dienst!.from('kostenposition').insert({
      benutzer_id: konto.id, beleg_id: b.data.id, objekt_id: objektId,
      kostenart_id: nachCode.get(p.code)!,
      betrag_cent: p.betrag,
      leistungszeitraum_von: '2024-08-01', leistungszeitraum_bis: '2025-07-31',
      umlageschluessel: p.schluessel,
      einheit_id: p.einheit ? einheitIds[p.einheit] : null,
    }).select('id').single();
    if (kp.error) throw new Error(`Position ${p.code}: ${kp.error.message}`);

    if (p.je) {
      const zeilen = (Object.entries(p.je) as Array<['e1' | 'e2' | 'e3', number]>).map(([s, betrag]) => ({
        benutzer_id: konto.id, kostenposition_id: kp.data.id,
        einheit_id: einheitIds[s], betrag_cent: betrag,
      }));
      const je = await dienst!.from('kostenposition_einheit').insert(zeilen);
      if (je.error) throw new Error(`Betraege je Wohnung: ${je.error.message}`);
    }
  }
});

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) await dienst!.auth.admin.deleteUser(konto.id);
});

describe('Das Wirtschaftsjahr', () => {
  it('rechnet ab dem 1. August bis zum 31. Juli', () => {
    expect(wirtschaftsjahr(8, 1, 2024)).toEqual({ von: '2024-08-01', bis: '2025-07-31' });
  });

  it('deckt den Schaltjahresfall ab', () => {
    expect(wirtschaftsjahr(1, 1, 2024)).toEqual({ von: '2024-01-01', bis: '2024-12-31' });
    expect(wirtschaftsjahr(3, 1, 2023)).toEqual({ von: '2023-03-01', bis: '2024-02-29' });
  });
});

describe.runIf(laufen)('Referenzfall 1 aus der Datenbank', () => {
  it('rechnet und liefert den Zeitraum des Objekts', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(befund.gruende)}`);
    expect(befund.zeitraum).toEqual({ von: '2024-08-01', bis: '2025-07-31' });
  });

  // Der Kern der Sache. Diese drei Zahlen stehen so im Golden Test.
  it('trifft die Summe je Wohnung auf den Cent', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error('Nicht gerechnet.');
    const nachEinheit = new Map(
      befund.abrechnung.jeMietverhaeltnis.map((m) => [m.einheitId, m.summeCent]),
    );
    expect(nachEinheit.get(einheitIds.e1)).toBe(SUMME.e1);
    expect(nachEinheit.get(einheitIds.e2)).toBe(SUMME.e2);
    expect(nachEinheit.get(einheitIds.e3)).toBe(SUMME.e3);
  });

  it('trifft Gesamtbetrag und Rundungsrest', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error('Nicht gerechnet.');
    expect(befund.abrechnung.gesamtCent).toBe(1_366_322);
    // Die 17 Cent sind ausschliesslich Rundung und traegt der Vermieter,
    // ADR 0025.
    expect(befund.abrechnung.vermieterCent).toBe(17);
    expect(befund.abrechnung.nichtUmlagefaehigCent).toBe(0);
  });

  it('zaehlt 365 Tage je Mietverhaeltnis, ohne Leerstand', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error('Nicht gerechnet.');
    for (const m of befund.abrechnung.jeMietverhaeltnis) {
      expect(m.tage).toBe(365);
      for (const zeile of m.zeilen) expect(zeile.anteilCent).toBe(zeile.anteilWohnungCent);
    }
  });

  it('gibt jedem Mietverhaeltnis alle elf Zeilen, auch die mit Anteil null', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error('Nicht gerechnet.');
    for (const m of befund.abrechnung.jeMietverhaeltnis) {
      expect(m.zeilen).toHaveLength(POSITIONEN.length);
    }
  });

  it('trifft Vorauszahlung und Ergebnis der ersten beiden Wohnungen', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error('Nicht gerechnet.');
    const nachEinheit = new Map(befund.abrechnung.jeMietverhaeltnis.map((m) => [m.einheitId, m]));
    expect(nachEinheit.get(einheitIds.e1)!.vorauszahlungCent).toBe(276_000);
    expect(nachEinheit.get(einheitIds.e1)!.ergebnisCent).toBe(50_185);
    expect(nachEinheit.get(einheitIds.e2)!.vorauszahlungCent).toBe(357_000);
    expect(nachEinheit.get(einheitIds.e2)!.ergebnisCent).toBe(63_505);
    // Die dritte Wohnung bleibt aus: die monatliche Staffel ist unbekannt,
    // 51.667 mal zwoelf sind vier Cent mehr als die echte Jahressumme. So
    // steht es auch im Golden Test.
  });

  it('geht die Summe aller Anteile plus Rest auf den Gesamtbetrag auf', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    if (!befund.ok) throw new Error('Nicht gerechnet.');
    const summe = befund.abrechnung.jeMietverhaeltnis.reduce((n, m) => n + m.summeCent, 0);
    expect(summe + befund.abrechnung.vermieterCent).toBe(befund.abrechnung.gesamtCent);
  });
});

// ADR 0346: eine Garage ist eine eigene Einheit mit eigenem Mietverhaeltnis,
// nimmt aber an keiner Verteilung teil. Dieselben elf Positionen mit einer
// Garage im Haus muessen dieselben Summen ergeben, und ohne Personenzahl,
// Flaeche, Vorauszahlung und Zahlung der Garage haelt nichts an.
describe.runIf(laufen)('Eine Garage im Haus aendert nichts (ADR 0346)', () => {
  it('rechnet dieselben Summen, und die Garage steht in keinem Ergebnis', async () => {
    const wohnung = await dienst!.from('mietverhaeltnis').select('id').eq('einheit_id', einheitIds.e1).single();
    if (wohnung.error) throw new Error(`Mietverhaeltnis e1: ${wohnung.error.message}`);
    const g = await dienst!.from('einheit').insert({
      benutzer_id: konto.id, objekt_id: objektId, bezeichnung: 'Garage 1', nutzungsart: 'garage',
    }).select('id').single();
    if (g.error) throw new Error(`Garage: ${g.error.message}`);
    try {
      const m = await dienst!.from('mietverhaeltnis').insert({
        benutzer_id: konto.id, einheit_id: g.data.id, beginn: '2024-01-01', verbunden_mit: wohnung.data.id,
      }).select('id').single();
      if (m.error) throw new Error(`Mietverhaeltnis der Garage: ${m.error.message}`);
      const k = await dienst!.from('kaltmiete_zeitraum').insert({
        benutzer_id: konto.id, mietverhaeltnis_id: m.data.id, gueltig_ab: '2024-01-01', betrag_cent: 8_000,
      });
      if (k.error) throw new Error(`Kaltmiete der Garage: ${k.error.message}`);

      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      if (!befund.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(befund.gruende)}`);
      const nachEinheit = new Map(befund.abrechnung.jeMietverhaeltnis.map((x) => [x.einheitId, x.summeCent]));
      expect(nachEinheit.has(g.data.id)).toBe(false);
      expect(nachEinheit.get(einheitIds.e1)).toBe(SUMME.e1);
      expect(nachEinheit.get(einheitIds.e2)).toBe(SUMME.e2);
      expect(nachEinheit.get(einheitIds.e3)).toBe(SUMME.e3);
      expect(befund.abrechnung.vermieterCent).toBe(17);

      // Bei den Einnahmen zaehlt sie mit, ohne Vorauszahlung und ohne Luecke:
      // zwoelf volle Monate zu 80 Euro.
      const einnahmen = await ladeEinnahmen(angemeldet, `${objektId}:2024`);
      if (!einnahmen.ok) throw new Error(`Einnahmen: ${JSON.stringify(einnahmen)}`);
      expect(einnahmen.luecken.map((l) => l.mietverhaeltnisId)).not.toContain(m.data.id);
      expect(einnahmen.zeilen.find((z) => z.mietverhaeltnisId === m.data.id)?.kaltmieteCent).toBe(96_000);
    } finally {
      await dienst!.from('einheit').delete().eq('id', g.data.id);
    }
  });
});

describe.runIf(laufen)('Was nicht gerechnet wird', () => {
  it('ein fremdes Objekt: objekt_fehlt', async () => {
    const befund = await ladeUndRechne(angemeldet, '00000000-0000-0000-0000-000000000000', 2024);
    expect(befund.ok).toBe(false);
    if (!befund.ok) expect(befund.gruende[0].art).toBe('objekt_fehlt');
  });

  it('ein Jahr ohne Rechnungen: keine_rechnung', async () => {
    const befund = await ladeUndRechne(angemeldet, objektId, 2030);
    expect(befund.ok).toBe(false);
    if (!befund.ok) expect(befund.gruende.map((g) => g.art)).toContain('keine_rechnung');
  });

  // --- Die fehlende Wohnflaeche, ADR 0090 ------------------------------------
  //
  // Sie ist am Mietvertrag kein Pflichtfeld mehr: der verbreitete Vordruck
  // fragt sie gar nicht ab. Verlangt wird sie hier, wo nach ihr verteilt wird
  // — und dort zwingend. Ohne diese Pruefung gaebe `verteile()` bei lauter
  // Nullen jeder Wohnung null Euro und liesse den ganzen Betrag als Rest
  // liegen; niemand saehe es.

  it('eine Wohnung ohne Flaeche, wo nach Flaeche verteilt wird: keine_wohnflaeche', async () => {
    const vorher = await dienst!.from('einheit')
      .select('id, wohnflaeche_m2').eq('objekt_id', objektId).order('bezeichnung').limit(1).single();
    expect(vorher.error).toBeNull();

    const weg = await dienst!.from('einheit')
      .update({ wohnflaeche_m2: null }).eq('id', vorher.data!.id);
    // Seit Migration 0037 darf die Spalte null sein. Ohne diese Pruefung waere
    // der Test gruen, weil das Update lautlos scheitert und die Flaeche
    // stehenbleibt — genau so ist er beim ersten Lauf durchgegangen.
    expect(weg.error).toBeNull();
    try {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(false);
      if (!befund.ok) {
        const grund = befund.gruende.find((g) => g.art === 'keine_wohnflaeche');
        expect(grund).toBeDefined();
        // Er nennt die Wohnung, damit der Vermieter weiss, wo er nachtragen muss.
        if (grund?.art === 'keine_wohnflaeche') {
          expect(grund.einheiten).toContain(vorher.data!.id);
        }
      }
    } finally {
      await dienst!.from('einheit')
        .update({ wohnflaeche_m2: vorher.data!.wohnflaeche_m2 }).eq('id', vorher.data!.id);
    }
  });

  // --- Die fehlende Personenzahl, ADR 0183 -----------------------------------
  //
  // Wie die Wohnflaeche: verlangt, wo nach Personen verteilt wird, und nur
  // dort. Bis zum 2026-09-23 hielt sie jede Abrechnung an. Der Referenzfall
  // verteilt zwei Zeilen nach Personen; fuer den zweiten Fall gehen sie
  // voruebergehend nach Einheiten.

  async function ohnePersonen(pruefe: (mvId: string) => Promise<void>): Promise<void> {
    const mv = await dienst!.from('mietverhaeltnis')
      .select('id').eq('einheit_id', einheitIds.e1).single();
    expect(mv.error).toBeNull();
    const stufen = await dienst!.from('personenzahl_zeitraum')
      .select('benutzer_id, mietverhaeltnis_id, gueltig_ab, gueltig_bis, personen_hundertstel, bestaetigt_bis')
      .eq('mietverhaeltnis_id', mv.data!.id);
    expect(stufen.error).toBeNull();
    expect(stufen.data!.length).toBeGreaterThan(0);
    const weg = await dienst!.from('personenzahl_zeitraum').delete().eq('mietverhaeltnis_id', mv.data!.id);
    expect(weg.error).toBeNull();
    try {
      await pruefe(mv.data!.id);
    } finally {
      const zurueck = await dienst!.from('personenzahl_zeitraum').insert(stufen.data!);
      expect(zurueck.error).toBeNull();
    }
  }

  it('ein Mietverhaeltnis ohne Personenzahl, wo nach Personen verteilt wird: keine_personenzahl', async () => {
    await ohnePersonen(async (mvId) => {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(false);
      if (!befund.ok) {
        const grund = befund.gruende.find((g) => g.art === 'keine_personenzahl');
        expect(grund).toBeDefined();
        if (grund?.art === 'keine_personenzahl') expect(grund.mietverhaeltnis).toBe(mvId);
      }
    });
  });

  it('ein Mietverhaeltnis ohne Personenzahl, wo nichts nach Personen geht: rechnet', async () => {
    const umgestellt = await dienst!.from('kostenposition')
      .update({ umlageschluessel: 'einheiten' })
      .eq('objekt_id', objektId).eq('umlageschluessel', 'personen').select('id');
    expect(umgestellt.error).toBeNull();
    // Ohne diese Pruefung waere der Test gruen, auch wenn nichts umgestellt
    // wurde und der Fall gar nicht eintritt.
    expect(umgestellt.data!.length).toBe(2);
    try {
      await ohnePersonen(async () => {
        const befund = await ladeUndRechne(angemeldet, objektId, 2024);
        const arten = befund.ok ? [] : befund.gruende.map((g) => g.art);
        expect(arten).not.toContain('keine_personenzahl');
        expect(befund.ok).toBe(true);
      });
    } finally {
      await dienst!.from('kostenposition')
        .update({ umlageschluessel: 'personen' })
        .in('id', umgestellt.data!.map((p) => p.id));
    }
  });

  // --- Die Miteigentumsanteile, Issue #482 -----------------------------------
  //
  // Wie die Wohnflaeche: verlangt, wo nach ihnen verteilt wird. Der
  // Referenzfall kennt keine; fuer diese Faelle gehen die Zeilen nach
  // Wohnflaeche voruebergehend nach Miteigentumsanteilen.

  async function nachAnteilen(
    anteile: Record<'e1' | 'e2' | 'e3', number | null>,
    pruefe: () => Promise<void>,
  ): Promise<void> {
    const umgestellt = await dienst!.from('kostenposition')
      .update({ umlageschluessel: 'miteigentumsanteile' })
      .eq('objekt_id', objektId).eq('umlageschluessel', 'wohnflaeche').select('id');
    expect(umgestellt.error).toBeNull();
    // Ohne diese Pruefung waere der Test gruen, auch wenn nichts umgestellt
    // wurde und der Fall gar nicht eintritt.
    expect(umgestellt.data!.length).toBe(6);
    try {
      for (const s of ['e1', 'e2', 'e3'] as const) {
        const gesetzt = await dienst!.from('einheit')
          .update({ miteigentumsanteil: anteile[s] }).eq('id', einheitIds[s]);
        expect(gesetzt.error).toBeNull();
      }
      await pruefe();
    } finally {
      await dienst!.from('kostenposition')
        .update({ umlageschluessel: 'wohnflaeche' })
        .in('id', umgestellt.data!.map((p) => p.id));
      await dienst!.from('einheit')
        .update({ miteigentumsanteil: null }).in('id', Object.values(einheitIds));
    }
  }

  it('eine Einheit ohne Anteil, wo nach Anteilen verteilt wird: keine_miteigentumsanteile', async () => {
    await nachAnteilen({ e1: 76, e2: null, e3: 181 }, async () => {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(false);
      if (!befund.ok) {
        const grund = befund.gruende.find((g) => g.art === 'keine_miteigentumsanteile');
        expect(grund).toEqual({ art: 'keine_miteigentumsanteile', einheiten: [einheitIds.e2] });
      }
    });
  });

  it('keine Einheit mit Anteil: alle drei genannt', async () => {
    await nachAnteilen({ e1: null, e2: null, e3: null }, async () => {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(false);
      if (!befund.ok) {
        const grund = befund.gruende.find((g) => g.art === 'keine_miteigentumsanteile');
        expect(grund?.art === 'keine_miteigentumsanteile' ? [...grund.einheiten].sort() : null)
          .toEqual(Object.values(einheitIds).sort());
      }
    });
  });

  it('Anteile mit Komma im Verhaeltnis der Flaechen: dieselben Summen wie der Golden Test', async () => {
    // 38 / 52 / 90,5 sind die halben Flaechen 76 / 104 / 181. Der Faktor
    // faellt heraus, also muss auf den Cent dasselbe herauskommen wie nach
    // Wohnflaeche.
    await nachAnteilen({ e1: 38, e2: 52, e3: 90.5 }, async () => {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      if (!befund.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(befund.gruende)}`);
      for (const s of ['e1', 'e2', 'e3'] as const) {
        const m = befund.abrechnung.jeMietverhaeltnis.find((x) => x.einheitId === einheitIds[s]);
        expect(m?.summeCent).toBe(SUMME[s]);
      }
    });
  });

  it('Anteile ohne Einheit, wo nichts nach Anteilen geht: rechnet', async () => {
    // Der Referenzfall selbst: keine Einheit hat einen Anteil, und keine Zeile
    // geht danach.
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    const arten = befund.ok ? [] : befund.gruende.map((g) => g.art);
    expect(arten).not.toContain('keine_miteigentumsanteile');
  });

  // --- Der ungepruefte Beleg, ADR 0122 und ADR 0315 -------------------------
  //
  // Gerechnet wird nur mit bestaetigten Belegen. Ein unbestaetigter fiel bis
  // zum 2026-09-19 still heraus, und die Abrechnung lief ohne ihn durch: zu
  // niedrig, und ihr war nicht anzusehen, was fehlt. Von da an hielt er an
  // (`beleg_ungeprueft`); seit dem 2026-10-07 (ADR 0315) wird ohne ihn
  // gerechnet, und er steht in der Warnung `belege_ungeprueft`. Die Faelle
  // darunter fragten bis dahin das Hindernis ab. Das Wirtschaftsjahr des
  // Referenzfalls laeuft vom 2024-08-01 bis zum 2025-07-31.

  async function mitUnbestaetigtem(
    felder: Record<string, unknown>,
    pruefe: (arten: string[], eintrag: unknown) => void,
  ): Promise<void> {
    const b = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, objekt_id: objektId, vom_nutzer_geprueft: false, ...felder,
    }).select('id').single();
    expect(b.error).toBeNull();
    try {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      const gruende = befund.ok ? [] : befund.gruende;
      pruefe(
        gruende.map((g) => g.art),
        (befund.hinweise_abrechnung ?? [])
          .flatMap((h) => (h.art === 'belege_ungeprueft' ? h.belege : []))
          .find((e) => e.beleg_id === b.data!.id),
      );
    } finally {
      await dienst!.from('beleg').delete().eq('id', b.data!.id);
    }
  }

  it('ein unbestaetigter Kostenbeleg im Zeitraum: gerechnet wird, und er steht in der Warnung', async () => {
    await mitUnbestaetigtem(
      { lieferant: 'Gasversorger', rechnungsdatum: '2025-03-01', dokumentart: 'rechnung' },
      (arten, eintrag) => {
        expect(arten).toEqual([]);
        // Er nennt den Beleg, damit der Vermieter weiss, welchen er pruefen muss.
        expect(eintrag).toMatchObject({ lieferant: 'Gasversorger', rechnungsdatum: '2025-03-01' });
      },
    );
  });

  it('ein unbestaetigter Beleg ohne jedes Datum steht ebenfalls in der Warnung', async () => {
    // Im Zweifel nennen: die Alternative waere dieselbe stille Luecke, nur seltener.
    await mitUnbestaetigtem({ lieferant: null }, (arten, eintrag) => {
      expect(arten).toEqual([]);
      expect(eintrag).toBeDefined();
    });
  });

  it('ein unbestaetigter Beleg ausserhalb des Zeitraums haelt nichts an und steht in keiner Warnung', async () => {
    await mitUnbestaetigtem(
      { lieferant: 'Gasversorger', rechnungsdatum: '2026-03-01', dokumentart: 'rechnung' },
      (arten, eintrag) => {
        expect(arten).toEqual([]);
        expect(eintrag).toBeUndefined();
      },
    );
  });

  it('ein Blatt, das keine Kosten traegt, haelt nichts an und steht in keiner Warnung', async () => {
    await mitUnbestaetigtem(
      { rechnungsdatum: '2025-03-01', dokumentart: 'mietvertrag', erklaerte_art: 'mietvertrag' },
      (arten, eintrag) => {
        expect(arten).toEqual([]);
        expect(eintrag).toBeUndefined();
      },
    );
  });

  // Ein Beleg ohne Haus (#1406): bis zum 2026-10-30 fiel er aus der Warnung,
  // weil sie nur die Belege dieses Hauses las.
  it('ein unbestaetigter Kostenbeleg ohne Haus im Zeitraum steht in der Warnung, als noch keinem Objekt zugeordnet', async () => {
    await mitUnbestaetigtem(
      { objekt_id: null, lieferant: 'Versicherer', rechnungsdatum: '2025-03-01', dokumentart: 'rechnung' },
      (arten, eintrag) => {
        expect(arten).toEqual([]);
        expect(eintrag).toMatchObject({ lieferant: 'Versicherer', ohne_haus: true });
      },
    );
  });

  it('ein unbestaetigter Kostenbeleg, fuer dieses Haus vorbelegt und noch ohne Haus, steht ebenso darin', async () => {
    await mitUnbestaetigtem(
      { objekt_id: null, objekt_vorbelegt_id: objektId, rechnungsdatum: '2025-03-01', dokumentart: 'rechnung' },
      (_arten, eintrag) => {
        expect(eintrag).toMatchObject({ ohne_haus: true });
      },
    );
  });

  it('ein unbestaetigter Beleg dieses Hauses traegt kein ohne_haus', async () => {
    await mitUnbestaetigtem(
      { lieferant: 'Gasversorger', rechnungsdatum: '2025-03-01', dokumentart: 'rechnung' },
      (_arten, eintrag) => {
        expect(eintrag).toBeDefined();
        expect(eintrag).not.toHaveProperty('ohne_haus');
      },
    );
  });

  // --- Der Verteilerschluessel, ADR 0254 -------------------------------------
  //
  // Seit Migration 0078 darf eine bestaetigte Zeile ohne Schluessel dastehen.
  // Sie faellt nicht still heraus, sondern haelt an. Ein Schluessel aus der
  // alten Abrechnung hielt bis zum 2026-10-15 an, bis er durchgesehen war;
  // seit ADR 0368 (ersetzt 0280) gilt er mit der Uebernahme der Rechnung.

  it('eine Zeile ohne Schluessel: kein_schluessel, mit ihrer Kennung', async () => {
    const beleg = await dienst!.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('lieferant', 'Sammelbeleg').single();
    expect(beleg.error).toBeNull();
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null).eq('code', 'grundsteuer').single();
    const neu = await dienst!.from('kostenposition').insert({
      benutzer_id: konto.id, beleg_id: beleg.data!.id, objekt_id: objektId, kostenart_id: art.data!.id,
      betrag_cent: 100, leistungszeitraum_von: '2024-08-01', leistungszeitraum_bis: '2025-07-31',
      umlageschluessel: null, schluessel_herkunft: null,
    }).select('id').single();
    expect(neu.error).toBeNull();
    try {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(false);
      if (!befund.ok) {
        const grund = befund.gruende.find((g) => g.art === 'kein_schluessel');
        expect(grund).toMatchObject({ position: neu.data!.id, kostenart_code: 'grundsteuer', lieferant: 'Sammelbeleg' });
      }
    } finally {
      await dienst!.from('kostenposition').delete().eq('id', neu.data!.id);
    }
  });

  /* ADR 0368, Punkt 4 (ersetzt ADR 0280): ein Schluessel aus der alten
     Abrechnung zaehlt mit der Uebernahme der Rechnung, ohne Durchsicht. Bis
     zum 2026-10-15 erwartete dieser Fall `schluessel_nicht_durchgesehen` --
     eine neue Entscheidung, keine Testanpassung. */
  it('ein Schluessel aus der alten Abrechnung haelt ohne Durchsicht nicht an (ADR 0368)', async () => {
    const zeile = await dienst!.from('kostenposition').select('id')
      .eq('objekt_id', objektId).eq('umlageschluessel', 'einheiten').single();
    expect(zeile.error).toBeNull();
    const id = zeile.data!.id;
    await dienst!.from('kostenposition')
      .update({ schluessel_herkunft: 'eigene_abrechnung', schluessel_durchgesehen_am: null }).eq('id', id);
    try {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(true);
      if (!befund.ok) {
        expect(befund.gruende.map((g) => g.art)).not.toContain('schluessel_nicht_durchgesehen');
      }
    } finally {
      await dienst!.from('kostenposition')
        .update({ schluessel_herkunft: 'vermieter', schluessel_durchgesehen_am: null }).eq('id', id);
    }
  });

  it('externe Abrechnung ohne Betraege je Einheit: externe_ohne_betraege', async () => {
    const beleg = await dienst!.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('lieferant', 'Sammelbeleg').single();
    const art = await dienst!.from('kostenart').select('id').is('benutzer_id', null).eq('code', 'heizung').single();
    const neu = await dienst!.from('kostenposition').insert({
      benutzer_id: konto.id, beleg_id: beleg.data!.id, objekt_id: objektId, kostenart_id: art.data!.id,
      betrag_cent: 100, leistungszeitraum_von: '2024-08-01', leistungszeitraum_bis: '2025-07-31',
      umlageschluessel: 'externe_abrechnung',
    }).select('id').single();
    expect(neu.error).toBeNull();
    try {
      const befund = await ladeUndRechne(angemeldet, objektId, 2024);
      expect(befund.ok).toBe(false);
      if (!befund.ok) {
        expect(befund.gruende.find((g) => g.art === 'externe_ohne_betraege'))
          .toMatchObject({ position: neu.data!.id, kostenart_code: 'heizung' });
      }
    } finally {
      await dienst!.from('kostenposition').delete().eq('id', neu.data!.id);
    }
  });

  it('rechnet wieder, sobald die Flaeche dasteht', async () => {
    // Die Gegenprobe: die Pruefung sperrt nicht den erlaubten Fall.
    const befund = await ladeUndRechne(angemeldet, objektId, 2024);
    expect(befund.ok).toBe(true);
  });
});
