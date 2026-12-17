// Die Anzeigefassung eines Blattes (ADR 0187, ersetzt ADR 0138).
//
// Jedes Blatt, das der Browser nicht so zeigen kann, wie der Pruefbildschirm
// es braucht, bekommt eine Anzeigefassung - **eine je Seite**, als WebP,
// neben dem Original im Bucket unter `<benutzer>/anzeige/<beleg>-<seite>.webp`.
// Derselbe erste Pfadabschnitt, dieselbe Zugriffsregel (Migration 0011). Das
// Original bleibt, was es ist: es wird gelesen, es traegt EXIF, es wird beim
// Zuordnen verschoben.
//
// Vier Formate, aus zwei Gruenden:
//   HEIC, HEIF, TIFF   zeigt kein Browser (ADR 0138)
//   PDF                zeigt der Browser in einem eigenen Betrachter, der in
//                      sich scrollt - die Rahmen liegen darueber und wandern
//                      nicht mit (Issue #214, ADR 0187)
//
// Drei Werkzeuge, alle freigegeben (ADR 0005, Folgen; ADR 0138, ADR 0187):
//   heic-decode  macht aus HEIC/HEIF Bildpunkte (libheif samt libde265 als
//                WebAssembly, kein nativer Build)
//   @hyzyla/pdfium  zeichnet PDF-Seiten zu Bildpunkten (PDFium aus Chrome,
//                ebenfalls als WebAssembly, ohne eigene Abhaengigkeiten)
//   sharp        schreibt aus Bildpunkten und aus TIFF ein WebP
//
// Reine Umwandlung ohne Datenbank; wer sie ablegt, steht in belege.ts,
// blatt.ts und aufrichten.ts.
//
// Seit ADR 0490 auch gedreht nach dem Inhalt: ein quer fotografiertes Blatt
// bekommt eine Fassung, die aufrecht steht, je Seite mit ihrer Drehung
// (`beleg.inhaltsdrehung`, Migration 0158), und mit der Drehung im Namen,
// damit eine alte, ungedrehte Fassung nie fuer eine gedrehte gehalten wird.
// Ein Foto, das der Browser selbst zeigt (JPEG, PNG, WebP), bekommt eine
// Fassung nur dann, wenn es gedreht ist.

import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import decode from 'heic-decode';
import sharp, { type Sharp } from 'sharp';
import { PDFiumLibrary } from '@hyzyla/pdfium';

// SVG liest hier nichts. Hochgeladene Dateien erkennt `medientyp` an den
// ersten Bytes, und eine SVG kommt dabei als XML an, nie als Bild; sharp sieht
// sie also heute nicht. Gesperrt wird der Leser trotzdem, weil seine
// Bibliothek librsvg die Luecke GHSA-wq5f-xc86-pv6w trug (bis sharp 0.35.4,
// moeglicherweise fremder Code auf dem Server) und weil eine spaetere
// Erweiterung der Formate sie sonst still wieder oeffnete. Die Sperre gilt
// fuer den ganzen Prozess, auch fuer jeden anderen Aufruf von sharp.
sharp.block({ operation: ['VipsForeignLoadSvg'] });

/** Die Formate, fuer die eine Anzeigefassung entsteht. */
const MIT_ANZEIGE = new Set(['image/heic', 'image/heif', 'image/tiff', 'application/pdf']);

/**
 * WebP und nicht JPEG, seit ADR 0187.
 *
 * Ein Dokument ist Text und kein Foto. JPEG setzt an Buchstabenkanten
 * Blockartefakte und wirft Farbschaerfe weg - was bei roten Stempeln und
 * blauen Unterschriften auffaellt und ADR 0138 als offenen Punkt hinterlassen
 * hat. Gemessen an elf echten Dokumenten ist WebP bei gleicher sichtbarer
 * Schaerfe rund 45 Prozent kleiner.
 */
export const ANZEIGE_MEDIENTYP = 'image/webp';

/**
 * Wieviele Bildpunkte ein Bild hoechstens haben darf. ADR 0298, Punkt 2.
 *
 * Jedes Bild wird angenommen und fuer die Anzeige verkleinert. Aber
 * verkleinern verlangt auspacken, vier Byte je Bildpunkt, und eine kleine
 * Datei kann ausgepackt Gigabytes belegen. Die Grenze steht deshalb vor dem
 * Auspacken, und ueber echtem Material: Handyfotos bis 50 Megapixel, ein
 * A3-Scan mit 600 dpi rund 70.
 *
 * Bis zum 2026-11-04 standen hier 100, ausgepackt rund 400 MB. Die Maschine
 * bei Fly hat ein Gigabyte fuer alle Tester zusammen (fly.toml), und zwei
 * solche Bilder gleichzeitig reichten vermutlich, sie anzuhalten (#1549).
 * Jetzt 80, ausgepackt rund 320 MB, und es wird nur eines zur Zeit
 * ausgepackt (`nacheinander`). ADR 0464.
 */
export const HOECHSTE_BILDPUNKTE = 80_000_000;

/**
 * Die Bildpunkte eines Bildes, ohne es auszupacken. Bei HEIC und HEIF das
 * erste Bild der Datei, wie `ausHeic` es nimmt.
 *
 * Null, wenn der Typ kein Bild ist oder der Kopf nicht zu lesen ist. Ein
 * kaputtes Bild abzulehnen ist nicht Sache dieser Grenze: es wird angenommen
 * wie bisher, und das Lesen sagt, was daran ist.
 */
export async function bildpunkte(daten: Uint8Array, medientyp: string | null): Promise<number | null> {
  if (medientyp === null || !medientyp.startsWith('image/')) return null;
  try {
    if (medientyp === 'image/heic' || medientyp === 'image/heif') {
      const koepfe = await decode.all({ buffer: daten });
      try {
        return koepfe[0].width * koepfe[0].height;
      } finally {
        koepfe.dispose();
      }
    }
    // Ohne die eigene Grenze von sharp: sie greift schon beim Lesen des
    // Kopfes, ab rund 268 Megapixeln, und dann kaeme hier null zurueck -
    // ausgerechnet das groesste Bild galt als nicht lesbar und wurde
    // angenommen. `metadata()` liest nur den Kopf.
    const { width, height } = await sharp(Buffer.from(daten), { limitInputPixels: false }).metadata();
    return width && height ? width * height : null;
  } catch {
    return null;
  }
}

/** Ob ein Blatt dieses Typs eine Anzeigefassung braucht. */
export function brauchtAnzeige(medientyp: string | null): boolean {
  return medientyp !== null && MIT_ANZEIGE.has(medientyp);
}

/** Bilder, die der Browser selbst zeigt; eine Anzeigefassung bekommen sie nur gedreht (ADR 0490). */
const NUR_GEDREHT = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Ob ein Blatt dieses Typs mit diesen Drehungen eine Anzeigefassung bekommt. ADR 0187, ADR 0490. */
export function bekommtAnzeige(medientyp: string | null, drehungen: readonly number[] = []): boolean {
  if (brauchtAnzeige(medientyp)) return true;
  return medientyp !== null && NUR_GEDREHT.has(medientyp) && drehungen.some((g) => g !== 0);
}

/**
 * Wo die Anzeigefassung einer Seite liegt. Nicht neben dem Original: das wird
 * beim Zuordnen zu einem Haus verschoben (`ordneBelegZu`), und die
 * Anzeigefassung muesste jedes Mal mit. Ein fester Ort je Beleg braucht das
 * nicht.
 *
 * Die Seitennummer steht **immer** im Namen, auch bei der ersten und auch bei
 * einem Foto, das nur eine hat. Eine Sonderregel fuer Seite 1 spart einen
 * Bindestrich und kostet eine Fallunterscheidung an jeder Stelle, die den
 * Pfad bildet.
 *
 * `seiteInDatei` zaehlt ab 1 und ist die Seite **in dieser Datei**, nicht die
 * laufende Nummer im Dokument: ein Dokument aus drei abfotografierten Seiten
 * hat drei Belege mit je einer Seite 1.
 */
export function anzeigepfad(benutzerId: string, belegId: string, seiteInDatei = 1, grad = 0): string {
  // Gedreht (ADR 0490) mit der Drehung im Namen; ungedreht wie bisher.
  const drehung = grad === 0 ? '' : `-d${grad}`;
  return `${anzeigeordner(benutzerId)}/${belegId}-${seiteInDatei}${drehung}.webp`;
}

/**
 * Der Ordner, in dem die Anzeigefassungen eines Nutzers liegen.
 *
 * Eigene Funktion, weil das Aufraeumen beim Entfernen eines Belegs ihn
 * auflisten muss: wieviele Fassungen ein Blatt hat, steht nirgends - ein PDF
 * hat so viele wie Seiten.
 */
export function anzeigeordner(benutzerId: string): string {
  return `${benutzerId}/anzeige`;
}

/**
 * Die laengere Kante der Anzeigefassung. Ein 12-Megapixel-Foto ist zum
 * Pruefen am Bildschirm nicht noetig; 2400 Bildpunkte reichen fuer jede Zeile
 * eines Vertrags und entsprechen auf A4 rund 200 dpi. Die Rahmen liegen in
 * Prozent (ADR 0092) und sind von der Groesse unabhaengig.
 *
 * Am 2026-09-23 an der Betriebskostenabrechnung vom 18.09. geprueft: bei 2400
 * sind auch die Betraege im Kleingedruckten scharf zu lesen. Damit ist der
 * offene Punkt aus ADR 0138 fuer Scans beantwortet; fuer digital erzeugte
 * PDFs steht er in ADR 0187 weiter offen.
 */
const LAENGSTE_KANTE = 2400;

/**
 * Hoechstens so viele Seiten je Datei.
 *
 * Eine Notbremse und keine fachliche Grenze. Der Upload nimmt 25 MiB an, und
 * ein PDF dieser Groesse kann mehrere hundert Seiten haben - die zu zeichnen
 * haelt den Server lange fest und fuellt die Ablage. Fuenfzig Seiten decken
 * jeden Mietvertrag und jede Abrechnung, die in diesem Bestand vorkommen; der
 * laengste ist neunseitig. Wird die Grenze erreicht, entstehen die ersten
 * fuenfzig Seiten, und der Rest fehlt - die Blattansicht sagt das dann fuer
 * jede fehlende Seite einzeln.
 */
export const HOECHSTENS_SEITEN = 50;

/**
 * Woran ein Lesefehler zu erkennen ist, der an der Seitengrenze lag und nicht
 * am Lesedienst. `modellaufruf` (lib/server/modell.ts) gibt ihn mit diesem
 * Anfang als Grund an `beiFehler`; er steht danach in `beleg_extraktion.fehler`,
 * und die Belegliste erkennt ihn dort wieder. Hier und nicht in modell.ts,
 * weil mehrere Tests modell.ts ganz nachbauen. ADR 0395.
 */
export const SEITENGRENZE = 'Seitengrenze:';

/** Ob ein festgehaltener Lesefehler die Seitengrenze war. Ein neuer Versuch hilft dann nicht. */
export function istSeitengrenze(grund: unknown): boolean {
  return typeof grund === 'string' && grund.startsWith(SEITENGRENZE);
}

/**
 * Wieviele Seiten ein PDF hat, oder null, wenn PDFium es nicht oeffnet.
 *
 * Fuer die Seitengrenze beim Lesen (`modellaufruf` in lib/server/modell.ts,
 * ADR 0395): dieselbe Grenze wie hier, damit nicht gelesen wird, was nicht
 * angezeigt werden kann. Null heisst nicht "zu viele": ein PDF, das PDFium
 * nicht oeffnet, etwa ein verschluesseltes, geht wie bisher zum Lesedienst.
 */
export async function seitenzahl(daten: Uint8Array): Promise<number | null> {
  try {
    const library = await pdfium();
    const dokument = await library.loadDocument(Buffer.from(daten));
    try {
      return dokument.getPageCount();
    } finally {
      dokument.destroy();
    }
  } catch {
    return null;
  }
}

/**
 * Aus den Bytes eines Blattes die Anzeigefassungen seiner Seiten, in
 * Reihenfolge. Null, wenn das Format keine braucht oder die Umwandlung
 * scheitert - beides ist fuer den Aufrufer dasselbe: es gibt keine, das
 * Original wird genannt.
 *
 * Ein Bild ergibt genau eine, ein PDF je Seite eine.
 *
 * HEIC/HEIF: libheif richtet das Bild nach den Drehangaben der Datei
 * (irot, imir) selbst auf; die EXIF-Ausrichtung wird hier NICHT noch einmal
 * angewendet. Siehe `giltAlsAufgerichtet` in blatt.ts.
 *
 * TIFF: sharp liest die EXIF-Ausrichtung mit `rotate()` und richtet auf.
 *
 * PDF: PDFium zeichnet die Seite so, wie ein Betrachter sie zeigt, also
 * einschliesslich `/Rotate`. Auch hier gilt das Ergebnis als aufgerichtet.
 */
export async function anzeigefassung(
  daten: Uint8Array,
  medientyp: string | null,
  /** Je Seite die Drehung nach dem Inhalt, im Uhrzeigersinn (ADR 0490). Fehlt eine, ist sie 0. */
  drehungen: readonly number[] = [],
): Promise<Uint8Array[] | null> {
  if (!bekommtAnzeige(medientyp, drehungen)) return null;
  return nacheinander(() => umwandeln(daten, medientyp, drehungen));
}

/**
 * Hoechstens eine Umwandlung zur Zeit, ueber alle Konten (#1549, ADR 0464).
 *
 * Ein Bild an der Grenze belegt ausgepackt rund 320 MB, eine PDF-Seite beim
 * Schreiben rund 16. Laufen mehrere nebeneinander, etwa weil zwei Tester
 * zugleich hochladen, reicht das eine Gigabyte der Maschine nicht. Wer wartet,
 * bekommt seine Anzeige etwas spaeter; das Lesen haengt nicht daran.
 */
let schlange: Promise<unknown> = Promise.resolve();
function nacheinander<T>(arbeit: () => Promise<T>): Promise<T> {
  const lauf = schlange.then(arbeit, arbeit);
  schlange = lauf.catch(() => undefined);
  return lauf;
}

async function umwandeln(daten: Uint8Array, medientyp: string | null, drehungen: readonly number[]): Promise<Uint8Array[] | null> {
  try {
    if (medientyp === 'application/pdf') return await ausPdf(daten, PDF_ZEITGRENZE_MS, drehungen);
    // TIFF, JPEG, PNG und WebP richtet sharp nach EXIF auf (`rotate()` ohne
    // Winkel); HEIC hat libheif schon aufgerichtet.
    const bild = medientyp === 'image/heic' || medientyp === 'image/heif'
      ? await ausHeic(daten)
      : sharp(Buffer.from(daten), { limitInputPixels: HOECHSTE_BILDPUNKTE }).rotate();
    return [await schreibe(bild, drehungen[0] ?? 0)];
  } catch {
    return null;
  }
}

/**
 * Aus Bildpunkten oder einem Bild ein WebP in der Anzeigegroesse, um `grad`
 * im Uhrzeigersinn gedreht (ADR 0490). Ein zweites `rotate` mit Winkel nach
 * dem ohne Winkel (EXIF) nimmt sharp in derselben Kette.
 */
async function schreibe(bild: Sharp, grad = 0): Promise<Uint8Array> {
  const gedreht = grad === 0 ? bild : bild.rotate(grad);
  const webp = await gedreht
    .resize({ width: LAENGSTE_KANTE, height: LAENGSTE_KANTE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return new Uint8Array(webp);
}

/**
 * Erst die Abmessungen, dann die Bildpunkte. Bis zum 2026-10-06 packte
 * `decode` das Bild ohne Blick darauf aus (Issue #704). Die Annahme prueft
 * dieselbe Grenze schon; hier steht sie noch einmal, weil die Anzeigefassung
 * auch beim ersten Abruf eines Blattes entsteht.
 */
async function ausHeic(daten: Uint8Array): Promise<Sharp> {
  const koepfe = await decode.all({ buffer: daten });
  try {
    const kopf = koepfe[0];
    if (kopf.width * kopf.height > HOECHSTE_BILDPUNKTE) {
      throw new Error(`HEIC mit ${kopf.width} x ${kopf.height} Bildpunkten, mehr als ${HOECHSTE_BILDPUNKTE}.`);
    }
    const { width, height, data } = await kopf.decode();
    return sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
      raw: { width, height, channels: 4 },
    });
  } finally {
    koepfe.dispose();
  }
}

/**
 * Die WebAssembly-Schicht von PDFium, einmal je Prozess.
 *
 * Sie zu starten kostet gemessene 18 Millisekunden - wenig, aber bei einem
 * Dokument aus zehn Blaettern zehnmal wenig. Das Versprechen wird gemerkt und
 * nicht die Bibliothek, damit zwei gleichzeitige Uploads nicht zwei Schichten
 * hochfahren. Zerstoert wird sie nie: sie lebt so lange wie der Prozess.
 */
let schicht: Promise<Awaited<ReturnType<typeof PDFiumLibrary.init>>> | null = null;
function pdfium() {
  schicht ??= PDFiumLibrary.init();
  return schicht;
}

/**
 * Wieviele Seiten gleichzeitig in Arbeit sind.
 *
 * Zeichnen muss nacheinander laufen - PDFium ist ein einziger WebAssembly-Lauf
 * -, das Schreiben nicht: `sharp` arbeitet in eigenen Threads, und
 * nebeneinander ist es dreimal schneller. Am 2026-09-23 am neunseitigen
 * Vertrag gemessen: 1814 Millisekunden nacheinander, 603 nebeneinander.
 *
 * Alle neun auf einmal waeren aber 138 Megabyte Rohbildpunkte im Speicher.
 * Drei sind rund 46 und holen fast den ganzen Gewinn.
 */
const GLEICHZEITIG = 3;

/**
 * So lange darf ein PDF brauchen, bis alle Seiten gezeichnet sind (#1549,
 * ADR 0464). Der neunseitige Vertrag braucht rund 0,6 Sekunden; fuenfzig
 * Seiten einer Abrechnung bleiben weit darunter.
 */
export const PDF_ZEITGRENZE_MS = 60_000;

/** Der Arbeitsprozess, aus dem Baum geladen; siehe dort, warum eine .mjs. */
const PDF_ARBEIT = join(process.cwd(), 'lib/server/anzeige-pdf.mjs');

/**
 * Jede Seite eines PDFs als WebP, in einem eigenen Arbeitsprozess
 * (lib/server/anzeige-pdf.mjs).
 *
 * Bis zum 2026-11-04 zeichnete PDFium hier im Hauptablauf des Servers, ohne
 * Zeitgrenze. Ein praepariertes PDF hielt damit jede Anfrage aller Tester an,
 * und der Speicher der WebAssembly kam nie zurueck (#1549). Jetzt laeuft es
 * im Worker; nach `zeitgrenze` wird er beendet, und es gibt keine Fassung.
 *
 * Null heisst wie vorher: keine Anzeigefassung, das Original wird genannt.
 */
export function ausPdf(
  daten: Uint8Array,
  zeitgrenze: number = PDF_ZEITGRENZE_MS,
  /** Je Seite die Drehung nach dem Inhalt (ADR 0490). */
  drehungen: readonly number[] = [],
): Promise<Uint8Array[] | null> {
  return new Promise((fertig) => {
    let worker: Worker;
    try {
      worker = new Worker(PDF_ARBEIT, {
        workerData: {
          daten, hoechstensSeiten: HOECHSTENS_SEITEN, laengsteKante: LAENGSTE_KANTE, gleichzeitig: GLEICHZEITIG,
          drehungen: [...drehungen],
        },
      });
    } catch {
      fertig(null);
      return;
    }
    let erledigt = false;
    const ende = (ergebnis: Uint8Array[] | null) => {
      if (erledigt) return;
      erledigt = true;
      clearTimeout(uhr);
      fertig(ergebnis);
      void worker.terminate();
    };
    const uhr = setTimeout(() => ende(null), zeitgrenze);
    worker.once('message', (ergebnis: Uint8Array[] | null) => ende(Array.isArray(ergebnis) ? ergebnis.map((b) => new Uint8Array(b)) : null));
    // Gemeldet, nicht nur verschluckt: fehlte etwa die Datei des Workers im
    // Abbild, bliebe sonst jede Anzeige eines PDFs still ohne Fassung.
    worker.once('error', (f) => {
      console.error(`Anzeige: PDF im Arbeitsprozess gescheitert — ${f instanceof Error ? f.message : String(f)}`);
      ende(null);
    });
    worker.once('exit', () => ende(null));
  });
}
