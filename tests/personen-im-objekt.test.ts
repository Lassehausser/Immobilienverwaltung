// "Personen im Objekt" aus den erfassten Mietverhaeltnissen, nur als feste
// Summe (Issue #731; Entscheidungen Lasse und Nico vom 2026-10-05). Der Fall
// des Testlaufs vom 2026-10-05: eine Einheit, ein Vertrag, 2 Personen seit
// 2022, Abrechnung fuer 2024 ohne eigene Zahl. Daten erfunden.

import { describe, expect, it } from 'vitest';
import { personenImObjektAusVertraegen, personenvorschlag } from '@/lib/server/personen-im-objekt';

const stufe = (ab: string, hundertstel: number, bis: string | null = null) =>
  ({ gueltig_ab: ab, gueltig_bis: bis, personen_hundertstel: hundertstel });
const JAHR_2024 = { von: '2024-01-01', bis: '2024-12-31' };

describe('personenImObjektAusVertraegen', () => {
  it('nennt die feste Summe, im Fall des Testlaufs 2', () => {
    expect(personenImObjektAusVertraegen([{ beginn: '2022-01-01', ende: null, stufen: [stufe('2022-01-01', 200)] }], JAHR_2024))
      .toEqual({ art: 'fest', hundertstel: 200, vertraege: 1 });
  });

  it('zaehlt mehrere Vertraege zusammen', () => {
    expect(personenImObjektAusVertraegen([
      { beginn: '2020-01-01', ende: null, stufen: [stufe('2020-01-01', 200)] },
      { beginn: '2023-05-01', ende: null, stufen: [stufe('2023-05-01', 100)] },
    ], JAHR_2024)).toEqual({ art: 'fest', hundertstel: 300, vertraege: 2 });
  });

  it('schlaegt nichts vor, wenn die Summe im Zeitraum wechselt', () => {
    // Eine neue Stufe im Juli.
    expect(personenImObjektAusVertraegen([{ beginn: '2020-01-01', ende: null, stufen: [stufe('2020-01-01', 200), stufe('2024-07-01', 300)] }], JAHR_2024))
      .toEqual({ art: 'wechselnd' });
    // Auszug im Juni, danach Leerstand.
    expect(personenImObjektAusVertraegen([{ beginn: '2020-01-01', ende: '2024-06-30', stufen: [stufe('2020-01-01', 200)] }], JAHR_2024))
      .toEqual({ art: 'wechselnd' });
  });

  it('bleibt bei der Summe, wenn ein Mieter am naechsten Tag auf den anderen folgt', () => {
    expect(personenImObjektAusVertraegen([
      { beginn: '2020-01-01', ende: '2024-06-30', stufen: [stufe('2020-01-01', 200)] },
      { beginn: '2024-07-01', ende: null, stufen: [stufe('2024-07-01', 200)] },
    ], JAHR_2024)).toEqual({ art: 'fest', hundertstel: 200, vertraege: 2 });
  });

  it('meldet eine Luecke, wenn ein laufender Vertrag an einem Tag keine Zahl hat', () => {
    expect(personenImObjektAusVertraegen([{ beginn: '2020-01-01', ende: null, stufen: [stufe('2024-03-01', 200)] }], JAHR_2024))
      .toEqual({ art: 'luecke' });
  });

  it('nichts, wenn im Zeitraum kein Vertrag laeuft', () => {
    expect(personenImObjektAusVertraegen([], JAHR_2024)).toEqual({ art: 'keine' });
    expect(personenImObjektAusVertraegen([{ beginn: '2025-01-01', ende: null, stufen: [stufe('2025-01-01', 200)] }], JAHR_2024))
      .toEqual({ art: 'keine' });
  });
});

/* ADR 0305, Punkte 5 und 6 (Lasse, 2026-10-06 an #765): ungepruefte Vertraege
   zaehlen nicht und werden genannt; "nur die erfassten Einheiten" auch bei
   einer Einheit ohne geprueften Vertrag oder ohne Vermietung. Je Fall ein
   Test. */
describe('personenvorschlag', () => {
  const anschrift = { strasse: 'Musterweg', hausnummer: '1', plz: '10115', ort: 'Berlin' };
  const mv = (id: string, einheit: string, hundertstel: number, beginn = '2020-01-01', ende: string | null = null) =>
    ({ id, einheit_id: einheit, beginn, ende, beleg_id: `b-${id}`, stufen: [stufe(beginn, hundertstel)] });
  /* Zwei Einheiten, beide vermietet, beide mit geprueftem Vertrag, und die
     Abrechnung nennt zwei Einheiten: nichts fehlt. */
  const grund = {
    objektId: 'haus-1',
    zeitraum: JAHR_2024,
    einheitenGesamt: 2 as number | null,
    einheiten: [{ id: 'e1', wird_vermietet: true }, { id: 'e2', wird_vermietet: true }],
    mietverhaeltnisse: [mv('m1', 'e1', 200), mv('m2', 'e2', 100)],
    ungepruefte: [] as { mietverhaeltnis_id: string; beleg_id: string; anschrift: typeof anschrift }[],
  };

  it('ohne Luecke im Bestand: die Summe, ohne Zusatz', () => {
    expect(personenvorschlag(grund)).toEqual({
      objekt_id: 'haus-1', art: 'fest', hundertstel: 300, vertraege: 2, nur_erfasste: false, ungepruefte: [],
    });
  });

  it('zaehlt einen ungeprueften Vertrag nicht und nennt ihn mit seiner Anschrift', () => {
    const u = { mietverhaeltnis_id: 'm2', beleg_id: 'b-m2', anschrift };
    expect(personenvorschlag({ ...grund, ungepruefte: [u] })).toEqual({
      objekt_id: 'haus-1', art: 'fest', hundertstel: 200, vertraege: 1, nur_erfasste: true, ungepruefte: [u],
    });
  });

  it('nennt die ungeprueften auch, wenn kein geprueftes Mietverhaeltnis bleibt', () => {
    const u = [
      { mietverhaeltnis_id: 'm1', beleg_id: 'b-m1', anschrift },
      { mietverhaeltnis_id: 'm2', beleg_id: 'b-m2', anschrift },
    ];
    expect(personenvorschlag({ ...grund, ungepruefte: u })).toMatchObject({ art: 'keine', hundertstel: null, nur_erfasste: true, ungepruefte: u });
  });

  it('Zusatz, wenn die Abrechnung eine andere Zahl an Einheiten nennt oder keine', () => {
    expect(personenvorschlag({ ...grund, einheitenGesamt: 3 })?.nur_erfasste).toBe(true);
    expect(personenvorschlag({ ...grund, einheitenGesamt: null })?.nur_erfasste).toBe(true);
  });

  it('Zusatz, wenn eine Einheit im Zeitraum keinen geprueften Vertrag hat', () => {
    expect(personenvorschlag({ ...grund, mietverhaeltnisse: [mv('m1', 'e1', 200)] })).toMatchObject({
      art: 'fest', hundertstel: 200, nur_erfasste: true,
    });
    // Ein Vertrag, der erst nach dem Zeitraum beginnt, zaehlt nicht als erfasst.
    expect(personenvorschlag({ ...grund, mietverhaeltnisse: [mv('m1', 'e1', 200), mv('m2', 'e2', 100, '2025-01-01')] })?.nur_erfasste).toBe(true);
  });

  it('Zusatz, wenn eine Einheit nicht vermietet wird (selbst bewohnt)', () => {
    // Lasses Beispiel im Kleinen: alle Einheiten genannt, eine bewohnt der
    // Eigentuemer selbst. Die Zahl stimmt, die Summe ist trotzdem nicht die
    // des ganzen Hauses.
    expect(personenvorschlag({
      ...grund,
      einheiten: [{ id: 'e1', wird_vermietet: true }, { id: 'e2', wird_vermietet: false }],
      mietverhaeltnisse: [mv('m1', 'e1', 200)],
    })).toMatchObject({ art: 'fest', hundertstel: 200, nur_erfasste: true });
  });

  it('null, wenn im Zeitraum gar kein Mietverhaeltnis laeuft', () => {
    expect(personenvorschlag({ ...grund, mietverhaeltnisse: [] })).toBeNull();
  });
});

/* Gruene Tests beweisen keinen Anschluss: der Abrechnungsvorschlag muss die
   Funktion wirklich rufen, nur ohne eigene Zahl, und das Ergebnis liefern. */
describe('Anschluss an den Abrechnungsvorschlag', () => {
  it('ruft personenDerVertraege fuer das Objekt am Dokument oder das sicher erkannte', async () => {
    const { readFileSync } = await import('node:fs');
    const quelle = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
    expect(quelle).toMatch(/geprueft\.gesamtPersonenHundertstel !== null \? null\s*: await personenDerVertraege\(/);
    expect(quelle).toMatch(/amBlatt \?\? \(objektErkennung\?\.antwort === 'sicher' \? objektErkennung\.kandidat : null\)/);
    expect(quelle).toMatch(/personen_aus_vertraegen: personenAusVertraegen,/);
  });
});
