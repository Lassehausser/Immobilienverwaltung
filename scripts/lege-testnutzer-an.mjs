#!/usr/bin/env node
// Legt die beiden Testbestaende aus ADR 0046 in der Uebungsdatenbank an.
//
// Sie sind Bestaende und keine Personen: A ist der gemeinsame Arbeitsbestand,
// den beide Beteiligten sehen und bedienen, B existiert allein, um die
// Trennung zu beweisen. Beide Personen koennen beide annehmen.
//
// Das ist die EINZIGE Stelle im Baum, die den Dienstschluessel benutzt, und
// sie laeuft nur von Hand. Ein Mitarbeiter bekommt die Projekt-URL, den
// oeffentlichen Schluessel und die beiden Passwoerter — nie den
// Dienstschluessel. Nach ADR 0045 kommt der ohnehin nicht mehr nach app/
// oder lib/ ausserhalb des Schluesselraums.
//
// Zweimal ausgefuehrt aendert nichts: vorhandene Nutzer werden uebersprungen.
//
// Aufruf:
//   node scripts/lege-testnutzer-an.mjs            anlegen
//   node scripts/lege-testnutzer-an.mjs --pruefe   nur nachsehen, nichts anlegen

import { existsSync, readFileSync } from 'node:fs';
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

const NUR_PRUEFEN = process.argv.includes('--pruefe');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;

const BESTAENDE = [
  { schluessel: 'a', name: 'Testbestand A (gemeinsam)' },
  { schluessel: 'b', name: 'Testbestand B (beweist die Trennung)' },
];

// --- Voraussetzungen --------------------------------------------------------
// Kein stilles Ueberspringen, dieselbe Haltung wie im Isolationstest.

const fehlt = [];
if (!url) fehlt.push('NEXT_PUBLIC_SUPABASE_URL');
if (!dienstSchluessel) fehlt.push('SUPABASE_SERVICE_ROLE_KEY');
for (const { schluessel } of BESTAENDE) {
  const gross = schluessel.toUpperCase();
  if (!process.env[`TESTBESTAND_${gross}_EMAIL`]) fehlt.push(`TESTBESTAND_${gross}_EMAIL`);
  if (!process.env[`TESTBESTAND_${gross}_PASSWORT`]) fehlt.push(`TESTBESTAND_${gross}_PASSWORT`);
}

if (fehlt.length) {
  console.error('In .env fehlen:\n' + fehlt.map((f) => '  ' + f).join('\n'));
  console.error(
    '\nDie Vorlage steht in .env.example. Waehle die Adressen unter einer Domaene,\n'
      + 'die niemandem gehoert, etwa @example.invalid, und Passwoerter, die du\n'
      + 'nirgends sonst benutzt: sie stehen im Klartext in .env.',
  );
  process.exit(1);
}

// Die Uebungsdatenbank aus ADR 0017, nicht die Echtdatenbank. Aus dem Skript
// heraus ist das nicht zu beweisen — die URL sieht in beiden Faellen gleich
// aus. Deshalb wird es gesagt und nicht geprueft.
if (process.env.ISOLATIONSTEST !== 'ja') {
  console.error(
    'ISOLATIONSTEST ist nicht auf "ja" gesetzt.\n\n'
      + 'Dieses Skript legt Nutzer an und schreibt in die Datenbank, auf die\n'
      + 'NEXT_PUBLIC_SUPABASE_URL zeigt. Dieselbe Freigabe schuetzt den\n'
      + 'Isolationstest davor, das mit einer Echtdatenbank zu tun (ADR 0016,\n'
      + '0017, 0024). Setze sie, wenn oben die Uebungsdatenbank steht.',
  );
  process.exit(1);
}

// Seit dem 2026-10-30 laesst es sich doch pruefen (ADR 0450, Punkt 7): die
// Testbestaende gehoeren nie in die Datenbank der Tester.
pruefeSchreibziel({
  projekt: projektDerAdresse(url),
  wurzel: new URL('..', import.meta.url).pathname.replace(/\/$/, ''),
  argumente: process.argv.slice(2),
  nieTester: true,
});

const dienst = createClient(url, dienstSchluessel, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// --- Lauf --------------------------------------------------------------------

const { data: vorhandene, error: listenFehler } = await dienst.auth.admin.listUsers();
if (listenFehler) {
  console.error(`Die Nutzerliste ist nicht zu lesen: ${listenFehler.message}`);
  process.exit(1);
}
const nachEmail = new Map(vorhandene.users.map((u) => [u.email?.toLowerCase(), u]));

console.log(`Datenbank: ${new URL(url).host}`);
console.log(`Vorhandene Auth-Nutzer: ${vorhandene.users.length}\n`);

let angelegt = 0;
for (const { schluessel, name } of BESTAENDE) {
  const gross = schluessel.toUpperCase();
  const email = process.env[`TESTBESTAND_${gross}_EMAIL`];
  const passwort = process.env[`TESTBESTAND_${gross}_PASSWORT`];
  const schon = nachEmail.get(email.toLowerCase());

  if (schon) {
    // Auch bei einem vorhandenen Nutzer kann die profil-Zeile fehlen, etwa
    // wenn ein frueherer Lauf dazwischen abgebrochen ist. Ohne sie greift
    // keine einzige Zugriffsregel, weil benutzer_id ins Leere zeigt.
    const { data: profil } = await dienst.from('profil').select('id').eq('id', schon.id).maybeSingle();
    console.log(`Bestand ${gross}: vorhanden (${email})${profil ? '' : ' — aber ohne profil-Zeile'}`);
    // Die Kennzeichnung aus ADR 0396: ohne sie legt der Bestand sein Profil
    // nach einem Zuruecksetzen nicht wieder an (Migration 0137).
    if (schon.app_metadata?.eingeladen !== true && !NUR_PRUEFEN) {
      const { error } = await dienst.auth.admin.updateUserById(schon.id, {
        app_metadata: { ...(schon.app_metadata ?? {}), eingeladen: true },
      });
      if (error) { console.error(`  Kennzeichnung nachtragen: ${error.message}`); process.exit(1); }
      console.log('  Kennzeichnung "eingeladen" nachgetragen.');
    }
    if (!profil && !NUR_PRUEFEN) {
      const { error } = await dienst.from('profil').insert({ id: schon.id, anzeigename: name });
      if (error) { console.error(`  Profil nachtragen: ${error.message}`); process.exit(1); }
      console.log('  profil-Zeile nachgetragen.');
    }
    continue;
  }

  if (NUR_PRUEFEN) {
    console.log(`Bestand ${gross}: FEHLT (${email})`);
    continue;
  }

  const { data, error } = await dienst.auth.admin.createUser({
    email,
    password: passwort,
    email_confirm: true,
    // Nur der Dienstschluessel setzt app_metadata (ADR 0396, Migration 0137).
    app_metadata: { eingeladen: true },
  });
  if (error) {
    console.error(`Bestand ${gross} anlegen: ${error.message}`);
    process.exit(1);
  }

  const { error: profilFehler } = await dienst
    .from('profil')
    .insert({ id: data.user.id, anzeigename: name });
  if (profilFehler) {
    console.error(`Bestand ${gross}, profil-Zeile: ${profilFehler.message}`);
    process.exit(1);
  }

  console.log(`Bestand ${gross}: angelegt (${email})`);
  angelegt += 1;
}

if (NUR_PRUEFEN) {
  console.log('\nNur nachgesehen, nichts angelegt.');
  process.exit(0);
}

console.log(
  angelegt === 0
    ? '\nBeide Bestaende waren schon da. Nichts geaendert.'
    : `\n${angelegt} ${angelegt === 1 ? 'Bestand' : 'Bestaende'} angelegt.`,
);
console.log(
  'Die Oberflaeche schaltet zwischen beiden um, sobald TESTSITZUNG=ja gesetzt ist.\n'
    + 'Ein Mitarbeiter braucht dafuer die Projekt-URL, den anon-Schluessel und die\n'
    + 'beiden Passwoerter — nicht diesen Dienstschluessel.',
);
