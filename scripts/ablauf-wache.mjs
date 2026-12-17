#!/usr/bin/env node
/* Der Ablauf aus ABLAUF.md, an den Stellen erzwungen, die kein git-Hook
 * erreicht.
 *
 * git kennt drei Momente: pre-commit, pre-push, post-merge. Drei andere
 * kennt es nicht:
 *
 *   - **eine Nummer wird vergeben.** Das passiert beim Anlegen der Datei,
 *     lange vor dem Commit. Der pre-commit-Hook faengt es ab, aber erst am
 *     Ende — da steht die Nummer schon in Dateiname, Frontmatter und
 *     womoeglich in Verweisen.
 *   - **eine Pull Request wird eroeffnet.** `gh pr create` ist fuer git ein
 *     gewoehnlicher Prozess.
 *   - **ein Zusammenfuehren ist schiefgegangen.** Konfliktmarken in einer
 *     erzeugten Datei sieht git nicht als Fehler.
 *
 * Dieses Skript haengt an den Werkzeug-Hooks von Claude Code und prueft dort.
 *
 *   node scripts/ablauf-wache.mjs pre    an PreToolUse
 *   node scripts/ablauf-wache.mjs post   an PostToolUse
 *
 * Es prueft nur **nachpruefbare** Dinge. Eine Erinnerung, die bei jedem
 * Aufruf dasselbe sagt, wird nach zwei Tagen ueberlesen und ist dann keine
 * Pruefung mehr, sondern Rauschen. Was sich nicht pruefen laesst, steht in
 * ABLAUF.md und nirgends sonst.
 */

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const PHASE = process.argv[2] === 'post' ? 'post' : 'pre';

/** Blockiert den Werkzeugaufruf. Exit 2 ist die Form, die Claude Code liest;
 *  der Text auf stderr geht als Begruendung zurueck. Wie in wache.mjs. */
function blockieren(grund) {
  process.stderr.write(grund + '\n');
  process.exit(2);
}

function sh(befehl) {
  try {
    return execSync(befehl, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

let eingabe = '';
process.stdin.on('data', (d) => (eingabe += d));
process.stdin.on('end', () => {
  let ereignis;
  try {
    ereignis = JSON.parse(eingabe);
  } catch {
    process.exit(0); // Kein verwertbares Ereignis, nicht blockieren.
  }

  const werkzeug = ereignis?.tool_name ?? '';
  const pfad = ereignis?.tool_input?.file_path ?? '';
  const befehl = ereignis?.tool_input?.command ?? '';

  if (PHASE === 'pre') vorher(werkzeug, pfad, befehl);
  else nachher(werkzeug, befehl);
  process.exit(0);
});

// ---------------------------------------------------------------------------

function vorher(werkzeug, pfad, befehl) {
  // --- 1. Eine Nummer wird vergeben ---------------------------------------
  const istNummerndatei =
    /^docs\/entscheidungen\/.*\/(\d{4})-.*\.md$/.test(pfad) ||
    /^supabase\/migrations\/(\d{4})_.*\.sql$/.test(pfad);

  if (['Write', 'Edit', 'MultiEdit'].includes(werkzeug) && istNummerndatei) {
    // Nur beim Anlegen pruefen. Eine bestehende Datei zu aendern vergibt
    // keine Nummer und darf nicht bei jedem Satz den Server befragen.
    if (existsSync(pfad)) return;

    const ergebnis = sh('node scripts/nummern.mjs --pruefe 2>&1');
    const nr = pfad.match(/(\d{4})[-_]/)?.[1];
    const belegt = sh(`node scripts/nummern.mjs 2>&1`) ?? '';

    // Steht die Nummer schon auf einem fremden Zweig?
    const zeile = belegt
      .split('\n')
      .find((z) => new RegExp(`^\\s+${nr}\\s`).test(z));

    if (zeile && !zeile.includes('main')) {
      blockieren(
        `Die Nummer ${nr} ist auf einem anderen Zweig schon vergeben:\n` +
          `  ${zeile.trim()}\n\n` +
          `Git meldet das beim Zusammenfuehren NICHT — zwei Dateien mit derselben\n` +
          `Nummer in verschiedenen Ordnern sind fuer Git zwei verschiedene Dateien.\n` +
          `Bei Migrationen ueberspringt Supabase den fremden Schritt stillschweigend.\n\n` +
          `Freie Nummer holen:  node scripts/nummern.mjs --naechste\n` +
          `Siehe ABLAUF.md, Abschnitt "Bevor du eine Nummer vergibst".`,
      );
    }
    return;
  }

  if (werkzeug !== 'Bash' || !befehl) return;

  // --- 2. Eine Pull Request wird eroeffnet ---------------------------------
  if (/\bgh\s+pr\s+create\b/.test(befehl)) {
    const hatWirkung = /##\s*Wirkung/i.test(befehl);
    const hatAenderung = /##\s*(Änderung|Aenderung)/i.test(befehl);
    const ausDatei = /--body-file|-F\b/.test(befehl);

    if (ausDatei) return; // Der Text steht in einer Datei, hier nicht lesbar.

    if (!hatWirkung || !hatAenderung) {
      const fehlt = [!hatWirkung && 'Wirkung', !hatAenderung && 'Änderung']
        .filter(Boolean)
        .join(' und ');
      blockieren(
        `Der Beschreibung fehlt: ${fehlt}.\n\n` +
          `Eine Pull Request traegt seit dem 2026-09-05 ZWEI Texte, und nur einer\n` +
          `kommt aus dem Diff:\n\n` +
          `  ## Wirkung    was sich fuer den Vermieter aendert. OHNE in den Diff zu\n` +
          `                sehen geschrieben, am besten vor dem Bauen. Der Sollwert.\n` +
          `  ## Änderung   was im Diff steht, aus dem Diff geschrieben. Der Istwert.\n\n` +
          `Die Pruefung ist der Vergleich der beiden. Wer beide aus derselben Quelle\n` +
          `erzeugt, hat zwei Texte und keine Pruefung.\n\n` +
          `Vorlage: .github/PULL_REQUEST_TEMPLATE.md — ADR 0053, ABLAUF.md.`,
      );
    }
  }
}

// ---------------------------------------------------------------------------

function nachher(werkzeug, befehl) {
  if (werkzeug !== 'Bash' || !befehl) return;

  // --- 3. Ein Zusammenfuehren ist schiefgegangen ---------------------------
  //
  // Nur nach einem Befehl, der zusammenfuehren kann. Sonst liefe diese
  // Pruefung nach jedem `ls`.
  if (!/\bgit\s+(merge|pull|rebase|cherry-pick|stash\s+pop)\b/.test(befehl)) return;

  const karte = 'docs/entscheidungen/KARTE.md';
  if (!existsSync(karte)) return;

  const inhalt = readFileSync(karte, 'utf8');
  if (/^<<<<<<< |^=======$|^>>>>>>> /m.test(inhalt)) {
    blockieren(
      `${karte} enthaelt Konfliktmarken.\n\n` +
        `Diese Datei wird ERZEUGT und nie von Hand zusammengefuehrt. Eine Seite\n` +
        `nehmen, dann neu erzeugen:\n\n` +
        `  git checkout --ours ${karte}\n` +
        `  node scripts/karte.mjs\n\n` +
        `Siehe ABLAUF.md, Abschnitt "Beim Zusammenfuehren".`,
    );
  }

  const stand = 'docs/STAND.md';
  if (existsSync(stand) && /^<<<<<<< |^>>>>>>> /m.test(readFileSync(stand, 'utf8'))) {
    blockieren(
      `${stand} enthaelt Konfliktmarken.\n\n` +
        `Die Zahlen NEU AUSZAEHLEN, nicht eine Seite uebernehmen. Beide Seiten\n` +
        `koennen falsch sein — am 2026-09-09 waren sie es: main nannte fuenfzehn,\n` +
        `der Zweig einundzwanzig, richtig waren siebzehn.\n\n` +
        `Und dieselbe Aussage steht oft zweimal in der Datei. Der gepruefte Block\n` +
        `ist nur die eine Haelfte.\n\n` +
        `Siehe ABLAUF.md, Abschnitt "Beim Zusammenfuehren".`,
    );
  }
}
