// Welche Datenbank ein Skript gleich beschreibt. ADR 0450, Punkt 7; Issue #1425.
//
// Seit dem Testnutzer-Start gibt es zwei gehostete Datenbanken (ADR 0017,
// ADR 0450): die Uebungsdatenbank, in der wir Konten leeren und Testlaeufe
// fahren, und die Datenbank der Tester, in der fremde Vermieter mit echten
// Unterlagen arbeiten. Bis hierher prueften die Skripte nur, ob die CLI und
// .env dasselbe Projekt meinen. Das schuetzt vor einem Versehen zwischen
// beiden, aber nicht davor, dass beide auf die falsche zeigen.
//
// Jedes Skript, das schreibt, ruft deshalb vor dem ersten Schreiben
// `pruefeSchreibziel`. Es nennt das Ziel mit Namen und bricht ab:
//   - gegen die Datenbank der Tester ohne `--testerdatenbank` im Aufruf,
//   - gegen die Datenbank der Tester ueberhaupt, wenn das Skript dort nie
//     etwas zu suchen hat (`nieTester`, etwa die Testbestaende),
//   - gegen ein gehostetes Projekt, das in supabase/projekte.json nicht steht.
//
// Welches Projekt welches ist, steht in supabase/projekte.json und nicht in
// .env: .env ist je Rechner, die Zuordnung soll fuer alle gelten. Die
// Kennungen sind keine Geheimnisse, sie stehen in jeder Projektadresse.

import { readFileSync } from 'node:fs';

export const SCHALTER = '--testerdatenbank';

/** Rechnernamen, unter denen nur eine Datenbank auf diesem Rechner antwortet. */
const LOKAL = new Set(['localhost', '127.0.0.1', '[::1]', '::1', '0.0.0.0', 'host.docker.internal']);

/**
 * Die Kennung eines gehosteten Projekts aus seiner Adresse.
 *
 * `null` heisst: die lokale Datenbank, auf diesem Rechner oder im Lauf der CI.
 * Jede andere Adresse, die nicht `<kennung>.supabase.co` ist, kommt als
 * `adresse:<rechnername>` zurueck und gilt damit als unbekanntes Projekt. Bis
 * zum 2026-11-04 galt sie als lokal und war erlaubt; eine eigene Domain der
 * Datenbank der Tester waere so an der Wache vorbeigekommen (#1425,
 * Durchsicht vom 2026-11-04, Befund 5). Eine Adresse, die sich nicht lesen
 * laesst, ist ebenfalls unbekannt.
 */
export function projektDerAdresse(url) {
  let rechner;
  try {
    rechner = new URL(url).hostname.toLowerCase();
  } catch {
    return 'adresse:unlesbar';
  }
  const kennung = /^([a-z0-9]+)\.supabase\.(?:co|in)$/.exec(rechner)?.[1];
  if (kennung) return kennung;
  return LOKAL.has(rechner) ? null : `adresse:${rechner}`;
}

/** supabase/projekte.json unter der Wurzel des Repositorys. */
export function ladeProjekte(wurzel) {
  return JSON.parse(readFileSync(`${wurzel}/supabase/projekte.json`, 'utf8'));
}

/**
 * Was hinter einer Kennung steht.
 *
 * `null` als Kennung heisst: keine gehostete Adresse, also die lokale
 * Datenbank der CLI oder des Laufs. Die darf jedes Skript beschreiben.
 */
export function ziel(projekt, projekte) {
  if (!projekt) return { art: 'lokal', name: 'die lokale Datenbank' };
  if (projekte.tester && projekt === projekte.tester) return { art: 'tester', name: 'die Datenbank der Tester' };
  if (projekte.uebung && projekt === projekte.uebung) return { art: 'uebung', name: 'die Uebungsdatenbank' };
  return { art: 'unbekannt', name: `ein unbekanntes Projekt (${projekt})` };
}

/**
 * Ob geschrieben werden darf, als Satz fuer die Konsole. Rein, damit es sich
 * pruefen laesst: `pruefeSchreibziel` unten ruft es und bricht ab.
 *
 * Antwort `{ erlaubt, satz }`. `satz` nennt immer das Ziel.
 */
export function bewerteZiel(projekt, projekte, argumente, { nieTester = false } = {}) {
  const z = ziel(projekt, projekte);
  const kennung = projekt ? ` (${projekt})` : '';
  if (z.art === 'unbekannt') {
    return {
      erlaubt: false,
      satz: `Ziel: ${z.name}. Es steht nicht in supabase/projekte.json. Nichts geschrieben.`,
    };
  }
  if (z.art === 'tester' && nieTester) {
    return {
      erlaubt: false,
      satz: `Ziel: ${z.name}${kennung}. Dieses Skript schreibt dort nie. Nichts geschrieben.`,
    };
  }
  if (z.art === 'tester' && !argumente.includes(SCHALTER)) {
    return {
      erlaubt: false,
      satz: `Ziel: ${z.name}${kennung}. Dort arbeiten Tester mit echten Unterlagen; `
        + `nur mit ${SCHALTER} im Aufruf. Nichts geschrieben.`,
    };
  }
  return { erlaubt: true, satz: `Ziel: ${z.name}${kennung}.` };
}

/**
 * Nennt das Ziel und beendet den Prozess, wenn nicht geschrieben werden darf.
 *
 * `projekt` ist die Kennung, gegen die das Skript schreibt: aus der Adresse
 * in .env (`projektDerAdresse`) oder, wo es ueber die CLI schreibt, aus
 * supabase/.temp/project-ref.
 */
export function pruefeSchreibziel({ projekt, wurzel, argumente, nieTester = false }) {
  const urteil = bewerteZiel(projekt ?? null, ladeProjekte(wurzel), argumente, { nieTester });
  if (!urteil.erlaubt) {
    console.error(urteil.satz);
    process.exit(1);
  }
  console.log(urteil.satz);
}
