// scripts/schema.mjs, ohne Datenbank. → ADR 0192, ADR 0193, ADR 0195
//
// Das Skript fragt in der CI die eingespielte Datenbank. Seine Regeln lassen
// sich aber an einem gespeicherten Katalog pruefen (`--katalog`), und genau das
// geschieht hier: ein Katalog, der jede Regel einhaelt, und je Regel einer, der
// sie bricht. Eine Pruefung, die nur je gruen war, beweist nicht, dass sie rot
// werden kann.

import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SKRIPT = 'scripts/schema.mjs';
const ORDNER = mkdtempSync(join(tmpdir(), 'schema-'));
const M = '( SELECT intern.mandant() AS mandant)';

type Katalog = Record<string, unknown[]>;

function sauber(): Katalog {
  return {
    tabellen: [
      { name: 'einheit', rls: true, bedeutung: null },
      { name: 'objekt', rls: true, bedeutung: 'Ein Haus.' },
    ],
    spalten: [
      { tabelle: 'objekt', nr: 1, name: 'id', typ: 'uuid', leer: false, vorgabe: 'gen_random_uuid()', erzeugt: false, bedeutung: null },
      { tabelle: 'objekt', nr: 2, name: 'benutzer_id', typ: 'uuid', leer: false, vorgabe: null, erzeugt: false, bedeutung: 'Wem es gehoert.' },
      { tabelle: 'einheit', nr: 1, name: 'id', typ: 'uuid', leer: false, vorgabe: null, erzeugt: false, bedeutung: null },
      { tabelle: 'einheit', nr: 2, name: 'objekt_id', typ: 'uuid', leer: false, vorgabe: null, erzeugt: false, bedeutung: null },
    ],
    regeln: [
      {
        tabelle: 'objekt', name: 'objekt_eigene', vorgang: 'ALL', rollen: ['authenticated'],
        lesen: `(benutzer_id = ${M})`, schreiben: `(benutzer_id = ${M})`,
      },
      {
        tabelle: 'einheit', name: 'einheit_eigene', vorgang: 'ALL', rollen: ['authenticated'],
        lesen: `(benutzer_id = ${M})`,
        schreiben: `((benutzer_id = ${M}) AND (EXISTS ( SELECT 1 FROM objekt o WHERE ((o.id = einheit.objekt_id) AND (o.benutzer_id = ${M})))))`,
      },
    ],
    verweise: [
      { name: 'einheit_objekt_id_fkey', tabelle: 'einheit', spalten: ['objekt_id'], zielschema: 'public', ziel: 'objekt', beim_loeschen: 'c', aufschiebbar: false, ziel_hat_eigentuemer: true, mit_index: true },
      { name: 'objekt_benutzer_id_fkey', tabelle: 'objekt', spalten: ['benutzer_id'], zielschema: 'public', ziel: 'profil', beim_loeschen: 'c', aufschiebbar: false, ziel_hat_eigentuemer: false, mit_index: true },
    ],
    bedingungen: [],
    indizes: [],
    ausloeser: [
      { tabelle: 'einheit', name: 'verlauf_haelt_fest', text: '' },
      { tabelle: 'objekt', name: 'verlauf_haelt_fest', text: '' },
    ],
    funktionen: [{ schema: 'intern', name: 'mandant', definer: false, einstellungen: 'search_path=""' }],
    aufzaehlungen: ['heizungsart'],
    advisor: [],
  };
}

function lauf(katalog: Katalog, ...argumente: string[]) {
  const datei = join(ORDNER, `${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(datei, JSON.stringify(katalog));
  const aus = spawnSync('node', [SKRIPT, ...argumente, '--katalog', datei], { encoding: 'utf8' });
  return { code: aus.status, text: `${aus.stdout}${aus.stderr}` };
}

describe('Die Regeln fuer das eingespielte Schema', () => {
  it('laesst einen Katalog durch, der jede Regel einhaelt', () => {
    const { code, text } = lauf(sauber(), '--pruefe');
    expect(text).toContain('nichts gefunden');
    expect(code).toBe(0);
  });

  it('verlangt den Ausloeser des Verlaufs auf jeder Tabelle, ADR 0265', () => {
    const k = sauber();
    k.ausloeser = (k.ausloeser as { tabelle: string }[]).filter((a) => a.tabelle !== 'einheit');
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('einheit: ohne den Ausloeser verlauf_haelt_fest');
  });

  it('verlangt, dass jede Regel nur fuer Angemeldete gilt', () => {
    const k = sauber();
    (k.regeln[0] as { rollen: string[] }).rollen = ['public'];
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('objekt.objekt_eigene: gilt fuer public statt nur fuer authenticated');
  });

  it('verlangt die Anmeldung ueber intern.mandant, einmal je Abfrage', () => {
    const k = sauber();
    (k.regeln[0] as { lesen: string }).lesen = '(benutzer_id = auth.uid())';
    (k.regeln[1] as { lesen: string }).lesen = '(benutzer_id = intern.mandant())';
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('objekt.objekt_eigene: fragt auth.uid() direkt');
    expect(text).toContain('einheit.einheit_eigene: intern.mandant() ohne (select ...)');
  });

  it('verlangt einen Index je Verweis', () => {
    const k = sauber();
    (k.verweise[0] as { mit_index: boolean }).mit_index = false;
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('einheit(objekt_id) -> objekt: kein Index');
  });

  // ADR 0035: eine Zeile darf beim Schreiben nur auf eigenen Bestand zeigen.
  it('verlangt die Pruefung jedes Verweises auf eigenen Bestand beim Schreiben', () => {
    const k = sauber();
    (k.regeln[1] as { schreiben: string }).schreiben = `(benutzer_id = ${M})`;
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('einheit_eigene prueft beim Schreiben nicht, wem objekt_id gehoert');
  });

  it('verlangt keine Pruefung, wo das Ziel keinen Eigentuemer hat', () => {
    // objekt.benutzer_id zeigt auf profil, und profil gehoert niemandem, es ist
    // der Eigentuemer. Das steht im sauberen Katalog und ist dort kein Befund.
    expect(lauf(sauber(), '--pruefe').code).toBe(0);
  });

  it('verlangt, dass eine Tabelle ohne Regel auf der Ausnahmeliste steht', () => {
    const k = sauber();
    k.tabellen.push({ name: 'neu', rls: true, bedeutung: null });
    k.tabellen.push({ name: 'zaehler', rls: true, bedeutung: null });
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('neu: keine Zugriffsregel');
    expect(text).not.toContain('zaehler: keine Zugriffsregel');
  });

  it('haelt security definer aus public heraus und verlangt einen festen Suchpfad', () => {
    const k = sauber();
    k.funktionen.push({ schema: 'public', name: 'hilfe', definer: true, einstellungen: '' });
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('public.hilfe: security definer ausserhalb von intern');
    expect(text).toContain('public.hilfe: ohne festen Suchpfad');
  });

  // Issue #1176, Punkt 3; Migration 0136.
  it('verlangt fuer security definer einen leeren Suchpfad', () => {
    const k = sauber();
    k.funktionen.push({ schema: 'intern', name: 'beleg_kopf_gehoert_mir', definer: true, einstellungen: 'search_path=public' });
    k.funktionen.push({ schema: 'intern', name: 'halte_vorher_fest', definer: true, einstellungen: 'search_path=""' });
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('intern.beleg_kopf_gehoert_mir: security definer mit Suchpfad search_path=public');
    expect(text).not.toContain('intern.halte_vorher_fest');
  });

  // Entscheidung 8 vom 2026-10-18, Migration 0136.
  it('meldet jede Tabelle, auf der anon noch ein Recht hat', () => {
    const k = sauber();
    (k.tabellen[0] as { anon_rechte?: boolean }).anon_rechte = true;
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('einheit: anon hat Rechte auf der Tabelle');
    expect(text).not.toContain('objekt: anon');
  });

  // ADR 0196: die bestehenden bleiben, ein neuer kommt nicht dazu.
  it('haelt die Aufzaehlungstypen beim Bestand vom 2026-09-23', () => {
    const k = sauber();
    k.aufzaehlungen.push('zahlungsweg');
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('zahlungsweg: ein neuer Aufzaehlungstyp');
    expect(text).not.toContain('heizungsart:');
  });

  it('meldet die Supabase-Pruefung, ausser einer begruendeten Ausnahme', () => {
    const k = sauber();
    k.advisor = [
      { name: 'extension_in_public', level: 'WARN', detail: 'Extension `btree_gist` is installed in the public schema. Move it.' },
      { name: 'auth_rls_initplan', level: 'WARN', detail: 'Table `public.objekt` has a policy that re-evaluates auth.uid(). Resolve it.' },
    ];
    const { code, text } = lauf(k, '--pruefe');
    expect(code).toBe(1);
    expect(text).toContain('Supabase (auth_rls_initplan, WARN): Table `public.objekt` has a policy that re-evaluates auth.uid().');
    expect(text).not.toContain('btree_gist');
  });
});

describe('Die Uebersicht ueber das Schema', () => {
  it('zeigt eine Tabelle mit Spalten, Verweisen und Regeln', () => {
    const { code, text } = lauf(sauber(), 'einheit');
    expect(code).toBe(0);
    expect(text).toContain('## einheit');
    expect(text).toContain('| objekt_id | uuid |');
    expect(text).toContain('- objekt_id -> objekt; faellt die Zeile dort, geht diese Zeile mit');
    expect(text).toContain('- einheit_eigene (alle, fuer authenticated)');
    expect(text).not.toContain('## objekt');
  });

  it('zeigt ohne Auswahl alle Tabellen unter einer Ueberschrift', () => {
    const { text } = lauf(sauber());
    expect(text).toContain('# Schema');
    expect(text).toContain('## einheit');
    expect(text).toContain('## objekt');
    expect(text).toContain('Ein Haus.');
  });
});
