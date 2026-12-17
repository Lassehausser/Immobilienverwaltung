#!/usr/bin/env node
// Zaehlt die Serverfehler der letzten 24 Stunden und schreibt die
// Zusammenfassung fuer GitHub. ADR 0514, Issue #1740.
//
//   psql "$TESTER_DB_URL" -At -f scripts/serverfehler.sql > zeilen.jsonl
//   node scripts/serverfehler-zaehlen.mjs zeilen.jsonl
//
// Liest eine Zeile JSON je Fehler (aus scripts/serverfehler.sql, ohne Datei
// von der Standardeingabe). Fasst gleiche Fehler zusammen: gleiche Methode,
// gleicher Ort und gleiche Meldung oder Kennung. Kennungen in den Pfaden
// werden dafuer durch Platzhalter ersetzt, sonst stuende derselbe Fehler an
// zehn Belegen zehnmal da.
//
// Schreibt die Tabelle nach $GITHUB_STEP_SUMMARY, falls gesetzt, sonst auf
// die Standardausgabe. **Gibt es einen Fehler, endet es mit 1**, damit der
// Lauf rot wird und GitHub eine E-Mail schickt.
//
// Was nicht hinausgeht: das Konto (nur die Zahl der betroffenen Konten), die
// Ursache (steht gar nicht in der Eingabe) und aus einer Meldung ohne
// Kennung alles, was nach Inhalt aussieht: Adressen, Kennungen, Kontonummern,
// Zahlen, Text in Anfuehrungszeichen. Die Zusammenfassung liest jeder mit
// Zugang zum Repository.

import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/**
 * Ein Pfad mit Platzhaltern statt Kennungen, damit gleiche Fehler
 * zusammenfallen. Ein Teil, der kein festes Wort der Schnittstelle ist, wird
 * ersetzt: `:id` fuer eine Kennung, `:nr` fuer eine Zahl, `:datum` fuer ein
 * Datum, `:wert` fuer alles andere, was nach Eingabe aussieht (ein Dateiname,
 * ein Name, etwas Kodiertes).
 */
export function mitPlatzhaltern(pfad) {
  const ohneAnfrage = String(pfad ?? '').split(/[?#]/)[0];
  if (!ohneAnfrage) return '(ohne Pfad)';
  return ohneAnfrage
    .split('/')
    .map((teil) => {
      if (teil === '') return teil;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(teil)) return ':id';
      if (/^\d+$/.test(teil)) return ':nr';
      if (/^\d{4}-\d{2}-\d{2}$/.test(teil)) return ':datum';
      // Die festen Teile der Schnittstelle sind kleine Woerter ohne Ziffer, mit
      // Bindestrich oder Unterstrich (app/api/, Stand 2026-11-17); Next
      // schreibt Platzhalter als [name].
      if (/^[a-z][a-z_-]{0,39}$/.test(teil)) return teil;
      if (/^\[{1,2}(\.\.\.)?[a-z_]+\]{1,2}$/i.test(teil)) return teil;
      if (/^[0-9a-z_-]{16,}$/i.test(teil)) return ':id';
      return ':wert';
    })
    .join('/');
}

/**
 * Eine Meldung ohne Inhalte des Kontos. Bleibt erkennbar, was schiefging
 * ("duplicate key value violates unique constraint ..."), aber nicht, woran.
 * Bezeichner der Datenbank in Anfuehrungszeichen bleiben stehen, weil sie den
 * Fehler benennen und keine Eingabe sind.
 */
export function entschaerft(meldung) {
  const text = String(meldung ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<adresse>')
    .replace(UUID, '<id>')
    .replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,8}(?: ?[A-Z0-9]{1,3})?\b/g, '<konto>')
    .replace(/"([^"]*)"/g, (_, innen) => (/^[a-z_][a-z0-9_.]*$/.test(innen) ? `"${innen}"` : '"…"'))
    .replace(/'[^']*'/g, "'…'")
    .replace(/„[^“]*“/g, '„…“')
    .replace(/«[^»]*»/g, '«…»')
    .replace(/\d{3,}/g, '<zahl>')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 140 ? `${text.slice(0, 139)}…` : text || '(ohne Meldung)';
}

/** Was in der Spalte Meldung steht: die Kennung aus dem Katalog, sonst die entschaerfte Meldung. */
function meldungDer(zeile) {
  if (zeile.kennung) return `Kennung ${zeile.kennung}`;
  if (zeile.code === 'absturz') return String(zeile.meldung ?? 'Absturz');
  return entschaerft(zeile.meldung);
}

/**
 * Gleiche Fehler zusammengefasst, die haeufigsten zuerst. Jede Gruppe mit
 * Anzahl und der Zahl der Konten, bei denen er auftrat.
 */
export function gruppiere(zeilen) {
  const gruppen = new Map();
  for (const zeile of zeilen) {
    const eintrag = {
      methode: String(zeile.methode ?? '?').toUpperCase(),
      ort: mitPlatzhaltern(zeile.pfad),
      status: zeile.status == null ? '' : String(zeile.status),
      code: String(zeile.code ?? '?'),
      meldung: meldungDer(zeile),
    };
    const schluessel = [eintrag.methode, eintrag.ort, eintrag.status, eintrag.code, eintrag.meldung].join('\u0000');
    const gruppe = gruppen.get(schluessel) ?? { ...eintrag, anzahl: 0, konten: new Set() };
    gruppe.anzahl += 1;
    if (zeile.konto) gruppe.konten.add(String(zeile.konto));
    gruppen.set(schluessel, gruppe);
  }
  return [...gruppen.values()]
    .map(({ konten, ...rest }) => ({ ...rest, konten: konten.size }))
    .sort((a, b) => b.anzahl - a.anzahl || a.ort.localeCompare(b.ort) || a.meldung.localeCompare(b.meldung));
}

/** Eine Zelle in einer Markdown-Tabelle. */
function zelle(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/`/g, "'");
}

/** Zeitpunkt in deutscher Zeit, minutengenau. */
function deutsch(zeitpunkt) {
  return new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short',
  }).format(zeitpunkt);
}

/**
 * Die Zusammenfassung als Markdown und die Zahlen dazu.
 * `jetzt` ist der Zeitpunkt der Abfrage; die Zeilen reichen 24 Stunden zurueck.
 */
export function zusammenfassung(zeilen, jetzt = new Date()) {
  const gruppen = gruppiere(zeilen);
  const konten = new Set(zeilen.map((z) => z.konto).filter(Boolean).map(String)).size;
  const seit = new Date(jetzt.getTime() - 24 * 60 * 60 * 1000);
  const kopf = `## Serverfehler\n\nVom ${deutsch(seit)} bis ${deutsch(jetzt)} (deutsche Zeit).\n\n`;
  if (zeilen.length === 0) {
    return { text: `${kopf}Keine Serverfehler.\n`, anzahl: 0, konten: 0 };
  }
  const zeilenText = gruppen.map((g) =>
    `| ${g.anzahl} | ${g.konten} | ${zelle(g.methode)} | \`${zelle(g.ort)}\` | ${zelle(g.status)} | ${zelle(g.code)} | ${zelle(g.meldung)} |`);
  const text = [
    `${kopf}**${zeilen.length} Serverfehler bei ${konten} ${konten === 1 ? 'Konto' : 'Konten'}.** `
      + 'Die Ursache steht je Fehler in der Tabelle `protokoll`, unter `einzelheiten.ursache`.',
    '',
    '| Anzahl | Konten | Methode | Ort | Status | Code | Meldung |',
    '|---:|---:|---|---|---|---|---|',
    ...zeilenText,
    '',
  ].join('\n');
  return { text, anzahl: zeilen.length, konten };
}

/** Eine Zeile JSON je Fehler; leere Zeilen zaehlen nicht. Wirft bei einer unlesbaren. */
export function liesZeilen(text) {
  return String(text)
    .split('\n')
    .map((z) => z.trim())
    .filter(Boolean)
    .map((z, i) => {
      try {
        return JSON.parse(z);
      } catch {
        throw new Error(`Zeile ${i + 1} ist kein JSON.`);
      }
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const datei = process.argv[2];
  const zeilen = liesZeilen(readFileSync(datei ?? 0, 'utf8'));
  const { text, anzahl, konten } = zusammenfassung(zeilen);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  else process.stdout.write(text);
  if (anzahl > 0) {
    const satz = `${anzahl} Serverfehler bei ${konten} ${konten === 1 ? 'Konto' : 'Konten'} in den letzten 24 Stunden.`;
    if (process.env.GITHUB_ACTIONS === 'true') console.log(`::error title=Serverfehler::${satz}`);
    else console.error(satz);
    process.exit(1);
  }
}
