// Laengengrenzen fuer Anmeldung, Erneuerung und Dateinamen. Befunde 15 und 16
// der zweiten Sicherheitspruefung vom 2026-10-22: ein Passwort von 2 MB ging
// an den Anmeldedienst, ein Dateiname von mehreren MB ungekuerzt in
// Datenbank, Protokoll und Listen.

import { describe, expect, it } from 'vitest';
import { alsAnmeldedaten, alsErneuerung } from '@/lib/server/anmeldung';
import { bereinigterDateiname } from '@/lib/server/belege';

describe('Anmeldung und Erneuerung', () => {
  it('nimmt gewoehnliche Angaben an', () => {
    expect(alsAnmeldedaten({ email: 'a@b.de', passwort: 'x'.repeat(64) })).toEqual({ email: 'a@b.de', passwort: 'x'.repeat(64) });
    expect(alsErneuerung({ erneuerung: 'abc123' })).toBe('abc123');
  });

  it('weist zu lange Adresse, zu langes Passwort und zu langen Schein ab', () => {
    expect(alsAnmeldedaten({ email: `${'a'.repeat(320)}@b.de`, passwort: 'p' })).toBeNull();
    expect(alsAnmeldedaten({ email: 'a@b.de', passwort: 'p'.repeat(1025) })).toBeNull();
    expect(alsAnmeldedaten({ email: 'a@b.de', passwort: 'p'.repeat(2 * 1024 * 1024) })).toBeNull();
    expect(alsErneuerung({ erneuerung: 's'.repeat(1025) })).toBeNull();
  });

  it('genau an der Grenze ist erlaubt', () => {
    expect(alsAnmeldedaten({ email: 'a@b.de', passwort: 'p'.repeat(1024) })).not.toBeNull();
    expect(alsErneuerung({ erneuerung: 's'.repeat(1024) })).not.toBeNull();
  });
});

describe('Dateiname', () => {
  it('laesst einen gewoehnlichen Namen stehen', () => {
    expect(bereinigterDateiname('Rechnung Müller 2025.pdf')).toBe('Rechnung Müller 2025.pdf');
  });

  it('nimmt Steuerzeichen und Leerraum am Rand heraus', () => {
    expect(bereinigterDateiname('  a\r\nb\u0000c.pdf\t')).toBe('abc.pdf');
  });

  it('leer oder nur Steuerzeichen wird ohne-namen', () => {
    expect(bereinigterDateiname('')).toBe('ohne-namen');
    expect(bereinigterDateiname(undefined)).toBe('ohne-namen');
    expect(bereinigterDateiname('\u0001\u0002')).toBe('ohne-namen');
  });

  it('kuerzt auf 255 Zeichen und behaelt die Endung', () => {
    const lang = bereinigterDateiname(`${'x'.repeat(5000)}.pdf`);
    expect(lang).toHaveLength(255);
    expect(lang.endsWith('.pdf')).toBe(true);
  });
});
