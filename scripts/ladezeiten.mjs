#!/usr/bin/env node
// Zaehlt die Ladezeiten zusammen, die `lib/server/messung.ts` unter `next dev`
// je Anfrage misst.
//
//   node scripts/ladezeiten.mjs            # alle gesicherten Sitzungen
//   node scripts/ladezeiten.mjs --letzte   # nur die juengste Sitzung
//   node scripts/ladezeiten.mjs <datei>    # eine Datei, etwa das Protokoll von next dev
//
// Liest nur. Jede Zeile wird seit dem 2026-10-21 auch abgelegt
// (`lib/server/messarchiv.ts`): je Start des Servers eine Datei unter
// `~/.hausverwaltung/ladezeiten/`, oder wohin `LADEZEIT_ORDNER` zeigt. Vorher
// stand sie nur im Protokoll von next dev, und das beginnt bei jedem Start
// neu; ein solches Protokoll, in den Ordner kopiert, zaehlt mit. Ebenso geht
// eine Datei, in die die Konsole umgeleitet wurde, auch von `next start` mit
// `LADEZEIT_MESSEN=1`.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

const ordner = process.env.LADEZEIT_ORDNER || join(homedir(), '.hausverwaltung', 'ladezeiten');
const NEXT_PROTOKOLL = '.next/dev/logs/next-development.log';

/** Die Dateien, die gelesen werden, aelteste zuerst. */
function quellen() {
  const angabe = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (angabe) return [angabe];
  const gesichert = existsSync(ordner)
    ? readdirSync(ordner).filter((n) => n.endsWith('.jsonl') || n.endsWith('.log')).sort().map((n) => join(ordner, n))
    : [];
  if (gesichert.length === 0) {
    console.log(`Keine gesicherte Sitzung unter ${ordner}; gelesen wird das Protokoll von next dev.\n`);
    return [NEXT_PROTOKOLL];
  }
  return process.argv.includes('--letzte') ? gesichert.slice(-1) : gesichert;
}

const ZEILE = /Ladezeit (\S+) (\S+) von (\S+): (\d+) ms gesamt, Anmeldung (\d+) ms, Datenbank (\d+) ms in (\d+) Runden mit (\d+) Fahrten, Rest (\d+) ms/;

/** "00:01:12.091" aus dem Protokoll von next dev, in Sekunden seit dem Start. */
function sekundenAus(stempel) {
  const t = String(stempel ?? '').match(/^(\d+):(\d+):(\d+(?:\.\d+)?)$/);
  return t ? +t[1] * 3600 + +t[2] * 60 + +t[3] : null;
}

/** Binnen so vieler Sekunden gilt dieselbe Anfrage derselben Seite als doppelt geholt. */
const DOPPELT_BINNEN_S = 3;

/**
 * Drei Formen einer Zeile: abgelegt (`zeit`, `ordner`, `zeile`), aus dem
 * Protokoll von next dev (`timestamp`, `message`), oder pur von der Konsole.
 */
function lies(datei) {
  const messungen = [];
  let arbeitsbaum = null;
  for (const roh of readFileSync(datei, 'utf8').split('\n')) {
    let text = roh;
    let zeit = null;
    try {
      const eintrag = JSON.parse(roh);
      if (typeof eintrag.zeile === 'string') {
        text = eintrag.zeile;
        const ms = Date.parse(eintrag.zeit);
        zeit = Number.isNaN(ms) ? null : ms / 1000;
        arbeitsbaum ??= eintrag.ordner ?? null;
      } else {
        text = eintrag.message ?? roh;
        zeit = sekundenAus(eintrag.timestamp);
      }
    } catch { /* pure Zeile */ }
    const t = String(text).match(ZEILE);
    if (!t) continue;
    const [, methode, pfad, seite, gesamt, anmeldung, datenbank, runden, fahrten, rest] = t;
    messungen.push({
      sitzung: datei, anfrage: `${methode} ${pfad}`, seite, zeit,
      gesamt: +gesamt, anmeldung: +anmeldung, datenbank: +datenbank, runden: +runden, fahrten: +fahrten, rest: +rest,
    });
  }
  return { datei, arbeitsbaum, messungen };
}

const dateien = quellen();
const fehlt = dateien.filter((d) => !existsSync(d));
if (fehlt.length > 0) {
  console.error(`Kein Protokoll unter ${fehlt.join(', ')}. Laeuft next dev in diesem Verzeichnis?`);
  process.exit(1);
}
const sitzungen = dateien.map(lies).filter((s) => s.messungen.length > 0);
const messungen = sitzungen.flatMap((s) => s.messungen);

if (messungen.length === 0) {
  console.log(`Keine Ladezeiten in ${dateien.join(', ')}. Die Messung laeuft nur unter next dev und nur mit Anmeldung.`);
  process.exit(0);
}

const median = (werte) => {
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const gruppiere = (liste, schluessel) => {
  const g = new Map();
  for (const x of liste) g.set(schluessel(x), [...(g.get(schluessel(x)) ?? []), x]);
  return g;
};
const tabelle = (kopf, zeilen) => {
  const breiten = kopf.map((k, i) => Math.max(k.length, ...zeilen.map((z) => String(z[i]).length)));
  const zeile = (z) => z.map((w, i) => (i === 0 ? String(w).padEnd(breiten[i]) : String(w).padStart(breiten[i]))).join('  ');
  console.log(zeile(kopf));
  for (const z of zeilen) console.log(zeile(z));
};

/**
 * Die Aufrufe einer Seite: Anfragen derselben Seite derselben Sitzung, die
 * hoechstens DOPPELT_BINNEN_S auseinanderliegen. Voll ist die Seite erst, wenn
 * die langsamste davon fertig ist.
 */
function aufrufe(liste) {
  const ergebnis = [];
  for (const [, l] of gruppiere(liste.filter((m) => m.zeit !== null), (m) => `${m.sitzung} ${m.seite}`)) {
    const sortiert = [...l].sort((a, b) => a.zeit - b.zeit);
    let aktuell = [];
    for (const m of sortiert) {
      if (aktuell.length > 0 && m.zeit - aktuell[aktuell.length - 1].zeit > DOPPELT_BINNEN_S) {
        ergebnis.push(aktuell);
        aktuell = [];
      }
      aktuell.push(m);
    }
    if (aktuell.length > 0) ergebnis.push(aktuell);
  }
  return ergebnis;
}

const tag = (datei) => statSync(datei).mtime.toISOString().slice(0, 16).replace('T', ' ');
console.log(`${messungen.length} Anfragen aus ${sitzungen.length} ${sitzungen.length === 1 ? 'Sitzung' : 'Sitzungen'}\n`);
tabelle(['Sitzung', 'zuletzt', 'Arbeitsbaum', 'Anfragen', 'Median', 'längste'], sitzungen.map((s) => [
  basename(s.datei), tag(s.datei), s.arbeitsbaum ?? '-', s.messungen.length,
  median(s.messungen.map((m) => m.gesamt)), Math.max(...s.messungen.map((m) => m.gesamt)),
]));

console.log('\nJe Anfrage, die langsamsten zuerst (Werte in ms, Median):\n');
const jeAnfrage = [...gruppiere(messungen, (m) => m.anfrage)].map(([anfrage, l]) => [
  anfrage, l.length, median(l.map((m) => m.gesamt)), Math.max(...l.map((m) => m.gesamt)),
  median(l.map((m) => m.anmeldung)), median(l.map((m) => m.datenbank)), median(l.map((m) => m.runden)),
  median(l.map((m) => m.rest)),
]).sort((a, b) => b[2] - a[2]);
tabelle(['Anfrage', 'Anzahl', 'gesamt', 'längste', 'Anmeldung', 'Datenbank', 'Runden', 'Rest'], jeAnfrage);

console.log(`\nJe Seite: wie viele Anfragen sie ausloest, und wie viele davon binnen ${DOPPELT_BINNEN_S} s doppelt:\n`);
const jeSeite = [...gruppiere(messungen, (m) => m.seite)].map(([seite, l]) => {
  const zuletzt = new Map();
  let doppelt = 0;
  for (const m of l) {
    const schluessel = `${m.sitzung} ${m.anfrage}`;
    const vorher = zuletzt.get(schluessel);
    if (m.zeit !== null && vorher !== undefined && m.zeit - vorher <= DOPPELT_BINNEN_S) doppelt += 1;
    zuletzt.set(schluessel, m.zeit);
  }
  const ohneZeit = l.some((m) => m.zeit === null);
  return [seite, l.length, new Set(l.map((m) => m.anfrage)).size, ohneZeit ? '-' : doppelt, Math.max(...l.map((m) => m.gesamt))];
}).sort((a, b) => b[1] - a[1]);
tabelle(['Seite', 'Anfragen', 'verschieden', 'doppelt', 'längste'], jeSeite);

console.log(`\nJe Seite: wann sie voll ist, also die langsamste Anfrage je Aufruf (ms):\n`);
const jeAufruf = [...gruppiere(aufrufe(messungen), (a) => a[0].seite)].map(([seite, liste]) => {
  const voll = liste.map((a) => Math.max(...a.map((m) => m.gesamt)));
  return [seite, liste.length, median(liste.map((a) => a.length)), median(voll), Math.max(...voll)];
}).sort((a, b) => b[3] - a[3]);
tabelle(['Seite', 'Aufrufe', 'Anfragen je Aufruf', 'voll nach (Median)', 'längste'], jeAufruf);

const summe = (feld) => messungen.reduce((s, m) => s + m[feld], 0);
const anteil = (feld) => `${Math.round((100 * summe(feld)) / summe('gesamt'))} %`;
console.log(`\nVon aller Serverzeit: Anmeldung ${anteil('anmeldung')}, Datenbank ${anteil('datenbank')}, Rest ${anteil('rest')}.`);
console.log('„doppelt“ zaehlt auch gewollte Wiederholungen, etwa nach dem Speichern oder beim Nachsehen alle paar Sekunden.');
