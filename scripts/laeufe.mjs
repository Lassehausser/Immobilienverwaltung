#!/usr/bin/env node
// Zeigt archivierte Laeufe und holt einen davon auf die Platte. Nur lesend.
// ADR 0264, Migration 0083.
//
//   node scripts/laeufe.mjs [--email <adresse>]
//       Jeder Lauf mit Datum, Konto, Notiz, Code-Stand und dem Abgleich des
//       Gelesenen: wie viele Felder stehen gelassen, berichtigt, ergaenzt,
//       geleert wurden (feldabgleich) und wie die Zuordnung ausging
//       (zuordnungsabgleich), wie viele fruehere Staende der Verlauf haelt und
//       wie oft eine Anfrage abgewiesen wurde (ADR 0265).
//
//   node scripts/laeufe.mjs --holen <lauf> --ziel <ordner>
//       Schreibt den Lauf in den Ordner: daten/<tabelle>.json je Tabelle,
//       original/<eimer>/<pfad> je Datei. Dieselbe Form wie lauf-sichern.mjs
//       im Testlauf-Skill, damit die Werkzeuge zum Nachbauen weiter greifen.
//       <lauf> darf auch nur der Anfang der Kennung sein.
//
// Der Ordner enthaelt danach echte Daten und gehoert nie ins Repository.
//
// Braucht die verknuepfte Supabase-CLI und, fuer --holen, .env im Repository.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';

const argumente = process.argv.slice(2);
const wert = (name) => { const i = argumente.indexOf(name); return i >= 0 ? argumente[i + 1] : undefined; };
const EMAIL = wert('--email');
const HOLEN = wert('--holen');
const ZIEL = wert('--ziel');
if (HOLEN && !ZIEL) {
  console.error('Aufruf: node scripts/laeufe.mjs --holen <lauf> --ziel <ordner>');
  process.exit(1);
}

const REPO = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
for (const zeile of existsSync(`${REPO}/.env`) ? readFileSync(`${REPO}/.env`, 'utf8').split('\n') : []) {
  const t = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
  if (t && process.env[t[1]] === undefined) process.env[t[1]] = t[2].trim().replace(/^["']|["']$/g, '');
}

const text = (s) => `'${String(s).replace(/'/g, "''")}'`;

function sql(abfrage) {
  // Eine Rohantwort des Lesedienstes ist schnell ein Megabyte; ein Lauf mit
  // hundert Belegen sprengt die Voreinstellung von spawnSync.
  const lauf = spawnSync('npx', ['supabase', 'db', 'query', '--linked', '--read-only', '--output-format', 'json', abfrage], {
    cwd: REPO, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024,
  });
  if (lauf.status !== 0) { console.error(`${lauf.stdout}\n${lauf.stderr}`); process.exit(1); }
  const start = lauf.stdout.search(/[[{]/);
  if (start < 0) return [];
  const antwort = JSON.parse(lauf.stdout.slice(start));
  return Array.isArray(antwort) ? antwort : (antwort.rows ?? []);
}

// --- Liste -------------------------------------------------------------------

if (!HOLEN) {
  const laeufe = sql(`
    select l.id, to_char(l.archiviert_am at time zone 'Europe/Berlin', 'YYYY-MM-DD HH24:MI') am,
      l.email, l.notiz, l.code_stand,
      coalesce((l.zeilen->>'beleg')::int, 0) belege,
      coalesce((l.zeilen->>'storage.objects')::int, 0) dateien,
      (select jsonb_object_agg(a, n) from (
         select z.zeile->>'ausgang' a, count(*) n from laeufe.zeile z
         where z.lauf_id = l.id and z.tabelle = 'feldabgleich' group by 1) f) felder,
      (select jsonb_object_agg(a, n) from (
         select z.zeile->>'ausgang' a, count(*) n from laeufe.zeile z
         where z.lauf_id = l.id and z.tabelle = 'zuordnungsabgleich' group by 1) g) zuordnung,
      coalesce((l.zeilen->>'verlauf')::int, 0) verlauf,
      (select count(*) from laeufe.zeile z where z.lauf_id = l.id and z.tabelle = 'protokoll'
         and z.zeile->>'handlung' in ('anfrage.abgewiesen', 'anfrage.gescheitert'))::int absagen
    from laeufe.lauf l
    ${EMAIL ? `where l.email = ${text(EMAIL)}` : ''}
    order by l.archiviert_am`);

  if (!laeufe.length) { console.log('Keine archivierten Laeufe.'); process.exit(0); }
  for (const l of laeufe) {
    const felder = l.felder ?? {};
    const gesamt = Object.values(felder).reduce((s, n) => s + Number(n), 0);
    const anteil = (n) => (gesamt ? ` (${Math.round((100 * Number(n ?? 0)) / gesamt)} %)` : '');
    console.log(`${l.id.slice(0, 8)}  ${l.am}  ${l.email ?? '?'}`);
    if (l.notiz) console.log(`          ${l.notiz}`);
    console.log(`          Code: ${l.code_stand ?? '?'}`);
    console.log(`          ${l.belege} Belege, ${l.dateien} Dateien`);
    if (gesamt) {
      console.log(`          Felder: ${gesamt}, davon stehen gelassen ${felder.bestaetigt ?? 0}${anteil(felder.bestaetigt)},`
        + ` berichtigt ${felder.korrigiert ?? 0}${anteil(felder.korrigiert)},`
        + ` ergaenzt ${felder.ergaenzt ?? 0}, geleert ${felder.geleert ?? 0}`);
    }
    // Seit ADR 0265: was waehrend des Laufs ueberschrieben oder geloescht wurde,
    // und wie oft eine Anfrage abgewiesen wurde oder scheiterte.
    console.log(`          Verlauf: ${l.verlauf} fruehere Staende, Absagen: ${l.absagen}`);
    if (l.zuordnung) {
      console.log(`          Zuordnung: ${Object.entries(l.zuordnung).map(([a, n]) => `${a} ${n}`).join(', ')}`);
    }
    console.log('');
  }
  console.log('Einen Lauf holen: node scripts/laeufe.mjs --holen <lauf> --ziel <ordner>');
  process.exit(0);
}

// --- Holen -------------------------------------------------------------------

const treffer = sql(`select id::text, zeilen from laeufe.lauf where id::text like ${text(`${HOLEN}%`)}`);
if (treffer.length !== 1) {
  console.error(`Zu ${HOLEN} gibt es ${treffer.length} Laeufe. Laenger angeben.`);
  process.exit(1);
}
const LAUF = treffer[0].id;

mkdirSync(`${ZIEL}/daten`, { recursive: true });
const bericht = [];
for (const tabelle of Object.keys(treffer[0].zeilen).sort()) {
  const zeilen = sql(`select zeile from laeufe.zeile where lauf_id = ${text(LAUF)} and tabelle = ${text(tabelle)}`)
    .map((z) => z.zeile);
  writeFileSync(`${ZIEL}/daten/${tabelle}.json`, JSON.stringify(zeilen, null, 2));
  bericht.push(`${tabelle}\t${zeilen.length}`);
}

const require = createRequire(`${REPO}/package.json`);
const { createClient } = require('@supabase/supabase-js');
const speicher = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
}).storage.from('laeufe');
const dateien = sql(`select zeile->>'bucket_id' eimer, zeile->>'name' pfad from laeufe.zeile
  where lauf_id = ${text(LAUF)} and tabelle = 'storage.objects'`);
let fehlend = 0;
for (const d of dateien) {
  const { data, error } = await speicher.download(`${LAUF}/${d.eimer}/${d.pfad}`);
  if (error) { console.error(`  fehlt: ${d.eimer}/${d.pfad} (${error.message})`); fehlend += 1; continue; }
  const ziel = `${ZIEL}/original/${d.eimer}/${d.pfad}`;
  mkdirSync(dirname(ziel), { recursive: true });
  writeFileSync(ziel, Buffer.from(await data.arrayBuffer()));
}

const stand = `Lauf ${LAUF}, geholt am ${new Date().toISOString()}\n${bericht.join('\n')}\ndateien\t${dateien.length - fehlend}\n`;
writeFileSync(`${ZIEL}/daten/gesichert.txt`, stand);
console.log(stand);
if (fehlend) process.exit(1);
