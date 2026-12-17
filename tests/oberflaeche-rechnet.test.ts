// Die Oberflaeche rechnet nie: die Sperrklinke (#1178, AGENTS.md).
//
// Geprueft wird das Pruefskript, nicht der Baum, ueber `--text <pfad>` mit
// dem Inhalt auf stdin, wie tests/harte-regeln.test.ts: eine echte
// Verstossdatei unter components/ waere selbst ein Verstoss.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SKRIPT = 'scripts/pruefe-oberflaeche-rechnet.mjs';

/** Die Stellen fuer einen gedachten Dateiinhalt, als `zeile kennung`. */
function stellen(pfad: string, inhalt: string): string[] {
  try {
    execFileSync('node', [SKRIPT, '--text', pfad], { input: inhalt, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    return [];
  } catch (e) {
    const f = e as { status?: number; stdout?: string; stderr?: string };
    if (f.status !== 1) throw new Error(`Skript gescheitert: ${f.stderr}`);
    return (f.stdout ?? '').trim().split('\n').map((z) => z.split('\t').slice(0, 2).join(' ')).sort();
  }
}

describe('Geld', () => {
  it('meldet die Soll-Ist-Differenz, wie sie in der Finanzansicht stand', () => {
    expect(stellen('components/x.tsx', 'const d = k.zahlungenErfasst ? k.istCent - k.sollGesamtCent : null;'))
      .toEqual(['1 geld']);
  });

  it('meldet Summen mit _cent, auch als += und in einer Kette nur einmal', () => {
    expect(stellen('components/x.tsx', 'let s = 0;\nfor (const p of ps) s += p.betrag_cent;\nconst t = a.x_cent + b.x_cent + c.x_cent;'))
      .toEqual(['2 geld', '3 geld']);
  });

  it('folgt einem Wert aus centAus und einer Funktion, die Cent liefert', () => {
    const quelle = [
      'function grundmiete(m) { return m.stufen[0].cent; }',
      'const kaution = centAus(m.kaution) ?? 0;',
      'const miete = grundmiete(m);',
      'if (kaution > miete * 3) warne();',
      'const rest = kaution - 1;',
    ].join('\n');
    expect(stellen('components/x.tsx', quelle)).toEqual(['4 geld', '5 geld']);
  });

  it('laesst Text, Vergleiche und den Aufruf einer Kernfunktion stehen', () => {
    const quelle = [
      'const t = "Summe: " + p.betrag_cent + " Cent";',
      'const gleich = a.betrag_cent === b.betrag_cent || a.betrag_cent > 0;',
      'const teil = anteil(p.betrag_cent, 1, 3);',
      'const neg = -k.abweichungVomSollCent;',
      'const n = zeilen.length + 1;',
    ].join('\n');
    expect(stellen('components/x.tsx', quelle)).toEqual([]);
  });

  it('laesst style und className stehen', () => {
    const quelle = 'const x = <span className={"w-" + (a_cent / b_cent)} style={{ width: `${(a.kostenCent / b.gesamtCent) * 100}%` }} />;';
    expect(stellen('components/x.tsx', quelle)).toEqual([]);
  });
});

describe('Umhuellungen und Summen ueber Listen', () => {
  it('reicht Number, parseInt und Math.abs durch', () => {
    expect(stellen('components/x.tsx', 'const d = Number(k.istCent) - x;')).toEqual(['1 geld']);
    expect(stellen('components/x.tsx', 'const d = Math.abs(k.istCent) - x;')).toEqual(['1 geld']);
    expect(stellen('components/x.tsx', 'const d = parseInt(p.betrag_cent, 10) * 2;')).toEqual(['1 geld']);
    expect(stellen('components/x.tsx', 'const d = Number(breite) - 2;')).toEqual([]);
  });

  it('meldet reduce mit + ueber eine Liste aus Cent-Feldern, auch ueber eine Variable', () => {
    expect(stellen('components/x.tsx', 'const s = list.map((x) => x.betrag_cent).reduce((a, b) => a + b, 0);'))
      .toEqual(['1 geld']);
    expect(stellen('components/x.tsx', 'const c = ps.map((p) => p.betrag_cent);\nconst s = c.filter(Boolean).reduce((a, b) => a + b, 0);'))
      .toEqual(['2 geld']);
    expect(stellen('components/x.tsx', 'const z = ps.map((p) => p.name).reduce((a, b) => a + b, "");')).toEqual([]);
  });

  it('meldet eine Rechnung in Klammern einmal, nicht je Glied', () => {
    expect(stellen('components/x.tsx', 'const h = 100 - (Math.max(0, cent) / max) * 100;')).toEqual(['1 geld']);
    expect(stellen('components/x.tsx', 'const t = "Summe " + (a_cent - b_cent);')).toEqual(['1 geld']);
  });
});

describe('Rundung', () => {
  it('meldet den eigenen Euro-Leser mit Gleitkomma, wie er im Pruefbildschirm stand', () => {
    expect(stellen('components/x.tsx', 'function centAus(s) {\n  const n = zahl(s);\n  return n === null ? null : Math.round(n * 100);\n}'))
      .toEqual(['3 rundung']);
  });

  it('meldet toFixed und Math.floor an einem Geldwert', () => {
    expect(stellen('components/x.tsx', 'const a = (p.betrag_cent / 100).toFixed(2);'))
      .toEqual(['1 geld', '1 rundung']);
    expect(stellen('components/x.tsx', 'const b = Math.floor(gesamtCent);')).toEqual(['1 rundung']);
  });

  it('laesst eine Rundung ohne Geld stehen', () => {
    expect(stellen('components/x.tsx', 'const b = Math.round(breite / 2);')).toEqual([]);
  });
});

describe('Datum', () => {
  it('meldet Tage in Millisekunden, setDate und einen Tag als Rechnung in Date.UTC', () => {
    expect(stellen('components/x.tsx', 'const g = Date.now() - 90 * 86_400_000;')).toEqual(['1 datum']);
    expect(stellen('components/x.tsx', 'const t = (b - a) / (24 * 60 * 60 * 1000);')).toEqual(['1 datum']);
    expect(stellen('components/x.tsx', 'd.setDate(d.getDate() - 1);')).toEqual(['1 datum']);
    expect(stellen('components/x.tsx', 'const v = new Date(Date.UTC(j, m - 1, t - 1));')).toEqual(['1 datum']);
  });

  it('laesst den Monat als Index stehen', () => {
    expect(stellen('components/x.tsx', 'const v = new Date(Date.UTC(j, m - 1, 1));')).toEqual([]);
  });
});

describe('Geltungsbereich', () => {
  const rechnung = 'const d = a.istCent - a.sollCent;';
  it('liest app/ und components/', () => {
    expect(stellen('app/(anwendung)/x/page.tsx', rechnung)).toEqual(['1 geld']);
    expect(stellen('components/x.ts', rechnung)).toEqual(['1 geld']);
  });

  it('nicht die Durchreichen, den Nachbau des Servers, den Kern und die Tests', () => {
    expect(stellen('app/api/x/route.ts', rechnung)).toEqual([]);
    expect(stellen('app/anbindung/mock.ts', rechnung)).toEqual([]);
    expect(stellen('lib/finanzen/kennzahlen.ts', rechnung)).toEqual([]);
    expect(stellen('components/__tests__/x.test.ts', rechnung)).toEqual([]);
  });
});

/* Ein vorgemerkter Umzug in einem frischen Repository: der Bestand ist nach
   Pfad gefuehrt und geht mit. */
describe('Umbenannte Dateien im Hook', () => {
  const skript = resolve(SKRIPT);
  const git = (ort: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
      { cwd: ort, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  const lauf = (ort: string) => {
    try {
      return { code: 0, aus: execFileSync('node', [skript], { cwd: ort, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }) };
    } catch (e) {
      const f = e as { status?: number; stdout?: string; stderr?: string };
      return { code: f.status ?? 1, aus: `${f.stdout ?? ''}${f.stderr ?? ''}` };
    }
  };
  const BESTANDSDATEI = 'scripts/oberflaeche-rechnet-bestand.json';
  function aufbau(): string {
    const ort = mkdtempSync(join(tmpdir(), 'rechnet-'));
    mkdirSync(join(ort, 'components'));
    mkdirSync(join(ort, 'scripts'));
    writeFileSync(join(ort, 'components/alt.tsx'), 'export const d = k.istCent - k.sollCent;\n');
    writeFileSync(join(ort, BESTANDSDATEI), `${JSON.stringify({ 'components/alt.tsx': { geld: 1 } }, null, 2)}\n`);
    git(ort, 'init', '-q');
    git(ort, 'add', '.');
    git(ort, 'commit', '-q', '-m', 'Anfang');
    git(ort, 'mv', 'components/alt.tsx', 'components/neu.tsx');
    return ort;
  }

  it('haelt eine reine Umbenennung nicht an und uebertraegt den Bestand', () => {
    const ort = aufbau();
    try {
      const { code, aus } = lauf(ort);
      expect(code, aus).toBe(0);
      expect(aus).toContain('uebertragen');
      expect(JSON.parse(readFileSync(join(ort, BESTANDSDATEI), 'utf8'))).toEqual({ 'components/neu.tsx': { geld: 1 } });
      expect(git(ort, 'diff', '--cached', '--name-only')).toContain(BESTANDSDATEI);
    } finally {
      rmSync(ort, { recursive: true, force: true });
    }
  });

  it('haelt eine Umbenennung mit neuer Stelle an', () => {
    const ort = aufbau();
    try {
      writeFileSync(join(ort, 'components/neu.tsx'), 'export const d = k.istCent - k.sollCent;\nexport const e = a_cent + 1;\n');
      git(ort, 'add', 'components/neu.tsx');
      expect(lauf(ort).code).toBe(1);
    } finally {
      rmSync(ort, { recursive: true, force: true });
    }
  });

  it('fasst einen Bestand mit eigenen Aenderungen nicht an und sagt, was zu tun ist', () => {
    const ort = aufbau();
    try {
      const geaendert = `${JSON.stringify({ 'components/alt.tsx': { geld: 1 }, 'components/x.tsx': { geld: 1 } }, null, 2)}\n`;
      writeFileSync(join(ort, BESTANDSDATEI), geaendert);
      const { code, aus } = lauf(ort);
      expect(code).toBe(0);
      expect(aus).toContain('--alle --bestand');
      expect(readFileSync(join(ort, BESTANDSDATEI), 'utf8')).toBe(geaendert);
    } finally {
      rmSync(ort, { recursive: true, force: true });
    }
  });
});

describe('Die Sperrklinke', () => {
  const bestand = JSON.parse(readFileSync('scripts/oberflaeche-rechnet-bestand.json', 'utf8')) as Record<string, Record<string, number>>;

  it('nennt nur Dateien, die es gibt, und nur bekannte Arten', () => {
    for (const [datei, je] of Object.entries(bestand)) {
      expect(existsSync(datei), datei).toBe(true);
      for (const art of Object.keys(je)) expect(['geld', 'rundung', 'datum']).toContain(art);
    }
  });

  it('haelt ueber den ganzen Baum', () => {
    const aus = execFileSync('node', [SKRIPT, '--alle'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    expect(aus).toContain('nichts dazugekommen');
  });
});
