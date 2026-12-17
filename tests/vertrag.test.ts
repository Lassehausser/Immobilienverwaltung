// Der Vertrag und die Routen halten einander, ADR 0063.
//
// `lib/vertrag.ts` sagt, welche Zugaenge es gibt. `app/api/` ist, was es
// wirklich gibt. Beide Richtungen werden geprueft, und beide sind wichtig:
//
//   Route ohne Eintrag — die Oberflaeche erfaehrt nichts davon, und die naechste
//   Aenderung am Vertrag geht an ihr vorbei.
//
//   Eintrag ohne Route — die Oberflaeche ruft ins Leere. Das ist der Fall, der
//   im anderen Repository jahrelang unbemerkt blieb: dreissig beschriebene
//   Endpunkte, null gebaute, und eine Beschreibung wird nicht rot.
//
// Gemessen wird der Dateibaum und nicht ein Verzeichnis, das jemand pflegt.
// Ein Verzeichnis waere eine dritte Liste neben den beiden, die es schon gibt.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOKUMENTARTEN } from '@/lib/beleg/feldverzeichnis';
import {
  dokumentartText, pfad, STATUS, ZUGAENGE, ZUGANG, type Fehlercode, type Zugang,
} from '@/lib/vertrag';

const WURZEL = 'app/api';

/** Welche HTTP-Methoden eine Routendatei ausfuehrt. */
function methoden(datei: string): string[] {
  const inhalt = readFileSync(datei, 'utf8');
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
    .filter((m) => new RegExp(`export\\s+(?:async\\s+)?function\\s+${m}\\b`).test(inhalt));
}

/**
 * Jede Route im Baum, als Muster geschrieben.
 *
 * Next.js leitet den Pfad aus den Ordnernamen ab, `[name]` eingeschlossen. Wer
 * einen Ordner umbenennt, benennt die Route um — deshalb ist der Baum hier die
 * Wahrheit und nicht eine Angabe im Kopf einer Datei.
 */
function routenImBaum(ordner = WURZEL, praefix = '/api'): Zugang[] {
  const gefunden: Zugang[] = [];
  for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
    const voll = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) {
      gefunden.push(...routenImBaum(voll, `${praefix}/${eintrag.name}`));
    } else if (eintrag.name === 'route.ts' || eintrag.name === 'route.tsx') {
      for (const methode of methoden(voll)) {
        gefunden.push({ methode: methode as Zugang['methode'], muster: praefix });
      }
    }
  }
  return gefunden;
}

const alsText = (z: Zugang) => `${z.methode} ${z.muster}`;

describe('Der Vertrag nennt genau die Routen, die es gibt', () => {
  const imBaum = routenImBaum().map(alsText).sort();
  const imVertrag = ZUGAENGE.map(alsText).sort();

  it('findet ueberhaupt Routen', () => {
    // Ohne diese Zusage waere ein leerer Baum stillschweigend in Ordnung, und
    // die beiden Vergleiche darunter waeren gruen, weil sie nichts vergleichen.
    // Dieselbe Falle wie --passWithNoTests, ADR 0013.
    expect(imBaum.length).toBeGreaterThan(0);
  });

  it('kennt jede Route, die im Baum steht', () => {
    const ohneEintrag = imBaum.filter((r) => !imVertrag.includes(r));
    expect(ohneEintrag, 'Diese Routen fehlen in ZUGANG (lib/vertrag.ts)').toEqual([]);
  });

  it('nennt keine Route, die es nicht gibt', () => {
    const ohneRoute = imVertrag.filter((r) => !imBaum.includes(r));
    expect(ohneRoute, 'Fuer diese Eintraege in ZUGANG gibt es keine Route').toEqual([]);
  });
});

describe('Jeder Fehlercode hat genau einen Status', () => {
  it('ordnet jedem Code einen zu', () => {
    // Record<Fehlercode, number> erzwingt das schon beim Uebersetzen. Dieser
    // Fall prueft die andere Richtung: dass in der Tabelle kein Code steht, den
    // es nicht gibt, und dass die Zahlen plausibel sind.
    for (const [code, status] of Object.entries(STATUS)) {
      expect(status, `${code} hat einen unmoeglichen Status`).toBeGreaterThanOrEqual(400);
      expect(status, `${code} hat einen unmoeglichen Status`).toBeLessThan(600);
    }
  });

  it('gibt einer Absage nie einen Erfolgsstatus', () => {
    const codes = Object.keys(STATUS) as Fehlercode[];
    expect(codes.every((c) => STATUS[c] >= 400)).toBe(true);
  });
});

describe('Pfade entstehen aus den Mustern und nicht aus getippten Zeichenketten', () => {
  it('setzt einen Platzhalter ein', () => {
    expect(pfad(ZUGANG.belegBestaetigen, { id: 'abc' })).toBe('/api/belege/abc/bestaetigen');
  });

  it('setzt mehrere ein und nimmt auch Zahlen', () => {
    expect(pfad(ZUGANG.abrechnungRechnen, { id: 'obj-1', jahr: 2024 }))
      .toBe('/api/objekte/obj-1/abrechnung/2024');
  });

  it('laesst einen Pfad ohne Platzhalter unveraendert', () => {
    expect(pfad(ZUGANG.sitzungAnnehmen)).toBe('/api/sitzung');
  });

  // Eine Kennung mit Schraegstrich wuerde sonst einen Pfadabschnitt erfinden.
  it('maskiert, was eingesetzt wird', () => {
    expect(pfad(ZUGANG.belegBestaetigen, { id: 'a/b' })).toBe('/api/belege/a%2Fb/bestaetigen');
  });

  // Lieber eine Absage als eine Adresse mit eckigen Klammern darin, die erst
  // der Server als 404 beantwortet.
  it('bricht ab, wenn ein Wert fehlt', () => {
    expect(() => pfad(ZUGANG.belegBestaetigen)).toThrow('[id]');
  });
});

/*
 * Die Beschriftungen der Dokumentarten stehen seit dem 2026-09-20 im Vertrag,
 * weil **beide Seiten** sie brauchen: der Server benennt die Art in seinen
 * Absagen ("Dieser Beleg ist als eigene Abrechnung eingeordnet ..."), die
 * Oberflaeche auf dem Bildschirm. Vorher fuehrte die Oberflaeche die Liste
 * allein, und der Server setzte den rohen Spaltenwert in den Satz.
 * → Issue #114, ADR 0146
 *
 * Gezaehlt wird gegen `DOKUMENTARTEN` aus dem Feldverzeichnis und nicht gegen
 * die Liste selbst: eine Liste, die sich an sich selbst misst, geht immer auf.
 */
describe('Jede Dokumentart hat eine Beschriftung', () => {
  it('nennt fuer jede Art etwas anderes als den Spaltenwert', () => {
    expect(DOKUMENTARTEN.length).toBe(19);
    for (const art of DOKUMENTARTEN) {
      const text = dokumentartText(art);
      expect(text).not.toBe('');
      // Jeder Spaltenwert ist klein und ohne Leerzeichen. Steht die
      // Beschriftung unveraendert da und sieht so aus, ist keine gesetzt.
      expect(text === art && /^[a-z_]+$/.test(text)).toBe(false);
    }
  });

  // Der Rueckfall greift nur, wenn Enum und Liste auseinandergelaufen sind.
  // Dann ist der rohe Wert die ehrlichste Auskunft, die zu haben ist.
  it('gibt einen unbekannten Wert unveraendert zurueck', () => {
    expect(dokumentartText('gibt_es_nicht')).toBe('gibt_es_nicht');
  });
});
