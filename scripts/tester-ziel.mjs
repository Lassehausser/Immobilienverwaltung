#!/usr/bin/env node
// Ob die Angaben bei GitHub alle auf die Datenbank der Tester zeigen.
// #1425 und #1426, Durchsicht vom 2026-11-04.
//
//   TESTER_SUPABASE_URL=... [TESTER_DB_URL=...] node scripts/tester-ziel.mjs
//
// Vergleicht die Kennung in TESTER_SUPABASE_URL und, falls gesetzt, in
// TESTER_DB_URL mit `tester` aus supabase/projekte.json. Bricht ab, wenn eine
// fehlt oder abweicht. Bis zum 2026-11-04 verglich der Lauf "Online stellen"
// nur TESTER_PROJEKT: die Migrationen gingen dann in die richtige Datenbank,
// die Anwendung haette mit einer anderen Adresse gebaut werden koennen, und
// die naechtliche Sicherung haette grün die falsche gesichert.
//
// Gibt nur Kennungen aus, nie eine Adresse: TESTER_DB_URL traegt das Passwort.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { projektDerAdresse } from './ziel.mjs';

/**
 * Die Kennung in einer Verbindung zur Datenbank. Direkt heisst der Rechner
 * `db.<kennung>.supabase.co`, ueber den Pooler heisst der Nutzer
 * `postgres.<kennung>`. Sonst null.
 */
export function projektDerVerbindung(verbindung) {
  let teile;
  try {
    teile = new URL(verbindung);
  } catch {
    return null;
  }
  const direkt = /^db\.([a-z0-9]+)\.supabase\.(?:co|in)$/.exec(teile.hostname.toLowerCase())?.[1];
  if (direkt) return direkt;
  return /^postgres\.([a-z0-9]+)$/.exec(decodeURIComponent(teile.username))?.[1] ?? null;
}

/** Was nicht stimmt, als Saetze; leer, wenn alles auf `tester` zeigt. */
export function abweichungen({ tester, adresse, verbindung }) {
  if (!tester) return ['In supabase/projekte.json ist "tester" leer.'];
  const saetze = [];
  const ausAdresse = adresse ? projektDerAdresse(adresse) : null;
  if (ausAdresse !== tester) {
    saetze.push(`TESTER_SUPABASE_URL zeigt auf ${ausAdresse ?? 'nichts'}, nicht auf die Datenbank der Tester (${tester}).`);
  }
  if (verbindung !== undefined) {
    const ausVerbindung = projektDerVerbindung(verbindung);
    if (ausVerbindung !== tester) {
      saetze.push(`TESTER_DB_URL zeigt auf ${ausVerbindung ?? 'kein erkennbares Projekt'}, nicht auf die Datenbank der Tester (${tester}).`);
    }
  }
  return saetze;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wurzel = fileURLToPath(new URL('..', import.meta.url));
  const { tester } = JSON.parse(readFileSync(`${wurzel}/supabase/projekte.json`, 'utf8'));
  const saetze = abweichungen({
    tester,
    adresse: process.env.TESTER_SUPABASE_URL,
    verbindung: process.env.TESTER_DB_URL || undefined,
  });
  if (saetze.length > 0) {
    console.log(`${saetze.join('\n')}\nNichts geschehen.`);
    process.exit(1);
  }
  console.log(`Ziel: die Datenbank der Tester (${tester}).`);
}
