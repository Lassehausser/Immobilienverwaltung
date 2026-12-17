// Der Plan zum Zurueckholen eines entfernten Dokuments. ADR 0330.
//
// Rein, ohne Datenbank. Den Weg durch Entfernen und Zurueckholen mit einem
// Nachbau der Datenbank pruefen lib/server/__tests__/dokumentgrenzen.test.ts.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GERECHNET,
  planeWiederherstellung,
  schreibbar,
  type Belegzustand,
  type Verlaufseintrag,
} from '../lib/wiederherstellung';

let takt = 0;
function eintrag(tabelle: string, vorgang: 'update' | 'delete', vorher: Record<string, unknown>): Verlaufseintrag {
  takt += 1;
  return {
    id: `v${String(takt).padStart(3, '0')}`,
    tabelle,
    zeile_id: (vorher.id as string | undefined) ?? null,
    vorgang,
    vorher,
    am: new Date(Date.UTC(2026, 9, 9, 12, 0, 0) + takt * 10).toISOString(),
  };
}

const ohne = new Map<string, Belegzustand>();

describe('Welche Eintraege zu einem Entfernen gehoeren', () => {
  it('nimmt das Entfernen einer anderen Datei desselben Dokuments nicht mit', () => {
    // Der Vermieter entfernt zwei Blaetter kurz nacheinander; beide Fenster
    // ueberschneiden sich.
    const eintraege = [
      eintrag('beleg', 'update', { id: 'p4', teil_von: 'K', seite: 4 }),
      eintrag('beleg', 'delete', { id: 'p2', teil_von: 'K', seite: 2, datei_pfad: 'n/eingang/p2.pdf' }),
      eintrag('beleg_extraktion', 'delete', { id: 'e2', beleg_id: 'p2' }),
      eintrag('beleg', 'delete', { id: 'p3', teil_von: 'K', seite: 3, datei_pfad: 'n/eingang/p3.pdf' }),
      eintrag('beleg_extraktion', 'delete', { id: 'e3', beleg_id: 'p3' }),
    ];
    const plan = planeWiederherstellung(
      { kopf: 'K', entfernt: ['p2'], geloest: [], abgespalten: [] },
      eintraege,
      new Map([['K', 'unberuehrt']]),
    );
    expect(plan.einfuegen.map((z) => z.zeile.id)).toEqual(['p2', 'e2']);
    expect(plan.dateien).toEqual(['n/eingang/p2.pdf']);
    expect(plan.zuruecksetzen).toEqual([{ tabelle: 'beleg', id: 'p4', werte: { teil_von: 'K', seite: 4 }, ganz: true }]);
    expect(plan.kopfNeuBestimmen).toBe('K');
  });

  it('kommt ueber zwei Stufen einer Kaskade und fuegt Belege zuerst ein', () => {
    const eintraege = [
      eintrag('beleg', 'delete', { id: 'X', teil_von: null }),
      eintrag('kostenposition', 'delete', { id: 'kp', beleg_id: 'X' }),
      eintrag('kostenposition_einheit', 'delete', { id: 'kpe', kostenposition_id: 'kp' }),
      eintrag('kostenposition_einheit', 'delete', { id: 'fremd', kostenposition_id: 'anderes' }),
    ];
    const plan = planeWiederherstellung({ kopf: 'X', entfernt: ['X'], geloest: [], abgespalten: [] }, eintraege, ohne);
    expect(plan.einfuegen.map((z) => `${z.tabelle}:${z.zeile.id}`))
      .toEqual(['beleg:X', 'kostenposition:kp', 'kostenposition_einheit:kpe']);
  });

  it('setzt in fremden Tabellen nur den geleerten Verweis zurueck', () => {
    const eintraege = [
      eintrag('beleg', 'delete', { id: 'X', teil_von: null }),
      eintrag('mietverhaeltnis', 'update', { id: 'mv', beleg_id: 'X', kaltmiete_cent: 50_000, gueltigkeit: '[2020-01-01,)' }),
    ];
    const plan = planeWiederherstellung({ kopf: 'X', entfernt: ['X'], geloest: [], abgespalten: [] }, eintraege, ohne);
    expect(plan.zuruecksetzen).toEqual([{ tabelle: 'mietverhaeltnis', id: 'mv', werte: { beleg_id: 'X' }, ganz: false }]);
  });

  it('nimmt den fruehesten Stand einer Zeile, den von vor dem Entfernen', () => {
    const eintraege = [
      eintrag('beleg', 'update', { id: 'K', seitenzahl: 4 }),
      eintrag('beleg', 'update', { id: 'K', seitenzahl: 3 }),
      eintrag('beleg', 'delete', { id: 'p', teil_von: 'K', seite: 4 }),
    ];
    const plan = planeWiederherstellung(
      { kopf: 'K', entfernt: ['p'], geloest: [], abgespalten: [] },
      eintraege,
      new Map([['K', 'unberuehrt']]),
    );
    expect(plan.zuruecksetzen).toEqual([{ tabelle: 'beleg', id: 'K', werte: { seitenzahl: 4 }, ganz: true }]);
  });
});

describe('Was der Vermieter seitdem getan hat, bleibt', () => {
  const eintraege = () => [
    eintrag('beleg_extraktion', 'delete', { id: 'e1', beleg_id: 'g1' }),
    eintrag('beleg', 'update', { id: 'g1', teil_von: 'K', seite: 2 }),
    eintrag('beleg_extraktion', 'delete', { id: 'e2', beleg_id: 'g2' }),
    eintrag('beleg', 'update', { id: 'g2', teil_von: 'K', seite: 3 }),
    eintrag('beleg', 'delete', { id: 'K', teil_von: null, seite: 1, seitenzahl: 3 }),
    eintrag('beleg_extraktion', 'delete', { id: 'eK', beleg_id: 'K' }),
  ];

  it('holt alle Blaetter an den Kopf zurueck, wenn niemand sie angefasst hat', () => {
    const plan = planeWiederherstellung(
      { kopf: 'K', entfernt: ['K'], geloest: ['g1', 'g2'], abgespalten: [] },
      eintraege(),
      new Map([['g1', 'unberuehrt'], ['g2', 'unberuehrt']]),
    );
    expect(plan.einfuegen.map((z) => z.zeile.id)).toEqual(['K', 'e1', 'e2', 'eK']);
    expect(plan.zuruecksetzen.map((z) => z.id)).toEqual(['g1', 'g2']);
    expect(plan.lesungenVerwerfen).toEqual(['g1', 'g2']);
    expect(plan.eigenstaendig).toEqual([]);
    expect(plan.kopfNeuBestimmen).toBeNull();
  });

  it('laesst ein angefasstes Blatt fuer sich und zaehlt den Rest neu', () => {
    const plan = planeWiederherstellung(
      { kopf: 'K', entfernt: ['K'], geloest: ['g1', 'g2'], abgespalten: [] },
      eintraege(),
      new Map([['g1', 'angefasst'], ['g2', 'unberuehrt']]),
    );
    expect(plan.einfuegen.map((z) => z.zeile.id)).toEqual(['K', 'e2', 'eK']);
    expect(plan.zuruecksetzen.map((z) => z.id)).toEqual(['g2']);
    expect(plan.lesungenVerwerfen).toEqual(['g2']);
    expect(plan.eigenstaendig).toEqual(['g1']);
    expect(plan.kopfNeuBestimmen).toBe('K');
  });

  it('laesst ein Blatt aus, das es nicht mehr gibt, ohne es fuer sich zu nennen', () => {
    const plan = planeWiederherstellung(
      { kopf: 'K', entfernt: ['K'], geloest: ['g1', 'g2'], abgespalten: [] },
      eintraege(),
      new Map([['g2', 'unberuehrt']]),
    );
    expect(plan.eigenstaendig).toEqual([]);
    expect(plan.zuruecksetzen.map((z) => z.id)).toEqual(['g2']);
  });
});

describe('Was sich nicht schreiben laesst', () => {
  it('laesst gerechnete Spalten und Beigaben des Verlaufs weg', () => {
    expect(schreibbar('beleg', { id: 'b', dokumentart: 'rechnung', geltende_art: 'rechnung' }))
      .toEqual({ id: 'b', dokumentart: 'rechnung' });
    expect(schreibbar('mietverhaeltnis', { id: 'm', gueltigkeit: '[,)', _mieter: [], beginn: '2020-01-01' }))
      .toEqual({ id: 'm', beginn: '2020-01-01' });
  });

  it('kennt jede gerechnete Spalte aus den Migrationen', () => {
    // Eine neue gerechnete Spalte, die hier fehlt, liesse jedes Zurueckholen
    // einer solchen Zeile scheitern: Postgres nimmt keinen Wert fuer sie an.
    const ordner = join(__dirname, '..', 'supabase', 'migrations');
    const gefunden: Record<string, string[]> = {};
    for (const datei of readdirSync(ordner).filter((d) => d.endsWith('.sql')).sort()) {
      const sql = readFileSync(join(ordner, datei), 'utf8').replace(/--.*$/gm, '');
      let tabelle: string | null = null;
      for (const zeile of sql.split('\n')) {
        const neu = zeile.match(/create table (?:public\.)?(\w+)/i) ?? zeile.match(/alter table (?:public\.)?(\w+)/i);
        if (neu) tabelle = neu[1];
        const spalte = zeile.match(/^\s*(?:add column\s+)?(\w+)\s+[\w\s()]+?generated always as/i);
        if (spalte && tabelle) (gefunden[tabelle] ??= []).push(spalte[1]);
      }
    }
    const sortiert = (r: Readonly<Record<string, readonly string[]>>) => Object.fromEntries(
      Object.keys(r).sort().map((t) => [t, [...r[t]].sort()]),
    );
    expect(sortiert(GERECHNET)).toEqual(sortiert(gefunden));
  });
});
