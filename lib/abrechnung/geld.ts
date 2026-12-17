// Verteilung von Geldbetraegen auf Einheiten.
//
// AGENTS.md Regel 1: Geldbetraege sind Ganzzahlen in Cent, und jede Division
// laeuft durch diese Datei. Regel 2: hier gibt es keine Abhaengigkeiten, nur
// reine Funktionen.
//
// Die Verteilregel steht in ADR 0025: jede Einheit traegt ihren rechnerischen
// Anteil abgeschnitten, was zum Gesamtbetrag fehlt traegt der Vermieter. Der
// Rest wird getrennt zurueckgegeben und nicht weggeworfen, weil sonst spaeter
// niemand mehr zeigen kann, dass die Abrechnung aufgeht.
//
// Fliesskomma kommt hier nicht vor. Die Gewichte sind deshalb ganze Zahlen in
// einer beliebigen, aber einheitlichen Skala: Wohnflaechen werden vom Aufrufer
// etwa in Zehntel-Quadratmetern uebergeben, 74,3 m² also als 743. Welche Skala
// gewaehlt wird, ist gleichgueltig, solange alle Gewichte einer Verteilung
// dieselbe benutzen.

/** Was bei einer Verteilung herauskommt. */
export type Verteilung = {
  /** Anteil je Gewicht in ganzen Cent, in der Reihenfolge der Gewichte. */
  anteile: number[];
  /**
   * Was zum Gesamtbetrag fehlt. Traegt der Vermieter (ADR 0025).
   * Immer so, dass gilt: Summe der Anteile plus Rest ergibt den Gesamtbetrag.
   */
  rest: number;
};

export function pruefeGanzzahl(wert: number, name: string): void {
  if (!Number.isSafeInteger(wert)) {
    throw new Error(
      `${name} muss eine ganze Zahl sein, war aber ${wert}. ` +
        'Geldbeträge sind ganze Cent, Gewichte ganze Zahlen in einheitlicher Skala ' +
        '(AGENTS.md Regel 1).',
    );
  }
}

/**
 * Die Summe ganzer Cent-Betraege. Fuer die Oberflaeche ueber lib/rechnen.ts,
 * damit dort kein eigenes Plus an Geldbetraegen steht (ADR 0454,
 * Zentrale: Kosten aller laufenden Abrechnungszeitraeume).
 */
export function summe(betraegeCent: readonly number[]): number {
  let s = 0;
  for (const b of betraegeCent) {
    pruefeGanzzahl(b, 'betrag');
    s += b;
  }
  return s;
}

/**
 * Ein einzelner Anteil, abgeschnitten auf ganze Cent.
 *
 * Abgeschnitten wird immer nach unten, nie kaufmaennisch gerundet. Nach oben
 * gerundet koennte die Summe mehrerer Anteile den Gesamtbetrag uebersteigen;
 * dann traege ein Mieter mehr als seinen rechnerischen Anteil. Abschneiden
 * laesst nur eine Richtung zu, und die geht zulasten des Vermieters.
 *
 * Das gilt auch bei negativen Betraegen, also bei einer Gutschrift: dort
 * bedeutet Abrunden ein groesseres Guthaben fuer den Mieter, nicht ein
 * kleineres.
 */
export function anteil(gesamtCent: number, zaehler: number, nenner: number): number {
  pruefeGanzzahl(gesamtCent, 'gesamtCent');
  pruefeGanzzahl(zaehler, 'zaehler');
  pruefeGanzzahl(nenner, 'nenner');

  if (nenner === 0) {
    throw new Error('nenner darf nicht null sein: durch null laesst sich nicht teilen.');
  }
  if (nenner < 0 || zaehler < 0) {
    throw new Error(`zaehler und nenner muessen null oder groesser sein, waren ${zaehler} und ${nenner}.`);
  }

  const produkt = gesamtCent * zaehler;
  if (!Number.isSafeInteger(produkt)) {
    throw new Error(
      `Der Zwischenwert ${gesamtCent} mal ${zaehler} ist zu gross, um exakt gerechnet zu werden. ` +
        'Wähle eine gröbere Skala für die Gewichte.',
    );
  }

  // Die Division selbst laeuft ueber Fliesskomma und ist damit nur korrekt
  // gerundet, nicht exakt: liegt der wahre Quotient knapp unter einer ganzen
  // Zahl, kann sie darauf aufrunden und Math.floor liefert einen Cent zu viel.
  // Deshalb wird das Ergebnis mit exakter Ganzzahlmultiplikation nachgeprueft
  // und notfalls korrigiert. Die Zusage im Kopf dieser Datei gilt damit
  // wirklich und nicht nur ungefaehr.
  let ergebnis = Math.floor(produkt / nenner);
  while (ergebnis * nenner > produkt) ergebnis -= 1;
  while ((ergebnis + 1) * nenner <= produkt) ergebnis += 1;
  return ergebnis;
}

/**
 * Verteilt einen Betrag auf mehrere Einheiten nach Gewichten.
 *
 * Zugesagt wird: Summe der Anteile plus Rest ergibt genau den Gesamtbetrag,
 * und kein Anteil ist groesser als der rechnerische Anteil der Einheit.
 *
 * Sind alle Gewichte null oder ist die Liste leer, bekommt niemand etwas und
 * der gesamte Betrag bleibt als Rest beim Vermieter. Das ist der Fall, in dem
 * ein ganzes Objekt leersteht: es gibt keine Mieter, also traegt der Vermieter
 * alles (ADR 0026).
 */
export function verteile(gesamtCent: number, gewichte: number[]): Verteilung {
  pruefeGanzzahl(gesamtCent, 'gesamtCent');
  gewichte.forEach((g, i) => {
    pruefeGanzzahl(g, `Gewicht ${i + 1}`);
    if (g < 0) throw new Error(`Gewicht ${i + 1} ist negativ (${g}). Gewichte sind null oder größer.`);
  });

  const summe = gewichte.reduce((a, b) => a + b, 0);
  if (summe === 0) {
    return { anteile: gewichte.map(() => 0), rest: gesamtCent };
  }

  const anteile = gewichte.map((g) => anteil(gesamtCent, g, summe));
  const verteilt = anteile.reduce((a, b) => a + b, 0);
  return { anteile, rest: gesamtCent - verteilt };
}

/**
 * Verteilt einen Betrag nach Gewichten **ohne Rest**: die Anteile ergeben
 * zusammen genau den Gesamtbetrag. ADR 0358, Punkt 6.
 *
 * **Nicht fuer die Umlage auf Mieter.** Dort gilt ADR 0025: abschneiden, und
 * den Rest traegt der Vermieter (`verteile`). Diese Funktion ist fuer den Fall,
 * in dem es keinen Rest geben darf, weil die Teile zusammen eine Rechnung sind:
 * Netto-Zeilen, die zusammen den Rechnungsbetrag tragen. Eine Rechnung ueber
 * 140,25 € mit Zeilen ueber 140,24 € meldete eine Luecke, die es nicht gibt.
 *
 * Die Regel: jeder Anteil wird abgeschnitten wie bei `verteile`. Die Cent, die
 * dann zum Gesamtbetrag fehlen, bekommen der Reihe nach die Anteile mit dem
 * groessten abgeschnittenen Bruchteil, je einen Cent; bei Gleichstand der
 * fruehere in der Liste. So liegt kein Anteil mehr als einen Cent neben seinem
 * genauen Wert, und das Ergebnis haengt nur bei Gleichstand an der
 * Reihenfolge.
 *
 * Der Bruchteil wird ganzzahlig verglichen: er ist der Rest der Division,
 * `gesamtCent * gewicht - anteil * summe`, und liegt zwischen 0 und der Summe
 * der Gewichte. Fliesskomma kommt nicht vor.
 *
 * Es fehlen immer weniger Cent, als es Anteile mit einem Bruchteil gibt; ein
 * Gewicht von null bekommt deshalb nie einen Cent. Sind alle Gewichte null
 * oder ist die Liste leer, gibt es kein Verhaeltnis, nach dem zu verteilen
 * waere, und die Funktion wirft. Wer sie aufruft, prueft das vorher.
 */
export function verteileOhneRest(gesamtCent: number, gewichte: number[]): number[] {
  const { anteile, rest } = verteile(gesamtCent, gewichte);
  const summe = gewichte.reduce((a, b) => a + b, 0);
  if (summe === 0) {
    throw new Error('Ohne ein Gewicht über null gibt es kein Verhältnis, nach dem ohne Rest zu verteilen wäre.');
  }
  if (rest === 0) return anteile;

  // Der abgeschnittene Bruchteil je Anteil, in Einheiten von 1/summe Cent.
  const bruchteil = gewichte.map((g, i) => gesamtCent * g - anteile[i] * summe);
  const reihenfolge = gewichte
    .map((_, i) => i)
    .sort((a, b) => bruchteil[b] - bruchteil[a] || a - b);
  const ergebnis = [...anteile];
  for (let n = 0; n < rest; n += 1) ergebnis[reihenfolge[n]] += 1;
  return ergebnis;
}

/**
 * Der unwiderrufliche Umrechnungskurs der Deutschen Mark: 1 Euro =
 * 1,95583 DM, als ganze Zahl in Hunderttausendsteln.
 *
 * Grundlage: Verordnung (EG) Nr. 2866/98 des Rates vom 31. Dezember 1998,
 * Artikel 1. Nachgelesen am 2026-09-24 im Wortlaut von § 2a Abs. 3
 * MahnVordrV, der diesen Kurs aus der Verordnung anfuehrt; die Tabelle in der
 * HTML-Fassung auf EUR-Lex ist leer. Issue #315.
 */
export const DM_JE_EURO_HUNDERTTAUSENDSTEL = 195_583;

/**
 * Ein Betrag in Pfennig, umgerechnet in Euro-Cent.
 *
 * Anders als `anteil` wird hier **kaufmaennisch** gerundet, weil es die
 * Verordnung so verlangt: Artikel 5 der Verordnung (EG) Nr. 1103/97 rundet
 * auf den naechstliegenden Cent, und ein Ergebnis genau in der Mitte wird
 * aufgerundet. Artikel 4 Abs. 2 und 3 verbieten, den Kurs zu runden oder
 * einen inversen Kurs zu benutzen — deshalb wird durch 1,95583 geteilt und
 * nicht mit 0,51129 malgenommen. Beides nachgelesen am 2026-09-24 auf
 * EUR-Lex, CELEX 31997R1103.
 *
 * Hier wird nicht verteilt, also gibt es keinen Rest, den jemand tragen
 * muesste: das ist eine Umrechnung eines Betrags und keine Umlage.
 */
export function dmZuEuroCent(pfennig: number): number {
  pruefeGanzzahl(pfennig, 'pfennig');
  if (pfennig < 0) return -dmZuEuroCent(-pfennig);
  // cent = pfennig * 100 / 1,95583 = pfennig * 10_000_000 / 195_583 / 100
  //      = pfennig * 100_000 / 195_583. Halb aufrunden in ganzen Zahlen:
  //      floor((2 * zaehler + nenner) / (2 * nenner)).
  const zaehler = pfennig * 100_000;
  pruefeGanzzahl(zaehler, 'pfennig * 100000');
  return Math.floor((2 * zaehler + DM_JE_EURO_HUNDERTTAUSENDSTEL) / (2 * DM_JE_EURO_HUNDERTTAUSENDSTEL));
}
