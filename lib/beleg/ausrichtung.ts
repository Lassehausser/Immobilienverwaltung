// Die Ausrichtung eines Fotos, und was sie fuer Koordinaten bedeutet.
//
// Ein iPhone speichert ein Hochformatfoto quer und legt eine EXIF-Angabe dazu,
// wie es zum Anzeigen zu drehen ist. Ein Betrachter dreht es, ein Leser, der
// nur die Bildpunkte ansieht, nicht.
//
// Genau das ist bei den ersten 124 Belegen passiert: Mistral hat sie quer
// liegend gelesen und die Kaesten im gespeicherten, ungedrehten Rahmen
// gemeldet. Der Text kam trotzdem richtig heraus, die Kaesten lagen aber um 90
// Grad verdreht und zusammengedrueckt ueber dem angezeigten Bild.
//
// Zwei Lehren daraus, beide hier abgebildet: das Bild wird vor dem Lesen
// aufgerichtet, und wo bereits im falschen Rahmen gelesen wurde, werden die
// Kaesten umgerechnet statt neu gelesen.
//
// Reine Funktionen, keine Abhaengigkeiten ausser dem Lesen der Bytes durch den
// Aufrufer.

/** Die EXIF-Werte, die tatsaechlich aus Kameras kommen. */
export type Ausrichtung = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * Liest die EXIF-Ausrichtung aus JPEG- oder HEIC-Bytes.
 *
 * Bewusst kein vollstaendiger EXIF-Leser: gesucht wird ein einziges Feld, und
 * eine Bibliothek dafuer waere nach ADR 0005 freigabepflichtig. Gelesen wird
 * der TIFF-Kopf im APP1-Abschnitt, weil dort die Byte-Reihenfolge steht; ohne
 * sie waere jede Zahl darin mehrdeutig.
 *
 * Gibt 1 zurueck, wenn nichts gefunden wird. Das ist die sichere Annahme:
 * keine Drehung.
 */
/**
 * Sucht den TIFF-Kopf, "II*\0" fuer little-endian oder "MM\0*" fuer big.
 *
 * Er gibt die Byte-Reihenfolge vor; ohne ihn waere jede Zahl im EXIF-Block
 * mehrdeutig. Von beiden Lesern benutzt.
 */
function tiffKopf(daten: Uint8Array): number {
  for (let i = 0; i < Math.min(daten.length - 4, 512 * 1024); i += 1) {
    if (daten[i] === 0x49 && daten[i + 1] === 0x49 && daten[i + 2] === 0x2a && daten[i + 3] === 0x00) return i;
    if (daten[i] === 0x4d && daten[i + 1] === 0x4d && daten[i + 2] === 0x00 && daten[i + 3] === 0x2a) return i;
  }
  return -1;
}

export function liesAusrichtung(daten: Uint8Array): Ausrichtung {
  const kopf = tiffKopf(daten);
  if (kopf === -1) return 1;

  const klein = daten[kopf] === 0x49;
  const sicht = new DataView(daten.buffer, daten.byteOffset, daten.byteLength);
  const lies16 = (o: number) => sicht.getUint16(o, klein);
  const lies32 = (o: number) => sicht.getUint32(o, klein);

  try {
    const ersteIfd = kopf + lies32(kopf + 4);
    const anzahl = lies16(ersteIfd);
    // Ein unplausibler Zaehler heisst: das ist kein IFD, sondern Zufall.
    if (anzahl > 512) return 1;
    for (let i = 0; i < anzahl; i += 1) {
      const eintrag = ersteIfd + 2 + i * 12;
      if (lies16(eintrag) !== 0x0112) continue;
      const wert = lies16(eintrag + 8);
      return wert >= 1 && wert <= 8 ? (wert as Ausrichtung) : 1;
    }
  } catch {
    return 1;
  }
  return 1;
}

/**
 * Liest den Aufnahmezeitpunkt aus JPEG- oder HEIC-Bytes, als JJJJ-MM-TTThh:mm:ss.
 *
 * Warum das hier steht und nicht in einer eigenen Datei: es ist derselbe
 * TIFF-Kopf und dieselbe Suche wie bei der Ausrichtung. Zwei Leser fuer
 * denselben Kopf waeren zwei Stellen, an denen die Byte-Reihenfolge falsch
 * behandelt werden kann.
 *
 * Wozu er gebraucht wird: 124 Aufnahmen sind 60 Dokumente, und wer sechs
 * Blaetter nacheinander fotografiert, erzeugt sechs Zeitstempel innerhalb einer
 * Minute. Der Abstand zwischen zwei Aufnahmen ist damit das billigste Signal
 * dafuer, wo ein Dokument aufhoert. Siehe gruppierung.ts.
 *
 * Gibt null zurueck, wenn nichts dasteht. EXIF schreibt das Datum als
 * "JJJJ:MM:TT hh:mm:ss"; die beiden ersten Doppelpunkte werden zu Strichen,
 * damit sich die Zeichenketten vergleichen und sortieren lassen.
 */
export function liesAufnahmezeit(daten: Uint8Array): string | null {
  const kopf = tiffKopf(daten);
  if (kopf === -1) return null;
  const klein = daten[kopf] === 0x49;
  const sicht = new DataView(daten.buffer, daten.byteOffset, daten.byteLength);
  const lies16 = (o: number) => sicht.getUint16(o, klein);
  const lies32 = (o: number) => sicht.getUint32(o, klein);

  // 0x9003 ist DateTimeOriginal und steht im Exif-Unterverzeichnis, auf das
  // 0x8769 zeigt. 0x0132 ist DateTime und steht im ersten Verzeichnis. Das
  // erste ist der Aufnahmezeitpunkt, das zweite der letzte Schreibzeitpunkt;
  // gesucht wird zuerst das erste.
  try {
    const ersteIfd = kopf + lies32(kopf + 4);
    const ausIfd = (ifd: number, marke: number): string | null => {
      const anzahl = lies16(ifd);
      if (anzahl > 512) return null;
      for (let i = 0; i < anzahl; i += 1) {
        const eintrag = ifd + 2 + i * 12;
        if (lies16(eintrag) !== marke) continue;
        const laenge = lies32(eintrag + 4);
        if (laenge < 19 || laenge > 32) return null;
        const ab = kopf + lies32(eintrag + 8);
        const roh = new TextDecoder('latin1').decode(daten.subarray(ab, ab + 19));
        // "2026:08:31 14:07:22" -> "2026-08-31T14:07:22"
        const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(roh);
        return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : null;
      }
      return null;
    };

    // Zuerst im Exif-Unterverzeichnis nachsehen.
    const anzahl = lies16(ersteIfd);
    if (anzahl <= 512) {
      for (let i = 0; i < anzahl; i += 1) {
        const eintrag = ersteIfd + 2 + i * 12;
        if (lies16(eintrag) !== 0x8769) continue;
        const treffer = ausIfd(kopf + lies32(eintrag + 8), 0x9003);
        if (treffer !== null) return treffer;
      }
    }
    return ausIfd(ersteIfd, 0x0132);
  } catch {
    return null;
  }
}

/** Um wie viel Grad im Uhrzeigersinn gedreht werden muss, damit es aufrecht steht. */
export function drehungInGrad(a: Ausrichtung): 0 | 90 | 180 | 270 {
  if (a === 6 || a === 5) return 90;
  if (a === 3 || a === 4) return 180;
  if (a === 8 || a === 7) return 270;
  return 0;
}

/** Ob die Drehung Breite und Hoehe vertauscht. */
export function vertauschtSeiten(a: Ausrichtung): boolean {
  return drehungInGrad(a) === 90 || drehungInGrad(a) === 270;
}

export type Kasten = { x1: number; y1: number; x2: number; y2: number };

/**
 * Rechnet einen Kasten aus dem gespeicherten in den angezeigten Rahmen um.
 *
 * `breite` und `hoehe` sind die Masse des GESPEICHERTEN Bildes, also vor der
 * Drehung. Gebraucht wird das fuer Antworten, die auf einem nicht
 * aufgerichteten Bild entstanden sind.
 */
export function dreheKasten(k: Kasten, breite: number, hoehe: number, a: Ausrichtung): Kasten {
  switch (drehungInGrad(a)) {
    case 90:
      // Im Uhrzeigersinn: oben links wandert nach oben rechts.
      return { x1: hoehe - k.y2, y1: k.x1, x2: hoehe - k.y1, y2: k.x2 };
    case 270:
      return { x1: k.y1, y1: breite - k.x2, x2: k.y2, y2: breite - k.x1 };
    case 180:
      return { x1: breite - k.x2, y1: hoehe - k.y2, x2: breite - k.x1, y2: hoehe - k.y1 };
    default:
      return k;
  }
}

// --- Die Drehung nach dem Inhalt. ADR 0490; Issue #1648, Teil C ----------------
//
// Ein Blatt kann quer im Bild liegen, ohne dass die Datei etwas davon weiss:
// das Telefon wurde quer gehalten, und EXIF sagt richtig „quer“. Am
// 2026-11-10 standen so 6 von 347 Anzeigebildern um 90 Grad gedreht im
// Viewer. Der Lesedienst meldet keine Drehung der Seite, nur ihre Masse; die
// Drehung verraten die Kaesten der gelesenen Zeilen: eine waagerechte Zeile
// wie „Rechnungsnummer : …“ ist auf einem quer liegenden Blatt hoch und
// schmal. Gedreht wird nur danach, nie nach einem Modell (Regel 3).

/** Um wie viel Grad im Uhrzeigersinn eine angezeigte Seite zu drehen ist, damit sie aufrecht steht. */
export type Grad = 0 | 90 | 180 | 270;

/** Ein Kasten der Lesung, wie der Lesedienst ihn an `pages[].blocks` liefert, in Bildpunkten der Datei. */
export type Lesekasten = {
  type?: string;
  content?: unknown;
  topLeftX: number;
  topLeftY: number;
  bottomRightX: number;
  bottomRightY: number;
};

/** Eine Seite der Lesung, so viel, wie die Drehung braucht. */
export type Kastenseite = { dimensions?: { width?: number; height?: number }; blocks?: Lesekasten[] };

/** Eine Zeile zaehlt ab so vielen Zeichen: ein kurzes Wort steht auch aufrecht oft hoeher als breit. */
export const ZEILE_MINDESTENS_ZEICHEN = 8;

/** Mit weniger Zeilen wird nicht gedreht: zu wenig, um es zu wissen. */
export const ZEILEN_MINDESTENS = 5;

/** Deutlich hoeher als breit: mindestens doppelt so hoch. */
export const HOCH_MINDESTENS = 2;

/** Die meisten Zeilen: zwei von dreien. */
export const ANTEIL_HOCH_MINDESTENS = 2 / 3;

/**
 * Um wie viel Grad eine Seite nach ihrem Inhalt zu drehen ist, 0, 90 oder
 * 270. `eigene`: die Drehung, mit der die Seite schon angezeigt wird (EXIF,
 * wo der Browser dreht; 1, wo die Anzeigefassung aufgerichtet ist), damit
 * nichts zweimal dreht.
 *
 * 1. **Nur eine quer liegende Seite**, breiter als hoch, wie sie angezeigt
 *    wird. Ein hochkant fotografiertes Blatt mit einer quer gedruckten
 *    Tabelle steht als Blatt aufrecht und bleibt so (ADR 0490, Punkt 2).
 * 2. **Die meisten Zeilen deutlich hoeher als breit**: von den einzeiligen
 *    Kaesten mit mindestens `ZEILE_MINDESTENS_ZEICHEN` Zeichen mindestens zwei
 *    Drittel mindestens doppelt so hoch wie breit, und mindestens
 *    `ZEILEN_MINDESTENS` davon.
 * 3. **Die Richtung aus der Reihenfolge**: liest der Dienst die Zeilen von
 *    rechts nach links, steht der Kopf des Blattes rechts, und es wird um 270
 *    Grad gedreht (90 gegen den Uhrzeigersinn); von links nach rechts um 90.
 *    Ist eine Richtung nicht mindestens doppelt so oft wie die andere, wird
 *    nicht gedreht.
 *
 * Auf dem Kopf (180 Grad) erkennt das nicht; ein Blatt auf dem Kopf liest der
 * Dienst ohnehin kaum (ADR 0490, Offene Punkte).
 */
export function drehungAusKaesten(seite: Kastenseite, eigene: Ausrichtung = 1): Grad {
  const breite = seite.dimensions?.width;
  const hoehe = seite.dimensions?.height;
  if (typeof breite !== 'number' || typeof hoehe !== 'number' || breite <= 0 || hoehe <= 0) return 0;
  const quer = vertauschtSeiten(eigene) ? hoehe > breite : breite > hoehe;
  if (!quer) return 0;

  const zeilen = (seite.blocks ?? [])
    .filter((b) => typeof b.content === 'string' && !b.content.trim().includes('\n')
      && b.content.trim().length >= ZEILE_MINDESTENS_ZEICHEN
      && [b.topLeftX, b.topLeftY, b.bottomRightX, b.bottomRightY].every(Number.isFinite))
    .map((b) => dreheKasten({ x1: b.topLeftX, y1: b.topLeftY, x2: b.bottomRightX, y2: b.bottomRightY }, breite, hoehe, eigene));
  if (zeilen.length < ZEILEN_MINDESTENS) return 0;
  const hoch = zeilen.filter((k) => k.y2 - k.y1 >= HOCH_MINDESTENS * (k.x2 - k.x1));
  if (hoch.length < ANTEIL_HOCH_MINDESTENS * zeilen.length) return 0;

  let nachLinks = 0;
  let nachRechts = 0;
  for (let i = 1; i < hoch.length; i += 1) {
    const vorher = hoch[i - 1].x1 + hoch[i - 1].x2;
    const jetzt = hoch[i].x1 + hoch[i].x2;
    if (jetzt < vorher) nachLinks += 1;
    else if (jetzt > vorher) nachRechts += 1;
  }
  if (nachLinks > 0 && nachLinks >= 2 * nachRechts) return 270;
  if (nachRechts > 0 && nachRechts >= 2 * nachLinks) return 90;
  return 0;
}

/** Die Ausrichtung zu einer Drehung im Uhrzeigersinn, ohne Spiegelung. */
export function ausrichtungFuerGrad(grad: number): Ausrichtung {
  const g = ((grad % 360) + 360) % 360;
  return g === 90 ? 6 : g === 180 ? 3 : g === 270 ? 8 : 1;
}

/**
 * Die Drehung, mit der die Kaesten einer Seite in die angezeigte Seite
 * kommen: die eigene (EXIF oder 1, siehe `drehungAusKaesten`) und danach die
 * nach dem Inhalt. Spiegelungen (EXIF 2, 4, 5, 7) zaehlen wie in
 * `dreheKasten` nur als Drehung.
 */
export function mitDrehung(eigene: Ausrichtung, grad: number): Ausrichtung {
  return ausrichtungFuerGrad(drehungInGrad(eigene) + grad);
}

/** Ob ein Wert ein rechter Winkel ist, wie die Spalte `beleg.inhaltsdrehung` ihn nimmt (Migration 0158). */
export function istGrad(wert: unknown): wert is Grad {
  return wert === 0 || wert === 90 || wert === 180 || wert === 270;
}

/** Die Drehungen je Seite aus der Datenbank; was keine ist, gilt als 0. */
export function alsDrehungen(wert: unknown): Grad[] {
  return Array.isArray(wert) ? wert.map((g) => (istGrad(g) ? g : 0)) : [];
}
