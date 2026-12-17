import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  anzeigefassung, anzeigeordner, anzeigepfad, bildpunkte, brauchtAnzeige, HOECHSTE_BILDPUNKTE,
} from '../lib/server/anzeige.ts';
import { giltAlsAufgerichtet } from '../lib/server/blatt.ts';
import { medientypAus, nimmBelegAn } from '../lib/server/belege.ts';
import type { Angemeldet } from '../lib/server/supabase.ts';

/* ===========================================================================
   Die Anzeigefassung (ADR 0187, ersetzt ADR 0138): aus einem Blatt, das der
   Pruefbildschirm als Bild braucht, wird ein WebP je Seite.

   Die HEIC-Datei ist synthetisch - ein 96x64 grosses einfarbiges Bild, mit
   `sips` auf macOS aus einem PNG gemacht, 625 Bytes. Kein Foto, keine
   Erfassungsdaten. Sie steht als Base64 hier im Test und nicht als Datei
   daneben: `.gitignore` haelt `*.heic` aus dem Baum, damit nie ein echtes
   Foto hineinrutscht, und diese Regel soll fuer eine Testdatei nicht
   aufgeweicht werden. TIFF und PDF entstehen im Test selbst.
   =========================================================================== */

const HEIC = Buffer.from([
  'AAAAJGZ0eXBoZWljAAAAAG1pZjFNaVBybWlhZk1pSEJoZWljAAABwm1ldGEAAAAAAAAAIWhkbHIA',
  'AAAAAAAAAHBpY3QAAAAAAAAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAA',
  'AAABAAAADnBpdG0AAAAAAAEAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABodmMxAAAAABVp',
  'bmZlAgAAAQACAABFeGlmAAAAABppcmVmAAAAAAAAAA5jZHNjAAIAAQABAAAA5WlwcnAAAADEaXBj',
  'bwAAABNjb2xybmNseAACAAIABoAAAAAMY2xsaQDLAEAAAAAUaXNwZQAAAAAAAABgAAAAQAAAAAlp',
  'cm90AAAAABBwaXhpAAAAAAMICAgAAABwaHZjQwEDcAAAALAAAAAAAB7wAPz9+PgAAAsDoAABABdA',
  'AQwB//8DcAAAAwCwAAADAAADAB5wJKEAAQAiQgEBA3AAAAMAsAAAAwAAAwAeoBQgQcEPiHuRZVNw',
  'ICBgCKIAAQAJRAHAYXLIQFMkAAAAGWlwbWEAAAAAAAAAAQABBoECA4QFhgAAACxpbG9jAAAAAEQA',
  'AAIAAQAAAAEAAAJCAAAALwACAAAAAQAAAfYAAABMAAAAAW1kYXQAAAAAAAAAiwAAAAZFeGlmAABN',
  'TQAqAAAACAADARoABQAAAAEAAAAyARsABQAAAAEAAAA6ASgAAwAAAAEAAgAAAAAAAAAAABkAAAAB',
  'AAAAGQAAAAEAAAArKAGvovZGgXzF8zL//25fsvd84+xb8xn/1pc++Jff/wFCP9A+bcYINTdZ/g==',
].join(''), 'base64');

/**
 * Ein PDF von Hand, ohne Bibliothek: fuer jede uebergebene Farbe eine Seite,
 * die ganz in dieser Farbe steht. Ein PDF ist Text mit einer Tabelle der
 * Byte-Positionen am Ende, mehr braucht es nicht.
 *
 * Reine Farben und nicht Text, weil der Test genau eine Frage stellt: kommt
 * heraus, was hineingesteckt wurde - an der richtigen Stelle und in der
 * richtigen Reihenfolge.
 */
function pdfMitSeiten(farben: [number, number, number][], breite = 120, hoehe = 80): Uint8Array {
  const inhalte = farben.map(([r, g, b]) => `${r} ${g} ${b} rg 0 0 ${breite} ${hoehe} re f`);
  const ersteSeite = 3;
  const ersterInhalt = ersteSeite + farben.length;
  const objekte = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${farben.map((_, i) => `${ersteSeite + i} 0 R`).join(' ')}] /Count ${farben.length} >>`,
    ...farben.map((_, i) =>
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${breite} ${hoehe}] /Contents ${ersterInhalt + i} 0 R >>`),
    ...inhalte.map((s) => `<< /Length ${s.length} >>\nstream\n${s}\nendstream`),
  ];
  let datei = '%PDF-1.4\n';
  const stellen: number[] = [];
  objekte.forEach((o, i) => { stellen.push(datei.length); datei += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = datei.length;
  datei += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n`;
  for (const s of stellen) datei += `${String(s).padStart(10, '0')} 00000 n \n`;
  datei += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(datei, 'latin1'));
}

/** Die Farbe in der Mitte einer Fassung. */
async function mitte(fassung: Uint8Array): Promise<{ r: number; g: number; b: number }> {
  const bild = sharp(Buffer.from(fassung));
  const { width = 0, height = 0 } = await bild.metadata();
  const { data } = await bild
    .extract({ left: Math.floor(width / 2), top: Math.floor(height / 2), width: 1, height: 1 })
    .raw().toBuffer({ resolveWithObject: true });
  return { r: data[0], g: data[1], b: data[2] };
}

// Die Sperre aus anzeige.ts (GHSA-wq5f-xc86-pv6w): sharp liest kein SVG,
// sobald das Modul geladen ist. Die Datei ist ein gueltiges SVG; ohne Sperre
// laese sharp seine Groesse.
describe('SVG', () => {
  it('liest sharp nicht, sobald anzeige.ts geladen ist', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"></svg>');
    await expect(sharp(svg).metadata()).rejects.toThrow();
  });

  // Issue #1174, Punkt 3; ADR 0395, Entscheidung 7: ein SVG beginnt mit "<"
  // und gilt an den ersten Bytes als XML. Bis zum 2026-10-18 lag es danach im
  // Bucket und wurde erst beim Lesen abgewiesen. Jetzt vor der Datenbank und
  // vor der Ablage: der Stellvertreter wirft bei jedem Zugriff.
  const ohneDatenbank = new Proxy({}, {
    get() { throw new Error('Datenbank und Ablage duerfen hier nicht gefragt werden.'); },
  }) as Angemeldet['client'];
  const angemeldet = { client: ohneDatenbank, benutzerId: 'b', email: '', token: '' } as Angemeldet;

  it.each([
    ['bild.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"></svg>'],
    ['seite.html', '<!DOCTYPE html><html><body>Rechnung</body></html>'],
    ['bestellung.xml', '<?xml version="1.0"?><Bestellung><Nr>1</Nr></Bestellung>'],
  ])('weist %s als XML ohne Rechnung ab, bevor etwas abgelegt ist', async (dateiname, text) => {
    const antwort = await nimmBelegAn(angemeldet, { daten: Buffer.from(text), dateiname, art: 'rechnung' });
    expect(antwort).toEqual({
      ok: false, code: 'typ_nicht_erlaubt', kennung: 'xml_keine_rechnung', werte: { datei: dateiname }, feld: 'datei',
      meldung: `„${dateiname}“ ist eine XML-Datei, aber keine elektronische Rechnung. Sie ist nicht abgelegt.`,
    });
  });

  it('sagt dasselbe im Schritt Mietvertraege, statt das SVG in den Schritt Rechnungen zu schicken', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const antwort = await nimmBelegAn(angemeldet, { daten: svg, dateiname: 'bild.svg', art: 'mietvertrag' });
    expect(!antwort.ok && antwort.kennung).toBe('xml_keine_rechnung');
  });
});

describe('brauchtAnzeige', () => {
  it('bejaht die drei Formate, die kein Browser zeigt', () => {
    expect(brauchtAnzeige('image/heic')).toBe(true);
    expect(brauchtAnzeige('image/heif')).toBe(true);
    expect(brauchtAnzeige('image/tiff')).toBe(true);
  });

  /* Seit ADR 0187. Der Browser zeigt ein PDF zwar, aber in einem eigenen
     Betrachter, der in sich scrollt - und die Rahmen darueber wandern nicht
     mit (Issue #214). */
  it('bejaht PDF, obwohl der Browser es zeigen koennte', () => {
    expect(brauchtAnzeige('application/pdf')).toBe(true);
  });

  it('verneint, was der Browser als Bild zeigt, und Unbekanntes', () => {
    expect(brauchtAnzeige('image/jpeg')).toBe(false);
    expect(brauchtAnzeige('image/png')).toBe(false);
    expect(brauchtAnzeige('image/webp')).toBe(false);
    expect(brauchtAnzeige(null)).toBe(false);
  });
});

describe('anzeigepfad', () => {
  it('liegt im Ordner des Benutzers, unabhaengig vom Haus', () => {
    expect(anzeigepfad('nutzer-1', 'beleg-9')).toBe('nutzer-1/anzeige/beleg-9-1.webp');
  });

  /* Die Seitennummer steht immer im Namen, auch bei der ersten. Eine
     Sonderregel fuer Seite 1 spart einen Bindestrich und kostet eine
     Fallunterscheidung an jeder Stelle, die den Pfad bildet. */
  it('traegt die Seitennummer auch bei der ersten Seite', () => {
    expect(anzeigepfad('n', 'b', 1)).toBe('n/anzeige/b-1.webp');
    expect(anzeigepfad('n', 'b', 7)).toBe('n/anzeige/b-7.webp');
  });

  it('liegt im Ordner, den das Aufraeumen auflistet', () => {
    expect(anzeigepfad('n', 'b', 3).startsWith(`${anzeigeordner('n')}/`)).toBe(true);
  });
});

describe('anzeigefassung', () => {
  it('macht aus HEIC ein WebP mit denselben Massen', async () => {
    const seiten = await anzeigefassung(new Uint8Array(HEIC), 'image/heic');
    expect(seiten).not.toBeNull();
    expect(seiten).toHaveLength(1);
    const m = await sharp(Buffer.from(seiten![0])).metadata();
    expect(m.format).toBe('webp');
    expect(m.width).toBe(96);
    expect(m.height).toBe(64);
  });

  it('macht aus TIFF ein WebP', async () => {
    const tiff = await sharp({ create: { width: 40, height: 30, channels: 3, background: { r: 10, g: 20, b: 30 } } })
      .tiff().toBuffer();
    const seiten = await anzeigefassung(new Uint8Array(tiff), 'image/tiff');
    expect(seiten).toHaveLength(1);
    const m = await sharp(Buffer.from(seiten![0])).metadata();
    expect(m.format).toBe('webp');
    expect(m.width).toBe(40);
    expect(m.height).toBe(30);
  });

  it('verkleinert auf die laengste Kante, ohne zu vergroessern', async () => {
    const gross = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#fff' } })
      .tiff().toBuffer();
    const seiten = await anzeigefassung(new Uint8Array(gross), 'image/tiff');
    const m = await sharp(Buffer.from(seiten![0])).metadata();
    expect(m.width).toBe(2400);
    expect(m.height).toBe(1200);
  });

  it('gibt null fuer Formate ohne Anzeigefassung', async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#000' } }).png().toBuffer();
    expect(await anzeigefassung(new Uint8Array(png), 'image/png')).toBeNull();
    expect(await anzeigefassung(new Uint8Array(png), 'image/jpeg')).toBeNull();
  });

  it('gibt null statt zu werfen, wenn die Bytes kein Bild sind', async () => {
    expect(await anzeigefassung(new Uint8Array([1, 2, 3, 4]), 'image/heic')).toBeNull();
    expect(await anzeigefassung(new Uint8Array([1, 2, 3, 4]), 'image/tiff')).toBeNull();
    expect(await anzeigefassung(new Uint8Array([1, 2, 3, 4]), 'application/pdf')).toBeNull();
  });
});

/* ---------------------------------------------------------------------------
   Die Grenze fuer Bildpunkte (ADR 0298, Punkt 2).

   Gross werden die Bilder nur im Kopf: die HEIC-Datei von oben mit anderen
   Abmessungen in ihrem `ispe`-Kasten, und ein PNG aus Kopf und einem Byte.
   Ausgepackt waeren beide 400 Megapixel. Dass die Tests in Millisekunden
   durchlaufen, ist selbst ein Teil der Aussage: ausgepackt wird nichts.
   --------------------------------------------------------------------------- */

/** Die HEIC von oben, mit `breite` x `hoehe` im Kopf. Die Bildpunkte bleiben 96 x 64. */
function heicMitKopf(breite: number, hoehe: number): Uint8Array {
  const kopie = Buffer.from(HEIC);
  const stelle = kopie.indexOf('ispe', 0, 'latin1');
  kopie.writeUInt32BE(breite, stelle + 8);
  kopie.writeUInt32BE(hoehe, stelle + 12);
  return new Uint8Array(kopie);
}

/**
 * Ein PNG aus Kopf und einem Byte Bilddaten. Ohne IDAT haelt sharp den Kopf
 * fuer kaputt, und der Test pruefte etwas anderes, als er sagt.
 */
function pngNurKopf(breite: number, hoehe: number): Uint8Array {
  const block = (typ: string, daten: Buffer) => {
    const laenge = Buffer.alloc(4);
    laenge.writeUInt32BE(daten.length);
    const inhalt = Buffer.concat([Buffer.from(typ, 'latin1'), daten]);
    const pruefsumme = Buffer.alloc(4);
    pruefsumme.writeUInt32BE(crc32(inhalt));
    return Buffer.concat([laenge, inhalt, pruefsumme]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(breite, 0);
  ihdr.writeUInt32BE(hoehe, 4);
  ihdr[8] = 8;
  return new Uint8Array(Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), block('IHDR', ihdr),
    block('IDAT', deflateSync(Buffer.alloc(1))), block('IEND', Buffer.alloc(0)),
  ]));
}

describe('bildpunkte', () => {
  it('liest die Abmessungen einer HEIC', async () => {
    expect(await bildpunkte(new Uint8Array(HEIC), 'image/heic')).toBe(96 * 64);
  });

  // Ueber rund 268 Megapixeln lehnt sharp schon das Lesen des Kopfes ab,
  // wenn man es laesst. Dann kaeme null, und das Bild ginge durch.
  it('liest sie aus dem Kopf, ohne auszupacken, auch ueber der Grenze von sharp', async () => {
    expect(await bildpunkte(heicMitKopf(20_000, 20_000), 'image/heic')).toBe(400_000_000);
    expect(await bildpunkte(pngNurKopf(20_000, 20_000), 'image/png')).toBe(400_000_000);
  });

  it('gibt null fuer etwas, das kein Bild ist, und fuer einen kaputten Kopf', async () => {
    expect(await bildpunkte(new Uint8Array([1, 2, 3]), 'application/pdf')).toBeNull();
    expect(await bildpunkte(new Uint8Array([1, 2, 3]), 'image/heic')).toBeNull();
    expect(await bildpunkte(new Uint8Array([1, 2, 3]), 'image/png')).toBeNull();
  });
});

describe('Ein Bild ueber der Grenze', () => {
  it('bekommt keine Anzeigefassung, und es wird nicht ausgepackt', async () => {
    expect(await anzeigefassung(heicMitKopf(20_000, 20_000), 'image/heic')).toBeNull();
  });

  it('wird beim Hochladen abgelehnt, bevor die Datenbank gefragt ist', async () => {
    const ohneDatenbank = new Proxy({}, {
      get() { throw new Error('Die Datenbank darf hier nicht gefragt werden.'); },
    }) as Angemeldet['client'];
    const antwort = await nimmBelegAn(
      { client: ohneDatenbank, benutzerId: 'b', email: '', token: '' } as Angemeldet,
      { daten: heicMitKopf(20_000, 20_000), dateiname: 'riesig.heic' },
    );
    expect(antwort.ok).toBe(false);
    expect(!antwort.ok && antwort.code).toBe('datei_zu_gross');
    expect(!antwort.ok && antwort.meldung).toContain('400 Megapixel');
  });

  it('liegt ueber jedem echten Material', () => {
    // 8160 x 6144: eine 50-Megapixel-Handykamera. 7016 x 9921: A3 mit 600 dpi.
    expect(8160 * 6144).toBeLessThan(HOECHSTE_BILDPUNKTE);
    expect(7016 * 9921).toBeLessThan(HOECHSTE_BILDPUNKTE);
  });
});

/* ---------------------------------------------------------------------------
   PDF: eine Fassung je Seite (ADR 0187).

   Die beiden Fallen, die diese Tests festhalten, stehen in ADR 0187 unter
   Folgen - beide am 2026-09-23 beim Bauen gefunden:

   1. PDFium nennt seinen Farbraum `BGRA` und liefert die Reihenfolge, die
      `sharp` als RGBA erwartet. Wer die Kanaele "korrigiert", vertauscht Rot
      und Blau. An einem schwarzweissen Scan - und alle elf Dokumente des
      Bestands sind schwarzweiss - waere das unsichtbar geblieben.
   2. Eine Seite muss vor jedem Zeichnen frisch geholt werden. Dieselbe Seite
      ein zweites Mal zu zeichnen bricht die WebAssembly ab.
   --------------------------------------------------------------------------- */
describe('anzeigefassung fuer PDF', () => {
  it('liefert eine Fassung je Seite, in der Reihenfolge des Dokuments', async () => {
    const pdf = pdfMitSeiten([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    const seiten = await anzeigefassung(pdf, 'application/pdf');
    expect(seiten).toHaveLength(3);
    for (const seite of seiten!) {
      expect((await sharp(Buffer.from(seite)).metadata()).format).toBe('webp');
    }
  });

  /* Der Test, der die Kanalreihenfolge festhaelt. Rot bleibt rot, blau bleibt
     blau - und weil beide Seiten geprueft werden, faellt auch ein Vertauschen
     der Seiten auf. */
  it('haelt die Farben, ohne Rot und Blau zu vertauschen', async () => {
    const pdf = pdfMitSeiten([[1, 0, 0], [0, 0, 1]]);
    const seiten = await anzeigefassung(pdf, 'application/pdf');
    expect(seiten).toHaveLength(2);

    const rot = await mitte(seiten![0]);
    expect(rot.r).toBeGreaterThan(200);
    expect(rot.b).toBeLessThan(60);

    const blau = await mitte(seiten![1]);
    expect(blau.b).toBeGreaterThan(200);
    expect(blau.r).toBeLessThan(60);
  });

  it('zeichnet auch ein einseitiges PDF', async () => {
    const seiten = await anzeigefassung(pdfMitSeiten([[0, 0, 0]]), 'application/pdf');
    expect(seiten).toHaveLength(1);
  });

  /* Eine PDF-Seite wird IMMER auf die Zielgroesse gezeichnet, auch nach oben -
     anders als ein Bild.

     Ihre Groesse ist ein physisches Mass in Punkten und keine Bildpunktzahl:
     A4 sind 595 mal 842 Punkte. Wer hier "nicht vergroessern" sagt, bekommt
     ein Bild mit 72 dpi, auf dem nichts zu lesen ist. Die erste Fassung dieser
     Funktion hatte genau das, und an den Scans des Bestands fiel es nicht auf,
     weil deren eingebettete Bilder ohnehin gross sind. → ADR 0187 */
  it('zeichnet eine A4-Seite auf die Zielgroesse hoch, nicht auf 72 dpi', async () => {
    const seiten = await anzeigefassung(pdfMitSeiten([[1, 1, 1]], 595, 842), 'application/pdf');
    const m = await sharp(Buffer.from(seiten![0])).metadata();
    expect(m.height).toBe(2400);
    // Auf einen Bildpunkt genau wird die Breite nicht geprueft: PDFium
    // schneidet beim Umrechnen ab, wo `Math.round` aufrunden wuerde. Das
    // Seitenverhaeltnis bleibt, und darauf kommt es an - die Rahmen liegen in
    // Prozent (ADR 0092).
    expect(m.width).toBeGreaterThanOrEqual(Math.floor(595 * (2400 / 842)) - 1);
    expect(m.width).toBeLessThanOrEqual(Math.ceil(595 * (2400 / 842)));
  });

  it('verkleinert eine uebergrosse Seite auf die laengste Kante', async () => {
    const seiten = await anzeigefassung(pdfMitSeiten([[1, 1, 1]], 4800, 2400), 'application/pdf');
    const m = await sharp(Buffer.from(seiten![0])).metadata();
    expect(m.width).toBe(2400);
    expect(m.height).toBe(1200);
  });

  /* Die laengste Kante entscheidet, nicht die Breite: eine quer liegende Seite
     wird an ihrer Breite gemessen. */
  it('misst an der laengsten Kante, auch im Querformat', async () => {
    const seiten = await anzeigefassung(pdfMitSeiten([[1, 1, 1]], 842, 595), 'application/pdf');
    const m = await sharp(Buffer.from(seiten![0])).metadata();
    expect(m.width).toBe(2400);
  });
});

/* ---------------------------------------------------------------------------
   Aufgerichtet oder nicht.

   Die Kehrseite der Anzeigefassung, und der Grund, warum sie hier steht und
   nicht bei der Blattansicht: es ist dieselbe Aussage. Wer eine
   Anzeigefassung bekommt, bekommt sie aufgerichtet - und fuer den bleibt von
   der EXIF-Drehung nichts mehr anzuwenden.

   Am 2026-09-20 wurde das fuer HEIC erkannt und fuer TIFF uebersehen: `sharp`
   richtet ein TIFF beim Umwandeln nach EXIF auf, in der Datenbank stand
   weiterhin die Drehung des Originals, und die Rahmen waeren ein zweites Mal
   gedreht worden. Aufgefallen waere es erst an einem gedrehten Scan.

   Seit ADR 0187 gilt dasselbe fuer PDF: PDFium zeichnet die Seite so, wie ein
   Betrachter sie zeigt, also einschliesslich `/Rotate`.
   --------------------------------------------------------------------------- */
describe('giltAlsAufgerichtet', () => {
  it('bejaht die Formate, die eine Anzeigefassung bekommen', () => {
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.heic')).toBe(true);
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.heif')).toBe(true);
    // Immer 'tiff' und nie 'tif': die Endung im Pfad kommt aus ERLAUBT und
    // nicht aus dem Dateinamen, den der Vermieter mitgeschickt hat.
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.tiff')).toBe(true);
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.pdf')).toBe(true);
  });

  it('verneint, wo EXIF massgeblich bleibt', () => {
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.jpg')).toBe(false);
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.png')).toBe(false);
    expect(giltAlsAufgerichtet('nutzer/haus/beleg.webp')).toBe(false);
  });

  it('verneint ein Blatt ohne Datei - von Hand erfasst', () => {
    expect(giltAlsAufgerichtet(null)).toBe(false);
  });

  /* Die Bedingung wird nicht nachgebaut, sondern gefragt: staende sie hier ein
     zweites Mal, liefen beide Listen auseinander, sobald ein Format dazukommt. */
  it('deckt sich mit brauchtAnzeige', () => {
    for (const endung of ['heic', 'heif', 'tiff', 'jpg', 'png', 'webp', 'pdf', 'xml']) {
      expect(giltAlsAufgerichtet(`n/h/b.${endung}`))
        .toBe(brauchtAnzeige(medientypAus(`n/h/b.${endung}`)));
    }
  });
});

/* ---------------------------------------------------------------------------
   #1549, ADR 0464: ein PDF haelt den Server nicht mehr fest.
   --------------------------------------------------------------------------- */
describe('PDF im eigenen Arbeitsprozess', () => {
  it('gibt null, wenn die Zeitgrenze vor dem Ende erreicht ist, und der Server laeuft weiter', async () => {
    const { ausPdf } = await import('@/lib/server/anzeige');
    const pdf = pdfMitSeiten([[1, 0, 0], [0, 1, 0]]);
    const beginn = Date.now();
    expect(await ausPdf(pdf, 1)).toBeNull();
    expect(Date.now() - beginn).toBeLessThan(5_000);
    expect((await ausPdf(pdf))?.length).toBe(2);
  });

  it('gibt null fuer Bytes, die kein PDF sind, statt zu werfen', async () => {
    const { ausPdf } = await import('@/lib/server/anzeige');
    expect(await ausPdf(new TextEncoder().encode('kein pdf'))).toBeNull();
  });

  it('die Grenze fuer Bilder liegt bei 80 Megapixeln', () => {
    expect(HOECHSTE_BILDPUNKTE).toBe(80_000_000);
  });
});

describe('Eine gescheiterte Anzeige wird eine Stunde nicht wiederholt', () => {
  it('merkt den Fehlschlag und vergisst ihn nach einer Stunde', async () => {
    const { anzeigeGescheitert, anzeigeZuletztGescheitert } = await import('@/lib/server/blatt');
    const t = 1_800_000_000_000;
    expect(anzeigeZuletztGescheitert('b1:pfad', t)).toBe(false);
    anzeigeGescheitert('b1:pfad', t);
    expect(anzeigeZuletztGescheitert('b1:pfad', t + 59 * 60_000)).toBe(true);
    expect(anzeigeZuletztGescheitert('b1:pfad', t + 61 * 60_000)).toBe(false);
  });
});

describe('Eine XML-Rechnung nur zum Herunterladen (#1550)', () => {
  it('signiert das Original einer XML mit download', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('lib/server/blatt.ts', 'utf8'))
      .toContain("original === 'application/xml' ? { download: true } : undefined");
  });
});

