// Der Endpunkt steht an drei Stellen und muss an allen dreien derselbe sein.
//
// lib/server/modell.ts haelt ihn als SERVER. Die beiden Messskripte koennen
// diese Datei nicht laden — sie sind .mjs und wuerden ueber die Importkette in
// TypeScript landen —, also steht der Wert dort noch einmal. Genau das Muster,
// vor dem lib/server/protokoll.ts warnt: zwei Listen an zwei Orten laufen
// auseinander, und die Abweichung faellt genau dann auf, wenn sie schadet.
//
// Hier schadet sie so: die Messstrecke misst ueber einen anderen Weg als den,
// der spaeter im Betrieb laeuft. Trefferquote und Laufzeit gelten dann fuer
// etwas, das niemand benutzt.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fassung, istNetzabbruch, MODELL, pruefsumme, SERVER, ursacheAus, verbrauchAus } from '../modell.ts';
import { SCHEMATA } from '../../beleg/schemata.ts';

/** Liest den Wert, den ein .mjs-Skript an `new Mistral({...})` uebergibt. */
function serverAus(datei: string): string | null {
  const text = readFileSync(datei, 'utf8');
  const aufruf = /new Mistral\(\{[^}]*\}\)/.exec(text);
  if (!aufruf) return null;
  const wert = /server:\s*'([^']+)'/.exec(aufruf[0]);
  return wert ? wert[1] : null;
}

const SKRIPTE = [
  'scripts/messe-extraktion.mjs',
  'scripts/messe-einordnung.mjs',
];

describe('Der Mistral-Endpunkt', () => {
  it('ist der EU-Endpunkt und nicht der Standard des SDK', () => {
    // Ohne Angabe nimmt das SDK `global`. Das ist der Wert, der hier NICHT
    // stehen darf, und der Grund fuer diesen Test. Siehe ADR 0036.
    expect(SERVER).toBe('eu');
  });

  it.each(SKRIPTE)('steht in %s ausdruecklich da', (datei) => {
    expect(serverAus(datei)).not.toBeNull();
  });

  it.each(SKRIPTE)('stimmt in %s mit dem Betrieb ueberein', (datei) => {
    expect(serverAus(datei)).toBe(SERVER);
  });
});

// --- Was eine Lesung festhaelt, ADR 0265 -------------------------------------

describe('Fassung und Verbrauch eines Aufrufs', () => {
  it('nennt Modell, Endpunkt und jeden Fragebogen mit Pruefsumme', () => {
    const f = fassung();
    expect(f.modell).toBe(MODELL);
    expect(f.server).toBe(SERVER);
    expect(f.koernung).toBe('word');
    expect(Object.keys(f.fragebogen).sort()).toEqual(Object.keys(SCHEMATA).sort());
    for (const summe of Object.values(f.fragebogen)) expect(summe).toMatch(/^[0-9a-f]{12}$/);
  });

  it('aendert die Pruefsumme mit dem Fragebogen und nur mit ihm', () => {
    const a = { name: 'x', schema: { type: 'object' } };
    expect(pruefsumme(a)).toBe(pruefsumme({ name: 'x', schema: { type: 'object' } }));
    expect(pruefsumme(a)).not.toBe(pruefsumme({ name: 'x', schema: { type: 'array' } }));
  });

  it('liest Seiten und Groesse, wenn der Anbieter sie nennt, sonst null', () => {
    expect(verbrauchAus({ usageInfo: { pagesProcessed: 3, docSizeBytes: 120_000 } })).toEqual({ seiten: 3, bytes: 120_000 });
    expect(verbrauchAus({ usageInfo: { pagesProcessed: 2 } })).toEqual({ seiten: 2, bytes: null });
    expect(verbrauchAus({})).toEqual({ seiten: null, bytes: null });
    expect(verbrauchAus(null)).toEqual({ seiten: null, bytes: null });
  });
});

// --- Woran ein Aufruf scheiterte, #782 ------------------------------------------

describe('Die Ursache eines geworfenen Fehlers', () => {
  /** Wie das SDK einen Netzabbruch wirft: ConnectionError, darunter fetch failed, darunter der Code. */
  const abbruch = (code?: string) => {
    const tief = Object.assign(new Error('other side closed'), code ? { code } : {});
    const fetch = Object.assign(new TypeError('fetch failed'), { cause: tief });
    return Object.assign(new Error('Unable to make request: TypeError: fetch failed'), { name: 'ConnectionError', cause: fetch });
  };

  it('nennt den tiefsten Code der Kette, auch einen, der nicht wiederholt wird', () => {
    // Im Lauf vom 2026-10-06 stand bei zwei Abbruechen derselbe Text da, und
    // welcher Code darunter lag, war danach nicht mehr zu finden.
    expect(ursacheAus(abbruch('UND_ERR_SOCKET'))).toBe('UND_ERR_SOCKET');
    expect(ursacheAus(abbruch('UND_ERR_HEADERS_TIMEOUT'))).toBe('UND_ERR_HEADERS_TIMEOUT');
    expect(istNetzabbruch(abbruch('UND_ERR_HEADERS_TIMEOUT'))).toBe(false);
    expect(ursacheAus(abbruch('ECONNRESET'))).toBe('ECONNRESET');
  });

  it('wiederholt UND_ERR_SOCKET (Issue #923)', () => {
    // Bis zum 2026-10-09 stand hier `false`: drei Laeufe in Folge blieb ein
    // Blatt nach diesem Abbruch bis zur naechsten Reihe ungelesen.
    expect(istNetzabbruch(abbruch('UND_ERR_SOCKET'))).toBe(true);
  });

  it('nennt ohne Code den Namen, wenn er mehr sagt als Error', () => {
    expect(ursacheAus(abbruch())).toBe('ConnectionError');
    expect(ursacheAus(new Error('irgendwas'))).toBeNull();
    expect(ursacheAus('kein Fehler')).toBeNull();
    expect(ursacheAus(null)).toBeNull();
  });
});
