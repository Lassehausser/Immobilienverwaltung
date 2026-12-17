import { describe, expect, it } from 'vitest';
import { ZipSchreiber } from '../zip.ts';
import { belegpfade, fassungspfade, hausordner, liesmich, sichererName, type Belegdatei } from '../export.ts';
import { liesZip as lies } from './zip-lesen.ts';

/* „Daten herunterladen" (Issue #1348): das Archiv ohne Bibliothek, und wo
   jedes Dokument darin liegt. */

describe('ZipSchreiber', () => {
  it('schreibt ein Archiv, das sich mit Pruefsumme zuruecklesen laesst', () => {
    const z = new ZipSchreiber(new Date('2026-10-27T10:00:00'));
    const teile = [
      z.datei('Häuser/2025/Rechnung.pdf', new TextEncoder().encode('%PDF-1.7 Inhalt')),
      z.datei('Stammdaten/objekte.json', new TextEncoder().encode('[]\n')),
      z.datei('leer.txt', new Uint8Array(0)),
      z.ende(),
    ];
    const zip = new Uint8Array(teile.reduce((s, t) => s + t.length, 0));
    let an = 0;
    for (const t of teile) { zip.set(t, an); an += t.length; }
    const dateien = lies(zip);
    expect([...dateien.keys()]).toEqual(['Häuser/2025/Rechnung.pdf', 'Stammdaten/objekte.json', 'leer.txt']);
    expect(new TextDecoder().decode(dateien.get('Häuser/2025/Rechnung.pdf'))).toBe('%PDF-1.7 Inhalt');
  });
});

const beleg = (teil: Partial<Belegdatei>): Belegdatei => ({
  id: '00000000-0000-0000-0000-000000000001', objekt_id: 'h1', datei_pfad: 'u/eingang/x.pdf',
  original_dateiname: 'Rechnung.pdf', rechnungsdatum: '2025-03-01', bezahlt_im_jahr: null,
  erstellt_am: '2026-01-05T08:00:00Z', groesse_bytes: 10, ...teil,
});

describe('Pfade im Archiv', () => {
  it('ein Ordner je Haus, gleiche Namen bekommen eine Nummer', () => {
    const ordner = hausordner([
      { id: 'h1', bezeichnung: 'Am Markt', strasse: null, hausnummer: null },
      { id: 'h2', bezeichnung: null, strasse: 'Hauptstraße', hausnummer: '5' },
      { id: 'h3', bezeichnung: 'am markt', strasse: null, hausnummer: null },
    ]);
    expect([...ordner.values()]).toEqual(['Am Markt', 'Hauptstraße 5', 'am markt (2)']);
  });

  it('Jahr aus Rechnungsdatum, sonst Zahlungsjahr, sonst Hochladen; ohne Objekt eigener Ordner', () => {
    const ordner = new Map([['h1', 'Am Markt']]);
    const pfade = belegpfade([
      beleg({ id: 'a' }),
      beleg({ id: 'b', rechnungsdatum: null, bezahlt_im_jahr: 2024 }),
      beleg({ id: 'c', rechnungsdatum: null, objekt_id: null }),
    ], ordner, new Set());
    expect(pfade.get('a')).toBe('Am Markt/2025/Rechnung.pdf');
    expect(pfade.get('b')).toBe('Am Markt/2024/Rechnung.pdf');
    expect(pfade.get('c')).toBe('Ohne Objekt/2026/Rechnung.pdf');
  });

  it('kein Name doppelt, keine Trenner im Namen, Endung aus der Ablage', () => {
    const vergeben = new Set<string>();
    const pfade = belegpfade([
      beleg({ id: 'a' }),
      beleg({ id: 'b' }),
      beleg({ id: 'c', original_dateiname: '../geheim/Foto', datei_pfad: 'u/eingang/c.heic' }),
      beleg({ id: 'd12345678', original_dateiname: null }),
    ], new Map([['h1', 'Haus']]), vergeben);
    expect(pfade.get('a')).toBe('Haus/2025/Rechnung.pdf');
    expect(pfade.get('b')).toBe('Haus/2025/Rechnung (2).pdf');
    expect(pfade.get('c')).toBe('Haus/2025/_geheim_Foto.heic');
    expect(pfade.get('d12345678')).toBe('Haus/2025/Dokument-d1234567.pdf');
  });

  it('freigegebene Abrechnungen liegen im Jahr unter „Abrechnungen an Mieter"', () => {
    const pfade = fassungspfade([
      { id: 'f', datei_pfad: 'u/f.pdf', objekt_id: 'h1', einheit: 'EG links', zeitraum_von: '2025-01-01', fassung: 2, groesse_bytes: 1 },
    ], new Map([['h1', 'Haus']]), new Set());
    expect(pfade.get('f')).toBe('Haus/2025/Abrechnungen an Mieter/Betriebskostenabrechnung-2025-EG links-Fassung-2.pdf');
  });

  it('sichererName ersetzt Leeres und Steuerzeichen', () => {
    expect(sichererName('  ', 'Haus')).toBe('Haus');
    expect(sichererName('a\u0000b:c', 'x')).toBe('a_b_c');
  });

  it('LIESMICH nennt fehlende Dateien', () => {
    expect(liesmich(new Date('2026-10-27T10:00:00Z'), ['Haus/2025/a.pdf'])).toContain('- Haus/2025/a.pdf');
    expect(liesmich(new Date('2026-10-27T10:00:00Z'), [])).not.toContain('nicht zu holen');
  });
});
