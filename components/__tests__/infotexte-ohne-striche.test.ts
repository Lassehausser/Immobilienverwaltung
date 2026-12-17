import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import ts from 'typescript';
import * as feldtexte from '@/app/texte/feldtexte';

/* ===========================================================================
   Infotexte ohne Gedankenstriche.

   Rueckmeldung des Projektinhabers vom 2026-09-24: "Keine Gedankenstriche
   oder Bindestriche sind erlaubt in Infotexten." Ein Infotext ist, was hinter
   einem Info-Knopf aufgeht. Geprueft wird hier der Gedankenstrich als
   Satzzeichen: "—", "–" und " - " mit Leerzeichen. Den Bindestrich im Wort
   ("E-Mail") prueft dieser Test nicht; einige feste Begriffe brauchen ihn.

   **Was erfasst wird:**
   - jedes Attribut `info=` an einem beliebigen JSX-Element in `app/` und
     `components/` (ohne `app/api/` und Tests),
   - `text=` an `Infoknopf` und an `Hilfe` (die alte Erfassungsmaske in
     `app/erfassung.tsx`), dazu `hilfe=` an deren `Feld`. Das `hilfe=` der
     uebrigen Felder steht offen unter dem Feld und zaehlt nicht,
   - darin jede Zeichenkette: Literal, Template (nur die festen Teile),
     beide Zweige einer Bedingung, `??`/`||`, und Namen, die auf eine
     Konstante zeigen, auch ueber einen Import und ueber `OBJEKT.feld`,
   - und unabhaengig davon jeder Zeichenketten-Export aus
     `app/texte/feldtexte.ts`.

   **Was nicht erfasst wird:** Text, der erst zur Laufzeit entsteht. Das sind
   vor allem Texte vom Server (`schluessel_warum`, `rechtsgrundlage`), dazu
   Parameter, die ein Baustein nur weiterreicht (`info={info}`), und
   Funktionsaufrufe. Deren Wortlaut steht nicht im Quelltext der Oberflaeche.
   =========================================================================== */

const WURZEL = join(__dirname, '..', '..');
const VERBOTEN = /[—–]| - /;

function dateien(ordner: string): string[] {
  const aus: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    const rel = relative(WURZEL, pfad);
    if (name === 'node_modules' || name === '__tests__' || rel === join('app', 'api')) continue;
    if (statSync(pfad).isDirectory()) aus.push(...dateien(pfad));
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) aus.push(pfad);
  }
  return aus;
}

const quellen = new Map<string, ts.SourceFile>();
function quelle(pfad: string): ts.SourceFile {
  let q = quellen.get(pfad);
  if (!q) {
    q = ts.createSourceFile(pfad, readFileSync(pfad, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    quellen.set(pfad, q);
  }
  return q;
}

/** Wohin ein Import zeigt, oder null fuer ein Paket. */
function modulpfad(von: string, spez: string): string | null {
  let basis: string;
  if (spez.startsWith('@/')) basis = join(WURZEL, spez.slice(2));
  else if (spez.startsWith('.')) basis = join(dirname(von), spez);
  else return null;
  for (const kandidat of [basis + '.ts', basis + '.tsx', join(basis, 'index.ts'), join(basis, 'index.tsx')]) {
    if (existsSync(kandidat)) return kandidat;
  }
  return null;
}

/** Der Anfangswert einer Konstante dieses Namens, auch ueber einen Import. */
function konstante(pfad: string, name: string, tiefe = 0): { pfad: string; wert: ts.Expression } | null {
  if (tiefe > 5) return null;
  const q = quelle(pfad);
  let fund: { pfad: string; wert: ts.Expression } | null = null;
  for (const aussage of q.statements) {
    if (ts.isVariableStatement(aussage)) {
      for (const d of aussage.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.name.text === name && d.initializer) fund = { pfad, wert: d.initializer };
      }
    }
    if (ts.isImportDeclaration(aussage) && ts.isStringLiteral(aussage.moduleSpecifier)) {
      const benannt = aussage.importClause?.namedBindings;
      if (benannt && ts.isNamedImports(benannt)) {
        for (const el of benannt.elements) {
          if (el.name.text !== name) continue;
          const ziel = modulpfad(pfad, aussage.moduleSpecifier.text);
          if (ziel) fund = konstante(ziel, (el.propertyName ?? el.name).text, tiefe + 1);
        }
      }
    }
  }
  return fund;
}

/** Alle festen Zeichenketten, die ein Ausdruck ergeben kann. */
function texte(pfad: string, a: ts.Expression, tiefe = 0): string[] {
  if (tiefe > 10) return [];
  if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) return [a.text];
  if (ts.isTemplateExpression(a)) {
    return [a.head.text + a.templateSpans.map((s) => ' ' + s.literal.text).join(''), ...a.templateSpans.flatMap((s) => texte(pfad, s.expression, tiefe + 1))];
  }
  if (ts.isParenthesizedExpression(a) || ts.isAsExpression(a) || ts.isNonNullExpression(a)) return texte(pfad, a.expression, tiefe + 1);
  if (ts.isConditionalExpression(a)) return [...texte(pfad, a.whenTrue, tiefe + 1), ...texte(pfad, a.whenFalse, tiefe + 1)];
  if (ts.isBinaryExpression(a)) {
    const op = a.operatorToken.kind;
    if (op === ts.SyntaxKind.PlusToken) {
      const l = texte(pfad, a.left, tiefe + 1);
      const r = texte(pfad, a.right, tiefe + 1);
      // Aneinandergehaengte Literale als ein Satz, damit ein " - " ueber die
      // Nahtstelle hinweg auffaellt.
      return l.length === 1 && r.length === 1 ? [l[0] + r[0]] : [...l, ...r];
    }
    if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.AmpersandAmpersandToken) {
      return [...texte(pfad, a.left, tiefe + 1), ...texte(pfad, a.right, tiefe + 1)];
    }
  }
  if (ts.isIdentifier(a)) {
    const k = konstante(pfad, a.text);
    return k ? texte(k.pfad, k.wert, tiefe + 1) : [];
  }
  if (ts.isPropertyAccessExpression(a) && ts.isIdentifier(a.expression)) {
    const k = konstante(pfad, a.expression.text);
    if (k) {
      let obj = k.wert;
      while (ts.isAsExpression(obj) || ts.isSatisfiesExpression(obj) || ts.isParenthesizedExpression(obj)) obj = obj.expression;
      if (ts.isObjectLiteralExpression(obj)) {
        for (const e of obj.properties) {
          if (ts.isPropertyAssignment(e) && e.name.getText() === a.name.text) return texte(k.pfad, e.initializer, tiefe + 1);
        }
      }
    }
  }
  return [];
}

type Fund = { ort: string; text: string };

function sammle(): Fund[] {
  const aus: Fund[] = [];
  for (const pfad of [...dateien(join(WURZEL, 'app')), ...dateien(join(WURZEL, 'components'))]) {
    const q = quelle(pfad);
    const besuche = (k: ts.Node) => {
      if (ts.isJsxAttribute(k) && k.initializer) {
        const name = k.name.getText();
        const element = (k.parent.parent as ts.JsxOpeningLikeElement).tagName.getText();
        // `hilfe=` ist nur in der alten Erfassungsmaske ein Infotext (dort geht
        // es in den Knopf "?"). Am `Feld` aus components/feld.tsx steht es
        // offen unter dem Feld und ist kein Infotext.
        const alteMaske = relative(WURZEL, pfad) === join('app', 'erfassung.tsx');
        const gemeint = name === 'info'
          || (name === 'hilfe' && alteMaske)
          || (name === 'text' && (element === 'Infoknopf' || element === 'Hilfe'));
        if (gemeint) {
          const ausdruck = ts.isJsxExpression(k.initializer) ? k.initializer.expression : k.initializer;
          if (ausdruck && !ts.isJsxElement(ausdruck) && !ts.isJsxSelfClosingElement(ausdruck) && !ts.isJsxFragment(ausdruck)) {
            const zeile = q.getLineAndCharacterOfPosition(k.getStart()).line + 1;
            for (const text of texte(pfad, ausdruck as ts.Expression)) aus.push({ ort: `${relative(WURZEL, pfad)}:${zeile}`, text });
          }
        }
      }
      ts.forEachChild(k, besuche);
    };
    besuche(q);
  }
  for (const [name, wert] of Object.entries(feldtexte)) {
    if (typeof wert === 'string') aus.push({ ort: `app/texte/feldtexte.ts ${name}`, text: wert });
  }
  return aus;
}

describe('Infotexte', () => {
  const funde = sammle();

  it('werden ueberhaupt gefunden', () => {
    // Faellt die Sammlung still aus, waere der Test sonst grundlos gruen.
    expect(funde.length).toBeGreaterThan(100);
  });

  it('enthalten keinen Gedankenstrich', () => {
    const verstoesse = funde.filter((f) => VERBOTEN.test(f.text)).map((f) => `${f.ort}: ${f.text}`);
    expect(verstoesse).toEqual([]);
  });
});
