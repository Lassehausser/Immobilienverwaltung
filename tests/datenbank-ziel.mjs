// Vor jeder Datei mit Datenbanktests: gegen welche Datenbank sie schreibt.
// #1425, Durchsicht vom 2026-11-04, Befund 1.
//
// Die Datenbanktests legen mit dem Dienstschluessel Konten an, schreiben und
// loeschen. Bis zum 2026-11-04 fragten sie nur den Merker ISOLATIONSTEST=ja;
// stand in .env die Datenbank der Tester, liefen sie dort. Jetzt gilt fuer sie
// dieselbe Wache wie fuer die Skripte (scripts/ziel.mjs), und zwar wie fuer
// ein Skript, das dort nie schreibt: die Datenbank der Tester und jedes
// unbekannte Projekt brechen die Datei ab, bevor ein Test laeuft.
//
// Eingehaengt in vitest.config.ts fuer die Gruppe `datenbank`. Eine .mjs und
// keine .ts, weil tsc die Typen von scripts/ziel.mjs nicht kennt.

import { bewerteZiel, ladeProjekte, projektDerAdresse } from '../scripts/ziel.mjs';

const adresse = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (adresse) {
  const urteil = bewerteZiel(projektDerAdresse(adresse), ladeProjekte(process.cwd()), [], { nieTester: true });
  if (!urteil.erlaubt) {
    throw new Error(`Datenbanktests laufen hier nicht. ${urteil.satz.replace('Nichts geschrieben.', 'Kein Test gelaufen.')}`);
  }
}
