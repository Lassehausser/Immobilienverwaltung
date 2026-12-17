// Wo auf dem Blatt steht der Wert, den das Modell gelesen hat, und wie sicher
// war es sich dort?
//
// Warum es das gibt. Der Anbieter liefert Sicherheitswerte, aber sie sitzen auf
// der Textschicht: je Wort, je Block, je Seite. Die gedeuteten Felder, also
// Lieferant, Nummer und Betraege, tragen keine. Sie werden in einem zweiten
// Schritt aus dem erkannten Text gebildet, und dieser Schritt gibt nichts ueber
// seine Sicherheit preis. Das ist bestaetigt und wird sich nicht aendern.
//
// Damit laesst sich heute nur sagen "irgendwo auf dieser Seite gibt es
// schwache Stellen" und nicht "der Lieferant wurde schwach gelesen". Genau
// diese Luecke schliesst diese Datei: sie sucht den woertlichen Ausschnitt, den
// das Modell zu jedem Feld mitliefert, im Seitentext und fasst die Sicherheit
// der Woerter zusammen, die dort stehen.
//
// Das ist Zeichenvergleich und Arithmetik, kein Modell. AGENTS.md Regel 3
// bleibt unberuehrt: das Modell liest, dieser Code rechnet.
//
// Der Wert daraus ist ausdruecklich NICHT beleg.ocr_konfidenz. Der entsteht
// nach ADR 0037 aus der Gegenrechnung in pruefung.ts und aus nichts sonst.
// Dieser hier steht daneben und misst etwas anderes: nicht ob die Zahlen
// zusammenpassen, sondern wie klar die Zeichen zu lesen waren. Siehe ADR 0042.
//
// Reine Funktionen, kein Netz, keine Uhr.

import type { Lesebogen } from './weiche.ts';

/**
 * Ein Wort aus der Antwort des Anbieters, bei Koernung `word`.
 *
 * `startIndex` ist die Zeichenposition im Seitentext (`page.markdown`), und das
 * ist die ganze Brueckenkonstruktion: nur damit laesst sich ein Feldwert einer
 * Sicherheit zuordnen. `text` traegt den fuehrenden Leerraum mit, die Woerter
 * kacheln den Seitentext also luecken- und ueberschneidungsfrei.
 */
export type Wort = {
  text: string;
  confidence: number;
  startIndex: number;
};

export type Verankerung = {
  /**
   * Ob ueberhaupt etwas zu suchen war.
   *
   * Falsch heisst: das Modell hat das Feld nicht gelesen, es gab weder
   * Fundstelle noch Wert. Das ist etwas anderes als "gesucht und nicht
   * gefunden" und darf nicht mit ihm verrechnet werden. Ein Beleg ohne
   * ausgewiesenen Nettobetrag ist kein Verankerungsfehler.
   *
   * Seit ADR 0219 heisst es auch: es gab einen Wert, aber keinen, nach dem
   * sich suchen liesse — eine Zimmerzahl ohne Fundstelle, eine Auswahl wie
   * `unbefristet`. Auch das zaehlt nicht gegen die Quote.
   */
  gesucht: boolean;
  /** Ob der Ausschnitt im Seitentext zu finden war. */
  gefunden: boolean;
  /**
   * Wie oft er vorkommt.
   *
   * Mehr als einmal heisst: es ist nicht zu entscheiden, welche Stelle das
   * Modell gemeint hat. Ein Gesamtbetrag steht auf vielen Rechnungen dreimal.
   */
  treffer: number;
  /** Zeichenbereich im Seitentext, halboffen. Null, wenn nicht gefunden. */
  von: number | null;
  bis: number | null;
  /**
   * Die kleinste Wortsicherheit im Bereich. Das ist der Wert, mit dem zu
   * arbeiten ist: eine einzige verlesene Ziffer ist der ganze Schaden, und ein
   * Mittelwert deckt sie zu.
   */
  minimum: number | null;
  /** Das Mittel ueber den Bereich. Steht daneben, damit beides sichtbar ist. */
  mittel: number | null;
  /** Wieviele Woerter den Bereich abdecken. */
  woerter: number;
  /**
   * Auf welchem Weg die Stelle gefunden wurde; fehlt, wenn nichts gefunden
   * ist. Gespeichert mit der Lesung, damit sich zaehlen laesst, wie oft
   * welcher Rueckfall traegt (`scripts/positionen.mjs`, ADR 0434 Punkt 5).
   */
  weg?: Weg;
};

/**
 * `ausschnitt`: der Ausschnitt des Modells. `wert`: der Wert woertlich.
 * `betrag`: der Betrag als Zahl (ADR 0434). `datum`: ein Datum in der
 * Schreibweise der Seite (ADR 0363). `zeile`: ein Jahr an seiner Zeile.
 * `selbst`: der Wert, der sich selbst sucht (#920). `folgezeile`: der
 * Ausschnitt samt der Zeile darunter. `unscharf`: der Ausschnitt mit wenigen
 * abweichenden Zeichen (ADR 0460).
 */
export type Weg = 'ausschnitt' | 'wert' | 'betrag' | 'datum' | 'zeile' | 'selbst' | 'folgezeile' | 'unscharf';

const NICHT_GESUCHT: Verankerung = {
  gesucht: false,
  gefunden: false,
  treffer: 0,
  von: null,
  bis: null,
  minimum: null,
  mittel: null,
  woerter: 0,
};

const NICHT_GEFUNDEN: Verankerung = {
  gesucht: true,
  gefunden: false,
  treffer: 0,
  von: null,
  bis: null,
  minimum: null,
  mittel: null,
  woerter: 0,
};

/**
 * Zeichen, die zur Auszeichnung des Textes gehoeren und nicht zum Text.
 *
 * Der Anbieter gibt den Seitentext als Markdown zurueck: Ueberschriften tragen
 * ein Doppelkreuz, Tabellenzellen stehen zwischen senkrechten Strichen. Der
 * woertliche Ausschnitt, den das Modell zu einem Feld nennt, traegt diese
 * Zeichen nicht. Ohne sie zu uebergehen faende ein Betrag aus einer Tabelle
 * seine eigene Zelle nicht wieder.
 */
const AUSZEICHNUNG = /[|*#_`~]/;

/**
 * Die Formelschreibweise, die die Texterkennung einstreut. ADR 0460.
 *
 * Gezaehlt am 2026-11-03 auf 1.044 archivierten Seiten: 440 Formelklammern
 * "\( ... \)", 110 "\frac", dazu "\bullet", "\text{...}", hochgestellte
 * Fussnoten "^{1}". Das Modell schreibt sie im Ausschnitt nicht ab, und ein
 * Vermieter "\(\bullet\) vertreten durch ..." oder ein Zeitraum ".../365^{1}"
 * fand seine Stelle nicht. Weggelassen werden Klammern und Befehle mit
 * Rueckstrich, geschweifte Klammern, Dollar und Dach. Ein hoch- oder
 * tiefgestellter Teil in geschweiften Klammern faellt **samt Inhalt** weg:
 * sonst stuende aus "365^{1}" die Zahl "3651" da.
 */
const FORMEL = /[\^_]\{[^}]*\}|\\[()[\]]|\\[a-zA-Z]+|\\|[{}$^]/g;

/** Welche Zeichen des Textes zur Formelschreibweise gehoeren, oder null, wenn keines. */
function formelzeichen(text: string): Uint8Array | null {
  if (!/[\\{}$^]/.test(text)) return null;
  const weg = new Uint8Array(text.length);
  for (const treffer of text.matchAll(FORMEL)) weg.fill(1, treffer.index, treffer.index + treffer[0].length);
  return weg;
}

const ZIFFER = /[0-9]/;

/**
 * Bringt Text in eine vergleichbare Form und merkt sich, woher jedes Zeichen kam.
 *
 * Zusammengefasst wird Leerraum, weggelassen die Auszeichnung, kleingeschrieben
 * wird alles. Die Karte bildet jede Stelle der Vergleichsform auf ihre Stelle
 * im Ausgangstext ab; ohne sie waere ein Treffer nicht zurueckzurechnen.
 *
 * Weggelassen wird ausserdem der **Tausendertrenner zwischen zwei Ziffern**.
 * Grund ist eine Messung an den 124 abgelegten Antworten: das Modell gibt den
 * Betrag als "1477,46" zurueck, auf dem Blatt steht "1.477,46". Ohne diesen
 * Schritt findet ein Betrag ueber tausend Euro seine eigene Stelle nicht
 * wieder, und das sind gerade die Betraege, auf die es ankommt.
 *
 * Weggelassen wird er auf **beiden** Seiten des Vergleichs, der Schritt ist
 * also symmetrisch und macht nichts gleich, was verschieden ist: aus 1.477,46
 * und 1477,46 wird derselbe Wert, aus 1.477,46 und 1.478,46 nicht.
 *
 * Seit ADR 0460 faellt auch die Formelschreibweise der Texterkennung weg
 * (`FORMEL`), ebenfalls auf beiden Seiten.
 */
function vergleichsform(text: string): { form: string; karte: number[] } {
  const zeichen: string[] = [];
  const karte: number[] = [];
  const formel = formelzeichen(text);
  let luecke = false;
  for (let i = 0; i < text.length; i += 1) {
    const z = text[i];
    if (/\s/.test(z)) {
      luecke = true;
      continue;
    }
    if (AUSZEICHNUNG.test(z) || formel?.[i] === 1) continue;
    // Der Punkt zwischen zwei Ziffern. Das Komma bleibt: es trennt in
    // deutscher Schreibweise die Nachkommastellen und traegt Bedeutung.
    if ((z === '.' || z === "'") && !luecke) {
      const davor = zeichen[zeichen.length - 1];
      const danach = text[i + 1];
      if (davor !== undefined && ZIFFER.test(davor) && danach !== undefined && ZIFFER.test(danach)) {
        continue;
      }
    }
    if (luecke && zeichen.length > 0) {
      zeichen.push(' ');
      karte.push(i);
    }
    luecke = false;
    zeichen.push(z.toLowerCase());
    karte.push(i);
  }
  return { form: zeichen.join(''), karte };
}

/** Alle Anfangsstellen von `nadel` in `heu`, auch ueberlappende. */
function alleStellen(heu: string, nadel: string): number[] {
  const stellen: number[] = [];
  if (nadel === '') return stellen;
  let ab = 0;
  for (;;) {
    const i = heu.indexOf(nadel, ab);
    if (i === -1) return stellen;
    stellen.push(i);
    ab = i + 1;
  }
}

function istZiffer(z: string | undefined): boolean {
  return z !== undefined && z >= '0' && z <= '9';
}

/**
 * Ob ein Treffer an einer Zahlgrenze beginnt und endet.
 *
 * Eine Zahl faengt nie mitten in einer anderen an. Ohne diese Grenze fand
 * "50,00" seine Stelle auch in "350,00" (gemessen am 2026-09-29 an einem
 * Vertrag, Seite 3: zwei Treffer, einer davon die Gesamtmiete), und ein
 * Rahmen konnte auf der Summe landen statt auf der Zeile. Geprueft wird am
 * **Ausgangstext** und nicht an der Vergleichsform: dort sind Tabellenstriche
 * weggelassen, und "|300,00|50,00|" saehe aus wie eine einzige Zahl.
 *
 * Nur Ziffern binden. Ein Buchstabe davor oder danach bleibt erlaubt, weil
 * ein woertlicher Ausschnitt mitten in einem Wort beginnen darf (siehe
 * `sicherheitIm`). Ein Punkt, Komma oder Hochkomma zwischen zwei Ziffern
 * gehoert zur Zahl; ein Komma **danach** nicht, damit "300" seine Stelle in
 * "300,00" behaelt.
 */
function anZahlgrenze(text: string, von: number, letztes: number): boolean {
  if (istZiffer(text[von])) {
    const davor = text[von - 1];
    if (istZiffer(davor)) return false;
    if ((davor === '.' || davor === ',' || davor === "'") && istZiffer(text[von - 2])) return false;
  }
  if (istZiffer(text[letztes])) {
    const danach = text[letztes + 1];
    if (istZiffer(danach)) return false;
    if ((danach === '.' || danach === "'") && istZiffer(text[letztes + 2])) return false;
  }
  return true;
}

/**
 * Die Stellen einer Nadel im Ausgangstext, halboffen und in Textreihenfolge.
 * Nur Treffer an einer Zahlgrenze zaehlen.
 */
function stellenIm(text: string, form: string, karte: number[], nadel: string): { von: number; bis: number }[] {
  const gefunden: { von: number; bis: number }[] = [];
  for (const stelle of alleStellen(form, nadel)) {
    const von = karte[stelle];
    // Das letzte Zeichen der Fundstelle, plus eins: der Bereich ist halboffen.
    const letztes = karte[stelle + nadel.length - 1];
    if (!anZahlgrenze(text, von, letztes)) continue;
    gefunden.push({ von, bis: letztes + 1 });
  }
  return gefunden;
}

// --- Datumsangaben in der Schreibweise des Blattes ---------------------------

const MONATE: Record<string, number> = {
  januar: 1, jan: 1, februar: 2, feb: 2, 'märz': 3, maerz: 3, 'mär': 3, mrz: 3,
  april: 4, apr: 4, mai: 5, juni: 6, jun: 6, juli: 7, jul: 7, august: 8, aug: 8,
  september: 9, sept: 9, sep: 9, oktober: 10, okt: 10, november: 11, nov: 11,
  dezember: 12, dez: 12,
};

/** Ein Datum, wie es auf dem Blatt steht, und was es bedeutet. */
export type Datumsangabe = {
  /** Die Zeichen vom Blatt, unveraendert. */
  text: string;
  tag: number;
  monat: number;
  jahr: number;
  /** Zwei heisst: das Jahr steht zweistellig da, "01.10.19". */
  jahrStellen: 2 | 4;
};

/**
 * Alle Datumsangaben eines Textes: "01.11.2025", "1.3.2013", "1. 4. 1997",
 * "01.10.19", "1. Oktober 2019", "2019-10-01".
 *
 * Gelesen wird nur, was eindeutig ein Datum ist. "14.1997" ist keines — dort
 * fehlt ein Teil, und welcher, sagt der Text nicht (gemessen am 2026-09-29:
 * auf dem Papier stand "1. 4. 1997", das Modell machte daraus den
 * 14. Januar). Ein ungueltiger Tag wie der 31.02. faellt ebenfalls heraus.
 */
export function datumsangaben(text: string): Datumsangabe[] {
  const gefunden: { stelle: number; angabe: Datumsangabe }[] = [];
  const merke = (stelle: number, roh: string, tag: number, monat: number, jahrText: string) => {
    const jahr = Number(jahrText);
    const d = new Date(Date.UTC(jahrText.length === 2 ? 2000 + jahr : jahr, monat - 1, tag));
    if (monat < 1 || monat > 12 || tag < 1 || d.getUTCDate() !== tag) return;
    gefunden.push({
      stelle,
      angabe: { text: roh, tag, monat, jahr, jahrStellen: jahrText.length === 2 ? 2 : 4 },
    });
  };
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{4}|\d{2})(?!\d)/g)) {
    merke(m.index, m[0], Number(m[1]), Number(m[2]), m[3]);
  }
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s*\.?\s*([A-Za-zÄÖÜäöü]{3,9})\.?\s*(\d{4}|\d{2})(?!\d)/g)) {
    const monat = MONATE[m[2].toLowerCase()];
    if (monat !== undefined) merke(m.index, m[0], Number(m[1]), monat, m[3]);
  }
  for (const m of text.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)) {
    merke(m.index, m[0], Number(m[3]), Number(m[2]), m[1]);
  }
  return gefunden.sort((a, b) => a.stelle - b.stelle).map((g) => g.angabe);
}

/** Ob eine Angabe vom Blatt dasselbe Datum ist wie `iso` (JJJJ-MM-TT). */
export function istDasselbeDatum(angabe: Datumsangabe, iso: string): boolean {
  const treffer = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!treffer) return false;
  const [jahr, monat, tag] = [Number(treffer[1]), Number(treffer[2]), Number(treffer[3])];
  if (angabe.tag !== tag || angabe.monat !== monat) return false;
  return angabe.jahrStellen === 4 ? angabe.jahr === jahr : angabe.jahr === jahr % 100;
}

/**
 * Ein Datum in der Schreibweise, in der es in `text` steht, oder null.
 * Fuer den Rueckfall, wenn der Ausschnitt des Modells nicht auf dem Blatt
 * steht (ADR 0363, Punkt 3): gesucht wird nie der umgerechnete Wert
 * JJJJ-MM-TT, den kein Papier traegt, sondern "06.09.2025", "6.9.25" oder
 * "31. Juli 2026".
 */
export function datumImText(text: string, iso: string): string | null {
  return datumsangaben(text).find((d) => istDasselbeDatum(d, iso))?.text ?? null;
}

/**
 * Ob eine Jahreszahl als eigene Zahl im Text steht ("Für Jahr 2025",
 * "Jahresbescheid 2025"), nicht als Teil eines Datums oder einer laengeren
 * Zahl. ADR 0363, Punkt 5.
 */
function stehtAlsJahr(jahr: string, text: string): boolean {
  return new RegExp(`(?<![\\d.,/-])${jahr}(?![\\d,]|\\.\\d)`).test(text);
}

/**
 * Die Sicherheit einer Jahreszahl (ADR 0363, Punkt 5): die des Wortes im
 * Bereich `von` bis `bis`, oder, wenn dieselbe Zahl an anderer Stelle der
 * Seite sicherer gelesen ist, diese. Null, wenn das Jahr im Bereich keine
 * Wortsicherheit hat.
 */
export function sicherheitDesJahres(woerter: Wort[], jahr: string, von: number, bis: number): number | null {
  let imBereich: number | null = null;
  let anderswo: number | null = null;
  for (const w of woerter) {
    if (typeof w.confidence !== 'number' || typeof w.startIndex !== 'number') continue;
    if ((w.text ?? '').replace(/\D/g, '') !== jahr) continue;
    const wVon = w.startIndex;
    const wBis = w.startIndex + (w.text?.length ?? 0);
    if (wBis > von && wVon < bis) imBereich = imBereich === null ? w.confidence : Math.min(imBereich, w.confidence);
    else anderswo = anderswo === null ? w.confidence : Math.max(anderswo, w.confidence);
  }
  if (imBereich === null) return null;
  return anderswo === null ? imBereich : Math.max(imBereich, anderswo);
}

const STRICH = '[-‐‑‒–—−]';

/**
 * Ob ein Wert, der mit einer Ziffer beginnt, als **ganze Zahl** im Text steht:
 * keine Ziffer unmittelbar davor oder dahinter, und zwei Ziffern des Wertes
 * nie ueber Leerraum hinweg verbunden. Sonst steckte die Postleitzahl 23456
 * in der Telefonnummer "0123 / 823 456 78" und die Hausnummer 1 in "17"
 * (gefunden in der Durchsicht vom 2026-09-29). Zwischen Ziffer und Buchstabe
 * oder um einen Strich darf ein Leerzeichen stehen: "12 a", "17 - 19".
 */
function stehtAlsZahl(wert: string, text: string): boolean {
  const zeichen = [...wert];
  let muster = '';
  zeichen.forEach((z, i) => {
    if (i > 0 && !(/\d/.test(zeichen[i - 1]) && /\d/.test(z))) muster += '\\s?';
    muster += new RegExp(STRICH).test(z) ? STRICH : z.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  });
  return new RegExp(`(?<!\\d)${muster}(?!\\d)`, 'i').test(text);
}

/**
 * Ob der Wert im Ausschnitt eine woertliche Stuetze hat.
 *
 * `kompakt`: ohne Leerraum, klein, jeder Gedankenstrich als Bindestrich; so
 * findet sich eine IBAN mit und ohne Leerzeichen. Beginnt der Wert mit einer
 * Ziffer — Postleitzahl, Hausnummer —, muss er als ganze Zahl dastehen
 * (`stehtAlsZahl`).
 * `ziffern`: nur die Ziffern, fuer Telefonnummern, die mit Bindestrich,
 * Schraegstrich oder Leerzeichen geschrieben werden.
 *
 * Ein Wert ohne Zeichen, die sich pruefen lassen, gilt als gestuetzt: es gibt
 * nichts, woran er scheitern koennte. Siehe ADR 0219.
 */
export function gestuetzt(art: Stuetze, wert: string, ausschnitt: string): boolean {
  if (art === 'ziffern') {
    const nadel = wert.replace(/\D/g, '');
    return nadel === '' || ausschnitt.replace(/\D/g, '').includes(nadel);
  }
  const kompakt = wert.replace(/\s+/g, '');
  if (kompakt === '') return true;
  if (/^\d/.test(kompakt)) return stehtAlsZahl(kompakt, ausschnitt);
  const form = (text: string) => text.replace(/\s+/g, '').replace(new RegExp(STRICH, 'g'), '-').toLowerCase();
  return form(ausschnitt).includes(form(kompakt));
}

/** Die Woerter, die den Zeichenbereich beruehren, und ihre Sicherheit. */
function sicherheitIm(woerter: Wort[], von: number, bis: number): { minimum: number | null; mittel: number | null; anzahl: number } {
  const werte: number[] = [];
  for (const w of woerter) {
    if (typeof w.confidence !== 'number' || typeof w.startIndex !== 'number') continue;
    const wVon = w.startIndex;
    const wBis = w.startIndex + (w.text?.length ?? 0);
    // Beruehrung genuegt: ein Wort, das zur Haelfte im Bereich liegt, gehoert
    // dazu. Der Ausschnitt beginnt haeufig mitten in einem Wort mit Leerraum
    // davor.
    if (wBis <= von || wVon >= bis) continue;
    werte.push(w.confidence);
  }
  if (werte.length === 0) return { minimum: null, mittel: null, anzahl: 0 };
  const summe = werte.reduce((s, w) => s + w, 0);
  return {
    minimum: Math.min(...werte),
    mittel: summe / werte.length,
    anzahl: werte.length,
  };
}

/**
 * Sucht einen woertlichen Ausschnitt im Seitentext und gibt die Sicherheit dort
 * zurueck.
 *
 * `rueckfall` wird genommen, wenn der Ausschnitt fehlt oder nicht zu finden ist.
 * Gedacht ist er fuer den gedeuteten Wert selbst. Der taugt aber nur, wo er
 * woertlich auf dem Blatt steht: ein Rechnungsdatum wird auf JJJJ-MM-TT
 * umgerechnet und ist danach im Text nicht mehr enthalten. Genau deshalb fragt
 * das Schema die Fundstelle ueberhaupt ab.
 *
 * Kommt der Ausschnitt mehrfach vor, wird die **schlechteste** Stelle
 * genommen und nicht die erste. Welche das Modell gemeint hat, ist nicht zu
 * entscheiden, und mehr Sicherheit zu behaupten, als belegt ist, waere hier
 * derselbe Fehler wie das Aufrunden in konfidenzAus().
 */
export function verankere(
  seitentext: string,
  woerter: Wort[],
  ausschnitt: string | null,
  rueckfall: string | null = null,
): Verankerung {
  const kandidaten = [ausschnitt, rueckfall].filter(
    (s): s is string => typeof s === 'string' && s.trim() !== '',
  );
  if (kandidaten.length === 0) return NICHT_GESUCHT;
  if (seitentext === '') return NICHT_GEFUNDEN;

  const { form, karte } = vergleichsform(seitentext);

  for (const kandidat of kandidaten) {
    const nadel = vergleichsform(kandidat).form;
    if (nadel === '') continue;
    const stellen = stellenIm(seitentext, form, karte, nadel);
    if (stellen.length === 0) continue;

    let schlechteste: Verankerung | null = null;
    for (const { von, bis } of stellen) {
      const { minimum, mittel, anzahl } = sicherheitIm(woerter, von, bis);
      const hier: Verankerung = {
        gesucht: true,
        gefunden: true,
        treffer: stellen.length,
        von,
        bis,
        minimum,
        mittel,
        woerter: anzahl,
        weg: kandidat === ausschnitt ? 'ausschnitt' : 'wert',
      };
      if (
        schlechteste === null ||
        (minimum !== null && (schlechteste.minimum === null || minimum < schlechteste.minimum))
      ) {
        schlechteste = hier;
      }
    }
    if (schlechteste !== null) return schlechteste;
  }

  return NICHT_GEFUNDEN;
}

/**
 * Jedes Vorkommen eines Ausschnitts, in der Reihenfolge des Seitentextes.
 *
 * `verankere` nimmt von mehreren Vorkommen das schlechteste, und fuer ein Feld
 * ist das richtig: welche Stelle das Modell gemeint hat, ist nicht zu sagen.
 * Fuer einen **Block** ist es falsch. Vier Bloecke "(Vor- und Zuname)" auf
 * derselben Seite sind vier Stellen, nicht eine; bis zum 2026-09-29 lagen sie
 * alle auf demselben Vorkommen, und ein Rahmen, der auf einen von ihnen
 * zeigte, zeigte auf alle. Die Bloecke waehlen daraus der Reihe nach, siehe
 * `blockbereiche` in bloecke.ts.
 */
export function alleVerankerungen(
  seitentext: string,
  woerter: Wort[],
  ausschnitt: string | null,
): Verankerung[] {
  if (typeof ausschnitt !== 'string' || ausschnitt.trim() === '' || seitentext === '') return [];
  const { form, karte } = vergleichsform(seitentext);
  const nadel = vergleichsform(ausschnitt).form;
  if (nadel === '') return [];
  const stellen = stellenIm(seitentext, form, karte, nadel);
  return stellen.map(({ von, bis }) => {
    const { minimum, mittel, anzahl } = sicherheitIm(woerter, von, bis);
    return { gesucht: true, gefunden: true, treffer: stellen.length, von, bis, minimum, mittel, woerter: anzahl };
  });
}

/**
 * Woerter, die keine Beschriftung sind, auch wenn sie aus Buchstaben bestehen:
 * Waehrung und Einheit neben einem Betrag. "940,00 EUR" traegt keine
 * Beschriftung.
 */
const KEINE_BESCHRIFTUNG = new Set(['eur', 'euro', 'qm', 'ca', 'mtl']);

/** Ob ein Text ein Wort aus mindestens zwei Buchstaben enthaelt, das eine Beschriftung sein kann. */
function hatBeschriftung(text: string): boolean {
  return (text.match(/\p{L}{2,}/gu) ?? []).some((w) => !KEINE_BESCHRIFTUNG.has(w.toLowerCase()));
}

/**
 * Die Sicherheit **der Zeile**, in der ein Ausschnitt steht. ADR 0285.
 *
 * Der Bereich wird auf die ganzen Zeilen des Seitentextes erweitert, in denen
 * `von` bis `bis` liegt, und auf `grenzeVon` bis `grenzeBis` beschnitten (den
 * Block, der die Stelle traegt). Bei einer Tabellenzeile sind das Bezeichnung,
 * Schluessel und Betraege genau dieser Zeile, bei einem Kopffeld Beschriftung
 * und Wert. Es zaehlt das Minimum, nie der Durchschnitt -- nur nicht mehr ueber
 * den ganzen Block: bis zum 2026-10-05 machte ein schwaches Wort in Zeile 6
 * einer Tabelle auch den Betrag in Zeile 1 schwach (ADR 0213, Punkt 9;
 * Issue #656).
 *
 * `beschriftet` sagt, ob diese Zeile die Beschriftung des Feldes traegt: ob
 * ausserhalb des Werts (`wert`, die Stelle aus `stelleImBereich`) ein Wort
 * steht, das keine Waehrung ist. Bei einer Liste, deren Wert die Bezeichnung
 * selbst ist (`wertIstBeschriftung`, die Kostenart einer Abrechnung), genuegt
 * ein Wort irgendwo in der Zeile. Steht in der Zeile nur der Wert -- eine
 * Betragsspalte, deren Beschriftungen in einem anderen Block oder anderen
 * Zeilen stehen --, ist sie nicht beschriftet, und der Aufrufer bleibt beim
 * Block (ADR 0285, Punkt 1a).
 */
export function sicherheitDerZeile(
  seitentext: string,
  woerter: Wort[],
  von: number,
  bis: number,
  grenzeVon = 0,
  grenzeBis = seitentext.length,
  wert: { von: number; bis: number } | null = null,
  wertIstBeschriftung = false,
): { minimum: number | null; anzahl: number; beschriftet: boolean } {
  const anfang = Math.max(seitentext.lastIndexOf('\n', Math.max(von - 1, 0)) + 1, grenzeVon);
  const zeilenende = seitentext.indexOf('\n', Math.max(bis - 1, von));
  const ende = Math.min(zeilenende === -1 ? seitentext.length : zeilenende, grenzeBis);
  const bereichVon = Math.min(anfang, von);
  const bereichBis = Math.max(ende, bis);
  const { minimum, anzahl } = sicherheitIm(woerter, bereichVon, bereichBis);
  const ohneWert = wert === null || wertIstBeschriftung
    ? seitentext.slice(bereichVon, bereichBis)
    : seitentext.slice(bereichVon, Math.max(bereichVon, wert.von)) + ' ' + seitentext.slice(Math.min(bereichBis, wert.bis), bereichBis);
  return { minimum, anzahl, beschriftet: hatBeschriftung(ohneWert) };
}

/** Das Ende der Zeile, die auf die Stelle `ab` folgt; Leerzeilen dazwischen zaehlen nicht. */
function endeDerFolgezeile(text: string, ab: number): number {
  const zeilenende = text.indexOf('\n', ab);
  if (zeilenende === -1) return text.length;
  let anfang = zeilenende + 1;
  while (anfang < text.length && /\s/.test(text[anfang])) anfang += 1;
  const ende = text.indexOf('\n', anfang);
  return ende === -1 ? text.length : ende;
}

/**
 * Der Ausschnitt samt der Zeile darunter, wenn der Wert erst dort seine
 * Stuetze hat; sonst nicht gefunden.
 *
 * Fuer die Anschrift im Briefkopf (`Kopffeld.folgezeile`): "Gruenleswiesen 21"
 * als Ausschnitt, "70619 Musterstadt" darunter. Der Bereich reicht dann bis
 * zum Ende der Folgezeile, damit Sicherheit und Rahmen die Stelle des Wertes
 * mitnehmen. Gesucht wird nur der Ausschnitt, nie der Wert allein: sonst
 * faende sich die Postleitzahl auch in der Anschrift des Absenders.
 * Durchsicht vom 2026-09-29.
 */
export function verankereMitFolgezeile(
  seitentext: string,
  woerter: Wort[],
  ausschnitt: string | null,
  wert: string | null,
  art: Stuetze,
): Verankerung {
  if (typeof ausschnitt !== 'string' || ausschnitt.trim() === '' || typeof wert !== 'string') return NICHT_GEFUNDEN;
  const anker = verankere(seitentext, woerter, ausschnitt);
  if (!anker.gefunden || anker.von === null || anker.bis === null) return NICHT_GEFUNDEN;
  const bis = endeDerFolgezeile(seitentext, anker.bis);
  if (!gestuetzt(art, wert, seitentext.slice(anker.von, bis))) return NICHT_GEFUNDEN;
  const { minimum, mittel, anzahl } = sicherheitIm(woerter, anker.von, bis);
  return { ...anker, bis, minimum, mittel, woerter: anzahl, weg: 'folgezeile' };
}

/** Wie lang ein Wert ohne Leerraum mindestens ist, damit er sich selbst sucht (`Kopffeld.selbst`). */
const SELBST_MINDESTENS = 15;

/**
 * Der Wert selbst auf der Seite, ohne Leerraum verglichen, wenn der
 * Ausschnitt des Modells ihn nicht traegt. Issue #920, ADR 0392.
 *
 * Fuer eine IBAN (`Kopffeld.selbst`): am 2026-10-08 nannte das Modell als
 * Fundstelle die Beschriftung „Bankverbindung: IBAN“, die Nummer stand eine
 * Zeile darunter, und die IBAN hatte keinen Rahmen. Eine IBAN ist auf dem
 * Blatt eindeutig: die Nummer selbst ist die Stelle, nicht „der naechstbeste
 * Kasten“ (ADR 0092). Gesucht wird sie ohne Leerraum, gross und klein gleich,
 * mit einem Buchstaben oder einer Ziffer weder unmittelbar davor noch
 * dahinter -- so steckt sie nie in einer laengeren Zeichenkette. Kommt sie mehrfach vor,
 * gilt wie bei `verankere` die schlechteste Stelle.
 */
export function verankereSelbst(seitentext: string, woerter: Wort[], wert: string | null): Verankerung {
  if (typeof wert !== 'string') return NICHT_GESUCHT;
  const nadel = wert.replace(/\s+/g, '').toLowerCase();
  if (nadel.length < SELBST_MINDESTENS) return NICHT_GESUCHT;
  if (seitentext === '') return NICHT_GEFUNDEN;
  const zeichen: string[] = [];
  const karte: number[] = [];
  for (let i = 0; i < seitentext.length; i += 1) {
    if (/\s/.test(seitentext[i])) continue;
    zeichen.push(seitentext[i].toLowerCase());
    karte.push(i);
  }
  const heu = zeichen.join('');
  const zeichenwort = (z: string | undefined) => z !== undefined && /[\p{L}\d]/u.test(z);
  const stellen: { von: number; bis: number }[] = [];
  for (const stelle of alleStellen(heu, nadel)) {
    // Die Grenze im Ausgangstext: dort trennt der Leerraum, der hier fehlt.
    const von = karte[stelle];
    const bis = karte[stelle + nadel.length - 1] + 1;
    if (zeichenwort(seitentext[von - 1]) || zeichenwort(seitentext[bis])) continue;
    stellen.push({ von, bis });
  }
  let schlechteste: Verankerung | null = null;
  for (const { von, bis } of stellen) {
    const { minimum, mittel, anzahl } = sicherheitIm(woerter, von, bis);
    const hier: Verankerung = {
      gesucht: true, gefunden: true, treffer: stellen.length, von, bis, minimum, mittel, woerter: anzahl, weg: 'selbst',
    };
    if (schlechteste === null || (minimum !== null && (schlechteste.minimum === null || minimum < schlechteste.minimum))) {
      schlechteste = hier;
    }
  }
  return schlechteste ?? NICHT_GEFUNDEN;
}

// --- Betraege als Zahl (ADR 0434) ---------------------------------------------

/**
 * Euro und Cent eines gelesenen Betrags, als Ziffernfolgen, oder null, wenn
 * der Wert kein Betrag mit null oder zwei Nachkommastellen ist.
 *
 * Das Dezimalzeichen ist ein Komma oder Punkt vor genau zwei Ziffern am Ende;
 * aus dem Euro-Teil davor fallen die Trenner. "1.560.00", "1.560,00" und
 * "1560.00" geben dasselbe. Gerechnet wird nicht: es sind Zeichen, keine
 * Zahlen (AGENTS.md Regel 1).
 */
export function betragsziffern(wert: string): { euro: string; cent: string } | null {
  const rein = wert.replace(/\s|€|eur(?:o)?|dm/giu, '');
  const m = /^(\d{1,3}(?:[.,'’]\d{3})+|\d+)(?:[.,](\d{2}))?(?:[.,]-{1,2})?$/u.exec(rein);
  if (!m) return null;
  return { euro: m[1].replace(/\D/gu, '').replace(/^0+(?=\d)/u, ''), cent: m[2] ?? '00' };
}

/**
 * Das Muster eines Betrags in jeder ueblichen Schreibweise.
 *
 * Der Euro-Teil in Dreiergruppen von rechts, dazwischen wahlweise Punkt,
 * Hochkomma oder Leerzeichen; dann Punkt oder Komma und die Cent. Ein glatter
 * Betrag steht ausserdem als "730,-" oder "730,--" da, oder ohne Cent direkt
 * vor oder nach Euro- oder Markzeichen. Davor und danach keine weitere Ziffer, wie
 * an jeder Zahlgrenze (`anZahlgrenze`).
 */
function betragsmuster({ euro, cent }: { euro: string; cent: string }): RegExp {
  const gruppen: string[] = [];
  for (let ende = euro.length; ende > 0; ende -= 3) gruppen.unshift(euro.slice(Math.max(0, ende - 3), ende));
  const zahl = gruppen.join("[.'’\\u00a0 ]?");
  const danachKeineZahl = "(?![.,'’]?\\d)";
  const formen = [`${zahl}[.,]${cent}(?!\\d)`];
  if (cent === '00') {
    formen.push(
      `${zahl}[.,]-{1,2}`,
      `${zahl}${danachKeineZahl}(?=\\s?(?:€|eur|dm\\b))`,
      `(?<=(?:€|eur|euro|dm)\\s?)${zahl}${danachKeineZahl}`,
    );
  }
  return new RegExp(`(?<!\\d)(?<!\\d[.,'’])(?:${formen.join('|')})`, 'giu');
}

/**
 * Wo ein gelesener Betrag als Zahl auf der Seite steht. Der letzte Rueckfall
 * eines Betragsfeldes (`Kopffeld.betrag`), wenn weder Ausschnitt noch Wert
 * woertlich zu finden sind.
 *
 * Am 2026-10-28 (#1390) stand die Kaltmiete als "730.00" auf dem Blatt, der
 * Wert kam als "730,00", und der Ausschnitt war umformuliert. Der
 * Zeichenvergleich laesst den Punkt zwischen Ziffern als Tausendertrenner
 * fallen und behaelt das Komma; die beiden fanden sich nie.
 *
 * Mehrere Vorkommen: das schwaechste, wie bei `verankere`.
 */
export function verankereBetrag(seitentext: string, woerter: Wort[], wert: string | null): Verankerung {
  const ziffern = typeof wert === 'string' ? betragsziffern(wert) : null;
  if (ziffern === null || ziffern.euro === '') return NICHT_GESUCHT;
  if (seitentext === '') return NICHT_GEFUNDEN;
  const stellen = [...seitentext.matchAll(betragsmuster(ziffern))]
    .map((m) => ({ von: m.index, bis: m.index + m[0].length }));
  let schlechteste: Verankerung | null = null;
  for (const { von, bis } of stellen) {
    const { minimum, mittel, anzahl } = sicherheitIm(woerter, von, bis);
    const hier: Verankerung = {
      gesucht: true, gefunden: true, treffer: stellen.length, von, bis, minimum, mittel, woerter: anzahl, weg: 'betrag',
    };
    if (schlechteste === null || (minimum !== null && (schlechteste.minimum === null || minimum < schlechteste.minimum))) {
      schlechteste = hier;
    }
  }
  return schlechteste ?? NICHT_GEFUNDEN;
}

// --- Der Ausschnitt mit wenigen abweichenden Zeichen, ADR 0460 ---------------

/** Ab welcher Laenge, in Zeichen der Vergleichsform, ein Ausschnitt unscharf gesucht wird. */
export const UNSCHARF_AB = 30;

/** Wie viele Zeichen je hundert des Ausschnitts abweichen duerfen, abgerundet. */
export const UNSCHARF_JE_HUNDERT = 6;

/** Wie lang die Stuecke der Nadel sind, ueber die die Kandidaten gefunden werden. */
const STUECK = 8;

function nurZiffern(text: string): string {
  return text.replace(/\D/g, '');
}

/**
 * Die Vergleichsform der Seiten, gemerkt. Die unscharfe Suche laeuft je Feld
 * ueber dieselben Seiten, und die Vergleichsform einer Seite kostet mehr als
 * die Suche selbst (gemessen am 2026-11-03: 0,6 ms je Aufruf, fast alles
 * davon hier). Das Ergebnis haengt nur am Text; es aendert keine Antwort.
 */
const GEMERKT = new Map<string, { form: string; karte: number[] }>();

function vergleichsformDerSeite(text: string): { form: string; karte: number[] } {
  const bekannt = GEMERKT.get(text);
  if (bekannt) return bekannt;
  if (GEMERKT.size >= 64) GEMERKT.clear();
  const frisch = vergleichsform(text);
  GEMERKT.set(text, frisch);
  return frisch;
}

/**
 * Das Stueck von `heu`, das `nadel` am naechsten kommt: die kleinste Zahl
 * eingefuegter, weggelassener oder ersetzter Zeichen, und wo das Stueck
 * anfaengt und aufhoert (halboffen). Bei Gleichstand das erste.
 */
function naechstesStueck(heu: string, nadel: string): { abstand: number; von: number; bis: number } {
  const m = nadel.length;
  let vorher = new Int32Array(m + 1);
  let jetzt = new Int32Array(m + 1);
  let anfangVorher = new Int32Array(m + 1);
  let anfangJetzt = new Int32Array(m + 1);
  for (let i = 0; i <= m; i += 1) vorher[i] = i;
  let bestes = { abstand: m, von: 0, bis: 0 };
  for (let j = 1; j <= heu.length; j += 1) {
    // Die Nadel darf an jeder Stelle des Heus anfangen.
    jetzt[0] = 0;
    anfangJetzt[0] = j;
    const zeichen = heu.charCodeAt(j - 1);
    for (let i = 1; i <= m; i += 1) {
      const schraeg = vorher[i - 1] + (nadel.charCodeAt(i - 1) === zeichen ? 0 : 1);
      const fehlt = jetzt[i - 1] + 1;
      const zuviel = vorher[i] + 1;
      if (schraeg <= fehlt && schraeg <= zuviel) {
        jetzt[i] = schraeg;
        anfangJetzt[i] = anfangVorher[i - 1];
      } else if (fehlt <= zuviel) {
        jetzt[i] = fehlt;
        anfangJetzt[i] = anfangJetzt[i - 1];
      } else {
        jetzt[i] = zuviel;
        anfangJetzt[i] = anfangVorher[i];
      }
    }
    if (jetzt[m] < bestes.abstand) bestes = { abstand: jetzt[m], von: anfangJetzt[m], bis: j };
    [vorher, jetzt] = [jetzt, vorher];
    [anfangVorher, anfangJetzt] = [anfangJetzt, anfangVorher];
  }
  return bestes;
}

/**
 * Sucht einen langen Ausschnitt, der in wenigen Zeichen vom Seitentext
 * abweicht. Der letzte Rueckfall des Ausschnitts, ADR 0460.
 *
 * Gemessen am 2026-11-03: wo ein Ausschnitt nicht woertlich zu finden war,
 * hatte das Modell meist ein, zwei Zeichen anders abgeschrieben als die
 * Texterkennung, "generalbevollmaechtigter" gegen "generalbevollmichtigter",
 * "die Kosten des Betriebs" gegen "die Kosten a) des Betriebs". Gefunden ist
 * die Stelle nur, wenn alles zugleich gilt:
 *
 * 1. Der Ausschnitt hat mindestens `UNSCHARF_AB` Zeichen. Bei einem kurzen
 *    aendert ein Zeichen die Bedeutung, ein "x" vor dem falschen Kaestchen.
 * 2. Hoechstens `UNSCHARF_JE_HUNDERT` von hundert Zeichen weichen ab.
 * 3. Die Ziffern sind dieselben, in derselben Reihenfolge. Eine Zahl wird nie
 *    unscharf gelesen; "5.2 die Kosten" findet "4. die Kosten" nicht.
 * 4. Steht der gelesene Wert woertlich im Ausschnitt, steht er woertlich auch
 *    an der Stelle; ein Betrag steht dort als Zahl, ein Datum (JJJJ-MM-TT) in
 *    einer Schreibweise des Blattes. Sonst bekaeme ein gerechneter Betrag den
 *    Rahmen des Satzes, aus dem er gerechnet ist, und ein Zustimmungsdatum
 *    den Rahmen von "Wir bitten Sie, unserem Mieterhoehungsverlangen
 *    zuzustimmen" (gemessen am 2026-11-03).
 *
 * Die Sicherheit ist die der Woerter an der Stelle, wie sonst. Mehrere
 * Stellen mit demselben kleinsten Abstand: die schwaechste, wie bei
 * `verankere`.
 */
export function verankereUnscharf(
  seitentext: string,
  woerter: Wort[],
  ausschnitt: string | null,
  gelesen: { wert: string | null; betrag: string | null },
): Verankerung {
  if (typeof ausschnitt !== 'string' || seitentext === '') return NICHT_GEFUNDEN;
  const nadel = vergleichsform(ausschnitt).form;
  if (nadel.length < UNSCHARF_AB) return NICHT_GEFUNDEN;
  const erlaubt = Math.floor((nadel.length * UNSCHARF_JE_HUNDERT) / 100);
  const { form, karte } = vergleichsformDerSeite(seitentext);

  // Die Kandidaten: wo ein Stueck der Nadel woertlich steht, und wo die Nadel
  // dann anfinge. Anfaenge, die naeher als der erlaubte Abstand beieinander
  // liegen, sind eine Stelle; je Stelle zaehlen die Stuecke, die auf sie zeigen.
  const anfaenge: number[] = [];
  for (let o = 0; o + STUECK <= nadel.length; o += STUECK) {
    for (const p of alleStellen(form, nadel.slice(o, o + STUECK))) anfaenge.push(p - o);
  }
  anfaenge.sort((a, b) => a - b);
  const haufen: { von: number; bis: number; stimmen: number }[] = [];
  for (const a of anfaenge) {
    const letzter = haufen[haufen.length - 1];
    if (letzter && a - letzter.bis <= erlaubt) {
      letzter.bis = a;
      letzter.stimmen += 1;
    } else {
      haufen.push({ von: a, bis: a, stimmen: 1 });
    }
  }
  // Ein abweichendes Zeichen zerstoert hoechstens ein Stueck. Wo weniger
  // Stuecke stehen, als nach den erlaubten Abweichungen bleiben muessen, kann
  // die Nadel nicht stehen, und der teure Vergleich unterbleibt.
  const noetig = Math.max(2, Math.floor(nadel.length / STUECK) - erlaubt);
  const kandidaten = haufen.filter((h) => h.stimmen >= noetig).sort((a, b) => b.stimmen - a.stimmen).slice(0, 5);

  const wertform = typeof gelesen.wert === 'string' ? vergleichsform(gelesen.wert).form : '';
  const wertGilt = wertform !== '' && nadel.includes(wertform);
  const datum = typeof gelesen.wert === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(gelesen.wert.trim()) ? gelesen.wert.trim() : null;
  const ziffern = nurZiffern(nadel);
  const gefunden: { abstand: number; von: number; bis: number }[] = [];
  for (const h of kandidaten) {
    const ab = Math.max(0, h.von - erlaubt);
    const stueck = naechstesStueck(form.slice(ab, Math.min(form.length, h.bis + nadel.length + erlaubt)), nadel);
    if (stueck.abstand > erlaubt) continue;
    let von = ab + stueck.von;
    let bis = ab + stueck.bis;
    while (von < bis && form[von] === ' ') von += 1;
    while (bis > von && form[bis - 1] === ' ') bis -= 1;
    const treffer = form.slice(von, bis);
    if (nurZiffern(treffer) !== ziffern) continue;
    if (wertGilt && !treffer.includes(wertform)) continue;
    const anfang = karte[von];
    const letztes = karte[bis - 1];
    if (!anZahlgrenze(seitentext, anfang, letztes)) continue;
    if (gelesen.betrag !== null && !verankereBetrag(seitentext.slice(anfang, letztes + 1), [], gelesen.betrag).gefunden) continue;
    if (datum !== null && datumImText(seitentext.slice(anfang, letztes + 1), datum) === null) continue;
    if (gefunden.some((g) => g.von === anfang)) continue;
    gefunden.push({ abstand: stueck.abstand, von: anfang, bis: letztes + 1 });
  }
  if (gefunden.length === 0) return NICHT_GEFUNDEN;

  const kleinster = Math.min(...gefunden.map((g) => g.abstand));
  let schlechteste: Verankerung | null = null;
  for (const { von, bis } of gefunden.filter((g) => g.abstand === kleinster)) {
    const { minimum, mittel, anzahl } = sicherheitIm(woerter, von, bis);
    const hier: Verankerung = {
      gesucht: true, gefunden: true, treffer: gefunden.length, von, bis, minimum, mittel, woerter: anzahl, weg: 'unscharf',
    };
    if (schlechteste === null || (minimum !== null && (schlechteste.minimum === null || minimum < schlechteste.minimum))) {
      schlechteste = hier;
    }
  }
  return schlechteste ?? NICHT_GEFUNDEN;
}

/**
 * Wo der Wert selbst innerhalb eines schon gefundenen Ausschnitts steht.
 *
 * Der Ausschnitt des Modells ist oft laenger als der Wert: beim Vermieter
 * reichte er am 2026-09-29 vom Wort "Zwischen" ueber den Namen bis zur
 * Anschrift darunter, und der Rahmen fiel auf die Anschrift, weil sie mehr
 * Zeichen des Ausschnitts deckte. Diese Stelle sagt, welcher Block den Wert
 * traegt (`blockZu` in bloecke.ts). Null heisst: der Wert steht nicht
 * woertlich darin, etwa ein umgerechnetes Datum. Dann gilt der ganze
 * Ausschnitt.
 */
export function stelleImBereich(
  seitentext: string,
  von: number,
  bis: number,
  wert: string | null,
): { von: number; bis: number } | null {
  if (typeof wert !== 'string' || wert.trim() === '' || bis <= von) return null;
  const bereich = seitentext.slice(von, bis);
  const { form, karte } = vergleichsform(bereich);
  const nadel = vergleichsform(wert).form;
  if (nadel === '') return null;
  const erste = stellenIm(bereich, form, karte, nadel)[0];
  return erste ? { von: von + erste.von, bis: von + erste.bis } : null;
}

// --- Ueber ein ganzes Blatt --------------------------------------------------

/**
 * Eine Seite der Anbieterantwort.
 *
 * Nur die zwei Felder, auf die es hier ankommt. Alles Uebrige der Antwort geht
 * diese Datei nichts an.
 */
export type Seite = {
  markdown?: string;
  confidenceScores?: { wordConfidenceScores?: Wort[] };
};

// Verankert wird je Fragebogen des zweiten Durchgangs. Die Einordnung faellt
// heraus: sie liefert eine Dokumentart und eine Begruendung, aber keinen
// gedeuteten Wert, den ein Vermieter nachsehen wuerde. Siehe ADR 0083.

/**
 * Wie der Wert eines Feldes auf dem Blatt steht.
 *
 * `woertlich` (der Normalfall): so, wie er dasteht. Er dient als Rueckfall,
 * wenn der Ausschnitt fehlt, und zeigt dem Rahmen, welche Zeile des
 * Ausschnitts ihn traegt.
 * `kurz`: ebenfalls woertlich, aber zu unbestimmt fuer einen Rueckfall. Eine
 * Zimmerzahl "3" steht auf jeder Seite irgendwo.
 * `gedeutet`: so steht er nicht da. Eine Auswahl wie `unbefristet` oder
 * `wohnen` ist eine Einordnung des Modells; gesucht wird allein der Ausschnitt.
 * `datum`: umgerechnet auf JJJJ-MM-TT. Er steht so nicht da, aber im
 * Ausschnitt steht er in der Schreibweise des Blattes, und nach der sucht der
 * Rahmen.
 */
export type Wertform = 'woertlich' | 'kurz' | 'gedeutet' | 'datum';

/** Woran sich zeigt, dass ein Wert im Ausschnitt steht. Siehe `gestuetzt`. */
export type Stuetze = 'kompakt' | 'ziffern';

/** Ein Kopffeld: ein Schluessel, seine Fundstelle im Schema, sein Wertfeld. */
export type Kopffeld = {
  /** Wie das Feld heisst. Gleiche Benennung wie die Befunde aus pruefung.ts. */
  schluessel: string;
  /** Das Feld im Schema, das den woertlichen Ausschnitt traegt. */
  fundstelle: string;
  /** Das Wertfeld, das als Rueckfall dient, wenn der Ausschnitt fehlt. */
  wert: string;
  /**
   * Das Objekt im Schema, in dem Fundstelle und Wert stehen, etwa
   * `vorauszahlungsaenderung` der eigenen Abrechnung. Ohne Angabe: die oberste
   * Ebene. Ist das Objekt null, gibt es nichts zu suchen. Issue #1530.
   */
  in?: string;
  /**
   * Seit ADR 0492, Punkt 4: der Wert ist der Anfang eines Zeitraums, dessen
   * Ende in diesem Feld steht. Gesucht wird wie der Zeitraum einer Zeile
   * (`zeitraumsuche`): beide Daten oder die Jahresangabe im Ausschnitt.
   */
  zeitraumBis?: string;
  /** Wie der Wert auf dem Blatt steht. Ohne Angabe: `woertlich`. */
  form?: Wertform;
  /**
   * Nur bei `form: 'datum'`: das Datum ist nur klar, wenn Tag, Monat und Jahr
   * an der Stelle stehen. Steht dort nur "im Dezember 2025", bleibt der
   * Rahmen, die Sicherheit ist 0. ADR 0363, Punkt 4; fuer das
   * Rechnungsdatum.
   */
  tagPflicht?: boolean;
  /**
   * Gesetzt, wo der Wert **woertlich im Ausschnitt** stehen muss, um als
   * gelesen zu gelten. Seit ADR 0219 fuer Postleitzahl, Hausnummer, IBAN,
   * E-Mail und Telefon: dort ist die Schreibweise sicher zu vergleichen.
   * Datum und Betrag sind es nicht, sie tragen keine.
   */
  stuetze?: Stuetze;
  /**
   * Die Stuetze darf auch in der Zeile unmittelbar nach dem Ausschnitt
   * stehen. Fuer die Anschrift im Briefkopf einer Mietanpassung oder einer
   * eigenen Abrechnung: dort steht die Postleitzahl unter der Strasse, und
   * nennt das Modell nur die Strassenzeile, war eine richtig gelesene
   * Postleitzahl sonst nicht gefunden. Nicht beim Mietvertrag, der die
   * Anschrift am Stueck erfragt (ADR 0219).
   */
  folgezeile?: true;
  /**
   * Traegt der Ausschnitt den Wert nicht, oder ist er nicht zu finden, sucht
   * sich der Wert selbst auf den Seiten (`verankereSelbst`). Nur fuer einen
   * Wert, der auf dem Blatt eindeutig ist: die IBAN (Issue #920, ADR 0392).
   */
  selbst?: true;
  /**
   * Der Wert ist ein Geldbetrag. Ist weder Ausschnitt noch Wert woertlich zu
   * finden, sucht er sich als Zahl in jeder Schreibweise (`verankereBetrag`,
   * ADR 0434).
   */
  betrag?: true;
};

/** Eine Liste im Schema, deren Zeilen je eine eigene Fundstelle tragen. */
export type Listenfeld = {
  /** Das Feld im Schema, das die Liste traegt. */
  liste: string;
  /** Was vor der laufenden Nummer steht, etwa 'position'. */
  praefix: string;
  /** Was dahinter steht, etwa 'betrag'. Leer heisst: nichts dahinter. */
  nachsatz: string;
  /** Das Feld der Zeile, das als Rueckfall dient. */
  wert: string;
  /**
   * Der Wert ist selbst die Beschriftung der Zeile, etwa die Bezeichnung einer
   * Kostenart: die Zeile ist beschriftet, wenn er dasteht (ADR 0285, Punkt 1a).
   */
  wertIstBeschriftung?: boolean;
  /**
   * Je Zeile ein zweites Feld, der Zeitraum der Zeile: `von` und `bis` sind
   * die beiden Datumsfelder der Zeile (JJJJ-MM-TT), `nachsatz` der Name, unter
   * dem er steht. ADR 0306, "Was der Server dafuer liefert", Issue #793.
   *
   * Das Schema fragt fuer den Zeitraum keinen eigenen Ausschnitt ab; gesucht
   * wird im Ausschnitt der Zeile. Er gilt dort nur als gelesen, wenn **beide**
   * Daten in der Schreibweise des Blattes darin stehen (ein einzelner Tag,
   * `von` gleich `bis`, einmal). Steht der Zeitraum anderswo -- einmal im Kopf
   * fuer alle Zeilen, oder `von` und `bis` getrennt --, hat er keine Stuetze
   * in der Zeile und keine Fundstelle. Ob er dann trotzdem klar sein kann, ist
   * nicht entschieden; bis dahin bleibt er "prüfen".
   */
  zeitraum?: { nachsatz: string; von: string; bis: string };
  /**
   * Je Zeile weitere Felder mit eigener Fundstelle in der Zeile, unter
   * `<praefix>.<n>.<nachsatz>`. Fuer die Abschnittsueberschrift einer
   * Rechnungsposition ('position.2.abschnitt', Issue #1530). Gesucht wird nur,
   * wo der Wert gelesen ist; jede Zeile desselben Abschnitts zeigt auf dieselbe
   * Ueberschrift.
   */
  nebenfelder?: readonly { nachsatz: string; fundstelle: string; wert: string }[];
};

export type Feldtabelle = {
  kopf: readonly Kopffeld[];
  listen: readonly Listenfeld[];
};

/** Kurzform fuer ein Kopffeld, dessen Fundstelle `<feld>_fundstelle` heisst. */
function k(schluessel: string, zusatz: Pick<Kopffeld, 'form' | 'stuetze' | 'tagPflicht' | 'selbst' | 'betrag'> = {}): Kopffeld {
  return { schluessel, fundstelle: `${schluessel}_fundstelle`, wert: schluessel, ...zusatz };
}

/** Ein Geldbetrag, der sich zuletzt als Zahl sucht (ADR 0434). */
const BETRAG = { betrag: true } as const;

/**
 * Die vier Anschriftsfelder, die sich eine Fundstelle teilen.
 *
 * Postleitzahl und Hausnummer tragen eine Stuetze: am 2026-09-29 stand beim
 * Objekt nur "... des Hauses <Strasse> 17 in <Ort>-<Ortsteil>", das Modell
 * lieferte trotzdem eine Postleitzahl, und die Verankerung zaehlte sie als
 * gefunden, weil der gemeinsame Ausschnitt gefunden war. Strasse und Ort
 * tragen keine: "Str." gegen "Strasse" und ein weggelassener Ortsteil sind
 * keine Erfindung, und ein Zeichenvergleich kann das nicht unterscheiden.
 */
function anschrift(imBriefkopf = false, fundstelle = 'anschrift_fundstelle'): Kopffeld[] {
  const folge = imBriefkopf ? { folgezeile: true as const } : {};
  return [
    { schluessel: 'objekt_strasse', fundstelle, wert: 'objekt_strasse' },
    { schluessel: 'objekt_hausnummer', fundstelle, wert: 'objekt_hausnummer', stuetze: 'kompakt', ...folge },
    { schluessel: 'objekt_plz', fundstelle, wert: 'objekt_plz', stuetze: 'kompakt', ...folge },
    { schluessel: 'objekt_ort', fundstelle, wert: 'objekt_ort' },
  ];
}

/**
 * Welches Feld welche Fundstelle traegt, je Fragebogen.
 *
 * Die Schluessel sind dieselben wie bei den Befunden aus pruefung.ts, also
 * 'lieferant', 'position.2.betrag' oder 'einheitsbetrag.3'. So lassen sich
 * Gegenrechnung und Verankerung nebeneinanderlegen, ohne eine dritte
 * Benennung einzufuehren.
 *
 * Diese Tabelle wird **nicht** aus den Schemadateien abgeleitet, obwohl sie
 * dieselbe Auskunft traegt. Drei Stellen passen nicht aufeinander, und wer sie
 * ableitet, muss sie trotzdem von Hand nennen: die Anschrift hat **eine**
 * Fundstelle fuer **vier** Wertfelder, `wohnflaeche_fundstelle` gehoert zu
 * `wohnflaeche_m2`, und die Listenschluessel stehen im Singular, weil die
 * Befunde es so halten. Ein Test in `__tests__/verankerung.test.ts` haelt die
 * Tabelle stattdessen gegen die Schemata: keine Fundstelle darf fehlen.
 */
export const FELDTABELLEN: Record<Lesebogen, Feldtabelle> = {
  rechnung: {
    // `ust_satz` steht hier nicht mehr. Das Schema fragt seit ADR 0056 keinen
    // einzelnen Steuersatz mehr ab, sondern `steueraufteilung` ohne
    // Fundstelle; die Verankerung meldete fuer dieses Feld seither bei jedem
    // modellgelesenen Beleg "nicht gesucht". `zahlbetrag` ist dafuer
    // dazugekommen: seine Fundstelle steht im Schema und wurde nie geholt.
    kopf: [
      k('lieferant'),
      k('empfaenger'),
      k('rechnungsnummer'),
      // Nur an einem Bescheid gefuellt (ADR 0314).
      k('kassenzeichen'),
      // Seit ADR 0363 als Datum: gesucht in der Schreibweise des Blattes und
      // nur klar mit Tag. Bis zum 2026-10-14 `woertlich` mit dem Wert
      // JJJJ-MM-TT als Rueckfall, den kein Papier traegt -- drei von sieben
      // Rechnungsdaten hatten am 2026-10-12 deshalb keinen Rahmen (#1038).
      k('rechnungsdatum', { form: 'datum', tagPflicht: true }),
      k('nettobetrag'),
      k('bruttobetrag'),
      k('zahlbetrag'),
      // Seit ADR 0379: die Lohnkosten der ganzen Rechnung, wenn das Blatt sie
      // als einen Betrag nennt. Das Wertfeld heisst anders als die Fundstelle.
      { schluessel: 'lohnkosten', fundstelle: 'lohnkosten_fundstelle', wert: 'lohnkosten_gesamt' },
      // Seit ADR 0475: Ueberschrift, Gewerk im Briefkopf, Wohnung der ganzen
      // Rechnung und der Zahlvermerk, dessen Wertfeld anders heisst.
      k('ueberschrift'),
      // Seit ADR 0484: der Betreff mit dem Satz zur Leistung. Eine Kostenart
      // aus ihm ist nur klar, wenn seine Stelle klar gelesen ist.
      k('betreff'),
      // Seit ADR 0492: der Leistungszeitraum des ganzen Dokuments aus dem
      // Kopf, gemessen wie der Zeitraum einer Zeile.
      { schluessel: 'leistungszeitraum', fundstelle: 'leistungszeitraum_fundstelle', wert: 'leistungszeitraum_von', zeitraumBis: 'leistungszeitraum_bis' },
      k('gewerk_briefkopf'),
      k('wohnung'),
      { schluessel: 'gezahlt', fundstelle: 'gezahlt_fundstelle', wert: 'gezahlt_betrag' },
    ],
    listen: [
      // Der Zeitraum unter 'position.2.zeitraum', wie der Befund aus
      // pruefung.ts und der Schluessel in ADR 0306 (Issue #793).
      {
        liste: 'positionen', praefix: 'position', nachsatz: 'betrag', wert: 'betrag',
        zeitraum: { nachsatz: 'zeitraum', von: 'leistungszeitraum_von', bis: 'leistungszeitraum_bis' },
        // Seit Issue #1530 die Ueberschrift des Abschnitts, unter dem die
        // Zeile steht ('position.2.abschnitt'). Ihre Fundstelle fragt das
        // Schema seit ADR 0319 ab; gesucht wurde sie nie.
        nebenfelder: [
          { nachsatz: 'abschnitt', fundstelle: 'abschnitt_fundstelle', wert: 'abschnitt' },
          // Seit ADR 0475 die Wohnung der Zeile, 'position.2.wohnung'.
          { nachsatz: 'wohnung', fundstelle: 'wohnung_fundstelle', wert: 'wohnung' },
        ],
      },
      // Seit ADR 0319: die Zwischensummen des Blattes, 'zwischensumme.1'.
      // Ihr Betrag ist ein Pruefwert, deshalb zaehlt seine Sicherheit wie die
      // jedes anderen Betrags.
      { liste: 'zwischensummen', praefix: 'zwischensumme', nachsatz: '', wert: 'betrag' },
      // Seit ADR 0400 je Abzug ein Eintrag mit Fundstelle, 'bereits_gezahlt.1'.
      // Die Summe bildet `bereitsGezahltAus` (pruefung.ts); verankert wird
      // jeder einzelne Betrag, wie er dasteht. Bei aelteren Lesungen ist das
      // Feld ein einzelner Wert und keine Liste, dann entsteht hier nichts.
      { liste: 'bereits_gezahlt', praefix: 'bereits_gezahlt', nachsatz: '', wert: 'betrag' },
    ],
  },

  messdienstabrechnung: {
    // Seit ADR 0447 auch Datum und Nummer, gesucht wie bei der Rechnung.
    kopf: [k('lieferant'), k('rechnungsnummer'), k('rechnungsdatum', { form: 'datum', tagPflicht: true })],
    listen: [
      // Singular und ohne Nachsatz, wie `pruefeMessdienst` seine Befunde
      // benennt: 'einheitsbetrag.3'.
      { liste: 'gesamtkosten', praefix: 'gesamtkosten', nachsatz: '', wert: 'betrag' },
      // Seit ADR 0360 (Folgen 2026-10-14) die Unterposten der Gesamtkosten:
      // 'gesamtkostenposten.2'. Verankert wie jeder gelesene Betrag, verteilt
      // wird aus ihnen nichts.
      { liste: 'gesamtkosten_posten', praefix: 'gesamtkostenposten', nachsatz: '', wert: 'betrag' },
      { liste: 'einheitsbetraege', praefix: 'einheitsbetrag', nachsatz: '', wert: 'betrag' },
      // Seit ADR 0403 die Lohnkosten nach § 35a je Wohnung (Promess):
      // 'lohnkosten35a.2', verankert am Lohnanteil des Nutzers, dem Betrag,
      // der in den Brief geht (lib/messdienstlohn.ts).
      { liste: 'lohnkosten_35a', praefix: 'lohnkosten35a', nachsatz: '', wert: 'lohnanteil_nutzer' },
      // Seit ADR 0324 die Personen, an die ein Einzelblatt geht: 'nutzer.1'.
      { liste: 'nutzer', praefix: 'nutzer', nachsatz: '', wert: 'nachname' },
    ],
  },

  mietvertrag: {
    kopf: [
      k('vermieter'),
      // Eine Fundstelle, vier Felder: das Schema fragt die Anschrift als einen
      // Ausschnitt ab, weil sie auf dem Blatt in einer Zeile steht. Die vier
      // Felder bekommen deshalb dieselbe Stelle und dieselbe Sicherheit. Das
      // ist eine Naeherung — eine verlesene Hausnummer zieht die Strasse mit
      // herunter. Der Rueckfall auf den eigenen Wert trennt sie wieder, wo er
      // greift. Postleitzahl und Hausnummer muessen im Ausschnitt stehen,
      // siehe `anschrift`.
      ...anschrift(),
      k('einheit_lage'),
      // Seit ADR 0507 das Haus als Mietgegenstand, wenn das ganze Haus
      // vermietet ist: der Rahmen zeigt auf „Vermietet wird das … Haus“.
      k('mietgegenstand_haus'),
      // Zimmer und Nutzung haben seit ADR 0219 eine eigene Fundstelle. Vorher
      // liehen sie sich die der Lage, und der Rahmen zeigte auf eine Zeile,
      // in der sie nicht standen.
      k('zimmer', { form: 'kurz' }),
      k('nutzungsart', { form: 'gedeutet' }),
      // Der Befund heisst 'wohnflaeche_m2', die Fundstelle 'wohnflaeche_fundstelle'.
      { schluessel: 'wohnflaeche_m2', fundstelle: 'wohnflaeche_fundstelle', wert: 'wohnflaeche_m2' },
      k('mietbeginn', { form: 'datum' }),
      k('mietende', { form: 'datum' }),
      // Das Kreuz bei "auf unbestimmte Zeit" oder die gestrichene Befristung.
      // Der Wert ist eine Einordnung, gesucht wird allein die Zeile.
      k('befristung', { form: 'gedeutet' }),
      k('kaltmiete', BETRAG),
      k('vorauszahlung_betriebskosten', BETRAG),
      k('vorauszahlung_heizkosten', BETRAG),
      k('gesamtmiete', BETRAG),
      k('waehrung', { form: 'gedeutet' }),
      k('kaution', BETRAG),
      // Steht die Nummer nicht im Ausschnitt, sucht sie sich selbst (#920).
      k('mieter_iban', { stuetze: 'kompakt', selbst: true }),
      k('mieter_email', { stuetze: 'kompakt' }),
      // Ziffern, weil dieselbe Nummer mit Bindestrich, Schraegstrich oder
      // Leerzeichen geschrieben wird.
      k('mieter_telefon', { stuetze: 'ziffern' }),
      k('personenzahl_bei_einzug', { form: 'kurz' }),
    ],
    listen: [
      { liste: 'mieter', praefix: 'mieter', nachsatz: '', wert: 'nachname' },
      // Seit Issue #96 je mitvermietete Sache eine Zeile: 'mietsache.1',
      // 'mietsache.2', wie die Befunde aus `pruefeMietvertrag`. Rueckfall ist
      // der Betrag, denn er ist das, was auf der Zeile steht.
      { liste: 'mietsachen', praefix: 'mietsache', nachsatz: '', wert: 'betrag' },
      // Seit #787 ein Abstellplatz ohne eigenen Preis: 'ohne_preis.1' wie in
      // `ohnePreisAus`. Einen Betrag gibt es nicht; gesucht wird die Stelle.
      { liste: 'mitvermietet_ohne_preis', praefix: 'ohne_preis', nachsatz: '', wert: 'fundstelle', wertIstBeschriftung: true },
      // Seit ADR 0339 das Wohnungszubehoer im Freitext: 'zubehoer.1' ... Gesucht
      // wird der Wortlaut; er ist das, was auf dem Blatt steht.
      { liste: 'wohnungszubehoer', praefix: 'zubehoer', nachsatz: '', wert: 'wortlaut' },
      { liste: 'umlagevereinbarung', praefix: 'umlagevereinbarung', nachsatz: '', wert: 'text', wertIstBeschriftung: true },
      { liste: 'verteilerschluessel', praefix: 'verteilerschluessel', nachsatz: '', wert: 'kostenart_text' },
    ],
  },

  mietanpassung: {
    kopf: [
      k('vermieter'),
      // Eine Fundstelle fuer vier Felder, wie beim Vertrag, mit derselben
      // Stuetze fuer Postleitzahl und Hausnummer. Im Briefkopf darf sie in
      // der Zeile unter dem Ausschnitt stehen.
      ...anschrift(true),
      k('einheit_lage'),
      k('schreiben_datum'),
      k('gilt_ab'),
      k('kaltmiete_alt', BETRAG),
      k('kaltmiete_neu', BETRAG),
      k('vorauszahlung_betriebskosten_alt', BETRAG),
      k('vorauszahlung_betriebskosten_neu', BETRAG),
      k('vorauszahlung_heizkosten_alt', BETRAG),
      k('vorauszahlung_heizkosten_neu', BETRAG),
      k('gesamtmiete_alt', BETRAG),
      k('gesamtmiete_neu', BETRAG),
      // Seit ADR 0226: "um 50,00 EUR auf 590,00 EUR".
      k('erhoehung_betrag', BETRAG),
      // Die Zustimmung: das Datum ist der Wert, die Fundstelle heisst anders.
      { schluessel: 'zustimmung_datum', fundstelle: 'zustimmung_fundstelle', wert: 'zustimmung_datum' },
    ],
    listen: [
      { liste: 'mieter', praefix: 'mieter', nachsatz: '', wert: 'nachname' },
      // Seit ADR 0479: die mitvermieteten Sachen, neu und alt, wie die
      // Befunde aus pruefung.ts ('mietsache.1.neu', 'mietsache.1.alt').
      {
        liste: 'mietsachen', praefix: 'mietsache', nachsatz: 'neu', wert: 'betrag_neu',
        nebenfelder: [{ nachsatz: 'alt', fundstelle: 'betrag_alt_fundstelle', wert: 'betrag_alt' }],
      },
    ],
  },

  eigene_abrechnung: {
    kopf: [
      // Der Absender traegt den Riegel gegen die Verwechslung mit dem
      // Messdienstpaket (ADR 0098). Er ist damit das Feld, dessen Sicherheit
      // am meisten zaehlt: eine schlecht gelesene Absenderzeile heisst, dass
      // die Gegenprobe nichts wert war.
      k('absender'),
      // Eine Fundstelle, vier Felder, wie beim Vertrag; die Stuetze darf wie
      // bei der Mietanpassung in der Zeile darunter stehen.
      ...anschrift(true),
      { schluessel: 'einheit_bezeichnung', fundstelle: 'einheit_fundstelle', wert: 'einheit_bezeichnung' },
      // Eine Fundstelle fuer beide Datumsfelder: der Zeitraum steht auf dem
      // Blatt in einer Zeile.
      //
      // Und **ein** Schluessel, derselbe, unter dem `pruefeEigeneAbrechnung`
      // seinen Befund ablegt. Bis zum 2026-09-20 standen hier
      // `abrechnungszeitraum_von` und `_bis`, waehrend der Befund
      // `abrechnungszeitraum` hiess; die Oberflaeche musste die beiden
      // aufeinander abbilden und fuehrte damit genau die dritte Benennung ein,
      // die der Kommentar an `fundstellen` zu vermeiden versprach.
      // → Issue #116, ADR 0146
      //
      // Der Rueckfall nimmt das Von-Datum: steht die Zeile nicht als Ganzes im
      // Text, ist das linke Ende das, was sich wiederfinden laesst.
      { schluessel: 'abrechnungszeitraum', fundstelle: 'zeitraum_fundstelle', wert: 'abrechnungszeitraum_von' },
      // ADR 0272: der Zeitraum dieses Mieters, wenn das Blatt einen eigenen nennt.
      { schluessel: 'nutzungszeitraum', fundstelle: 'nutzungszeitraum_fundstelle', wert: 'nutzungszeitraum_von' },
      { schluessel: 'gesamtflaeche', fundstelle: 'gesamtflaeche_fundstelle', wert: 'gesamtflaeche' },
      // Seit ADR 0456 die uebrigen Kopfzeilen des Pruefbildschirms, unter
      // dessen Schluesseln. Ohne Fundstelle wurde keine davon je klar. Die
      // Zahlen sind kurz und tragen deshalb eine Stuetze: eine "6", die nicht
      // im Ausschnitt steht, gehoert zu einer anderen Angabe. Personen und
      // Einheiten suchen sich nicht als Wert allein (`kurz`).
      k('erstellt_am', { form: 'datum', tagPflicht: true }),
      { schluessel: 'personen_gesamt', fundstelle: 'gesamt_personen_fundstelle', wert: 'gesamt_personen', form: 'kurz', stuetze: 'kompakt' },
      k('einheiten_gesamt', { form: 'kurz', stuetze: 'kompakt' }),
      k('bezugsgroesse_einheit', { stuetze: 'kompakt' }),
      // ADR 0279: die Kosten dieser Wohnung zusammen, fuer die Zusammenfassung.
      k('gesamtkosten'),
      k('vorauszahlung'),
      k('saldo'),
      // Seit Issue #1530 drei Fundstellen, die das Schema laengst abfragte und
      // nie gesucht wurden. Die Miteigentumsanteile des Hauses (ADR 0230,
      // #735), unter dem Namen ihres Wertes wie die Gesamtflaeche.
      // Seit ADR 0456 teilen sich die Anteile des Hauses und der Einheit diese
      // eine Fundstelle, wie die Anschrift ihre, und jeder braucht seine Zahl
      // darin: der Ausschnitt ist oft nur "Ihre Miteigentumsanteile 207,00".
      { schluessel: 'miteigentumsanteile_gesamt', fundstelle: 'miteigentumsanteile_fundstelle', wert: 'miteigentumsanteile_gesamt', stuetze: 'kompakt' },
      { schluessel: 'miteigentumsanteil_einheit', fundstelle: 'miteigentumsanteile_fundstelle', wert: 'miteigentumsanteil_einheit', form: 'kurz', stuetze: 'kompakt' },
      // Das Konto des Vermieters (ADR 0369), unter dem Namen, den die
      // Vollstaendigkeitspruefung fuehrt. Gesucht wie die IBAN des Mieters im
      // Vertrag: die Nummer muss im Ausschnitt stehen, und steht sie dort
      // nicht, sucht sie sich selbst (#920).
      { schluessel: 'zahlungskonto', fundstelle: 'zahlungskonto_fundstelle', wert: 'zahlungskonto_iban', stuetze: 'kompakt', selbst: true },
      // Die Aenderung der monatlichen Vorauszahlung (ADR 0325) steht in einem
      // eigenen Objekt: ihr Satz mit alt und neu, am neuen Betrag fuer die
      // Betriebskosten, und der Tag, ab dem sie gilt.
      { schluessel: 'vorauszahlungsaenderung', in: 'vorauszahlungsaenderung', fundstelle: 'fundstelle', wert: 'vorauszahlung_betriebskosten_neu', betrag: true },
      { schluessel: 'vorauszahlungsaenderung.gilt_ab', in: 'vorauszahlungsaenderung', fundstelle: 'gilt_ab_fundstelle', wert: 'gilt_ab', form: 'datum' },
    ],
    listen: [
      // Singular, wie `pruefeEigeneAbrechnung` seine Befunde benennt:
      // 'kostenart.3'. Der Rueckfall ist der woertliche Text und nicht der
      // Betrag: eine Zeile ohne Betrag gibt es, eine ohne Bezeichnung nicht.
      { liste: 'kostenarten', praefix: 'kostenart', nachsatz: '', wert: 'kostenart_text', wertIstBeschriftung: true },
      // Seit ADR 0324 die Personen, an die die Abrechnung geht: 'mieter.1'.
      { liste: 'mieter', praefix: 'mieter', nachsatz: '', wert: 'nachname' },
      // Seit ADR 0400 die getrennt genannten Vorauszahlungen,
      // 'vorauszahlungsteil.1'. Ist ihre Summe die Vorauszahlung, ist sie klar,
      // wenn jeder Teil klar ist (`summeKlar`, lib/lesezustand.ts).
      { liste: 'vorauszahlungen', praefix: 'vorauszahlungsteil', nachsatz: '', wert: 'betrag' },
    ],
  },
};

/** Die Kopffeldnamen des Rechnungsbogens. Steht hier fuer die Tests. */
export const KOPFFELDER: readonly string[] = FELDTABELLEN.rechnung.kopf.map((f) => f.schluessel);

/**
 * Kopffelder, die nur noch in aelteren Lesungen stehen. Das Schema fragt sie
 * nicht mehr ab, und `FELDTABELLEN` haelt sich an das Schema (der Test in
 * `__tests__/verankerung.test.ts`). Eine Lesung von davor traegt sie aber, und
 * ihre Fundstelle soll weiter einen Rahmen haben: schon gelesene Vertraege
 * werden nicht neu gelesen (Entscheidung von Lasse vom 2026-09-30).
 *
 * Gesucht wird ein solches Feld nur, wenn seine Fundstelle in der Lesung
 * steht; eine neuere Lesung hat sie nicht und bekommt keinen Eintrag.
 */
export const AELTERE_KOPFFELDER: Partial<Record<Lesebogen, readonly Kopffeld[]>> = {
  // Die eine sonstige Miete, bis Issue #96 sie zur Liste `mietsachen` machte.
  mietvertrag: [k('sonstige_miete')],
};

/** Die Seiten aus einer Anbieterantwort, oder keine. */
export function seitenAus(rohantwort: unknown): Seite[] {
  const seiten = (rohantwort as { pages?: unknown } | null | undefined)?.pages;
  return Array.isArray(seiten) ? (seiten as Seite[]) : [];
}

/** Was zu einem Feld zu suchen ist. Siehe `feldsuchen`. */
export type Feldsuche = {
  schluessel: string;
  /** Die Fundstelle aus dem Schema. */
  ausschnitt: string | null;
  /** Der Wert selbst, gesucht, wenn der Ausschnitt fehlt oder nicht zu finden ist. */
  rueckfall: string | null;
  /**
   * Der Wert, wo er woertlich dasteht. Der Rahmen sucht ihn im gefundenen
   * Ausschnitt und nimmt den Block, der ihn traegt (ADR 0219).
   */
  wert: string | null;
  /**
   * Der Wert braucht eine woertliche Stuetze im Ausschnitt und hat keine: er
   * gilt als nicht gelesen. Gesucht wird dann weder der Ausschnitt noch der
   * Wert — der Wert staende sonst womoeglich an einer fremden Stelle, bei der
   * Postleitzahl etwa in der Anschrift des Vermieters.
   */
  ohneStuetze: boolean;
  /**
   * Gesetzt, wo die fehlende Stuetze noch in der Zeile unter dem Ausschnitt
   * stehen darf (`Kopffeld.folgezeile`): wie sie dort zu pruefen ist.
   * `verankereMitFolgezeile` sieht nach.
   */
  stuetzeInFolgezeile: Stuetze | null;
  /** Aus `Listenfeld.wertIstBeschriftung`; bei Kopffeldern falsch. */
  wertIstBeschriftung?: boolean;
  /**
   * Der Wert, der sich selbst sucht, wenn Ausschnitt und Stuetze nicht
   * tragen (`Kopffeld.selbst`, `verankereSelbst`). Issue #920.
   */
  selbst?: string;
  /** Der Betrag, der sich zuletzt als Zahl sucht (`Kopffeld.betrag`, ADR 0434). */
  betrag?: string;
  /**
   * Ein Datum (JJJJ-MM-TT), das auf der Seite in ihrer Schreibweise gesucht
   * wird, wenn der Ausschnitt fehlt, nicht zu finden ist oder es nicht
   * traegt (ADR 0363, Punkt 3 und 6). Das ist der Rueckfall fuer Daten.
   */
  datum?: string;
  /** Mit `datum`: auch dieses Datum muss auf der Seite stehen, das Ende eines Zeitraums. */
  datumBis?: string;
  /**
   * Der Ausschnitt traegt kein vollstaendiges Datum, und an ihm steht dann
   * die Sicherheit 0 (ADR 0363, Punkt 4). Gilt nur, wenn `datum` auf der
   * Seite nicht gefunden wird.
   */
  ohneTag?: boolean;
  /**
   * Die Jahreszahl einer Jahresangabe ("Für Jahr 2025"). Die Sicherheit ist
   * dann die der Zahl (`sicherheitDesJahres`), nicht die der ganzen Zeile.
   * ADR 0363, Punkt 5.
   */
  jahr?: string;
  /**
   * Mit `jahr`: der Wert der Zeile (ihr Betrag). Steht der Ausschnitt so
   * nicht auf der Seite, wird die Zeile ueber ihn gefunden (`jahrAnDerZeile`).
   */
  zeilenwert?: string;
};

/**
 * Was zu jedem Feld eines gelesenen Blattes zu suchen ist.
 *
 * Ein Eintrag je Schluessel, in derselben Benennung wie die Befunde aus
 * pruefung.ts. `ausschnitt` ist die Fundstelle aus dem Schema, `rueckfall` der
 * gedeutete Wert selbst.
 *
 * Herausgeloest, damit `verankereGelesenes` und die Blockbruecke in
 * `bloecke.ts` **dieselben** Schluessel bilden. Zwei Schleifen ueber dieselbe
 * Tabelle waeren zwei Orte, an denen ein Listenschluessel anders zusammengesetzt
 * werden kann — und die Abweichung faellt erst auf, wenn ein Rahmen am falschen
 * Feld haengt. Aus demselben Grund steht hier, und nur hier, ob ein Wert seine
 * Stuetze im Ausschnitt hat.
 */
export function feldsuchen(
  bogen: Lesebogen,
  gelesen: Record<string, unknown> | null | undefined,
): Feldsuche[] {
  if (!gelesen) return [];
  const tabelle = FELDTABELLEN[bogen];
  const alsText = (wert: unknown): string | null => (typeof wert === 'string' ? wert : null);
  const gesucht: Feldsuche[] = [];

  const aeltere = (AELTERE_KOPFFELDER[bogen] ?? []).filter((f) => f.fundstelle in gelesen);
  for (const feld of [...tabelle.kopf, ...aeltere]) {
    const quelle = feld.in === undefined ? gelesen : gelesen[feld.in];
    if (quelle === null || typeof quelle !== 'object' || Array.isArray(quelle)) continue;
    const ausschnitt = alsText((quelle as Record<string, unknown>)[feld.fundstelle]);
    const wert = alsText((quelle as Record<string, unknown>)[feld.wert]);
    if (feld.zeitraumBis !== undefined) {
      const ort = quelle as Record<string, unknown>;
      const zeitraum = zeitraumsuche('', 0, { nachsatz: '', von: feld.wert, bis: feld.zeitraumBis },
        { [feld.wert]: ort[feld.wert], [feld.zeitraumBis]: ort[feld.zeitraumBis], fundstelle: ausschnitt });
      // Ohne Datum nicht gelesen, wie jedes andere Kopffeld ohne Wert.
      gesucht.push(zeitraum !== null ? { ...zeitraum, schluessel: feld.schluessel } : {
        schluessel: feld.schluessel, ausschnitt, rueckfall: null, wert: null, ohneStuetze: false, stuetzeInFolgezeile: null,
      });
      continue;
    }
    const form = feld.form ?? 'woertlich';
    const ohneStuetze = feld.stuetze !== undefined
      && wert !== null && wert.trim() !== ''
      && ausschnitt !== null && ausschnitt.trim() !== ''
      && !gestuetzt(feld.stuetze, wert, ausschnitt);
    // Ein Datum steht im Ausschnitt so, wie es auf dem Blatt steht. Der Rahmen
    // sucht diese Schreibweise, nicht die umgerechnete.
    const alsDatum = form === 'datum' && wert !== null && ausschnitt !== null
      ? datumImText(ausschnitt, wert.trim())
      : null;
    // Ein Datum mit Tagpflicht sucht sich in der Schreibweise des Blattes,
    // wo der Ausschnitt es nicht traegt (ADR 0363, Punkt 3 und 4).
    const datumssuche = feld.tagPflicht === true && form === 'datum' && wert !== null && wert.trim() !== ''
      ? { datum: wert.trim(), ...(alsDatum === null && ausschnitt !== null && ausschnitt.trim() !== '' ? { ohneTag: true } : {}) }
      : {};
    gesucht.push({
      schluessel: feld.schluessel,
      ausschnitt,
      rueckfall: form === 'woertlich' ? wert : null,
      wert: form === 'gedeutet' ? null : form === 'datum' ? alsDatum : wert,
      ohneStuetze,
      stuetzeInFolgezeile: ohneStuetze && feld.folgezeile ? (feld.stuetze ?? null) : null,
      ...datumssuche,
      ...(feld.selbst === true && wert !== null && wert.trim() !== '' ? { selbst: wert } : {}),
      ...(feld.betrag === true && wert !== null && wert.trim() !== '' ? { betrag: wert } : {}),
    });
  }

  for (const feld of tabelle.listen) {
    const zeilen = Array.isArray(gelesen[feld.liste]) ? (gelesen[feld.liste] as unknown[]) : [];
    const kopf = feld.zeitraum ? zeitraumImKopf(feld.zeitraum, zeilen.map((z) => (z ?? {}) as Record<string, unknown>)) : null;
    zeilen.forEach((z, i) => {
      const zeile = (z ?? {}) as Record<string, unknown>;
      const wert = alsText(zeile[feld.wert]);
      gesucht.push({
        schluessel: feld.nachsatz === ''
          ? `${feld.praefix}.${i + 1}`
          : `${feld.praefix}.${i + 1}.${feld.nachsatz}`,
        ausschnitt: alsText(zeile.fundstelle),
        rueckfall: wert,
        wert,
        ohneStuetze: false,
        stuetzeInFolgezeile: null,
        wertIstBeschriftung: feld.wertIstBeschriftung === true,
      });
      const zeitraum = feld.zeitraum ? zeitraumsuche(feld.praefix, i + 1, feld.zeitraum, zeile, kopf, wert) : null;
      if (zeitraum !== null) gesucht.push(zeitraum);
      for (const neben of feld.nebenfelder ?? []) {
        const nebenwert = alsText(zeile[neben.wert]);
        if (nebenwert === null || nebenwert.trim() === '') continue;
        gesucht.push({
          schluessel: `${feld.praefix}.${i + 1}.${neben.nachsatz}`,
          ausschnitt: alsText(zeile[neben.fundstelle]),
          rueckfall: nebenwert,
          wert: nebenwert,
          ohneStuetze: false,
          stuetzeInFolgezeile: null,
        });
      }
    });
  }

  return gesucht;
}

/**
 * Was zum Zeitraum einer Zeile zu suchen ist. Siehe `Listenfeld.zeitraum`.
 *
 * Ohne Datum gibt es nichts zu suchen, und es entsteht kein Eintrag: eine
 * Zeile ohne Zeitraum zaehlt in der Zusammenfassung der Messlaeufe so wenig
 * mit wie vor dem 2026-10-07. Mit Datum ist der Ausschnitt der Zeile
 * die Stelle, und der Wert ist das Datum des Anfangs in der Schreibweise des
 * Blattes, damit der Rahmen den Block nimmt, der es traegt. Steht nicht
 * jedes der beiden Daten im Ausschnitt, fehlt die Stuetze: gelesen, aber
 * nicht an dieser Stelle (ADR 0219). Ein Zeitraum mit nur einem Ende ist
 * unvollstaendig, wie der Befund in pruefung.ts sagt, und hat ebenfalls
 * keine.
 */
function zeitraumsuche(
  praefix: string,
  nummer: number,
  feld: NonNullable<Listenfeld['zeitraum']>,
  zeile: Record<string, unknown>,
  /** Der Zeitraum, der fuer alle Zeilen im Kopf steht (`zeitraumImKopf`), oder null. */
  kopf: { von: string; bis: string } | null = null,
  /** Der Wert der Zeile, ihr Betrag: an ihm wird die Zeile einer Jahresangabe gefunden. */
  zeilenwert: string | null = null,
): Feldsuche | null {
  const text = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w.trim() : null);
  const schluessel = `${praefix}.${nummer}.${feld.nachsatz}`;
  const von = text(zeile[feld.von]);
  const bis = text(zeile[feld.bis]);
  const ausschnitt = text(zeile.fundstelle);
  if (von === null && bis === null) return null;
  const angaben = ausschnitt === null ? [] : datumsangaben(ausschnitt);
  const imAusschnitt = (iso: string | null) => (iso === null ? null : angaben.find((d) => istDasselbeDatum(d, iso)) ?? null);
  const anfang = imAusschnitt(von);
  const gestuetzt = anfang !== null && imAusschnitt(bis) !== null;

  // Eine Jahresangabe ("Für Jahr 2025"): der Zeitraum ist das ganze Jahr, und
  // das Jahr steht an der Zeile. Die Daten setzt der Code nicht, er prueft
  // sie: vom 01.01. bis zum 31.12. desselben Jahres (ADR 0363, Punkt 5).
  const jahr = !gestuetzt && ausschnitt !== null ? ganzesJahr(von, bis) : null;
  if (jahr !== null && stehtAlsJahr(jahr, ausschnitt as string)) {
    return {
      schluessel, ausschnitt, rueckfall: null, wert: jahr, ohneStuetze: false, stuetzeInFolgezeile: null, jahr,
      ...(zeilenwert !== null && zeilenwert.trim() !== '' ? { zeilenwert: zeilenwert.trim() } : {}),
    };
  }

  // Ein Zeitraum, der fuer alle Zeilen einmal im Kopf steht: dort gesucht, in
  // der Schreibweise des Blattes (ADR 0363, Punkt 6).
  if (!gestuetzt && kopf !== null && von === kopf.von && bis === kopf.bis) {
    return {
      schluessel, ausschnitt: null, rueckfall: null, wert: null, ohneStuetze: false, stuetzeInFolgezeile: null,
      datum: kopf.von, datumBis: kopf.bis,
    };
  }

  return {
    schluessel,
    ausschnitt,
    rueckfall: null,
    wert: anfang?.text ?? null,
    // Ohne Ausschnitt gibt es nichts, worin die Stuetze stehen koennte, und
    // keinen Rueckfall: dann wie bei einem Kopffeld ohne Ausschnitt nicht
    // gesucht statt "nicht gefunden".
    ohneStuetze: ausschnitt !== null && !gestuetzt,
    stuetzeInFolgezeile: null,
  };
}

/**
 * Die Zeile einer Jahresangabe, gefunden an ihrem Betrag (ADR 0363, Punkt 5).
 *
 * Das Modell setzt Spaltenkopf und Zelle zur Fundstelle zusammen ("Grundsteuer
 * | Für Jahr 2025 | Steuer 975,81 EUR"); auf dem Blatt steht "Für Jahr" im
 * Kopf der Tabelle und "2025" in der Zeile (Lauf vom 2026-10-12, #1038). Also
 * wird die Zeile ueber ihren Betrag gesucht, und das Jahr muss in ihr stehen.
 * In einer Tabelle darf es auch in einer Zeile darueber stehen, solange die
 * Tabelle nicht endet: eine Zelle, die ueber zwei Zeilen reicht, steht im
 * Text nur in der ersten. Die Kopfzeile und die Trennzeile zaehlen nicht.
 */
function jahrAnDerZeile(
  text: string,
  woerter: Wort[],
  jahr: string,
  zeilenwert: string,
): { anker: Verankerung; sicherheit: number | null } | null {
  const zeileUm = (stelle: number) => {
    const anfang = text.lastIndexOf('\n', stelle - 1) + 1;
    const ende = text.indexOf('\n', stelle);
    return { anfang, ende: ende < 0 ? text.length : ende };
  };
  const tabellenzeile = (z: string) => z.trimStart().startsWith('|');
  const trennzeile = (z: string) => /^\s*\|\s*:?-{3,}/.test(z);
  for (const v of alleVerankerungen(text, woerter, zeilenwert)) {
    if (v.von === null || v.bis === null) continue;
    const eigene = zeileUm(v.von);
    let { anfang, ende } = eigene;
    let zeile = text.slice(anfang, ende);
    while (!stehtAlsJahr(jahr, zeile) && tabellenzeile(zeile) && anfang > 0) {
      const davor = zeileUm(anfang - 1);
      const oben = text.slice(davor.anfang, davor.ende);
      if (!tabellenzeile(oben) || trennzeile(oben)) break;
      ({ anfang, ende } = davor);
      zeile = oben;
    }
    if (!stehtAlsJahr(jahr, zeile)) continue;
    return {
      anker: { ...v, von: eigene.anfang, bis: eigene.ende },
      sicherheit: sicherheitDesJahres(woerter, jahr, anfang, ende),
    };
  }
  return null;
}

/** Das Jahr, wenn `von` der 01.01. und `bis` der 31.12. desselben Jahres ist. */
function ganzesJahr(von: string | null, bis: string | null): string | null {
  const a = von === null ? null : /^(\d{4})-01-01$/.exec(von);
  const b = bis === null ? null : /^(\d{4})-12-31$/.exec(bis);
  return a && b && a[1] === b[1] ? a[1] : null;
}

/**
 * Der Zeitraum, der einmal im Kopf fuer alle Zeilen steht (ADR 0363, Punkt 6):
 * jede Zeile mit Zeitraum hat denselben, und keine traegt ihn in ihrem
 * eigenen Ausschnitt. Sonst null: nennt eine Zeile einen eigenen, gilt der
 * Kopf fuer keine.
 */
function zeitraumImKopf(
  feld: NonNullable<Listenfeld['zeitraum']>,
  zeilen: readonly Record<string, unknown>[],
): { von: string; bis: string } | null {
  const text = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w.trim() : null);
  let gemeinsam: { von: string; bis: string } | null = null;
  for (const zeile of zeilen) {
    const von = text(zeile[feld.von]);
    const bis = text(zeile[feld.bis]);
    if (von === null && bis === null) continue;
    if (von === null || bis === null) return null;
    if (gemeinsam !== null && (gemeinsam.von !== von || gemeinsam.bis !== bis)) return null;
    gemeinsam = { von, bis };
    const ausschnitt = text(zeile.fundstelle);
    if (ausschnitt !== null && (datumImText(ausschnitt, von) !== null || datumImText(ausschnitt, bis) !== null)) return null;
  }
  return gemeinsam;
}

/**
 * Wo ein Feld auf einer Seite steht, mit allen Rueckfaellen einer Feldsuche,
 * in dieser Reihenfolge (ADR 0363):
 *
 * 1. der Ausschnitt oder der woertliche Wert, wie bisher, wenn er nicht nur
 *    ein Datum ohne Tag traegt;
 * 2. das Datum (und das Ende des Zeitraums) in der Schreibweise der Seite;
 * 3. der Ausschnitt, der kein vollstaendiges Datum traegt, mit Sicherheit 0.
 *
 * Der Ausschnitt mit wenigen abweichenden Zeichen (`verankereUnscharf`,
 * ADR 0460) steht nicht hier: er kommt erst, wenn diese Suche auf **keiner**
 * Seite traegt. Sonst schluege eine ungefaehre Stelle auf Seite 1 die genaue
 * auf Seite 3.
 *
 * `fokus` ist, was der Rahmen im gefundenen Bereich sucht. `sicherheit` ist
 * gesetzt, wo sie nicht aus dem Bereich kommt: 0 ohne Tag, die des Jahres
 * bei einer Jahresangabe.
 */
export function verankereSuche(
  text: string,
  woerter: Wort[],
  s: Pick<Feldsuche, 'ausschnitt' | 'rueckfall' | 'wert' | 'datum' | 'datumBis' | 'ohneTag' | 'jahr' | 'zeilenwert'>,
): { anker: Verankerung; fokus: string | null; sicherheit?: number | null } {
  const ausDemAusschnitt = verankere(text, woerter, s.ausschnitt, s.rueckfall);
  if (ausDemAusschnitt.gefunden && !s.ohneTag) {
    if (s.jahr !== undefined && ausDemAusschnitt.von !== null && ausDemAusschnitt.bis !== null) {
      // Ohne Wortsicherheit an der Zahl gilt die der Zeile, wie sonst.
      const jahr = sicherheitDesJahres(woerter, s.jahr, ausDemAusschnitt.von, ausDemAusschnitt.bis);
      return jahr === null ? { anker: ausDemAusschnitt, fokus: s.wert } : { anker: ausDemAusschnitt, fokus: s.wert, sicherheit: jahr };
    }
    return { anker: ausDemAusschnitt, fokus: s.wert };
  }
  if (s.datum !== undefined) {
    const anfang = datumImText(text, s.datum);
    const ende = s.datumBis === undefined || s.datumBis === s.datum ? anfang : datumImText(text, s.datumBis);
    if (anfang !== null && ende !== null) {
      const amDatum = verankere(text, woerter, null, anfang);
      if (amDatum.gefunden) return { anker: { ...amDatum, weg: 'datum' }, fokus: anfang };
    }
  }
  if (s.jahr !== undefined && s.zeilenwert !== undefined) {
    const anDerZeile = jahrAnDerZeile(text, woerter, s.jahr, s.zeilenwert);
    if (anDerZeile !== null) {
      const anker: Verankerung = { ...anDerZeile.anker, weg: 'zeile' };
      return anDerZeile.sicherheit === null
        ? { anker, fokus: s.zeilenwert }
        : { anker, fokus: s.zeilenwert, sicherheit: anDerZeile.sicherheit };
    }
  }
  if (ausDemAusschnitt.gefunden && s.ohneTag) return { anker: ausDemAusschnitt, fokus: null, sicherheit: 0 };
  return {
    anker: s.datum !== undefined && !ausDemAusschnitt.gesucht ? NICHT_GEFUNDEN : ausDemAusschnitt,
    fokus: null,
  };
}

/**
 * Verankert jedes Feld eines gelesenen Blattes.
 *
 * `gelesen` ist die Rohfassung nach dem Schema des Fragebogens, `seiten` sind
 * die Seiten der Anbieterantwort. Mehrseitige Blaetter werden der Reihe nach
 * durchsucht; genommen wird die erste Seite, auf der der Ausschnitt steht.
 */
export function verankereGelesenes(
  bogen: Lesebogen,
  gelesen: Record<string, unknown> | null | undefined,
  seiten: Seite[],
): Record<string, Verankerung> {
  const ergebnis: Record<string, Verankerung> = {};
  if (!gelesen) return ergebnis;

  const suche = (s: Feldsuche): Verankerung => {
    // Ausgangswert ist der Lauf ohne Seite und ohne Wort. Er unterscheidet
    // bereits richtig zwischen "nichts zu suchen" und "gesucht und nicht
    // gefunden" — und das ist genau der Fall einer Antwort ohne Seiten. Ihn
    // auf NICHT_GESUCHT zu setzen hiesse zu behaupten, das Modell habe das
    // Feld nicht gelesen, obwohl eine Fundstelle dasteht. Ein Datum, das auf
    // der Seite gesucht wird, ist immer gesucht (ADR 0363).
    const leer = verankere('', [], s.ausschnitt, s.rueckfall);
    let letzte = s.datum !== undefined && !leer.gesucht ? NICHT_GEFUNDEN : leer;
    for (const seite of seiten) {
      const text = seite.markdown ?? '';
      const woerter = seite.confidenceScores?.wordConfidenceScores ?? [];
      const { anker, sicherheit } = verankereSuche(text, woerter, s);
      if (anker.gefunden) return sicherheit === undefined ? anker : { ...anker, minimum: sicherheit };
      if (anker.gesucht) letzte = anker;
    }
    return letzte;
  };

  // Der Wert selbst auf den Seiten, wo Ausschnitt und Stuetze nicht tragen
  // (`Kopffeld.selbst`, Issue #920).
  const selbst = (wert: string): Verankerung => {
    let letzte = NICHT_GEFUNDEN;
    for (const seite of seiten) {
      const v = verankereSelbst(seite.markdown ?? '', seite.confidenceScores?.wordConfidenceScores ?? [], wert);
      if (v.gefunden) return v;
      if (!v.gesucht) letzte = v;
    }
    return letzte;
  };

  // Der Betrag als Zahl, erst wenn er auf keiner Seite woertlich steht
  // (`Kopffeld.betrag`, ADR 0434). Sonst faende die Zahl auf Seite 1 ihre
  // Stelle, ehe der Ausschnitt auf Seite 3 gesucht ist.
  const alsZahl = (wert: string): Verankerung => {
    for (const seite of seiten) {
      const v = verankereBetrag(seite.markdown ?? '', seite.confidenceScores?.wordConfidenceScores ?? [], wert);
      if (v.gefunden) return v;
    }
    return NICHT_GEFUNDEN;
  };

  // Der Ausschnitt mit wenigen abweichenden Zeichen, erst wenn er auf keiner
  // Seite woertlich steht, und vor dem Betrag als Zahl: die Zeile sagt mehr
  // als die Zahl allein (ADR 0460).
  const unscharf = (s: Feldsuche): Verankerung => {
    for (const seite of seiten) {
      const v = verankereUnscharf(
        seite.markdown ?? '', seite.confidenceScores?.wordConfidenceScores ?? [], s.ausschnitt,
        { wert: s.wert, betrag: s.betrag ?? null },
      );
      if (v.gefunden) return v;
    }
    return NICHT_GEFUNDEN;
  };

  for (const feld of feldsuchen(bogen, gelesen)) {
    const { schluessel, ausschnitt, wert, ohneStuetze, stuetzeInFolgezeile } = feld;
    // Gelesen, aber ohne Stuetze im eigenen Ausschnitt: gesucht und nicht
    // gefunden, und nicht "nicht gelesen". Das Modell hat einen Wert
    // geliefert; auf dem Blatt steht er nicht. ADR 0219. Im Briefkopf darf die
    // Stuetze in der Zeile darunter stehen. Eine IBAN sucht sich dann selbst.
    if (!ohneStuetze) {
      let gefunden = suche(feld);
      if (!gefunden.gefunden && feld.selbst !== undefined) {
        const v = selbst(feld.selbst);
        if (v.gefunden) gefunden = v;
      }
      if (!gefunden.gefunden) {
        const v = unscharf(feld);
        if (v.gefunden) gefunden = v;
      }
      if (!gefunden.gefunden && feld.betrag !== undefined) {
        const v = alsZahl(feld.betrag);
        if (v.gefunden) gefunden = v;
      }
      ergebnis[schluessel] = gefunden;
      continue;
    }
    if (feld.selbst !== undefined) {
      const v = selbst(feld.selbst);
      if (v.gefunden) {
        ergebnis[schluessel] = v;
        continue;
      }
    }
    let anker = NICHT_GEFUNDEN;
    if (stuetzeInFolgezeile !== null) {
      for (const seite of seiten) {
        const v = verankereMitFolgezeile(
          seite.markdown ?? '', seite.confidenceScores?.wordConfidenceScores ?? [],
          ausschnitt, wert, stuetzeInFolgezeile,
        );
        if (v.gefunden) { anker = v; break; }
      }
    }
    ergebnis[schluessel] = anker;
  }

  return ergebnis;
}

/**
 * Verankert einen gelesenen Beleg nach rechnung-schema.json.
 *
 * Bleibt neben `verankereGelesenes`, weil die Messskripte nur Rechnungen
 * messen und diesen Namen tragen.
 */
export function verankereBeleg(
  gelesen: Record<string, unknown>,
  seiten: Seite[],
): Record<string, Verankerung> {
  return verankereGelesenes('rechnung', gelesen, seiten);
}

/**
 * Fasst zusammen, wieviel eines Belegs ueberhaupt verankert werden konnte.
 *
 * Die Quote ist die eigentliche Kennzahl beim Vergleich zweier Laeufe: ein
 * Feld, dessen Fundstelle nicht im Text steht, ist entweder erfunden oder aus
 * einem Bildbereich gelesen, den die Textschicht nicht traegt. Beides will
 * angesehen werden.
 *
 * `schwaechste` ist die kleinste Wortsicherheit ueber alle verankerten Felder
 * und sagt, wo der Beleg am duennsten ist.
 */
export function zusammenfassung(verankerungen: Record<string, Verankerung>): {
  felder: number;
  /** Wieviele davon das Modell ueberhaupt gelesen hat. */
  gesucht: number;
  verankert: number;
  /** verankert geteilt durch gesucht. Ungelesene Felder zaehlen nicht mit. */
  quote: number;
  mehrdeutig: number;
  schwaechste: number | null;
  schwaechstesFeld: string | null;
} {
  const eintraege = Object.entries(verankerungen);
  const gesucht = eintraege.filter(([, v]) => v.gesucht);
  const verankert = eintraege.filter(([, v]) => v.gefunden);
  let schwaechste: number | null = null;
  let schwaechstesFeld: string | null = null;
  for (const [feld, v] of verankert) {
    if (v.minimum === null) continue;
    if (schwaechste === null || v.minimum < schwaechste) {
      schwaechste = v.minimum;
      schwaechstesFeld = feld;
    }
  }
  return {
    felder: eintraege.length,
    gesucht: gesucht.length,
    verankert: verankert.length,
    quote: gesucht.length === 0 ? 0 : verankert.length / gesucht.length,
    mehrdeutig: verankert.filter(([, v]) => v.treffer > 1).length,
    schwaechste,
    schwaechstesFeld,
  };
}
