import { beurteile, type Bildguete } from "@/lib/rechnen";

/* ===========================================================================
   Die Bildguete einer Aufnahme beim Hochladen (#1648 Teil A, ADR 0057;
   Entwurf mit Nico am 2026-11-11).

   Gemessen wird im Browser, gleich beim Auswaehlen, nicht erst nach dem
   Lesen: der Vermieter soll ein unscharfes Foto sofort neu aufnehmen koennen,
   statt nach einer halben Stunde zu erfahren, dass es unbrauchbar war.
   Hochgeladen wird trotzdem, ohne Rueckfrage; der Satz steht danach unter
   der Datei.

   Die Regel und ihre Saetze stehen im Kern (`beurteile`, ueber
   lib/rechnen.ts; Saetze mit Kennung in lib/meldungen.ts). Hier wird nur das
   Bild in Bildpunkte verwandelt und ein Befund ausgewaehlt.
   =========================================================================== */

export type Bildhinweis = {
  /* "schwer": Satz mit Warndreieck und „Neu aufnehmen“. "leicht" und
     "nicht_messbar": nur ein grauer Satz. */
  art: "schwer" | "leicht" | "nicht_messbar";
  text: string;
};

/* Nico, 2026-11-11, mit dem Entwurf: ein HEIC-Foto bekommt der Browser
   nicht in eine Zeichenflaeche, und das wird gesagt, nicht versteckt. */
export const HEIC_SATZ = "Bei HEIC lässt sich die Schärfe vorab nicht prüfen.";

/* Ein Satz je Datei, hoechstens zwei Saetze (ADR 0334): der erste schwere
   Befund, sonst der erste leichte. Ohne Befund kein Satz. */
export function hinweisAus(g: Pick<Bildguete, "befunde">): Bildhinweis | null {
  const befund = g.befunde.find((b) => b.gewicht === "schwer") ?? g.befunde[0];
  return befund ? { art: befund.gewicht, text: befund.text } : null;
}

export function istHeic(datei: Pick<File, "name" | "type">): boolean {
  return /^image\/hei[cf]/i.test(datei.type) || /\.hei[cf]$/i.test(datei.name);
}

/* Gemessen werden Fotos. Ein PDF nicht: es ist meist schon ein Scan, und
   seine Seiten bekommt der Browser nicht ohne eigenes Werkzeug zu sehen. */
export function istFoto(datei: Pick<File, "name" | "type">): boolean {
  return datei.type.startsWith("image/") || istHeic(datei);
}

/* Bis zu so vielen Bildpunkten wird in voller Groesse gemessen, darueber
   verkleinert. Die Grenze liegt weit ueber der fuer „zu klein“
   (`BILDGUETE_SCHWELLEN.bildpunkte`, 1,2 Mio.): ein verkleinertes Foto war
   vorher groesser und kann deshalb nie faelschlich als zu klein gelten. Ein
   12-Megapixel-Foto ganz auszulesen kostet am Handy spuerbar Zeit und
   Speicher. */
const HOECHSTENS_BILDPUNKTE = 4_000_000;

/* Misst die Aufnahme und gibt den Hinweis zurueck, oder null: kein Foto,
   nichts zu beanstanden, oder der Browser konnte es nicht oeffnen. Wirft
   nie; eine Messung, die scheitert, haelt kein Hochladen auf. */
export async function missAufnahme(datei: File): Promise<Bildhinweis | null> {
  if (!istFoto(datei)) return null;
  try {
    /* `createImageBitmap` dreht nach der EXIF-Angabe wie die Anzeige. */
    const bild = await createImageBitmap(datei);
    try {
      const faktor = Math.min(1, Math.sqrt(HOECHSTENS_BILDPUNKTE / (bild.width * bild.height)));
      const breite = Math.max(1, Math.round(bild.width * faktor));
      const hoehe = Math.max(1, Math.round(bild.height * faktor));
      const flaeche = document.createElement("canvas");
      flaeche.width = breite;
      flaeche.height = hoehe;
      const stift = flaeche.getContext("2d", { willReadFrequently: true });
      if (!stift) return null;
      /* Weiss darunter: ein durchsichtiger Bildpunkt hiesse sonst schwarz,
         und ein PNG mit freiem Hintergrund galte als zu dunkel. */
      stift.fillStyle = "#fff";
      stift.fillRect(0, 0, breite, hoehe);
      stift.drawImage(bild, 0, 0, breite, hoehe);
      const { data } = stift.getImageData(0, 0, breite, hoehe);
      /* Manche Browser geben die Zeichenflaeche zum Schutz der Privatsphaere
         nicht heraus und liefern eine einzige Farbe. Dann wird nichts
         gemeldet statt „zu dunkel“ und „unscharf“ an jedem Foto. */
      if (einfarbig(data)) return null;
      return hinweisAus(beurteile({ breite, hoehe, daten: data }));
    } finally {
      bild.close();
    }
  } catch {
    return istHeic(datei) ? { art: "nicht_messbar", text: HEIC_SATZ } : null;
  }
}

/* Ob alle Bildpunkte dieselbe Farbe tragen. */
export function einfarbig(daten: ArrayLike<number>): boolean {
  for (let i = 4; i < daten.length; i += 4) {
    if (daten[i] !== daten[0] || daten[i + 1] !== daten[1] || daten[i + 2] !== daten[2]) return false;
  }
  return true;
}
