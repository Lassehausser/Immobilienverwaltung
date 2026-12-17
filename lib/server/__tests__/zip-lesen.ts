import { expect } from 'vitest';
import { crc32 } from 'node:zlib';

/* Ein ZIP zuruecklesen, fuer die Tests von „Daten herunterladen" (Issue
   #1348): `export.test.ts` ohne Datenbank, `tests/export.test.ts` mit. */

/** Liest ein gespeichertes ZIP zurueck, ueber das Inhaltsverzeichnis. */
export function liesZip(zip: Uint8Array): Map<string, Uint8Array> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const ende = zip.length - 22;
  expect(v.getUint32(ende, true)).toBe(0x06054b50);
  const anzahl = v.getUint16(ende + 10, true);
  let an = v.getUint32(ende + 16, true);
  const dateien = new Map<string, Uint8Array>();
  for (let i = 0; i < anzahl; i++) {
    expect(v.getUint32(an, true)).toBe(0x02014b50);
    const pruefsumme = v.getUint32(an + 16, true);
    const groesse = v.getUint32(an + 20, true);
    const namenslaenge = v.getUint16(an + 28, true);
    const versatz = v.getUint32(an + 42, true);
    const name = new TextDecoder().decode(zip.subarray(an + 46, an + 46 + namenslaenge));
    expect(v.getUint32(versatz, true)).toBe(0x04034b50);
    const start = versatz + 30 + v.getUint16(versatz + 26, true);
    const daten = zip.subarray(start, start + groesse);
    expect(crc32(daten) >>> 0).toBe(pruefsumme);
    dateien.set(name, daten);
    an += 46 + namenslaenge;
  }
  return dateien;
}

/** Liest einen Strom ganz und haengt die Stuecke aneinander. */
export async function liesStrom(strom: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const stuecke: Uint8Array[] = [];
  const leser = strom.getReader();
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    stuecke.push(value);
  }
  const ganz = new Uint8Array(stuecke.reduce((n, s) => n + s.length, 0));
  let an = 0;
  for (const s of stuecke) {
    ganz.set(s, an);
    an += s.length;
  }
  return ganz;
}
