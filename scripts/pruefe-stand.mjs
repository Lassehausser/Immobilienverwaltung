#!/usr/bin/env node
// Prueft, ob docs/STAND.md noch stimmt.
//
// Die Datei sagt ueber sich selbst: "Diese Datei ist nicht erzeugt und wird von
// keiner Pruefung ueberwacht. Sie veraltet ab dem naechsten Commit, ohne dass
// jemand es merkt." Genau das ist einmal passiert: zwoelf Tage lang stand dort,
// der Rechenkern sei leer, und niemandem ist es aufgefallen.
//
// Erzeugen laesst sie sich nicht, ihr Wert ist das Urteil und nicht die Zahl.
// Pruefen laesst sie sich sehr wohl: sie fuehrt einen Block mit ihren
// messbaren Behauptungen, und dieses Skript haelt jede einzelne gegen das
// Repository.
//
// Zwei Arten von Behauptung, mit verschiedenem Gewicht:
//
//   fest      Aendert sich selten und traegt Bedeutung. Eine falsche Zahl hier
//             heisst, dass die Momentaufnahme etwas anderes beschreibt als das
//             Repository. Bricht ab.
//   beweglich Aendert sich mit fast jedem Commit, etwa die Zahl der Tests. Eine
//             Abweichung ist ein Hinweis, kein Fehler. Wird nur gemeldet.
//
// Diese Trennung ist der Kern. Bei jedem neuen Test rot zu werden waere ein
// Waechter, den man nach einer Woche abschaltet.
//
// Das Skript aendert nichts. Es sagt, welche Aussage nicht mehr stimmt, und der
// Mensch entscheidet, ob die Aussage zu berichtigen ist oder das Repository.
//
// Aufruf:  node scripts/pruefe-stand.mjs
//          node scripts/pruefe-stand.mjs --werte    (nur die gemessenen Werte)

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STAND = 'docs/STAND.md';

// --- Messen ------------------------------------------------------------------
//
// Jede Groesse wird aus dem Repository gelesen, nie aus einer anderen Datei
// uebernommen. Wo eine Zahl nur mit laufender Datenbank oder mit Netz zu haben
// waere, steht sie hier nicht: eine Pruefung, die nicht ueberall laeuft, ist
// keine.

function dateienUnter(ordner, endung, treffer = []) {
  if (!existsSync(ordner)) return treffer;
  for (const e of readdirSync(ordner)) {
    const p = join(ordner, e);
    if (statSync(p).isDirectory()) dateienUnter(p, endung, treffer);
    else if (p.endsWith(endung)) treffer.push(p);
  }
  return treffer;
}

function sql() {
  return dateienUnter('supabase/migrations', '.sql')
    .sort()
    .map((d) => readFileSync(d, 'utf8'))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/--[^\n]*/g, '');
}

function entscheidungen() {
  const dateien = dateienUnter('docs/entscheidungen', '.md').filter((d) => /\/\d{4}-/.test(d));
  const status = {};
  for (const d of dateien) {
    const m = /^status:\s*(\w+)/m.exec(readFileSync(d, 'utf8'));
    if (m) status[m[1]] = (status[m[1]] ?? 0) + 1;
  }
  return { gesamt: dateien.length, ...status };
}

function messwerte() {
  const s = sql();
  const tabellen = new Set(
    [...s.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?\w+"?\s*\.\s*)?"?(\w+)"?/gi)]
      .map((m) => m[1].toLowerCase()),
  );
  const mitRegel = new Set(
    [...s.matchAll(/create\s+policy\s+(?:"[^"]+"|\w+)\s+on\s+(?:"?\w+"?\s*\.\s*)?"?(\w+)"?/gi)]
      .map((m) => m[1].toLowerCase()),
  );
  const e = entscheidungen();

  // Zaehlt geschriebene Testfaelle: it( und test( in allen Testdateien. Das ist
  // NICHT die Zahl, die ein Lauf meldet: eine Schleife oder it.each erzeugt aus
  // einem geschriebenen Fall mehrere gelaufene. Deshalb heisst die Groesse
  // ausdruecklich anders, damit niemand die beiden Zahlen gegeneinanderhaelt.
  // Ohne Datenbank und ohne Netz zu haben, und deshalb hier richtig.
  const testdateien = [...dateienUnter('lib', '.test.ts'), ...dateienUnter('tests', '.test.ts')];
  const faelle = testdateien.reduce(
    (n, d) => n + (readFileSync(d, 'utf8').match(/^\s*(?:it|test)\s*\(/gm) ?? []).length,
    0,
  );

  const paket = JSON.parse(readFileSync('package.json', 'utf8'));

  return {
    migrationen: dateienUnter('supabase/migrations', '.sql').length,
    skripte: dateienUnter('scripts', '.mjs').length,
    tabellen: tabellen.size,
    tabellen_mit_regel: [...tabellen].filter((t) => mitRegel.has(t)).length,
    entscheidungen: e.gesamt,
    entscheidungen_offen: e.offen ?? 0,
    abhaengigkeiten: Object.keys(paket.dependencies ?? {}).length,
    testdateien: testdateien.length,
    testfaelle_geschrieben: faelle,
    // Die Aussagen aus dem Abschnitt "Was nicht existiert". Sie sind der
    // eigentliche Grund fuer diese Pruefung: sie beschreiben eine Abwesenheit,
    // und eine Abwesenheit endet lautlos.
    api_routen: dateienUnter('app', 'route.ts').length + dateienUnter('app', 'route.tsx').length,
    seiten: dateienUnter('app', 'page.tsx').length,
    supabase_ausserhalb_der_tests: [...dateienUnter('app', '.ts'), ...dateienUnter('app', '.tsx'), ...dateienUnter('lib', '.ts')]
      .filter((d) => readFileSync(d, 'utf8').includes('@supabase/supabase-js')).length,
  };
}

// --- Die Behauptungen aus STAND.md lesen -------------------------------------

const MARKE = /```stand\n([\s\S]*?)```/;

function behauptungen(text) {
  const block = MARKE.exec(text);
  if (!block) return null;
  const gelesen = {};
  for (const zeile of block[1].split('\n')) {
    const m = /^\s*(\w+)\s*:\s*(\d+)\s*(?:#.*)?$/.exec(zeile);
    if (m) gelesen[m[1]] = Number(m[2]);
  }
  return gelesen;
}

/** Was sich selten aendert und Bedeutung traegt. Alles Uebrige ist beweglich. */
const FEST = new Set([
  'migrationen', 'skripte', 'tabellen', 'tabellen_mit_regel', 'entscheidungen',
  'entscheidungen_offen', 'abhaengigkeiten', 'api_routen', 'seiten',
  'supabase_ausserhalb_der_tests',
]);

// --- Lauf --------------------------------------------------------------------

const gemessen = messwerte();

if (process.argv.includes('--werte')) {
  for (const [k, v] of Object.entries(gemessen)) console.log(`${k}: ${v}`);
  process.exit(0);
}

if (!existsSync(STAND)) {
  console.error(`${STAND} fehlt.`);
  process.exit(1);
}

const text = readFileSync(STAND, 'utf8');
const behauptet = behauptungen(text);

if (behauptet === null) {
  console.error(`${STAND} fuehrt keinen Block mit messbaren Behauptungen.`);
  console.error('\nErwartet wird ein Abschnitt in dieser Form:\n');
  console.error('```stand');
  for (const [k, v] of Object.entries(gemessen)) console.error(`${k}: ${v}`);
  console.error('```');
  process.exit(1);
}

const fehlend = Object.keys(gemessen).filter((k) => !(k in behauptet));
const feste = [];
const bewegliche = [];
for (const [k, v] of Object.entries(gemessen)) {
  if (!(k in behauptet) || behauptet[k] === v) continue;
  (FEST.has(k) ? feste : bewegliche).push([k, behauptet[k], v]);
}

// Wie weit ist die Momentaufnahme vom heutigen Stand entfernt. Der Commit steht
// im Kopf der Datei; die Zahl der Commits seitdem sagt, wie alt das Urteil ist.
let seitdem = null;
// \s und nicht ein Leerzeichen: der Fliesstext ist auf 80 Zeichen umbrochen,
// und ein Umbruch zwischen "bei" und dem Commit hat am 2026-09-07 dazu gefuehrt,
// dass hier der zweite genannte Commit gefunden wurde — der alte, aus dem Satz
// darueber, welche Fassung ersetzt wird. Gemeldet wurde daraufhin ein
// plausibles und falsches Alter. Kein Treffer waere besser gewesen als der
// falsche: eine Zahl, die stimmen koennte, wird nicht nachgerechnet.
const genannt = /bei\s+`([0-9a-f]{7,40})`/.exec(text);
if (genannt) {
  try {
    seitdem = Number(execFileSync('git', ['rev-list', '--count', `${genannt[1]}..HEAD`], { encoding: 'utf8' }).trim());
  } catch { seitdem = null; }
}

console.log(`${STAND} fuehrt ${Object.keys(behauptet).length} messbare Behauptungen.`);
if (seitdem !== null) {
  console.log(
    `Genannter Commit ${genannt[1]}: ${seitdem} ${seitdem === 1 ? 'Commit' : 'Commits'} seitdem.`,
  );
}

if (fehlend.length) {
  console.log(`\nOhne Behauptung, deshalb ungeprueft: ${fehlend.join(', ')}`);
}

if (bewegliche.length) {
  console.log('\nBeweglich, nur zur Kenntnis:');
  for (const [k, alt, neu] of bewegliche) {
    console.log(`  ${k.padEnd(30)} ${String(alt).padStart(5)} -> ${String(neu).padStart(5)}`);
  }
}

if (feste.length === 0) {
  console.log('\nAlle festen Behauptungen stimmen.');
  process.exit(0);
}

console.error('\nDiese Aussagen stimmen nicht mehr:');
for (const [k, alt, neu] of feste) {
  console.error(`  ${k.padEnd(30)} behauptet ${String(alt).padStart(5)}, gemessen ${String(neu).padStart(5)}`);
}
console.error(
  '\ndocs/STAND.md beschreibt damit etwas anderes als das Repository.\n' +
    'Sie ist nach ihrem eigenen Kopf nicht fortschreibbar: eine neue Momentaufnahme\n' +
    'ersetzt sie vollstaendig. Es genuegt also nicht, die Zahlen oben zu berichtigen\n' +
    'und einen Punkt anzuhaengen. Zu pruefen ist, ob die Saetze daneben noch gelten.',
);
process.exit(1);
