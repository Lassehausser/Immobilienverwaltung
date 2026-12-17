#!/usr/bin/env node
// Erzeugt lib/kostenart-suchwoerter.json aus der Wortliste der Zuordnung.
//
//   node scripts/suchwoerter.mjs          Auszug schreiben
//   node scripts/suchwoerter.mjs --pruefe Nur pruefen, Exit 1 bei Abweichung
//
// Warum ein Auszug: das Suchfeld der Oberflaeche braucht je Kostenart nur die
// Woerter. Die ganze Wortliste (lib/beleg/zuordnung-worte.json) traegt dazu
// die Schluessel, die Grundwoerter und die `gesehen`-Listen mit Aufnahmenamen,
// rund 26 KB statt 4 KB, auf jeder Seite, die lib/katalog.ts zieht. Und
// lib/beleg/ soll die Oberflaeche nach ADR 0045 nicht laden, auch nicht auf
// einem Umweg ueber lib/katalog.ts (Punkt 6 der Durchsicht zu #452).
//
// Die Wortliste bleibt die Quelle. Dass der Auszug ihr folgt, prueft
// components/__tests__/kostenartwahl.test.ts.

import { readFile, writeFile } from 'node:fs/promises';

const QUELLE = 'lib/beleg/zuordnung-worte.json';
const ZIEL = 'lib/kostenart-suchwoerter.json';
const NUR_PRUEFEN = process.argv.includes('--pruefe');

const liste = JSON.parse(await readFile(QUELLE, 'utf8'));
if (!liste.kostenart || typeof liste.kostenart !== 'object') {
  console.error(`${QUELLE} hat keinen Abschnitt "kostenart" mehr. Der Auszug waere leer.`);
  process.exit(1);
}

const auszug = Object.fromEntries(
  Object.entries(liste.kostenart).map(([code, eintrag]) => {
    if (!Array.isArray(eintrag?.worte)) {
      console.error(`${QUELLE}: "${code}" hat keine Liste "worte".`);
      process.exit(1);
    }
    return [code, eintrag.worte];
  }),
);
const text = JSON.stringify(auszug, null, 2) + '\n';

if (NUR_PRUEFEN) {
  const bisher = await readFile(ZIEL, 'utf8').catch(() => '');
  if (bisher !== text) {
    console.error(`${ZIEL} folgt der Wortliste nicht mehr. Neu erzeugen: node scripts/suchwoerter.mjs`);
    process.exit(1);
  }
  console.log(`${ZIEL}: ${Object.keys(auszug).length} Kostenarten, aktuell.`);
} else {
  await writeFile(ZIEL, text);
  console.log(`${ZIEL}: ${Object.keys(auszug).length} Kostenarten geschrieben.`);
}
