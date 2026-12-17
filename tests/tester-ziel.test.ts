// Ob die Angaben bei GitHub alle auf die Datenbank der Tester zeigen, bevor
// "Online stellen" baut und bevor die Sicherung abzieht. #1425, #1426.
// Ueber einen eigenen Node-Prozess wie tests/schreibziel.test.ts: die Datei
// ist ein Skript, und tsc kennt ihre Typen nicht.

import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

function abweichungen(angaben: Record<string, unknown>): string[] {
  const code = `import { abweichungen } from './scripts/tester-ziel.mjs';
    process.stdout.write(JSON.stringify(abweichungen(${JSON.stringify(angaben)})));`;
  return JSON.parse(execFileSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8' })) as string[];
}

const TESTER = 'testerkennung00000000';

describe('Ziel der Laeufe bei GitHub', () => {
  it('alles auf die Datenbank der Tester: nichts zu melden', () => {
    expect(abweichungen({
      tester: TESTER,
      adresse: `https://${TESTER}.supabase.co`,
      verbindung: `postgresql://postgres.${TESTER}:geheim@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`,
    })).toEqual([]);
    expect(abweichungen({ tester: TESTER, adresse: `https://${TESTER}.supabase.co`, verbindung: `postgresql://postgres:geheim@db.${TESTER}.supabase.co:5432/postgres` })).toEqual([]);
  });

  it('die Adresse der Anwendung zeigt auf ein anderes Projekt', () => {
    const s = abweichungen({ tester: TESTER, adresse: 'https://abcdefghijklmnopqrst.supabase.co' });
    expect(s).toHaveLength(1);
    expect(s[0]).toContain('TESTER_SUPABASE_URL zeigt auf abcdefghijklmnopqrst');
  });

  it('die Verbindung der Sicherung zeigt auf ein anderes Projekt, und das Passwort steht nie im Satz', () => {
    const s = abweichungen({
      tester: TESTER,
      adresse: `https://${TESTER}.supabase.co`,
      verbindung: 'postgresql://postgres.anderes0000000000000:geheim@aws-0-eu-central-1.pooler.supabase.com:5432/postgres',
    });
    expect(s).toEqual([`TESTER_DB_URL zeigt auf anderes0000000000000, nicht auf die Datenbank der Tester (${TESTER}).`]);
    expect(JSON.stringify(s)).not.toContain('geheim');
  });

  it('ohne Kennung in supabase/projekte.json geht nichts', () => {
    expect(abweichungen({ tester: null, adresse: `https://${TESTER}.supabase.co` })).toEqual(['In supabase/projekte.json ist "tester" leer.']);
  });

  it('eine fehlende Adresse ist eine Abweichung', () => {
    expect(abweichungen({ tester: TESTER })).toHaveLength(1);
  });
});
