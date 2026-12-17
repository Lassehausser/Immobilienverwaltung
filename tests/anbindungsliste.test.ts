// Die Liste der angebundenen Aufrufe haelt sich selbst, ADR 0190.
//
// `ANGEBUNDEN` in app/anbindung/index.ts sagt, welche Aufrufe in der Stellung
// `gemischt` vom Server kommen. Bis zum 2026-09-23 wurde sie von Hand
// gefuehrt, und ein vergessener Eintrag war **still**: der Aufruf ging an den
// Mock, ohne Fehler und ohne Meldung. Zweimal passiert, beide Male erst nach
// Tagen bemerkt — Issue #110 und Issue #336.
//
// Seither wird sie aus http.ts abgeleitet. Dieser Test haelt die drei Zusagen
// fest, auf denen die Ableitung steht. Die CI prueft dasselbe noch einmal an
// ihrer eigenen Stelle; hier steht es, damit es bei `npm run pruefe` auffaellt
// und nicht erst nach dem Schieben.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ZIEL = 'app/anbindung/index.ts';

/** Die Namen im erzeugten Block, aus der Datei gelesen statt importiert:
 *  index.ts traegt "use client" und zieht den ganzen Mock hinter sich her. */
function listeInDerDatei(): string[] {
  const text = readFileSync(ZIEL, 'utf8');
  const von = text.indexOf('/* ANFANG ERZEUGT');
  const bis = text.indexOf('/* ENDE ERZEUGT */');
  expect(von, `${ZIEL}: Markierung ANFANG ERZEUGT fehlt`).toBeGreaterThan(-1);
  expect(bis, `${ZIEL}: Markierung ENDE ERZEUGT fehlt`).toBeGreaterThan(von);
  return [...text.slice(von, bis).matchAll(/^\s*"([A-Za-z][A-Za-z0-9]*)",/gm)].map((t) => t[1]);
}

describe('ANGEBUNDEN ist abgeleitet und nicht gepflegt', () => {
  const liste = listeInDerDatei();

  it('findet ueberhaupt Aufrufe', () => {
    // Ohne diese Zusage waere eine leere Liste stillschweigend in Ordnung und
    // alles darunter gruen, weil es nichts vergleicht. ADR 0013.
    expect(liste.length).toBeGreaterThan(0);
  });

  it('stimmt mit dem ueberein, was aus http.ts folgt', () => {
    // Derselbe Aufruf wie in der CI. Schlaegt er an, ist entweder ein Aufruf
    // dazugekommen oder einer weggefallen — in beiden Faellen:
    //   node scripts/angebunden.mjs && git add app/anbindung/index.ts
    expect(() =>
      execFileSync('node', ['scripts/angebunden.mjs', '--pruefe'], { stdio: 'pipe' }),
    ).not.toThrow();
  });

  it('fuehrt die drei mittelbar angebundenen Aufrufe', () => {
    // Sie kennen selbst keinen Pfad und rufen ueber `this` einen, der ihn
    // kennt. `gemischt()` bindet an das Ursprungsobjekt — fehlten sie, liefen
    // sie aus dem Mock gegen Mock-Daten, und niemand saehe es.
    //
    // Sie stehen hier einzeln, weil eine vereinfachte Ableitung ohne
    // `this`-Verfolgung sie still herauswerfen wuerde. Das ist der eine Weg,
    // auf dem ADR 0190 den Fehler wieder einbauen koennte, den sie beseitigt.
    for (const name of ['zusammenfassungLaden', 'belegePruefbedarf', 'abrechnungLaden']) {
      expect(liste, `${name} haengt mittelbar am Server und fehlt in ANGEBUNDEN`)
        .toContain(name);
    }
  });

  it('fuehrt keinen Aufruf ohne Route', () => {
    // kontoAnlegen ruft "/auth/registrierung" im Wortlaut, und diese Route
    // gibt es nicht. Stuende der Aufruf in der Liste, bekaeme der Vermieter
    // beim Anlegen eines Kontos einen Fehler ins Leere statt der Attrappe —
    // aus einem stillen Fehler waere ein lauter geworden.
    //
    // Die Route soll auch nicht gebaut werden, solange Issue #297 offen ist.
    expect(liste).not.toContain('kontoAnlegen');
  });
});
