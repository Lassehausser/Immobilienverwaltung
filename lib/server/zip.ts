// Ein ZIP-Archiv ohne Bibliothek, fuer „Daten herunterladen" (Issue #1348).
//
// Ein Paket dafuer waere nach ADR 0005 freigabepflichtig, und gebraucht wird
// nur der einfachste Teil des Formats: Dateien **gespeichert**, nicht
// gepackt. Belege sind PDF, JPEG, HEIC und WebP; die sind schon gepackt, und
// ein zweites Packen spart dort nichts. Die Pruefsumme kommt aus `node:zlib`.
//
// Geschrieben wird Eintrag fuer Eintrag in einen Strom: der Server haelt nie
// mehr als eine Datei im Speicher, auch bei einem Konto mit Tausenden
// Dokumenten. Kein ZIP64: ab 4 GiB oder 65 535 Eintraegen bricht `ZipSchreiber`
// ab, bevor er ein kaputtes Archiv liefert. Die Grenze prueft `export.ts`
// schon vorher an der Summe der Dateigroessen.

import { crc32 } from 'node:zlib';

export const ZIP_HOECHSTGROESSE = 0xffff_ffff;
export const ZIP_HOECHSTEINTRAEGE = 0xffff;

/** Datum und Uhrzeit im Format von MS-DOS, wie ZIP sie fuehrt. */
function dosZeit(zeit: Date): { zeit: number; datum: number } {
  const jahr = Math.max(1980, zeit.getFullYear());
  return {
    zeit: (zeit.getHours() << 11) | (zeit.getMinutes() << 5) | Math.floor(zeit.getSeconds() / 2),
    datum: ((jahr - 1980) << 9) | ((zeit.getMonth() + 1) << 5) | zeit.getDate(),
  };
}

interface Verzeichniseintrag {
  name: Uint8Array;
  pruefsumme: number;
  groesse: number;
  versatz: number;
}

/** Bit 11: der Name steht in UTF-8. Sonst zeigt Windows „Häuser" als „H„user". */
const UTF8 = 0x0800;

/**
 * Schreibt ein Archiv Stueck fuer Stueck. `datei()` gibt die Bytes des
 * Eintrags zurueck, `ende()` das Inhaltsverzeichnis; der Aufrufer reicht beides
 * in denselben Strom.
 */
export class ZipSchreiber {
  private readonly eintraege: Verzeichniseintrag[] = [];
  private versatz = 0;
  private readonly zeit: { zeit: number; datum: number };

  constructor(zeitpunkt: Date) {
    this.zeit = dosZeit(zeitpunkt);
  }

  datei(pfad: string, daten: Uint8Array): Uint8Array {
    if (this.eintraege.length >= ZIP_HOECHSTEINTRAEGE) throw new Error('ZIP: mehr als 65535 Einträge');
    const name = new TextEncoder().encode(pfad);
    const kopf = new Uint8Array(30 + name.length);
    const k = new DataView(kopf.buffer);
    const pruefsumme = crc32(daten) >>> 0;
    k.setUint32(0, 0x04034b50, true);
    k.setUint16(4, 20, true);
    k.setUint16(6, UTF8, true);
    k.setUint16(8, 0, true); // gespeichert
    k.setUint16(10, this.zeit.zeit, true);
    k.setUint16(12, this.zeit.datum, true);
    k.setUint32(14, pruefsumme, true);
    k.setUint32(18, daten.length, true);
    k.setUint32(22, daten.length, true);
    k.setUint16(26, name.length, true);
    k.setUint16(28, 0, true);
    kopf.set(name, 30);

    const eintrag = { name, pruefsumme, groesse: daten.length, versatz: this.versatz };
    this.versatz += kopf.length + daten.length;
    if (this.versatz > ZIP_HOECHSTGROESSE) throw new Error('ZIP: Archiv größer als 4 GiB');
    this.eintraege.push(eintrag);

    const stueck = new Uint8Array(kopf.length + daten.length);
    stueck.set(kopf, 0);
    stueck.set(daten, kopf.length);
    return stueck;
  }

  ende(): Uint8Array {
    const teile: Uint8Array[] = [];
    let groesse = 0;
    for (const e of this.eintraege) {
      const z = new Uint8Array(46 + e.name.length);
      const v = new DataView(z.buffer);
      v.setUint32(0, 0x02014b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 20, true);
      v.setUint16(8, UTF8, true);
      v.setUint16(10, 0, true);
      v.setUint16(12, this.zeit.zeit, true);
      v.setUint16(14, this.zeit.datum, true);
      v.setUint32(16, e.pruefsumme, true);
      v.setUint32(20, e.groesse, true);
      v.setUint32(24, e.groesse, true);
      v.setUint16(28, e.name.length, true);
      // Zusatzfeld, Kommentar, Datentraeger, interne Merkmale: alles 0.
      v.setUint32(38, 0, true); // externe Merkmale
      v.setUint32(42, e.versatz, true);
      z.set(e.name, 46);
      teile.push(z);
      groesse += z.length;
    }
    const schluss = new Uint8Array(22);
    const s = new DataView(schluss.buffer);
    s.setUint32(0, 0x06054b50, true);
    s.setUint16(8, this.eintraege.length, true);
    s.setUint16(10, this.eintraege.length, true);
    s.setUint32(12, groesse, true);
    s.setUint32(16, this.versatz, true);
    teile.push(schluss);

    const alles = new Uint8Array(groesse + schluss.length);
    let an = 0;
    for (const t of teile) {
      alles.set(t, an);
      an += t.length;
    }
    return alles;
  }
}
