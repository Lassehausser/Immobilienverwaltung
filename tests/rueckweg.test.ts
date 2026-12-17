// Kein neuer Umweg ohne Rueckweg. ADR 0373, Punkt 6, Issue #1041.
//
// Ein Verweis, der einen Ablauf verlaesst, traegt sein Rueckziel mit, damit
// die Zielseite nach der erledigten Handlung dorthin zurueckfuehren kann. Den
// Mechanismus baut die Oberflaeche; am 2026-10-15 gibt es ihn noch nicht, und
// jeder Verweis auf einen anderen Bereich ist ohne Rueckziel. Die Liste dieser
// Stellen steht in `tests/rueckweg-bestand.json`, die Bestandsaufnahme mit Art
// und Anlass in `docs/oberflaeche/umwege.md`.
//
// Die Pruefung ist eine Sperrklinke wie die Satzregeln (ADR 0334): je
// Zielbereich darf die Zahl der Verweise ohne Rueckziel sinken, aber nicht
// steigen. Gezaehlt wird ueber alle Dateien zusammen, damit ein Verweis beim
// Umbenennen oder Verschieben einer Datei mitwandern darf. Sinkt die Zahl,
// wird das nur gemeldet, nicht abgebrochen: wer einen Rueckweg baut, braucht
// dafuer keine Freigabe an einer Datei ausserhalb seines Bereichs (Nico, PR
// #1130). Nachziehen, damit die Klinke enger wird, geht jederzeit mit
//
//   RUECKWEG_BESTAND=schreiben npx vitest run tests/rueckweg.test.ts
//
// Je Datei steht der Bestand nur, damit man sieht, wo die Umwege liegen.
//
// Gelesen wird der Quelltext, nicht der Bildschirm. Erkannt werden
// `href=` (Textverweis, Verweisknopf, Link, a), `router.push`/`replace` und
// Datenquellen mit `href:`/`pfad:`/`ziel:`. Ein Ziel aus einer Variablen ist
// nicht aufloesbar und zaehlt als Bereich "?". Ob ein Verweis nur ansieht
// oder etwas verlangt (Punkt 3), sieht die Pruefung nicht; das steht in der
// Bestandsaufnahme. Dass die Liste vollstaendig ist, prueft sie nicht.

import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const WURZEL = process.cwd();
const BESTAND = join(WURZEL, 'tests', 'rueckweg-bestand.json');

/** Die Bereiche, zwischen denen ein Verweis ein Umweg ist. */
const BEREICHE = new Set([
  'abrechnungen', 'belege', 'dokumente', 'einrichtung', 'einstellungen',
  'finanzen', 'objekte', 'start',
]);

/**
 * Dateien, die nur navigieren: Leisten, Rahmen, Uebersichten. Ein Verweis dort
 * ist kein Umweg aus einem Ablauf.
 */
const NUR_NAVIGATION = new Set([
  'components/hauptnavigation.tsx',
  'components/seitenrahmen.tsx',
  'components/fortschritt.tsx',
  'components/datentabelle.tsx',
  'components/umsatzliste.tsx',
]);

/** Das Merkmal, das ein Verweis mit Rueckziel traegt. Den Namen legt die Oberflaeche fest. */
const RUECKZIEL = /\brueckziel\s*=/;

function dateien(ordner: string): string[] {
  if (!existsSync(ordner)) return [];
  return readdirSync(ordner).flatMap((name) => {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) return name === '__tests__' || name === 'api' && ordner.endsWith('app') ? [] : dateien(pfad);
    return /\.(tsx|ts)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [pfad] : [];
  });
}

/** Der Bereich einer Quelldatei, aus ihrem Pfad. Null bei Bausteinen: die kennen ihren Ort nicht. */
export function bereichDerQuelle(datei: string): string | null {
  const t = datei.split(sep).join('/');
  if (t.startsWith('app/einrichtung/')) return 'einrichtung';
  const m = t.match(/^app\/\(anwendung\)\/([^/]+)\//);
  return m ? m[1] : null;
}

/** Der Bereich eines Ziels: das erste Segment eines festen Pfades, sonst "?". */
export function bereichDesZiels(ausdruck: string): string | null {
  const roh = ausdruck.trim();
  const fest = roh.match(/^["'`]\/([a-z-]+)/);
  if (fest) return BEREICHE.has(fest[1]) ? fest[1] : null;
  if (/^["'`]/.test(roh)) return null; // eine Adresse ausserhalb (https:, mailto:, #)
  return '?';
}

/** Alle Verweise einer Datei ohne Rueckziel, je Zielbereich gezaehlt. */
export function umwegeIn(quelle: string, bereich: string | null): Map<string, number> {
  const raus = new Map<string, number>();
  const zaehle = (ziel: string | null) => {
    if (ziel === null || ziel === bereich) return;
    raus.set(ziel, (raus.get(ziel) ?? 0) + 1);
  };
  // href= an einem Tag. Der Tag reicht bis zum naechsten "/>" oder ">" am
  // Zeilenende; genauer braucht es die Sperrklinke nicht.
  for (const m of quelle.matchAll(/\bhref=(\{`[^`]*`\}|"[^"]*"|\{[^}]*\})/g)) {
    const anfang = quelle.lastIndexOf('<', m.index);
    const ende = quelle.indexOf('>', m.index + m[0].length);
    const tag = quelle.slice(anfang, ende === -1 ? undefined : ende);
    if (RUECKZIEL.test(tag)) continue;
    const wert = m[1].startsWith('{') ? m[1].slice(1, -1) : m[1];
    zaehle(bereichDesZiels(wert));
  }
  for (const m of quelle.matchAll(/\brouter\.(?:push|replace)\(\s*([`"'][^`"']*|[A-Za-z_][\w.]*)/g)) {
    zaehle(bereichDesZiels(m[1]));
  }
  for (const m of quelle.matchAll(/\b(?:href|pfad|ziel):\s*([`"']\/[a-z-]+)/g)) {
    zaehle(bereichDesZiels(m[1]));
  }
  return raus;
}

function zaehleAlles(): Record<string, Record<string, number>> {
  const raus: Record<string, Record<string, number>> = {};
  for (const pfad of [...dateien(join(WURZEL, 'app')), ...dateien(join(WURZEL, 'components'))].sort()) {
    const datei = relative(WURZEL, pfad).split(sep).join('/');
    if (NUR_NAVIGATION.has(datei)) continue;
    const je = umwegeIn(readFileSync(pfad, 'utf8'), bereichDerQuelle(datei));
    if (je.size === 0) continue;
    raus[datei] = Object.fromEntries([...je].sort(([a], [b]) => a.localeCompare(b)));
  }
  return raus;
}

describe('Wie ein Verweis gelesen wird', () => {
  it('nimmt den Bereich aus dem Pfad der Quelle', () => {
    expect(bereichDerQuelle('app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx')).toBe('abrechnungen');
    expect(bereichDerQuelle('app/einrichtung/upload/page.tsx')).toBe('einrichtung');
    expect(bereichDerQuelle('components/hinderniswege.tsx')).toBeNull();
  });

  it('nimmt den Bereich aus dem ersten Segment eines festen Ziels', () => {
    expect(bereichDesZiels('"/einstellungen/zahlungskonto"')).toBe('einstellungen');
    expect(bereichDesZiels('`/objekte/${id}/mietverhaeltnisse`')).toBe('objekte');
    expect(bereichDesZiels('objekt')).toBe('?');
    expect(bereichDesZiels('"https://example.org"')).toBeNull();
    expect(bereichDesZiels('"/agb"')).toBeNull();
  });

  it('zaehlt Verweise auf andere Bereiche und laesst einen mit Rueckziel aus', () => {
    const quelle = [
      '<Textverweis href="/einstellungen/zahlungskonto">Konto</Textverweis>',
      '<Textverweis href={`/objekte/${o}`} rueckziel={hier}>Objekt</Textverweis>',
      '<Link href="/abrechnungen/x/pruefen">Zurueck</Link>',
      'router.push(`/belege/${b}`);',
    ].join('\n');
    expect(Object.fromEntries(umwegeIn(quelle, 'abrechnungen'))).toEqual({ belege: 1, einstellungen: 1 });
  });
});

describe('Kein neuer Umweg ohne Rueckweg (ADR 0373)', () => {
  const jetzt = zaehleAlles();

  if (process.env.RUECKWEG_BESTAND === 'schreiben') {
    writeFileSync(BESTAND, `${JSON.stringify(jetzt, null, 2)}\n`);
  }
  const bestand = JSON.parse(readFileSync(BESTAND, 'utf8')) as Record<string, Record<string, number>>;

  const jeZiel = (stand: Record<string, Record<string, number>>) => {
    const raus: Record<string, number> = {};
    for (const je of Object.values(stand)) {
      for (const [ziel, n] of Object.entries(je)) raus[ziel] = (raus[ziel] ?? 0) + n;
    }
    return raus;
  };
  const ist = jeZiel(jetzt);
  const soll = jeZiel(bestand);

  it('je Zielbereich sind es nicht mehr Umwege ohne Rueckziel als im Bestand', () => {
    const zuviel = Object.entries(ist)
      .filter(([ziel, n]) => n > (soll[ziel] ?? 0))
      .map(([ziel, n]) => `/${ziel}: ${n} statt hoechstens ${soll[ziel] ?? 0}`);
    expect(zuviel, 'Ein Verweis auf einen anderen Bereich braucht ein Rueckziel (ADR 0373) oder einen Eintrag in docs/oberflaeche/umwege.md und im Bestand').toEqual([]);
  });

  // Weniger als im Bestand: nur gemeldet, nicht abgebrochen (s. Kopf).
  const weniger = Object.entries(soll)
    .filter(([ziel, n]) => (ist[ziel] ?? 0) < n)
    .map(([ziel, n]) => `/${ziel}: ${ist[ziel] ?? 0} statt ${n}`);
  if (weniger.length > 0) {
    console.info(`Weniger Umwege ohne Rueckziel als im Bestand (${weniger.join(', ')}). Nachziehen mit RUECKWEG_BESTAND=schreiben npx vitest run tests/rueckweg.test.ts`);
  }
});
