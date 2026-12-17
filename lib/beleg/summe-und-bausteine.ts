// Summe vorn, Bausteine hinten (ADR 0516, Issue #1726).
//
// Die Jahresrechnung eines Versorgers nennt auf Seite 1 eine Zeile mit dem
// Rechnungsbetrag ("Ihr Stromverbrauch (499 kWh) in Euro 333,60") und auf
// einer Folgeseite dieselben Kosten noch einmal, aufgeschluesselt nach
// Grundpreis und Verbrauchspreis je Zeitraum, netto. Jede Seite fuer sich ist
// richtig gelesen. Haengt die Vereinigung die Zeilen beider Seiten aneinander,
// stehen dieselben Kosten zweimal da: am 2026-11-15 elf Zeilen mit zusammen
// 613,94 Euro an einer Rechnung ueber 333,60 Euro.
//
// Hier wird das vor der Vereinigung erkannt, an den Betraegen und nicht an
// der Sparte:
//
// - Seite A traegt genau eine Zeile, und ihr Betrag ist der Rechnungsbetrag
//   der Seite.
// - Eine spaetere Seite B traegt mindestens zwei Zeilen mit lesbarem Betrag,
//   denselben Rechnungsbetrag wie A, und ihre Zeilen ergeben ihren Netto-
//   oder ihren Rechnungsbetrag.
//
// Dann sind es eine Position und ihre Bausteine. Die Zeilen von B werden an
// die Zeile von A gehaengt (`bausteine`) und keine eigenen Positionen. Der
// Nettobetrag von B geht an A, damit er vor dem einer Zahlungsuebersicht
// dazwischen gilt (dort standen am 2026-11-15 die Zahlungen, 292,44 Euro).
//
// Ergeben die Bausteine verschiedene Kostenarten, etwa Trinkwasser und
// Schmutzwasser, ist es keine Position, sondern mehrere: dann faellt die
// Summenzeile von A weg, und die Zeilen von B bleiben Positionen.
//
// Rein. Gerechnet wird nur die Summe ganzer Cent, gedeutet ueber die
// Wortliste; ein Modell deutet nichts (Regel 3).

import { betragVomBlattZuCent } from '../geld-text.ts';
import { deuteKostenart } from './zuordnung.ts';

/** Eine gelesene Seite, wie `verschmelzeSeiten` sie bekommt. */
type Seite = { seite: number; gelesen: Record<string, unknown> };

/** Wie die Bausteine an der Zeile haengen: die Zeilen der Folgeseite und worauf sie sich summieren. */
export type Bausteine = {
  basis: 'netto' | 'brutto';
  seite: number;
  zeilen: Array<Record<string, unknown>>;
};

/** Das Feld an einer Rohposition, an dem die Bausteine haengen. */
export const BAUSTEINE = 'bausteine';

function zeilenVon(gelesen: Record<string, unknown>): Array<Record<string, unknown>> {
  const p = gelesen.positionen;
  return Array.isArray(p) ? (p.filter((x) => x !== null && typeof x === 'object') as Array<Record<string, unknown>>) : [];
}

function cent(wert: unknown): number | null {
  return typeof wert === 'string' ? betragVomBlattZuCent(wert) : null;
}

/** Die Summe der Zeilenbetraege, oder null, wenn einer fehlt. */
function summe(zeilen: ReadonlyArray<Record<string, unknown>>): number | null {
  let s = 0;
  for (const z of zeilen) {
    const c = cent(z.betrag);
    if (c === null) return null;
    s += c;
  }
  return s;
}

/**
 * Die Seiten, mit der Summenzeile und ihren Bausteinen zusammengelegt, oder
 * dieselben Seiten unveraendert, wenn das Muster nicht vorliegt. Nur das
 * erste Paar zaehlt; mehr ist an keinem Blatt gesehen.
 */
export function summeUndBausteine<S extends Seite>(sortiert: readonly S[]): S[] {
  const seiten = [...sortiert];
  const a = seiten.findIndex((s) => zeilenVon(s.gelesen).length > 0);
  if (a < 0) return seiten;
  const kopf = seiten[a];
  const summenzeile = zeilenVon(kopf.gelesen);
  const brutto = cent(kopf.gelesen.bruttobetrag);
  if (summenzeile.length !== 1 || brutto === null || brutto <= 0) return seiten;
  if (cent(summenzeile[0].betrag) !== brutto) return seiten;

  for (let b = a + 1; b < seiten.length; b++) {
    const folge = seiten[b];
    const zeilen = zeilenVon(folge.gelesen);
    if (zeilen.length < 2 || cent(folge.gelesen.bruttobetrag) !== brutto) continue;
    const s = summe(zeilen);
    if (s === null) continue;
    const netto = cent(folge.gelesen.nettobetrag);
    const basis = s === brutto ? 'brutto' : netto !== null && s === netto ? 'netto' : null;
    if (basis === null) continue;

    const nettoFuerKopf = netto !== null && cent(kopf.gelesen.nettobetrag) === null
      ? { nettobetrag: folge.gelesen.nettobetrag } : {};
    const arten = new Set(zeilen
      .map((z) => deuteKostenart(typeof z.bezeichnung === 'string' ? z.bezeichnung : null).code)
      .filter((c): c is string => c !== null));

    if (arten.size > 1) {
      // Mehrere Kostenarten: die Bausteine sind die Positionen, die Summe faellt weg.
      seiten[a] = { ...kopf, gelesen: { ...kopf.gelesen, ...nettoFuerKopf, positionen: [] } };
      return seiten;
    }
    const bausteine: Bausteine = { basis, seite: folge.seite, zeilen };
    seiten[a] = {
      ...kopf,
      gelesen: { ...kopf.gelesen, ...nettoFuerKopf, positionen: [{ ...summenzeile[0], [BAUSTEINE]: bausteine }] },
    };
    seiten[b] = { ...folge, gelesen: { ...folge.gelesen, positionen: [] } };
    return seiten;
  }
  return seiten;
}
