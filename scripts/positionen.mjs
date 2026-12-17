#!/usr/bin/env node
// Wie oft findet ein gelesenes Feld seine Position auf dem Blatt, auf welchem
// Weg, und in welcher Lage fehlt sie? Nur lesend. ADR 0434, Issue #1390.
//
//   node scripts/positionen.mjs [--neu] [--faelle] [--bogen <name>] [--feld <name>]
//
// Gezaehlt wird jede Lesung des Modells, in der Datenbank (beleg_extraktion)
// und in den gesicherten Testlaeufen (laeufe.zeile). Ausgegeben werden nur
// Zahlen, Feldnamen und Kennungen, nie ein gelesener Wert, ein Ausschnitt
// oder ein Name.
//
// Ohne --neu zaehlt es, was mit der Lesung gespeichert ist. Lesungen vor ADR
// 0434 tragen keinen Weg; sie zaehlen unter "ohne Weg". Mit --neu wird die
// gespeicherte Antwort mit dem heutigen Code noch einmal verankert, und die
// Zahl ohne Position steht vorher und nachher nebeneinander.
//
// --faelle nennt jede Stelle, an der der Ausschnitt des Modells nicht
// getragen hat, mit ihrer Lage: ob der Ausschnitt fehlte oder umformuliert
// war, ob der Wert ein Betrag ist, auf welchem Weg die Position doch noch
// gefunden wurde, und die kleinste Wortsicherheit des Dokuments (ein
// schwacher Scan oder Handschrift zeigt sich dort).
//
// Am Ende steht immer, wie viele Betraege das Modell gerechnet statt
// abgelesen hat (ADR 0437): je Feld die gelesenen Betraege, wie viele davon
// nicht im Text stehen, und wie viele davon genau aus anderen folgen, die
// dort stehen. Mit dem heutigen Code, aus dem Text der gespeicherten Antwort.
//
// Braucht die verknuepfte Supabase-CLI (`supabase link`).

import { spawnSync } from 'node:child_process';
import { betragsziffern, seitenAus, verankereGelesenes } from '../lib/beleg/verankerung.ts';
import { gerechneteAnpassungsbetraege, gerechneteMietbetraege } from '../lib/beleg/gerechnet.ts';
import { blattprobe } from '../lib/beleg/vertragsangaben.ts';
import { zahlDesBetrags } from '../lib/beleg/pruefung.ts';

const argumente = process.argv.slice(2);
const wert = (name) => { const i = argumente.indexOf(name); return i >= 0 ? argumente[i + 1] ?? null : null; };
const NEU = argumente.includes('--neu');
const FAELLE = argumente.includes('--faelle');
const NUR_BOGEN = wert('--bogen');
const NUR_FELD = wert('--feld');

const REPO = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();

function sql(abfrage) {
  // Eine Rohantwort ist schnell ein halbes Megabyte (wie in laeufe.mjs).
  const lauf = spawnSync('npx', ['supabase', 'db', 'query', '--linked', '--read-only', '--output-format', 'json', abfrage], {
    cwd: REPO, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024,
  });
  if (lauf.status !== 0) { console.error(`${lauf.stdout}\n${lauf.stderr}`); process.exit(1); }
  const start = lauf.stdout.search(/[[{]/);
  if (start < 0) return [];
  const antwort = JSON.parse(lauf.stdout.slice(start));
  return Array.isArray(antwort) ? antwort : (antwort.rows ?? []);
}

const liste = (ids) => ids.map((id) => `'${String(id).replace(/'/g, "''")}'`).join(',');
const MODELL = "('modell', 'xml-und-modell')";
const json = (w) => (typeof w === 'string' ? JSON.parse(w) : w);

// --- Lesungen holen -----------------------------------------------------------

const lesungen = [];
const STUECK = 15;

const imBestand = sql(`select id from beleg_extraktion where herkunft in ${MODELL} and rohantwort is not null order by erstellt_am`);
for (let i = 0; i < imBestand.length; i += STUECK) {
  const ids = imBestand.slice(i, i + STUECK).map((z) => z.id);
  for (const z of sql(`select id, to_char(erstellt_am, 'YYYY-MM-DD') am, vorschlag->>'form' bogen, gelesen, verankerung, rohantwort
                       from beleg_extraktion where id in (${liste(ids)})`)) {
    lesungen.push({ quelle: 'Datenbank', ...z });
  }
}

const gesichert = sql(`select z.lauf_id, z.zeile->>'id' id from laeufe.zeile z
  where z.tabelle = 'beleg_extraktion' and z.zeile->>'herkunft' in ${MODELL} and z.zeile ? 'rohantwort'`);
const schonDa = new Set(lesungen.map((l) => l.id));
const offen = gesichert.filter((z) => !schonDa.has(z.id));
for (let i = 0; i < offen.length; i += STUECK) {
  const stueck = offen.slice(i, i + STUECK);
  const zeilen = sql(`select z.lauf_id, z.zeile->>'id' id, left(z.zeile->>'erstellt_am', 10) am,
      z.zeile->'vorschlag'->>'form' bogen, z.zeile->'gelesen' gelesen, z.zeile->'verankerung' verankerung,
      z.zeile->'rohantwort' rohantwort
    from laeufe.zeile z where z.tabelle = 'beleg_extraktion' and z.zeile->>'id' in (${liste(stueck.map((z) => z.id))})`);
  for (const z of zeilen) {
    if (schonDa.has(z.id)) continue;
    schonDa.add(z.id);
    lesungen.push({ quelle: `Lauf ${String(z.lauf_id).slice(0, 8)}`, ...z });
  }
}

// --- Zaehlen ------------------------------------------------------------------

/** Je Fragebogen und Feld: gesucht, je Weg gefunden, ohne Position, mehrdeutig. */
const zaehlung = new Map();
/** Je Fragebogen und Feld: gelesene Betraege, nicht im Text, davon gerechnet (ADR 0437). */
const gerechnetJe = new Map();

const ANPASSUNGSBETRAEGE = [
  'kaltmiete_alt', 'kaltmiete_neu', 'vorauszahlung_betriebskosten_alt', 'vorauszahlung_betriebskosten_neu',
  'vorauszahlung_heizkosten_alt', 'vorauszahlung_heizkosten_neu', 'gesamtmiete_alt', 'gesamtmiete_neu', 'erhoehung_betrag',
];

function zaehleGerechnete(bogen, gelesen, seiten) {
  if (bogen !== 'mietvertrag' && bogen !== 'mietanpassung') return;
  const texte = seiten.map((s) => s.markdown ?? '');
  if (!texte.some((t) => t.trim() !== '')) return;
  const stehtDa = blattprobe(texte);
  const cent = (w) => (typeof w === 'string' && w.trim() !== '' ? zahlDesBetrags(w) : null);
  let posten;
  let gerechnet;
  if (bogen === 'mietvertrag') {
    const sachen = (Array.isArray(gelesen.mietsachen) ? gelesen.mietsachen : [])
      .map((z, i) => ({ feld: `mietsache.${i + 1}`, name: '', cent: cent(z?.betrag) }));
    const zeilen = [
      ...['kaltmiete', 'vorauszahlung_betriebskosten', 'vorauszahlung_heizkosten'].map((f) => ({ feld: f, name: '', cent: cent(gelesen[f]) })),
      ...sachen,
    ];
    const gesamt = { feld: 'gesamtmiete', name: '', cent: cent(gelesen.gesamtmiete) };
    posten = [...zeilen, gesamt];
    gerechnet = gerechneteMietbetraege(zeilen, gesamt, stehtDa);
  } else {
    posten = ANPASSUNGSBETRAEGE.map((f) => ({ feld: f, name: '', cent: cent(gelesen[f]) }));
    gerechnet = gerechneteAnpassungsbetraege(posten, stehtDa);
  }
  for (const p of posten) {
    if (p.cent === null || p.cent <= 0 || (NUR_FELD && p.feld !== NUR_FELD)) continue;
    const schluessel = `${bogen} ${p.feld.replace(/\.\d+$/, '.*')}`;
    if (!gerechnetJe.has(schluessel)) gerechnetJe.set(schluessel, { betraege: 0, nichtDa: 0, gerechnet: 0 });
    const z = gerechnetJe.get(schluessel);
    z.betraege += 1;
    if (!stehtDa(p.feld, p.cent)) z.nichtDa += 1;
    if (gerechnet.has(p.feld)) z.gerechnet += 1;
  }
}
const faelle = [];
let neuVerankert = 0;

function zaehle(schluessel, v, zusatz) {
  if (!zaehlung.has(schluessel)) zaehlung.set(schluessel, { gesucht: 0, ohne: 0, mehrdeutig: 0, wege: {}, ohneNeu: 0 });
  const z = zaehlung.get(schluessel);
  z.gesucht += 1;
  if (!v.gefunden) z.ohne += 1;
  else {
    const weg = v.weg ?? 'ohne Weg';
    z.wege[weg] = (z.wege[weg] ?? 0) + 1;
    if (v.treffer > 1) z.mehrdeutig += 1;
  }
  if (zusatz !== undefined && !zusatz.gefunden) z.ohneNeu += 1;
}

for (const l of lesungen) {
  const bogen = l.bogen;
  if (!bogen || (NUR_BOGEN && bogen !== NUR_BOGEN)) continue;
  const gelesen = json(l.gelesen) ?? {};
  const gespeichert = json(l.verankerung) ?? {};
  const seiten = seitenAus(json(l.rohantwort));
  let heute = null;
  if (NEU || FAELLE) {
    try {
      heute = verankereGelesenes(bogen, gelesen, seiten);
      neuVerankert += 1;
    } catch {
      heute = null;
    }
  }
  zaehleGerechnete(bogen, gelesen, seiten);
  const kleinste = seiten.flatMap((s) => s.confidenceScores?.wordConfidenceScores ?? [])
    .reduce((m, w) => (typeof w.confidence === 'number' && w.confidence < m ? w.confidence : m), 1);

  for (const [feld, v] of Object.entries(gespeichert)) {
    if (!v?.gesucht || (NUR_FELD && feld !== NUR_FELD)) continue;
    // Die Zeilen einer Liste zaehlen zusammen: "position.3.betrag" unter "position.*.betrag".
    zaehle(`${bogen} ${feld.replace(/\.\d+(?=\.|$)/g, '.*')}`, v, NEU && heute ? heute[feld] ?? v : undefined);
    if (!FAELLE) continue;
    const jetzt = heute?.[feld] ?? v;
    if (jetzt.gefunden && jetzt.weg === 'ausschnitt') continue;
    // Der Schluessel eines Listenfelds traegt eine Nummer ("position.3"),
    // der Ausschnitt steht dann in der Zeile; hier zaehlt nur der Kopf.
    const ausschnitt = gelesen[`${feld}_fundstelle`];
    const roh = gelesen[feld];
    faelle.push({
      quelle: l.quelle, am: l.am, lesung: String(l.id).slice(0, 8), bogen, feld,
      ausschnitt: feld.includes('.') ? 'Liste' : typeof ausschnitt === 'string' && ausschnitt.trim() !== '' ? 'umformuliert' : 'fehlt',
      wert: typeof roh === 'string' && betragsziffern(roh) !== null ? 'Betrag' : 'Text',
      gespeichert: v.gefunden ? v.weg ?? 'ohne Weg' : 'keine Position',
      heute: heute ? (jetzt.gefunden ? jetzt.weg ?? 'ohne Weg' : 'keine Position') : '-',
      kleinste_sicherheit: Math.round(kleinste * 100) / 100,
    });
  }
}

// --- Ausgeben -----------------------------------------------------------------

const ausDerDatenbank = lesungen.filter((l) => l.quelle === 'Datenbank').length;
console.log(`Lesungen: ${lesungen.length} (Datenbank ${ausDerDatenbank}, gesicherte Laeufe ${lesungen.length - ausDerDatenbank})`);
if (NEU) console.log(`Mit dem heutigen Code neu verankert: ${neuVerankert}`);
console.log('');

const zeilen = [...zaehlung.entries()]
  .filter(([, z]) => z.ohne > 0 || z.ohneNeu > 0 || z.wege.betrag || NUR_FELD)
  .sort((a, b) => b[1].ohne - a[1].ohne || a[0].localeCompare(b[0]));
const kopf = NEU
  ? ['Fragebogen und Feld', 'gesucht', 'ohne Position', 'heute ohne', 'mehrdeutig', 'gefunden ueber']
  : ['Fragebogen und Feld', 'gesucht', 'ohne Position', 'mehrdeutig', 'gefunden ueber'];
const tabelle = zeilen.map(([name, z]) => {
  const wege = Object.entries(z.wege).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ');
  return NEU
    ? [name, z.gesucht, z.ohne, z.ohneNeu, z.mehrdeutig, wege]
    : [name, z.gesucht, z.ohne, z.mehrdeutig, wege];
});
const breiten = kopf.map((k, i) => Math.max(k.length, ...tabelle.map((t) => String(t[i]).length)));
const zeile = (t) => t.map((x, i) => (i === 0 || i === t.length - 1 ? String(x).padEnd(breiten[i]) : String(x).padStart(breiten[i]))).join('  ');
console.log(zeile(kopf));
for (const t of tabelle) console.log(zeile(t));
if (tabelle.length === 0) console.log('(kein Feld ohne Position)');

const summe = [...zaehlung.values()].reduce((s, z) => ({ gesucht: s.gesucht + z.gesucht, ohne: s.ohne + z.ohne, ohneNeu: s.ohneNeu + z.ohneNeu }),
  { gesucht: 0, ohne: 0, ohneNeu: 0 });
console.log('');
console.log(`Zusammen: ${summe.gesucht} gesuchte Felder, ${summe.ohne} ohne Position${NEU ? `, mit dem heutigen Code ${summe.ohneNeu}` : ''}.`);

console.log('');
console.log('Gerechnet statt abgelesen (ADR 0437): nicht im Text und genau aus anderen, die dort stehen.');
const gerechnetZeilen = [...gerechnetJe.entries()].sort((a, b) => b[1].gerechnet - a[1].gerechnet || a[0].localeCompare(b[0]));
const gKopf = ['Fragebogen und Feld', 'Betraege', 'nicht im Text', 'davon gerechnet'];
const gTabelle = gerechnetZeilen.map(([name, z]) => [name, z.betraege, z.nichtDa, z.gerechnet]);
const gBreiten = gKopf.map((k, i) => Math.max(k.length, ...gTabelle.map((t) => String(t[i]).length)));
const gZeile = (t) => t.map((x, i) => (i === 0 ? String(x).padEnd(gBreiten[i]) : String(x).padStart(gBreiten[i]))).join('  ');
console.log(gZeile(gKopf));
for (const t of gTabelle) console.log(gZeile(t));
if (gTabelle.length === 0) console.log('(keine Betraege mit Text)');

if (FAELLE) {
  console.log('');
  console.log('Faelle, in denen der Ausschnitt des Modells nicht getragen hat:');
  for (const f of faelle) {
    console.log(`  ${f.am}  ${f.quelle.padEnd(13)} ${f.lesung}  ${f.bogen} ${f.feld}  Ausschnitt ${f.ausschnitt}, Wert ${f.wert}, `
      + `gespeichert: ${f.gespeichert}, heute: ${f.heute}, kleinste Wortsicherheit ${f.kleinste_sicherheit}`);
  }
}
