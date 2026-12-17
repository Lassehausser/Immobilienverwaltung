#!/usr/bin/env node
// Prueft, dass an einer bestehenden ADR nur das geaendert wurde, was geaendert
// werden darf.
//
// docs/entscheidungen/README.md legt fest:
//   Unveraenderlich: Kontext, Entscheidung, Begruendung, Verworfene Alternativen
//   Veraenderlich:   der Status
//   Fortschreibbar:  Folgen und Offene Punkte
//   Zu berichtigen:  Kandidaten, Warum offen, Blockiert, Naechster Schritt,
//                    Was zu tun ist, sobald der Status nicht mehr "offen" ist
//
// Der frueher verwendete Pauschalblock ("Status entschieden, also gar nichts
// aendern") war strenger als diese Regel und machte es unmoeglich, einen
// erledigten offenen Punkt abzuhaken. Diese Pruefung setzt stattdessen genau
// das durch, was die Anleitung sagt.
//
// Aufruf:
//   node scripts/adr-unveraendert.mjs            alle ADRs gegen HEAD
//   node scripts/adr-unveraendert.mjs --staged   nur die vorgemerkten Dateien
//   node scripts/adr-unveraendert.mjs <pfad>     eine einzelne Datei
//
// Exit 0 = in Ordnung, Exit 1 = Verstoss (Grund nach stderr).

import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

// Beide Schreibweisen, weil im Bestand beide vorkommen: Dateien, die ueber
// die Kommandozeile geschrieben wurden, tragen "Begruendung" ohne Umlaut.
// Frueher stand hier nur die Umlaut-Fassung, wodurch die Begruendung von acht
// der vierundzwanzig Entscheidungen ungeschuetzt war.
const UNVERAENDERLICH = [
  'Kontext',
  'Entscheidung',
  'Begründung',
  'Begruendung',
  'Verworfene Alternativen',
];
const FESTE_FELDER = ['id', 'datum'];

// Eine abgeloeste oder abgelehnte Entscheidung blockiert nichts mehr. Fuehrt sie
// trotzdem einen Abschnitt "Blockiert", liest sich ein ueberholter Zustand wie
// ein geltender. Genau so stand in ADR 0011 sechsundzwanzig Tage lang,
// Variante 3 sei implementiert, obwohl es die Datei damals noch gar nicht gab.
const ERLEDIGTE_STATUS = ['ersetzt', 'verworfen'];
const ADR_MUSTER = /^docs\/entscheidungen\/\d\d-[^/]+\/\d{4}-.+\.md$/;

// Neuer Pfad -> Pfad derselben Datei im Vorgaengerstand, bei Umbenennungen.
// Ohne diese Zuordnung verglich eine umbenannte ADR gegen nichts: git meldet
// die Aenderung als R, der Filter ACMD liess R aus, und eine Umbenennung mit
// gleichzeitiger Inhaltsaenderung lief ungeprueft durch.
const HERKUNFT = new Map();

function abschnitte(text) {
  const gefunden = new Map();
  for (const teil of text.split(/^## /m).slice(1)) {
    const bruch = teil.indexOf('\n');
    const titel = (bruch === -1 ? teil : teil.slice(0, bruch)).trim();
    const inhalt = bruch === -1 ? '' : teil.slice(bruch + 1);
    gefunden.set(titel, inhalt.trim());
  }
  return gefunden;
}

function frontmatter(text) {
  const treffer = text.match(/^---\n([\s\S]*?)\n---/);
  const felder = new Map();
  if (!treffer) return felder;
  for (const zeile of treffer[1].split('\n')) {
    const m = zeile.match(/^([a-z_]+):\s*(.*)$/);
    if (m) felder.set(m[1], m[2].trim());
  }
  return felder;
}

function fassungImHead(pfad) {
  const quelle = HERKUNFT.get(pfad) ?? pfad;
  try {
    return execSync(`git show "HEAD:${quelle}"`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  } catch {
    return null; // Neue Datei, es gibt nichts zu vergleichen.
  }
}

function pruefe(pfad) {
  const vorher = fassungImHead(pfad);
  if (vorher === null) return [];
  if (!existsSync(pfad)) {
    return [`${pfad} wurde geloescht. Eine ADR wird nie entfernt, nur auf "veraltet" oder "ersetzt" gesetzt.`];
  }
  const nachher = readFileSync(pfad, 'utf8');
  if (vorher === nachher) return [];

  const fehler = [];
  const a = abschnitte(vorher);
  const b = abschnitte(nachher);

  for (const titel of UNVERAENDERLICH) {
    if (!a.has(titel)) continue;
    if (!b.has(titel)) {
      fehler.push(`${pfad}: Abschnitt "${titel}" wurde entfernt. Er ist unveraenderlich.`);
      continue;
    }
    if (a.get(titel) !== b.get(titel)) {
      fehler.push(
        `${pfad}: Abschnitt "${titel}" wurde geaendert. Unveraenderlich sind ` +
          `${UNVERAENDERLICH.join(', ')}.\n` +
          '  Hat sich die Wahl selbst geaendert? Dann neue ADR anlegen, dort "ersetzt" setzen\n' +
          '  und bei der alten nur den Status aendern.\n' +
          '  Ist nur Wissen ueber die Folgen dazugekommen? Dann gehoert es unter\n' +
          '  "Folgen" oder "Offene Punkte", mit eigenem Datum am Zeilenanfang.',
      );
    }
  }

  const fa = frontmatter(vorher);
  const fb = frontmatter(nachher);
  for (const feld of FESTE_FELDER) {
    if (fa.has(feld) && fa.get(feld) !== fb.get(feld)) {
      fehler.push(`${pfad}: Feld "${feld}" wurde von "${fa.get(feld)}" auf "${fb.get(feld)}" geaendert. Es steht fest.`);
    }
  }

  return fehler;
}

/**
 * Strukturpruefung, unabhaengig davon, ob die Datei sich gerade geaendert hat.
 * pruefe() vergleicht gegen HEAD und schweigt bei unveraenderten Dateien; diese
 * Regel gilt dagegen jederzeit.
 */
function pruefeStruktur(pfad) {
  if (!existsSync(pfad)) return [];
  const text = readFileSync(pfad, 'utf8');
  const status = frontmatter(text).get('status');
  if (!ERLEDIGTE_STATUS.includes(status)) return [];
  if (!abschnitte(text).has('Blockiert')) return [];
  return [
    `${pfad}: Status ist "${status}", die Datei fuehrt aber noch einen Abschnitt "Blockiert".\n` +
      '  Was eine abgeloeste Entscheidung blockiert hat, blockiert nichts mehr.\n' +
      '  Abschnitt entfernen und die Berichtigung mit Datum am Zeilenanfang unter\n' +
      '  "Naechster Schritt" oder "Folgen" vermerken.',
  ];
}

function dateien() {
  const arg = process.argv[2];
  if (arg && arg !== '--staged') return [arg];
  if (arg === '--staged') {
    const roh = execSync('git diff --cached --name-status -M --diff-filter=ACMDR').toString();
    const pfade = [];
    for (const zeile of roh.split('\n')) {
      if (!zeile.trim()) continue;
      const [status, ...rest] = zeile.split('\t');
      if (status[0] === 'R' || status[0] === 'C') {
        const [alt, neu] = rest;
        if (ADR_MUSTER.test(neu)) {
          // Gegen die alte Fassung vergleichen, nicht gegen nichts.
          if (status[0] === 'R') HERKUNFT.set(neu, alt);
          pfade.push(neu);
        } else if (ADR_MUSTER.test(alt)) {
          // Aus der Ablage herausbewegt. Fuer die Pruefung eine Loeschung.
          pfade.push(alt);
        }
      } else if (ADR_MUSTER.test(rest[0])) {
        pfade.push(rest[0]);
      }
    }
    return pfade;
  }
  return execSync('git ls-files docs/entscheidungen')
    .toString().split('\n').filter((p) => ADR_MUSTER.test(p));
}

const alleFehler = dateien()
  .filter((p) => ADR_MUSTER.test(p))
  .flatMap((p) => [...pruefe(p), ...pruefeStruktur(p)]);

if (alleFehler.length) {
  console.error('\nEine Entscheidung entspricht nicht den Regeln aus README.md:\n');
  for (const f of alleFehler) console.error('  ' + f + '\n');
  process.exit(1);
}
console.log('Entscheidungen: unveraenderliche Abschnitte unberuehrt, Aufbau in Ordnung.');
