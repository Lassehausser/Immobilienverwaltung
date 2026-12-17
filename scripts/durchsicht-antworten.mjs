#!/usr/bin/env node
// Sieht durch, was der Anbieter tatsaechlich geliefert hat.
//
// Nicht: wie gut hat er gelesen. Sondern: was steht in den Antworten, und
// bildet unser Schema das ab. Die Frage stellt sich, weil der erste Probelauf
// gezeigt hat, dass der Stapel eines Vermieters nicht aus Lieferantenrechnungen
// besteht: eigene Notizen, Mietzahlungsuebersichten, Verwalterabrechnungen.
// Ein Schema, das nur "Rechnung" kennt, presst all das in "sonstiges".
//
// Liest ausschliesslich die gesicherten Antworten unter _roh/. Kein Netz, keine
// Kosten, beliebig oft wiederholbar.
//
// Aufruf:  node scripts/durchsicht-antworten.mjs [ordner]

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';

const ORDNER = process.argv[2] ?? 'testdaten/belege';
const ROH = join(ORDNER, '_roh');

if (!existsSync(ROH)) {
  console.error(`${ROH} fehlt. Erst einen Lauf mit --lies-alle machen.`);
  process.exit(1);
}

const antworten = readdirSync(ROH)
  .filter((d) => d.endsWith('.json'))
  .sort()
  .map((d) => {
    const inhalt = JSON.parse(readFileSync(join(ROH, d), 'utf8'));
    const gedeutet = typeof inhalt.documentAnnotation === 'string'
      ? JSON.parse(inhalt.documentAnnotation)
      : inhalt.documentAnnotation;
    return { name: basename(d, '.json'), antwort: inhalt, gedeutet: gedeutet ?? {} };
  });

function zaehle(werte) {
  const z = new Map();
  for (const w of werte) z.set(w, (z.get(w) ?? 0) + 1);
  return [...z.entries()].sort((a, b) => b[1] - a[1]);
}

function tabelle(titel, paare, gesamt) {
  console.log(`\n${titel}`);
  for (const [wert, anzahl] of paare) {
    const anteil = gesamt ? ` (${Math.round((anzahl / gesamt) * 100)} %)` : '';
    console.log(`  ${String(anzahl).padStart(4)}${anteil.padEnd(8)} ${wert}`);
  }
}

console.log(`${antworten.length} gesicherte Antworten aus ${ROH}.`);

// --- 1. Welche Dokumentarten kommen vor -------------------------------------
tabelle(
  '1. Dokumentart, wie das Modell sie im heutigen Schema einordnen musste:',
  zaehle(antworten.map((a) => a.gedeutet.dokumentart ?? '(keine)')),
  antworten.length,
);

// --- 2. Was steckt in den als "sonstiges" abgelegten Belegen -----------------
// Das ist die eigentliche Frage. "sonstiges" heisst nur, dass unser Schema
// keinen Namen dafuer hat, nicht dass das Dokument wertlos ist.
const sonstige = antworten.filter((a) => !['rechnung'].includes(a.gedeutet.dokumentart));
console.log(`\n2. Die ${sonstige.length} Belege ohne eigenes Fach, mit ihrer Ueberschrift:`);
for (const a of sonstige.slice(0, 40)) {
  const md = a.antwort.pages?.[0]?.markdown ?? '';
  const kopf = md.split('\n').map((z) => z.trim()).filter(Boolean).slice(0, 3).join(' / ');
  console.log(`  ${a.name}  [${a.gedeutet.dokumentart}]  ${kopf.slice(0, 110)}`);
}
if (sonstige.length > 40) console.log(`  ... und ${sonstige.length - 40} weitere`);

// --- 3. Blockarten ----------------------------------------------------------
// Sagt, was fuer Bausteine in den Aufnahmen vorkommen. 'table' ist der
// wichtigste: dort stehen Kostenaufteilungen.
const bloecke = antworten.flatMap((a) => (a.antwort.pages ?? []).flatMap((s) => s.blocks ?? []));
tabelle('3. Blockarten ueber alle Seiten:', zaehle(bloecke.map((b) => b.type ?? '(ohne)')), bloecke.length);

const mitTabelle = antworten.filter((a) =>
  (a.antwort.pages ?? []).some((s) => (s.blocks ?? []).some((b) => b.type === 'table')),
);
console.log(`\n  ${mitTabelle.length} von ${antworten.length} Belegen enthalten mindestens eine Tabelle.`);

// --- 4. Welche Schemafelder kamen gefuellt zurueck ---------------------------
const felder = ['lieferant', 'rechnungsnummer', 'rechnungsdatum', 'bruttobetrag', 'nettobetrag', 'ust_satz'];
const rechnungen = antworten.filter((a) => a.gedeutet.dokumentart === 'rechnung');
console.log(`\n4. Bei den ${rechnungen.length} als Rechnung gelesenen Belegen gefuellt:`);
for (const f of felder) {
  const n = rechnungen.filter((a) => a.gedeutet[f] !== null && a.gedeutet[f] !== undefined).length;
  console.log(`  ${String(n).padStart(4)}/${rechnungen.length}  ${f}`);
}
const mitPositionen = rechnungen.filter((a) => (a.gedeutet.positionen ?? []).length > 0);
console.log(`  ${String(mitPositionen.length).padStart(4)}/${rechnungen.length}  mindestens eine Position`);
const zeilenZahl = rechnungen.map((a) => (a.gedeutet.positionen ?? []).length);
if (zeilenZahl.length) {
  console.log(`  Zeilen je Beleg: ${Math.min(...zeilenZahl)} bis ${Math.max(...zeilenZahl)}`);
}

// --- 5. Mehrseitige Dokumente -----------------------------------------------
// Ein vierseitiges Dokument liegt als vier Aufnahmen vor. Die Seitenangabe
// steht meist im Text. Erkannt wird sie hier, zusammengefuegt noch nicht.
const seitenMuster = /\b(?:SEITE|Seite|Page)\s*(\d+)\s*(?:\/|von|of)\s*(\d+)\b/;
const mitSeitenangabe = [];
for (const a of antworten) {
  const md = (a.antwort.pages ?? []).map((s) => s.markdown ?? '').join('\n');
  const treffer = seitenMuster.exec(md);
  if (treffer) mitSeitenangabe.push({ name: a.name, seite: Number(treffer[1]), von: Number(treffer[2]) });
}
console.log(`\n5. Mehrseitige Dokumente: ${mitSeitenangabe.length} Aufnahmen tragen eine Seitenangabe.`);
for (const s of mitSeitenangabe.slice(0, 25)) {
  console.log(`  ${s.name}  Seite ${s.seite} von ${s.von}`);
}
if (mitSeitenangabe.length > 25) console.log(`  ... und ${mitSeitenangabe.length - 25} weitere`);

// --- 6. Anmerkungen des Modells ---------------------------------------------
// Das Modell durfte sagen, was ihm unklar war. Was es dort haeufig sagt, ist
// ein Hinweis auf eine Luecke im Schema und nicht auf einen schlechten Beleg.
const anmerkungen = antworten.map((a) => a.gedeutet.anmerkung).filter(Boolean);
console.log(`\n6. Anmerkungen des Modells (${anmerkungen.length}):`);
for (const a of anmerkungen.slice(0, 20)) console.log(`  ${String(a).slice(0, 150)}`);
if (anmerkungen.length > 20) console.log(`  ... und ${anmerkungen.length - 20} weitere`);

// --- 7. Kosten und Umfang ----------------------------------------------------
const seiten = antworten.reduce((s, a) => s + (a.antwort.usageInfo?.pagesProcessed ?? 0), 0);
console.log(`\n7. Verarbeitet: ${seiten} Seiten, ueberschlaegig ${(seiten * 0.5).toFixed(1)} US-Cent.`);
