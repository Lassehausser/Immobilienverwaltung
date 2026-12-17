// Die Ladezeiten ueberleben den Neustart von next dev, und das Skript zaehlt
// alle Sitzungen zusammen. Anlass 2026-10-21: vor einem Zielwert sollen mehr
// Sitzungen gemessen sein als die eine, die das Protokoll von next dev behaelt.
//
// Die Zusagen:
//   1. Jede Zeile landet in der Datei der Sitzung, eine Datei je Start.
//   2. Scheitert das Ablegen, wirft nichts.
//   3. Das Skript liest abgelegte Sitzungen und kopierte Protokolle von next
//      dev nebeneinander, mit --letzte nur die juengste.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { archiviere, archivzeile } from '../lib/server/messarchiv.ts';

const ZEILE = 'Ladezeit GET /api/objekte von /start: 1500 ms gesamt, Anmeldung 400 ms, '
  + 'Datenbank 1000 ms in 5 Runden mit 9 Fahrten, Rest 100 ms';

let ordner = '';
const vorher = process.env.LADEZEIT_ORDNER;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'ladezeiten-'));
  process.env.LADEZEIT_ORDNER = ordner;
});
afterEach(() => {
  rmSync(ordner, { recursive: true, force: true });
  if (vorher === undefined) delete process.env.LADEZEIT_ORDNER;
  else process.env.LADEZEIT_ORDNER = vorher;
});

describe('archivzeile', () => {
  it('traegt Zeit, Arbeitsbaum und die Messzeile unveraendert', () => {
    const z = archivzeile(ZEILE, new Date('2026-10-21T08:00:00.000Z'), 'hausverwaltung-x');
    expect(z.endsWith('\n')).toBe(true);
    expect(JSON.parse(z)).toEqual({ zeit: '2026-10-21T08:00:00.000Z', ordner: 'hausverwaltung-x', zeile: ZEILE });
  });
});

describe('archiviere', () => {
  it('haengt jede Zeile an dieselbe Datei der Sitzung', async () => {
    await archiviere(ZEILE);
    await archiviere(ZEILE);
    const dateien = readdirSync(ordner);
    expect(dateien).toHaveLength(1);
    expect(dateien[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d+\.jsonl$/);
    const zeilen = readFileSync(join(ordner, dateien[0]), 'utf8').trim().split('\n');
    expect(zeilen.map((z) => JSON.parse(z).zeile)).toEqual([ZEILE, ZEILE]);
  });

  it('wirft nicht, wenn sich der Ordner nicht anlegen laesst', async () => {
    const datei = join(ordner, 'keinordner');
    writeFileSync(datei, '');
    process.env.LADEZEIT_ORDNER = join(datei, 'darunter');
    await expect(archiviere(ZEILE)).resolves.toBeUndefined();
  });
});

describe('scripts/ladezeiten.mjs', () => {
  const skript = (...argumente: string[]) => spawnSync(process.execPath, ['scripts/ladezeiten.mjs', ...argumente], {
    encoding: 'utf8', env: { ...process.env, LADEZEIT_ORDNER: ordner },
  });

  beforeEach(() => {
    // Ein kopiertes Protokoll von next dev, das aelter ist als jede abgelegte Sitzung.
    const next = [0, 1, 9].map((s) => JSON.stringify({ timestamp: `00:00:0${s}.000`, message: ZEILE }));
    writeFileSync(join(ordner, '2026-10-19-next-development.log'), `${next.join('\n')}\n`);
    const abgelegt = [0, 1].map((s) => archivzeile(ZEILE, new Date(Date.UTC(2026, 9, 21, 8, 0, s)), 'hausverwaltung-x'));
    writeFileSync(join(ordner, '2026-10-21T08-00-00-1.jsonl'), abgelegt.join(''));
  });

  it('zaehlt alle Sitzungen zusammen', () => {
    const lauf = skript();
    expect(lauf.status).toBe(0);
    expect(lauf.stdout).toContain('5 Anfragen aus 2 Sitzungen');
    expect(lauf.stdout).toContain('hausverwaltung-x');
    expect(lauf.stdout).toContain('voll nach');
  });

  it('liest mit --letzte nur die juengste', () => {
    const lauf = skript('--letzte');
    expect(lauf.status).toBe(0);
    expect(lauf.stdout).toContain('2 Anfragen aus 1 Sitzung');
  });
});
