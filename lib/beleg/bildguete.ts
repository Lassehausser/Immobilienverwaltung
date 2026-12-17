// Taugt diese Aufnahme, bevor sie weggeschickt wird?
//
// Warum es das gibt. Die haeufigste Ursache fuer schlechtes Lesen ist die
// Aufnahme und nicht das Modell. Am eigenen Bestand ist das belegt: 113 der 124
// Aufnahmen trugen EXIF-Ausrichtung 6 und wurden quer gelesen. Und eine
// Untersuchung an Rechnungsfeldern stellt fest, dass Extraktionsfehler haeufig
// vom Dokument verursacht sind — unlesbare Vorlage, mehrdeutiges Layout — und
// nicht vom Modell.
//
// Eine Ruecksprache, die kommt, bevor die Datei weggeht, ist deshalb mehr wert
// als jede Nachbesserung danach. Sie kostet nichts, sie braucht kein Netz, und
// sie ist der einzige Schritt, an dem sich das Ausgangsmaterial noch aendern
// laesst.
//
// DIE WICHTIGSTE REGEL DIESER DATEI: Geometrie und Helligkeit richten, die
// Bildpunkte in Ruhe lassen.
//
// Schwarzweiss-Umwandlung und kraeftiges Entrauschen sind fuer ein Bildmodell
// nachweislich schaedlich: sie werfen genau die Graustufen und Farben weg, aus
// denen es liest — Stempel, farbige Linien, blasse Durchschriften. Eine
// Vergleichsstudie baut Schwarzweiss-Umwandlung ausdruecklich als
// *Verschlechterung* ein, um OCR zu schaden (OHRBench, arXiv:2412.02592). Der
// Reflex "Bild aufbereiten" liegt hier also falsch herum.
//
// Diese Datei misst deshalb und aendert nichts. Was sie empfiehlt, ist
// Aufrichten, Beschneiden und Verkleinern — nie Umrechnen der Bildpunkte.
//
// Reine Funktionen ueber Bildpunkte. Kein Netz, keine Uhr, kein DOM: der
// Aufrufer holt die Bildpunkte, im Browser aus einer Zeichenflaeche, im Test
// aus einem erzeugten Feld. Die einzige Abhaengigkeit ist der Katalog der
// Saetze (lib/meldungen.ts, selbst ohne Importe).
//
// Seit dem 2026-11-11 (#1648 Teil A) gibt lib/rechnen.ts `beurteile` fuer die
// Oberflaeche frei, und jeder Befund traegt eine Kennung aus dem Katalog
// (Regel 10, ADR 0334). Der Satz kommt von dort; `text` bleibt, damit kein
// Aufrufer umsteigen muss.

import { satzZu } from '../meldungen.ts';

/** Bildpunkte in der Reihenfolge Rot, Gruen, Blau, Deckkraft. */
export type Bild = {
  breite: number;
  hoehe: number;
  daten: Uint8ClampedArray | number[];
};

/** Die Kennungen der Saetze im Katalog, je eine fuer jeden moeglichen Befund. */
export type Gueteursache = 'bild_zu_klein' | 'bild_unscharf' | 'bild_zu_dunkel' | 'bild_sehr_hell' | 'bild_flau' | 'bild_spiegelt';

export type Guetebefund = {
  merkmal: 'schaerfe' | 'helligkeit' | 'kontrast' | 'ueberstrahlung' | 'aufloesung';
  gewicht: 'schwer' | 'leicht';
  /** Die Kennung des Satzes in lib/meldungen.ts. */
  kennung: Gueteursache;
  /** Ein Satz fuer den Nutzer, der sagt, was zu tun ist: der aus dem Katalog. */
  text: string;
};

function befund(merkmal: Guetebefund['merkmal'], gewicht: Guetebefund['gewicht'], kennung: Gueteursache): Guetebefund {
  return { merkmal, gewicht, kennung, text: satzZu(kennung, {}) };
}

export type Bildguete = {
  breite: number;
  hoehe: number;
  bildpunkte: number;
  /**
   * Varianz des Laplace-Operators auf einer normierten Arbeitsgroesse.
   *
   * Hoch heisst viele Kanten, also scharf. Der Wert haengt vom Inhalt ab — ein
   * leeres Blatt streut weniger als ein volles — und von der Aufloesung.
   * Letzteres ist der Grund fuer die Normierung: ohne sie waere die Zahl
   * zwischen zwei Aufnahmen verschiedener Groesse nicht vergleichbar.
   */
  schaerfe: number;
  /** Mittlere Helligkeit, 0 bis 255. */
  helligkeit: number;
  /** Standardabweichung der Helligkeit. Niedrig heisst flau. */
  kontrast: number;
  /** Anteil ausgebrannter Bildpunkte, 0 bis 1. Spiegelung oder Blitz. */
  ueberstrahlt: number;
  /** Anteil abgesoffener Bildpunkte, 0 bis 1. */
  abgesoffen: number;
  /**
   * Auf welche laengste Kante verkleinert werden sollte, oder null.
   *
   * Mehr Aufloesung ist nicht besser: oberhalb des Noetigen steigt nichts mehr
   * und es kostet nur. Gemessen hat eine Auswahl der passenden Aufloesung
   * dieselbe Genauigkeit bei 84 Prozent weniger Aufwand erreicht
   * (arXiv:2510.19496).
   */
  empfohleneKante: number | null;
  befunde: Guetebefund[];
  /** Falsch, sobald ein schwerer Befund dabei ist. */
  taugt: boolean;
};

export type Schwellen = {
  /** Unterhalb davon gilt die Aufnahme als unscharf. */
  schaerfe: number;
  helligkeitUnten: number;
  helligkeitOben: number;
  kontrast: number;
  ueberstrahlt: number;
  /** Weniger Bildpunkte als das ist zu wenig fuer ein Blatt in A4. */
  bildpunkte: number;
  /** Groesser als das wird verkleinert. */
  laengsteKante: number;
};

/**
 * Die Schwellen. **Gesetzt und nicht gemessen.**
 *
 * Das ist ausdruecklich festgehalten und keine Nachlaessigkeit: sie am eigenen
 * Bestand zu kalibrieren braucht einen Bilddecoder, und den gibt es hier nicht.
 * Der Bezugswert 100 fuer die Laplace-Varianz stammt aus der
 * Standardumsetzung, die selbst dazusagt, dass er je Kamera und Inhalt zu
 * bestimmen ist.
 *
 * Sie sind deshalb bewusst weit gesetzt. Eine Ruecksprache, die zu oft kommt,
 * wird weggeklickt, und dann ist sie schlechter als keine.
 */
export const SCHWELLEN: Schwellen = {
  schaerfe: 60,
  helligkeitUnten: 60,
  helligkeitOben: 215,
  kontrast: 25,
  ueberstrahlt: 0.06,
  bildpunkte: 1_200_000,
  laengsteKante: 2200,
};

/** Die Kantenlaenge, auf die vor der Schaerfemessung verkleinert wird. */
const ARBEITSKANTE = 1024;

/**
 * Graustufen in der Arbeitsgroesse, durch Mittelung ueber Kaesten.
 *
 * Gemittelt und nicht herausgegriffen: ein herausgegriffener Bildpunkt traegt
 * das Rauschen mit und macht die Varianz vom Zufall abhaengig.
 */
function grauInArbeitsgroesse(bild: Bild): { werte: Float64Array; breite: number; hoehe: number } {
  const faktor = Math.max(1, Math.floor(Math.max(bild.breite, bild.hoehe) / ARBEITSKANTE));
  const breite = Math.max(1, Math.floor(bild.breite / faktor));
  const hoehe = Math.max(1, Math.floor(bild.hoehe / faktor));
  const werte = new Float64Array(breite * hoehe);

  for (let y = 0; y < hoehe; y += 1) {
    for (let x = 0; x < breite; x += 1) {
      let summe = 0;
      let anzahl = 0;
      for (let dy = 0; dy < faktor; dy += 1) {
        const qy = y * faktor + dy;
        if (qy >= bild.hoehe) break;
        for (let dx = 0; dx < faktor; dx += 1) {
          const qx = x * faktor + dx;
          if (qx >= bild.breite) break;
          const i = (qy * bild.breite + qx) * 4;
          // Nach Rec. 601 gewichtet, weil das Auge und die Kamera Gruen
          // staerker wiegen als Blau.
          summe += 0.299 * bild.daten[i] + 0.587 * bild.daten[i + 1] + 0.114 * bild.daten[i + 2];
          anzahl += 1;
        }
      }
      werte[y * breite + x] = anzahl === 0 ? 0 : summe / anzahl;
    }
  }
  return { werte, breite, hoehe };
}

/** Varianz des Laplace-Operators. Hoch heisst viele Kanten, also scharf. */
function laplaceVarianz(werte: Float64Array, breite: number, hoehe: number): number {
  if (breite < 3 || hoehe < 3) return 0;
  let summe = 0;
  let summeQuadrat = 0;
  let anzahl = 0;
  for (let y = 1; y < hoehe - 1; y += 1) {
    for (let x = 1; x < breite - 1; x += 1) {
      const i = y * breite + x;
      const k =
        werte[i - breite] + werte[i + breite] + werte[i - 1] + werte[i + 1] - 4 * werte[i];
      summe += k;
      summeQuadrat += k * k;
      anzahl += 1;
    }
  }
  if (anzahl === 0) return 0;
  const mittel = summe / anzahl;
  return summeQuadrat / anzahl - mittel * mittel;
}

/**
 * Beurteilt eine Aufnahme, bevor sie weggeschickt wird.
 *
 * Aendert nichts und gibt nichts zurueck, was sich anzeigen liesse: das
 * Ergebnis sind Zahlen und Saetze. Was mit ihnen geschieht, entscheidet die
 * Oberflaeche.
 */
export function beurteile(bild: Bild, schwellen: Schwellen = SCHWELLEN): Bildguete {
  const bildpunkte = bild.breite * bild.hoehe;
  const befunde: Guetebefund[] = [];

  const { werte, breite, hoehe } = grauInArbeitsgroesse(bild);

  let summe = 0;
  let summeQuadrat = 0;
  let hell = 0;
  let dunkel = 0;
  for (const w of werte) {
    summe += w;
    summeQuadrat += w * w;
    if (w >= 250) hell += 1;
    if (w <= 5) dunkel += 1;
  }
  const anzahl = werte.length || 1;
  const helligkeit = summe / anzahl;
  const kontrast = Math.sqrt(Math.max(0, summeQuadrat / anzahl - helligkeit * helligkeit));
  const ueberstrahlt = hell / anzahl;
  const abgesoffen = dunkel / anzahl;
  const schaerfe = laplaceVarianz(werte, breite, hoehe);

  if (bildpunkte < schwellen.bildpunkte) befunde.push(befund('aufloesung', 'schwer', 'bild_zu_klein'));
  if (schaerfe < schwellen.schaerfe) befunde.push(befund('schaerfe', 'schwer', 'bild_unscharf'));
  if (helligkeit < schwellen.helligkeitUnten) {
    befunde.push(befund('helligkeit', 'schwer', 'bild_zu_dunkel'));
  } else if (helligkeit > schwellen.helligkeitOben) {
    befunde.push(befund('helligkeit', 'leicht', 'bild_sehr_hell'));
  }
  if (kontrast < schwellen.kontrast) befunde.push(befund('kontrast', 'leicht', 'bild_flau'));
  if (ueberstrahlt > schwellen.ueberstrahlt) befunde.push(befund('ueberstrahlung', 'leicht', 'bild_spiegelt'));

  const laengste = Math.max(bild.breite, bild.hoehe);
  const empfohleneKante = laengste > schwellen.laengsteKante ? schwellen.laengsteKante : null;

  return {
    breite: bild.breite,
    hoehe: bild.hoehe,
    bildpunkte,
    schaerfe,
    helligkeit,
    kontrast,
    ueberstrahlt,
    abgesoffen,
    empfohleneKante,
    befunde,
    taugt: !befunde.some((b) => b.gewicht === 'schwer'),
  };
}
