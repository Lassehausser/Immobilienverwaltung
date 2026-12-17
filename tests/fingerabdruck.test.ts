// Anschauen haelt nicht fest, ADR 0231: der Teil, der ohne Datenbank geht.
//
// Drei Zusagen:
//
//   1. Der Fingerabdruck ist genau dann gleich, wenn `gleicherInhalt` zwei
//      Ergebnisse fuer gleich haelt (ADR 0205), und die Fassung des
//      Rechenkerns zaehlt mit.
//   2. `[id]` in den Routen ist ein Stand oder `objekt:jahr`, und sonst nichts.
//   3. Ohne Fingerabdruck handelt der Server wie bis zum 2026-09-30: er rechnet
//      nicht, liest nicht und schreibt nicht, und `objekt:jahr` geht so nicht.
//
// Der Weg durch die Datenbank steht in tests/schnappschuss.test.ts und
// tests/einnahmen.test.ts und laeuft nur in der CI.

import { describe, expect, it } from 'vitest';
import { fingerabdruck, kanonisch } from '@/lib/server/fingerabdruck';
import { gleicherInhalt, leseKennung, RECHENSTAND, standFuerHandlung } from '@/lib/server/schnappschuss';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

describe('Der Fingerabdruck', () => {
  const ergebnis = {
    jeMietverhaeltnis: [{ mietverhaeltnisId: 'm1', summeCent: 120_000, ergebnisCent: 0 }],
    restCent: 0,
  };

  it('ist eine sha256 in Hexadezimal', () => {
    expect(fingerabdruck(ergebnis, RECHENSTAND)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('sieht von der Reihenfolge der Schluessel ab, wie jsonb sie umordnet', () => {
    const umgeordnet = {
      restCent: 0,
      jeMietverhaeltnis: [{ ergebnisCent: 0, summeCent: 120_000, mietverhaeltnisId: 'm1' }],
    };
    expect(fingerabdruck(umgeordnet, RECHENSTAND)).toBe(fingerabdruck(ergebnis, RECHENSTAND));
  });

  it('findet einen einzigen Cent Unterschied', () => {
    const anders = { ...ergebnis, restCent: 1 };
    expect(fingerabdruck(anders, RECHENSTAND)).not.toBe(fingerabdruck(ergebnis, RECHENSTAND));
  });

  it('zaehlt die Fassung des Rechenkerns mit', () => {
    expect(fingerabdruck(ergebnis, '2099-01-01')).not.toBe(fingerabdruck(ergebnis, RECHENSTAND));
  });

  it('laesst weg, was beim Speichern ohnehin wegfaellt', () => {
    // `undefined` ueberlebt JSON nicht; der gespeicherte Stand hat den
    // Schluessel also gar nicht, und der Abdruck darf ihn deshalb nicht sehen.
    expect(kanonisch({ a: 1, b: undefined })).toBe(kanonisch({ a: 1 }));
  });

  // Dieselben Paare wie bei `gleicherInhalt` in tests/schnappschuss.test.ts:
  // die beiden Vergleiche duerfen nie auseinanderlaufen.
  it.each([
    [{ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }],
    [[1, 2], [2, 1]],
    [{ saldoCent: 100 }, { saldoCent: 101 }],
    [{ a: null }, {}],
    [{ a: 1 }, { a: 1, b: 2 }],
    [null, {}],
    [[], {}],
    [{ a: 'x' }, { a: 'x' }],
  ])('urteilt wie gleicherInhalt: %j gegen %j', (a, b) => {
    expect(kanonisch(a) === kanonisch(b)).toBe(gleicherInhalt(a, b));
  });
});

describe('Die Kennung im Pfad', () => {
  it('nimmt die Kennung eines Standes', () => {
    expect(leseKennung('7f3c9a52-0000-4000-8000-000000000001'))
      .toEqual({ art: 'stand', abrechnungId: '7f3c9a52-0000-4000-8000-000000000001' });
  });

  it('nimmt objekt:jahr, auch maskiert', () => {
    expect(leseKennung('obj-1:2024')).toEqual({ art: 'zeitraum', objektId: 'obj-1', jahr: 2024 });
    expect(leseKennung('obj-1%3A2024')).toEqual({ art: 'zeitraum', objektId: 'obj-1', jahr: 2024 });
  });

  it('weist ab, was keine der beiden Formen hat', () => {
    expect(leseKennung('')).toBeNull();
    expect(leseKennung(':2024')).toBeNull();
    expect(leseKennung('obj-1:24')).toBeNull();
    expect(leseKennung('obj-1:zwei')).toBeNull();
    expect(leseKennung('a:b:2024')).toBeNull();
  });
});

describe('Ohne Fingerabdruck keine Handlung (ADR 0231, #701)', () => {
  // Ein Client, der bei jedem Zugriff abbricht: ohne Fingerabdruck darf der
  // Server weder rechnen noch lesen noch schreiben.
  const unberuehrt = {
    client: new Proxy({}, {
      get() {
        throw new Error('Ohne Fingerabdruck wird die Datenbank nicht angefasst.');
      },
    }),
    benutzerId: 'a',
    email: '',
    token: '',
  } as unknown as Angemeldet;

  it('lehnt auch an einem gespeicherten Stand ab, ohne die Datenbank anzufassen', async () => {
    const stand = await standFuerHandlung(unberuehrt, 'stand-1', undefined);
    expect(stand.ok).toBe(false);
    if (!stand.ok) {
      expect(stand.code).toBe('rumpf_ungueltig');
      expect(stand.feld).toBe('fingerabdruck');
    }
  });

  it('verlangt ihn bei objekt:jahr', async () => {
    const stand = await standFuerHandlung(unberuehrt, 'obj-1:2024', undefined);
    expect(stand.ok).toBe(false);
    if (!stand.ok) {
      expect(stand.code).toBe('rumpf_ungueltig');
      expect(stand.feld).toBe('fingerabdruck');
    }
  });

  it('weist eine Kennung ohne Form ab', async () => {
    const stand = await standFuerHandlung(unberuehrt, 'a:b:c', 'abc');
    expect(stand.ok).toBe(false);
    if (!stand.ok) expect(stand.code).toBe('rumpf_ungueltig');
  });
});

// --- Unabhaengig von der Ladereihenfolge, Durchsicht von #509 ---------------
//
// Die Datenbank sagt ohne `order` keine Reihenfolge zu, und der Rechenkern
// uebernimmt die seiner Eingaben in die Listen des Ergebnisses. Ohne Datenbank
// gemessen: ein Nachbau des Clients, der Filter und Sortierung selbst
// anwendet und die Zeilen sonst in der Reihenfolge liefert, in der sie
// dastehen -- einmal vorwaerts, einmal rueckwaerts.

type Zeile = Record<string, unknown>;

/** Ein Client ueber festen Tabellen. `sortiert: false` uebergeht jedes `order`, wie eine Abfrage ohne. */
function nachbau(tabellen: Record<string, Zeile[]>, sortiert = true) {
  const abfragen: { tabelle: string; schluessel: string[] }[] = [];
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const schluessel: string[] = [];
      abfragen.push({ tabelle, schluessel });
      const filter = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      const kette: Record<string, unknown> = {
        select: () => kette,
        eq: (s: string, w: unknown) => filter((z) => z[s] === w),
        neq: (s: string, w: unknown) => filter((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => filter((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => filter((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => filter((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => filter((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => filter((z) => String(z[s]) >= w),
        or: () => kette,
        order: (s: string) => { schluessel.push(s); return kette; },
      };
      const liste = () => (sortiert ? [...zeilen].sort((a, b) => {
        for (const s of schluessel) {
          const x = a[s] ?? null;
          const y = b[s] ?? null;
          if (x === y) continue;
          if (x === null) return 1;
          if (y === null) return -1;
          return String(x) < String(y) ? -1 : 1;
        }
        return 0;
      }) : zeilen);
      kette.maybeSingle = async () => ({ data: liste()[0] ?? null, error: null });
      kette.then = (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
        Promise.resolve({ data: liste(), error: null }).then(fertig, fehlt);
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, abfragen };
}

/** Ein Objekt mit zwei Einheiten, drei Mietverhaeltnissen und drei Positionen auf zwei Belegen. */
const BESTAND: Record<string, Zeile[]> = {
  objekt: [{
    id: 'haus-1', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung',
  }],
  einheit: [
    { id: 'e-a', objekt_id: 'haus-1', bezeichnung: 'EG', wohnflaeche_m2: 61, miteigentumsanteil: null },
    { id: 'e-b', objekt_id: 'haus-1', bezeichnung: '1. OG', wohnflaeche_m2: 83, miteigentumsanteil: null },
  ],
  mietverhaeltnis: [
    { id: 'mv-1', einheit_id: 'e-a', beginn: '2020-01-01', ende: null, beleg_id: null },
    { id: 'mv-2', einheit_id: 'e-b', beginn: '2025-04-01', ende: null, beleg_id: null },
    { id: 'mv-3', einheit_id: 'e-b', beginn: '2019-01-01', ende: '2025-03-31', beleg_id: null },
  ],
  vorauszahlung_zeitraum: [
    { id: 'v-1', mietverhaeltnis_id: 'mv-1', gueltig_ab: '2020-01-01', betriebskosten_cent: 15_000, heizkosten_cent: 0 },
    { id: 'v-2', mietverhaeltnis_id: 'mv-2', gueltig_ab: '2025-04-01', betriebskosten_cent: 17_000, heizkosten_cent: 0 },
    { id: 'v-3', mietverhaeltnis_id: 'mv-3', gueltig_ab: '2019-01-01', betriebskosten_cent: 16_000, heizkosten_cent: 0 },
  ],
  zahlung: vollstaendigGezahlt(['mv-1', 'mv-2', 'mv-3']),
  beleg: [
    { id: 'b-1', objekt_id: 'haus-1', vom_nutzer_geprueft: true, teil_von: null, erstellt_am: '2026-01-02',
      lieferant: 'Stadtwerke', rechnungsdatum: '2025-12-01', zahlungsdatum: null },
    { id: 'b-2', objekt_id: 'haus-1', vom_nutzer_geprueft: true, teil_von: null, erstellt_am: '2026-01-03',
      lieferant: 'Stadt', rechnungsdatum: '2025-02-15', zahlungsdatum: null },
  ],
  kostenposition: [
    { id: 'p-1', beleg_id: 'b-1', kostenart_id: 'k-wasser', betrag_cent: 100_001, umlageschluessel: 'wohnflaeche',
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', einheit_id: null },
    { id: 'p-2', beleg_id: 'b-1', kostenart_id: 'k-muell', betrag_cent: 33_337, umlageschluessel: 'einheiten',
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', einheit_id: null },
    { id: 'p-3', beleg_id: 'b-2', kostenart_id: 'k-steuer', betrag_cent: 54_321, umlageschluessel: 'wohnflaeche',
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', einheit_id: null },
  ],
  kostenart: [
    { id: 'k-wasser', bezeichnung: 'Wasser' },
    { id: 'k-muell', bezeichnung: 'Müllabfuhr' },
    { id: 'k-steuer', bezeichnung: 'Grundsteuer' },
  ],
};

const rueckwaerts = Object.fromEntries(Object.entries(BESTAND).map(([t, z]) => [t, [...z].reverse()]));

async function abdruck(tabellen: Record<string, Zeile[]>, sortiert = true) {
  const { angemeldet, abfragen } = nachbau(tabellen, sortiert);
  const befund = await ladeUndRechne(angemeldet, 'haus-1', 2025);
  if (!befund.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(befund.gruende)}`);
  const ergebnis = JSON.parse(JSON.stringify(befund.abrechnung));
  return { befund, abfragen, abdruck: fingerabdruck(ergebnis, RECHENSTAND) };
}

describe('Der Abdruck haengt nicht an der Reihenfolge, in der die Datenbank liefert', () => {
  it('gibt denselben Abdruck fuer vorwaerts und rueckwaerts gelieferte Zeilen', async () => {
    const a = await abdruck(BESTAND);
    const b = await abdruck(rueckwaerts);
    expect(b.abdruck).toBe(a.abdruck);
    expect(gleicherInhalt(
      JSON.parse(JSON.stringify(a.befund.abrechnung)), JSON.parse(JSON.stringify(b.befund.abrechnung)),
    )).toBe(true);
  });

  it('ohne Sortierung waeren es zwei -- der Nachbau misst also, was er messen soll', async () => {
    const a = await abdruck(BESTAND, false);
    const b = await abdruck(rueckwaerts, false);
    expect(b.abdruck).not.toBe(a.abdruck);
  });

  it('aendert an keinem Betrag etwas, nur an der Reihenfolge', async () => {
    const a = await abdruck(BESTAND, false);
    const b = await abdruck(rueckwaerts);
    const betraege = (x: typeof a) => Object.fromEntries(x.befund.abrechnung.jeMietverhaeltnis.map((m) => [
      m.mietverhaeltnisId,
      { summe: m.summeCent, ergebnis: m.ergebnisCent, zeilen: Object.fromEntries(m.zeilen.map((z) => [z.kostenzeileId, z.anteilCent])) },
    ]));
    expect(betraege(b)).toEqual(betraege(a));
    expect(b.befund.abrechnung.vermieterCent).toBe(a.befund.abrechnung.vermieterCent);
    expect(b.befund.abrechnung.gesamtCent).toBe(a.befund.abrechnung.gesamtCent);
  });

  it('liest die Mietverhaeltnisse nach Beginn', async () => {
    const { befund } = await abdruck(rueckwaerts);
    expect(befund.abrechnung.jeMietverhaeltnis.map((m) => m.mietverhaeltnisId)).toEqual(['mv-3', 'mv-1', 'mv-2']);
  });

  /* Jede Liste, die ins Ergebnis eingeht, endet auf `id` als Stichentscheid.
     Ausgenommen das Objekt (eine Zeile) und die Mieterzuordnung: deren Namen
     sortiert lib/server/mieter.ts selbst, und gleichnamige Mieter ergeben
     dieselbe Beschriftung. `mietverhaeltnis_kostenart` hat keine `id`: ihr
     Schluessel ist das Paar, und sie endet auf dessen zweiter Spalte
     (seit ADR 0482 gelesen, auch ohne Einzelliste). */
  it('sortiert jede Liste zuletzt nach id', async () => {
    const { abfragen } = await abdruck(BESTAND);
    const listen = abfragen.filter((q) => !['objekt', 'mietverhaeltnis_mieter', 'mieter'].includes(q.tabelle));
    expect(listen.map((q) => q.tabelle)).toEqual(expect.arrayContaining([
      'einheit', 'mietverhaeltnis', 'vorauszahlung_zeitraum', 'personenzahl_zeitraum', 'beleg',
      'kostenposition', 'kostenart', 'kostenposition_einheit', 'vorwegabzug',
    ]));
    for (const q of listen) {
      const paar = q.tabelle === 'mietverhaeltnis_kostenart';
      expect({ tabelle: q.tabelle, schluessel: paar ? q.schluessel.slice(-2) : q.schluessel.slice(-1) })
        .toEqual({ tabelle: q.tabelle, schluessel: paar ? ['mietverhaeltnis_id', 'kostenart_id'] : ['id'] });
    }
  });
});
