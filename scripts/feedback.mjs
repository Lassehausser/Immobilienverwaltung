#!/usr/bin/env node
// Liest das Feedback der Tester. ADR 0442, Issue #1429, Migration 0149.
//
// Ein Konto kann sein Feedback nicht lesen, auch das eigene nicht; gelesen
// wird nur hier, mit dem Dienstschluessel aus .env, und nur auf die Konsole.
// Nichts davon geht nach GitHub: im Text kann ein Mieter, eine Anschrift oder
// ein Betrag stehen (ADR 0442, Punkt 4).
//
//   node scripts/feedback.mjs               Feedback der letzten sieben Tage
//   node scripts/feedback.mjs --seit 2026-11-01
//   node scripts/feedback.mjs --spur        dazu je Feedback die letzten
//                                           zwanzig Ereignisse der Klickspur
//
// Vor allem anderen nennt es das Projekt, gegen das es liest (ADR 0440,
// Punkt 5): Uebungsdatenbank und Datenbank der Tester sehen gleich aus.

import { existsSync, readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

// .env von Hand lesen, wie in scripts/lege-person-an.mjs (ADR 0005).
function ladeEnv(datei) {
  if (!existsSync(datei)) return;
  for (const zeile of readFileSync(datei, 'utf8').split('\n')) {
    const treffer = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!treffer) continue;
    const [, name, roh] = treffer;
    if (process.env[name] !== undefined) continue;
    process.env[name] = roh.trim().replace(/^["']|["']$/g, '');
  }
}
ladeEnv('.env');

function abbruch(text) {
  console.error(text);
  process.exit(1);
}

function schalter(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const schluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !schluessel) abbruch('NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY muessen in .env stehen.');

const seitRoh = schalter('--seit');
if (seitRoh !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(seitRoh)) abbruch('--seit erwartet ein Datum wie 2026-11-01.');
const seit = seitRoh ? new Date(`${seitRoh}T00:00:00`) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
const mitSpur = process.argv.includes('--spur');

const projekt = new URL(url).hostname.split('.')[0];
console.log(`Projekt ${projekt}, Feedback seit ${seit.toLocaleString('de-DE')}\n`);

const dienst = createClient(url, schluessel, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: eintraege, error } = await dienst
  .from('feedback')
  .select('id, benutzer_id, text, seite, element, fenster, klickspur_sitzung, klickspur_folge, geraet_zeit, erstellt_am')
  .gte('erstellt_am', seit.toISOString())
  .order('erstellt_am', { ascending: true });
if (error) abbruch(`Feedback lesen: ${error.message}`);

if (!eintraege.length) {
  console.log('Kein Feedback in diesem Zeitraum.');
  process.exit(0);
}

const { data: profile } = await dienst.from('profil').select('id, anzeigename');
const name = new Map((profile ?? []).map((p) => [p.id, p.anzeigename]));

for (const f of eintraege) {
  const wann = new Date(f.erstellt_am).toLocaleString('de-DE');
  const wer = name.get(f.benutzer_id) ?? f.benutzer_id;
  const wo = f.element ? `${f.element.art} „${f.element.beschriftung ?? ''}“` : 'allgemein';
  console.log(`${wann}  ${wer}  ${f.seite}  (${wo})`);
  console.log(`  ${f.text.replace(/\n/g, '\n  ')}`);

  if (mitSpur && f.klickspur_sitzung) {
    const { data: pakete } = await dienst
      .from('klickspur')
      .select('ereignisse')
      .eq('sitzung', f.klickspur_sitzung)
      // Nur die Spur desselben Kontos: die Kennung der Sitzung schickt der
      // Browser selbst, und ein Tester koennte die eines anderen angeben
      // (#1552, Sicherheitsdurchsicht vom 2026-11-04).
      .eq('benutzer_id', f.benutzer_id)
      .lte('folge', f.klickspur_folge)
      .order('folge', { ascending: false })
      .limit(5);
    const davor = (pakete ?? []).flatMap((p) => p.ereignisse).sort((a, b) => a.t - b.t).slice(-20);
    for (const e of davor) {
      const { t, art, ...rest } = e;
      console.log(`    ${new Date(t).toLocaleTimeString('de-DE')}  ${art}  ${JSON.stringify(rest)}`);
    }
  }
  console.log('');
}
console.log(`${eintraege.length} Feedback.`);
