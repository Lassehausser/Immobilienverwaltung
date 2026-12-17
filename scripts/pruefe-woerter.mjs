#!/usr/bin/env node
// Ein Wort je Sache (ADR 0145), maschinell.
//
// Die ADR hat eine Pruefung erwogen und verworfen: sie wuerde in
// Zusammensetzungen und Kommentaren anschlagen und deshalb abgeschaltet.
// Das Argument traegt fuer eine Suche ueber den rohen Text. Diese hier sucht
// nur, was der Vermieter liest — Zeichenketten und JSX-Text —, und sie kennt
// die Ausnahmen der ADR. Anlass: die Liste selbst war beim Anlegen an zehn
// Stellen nicht eingehalten, gefunden erst im Review von Hand.
//
// Aufruf:  node scripts/pruefe-woerter.mjs [--alle] [--bestand]
// Ohne --alle nur die vorgemerkten Dateien (pre-commit), mit --alle den Baum.
// --bestand schreibt die Sperrklinke der Satzregeln neu (siehe SATZREGELN),
// aber nur nach unten.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, extname } from 'node:path';
/* `typescript` liegt im Projekt und nicht in der Standardbibliothek. In einem
   frischen Klon vor `npm install` fehlt es — dann sagt die Pruefung das und
   haelt den Commit nicht auf. In der CI (`--alle`) bricht sie stattdessen ab:
   dort ist installiert, und eine uebersprungene Pflichtpruefung, die als
   bestanden zaehlt, ist genau die Fehlerrichtung, die pruefe.yml vermeidet. */
let ts;
try {
  ts = (await import('typescript')).default;
} catch {
  const alle = process.argv.includes('--alle');
  console[alle ? 'error' : 'log'](
    'Woerter: `typescript` ist nicht installiert, die Pruefung faellt aus.'
    + (alle ? ' In der CI ist das ein Fehler: npm ci fehlt.' : ' Nach `npm install` laeuft sie wieder.'),
  );
  process.exit(alle ? 1 : 0);
}

/** Wort -> was stattdessen gilt. Die Liste steht in docs/oberflaeche/ARBEITSWEISE.md. */
const VERBOTEN = [
  [/\bH(?:aus|ause|auses|äuser|äusern)\b/g, 'Objekt'],
  [/\bWohnung(?:en)?\b/g, 'Einheit'],
  [/\bUmlageschlüssel[n]?\b/g, 'Verteilerschlüssel'],
  [/\bGrundmiete\b/g, 'Kaltmiete'],
  [/\bNettomiete\b/g, 'Kaltmiete'],
  [/\bBewohner\b/g, 'Personen'],
  [/\bNebenkosten\b(?!abrechnung)/g, 'Betriebskosten'],
  /* Seit dem 2026-09-22 in der Liste, seit dem 2026-09-23 geprueft (Issue
     #309). Die Liste nennt "Abrechnung" fuer die hochgeladene eigene
     Abrechnung; fuer jedes andere hochgeladene Dokument gilt "Dokument". Das
     Muster kann die beiden Bedeutungen nicht unterscheiden, der Hinweis nennt
     deshalb beide. */
  [/\bBl(?:att|attes|ätter|ättern)\b/g, 'Abrechnung oder Dokument'],
];

/* Stellen, an denen das Wort stehen bleibt. Je Eintrag ein Grund — eine
   Ausnahmeliste ohne Gruende waechst, bis die Pruefung nichts mehr sagt. */
const AUSNAHMEN = [
  {
    datei: 'app/anbindung/mock.ts',
    text: 'Wohnung:',
    grund: 'Nachgebildeter Kopf einer FREMDEN Abrechnung. Ein fremdes Blatt sagt, '
      + 'was es sagt — auch wenn wir das Wort selbst nicht mehr benutzen.',
  },
  {
    datei: 'lib/beleg/schemata.ts',
    text: 'Steht auf dem Blatt auch als:',
    grund: 'Feldbeschreibung im Ausgabeschema fuer das Lesemodell, kein Satz an den '
      + 'Vermieter. Das Modell soll das Papier vor Augen haben, nicht unsere Woerter.',
  },
  {
    datei: 'app/anbindung/mock.ts',
    text: 'Grundmiete monatlich',
    grund: 'Der woertliche Blocktext eines nachgebildeten FREMDEN Mietvertrags, '
      + 'Feld `fundstelle.text`. Derselbe Grund wie eine Zeile darueber: das '
      + 'Feld traegt, was auf dem Blatt steht, und verbreitete Vordrucke sagen '
      + 'dort Grundmiete. Ein erfundener Vertrag, der stattdessen unser Wort '
      + 'benutzt, waere ein unrealistischer Pruefstein.',
  },
  {
    datei: 'lib/beleg/ganzes-haus.ts',
    text: 'Ganzes Haus',
    grund: 'Der Name der einen Einheit eines ganz vermieteten Hauses, von Lasse '
      + 'so entschieden (ADR 0507, Punkt 1). Er nennt den Mietgegenstand, wie '
      + 'der Mieter ihn kennt, nicht das Objekt im Bestand.',
  },
  {
    datei: 'app/texte/ganzes-haus.ts',
    text: 'Haus',
    grund: 'Kaestchen und Knopf zum ganz vermieteten Haus, Lasses Wortlaut '
      + '(ADR 0507, Punkt 4), und der Name aus lib/beleg/ganzes-haus.ts fuer den '
      + 'Nachbau. Gemeint ist der Mietgegenstand, nicht das Objekt im Bestand.',
  },
];

/* `lib/server` seit dem 2026-09-23 (Issue #303): die Saetze dort gehen genauso
   beim Vermieter auf den Bildschirm, als Absage oder als Maengelliste. Was
   hinter `serverfehler` steht, sieht er seit Issue #348 nicht mehr, wird aber
   mitgeprueft - die Pruefung kann den Code nicht sehen, und eine zweite Regel
   dafuer waere eine Ausnahme mehr.

   `lib/beleg` seit dem 2026-10-16 (Issue #1153): die Feldliste dort traegt
   die Saetze, die unter "Benötigt für:" am Pruefbildschirm stehen, und die
   Befunde der Bildguete und der Seitenfolge gehen ebenso an den Vermieter.
   Die Anweisungen an das Lesemodell bleiben draussen, siehe `auchWoerter` in
   SATZAUSNAHMEN. */
const WURZELN = ['app', 'components', 'lib/server', 'lib/beleg'];

/* Seit dem 2026-10-10 (ADR 0334): ein Satz, den der Vermieter liest, steht mit
   Umlauten und in der Sie-Form. Die Liste oben gilt nur fuer die Oberflaeche
   und lib/server; Umlaute und Anrede pruefen wir dazu im ganzen lib/, weil dort
   die Saetze aus Rechenkern, Belegpruefung und Rueckfragen entstehen, die
   unveraendert am Bildschirm ankommen. Ein Satz ist eine Zeichenkette, die
   gross beginnt und mindestens drei Woerter hat -- Spaltennamen, Codes und
   Pfade fallen so heraus.

   Die Stammliste ist bewusst eine Liste und kein allgemeines Muster:
   "neue", "Steuer", "Quelle" tragen ue, ohne falsch zu sein. */
const SATZWURZELN = ['app', 'components', 'lib'];
const OHNE_UMLAUT = /\b\w*(fuer|ueber|Ueber|muess|waere|gehoer|heisst|laess|traeg|groess|flaech|Flaech|betraeg|Betraeg|pruef|Pruef|vollstaendig|uebern|Uebern|verhaeltnis|zurueck|Zurueck|aender|Aender|moeglich|Moeglich|spaeter|frueh|Frueh|zaehl|Zaehl|bestaetig|Bestaetig|geloes|haeng|Haeng|erhoeh|Erhoeh|kuerz|wuerd|Vertraeg|Abzueg|ungewoehn|beruecksicht|tatsaechlich|ausdruecklich)\w*/;
const DUFORM = /\b(du|dein|deine|deinen|deinem|deiner|dich|dir)\b|\b(sieh nach|setze ihn|ersetze den|rechne neu)\b/i;
const istSatz = (text) => /^[„‹"A-ZÄÖÜ]/.test(text) && text.split(/\s+/).length >= 3;
/** Mindestens zwei Woerter mit Buchstaben, fuer die Regeln mit `auchKurz`. */
const istKurztext = (text) => text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length >= 2;

/* Eigenschaften, deren Wert ein Satz an den Vermieter ist, auch wenn er klein
   beginnt. Seit dem 2026-10-16 (Issue #1153): `wozu` aus
   lib/beleg/feldverzeichnis.ts steht hinter "Benötigt für:" und beginnt
   deshalb klein. Die Pruefung hat die Saetze nie gesehen, und zwei davon
   standen mit "gehoert" und "Mietverhaeltnis" am Bildschirm. Nur ueber den
   Namen der Eigenschaft und nicht fuer jede kleine Zeichenkette: sonst
   schlaegt jede Tailwind-Klasse und jede Spaltenliste an. */
const SATZFELDER = new Set(['wozu']);

/* Dateien, deren Saetze nicht an den Vermieter gehen. Je Eintrag ein Grund. */
const SATZAUSNAHMEN = [
  /* `auchWoerter`: die Datei faellt auch aus der Wortliste oben (WURZELN).
     Ein Modell liest "Haus" und "Blatt" so gut wie "Objekt", und die
     Anweisungen sind auf die Woerter auf dem Papier abgestimmt. */
  { datei: 'lib/beleg/art.ts', auchWoerter: true, grund: 'Anweisung an das Lesemodell, kein Satz an den Vermieter.' },
  { datei: 'lib/beleg/zusammenfuegen.ts', auchWoerter: true, grund: 'Anweisung an das Lesemodell; es wird geduzt, wie in jeder Anweisung an ein Modell.' },
  /* lib/beleg/feldverzeichnis.ts stand hier bis zum 2026-10-16 mit dem Grund
     "Beschreibungen fuer das Lesemodell". Das stimmte fuer keinen Satz mehr:
     `was` und `wozu` gehen als Befund und als "Benötigt für:" an den
     Vermieter (Issue #1153). */
  { datei: 'app/anbindung/mock.ts', grund: 'Nachgebildete Antworten fuer den Uebungsbetrieb; sie folgen dem Server.' },
  { datei: 'lib/database.types.ts', grund: 'Erzeugt aus der Datenbank.' },
];
const ENDUNGEN = new Set(['.ts', '.tsx']);

/* Seit dem 2026-10-10: die Satzregeln und Woerter aus ADR 0334, dazu jede
   Absage des Servers, die ihren Satz selbst schreibt, statt ihn mit einer
   Kennung aus dem Katalog `lib/meldungen.ts` zu holen.

   Anders als die Listen oben mit einer Sperrklinke. Am 2026-10-12 standen
   488 solcher Stellen im Baum, gut die Haelfte davon Absagen mit eigenem
   Satz, 125 in der Oberflaeche; sie alle
   auf einmal umzuschreiben waere eine eigene Runde gewesen, und eine Pruefung,
   die vom ersten Tag an rot ist, wird abgeschaltet. Deshalb: was in
   BESTAND steht, darf bleiben, je Datei und Regel hoechstens so oft wie dort
   gezaehlt. Was dazukommt, haelt den Commit auf. Wer eine Stelle bereinigt,
   zieht die Zahl mit `--alle --bestand` nach. Das Skript schreibt dabei je
   Regel insgesamt nur kleinere Zahlen; je Datei darf es umschichten, damit
   eine umbenannte oder verschobene Datei ihre Stellen mitnimmt. Eine groessere Zahl von Hand einzutragen, umgeht die
   Pruefung und steht im Diff -- dann mit Grund im Text der Einreichung.
   Bei einem Konflikt in der Datei beim Zusammenfuehren: eine Seite nehmen,
   dann `--alle --bestand`, wie bei KARTE.md. */
const BESTAND = 'scripts/satzregeln-bestand.json';
/* Seit dem 2026-10-18 (Lasse, Entscheidung 24; Issue #1179, Punkt 4) auch
   klein: „Zusammengelegt, bitte prüfen“, „— bitte wählen —“. Die beiden
   Regeln mit `auchKurz` gelten deshalb nicht nur fuer Saetze nach `istSatz`,
   sondern fuer jede Zeichenkette mit mindestens zwei Woertern, gleich wie sie
   beginnt. Ein Wort allein bleibt draussen, und die Grenzen schliessen
   Bindestrich und Unterstrich ein: `bitte_pruefen` und `bitte-pruefen` sind
   Bezeichner und kein Text. */
const KEIN_WORTRAND = String.raw`[\p{L}\p{N}_-]`;
const SATZREGELN = [
  { kennung: 'bitte', muster: new RegExp(`(?<!${KEIN_WORTRAND})[Bb]itte(?!${KEIN_WORTRAND})`, 'u'), auchKurz: true, statt: 'ohne „Bitte“' },
  { kennung: 'leider', muster: new RegExp(`(?<!${KEIN_WORTRAND})[Ll]eider(?!${KEIN_WORTRAND})`, 'u'), auchKurz: true, statt: 'ohne „Leider“' },
  { kennung: 'ungueltig', muster: /\bungültig\w*|\bfalsch(e|en|er)? (Eingabe|Angabe|Wert)/i, statt: 'sagen, was fehlt oder nicht passt' },
  { kennung: 'nochmal', muster: /(noch einmal|erneut) (versuchen|probieren)|versuchen Sie es/i, statt: '„Wiederholen“; weg nur, wenn der Server `voruebergehend: false` meldet' },
  { kennung: 'beruhigung', muster: /nichts verloren|Eingabe ist noch da|bleib(t|en) erhalten/i, statt: 'kein Beruhigungssatz' },
  { kennung: 'mieterhoehung', muster: /\bMieterhöhung\w*/, statt: 'Mietanpassung' },
  { kennung: 'abschlag', muster: /\bAbschl(ag|äge|ags|ägen)\w*/, statt: 'Vorauszahlung' },
  { kennung: 'beleg', muster: /\bBeleg(e|es|s|en)?\b|\bUnterlage(n)?\b/, statt: 'Dokument, oder die Art: Rechnung, Mietvertrag, Abrechnung, Schreiben' },
  { kennung: 'konto', muster: /\bKontos?\b/, statt: 'Account, Profildaten oder Bankkonto' },
  { kennung: 'loeschen', muster: /\b(löschen|Löschen|gelöscht\w*)\b/, statt: 'entfernen' },
  { kennung: 'cent', muster: /\bCent\b/, statt: 'Euro' },
  { kennung: 'datumsformat', muster: /JJJJ-MM-TT/, statt: 'TT.MM.JJJJ' },
  { kennung: 'feldname', muster: /\b[a-z]+_[a-z_]+\b/, statt: 'die Angabe in Worten' },
];
const FREIE_ABSAGE = { kennung: 'freie_absage', statt: 'absage(code, kennung, werte) mit einer Kennung aus lib/meldungen.ts' };

/** Absagen mit eigenem Satz: `fehler('code', 'Satz')`. `serverfehler` nicht, dessen Satz sieht niemand. */
function freieAbsagen(quelle, datei) {
  const baum = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true,
    datei.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const raus = [];
  const geh = (k) => {
    if (ts.isCallExpression(k) && ts.isIdentifier(k.expression) && k.expression.text === 'fehler'
      && k.arguments.length >= 2 && ts.isStringLiteral(k.arguments[0]) && k.arguments[0].text !== 'serverfehler'
      && (ts.isStringLiteral(k.arguments[1]) || ts.isTemplateExpression(k.arguments[1])
        || ts.isNoSubstitutionTemplateLiteral(k.arguments[1]))) {
      const { line } = baum.getLineAndCharacterOfPosition(k.getStart(baum));
      raus.push({ zeile: line + 1, text: k.arguments[1].getText(baum).slice(1, -1).slice(0, 100) });
    }
    ts.forEachChild(k, geh);
  };
  geh(baum);
  return raus;
}

function dateien() {
  if (!process.argv.includes('--alle')) {
    const roh = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], {
      encoding: 'utf8',
    });
    /* Testordner nicht, wie bei `--alle` unten: Testnamen und Testdaten sind
       kein Nutzertext. Bis zum 2026-09-23 prueften die beiden Wege
       verschieden, und der Hook hielt Testnamen an, die die CI nie sah. */
    return roh.split('\n').filter((d) => d && ENDUNGEN.has(extname(d))
      && !d.includes('/__tests__/')
      && WURZELN.some((w) => d.startsWith(`${w}/`)));
  }
  const raus = [];
  const geh = (ordner) => {
    for (const name of readdirSync(ordner)) {
      const pfad = join(ordner, name);
      if (statSync(pfad).isDirectory()) {
        if (name !== '__tests__' && name !== 'node_modules') geh(pfad);
      } else if (ENDUNGEN.has(extname(name))) raus.push(pfad);
    }
  };
  for (const w of WURZELN) geh(w);
  return raus;
}

/** Wie `dateien()`, aber ueber SATZWURZELN. */
function satzdateien() {
  if (!process.argv.includes('--alle')) {
    const roh = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], { encoding: 'utf8' });
    return roh.split('\n').filter((d) => d && ENDUNGEN.has(extname(d))
      && !d.includes('/__tests__/') && !d.endsWith('.d.ts')
      && SATZWURZELN.some((w) => d.startsWith(`${w}/`)));
  }
  const raus = [];
  const geh = (ordner) => {
    for (const name of readdirSync(ordner)) {
      const pfad = join(ordner, name);
      if (statSync(pfad).isDirectory()) {
        if (name !== '__tests__' && name !== 'node_modules') geh(pfad);
      } else if (ENDUNGEN.has(extname(name)) && !name.endsWith('.d.ts')) raus.push(pfad);
    }
  };
  for (const w of SATZWURZELN) geh(w);
  return raus;
}

/**
 * Was der Vermieter liest: Zeichenketten und JSX-Text.
 *
 * Über den Syntaxbaum von TypeScript und nicht über ein Muster. Die erste
 * Fassung hat es mit einem Abtaster versucht und ist an drei Stellen
 * gescheitert, die im Quelltext dieses Projekts massenhaft vorkommen: ein
 * `=>` sieht aus wie ein Tag-Ende, eine unpaarige `{` verschluckt den Rest
 * der Datei, ein Kommentar hinter einem `>` landet im Text. Genau deshalb
 * hat sie die zehn Stellen aus dem Review nicht gesehen.
 *
 * `typescript` liegt ohnehin im Projekt — keine neue Abhaengigkeit (Regel 7).
 */
function stellen(quelle, datei) {
  const baum = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true,
    datei.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const raus = [];
  const merk = (text, knoten) => {
    if (!/[A-Za-zÄÖÜäöüß]{3}/.test(text)) return;
    const { line } = baum.getLineAndCharacterOfPosition(knoten.getStart(baum));
    /* Der Name der Eigenschaft, wenn die Zeichenkette ihr Wert ist: `wozu: '...'`. */
    const eltern = knoten.parent;
    const feld = eltern && ts.isPropertyAssignment(eltern) && eltern.initializer === knoten
      && (ts.isIdentifier(eltern.name) || ts.isStringLiteral(eltern.name)) ? eltern.name.text : null;
    raus.push({ text: text.replace(/\s+/g, ' ').trim(), zeile: line + 1, feld });
  };
  const geh = (knoten) => {
    if (ts.isStringLiteral(knoten) || ts.isNoSubstitutionTemplateLiteral(knoten)) {
      merk(knoten.text, knoten);
    } else if (ts.isTemplateHead(knoten) || ts.isTemplateMiddle(knoten) || ts.isTemplateTail(knoten)) {
      merk(knoten.text, knoten);
    } else if (ts.isJsxText(knoten)) {
      merk(knoten.text, knoten);
    }
    ts.forEachChild(knoten, geh);
  };
  geh(baum);
  return raus;
}

const funde = [];
/** Datei -> Regel -> Stellen, fuer die Sperrklinke. */
const gezaehlt = new Map();
const zaehle = (datei, kennung, stelle) => {
  if (!gezaehlt.has(datei)) gezaehlt.set(datei, new Map());
  const je = gezaehlt.get(datei);
  if (!je.has(kennung)) je.set(kennung, []);
  je.get(kennung).push(stelle);
};
const gelesen = [];
for (const datei of satzdateien()) {
  let quelle;
  try { quelle = readFileSync(datei, 'utf8'); } catch { continue; }
  if (SATZAUSNAHMEN.some((a) => datei.endsWith(a.datei) && a.text === undefined)) continue;
  gelesen.push(datei);
  if (datei.startsWith('lib/server/') || datei.startsWith('app/api/')) {
    for (const stelle of freieAbsagen(quelle, datei)) zaehle(datei, FREIE_ABSAGE.kennung, stelle);
  }
  for (const { text, zeile, feld } of stellen(quelle, datei)) {
    const satz = istSatz(text) || (SATZFELDER.has(feld) && text.split(/\s+/).length >= 3);
    if (!satz) {
      for (const regel of SATZREGELN) {
        if (regel.auchKurz && istKurztext(text) && regel.muster.test(text)) zaehle(datei, regel.kennung, { zeile, text: text.slice(0, 100) });
      }
      continue;
    }
    for (const regel of SATZREGELN) {
      if (regel.muster.test(text)) zaehle(datei, regel.kennung, { zeile, text: text.slice(0, 100) });
    }
    if (SATZAUSNAHMEN.some((a) => datei.endsWith(a.datei) && a.text !== undefined && text.includes(a.text))) continue;
    const u = text.match(OHNE_UMLAUT);
    if (u) funde.push({ datei, zeile, wort: u[0], statt: 'mit Umlaut (ä, ö, ü, ß)', text: text.slice(0, 100) });
    const d = text.match(DUFORM);
    if (d) funde.push({ datei, zeile, wort: d[0], statt: 'Sie-Form (ADR 0120)', text: text.slice(0, 100) });
  }
}
for (const datei of dateien()) {
  if (SATZAUSNAHMEN.some((a) => a.auchWoerter && datei.endsWith(a.datei))) continue;
  let quelle;
  try { quelle = readFileSync(datei, 'utf8'); } catch { continue; }
  for (const { text, zeile } of stellen(quelle, datei)) {
    for (const [muster, statt] of VERBOTEN) {
      muster.lastIndex = 0;
      const treffer = text.match(muster);
      if (!treffer) continue;
      if (AUSNAHMEN.some((a) => datei.endsWith(a.datei) && text.includes(a.text))) continue;
      funde.push({ datei, zeile, wort: treffer[0], statt, text: text.slice(0, 100) });
    }
  }
}

/* Die Sperrklinke. Verglichen wird je gelesene Datei; mit --alle sind das
   alle, ohne nur die vorgemerkten. */
const alleRegeln = [...SATZREGELN, FREIE_ABSAGE];
const statt = new Map(alleRegeln.map((r) => [r.kennung, r.statt]));
const bestand = existsSync(BESTAND) ? JSON.parse(readFileSync(BESTAND, 'utf8')) : null;
const mehr = [];
let weniger = 0;
for (const datei of gelesen) {
  const je = gezaehlt.get(datei) ?? new Map();
  for (const regel of alleRegeln) {
    const ist = je.get(regel.kennung)?.length ?? 0;
    const erlaubt = bestand?.[datei]?.[regel.kennung] ?? 0;
    if (ist > erlaubt) mehr.push({ datei, kennung: regel.kennung, ist, erlaubt, stellen: je.get(regel.kennung) });
    if (ist < erlaubt) weniger += erlaubt - ist;
  }
}

if (process.argv.includes('--bestand')) {
  if (!process.argv.includes('--alle')) {
    console.error('Satzregeln: --bestand nur zusammen mit --alle, sonst fehlen die anderen Dateien.');
    process.exit(1);
  }
  const summen = (b) => {
    const t = {};
    for (const zeile of Object.values(b)) for (const [k, n] of Object.entries(zeile)) t[k] = (t[k] ?? 0) + n;
    return t;
  };
  const neu = {};
  for (const datei of [...gezaehlt.keys()].sort()) {
    const zeile = {};
    for (const regel of alleRegeln) {
      const n = gezaehlt.get(datei).get(regel.kennung)?.length ?? 0;
      if (n > 0) zeile[regel.kennung] = n;
    }
    if (Object.keys(zeile).length > 0) neu[datei] = zeile;
  }
  if (bestand) {
    const vorher = summen(bestand);
    const nachher = summen(neu);
    const gestiegen = alleRegeln.filter((r) => (nachher[r.kennung] ?? 0) > (vorher[r.kennung] ?? 0));
    if (gestiegen.length > 0) {
      console.error('Satzregeln: der Bestand wird nur kleiner. Insgesamt mehr Stellen als vorher:');
      for (const r of gestiegen) console.error(`  ${r.kennung}: ${nachher[r.kennung]} statt hoechstens ${vorher[r.kennung] ?? 0} -> ${r.statt}`);
      for (const m of mehr) console.error(`    ${m.datei}: ${m.kennung} ${m.ist} statt ${m.erlaubt}`);
      process.exit(1);
    }
  }
  writeFileSync(BESTAND, `${JSON.stringify(neu, null, 2)}\n`);
  const summe = Object.values(neu).reduce((a, z) => a + Object.values(z).reduce((b, n) => b + n, 0), 0);
  console.log(`Satzregeln: Bestand geschrieben, ${summe} Stellen in ${Object.keys(neu).length} Dateien (${BESTAND}).`);
  process.exit(0);
}

if (mehr.length > 0) {
  console.error('\nSatzregeln aus ADR 0334: neue Stellen gegen den Bestand.\n');
  for (const m of mehr) {
    console.error(`  ${m.datei}  ${m.kennung}: ${m.ist} statt hoechstens ${m.erlaubt} -> ${statt.get(m.kennung)}`);
    for (const s of m.stellen) console.error(`    ${s.zeile}: ${s.text}`);
  }
  console.error('\nWelche Stelle neu ist, sagt die Pruefung nicht, nur dass eine dazugekommen ist. Die Regeln stehen in ADR 0334.');
  console.error(`Umbenannt oder verschoben? Dann nimmt \`node scripts/pruefe-woerter.mjs --alle --bestand\` die Stellen in ${BESTAND} mit.\n`);
}
if (weniger > 0 && process.argv.includes('--alle')) {
  console.log(`Satzregeln: ${weniger} Stelle(n) weniger als im Bestand. Nachziehen mit: node scripts/pruefe-woerter.mjs --alle --bestand`);
}

if (funde.length === 0) {
  if (mehr.length > 0) process.exit(1);
  console.log('Woerter: ein Wort je Sache, keine Abweichung (ADR 0145). Satzregeln: nichts dazugekommen (ADR 0334).');
  process.exit(0);
}

console.error('\nWoerter, die es im Produkt nicht mehr gibt (ADR 0145):\n');
for (const f of funde) {
  console.error(`  ${f.datei}:${f.zeile}  "${f.wort}" -> "${f.statt}"`);
  console.error(`    ${f.text}`);
}
console.error(`\n${funde.length} Stelle(n). Die Liste steht in docs/oberflaeche/ARBEITSWEISE.md, Umlaute und Anrede in ADR 0334.`);
console.error('Bleibt ein Wort mit Absicht stehen, gehoert es mit Grund in AUSNAHMEN.\n');
process.exit(1);
