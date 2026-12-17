#!/usr/bin/env node
// Haelt lib/beleg/ gegen die offiziellen Musterdateien der Standards.
//
// Warum es das gibt: die erste Fassung des E-Rechnungs-Lesers war gegen selbst
// gebaute Beispiele geprueft und sah gut aus. Gegen die echten Musterdateien
// fielen am 2026-09-01 auf Anhieb vier Fehler auf, darunter zwei in einem
// Geldpfad. Ein selbst gebautes Beispiel enthaelt genau die Faelle, an die der
// Verfasser gedacht hat, und keinen einzigen anderen.
//
// Geprueft wird nicht, ob eine Rechnung dem Standard entspricht. Geprueft wird,
// ob unser Leser sie liest und ob die Gegenrechnung aufgeht.
//
// Die Dateien liegen unter testdaten/musterrechnungen/ und sind nicht
// eingecheckt: 65 MB fremder Dateien gehoeren nicht in dieses Repository, und
// .gitignore schliesst /testdaten/ ohnehin aus. Wie sie dorthin kommen, sagt
// das Skript, wenn sie fehlen.
//
// Aufruf:  node scripts/pruefe-musterrechnungen.mjs
//          node scripts/pruefe-musterrechnungen.mjs --alles   (jede Abweichung einzeln)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { sortiere } from '../lib/beleg/sortierung.ts';
import { lieseERechnung } from '../lib/beleg/erechnung.ts';
import { pruefe } from '../lib/beleg/pruefung.ts';

const ORDNER = 'testdaten/musterrechnungen';

// Erwartungswerte. Sie stehen hier und nicht im Kopf des Lesers: weicht ein
// Lauf davon ab, ist das ein Befund und keine Schwankung. Dieselbe Haltung wie
// bei den Golden Tests (AGENTS.md Regel 5).
//
// Stand 2026-09-01, erhoben auf dem Bestand von corpus-master und
// xrechnung-testsuite-master von diesem Tag.
const ERWARTET = {
  gelesen: 258,
  gesamt: 258,
  summeGeprueft: 247,
  // 242 von 247. Die fuenf Abweichungen sind benannt und verstanden, siehe
  // docs/fachwissen/belege-messstrecke.md.
  summeStimmt: 242,
};

if (!existsSync(ORDNER)) {
  console.error(`${ORDNER} fehlt.\n`);
  console.error('Die Musterdateien sind nicht eingecheckt. So kommen sie dorthin:\n');
  console.error('  mkdir -p /tmp/muster && cd /tmp/muster');
  console.error('  curl -sSL -o kosit.tar.gz https://codeload.github.com/itplr-kosit/xrechnung-testsuite/tar.gz/refs/heads/master');
  console.error('  curl -sSL -o corpus.tar.gz https://codeload.github.com/ZUGFeRD/corpus/tar.gz/refs/heads/master');
  console.error('  tar -xzf kosit.tar.gz && tar -xzf corpus.tar.gz && cd -');
  console.error(`  mkdir -p ${ORDNER}`);
  console.error(`  cp -R /tmp/muster/corpus-master/XML-Rechnung ${ORDNER}/corpus-XML-Rechnung`);
  console.error(`  cp -R /tmp/muster/corpus-master/ZUGFeRDv2/correct ${ORDNER}/corpus-ZUGFeRDv2`);
  console.error(`  cp -R /tmp/muster/xrechnung-testsuite-master/src/test ${ORDNER}/kosit`);
  process.exit(1);
}

function alleDateien(ordner, treffer = []) {
  for (const eintrag of readdirSync(ordner)) {
    const pfad = join(ordner, eintrag);
    if (statSync(pfad).isDirectory()) alleDateien(pfad, treffer);
    else if (['.xml', '.pdf'].includes(extname(pfad).toLowerCase())) treffer.push(pfad);
  }
  return treffer;
}

const alles = process.argv.includes('--alles');
const dateien = alleDateien(ORDNER).sort();
const abweichungen = [];
let gelesen = 0;
let mitZeilen = 0;
let summeGeprueft = 0;
let summeStimmt = 0;

for (const datei of dateien) {
  const kurz = basename(datei);
  const sortierung = sortiere(readFileSync(datei), kurz);
  if (sortierung.weg !== 'e-rechnung') {
    abweichungen.push([kurz, `nicht als E-Rechnung sortiert, sondern als ${sortierung.weg}`]);
    continue;
  }
  const erechnung = lieseERechnung(sortierung.xml);
  if (erechnung === null) {
    abweichungen.push([kurz, 'lieseERechnung gibt null']);
    continue;
  }
  gelesen += 1;
  if (erechnung.zeilenImXml) mitZeilen += 1;

  const geprueft = pruefe(erechnung.beleg);
  if (geprueft.bruttobetragCent !== null && (erechnung.beleg.positionen ?? []).length > 0) {
    summeGeprueft += 1;
    const daneben = geprueft.befunde.find((b) => b.feld === 'positionen.summe');
    if (daneben) abweichungen.push([kurz, daneben.text]);
    else summeStimmt += 1;
  }
}

console.log(`Musterdateien: ${gelesen}/${dateien.length} gelesen, ${mitZeilen} davon mit Zeilen im XML.`);
console.log(`Summenprobe:   ${summeStimmt}/${summeGeprueft} gehen auf.`);

if (abweichungen.length) {
  console.log(`\nAbweichungen (${abweichungen.length}):`);
  for (const [datei, grund] of alles ? abweichungen : abweichungen.slice(0, 8)) {
    console.log(`  ${datei}\n     ${grund}`);
  }
  if (!alles && abweichungen.length > 8) {
    console.log(`  ... und ${abweichungen.length - 8} weitere, mit --alles vollstaendig`);
  }
}

// Der eigentliche Pruefpunkt. Ein Lauf, der weniger liest als der letzte, ist
// eine Verschlechterung und faellt hier auf.
const schlechter = [];
if (gelesen < ERWARTET.gelesen) schlechter.push(`gelesen ${gelesen} statt ${ERWARTET.gelesen}`);
if (summeStimmt < ERWARTET.summeStimmt) {
  schlechter.push(`Summenprobe ${summeStimmt} statt ${ERWARTET.summeStimmt}`);
}

if (schlechter.length) {
  console.error(`\nSchlechter als der festgehaltene Stand: ${schlechter.join(', ')}.`);
  console.error('Das ist ein Rueckschritt und keine Schwankung. Siehe AGENTS.md Regel 5.');
  process.exit(1);
}

if (gelesen > ERWARTET.gelesen || summeStimmt > ERWARTET.summeStimmt) {
  console.log('\nBesser als der festgehaltene Stand. ERWARTET in diesem Skript nachziehen,');
  console.log('zusammen mit dem Eintrag in docs/fachwissen/belege-messstrecke.md.');
}

console.log('\nUnveraendert gegenueber dem Stand vom 2026-09-01.');
