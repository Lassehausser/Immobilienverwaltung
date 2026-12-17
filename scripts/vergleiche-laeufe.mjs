#!/usr/bin/env node
// Haelt zwei Laeufe gegeneinander.
//
// Anlass: die ersten 124 Belege wurden quer liegend gelesen, weil ein iPhone
// Hochformat quer speichert und die Drehung nur als EXIF-Angabe dazulegt. Ob
// das Aufrichten wirklich hilft, soll nicht vermutet, sondern gemessen werden.
//
// Liest nur gesicherte Antworten, kein Netz, keine Kosten. Beliebig oft
// wiederholbar.
//
// Aufruf:  node scripts/vergleiche-laeufe.mjs <ordner-vorher> <ordner-nachher>
//          node scripts/vergleiche-laeufe.mjs ... --alle

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { verankereBeleg, zusammenfassung } from '../lib/beleg/verankerung.ts';

const [vorherOrdner, nachherOrdner] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const alle = process.argv.includes('--alle');

if (!vorherOrdner || !nachherOrdner) {
  console.error('Aufruf: node scripts/vergleiche-laeufe.mjs <ordner-vorher> <ordner-nachher>');
  process.exit(1);
}
for (const o of [vorherOrdner, nachherOrdner]) {
  if (!existsSync(o)) { console.error(`${o} fehlt.`); process.exit(1); }
}

/**
 * Die Schwelle, unterhalb derer ein Wert als schwach gilt.
 *
 * Gesetzt und nicht gemessen. Achtung beim Vergleich zweier Laeufe mit
 * verschiedener Koernung: der Anbieter bildet den Seitenwert bei Koernung
 * `word` anders als bei `block` (geometrisches Mittel ueber Teilwoerter statt
 * Mittel ueber Token). Blockkonfidenz und Wortkonfidenz stehen deshalb hier
 * getrennt nebeneinander und werden nicht ineinander umgerechnet.
 */
const SCHWACH = 0.9;

/** Die Kennzahlen einer Antwort. Nur, was ohne Sollwerte messbar ist. */
function kennzahlen(pfad) {
  const antwort = JSON.parse(readFileSync(pfad, 'utf8'));
  const seiten = antwort.pages ?? [];
  const seite = seiten[0] ?? {};
  const bloecke = seite.blocks ?? [];
  const werte = bloecke
    .map((b) => b.confidenceScores?.averageContentConfidenceScore)
    .filter((w) => typeof w === 'number');
  const woerter = seiten.flatMap((s) => s.confidenceScores?.wordConfidenceScores ?? []);
  const wortwerte = woerter.map((w) => w.confidence).filter((w) => typeof w === 'number');
  let gedeutet = antwort.documentAnnotation;
  if (typeof gedeutet === 'string') { try { gedeutet = JSON.parse(gedeutet); } catch { gedeutet = null; } }
  const g = gedeutet ?? {};
  const KOPF = ['lieferant', 'rechnungsnummer', 'rechnungsdatum', 'bruttobetrag', 'nettobetrag', 'ust_satz'];

  // Verankerung: wieviel des Gelesenen laesst sich im erkannten Text
  // wiederfinden? Das ist die Kennzahl, an der sich die Schemaaenderung aus
  // ADR 0042 messen laesst, und sie braucht keine Sollwerte. Ein Feld, das das
  // Modell gar nicht gelesen hat, zaehlt nicht mit: nicht gelesen ist etwas
  // anderes als nicht wiedergefunden.
  const v = verankereBeleg(g, seiten);
  const z = zusammenfassung(v);

  return {
    art: g.dokumentart ?? '(keine)',
    bloecke: bloecke.length,
    zeichen: (seite.markdown ?? '').length,
    mittel: werte.length ? werte.reduce((s, w) => s + w, 0) / werte.length : 0,
    schwach: werte.filter((w) => w < SCHWACH).length,
    wortmittel: wortwerte.length ? wortwerte.reduce((s, w) => s + w, 0) / wortwerte.length : 0,
    wortschwach: wortwerte.filter((w) => w < SCHWACH).length,
    felder: KOPF.filter((f) => g[f] != null).length,
    positionen: (g.positionen ?? []).length,
    verankert: z.gesucht ? z.quote : 0,
    mehrdeutig: z.mehrdeutig,
    lieferant: g.lieferant ?? null,
  };
}

const namen = readdirSync(vorherOrdner)
  .filter((d) => d.endsWith('.json') && existsSync(join(nachherOrdner, d)))
  .sort();

if (namen.length === 0) { console.error('Keine gemeinsamen Antworten.'); process.exit(1); }

const paare = namen.map((d) => ({
  name: basename(d, '.json'),
  vorher: kennzahlen(join(vorherOrdner, d)),
  nachher: kennzahlen(join(nachherOrdner, d)),
}));

console.log(`${paare.length} Belege in beiden Laeufen.\n`);

// --- 1. Dokumentart: wer wandert wohin --------------------------------------
const wanderung = new Map();
for (const p of paare) {
  if (p.vorher.art === p.nachher.art) continue;
  const schluessel = `${p.vorher.art} -> ${p.nachher.art}`;
  if (!wanderung.has(schluessel)) wanderung.set(schluessel, []);
  wanderung.get(schluessel).push(p.name);
}
console.log('1. Dokumentart geaendert:');
if (wanderung.size === 0) console.log('   keine');
for (const [wohin, liste] of [...wanderung].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`   ${String(liste.length).padStart(3)}x  ${wohin}`);
  console.log(`        ${liste.slice(0, 8).join(', ')}${liste.length > 8 ? ` ... +${liste.length - 8}` : ''}`);
}

const zaehle = (welche) => {
  const z = new Map();
  for (const p of paare) z.set(p[welche].art, (z.get(p[welche].art) ?? 0) + 1);
  return z;
};
const vorZ = zaehle('vorher');
const nachZ = zaehle('nachher');
console.log('\n   Verteilung:');
for (const art of [...new Set([...vorZ.keys(), ...nachZ.keys()])].sort()) {
  const a = vorZ.get(art) ?? 0;
  const b = nachZ.get(art) ?? 0;
  const pfeil = b > a ? ` (+${b - a})` : b < a ? ` (${b - a})` : '';
  console.log(`     ${art.padEnd(14)} ${String(a).padStart(4)} -> ${String(b).padStart(4)}${pfeil}`);
}

// --- 2. Die Kennzahlen im Mittel --------------------------------------------
const mittelwert = (welche, feld) => paare.reduce((s, p) => s + p[welche][feld], 0) / paare.length;
console.log('\n2. Im Mittel ueber alle Belege:');
for (const [feld, name, stellen] of [
  ['mittel', 'Blockkonfidenz', 3],
  ['schwach', 'Bloecke unter 0,90', 1],
  ['wortmittel', 'Wortkonfidenz', 3],
  ['wortschwach', 'Woerter unter 0,90', 1],
  ['bloecke', 'Bloecke je Beleg', 1],
  ['zeichen', 'Zeichen Rohtext', 0],
  ['felder', 'gefuellte Kopffelder', 2],
  ['positionen', 'Positionen', 2],
  ['verankert', 'Anteil verankert', 3],
  ['mehrdeutig', 'mehrdeutige Felder', 2],
]) {
  const a = mittelwert('vorher', feld);
  const b = mittelwert('nachher', feld);
  const d = b - a;
  const zeichen = Math.abs(d) < 0.0005 ? '  gleich' : d > 0 ? `  +${d.toFixed(stellen)}` : `  ${d.toFixed(stellen)}`;
  console.log(`   ${name.padEnd(22)} ${a.toFixed(stellen).padStart(8)} -> ${b.toFixed(stellen).padStart(8)}${zeichen}`);
}

// --- 3. Wo es besser und wo es schlechter wurde ------------------------------
//
// Verglichen wird die Blockkonfidenz. Sie liegt nur vor, wenn beide Laeufe mit
// derselben Koernung gefahren sind. Wechselt die Koernung zwischen zwei
// Laeufen, ist der Vergleich sinnlos, und dann wird er nicht gezogen: eine
// Zahl gegen eine fehlende zu halten und "schlechter" zu melden waere die
// schlechteste Auskunft von allen.
const vergleichbar =
  paare.some((p) => p.vorher.mittel > 0) && paare.some((p) => p.nachher.mittel > 0);

const besser = vergleichbar ? paare.filter((p) => p.nachher.mittel - p.vorher.mittel > 0.02) : [];
const schlechter = vergleichbar ? paare.filter((p) => p.vorher.mittel - p.nachher.mittel > 0.02) : [];
const gleich = paare.length - besser.length - schlechter.length;
if (!vergleichbar) {
  console.log(
    '\n3. Konfidenz je Beleg: nicht vergleichbar. Die beiden Laeufe haben\n' +
      '   verschiedene Koernungen benutzt, einer Bloecke und einer Woerter. Der\n' +
      '   Anbieter bildet die Werte dabei verschieden (ADR 0042); sie stehen oben\n' +
      '   getrennt und werden hier nicht ineinander umgerechnet.',
  );
} else {
  console.log(`\n3. Konfidenz je Beleg: ${besser.length} besser, ${schlechter.length} schlechter, ${gleich} unveraendert.`);
  console.log('   (unveraendert heisst: weniger als zwei Hundertstel Unterschied)');
}

const zeige = (titel, liste) => {
  if (liste.length === 0) return;
  console.log(`\n   ${titel}`);
  for (const p of liste.slice(0, alle ? liste.length : 10)) {
    console.log(
      `     ${p.name}  ${p.vorher.mittel.toFixed(2)} -> ${p.nachher.mittel.toFixed(2)}  ` +
        `(${p.vorher.art} -> ${p.nachher.art}, Felder ${p.vorher.felder} -> ${p.nachher.felder})`,
    );
  }
  if (!alle && liste.length > 10) console.log(`     ... und ${liste.length - 10} weitere, mit --alle vollstaendig`);
};
zeige('Am staerksten verbessert:', [...besser].sort((a, b) => (b.nachher.mittel - b.vorher.mittel) - (a.nachher.mittel - a.vorher.mittel)));
zeige('Verschlechtert:', [...schlechter].sort((a, b) => (a.nachher.mittel - a.vorher.mittel) - (b.nachher.mittel - b.vorher.mittel)));

// --- 4. Was beim Lieferanten anders gelesen wurde ----------------------------
// Der Lieferant ist das Feld, an dem sich ein Lesefehler am ehesten zeigt, weil
// er auf jedem Beleg steht und einen Namen traegt.
const andereLieferanten = paare.filter(
  (p) => p.vorher.lieferant && p.nachher.lieferant && p.vorher.lieferant !== p.nachher.lieferant,
);
console.log(`\n4. Lieferant anders gelesen: ${andereLieferanten.length} Belege`);
for (const p of andereLieferanten.slice(0, alle ? undefined : 12)) {
  console.log(`   ${p.name}`);
  console.log(`     quer:     ${p.vorher.lieferant}`);
  console.log(`     aufrecht: ${p.nachher.lieferant}`);
}

console.log('\nEine hoehere Konfidenz allein heisst nicht richtiger gelesen.');
console.log('Belastbar wird der Vergleich erst gegen von Hand notierte Sollwerte.');
