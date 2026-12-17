#!/usr/bin/env node
// Liest das Protokoll und gibt es als Zeitleiste aus. ADR 0068.
//
// --- Warum es das gibt -------------------------------------------------------
//
// Die Tabelle `protokoll` wird seit Migration 0026 geschrieben und war bis
// heute **von nichts gelesen** — keine Seite, keine Route, kein Skript. ADR
// 0068 sagt das selbst unter Folgen: "Es wird nirgends angezeigt."
//
// Am 2026-09-13 hat eine Testsitzung mit einer echten Nutzerin 73 Minuten
// gedauert, und danach musste sie von Hand aus der Tabelle zusammengesetzt
// werden, mit Abfragen, die niemand aufgeschrieben hat. Genau dafuer ist das
// hier: dieselbe Rekonstruktion, wiederholbar, in Sekunden.
//
// --- Was es nicht kann -------------------------------------------------------
//
// Das Protokoll haelt Handlungen fest, die durch `app/api/` gelaufen sind.
// Was der Nutzer **angesehen** hat, steht nicht darin: Seitenaufrufe sind
// GET-Anfragen und vermerken nichts. Vier Mal zurueckzunavigieren erzeugt
// null Zeilen, ein Sitzungsablauf ebenso. Wer das braucht, braucht eine
// zweite Tabelle — ADR 0068 laesst sie ausdruecklich zu und dieses Skript
// ersetzt sie nicht.
//
// Die Luecken in der Zeitleiste sind deshalb der interessanteste Teil der
// Ausgabe und nicht ihr Rand: eine Luecke von 13 Minuten zwischen zwei
// Handlungen ist das einzige Zeichen dafuer, dass dort etwas geschehen ist.
//
// --- Dienstschluessel --------------------------------------------------------
//
// Die Zugriffsregel auf `protokoll` erlaubt jedem nur die eigenen Zeilen. Eine
// Testsitzung nachzuvollziehen heisst aber, die Zeilen eines **anderen** zu
// lesen, und das geht nur am Riegel vorbei. Das Skript benutzt deshalb den
// Dienstschluessel und laeuft nur von Hand, wie scripts/lege-person-an.mjs.
// Nach ADR 0045 kommt er nicht nach app/ oder lib/ ausserhalb des
// Schluesselraums; scripts/ ist davon nicht betroffen.
//
// --- Aufruf ------------------------------------------------------------------
//
//    node scripts/protokoll.mjs                      # wer hat ueberhaupt etwas getan
//    node scripts/protokoll.mjs --wer <name|uuid>    # die Zeitleiste einer Person
//    node scripts/protokoll.mjs --wer Sandra --seit 2026-09-13
//    node scripts/protokoll.mjs --alle --seit 2026-09-13 --bis 2026-09-14
//
// `--wer` trifft auf einen Teil des Anzeigenamens oder auf die Kennung.
// Ohne `--seit` werden die letzten sieben Tage gezeigt.

import { existsSync, readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

// --- .env von Hand lesen, wie in scripts/lege-person-an.mjs -----------------
// Eine Bibliothek dafuer waere nach ADR 0005 freigabepflichtig.
function ladeEnv(datei) {
  if (!existsSync(datei)) return;
  for (const zeile of readFileSync(datei, 'utf8').split('\n')) {
    const treffer = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!treffer) continue;
    const [, name, roh] = treffer;
    if (process.env[name] !== undefined) continue; // Umgebung schlaegt Datei
    process.env[name] = roh.trim().replace(/^["']|["']$/g, '');
  }
}
ladeEnv('.env');
ladeEnv('.env.local');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const dienstschluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !dienstschluessel) {
  console.error(
    'NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY fehlen.\n' +
      'Beide stehen im Supabase-Dashboard unter Project Settings > API.',
  );
  process.exit(1);
}

// --- Befehlszeile ------------------------------------------------------------

function wert(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : (process.argv[i + 1] ?? null);
}

const gesuchter = wert('--wer');
const alle = process.argv.includes('--alle');
const tageVorgabe = 7;
const seit = wert('--seit') ?? new Date(Date.now() - tageVorgabe * 86400_000).toISOString().slice(0, 10);
const bis = wert('--bis');

const client = createClient(url, dienstschluessel, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// --- Lesen -------------------------------------------------------------------

const { data: profile, error: profilfehler } = await client
  .from('profil')
  .select('id, anzeigename, erstellt_am, einrichtung_abgeschlossen_am');

if (profilfehler) {
  console.error(`Profile liessen sich nicht lesen: ${profilfehler.message}`);
  process.exit(1);
}

const name = (id) => profile.find((p) => p.id === id)?.anzeigename ?? id.slice(0, 8);

let abfrage = client
  .from('protokoll')
  .select('*')
  .gte('zeitpunkt', `${seit}T00:00:00Z`)
  .order('zeitpunkt', { ascending: true })
  .limit(5000);
if (bis) abfrage = abfrage.lte('zeitpunkt', `${bis}T23:59:59Z`);

const { data: zeilen, error: protokollfehler } = await abfrage;

if (protokollfehler) {
  console.error(`Das Protokoll liess sich nicht lesen: ${protokollfehler.message}`);
  process.exit(1);
}

// --- Ausgabe -----------------------------------------------------------------

const zeit = (s) =>
  new Date(s).toLocaleString('de-DE', {
    timeZone: 'Europe/Berlin',
    dateStyle: 'short',
    timeStyle: 'medium',
  });

/** Eine Luecke in Worten. Sie ist der Grund, warum diese Ausgabe so aussieht. */
function luecke(sekunden) {
  if (sekunden < 60) return `${sekunden} s`;
  if (sekunden < 3600) return `${Math.round(sekunden / 60)} min`;
  return `${(sekunden / 3600).toFixed(1)} h`;
}

if (zeilen.length === 0) {
  console.log(`Keine Handlung seit ${seit}.`);
  process.exit(0);
}

const jePerson = new Map();
for (const z of zeilen) {
  if (!jePerson.has(z.benutzer_id)) jePerson.set(z.benutzer_id, []);
  jePerson.get(z.benutzer_id).push(z);
}

// Ohne --wer und ohne --alle: nur die Uebersicht, wer wann wie viel getan hat.
if (!gesuchter && !alle) {
  console.log(`Handlungen seit ${seit}: ${zeilen.length} in ${jePerson.size} Konten.\n`);
  const sortiert = [...jePerson.entries()].sort((a, b) => b[1].length - a[1].length);
  for (const [id, zs] of sortiert) {
    const dauer = (new Date(zs.at(-1).zeitpunkt) - new Date(zs[0].zeitpunkt)) / 1000;
    console.log(
      `${name(id).padEnd(28)} ${String(zs.length).padStart(4)} Handlungen  ` +
        `${zeit(zs[0].zeitpunkt)} bis ${zeit(zs.at(-1).zeitpunkt)}  (${luecke(dauer)})`,
    );
  }
  console.log('\nEine Zeitleiste dazu: --wer <name|uuid>, oder --alle fuer jede.');
  process.exit(0);
}

const gezeigt = gesuchter
  ? [...jePerson.entries()].filter(
      ([id]) =>
        id === gesuchter ||
        id.startsWith(gesuchter) ||
        name(id).toLowerCase().includes(gesuchter.toLowerCase()),
    )
  : [...jePerson.entries()];

if (gezeigt.length === 0) {
  console.error(`Niemand passt auf "${gesuchter}". Ohne Angabe zeigt das Skript alle Konten.`);
  process.exit(1);
}

for (const [id, zs] of gezeigt) {
  const profil = profile.find((p) => p.id === id);
  console.log(`\n${'='.repeat(78)}`);
  console.log(`${name(id)}   ${id}`);
  if (profil) {
    console.log(
      `Konto seit ${zeit(profil.erstellt_am)}` +
        (profil.einrichtung_abgeschlossen_am
          ? `, Einrichtung abgeschlossen ${zeit(profil.einrichtung_abgeschlossen_am)}`
          : ', Einrichtung nicht abgeschlossen'),
    );
  }
  const gesamt = (new Date(zs.at(-1).zeitpunkt) - new Date(zs[0].zeitpunkt)) / 1000;
  console.log(`${zs.length} Handlungen ueber ${luecke(gesamt)}`);
  console.log('='.repeat(78));

  let vorher = null;
  for (const z of zs) {
    const jetzt = new Date(z.zeitpunkt);
    const abstand = vorher ? Math.round((jetzt - vorher) / 1000) : 0;
    vorher = jetzt;
    /* Ab fuenf Minuten wird die Luecke hervorgehoben: dort hat der Nutzer
       etwas getan, was das Protokoll nicht sieht — gelesen, gesucht, aufgehoert
       oder sich neu angemeldet. */
    const marke = abstand >= 300 ? ' <<<' : '';
    const einzelheiten =
      z.einzelheiten && Object.keys(z.einzelheiten).length > 0 ? JSON.stringify(z.einzelheiten) : '';
    console.log(
      `${zeit(z.zeitpunkt)}  +${luecke(abstand).padStart(7)}${marke.padEnd(5)} ` +
        `${z.handlung.padEnd(38)} ${(z.gegenstand ?? '').padEnd(18)} ${einzelheiten}`,
    );
  }
}

console.log(
  '\nHinweis: `<<<` steht fuer eine Luecke von fuenf Minuten oder mehr. Was in\n' +
    'einer Luecke geschah, weiss das Protokoll nicht — es haelt nur fest, was\n' +
    'durch app/api/ gelaufen ist. Siehe ADR 0068.',
);
