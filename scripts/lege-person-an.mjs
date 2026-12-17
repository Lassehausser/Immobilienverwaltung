#!/usr/bin/env node
// Legt einen Menschen als Nutzer an. ADR 0067.
//
// Unterschied zu scripts/lege-testnutzer-an.mjs in einem Satz: dort entstehen
// zwei **Bestaende** mit Zugangsdaten aus .env, hier entsteht eine **Person**
// mit ihrer eigenen Adresse und einem Passwort, das nirgends abgelegt wird.
//
// Das Passwort kommt ueber die Umgebung und ausdruecklich nicht aus .env und
// nicht aus der Befehlszeile: was in .env steht, steht im Klartext auf der
// Platte, und was in der Befehlszeile steht, steht in der Verlaufsdatei der
// Shell. Ein fuehrendes Leerzeichen haelt den Aufruf bei den ueblichen
// Einstellungen aus dem Verlauf heraus:
//
//    PASSWORT='…' node scripts/lege-person-an.mjs vermieter@example.invalid 'Vorname Nachname'
//
// Besser noch, weil das Passwort dann nirgends als Text erscheint:
//
//    read -rs PASSWORT && export PASSWORT
//    node scripts/lege-person-an.mjs vermieter@example.invalid 'Vorname Nachname'
//    unset PASSWORT
//
// Wie beim Testnutzer-Skript ist dies eine der wenigen Stellen, die den
// Dienstschluessel benutzen, und sie laeuft nur von Hand. Nach ADR 0045 kommt
// er ohnehin nicht nach app/ oder lib/ ausserhalb des Schluesselraums.
//
// Zweimal ausgefuehrt aendert nichts: ein vorhandener Nutzer wird nicht
// angefasst, eine fehlende profil-Zeile aber nachgetragen.
//
// **Die Kennzeichnung `eingeladen`** (ADR 0396, Migration 0137). Ein Profil
// legt seit dem 2026-10-18 nur ein Konto an, das sie in `app_metadata` traegt,
// und setzen kann sie nur der Dienstschluessel. Dieses Skript setzt sie beim
// Anlegen und traegt sie bei einem vorhandenen Konto nach, dem sie fehlt --
// so auch fuer ein Konto von vor der Migration, falls die Migration
// `auth.users` nicht schreiben durfte.
//
// **Mit `--link` statt Passwort** (ADR 0452, Issue #699). Das Konto entsteht
// ohne Passwort, und das Skript gibt einen Link aus, der einmal gilt. Lasse
// schickt ihn selbst; er fuehrt auf die Seite "Passwort setzen" der Anwendung.
// Fuer ein vorhandenes Konto gibt `--link` einen neuen Link aus: das ist der
// Weg, wenn jemand sein Passwort vergessen hat. Wohin der Link fuehrt, steht
// in APP_ADRESSE (die Adresse der Anwendung, ohne Pfad), und diese Adresse
// muss im Dashboard unter Authentication, URL Configuration erlaubt sein.
//
//    APP_ADRESSE=https://… node scripts/lege-person-an.mjs <adresse> '<name>' --link --testerdatenbank
//
// **`--testerdatenbank`**: gegen die Datenbank der Tester schreibt das Skript
// nur mit dieser Angabe (ADR 0450, Punkt 7; scripts/ziel.mjs).

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { createClient } from '@supabase/supabase-js';
import { projektDerAdresse, pruefeSchreibziel } from './ziel.mjs';

// --- .env von Hand lesen, wie in vitest.config.ts --------------------------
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

const argumente = process.argv.slice(2);
const [email, anzeigename] = argumente.filter((a) => !a.startsWith('--'));
const MIT_LINK = argumente.includes('--link');
const passwort = MIT_LINK ? undefined : process.env.PASSWORT;

function abbruch(text) {
  console.error(text);
  process.exit(1);
}

/** Das Projekt im Feld `ref` eines Schluessels, der ein JWT ist, sonst null. */
function projektDesSchluessels(schluessel) {
  const teile = String(schluessel).split('.');
  if (teile.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(teile[1], 'base64url').toString('utf8')).ref ?? null;
  } catch {
    return null;
  }
}

if (!email || !anzeigename) {
  abbruch(
    'Aufruf: PASSWORT=… node scripts/lege-person-an.mjs <adresse> <anzeigename>\n\n'
      + 'Beispiel:\n'
      + "  read -rs PASSWORT && export PASSWORT\n"
      + "  node scripts/lege-person-an.mjs zweiter@example.invalid 'Nico'\n"
      + '  unset PASSWORT\n\n'
      + 'Oder ohne Passwort, mit einem Link zum Selbstsetzen:\n'
      + "  APP_ADRESSE=https://… node scripts/lege-person-an.mjs <adresse> '<name>' --link",
  );
}
const appAdresse = (process.env.APP_ADRESSE ?? '').replace(/\/+$/, '');
if (MIT_LINK && !/^https?:\/\/[^/]+$/.test(appAdresse)) {
  abbruch('Mit --link braucht es APP_ADRESSE, die Adresse der Anwendung ohne Pfad, etwa https://….fly.dev.');
}
if (!MIT_LINK && !passwort) abbruch('PASSWORT ist nicht gesetzt. Siehe Kopf dieser Datei.');

// Supabase verlangt von sich aus sechs Zeichen. Zehn, wie im Dashboard der
// Anmeldung eingestellt und wie die Seite es verspricht (Entscheidung 9 vom
// 2026-10-18, Issue #1175): dies wird ein Zugang zu echten Objektdaten und
// nicht zu einem Wegwerfbestand. Bis zum 2026-10-18 stand hier acht.
const MINDESTLAENGE = 10;
if (passwort !== undefined && passwort.length < MINDESTLAENGE) abbruch(`Das Passwort ist kuerzer als ${MINDESTLAENGE} Zeichen.`);

// Nach oben eine harte Grenze, und sie kommt nicht von hier: Supabase legt
// Passwoerter mit bcrypt ab, und bcrypt liest hoechstens 72 Bytes. Darueber
// antwortet der Dienst mit "Internal Server Error" — ein 500 ohne jeden
// Hinweis darauf, woran es lag.
//
// Am 2026-09-08 hat der Gruender genau das zweimal hintereinander bekommen und
// den Fehler bei sich gesucht. Reproduziert: 72 Bytes gehen, 73 nicht.
//
// **Bytes und nicht Zeichen.** Ein Umlaut zaehlt zwei, ein Emoji vier. Ein
// Passwort aus einem Verwalter ist schnell darueber.
const bytes = passwort === undefined ? 0 : Buffer.byteLength(passwort, 'utf8');
if (bytes > 72) {
  abbruch(
    `Das Passwort ist ${bytes} Bytes lang, erlaubt sind 72.\n\n`
      + 'Das ist die Grenze von bcrypt, mit dem Supabase Passwoerter ablegt.\n'
      + 'Darueber antwortet der Dienst mit "Internal Server Error" statt mit\n'
      + 'einer Meldung — deshalb steht die Pruefung hier und nicht dort.\n\n'
      + (passwort.length === bytes
          ? 'Nimm ein kuerzeres Passwort.'
          : `Es sind ${passwort.length} Zeichen, aber ${bytes} Bytes: Umlaute zaehlen\n`
            + 'zwei, Emoji vier. Nimm ein kuerzeres Passwort.'),
  );
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url) abbruch('NEXT_PUBLIC_SUPABASE_URL fehlt in .env.');
if (!dienstSchluessel) abbruch('SUPABASE_SERVICE_ROLE_KEY fehlt in .env.');

const dienst = createClient(url, dienstSchluessel, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Das Ziel nennen und bestaetigen lassen, bevor mit dem Dienstschluessel
// etwas angelegt wird (Issue #1176, Punkt 2). Ist das Repository mit der CLI
// an ein anderes Projekt verknuepft als .env, ist eines von beiden ein
// Versehen: dann bricht es ab, statt zu raten, welches gemeint ist.
const projekt = projektDerAdresse(url);
// Aus der Wurzel des Repositorys und nicht aus dem Verzeichnis des Aufrufs,
// wie in konto-zuruecksetzen.mjs: sonst entfiele der Vergleich still.
const wurzel = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
const verknuepft = existsSync(`${wurzel}/supabase/.temp/project-ref`)
  ? readFileSync(`${wurzel}/supabase/.temp/project-ref`, 'utf8').trim() || null
  : null;
if (verknuepft && projekt !== verknuepft) {
  abbruch(
    'Die CLI und .env zeigen auf verschiedene Projekte. Nichts angelegt.\n'
      + `  CLI (supabase/.temp/project-ref):  ${verknuepft}\n`
      + `  .env (NEXT_PUBLIC_SUPABASE_URL):   ${url} -> ${projekt ?? 'kein gehostetes Projekt'}`,
  );
}
// Ein Dienstschluessel alter Bauart ist ein JWT und nennt sein Projekt selbst.
const schluesselProjekt = projektDesSchluessels(dienstSchluessel);
if (schluesselProjekt && projekt && schluesselProjekt !== projekt) {
  abbruch(`SUPABASE_SERVICE_ROLE_KEY gehoert zum Projekt ${schluesselProjekt}, die Adresse zu ${projekt}. Nichts angelegt.`);
}

pruefeSchreibziel({ projekt, wurzel, argumente });
console.log(`Datenbank: ${new URL(url).host}${verknuepft ? ' (wie die CLI)' : ''}`);
if (!process.stdin.isTTY) abbruch('Nur im eigenen Terminal: es fragt vor dem Anlegen nach. Nichts angelegt.');
const frage = createInterface({ input: process.stdin, output: process.stdout });
const bestaetigt = await frage.question(`${email} in ${new URL(url).host} anlegen? Zur Bestaetigung "ja": `);
frage.close();
if (bestaetigt.trim().toLowerCase() !== 'ja') abbruch('Nicht bestaetigt. Nichts angelegt.');

// Seitenweise: die Liste kommt in Seiten zu 50, und in der Uebungsdatenbank
// stehen Hunderte Testkonten. Bis zum 2026-10-18 las das Skript nur die erste
// Seite und hielt ein vorhandenes Konto weiter hinten fuer neu.
async function sucheKonto(adresse) {
  for (let seite = 1; seite <= 100; seite += 1) {
    const { data, error } = await dienst.auth.admin.listUsers({ page: seite, perPage: 1000 });
    if (error) abbruch(`Die Nutzerliste ist nicht zu lesen: ${error.message}`);
    const treffer = data.users.find((u) => u.email?.toLowerCase() === adresse.toLowerCase());
    if (treffer) return treffer;
    if (data.users.length < 1000) return null;
  }
  abbruch('Die Nutzerliste endet nach hundert Seiten nicht.');
}

/**
 * Gibt einen Link aus, der einmal gilt und auf "Passwort setzen" fuehrt.
 *
 * Art `recovery` und nicht `invite`: der Link fuer eine Einladung legt das
 * Konto selbst an und gilt nur, solange es kein Passwort hat. Der Link zum
 * Zuruecksetzen gilt fuer ein neues Konto ohne Passwort genauso wie fuer ein
 * vorhandenes, also fuer beide Faelle aus ADR 0452 (Punkte 4 und 5). Er wird
 * nicht protokolliert und nirgends abgelegt; er steht nur hier auf der
 * Konsole.
 */
async function gibLinkAus(adresse) {
  const { data, error } = await dienst.auth.admin.generateLink({
    type: 'recovery',
    email: adresse,
    options: { redirectTo: `${appAdresse}/passwort-setzen` },
  });
  if (error || !data?.properties?.action_link) abbruch(`${adresse}, Link erzeugen: ${error?.message ?? 'keine Antwort'}`);
  console.log(`\nLink fuer ${adresse}, gilt einmal:\n\n  ${data.properties.action_link}\n`);
  console.log('Selbst verschicken. Wie lange er gilt, steht im Dashboard (Authentication, Email OTP Expiration).');
}

const schon = await sucheKonto(email);

if (schon) {
  // Die Kennzeichnung zuerst: ohne sie legt das Konto sein Profil nicht an,
  // wenn es nach einem Zuruecksetzen fehlt (Migration 0083 loescht es mit).
  if (schon.app_metadata?.eingeladen !== true) {
    const { error } = await dienst.auth.admin.updateUserById(schon.id, {
      app_metadata: { ...(schon.app_metadata ?? {}), eingeladen: true },
    });
    if (error) abbruch(`${email}, Kennzeichnung nachtragen: ${error.message}`);
    console.log(`${email}: Kennzeichnung "eingeladen" nachgetragen.`);
  }

  // Auch bei vorhandenem Nutzer kann die profil-Zeile fehlen. Ohne sie greift
  // keine einzige Zugriffsregel, weil benutzer_id ins Leere zeigt.
  const { data: profil } = await dienst.from('profil').select('id').eq('id', schon.id).maybeSingle();
  if (profil) {
    console.log(`${email}: vorhanden, mit profil-Zeile.`);
    if (MIT_LINK) await gibLinkAus(email);
    else console.log('Das Passwort wird nicht geaendert. Fuer ein neues: dasselbe mit --link.');
    process.exit(0);
  }
  const { error } = await dienst.from('profil').insert({ id: schon.id, anzeigename });
  if (error) abbruch(`Profil nachtragen: ${error.message}`);
  console.log(`${email}: vorhanden, profil-Zeile nachgetragen.`);
  if (MIT_LINK) await gibLinkAus(email);
  process.exit(0);
}

// email_confirm, weil in der Uebungsdatenbank kein Mailversand eingerichtet
// ist und eine unbestaetigte Adresse sich nicht anmelden koennte.
// `app_metadata` und nicht `user_metadata`: die zweite kann der Nutzer selbst
// aendern, die erste nur der Dienstschluessel (ADR 0396).
// Mit --link ohne Passwort: das setzt der Mensch selbst ueber den Link.
const { data, error } = await dienst.auth.admin.createUser({
  email,
  ...(passwort === undefined ? {} : { password: passwort }),
  email_confirm: true,
  app_metadata: { eingeladen: true },
});
if (error) abbruch(`${email} anlegen: ${error.message}`);

const { error: profilFehler } = await dienst
  .from('profil')
  .insert({ id: data.user.id, anzeigename });
if (profilFehler) {
  abbruch(
    `${email}, profil-Zeile: ${profilFehler.message}\n\n`
      + 'Der Auth-Nutzer ist angelegt, die profil-Zeile nicht. Ohne sie sieht\n'
      + 'dieser Zugang nichts. Skript erneut ausfuehren, es traegt sie nach.',
  );
}

console.log(`${email}: angelegt, mit profil-Zeile "${anzeigename}".`);
if (MIT_LINK) await gibLinkAus(email);
else console.log('Das Passwort steht nirgends in diesem Repository. Wer es vergisst, bekommt einen Link: dasselbe mit --link.');
