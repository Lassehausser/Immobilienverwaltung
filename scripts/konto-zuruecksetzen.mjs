#!/usr/bin/env node
// Setzt ein Konto auf null zurueck und archiviert vorher den ganzen Lauf.
// ADR 0264, Migration 0083.
//
//   node scripts/konto-zuruecksetzen.mjs --email <adresse>
//       Probe: laeuft durch die ganze Funktion und nimmt am Ende alles zurueck
//       (die Funktion wirft dafuer selbst, ADR 0264). Aendert nichts. Nur die
//       Dateikopien prueft sie nicht, die gibt es bei der Probe nicht.
//
//   node scripts/konto-zuruecksetzen.mjs --email <adresse> --wirklich [--notiz "<text>"]
//       Archiviert und leert. Fragt vorher nach der Adresse; ohne Terminal
//       (etwa aus einem Agenten heraus) verweigert es.
//
// Was geschieht, in dieser Reihenfolge:
//   1. Jede Datei des Kontos wird in den Eimer `laeufe` kopiert, unter
//      <lauf>/<eimer>/<alter pfad>.
//   2. In einer Transaktion (`laeufe.archiviere_und_leere`): jede Zeile des
//      Kontos nach `laeufe.zeile`, Pruefung der Dateikopien, Loeschen des
//      Profils, Nachzaehlen. Scheitert etwas, ist nichts geloescht, und die
//      Kopien aus 1. werden wieder entfernt.
//   3. Erst dann die Originaldateien.
//
// Danach bleibt die Anmeldung (E-Mail und Passwort), sonst nichts: die
// Einrichtung beginnt bei Schritt 1 wie fuer einen neuen Kunden.
//
// Alte Laeufe ansehen und holen: scripts/laeufe.mjs.
//
// Braucht die verknuepfte Supabase-CLI (npx supabase db query --linked) und
// .env im Repository (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
// Beide muessen dasselbe Projekt meinen; sonst bricht es vor allem anderen ab
// (Issue #1176, Punkt 2).

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { projektDerAdresse, pruefeSchreibziel } from './ziel.mjs';

const argumente = process.argv.slice(2);
const wert = (name) => { const i = argumente.indexOf(name); return i >= 0 ? argumente[i + 1] : undefined; };
const EMAIL = wert('--email');
const NOTIZ = wert('--notiz') ?? null;
const WIRKLICH = argumente.includes('--wirklich');
if (!EMAIL) {
  console.error('Aufruf: node scripts/konto-zuruecksetzen.mjs --email <adresse> [--wirklich] [--notiz "<text>"]');
  process.exit(1);
}

const REPO = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
for (const zeile of existsSync(`${REPO}/.env`) ? readFileSync(`${REPO}/.env`, 'utf8').split('\n') : []) {
  const t = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
  if (t && process.env[t[1]] === undefined) process.env[t[1]] = t[2].trim().replace(/^["']|["']$/g, '');
}

const text = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);

function abbruch(satz) {
  console.error(satz);
  process.exit(1);
}

// --- Welches Projekt ---------------------------------------------------------
//
// Zwei Wege in die Datenbank, und sie muessen dasselbe Projekt meinen (Issue
// #1176, Punkt 2). Die Zeilen gehen ueber die CLI an das verknuepfte Projekt
// (`supabase/.temp/project-ref`), die Dateien ueber NEXT_PUBLIC_SUPABASE_URL
// aus .env. Bis zum 2026-10-18 verglich niemand beide, und angezeigt wurde
// nur das erste: das Skript haette die Zeilen im einen Projekt archivieren
// und die Dateien im anderen loeschen koennen.

const PROJEKT = existsSync(`${REPO}/supabase/.temp/project-ref`)
  ? readFileSync(`${REPO}/supabase/.temp/project-ref`, 'utf8').trim() || null
  : null;

const ADRESSE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? null;
if (WIRKLICH || ADRESSE) {
  if (!PROJEKT) abbruch('Kein Projekt mit der CLI verknuepft (supabase/.temp/project-ref fehlt). Nichts geschehen.');
  if (!ADRESSE) abbruch('NEXT_PUBLIC_SUPABASE_URL fehlt in .env. Nichts geschehen.');
  const ausAdresse = projektDerAdresse(ADRESSE);
  if (ausAdresse !== PROJEKT) {
    abbruch(
      'Die Zeilen und die Dateien liegen in verschiedenen Projekten. Nichts geschehen.\n'
        + `  CLI (supabase/.temp/project-ref):  ${PROJEKT}\n`
        + `  .env (NEXT_PUBLIC_SUPABASE_URL):   ${ADRESSE} -> ${ausAdresse ?? 'kein gehostetes Projekt'}\n`
        + 'Zuerst eines der beiden auf das andere stellen: `npx supabase link --project-ref <kennung>` oder .env.',
    );
  }
}

// Und welches der beiden Projekte das ist (ADR 0450, Punkt 7). Auch die Probe
// schreibt, sie nimmt es am Ende nur zurueck.
pruefeSchreibziel({ projekt: PROJEKT, wurzel: REPO, argumente });

function sql(abfrage) {
  const lauf = spawnSync('npx', ['supabase', 'db', 'query', '--linked', '--output-format', 'json', abfrage], {
    cwd: REPO, encoding: 'utf8',
  });
  if (lauf.status !== 0) return { fehler: `${lauf.stdout}\n${lauf.stderr}` };
  const start = lauf.stdout.search(/[[{]/);
  if (start < 0) return { zeilen: [] };
  try {
    const antwort = JSON.parse(lauf.stdout.slice(start));
    return { zeilen: Array.isArray(antwort) ? antwort : (antwort.rows ?? []) };
  } catch {
    return { fehler: `Antwort nicht lesbar:\n${lauf.stdout}` };
  }
}

/** Die Meldung der Datenbank aus einer Fehlerausgabe der CLI, ohne Beiwerk. */
const meldung = (fehler) => (fehler.match(/ERROR:\s+(?:P0001:\s+)?([^\\\n]+)/)?.[1] ?? fehler).trim();

// --- Wer ---------------------------------------------------------------------

const wer = sql(`select u.id, p.id is not null as hat_profil from auth.users u
  left join public.profil p on p.id = u.id where lower(u.email) = lower(${text(EMAIL)})`);
if (wer.fehler) abbruch(wer.fehler);
if (wer.zeilen.length !== 1) abbruch(`Zu ${EMAIL} gibt es ${wer.zeilen.length} Konten. Nichts geschehen.`);
const ID = wer.zeilen[0].id;
if (!wer.zeilen[0].hat_profil) {
  console.log('Das Konto ist schon leer (kein Profil). Nichts zu archivieren.');
  process.exit(0);
}

const schema = sql(`select count(*) n from pg_namespace where nspname = 'laeufe'`);
if (schema.fehler) abbruch(schema.fehler);
if (Number(schema.zeilen[0]?.n) !== 1) {
  abbruch('Das Archiv fehlt in der Datenbank (Migration 0083 noch nicht eingespielt). Nichts geschehen.');
}

/** Die Dateien des Kontos in jedem Eimer ausser dem Archiv. */
function dateienDesKontos() {
  const d = sql(`select bucket_id, name from storage.objects
    where bucket_id <> 'laeufe' and (storage.foldername(name))[1] = ${text(ID)} order by bucket_id, name`);
  if (d.fehler) abbruch(d.fehler);
  return d.zeilen;
}

const stand = spawnSync('git', ['log', '-1', '--format=%h %cs %s'], { cwd: REPO, encoding: 'utf8' }).stdout.trim();
const zweig = spawnSync('git', ['branch', '--show-current'], { cwd: REPO, encoding: 'utf8' }).stdout.trim();
const CODE_STAND = `${zweig || '(abgetrennt)'} ${stand}`;

function zeige(gepackt) {
  const zeilen = Object.entries(gepackt).filter(([t]) => t !== 'storage.objects');
  const summe = zeilen.reduce((s, [, n]) => s + Number(n), 0);
  console.log(`  ${summe} Zeilen in ${zeilen.length} Tabellen, ${gepackt['storage.objects'] ?? 0} Dateien`);
  for (const [t, n] of zeilen.sort()) console.log(`    ${t.padEnd(38)} ${n}`);
}

// --- Probe -------------------------------------------------------------------

if (!WIRKLICH) {
  const probe = sql(`select laeufe.archiviere_und_leere(gen_random_uuid(), ${text(ID)}, 'probe', ${text(CODE_STAND)}, false, true)`);
  const ergebnis = probe.fehler?.match(/PROBE ([a-z0-9_.= ]+)/);
  if (!ergebnis) abbruch(`Probe gescheitert, nichts geaendert:\n  ${probe.fehler ? meldung(probe.fehler) : 'die Funktion hat nicht zurueckgenommen'}`);
  const gepackt = Object.fromEntries(ergebnis[1].trim().split(' ').map((p) => p.split('=')));
  console.log(`Probe fuer ${EMAIL} (Projekt ${PROJEKT ?? '(unbekannt)'}), zurueckgenommen. Archiviert und geloescht wuerden:`);
  zeige(gepackt);
  console.log('\nIn jeder Tabelle verschwindet genau das, was archiviert ist. Ob jede Datei');
  console.log('eine Kopie hat, prueft erst der echte Lauf, und bricht sonst ohne Loeschen ab.');
  console.log(`Zum Ausfuehren, im eigenen Terminal:\n\n  node scripts/konto-zuruecksetzen.mjs --email ${EMAIL} --wirklich --notiz "<was war das fuer ein Lauf>"\n`);
  process.exit(0);
}

// --- Wirklich ----------------------------------------------------------------

if (!process.stdin.isTTY) {
  abbruch('--wirklich nur im eigenen Terminal: es fragt vorher nach. Nichts geschehen.');
}
const frage = createInterface({ input: process.stdin, output: process.stdout });
const antwort = await frage.question(
  `Konto ${EMAIL} im Projekt ${PROJEKT} wird archiviert und geleert (Zeilen ueber die CLI, Dateien ueber\n`
  + `${ADRESSE}, beide dasselbe Projekt).\n`
  + 'Zur Bestaetigung die Adresse noch einmal eintippen: ',
);
frage.close();
if (antwort.trim().toLowerCase() !== EMAIL.toLowerCase()) abbruch('Stimmt nicht ueberein. Nichts geschehen.');

const require = createRequire(`${REPO}/package.json`);
const { createClient } = require('@supabase/supabase-js');
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  abbruch('NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY fehlen in .env. Nichts geschehen.');
}
// Ein Dienstschluessel alter Bauart ist ein JWT und nennt sein Projekt selbst.
const schluesselTeile = process.env.SUPABASE_SERVICE_ROLE_KEY.split('.');
if (schluesselTeile.length === 3) {
  let ref = null;
  try { ref = JSON.parse(Buffer.from(schluesselTeile[1], 'base64url').toString('utf8')).ref ?? null; } catch { /* kein JWT */ }
  if (ref && ref !== PROJEKT) abbruch(`SUPABASE_SERVICE_ROLE_KEY gehoert zum Projekt ${ref}, nicht zu ${PROJEKT}. Nichts geschehen.`);
}
const speicher = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
}).storage;

const LAUF = randomUUID();
// Erst nach der Rueckfrage: was waehrenddessen dazukam, soll mit.
const dateien = { zeilen: dateienDesKontos() };
const kopien = [];

async function kopienEntfernen() {
  for (let i = 0; i < kopien.length; i += 100) await speicher.from('laeufe').remove(kopien.slice(i, i + 100));
}

// 1. Kopieren
for (const [i, d] of dateien.zeilen.entries()) {
  const ziel = `${LAUF}/${d.bucket_id}/${d.name}`;
  const { error } = await speicher.from(d.bucket_id).copy(d.name, ziel, { destinationBucket: 'laeufe' });
  if (error) {
    await kopienEntfernen();
    abbruch(`Kopie von ${d.bucket_id}/${d.name} gescheitert: ${error.message}. Nichts geloescht.`);
  }
  kopien.push(ziel);
  if ((i + 1) % 25 === 0) console.log(`  ${i + 1} von ${dateien.zeilen.length} Dateien kopiert`);
}

// 2. Archivieren, pruefen, leeren
const ergebnis = sql(`select laeufe.archiviere_und_leere(${text(LAUF)}, ${text(ID)}, ${text(NOTIZ)}, ${text(CODE_STAND)}, true) as gepackt`);
if (ergebnis.fehler) {
  // Ein Fehler nach dem Abschluss (etwa eine unlesbare Antwort) hiesse sonst:
  // Kopien weg, obwohl der Lauf auf sie verweist. Also erst nachsehen.
  const da = sql(`select zeilen from laeufe.lauf where id = ${text(LAUF)}`);
  if (da.fehler || da.zeilen.length !== 1) {
    await kopienEntfernen();
    abbruch(`Gescheitert, nichts geloescht:\n  ${meldung(ergebnis.fehler)}`);
  }
  ergebnis.zeilen = [{ gepackt: da.zeilen[0].zeilen }];
}
console.log(`Lauf ${LAUF} archiviert, Konto geleert:`);
zeige(ergebnis.zeilen[0].gepackt);

// 3. Originale
const jeEimer = Map.groupBy(dateien.zeilen, (d) => d.bucket_id);
let uebrig = 0;
for (const [eimer, liste] of jeEimer) {
  const namen = liste.map((d) => d.name);
  for (let i = 0; i < namen.length; i += 100) {
    const { error } = await speicher.from(eimer).remove(namen.slice(i, i + 100));
    if (error) { console.error(`  ${eimer}: ${error.message}`); uebrig += namen.slice(i, i + 100).length; }
  }
}
if (uebrig) {
  console.error(`\n${uebrig} Originaldateien liegen noch im Ordner des Kontos. Der Lauf ist trotzdem`
    + ' vollstaendig archiviert. Die Reste kaemen beim naechsten Zuruecksetzen in den naechsten Lauf;'
    + ' besser jetzt im Dashboard unter Storage entfernen.');
}

console.log(`
Die Anmeldung bleibt. Im Browser liegen noch Reste des alten Laufs (Tour,
Entwuerfe, Anmeldung). Fuer einen Lauf wie ein neuer Kunde: abmelden oder ein
privates Fenster nehmen.

Ansehen: node scripts/laeufe.mjs --email ${EMAIL}`);
