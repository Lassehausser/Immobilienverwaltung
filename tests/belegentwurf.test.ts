// Der Entwurf einer Rechnung auf dem Server. ADR 0255, Issue #580.
//
// Drei Zusagen, ohne Datenbank geprueft:
//
// 1. **Die Form.** Was vollstaendig hingeht, kommt gleich zurueck; Leeres
//    kommt als null zurueck; was nicht die Form hat, wird mit allen Maengeln
//    abgewiesen. Gegen die Maengel der Bestaetigung wird nicht geprueft.
// 2. **Der Weg.** Route -> lib/server/belegentwurf.ts -> lib/belegentwurf.ts,
//    gegen einen Nachbau des Clients: ein Entwurf geht hin und zurueck und
//    bleibt gleich, und geschrieben werden dabei nur die beiden Spalten des
//    Entwurfs. Keine Kostenzeile, kein Kopfwert.
// 3. **Er zaehlt nie.** Kein Leser unter lib/ und app/api/ ausser der
//    Speicherstelle waehlt die Spalte `entwurf` aus.
// 4. **Das Objekt aus der Anschrift** (Issue #716): an einem ungeprueften
//    Beleg ohne Objekt traegt das Lesen des Entwurfs die Erkennung, neu
//    gerechnet aus der abgelegten Lesung.
//
// Was die Datenbank selbst haelt -- die Zugriffsregel, der Ausloeser bei der
// Bestaetigung, die Bedingung gegen einen Entwurf neben den Zahlen --, steht
// in tests/isolation.test.ts und laeuft in der CI.
//
// Die Probe ist die Hausgeldabrechnung 2025 aus dem bestaetigten Testfall
// des Laufs vom 2026-10-02, ohne Namen: sechs umlagefaehige Zeilen, zusammen
// 613,33 Euro. Dazu der Grundsteuerbescheid ueber 118,51 Euro.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Belegentwurf, BelegentwurfStand, Beleg } from '@/lib/vertrag';

// --- Ein Nachbau des Clients -------------------------------------------------

type Zeile = Record<string, unknown>;
type Schreiben = { tabelle: string; art: 'update' | 'insert' | 'delete'; werte: unknown };

const db = {
  tabellen: {} as Record<string, Zeile[]>,
  geschrieben: [] as Schreiben[],
  /** Jede Tabelle, nach der gefragt wurde, in der Reihenfolge der Anfragen. */
  gefragt: [] as string[],
};

function from(tabelle: string) {
  db.gefragt.push(tabelle);
  const alle = (db.tabellen[tabelle] ??= []);
  let zeilen = [...alle];
  let schreiben: { art: Schreiben['art']; werte: unknown } | null = null;
  const ausfuehren = () => {
    if (!schreiben) return { data: zeilen, error: null };
    db.geschrieben.push({ tabelle, art: schreiben.art, werte: schreiben.werte });
    if (schreiben.art === 'update') {
      for (const z of zeilen) Object.assign(z, structuredClone(schreiben.werte));
      return { data: zeilen, error: null };
    }
    if (schreiben.art === 'delete') {
      for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
      return { data: zeilen, error: null };
    }
    const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte]) as Zeile[];
    alle.push(...neu.map((w) => structuredClone(w)));
    return { data: neu, error: null };
  };
  const kette: Record<string, unknown> = {};
  const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
  Object.assign(kette, {
    select: () => kette,
    order: () => kette,
    limit: () => kette,
    eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
    neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
    in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
    is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
    // Nur die Form `spalte.eq.wert,spalte.eq.wert`, wie die Lesungen eines Dokuments sie fragen.
    or: (ausdruck: string) => nimm((z) => ausdruck.split(',').some((t) => {
      const [spalte, , ...wert] = t.split('.');
      return String(z[spalte]) === wert.join('.');
    })),
    update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
    insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
    delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
    maybeSingle: async () => {
      const { data } = ausfuehren();
      return { data: data[0] ? structuredClone(data[0]) : null, error: null };
    },
    single: async () => {
      const { data } = ausfuehren();
      return { data: data[0] ? structuredClone(data[0]) : null, error: null };
    },
    then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
      Promise.resolve(ausfuehren()).then(fertig, fehlt),
  });
  return kette;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: NUTZER, email: '' } }, error: null }) },
    from,
  }),
}));

// Die Fundstellen kommen sonst aus den Seiten der abgelegten Lesung, und die
// baut dieser Nachbau nicht. Ohne Vorgabe geht der Aufruf an die echte
// Funktion; eine Vorgabe ersetzt nur ihr Ergebnis (Issue #793).
const fundstellenVorgabe = vi.hoisted(() => ({
  wert: undefined as undefined | { ok: true; beleg_id: string; fundstellen: Record<string, unknown> } | { ok: false; code: string; meldung: string },
  /** Ob ein Aufruf die Lesung mitgebracht hat (Issue #1177). */
  mitLesung: [] as boolean[],
}));
vi.mock('@/lib/server/belegfundstellen', async (original) => {
  const echt = await original<typeof import('@/lib/server/belegfundstellen')>();
  return {
    belegfundstellen: async (...args: Parameters<typeof echt.belegfundstellen>) => {
      fundstellenVorgabe.mitLesung.push(args[2] !== undefined);
      return fundstellenVorgabe.wert ?? echt.belegfundstellen(...args);
    },
  };
});

import { formeEntwurf, ENTWURF_HOECHSTENS_BYTES } from '@/lib/belegentwurf';
import { GET, PUT, DELETE } from '@/app/api/belege/[id]/entwurf/route';
import { listeBelege } from '@/lib/server/belege';
import type { Angemeldet } from '@/lib/server/supabase';

// --- Bestand -----------------------------------------------------------------

const NUTZER = 'a0000000-0000-4000-8000-000000000001';
const OBJEKT = 'b0000000-0000-4000-8000-000000000001';
const EINHEIT = 'c0000000-0000-4000-8000-000000000001';
const HAUSGELD = 'd0000000-0000-4000-8000-000000000001';
const GEPRUEFT = 'd0000000-0000-4000-8000-000000000002';
const FOLGESEITE = 'd0000000-0000-4000-8000-000000000003';

function beleg(id: string, teil: Zeile = {}): Zeile {
  return {
    id, benutzer_id: NUTZER, objekt_id: OBJEKT, dokumentart: 'hausgeldabrechnung',
    geltende_art: 'hausgeldabrechnung', bestaetigte_art: null, erklaerte_art: 'rechnung',
    original_dateiname: 'hausgeld.pdf', lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
    zahlungsdatum: null, bruttobetrag_cent: null, nettobetrag_cent: null, ocr_konfidenz: null,
    vom_nutzer_geprueft: false, notiz: null, erstellt_am: '2026-10-02T10:00:00Z',
    teil_von: null, seite: 1, seitenzahl: 1, seiten_erwartet: null, anschluss_grund: null,
    groesse_bytes: 1000, datei_pfad: `${NUTZER}/${OBJEKT}/${id}.pdf`, frueherer_vertrag: false,
    automatisch_uebernommen_am: null, datei_sha256: null, art_bestaetigt_am: null,
    entwurf: null, entwurf_geaendert_am: null,
    ...teil,
  };
}

beforeEach(() => {
  fundstellenVorgabe.wert = undefined;
  fundstellenVorgabe.mitLesung = [];
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://dienst.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  db.geschrieben = [];
  db.gefragt = [];
  db.tabellen = {
    beleg: [
      beleg(HAUSGELD),
      beleg(GEPRUEFT, { vom_nutzer_geprueft: true }),
      beleg(FOLGESEITE, { teil_von: HAUSGELD, seite: 2 }),
    ],
    beleg_extraktion: [],
    kostenposition: [],
    kostenposition_einheit: [],
    kostenart: [],
    objekt: [{ id: OBJEKT, strasse: 'Teststrasse', hausnummer: '1', plz: '12345', anschrift_nr: null }],
    einheit: [{ id: EINHEIT, objekt_id: OBJEKT }],
    protokoll: [],
  };
});

/** Die sechs umlagefaehigen Zeilen der Hausgeldabrechnung 2025, ohne Namen. */
function hausgeld(): Belegentwurf {
  const zeile = (kostenart_code: string, betrag_cent: number) => ({
    kostenart_code,
    betrag_cent,
    leistungszeitraum_von: '2025-01-01',
    leistungszeitraum_bis: '2025-12-31',
    umlageschluessel: 'einheiten' as const,
    einheit_id: null,
    betraege_je_einheit: [],
    // Keine dieser Kostenarten stellt eine Rueckfrage; voll heisst seit
    // ADR 0317 trotzdem: das Feld steht da, leer.
    klaerung_antwort: null,
  });
  return {
    objekt_id: OBJEKT,
    lieferant: 'Verwaltung der Gemeinschaft',
    rechnungsnummer: 'HG-2025',
    rechnungsdatum: '2026-03-15',
    zahlungsdatum: '2025-12-31',
    bezahlt_im_jahr: 2025,
    bruttobetrag_cent: 236_097,
    nettobetrag_cent: null,
    notiz: 'Heizkosten kommen aus der Messdienstabrechnung.',
    positionen: [
      zeile('gartenpflege', 4_626),
      zeile('gebaeudereinigung', 34_038),
      zeile('versicherung_gebaeude', 12_742),
      zeile('muellbeseitigung', 7_468),
      zeile('niederschlagswasser', 1_493),
      zeile('allgemeinstrom', 966),
    ],
  };
}

function anfrage(methode: string, id: string, rumpf?: unknown): [Request, { params: Promise<{ id: string }> }] {
  return [
    new Request(`http://pruefung.invalid/api/belege/${id}/entwurf`, {
      method: methode,
      headers: { authorization: 'Bearer t', 'content-type': 'application/json' },
      body: rumpf === undefined ? undefined : JSON.stringify(rumpf),
    }),
    { params: Promise.resolve({ id }) },
  ];
}

// --- 1. Die Form -------------------------------------------------------------

describe('Die Form eines Entwurfs', () => {
  it('laesst die volle Hausgeldabrechnung unveraendert durch', () => {
    const ergebnis = formeEntwurf(hausgeld());
    expect(ergebnis).toEqual({ ok: true, entwurf: hausgeld() });
    if (!ergebnis.ok) return;
    const summe = ergebnis.entwurf.positionen.reduce((n, p) => n + (p.betrag_cent ?? 0), 0);
    expect(ergebnis.entwurf.positionen).toHaveLength(6);
    expect(summe).toBe(61_333);
  });

  it('nimmt einen leeren Entwurf an: alles null, keine Position', () => {
    expect(formeEntwurf({})).toEqual({
      ok: true,
      entwurf: {
        objekt_id: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
        zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null,
        nettobetrag_cent: null, notiz: null, positionen: [],
      },
    });
  });

  it('verlangt nichts, was erst die Bestaetigung verlangt', () => {
    // Eine halb erfasste Position: ohne Leistungszeitraum und ohne
    // Verteilerschluessel. Die Bestaetigung weist sie wegen des Zeitraums ab
    // (den Schluessel verlangt sie seit ADR 0254 nicht mehr), der Entwurf
    // nimmt sie an.
    const ergebnis = formeEntwurf({
      bruttobetrag_cent: 11_851,
      positionen: [{ kostenart_code: 'grundsteuer', betrag_cent: 11_851 }],
    });
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.entwurf.positionen[0]).toEqual({
      kostenart_code: 'grundsteuer', betrag_cent: 11_851,
      leistungszeitraum_von: null, leistungszeitraum_bis: null,
      umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], klaerung_antwort: null,
    });
  });

  it('nimmt eine leere Wahl als nicht gewaehlt', () => {
    const ergebnis = formeEntwurf({
      objekt_id: '', rechnungsdatum: '',
      positionen: [{ kostenart_code: '', umlageschluessel: '', einheit_id: '', leistungszeitraum_von: '' }],
    });
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.entwurf.objekt_id).toBeNull();
    expect(ergebnis.entwurf.rechnungsdatum).toBeNull();
    expect(ergebnis.entwurf.positionen[0].kostenart_code).toBeNull();
    expect(ergebnis.entwurf.positionen[0].umlageschluessel).toBeNull();
  });

  it('behaelt einen leeren Text als leeren Text', () => {
    // Lieferant und Notiz sind Eingaben und keine Wahl. Was hingeht, kommt so
    // zurueck.
    const ergebnis = formeEntwurf({ lieferant: '', notiz: '' });
    expect(ergebnis.ok && ergebnis.entwurf.lieferant).toBe('');
  });

  it('traegt die Betraege je Einheit einer externen Abrechnung', () => {
    const ergebnis = formeEntwurf({
      positionen: [{
        kostenart_code: 'heizung', betrag_cent: 40_368, umlageschluessel: 'externe_abrechnung',
        betraege_je_einheit: [{ einheit_id: EINHEIT, betrag_cent: 40_368 }, { einheit_id: OBJEKT, betrag_cent: null }],
      }],
    });
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.entwurf.positionen[0].betraege_je_einheit).toEqual([
      { einheit_id: EINHEIT, betrag_cent: 40_368 }, { einheit_id: OBJEKT, betrag_cent: null },
    ]);
  });

  // Die Lohnkosten der ganzen Rechnung (#1193): ein Entwurf behaelt sie, ein
  // Entwurf von vorher sieht aus wie vorher.
  it('traegt die Lohnkosten der Rechnung, nur wenn sie dastehen', () => {
    const mit = formeEntwurf({ lohnkosten_rechnung_cent: 2_239 });
    expect(mit.ok && mit.entwurf.lohnkosten_rechnung_cent).toBe(2_239);
    const ohne = formeEntwurf({});
    expect(ohne.ok && 'lohnkosten_rechnung_cent' in ohne.entwurf).toBe(false);
    expect(formeEntwurf({ lohnkosten_rechnung_cent: 12.5 }).ok).toBe(false);
  });

  it('nennt jeden Formfehler einzeln, nicht nur den ersten', () => {
    const ergebnis = formeEntwurf({
      bruttobetrag_cent: 118.51,
      rechnungsdatum: '31.12.2025',
      zahlungsdatum: '2025-02-30',
      objekt_id: 'haus',
      erfunden: true,
      positionen: [{ betrag_cent: '11851', umlageschluessel: 'flaeche', farbe: 'rot' }],
    });
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.maengel).toEqual(expect.arrayContaining([
      'Entwurf: unbekannte Angabe erfunden.',
      'bruttobetrag_cent ist keine ganze Zahl in Cent.',
      'rechnungsdatum ist kein Datum in der Form JJJJ-MM-TT.',
      'zahlungsdatum ist kein Datum in der Form JJJJ-MM-TT.',
      'objekt_id ist keine Kennung.',
      'Position 1: unbekannte Angabe farbe.',
      'Position 1: betrag_cent ist keine ganze Zahl in Cent.',
      'Position 1: umlageschluessel: „flaeche“ ist kein bekannter Verteilerschlüssel.',
    ]));
    expect(ergebnis.maengel).toHaveLength(8);
  });

  it('meldet Zeichen, die die Datenbank nicht ablegt, als Mangel am Feld', () => {
    const ergebnis = formeEntwurf({
      notiz: 'aus dem PDF\u0000kopiert',
      lieferant: 'halb \uD83D',
      rechnungsnummer: '\uDE00',
      positionen: [{ kostenart_code: 'x\u0000' }],
    });
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.maengel).toEqual([
      'Position 1: kostenart_code enthält ein Zeichen, das nicht gespeichert werden kann.',
      'lieferant enthält ein Zeichen, das nicht gespeichert werden kann.',
      'rechnungsnummer enthält ein Zeichen, das nicht gespeichert werden kann.',
      'notiz enthält ein Zeichen, das nicht gespeichert werden kann.',
    ]);
    // Ein vollstaendiges Paar ist ein Zeichen und kein Mangel.
    expect(formeEntwurf({ notiz: 'Heizung \uD83D\uDD25, Umlauts äöü' }).ok).toBe(true);
  });

  it('weist alles ab, was kein Objekt aus Feldern ist', () => {
    for (const roh of [null, [], 'entwurf', 42]) {
      expect(formeEntwurf(roh).ok).toBe(false);
    }
    expect(formeEntwurf({ positionen: {} }).ok).toBe(false);
    expect(formeEntwurf({ positionen: [7] }).ok).toBe(false);
    expect(formeEntwurf({ positionen: [{ betraege_je_einheit: { [EINHEIT]: 100 } }] }).ok).toBe(false);
  });

  it('ist begrenzt', () => {
    const lang = 'x'.repeat(4000);
    const viele = Array.from({ length: 30 }, () => ({ kostenart_code: 'x'.repeat(100), betrag_cent: 1 }));
    const nochErlaubt = { notiz: lang, positionen: Array.from({ length: 6 }, () => ({ ...viele[0] })) };
    expect(formeEntwurf(nochErlaubt).ok).toBe(true);

    const maximal = {
      positionen: Array.from({ length: 200 }, () => ({
        kostenart_code: 'x'.repeat(100),
        betraege_je_einheit: Array.from({ length: 10 }, () => ({ einheit_id: EINHEIT, betrag_cent: 1 })),
      })),
    };
    const ergebnis = formeEntwurf(maximal);
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.maengel[0]).toContain(`erlaubt sind ${ENTWURF_HOECHSTENS_BYTES}`);

    expect(formeEntwurf({ positionen: Array.from({ length: 201 }, () => ({})) }).ok).toBe(false);
    expect(formeEntwurf({ notiz: 'x'.repeat(4001) }).ok).toBe(false);
  });
});

// --- 2. Der Weg --------------------------------------------------------------

describe('Der Weg von der Route bis in die Spalte', () => {
  it('die Hausgeldabrechnung geht hin und zurueck und bleibt gleich', async () => {
    const hin = await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));
    expect(hin.status).toBe(200);
    const gespeichert = await hin.json() as BelegentwurfStand;
    expect(gespeichert.entwurf).toEqual(hausgeld());
    expect(gespeichert.geaendert_am).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const zurueck = await GET(...anfrage('GET', HAUSGELD));
    expect(zurueck.status).toBe(200);
    const gelesen = await zurueck.json() as BelegentwurfStand;
    expect(gelesen).toEqual({
      ok: true, beleg_id: HAUSGELD, entwurf: hausgeld(), geaendert_am: gespeichert.geaendert_am, unlesbar: null,
      vorbelegung: null,
      // Seit ADR 0495/0496: die eine Einheit und, ohne Lesung, die selbst gewaehlte Wartung ohne Rueckfrage.
      einzige_einheit: EINHEIT, rueckfrage_erlassen: ['heizung_wartung'],
    });
  });

  it('schreibt nur die beiden Spalten des Entwurfs und einen Vermerk ohne Inhalt', async () => {
    await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));

    const geschrieben = db.geschrieben.filter((s) => s.tabelle !== 'protokoll');
    expect(geschrieben).toHaveLength(1);
    expect(geschrieben[0].tabelle).toBe('beleg');
    expect(Object.keys(geschrieben[0].werte as object).sort()).toEqual(['entwurf', 'entwurf_geaendert_am']);

    // Keine Kostenzeile, und der Beleg bleibt ungeprueft mit leeren Kopfwerten.
    expect(db.tabellen.kostenposition).toEqual([]);
    const zeile = db.tabellen.beleg.find((b) => b.id === HAUSGELD)!;
    expect(zeile.vom_nutzer_geprueft).toBe(false);
    expect(zeile.bruttobetrag_cent).toBeNull();
    expect(zeile.zahlungsdatum).toBeNull();

    const vermerk = db.geschrieben.find((s) => s.tabelle === 'protokoll')!.werte as Zeile;
    expect(vermerk.handlung).toBe('beleg.entwurf_gespeichert');
    expect(JSON.stringify(vermerk)).not.toContain('2360');
  });

  it('die Rechnungsliste sagt, dass er vorliegt und wann, und zeigt sonst nichts von ihm', async () => {
    const hin = await (await PUT(...anfrage('PUT', HAUSGELD, hausgeld()))).json() as BelegentwurfStand;

    const liste = await listeBelege({ client: { from }, benutzerId: NUTZER } as unknown as Angemeldet);
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    const eintrag = liste.belege.find((b: Beleg) => b.id === HAUSGELD)!;
    expect(eintrag.entwurf_geaendert_am).toBe(hin.geaendert_am);
    expect(eintrag.positionen).toEqual([]);
    expect(eintrag.bruttobetrag_cent).toBeNull();
    expect(eintrag.vom_nutzer_geprueft).toBe(false);
    expect(JSON.stringify(eintrag)).not.toContain('gartenpflege');

    const ohne = liste.belege.find((b: Beleg) => b.id === GEPRUEFT)!;
    expect(ohne.entwurf_geaendert_am).toBeNull();
  });

  /* #1178, Punkt 5: die Zeitraeume je Mieter kommen vom Server, auf den
     Leistungszeitraum jeder Position beschnitten. */
  it('liefert je Position die Mietverhaeltnisse jeder Einheit im Leistungszeitraum', async () => {
    db.tabellen.mietverhaeltnis = [
      { id: 'mv-neu', einheit_id: EINHEIT, beginn: '2025-07-01', ende: null },
      { id: 'mv-alt', einheit_id: EINHEIT, beginn: '2019-04-01', ende: '2025-06-30' },
      { id: 'mv-vorher', einheit_id: EINHEIT, beginn: '2010-01-01', ende: '2019-03-31' },
    ];
    const entwurf = hausgeld();
    entwurf.positionen = [
      { ...entwurf.positionen[0], umlageschluessel: 'externe_abrechnung' },
      { ...entwurf.positionen[1], leistungszeitraum_von: null, leistungszeitraum_bis: null },
    ];
    await PUT(...anfrage('PUT', HAUSGELD, entwurf));
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.mieterzeitraeume).toEqual([
      {
        [EINHEIT]: [
          { mietverhaeltnis_id: 'mv-alt', von: '2025-01-01', bis: '2025-06-30' },
          { mietverhaeltnis_id: 'mv-neu', von: '2025-07-01', bis: '2025-12-31' },
        ],
      },
      {},
    ]);
  });

  it('laesst die Zeitraeume je Mieter weg, wenn keine Position ein Mietverhaeltnis trifft', async () => {
    const entwurf = hausgeld();
    entwurf.positionen = [{ ...entwurf.positionen[0], umlageschluessel: 'externe_abrechnung', leistungszeitraum_von: null }];
    await PUT(...anfrage('PUT', HAUSGELD, entwurf));
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen).not.toHaveProperty('mieterzeitraeume');
  });

  it('fragt nach keinem Mietverhaeltnis, wenn keine Position Betraege je Einheit tragen kann', async () => {
    db.tabellen.mietverhaeltnis = [{ id: 'mv', einheit_id: EINHEIT, beginn: '2020-01-01', ende: null }];
    await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));
    db.gefragt = [];
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen).not.toHaveProperty('mieterzeitraeume');
    expect(db.gefragt).not.toContain('mietverhaeltnis');
    // Die Einheiten einmal, fuer `einzige_einheit` (ADR 0496, Punkt 1), nicht fuer die Zeitraeume.
    expect(db.gefragt.filter((t) => t === 'einheit')).toHaveLength(1);
  });

  it('fragt, wenn eine Position Betraege je Einheit traegt, auch ohne den Schluessel', async () => {
    db.tabellen.mietverhaeltnis = [{ id: 'mv', einheit_id: EINHEIT, beginn: '2020-01-01', ende: null }];
    const entwurf = hausgeld();
    entwurf.positionen = [{ ...entwurf.positionen[0], betraege_je_einheit: [{ einheit_id: EINHEIT, betrag_cent: 4_626 }] }];
    await PUT(...anfrage('PUT', HAUSGELD, entwurf));
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.mieterzeitraeume).toEqual([{ [EINHEIT]: [{ mietverhaeltnis_id: 'mv', von: '2025-01-01', bis: '2025-12-31' }] }]);
  });

  it('ein zweites Speichern ersetzt den ersten ganz', async () => {
    await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));
    await PUT(...anfrage('PUT', HAUSGELD, { lieferant: 'Nur noch das' }));
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.entwurf?.lieferant).toBe('Nur noch das');
    expect(gelesen.entwurf?.positionen).toEqual([]);
  });

  it('ohne Entwurf ist er null', async () => {
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen).toEqual({
      ok: true, beleg_id: HAUSGELD, entwurf: null, geaendert_am: null, unlesbar: null, vorbelegung: null,
      einzige_einheit: EINHEIT, rueckfrage_erlassen: ['heizung_wartung'],
    });
  });

  // ADR 0261: ohne Entwurf, an einem gelesenen, ungeprueften Kostenbeleg.
  const LESUNG = {
    id: 'e0000000-0000-4000-8000-000000000001', beleg_id: HAUSGELD, erstellt_am: '2026-10-02T10:01:00Z',
    verankerung: {}, gelesen: null, rohantwort: null,
    vorschlag: {
      form: 'rechnung', istRechnung: true, dokumentart: 'hausgeldabrechnung',
      bruttobetragCent: 236_097, nettobetragCent: null,
      positionen: [
        { bezeichnung: 'Müllabfuhr', betragCent: 7_468, von: '2025-01-01', bis: '2025-12-31', fundstelle: null },
        { bezeichnung: 'Niederschlagswasser', betragCent: 1_493, von: '2025-01-01', bis: '2025-12-31', fundstelle: null },
      ],
    },
  };

  it('ohne Entwurf traegt ein gelesener Kostenbeleg die Vorbelegung aus der Lesung', async () => {
    db.tabellen.beleg_extraktion = [structuredClone(LESUNG)];
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.entwurf).toBeNull();
    expect(gelesen.vorbelegung?.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([7_468, 1_493]);
    expect(gelesen.vorbelegung?.entwurf.objekt_id).toBe(OBJEKT);
    expect(gelesen.vorbelegung?.zeilen.map((z) => z.wortlaut)).toEqual(['Müllabfuhr', 'Niederschlagswasser']);
    // Gelesen wird nur; geschrieben wird dabei nichts.
    expect(db.geschrieben).toEqual([]);
  });

  it('ein gespeicherter Entwurf geht vor, und nach dem Verwerfen gilt wieder die Vorbelegung', async () => {
    db.tabellen.beleg_extraktion = [structuredClone(LESUNG)];
    await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));
    const mit = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(mit.entwurf).toEqual(hausgeld());
    expect(mit.vorbelegung).toBeNull();
    const weg = await (await DELETE(...anfrage('DELETE', HAUSGELD))).json() as BelegentwurfStand;
    expect(weg.entwurf).toBeNull();
    expect(weg.vorbelegung?.entwurf.positionen).toHaveLength(2);
  });

  it('ein bestaetigter Beleg und eine angehaengte Datei bekommen keine', async () => {
    db.tabellen.beleg_extraktion = [
      { ...structuredClone(LESUNG), beleg_id: GEPRUEFT },
      { ...structuredClone(LESUNG), id: 'e0000000-0000-4000-8000-000000000002', beleg_id: FOLGESEITE },
    ];
    for (const id of [GEPRUEFT, FOLGESEITE]) {
      const gelesen = await (await GET(...anfrage('GET', id))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung).toBeNull();
    }
  });

  it('eine als Messdienstabrechnung bestaetigte Datei bekommt keine, auch mit Rechnungslesung', async () => {
    db.tabellen.beleg = [beleg(HAUSGELD, {
      bestaetigte_art: 'messdienstabrechnung', geltende_art: 'messdienstabrechnung',
    })];
    db.tabellen.beleg_extraktion = [structuredClone(LESUNG)];
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.vorbelegung).toBeNull();
  });

  it('eine Art, die nie Kosten traegt, bekommt keine', async () => {
    db.tabellen.beleg = [beleg(HAUSGELD, { dokumentart: 'angebot', geltende_art: 'angebot', erklaerte_art: null })];
    db.tabellen.beleg_extraktion = [structuredClone(LESUNG)];
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.vorbelegung).toBeNull();
  });

  // Issue #793, ADR 0306: ob die vorbelegte Rechnung durchweg klar ist.
  describe('Durchweg klar gelesen (Issue #793)', () => {
    // Der Kasten nicht am Bildrand: dort ist ein Lieferant, der nur einmal dasteht, nie klar (ADR 0492, Punkt 2).
    const KLAR = { seite: 1, beleg_id: HAUSGELD, kasten: { links: 10, oben: 10, breite: 30, hoehe: 2 }, sicherheit: 0.97, woerter: 2, text: '', art: 'text' };
    const ALLE = Object.fromEntries([
      'lieferant', 'rechnungsdatum', 'bruttobetrag',
      'position.1.betrag', 'position.1.zeitraum', 'position.2.betrag', 'position.2.zeitraum',
    ].map((k) => [k, KLAR]));
    const mitKopf = () => {
      db.tabellen.beleg = [beleg(HAUSGELD, { lieferant: 'Verwaltung', rechnungsdatum: '2026-03-15', bruttobetrag_cent: 8_961 })];
      db.tabellen.beleg_extraktion = [structuredClone(LESUNG)];
    };

    it('nennt ohne Fundstellen jede gelesene Angabe, und die Kostenarten nicht', async () => {
      db.tabellen.beleg_extraktion = [structuredClone(LESUNG)];
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung?.unklar).toEqual([
        'lieferant', 'rechnungsdatum', 'bruttobetrag',
        'position.1.betrag', 'position.1.zeitraum', 'position.2.betrag', 'position.2.zeitraum',
      ]);
      expect(db.geschrieben).toEqual([]);
    });

    it('ist leer, wenn jede Angabe eine klare Fundstelle hat', async () => {
      mitKopf();
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: ALLE };
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung?.unklar).toEqual([]);
    });

    it('ein Lieferant vom Bildrand ist nie klar, auch ueber der Schwelle (ADR 0492, Punkt 2)', async () => {
      mitKopf();
      const amRand = { ...KLAR, kasten: { links: 97.8, oben: 53.9, breite: 2.2, hoehe: 12.8 } };
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: { ...ALLE, lieferant: amRand } };
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung?.unklar).toEqual(['lieferant']);
      expect(gelesen.vorbelegung?.nicht_klar).toEqual(['lieferant']);
    });

    it('ein im Account bestaetigter Lieferant ist klar, ein ohne Klick uebernommener nicht (ADR 0492, Punkt 1b)', async () => {
      const schwach = { ...KLAR, sicherheit: 0.6, text: 'Hausdienst Muster' };
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: { ...ALLE, lieferant: schwach } };
      const lies = async () => (await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand).vorbelegung;
      mitKopf();
      db.tabellen.beleg[0] = { ...db.tabellen.beleg[0], lieferant: 'Hausdienst Muster' };
      db.tabellen.beleg.push(beleg(GEPRUEFT, { lieferant: 'Hausdienst Muster', automatisch_uebernommen_am: '2026-10-01T10:00:00Z' }));
      expect((await lies())?.unklar).toEqual(['lieferant']);
      // Freigegeben nach der Uebernahme ohne Klick: auch dann nicht (Durchsicht 1 zu A2, Befund 3).
      mitKopf();
      db.tabellen.beleg[0] = { ...db.tabellen.beleg[0], lieferant: 'Hausdienst Muster' };
      db.tabellen.beleg.push(beleg(GEPRUEFT, { lieferant: 'Hausdienst Muster', vom_nutzer_geprueft: true, automatisch_uebernommen_am: '2026-10-01T10:00:00Z' }));
      expect((await lies())?.unklar).toEqual(['lieferant']);
      mitKopf();
      db.tabellen.beleg[0] = { ...db.tabellen.beleg[0], lieferant: 'Hausdienst Muster' };
      db.tabellen.beleg.push(beleg(GEPRUEFT, { lieferant: 'Hausdienst Muster', vom_nutzer_geprueft: true }));
      const v = await lies();
      expect(v?.unklar).toEqual([]);
      expect(v?.zweite_quelle).toEqual(['lieferant']);
    });

    it('ohne Fundstelle fuer den Zeitraum, etwa wenn er im Kopf statt in der Zeile steht, nicht leer', async () => {
      mitKopf();
      const ohneZeitraum = Object.fromEntries(Object.entries(ALLE).filter(([k]) => !k.endsWith('.zeitraum')));
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: ohneZeitraum };
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung?.unklar).toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
    });

    it('ohne Objekt nicht klar, auch wenn alles gelesen ist', async () => {
      mitKopf();
      db.tabellen.beleg[0].objekt_id = null;
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: ALLE };
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung?.unklar).toEqual(['objekt']);
    });

    it('ist null, wenn die Fundstellen nicht zu holen sind, und die Vorbelegung bleibt', async () => {
      mitKopf();
      fundstellenVorgabe.wert = { ok: false, code: 'serverfehler', meldung: 'weg' };
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung?.entwurf.positionen).toHaveLength(2);
      expect(gelesen.vorbelegung?.unklar).toBeNull();
    });

    it('ist null an einer Messdienstabrechnung: dort ist nicht festgelegt, was klar heisst', async () => {
      db.tabellen.beleg = [beleg(HAUSGELD, { dokumentart: 'messdienstabrechnung', geltende_art: 'messdienstabrechnung', erklaerte_art: null })];
      db.tabellen.beleg_extraktion = [{
        ...structuredClone(LESUNG),
        vorschlag: {
          form: 'messdienstabrechnung', von: '2025-01-01', bis: '2025-12-31',
          zeilen: [{ einheit: 'EG links', kostenart: 'Heizkosten', betragCent: 50_000, nutzungVon: null, nutzungBis: null, fundstelle: null }],
        },
      }];
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: ALLE };
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung).not.toBeNull();
      expect(gelesen.vorbelegung?.unklar).toBeNull();
    });

    it('ein gespeicherter Entwurf hat keine Vorbelegung und damit keine Aussage', async () => {
      mitKopf();
      fundstellenVorgabe.wert = { ok: true, beleg_id: HAUSGELD, fundstellen: ALLE };
      await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect(gelesen.vorbelegung).toBeNull();
    });
  });

  // Issue #716: zwei Objekte an einer Anschrift, und die Rechnung wird erst
  // spaeter geoeffnet. Die Kandidaten kommen aus der abgelegten Lesung.
  describe('Das Objekt aus der Anschrift (Issue #716)', () => {
    const OHNE = 'd0000000-0000-4000-8000-000000000009';
    const VORNE = 'b0000000-0000-4000-8000-000000000002';
    const HINTEN = 'b0000000-0000-4000-8000-000000000003';
    const lesung = (rohantwort: unknown, gelesen: unknown = null, einordnung: unknown = null) => ({
      id: 'e0000000-0000-4000-8000-000000000009', beleg_id: OHNE, erstellt_am: '2026-10-02T10:01:00Z',
      verankerung: {}, gelesen, rohantwort, einordnung, fehler: null, vorschlag: null,
      // Mit Modellaufruf: nur aus einer solchen Lesung kommt der Text (#794).
      modell: rohantwort === null ? null : 'nachbau',
    });
    beforeEach(() => {
      db.tabellen.beleg.push(beleg(OHNE, { objekt_id: null, dokumentart: 'rechnung', geltende_art: 'rechnung' }));
      db.tabellen.objekt.push(
        { id: VORNE, bezeichnung: 'Vorderhaus', strasse: 'Lindenallee', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt', anschrift_nr: null },
        { id: HINTEN, bezeichnung: 'Hinterhaus', strasse: 'Lindenallee', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt', anschrift_nr: null },
      );
    });

    it('nennt beide Objekte, wenn die Anschrift auf zwei passt', async () => {
      db.tabellen.beleg_extraktion = [lesung({
        pages: [{ index: 0, markdown: 'Rechnung\n\nLeistungsort: Lindenallee 7, 34117 Uebungsstadt\n\nTreppenhausreinigung' }],
      })];
      const gelesen = await (await GET(...anfrage('GET', OHNE))).json() as BelegentwurfStand;
      expect(gelesen.objekt_erkennung?.antwort).toBe('mehrere');
      expect(gelesen.passende_objekte?.map((p) => p.objekt_id).sort()).toEqual([VORNE, HINTEN].sort());
      expect(db.geschrieben).toEqual([]);
    });

    it('ist null, wenn von der Lesung kein Text abgelegt ist, statt "passt zu keinem" zu sagen', async () => {
      db.tabellen.beleg_extraktion = [lesung(null)];
      const gelesen = await (await GET(...anfrage('GET', OHNE))).json() as BelegentwurfStand;
      expect(gelesen.objekt_erkennung).toBeNull();
      expect(gelesen.passende_objekte).toEqual([]);
      expect(gelesen.objekt_fall).toBe('unbekannt');
    });

    it('sagt bei einem fremden Haus „keines“ und nennt dessen Anschrift, wie die Liste (Issue #794)', async () => {
      db.tabellen.beleg_extraktion = [lesung({
        pages: [{ index: 0, markdown: 'Rechnung\n\nVerbrauchsstelle: Musterweg 12, 34119 Uebungsstadt' }],
      })];
      const gelesen = await (await GET(...anfrage('GET', OHNE))).json() as BelegentwurfStand;
      expect(gelesen.objekt_fall).toBe('keines');
      expect(gelesen.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
      expect(gelesen.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('nennt die Anschrift des Textmodells, wo der Text keine Beschriftung hat, wie die Liste (ADR 0322)', async () => {
      db.tabellen.beleg_extraktion = [lesung(
        { pages: [{ index: 0, markdown: 'Rechnung\n\nHerrn Vermieter\nLindenallee 7\n34117 Uebungsstadt' }] },
        null,
        {
          dokumentart: 'rechnung',
          textmodell: {
            art: 'rechnung', dokumentart: 'rechnung', regel: false, absender_rolle: 'versorger_oder_dienstleister',
            empfaenger_rolle: 'vermieter', kostenaufstellung: true, aenderung_ab_stichtag: false, begruendung: '',
            objekt_anschrift: { strasse: 'Musterweg', hausnummer: '12', plz: '34119', ort: 'Uebungsstadt', fundstelle: 'Objekt: Musterweg 12' },
          },
        },
      )];
      const gelesen = await (await GET(...anfrage('GET', OHNE))).json() as BelegentwurfStand;
      expect(gelesen.objekt_fall).toBe('keines');
      expect(gelesen.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
      expect(gelesen.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('fehlt an einem Beleg mit Objekt', async () => {
      const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
      expect('objekt_erkennung' in gelesen).toBe(false);
      expect('passende_objekte' in gelesen).toBe(false);
      expect('objekt_fall' in gelesen).toBe(false);
      expect('gelesene_anschrift' in gelesen).toBe(false);
    });
  });

  it('verwerfen leert beide Spalten', async () => {
    await PUT(...anfrage('PUT', HAUSGELD, hausgeld()));
    const weg = await DELETE(...anfrage('DELETE', HAUSGELD));
    expect(weg.status).toBe(200);
    const zeile = db.tabellen.beleg.find((b) => b.id === HAUSGELD)!;
    expect(zeile.entwurf).toBeNull();
    expect(zeile.entwurf_geaendert_am).toBeNull();
  });

  it('weist einen bestaetigten Beleg ab, statt die Bestaetigung nebenbei zurueckzunehmen', async () => {
    const antwort = await PUT(...anfrage('PUT', GEPRUEFT, hausgeld()));
    expect(antwort.status).toBe(409);
    expect((await antwort.json()).code).toBe('bereits_bestaetigt');
    expect(db.geschrieben.filter((s) => s.tabelle !== 'protokoll')).toEqual([]);
  });

  it('prueft die Form auch an einem bestaetigten Beleg zuerst', async () => {
    // Die Zusage, auf der die Reihenfolge der Seite steht: ein PUT an einem
    // bestaetigten Beleg sagt 422, wenn die Form nicht stimmt, und erst sonst
    // 409. Nur nach einem 409 nimmt die Seite die Bestaetigung zurueck und
    // speichert noch einmal; ein Entwurf, den der Server nicht annaehme,
    // loescht so nie die Kostenzeilen.
    const schlecht = await PUT(...anfrage('PUT', GEPRUEFT, { notiz: 'a\u0000b' }));
    expect(schlecht.status).toBe(422);
    const gut = await PUT(...anfrage('PUT', GEPRUEFT, hausgeld()));
    expect(gut.status).toBe(409);
    expect(db.geschrieben.filter((s) => s.tabelle !== 'protokoll')).toEqual([]);
  });

  it('weist eine angehaengte Datei ab: der Entwurf gehoert zum Dokument', async () => {
    const antwort = await PUT(...anfrage('PUT', FOLGESEITE, hausgeld()));
    expect((await antwort.json()).code).toBe('zustand_unmoeglich');
    expect(db.geschrieben.filter((s) => s.tabelle !== 'protokoll')).toEqual([]);
  });

  it('einen fremden oder unbekannten Beleg gibt es nicht', async () => {
    const id = 'd0000000-0000-4000-8000-0000000000ff';
    for (const antwort of [
      await PUT(...anfrage('PUT', id, hausgeld())),
      await GET(...anfrage('GET', id)),
      await DELETE(...anfrage('DELETE', id)),
    ]) {
      expect(antwort.status).toBe(404);
      expect((await antwort.json()).code).toBe('beleg_nicht_gefunden');
    }
  });

  it('weist eine falsche Form mit allen Maengeln ab, ohne zu schreiben', async () => {
    const antwort = await PUT(...anfrage('PUT', HAUSGELD, { bruttobetrag_cent: '118,51', positionen: [{ x: 1 }] }));
    expect(antwort.status).toBe(422);
    const rumpf = await antwort.json() as { code: string; maengel: string[] };
    expect(rumpf.code).toBe('rumpf_ungueltig');
    expect(rumpf.maengel).toHaveLength(2);
    // Geschrieben wird nur der Vermerk der Absage (ADR 0265), und der nicht
    // abgewartet: also kurz auf ihn warten, dann pruefen, dass es dabei bleibt.
    for (let i = 0; i < 20 && !db.geschrieben.length; i += 1) await new Promise((f) => setTimeout(f, 10));
    expect(db.geschrieben.map((s) => [s.tabelle, (s.werte as { handlung?: string }).handlung]))
      .toEqual([['protokoll', 'anfrage.abgewiesen']]);
  });

  it('ein gespeicherter Entwurf, der nicht mehr zur Form passt, wird gesagt und nicht geliefert', async () => {
    const zeile = db.tabellen.beleg.find((b) => b.id === HAUSGELD)!;
    zeile.entwurf = { positionen: [{ umlageschluessel: 'abgeschafft' }] };
    zeile.entwurf_geaendert_am = '2026-10-01T08:00:00Z';
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.entwurf).toBeNull();
    expect(gelesen.geaendert_am).toBe('2026-10-01T08:00:00Z');
    expect(gelesen.unlesbar).toHaveLength(1);
  });

  it('ohne Anmeldung gibt es nichts', async () => {
    const ohne = new Request(`http://pruefung.invalid/api/belege/${HAUSGELD}/entwurf`);
    expect((await GET(ohne, { params: Promise.resolve({ id: HAUSGELD }) })).status).toBe(401);
  });
});

// --- 3. Er zaehlt nie --------------------------------------------------------

/** Was nach einer Spaltenliste aussieht: eine Zeichenkette mit Komma, oder
 *  die eine Zeichenkette in `.select(...)`. */
function spaltenlisten(text: string): string[] {
  return [
    ...[...text.matchAll(/'([^'\n]*,[^'\n]*)'/g)].map((t) => t[1]),
    ...[...text.matchAll(/\.select\(\s*'([^'\n]*)'/g)].map((t) => t[1]),
  ];
}

const nenntEntwurf = (liste: string) => liste.split(',').some((s) => s.trim() === 'entwurf');

/** Alle Quelltexte unter einem Ordner, ohne Tests und ohne erzeugte Typen. */
function quellen(ordner: string): string[] {
  const raus: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) {
      if (name !== '__tests__' && name !== 'node_modules') raus.push(...quellen(pfad));
    } else if (/\.tsx?$/.test(name) && name !== 'database.types.ts') {
      raus.push(pfad);
    }
  }
  return raus;
}

// ADR 0324, Punkt 8 (Issue #685): die Vorbelegung einer Messdienstabrechnung
// wird neu gerechnet, sobald das Objekt feststeht. Im Lauf vom 2026-10-06
// stand am Beleg keines, und jede Zeile blieb offen. Namen erfunden.
describe('Die Messdienstabrechnung, sobald das Objekt feststeht (ADR 0324)', () => {
  const MESSDIENST = 'd0000000-0000-4000-8000-000000000020';
  const DG = 'c0000000-0000-4000-8000-000000000020';
  const FREMD = 'b0000000-0000-4000-8000-000000000099';
  const lesen = async (objektId?: string) => {
    const adresse = `http://pruefung.invalid/api/belege/${MESSDIENST}/entwurf${objektId ? `?objekt_id=${objektId}` : ''}`;
    const antwort = await GET(new Request(adresse, { method: 'GET', headers: { authorization: 'Bearer token' } }), { params: Promise.resolve({ id: MESSDIENST }) });
    return await antwort.json() as BelegentwurfStand;
  };

  beforeEach(() => {
    db.tabellen.beleg.push(beleg(MESSDIENST, {
      objekt_id: null, dokumentart: 'messdienstabrechnung', geltende_art: 'messdienstabrechnung', erklaerte_art: null,
    }));
    db.tabellen.einheit.push({ id: DG, objekt_id: OBJEKT, bezeichnung: 'DG, rechts', etage: null });
    db.tabellen.mietverhaeltnis = [{ id: 'mv-dg', einheit_id: DG, beginn: '2020-01-01', ende: null }];
    db.tabellen.mietverhaeltnis_mieter = [{ mietverhaeltnis_id: 'mv-dg', mieter_id: 'm1' }];
    db.tabellen.mieter = [{ id: 'm1', vorname: 'Erika', nachname: 'Beispielmann' }];
    // Ein Einzelblatt, dessen Bezeichnung auf keine Wohnung passt; im
    // Adressfeld der Familienname. Ohne Text, damit keine Anschrift ein Objekt
    // erkennen laesst.
    db.tabellen.beleg_extraktion = [{
      id: 'e0000000-0000-4000-8000-000000000020', beleg_id: MESSDIENST, erstellt_am: '2026-10-06T10:01:00Z',
      verankerung: {}, gelesen: null, rohantwort: null, fehler: null, modell: null,
      vorschlag: {
        form: 'messdienstabrechnung', von: '2024-01-01', bis: '2024-12-31', einzelblatt: true,
        nutzer: [{ vorname: null, nachname: 'Beispielmann' }],
        zeilen: [
          { einheit: 'Nutzer 05', kostenart: 'Heizung', betragCent: 186_404, nutzungVon: null, nutzungBis: null, fundstelle: null },
          { einheit: 'Nutzer 05', kostenart: 'Warmwasser', betragCent: 61_206, nutzungVon: null, nutzungBis: null, fundstelle: null },
        ],
      },
    }];
  });

  it('laesst ohne Objekt jede Zeile offen, wie bisher', async () => {
    const v = (await lesen()).vorbelegung!;
    expect(v.entwurf.positionen.map((p) => p.betraege_je_einheit)).toEqual([[], []]);
    expect(v.objekt_aus).toBeNull();
    expect(v.entwurf.objekt_id).toBeNull();
  });

  it('belegt nach der Wahl des Objekts die Wohnung vor, ueber den Namen, und nennt das Objekt', async () => {
    const v = (await lesen(OBJEKT)).vorbelegung!;
    expect(v.entwurf.positionen.map((p) => p.betraege_je_einheit.map((b) => [b.einheit_id, b.betrag_cent]))).toEqual([
      [[DG, 186_404]], [[DG, 61_206]],
    ]);
    expect(v.objekt_aus).toBe('gewaehlt');
    expect(v.entwurf.objekt_id).toBe(OBJEKT);
    expect(v.zeilen[0].zugeordnet).toEqual([{ bezeichnung: 'Nutzer 05', einheit_id: DG, grund: 'name' }]);
    // Der Name steht nirgends in der Antwort, und geschrieben wird nichts.
    expect(JSON.stringify(v)).not.toContain('Beispielmann');
    expect(db.geschrieben).toEqual([]);
  });

  it('nimmt ohne Wahl das Objekt, das die Anschrift sicher erkennen laesst', async () => {
    Object.assign(db.tabellen.beleg_extraktion[0], {
      modell: 'nachbau',
      rohantwort: { pages: [{ index: 0, markdown: 'Heizkostenabrechnung 2024\n\nLiegenschaft: Teststrasse 1, 12345 Teststadt\n\nIhre Heizkosten' }] },
    });
    const stand = await lesen();
    expect(stand.objekt_fall).toBe('sicher');
    expect(stand.vorbelegung?.objekt_aus).toBe('erkannt');
    expect(stand.vorbelegung?.entwurf.positionen[0].betraege_je_einheit.map((b) => b.einheit_id)).toEqual([DG]);
  });

  it('nimmt das Objekt am Beleg vor dem gewaehlten', async () => {
    db.tabellen.beleg.find((b) => b.id === MESSDIENST)!.objekt_id = OBJEKT;
    const v = (await lesen(FREMD)).vorbelegung!;
    expect(v.objekt_aus).toBe('beleg');
    expect(v.entwurf.positionen[0].betraege_je_einheit.map((b) => b.einheit_id)).toEqual([DG]);
  });

  it('uebergeht ein Objekt, das es nicht gibt oder das einem anderen gehoert', async () => {
    const v = (await lesen(FREMD)).vorbelegung!;
    expect(v.objekt_aus).toBeNull();
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
  });
});

describe('Ein Entwurf zaehlt nie', () => {
  it('kein Leser ausser der Speicherstelle waehlt die Spalte entwurf aus', () => {
    // Gesucht wird jede Zeichenkette, die nach einer Spaltenliste aussieht und
    // `entwurf` als eigene Spalte nennt. `'entwurf'` allein -- der Zustand
    // einer Abrechnung oder einer Fassung -- ist keine Spaltenliste und faellt
    // nicht darunter.
    const erlaubt = new Set([join('lib', 'server', 'belegentwurf.ts')]);
    const treffer: string[] = [];
    for (const datei of [...quellen('lib'), ...quellen(join('app', 'api'))]) {
      if (erlaubt.has(datei)) continue;
      const text = readFileSync(datei, 'utf8');
      for (const liste of spaltenlisten(text)) {
        if (nenntEntwurf(liste)) treffer.push(`${datei}: ${liste}`);
      }
    }
    expect(treffer).toEqual([]);
  });

  it('die Pruefung findet die Spalte dort, wo sie steht', () => {
    // Die Gegenprobe: ohne sie waere der Fall darueber auch gruen, wenn das
    // Muster gar nichts mehr faende.
    const text = readFileSync(join('lib', 'server', 'belegentwurf.ts'), 'utf8');
    expect(spaltenlisten(text).some(nenntEntwurf)).toBe(true);
    // Und sie faende auch eine einzelne Spalte in einer Auswahl.
    expect(spaltenlisten(".select('entwurf')").some(nenntEntwurf)).toBe(true);
    expect(spaltenlisten(".eq('status', 'entwurf')").some(nenntEntwurf)).toBe(false);
  });
});

// --- 5. Der Vorschlag „nicht umlegen“ (ADR 0360, Issue #858) -----------------
//
// Die Regel selbst steht in tests/abrechnungsdienst.test.ts. Hier nur, dass der
// Server sie anschliesst: die Zeile Abrechnungsdienst aus der Lesung der
// Hausgeldabrechnung, die Gesamtkosten aus der Lesung der Messdienstabrechnung
// desselben Hauses. Die Zahlen des Laufs vom 2026-10-06, ohne Namen.

describe('Der Vorschlag „nicht umlegen“ am Abrechnungsdienst', () => {
  const MESSDIENST = 'd0000000-0000-4000-8000-000000000009';
  const JAHR = { von: '2024-01-01', bis: '2024-12-31' };
  const HAUSGELDLESUNG = {
    id: 'e0000000-0000-4000-8000-000000000011', beleg_id: HAUSGELD, erstellt_am: '2026-10-06T10:01:00Z',
    verankerung: {}, rohantwort: null,
    vorschlag: {
      form: 'rechnung', istRechnung: true, dokumentart: 'hausgeldabrechnung',
      bruttobetragCent: null, nettobetragCent: null,
      positionen: [
        { bezeichnung: 'Müllbeseitigung gesamt', betragCent: 11_091, ...JAHR, fundstelle: null },
        { bezeichnung: 'Abrechnungsdienst', betragCent: 20_213, ...JAHR, fundstelle: null },
      ],
    },
    gelesen: {
      positionen: [
        { bezeichnung: 'Müllbeseitigung gesamt', betrag: '110,91', gesamtbetrag: '535,80', leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis },
        { bezeichnung: 'Abrechnungsdienst', betrag: '202,13', gesamtbetrag: '976,47', leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis },
      ],
    },
  };
  const MESSDIENSTLESUNG = {
    id: 'e0000000-0000-4000-8000-000000000019', beleg_id: MESSDIENST, erstellt_am: '2026-10-06T10:02:00Z',
    verankerung: {}, rohantwort: null, vorschlag: { form: 'messdienstabrechnung' },
    gelesen: {
      abrechnungszeitraum_von: JAHR.von, abrechnungszeitraum_bis: JAHR.bis,
      gesamtkosten: [
        { kostenart_text: 'Heizkosten', betrag: '7.414,85', fundstelle: null },
        { kostenart_text: 'Verbrauchserfassung', betrag: '864,51', fundstelle: null },
        { kostenart_text: 'Verbrauchserfassung KW', betrag: '111,96', fundstelle: null },
      ],
    },
  };

  beforeEach(() => {
    db.tabellen.beleg.push(beleg(MESSDIENST, { dokumentart: 'messdienstabrechnung', geltende_art: 'messdienstabrechnung' }));
    db.tabellen.beleg_extraktion = [structuredClone(HAUSGELDLESUNG), structuredClone(MESSDIENSTLESUNG)];
  });

  it('steht in der Vorbelegung an der Zeile Abrechnungsdienst und beantwortet die Rueckfrage nicht', async () => {
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    const zeilen = gelesen.vorbelegung?.zeilen ?? [];
    expect(zeilen.map((z) => z.nicht_umlegen?.messdienst_cent ?? null)).toEqual([null, 97_647]);
    expect(zeilen[1].nicht_umlegen).toMatchObject({
      messdienst_beleg_id: MESSDIENST, hausgeld_gesamt_cent: 97_647, kennung: 'nicht_umlegen_wie_messdienst',
    });
    expect(gelesen.vorbelegung?.entwurf.positionen[1]).toMatchObject({ kostenart_code: 'abrechnungsdienst', betrag_cent: 20_213 });
    expect(gelesen.vorbelegung?.entwurf.positionen[1].klaerung_antwort).toBeUndefined();
    expect(db.geschrieben).toEqual([]);
  });

  it('kommt auch aus den Unterposten, wenn die Gesamtkosten nur die Gruppen nennen', async () => {
    // Die Form der Lesung seit ADR 0360, Folgen 2026-10-14.
    const lesung = structuredClone(MESSDIENSTLESUNG) as typeof MESSDIENSTLESUNG & { gelesen: Zeile };
    lesung.gelesen.gesamtkosten = [
      { kostenart_text: 'Heizkosten', betrag: '7.414,85', fundstelle: null },
      { kostenart_text: 'Kaltwasserkosten', betrag: '1.170,07', fundstelle: null },
    ];
    lesung.gelesen.gesamtkosten_posten = [
      { gruppe: 'Heizkosten', bezeichnung: 'Verbrauchserfassung', betrag: '864,51', fundstelle: null },
      { gruppe: 'Kaltwasserkosten', bezeichnung: 'Verbrauchserfassung KW', betrag: '111,96', fundstelle: null },
    ];
    db.tabellen.beleg_extraktion[1] = lesung;
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.vorbelegung?.zeilen[1].nicht_umlegen?.posten.map((p) => p.cent)).toEqual([86_451, 11_196]);
  });

  it('fehlt bei einem Cent Unterschied', async () => {
    db.tabellen.beleg_extraktion[0] = structuredClone(HAUSGELDLESUNG);
    (db.tabellen.beleg_extraktion[0].gelesen as { positionen: Zeile[] }).positionen[1].gesamtbetrag = '976,46';
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.vorbelegung?.zeilen.some((z) => z.nicht_umlegen !== undefined)).toBe(false);
  });

  it('fehlt, wenn die Messdienstabrechnung zu einem anderen Haus gehoert', async () => {
    db.tabellen.beleg.find((b) => b.id === MESSDIENST)!.objekt_id = 'b0000000-0000-4000-8000-000000000002';
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.vorbelegung?.zeilen.some((z) => z.nicht_umlegen !== undefined)).toBe(false);
  });

  it('steht im gespeicherten Entwurf je Position, wenn der Anteil die Zeile der Lesung trifft', async () => {
    const position = (kostenart_code: string, betrag_cent: number) => ({
      kostenart_code, betrag_cent, leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis,
      umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], klaerung_antwort: null,
    });
    await PUT(...anfrage('PUT', HAUSGELD, { objekt_id: OBJEKT, positionen: [position('muellbeseitigung', 11_091), position('abrechnungsdienst', 20_213)] }));
    const gelesen = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(gelesen.nicht_umlegen?.map((v) => v?.messdienst_cent ?? null)).toEqual([null, 97_647]);
    expect(gelesen.entwurf?.positionen[1].klaerung_antwort).toBeNull();

    // Ein anderer Betrag trifft keine gelesene Zeile: dann kein Vorschlag, und das Feld fehlt.
    await PUT(...anfrage('PUT', HAUSGELD, { objekt_id: OBJEKT, positionen: [position('abrechnungsdienst', 20_212)] }));
    const anders = await (await GET(...anfrage('GET', HAUSGELD))).json() as BelegentwurfStand;
    expect(anders.nicht_umlegen).toBeUndefined();
  });
});

// --- Issue #1177, Punkt 3 ----------------------------------------------------

describe('Fundstelle und Lesezustand der Betraege je Einheit (#1177)', () => {
  const MD = 'd0000000-0000-4000-8000-000000000030';
  const DG = 'c0000000-0000-4000-8000-000000000030';
  const LESUNG_ID = 'e0000000-0000-4000-8000-000000000030';
  const QUELLEN = { lesung: LESUNG_ID, zeilen: ['einheitsbetrag.2'] };
  const STELLE = {
    seite: 1, beleg_id: MD, kasten: { links: 10, oben: 40, breite: 60, hoehe: 3 }, sicherheit: 0.99, woerter: 4,
    text: 'DG Heizung 1.864,04', art: 'table',
  };
  const lesen = async () => await (await GET(...anfrage('GET', MD))).json() as BelegentwurfStand;
  const speichern = async (rumpf: unknown) => await (await PUT(...anfrage('PUT', MD, rumpf))).json() as BelegentwurfStand;
  const messdienst = (betrag: Record<string, unknown>) => ({
    objekt_id: OBJEKT,
    positionen: [{
      kostenart_code: 'heizung', betrag_cent: 186_404, umlageschluessel: 'externe_abrechnung',
      betraege_je_einheit: [{ einheit_id: DG, betrag_cent: 186_404, ...betrag }],
    }],
  });
  const ersterBetrag = (s: BelegentwurfStand) => s.entwurf!.positionen[0].betraege_je_einheit[0];

  beforeEach(() => {
    db.tabellen.beleg.push(beleg(MD, { dokumentart: 'messdienstabrechnung', geltende_art: 'messdienstabrechnung', erklaerte_art: null }));
    db.tabellen.einheit.push({ id: DG, objekt_id: OBJEKT, bezeichnung: 'DG', etage: null });
    db.tabellen.mietverhaeltnis = [];
    db.tabellen.mietverhaeltnis_mieter = [];
    db.tabellen.mieter = [];
    // Abgelegt ohne Nummer, wie vor dem 2026-10-16. In der Lesung steht vor
    // der Zeile eine unvollstaendige: ihre Nummer ist 2, nicht 1.
    db.tabellen.beleg_extraktion = [{
      id: LESUNG_ID, beleg_id: MD, erstellt_am: '2026-10-16T10:01:00Z',
      verankerung: {}, rohantwort: null, fehler: null, modell: null,
      gelesen: {
        einheitsbetraege: [
          { einheit_bezeichnung: 'EG', kostenart_text: 'Heizung', betrag: null, anteil_text: null, fundstelle: null },
          { einheit_bezeichnung: 'DG', kostenart_text: 'Heizung', betrag: '1.864,04', anteil_text: null, fundstelle: 'DG Heizung 1.864,04' },
        ],
      },
      vorschlag: {
        form: 'messdienstabrechnung', von: '2024-01-01', bis: '2024-12-31',
        zeilen: [{ einheit: 'DG', kostenart: 'Heizung', betragCent: 186_404, nutzungVon: null, nutzungBis: null, fundstelle: 'DG Heizung 1.864,04' }],
      },
    }];
    fundstellenVorgabe.wert = { ok: true, beleg_id: MD, fundstellen: { 'einheitsbetrag.2': STELLE } };
  });

  it('die Vorbelegung nennt Lesung, Zeile, Ausschnitt und Lesezustand jedes zugeordneten Betrags', async () => {
    const v = (await lesen()).vorbelegung!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([{
      einheit_id: DG, betrag_cent: 186_404, nutzung_von: null, nutzung_bis: null,
      quellen: QUELLEN, fundstelle: 'DG Heizung 1.864,04', lesezustand: 'klar',
    }]);
    // Die Fundstellen kommen mit der schon geholten Lesung, ohne sie ein zweites Mal zu holen.
    expect(fundstellenVorgabe.mitLesung).toEqual([true]);
  });

  it('eine Zeile unter der Schwelle ist schwach, und ohne Fundstellen gibt es keinen Lesezustand', async () => {
    fundstellenVorgabe.wert = { ok: true, beleg_id: MD, fundstellen: { 'einheitsbetrag.2': { ...STELLE, sicherheit: 0.5 } } };
    expect((await lesen()).vorbelegung!.entwurf.positionen[0].betraege_je_einheit[0].lesezustand).toBe('schwach');

    fundstellenVorgabe.wert = { ok: false, code: 'serverfehler', meldung: 'weg' };
    const ohne = (await lesen()).vorbelegung!.entwurf.positionen[0].betraege_je_einheit[0];
    expect(ohne.quellen).toEqual(QUELLEN);
    expect(ohne.lesezustand).toBeUndefined();
  });

  it('der Entwurf haelt die Quellen; das Lesen bildet Ausschnitt und Lesezustand neu, das Speichern fragt nicht danach', async () => {
    // Was die Vorbelegung dazugibt, darf zurueckkommen; gespeichert werden nur die Quellen.
    const gespeichert = await speichern(messdienst({ quellen: QUELLEN, fundstelle: 'egal', lesezustand: 'klar', bezeichnung: 'DG' }));
    expect(db.tabellen.beleg.find((b) => b.id === MD)!.entwurf).toMatchObject({
      positionen: [{ betraege_je_einheit: [{ einheit_id: DG, betrag_cent: 186_404, bezeichnung: 'DG', quellen: QUELLEN }] }],
    });
    expect(ersterBetrag(gespeichert)).toEqual({ einheit_id: DG, betrag_cent: 186_404, bezeichnung: 'DG', quellen: QUELLEN });
    expect(fundstellenVorgabe.mitLesung).toEqual([]);

    expect(ersterBetrag(await lesen())).toMatchObject({ quellen: QUELLEN, fundstelle: 'DG Heizung 1.864,04', lesezustand: 'klar' });
    expect(fundstellenVorgabe.mitLesung).toEqual([true]);
  });

  it('ein Speichern ohne Quellen loescht sie nicht, ein geaenderter Betrag hat keinen Lesezustand', async () => {
    await speichern(messdienst({ quellen: QUELLEN }));
    await speichern(messdienst({}));
    expect(ersterBetrag(await lesen())).toMatchObject({ quellen: QUELLEN, lesezustand: 'klar' });

    await speichern({
      ...messdienst({}),
      positionen: [{ ...messdienst({}).positionen[0], betraege_je_einheit: [{ einheit_id: DG, betrag_cent: 100_000 }] }],
    });
    const b = ersterBetrag(await lesen());
    expect(b.quellen).toEqual(QUELLEN);
    expect(b.lesezustand).toBeUndefined();
  });

  it('nach einer neuen Lesung zeigen die Quellen auf nichts mehr: kein Ausschnitt, kein Lesezustand', async () => {
    await speichern(messdienst({ quellen: QUELLEN }));
    db.tabellen.beleg_extraktion.unshift({ ...structuredClone(db.tabellen.beleg_extraktion[0]), id: 'e0000000-0000-4000-8000-000000000031', erstellt_am: '2026-10-17T10:01:00Z' });
    const b = ersterBetrag(await lesen());
    expect(b.quellen).toEqual(QUELLEN);
    expect(b).not.toHaveProperty('lesezustand');
    expect(b).not.toHaveProperty('fundstelle');
  });

  it('eine andere Einheit oder ein anderer Zeitraum uebernimmt die Quellen nicht', async () => {
    await speichern(messdienst({ quellen: QUELLEN }));
    const anders = await speichern(messdienst({ nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30' }));
    expect(ersterBetrag(anders).quellen).toBeUndefined();
  });

  it('weist Quellen ab, die keine Zeilen der Lesung sind oder eine doppelt nennen', async () => {
    expect((await PUT(...anfrage('PUT', MD, messdienst({ quellen: { lesung: LESUNG_ID, zeilen: ['position.1.betrag'] } })))).status).toBe(422);
    expect((await PUT(...anfrage('PUT', MD, messdienst({ quellen: { lesung: LESUNG_ID, zeilen: ['einheitsbetrag.2', 'einheitsbetrag.2'] } })))).status).toBe(422);
  });
});

describe('Was die Rechnungsmaske im Entwurf mitschickt', () => {
  /* Die Maske schickt an jeder Position `lohnkosten_cent` (ADR 0379), auch
     leer, und an einem Betrag je Einheit die Bezeichnung der Zeile
     (ADR 0340). Bis zum 2026-10-16 wies die Form beides als unbekannte Angabe
     ab, und das Speichern eines Entwurfs scheiterte an jeder Rechnung. */
  it('nimmt Lohnkosten und Bezeichnung an und behaelt sie', () => {
    const ergebnis = formeEntwurf({
      positionen: [
        { kostenart_code: 'gartenpflege', betrag_cent: 4_626, lohnkosten_cent: null },
        { kostenart_code: 'hauswart', betrag_cent: 10_000, lohnkosten_cent: 8_000 },
        {
          kostenart_code: 'heizung', betrag_cent: 500, umlageschluessel: 'externe_abrechnung',
          betraege_je_einheit: [{ einheit_id: EINHEIT, betrag_cent: 500, bezeichnung: 'Nutzer 04' }],
        },
      ],
    });
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.entwurf.positionen.map((p) => p.lohnkosten_cent)).toEqual([null, 8_000, undefined]);
    expect(ergebnis.entwurf.positionen[2].betraege_je_einheit).toEqual([{ einheit_id: EINHEIT, betrag_cent: 500, bezeichnung: 'Nutzer 04' }]);
  });

  it('prueft die Lohnkosten wie jeden Betrag in Cent', () => {
    expect(formeEntwurf({ positionen: [{ lohnkosten_cent: 1.5 }] }).ok).toBe(false);
  });

  it('lehnt eine Bezeichnung ab, die kein Text ist', () => {
    expect(formeEntwurf({ positionen: [{ betraege_je_einheit: [{ einheit_id: EINHEIT, betrag_cent: 1, bezeichnung: 4 }] }] }).ok).toBe(false);
  });
});
