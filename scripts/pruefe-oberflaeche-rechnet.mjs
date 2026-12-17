#!/usr/bin/env node
// Die Oberflaeche rechnet nie (AGENTS.md, ADR 0045, ADR 0047), maschinell.
//
// Die Regel heisst seit dem 2026-10-16 genauer: **nie eine eigene, zweite
// Rechnung in der Oberflaeche.** Rechnen mit den gemeinsamen Funktionen des
// Kerns im Browser, ueber lib/rechnen.ts (wie „Zeilen zusammenfassen“, ADR
// 0375), bleibt erlaubt; der Aufruf einer Funktion aus lib/ zaehlt hier nicht.
// Was zaehlt, ist ein Rechenzeichen in der Oberflaeche selbst. Lasse,
// 2026-10-16, Issue #1178.
//
// Gemeldet wird in app/ (ohne app/api/) und components/:
//
//   geld     `+ - * /` (auch `+=` usw.) mit einem Operanden, der `Cent` oder
//            `_cent` im Namen traegt (auch als Name einer gerufenen Funktion),
//            aus `centAus` oder `euroZuCent` stammt oder eine Variable ist,
//            die daraus belegt wurde. Ein `+` mit einer Zeichenkette ist Text
//            und zaehlt nicht.
//            Umhuellungen wie `Number(…)`, `Math.abs(…)`, `parseInt(…)` reichen
//            den Wert durch, und ein `reduce` mit `+` oder `-` ueber eine Liste
//            aus Geldwerten (`ps.map((p) => p.betrag_cent)`) zaehlt als
//            Rechnung. Ohne Typpruefung: eine Liste, deren Elemente erst im
//            Rueckruf von `reduce` Cent heissen, faellt durch, wenn der
//            Rueckruf nicht selbst ein Cent-Feld liest.
//   rundung  `Math.round/floor/ceil/trunc` und `toFixed` an einem solchen Wert,
//            und jede Rundung in einer Funktion, die Cent liefert.
//
// Was einen Geldwert traegt, ohne es im Namen zu sagen, folgt die Pruefung
// innerhalb der Datei: eine Variable, die mit einem belegt wird, und eine
// Funktion, die einen zurueckgibt.
//   datum    Datumsarithmetik auf Tagesebene, wo sie klar erkennbar ist: die
//            Zahl der Millisekunden eines Tages, `setDate` und `getDate` mit
//            Rechnung, ein Tag als Rechnung in `Date.UTC(...)` oder `new
//            Date(j, m, t)`.
//
// Ausdruecke in `style` und `className` zaehlen nicht: dort rechnet die
// Darstellung, nicht das Fach.
//
// Was die Pruefung nicht sieht: eine Ableitung ohne Rechenzeichen (ein Jahr
// aus `bis.slice(0, 4)`, ein Zeitraum aus zwei Vergleichen, „die erste
// gilt“). Die Punkte 4 und 5 aus #1178 waren von dieser Art. Ein Wert, der
// nicht Cent heisst, aber Cent ist, faellt ebenfalls durch.
//
// Sperrklinke wie bei den Satzregeln (scripts/pruefe-woerter.mjs): was in
// BESTAND steht, darf bleiben, je Datei und Art hoechstens so oft wie dort
// gezaehlt. Was dazukommt, haelt den Commit auf. Wer eine Stelle bereinigt,
// zieht mit `--alle --bestand` nach; das schreibt je Art insgesamt nur
// kleinere Zahlen, je Datei darf es umschichten. Bei einem Konflikt in der
// Datei: eine Seite nehmen, dann `--alle --bestand`. Eine vorgemerkte
// Umbenennung nimmt ihren Eintrag im Hook mit: der Bestand wird auf den neuen
// Pfad uebertragen und vorgemerkt, ausser die Datei des Bestands hat eigene,
// nicht vorgemerkte Aenderungen; dann sagt die Pruefung, was zu tun ist.
//
// Aufruf:  node scripts/pruefe-oberflaeche-rechnet.mjs [--alle] [--bestand]
//          node scripts/pruefe-oberflaeche-rechnet.mjs --text <pfad>   (Inhalt auf stdin)
// Ohne --alle nur die vorgemerkten Dateien (pre-commit), mit --alle den Baum
// (CI). --text prueft einen gedachten Inhalt ohne Bestand, fuer
// tests/oberflaeche-rechnet.test.ts, und nennt jede Stelle auf stdout.
//
// `typescript` liegt im Projekt; keine neue Abhaengigkeit (Regel 7).

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, join } from 'node:path';

const ALLE = process.argv.includes('--alle');
const TEXT = process.argv[2] === '--text' ? process.argv[3] ?? null : null;

let ts;
try {
  ts = (await import('typescript')).default;
} catch {
  /* Wie pruefe-woerter.mjs: vor `npm install` faellt die Pruefung lokal aus,
     in der CI (`--alle`) ist das ein Fehler. */
  console[ALLE ? 'error' : 'log'](
    'Oberflaeche rechnet: `typescript` ist nicht installiert, die Pruefung faellt aus.'
    + (ALLE ? ' In der CI ist das ein Fehler: npm ci fehlt.' : ' Nach `npm install` laeuft sie wieder.'),
  );
  process.exit(ALLE ? 1 : 0);
}

const BESTAND = 'scripts/oberflaeche-rechnet-bestand.json';
const WURZELN = ['app', 'components'];
const ENDUNGEN = new Set(['.ts', '.tsx']);

/* Dateien, die nicht zur Oberflaeche zaehlen. Je Eintrag ein Grund. */
const AUSGENOMMEN = [
  { pfad: 'app/api/', grund: 'Durchreichen zum Server (ADR 0045), dort gilt Regel 1.' },
  {
    pfad: 'app/anbindung/mock.ts',
    grund: 'Der Nachbau des Servers fuer die Oberflaeche ohne Datenbank. Er steht fuer den Server '
      + 'und muss rechnen wie er; was er rechnet, sieht der Vermieter nie.',
  },
];

const KENNUNGEN = [
  { kennung: 'geld', statt: 'den Wert vom Server lesen oder die Funktion des Kerns ueber lib/rechnen.ts rufen' },
  { kennung: 'rundung', statt: 'nicht runden; Betraege kommen als ganze Cent vom Server, gelesen wird mit centAus' },
  { kennung: 'datum', statt: 'Tage und Zeitraeume vom Server oder aus lib/rechnen.ts' },
];

/* Als Zahlen und nicht als Namen: `SyntaxKind[n]` nennt fuer `+=` den
   Bereichsnamen `FirstCompoundAssignment`, nicht `PlusEqualsToken`. */
const RECHENZEICHEN = new Set([
  ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.SlashToken,
  ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.AsteriskEqualsToken,
  ts.SyntaxKind.SlashEqualsToken,
]);
const GELDQUELLEN = new Set(['centAus', 'euroZuCent']);
const RUNDEN = new Set(['round', 'floor', 'ceil', 'trunc']);
/* Umhuellungen, die einen Wert durchreichen: `Number(k.istCent)`,
   `Math.abs(…)`. Ihr Ergebnis ist Geld, wenn ihr erstes Argument Geld ist. */
const DURCHREICHEN = new Set(['Number', 'parseInt', 'parseFloat', 'abs', 'max', 'min', ...RUNDEN]);
/* Listenmethoden, die die Elemente einer Liste behalten. */
const LISTE_BEHAELT = new Set(['filter', 'slice', 'sort', 'toSorted', 'reverse', 'concat']);
const TAG_MS = 86_400_000;

/** Ob ein Name einen Betrag in Cent nennt: `istCent`, `betrag_cent`, `cent`. */
function centName(name) {
  return /Cent(?![a-z])|_cent(?![a-z])|^cent(?![a-z])/.test(name);
}

/**
 * Die Stellen einer Datei. Rein, ohne Dateisystem; `datei` bestimmt nur, ob
 * als TSX gelesen wird.
 */
function stellenIn(quelle, datei) {
  const baum = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true,
    datei.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const K = ts.SyntaxKind;

  const ohneHuelle = (k) => {
    let x = k;
    while (x && (ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x)
      || ts.isTypeAssertionExpression(x) || (ts.isSatisfiesExpression?.(x) ?? false))) x = x.expression;
    return x;
  };
  const aufrufName = (k) => {
    const x = ohneHuelle(k);
    if (!x || !ts.isCallExpression(x)) return null;
    const c = x.expression;
    if (ts.isIdentifier(c)) return c.text;
    if (ts.isPropertyAccessExpression(c)) return c.name.text;
    return null;
  };

  /* Was in dieser Datei einen Geldwert traegt, ohne es im Namen zu sagen:
     Variablen, die mit einem belegt werden (`const kaution =
     centAus(m.kaution)`), und Funktionen, die einen zurueckgeben
     (`grundmieteAmBeginn`, die `….cent` liefert). Nach Namen, nicht nach
     Gueltigkeitsbereich, und bis nichts mehr dazukommt. Das ist grob, aber
     in einer Richtung grob, die die Sperrklinke auffaengt. */
  const geldNamen = new Set();
  const geldFunktionen = new Set();
  const funktionsname = (f) => {
    if ((ts.isFunctionDeclaration(f) || ts.isFunctionExpression(f)) && f.name) return f.name.text;
    if ((ts.isArrowFunction(f) || ts.isFunctionExpression(f)) && f.parent && ts.isVariableDeclaration(f.parent)
      && ts.isIdentifier(f.parent.name)) return f.parent.name.text;
    return null;
  };
  const istFunktion = (k) => ts.isFunctionDeclaration(k) || ts.isFunctionExpression(k) || ts.isArrowFunction(k)
    || ts.isMethodDeclaration(k);
  /** Die Ausdruecke, die eine Funktion zurueckgibt, ohne die verschachtelter Funktionen. */
  const rueckgaben = (f) => {
    if (!f.body) return [];
    if (!ts.isBlock(f.body)) return [f.body];
    const raus = [];
    const geh = (k) => {
      if (istFunktion(k)) return;
      if (ts.isReturnStatement(k) && k.expression) raus.push(k.expression);
      ts.forEachChild(k, geh);
    };
    ts.forEachChild(f.body, geh);
    return raus;
  };

  /* Listen, deren Elemente Geldwerte sind: `ps.map((p) => p.betrag_cent)`,
     danach gefiltert oder sortiert, und Variablen, die damit belegt werden.
     Ohne Typpruefung erkennbar ist nur, was der Syntaxbaum zeigt: eine Liste
     aus der Datenbank, deren Elemente erst spaeter Cent heissen, faellt
     durch. */
  const geldListen = new Set();
  const rueckgabeDesRueckrufs = (f) => (f && istFunktion(f) ? rueckgaben(f) : []);
  const istGeldliste = (k) => {
    const x = ohneHuelle(k);
    if (!x) return false;
    if (ts.isIdentifier(x)) return geldListen.has(x.text);
    if (ts.isArrayLiteralExpression(x)) return x.elements.length > 0 && x.elements.every((e) => istGeld(e));
    if (!ts.isCallExpression(x) || !ts.isPropertyAccessExpression(x.expression)) return false;
    const name = x.expression.name.text;
    if (name === 'map' || name === 'flatMap') return rueckgabeDesRueckrufs(x.arguments[0]).some(istGeld);
    if (LISTE_BEHAELT.has(name)) return istGeldliste(x.expression.expression);
    return false;
  };
  /** `reduce` mit + oder - im Rueckruf, ueber eine Liste aus Geldwerten. */
  const istGeldsumme = (x) => {
    if (!ts.isCallExpression(x) || !ts.isPropertyAccessExpression(x.expression)) return false;
    if (!/^reduce(Right)?$/.test(x.expression.name.text)) return false;
    if (!istGeldliste(x.expression.expression)) return false;
    const f = x.arguments[0];
    if (!f || !istFunktion(f)) return false;
    let plusMinus = false;
    const geh = (y) => {
      if (plusMinus) return;
      if (ts.isBinaryExpression(y) && RECHENZEICHEN.has(y.operatorToken.kind)) { plusMinus = true; return; }
      ts.forEachChild(y, geh);
    };
    geh(f.body);
    return plusMinus;
  };

  /** Ob ein Ausdruck selbst ein Geldwert ist (nicht: einen enthaelt). */
  const istGeld = (k) => {
    const x = ohneHuelle(k);
    if (!x) return false;
    if (ts.isIdentifier(x)) return centName(x.text) || geldNamen.has(x.text);
    if (ts.isPropertyAccessExpression(x)) return centName(x.name.text);
    if (ts.isElementAccessExpression(x)) {
      const a = x.argumentExpression;
      return Boolean(a) && ts.isStringLiteralLike(a) && centName(a.text);
    }
    // centAus(…), euroZuCent(…), und jede Funktion, deren Name Cent sagt
    // (`positionBetragCent(p)`).
    if (ts.isCallExpression(x)) {
      const name = aufrufName(x) ?? '';
      if (GELDQUELLEN.has(name) || centName(name) || geldFunktionen.has(name)) return true;
      // Number(k.istCent), Math.abs(k.istCent): das Argument zaehlt.
      if (DURCHREICHEN.has(name) && x.arguments.length > 0) return x.arguments.some(istGeld);
      // liste.reduce((a, b) => a + b, 0) ueber eine Liste aus Geldwerten.
      if (istGeldsumme(x)) return true;
      return false;
    }
    if (ts.isBinaryExpression(x) && RECHENZEICHEN.has(x.operatorToken.kind)) {
      return istGeld(x.left) || istGeld(x.right);
    }
    if (ts.isBinaryExpression(x)
      && (x.operatorToken.kind === K.QuestionQuestionToken || x.operatorToken.kind === K.BarBarToken)) {
      return istGeld(x.left) || istGeld(x.right);
    }
    if (ts.isConditionalExpression(x)) return istGeld(x.whenTrue) || istGeld(x.whenFalse);
    return false;
  };
  for (let runde = 0; runde < 6; runde++) {
    const vorher = geldNamen.size + geldFunktionen.size + geldListen.size;
    const sammle = (k) => {
      if (ts.isVariableDeclaration(k) && ts.isIdentifier(k.name) && k.initializer
        && !istFunktion(k.initializer) && istGeld(k.initializer)) geldNamen.add(k.name.text);
      if (ts.isVariableDeclaration(k) && ts.isIdentifier(k.name) && k.initializer
        && !istFunktion(k.initializer) && istGeldliste(k.initializer)) geldListen.add(k.name.text);
      if (istFunktion(k)) {
        const name = funktionsname(k);
        if (name && rueckgaben(k).some(istGeld)) geldFunktionen.add(name);
      }
      ts.forEachChild(k, sammle);
    };
    sammle(baum);
    if (geldNamen.size + geldFunktionen.size + geldListen.size === vorher) break;
  }

  /** Der Name der Funktion, in der ein Knoten steht, oder null. */
  const umgebendeFunktion = (k) => {
    for (let x = k.parent; x; x = x.parent) if (istFunktion(x)) return funktionsname(x);
    return null;
  };
  /** Ob ein Knoten in einer Funktion steht, die Cent liefert (`centAus`, `…Cent`). */
  const inGeldfunktion = (k) => {
    const name = umgebendeFunktion(k);
    return name !== null && (GELDQUELLEN.has(name) || centName(name));
  };

  /** Ob irgendwo im Ausdruck ein Geldwert steht. */
  const enthaeltGeld = (k) => {
    let ja = false;
    const geh = (x) => {
      if (ja) return;
      if (istGeld(x)) { ja = true; return; }
      ts.forEachChild(x, geh);
    };
    geh(k);
    return ja;
  };
  /* Text: eine Zeichenkette, oder eine Kette mit `+`, die mit einer beginnt
     oder eine enthaelt (`"Summe " + a + b` setzt Text zusammen). */
  const istText = (k) => {
    const x = ohneHuelle(k);
    if (!x) return false;
    if (ts.isStringLiteralLike(x) || ts.isTemplateExpression(x)) return true;
    return ts.isBinaryExpression(x) && x.operatorToken.kind === K.PlusToken && (istText(x.left) || istText(x.right));
  };
  const istTagMs = (k) => {
    const x = ohneHuelle(k);
    if (!x) return false;
    if (ts.isNumericLiteral(x)) return Number(x.text.replace(/_/g, '')) === TAG_MS;
    // 24 * 60 * 60 * 1000 und Umstellungen davon.
    if (ts.isBinaryExpression(x) && x.operatorToken.kind === K.AsteriskToken) {
      const faktoren = [];
      const sammleF = (y) => {
        const z = ohneHuelle(y);
        if (ts.isBinaryExpression(z) && z.operatorToken.kind === K.AsteriskToken) { sammleF(z.left); sammleF(z.right); }
        else if (ts.isNumericLiteral(z)) faktoren.push(Number(z.text.replace(/_/g, '')));
        else faktoren.push(NaN);
      };
      sammleF(x);
      return faktoren.every(Number.isFinite) && faktoren.reduce((a, b) => a * b, 1) === TAG_MS;
    }
    return false;
  };
  const hatPlusMinus = (k) => {
    const x = ohneHuelle(k);
    return Boolean(x) && ts.isBinaryExpression(x)
      && (x.operatorToken.kind === K.PlusToken || x.operatorToken.kind === K.MinusToken);
  };

  const raus = [];
  const merk = (kennung, knoten) => {
    const { line } = baum.getLineAndCharacterOfPosition(knoten.getStart(baum));
    raus.push({ kennung, zeile: line + 1, text: knoten.getText(baum).replace(/\s+/g, ' ').slice(0, 100) });
  };

  const geh = (k) => {
    // Darstellung: style={…} und className={…} nicht betreten.
    if (ts.isJsxAttribute(k) && ts.isIdentifier(k.name) && (k.name.text === 'style' || k.name.text === 'className')) return;
    if (ts.isPropertyAssignment(k) && ts.isIdentifier(k.name) && k.name.text === 'style') return;

    if (ts.isBinaryExpression(k) && RECHENZEICHEN.has(k.operatorToken.kind)) {
      const plus = k.operatorToken.kind === K.PlusToken || k.operatorToken.kind === K.PlusEqualsToken;
      const text = plus && (istText(k.left) || istText(k.right));
      if (!text && (istTagMs(k.left) || istTagMs(k.right))) {
        merk('datum', k);
      } else if (!text && (istGeld(k.left) || istGeld(k.right))) {
        // Eine Kette `a + b + c` oder `(a / b) * 100` einmal, nicht je Glied:
        // nicht melden, was in einer Rechnung steht, die selbst gemeldet wird.
        let oben = k.parent;
        while (oben && ts.isParenthesizedExpression(oben)) oben = oben.parent;
        const obenPlus = oben && ts.isBinaryExpression(oben)
          && (oben.operatorToken.kind === K.PlusToken || oben.operatorToken.kind === K.PlusEqualsToken);
        const teilEinerKette = oben && ts.isBinaryExpression(oben) && RECHENZEICHEN.has(oben.operatorToken.kind)
          && !(obenPlus && (istText(oben.left) || istText(oben.right)));
        if (!teilEinerKette) merk('geld', k);
      }
    }

    if (ts.isCallExpression(k)) {
      const c = k.expression;
      // liste.map((p) => p.betrag_cent).reduce((a, b) => a + b, 0): die
      // Summe steht im Rueckruf ohne Cent im Namen, gerechnet wird trotzdem.
      if (istGeldsumme(k)) merk('geld', k);
      // Math.round(…) und Verwandte an einem Geldwert.
      // Dazu jede Rundung in einer Funktion, die Cent liefert: so sah der
      // eigene Euro-Leser im Pruefbildschirm aus (`Math.round(n * 100)` in
      // `centAus`, #1178 Punkt 6).
      if (ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.expression) && c.expression.text === 'Math'
        && RUNDEN.has(c.name.text) && (k.arguments.some(enthaeltGeld) || inGeldfunktion(k))) {
        merk('rundung', k);
      }
      // (…).toFixed(n) an einem Geldwert.
      if (ts.isPropertyAccessExpression(c) && c.name.text === 'toFixed'
        && (enthaeltGeld(c.expression) || inGeldfunktion(k))) {
        merk('rundung', k);
      }
      // setDate(x.getDate() + 1), setUTCDate(…)
      if (ts.isPropertyAccessExpression(c) && /^set(UTC)?Date$/.test(c.name.text) && k.arguments.some(hatPlusMinus)) {
        merk('datum', k);
      }
      // Date.UTC(j, m - 1, t + 1): ein Tag als Rechnung.
      if (ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.expression) && c.expression.text === 'Date'
        && c.name.text === 'UTC' && k.arguments.length >= 3 && hatPlusMinus(k.arguments[2])) {
        merk('datum', k);
      }
    }
    // new Date(j, m, t + 1)
    if (ts.isNewExpression(k) && ts.isIdentifier(k.expression) && k.expression.text === 'Date'
      && (k.arguments?.length ?? 0) >= 3 && hatPlusMinus(k.arguments[2])) {
      merk('datum', k);
    }
    // x.getDate() + n
    if (ts.isBinaryExpression(k) && (k.operatorToken.kind === K.PlusToken || k.operatorToken.kind === K.MinusToken)
      && [k.left, k.right].some((s) => /^get(UTC)?Date$/.test(aufrufName(s) ?? ''))
      && !(k.parent && ts.isCallExpression(k.parent) && /^set(UTC)?Date$/.test(aufrufName(k.parent) ?? ''))) {
      merk('datum', k);
    }

    ts.forEachChild(k, geh);
  };
  geh(baum);
  return raus;
}

function imGeltungsbereich(d) {
  return ENDUNGEN.has(extname(d)) && !d.endsWith('.d.ts')
    && !d.includes('/__tests__/') && !/\.test\.tsx?$/.test(d)
    && WURZELN.some((w) => d.startsWith(`${w}/`))
    && !AUSGENOMMEN.some((a) => d.startsWith(a.pfad));
}

/** Neuer Pfad -> alter Pfad, fuer vorgemerkte Umbenennungen. Nur ohne --alle. */
const UMBENANNT = new Map();

function dateien() {
  if (!ALLE) {
    /* Mit R: eine verschobene Datei wird unter ihrem neuen Pfad geprueft. Der
       Bestand ist nach Pfad gefuehrt; ihr alter Eintrag gilt deshalb fuer den
       neuen, und unten wird er uebertragen. */
    const roh = execFileSync('git', ['diff', '--cached', '--name-status', '-M', '--diff-filter=ACMR'], { encoding: 'utf8' });
    const raus = [];
    for (const zeile of roh.split('\n')) {
      if (!zeile) continue;
      const teile = zeile.split('\t');
      const neu = teile[teile.length - 1];
      if (teile[0].startsWith('R') && teile.length >= 3) UMBENANNT.set(neu, teile[1]);
      if (imGeltungsbereich(neu)) raus.push(neu);
    }
    return raus;
  }
  const raus = [];
  const geh = (ordner) => {
    for (const name of readdirSync(ordner)) {
      const pfad = join(ordner, name);
      if (statSync(pfad).isDirectory()) {
        if (name !== 'node_modules') geh(pfad);
      } else if (imGeltungsbereich(pfad)) raus.push(pfad);
    }
  };
  for (const w of WURZELN) if (existsSync(w)) geh(w);
  return raus.sort();
}

// --- Ein gedachter Inhalt (Tests) --------------------------------------------

if (TEXT !== null) {
  const quelle = readFileSync(0, 'utf8');
  const gefunden = imGeltungsbereich(TEXT) ? stellenIn(quelle, TEXT) : [];
  for (const s of gefunden) console.log(`${s.zeile}\t${s.kennung}\t${s.text}`);
  process.exit(gefunden.length > 0 ? 1 : 0);
}

// --- Der Baum oder die vorgemerkten Dateien ----------------------------------

/** Datei -> Art -> Stellen. */
const gezaehlt = new Map();
const gelesen = dateien();
for (const datei of gelesen) {
  let quelle;
  try { quelle = readFileSync(datei, 'utf8'); } catch { continue; }
  for (const s of stellenIn(quelle, datei)) {
    if (!gezaehlt.has(datei)) gezaehlt.set(datei, new Map());
    const je = gezaehlt.get(datei);
    if (!je.has(s.kennung)) je.set(s.kennung, []);
    je.get(s.kennung).push(s);
  }
}

const bestand = existsSync(BESTAND) ? JSON.parse(readFileSync(BESTAND, 'utf8')) : null;
const statt = new Map(KENNUNGEN.map((k) => [k.kennung, k.statt]));

/* Umbenennungen: der Eintrag des alten Pfads gilt fuer den neuen. Steht der
   neue noch nicht im Bestand, wird der Eintrag dort uebertragen und
   vorgemerkt, damit die CI (`--alle`) dasselbe sieht. Hat die Datei des
   Bestands eigene, nicht vorgemerkte Aenderungen, wird nichts angefasst; dann
   sagt die Pruefung, was zu tun ist. */
const uebertragen = [];
if (bestand && UMBENANNT.size > 0) {
  for (const [neu, alt] of UMBENANNT) {
    if (bestand[alt] !== undefined && bestand[neu] === undefined) uebertragen.push([alt, neu]);
  }
}
if (uebertragen.length > 0) {
  let sauber = true;
  try {
    execFileSync('git', ['diff', '--quiet', '--', BESTAND]);
  } catch {
    sauber = false;
  }
  for (const [alt, neu] of uebertragen) {
    bestand[neu] = bestand[alt];
    delete bestand[alt];
  }
  if (sauber) {
    const sortiert = Object.fromEntries(Object.entries(bestand).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(BESTAND, `${JSON.stringify(sortiert, null, 2)}\n`);
    execFileSync('git', ['add', '--', BESTAND]);
    for (const [alt, neu] of uebertragen) console.log(`Oberflaeche rechnet: Bestand von ${alt} auf ${neu} uebertragen und vorgemerkt.`);
  } else {
    for (const [alt, neu] of uebertragen) {
      console.log(`Oberflaeche rechnet: ${alt} heisst jetzt ${neu}. Der Bestand gilt im Hook weiter, `
        + `aber ${BESTAND} hat eigene, nicht vorgemerkte Aenderungen und wurde nicht angefasst.`);
    }
    console.log(`Nachziehen mit: node scripts/pruefe-oberflaeche-rechnet.mjs --alle --bestand, dann ${BESTAND} vormerken. `
      + 'Sonst ist die CI rot.');
  }
}
const mehr = [];
let weniger = 0;
for (const datei of gelesen) {
  const je = gezaehlt.get(datei) ?? new Map();
  for (const { kennung } of KENNUNGEN) {
    const ist = je.get(kennung)?.length ?? 0;
    const erlaubt = bestand?.[datei]?.[kennung] ?? 0;
    if (ist > erlaubt) mehr.push({ datei, kennung, ist, erlaubt, stellen: je.get(kennung) });
    if (ist < erlaubt) weniger += erlaubt - ist;
  }
}

if (process.argv.includes('--bestand')) {
  if (!ALLE) {
    console.error('Oberflaeche rechnet: --bestand nur zusammen mit --alle, sonst fehlen die anderen Dateien.');
    process.exit(1);
  }
  const summen = (b) => {
    const t = {};
    for (const zeile of Object.values(b)) for (const [k, n] of Object.entries(zeile)) t[k] = (t[k] ?? 0) + n;
    return t;
  };
  const neu = {};
  for (const datei of [...gezaehlt.keys()].sort()) {
    const zeile = {};
    for (const { kennung } of KENNUNGEN) {
      const n = gezaehlt.get(datei).get(kennung)?.length ?? 0;
      if (n > 0) zeile[kennung] = n;
    }
    if (Object.keys(zeile).length > 0) neu[datei] = zeile;
  }
  if (bestand) {
    const vorher = summen(bestand);
    const nachher = summen(neu);
    const gestiegen = KENNUNGEN.filter((k) => (nachher[k.kennung] ?? 0) > (vorher[k.kennung] ?? 0));
    if (gestiegen.length > 0) {
      console.error('Oberflaeche rechnet: der Bestand wird nur kleiner. Insgesamt mehr Stellen als vorher:');
      for (const k of gestiegen) console.error(`  ${k.kennung}: ${nachher[k.kennung]} statt hoechstens ${vorher[k.kennung] ?? 0}`);
      for (const m of mehr) console.error(`    ${m.datei}: ${m.kennung} ${m.ist} statt ${m.erlaubt}`);
      process.exit(1);
    }
  }
  writeFileSync(BESTAND, `${JSON.stringify(neu, null, 2)}\n`);
  const summe = Object.values(neu).reduce((a, z) => a + Object.values(z).reduce((b, n) => b + n, 0), 0);
  console.log(`Oberflaeche rechnet: Bestand geschrieben, ${summe} Stellen in ${Object.keys(neu).length} Dateien (${BESTAND}).`);
  process.exit(0);
}

if (mehr.length > 0) {
  console.error('\nDie Oberflaeche rechnet nie (AGENTS.md, #1178): neue Stellen gegen den Bestand.\n');
  for (const m of mehr) {
    console.error(`  ${m.datei}  ${m.kennung}: ${m.ist} statt hoechstens ${m.erlaubt} -> ${statt.get(m.kennung)}`);
    for (const s of m.stellen) console.error(`    ${s.zeile}: ${s.text}`);
  }
  console.error('\nWelche Stelle neu ist, sagt die Pruefung nicht, nur dass eine dazugekommen ist.');
  console.error(`Umbenannt oder verschoben? Dann nimmt \`node scripts/pruefe-oberflaeche-rechnet.mjs --alle --bestand\` die Stellen in ${BESTAND} mit.\n`);
  process.exit(1);
}
if (weniger > 0 && ALLE) {
  console.log(`Oberflaeche rechnet: ${weniger} Stelle(n) weniger als im Bestand. Nachziehen mit: node scripts/pruefe-oberflaeche-rechnet.mjs --alle --bestand`);
}
console.log(`Oberflaeche rechnet: nichts dazugekommen (${gelesen.length} Datei(en) gelesen).`);
