#!/usr/bin/env node
// Zweite Schicht fuer die harten Regeln 2, 4 und 7 aus AGENTS.md, dazu die
// Grenze zwischen Oberflaeche und Schluesselraum nach ADR 0045, seit dem
// 2026-09-14 die Bytes selbst: keine rohen Steuerzeichen in einer Textdatei,
// und seit dem 2026-10-18 der eine Ort fuer Modellaufrufe (ADR 0400).
//
// Die erste Schicht ist .claude/hooks/wache.mjs. Sie haengt an den Werkzeugen
// Edit, Write und MultiEdit und sieht deshalb nichts, was ueber die
// Kommandozeile geschrieben wird. Diese Pruefung sieht das Ergebnis und muss
// nicht erraten, womit es entstanden ist. Siehe ADR 0033, gleiche Bauart wie
// scripts/adr-unveraendert.mjs nach ADR 0023.
//
// Aufruf:
//   node scripts/pruefe-harte-regeln.mjs          vorgemerkte Dateien (pre-commit)
//   node scripts/pruefe-harte-regeln.mjs --alle   Regel 2 ueber den ganzen Baum,
//                                                 Bytes ueber jede versionierte
//                                                 Datei (CI und pre-push)
//   node scripts/pruefe-harte-regeln.mjs <pfad>   eine Datei im Arbeitsbaum
//                                                 (Werkzeug-Hook)
//   node scripts/pruefe-harte-regeln.mjs --text <pfad> <inhalt von stdin>
//                                                 dieselbe Pruefung ohne Datei,
//                                                 fuer tests/harte-regeln.test.ts
//
// Exit 0 = in Ordnung, Exit 1 = Verstoss (Grund nach stderr).

import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

// Diese Liste steht nur hier. .claude/hooks/wache.mjs hatte bis zum 2026-09-01
// eine zweite Fassung davon und ruft seitdem dieses Skript mit dem Pfad der
// gerade geschriebenen Datei auf. Wer eine Zeile ergaenzt, ergaenzt sie an
// dieser einen Stelle. Siehe ADR 0033, Folgen.
const VERBOTENE_PAKETE = [
  'react', 'react-dom', 'next', '@supabase', 'fs', 'child_process',
  'path', 'os', 'http', 'https', 'net', 'crypto', 'worker_threads',
];
const VERBOTENE_AUFRUFE = ['fetch(', 'process.env', 'globalThis.process'];

const RECHENKERN = /^lib\/abrechnung\/.+\.(m?[jt]sx?)$/;
const MIGRATION = /^supabase\/migrations\/.+\.sql$/;
const QUELLDATEI = /\.(m?[jt]sx?)$/;

// --- Grenze zwischen Oberflaeche und Schluesselraum, ADR 0045 --------------
//
// Geltungsbereich ist ausschliesslich app/ und lib/, also der Code, der
// gebaut und ausgeliefert wird. scripts/, tests/ und die Konfigurationen am
// Wurzelverzeichnis lesen zu Recht .env; waeren sie mit drin, waere die
// Pruefung am ersten Tag rot und damit wertlos.
const GEBAUT = /^(app|lib)\/.+\.(m?[jt]sx?)$/;
const SCHLUESSELRAUM = /^lib\/server\//;
const OBERFLAECHE = /^app\//;
const DURCHREICHE = /^app\/api\//;

/** Was die Oberflaeche nicht unmittelbar importieren darf. */
const NICHT_AUS_DER_OBERFLAECHE = [
  ['lib/server/', 'haelt Schluessel und Datenbankzugang'],
  ['lib/beleg/', 'laeuft serverseitig, node:zlib gibt es im Browser nicht'],
  ['lib/abrechnung/', 'der Rechenkern wird ueber lib/rechnen.ts erreicht'],
];

/** Was eine Durchreiche unter app/api/ importieren darf. */
const DURCHREICHE_ERLAUBT = /^(next(\/|$)|lib\/server\/)/;

const ARGUMENT = process.argv[2];
const NUR_ALLE = ARGUMENT === '--alle';
// Inhalt von stdin statt aus einer Datei. Nur dafuer da, dass
// tests/harte-regeln.test.ts die Pruefungen ausloesen kann, ohne echte
// Verstoesse in den Baum zu legen: eine Datei app/verstoss.tsx waere selbst
// ein Verstoss und wuerde jede andere Pruefung mitreissen.
const NUR_TEXT = ARGUMENT === '--text';
const TEXTPFAD = NUR_TEXT ? process.argv[3] : null;
// Eine einzelne Datei aus dem Arbeitsbaum. Diesen Weg nimmt
// .claude/hooks/wache.mjs: der Werkzeug-Hook prueft, was gerade geschrieben
// wurde, und das ist noch nicht vorgemerkt. Regel 4 und Regel 7 braucht er
// hier nicht, die entscheidet er vorher am Pfad allein.
const EINZELPFAD = ARGUMENT && !NUR_ALLE && !NUR_TEXT ? ARGUMENT : null;
const fehler = [];

// --- Rohe Steuerzeichen in einer Textdatei ---------------------------------
//
// Anlass: am 2026-09-12 kam mit einem Commit ein rohes NUL-Byte in
// app/anbindung/mock.ts, mitten in eine Zeichenklasse, wo \x00 gemeint war.
// Es stand vierzig Stunden auf main, ohne dass etwas rot wurde. Fuer file(1)
// und grep(1) war die Datei damit binaer: jede Textsuche ueber app/ ging
// still an ihr vorbei und meldete null Treffer statt eines Fehlers. Git
// selbst schlaegt nicht an, weil seine Binaererkennung nur die ersten 8000
// Bytes ansieht und das Byte bei 33349 lag. Siehe PR #83.
//
// Diese Pruefung ist die einzige hier, die nicht nur app/ und lib/ ansieht:
// ein solches Byte in scripts/, tests/ oder docs/ macht dieselbe Datei
// unauffindbar. Geprueft werden deshalb alle vorgemerkten Dateien und unter
// --alle alles, was versioniert ist.
//
// Erlaubt sind Tabulator, Zeilenumbruch und Wagenruecklauf. Alles andere
// unter 0x20 und dazu 0x7F ist in einer Textdatei ein Versehen. Heute traegt
// keine versionierte Datei ausser app/favicon.ico ein solches Byte — die
// Pruefung ist vom ersten Tag an gruen und schwaecht nichts ab.
const BINAERDATEI =
  /\.(ico|png|jpe?g|gif|webp|avif|pdf|woff2?|ttf|otf|eot|zip|gz|tgz|mp[34]|wav|mov|webm)$/i;
const ERLAUBTE_STEUERBYTES = new Set([0x09, 0x0a, 0x0d]);

/** Zeile und Spalte einer Byte-Stelle, damit die Meldung hinfuehrt. */
function stelle(roh, index) {
  let zeile = 1;
  let zeilenanfang = 0;
  for (let i = 0; i < index; i++) {
    if (roh[i] === 0x0a) {
      zeile += 1;
      zeilenanfang = i + 1;
    }
  }
  return { zeile, spalte: index - zeilenanfang + 1 };
}

/**
 * Braucht die rohen Bytes und nicht den dekodierten Text: wer die Datei erst
 * als utf8 liest, bekommt aus jedem unerlaubten Byte ein Zeichen und sieht
 * genau das nicht mehr, worum es geht.
 */
function pruefeBytes(pfad, roh) {
  if (BINAERDATEI.test(pfad)) return;
  for (let i = 0; i < roh.length; i += 1) {
    const byte = roh[i];
    if (byte >= 0x20 && byte !== 0x7f) continue;
    if (ERLAUBTE_STEUERBYTES.has(byte)) continue;
    const { zeile, spalte } = stelle(roh, i);
    const name = `0x${byte.toString(16).padStart(2, '0').toUpperCase()}`;
    fehler.push(
      `${pfad} enthaelt ein rohes Steuerzeichen: ${name} in Zeile ${zeile}, ` +
        `Spalte ${spalte} (Byte ${i} von ${roh.length}).\n` +
        '  In einer Textdatei ist das ein Versehen. Meist war eine Escape-Sequenz\n' +
        '  gemeint, die beim Schreiben ausgewertet statt abgelegt wurde: schreibe\n' +
        `  \\x${byte.toString(16).padStart(2, '0')} als vier Zeichen, nicht das Byte selbst.\n` +
        '  Folge sonst: file(1) und grep(1) halten die ganze Datei fuer binaer und\n' +
        '  ueberspringen sie still. Git meldet nichts, es sieht nur die ersten\n' +
        '  8000 Bytes.',
    );
    // Eine Meldung je Datei genuegt, die zweite sagt dasselbe.
    return;
  }
}

// --- Regel 2: der Rechenkern hat keine Abhaengigkeiten ---------------------

/**
 * Sammelt erst alle Modulangaben ein und vergleicht dann. Eine Textsuche nach
 * "from '<modul>" liesse den Import ohne node:-Praefix, den
 * Nebenwirkungsimport ohne from und den dynamischen import() durch.
 */
function angaben(inhalt) {
  const muster = /(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]([^'"]+)['"]/g;
  return [...inhalt.matchAll(muster)].map((m) => m[1]);
}

/**
 * Wohin eine Modulangabe im Repository zeigt, oder null bei einem Paket.
 * Deckt beide Schreibweisen ab: "@/lib/server/x" und "../server/x".
 */
function zielImRepo(pfad, angabe) {
  if (angabe.startsWith('@/')) return angabe.slice(2);
  if (angabe.startsWith('.')) return join(dirname(pfad), angabe);
  return null;
}

function verbotenes(inhalt) {
  const gesammelt = new Set();
  for (const angabe of angaben(inhalt)) {
    const ohnePraefix = angabe.replace(/^node:/, '');
    gesammelt.add(
      ohnePraefix.startsWith('@')
        ? ohnePraefix.split('/').slice(0, 2).join('/')
        : ohnePraefix.split('/')[0],
    );
  }
  return [
    ...[...gesammelt].filter((paket) =>
      VERBOTENE_PAKETE.some((v) => paket === v || paket.startsWith(v + '/')),
    ),
    ...VERBOTENE_AUFRUFE.filter((a) => inhalt.includes(a)),
  ];
}

function pruefeRechenkern(pfad, inhalt) {
  const treffer = verbotenes(inhalt);
  if (!treffer.length) return;
  fehler.push(
    `${pfad} liegt im Rechenkern und darf keine externen Abhaengigkeiten haben ` +
      `(AGENTS.md Regel 2). Gefunden: ${treffer.join(', ')}.\n` +
      '  Verlagere den Zugriff in die aufrufende Schicht und uebergib reine Daten.',
  );
}

// --- ADR 0045, Pruefung 1: Geheimnisse nur im Schluesselraum ---------------
//
// Die wichtigste der drei. Was unter app/ liegt, kann im Browser landen, und
// ein Schluessel in einer ausgelieferten Datei ist oeffentlich. Next.js
// entscheidet das an einer Zeile am Dateikopf; eine Zeile ist keine Grenze.
//
// Eine Ausnahme, seit die Oberflaeche im Repository liegt: Variablen mit dem
// Praefix NEXT_PUBLIC_ sind **per Definition** oeffentlich. Next.js setzt
// ihren Wert beim Bauen in das ausgelieferte Buendel ein; sie stehen dort
// im Klartext, ob diese Pruefung sie durchlaesst oder nicht. Eine Regel, die
// sie verbietet, schuetzt deshalb nichts und zwingt nur dazu, jede
// Schalterstellung ueber den Server zu holen. Was sie schuetzen soll — den
// Dienstschluessel, den Modellschluessel, die Zugangsdaten der Testbestaende —
// traegt dieses Praefix nicht und faellt weiterhin durch.
//
// Die Ausnahme gilt nur, wenn **jede** Fundstelle der Datei sie erfuellt.
// Eine Datei mit NEXT_PUBLIC_SUPABASE_URL und daneben SUPABASE_SERVICE_ROLE_KEY
// wird abgewiesen, und die Meldung nennt die Fundstelle ohne Praefix.

/** Jede Fundstelle von process.env samt dem Namen dahinter, falls lesbar. */
const ENV_ZUGRIFF = /\bprocess\.env\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*['"`]([^'"`]*)['"`]\s*\])?/g;

function pruefeGeheimnisse(pfad, inhalt) {
  if (SCHLUESSELRAUM.test(pfad)) return;
  // Der Rechenkern faellt schon unter Regel 2, dieselbe Zeile zweimal zu
  // melden hilft niemandem.
  if (RECHENKERN.test(pfad)) return;
  if (!/\bprocess\.env\b/.test(inhalt)) return;

  // Ein zusammengesetzter Name — process.env[`TESTBESTAND_${x}`] — ist hier
  // nicht lesbar und zaehlt deshalb als nicht oeffentlich. Lieber eine
  // Absage zu viel als ein Schluessel im Buendel.
  const namen = [...inhalt.matchAll(ENV_ZUGRIFF)].map((t) => {
    const name = t[1] ?? t[2] ?? null;
    // `process.env[`A_${x}_B`]` sieht wie ein Name aus und ist keiner. Was
    // eine Einsetzung enthaelt, gilt als nicht lesbar.
    return name !== null && name.includes('${') ? null : name;
  });
  const heikel = namen.filter((n) => n === null || !n.startsWith('NEXT_PUBLIC_'));
  if (heikel.length === 0) return;

  const genannt = heikel.filter((n) => n !== null);
  fehler.push(
    `${pfad} liest process.env und liegt nicht unter lib/server/ (ADR 0045).\n` +
      (genannt.length
        ? `  Gefunden: ${[...new Set(genannt)].join(', ')}.\n`
        : '  Der Name ist zusammengesetzt und hier nicht lesbar.\n') +
      '  Zugangsdaten werden ausschliesslich im Schluesselraum gelesen. Verlagere\n' +
      '  den Zugriff nach lib/server/ und uebergib das Ergebnis als Argument.\n' +
      '  Ausgenommen sind allein Variablen mit dem Praefix NEXT_PUBLIC_: sie\n' +
      '  stehen ohnehin im ausgelieferten Buendel.',
  );
}

// --- ADR 0045, Pruefung 2: die Oberflaeche kennt drei Tueren ---------------
//
// app/erfassung.tsx importiert heute genau lib/katalog, lib/modell und
// lib/rechnen. Ueber lib/rechnen erreicht sie den Rechenkern mittelbar, und
// das bleibt erlaubt: geprueft wird der unmittelbare Import.

function pruefeOberflaeche(pfad, inhalt) {
  if (!OBERFLAECHE.test(pfad)) return;
  // Die Durchreichen liegen unter app/ und duerfen lib/server/ gerade
  // importieren. Fuer sie gilt statt dessen die strengere Pruefung 3.
  if (DURCHREICHE.test(pfad)) return;
  for (const angabe of angaben(inhalt)) {
    const ziel = zielImRepo(pfad, angabe);
    if (!ziel) continue;
    const treffer = NICHT_AUS_DER_OBERFLAECHE.find(([ordner]) => ziel.startsWith(ordner));
    if (!treffer) continue;
    fehler.push(
      `${pfad} importiert "${angabe}" (ADR 0045).\n` +
        `  ${treffer[0]} ${treffer[1]}.\n` +
        '  Die Oberflaeche kennt lib/katalog.ts, lib/modell.ts und lib/rechnen.ts,\n' +
        '  dazu die Durchreichen unter app/api/.',
    );
  }
}

// --- ADR 0045, Pruefung 3: Durchreichen entscheiden nichts -----------------
//
// Bewusst keine Zeilenzahlgrenze: eine Route mit Groessenpruefung und
// Multipart hat schnell fuenfzig Zeilen und entscheidet trotzdem nichts.
// Gemessen wird, woher sie ihre Bausteine nimmt.

function pruefeDurchreiche(pfad, inhalt) {
  if (!DURCHREICHE.test(pfad)) return;
  for (const angabe of angaben(inhalt)) {
    const ziel = zielImRepo(pfad, angabe);
    const geprueft = ziel ?? angabe;
    if (DURCHREICHE_ERLAUBT.test(geprueft)) continue;
    fehler.push(
      `${pfad} importiert "${angabe}" (ADR 0045).\n` +
        '  Eine Durchreiche unter app/api/ nimmt die Anfrage entgegen, ruft genau\n' +
        '  eine Funktion aus lib/server/ und gibt deren Antwort zurueck. Erlaubt\n' +
        '  sind allein lib/server/ und next/. Verlagere die Logik nach lib/server/.',
    );
  }
}

// --- Modellaufrufe nur an einem Ort, ADR 0400 --------------------------------
//
// Alle Aufrufe des Lesemodells stehen in lib/server/modell.ts: dort sitzen
// der Server in der EU, die Wiederholung und die Grenze fuer Regel 3 (kein
// Modell rechnet). Zwei Messskripte rufen das Modell selbst auf und sind
// bekannt (Issue #1179, Punkt 3). Bis zum 2026-10-18 hielt das nur der
// Kommentar in modell.ts fest; ein dritter Aufruf waere still dazugekommen.
//
// Gesucht wird der Import des SDK und die Adresse des Anbieters in einer
// Zeichenkette, nicht das Wort "Mistral": das steht in Kommentaren und in
// Modellnamen und ruft nichts auf. Geprueft werden app/, lib/, components/
// und scripts/; tests/ nicht, ein Test, der das Modell aufriefe, liefe in der
// CI ohne Schluessel ohnehin nicht.

/** Wo ein Aufruf des Modells stehen darf, je mit Grund. */
const MODELL_ERLAUBT = new Map([
  ['lib/server/modell.ts', 'der eine Ort fuer Modellaufrufe im Produkt (ADR 0036)'],
  ['scripts/messe-extraktion.mjs', 'Messstrecke der Extraktion; .mjs, kann modell.ts nicht laden (ADR 0036)'],
  ['scripts/messe-einordnung.mjs', 'Messstrecke der Einordnung; .mjs, kann modell.ts nicht laden (Issue #1179)'],
]);
const MODELL_GEPRUEFT = /^(app|lib|components|scripts)\/.+\.(m?[jt]sx?)$/;
/** Die Adresse des Anbieters in einer Zeichenkette, etwa die Basis der Schnittstelle mit /v1/. */
const MODELL_ADRESSE = /['"`][^'"`\n]*\bmistral\.ai\b[^'"`\n]*['"`]/;

function pruefeModellaufruf(pfad, inhalt) {
  if (!MODELL_GEPRUEFT.test(pfad) || MODELL_ERLAUBT.has(pfad)) return;
  const sdk = angaben(inhalt).filter((a) => a === '@mistralai/mistralai' || a.startsWith('@mistralai/'));
  const adresse = MODELL_ADRESSE.test(inhalt);
  if (sdk.length === 0 && !adresse) return;
  fehler.push(
    `${pfad} ruft das Lesemodell auf (ADR 0400).\n` +
      `  Gefunden: ${[...new Set(sdk), ...(adresse ? ['die Adresse des Anbieters'] : [])].join(', ')}.\n` +
      '  Modellaufrufe stehen in lib/server/modell.ts; dort sitzen Server, Wiederholung\n' +
      '  und die Grenze, dass kein Modell rechnet (AGENTS.md Regel 3). Erlaubt sind\n' +
      `  daneben nur: ${[...MODELL_ERLAUBT.keys()].filter((p) => p !== 'lib/server/modell.ts').join(', ')}.`,
  );
}

// --- Kein Dienstschluessel im Code der Anwendung, ADR 0463 ----------------
//
// Jede Route arbeitet mit dem Zeichen des Angemeldeten, und die Trennung der
// Konten liegt in den Zugriffsregeln der Datenbank (ADR 0010). Der
// Dienstschluessel geht an ihnen vorbei. Bis zum 2026-11-04 nahm die Pruefung
// der Geheimnisse oben lib/server/ ausdruecklich aus, und eine einzige Zeile
// dort haette die Trennung fuer eine Route abgeschaltet, ohne dass etwas rot
// wurde (#1551). Jetzt gilt fuer app/, lib/ und components/ ohne Ausnahme:
// weder der Name des Schluessels noch die Rolle noch die Verwaltung der
// Anmeldung. Skripte und Tests liegen ausserhalb und duerfen ihn weiter.

const MIT_DIENSTSCHLUESSEL_GEPRUEFT = /^(app|lib|components)\/.+\.(m?[jt]sx?)$/;
const DIENSTSCHLUESSEL = /\bSUPABASE_SERVICE_ROLE_KEY\b|\bservice_role\b|\bauth\s*\.\s*admin\b/;

function pruefeDienstschluessel(pfad, inhalt) {
  if (!MIT_DIENSTSCHLUESSEL_GEPRUEFT.test(pfad)) return;
  const treffer = DIENSTSCHLUESSEL.exec(inhalt);
  if (!treffer) return;
  fehler.push(
    `${pfad} nennt den Dienstschluessel (${treffer[0]}), ADR 0463.\n` +
      '  Der Code der Anwendung arbeitet nur mit dem Zeichen des Angemeldeten; der\n' +
      '  Dienstschluessel ginge an den Zugriffsregeln vorbei und hoebe die Trennung\n' +
      '  der Konten auf. Was ihn braucht, gehoert in scripts/ oder tests/.',
  );
}

/** Alle Pruefungen, die sich an Pfad und Inhalt einer Datei entscheiden. */
function pruefeDatei(pfad, inhalt) {
  pruefeModellaufruf(pfad, inhalt);
  pruefeDienstschluessel(pfad, inhalt);
  if (RECHENKERN.test(pfad)) pruefeRechenkern(pfad, inhalt);
  if (!GEBAUT.test(pfad)) return;
  pruefeGeheimnisse(pfad, inhalt);
  pruefeOberflaeche(pfad, inhalt);
  pruefeDurchreiche(pfad, inhalt);
}

function alleDateien(verzeichnis) {
  if (!existsSync(verzeichnis)) return [];
  const treffer = [];
  for (const eintrag of readdirSync(verzeichnis, { withFileTypes: true })) {
    const pfad = join(verzeichnis, eintrag.name);
    if (eintrag.isDirectory()) treffer.push(...alleDateien(pfad));
    else if (QUELLDATEI.test(eintrag.name)) treffer.push(pfad);
  }
  return treffer;
}

// --- Vorgemerkte Aenderungen ------------------------------------------------

/** Was im Index steht, nicht was im Arbeitsbaum liegt. Committet wird der Index. */
function rohImIndex(pfad) {
  return execSync(`git show ":${pfad}"`, { stdio: ['ignore', 'pipe', 'ignore'] });
}

/** Alles, was versioniert ist — fuer die Bytepruefung unter --alle. */
function versioniert() {
  return execSync('git ls-files -z', { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .split('\0')
    .filter(Boolean);
}

function vorgemerkt() {
  const roh = execSync('git diff --cached --name-status -M --diff-filter=ACMDR').toString();
  const eintraege = [];
  for (const zeile of roh.split('\n')) {
    if (!zeile.trim()) continue;
    const teile = zeile.split('\t');
    const art = teile[0][0];
    if (art === 'R' || art === 'C') eintraege.push({ art, alt: teile[1], pfad: teile[2] });
    else eintraege.push({ art, alt: null, pfad: teile[1] });
  }
  return eintraege;
}

if (NUR_TEXT) {
  if (!TEXTPFAD) {
    console.error('--text braucht einen Pfad: --text app/beispiel.tsx < datei');
    process.exit(1);
  }
  const roh = readFileSync(0);
  pruefeBytes(TEXTPFAD, roh);
  pruefeDatei(TEXTPFAD, roh.toString('utf8'));
} else if (EINZELPFAD) {
  if (existsSync(EINZELPFAD)) {
    const roh = readFileSync(EINZELPFAD);
    pruefeBytes(EINZELPFAD, roh);
    pruefeDatei(EINZELPFAD, roh.toString('utf8'));
  }
} else if (NUR_ALLE) {
  // Ueber den ganzen gebauten Baum, nicht nur den Rechenkern: die Grenze aus
  // ADR 0045 verlaeuft zwischen app/ und lib/ und ist nur dort zu sehen.
  for (const pfad of [...alleDateien('lib'), ...alleDateien('app')]) {
    pruefeDatei(pfad, readFileSync(pfad, 'utf8'));
  }
  // Der Ort der Modellaufrufe (ADR 0400) auch dort, wo die Grenze aus
  // ADR 0045 nicht gilt.
  for (const pfad of [...alleDateien('components'), ...alleDateien('scripts')]) {
    pruefeModellaufruf(pfad, readFileSync(pfad, 'utf8'));
    pruefeDienstschluessel(pfad, readFileSync(pfad, 'utf8'));
  }
  // Die Bytes dagegen ueber alles Versionierte. Gelesen wird der Arbeitsbaum,
  // denn genau der ist hier ausgecheckt; eine Datei, die git kennt und die
  // hier fehlt, wird uebergangen statt gemeldet.
  for (const pfad of versioniert()) {
    if (existsSync(pfad)) pruefeBytes(pfad, readFileSync(pfad));
  }
} else {
  for (const { art, alt, pfad } of vorgemerkt()) {
    if (art !== 'D') {
      const roh = rohImIndex(pfad);
      // Die Bytepruefung gilt fuer jede vorgemerkte Datei, nicht nur fuer
      // app/ und lib/.
      pruefeBytes(pfad, roh);
      // Regel 2 und die Grenze aus ADR 0045.
      if (RECHENKERN.test(pfad) || GEBAUT.test(pfad)) {
        pruefeDatei(pfad, roh.toString('utf8'));
      } else if (MODELL_GEPRUEFT.test(pfad)) {
        pruefeModellaufruf(pfad, roh.toString('utf8'));
        pruefeDienstschluessel(pfad, roh.toString('utf8'));
      }
    }

    // Regel 4: neue Migration ja, Aenderung an einer vorhandenen nein.
    // Eine Umbenennung ist eine Aenderung: der alte Dateiname ist die Reihenfolge.
    const betroffeneMigration = [pfad, alt].find((p) => p && MIGRATION.test(p));
    if (betroffeneMigration && art !== 'A') {
      fehler.push(
        `${betroffeneMigration} ist eine bereits vorhandene Migration und wurde ` +
          `${art === 'D' ? 'geloescht' : art === 'R' || art === 'C' ? 'umbenannt' : 'geaendert'} ` +
          '(AGENTS.md Regel 4).\n' +
          '  Migrationen sind unveraenderlich. Lege eine neue Migrationsdatei an,\n' +
          '  die die Aenderung nachtraegt.',
      );
    }

    // Regel 7: package.json ist freigabepflichtig.
    if (pfad === 'package.json' && art !== 'A' && process.env.FREIGABE !== 'ja') {
      fehler.push(
        'package.json ist freigabepflichtig (AGENTS.md Regel 7, ADR 0005).\n' +
          '  Eine neue Abhaengigkeit oder eine Versionsaenderung ist eine Entscheidung\n' +
          '  des Gruenders, mit Paketname und Zweck in einem Satz.\n' +
          '  Ist sie getroffen, erklaere sie beim Commit:  FREIGABE=ja git commit ...\n' +
          '  Ohne neue Entscheidung ausgeschlossen: ORM, Geld-Bibliotheken,\n' +
          '  Zustandsverwaltung, weitere UI-Bibliotheken, alles in lib/abrechnung/.',
      );
    }
  }
}

if (fehler.length) {
  console.error('\nHarte Regeln aus AGENTS.md verletzt:\n');
  for (const f of fehler) console.error('  ' + f + '\n');
  process.exit(1);
}
// Der Werkzeug-Hook und der Test wollen keine Ausgabe im Gutfall.
if (EINZELPFAD || NUR_TEXT) process.exit(0);
console.log(
  NUR_ALLE
    ? 'Rechenkern ohne externe Abhaengigkeiten, Grenze zum Schluesselraum eingehalten, ' +
      'keine rohen Steuerzeichen, Modellaufrufe nur in modell.ts (Regel 2, ADR 0045, ADR 0400).'
    : 'Harte Regeln 2, 4 und 7, die Grenze aus ADR 0045 und die Bytes: nichts zu beanstanden.',
);
