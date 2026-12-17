#!/usr/bin/env node
/* Trifft die Einordnung allein so gut wie im Verbund?
 *
 * Der offene Punkt aus ADR 0073. Bis zum 2026-09-09 stand die Frage "was fuer
 * ein Dokument ist das" im Rechnungsschema, mitten zwischen Lieferant, Nummer
 * und Betraegen. Seit ADR 0073 laeuft sie allein.
 *
 * Die Vermutung, die dagegen spricht, ist der Grund fuer dieses Skript: im
 * alten Schema suchte das Modell beim Lesen gleichzeitig nach einem
 * Lieferanten, einer Nummer und einem Betrag — und **keinen zu finden ist
 * selbst ein Hinweis** darauf, dass keine Rechnung vorliegt. Ein Durchgang,
 * der nur fragt "was ist das", verliert diese Nebenbeobachtung. Ob das zaehlt,
 * ist eine Messung und keine Meinung.
 *
 * Gemessen wird gegen die abgelegten Antworten des Laufs vom 2026-09-02, also
 * gegen das zusammengelegte Schema. Das sind **keine Sollwerte**: von Hand
 * notiert hat die Arten nie jemand. Uebereinstimmung beweist deshalb nichts.
 *
 * Die Abweichung dagegen sagt etwas, und sie ist das, wonach gesucht wird —
 * besonders in eine Richtung: waechst `sonstiges` oder `unlesbar`, hat die
 * Trennung Erkennung gekostet. Genau das war die Sorge, und genau das faengt
 * dieser Lauf.
 *
 *   node scripts/messe-einordnung.mjs <ordner> [--anzahl N]
 *
 * `--anzahl` liest nur die ersten N Blaetter. Fuer einen Probelauf, bevor der
 * ganze Stapel geht: jedes Blatt ist ein Modellaufruf und kostet Geld.
 *
 * Die Antworten werden unter <ordner>/_roh-einordnung/ abgelegt, damit ein
 * zweiter Lauf sie nicht noch einmal holen muss.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { Mistral } from '@mistralai/mistralai';
import { DOKUMENTARTEN, VERZEICHNIS } from '../lib/beleg/feldverzeichnis.ts';

const SCHEMA = JSON.parse(readFileSync('lib/beleg/einordnung-schema.json', 'utf8'));

// Dieselbe Fassung wie im Lauf, gegen den verglichen wird. Ein anderer Wert
// hier machte den Vergleich wertlos: dann waere nicht zu sagen, ob die
// Abweichung vom Schema kommt oder vom Modell.
const MODELL = 'mistral-ocr-4-1';

const argumente = process.argv.slice(2);
const ordner = argumente.find((a) => !a.startsWith('--'));
const anzahl = argumente.includes('--anzahl')
  ? Number(argumente[argumente.indexOf('--anzahl') + 1])
  : Infinity;

if (!ordner || !existsSync(join(ordner, '_roh'))) {
  console.error('Aufruf: node scripts/messe-einordnung.mjs <ordner> [--anzahl N]');
  console.error('Der Ordner muss einen Unterordner _roh mit den abgelegten Antworten haben.');
  process.exit(1);
}
if (!process.env.MISTRAL_API_KEY) {
  console.error('MISTRAL_API_KEY ist nicht gesetzt.');
  process.exit(1);
}

// Derselbe Endpunkt wie im Betrieb. Steht auch in lib/server/modell.ts als
// SERVER; diese Datei ist .mjs und kann sie nicht laden. Dass beide
// uebereinstimmen, haelt lib/server/__tests__/modell.test.ts fest — sonst
// misst die Messstrecke einen anderen Weg als den, der spaeter laeuft.
const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY, server: 'eu' });
const ABLAGE = join(ordner, '_roh-einordnung');
mkdirSync(ABLAGE, { recursive: true });

const MIME = {
  '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.tif': 'image/tiff', '.tiff': 'image/tiff',
};

/** Wartet zwischen zwei Versuchen. */
const warte = (ms) => new Promise((f) => setTimeout(f, ms));

/** Wiederholt nur bei Ueberlastung, nicht bei einem abgelehnten Aufruf. */
async function mitWiederholung(aufruf, versuche = 4) {
  for (let i = 0; ; i += 1) {
    try {
      return await aufruf();
    } catch (fehler) {
      const zustand = fehler?.statusCode ?? fehler?.status ?? 0;
      const ueberlastet = zustand === 429 || zustand === 503 || (zustand >= 500 && zustand < 600);
      if (!ueberlastet || i >= versuche - 1) throw fehler;
      await warte(2000 * 2 ** i);
    }
  }
}

/** Die Art aus einer abgelegten Antwort. */
function artAus(pfad) {
  const d = JSON.parse(readFileSync(pfad, 'utf8'));
  const a = typeof d.documentAnnotation === 'string'
    ? JSON.parse(d.documentAnnotation)
    : d.documentAnnotation;
  return a?.dokumentart ?? null;
}

/**
 * Das Bild zu einem Namen.
 *
 * Genommen wird die aufgerichtete Fassung, wenn es sie gibt: der Lauf vom
 * 2026-09-02 hat gegen sie gelesen, und ein quer liegendes Blatt liest sich
 * anders als ein aufrechtes.
 */
function bildFuer(name) {
  for (const endung of ['.aufrecht.jpg', '.umgewandelt.jpg', '.jpg', '.jpeg', '.png', '.pdf']) {
    const p = join(ordner, `${name}${endung}`);
    if (existsSync(p)) return p;
  }
  return null;
}

async function frageEinordnung(bild) {
  const typ = MIME[extname(bild).toLowerCase()];
  const daten = `data:${typ};base64,${readFileSync(bild).toString('base64')}`;
  const antwort = await mitWiederholung(() => client.ocr.process({
    model: MODELL,
    document: typ === 'application/pdf'
      ? { type: 'document_url', documentUrl: daten }
      : { type: 'image_url', imageUrl: daten },
    documentAnnotationFormat: {
      type: 'json_schema',
      jsonSchema: { name: SCHEMA.name, strict: SCHEMA.strict, schemaDefinition: SCHEMA.schema },
    },
    // Fuer diese Frage wird keine Wortsicherheit gebraucht: es geht um die
    // Art, nicht um ein Feld auf dem Blatt. Die groebste Koernung macht die
    // Antwort kleiner und aendert an der Deutung nichts.
    confidenceScoresGranularity: 'page',
  }));
  const roh = antwort.documentAnnotation;
  return {
    antwort,
    gelesen: typeof roh === 'string' ? JSON.parse(roh) : roh,
  };
}

// --- Lauf --------------------------------------------------------------------

const namen = readdirSync(join(ordner, '_roh'))
  .filter((d) => d.endsWith('.json'))
  .map((d) => basename(d, '.json'))
  .sort()
  .slice(0, anzahl);

console.log(`${namen.length} Blaetter, je ein Modellaufruf.\n`);

const zeilen = [];
let uebersprungen = 0;

for (const [i, name] of namen.entries()) {
  const bild = bildFuer(name);
  if (!bild) {
    uebersprungen += 1;
    continue;
  }

  const vorher = artAus(join(ordner, '_roh', `${name}.json`));
  const abgelegt = join(ABLAGE, `${name}.json`);

  let gelesen;
  if (existsSync(abgelegt)) {
    gelesen = JSON.parse(readFileSync(abgelegt, 'utf8')).gelesen;
  } else {
    try {
      const e = await frageEinordnung(bild);
      gelesen = e.gelesen;
      writeFileSync(abgelegt, JSON.stringify({ gelesen: e.gelesen, antwort: e.antwort }, null, 2));
    } catch (fehler) {
      console.error(`  ${name}: Aufruf gescheitert — ${fehler.message}`);
      uebersprungen += 1;
      continue;
    }
  }

  const nachher = gelesen?.dokumentart ?? null;
  zeilen.push({ name, vorher, nachher, stelle: gelesen?.begruendung_fundstelle ?? null });
  const zeichen = vorher === nachher ? '.' : '!';
  process.stdout.write(zeichen);
  if ((i + 1) % 60 === 0) process.stdout.write('\n');
}

console.log('\n');

// --- Auswertung --------------------------------------------------------------

const gleich = zeilen.filter((z) => z.vorher === z.nachher);
const anders = zeilen.filter((z) => z.vorher !== z.nachher);

console.log(`Verglichen:        ${zeilen.length}${uebersprungen ? ` (${uebersprungen} ohne Bild oder gescheitert)` : ''}`);
const quote = zeilen.length ? ((gleich.length / zeilen.length) * 100).toFixed(1) : '0,0';
console.log(`Gleich eingeordnet: ${gleich.length}, also ${quote} %\n`);

/** Wieviele Blaetter je Art, vorher und nachher. */
function zaehle(feld) {
  const z = new Map();
  for (const zeile of zeilen) z.set(zeile[feld], (z.get(zeile[feld]) ?? 0) + 1);
  return z;
}

const vorher = zaehle('vorher');
const nachher = zaehle('nachher');
const arten = [...new Set([...vorher.keys(), ...nachher.keys()])]
  .sort((a, b) => (nachher.get(b) ?? 0) - (nachher.get(a) ?? 0));

console.log('Art                       im Verbund   allein');
for (const art of arten) {
  const v = vorher.get(art) ?? 0;
  const n = nachher.get(art) ?? 0;
  const pfeil = n > v ? '  <-- mehr' : n < v ? '  <-- weniger' : '';
  console.log(`  ${String(art).padEnd(24)} ${String(v).padStart(6)}   ${String(n).padStart(6)}${pfeil}`);
}

// Die eine Zahl, um die es geht. Waechst sie, hat die Trennung Erkennung
// gekostet — dann ist ADR 0073 neu zu bewerten und nicht nachzubessern.
const unklar = (z) => DOKUMENTARTEN
  .filter((a) => VERZEICHNIS[a].kategorie === 'unklar')
  .reduce((s, a) => s + (z.get(a) ?? 0), 0);

console.log(`\nsonstiges und unlesbar zusammen: ${unklar(vorher)} im Verbund, ${unklar(nachher)} allein.`);
if (unklar(nachher) > unklar(vorher)) {
  console.log('Die Einordnung allein erkennt WENIGER. Das ist der Fall, vor dem ADR 0073 warnt.');
} else if (unklar(nachher) < unklar(vorher)) {
  console.log('Die Einordnung allein erkennt MEHR. Die Sorge aus ADR 0073 bestaetigt sich nicht.');
} else {
  console.log('Unveraendert.');
}

if (anders.length) {
  console.log(`\nDie ${anders.length} Abweichungen im Einzelnen:\n`);
  for (const z of anders) {
    console.log(`  ${z.name}  ${z.vorher} -> ${z.nachher}`);
    if (z.stelle) console.log(`      erkannt an: "${String(z.stelle).slice(0, 90)}"`);
  }
  console.log('\nOhne Sollwerte ist nicht zu sagen, welche Seite recht hat. Wer es wissen will,');
  console.log('sieht sich diese Blaetter an — es sind wenige, und sie sind die interessanten.');
}
