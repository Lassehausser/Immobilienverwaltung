// Die Typdatei gegen die Migrationen, ADR 0012 und Wunsch #53.
//
// Geprueft wird das Pruefskript, nicht der Baum. Der Baum ist gruen, und
// genau deshalb entstehen diese Faelle jetzt: eine Pruefung, die nur gegen
// den heutigen Stand laeuft, sagt nichts darueber, ob sie morgen etwas
// bemerkt. Bis zum 2026-09-21 verglich `typen-aktuell.mjs` allein
// Tabellennamen und meldete "Typen passen", waehrend eine Spalte fehlte.
//
// Die Faelle laufen gegen erfundene Migrationen in einem Ordner unter /tmp.
// Echte Beispieldateien im Baum abzulegen ginge nicht: eine Migration mit
// einer fehlenden Spalte waere selbst ein Verstoss und machte jeden Lauf rot.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SKRIPT = 'scripts/typen-aktuell.mjs';

const ordner: string[] = [];
afterEach(() => {
  for (const o of ordner.splice(0)) rmSync(o, { recursive: true, force: true });
});

/** Eine Typdatei im Format von `supabase gen types`. Die Einrueckung ist
 *  Teil des Formats und wird vom Skript gelesen -- deshalb steht sie hier
 *  an einer Stelle und nicht in jedem Fall neu. */
function typdatei(
  tabellen: Record<string, string[]>,
  aufzaehlungen: Record<string, string[]> = {}
): string {
  const tBlock = Object.entries(tabellen).map(([name, spalten]) => {
    const zeilen = spalten.map((s) => `          ${s}: string`).join('\n');
    return [
      `      ${name}: {`,
      '        Row: {',
      zeilen,
      '        }',
      '        Insert: {',
      zeilen,
      '        }',
      '        Relationships: []',
      '      }',
    ].join('\n');
  }).join('\n');

  const eBlock = Object.entries(aufzaehlungen)
    .map(([name, werte]) => `      ${name}: ${werte.map((w) => `"${w}"`).join(' | ')}`)
    .join('\n');

  return [
    'export type Database = {',
    '  graphql_public: {',
    '    Tables: {',
    '      [_ in never]: never',
    '    }',
    '  }',
    '  public: {',
    '    Tables: {',
    tBlock,
    '    }',
    '    Views: {',
    '      [_ in never]: never',
    '    }',
    '    Enums: {',
    eBlock,
    '    }',
    '  }',
    '}',
    '',
  ].join('\n');
}

/** Exit-Code und Meldung des Skripts fuer erfundene Migrationen. */
function pruefe(
  migrationen: Record<string, string>,
  typen: string
): { code: number; meldung: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'typen-aktuell-'));
  ordner.push(wurzel);
  const mOrdner = join(wurzel, 'migrations');
  mkdirSync(mOrdner);
  for (const [name, sql] of Object.entries(migrationen)) {
    writeFileSync(join(mOrdner, name), sql);
  }
  const tDatei = join(wurzel, 'database.types.ts');
  writeFileSync(tDatei, typen);

  try {
    // stdio ausdruecklich auf pipe: sonst landet die Fehlermeldung des
    // Skripts im Testprotokoll, und ein gruener Lauf sieht aus wie ein roter.
    const aus = execFileSync(
      'node',
      [SKRIPT, '--migrationen', mOrdner, '--typen', tDatei],
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    );
    return { code: 0, meldung: aus };
  } catch (e) {
    const f = e as { status?: number; stderr?: string };
    return { code: f.status ?? 1, meldung: f.stderr ?? '' };
  }
}

const EINE_TABELLE = '0001_start.sql';

describe('Tabellen', () => {
  it('meldet eine Tabelle, die die Typdatei nicht kennt', () => {
    const { code, meldung } = pruefe(
      { [EINE_TABELLE]: 'create table objekt (id uuid primary key);' },
      typdatei({})
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Tabelle objekt');
  });

  it('laesst eine Tabelle durch, die eine spaetere Migration wieder entfernt', () => {
    const { code } = pruefe(
      {
        [EINE_TABELLE]: 'create table alt (id uuid primary key);',
        '0002_weg.sql': 'drop table alt;',
      },
      typdatei({})
    );
    expect(code).toBe(0);
  });

  it('meldet eine Tabelle, die keine Migration anlegt', () => {
    const { code, meldung } = pruefe(
      { [EINE_TABELLE]: 'create table objekt (id uuid primary key);' },
      typdatei({ objekt: ['id'], erfunden: ['id'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Tabelle erfunden');
  });
});

describe('Spalten -- der Fall aus Wunsch #53', () => {
  it('meldet eine Spalte aus einer spaeteren Migration, die fehlt', () => {
    const { code, meldung } = pruefe(
      {
        [EINE_TABELLE]: 'create table abrechnung (id uuid primary key);',
        '0002_einnahmen.sql':
          'alter table abrechnung\n' +
          '  add column einnahmen_bestaetigt_am timestamptz,\n' +
          '  add column einnahmen_bestaetigt_soll_cent bigint;',
      },
      typdatei({ abrechnung: ['id'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Spalte abrechnung.einnahmen_bestaetigt_am');
    expect(meldung).toContain('Spalte abrechnung.einnahmen_bestaetigt_soll_cent');
  });

  it('meldet eine Spalte aus dem create table, die fehlt', () => {
    const { code, meldung } = pruefe(
      { [EINE_TABELLE]: 'create table objekt (id uuid primary key, strasse text not null);' },
      typdatei({ objekt: ['id'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Spalte objekt.strasse');
  });

  it('meldet eine Spalte, die keine Migration anlegt', () => {
    const { code, meldung } = pruefe(
      { [EINE_TABELLE]: 'create table objekt (id uuid primary key);' },
      typdatei({ objekt: ['id', 'erfunden'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Spalte objekt.erfunden');
    expect(meldung).toContain('harte Regel 4');
  });

  it('verlangt eine geloeschte Spalte nicht mehr', () => {
    const { code } = pruefe(
      {
        [EINE_TABELLE]: 'create table objekt (id uuid primary key, gesamtflaeche_m2 numeric);',
        '0002_weg.sql': 'alter table objekt drop column gesamtflaeche_m2;',
      },
      typdatei({ objekt: ['id'] })
    );
    expect(code).toBe(0);
  });

  it('erwartet eine umbenannte Spalte unter dem neuen Namen', () => {
    const migrationen = {
      [EINE_TABELLE]: 'create table pz (id uuid primary key, anzahl_personen integer);',
      '0002_um.sql': 'alter table pz\n  rename column anzahl_personen to personen_hundertstel;',
    };
    expect(pruefe(migrationen, typdatei({ pz: ['id', 'personen_hundertstel'] })).code).toBe(0);
    expect(pruefe(migrationen, typdatei({ pz: ['id', 'anzahl_personen'] })).code).toBe(1);
  });

  // In Postgres ist `column` beim Hinzufuegen freigestellt. Wer es weglaesst,
  // darf keine stille Luecke oeffnen.
  it('liest ein add ohne das Wort column', () => {
    const { code, meldung } = pruefe(
      {
        [EINE_TABELLE]: 'create table beleg (id uuid primary key);',
        '0002_dazu.sql': 'alter table beleg add seitenzahl integer;',
      },
      typdatei({ beleg: ['id'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Spalte beleg.seitenzahl');
  });

  it('haelt Bedingungen im create table nicht fuer Spalten', () => {
    const { code } = pruefe(
      {
        [EINE_TABELLE]:
          'create table einheit (\n' +
          '  id uuid primary key,\n' +
          '  flaeche numeric,\n' +
          '  constraint einheit_flaeche_positiv check (flaeche > 0),\n' +
          '  unique (id, flaeche)\n' +
          ');',
      },
      typdatei({ einheit: ['id', 'flaeche'] })
    );
    expect(code).toBe(0);
  });
});

describe('Aufzaehlungen', () => {
  it('meldet einen Wert, den die Typdatei nicht kennt', () => {
    const { code, meldung } = pruefe(
      {
        [EINE_TABELLE]: "create type nutzungsart as enum ('wohnen', 'gewerbe', 'garage');",
      },
      typdatei({}, { nutzungsart: ['wohnen', 'gewerbe'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Wert nutzungsart.garage');
  });

  it('zaehlt einen spaeter ergaenzten Wert mit', () => {
    const migrationen = {
      [EINE_TABELLE]: "create type zahlungsart as enum ('miete');",
      '0002_dazu.sql': "alter type zahlungsart add value if not exists 'vermieter_bestaetigt';",
    };
    expect(pruefe(migrationen, typdatei({}, {
      zahlungsart: ['miete', 'vermieter_bestaetigt'],
    })).code).toBe(0);
    expect(pruefe(migrationen, typdatei({}, { zahlungsart: ['miete'] })).code).toBe(1);
  });

  it('folgt einem umbenannten Wert', () => {
    const migrationen = {
      [EINE_TABELLE]: "create type status as enum ('entwurf', 'final');",
      '0002_um.sql': "alter type status rename value 'final' to 'geprueft';",
    };
    expect(pruefe(migrationen, typdatei({}, { status: ['entwurf', 'geprueft'] })).code).toBe(0);
    expect(pruefe(migrationen, typdatei({}, { status: ['entwurf', 'final'] })).code).toBe(1);
  });
});

describe('Was die Pruefung uebergeht und was nicht', () => {
  it('uebergeht Anweisungen, die keine Spalte aendern koennen', () => {
    const { code } = pruefe(
      {
        [EINE_TABELLE]:
          'create table beleg (id uuid primary key, objekt_id uuid);\n' +
          'create index on beleg (objekt_id);\n' +
          'alter table beleg enable row level security;\n' +
          'create policy "beleg_eigene" on beleg for select using (true);\n' +
          'alter table beleg alter column objekt_id drop not null;\n' +
          'alter table beleg add constraint beleg_hat_objekt check (objekt_id is not null);\n' +
          "comment on column beleg.objekt_id is 'Das Haus, zu dem der Beleg gehoert.';",
      },
      typdatei({ beleg: ['id', 'objekt_id'] })
    );
    expect(code).toBe(0);
  });

  // Fuenf Migrationen enthalten Funktionsrumpfe. Wuerde das Semikolon darin
  // eine Anweisung zerschneiden, entstuenden Bruchstuecke, die niemand deuten
  // kann -- und die Pruefung waere rot ohne Anlass.
  it('zerschneidet einen Funktionsrumpf nicht am Semikolon', () => {
    const { code } = pruefe(
      {
        [EINE_TABELLE]:
          'create table beleg (id uuid primary key);\n' +
          'create or replace function beleg_gehoert_mir(kandidat uuid)\n' +
          'returns boolean language sql as $$\n' +
          '  select true;\n' +
          '$$;\n' +
          'alter table beleg add column seite integer;',
      },
      typdatei({ beleg: ['id', 'seite'] })
    );
    expect(code).toBe(0);
  });

  // Die Typdatei beschreibt nur public. Eine Tabelle in einem eigenen Schema,
  // etwa laeufe aus Migration 0083, gehoert nicht hinein.
  it('uebergeht Tabellen in einem anderen Schema als public', () => {
    const { code } = pruefe(
      {
        [EINE_TABELLE]:
          'create table beleg (id uuid primary key);\n' +
          'create schema if not exists laeufe;\n' +
          'create table laeufe.lauf (id uuid primary key, notiz text);\n' +
          'alter table laeufe.lauf enable row level security;',
      },
      typdatei({ beleg: ['id'] })
    );
    expect(code).toBe(0);
  });

  it('bricht ab, statt eine Anweisung an einer Tabelle zu uebergehen', () => {
    const { code, meldung } = pruefe(
      {
        [EINE_TABELLE]:
          'create table beleg (id uuid primary key);\n' +
          'alter table beleg erfundene anweisung ohne sinn;',
      },
      typdatei({ beleg: ['id'] })
    );
    expect(code).toBe(1);
    expect(meldung).toContain('nicht verstanden');
  });

  it('meldet ein geaendertes Format der Typdatei, statt gruen zu sein', () => {
    const { code, meldung } = pruefe(
      { [EINE_TABELLE]: 'create table objekt (id uuid primary key);' },
      'export type Database = {\n  public: {\n    Nichts: {}\n  }\n}\n'
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Format');
  });
});
