#!/usr/bin/env node
// Schickt eine Datei oder einen ganzen Ordner an die Belegroute.
//
// Der Kommandozeilenweg benutzt **dieselbe Route** wie die Oberflaeche und
// keinen eigenen Weg in die Datenbank. Zwei Wege liefen nach kurzer Zeit
// auseinander, und dann waere nicht mehr zu sagen, welcher der richtige ist.
// Siehe ADR 0051.
//
// Damit ist der ganze Belegweg von der Kommandozeile aus zu pruefen, ohne eine
// Zeile Oberflaeche — und die Oberflaeche hat vom ersten Tag an einen
// Endpunkt, gegen den sie gebaut werden kann.
//
// Voraussetzung: ein laufender Server (npm run dev) und TESTSITZUNG=ja.
//
// Aufruf:
//   node scripts/lade-beleg-hoch.mjs --objekt <uuid> <datei-oder-ordner>
//   node scripts/lade-beleg-hoch.mjs --objekt <uuid> --bestand b <datei>
//   node scripts/lade-beleg-hoch.mjs --objekt <uuid> --adresse http://localhost:3001 <datei>

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

function wert(name, vorgabe = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : vorgabe;
}

const objektId = wert('objekt');
const bestand = wert('bestand', 'a');
const adresse = (wert('adresse', 'http://localhost:3000')).replace(/\/$/, '');
const pfade = process.argv.slice(2).filter((a, i, alle) => {
  if (a.startsWith('--')) return false;
  return !alle[i - 1]?.startsWith('--');
});

if (!objektId || pfade.length === 0) {
  console.error(
    'Aufruf: node scripts/lade-beleg-hoch.mjs --objekt <uuid> <datei-oder-ordner>\n\n'
      + '  --objekt   Kennung des Objekts, zu dem die Belege gehoeren. Pflicht.\n'
      + '  --bestand  a oder b, Vorgabe a.\n'
      + '  --adresse  Vorgabe http://localhost:3000\n\n'
      + 'Die Objektkennung steht in der Datenbank; ein Objekt legt heute nur die\n'
      + 'Erfassungsoberflaeche oder ein Einfuegebefehl an.',
  );
  process.exit(1);
}

// Dieselben Endungen, die der Bucket annimmt (Migration 0011). Ein Ordner
// enthaelt oft auch Notizen und Bilder, die kein Beleg sind.
const ENDUNGEN = new Set(['.pdf', '.xml', '.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', '.heic', '.heif']);

function dateienUnter(pfad, treffer = []) {
  if (!existsSync(pfad)) {
    console.error(`Nicht gefunden: ${pfad}`);
    process.exit(1);
  }
  if (statSync(pfad).isDirectory()) {
    for (const e of readdirSync(pfad).sort()) dateienUnter(join(pfad, e), treffer);
  } else if (ENDUNGEN.has(extname(pfad).toLowerCase())) {
    treffer.push(pfad);
  }
  return treffer;
}

const dateien = pfade.flatMap((p) => dateienUnter(p));
if (dateien.length === 0) {
  console.error('Keine Datei mit einer Endung, die die Ablage annimmt.');
  process.exit(1);
}

// --- Sitzung holen ----------------------------------------------------------

let token;
try {
  const antwort = await fetch(`${adresse}/api/sitzung`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ bestand }),
  });
  if (antwort.status === 404) {
    console.error(
      'Die Sitzungsroute antwortet mit 404.\n\n'
        + 'Entweder steht TESTSITZUNG nicht auf "ja", oder der Server laeuft in einer\n'
        + 'produktiven Umgebung. Beides ist Absicht (ADR 0046).',
    );
    process.exit(1);
  }
  const d = await antwort.json();
  if (!d.ok) {
    console.error(`Anmeldung gescheitert: ${d.grund}`);
    process.exit(1);
  }
  token = d.token;
} catch (fehler) {
  console.error(
    `Der Server unter ${adresse} ist nicht erreichbar: ${fehler.message}\n\n`
      + 'Laeuft npm run dev?',
  );
  process.exit(1);
}

console.log(`Bestand ${bestand.toUpperCase()}, Objekt ${objektId}, ${dateien.length} ${dateien.length === 1 ? 'Datei' : 'Dateien'}\n`);

// --- Hochladen --------------------------------------------------------------

const bilanz = { xml: 0, modell: 0, gemischt: 0, abgewiesen: 0, fehler: 0 };

for (const pfad of dateien) {
  const name = basename(pfad);
  const formular = new FormData();
  formular.set('datei', new File([readFileSync(pfad)], name));
  formular.set('objekt_id', objektId);

  const antwort = await fetch(`${adresse}/api/belege`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formular,
  });
  const d = await antwort.json().catch(() => ({}));

  if (antwort.status === 201) {
    if (d.herkunft === 'xml') bilanz.xml += 1;
    else if (d.herkunft === 'modell') bilanz.modell += 1;
    else bilanz.gemischt += 1;
    const befunde = Array.isArray(d.befunde) ? d.befunde.length : 0;
    console.log(
      `${name}\n   ${d.herkunft} | ${d.vorschlag?.lieferant ?? '(kein Lieferant)'} | `
        + `Konfidenz ${d.konfidenz ?? '?'} | ${befunde} ${befunde === 1 ? 'Befund' : 'Befunde'} | ${d.beleg_id}`,
    );
    for (const b of d.befunde ?? []) console.log(`   [${b.gewicht}] ${b.text}`);
    continue;
  }

  if (antwort.status === 415 || antwort.status === 413 || antwort.status === 422) {
    bilanz.abgewiesen += 1;
    console.log(`${name}\n   abgewiesen (${antwort.status}): ${d.grund}`);
    continue;
  }

  bilanz.fehler += 1;
  console.log(`${name}\n   Fehler (${antwort.status}): ${d.grund ?? 'ohne Grund'}`);
  if (d.beleg_id) console.log(`   Die Datei liegt trotzdem, als Beleg ${d.beleg_id}.`);
}

console.log('\n' + '='.repeat(70));
console.log(
  `${bilanz.xml} aus dem XML, ${bilanz.gemischt} aus XML und Modell, ${bilanz.modell} vom Modell, `
    + `${bilanz.abgewiesen} abgewiesen, ${bilanz.fehler} gescheitert.`,
);
console.log(
  'Modellaufrufe gab es nur bei den letzten beiden Gruppen: was exakt im XML\n'
    + 'steht, wird nicht geraten (ADR 0038, ADR 0050).',
);
