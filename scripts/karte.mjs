#!/usr/bin/env node
// Erzeugt docs/entscheidungen/KARTE.md aus den ADR-Dateien.
// Keine Abhaengigkeiten, laeuft mit node ohne Installation.
//
//   node scripts/karte.mjs          Karte schreiben
//   node scripts/karte.mjs --pruefe Nur pruefen, Exit 1 bei Fehlern (fuer CI)

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const WURZEL = 'docs/entscheidungen';
const ZIEL = join(WURZEL, 'KARTE.md');
const NUR_PRUEFEN = process.argv.includes('--pruefe');

const BEREICHE = {
  grundlagen: 'Grundlagen',
  datenmodell: 'Datenmodell',
  fachlogik: 'Fachlogik',
  sicherheit: 'Sicherheit',
  produkt: 'Produkt',
  betrieb: 'Betrieb',
  // Kam mit ADR 0053 dazu. Entscheidungen zur Oberflaeche gehoeren dem, der
  // sie baut; ohne eigenen Bereich haetten sie in einem der sechs anderen
  // gelegen und damit im Besitz des Gruenders.
  oberflaeche: 'Oberflaeche',
};

const SYMBOL = {
  entschieden: '',
  offen: '?',
  ersetzt: '~',
  verworfen: 'x',
  veraltet: '-',
};

// --- Frontmatter lesen ------------------------------------------------------
// Bewusst minimal: unterstuetzt skalare Werte, Inline-Listen [a, b] und
// Blocklisten mit "- ". Reicht fuer das vereinbarte Format.

function frontmatter(text) {
  if (!text.startsWith('---')) return null;
  const ende = text.indexOf('\n---', 3);
  if (ende === -1) return null;

  const daten = {};
  let letzterSchluessel = null;

  for (const zeile of text.slice(4, ende).split('\n')) {
    const liste = zeile.match(/^\s*-\s+(.*)$/);
    if (liste && letzterSchluessel) {
      if (!Array.isArray(daten[letzterSchluessel])) daten[letzterSchluessel] = [];
      daten[letzterSchluessel].push(entwerte(liste[1]));
      continue;
    }
    const paar = zeile.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (!paar) continue;
    const [, schluessel, roh] = paar;
    letzterSchluessel = schluessel;
    const wert = roh.trim();
    if (wert === '') daten[schluessel] = [];
    else if (wert.startsWith('[')) {
      daten[schluessel] = wert
        .slice(1, -1)
        .split(',')
        .map((t) => entwerte(t))
        .filter(Boolean);
    } else daten[schluessel] = entwerte(wert);
  }
  return daten;
}

// Ob eine Entscheidung nach ihrem Beschluss fortgeschrieben wurde.
//
// Frueher kam diese Angabe aus `git log`. Das verstiess gegen ADR 0009, wonach
// erzeugte Dateien nichts aus Git Abgeleitetes enthalten duerfen, und ist am
// 2026-08-24 auch tatsaechlich eingetreten: wer eine ADR aendert und die Karte
// VOR dem Commit erzeugt, bekommt das alte Aenderungsdatum. Nach dem Commit
// liefert Git ein anderes, die CI erzeugt neu, und der Aktualitaetsvergleich
// wird rot, obwohl niemand etwas falsch gemacht hat.
//
// Jetzt aus dem Inhalt: docs/entscheidungen/README.md verlangt, dass
// Ergaenzungen unter Folgen und Offene Punkte mit ihrem eigenen Datum am
// Zeilenanfang beginnen. Genau danach wird gesucht. Das Ergebnis haengt allein
// an der Datei und ist damit reproduzierbar.
function istFortgeschrieben(text) {
  const koerper = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  return /^\s*(?:\*\*)?\d{4}-\d{2}-\d{2}:/m.test(koerper);
}

function entwerte(s) {
  return s.trim().replace(/^["']|["']$/g, '');
}

async function dateienFinden(verzeichnis) {
  const treffer = [];
  for (const eintrag of await readdir(verzeichnis, { withFileTypes: true })) {
    const pfad = join(verzeichnis, eintrag.name);
    if (eintrag.isDirectory()) treffer.push(...(await dateienFinden(pfad)));
    else if (
      eintrag.name.endsWith('.md') &&
      !['README.md', 'KARTE.md'].includes(eintrag.name) &&
      !eintrag.name.startsWith('_')
    ) {
      treffer.push(pfad);
    }
  }
  return treffer;
}

// --- Einlesen und pruefen --------------------------------------------------

const adrs = [];
const fehler = [];

for (const pfad of (await dateienFinden(WURZEL)).sort()) {
  const roh = await readFile(pfad, 'utf8');
  const daten = frontmatter(roh);
  if (!daten) {
    fehler.push(`${pfad}: kein Frontmatter`);
    continue;
  }
  for (const feld of ['id', 'titel', 'status', 'datum', 'bereich']) {
    if (!daten[feld]) fehler.push(`${pfad}: Feld "${feld}" fehlt`);
  }
  if (daten.status && !SYMBOL.hasOwnProperty(daten.status)) {
    fehler.push(`${pfad}: unbekannter Status "${daten.status}"`);
  }
  if (daten.bereich && !BEREICHE[daten.bereich]) {
    fehler.push(`${pfad}: unbekannter Bereich "${daten.bereich}"`);
  }
  // Ein leeres Feld ("ersetzt:" ohne Wert) wird als leeres Array gelesen.
  // Leere Arrays sind in JS truthy, deshalb hier explizit auf null setzen.
  const skalar = (w) => (typeof w === 'string' && w !== '' ? w : null);
  const liste = (w) => (Array.isArray(w) ? w.map(skalar).filter(Boolean) : [skalar(w)].filter(Boolean));
  adrs.push({
    ...daten,
    // `ersetzt` darf eine Liste sein (`[0097, 0159]`): eine Entscheidung kann
    // zwei ersetzen, die sich widersprochen haben (ADR 0254). Bis zum
    // 2026-10-02 fiel eine Liste hier still weg, ohne Kante und ohne Pruefung
    // des Status (so bei ADR 0140).
    ersetzt: liste(daten.ersetzt),
    verwandt: (daten.verwandt ?? []).filter((w) => typeof w === 'string' && w !== ''),
    pfad: relative(WURZEL, pfad),
    fortgeschrieben: istFortgeschrieben(roh),
  });
}

const nachId = new Map(adrs.map((a) => [String(a.id), a]));

for (const a of adrs) {
  if (nachId.get(String(a.id)) !== a) {
    fehler.push(`${a.pfad}: id ${a.id} doppelt vergeben`);
  }
  const verweise = [...(a.verwandt ?? []), ...a.ersetzt].filter(Boolean);
  for (const verweis of verweise) {
    if (!nachId.has(String(verweis))) {
      fehler.push(`${a.pfad}: Verweis auf nicht vorhandene ADR ${verweis}`);
    }
  }
  // Wer ersetzt wird, muss auch als ersetzt markiert sein.
  for (const ersetzt of a.ersetzt) {
    const alt = nachId.get(String(ersetzt));
    if (alt && alt.status !== 'ersetzt') {
      fehler.push(`${alt.pfad}: wird von ${a.id} ersetzt, Status ist aber "${alt.status}"`);
    }
  }
}

if (fehler.length) {
  console.error('Fehler in den Entscheidungen:\n' + fehler.map((f) => '  ' + f).join('\n'));
  if (NUR_PRUEFEN) process.exit(1);
}
if (NUR_PRUEFEN) {
  console.log(`${adrs.length} Entscheidungen geprüft, keine Fehler.`);
  process.exit(0);
}

// --- Karte schreiben -------------------------------------------------------

const offen = adrs.filter((a) => a.status === 'offen');
const aktiv = adrs.filter((a) => a.status === 'entschieden');
const ungeprueft = adrs.filter((a) => a.geprueft === 'nein' && (a.grundlage ?? []).length);

const z = [];
z.push('<!-- ERZEUGT von scripts/karte.mjs. Nicht von Hand bearbeiten. -->');
z.push('');
z.push('# Karte der Entscheidungen');
z.push('');
z.push(
  `${adrs.length} Einträge, davon ${aktiv.length} geltend und ${offen.length} offen. ` +
    `Wann sich was geändert hat, steht in der Git-Historie der jeweiligen Datei.`
);
z.push('');

if (offen.length) {
  z.push('## Offene Fragen');
  z.push('');
  z.push('Diese Punkte sind erkannt und nicht entschieden. Ein Werkzeug, das hier');
  z.push('eine Annahme braucht, muss nachfragen statt zu raten.');
  z.push('');
  for (const a of offen) {
    z.push(`- **${a.id}** [${a.titel}](${a.pfad})`);
  }
  z.push('');
}

if (ungeprueft.length) {
  z.push('## Rechtlich ungeprüft');
  z.push('');
  for (const a of ungeprueft) {
    z.push(`- **${a.id}** [${a.titel}](${a.pfad}) — ${(a.grundlage ?? []).join(', ')}`);
  }
  z.push('');
}

z.push('## Alle Entscheidungen');
z.push('');
for (const [schluessel, name] of Object.entries(BEREICHE)) {
  const gruppe = adrs.filter((a) => a.bereich === schluessel);
  if (!gruppe.length) continue;
  z.push(`### ${name}`);
  z.push('');
  z.push('| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |');
  z.push('|---|---|---|---|---|---|');
  for (const a of gruppe.sort((x, y) => String(x.id).localeCompare(String(y.id)))) {
    const pfade = (a.betrifft ?? []).map((p) => `\`${p}\``).join('<br>') || '—';
    // Nur ja/nein, nie das Datum: git log liefert lokal vor dem Commit einen
    // anderen Wert als im CI danach, und die Aktualitaetspruefung der Karte
    // waere damit dauerhaft rot.
    const bewegt = a.fortgeschrieben ? 'ja' : '—';
    z.push(`| ${a.id} | [${a.titel}](${a.pfad}) | ${a.status} | ${a.datum} | ${bewegt} | ${pfade} |`);
  }
  z.push('');
}

// Mermaid-Graph: Bereiche als Untergraphen, Kanten aus verwandt und ersetzt.
z.push('## Netz');
z.push('');
z.push('```mermaid');
z.push('graph LR');
for (const [schluessel, name] of Object.entries(BEREICHE)) {
  const gruppe = adrs.filter((a) => a.bereich === schluessel);
  if (!gruppe.length) continue;
  z.push(`  subgraph ${name}`);
  for (const a of gruppe) {
    const marke = SYMBOL[a.status] ? `${SYMBOL[a.status]} ` : '';
    const kurz = String(a.titel).length > 42 ? String(a.titel).slice(0, 39) + '...' : a.titel;
    const form = a.status === 'offen' ? [`{{"`, `"}}`] : [`["`, `"]`];
    z.push(`    A${a.id}${form[0]}${a.id}: ${marke}${kurz}${form[1]}`);
  }
  z.push('  end');
}
const gezeichnet = new Set();
for (const a of adrs) {
  for (const v of a.verwandt ?? []) {
    const paar = [a.id, v].sort().join('-');
    if (gezeichnet.has(paar)) continue;
    gezeichnet.add(paar);
    z.push(`  A${a.id} --- A${v}`);
  }
  for (const ersetzt of a.ersetzt) z.push(`  A${a.id} -.ersetzt.-> A${ersetzt}`);
}
for (const a of offen) z.push(`  style A${a.id} stroke-dasharray: 4 4`);
z.push('```');
z.push('');
z.push('Rauten mit gestricheltem Rand sind offene Fragen.');
z.push('');

await writeFile(ZIEL, z.join('\n'), 'utf8');
console.log(`${ZIEL} geschrieben: ${adrs.length} Entscheidungen, ${offen.length} offen.`);
