// Die Antwort auf die Rueckfrage zur Umlagefaehigkeit. ADR 0317, Issue #790.
//
// Der Fall aus dem Testlauf vom 2026-10-06: eine Hausgeldabrechnung mit den
// Zeilen Hauswart und Abrechnungsdienst, beide im Katalog auf
// `klaerung_erforderlich`. Der Vermieter hat beide Rueckfragen beantwortet und
// bestaetigt. Danach stand die Rechnung fuer immer auf „2 offen“: die Antwort
// hatte keine Spalte, ging nicht mit, und kam beim Laden leer zurueck.
//
// Hier ohne Datenbank: die Regel (lib/klaerung.ts), die Maengel der
// Bestaetigung, die Umformung des Rueckwegs, der Entwurf, und die Grenze der
// Oberflaeche mit einem nachgestellten Server. Die Faelle gegen die Spalte und
// ihre Bedingungen stehen in tests/bestaetigen.test.ts und laufen in der CI.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  antwortAus, antwortZumSchluessel, hatRueckfrage, klaerungsmaengel, klaerungsmaengelMitKennung, schluesselZurAntwort,
} from '@/lib/klaerung';
import { maengel, type BestaetigungEingang } from '@/lib/server/bestaetigen';
import { formePositionen, type Kostenpositionszeile } from '@/lib/server/belege';
import { formeEntwurf } from '@/lib/belegentwurf';
import { httpClient } from '@/app/anbindung/http';
import { belegOffen, type Belegeingabe, type Kostenpositionseingabe } from '@/app/anbindung/typen';

const HAUSWART = 'Hauswart, Hausmeister';

describe('Welche Position eine Antwort braucht', () => {
  it('kennt die Kostenarten mit Rueckfrage aus dem Katalog', () => {
    expect(hatRueckfrage('hauswart')).toBe(true);
    expect(hatRueckfrage('abrechnungsdienst')).toBe(true);
    expect(hatRueckfrage('gebaeudereinigung')).toBe(false);
    expect(hatRueckfrage('gibt_es_nicht')).toBe(false);
  });

  it('verlangt bei Hauswart eine Antwort, und leer ist keine', () => {
    for (const leer of [undefined, null, '']) {
      const m = klaerungsmaengel({ kostenart_code: 'hauswart', umlageschluessel: 'wohnflaeche', klaerung_antwort: leer }, 'Position 1');
      expect(m).toHaveLength(1);
      /* Seit #1724 aus dem Katalog, mit den Worten der Frage (Regel 10). */
      expect(m[0]).toBe(`Beantworten Sie, ob „${HAUSWART}“ auf den Mieter umgelegt werden darf.`);
    }
  });

  it('nimmt beide Antworten an', () => {
    expect(klaerungsmaengel({ kostenart_code: 'hauswart', umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' }, 'P')).toEqual([]);
    expect(klaerungsmaengel({ kostenart_code: 'hauswart', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' }, 'P')).toEqual([]);
  });

  it('„umlagefaehig“ geht auch ohne Schluessel (ADR 0254), „nicht umlagefaehig“ ebenso', () => {
    expect(klaerungsmaengel({ kostenart_code: 'hauswart', umlageschluessel: null, klaerung_antwort: 'umlagefaehig' }, 'P')).toEqual([]);
    expect(klaerungsmaengel({ kostenart_code: 'hauswart', klaerung_antwort: 'nicht_umlagefaehig' }, 'P')).toEqual([]);
  });

  it('weist „nicht umlagefaehig“ neben einem verteilenden Schluessel ab', () => {
    const m = klaerungsmaengel({ kostenart_code: 'abrechnungsdienst', umlageschluessel: 'miteigentumsanteile', klaerung_antwort: 'nicht_umlagefaehig' }, 'Position 5');
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/^Position 5: die Antwort lautet „nicht umlagefähig“/);
  });

  it('weist „umlagefaehig“ neben dem Schluessel nicht_umlagefaehig ab (Durchsicht #790)', () => {
    const m = klaerungsmaengel({ kostenart_code: 'hauswart', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'umlagefaehig' }, 'Position 1');
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/^Position 1: die Antwort lautet „umlagefähig“/);
  });

  it('weist eine Antwort ab, wo es keine Rueckfrage gibt, und eine, die keine ist', () => {
    expect(klaerungsmaengel({ kostenart_code: 'gebaeudereinigung', klaerung_antwort: 'umlagefaehig' }, 'P')[0])
      .toContain('keine Rückfrage');
    expect(klaerungsmaengel({ kostenart_code: 'gebaeudereinigung', klaerung_antwort: '' }, 'P')).toEqual([]);
    expect(klaerungsmaengel({ kostenart_code: 'hauswart', klaerung_antwort: 'ja' }, 'P')[0])
      .toContain('keine Antwort auf die Rückfrage');
  });

  it('schweigt bei einer Kostenart, die der Katalog nicht kennt: das meldet die Datenbank', () => {
    expect(klaerungsmaengel({ kostenart_code: 'gibt_es_nicht', klaerung_antwort: 'ja' }, 'P')).toEqual([]);
  });

  it('liest die Antwort: leer ist null, Unbekanntes ist undefined', () => {
    expect(antwortAus('umlagefaehig')).toBe('umlagefaehig');
    expect(antwortAus('')).toBeNull();
    expect(antwortAus(null)).toBeNull();
    expect(antwortAus(undefined)).toBeNull();
    expect(antwortAus('vielleicht')).toBeUndefined();
    expect(antwortAus(1)).toBeUndefined();
  });
});

describe('Antwort und Schluessel', () => {
  it('„nicht umlagefaehig“ ist der Schluessel nicht_umlagefaehig, auch ohne mitgeschickten', () => {
    expect(schluesselZurAntwort(null, 'nicht_umlagefaehig')).toBe('nicht_umlagefaehig');
    expect(schluesselZurAntwort(null, 'umlagefaehig')).toBeNull();
    expect(schluesselZurAntwort('wohnflaeche', 'umlagefaehig')).toBe('wohnflaeche');
    expect(schluesselZurAntwort('wohnflaeche', null)).toBe('wohnflaeche');
  });

  it('ein spaeterer Schluessel ist bei einer Kostenart mit Rueckfrage die neue Antwort', () => {
    expect(antwortZumSchluessel('hauswart', 'wohnflaeche')).toBe('umlagefaehig');
    expect(antwortZumSchluessel('hauswart', 'nicht_umlagefaehig')).toBe('nicht_umlagefaehig');
    expect(antwortZumSchluessel('gebaeudereinigung', 'nicht_umlagefaehig')).toBeNull();
  });
});

/** Die Hausgeldabrechnung aus #790, nur die beiden Zeilen mit Rueckfrage. */
function hausgeld(hauswart: unknown, dienst: unknown): BestaetigungEingang {
  const zeile = (kostenart_code: string, betrag_cent: number, klaerung_antwort: unknown) => ({
    kostenart_code, betrag_cent,
    leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
    umlageschluessel: klaerung_antwort === 'nicht_umlagefaehig' ? 'nicht_umlagefaehig' as const : 'miteigentumsanteile' as const,
    klaerung_antwort: klaerung_antwort as never,
  });
  return {
    lieferant: 'Verwaltung der Gemeinschaft',
    rechnungsdatum: '2025-04-30',
    bruttobetrag_cent: 70_290,
    positionen: [zeile('hauswart', 50_077, hauswart), zeile('abrechnungsdienst', 20_213, dienst)],
  };
}

describe('Bestaetigen verlangt jede Antwort', () => {
  it('nennt je Zeile ohne Antwort einen Grund', () => {
    const m = maengel(hausgeld('', undefined));
    expect(m.filter((x) => x.startsWith('Beantworten Sie, ob'))).toEqual([
      `Beantworten Sie, ob „${HAUSWART}“ auf den Mieter umgelegt werden darf.`,
      'Beantworten Sie, ob „Abrechnungsdienst (unklar)“ auf den Mieter umgelegt werden darf.',
    ]);
  });

  it('nimmt den Fall aus #790 an: Hauswart ja, Abrechnungsdienst nein', () => {
    expect(maengel(hausgeld('umlagefaehig', 'nicht_umlagefaehig'))).toEqual([]);
  });

  it('nennt nur die Zeile, die fehlt', () => {
    const m = maengel(hausgeld('umlagefaehig', null));
    expect(m).toHaveLength(1);
    expect(m[0]).toContain('„Abrechnungsdienst (unklar)“');
  });
});

describe('Der Rueckweg bringt die Antwort mit', () => {
  const ART_HAUSWART = '33333333-3333-4333-8333-333333333333';
  const ART_REINIGUNG = '44444444-4444-4444-8444-444444444444';
  const zeile = (id: string, kostenart_id: string, klaerung_antwort?: string | null): Kostenpositionszeile => ({
    id, beleg_id: 'b1', kostenart_id, betrag_cent: 10_000,
    leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
    umlageschluessel: klaerung_antwort === 'nicht_umlagefaehig' ? 'nicht_umlagefaehig' : 'wohnflaeche',
    einheit_id: null,
    ...(klaerung_antwort === undefined ? {} : { klaerung_antwort }),
  });

  it('liest die Spalte und gibt leer als null heraus', () => {
    const jeBeleg = formePositionen(
      [
        zeile('p1', ART_HAUSWART, 'umlagefaehig'),
        zeile('p2', ART_HAUSWART, 'nicht_umlagefaehig'),
        zeile('p3', ART_REINIGUNG, null),
        zeile('p4', ART_REINIGUNG),
      ],
      [{ id: ART_HAUSWART, code: 'hauswart' }, { id: ART_REINIGUNG, code: 'gebaeudereinigung' }],
      [],
    );
    expect(jeBeleg.get('b1')!.map((p) => p.klaerung_antwort)).toEqual(['umlagefaehig', 'nicht_umlagefaehig', null, null]);
  });

  it('gibt einen Wert, den die Bedingung nicht kennt, als null heraus und nicht als Antwort', () => {
    const [p] = formePositionen([zeile('p1', ART_HAUSWART, 'vielleicht')], [{ id: ART_HAUSWART, code: 'hauswart' }], []).get('b1')!;
    expect(p.klaerung_antwort).toBeNull();
  });
});

describe('Der Entwurf traegt die Antwort', () => {
  const position = (klaerung_antwort?: unknown) => ({
    kostenart_code: 'hauswart', betrag_cent: 50_077,
    ...(klaerung_antwort === undefined ? {} : { klaerung_antwort }),
  });

  it('behaelt eine Antwort und nimmt leer als null', () => {
    const e = formeEntwurf({ positionen: [position('umlagefaehig'), position(''), position()] });
    expect(e.ok).toBe(true);
    if (!e.ok) return;
    expect(e.entwurf.positionen.map((p) => p.klaerung_antwort)).toEqual(['umlagefaehig', null, null]);
  });

  it('weist eine Antwort ab, die keine ist', () => {
    const e = formeEntwurf({ positionen: [position('vielleicht')] });
    expect(e.ok).toBe(false);
    if (e.ok) return;
    expect(e.maengel.join(' ')).toContain('klaerung_antwort');
  });
});

// --- Die Grenze der Oberflaeche ---------------------------------------------
//
// Der Weg aus #790 im Ganzen, mit einem nachgestellten Server: die Seite
// bestaetigt mit beiden Antworten, der Server legt ab, was er bekommt, und
// gibt es beim Laden in der Form des Vertrags zurueck. Danach darf
// `belegOffen` nichts mehr nennen.

function antwort(inhalt: unknown, status = 200): Response {
  return new Response(JSON.stringify(inhalt), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Die Oberflaeche schickt die Antwort und bekommt sie zurueck', () => {
  const position = (kostenart_code: string, betrag_cent: number, klaerung_antwort: Kostenpositionseingabe['klaerung_antwort']): Kostenpositionseingabe => ({
    kostenart_code, betrag_cent,
    leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
    umlageschluessel: 'miteigentumsanteile', einheit_id: null,
    klaerung_antwort, betraege_je_einheit: {},
  });
  const eingabe: Belegeingabe = {
    objekt_id: 'o1', lieferant: 'Verwaltung der Gemeinschaft', rechnungsnummer: null,
    rechnungsdatum: '2025-04-30', zahlungsdatum: null, bruttobetrag_cent: 70_290, notiz: null,
    vom_nutzer_geprueft: true,
    positionen: [position('hauswart', 50_077, 'umlagefaehig'), position('abrechnungsdienst', 20_213, 'nicht_umlagefaehig')],
  };

  /** Ein Server, der ablegt, was bestaetigt wird, und es beim Laden zurueckgibt. */
  function server(antwortAmRueckweg: (gesendet: unknown) => unknown) {
    let abgelegt: Array<Record<string, unknown>> = [];
    const abruf = vi.fn(async (adresse: string, init?: RequestInit) => {
      if (init?.method === 'POST' && adresse.includes('/bestaetigen')) {
        abgelegt = (JSON.parse(String(init.body)) as { positionen: Array<Record<string, unknown>> }).positionen;
        return antwort({ ok: true, beleg_id: 'b1', positionen: abgelegt.length, doppelverdacht: [], zeilenluecke: null });
      }
      return antwort({
        belege: [{
          id: 'b1', erstellt_am: '2026-10-06T10:00:00Z', objekt_id: 'o1', lieferant: 'Verwaltung der Gemeinschaft',
          rechnungsnummer: null, rechnungsdatum: '2025-04-30', zahlungsdatum: null, bruttobetrag_cent: 70_290,
          notiz: null, vom_nutzer_geprueft: true, original_dateiname: 'hausgeld.pdf', name: 'Hausgeld',
          positionen: abgelegt.map((p, i) => ({ ...(antwortAmRueckweg(p) as object), id: `p${i + 1}`, beleg_id: 'b1' })),
        }],
      });
    });
    vi.stubGlobal('fetch', abruf);
    return { abruf, gesendet: () => abgelegt };
  }

  it('schickt beide Antworten, und der bestaetigte Beleg ist danach nicht mehr offen', async () => {
    const s = server((p) => p);
    const { beleg } = await httpClient().belegSpeichern('b1', eingabe);

    expect(s.gesendet().map((p) => [p.kostenart_code, p.umlageschluessel, p.klaerung_antwort])).toEqual([
      ['hauswart', 'miteigentumsanteile', 'umlagefaehig'],
      ['abrechnungsdienst', 'nicht_umlagefaehig', 'nicht_umlagefaehig'],
    ]);
    expect(beleg.positionen.map((p) => p.klaerung_antwort)).toEqual(['umlagefaehig', 'nicht_umlagefaehig']);
    expect(belegOffen(beleg)).toEqual([]);
  });

  it('ohne Antwort am Rueckweg (vor Migration 0100 bestaetigt) bleibt die Rueckfrage offen', async () => {
    server((p) => ({ ...(p as object), klaerung_antwort: null }));
    const { beleg } = await httpClient().belegSpeichern('b1', eingabe);
    expect(belegOffen(beleg)).toEqual(['Position 1: Rückfrage beantworten', 'Position 2: Rückfrage beantworten']);
  });
});

describe('Die fehlende Antwort hat eine Kennung (Regel 10, #1724)', () => {
  it('traegt umlegen_unbeantwortet, die uebrigen Maengel bleiben frei', () => {
    const [offen] = klaerungsmaengelMitKennung({ kostenart_code: 'hauswart', umlageschluessel: 'wohnflaeche', klaerung_antwort: '' }, 'Position 1');
    expect(offen.kennung).toBe('umlegen_unbeantwortet');
    expect(offen.werte).toEqual({ kostenart: HAUSWART });
    const [falsch] = klaerungsmaengelMitKennung({ kostenart_code: 'hauswart', klaerung_antwort: 'ja' }, 'Position 1');
    expect(falsch.kennung).toBeNull();
  });
});
