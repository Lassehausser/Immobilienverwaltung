#!/usr/bin/env node
// Entfernt ein Konto vollstaendig: Zeilen, Verlauf, Laeufe, Dateien und die
// Anmeldung. Kein Archiv. Issue #1427, aus #698; ADR 0438, Punkt 2.
//
//   node scripts/konto-entfernen.mjs --email <adresse>
//       Probe: zaehlt, was entfernt wuerde, je Tabelle und je Eimer. Aendert
//       nichts.
//
//   node scripts/konto-entfernen.mjs --email <adresse> --wirklich
//       Entfernt. Fragt vorher nach der Adresse; ohne Terminal (etwa aus einem
//       Agenten heraus) verweigert es. Danach zaehlt es nach und nennt, was
//       uebrig ist; erwartet ist nichts.
//
// Der Unterschied zu scripts/konto-zuruecksetzen.mjs: dort bleibt die
// Anmeldung, und alles geht vorher ins Archiv `laeufe`, damit sich ein
// Testlauf auswerten laesst. Hier geht ein Tester, der seine Daten nicht mehr
// bei uns haben will. Archiviert wird deshalb nichts, und auch die Laeufe von
// frueher gehen mit.
//
// Was geschieht, in dieser Reihenfolge:
//   1. Die Dateien: jede Datei im Ordner des Kontos in jedem Eimer, also auch
//      `<konto>/entfernt/` (lib/server/beiseite.ts), und im Eimer `laeufe`
//      die Ordner der Laeufe dieses Kontos. Zuerst die Dateien, weil sich die
//      Ordner der Laeufe nur ueber die Zeilen finden lassen.
//   2. Die Laeufe: `laeufe.lauf` des Kontos, und mit ihnen `laeufe.zeile`.
//   3. Die Anmeldung. Mit ihr geht `profil` (Migration 0001, `on delete
//      cascade`), und mit dem Profil jede Zeile, die daran haengt: auch
//      `verlauf`, `protokoll`, `klickspur` und `feedback`. Der Verlauf haelt
//      dabei nichts fest, weil das Konto schon fort ist (Migration 0084).
//   4. Nachzaehlen: jede Tabelle mit `benutzer_id`, die Laeufe, die Dateien,
//      die Anmeldung. Erwartet ist ueberall null.
//
// Was es nicht erreicht, und das Skript sagt es am Ende: was am eigenen
// Rechner liegt (Sicherungen aus scripts/lauf-sichern.mjs, Ladezeiten unter
// ~/.hausverwaltung, Protokolle von `next dev`), und was der Lesedienst
// gesehen hat.
//
// Braucht die verknuepfte Supabase-CLI (npx supabase db query --linked) und
// .env im Repository (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
// Beide muessen dasselbe Projekt meinen; sonst bricht es vor allem anderen ab,
// wie scripts/konto-zuruecksetzen.mjs (Issue #1176, Punkt 2).

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { projektDerAdresse, pruefeSchreibziel } from './ziel.mjs';

const text = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// --- Der Kern, auch fuer tests/konto-entfernen.test.ts -----------------------
//
// `sql(abfrage)` gibt `{ zeilen }` oder `{ fehler }` zurueck, wie in den
// Skripten und Tests sonst auch. `speicher` ist `client.storage` mit dem
// Dienstschluessel, `admin` ist `client.auth.admin`.

/** Was zum Konto gehoert, gezaehlt: je Tabelle mit `benutzer_id`, Laeufe, Dateien, Anmeldung. */
export function zaehle(sql, id) {
  if (!UUID.test(id)) throw new Error(`Keine Kennung: ${id}`);
  const tabellen = sql(`select c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attname = 'benutzer_id' and not a.attisdropped
    where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
    order by c.relname`);
  if (tabellen.fehler) throw new Error(tabellen.fehler);
  const teile = [
    ...tabellen.zeilen.map((t) => `select ${text(t.relname)} as wo, count(*) as n from public.${JSON.stringify(t.relname)} where benutzer_id = ${text(id)}`),
    `select 'profil', count(*) from public.profil where id = ${text(id)}`,
    `select 'laeufe.lauf', count(*) from laeufe.lauf where benutzer_id = ${text(id)}`,
    `select 'laeufe.zeile', count(*) from laeufe.zeile z join laeufe.lauf l on l.id = z.lauf_id where l.benutzer_id = ${text(id)}`,
    `select 'auth.users', count(*) from auth.users where id = ${text(id)}`,
    `select 'dateien.' || bucket_id, count(*) from storage.objects
       where (storage.foldername(name))[1] = ${text(id)}
          or (bucket_id = 'laeufe' and (storage.foldername(name))[1] in (select l.id::text from laeufe.lauf l where l.benutzer_id = ${text(id)}))
       group by bucket_id`,
  ];
  const gezaehlt = sql(teile.join('\nunion all\n'));
  if (gezaehlt.fehler) throw new Error(gezaehlt.fehler);
  return Object.fromEntries(gezaehlt.zeilen.map((z) => [z.wo, Number(z.n)]));
}

/** Nur, was nicht null ist. */
export function uebrig(zaehlung) {
  return Object.fromEntries(Object.entries(zaehlung).filter(([, n]) => n > 0));
}

/** Die Pfade aller Dateien des Kontos, je Eimer: der eigene Ordner, dazu die Ordner seiner Laeufe in `laeufe`. */
function dateienDes(sql, id) {
  const d = sql(`select bucket_id, name from storage.objects
    where (storage.foldername(name))[1] = ${text(id)}
       or (bucket_id = 'laeufe' and (storage.foldername(name))[1] in (select l.id::text from laeufe.lauf l where l.benutzer_id = ${text(id)}))
    order by bucket_id, name`);
  if (d.fehler) throw new Error(d.fehler);
  const jeEimer = new Map();
  for (const z of d.zeilen) jeEimer.set(z.bucket_id, [...(jeEimer.get(z.bucket_id) ?? []), z.name]);
  return jeEimer;
}

/**
 * Entfernt das Konto, Schritte 1 bis 4 aus dem Kopf. Gibt zurueck, was danach
 * noch gezaehlt wird (erwartet: `{}`). Wirft, wenn ein Schritt scheitert; was
 * bis dahin entfernt ist, bleibt entfernt, und ein zweiter Aufruf macht weiter.
 */
export async function entferneKonto({ sql, speicher, admin, id, melde = () => {} }) {
  if (!UUID.test(id)) throw new Error(`Keine Kennung: ${id}`);

  // 1. Dateien
  for (const [eimer, namen] of dateienDes(sql, id)) {
    for (let i = 0; i < namen.length; i += 100) {
      const { error } = await speicher.from(eimer).remove(namen.slice(i, i + 100));
      if (error) throw new Error(`Dateien in ${eimer}: ${error.message}`);
    }
    melde(`  ${namen.length} Dateien in ${eimer} entfernt`);
  }

  // 2. Laeufe, mit ihren Zeilen (on delete cascade)
  const laeufe = sql(`delete from laeufe.lauf where benutzer_id = ${text(id)} returning id`);
  if (laeufe.fehler) throw new Error(`Laeufe: ${laeufe.fehler}`);
  melde(`  ${laeufe.zeilen.length} Laeufe entfernt`);

  // 3. Die Anmeldung, und mit ihr das Profil und alles daran
  const da = sql(`select 1 from auth.users where id = ${text(id)}`);
  if (da.fehler) throw new Error(da.fehler);
  if (da.zeilen.length > 0) {
    const { error } = await admin.deleteUser(id);
    if (error) throw new Error(`Anmeldung: ${error.message}`);
    melde('  Anmeldung entfernt, mit ihr das Profil und alles daran');
  }
  // Ein Profil ohne Anmeldung gibt es nicht (Fremdschluessel), aber eine
  // Zeile mit `benutzer_id` ohne Profil auch nicht: alle verweisen auf profil.

  // 4. Nachzaehlen
  return uebrig(zaehle(sql, id));
}

// --- Aufruf von der Kommandozeile --------------------------------------------

function zeige(zaehlung) {
  const eintraege = Object.entries(zaehlung).filter(([, n]) => n > 0).sort();
  if (eintraege.length === 0) { console.log('  nichts'); return; }
  for (const [wo, n] of eintraege) console.log(`    ${wo.padEnd(38)} ${n}`);
}

async function hauptprogramm() {
  const argumente = process.argv.slice(2);
  const wert = (name) => { const i = argumente.indexOf(name); return i >= 0 ? argumente[i + 1] : undefined; };
  const EMAIL = wert('--email');
  const WIRKLICH = argumente.includes('--wirklich');
  const abbruch = (satz) => { console.error(satz); process.exit(1); };
  if (!EMAIL) abbruch('Aufruf: node scripts/konto-entfernen.mjs --email <adresse> [--wirklich]');

  const REPO = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
  for (const zeile of existsSync(`${REPO}/.env`) ? readFileSync(`${REPO}/.env`, 'utf8').split('\n') : []) {
    const t = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (t && process.env[t[1]] === undefined) process.env[t[1]] = t[2].trim().replace(/^["']|["']$/g, '');
  }

  // Welches Projekt: wie in scripts/konto-zuruecksetzen.mjs. Die Zeilen gehen
  // ueber die CLI, die Dateien und die Anmeldung ueber .env, und beide muessen
  // dasselbe Projekt meinen.
  const PROJEKT = existsSync(`${REPO}/supabase/.temp/project-ref`)
    ? readFileSync(`${REPO}/supabase/.temp/project-ref`, 'utf8').trim() || null
    : null;
  const ADRESSE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? null;
  if (!PROJEKT) abbruch('Kein Projekt mit der CLI verknuepft (supabase/.temp/project-ref fehlt). Nichts geschehen.');
  if (!ADRESSE) abbruch('NEXT_PUBLIC_SUPABASE_URL fehlt in .env. Nichts geschehen.');
  const ausAdresse = projektDerAdresse(ADRESSE);
  if (ausAdresse !== PROJEKT) {
    abbruch(
      'Die Zeilen und die Dateien liegen in verschiedenen Projekten. Nichts geschehen.\n'
        + `  CLI (supabase/.temp/project-ref):  ${PROJEKT}\n`
        + `  .env (NEXT_PUBLIC_SUPABASE_URL):   ${ADRESSE} -> ${ausAdresse ?? 'kein gehostetes Projekt'}`,
    );
  }
  // Ein Testerkonto zu entfernen ist der Zweck dieses Skripts (#1427), aber
  // nur mit ausdruecklicher Angabe (ADR 0450, Punkt 7).
  pruefeSchreibziel({ projekt: PROJEKT, wurzel: REPO, argumente });

  const sql = (abfrage) => {
    const lauf = spawnSync('npx', ['supabase', 'db', 'query', '--linked', '--output-format', 'json', abfrage], {
      cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    });
    if (lauf.status !== 0) return { fehler: `${lauf.stdout}\n${lauf.stderr}` };
    const start = lauf.stdout.search(/[[{]/);
    if (start < 0) return { zeilen: [] };
    try {
      const antwort = JSON.parse(lauf.stdout.slice(start));
      return { zeilen: Array.isArray(antwort) ? antwort : (antwort.rows ?? []) };
    } catch {
      return { fehler: `Antwort nicht lesbar:\n${lauf.stdout}` };
    }
  };

  const wer = sql(`select id from auth.users where lower(email) = lower(${text(EMAIL)})`);
  if (wer.fehler) abbruch(wer.fehler);
  if (wer.zeilen.length !== 1) abbruch(`Zu ${EMAIL} gibt es ${wer.zeilen.length} Konten. Nichts geschehen.`);
  const ID = wer.zeilen[0].id;

  console.log(`Projekt ${PROJEKT}, Konto ${EMAIL} (${ID}).`);
  console.log(WIRKLICH ? 'Vorher:' : 'Probe, nichts geaendert. Entfernt wuerde, ohne Archiv:');
  zeige(zaehle(sql, ID));
  console.log('\n  dazu jede Zeile, die nur ueber einen Verweis am Konto haengt (etwa die Zuordnung der Mieter zu einem Mietverhaeltnis).');

  if (!WIRKLICH) {
    console.log(`\nZum Ausfuehren, im eigenen Terminal:\n\n  node scripts/konto-entfernen.mjs --email ${EMAIL} --wirklich\n`);
    process.exit(0);
  }

  if (!process.stdin.isTTY) abbruch('--wirklich nur im eigenen Terminal: es fragt vorher nach. Nichts geschehen.');
  const frage = createInterface({ input: process.stdin, output: process.stdout });
  const antwort = await frage.question(
    `\nKonto ${EMAIL} im Projekt ${PROJEKT} wird vollstaendig entfernt, ohne Archiv und ohne Weg zurueck.\n`
    + 'Zur Bestaetigung die Adresse noch einmal eintippen: ',
  );
  frage.close();
  if (antwort.trim().toLowerCase() !== EMAIL.toLowerCase()) abbruch('Stimmt nicht ueberein. Nichts geschehen.');

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) abbruch('SUPABASE_SERVICE_ROLE_KEY fehlt in .env. Nichts geschehen.');
  const teile = process.env.SUPABASE_SERVICE_ROLE_KEY.split('.');
  if (teile.length === 3) {
    let ref = null;
    try { ref = JSON.parse(Buffer.from(teile[1], 'base64url').toString('utf8')).ref ?? null; } catch { /* kein JWT */ }
    if (ref && ref !== PROJEKT) abbruch(`SUPABASE_SERVICE_ROLE_KEY gehoert zum Projekt ${ref}, nicht zu ${PROJEKT}. Nichts geschehen.`);
  }
  const require = createRequire(`${REPO}/package.json`);
  const { createClient } = require('@supabase/supabase-js');
  const dienst = createClient(ADRESSE, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  let rest;
  try {
    rest = await entferneKonto({ sql, speicher: dienst.storage, admin: dienst.auth.admin, id: ID, melde: console.log });
  } catch (e) {
    abbruch(`Abgebrochen: ${e instanceof Error ? e.message : String(e)}\nWas bis dahin entfernt ist, bleibt entfernt. Ein zweiter Aufruf macht weiter.`);
  }

  console.log('\nNachgezaehlt, uebrig:');
  zeige(rest);
  if (Object.keys(rest).length > 0) abbruch('\nEs ist nicht alles entfernt. Ein zweiter Aufruf versucht es noch einmal.');

  console.log(`
Das Konto ist in diesem Projekt vollstaendig entfernt.

Nicht erreicht hat das Skript, was ausserhalb der Datenbank liegt:
  - Sicherungen eines Laufs am eigenen Rechner (.claude/skills/testlauf/scripts/lauf-sichern.mjs),
  - Ladezeiten unter ~/.hausverwaltung/ladezeiten und Protokolle von next dev,
  - die naechtlichen Sicherungen (ADR 0450); sie laufen nach 180 Tagen aus.
    Ein Ruecksprung in dieser Zeit braechte das Konto zurueck.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await hauptprogramm();
}
