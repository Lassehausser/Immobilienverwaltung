// Eine durchweg klar gelesene Rechnung ohne Karte uebernehmen. ADR 0315,
// Punkt 2.
//
// Ohne Datenbank, gegen einen Nachbau des Clients, der die Filter selbst
// anwendet und schreibt. Der Weg ist der ganze: Route ->
// lib/server/rechnung-ohne-karte.ts -> `liesBelegentwurf` (dieselbe
// Vorbelegung und dasselbe `unklar` wie die Rechnungsmaske) ->
// `bestaetigeBeleg` ohne Blick. Nur die Fundstellen sind vorgegeben, wie in
// tests/belegentwurf.test.ts: sie kommen sonst aus den Seiten der Lesung.
//
// Zugesagt wird:
//
// 1. Eine klare Rechnung wird uebernommen: Kostenzeilen entstehen, der Beleg
//    traegt den Vermerk und bleibt ungeprueft, der Feldabgleich sagt
//    `angesehen` falsch, das Protokoll auch. Eine zweite Anfrage schreibt
//    nichts.
// 2. Eine unklare wird abgelehnt, mit dem, was nicht klar ist, und nichts wird
//    geschrieben. Ebenso bei einem Doppel und einem gespeicherten Entwurf.
// 3. Bestaetigt der Vermieter sie danach selbst, ersetzen seine Zeilen die der
//    Uebernahme; nimmt er sie zurueck, ist sie wieder zu pruefen.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Belegentwurf, NichtKlarGelesen, RechnungUebernommen } from '@/lib/vertrag';

type Zeile = Record<string, unknown>;

const db = {
  tabellen: {} as Record<string, Zeile[]>,
  naechste: 1,
};

/** `spalte.op.wert` je Glied, durch Komma getrennt: eq, is, not.is, gte. */
function erfuellt(z: Zeile, ausdruck: string): boolean {
  return ausdruck.split(',').some((glied) => {
    const [spalte, ...rest] = glied.split('.');
    const op = rest[0] === 'not' ? `not.${rest[1]}` : rest[0];
    const wert = (rest[0] === 'not' ? rest.slice(2) : rest.slice(1)).join('.');
    const ist = z[spalte] ?? null;
    if (op === 'eq') return String(ist) === wert;
    if (op === 'is') return wert === 'null' ? ist === null : String(ist) === wert;
    if (op === 'not.is') return wert === 'null' ? ist !== null : String(ist) !== wert;
    if (op === 'gte') return ist !== null && String(ist) >= wert;
    throw new Error(`Nachbau: unbekannter Ausdruck ${glied}`);
  });
}

function from(tabelle: string) {
  const alle = (db.tabellen[tabelle] ??= []);
  let zeilen = [...alle];
  let schreiben: { art: 'update' | 'insert' | 'delete'; werte: unknown } | null = null;
  const ausfuehren = () => {
    if (!schreiben) return { data: zeilen, error: null };
    if (schreiben.art === 'update') {
      for (const z of zeilen) Object.assign(z, structuredClone(schreiben.werte));
      return { data: zeilen, error: null };
    }
    if (schreiben.art === 'delete') {
      for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
      return { data: zeilen, error: null };
    }
    const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte])
      .map((w) => ({ id: `neu-${db.naechste++}`, ...structuredClone(w as Zeile) }));
    alle.push(...neu);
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
    not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
    lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
    gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
    or: (ausdruck: string) => nimm((z) => erfuellt(z, ausdruck)),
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
// baut dieser Nachbau nicht (wie tests/belegentwurf.test.ts).
const fundstellenVorgabe = vi.hoisted(() => ({
  wert: undefined as undefined | { ok: true; beleg_id: string; fundstellen: Record<string, unknown> },
}));
vi.mock('@/lib/server/belegfundstellen', async (original) => {
  const echt = await original<typeof import('@/lib/server/belegfundstellen')>();
  return {
    belegfundstellen: async (...args: Parameters<typeof echt.belegfundstellen>) =>
      fundstellenVorgabe.wert ?? echt.belegfundstellen(...args),
  };
});

// Ob die Station fertig ist, sagt sonst der Lesestand aus Ablage und
// Lesungen; hier gibt der Fall es vor (ADR 0315, Folgen vom 2026-10-07).
const station = vi.hoisted(() => ({ stand: { offen: false, nichtFertig: false } as { offen: boolean; nichtFertig: boolean } | null }));
vi.mock('@/lib/server/station', () => ({ stationsstand: async () => station.stand }));

import { POST } from '@/app/api/belege/[id]/rechnung-uebernahme/route';
import { bestaetigeBeleg, nimmBestaetigungZurueck } from '@/lib/server/bestaetigen';
import { eingangAusVorbelegung, rechnungenNachDemLesen } from '@/lib/server/rechnung-ohne-karte';
import { fehlendeSeiteZu } from '@/lib/server/fehlende-seiten';
import type { Angemeldet } from '@/lib/server/supabase';
import { rpcUeber } from './schritte-nachbau';

const NUTZER = 'a0000000-0000-4000-8000-000000000001';
const OBJEKT = 'b0000000-0000-4000-8000-000000000001';
const RECHNUNG = 'd0000000-0000-4000-8000-000000000001';
const ANDERE = 'd0000000-0000-4000-8000-000000000002';
const DRITTE = 'd0000000-0000-4000-8000-000000000003';

function beleg(id: string, teil: Zeile = {}): Zeile {
  return {
    id, benutzer_id: NUTZER, objekt_id: OBJEKT, dokumentart: 'rechnung', geltende_art: 'rechnung',
    bestaetigte_art: null, erklaerte_art: 'rechnung', original_dateiname: 'rechnung.pdf',
    lieferant: 'Entsorgung Muster', rechnungsnummer: 'R-17', rechnungsdatum: '2026-03-15',
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 8_961, nettobetrag_cent: null,
    vom_nutzer_geprueft: false, notiz: null, erstellt_am: '2026-10-02T10:00:00Z', teil_von: null,
    seite: 1, seitenzahl: 1, datei_pfad: `${NUTZER}/${OBJEKT}/${id}.pdf`, datei_sha256: null,
    automatisch_uebernommen_am: null, entwurf: null, entwurf_geaendert_am: null, ...teil,
  };
}

const LESUNG = {
  id: 'e0000000-0000-4000-8000-000000000001', beleg_id: RECHNUNG, erstellt_am: '2026-10-02T10:01:00Z',
  herkunft: 'modell', fehler: null,
  verankerung: {}, gelesen: null, rohantwort: null,
  vorschlag: {
    form: 'rechnung', istRechnung: true, dokumentart: 'rechnung',
    lieferant: 'Entsorgung Muster', rechnungsnummer: 'R-17', rechnungsdatum: '2026-03-15',
    bruttobetragCent: 8_961, nettobetragCent: null,
    positionen: [
      { bezeichnung: 'Müllabfuhr', betragCent: 7_468, von: '2025-01-01', bis: '2025-12-31', fundstelle: null },
      { bezeichnung: 'Niederschlagswasser', betragCent: 1_493, von: '2025-01-01', bis: '2025-12-31', fundstelle: null },
    ],
  },
};

// Der Kasten nicht am Bildrand: dort ist ein Lieferant, der nur einmal dasteht, nie klar (ADR 0492, Punkt 2).
const KLAR = { seite: 1, beleg_id: RECHNUNG, kasten: { links: 10, oben: 10, breite: 30, hoehe: 2 }, sicherheit: 0.97, woerter: 2, text: '', art: 'text' };
const ALLE = Object.fromEntries([
  'lieferant', 'rechnungsdatum', 'bruttobetrag',
  'position.1.betrag', 'position.1.zeitraum', 'position.2.betrag', 'position.2.zeitraum',
].map((k) => [k, KLAR]));

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://dienst.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  fundstellenVorgabe.wert = { ok: true, beleg_id: RECHNUNG, fundstellen: ALLE };
  station.stand = { offen: false, nichtFertig: false };
  db.naechste = 1;
  db.tabellen = {
    beleg: [beleg(RECHNUNG)],
    beleg_extraktion: [structuredClone(LESUNG)],
    kostenposition: [],
    kostenposition_einheit: [],
    kostenart: ['muellbeseitigung', 'niederschlagswasser'].map((code) => ({ id: `ka-${code}`, code, benutzer_id: null })),
    objekt: [{ id: OBJEKT, strasse: 'Teststrasse', hausnummer: '1', plz: '12345', anschrift_nr: null }],
    einheit: [],
    feldabgleich: [],
    protokoll: [],
  };
});

function anfrage(id: string): [Request, { params: Promise<{ id: string }> }] {
  return [
    new Request(`http://pruefung.invalid/api/belege/${id}/rechnung-uebernahme`, {
      method: 'POST', headers: { authorization: 'Bearer t' },
    }),
    { params: Promise.resolve({ id }) },
  ];
}

// Seit ADR 0397 schreibt die Ruecknahme in einem Zug ueber `rpc`.
const angemeldet = () => ({ client: { from, rpc: rpcUeber({ from }) }, benutzerId: NUTZER, email: '', token: 't' } as unknown as Angemeldet);
const derBeleg = () => db.tabellen.beleg.find((b) => b.id === RECHNUNG)!;
const zeilen = () => db.tabellen.kostenposition.filter((k) => k.beleg_id === RECHNUNG);

describe('Eine durchweg klare Rechnung wird ohne Klick uebernommen', () => {
  it('Kostenzeilen entstehen, der Beleg bleibt ungeprueft und traegt den Vermerk', async () => {
    const antwort = await POST(...anfrage(RECHNUNG));
    expect(antwort.status).toBe(200);
    const r = await antwort.json() as RechnungUebernommen;
    expect(r).toEqual({ ok: true, beleg_id: RECHNUNG, positionen: 2, schon_uebernommen: false });

    expect(derBeleg().vom_nutzer_geprueft).toBe(false);
    expect(derBeleg().automatisch_uebernommen_am).toEqual(expect.any(String));
    expect(zeilen().map((k) => [k.kostenart_id, k.betrag_cent, k.leistungszeitraum_von, k.leistungszeitraum_bis])).toEqual([
      ['ka-muellbeseitigung', 7_468, '2025-01-01', '2025-12-31'],
      ['ka-niederschlagswasser', 1_493, '2025-01-01', '2025-12-31'],
    ]);
  });

  it('der Feldabgleich und das Protokoll sagen: kein Mensch hat es gesehen', async () => {
    await POST(...anfrage(RECHNUNG));
    expect(db.tabellen.feldabgleich.length).toBeGreaterThan(0);
    expect(db.tabellen.feldabgleich.every((z) => z.angesehen === false)).toBe(true);
    expect(db.tabellen.protokoll).toEqual([expect.objectContaining({
      handlung: 'beleg.uebernommen', gegenstand_id: RECHNUNG,
      einzelheiten: { positionen: 2, angesehen: false },
    })]);
  });

  it('hat das Objekt genau eine Wohnung, traegt sie jede Zeile direkt (ADR 0478, #1608)', async () => {
    db.tabellen.einheit = [{ id: 'f0000000-0000-4000-8000-000000000001', objekt_id: OBJEKT, bezeichnung: 'Wohnung', benutzer_id: NUTZER }];
    expect((await POST(...anfrage(RECHNUNG))).status).toBe(200);
    expect(zeilen().map((z) => [z.umlageschluessel, z.einheit_id])).toEqual([
      ['direktzuordnung', 'f0000000-0000-4000-8000-000000000001'],
      ['direktzuordnung', 'f0000000-0000-4000-8000-000000000001'],
    ]);
  });

  it('bei zwei Wohnungen bleibt der Schluessel offen', async () => {
    db.tabellen.einheit = ['1', '2'].map((n) => ({ id: `f0000000-0000-4000-8000-00000000000${n}`, objekt_id: OBJEKT, bezeichnung: n, benutzer_id: NUTZER }));
    expect((await POST(...anfrage(RECHNUNG))).status).toBe(200);
    expect(zeilen().map((z) => z.umlageschluessel ?? null)).toEqual([null, null]);
  });

  it('eine zweite Anfrage schreibt nichts und sagt "schon uebernommen"', async () => {
    await POST(...anfrage(RECHNUNG));
    const vorher = structuredClone(db.tabellen);
    const r = await (await POST(...anfrage(RECHNUNG))).json() as RechnungUebernommen;
    expect(r).toEqual({ ok: true, beleg_id: RECHNUNG, positionen: 2, schon_uebernommen: true });
    expect(db.tabellen.kostenposition).toEqual(vorher.kostenposition);
    expect(db.tabellen.protokoll).toHaveLength(1);
  });
});

describe('Was nicht durchweg klar ist, wird abgelehnt', () => {
  const abgelehnt = async (id = RECHNUNG) => {
    const antwort = await POST(...anfrage(id));
    expect(antwort.status).toBe(409);
    return await antwort.json() as NichtKlarGelesen;
  };
  const nichtsGeschrieben = () => {
    expect(db.tabellen.kostenposition).toEqual([]);
    expect(derBeleg().automatisch_uebernommen_am).toBeNull();
    // Die Absage selbst vermerkt `antwortFehler` (ADR 0265), eine Uebernahme nicht.
    expect(db.tabellen.protokoll.map((z) => z.handlung)).not.toContain('beleg.uebernommen');
  };

  it('ohne klare Fundstelle fuer den Zeitraum: nennt die Angaben, schreibt nichts', async () => {
    fundstellenVorgabe.wert = {
      ok: true, beleg_id: RECHNUNG,
      fundstellen: Object.fromEntries(Object.entries(ALLE).filter(([k]) => k !== 'position.2.zeitraum')),
    };
    const r = await abgelehnt();
    expect(r.code).toBe('nicht_klar_gelesen');
    expect(r.unklar).toEqual(['position.2.zeitraum']);
    nichtsGeschrieben();
  });

  it('unter der Schwelle: eine Fundstelle mit 0,89 ist nicht klar', async () => {
    fundstellenVorgabe.wert = { ok: true, beleg_id: RECHNUNG, fundstellen: { ...ALLE, bruttobetrag: { ...KLAR, sicherheit: 0.89 } } };
    expect((await abgelehnt()).unklar).toContain('bruttobetrag');
    nichtsGeschrieben();
  });

  it('nicht, wenn eine Seite fehlt, gleich in welcher Station (ADR 0478, #1608)', async () => {
    // Ein Bescheid „Seite 1 von 8“, von dem nur das erste Blatt da ist.
    db.tabellen.beleg_extraktion[0].rohantwort = { pages: [{ markdown: 'Grundsteuerbescheid\n\nSeite 1 von 8' }] };
    derBeleg().erklaerte_art = 'stammdaten';
    expect((await abgelehnt()).unklar).toEqual(['seiten_fehlen']);
    nichtsGeschrieben();
  });

  it('eine weggeklickte Luecke haelt nicht auf: der Vermieter hat sie gesehen', async () => {
    db.tabellen.beleg_extraktion[0].rohantwort = { pages: [{ markdown: 'Grundsteuerbescheid\n\nSeite 1 von 8' }] };
    derBeleg().hinweis_antworten = { 'seiten|fehlen:2,3,4,5,6,7,8': { antwort: 'weggeklickt', am: '2026-11-09T10:00:00Z' } };
    const antwort = await POST(...anfrage(RECHNUNG));
    expect(antwort.status).toBe(200);
  });

  describe('ausser bei einem Bescheid, dem nur die letzten Seiten fehlen (ADR 0513, #1746)', () => {
    // Die Lesung des Musters: zwei Zeilen, 74,68 + 14,93 = 89,61 Euro, der Betrag.
    const bescheid = (text: string) => {
      db.tabellen.beleg_extraktion[0].rohantwort = { pages: [{ markdown: text }] };
      Object.assign(derBeleg(), { dokumentart: 'gebuehrenbescheid', geltende_art: 'gebuehrenbescheid', erklaerte_art: 'stammdaten' });
    };

    it('haelt nicht an und sagt am Dokument leise, dass die Seite nicht noetig ist', async () => {
      bescheid('Abgabenbescheid 2025\n\nSeite 1 von 2');
      expect(await fehlendeSeiteZu(angemeldet(), RECHNUNG)).toEqual({
        ok: true, kopf_id: RECHNUNG, hinweis: null,
        entbehrlich: { seiten: [2], text: 'Seite 2 fehlt, für die Abrechnung ist sie nicht nötig.' },
      });
      const antwort = await POST(...anfrage(RECHNUNG));
      expect(antwort.status).toBe(200);
      expect(zeilen().map((k) => k.betrag_cent)).toEqual([7_468, 1_493]);
    });

    it('haelt an, wenn eine Seite auf weitere Betraege zeigt', async () => {
      bescheid('Abgabenbescheid 2025\n\nÜbertrag 89,61\n\nSeite 1 von 2');
      expect((await fehlendeSeiteZu(angemeldet(), RECHNUNG))).toMatchObject({ hinweis: { schluessel: 'seiten|fehlen:2' } });
      expect((await abgelehnt()).unklar).toEqual(['seiten_fehlen']);
      nichtsGeschrieben();
    });

    it('haelt an, wenn eine Seite vor der vorhandenen fehlt', async () => {
      bescheid('Abgabenbescheid 2025\n\nSeite 2 von 3');
      expect((await abgelehnt()).unklar).toEqual(['seiten_fehlen']);
      nichtsGeschrieben();
    });

    it('haelt an, wenn die Zeilen den Betrag nicht ergeben', async () => {
      bescheid('Abgabenbescheid 2025\n\nSeite 1 von 2');
      (db.tabellen.beleg_extraktion[0].vorschlag as { positionen: { betragCent: number }[] }).positionen[1].betragCent = 1_400;
      expect((await abgelehnt()).unklar).toEqual(['seiten_fehlen']);
      nichtsGeschrieben();
    });

    it('haelt an, wenn der Betrag nicht klar gelesen ist', async () => {
      bescheid('Abgabenbescheid 2025\n\nSeite 1 von 2');
      fundstellenVorgabe.wert = { ok: true, beleg_id: RECHNUNG, fundstellen: { ...ALLE, bruttobetrag: { ...KLAR, sicherheit: 0.5 } } };
      expect((await abgelehnt()).unklar).toEqual(['seiten_fehlen']);
      nichtsGeschrieben();
    });
  });

  it('ohne Objekt nicht', async () => {
    derBeleg().objekt_id = null;
    expect((await abgelehnt()).unklar).toEqual(['objekt']);
    expect(db.tabellen.kostenposition).toEqual([]);
  });

  it('nicht bei einem Doppelverdacht im selben Objekt', async () => {
    db.tabellen.beleg.push(beleg(ANDERE));
    expect((await abgelehnt()).unklar).toEqual(['doppelverdacht']);
    nichtsGeschrieben();
  });

  it('nicht, wenn ein Entwurf gespeichert ist', async () => {
    Object.assign(derBeleg(), {
      entwurf: eingangAusVorbelegungsform(), entwurf_geaendert_am: '2026-10-07T09:00:00Z',
    });
    expect((await abgelehnt()).unklar).toEqual(['entwurf_gespeichert']);
    nichtsGeschrieben();
  });

  it('nicht ohne Lesung', async () => {
    db.tabellen.beleg_extraktion = [];
    expect((await abgelehnt()).unklar).toEqual(['keine_vorbelegung']);
    nichtsGeschrieben();
  });

  it('eine schon gepruefte Rechnung wird nicht noch einmal uebernommen', async () => {
    derBeleg().vom_nutzer_geprueft = true;
    const antwort = await POST(...anfrage(RECHNUNG));
    expect(antwort.status).toBe(409);
    expect((await antwort.json() as { code: string }).code).toBe('bereits_bestaetigt');
  });
});

/** Ein gespeicherter Entwurf in der Form, die `formeEntwurf` annimmt. */
function eingangAusVorbelegungsform(): Belegentwurf {
  return {
    notiz: null,
    objekt_id: OBJEKT, lieferant: 'Entsorgung Muster', rechnungsnummer: 'R-17', rechnungsdatum: '2026-03-15',
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 8_961, nettobetrag_cent: null,
    positionen: [{
      kostenart_code: 'muellbeseitigung', betrag_cent: 8_961, leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31', umlageschluessel: null, einheit_id: null, betraege_je_einheit: [],
    }],
  };
}

describe('Danach entscheidet der Vermieter', () => {
  it('bestaetigt er sie mit einer Berichtigung, ersetzen seine Zeilen die der Uebernahme', async () => {
    await POST(...anfrage(RECHNUNG));
    const alte = zeilen().map((k) => k.id);
    const r = await bestaetigeBeleg(angemeldet(), RECHNUNG, {
      lieferant: 'Entsorgung Muster', rechnungsnummer: 'R-17', rechnungsdatum: '2026-03-15',
      bruttobetrag_cent: 8_961,
      positionen: [{
        kostenart_code: 'muellbeseitigung', betrag_cent: 8_961,
        leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
      }],
    }, 2026);
    expect(r.ok).toBe(true);
    expect(derBeleg().vom_nutzer_geprueft).toBe(true);
    expect(zeilen().map((k) => [k.kostenart_id, k.betrag_cent])).toEqual([['ka-muellbeseitigung', 8_961]]);
    expect(zeilen().some((k) => alte.includes(k.id))).toBe(false);
    // Der zweite Abgleich ist der eines Menschen.
    expect(db.tabellen.feldabgleich.some((z) => z.angesehen === true)).toBe(true);
  });

  it('nimmt er sie zurueck, fallen ihre Zeilen und der Vermerk, und sie ist wieder zu pruefen', async () => {
    await POST(...anfrage(RECHNUNG));
    const r = await nimmBestaetigungZurueck(angemeldet(), RECHNUNG);
    expect(r).toMatchObject({ ok: true, positionen: 2 });
    expect(zeilen()).toEqual([]);
    expect(derBeleg()).toMatchObject({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null });
  });
});

describe('Die Vorbelegung in der Form einer Bestaetigung, rein', () => {
  it('ergaenzt nichts, was fehlt', () => {
    const e = eingangAusVorbelegungsform();
    expect(eingangAusVorbelegung(e)).toMatchObject({ bruttobetrag_cent: 8_961, positionen: [{ kostenart_code: 'muellbeseitigung' }] });
    expect(eingangAusVorbelegung({ ...e, bruttobetrag_cent: null })).toBeNull();
    expect(eingangAusVorbelegung({ ...e, positionen: [{ ...e.positionen[0], leistungszeitraum_bis: null }] })).toBeNull();
  });
});

// ADR 0315, Folgen vom 2026-10-07. Lasse: "Ja, sollte direkt nach dem Lesen
// uebernommen werden." Dieselbe Pruefung wie auf Anfrage; was sie ablehnt,
// bleibt still zu pruefen, und das Lesen kippt nie.
describe('Direkt nach dem Lesen', () => {
  // Ohne Station und schon zusammengefuegt: der Zustand, in dem eine Rechnung
  // ohne Station seit ADR 0362 ueberhaupt erst ohne Karte uebernommen wird.
  const ohneStation = () => { Object.assign(derBeleg(), { erklaerte_art: null, anschluss_grund: 'zusammengefuegt' }); };
  const nichtsUebernommen = () => {
    expect(db.tabellen.kostenposition).toEqual([]);
    expect(derBeleg().automatisch_uebernommen_am).toBeNull();
    expect(db.tabellen.protokoll.map((z) => z.handlung)).not.toContain('beleg.uebernommen');
  };

  it('uebernimmt eine klare Rechnung ohne Station, ungeprueft, mit Vermerk im Protokoll', async () => {
    ohneStation();
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([RECHNUNG]);
    expect(derBeleg()).toMatchObject({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: expect.any(String) });
    expect(zeilen()).toHaveLength(2);
    expect(db.tabellen.protokoll).toEqual([expect.objectContaining({
      handlung: 'beleg.uebernommen', gegenstand_id: RECHNUNG,
      einzelheiten: { positionen: 2, angesehen: false, nach_dem_lesen: true },
    })]);
    // Ein zweites Lesen uebernimmt nicht noch einmal.
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    expect(zeilen()).toHaveLength(2);
  });

  it('ohne Station nicht, solange der Stapel nicht zusammengefuegt ist (ADR 0362, Punkt 6)', async () => {
    ohneStation();
    derBeleg().anschluss_grund = null;
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('nicht bei einer unklaren Angabe', async () => {
    ohneStation();
    fundstellenVorgabe.wert = { ok: true, beleg_id: RECHNUNG, fundstellen: { ...ALLE, lieferant: { ...KLAR, sicherheit: 0.5 } } };
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('nicht bei einem Doppelverdacht', async () => {
    ohneStation();
    db.tabellen.beleg.push(beleg(ANDERE, { erklaerte_art: null }));
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('nicht, wenn dieselbe Datei schon als anderes Dokument liegt', async () => {
    ohneStation();
    derBeleg().datei_sha256 = 'abc';
    db.tabellen.beleg.push(beleg(ANDERE, {
      erklaerte_art: null, datei_sha256: 'abc', lieferant: 'Anderer', rechnungsnummer: 'X-9', bruttobetrag_cent: 1,
      // Frueher hochgeladen: nur dann ist diese die zweite Datei.
      erstellt_am: '2026-10-01T10:00:00Z',
    }));
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('das erste Exemplar derselben Datei schon, das spaetere nicht (ADR 0365, Punkt 4)', async () => {
    ohneStation();
    derBeleg().datei_sha256 = 'abc';
    // Spaeter hochgeladen und mit denselben Angaben: dieselbe Rechnung. Ihr
    // Doppelverdacht ist schon der Hinweis auf dieselbe Datei und sperrt das
    // erste Exemplar nicht.
    db.tabellen.beleg.push(beleg(ANDERE, {
      erklaerte_art: null, datei_sha256: 'abc', erstellt_am: '2026-10-03T10:00:00Z',
    }));
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([RECHNUNG]);
    expect(derBeleg()).toMatchObject({ automatisch_uebernommen_am: expect.any(String) });
  });

  it('bei drei Exemplaren derselben Datei nur das erste', async () => {
    ohneStation();
    derBeleg().datei_sha256 = 'abc';
    db.tabellen.beleg.push(
      beleg(ANDERE, { erklaerte_art: null, datei_sha256: 'abc', erstellt_am: '2026-10-01T10:00:00Z' }),
      beleg(DRITTE, { erklaerte_art: null, datei_sha256: 'abc', erstellt_am: '2026-10-03T10:00:00Z' }),
    );
    // RECHNUNG ist hier das mittlere Exemplar.
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('das erste Exemplar derselben Datei nicht, wenn eine andere Datei mit derselben Nummer daneben liegt', async () => {
    ohneStation();
    derBeleg().datei_sha256 = 'abc';
    db.tabellen.beleg.push(
      beleg(ANDERE, { erklaerte_art: null, datei_sha256: 'abc', erstellt_am: '2026-10-03T10:00:00Z' }),
      // Ein Scan derselben Rechnung: andere Datei, gleiche Nummer. Das ist ein
      // vermutetes Duplikat und sperrt (ADR 0365, Punkt 4).
      beleg(DRITTE, { erklaerte_art: null, datei_sha256: 'def', erstellt_am: '2026-10-04T10:00:00Z' }),
    );
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('das erste Exemplar derselben Datei nicht, wenn das spaetere schon bestaetigt ist', async () => {
    ohneStation();
    derBeleg().datei_sha256 = 'abc';
    db.tabellen.beleg.push(beleg(ANDERE, {
      erklaerte_art: null, datei_sha256: 'abc', erstellt_am: '2026-10-03T10:00:00Z', vom_nutzer_geprueft: true,
    }));
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('nicht, wenn ein Entwurf gespeichert ist', async () => {
    ohneStation();
    Object.assign(derBeleg(), { entwurf: eingangAusVorbelegungsform(), entwurf_geaendert_am: '2026-10-07T09:00:00Z' });
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('in einer Station nicht, solange sie nicht fertig ist', async () => {
    station.stand = { offen: true, nichtFertig: true };
    expect(await rechnungenNachDemLesen(angemeldet(), RECHNUNG)).toEqual([]);
    nichtsUebernommen();
  });

  it('ist die Station fertig, jede klare Rechnung der Station, nicht nur das zuletzt gelesene Blatt', async () => {
    const STADTWERKE = 'd0000000-0000-4000-8000-000000000003';
    db.tabellen.beleg.push(beleg(STADTWERKE, {
      lieferant: 'Stadtwerke Muster', rechnungsnummer: 'S-1', rechnungsdatum: '2026-02-01',
    }));
    db.tabellen.beleg_extraktion.push({ ...structuredClone(LESUNG), id: 'e2', beleg_id: STADTWERKE });
    // Ein Mietvertrag derselben Station wird nicht angefasst.
    db.tabellen.beleg.push(beleg('vertrag', { geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', bruttobetrag_cent: null }));
    const uebernommen = await rechnungenNachDemLesen(angemeldet(), RECHNUNG);
    expect(new Set(uebernommen)).toEqual(new Set([RECHNUNG, STADTWERKE]));
    expect(db.tabellen.beleg.find((b) => b.id === 'vertrag')).toMatchObject({ automatisch_uebernommen_am: null });
  });

  it('wirft nie: scheitert die Datenbank, bleibt alles, wie es ist, und das Lesen gilt', async () => {
    const kaputt = { client: { from: () => { throw new Error('Nachbau: weg'); } }, benutzerId: NUTZER } as unknown as Angemeldet;
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(rechnungenNachDemLesen(kaputt, RECHNUNG)).resolves.toEqual([]);
    fehler.mockRestore();
    nichtsUebernommen();
  });
});
