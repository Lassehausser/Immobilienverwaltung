// Eine Rechnung ohne Datei, ohne Datenbank. ADR 0383, Issue #1153.
//
// Was vor dem Anlegen feststehen muss, damit eine unvollstaendige Eingabe
// keine Zeile hinterlaesst; wie die Zeile aussieht, bevor die Angaben
// dazukommen; was mit einer Kennung geschieht, unter der schon etwas steht;
// und wie die Liste und der Stapel eine Rechnung ohne Datei sehen. Die Wege
// gegen einen Nachbau des Clients stehen in
// tests/rechnung-ohne-datei-ablauf.test.ts, die gegen die Datenbank in
// tests/rechnung-ohne-datei-datenbank.test.ts (nur CI).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pruefeOhneDatei, wasMitVorhandenem, zeileOhneDatei } from '@/lib/server/rechnung-ohne-datei';
import { status } from '@/lib/server/belege';
import { stapelOhneStation, type Stapelzeile } from '@/lib/beleg/stapel';
import { MELDUNGEN, type Mangel } from '@/lib/meldungen';
import { ZUGANG } from '@/lib/vertrag';
import type { BestaetigungEingang, Fehler, MaengelGefunden } from '@/lib/vertrag';

const OBJEKT = 'b0000000-0000-4000-8000-000000000001';
const BELEG = 'c0000000-0000-4000-8000-000000000001';

function gut(): BestaetigungEingang & { beleg_id?: string } {
  return {
    beleg_id: BELEG,
    objekt_id: OBJEKT,
    lieferant: 'Musterdienst GmbH',
    rechnungsnummer: 'R-2025-0815',
    rechnungsdatum: '2025-03-14',
    bruttobetrag_cent: 11_900,
    positionen: [{
      kostenart_code: 'gebaeudereinigung',
      betrag_cent: 11_900,
      leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: 'wohnflaeche',
    }],
  };
}

/** Die Maengel einer Absage, oder ein Fehler im Test, wenn es keine Mangelliste ist. */
function maengelAus(p: ReturnType<typeof pruefeOhneDatei>): Mangel[] {
  if (p.ok) throw new Error('erwartet war eine Absage');
  const m = (p as MaengelGefunden).maengel_mit_kennung;
  if (!m) throw new Error(`erwartet war eine Mangelliste, kam ${(p as Fehler).code}`);
  return m;
}

describe('Die Kennung des neuen Belegs', () => {
  it('ist Pflicht und kommt allein, vor allen Maengeln der Rechnung', () => {
    const e = gut();
    delete e.beleg_id;
    const p = pruefeOhneDatei({ ...e, lieferant: '' });
    expect(p.ok).toBe(false);
    if (p.ok) return;
    expect(p).toMatchObject({ code: 'rumpf_ungueltig', kennung: 'angabe_fehlt', werte: { angabe: 'beleg_id' }, feld: 'beleg_id' });
    expect((p as MaengelGefunden).maengel).toBeUndefined();
  });

  it('muss eine uuid sein', () => {
    for (const beleg_id of ['neu', 42, '', 'c0000000-0000-4000-8000-00000000000']) {
      const p = pruefeOhneDatei({ ...gut(), beleg_id });
      expect(!p.ok && p.code).toBe('rumpf_ungueltig');
    }
  });

  it('wird klein geschrieben, damit dieselbe Kennung dieselbe Zeile trifft', () => {
    const p = pruefeOhneDatei({ ...gut(), beleg_id: BELEG.toUpperCase() });
    expect(p.ok && p.belegId).toBe(BELEG);
  });

  it('geht nicht in die Bestaetigung weiter', () => {
    const p = pruefeOhneDatei(gut());
    expect(p.ok && 'beleg_id' in p.eingang).toBe(false);
  });
});

describe('Was vor dem Anlegen geprueft wird', () => {
  it('laesst eine vollstaendige Rechnung durch, mit Objekt und Kennung', () => {
    const p = pruefeOhneDatei(gut());
    expect(p.ok).toBe(true);
    if (p.ok) expect([p.objektId, p.belegId]).toEqual([OBJEKT, BELEG]);
  });

  it('verlangt das Objekt, am Feld objekt_id', () => {
    const e = gut();
    delete e.objekt_id;
    const p = pruefeOhneDatei(e);
    expect(!p.ok && p.kennung).toBe('angaben_unvollstaendig');
    expect(maengelAus(p)).toEqual([
      { kennung: 'angabe_fehlt', werte: { angabe: 'objekt_id' }, feld: 'objekt_id', satz: 'Das Objekt fehlt.' },
    ]);
  });

  it('nimmt ein leeres Objekt wie ein fehlendes', () => {
    expect(maengelAus(pruefeOhneDatei({ ...gut(), objekt_id: '  ' })).map((m) => m.feld)).toEqual(['objekt_id']);
  });

  it('nennt alle Maengel auf einmal, mit denselben Saetzen wie beim Bestaetigen', () => {
    const p = pruefeOhneDatei({ beleg_id: BELEG, objekt_id: OBJEKT, positionen: [] });
    expect(maengelAus(p).map((m) => m.feld)).toEqual(['bruttobetrag_cent', 'lieferant', 'rechnungsdatum', 'positionen']);
    expect((p as MaengelGefunden).maengel).toContain('Die Rechnung hat keine Position.');
  });

  it('nimmt einen Rumpf, der kein Objekt ist, als Rumpf ohne Kennung', () => {
    for (const rumpf of [null, 'Rechnung', 42, []]) {
      const p = pruefeOhneDatei(rumpf);
      expect(!p.ok && p.code).toBe('rumpf_ungueltig');
    }
  });

  it('haelt die Summenprobe: Positionen ueber dem Rechnungsbetrag', () => {
    const e = gut();
    e.positionen[0].betrag_cent = 12_000;
    expect(maengelAus(pruefeOhneDatei(e)).map((m) => m.kennung)).toContain('positionen_ueber_rechnungsbetrag');
  });

  it('nimmt Geld nur in ganzen Cent', () => {
    expect(maengelAus(pruefeOhneDatei({ ...gut(), bruttobetrag_cent: 119.5 })).some((m) => m.feld === 'bruttobetrag_cent')).toBe(true);
  });

  it('fuehrt eine Rechnung ueber 0,00 Euro als Unterlage ohne Positionen (ADR 0260)', () => {
    expect(pruefeOhneDatei({ ...gut(), bruttobetrag_cent: 0, positionen: [] }).ok).toBe(true);
    expect(maengelAus(pruefeOhneDatei({ ...gut(), bruttobetrag_cent: 0 })).map((m) => m.feld)).toEqual(['positionen']);
  });
});

describe('Was unter einer Kennung schon steht (Befund 1)', () => {
  const ohne = { datei_pfad: null, vom_nutzer_geprueft: false, entwurf_geaendert_am: null };

  it('eine uebernommene Rechnung ohne Datei: die Anfrage ist eine Wiederholung', () => {
    expect(wasMitVorhandenem({ ...ohne, vom_nutzer_geprueft: true })).toBe('erfasst');
  });

  it('ein Dokument mit Datei: die Kennung ist vergeben, auch wenn es bestaetigt ist', () => {
    expect(wasMitVorhandenem({ ...ohne, datei_pfad: 'u/o/x.pdf' })).toBe('vergeben');
    expect(wasMitVorhandenem({ ...ohne, datei_pfad: 'u/o/x.pdf', vom_nutzer_geprueft: true })).toBe('vergeben');
  });

  it('zurueckgenommen mit Entwurf: nicht hier, sondern ueber die eigene Kennung speichern', () => {
    expect(wasMitVorhandenem({ ...ohne, entwurf_geaendert_am: '2026-10-16T10:00:00Z' })).toBe('zurueckgenommen');
  });

  it('ungeprueft ohne Entwurf: eine Anfrage legt sie gerade an oder brach ab, die Uebernahme laeuft weiter', () => {
    expect(wasMitVorhandenem(ohne)).toBe('fortsetzen');
  });

  it('die Absage fuer eine vergebene Kennung steht im Katalog', () => {
    expect(MELDUNGEN.kennung_vergeben.stufe).toBe('systemfehler');
  });
});

describe('Die Zeile vor den Angaben', () => {
  const jetzt = new Date('2026-10-16T09:00:00.000Z');
  const z = zeileOhneDatei(BELEG, 'a0000000-0000-4000-8000-000000000001', OBJEKT, jetzt);

  it('hat keine Datei, keinen Namen, keine Groesse und keinen Fingerabdruck', () => {
    expect(z.datei_pfad).toBeNull();
    expect(z.original_dateiname).toBeNull();
    expect(z.groesse_bytes).toBeNull();
    expect(z.datei_sha256).toBeNull();
  });

  it('ist eine Rechnung, von Hand erfasst', () => {
    expect(z.bestaetigte_art).toBe('rechnung');
    expect(z.art_bestaetigt_am).toBe(jetzt.toISOString());
    expect(z.erfassungsquelle).toBe('manuell');
    expect(z.objekt_id).toBe(OBJEKT);
  });

  it('liegt in keiner Station (Befund 5)', () => {
    expect(z.erklaerte_art).toBeNull();
    expect(z.objekt_vorbelegt_id).toBeNull();
  });

  it('ist noch nicht geprueft: das setzt das Bestaetigen mit den Angaben', () => {
    expect(z.vom_nutzer_geprueft).toBe(false);
    expect(z).not.toHaveProperty('bruttobetrag_cent');
  });
});

describe('Der Zustand in der Liste (Befund 2)', () => {
  const zeile = { objekt_id: OBJEKT, vom_nutzer_geprueft: false, bestaetigte_art: 'rechnung', geltende_art: 'rechnung' };

  it('ungeprueft und ohne Datei: zu pruefen, nie „abgelegt“', () => {
    expect(status({ ...zeile, datei_pfad: null }, null)).toBe('gelesen');
  });

  it('uebernommen: geprueft', () => {
    expect(status({ ...zeile, datei_pfad: null, vom_nutzer_geprueft: true }, null)).toBe('geprueft');
  });

  it('mit Datei und ohne Lesung bleibt es abgelegt, wie bisher', () => {
    expect(status({ ...zeile, datei_pfad: 'u/o/x.pdf' }, null)).toBe('abgelegt');
    expect(status(zeile, null)).toBe('abgelegt');
  });
});

describe('Der Stapel ohne Station (Befund 5)', () => {
  const zeile = (id: string, datei_pfad: string | null): Stapelzeile => ({
    id, teil_von: null, datei_pfad, anschluss_grund: null, vom_nutzer_geprueft: false,
    automatisch_uebernommen_am: null, bestaetigte_art: null,
  } as unknown as Stapelzeile);

  it('nimmt eine Zeile ohne Datei nicht auf, sonst hielte sie das Zusammenfuegen an', () => {
    const stapel = stapelOhneStation([zeile('foto', 'u/eingang/foto.jpg'), zeile('ohne', null)], new Map(), Date.now());
    expect([...stapel]).toEqual(['foto']);
  });

  it('jede Abfrage ohne Station und die Reihenfolge der Fotos nehmen nur Zeilen mit Datei', () => {
    const nurMitDatei = ".not('datei_pfad', 'is', null)";
    const zusammen = readFileSync('lib/server/zusammenfuegen.ts', 'utf8');
    expect(zusammen.split(".is('erklaerte_art', null)" + nurMitDatei).length - 1).toBe(2);
    expect(readFileSync('lib/server/lesen.ts', 'utf8')).toContain(".is('erklaerte_art', null)" + nurMitDatei);
    expect(readFileSync('lib/server/dokument.ts', 'utf8')).toContain(".select(SPALTEN)" + nurMitDatei);
    expect(readFileSync('lib/server/rechnung-ohne-karte.ts', 'utf8')).toContain(".is('teil_von', null)" + nurMitDatei);
  });
});

describe('Der Zugang', () => {
  it('steht im Vertrag und hat seine Route', () => {
    expect(ZUGANG.belegOhneDatei).toEqual({ methode: 'POST', muster: '/api/belege/ohne-datei' });
    const route = readFileSync('app/api/belege/ohne-datei/route.ts', 'utf8');
    expect(route).toContain('export async function POST');
    expect(route).toContain("from '@/lib/server/rechnung-ohne-datei'");
    // Eine Wiederholung vermerkt nichts.
    expect(route).toContain('!ergebnis.schon_erfasst');
  });
});
