// Die Seiten eines PDFs als WebP, in einem eigenen Arbeitsprozess.
// Gestartet von `ausPdf` in lib/server/anzeige.ts; #1549, ADR 0464.
//
// Warum ein eigener Prozess: PDFium zeichnet als WebAssembly im Hauptablauf,
// und eine Seite laesst sich mittendrin nicht anhalten. Ein praepariertes PDF
// hielt damit den ganzen Server fest, fuer alle Tester, und der Speicher der
// WebAssembly wuchs und kam nie zurueck. Hier laeuft dasselbe in einem
// Worker; haelt er die Zeitgrenze nicht, beendet ihn der Hauptablauf, und mit
// ihm geht sein Speicher.
//
// Eine .mjs und keine .ts: der Worker wird zur Laufzeit aus dem Baum geladen
// (Dockerfile, `COPY . .`), ohne dass Next ihn baut.
//
// Die beiden Fallen aus ADR 0187 gelten hier wie vorher in anzeige.ts:
// - Die Seite wird vor jedem Zeichnen frisch geholt; dieselbe Seite zweimal
//   zu zeichnen bricht die WebAssembly mit `table index is out of bounds` ab.
// - Die Bildpunkte gehen ungetauscht an sharp. PDFium nennt seinen Farbraum
//   `BGRA`, liefert aber die Reihenfolge, die sharp als RGBA erwartet.

import { parentPort, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { PDFiumLibrary } from '@hyzyla/pdfium';

// Dieselbe Sperre wie in anzeige.ts: sie gilt je Prozess, und ein Worker ist
// fuer sharp ein eigener.
sharp.block({ operation: ['VipsForeignLoadSvg'] });

const { daten, hoechstensSeiten, laengsteKante, gleichzeitig } = workerData;
// Je Seite die Drehung nach dem Inhalt, im Uhrzeigersinn (ADR 0490). Fehlt
// sie, ist sie 0; ein aelterer Aufrufer schickt keine.
const drehungen = Array.isArray(workerData.drehungen) ? workerData.drehungen : [];

async function schreibe(roh, breite, hoehe, grad) {
  const bild = sharp(roh, { raw: { width: breite, height: hoehe, channels: 4 } });
  const webp = await (grad ? bild.rotate(grad) : bild)
    .resize({ width: laengsteKante, height: laengsteKante, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return new Uint8Array(webp);
}

async function seiten() {
  const library = await PDFiumLibrary.init();
  const dokument = await library.loadDocument(Buffer.from(daten));
  try {
    const anzahl = Math.min(dokument.getPageCount(), hoechstensSeiten);
    if (anzahl === 0) return null;
    const fertig = [];
    let gruppe = [];
    for (let i = 0; i < anzahl; i++) {
      const seite = dokument.getPage(i);
      const { originalWidth, originalHeight } = seite.getOriginalSize();
      const laengste = Math.max(originalWidth, originalHeight);
      if (!(laengste > 0)) return null;
      let punkte = null;
      await seite.render({
        // Immer auf die Zielgroesse, auch nach oben: eine PDF-Seite misst in
        // Punkten, und ohne Hochskalieren entstuende ein Bild mit 72 dpi.
        scale: laengsteKante / laengste,
        render: async (o) => {
          punkte = { roh: Buffer.from(o.data), breite: o.width, hoehe: o.height };
          return new Uint8Array(0);
        },
      });
      if (punkte === null) return null;
      gruppe.push(schreibe(punkte.roh, punkte.breite, punkte.hoehe, drehungen[i] ?? 0));
      if (gruppe.length === gleichzeitig) {
        fertig.push(...await Promise.all(gruppe));
        gruppe = [];
      }
    }
    fertig.push(...await Promise.all(gruppe));
    return fertig;
  } finally {
    dokument.destroy();
  }
}

let ergebnis = null;
try {
  ergebnis = await seiten();
} catch {
  ergebnis = null;
}
parentPort.postMessage(ergebnis, ergebnis ? ergebnis.map((s) => s.buffer) : []);
