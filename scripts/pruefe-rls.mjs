#!/usr/bin/env node
// Prueft die Migrationen darauf, dass jede erzeugte Tabelle Row Level Security
// eingeschaltet hat, und meldet, welche Tabellen noch ohne Zugriffsregel sind.
//
// Diese Pruefung beweist keine Isolation. Sie liest nur die Migrationen und
// kann nicht wissen, ob eine Regel richtig formuliert ist. Was sie findet, ist
// die vergessene Zeile: AGENTS.md Regel 6 verlangt RLS auf jeder Tabelle, und
// im Ausgangsschema fehlte sie fuer genau eine von sechzehn. Ein solcher Fehler
// faellt sonst niemandem auf, weil nichts abstuerzt.
//
// Zweistufig, weil die beiden Faelle unterschiedlich schwer wiegen:
//   RLS fehlt      -> Abbruch. Die Tabelle liegt offen.
//   Regel fehlt    -> nur Bericht. RLS ohne Regel verweigert alles, das ist
//                     der sichere Ausgangszustand. Welche Tabellen mit Grund
//                     ohne Regel bleiben, nennt ADR 0432.
//
// Der echte Isolationstest nach Regel 6 ersetzt das nicht. Er braucht eine
// laufende Datenbank und kommt als eigener Schritt.

import { readFileSync, readdirSync } from 'node:fs';

const ORDNER = 'supabase/migrations';

const sql = readdirSync(ORDNER)
  .filter((d) => d.endsWith('.sql'))
  .sort()
  .map((d) => readFileSync(`${ORDNER}/${d}`, 'utf8'))
  .join('\n');

// Zeilen- und Blockkommentare entfernen, damit ein Beispiel im Kommentartext
// nicht als echte Anweisung zaehlt.
const ohneKommentare = sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[^\n]*/g, '');

// Schreibweise ist in SQL frei: Grossbuchstaben, mehrere Leerzeichen,
// Zeilenumbrueche, Anfuehrungszeichen und ein Schemapraefix sind alle erlaubt.
// Frueher wurde nur die eine Form aus 0001 erkannt; jede abweichend
// geschriebene Tabelle war damit unsichtbar und ihr fehlendes RLS fiel nicht
// auf. Genau der Fehler, den dieses Skript finden soll.
//
// Aufbau der Muster: das Schemapraefix steht in nicht einfangenden Klammern,
// damit der Tabellenname immer in denselben zwei Gruppen landet, in Gruppe 1
// mit Anfuehrungszeichen und in Gruppe 2 ohne.
const BEZEICHNER = '(?:"[^"]+"|[a-zA-Z_][a-zA-Z0-9_$]*)';
const SCHEMA = `(?:${BEZEICHNER}\\s*\\.\\s*)?`;
const ZIEL = `(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_$]*))`;

function sammle(muster) {
  const gefunden = new Set();
  for (const m of ohneKommentare.matchAll(muster)) {
    const roh = m[1] ?? m[2];
    if (roh) gefunden.add(roh.toLowerCase());
  }
  return gefunden;
}

const tabellen = sammle(
  new RegExp(`create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?${SCHEMA}${ZIEL}`, 'gi'),
);

// Einschalten kommt in zwei Formen vor: einzeln und ueber die Schleife in 0001,
// die eine Liste von Namen in Anfuehrungszeichen durchlaeuft.
const mitRls = sammle(
  new RegExp(
    `alter\\s+table\\s+(?:if\\s+exists\\s+)?${SCHEMA}${ZIEL}\\s+enable\\s+row\\s+level\\s+security`,
    'gi',
  ),
);
for (const block of ohneKommentare.matchAll(/foreach\s+t\s+in\s+array\s+array\[([\s\S]*?)\]/gi)) {
  for (const eintrag of block[1].matchAll(/'([^']+)'/g)) mitRls.add(eintrag[1].toLowerCase());
}

const mitRegel = sammle(
  new RegExp(`create\\s+policy\\s+${BEZEICHNER}\\s+on\\s+${SCHEMA}${ZIEL}`, 'gi'),
);

const ohneRls = [...tabellen].filter((t) => !mitRls.has(t)).sort();
const ohneRegel = [...tabellen].filter((t) => !mitRegel.has(t)).sort();

// Gezaehlt werden nur Regeln auf Tabellen aus diesen Migrationen. Seit 0011
// stehen hier auch Regeln auf storage.objects, und die gehoert dem
// Storage-Dienst, nicht dem Schema: sie hat kein create table und taucht
// deshalb in tabellen nicht auf. Frueher zaehlte mitRegel.size sie mit und der
// Bericht meldete eine Regel mehr, als es Tabellen mit Regel gibt.
const mitRegelZahl = tabellen.size - ohneRegel.length;

console.log(`Migrationen: ${tabellen.size} Tabellen, ${mitRls.size} mit Row Level Security, ${mitRegelZahl} mit mindestens einer Regel.`);

if (ohneRegel.length) {
  console.log(`\nOhne Zugriffsregel (${ohneRegel.length}), liefern jede Abfrage als null Zeilen:`);
  for (const t of ohneRegel) console.log('  ' + t);
  console.log('Das ist der sichere Ausgangszustand. Welche mit Grund ohne Regel bleiben, nennt ADR 0432.');
}

if (ohneRls.length) {
  console.error('\nRow Level Security fehlt (AGENTS.md Regel 6):');
  for (const t of ohneRls) console.error('  ' + t);
  console.error('\nOhne sie liegt die Tabelle offen, sobald sie ueber die Data API erreichbar ist.');
  console.error('Nachtragen als neue Migration, nie durch Aenderung einer bestehenden.');
  process.exit(1);
}
