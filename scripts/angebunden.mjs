#!/usr/bin/env node
// Erzeugt die Liste ANGEBUNDEN in app/anbindung/index.ts.
//
//   node scripts/angebunden.mjs          Liste schreiben
//   node scripts/angebunden.mjs --pruefe Nur pruefen, Exit 1 bei Abweichung
//
// Warum erzeugt und nicht von Hand: die Liste ist eine Aussage darueber, was
// am Server haengt — also ueber Code, der in einem anderen Eigentumsbereich
// entsteht. Ein vergessener Eintrag ist still, der Aufruf geht dann an den
// Mock, ohne Fehler und ohne Meldung. Zweimal passiert (#110, #336).
// Siehe ADR 0190.
//
// Die einzige Abhaengigkeit ist der TypeScript-Parser, und der liegt ohnehin
// im Baum: ohne ihn liefe `tsc --noEmit` nicht. Mit einem regulaeren Ausdruck
// waere diese Datei nicht zu lesen — `this`-Aufrufe und Helfer haengen an der
// Baumstruktur und nicht am Text.

import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const QUELLE = 'app/anbindung/http.ts';
const ZIEL = 'app/anbindung/index.ts';
const NUR_PRUEFEN = process.argv.includes('--pruefe');

const ANFANG = '/* ANFANG ERZEUGT — node scripts/angebunden.mjs, ADR 0190 */';
const ENDE = '/* ENDE ERZEUGT */';

let ts;
try {
  ts = createRequire(import.meta.url)('typescript');
} catch {
  console.error('Der TypeScript-Parser fehlt. `npm ci` und noch einmal.');
  process.exit(1);
}

// --- Die drei Formen, in denen ein Aufruf angebunden sein kann ---------------
//
// 1. Er nennt ZUGANG.<name> selbst.
// 2. Er ruft einen Helfer derselben Datei, der es tut.
// 3. Er ruft ueber `this` eine andere angebundene Methode.
//
// Die dritte ist keine Bequemlichkeit. `gemischt()` bindet jede uebernommene
// Methode an ihr Ursprungsobjekt, damit ein innerer Aufruf nicht in der
// falschen Haelfte landet. `zusammenfassungLaden` ruft `this.objekteLaden()`
// und liefe aus dem Mock gegen die Mock-Objekte — sie gehoert also in die
// Liste, obwohl sie selbst keinen Pfad kennt. Wer das vereinfacht, wirft drei
// Aufrufe still in den Mock zurueck. ADR 0190, Folgen.

function nenntZugang(knoten) {
  let ja = false;
  const gehe = (k) => {
    if (ja) return;
    if (
      ts.isPropertyAccessExpression(k) &&
      ts.isIdentifier(k.expression) &&
      k.expression.text === 'ZUGANG'
    ) {
      ja = true;
      return;
    }
    ts.forEachChild(k, gehe);
  };
  gehe(knoten);
  return ja;
}

function gerufeneNamen(knoten) {
  const namen = new Set();
  const gehe = (k) => {
    if (ts.isCallExpression(k) && ts.isIdentifier(k.expression)) {
      namen.add(k.expression.text);
    }
    ts.forEachChild(k, gehe);
  };
  gehe(knoten);
  return namen;
}

function eigeneAufrufe(knoten) {
  const namen = new Set();
  const gehe = (k) => {
    if (
      ts.isCallExpression(k) &&
      ts.isPropertyAccessExpression(k.expression) &&
      k.expression.expression.kind === ts.SyntaxKind.ThisKeyword
    ) {
      namen.add(k.expression.name.text);
    }
    ts.forEachChild(k, gehe);
  };
  gehe(knoten);
  return namen;
}

// --- Die Liste ableiten -----------------------------------------------------

async function ableiten() {
  const quelle = await readFile(QUELLE, 'utf8');
  const baum = ts.createSourceFile(QUELLE, quelle, ts.ScriptTarget.Latest, true);

  // Helfer auf Dateiebene, die selbst einen Zugang nennen.
  const helfer = new Set();
  for (const satz of baum.statements) {
    if (ts.isFunctionDeclaration(satz) && satz.name && nenntZugang(satz)) {
      helfer.add(satz.name.text);
    }
    if (ts.isVariableStatement(satz)) {
      for (const d of satz.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && nenntZugang(d.initializer)) {
          helfer.add(d.name.text);
        }
      }
    }
  }

  // Das von httpClient() zurueckgegebene Objektliteral. Es traegt je Methode
  // des Vertrags einen Eintrag; was hier fehlt, gibt es am Server nicht.
  let literal = null;
  for (const satz of baum.statements) {
    if (!ts.isFunctionDeclaration(satz) || satz.name?.text !== 'httpClient') continue;
    const gehe = (k) => {
      if (literal) return;
      if (ts.isReturnStatement(k) && k.expression && ts.isObjectLiteralExpression(k.expression)) {
        literal = k.expression;
        return;
      }
      ts.forEachChild(k, gehe);
    };
    gehe(satz);
  }
  if (!literal) {
    console.error(`${QUELLE}: httpClient() gibt kein Objektliteral zurueck.`);
    console.error('Die Ableitung haengt an dieser Form. Siehe ADR 0190.');
    process.exit(1);
  }

  const reihenfolge = [];
  const unmittelbar = new Set();
  const kanten = new Map();
  for (const eintrag of literal.properties) {
    if (!eintrag.name || !ts.isIdentifier(eintrag.name)) continue;
    const name = eintrag.name.text;
    reihenfolge.push(name);
    kanten.set(name, eigeneAufrufe(eintrag));
    const ueberHelfer = [...gerufeneNamen(eintrag)].some((r) => helfer.has(r));
    if (nenntZugang(eintrag) || ueberHelfer) unmittelbar.add(name);
  }

  // Fixpunkt ueber die `this`-Kanten.
  const angebunden = new Set(unmittelbar);
  let gewachsen = true;
  while (gewachsen) {
    gewachsen = false;
    for (const [name, ziele] of kanten) {
      if (angebunden.has(name)) continue;
      if ([...ziele].some((z) => angebunden.has(z))) {
        angebunden.add(name);
        gewachsen = true;
      }
    }
  }

  // In der Reihenfolge der Datei, nicht in der des Findens: eine neue Methode
  // soll eine Zeile im Diff sein und nicht eine Umsortierung.
  return { namen: reihenfolge.filter((n) => angebunden.has(n)), gesamt: reihenfolge.length };
}

// --- Schreiben oder pruefen -------------------------------------------------

const { namen, gesamt } = await ableiten();

if (namen.length === 0) {
  console.error('Kein einziger angebundener Aufruf gefunden. Das ist nie richtig.');
  console.error(`Vermutlich hat sich der Aufbau von ${QUELLE} geaendert. Siehe ADR 0190.`);
  process.exit(1);
}

const block = [
  ANFANG,
  'export const ANGEBUNDEN: ReadonlyArray<keyof ApiClient> = [',
  ...namen.map((n) => `  "${n}",`),
  '];',
  ENDE,
].join('\n');

const alt = await readFile(ZIEL, 'utf8');
const von = alt.indexOf(ANFANG);
const bis = alt.indexOf(ENDE);
if (von === -1 || bis === -1 || bis < von) {
  console.error(`${ZIEL}: die Markierungen fehlen.`);
  console.error(`Erwartet wird ein Block zwischen\n  ${ANFANG}\nund\n  ${ENDE}`);
  process.exit(1);
}

const neu = alt.slice(0, von) + block + alt.slice(bis + ENDE.length);

if (neu === alt) {
  if (!NUR_PRUEFEN) console.log(`${ZIEL}: ANGEBUNDEN ist aktuell — ${namen.length} von ${gesamt}.`);
  process.exit(0);
}

if (NUR_PRUEFEN) {
  const warHier = new Set(
    [...alt.slice(von, bis).matchAll(/^\s*"([A-Za-z][A-Za-z0-9]*)",/gm)].map((t) => t[1]),
  );
  const fehlen = namen.filter((n) => !warHier.has(n));
  const zuviel = [...warHier].filter((n) => !namen.includes(n));

  console.error(`${ZIEL}: ANGEBUNDEN ist veraltet.`);
  for (const n of fehlen) {
    console.error(`  fehlt:  ${n} — geht ueber ZUGANG an den Server, steht aber nicht in der`);
    console.error('          Liste. In der Stellung gemischt landet der Aufruf still im Mock.');
  }
  for (const n of zuviel) {
    console.error(`  zuviel: ${n} — steht in der Liste, geht aber nicht ueber ZUGANG.`);
    console.error('          Der Aufruf liefe gegen eine Route, die es nicht gibt.');
  }
  console.error('\n  node scripts/angebunden.mjs && git add app/anbindung/index.ts');
  process.exit(1);
}

await writeFile(ZIEL, neu);
console.log(`${ZIEL}: ANGEBUNDEN geschrieben — ${namen.length} von ${gesamt} Aufrufen am Server.`);
