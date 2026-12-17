// Jede Route prueft die Anmeldung, bevor sie etwas tut. Befund N13 der
// Sicherheitspruefung vom 2026-10-20.
//
// Die Mandantentrennung haengt an RLS, und RLS greift nur mit dem Token des
// Nutzers. Das holt `clientFuerAnfrage` (lib/server/supabase.ts). Eine Route,
// die es nie ruft, ist offen, sobald sie etwas tut, das RLS nicht schuetzt:
// rechnen, ein Modell rufen, nach aussen fragen. Bis hierher hat das nur die
// Gewohnheit gehalten; `tests/vertrag.test.ts` zaehlt die Routen, prueft aber
// nicht, was sie tun.
//
// Gemessen wird je Methode und nicht je Datei: eine Datei mit GET und POST,
// von denen nur GET prueft, faellt sonst durch. Kommentare zaehlen nicht --
// `app/api/abmeldung/route.ts` nennt `clientFuerAnfrage` im Kopf, ruft es
// aber absichtlich nicht.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const WURZEL = 'app/api';

/**
 * Die Wege, die ohne Anmeldung gehen muessen, weil sie sie erst herstellen
 * oder beenden. Je Eintrag Datei und Methode. Wer hier etwas ergaenzt,
 * schreibt den Grund dazu.
 */
const OHNE_ANMELDUNG: Record<string, string> = {
  // Die Anmeldung selbst: davor gibt es kein Token.
  'app/api/anmeldung/route.ts POST': 'meldet an',
  // Das Token ist abgelaufen, der Schein holt ein neues.
  'app/api/anmeldung/erneuern/route.ts POST': 'erneuert',
  // Ein abgelaufenes Token ist hier der Fall, in dem der Schein gebraucht wird.
  'app/api/abmeldung/route.ts POST': 'meldet ab',
  // Die Testsitzung, nur unter `next dev` (lib/server/sitzung.ts).
  'app/api/sitzung/route.ts POST': 'Testsitzung',
};

// HEAD und OPTIONS seit dem 2026-10-22: eine offene Route mit einer dieser
// Methoden fiel vorher nicht auf (Befund 11 der zweiten Sicherheitspruefung).
const METHODEN = 'GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS';
const METHODE = new RegExp(`export\\s+(?:async\\s+)?function\\s+(${METHODEN})\\b`);

/**
 * So beginnt jede Methode, die prueft: das Ergebnis gelesen und bei null
 * abgesagt. Ein Aufruf, dessen Ergebnis niemand ansieht, prueft nichts.
 */
const PRUEFUNG = /const\s+(\w+)\s*=\s*await\s+clientFuerAnfrage\s*\(\s*anfrage\s*\)\s*;\s*if\s*\(\s*!\s*\1\s*\)\s*return\s+antwortNichtAngemeldet\s*\(/;

function ohneKommentare(quelle: string): string {
  return quelle.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** Ohne den Inhalt von Zeichenketten: der Name in einem Text prueft nichts. */
function ohneZeichenketten(quelle: string): string {
  return quelle.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, "''");
}

function routendateien(ordner = WURZEL): string[] {
  const gefunden: string[] = [];
  for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
    const voll = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) gefunden.push(...routendateien(voll));
    else if (eintrag.name === 'route.ts' || eintrag.name === 'route.tsx') gefunden.push(voll);
  }
  return gefunden.sort();
}

/**
 * Je Methode der Datei: ob sie mit der Pruefung beginnt. Gemeint ist: das
 * erste `await` im Rumpf ist `clientFuerAnfrage(anfrage)`, und sein Ergebnis
 * fuehrt bei null zu `antwortNichtAngemeldet`. Seit dem 2026-10-22; vorher
 * genuegte, dass der Name irgendwo im Rumpf stand.
 */
function methodenMitPruefung(datei: string): { methode: string; prueft: boolean }[] {
  const quelle = ohneZeichenketten(ohneKommentare(readFileSync(datei, 'utf8')));
  return quelle
    // Ohne Fanggruppe: `split` reichte sie sonst als eigene Teile durch.
    .split(new RegExp(`(?=export\\s+(?:async\\s+)?function\\s+(?:${METHODEN})\\b)`))
    // Nach Inhalt und nicht mit `slice(1)`: beginnt die Datei mit der
    // Methode, ist schon der erste Teil eine. So am 2026-10-21 bei der
    // Gegenprobe mit einer offenen Route ohne Importe durchgefallen.
    .filter((teil) => METHODE.test(teil))
    .map((teil) => ({
      methode: (teil.match(METHODE) as RegExpMatchArray)[1] as string,
      prueft: (() => {
        const erstes = teil.search(/\bawait\b/);
        const treffer = PRUEFUNG.exec(teil);
        return treffer !== null && treffer.index + treffer[0].indexOf('await') === erstes;
      })(),
    }));
}

describe('Jede Route prueft die Anmeldung', () => {
  const dateien = routendateien();
  const methoden = dateien.flatMap((d) => methodenMitPruefung(d).map((m) => ({ ...m, schluessel: `${d} ${m.methode}` })));

  it('findet ueberhaupt Routen', () => {
    // Ohne diese Zusage waere ein leerer Baum gruen (ADR 0013).
    expect(methoden.length).toBeGreaterThan(50);
  });

  it('jede Methode ruft clientFuerAnfrage, ausser den genannten', () => {
    const offen = methoden.filter((m) => !m.prueft && !(m.schluessel in OHNE_ANMELDUNG)).map((m) => m.schluessel);
    expect(offen, 'Diese Routen rufen clientFuerAnfrage nicht. Pruefen, oder mit Grund in OHNE_ANMELDUNG').toEqual([]);
  });

  it('die Ausnahmen gibt es noch und sie pruefen wirklich nicht', () => {
    // Eine Ausnahme, die nicht mehr gebraucht wird, ist eine offene Tuer fuer
    // die naechste Route unter demselben Namen.
    const ohne = new Set(methoden.filter((m) => !m.prueft).map((m) => m.schluessel));
    expect(Object.keys(OHNE_ANMELDUNG).filter((s) => !ohne.has(s))).toEqual([]);
  });

  it('keine Methode wird so ausgefuehrt, dass diese Pruefung sie nicht sieht', () => {
    // `export const GET = ...` oder `export { GET } from ...` liest der
    // Vergleich oben nicht. Statt still durchzulassen: ablehnen.
    const verdeckt = dateien.filter((d) =>
      new RegExp(`export\\s+(?:const|let|var)\\s+(?:${METHODEN})\\b|export\\s*\\{[^}]*\\b(?:${METHODEN})\\b[^}]*\\}`)
        .test(ohneKommentare(readFileSync(d, 'utf8'))));
    expect(verdeckt).toEqual([]);
  });
});
