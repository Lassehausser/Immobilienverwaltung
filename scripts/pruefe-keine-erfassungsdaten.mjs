#!/usr/bin/env node
// Blockiert Commits, die eine Sicherungsdatei der Erfassung enthalten.
//
// Anlass: der Browser legt heruntergeladene Sicherungen je nach Einstellung im
// Projektordner ab. Ein "git add -A" nimmt sie dann mit. Beim ersten Mal waren
// es Testdaten, beim zweiten Mal waeren es echte Objekt- und Belegdaten.
//
// ADR 0018: keine Namen, Anschriften, Kontodaten oder Angaben, die auf ein
// bestimmtes Objekt zeigen, im Repository. Unabhaengig davon, ob es privat
// oder oeffentlich steht.
//
// Erkannt wird die Form, nicht der Name. Eine umbenannte Datei faellt genauso
// auf, und eine Datei, die zufaellig so heisst, aber anders aufgebaut ist,
// nicht.

import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

// Bewusst der gesamte verfolgte Bestand, nicht nur die vorgemerkten
// Aenderungen. Eine Sicherungsdatei, die bereits eingecheckt ist und sich
// nicht aendert, taucht in einem Diff nie auf: genau der Fall, der diese
// Pruefung ausgeloest hat.
const dateien = execSync('git ls-files "*.json"')
  .toString()
  .split('\n')
  .filter(Boolean);

const gefunden = [];

for (const pfad of dateien) {
  if (!existsSync(pfad)) continue;
  // Erzeugte oder gepflegte Dateien des Projekts sind ausgenommen.
  if (/^(package(-lock)?\.json|tsconfig[^/]*\.json|\.claude\/)/.test(pfad)) continue;

  let inhalt;
  try {
    inhalt = JSON.parse(readFileSync(pfad, 'utf8'));
  } catch {
    continue; // Kein gueltiges JSON, nicht unsere Form.
  }
  if (
    inhalt && typeof inhalt === 'object' &&
    Array.isArray(inhalt.objekte) &&
    Array.isArray(inhalt.einheiten) &&
    Array.isArray(inhalt.belege)
  ) {
    gefunden.push(pfad);
  }
}

if (gefunden.length) {
  console.error('\nCommit blockiert: Sicherungsdatei der Erfassung gefunden.\n');
  for (const p of gefunden) console.error('  ' + p);
  console.error(
    '\nSolche Dateien enthalten Objekt-, Einheiten- und Belegdaten und gehoeren\n' +
      'nie ins Repository (ADR 0018), auch nicht in ein privates.\n\n' +
      'Lege die Datei ausserhalb des Projektordners ab und nimm sie aus der\n' +
      'Verfolgung heraus:\n' +
      '  git rm --cached <datei>\n',
  );
  process.exit(1);
}
