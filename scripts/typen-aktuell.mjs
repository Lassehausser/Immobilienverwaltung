#!/usr/bin/env node
// Prueft, ob lib/database.types.ts zum Stand der Migrationen passt.
//
// Hintergrund: die Typdatei ist erzeugt. Wird eine Migration angewendet und
// die Typen nicht neu erzeugt, prueft der Compiler ab da gegen eine veraltete
// Wahrheit. Das ist schlechter als keine Typen, weil man sich darauf verlaesst.
//
// Die Pruefung vergleicht Tabellen, Spalten und Aufzaehlungen. Bis zum
// 2026-09-21 verglich sie nur Tabellennamen und meldete "Typen passen",
// waehrend zwei Spalten aus Migration 0030 wochenlang fehlten. Siehe Wunsch
// #53 und ADR 0012.
//
// Der Weg ist bewusst der arme: aus den Migrationen wird ein Modell des
// Schemas gerechnet und gegen die Typdatei gehalten. Keine Datenbank, kein
// Zugang, kein Docker -- die Pruefung laeuft in jedem Klon und in der CI.
//
// Was sie NICHT kann, steht hier, damit niemand ihr mehr glaubt als sie
// haelt: sie liest kein SQL, das erst zur Laufzeit entsteht (do-Bloecke,
// Funktionen), und sie kennt keine Typen von Spalten, nur ihre Namen. Eine
// Spalte, die von bigint auf text wechselt, faellt ihr nicht auf.
//
// Dafuer schweigt sie nicht mehr, wenn sie etwas nicht versteht: jede
// Anweisung an einer Tabelle oder Aufzaehlung, die sie nicht deuten kann,
// bricht ab. Eine Pruefung, die ihre eigene Luecke verschweigt, ist schlechter
// als keine.
//
// Aufruf:
//   node scripts/typen-aktuell.mjs
//   node scripts/typen-aktuell.mjs --migrationen <ordner> --typen <datei>
// Die beiden Schalter gibt es fuer die Tests (tests/typen-aktuell.test.ts).

import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

function schalter(name, standard) {
  const i = process.argv.indexOf(name);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : standard;
}

const MIGRATIONEN = schalter('--migrationen', 'supabase/migrations');
const TYPEN = schalter('--typen', 'lib/database.types.ts');

const ERZEUGEN = 'npx supabase gen types typescript --linked > ' + TYPEN;

if (!existsSync(TYPEN)) {
  console.error(`${TYPEN} fehlt.\nErzeugen mit: ${ERZEUGEN}`);
  process.exit(1);
}

// --- SQL lesen ---------------------------------------------------------------

/**
 * Zerlegt SQL in einzelne Anweisungen. Kommentare fallen weg; Zeichenketten,
 * Bezeichner in Anfuehrungszeichen und Dollar-Quoting bleiben unangetastet.
 * Ohne das Dollar-Quoting wuerde jedes Semikolon im Rumpf einer Funktion eine
 * Anweisung zerschneiden -- fuenf Migrationen enthalten solche Rumpfe.
 */
function anweisungen(sql) {
  const raus = [];
  let jetzt = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && sql[i + 1] === '*') {
      let tiefe = 1;
      i += 2;
      while (i < sql.length && tiefe > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') { tiefe++; i += 2; }
        else if (sql[i] === '*' && sql[i + 1] === '/') { tiefe--; i += 2; }
        else i++;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      const start = i;
      i++;
      while (i < sql.length) {
        if (sql[i] === c && sql[i + 1] === c) { i += 2; continue; }
        if (sql[i] === c) { i++; break; }
        i++;
      }
      jetzt += sql.slice(start, i);
      continue;
    }
    if (c === '$') {
      const m = /^\$([a-z_][a-z0-9_]*)?\$/i.exec(sql.slice(i));
      if (m) {
        const marke = m[0];
        const ende = sql.indexOf(marke, i + marke.length);
        const bis = ende === -1 ? sql.length : ende + marke.length;
        jetzt += sql.slice(i, bis);
        i = bis;
        continue;
      }
    }
    if (c === ';') {
      if (jetzt.trim()) raus.push(jetzt.trim());
      jetzt = '';
      i++;
      continue;
    }
    jetzt += c;
    i++;
  }
  if (jetzt.trim()) raus.push(jetzt.trim());
  return raus;
}

/** Teilt an Kommas, die nicht in Klammern oder Zeichenketten stehen. */
function teileOben(text) {
  const teile = [];
  let jetzt = '';
  let tiefe = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const start = i;
      i++;
      while (i < text.length) {
        if (text[i] === c && text[i + 1] === c) { i += 2; continue; }
        if (text[i] === c) break;
        i++;
      }
      jetzt += text.slice(start, i + 1);
      continue;
    }
    if (c === '(') tiefe++;
    if (c === ')') tiefe--;
    if (c === ',' && tiefe === 0) { teile.push(jetzt.trim()); jetzt = ''; continue; }
    jetzt += c;
  }
  if (jetzt.trim()) teile.push(jetzt.trim());
  return teile;
}

/** Inhalt der Klammer, die bei `ab` beginnt. */
function klammerInhalt(text, ab) {
  let tiefe = 0;
  for (let i = ab; i < text.length; i++) {
    const c = text[i];
    if (c === "'" || c === '"') {
      i++;
      while (i < text.length && text[i] !== c) i++;
      continue;
    }
    if (c === '(') tiefe++;
    else if (c === ')') { tiefe--; if (tiefe === 0) return text.slice(ab + 1, i); }
  }
  return null;
}

// Erster Wortteil einer Spaltendefinition, der keine Tabellenbedingung ist.
const KEINE_SPALTE = new Set([
  'constraint', 'primary', 'unique', 'check', 'foreign', 'exclude', 'like',
]);

// Anweisungen an einer Tabelle, die den Spaltenbestand nicht aendern.
const HARMLOS_AN_TABELLE = [
  /^alter column /, /^add constraint /, /^drop constraint /,
  /^add primary key/, /^add unique/, /^add check/, /^add foreign key/,
  /^add exclude/, /^validate constraint /, /^rename constraint /,
  /^enable /, /^disable /, /^force row level security/,
  /^no force row level security/, /^set /, /^reset /, /^owner to /,
  /^cluster on /, /^set without cluster/, /^inherit /, /^no inherit /,
  /^attach partition /, /^detach partition /, /^replica identity /,
];

// Anweisungen, die nie Tabellen oder Aufzaehlungen betreffen.
const AUSSERHALB = [
  /^create (unique )?index/, /^create policy/, /^drop policy/, /^alter policy/,
  /^create (or replace )?function/, /^drop function/, /^create trigger/,
  /^drop trigger/, /^create (or replace )?view/, /^drop view/,
  /^create schema/, /^alter schema/, /^create extension/, /^drop extension/,
  /^comment on/, /^grant /, /^revoke /, /^insert into/, /^update /,
  /^delete from/, /^select /, /^with /, /^do /, /^set /, /^reset /,
  /^drop index/, /^alter index/, /^alter sequence/, /^create sequence/,
  /^drop sequence/, /^analyze/, /^vacuum/, /^truncate/, /^refresh /,
  /^alter default privileges/, /^alter publication/, /^create publication/,
];

const tabellen = new Map(); // name -> Set(spalten)
const aufzaehlungen = new Map(); // name -> Set(werte)
const unverstanden = [];

function tabelle(name) {
  if (!tabellen.has(name)) tabellen.set(name, new Set());
  return tabellen.get(name);
}

function nimmCreateTable(flach) {
  const m = /^create table (?:if not exists )?([a-z_][a-z0-9_]*)\s*\(/i.exec(flach);
  if (!m) return false;
  const inhalt = klammerInhalt(flach, flach.indexOf('(', m[0].length - 1));
  if (inhalt === null) return false;
  const spalten = tabelle(m[1].toLowerCase());
  for (const eintrag of teileOben(inhalt)) {
    const wort = /^([a-z_][a-z0-9_]*)/i.exec(eintrag);
    if (!wort || KEINE_SPALTE.has(wort[1].toLowerCase())) continue;
    spalten.add(wort[1].toLowerCase());
  }
  return true;
}

function nimmAlterTable(flach) {
  const m = /^alter table (?:if exists )?(?:only )?([a-z_][a-z0-9_]*) (.+)$/i.exec(flach);
  if (!m) return false;
  const name = m[1].toLowerCase();
  const rest = m[2];
  const spalten = tabelle(name);

  const umbenannt = /^rename column ([a-z_][a-z0-9_]*) to ([a-z_][a-z0-9_]*)$/i.exec(rest);
  if (umbenannt) {
    spalten.delete(umbenannt[1].toLowerCase());
    spalten.add(umbenannt[2].toLowerCase());
    return true;
  }
  const tabelleNeu = /^rename to ([a-z_][a-z0-9_]*)$/i.exec(rest);
  if (tabelleNeu) {
    tabellen.set(tabelleNeu[1].toLowerCase(), spalten);
    tabellen.delete(name);
    return true;
  }

  for (const schritt of teileOben(rest)) {
    const s = schritt.toLowerCase();
    if (HARMLOS_AN_TABELLE.some((r) => r.test(s))) continue;

    const weg = /^drop column (?:if exists )?([a-z_][a-z0-9_]*)/i.exec(schritt);
    if (weg) { spalten.delete(weg[1].toLowerCase()); continue; }

    // In Postgres ist `column` beim Hinzufuegen freigestellt. Beide Formen
    // muessen hier ankommen, sonst entsteht genau die Luecke, die dieses
    // Skript schliessen soll.
    const dazu = /^add (?:column )?(?:if not exists )?([a-z_][a-z0-9_]*) /i.exec(schritt);
    if (dazu) { spalten.add(dazu[1].toLowerCase()); continue; }

    return false;
  }
  return true;
}

function nimmDropTable(flach) {
  const m = /^drop table (?:if exists )?(.+?)(?: cascade| restrict)?$/i.exec(flach);
  if (!m) return false;
  for (const name of teileOben(m[1])) {
    const w = /^([a-z_][a-z0-9_]*)$/i.exec(name.trim());
    if (!w) return false;
    tabellen.delete(w[1].toLowerCase());
  }
  return true;
}

function nimmCreateType(flach) {
  const m = /^create type ([a-z_][a-z0-9_]*) as enum\s*\(/i.exec(flach);
  if (m) {
    const inhalt = klammerInhalt(flach, flach.indexOf('(', m[0].length - 1));
    if (inhalt === null) return false;
    const werte = new Set();
    for (const t of teileOben(inhalt)) {
      const w = /^'(.*)'$/s.exec(t.trim());
      if (!w) return false;
      werte.add(w[1]);
    }
    aufzaehlungen.set(m[1].toLowerCase(), werte);
    return true;
  }
  // Zusammengesetzte Typen und Bereichstypen landen nicht unter Enums.
  return /^create type [a-z_][a-z0-9_]* as (?!enum)/i.test(flach);
}

function nimmAlterType(flach) {
  const m = /^alter type ([a-z_][a-z0-9_]*) (.+)$/i.exec(flach);
  if (!m) return false;
  const name = m[1].toLowerCase();
  const rest = m[2];
  const werte = aufzaehlungen.get(name);
  if (!werte) return false;

  const dazu = /^add value (?:if not exists )?'(.*?)'(?: (?:before|after) '.*?')?$/i.exec(rest);
  if (dazu) { werte.add(dazu[1]); return true; }

  const um = /^rename value '(.*?)' to '(.*?)'$/i.exec(rest);
  if (um) { werte.delete(um[1]); werte.add(um[2]); return true; }

  const neu = /^rename to ([a-z_][a-z0-9_]*)$/i.exec(rest);
  if (neu) {
    aufzaehlungen.set(neu[1].toLowerCase(), werte);
    aufzaehlungen.delete(name);
    return true;
  }
  return false;
}

function nimmDropType(flach) {
  const m = /^drop type (?:if exists )?([a-z_][a-z0-9_]*)/i.exec(flach);
  if (!m) return false;
  aufzaehlungen.delete(m[1].toLowerCase());
  return true;
}

const dateien = (await readdir(MIGRATIONEN)).filter((d) => d.endsWith('.sql')).sort();
for (const datei of dateien) {
  const sql = await readFile(join(MIGRATIONEN, datei), 'utf8');
  for (const anweisung of anweisungen(sql)) {
    const flach = anweisung.replace(/\s+/g, ' ').trim();
    const klein = flach.toLowerCase();

    // Eine Tabelle in einem anderen Schema als public steht nicht in der
    // Typdatei, die nur public beschreibt, und geht diese Pruefung nichts an.
    // Seit Migration 0083 (Schema laeufe, ADR 0264). Ein Schema vor dem Namen
    // ist dabei nie zu uebersehen: es steht direkt hinter `table`.
    if (/^(?:create|alter|drop) table (?:if (?:not )?exists )?(?:only )?(?!public\.)[a-z_][a-z0-9_]*\./.test(klein)) {
      continue;
    }

    let verstanden = false;
    if (klein.startsWith('create table')) verstanden = nimmCreateTable(flach);
    else if (klein.startsWith('alter table')) verstanden = nimmAlterTable(flach);
    else if (klein.startsWith('drop table')) verstanden = nimmDropTable(flach);
    else if (klein.startsWith('create type')) verstanden = nimmCreateType(flach);
    else if (klein.startsWith('alter type')) verstanden = nimmAlterType(flach);
    else if (klein.startsWith('drop type')) verstanden = nimmDropType(flach);
    else if (AUSSERHALB.some((r) => r.test(klein))) verstanden = true;
    else verstanden = null; // ausserhalb des Geltungsbereichs, nicht gedeutet

    if (verstanden === false) {
      unverstanden.push({ datei, flach: flach.slice(0, 200) });
    }
  }
}

// --- Typdatei lesen ----------------------------------------------------------

const typen = await readFile(TYPEN, 'utf8');

/** Inhalt des Blocks, dessen oeffnende Klammer bei `ab` steht. */
function klammerBlock(text, ab) {
  let tiefe = 0;
  for (let i = ab; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      i++;
      while (i < text.length && text[i] !== c) { if (text[i] === '\\') i++; i++; }
      continue;
    }
    if (c === '{') tiefe++;
    else if (c === '}') { tiefe--; if (tiefe === 0) return text.slice(ab + 1, i); }
  }
  return null;
}

/** Der Block hinter `name: {` innerhalb von `text`, auf oberster Ebene. */
function abschnitt(text, name) {
  const m = new RegExp(`(^|\\n)\\s*${name}:\\s*\\{`).exec(text);
  if (!m) return null;
  return klammerBlock(text, m.index + m[0].length - 1);
}

/** Alle `name: {` der obersten Ebene mit ihrem Inhalt. */
function eintraege(text) {
  const raus = new Map();
  let tiefe = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      i++;
      while (i < text.length && text[i] !== c) { if (text[i] === '\\') i++; i++; }
      continue;
    }
    if (c === '{' || c === '[') { tiefe++; continue; }
    if (c === '}' || c === ']') { tiefe--; continue; }
    if (tiefe !== 0) continue;
    const m = /^([a-z_][a-z0-9_]*):\s*\{/i.exec(text.slice(i));
    if (m) {
      const ab = i + m[0].length - 1;
      const inhalt = klammerBlock(text, ab);
      if (inhalt !== null) {
        raus.set(m[1].toLowerCase(), inhalt);
        i = ab + inhalt.length + 1;
        continue;
      }
    }
  }
  return raus;
}

function abbruch(text) {
  console.error(text + '\n\nTypen neu erzeugen und mitcommitten (ADR 0012):\n  ' + ERZEUGEN);
  process.exit(1);
}

const schema = abschnitt(typen, 'public');
if (schema === null) abbruch(`${TYPEN}: der Abschnitt "public" fehlt.`);

const tabellenBlock = abschnitt(schema, 'Tables');
const enumBlock = abschnitt(schema, 'Enums');
if (tabellenBlock === null || enumBlock === null) {
  abbruch(`${TYPEN}: "Tables" oder "Enums" fehlt unter "public". Hat sich das Format geaendert?`);
}

const typTabellen = new Map();
for (const [name, inhalt] of eintraege(tabellenBlock)) {
  const row = abschnitt(inhalt, 'Row');
  if (row === null) {
    abbruch(`${TYPEN}: Tabelle "${name}" hat keinen Abschnitt "Row". Hat sich das Format geaendert?`);
  }
  const spalten = new Set();
  let tiefe = 0;
  for (const zeile of row.split('\n')) {
    const m = /^ {10}([a-z_][a-z0-9_]*):/i.exec(zeile);
    if (m && tiefe === 0) spalten.add(m[1].toLowerCase());
    for (const c of zeile) { if (c === '{' || c === '[') tiefe++; if (c === '}' || c === ']') tiefe--; }
  }
  if (!spalten.size) {
    abbruch(`${TYPEN}: Tabelle "${name}" hat keine Spalten. Hat sich das Format geaendert?`);
  }
  typTabellen.set(name, spalten);
}

const typEnums = new Map();
{
  const treffer = [...enumBlock.matchAll(/(^|\n)\s{6}([a-z_][a-z0-9_]*):/gi)];
  for (let i = 0; i < treffer.length; i++) {
    const name = treffer[i][2].toLowerCase();
    const von = treffer[i].index + treffer[i][0].length;
    const bis = i + 1 < treffer.length ? treffer[i + 1].index : enumBlock.length;
    const werte = new Set([...enumBlock.slice(von, bis).matchAll(/"([^"]*)"/g)].map((w) => w[1]));
    typEnums.set(name, werte);
  }
}

// --- Vergleich ---------------------------------------------------------------

const fehlt = [];
const zuviel = [];

for (const [name, spalten] of tabellen) {
  const typSpalten = typTabellen.get(name);
  if (!typSpalten) { fehlt.push(`Tabelle ${name}`); continue; }
  for (const s of spalten) if (!typSpalten.has(s)) fehlt.push(`Spalte ${name}.${s}`);
  for (const s of typSpalten) if (!spalten.has(s)) zuviel.push(`Spalte ${name}.${s}`);
}
for (const name of typTabellen.keys()) {
  if (!tabellen.has(name)) zuviel.push(`Tabelle ${name}`);
}

for (const [name, werte] of aufzaehlungen) {
  const typWerte = typEnums.get(name);
  if (!typWerte) { fehlt.push(`Aufzaehlung ${name}`); continue; }
  for (const w of werte) if (!typWerte.has(w)) fehlt.push(`Wert ${name}.${w}`);
  for (const w of typWerte) if (!werte.has(w)) zuviel.push(`Wert ${name}.${w}`);
}
for (const name of typEnums.keys()) {
  if (!aufzaehlungen.has(name)) zuviel.push(`Aufzaehlung ${name}`);
}

if (unverstanden.length) {
  console.error(
    `${unverstanden.length} Anweisung(en) an einer Tabelle oder Aufzaehlung nicht verstanden.\n` +
      'Damit ist unklar, welche Spalten es gibt, und die Pruefung sagt lieber nichts:\n' +
      unverstanden.map((u) => `  ${u.datei}: ${u.flach}`).join('\n') +
      '\n\nEntweder die Anweisung umschreiben oder scripts/typen-aktuell.mjs beibringen,\n' +
      'sie zu lesen. Stillschweigend uebergehen ist der Fehler, den Wunsch #53 meint.'
  );
  process.exit(1);
}

if (fehlt.length || zuviel.length) {
  const teile = [];
  if (fehlt.length) {
    teile.push(
      `${TYPEN} kennt ${fehlt.length} Sache(n) aus den Migrationen nicht:\n` +
        fehlt.map((f) => '  ' + f).join('\n')
    );
  }
  if (zuviel.length) {
    teile.push(
      `${TYPEN} kennt ${zuviel.length} Sache(n), die keine Migration anlegt:\n` +
        zuviel.map((f) => '  ' + f).join('\n') +
        '\n(Entweder ist die Typdatei neuer als die Migrationen, oder jemand hat\n' +
        ' am Dashboard vorbei an der Datenbank gearbeitet -- harte Regel 4.)'
    );
  }
  abbruch(teile.join('\n\n'));
}

const spaltenZahl = [...tabellen.values()].reduce((n, s) => n + s.size, 0);
console.log(
  `Typen passen zu ${tabellen.size} Tabellen, ${spaltenZahl} Spalten und ` +
    `${aufzaehlungen.size} Aufzaehlungen aus ${dateien.length} Migrationen.`
);
