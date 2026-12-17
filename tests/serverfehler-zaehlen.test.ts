// Die naechtliche Zaehlung der Serverfehler. ADR 0514, Issue #1740.
// Ueber einen eigenen Node-Prozess wie tests/tester-ziel.test.ts: die Datei
// ist ein Skript, und tsc kennt ihre Typen nicht. Der Lauf bei GitHub selbst
// laesst sich hier nicht nachstellen; geprueft wird, was er mit den Zeilen
// aus scripts/serverfehler.sql macht.

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function rufe<T>(name: string, ...argumente: unknown[]): T {
  const code = `import * as m from './scripts/serverfehler-zaehlen.mjs';
    const argumente = ${JSON.stringify(argumente)}.map((a) => a && a.__datum ? new Date(a.__datum) : a);
    process.stdout.write(JSON.stringify(m[${JSON.stringify(name)}](...argumente)));`;
  return JSON.parse(execFileSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8' })) as T;
}

const KONTO_A = '11111111-1111-4111-8111-111111111111';
const KONTO_B = '22222222-2222-4222-8222-222222222222';
const BELEG_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BELEG_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const zeile = (ueber: Record<string, unknown>) => ({
  konto: KONTO_A, handlung: 'anfrage.gescheitert', methode: 'POST', status: '500',
  code: 'serverfehler', kennung: null, meldung: 'fetch failed', ...ueber,
});

describe('Platzhalter im Pfad', () => {
  it('Kennungen, Zahlen und Daten fallen zusammen, feste Woerter bleiben', () => {
    expect(rufe('mitPlatzhaltern', `/api/belege/${BELEG_1}/bestaetigen`)).toBe('/api/belege/:id/bestaetigen');
    expect(rufe('mitPlatzhaltern', '/api/objekte/17/einheiten')).toBe('/api/objekte/:nr/einheiten');
    expect(rufe('mitPlatzhaltern', '/api/finanzen/2026-11-17')).toBe('/api/finanzen/:datum');
    expect(rufe('mitPlatzhaltern', '/api/belege/stapel-zuordnen')).toBe('/api/belege/stapel-zuordnen');
  });

  it('der Anfrageteil faellt weg, er kann Eingaben tragen', () => {
    expect(rufe('mitPlatzhaltern', '/api/suche?q=Mustermann')).toBe('/api/suche');
  });

  it('was nach Eingabe aussieht, wird zu :wert oder :id', () => {
    expect(rufe('mitPlatzhaltern', '/api/belege/Rechnung%20Stadtwerke.pdf')).toBe('/api/belege/:wert');
    expect(rufe('mitPlatzhaltern', '/api/x/Max.Mustermann@example.org')).toBe('/api/x/:wert');
    expect(rufe('mitPlatzhaltern', '/api/x/a1b2c3d4e5f6a7b8c9d0')).toBe('/api/x/:id');
    expect(rufe('mitPlatzhaltern', '/api/x/strasse12345')).toBe('/api/x/:wert');
  });

  it('ohne Pfad steht das da', () => {
    expect(rufe('mitPlatzhaltern', null)).toBe('(ohne Pfad)');
  });
});

describe('Meldung ohne Inhalte', () => {
  it('Adresse, Kennung, Konto, Zahlen und Text in Anfuehrungszeichen fallen weg', () => {
    expect(rufe('entschaerft',
      `Konto max@example.org, Beleg ${BELEG_1}, IBAN DE89 3704 0044 0532 0130 00, Betrag 123456, Name „Erika Muster“ und 'Musterweg 12'`,
    )).toBe("Konto <adresse>, Beleg <id>, IBAN <konto>, Betrag <zahl>, Name „…“ und '…'");
  });

  it('Bezeichner der Datenbank bleiben, Werte in Anfuehrungszeichen nicht', () => {
    expect(rufe('entschaerft', 'duplicate key value violates unique constraint "objekt_anschrift_key"'))
      .toBe('duplicate key value violates unique constraint "objekt_anschrift_key"');
    expect(rufe('entschaerft', 'invalid input syntax for type uuid: "Erika Muster"'))
      .toBe('invalid input syntax for type uuid: "…"');
  });

  it('lange Meldungen werden gekuerzt, Zeilenumbrueche zu Leerzeichen', () => {
    const lang = rufe<string>('entschaerft', `Anfang\nweiter ${'x'.repeat(300)}`);
    expect(lang.length).toBe(140);
    expect(lang.startsWith('Anfang weiter ')).toBe(true);
    expect(lang.endsWith('…')).toBe(true);
  });
});

describe('Gruppieren', () => {
  it('derselbe Fehler an zwei Belegen und zwei Konten ist eine Gruppe', () => {
    const gruppen = rufe<Array<Record<string, unknown>>>('gruppiere', [
      zeile({ pfad: `/api/belege/${BELEG_1}/lesen` }),
      zeile({ pfad: `/api/belege/${BELEG_2}/lesen` }),
      zeile({ pfad: `/api/belege/${BELEG_2}/lesen`, konto: KONTO_B }),
      zeile({ pfad: '/api/objekte', methode: 'get', kennung: 'objekt_nicht_geladen', meldung: 'Das Objekt war nicht zu laden.' }),
    ]);
    expect(gruppen).toEqual([
      { methode: 'POST', ort: '/api/belege/:id/lesen', status: '500', code: 'serverfehler', meldung: 'fetch failed', anzahl: 3, konten: 2 },
      { methode: 'GET', ort: '/api/objekte', status: '500', code: 'serverfehler', meldung: 'Kennung objekt_nicht_geladen', anzahl: 1, konten: 1 },
    ]);
  });

  it('verschiedene Meldungen am selben Ort bleiben getrennt', () => {
    const gruppen = rufe<unknown[]>('gruppiere', [
      zeile({ pfad: '/api/objekte', meldung: 'fetch failed' }),
      zeile({ pfad: '/api/objekte', meldung: 'Absturz: TypeError', code: 'absturz' }),
    ]);
    expect(gruppen).toHaveLength(2);
  });

  it('ein Absturz behaelt seine Meldung, eine Absage mit 5xx ihren Code', () => {
    const gruppen = rufe<Array<Record<string, unknown>>>('gruppiere', [
      zeile({ pfad: '/api/belege', code: 'absturz', meldung: 'Absturz: TypeError' }),
      zeile({ pfad: '/api/belege', handlung: 'anfrage.abgewiesen', code: 'ablage_gescheitert', status: '502', meldung: 'Bucket not found' }),
    ]);
    expect(gruppen.map((g) => [g.code, g.status, g.meldung])).toEqual([
      ['absturz', '500', 'Absturz: TypeError'],
      ['ablage_gescheitert', '502', 'Bucket not found'],
    ]);
  });
});

describe('Zusammenfassung', () => {
  const jetzt = { __datum: '2026-11-17T22:47:00Z' };

  it('ohne Fehler: ein Satz und nichts zu melden', () => {
    const z = rufe<{ text: string; anzahl: number }>('zusammenfassung', [], jetzt);
    expect(z.anzahl).toBe(0);
    expect(z.text).toContain('Keine Serverfehler.');
    expect(z.text).toContain('16.11.2026, 23:47');
    expect(z.text).toContain('17.11.2026, 23:47');
  });

  it('mit Fehlern: Tabelle mit Anzahl und Konten, kein Konto im Text', () => {
    const z = rufe<{ text: string; anzahl: number; konten: number }>('zusammenfassung', [
      zeile({ pfad: `/api/belege/${BELEG_1}/lesen` }),
      zeile({ pfad: `/api/belege/${BELEG_2}/lesen`, konto: KONTO_B }),
      zeile({ pfad: '/api/objekte', meldung: 'a | b `c`' }),
    ], jetzt);
    expect(z.anzahl).toBe(3);
    expect(z.konten).toBe(2);
    expect(z.text).toContain('**3 Serverfehler bei 2 Konten.**');
    expect(z.text).toContain('| 2 | 2 | POST | `/api/belege/:id/lesen` | 500 | serverfehler | fetch failed |');
    expect(z.text).toContain("a \\| b 'c'");
    expect(z.text).not.toContain(KONTO_A);
    expect(z.text).not.toContain(KONTO_B);
    expect(z.text).not.toContain(BELEG_1);
  });

  it('ein Konto steht in der Einzahl', () => {
    const z = rufe<{ text: string }>('zusammenfassung', [zeile({ pfad: '/api/objekte' })], jetzt);
    expect(z.text).toContain('**1 Serverfehler bei 1 Konto.**');
  });
});

describe('Aufruf wie im Lauf bei GitHub', () => {
  function lauf(eingabe: string) {
    const ordner = mkdtempSync(join(tmpdir(), 'serverfehler-'));
    try {
      const datei = join(ordner, 'zeilen.jsonl');
      const summe = join(ordner, 'summe.md');
      writeFileSync(datei, eingabe);
      writeFileSync(summe, '');
      const r = spawnSync('node', ['scripts/serverfehler-zaehlen.mjs', datei], {
        encoding: 'utf8',
        env: { ...process.env, GITHUB_STEP_SUMMARY: summe, GITHUB_ACTIONS: 'true' },
      });
      return { status: r.status, ausgabe: r.stdout, summe: readFileSync(summe, 'utf8') };
    } finally {
      rmSync(ordner, { recursive: true, force: true });
    }
  }

  it('leer: gruen, die Zusammenfassung sagt es', () => {
    const r = lauf('');
    expect(r.status).toBe(0);
    expect(r.summe).toContain('Keine Serverfehler.');
  });

  it('mit Fehlern: rot, mit Hinweis fuer GitHub und Tabelle in der Zusammenfassung', () => {
    const r = lauf(`${JSON.stringify(zeile({ pfad: '/api/objekte' }))}\n\n${JSON.stringify(zeile({ pfad: '/api/objekte', konto: KONTO_B }))}\n`);
    expect(r.status).toBe(1);
    expect(r.ausgabe).toContain('::error title=Serverfehler::2 Serverfehler bei 2 Konten in den letzten 24 Stunden.');
    expect(r.summe).toContain('| 2 | 2 | POST | `/api/objekte` |');
  });

  it('eine unlesbare Zeile laesst den Lauf scheitern statt still zu zaehlen', () => {
    const r = lauf('kein json\n');
    expect(r.status).not.toBe(0);
  });
});
