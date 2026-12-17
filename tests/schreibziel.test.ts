// Jedes Skript, das schreibt, nennt sein Ziel und verweigert die Datenbank
// der Tester ohne ausdrueckliche Angabe. ADR 0450, Punkt 7; Issue #1425.
//
// Geprueft wird die reine Bewertung aus scripts/ziel.mjs, ueber einen eigenen
// Node-Prozess wie in tests/geschuetzte-pfade.test.ts: die Datei ist ein
// Skript und kein Teil des Programms, und tsc kennt ihre Typen nicht.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Urteil = { erlaubt: boolean; satz: string };

const PROJEKTE = { uebung: 'uebungsref', tester: 'testerref' };

function bewerte(projekt: string | null, argumente: string[], optionen: { nieTester?: boolean } = {}): Urteil {
  const code = `import { bewerteZiel } from './scripts/ziel.mjs';
    process.stdout.write(JSON.stringify(bewerteZiel(${JSON.stringify(projekt)}, ${JSON.stringify(PROJEKTE)},
      ${JSON.stringify(argumente)}, ${JSON.stringify(optionen)})));`;
  return JSON.parse(execFileSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8' })) as Urteil;
}

describe('Schreibziel der Skripte', () => {
  it('die Uebungsdatenbank ist erlaubt und wird genannt', () => {
    const u = bewerte('uebungsref', []);
    expect(u.erlaubt).toBe(true);
    expect(u.satz).toContain('Uebungsdatenbank');
  });

  it('die Datenbank der Tester nur mit --testerdatenbank', () => {
    expect(bewerte('testerref', []).erlaubt).toBe(false);
    expect(bewerte('testerref', ['--wirklich']).erlaubt).toBe(false);
    const mit = bewerte('testerref', ['--testerdatenbank']);
    expect(mit.erlaubt).toBe(true);
    expect(mit.satz).toContain('Datenbank der Tester');
  });

  it('ein Skript mit nieTester schreibt dort auch mit der Angabe nicht', () => {
    expect(bewerte('testerref', ['--testerdatenbank'], { nieTester: true }).erlaubt).toBe(false);
    expect(bewerte('uebungsref', [], { nieTester: true }).erlaubt).toBe(true);
  });

  it('ein unbekanntes gehostetes Projekt ist nie erlaubt', () => {
    expect(bewerte('fremdref', ['--testerdatenbank']).erlaubt).toBe(false);
  });

  it('die lokale Datenbank ist erlaubt', () => {
    expect(bewerte(null, []).erlaubt).toBe(true);
  });

  it.each([
    ['https://abcdefghijklmnopqrst.supabase.co', 'abcdefghijklmnopqrst'],
    ['http://127.0.0.1:54321', null],
    ['http://localhost:54321', null],
    ['https://db.beispiel.de', 'adresse:db.beispiel.de'],
    ['keine adresse', 'adresse:unlesbar'],
  ])('die Adresse %s ergibt %s (#1425)', (adresse, erwartet) => {
    const code = `import { projektDerAdresse } from './scripts/ziel.mjs';
      process.stdout.write(JSON.stringify(projektDerAdresse(${JSON.stringify(adresse)})));`;
    expect(JSON.parse(execFileSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8' }))).toBe(erwartet);
  });

  it('eine Adresse ausserhalb von supabase.co ist ein unbekanntes Projekt und gesperrt (#1425)', () => {
    expect(bewerte('adresse:db.beispiel.de', ['--testerdatenbank']).erlaubt).toBe(false);
  });

  it('solange die Tester-Kennung fehlt, ist jedes andere gehostete Projekt unbekannt', () => {
    const code = `import { bewerteZiel } from './scripts/ziel.mjs';
      process.stdout.write(JSON.stringify(bewerteZiel('neuref', { uebung: 'uebungsref', tester: null }, [])));`;
    const u = JSON.parse(execFileSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8' })) as Urteil;
    expect(u.erlaubt).toBe(false);
  });

  it('supabase/projekte.json nennt die Uebungsdatenbank', () => {
    const projekte = JSON.parse(readFileSync('supabase/projekte.json', 'utf8')) as { uebung: unknown };
    expect(projekte.uebung).toMatch(/^[a-z0-9]{20}$/);
  });

  // Bis zum 2026-11-04 stand hier eine feste Liste von vier Namen, und ein
  // neues Skript fiel nicht auf; lauf-sichern.mjs fehlte (#1425, Befund 2).
  // Jetzt wird gesucht: jedes Skript, das mit dem Dienstschluessel einen
  // Client baut oder ueber die CLI an die verknuepfte Datenbank geht, ruft
  // die Pruefung, oder es steht unten mit Grund.
  const OHNE_PRUEFUNG: Record<string, string> = {
    'scripts/feedback.mjs': 'liest nur Feedback und nennt das Projekt; Zweck ist die Datenbank der Tester',
    'scripts/protokoll.mjs': 'liest nur das Protokoll eines Kontos auf die Konsole',
    'scripts/laeufe.mjs': 'liest nur archivierte Testlaeufe der Uebungsdatenbank',
    'scripts/positionen.mjs': 'liest nur gelesene Positionen auf die Konsole',
    'scripts/schema.mjs': 'liest nur den Aufbau der Datenbank, keine Daten',
    'scripts/typen-aktuell.mjs': 'erzeugt nur die Typen aus dem Aufbau',
    'scripts/pruefe-harte-regeln.mjs': 'nennt die Namen nur als Suchmuster',
  };

  function skripte(): string[] {
    const aus = (ordner: string) => readdirSync(ordner).filter((d) => d.endsWith('.mjs')).map((d) => `${ordner}/${d}`);
    const skills = (existsSync('.claude/skills') ? readdirSync('.claude/skills') : []).map((s) => `.claude/skills/${s}/scripts`).filter((o) => existsSync(o));
    return [...aus('scripts'), ...skills.flatMap(aus)];
  }

  it('jedes Skript mit Dienstschluessel oder --linked ruft die Pruefung, oder es steht mit Grund in der Liste', () => {
    const ohne = skripte().filter((pfad) => {
      const text = readFileSync(pfad, 'utf8');
      return /SUPABASE_SERVICE_ROLE_KEY|--linked/.test(text) && !text.includes('pruefeSchreibziel(');
    });
    expect(ohne.filter((pfad) => !(pfad in OHNE_PRUEFUNG))).toEqual([]);
  });

  it('die Liste ohne Pruefung enthaelt nur, was es gibt und was die Pruefung braeuchte', () => {
    for (const pfad of Object.keys(OHNE_PRUEFUNG)) {
      expect(existsSync(pfad), pfad).toBe(true);
      expect(readFileSync(pfad, 'utf8'), pfad).not.toContain('pruefeSchreibziel(');
    }
  });

  it('die Datenbanktests fragen dieselbe Wache, wie ein Skript, das dort nie schreibt', () => {
    expect(readFileSync('vitest.config.ts', 'utf8')).toContain("setupFiles: ['tests/datenbank-ziel.mjs']");
    expect(readFileSync('tests/datenbank-ziel.mjs', 'utf8')).toContain('{ nieTester: true }');
  });
});
