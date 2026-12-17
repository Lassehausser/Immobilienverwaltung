#!/usr/bin/env node
/* Welche Nummern sind vergeben — auch auf Zweigen, die noch niemand
 * zusammengefuehrt hat?
 *
 * Das Problem, das dieses Skript loest: eine ADR- oder Migrationsnummer wird
 * beim Anlegen der Datei vergeben, also beim Abzweigen. Entschieden wird beim
 * Zusammenfuehren. Dazwischen liegen Stunden bis Tage, und in dieser Zeit
 * weiss niemand, was die andere Person gerade belegt hat.
 *
 * Git meldet diese Kollision NICHT. Zwei Dateien mit derselben Nummer in
 * verschiedenen Ordnern sind fuer Git zwei verschiedene Dateien; sie fuehren
 * ohne Rueckfrage zusammen. Bei Migrationen ist das still und schaedlich:
 * Supabase merkt sich die Nummer, nicht den Dateinamen, und ueberspringt
 * fremde Schritte, die es fuer erledigt haelt.
 *
 * Die Antwort ist nicht Absprache, sondern eine gemeinsame Tafel. Und die
 * gibt es schon: **der Server**. Jeder Zweig, den jemand schiebt, ist dort
 * sichtbar. Dieses Skript liest alle Zweige und sagt, was belegt ist.
 *
 *   node scripts/nummern.mjs              was ist vergeben, und von wem
 *   node scripts/nummern.mjs --naechste   die naechste freie Nummer
 *   node scripts/nummern.mjs --pruefe     bricht ab, wenn hier eine Nummer
 *                                         liegt, die anderswo schon vergeben ist
 *   node scripts/nummern.mjs --baum       bricht ab, wenn im eigenen Baum eine
 *                                         Nummer zweimal liegt; ohne Netz
 *
 * `--pruefe` ist fuer den pre-commit-Hook gedacht. Es fragt vorher beim
 * Server nach; ohne Netz meldet es das und laesst durch, statt zu blockieren.
 */

import { execSync } from 'node:child_process';

const ARG = new Set(process.argv.slice(2));
const NUR_PRUEFEN = ARG.has('--pruefe');
const NUR_NAECHSTE = ARG.has('--naechste');
const NUR_BAUM = ARG.has('--baum');

/* Keine Nummernbereiche je Person. Am 2026-09-09 erwogen und verworfen: die
 * Nummernfolge bliebe fortlaufend, und dieses Skript reicht. Wer es doch
 * einmal braucht, braucht dann auch eine ADR dazu. */

function sh(befehl, still = false) {
  try {
    return execSync(befehl, { encoding: 'utf8', stdio: still ? ['ignore', 'pipe', 'ignore'] : undefined });
  } catch {
    return null;
  }
}

/** Alle Zweige auf dem Server, plus der eigene Arbeitsstand. */
function zweige() {
  const roh = sh('git for-each-ref --format="%(refname:short)" refs/remotes/origin', true);
  if (roh === null) return [];
  return roh
    .split('\n')
    .map((z) => z.trim())
    .filter((z) => z && !z.endsWith('/HEAD'));
}

/** Nummern aus einem Baum: { adr: Map<nr, pfad>, migration: Map<nr, pfad> } */
function nummernIn(ref) {
  const roh = ref === null
    ? sh('git ls-files -- docs/entscheidungen supabase/migrations', true)
    : sh(`git ls-tree -r --name-only ${ref} -- docs/entscheidungen supabase/migrations`, true);
  if (roh === null) return { adr: new Map(), migration: new Map() };

  const adr = new Map();
  const migration = new Map();
  for (const pfad of roh.split('\n')) {
    let m = pfad.match(/^docs\/entscheidungen\/.*\/(\d{4})-.*\.md$/);
    if (m) { adr.set(Number(m[1]), pfad); continue; }
    m = pfad.match(/^supabase\/migrations\/(\d{4})_.*\.sql$/);
    if (m) migration.set(Number(m[1]), pfad);
  }
  return { adr, migration };
}

/** Sammelt ueber alle Zweige: Map<nummer, Set<zweig>> je Art. */
function tafel(refs) {
  const gesammelt = { adr: new Map(), migration: new Map() };
  for (const ref of refs) {
    const { adr, migration } = nummernIn(ref);
    for (const [art, karte] of [['adr', adr], ['migration', migration]]) {
      for (const nr of karte.keys()) {
        if (!gesammelt[art].has(nr)) gesammelt[art].set(nr, new Set());
        gesammelt[art].get(nr).add(ref.replace(/^origin\//, ''));
      }
    }
  }
  return gesammelt;
}

const ARTNAME = { adr: 'Entscheidung', migration: 'Migration' };

// --- Modus: Baum ------------------------------------------------------------
//
// Nur der eigene Baum, kein Server. Die Pruefung oben fragt, ob eine NEUE
// Nummer auf einem anderen Zweig belegt ist, und ueberspringt alles, was auf
// `main` schon steht. Nach dem Zusammenfuehren zweier Zweige mit derselben
// Nummer liegen beide Dateien nebeneinander auf `main`, und dann prueft das
// niemand mehr. `nummernIn` sieht das nicht einmal: eine Map je Nummer
// behaelt nur den letzten Pfad. Deshalb hier eine eigene Zaehlung, gedacht
// fuer die CI auf jedem Stand, auch auf `main`.
if (NUR_BAUM) {
  const roh = sh('git ls-files -- docs/entscheidungen supabase/migrations', true) ?? '';
  const je = { adr: new Map(), migration: new Map() };
  for (const pfad of roh.split('\n')) {
    let m = pfad.match(/^docs\/entscheidungen\/.*\/(\d{4})-.*\.md$/);
    let art = 'adr';
    if (!m) { m = pfad.match(/^supabase\/migrations\/(\d{4})_.*\.sql$/); art = 'migration'; }
    if (!m) continue;
    const nr = Number(m[1]);
    if (!je[art].has(nr)) je[art].set(nr, []);
    je[art].get(nr).push(pfad);
  }
  const doppelt = [];
  for (const art of ['adr', 'migration']) {
    for (const [nr, pfade] of je[art]) {
      if (pfade.length > 1) doppelt.push({ art, nr, pfade });
    }
  }
  if (doppelt.length === 0) {
    console.log(`Nummern: keine doppelt im Baum (${je.adr.size} Entscheidungen, ${je.migration.size} Migrationen).`);
    process.exit(0);
  }
  console.error('\nNummer im Baum doppelt vergeben:\n');
  for (const d of doppelt) {
    console.error(`  ${ARTNAME[d.art]} ${String(d.nr).padStart(4, '0')}`);
    for (const p of d.pfade) console.error(`    ${p}`);
    console.error('');
  }
  console.error('Bei Migrationen ueberspringt Supabase den zweiten Schritt stillschweigend:');
  console.error('es merkt sich die Nummer, nicht den Dateinamen. Siehe Issue #21.');
  process.exit(1);
}

// ---------------------------------------------------------------------------

const geholt = sh('git fetch origin --quiet --prune', true);
if (geholt === null) {
  console.log('Kein Zugriff auf den Server. Die Auskunft beruht auf dem letzten');
  console.log('bekannten Stand und kann veraltet sein.');
}

const refs = zweige();
if (refs.length === 0) {
  console.log('Keine Zweige auf dem Server gefunden.');
  process.exit(0);
}

const t = tafel(refs);
const hier = nummernIn(null);

// --- Modus: naechste freie Nummer -----------------------------------------
//
// Die Nummer nach der hoechsten, nicht die erste Luecke (#1058). Luecken sind
// absichtlich frei: eine zurueckgezogene Entscheidung, eine Migration, die nie
// gebaut wurde. Wer sie fuellt, ordnet eine neue Migration VOR schon
// eingespielte, und `db push` verweigert sich dann (ABLAUF.md, 2026-09-08).
// Mitgezaehlt wird auch der eigene Baum: eine hier angelegte, noch nicht
// geschobene Nummer ist auf dem Server unsichtbar, aber schon vergeben.
if (NUR_NAECHSTE) {
  const luecken = [];
  for (const art of ['adr', 'migration']) {
    const belegt = new Set([...t[art].keys(), ...hier[art].keys()]);
    const hoechste = Math.max(0, ...belegt);
    console.log(`${ARTNAME[art].padEnd(14)} naechste freie Nummer: ${String(hoechste + 1).padStart(4, '0')}`);
    const frei = [];
    for (let nr = 1; nr < hoechste; nr++) if (!belegt.has(nr)) frei.push(String(nr).padStart(4, '0'));
    if (frei.length) luecken.push(`${ARTNAME[art]}: ${frei.join(', ')}`);
  }
  console.log('');
  if (luecken.length) {
    console.log('Luecken, nicht nehmen:');
    for (const l of luecken) console.log(`  ${l}`);
    console.log('');
  }
  console.log('Gilt fuer den Server und diesen Baum. Wer eine Nummer nimmt und den');
  console.log('Zweig noch nicht geschoben hat, ist fuer alle anderen unsichtbar —');
  console.log('deshalb den Zweig sofort schieben, notfalls leer.');
  process.exit(0);
}

// --- Modus: pruefen --------------------------------------------------------
if (NUR_PRUEFEN) {
  const eigenerZweig = (sh('git branch --show-current', true) || '').trim();

  /* Nur was NEU ist, kann kollidieren. Eine Nummer, die schon auf `main`
   * steht, ist entschieden — dass ein alter Zweig dort eine andere Datei
   * liegen hat, ist dessen Problem und nicht meines. */
  const aufMain = nummernIn('origin/main');

  /* Zweige, die vollstaendig in `main` stecken, sind erledigt und belegen
   * nichts mehr. Ohne diesen Filter meldet die Pruefung liegengebliebene
   * Zweige von vorletzter Woche. */
  const lebendig = refs.filter((ref) => {
    if (ref === 'origin/main') return false;
    return sh(`git merge-base --is-ancestor ${ref} origin/main`, true) === null;
  });

  const fehler = [];
  for (const art of ['adr', 'migration']) {
    for (const [nr, pfad] of hier[art]) {
      if (aufMain[art].has(nr)) continue; // schon entschieden
      const fremde = [];
      for (const ref of lebendig) {
        const kurz = ref.replace(/^origin\//, '');
        if (kurz === eigenerZweig) continue;
        const dort = nummernIn(ref)[art].get(nr);
        if (dort === undefined) continue;
        if (dort === pfad) continue; // dieselbe Datei, kein Streit
        if (aufMain[art].has(nr)) continue;
        fremde.push({ zweig: kurz, pfad: dort });
      }
      if (fremde.length) fehler.push({ art, nr, pfad, fremde });
    }
  }

  if (fehler.length === 0) {
    console.log(`Nummern: keine Kollision mit ${refs.length} Zweigen auf dem Server.`);
    process.exit(0);
  }

  console.error('\nNummer doppelt vergeben:\n');
  for (const f of fehler) {
    console.error(`  ${ARTNAME[f.art]} ${String(f.nr).padStart(4, '0')}`);
    console.error(`    hier:    ${f.pfad}`);
    for (const z of f.fremde) {
      console.error(`    dort:    ${z.pfad}   (Zweig ${z.zweig})`);
    }
    console.error('');
  }
  console.error('Git meldet das beim Zusammenfuehren NICHT — zwei Dateien mit derselben');
  console.error('Nummer in verschiedenen Ordnern sind fuer Git zwei verschiedene Dateien.');
  console.error('Bei Migrationen ueberspringt Supabase den fremden Schritt stillschweigend.');
  console.error('');
  console.error('Naechste freie Nummer:  node scripts/nummern.mjs --naechste');
  process.exit(1);
}

// --- Modus: Auskunft -------------------------------------------------------
console.log(`Nummern ueber ${refs.length} Zweige auf dem Server.\n`);

for (const art of ['adr', 'migration']) {
  const belegt = [...t[art].entries()].sort((a, b) => a[0] - b[0]);
  const doppelt = belegt.filter(([, zw]) => zw.size > 1 && !zw.has('main'));
  const hoechste = belegt.length ? belegt[belegt.length - 1][0] : 0;

  console.log(`${ARTNAME[art]}en: ${belegt.length} vergeben, hoechste ${String(hoechste).padStart(4, '0')}`);

  const nurZweig = belegt.filter(([, zw]) => !zw.has('main'));
  if (nurZweig.length) {
    console.log('  noch nicht zusammengefuehrt:');
    for (const [nr, zw] of nurZweig) {
      console.log(`    ${String(nr).padStart(4, '0')}  ${[...zw].join(', ')}`);
    }
  }

  if (doppelt.length) {
    console.log('  DOPPELT VERGEBEN:');
    for (const [nr, zw] of doppelt) {
      console.log(`    ${String(nr).padStart(4, '0')}  ${[...zw].join('  gegen  ')}`);
    }
  }
  console.log('');
}

const irgendwoDoppelt =
  [...t.adr.values()].some((z) => z.size > 1 && !z.has('main')) ||
  [...t.migration.values()].some((z) => z.size > 1 && !z.has('main'));

if (irgendwoDoppelt) {
  console.log('Mindestens eine Nummer ist doppelt vergeben. Wer zuerst zusammenfuehrt,');
  console.log('behaelt sie; die andere Seite muss umnummerieren, samt aller Verweise.');
} else {
  console.log('Keine Nummer doppelt vergeben.');
}
