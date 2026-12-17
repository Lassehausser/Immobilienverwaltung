// Die Synonymliste und die Fragebogen.
//
// synonyme.json sagt, wie ein Feld auf dem Blatt heisst, wenn es nicht so
// heisst wie im Fragebogen. schemata.ts haengt das an die Feldbeschreibung,
// bevor der Bogen zum Modell geht. Diese Tests halten fest, dass die Liste zum
// Schema passt und dass der Anbau wirklich beim Modell ankommt. ADR 0084.

import { describe, expect, it } from 'vitest';
import { SCHEMATA, SYNONYMLISTE, mitSynonymen, type Fragebogen } from '@/lib/beleg/schemata';
import type { Lesebogen } from '@/lib/beleg/weiche';
import rechnung from '@/lib/beleg/rechnung-schema.json';
import messdienst from '@/lib/beleg/messdienst-schema.json';
import mietvertrag from '@/lib/beleg/mietvertrag-schema.json';
import mietanpassung from '@/lib/beleg/mietanpassung-schema.json';
import eigeneAbrechnung from '@/lib/beleg/eigene-abrechnung-schema.json';
import einordnung from '@/lib/beleg/einordnung-schema.json';

const ROH: Record<Lesebogen, Fragebogen> = {
  rechnung: rechnung as Fragebogen,
  messdienstabrechnung: messdienst as Fragebogen,
  mietvertrag: mietvertrag as Fragebogen,
  mietanpassung: mietanpassung as Fragebogen,
  eigene_abrechnung: eigeneAbrechnung as Fragebogen,
};

const BOGEN: Lesebogen[] = [
  'rechnung', 'messdienstabrechnung', 'mietvertrag', 'mietanpassung', 'eigene_abrechnung',
];

function felder(bogen: Fragebogen): Record<string, { description?: string }> {
  return (bogen.schema as { properties: Record<string, { description?: string }> }).properties;
}

describe('Die Synonymliste passt zum Schema', () => {
  it.each(BOGEN)('%s: jedes Feld der Liste gibt es im Fragebogen', (name) => {
    const bekannt = Object.keys(felder(ROH[name]));
    for (const feld of Object.keys(SYNONYMLISTE[name] ?? {})) {
      expect(bekannt, `${name}.${feld}`).toContain(feld);
    }
  });

  it.each(BOGEN)('%s: kein Eintrag ist leer, und jeder nennt seinen Beleg', (name) => {
    // Ein Eintrag entsteht aus einer Messung. Ohne den Beleg, an dem er
    // entstanden ist, ist er eine Vermutung — und die gehoert nicht hierher.
    for (const [feld, eintrag] of Object.entries(SYNONYMLISTE[name] ?? {})) {
      expect(eintrag.auch.length + (eintrag.hinweis ? 1 : 0), `${name}.${feld}`).toBeGreaterThan(0);
      for (const wort of eintrag.auch) expect(wort.trim(), `${name}.${feld}`).not.toBe('');
      expect(eintrag.gesehen?.length ?? 0, `${name}.${feld} ohne gesehen`).toBeGreaterThan(0);
    }
  });

  it('fuehrt keinen Fragebogen, den es nicht gibt', () => {
    const namen = Object.keys(SYNONYMLISTE).filter((k) => !k.startsWith('$'));
    expect(namen.sort()).toEqual([...BOGEN].sort());
  });
});

describe('Der Anbau kommt beim Modell an', () => {
  it('haengt die Synonyme an die Feldbeschreibung', () => {
    const beschreibung = felder(SCHEMATA.mietvertrag).kaltmiete.description ?? '';
    for (const wort of SYNONYMLISTE.mietvertrag.kaltmiete.auch) {
      expect(beschreibung).toContain(`"${wort}"`);
    }
    expect(beschreibung).toContain(SYNONYMLISTE.mietvertrag.kaltmiete.hinweis ?? '');
  });

  it('laesst die Schemadatei unveraendert', () => {
    // Gearbeitet wird an einer Kopie. Wer die Datei liest, bekommt weiterhin
    // das, was darin steht — sonst liefe die Liste unbemerkt in das Schema
    // zurueck, und der Unterschied zwischen "was ein Feld ist" und "wie es
    // heisst" waere weg.
    const roh = felder(ROH.mietvertrag).kaltmiete.description ?? '';
    expect(roh).not.toContain('Steht auf dem Blatt auch als');
  });

  it('laesst Felder ohne Eintrag in Ruhe', () => {
    expect(felder(SCHEMATA.mietvertrag).mietbeginn.description)
      .toBe(felder(ROH.mietvertrag).mietbeginn.description);
  });

  it('gibt ohne Eintraege denselben Bogen zurueck', () => {
    // Rechnung, Messdienst und Mietanpassung haben heute keine Eintraege.
    // Dann gibt es auch keine Kopie: derselbe Gegenstand, nicht nur derselbe
    // Inhalt.
    expect(mitSynonymen('rechnung', ROH.rechnung)).toBe(ROH.rechnung);
    expect(mitSynonymen('mietanpassung', ROH.mietanpassung)).toBe(ROH.mietanpassung);
  });

  it('uebergeht ein Feld, das es im Schema nicht gibt, statt es zu erfinden', () => {
    const bogen = JSON.parse(JSON.stringify(ROH.mietvertrag)) as Fragebogen;
    delete felder(bogen).kaltmiete;
    const ergebnis = mitSynonymen('mietvertrag', bogen);
    expect(felder(ergebnis).kaltmiete).toBeUndefined();
  });

  it('bleibt in der Drahtform des Anbieters', () => {
    for (const name of BOGEN) {
      expect(SCHEMATA[name].strict).toBe(true);
      expect(SCHEMATA[name].name).toBe(ROH[name].name);
    }
  });
});

/*
 * Kein Fragebogen verlangt vom Modell eine Rechnung (Regel 3, ADR 0400,
 * Issue #1179). Das Modell liest ab, was einzeln dasteht; Summen und Ketten
 * bildet und prueft der Code. Verlangt eine Beschreibung, dass Zahlen
 * aufgehen, macht das Modell sie passend, und die Gegenprobe prueft danach
 * nur noch, ob es richtig gerechnet hat.
 *
 * Gefunden hat die Pruefung am 2026-10-18 drei Stellen: „Es muss immer gelten:
 * bruttobetrag minus bereits_gezahlt ergibt zahlbetrag“ (Rechnung), „die Summe
 * ueber den Zeitraum“ ohne Rechenverbot (eigene Abrechnung) und „gegen die
 * sich die Einzelbetraege addieren muessen“ (Messdienst). Die drei Muster
 * unten stehen fuer genau diese Formen.
 */
describe('Kein Fragebogen verlangt eine Rechnung', () => {
  const ALLE: [string, Fragebogen][] = [
    ...BOGEN.map((n): [string, Fragebogen] => [n, ROH[n]]),
    ['einordnung', einordnung as Fragebogen],
  ];

  /** Jede Feldbeschreibung eines Bogens, mit ihrem Pfad, auch in Listen und Unterobjekten. */
  function beschreibungen(knoten: unknown, pfad: string, raus: [string, string][] = []): [string, string][] {
    if (!knoten || typeof knoten !== 'object') return raus;
    const k = knoten as Record<string, unknown>;
    if (typeof k.description === 'string') raus.push([pfad, k.description]);
    for (const [name, wert] of Object.entries(k)) beschreibungen(wert, `${pfad}.${name}`, raus);
    return raus;
  }

  /** Die Saetze einer Beschreibung; ein Doppelpunkt trennt wie ein Punkt. */
  const saetze = (text: string) => text.split(/(?<=[.!?:;])\s+|\n+/).filter((t) => t.trim() !== '');

  /** Eine Kette, die aufgehen muss: „muss immer gelten“, „muss … ergeben“, „ergibt sich aus“. */
  const KETTE = /muss (immer )?gelten|\b(addieren|aufgehen|ergeben) m(ue|ü)ssen\b|\bmuss\b[^.]*\bergeben\b|\bmuessen\b[^.]*\b(ergeben|addieren|aufgehen)\b|ergibt sich aus/i;
  /**
   * Ein Verb, mit dem das Modell rechnen soll: Grundform, Befehl oder
   * Partizip. Die dritte Person bleibt draussen, sie beschreibt das Blatt
   * („eine Summenzeile, die einen Abschnitt zusammenzaehlt“).
   */
  const RECHNEN = /\b(addieren|addiere|aufaddieren|zusammenz(ae|ä)hlen|zusammenrechnen|ausrechnen|rechne|errechnen|summieren|subtrahieren|multiplizieren|abzuziehen|ausgerechnet|addiert werden|zusammengez(ae|ä)hlt werden)\b/i;
  /** Was das Verb verneint: „nicht selbst addieren“, „nichts ausrechnen“, „nie ausgerechnet“. */
  const VERNEINT = /\b(nicht|nichts|nie|kein\w*|ohne)\b/i;
  /** Eine Summe als Wert des Feldes. */
  const SUMME_ALS_WERT = /\b(ist|als) die Summe\b/i;
  /** Was die Summe auf das beschraenkt, was dasteht. */
  const NUR_WAS_DASTEHT = /nicht selbst (addieren|ausrechnen)|so wie es als eine Zahl|nur, wenn [^.]*(dasteht|steht)/i;

  it.each(ALLE)('%s: keine Kette, die aufgehen muss', (_name, bogen) => {
    const funde = beschreibungen(bogen.schema, 'schema')
      .flatMap(([pfad, text]) => saetze(text).filter((s) => KETTE.test(s)).map((s) => `${pfad}: ${s}`));
    expect(funde).toEqual([]);
  });

  it.each(ALLE)('%s: kein Rechenverb ohne Verneinung', (_name, bogen) => {
    const funde = beschreibungen(bogen.schema, 'schema')
      .flatMap(([pfad, text]) => saetze(text).filter((s) => RECHNEN.test(s) && !VERNEINT.test(s)).map((s) => `${pfad}: ${s}`));
    expect(funde).toEqual([]);
  });

  it.each(ALLE)('%s: eine Summe als Wert nur, wenn sie so dasteht', (_name, bogen) => {
    const funde = beschreibungen(bogen.schema, 'schema')
      .filter(([, text]) => SUMME_ALS_WERT.test(text) && !NUR_WAS_DASTEHT.test(text)).map(([pfad]) => pfad);
    expect(funde).toEqual([]);
  });

  // Die Muster treffen die drei Stellen, deretwegen es sie gibt, im Wortlaut
  // vom 2026-10-15. Sonst waere ein gruener Lauf keine Aussage.
  it('trifft die Stellen, deretwegen es die Pruefung gibt', () => {
    expect(KETTE.test('Es muss immer gelten: bruttobetrag minus bereits_gezahlt ergibt zahlbetrag.')).toBe(true);
    expect(KETTE.test('Sie sind die Probe, gegen die sich die Einzelbetraege addieren muessen.')).toBe(true);
    const alt = 'Was der Mieter im Abrechnungszeitraum vorausgezahlt hat. Das ist die Summe ueber den Zeitraum und NIE der monatliche Betrag.';
    expect(SUMME_ALS_WERT.test(alt) && !NUR_WAS_DASTEHT.test(alt)).toBe(true);
    expect(RECHNEN.test('Addiere die Betraege.') && !VERNEINT.test('Addiere die Betraege.')).toBe(true);
  });

  it('laesst das Rechenverbot selbst stehen', () => {
    for (const satz of ['Nicht selbst addieren: steht die Zahl nicht da, bleibt das Feld null.', 'Nur abschreiben, nichts ausrechnen:']) {
      expect(RECHNEN.test(satz) && !VERNEINT.test(satz)).toBe(false);
    }
  });
});
