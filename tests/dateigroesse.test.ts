import { describe, expect, it } from 'vitest';
import { groesseLesbar } from '@/components/upload';

/* ===========================================================================
   Wie eine Dateigroesse am Bildschirm steht.

   **Warum diese Datei existiert.** Am 2026-09-18 bekam der Beleg eine Spalte
   fuer seine Groesse (Migration 0041), und `null` heisst dort ausdruecklich
   "nicht festgehalten" und nicht "null Bytes" — die Ablage nimmt eine leere
   Datei gar nicht an. Die Oberflaeche hat daraus trotzdem "0 B" gemacht: an
   beiden Aufrufstellen stand `?? 0`. Jeder Beleg, der vor der Migration
   abgelegt wurde, behauptete damit eine Groesse, die er nie hatte.

   Der erste Fall unten ist die Zusicherung, die das gefangen haette.

   Es wird nichts gerendert und keine Datenbank gebraucht.
   =========================================================================== */

describe('groesseLesbar', () => {
  it('sagt nichts, wo nichts gemessen wurde', () => {
    // Nicht "0 B", nicht "unbekannt", nicht "—": die Spalte in der Liste
    // bleibt leer. Wer nichts weiss, sagt nichts.
    expect(groesseLesbar(null)).toBe('');
  });

  it('nennt Bytes, solange es Bytes sind', () => {
    expect(groesseLesbar(1)).toBe('1 B');
    expect(groesseLesbar(1023)).toBe('1023 B');
  });

  it('geht bei 1024 auf Kilobyte ueber', () => {
    expect(groesseLesbar(1024)).toBe('1 KB');
    expect(groesseLesbar(240 * 1024)).toBe('240 KB');
  });

  it('nennt Megabyte mit einer Nachkommastelle und Komma', () => {
    // Komma und nicht Punkt: die Oberflaeche ist deutsch, und eine Groesse
    // steht neben Betraegen, die es auch sind.
    expect(groesseLesbar(6.7 * 1024 * 1024)).toBe('6,7 MB');
    expect(groesseLesbar(25 * 1024 * 1024)).toBe('25,0 MB');
  });
});
