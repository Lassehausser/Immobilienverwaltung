// Der Hinweis auf eine fehlende Seite am ganzen Dokument, und sein Wegklicken.
// ADR 0446, Punkte 12 bis 14, Issue #1464.
//
// Ohne Datenbank: der Nachbau aus `nachbau-datenbank.ts`. Welche Luecke die
// Seitentexte zeigen, pruefen die Tests von `fehlendeSeiten`
// (lib/beleg/__tests__/zusammenfuegen.test.ts); hier, dass der Hinweis fuer das
// ganze Dokument gilt, nach der Uebernahme stehen bleibt und an seiner Luecke
// weggeklickt wird.

import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Nachbau, NUTZER, type Zeile } from './nachbau-datenbank';
import { fehlendeSeiteZu, klickeFehlendeSeiteWeg } from '@/lib/server/fehlende-seiten';

let db: Nachbau;

function blatt(id: string, text: string, teil: Zeile = {}): void {
  db.tabellen.beleg.push({
    id, benutzer_id: NUTZER, teil_von: null, seite: 1, vom_nutzer_geprueft: false, hinweis_antworten: {},
    hinweis_antworten_fassung: 0, ...teil,
  });
  db.tabellen.beleg_extraktion.push({
    id: randomUUID(), benutzer_id: NUTZER, beleg_id: id, herkunft: 'modell', fehler: null,
    rohantwort: { pages: [{ index: 0, markdown: text }] }, erstellt_am: db.jetzt(),
  });
}

/** Ein uebernommener Vertrag mit Seite 1 und 3 von 3. */
function vertragOhneSeiteZwei(): void {
  blatt('v1', '# Mietvertrag\n\nSeite 1 von 3', { vom_nutzer_geprueft: true, seitenzahl: 2, objekt_id: 'haus', dokumentart: 'mietvertrag' });
  blatt('v3', 'Schluss\n\nSeite 3 von 3', { teil_von: 'v1', seite: 2 });
}

beforeEach(() => {
  db = new Nachbau();
});

describe('Der Hinweis auf eine fehlende Seite (ADR 0446, Punkt 12)', () => {
  it('gilt fuer das ganze Dokument und bleibt nach der Uebernahme stehen', async () => {
    vertragOhneSeiteZwei();
    expect(await fehlendeSeiteZu(db.als(), 'v1')).toEqual({
      ok: true, kopf_id: 'v1', hinweis: { schluessel: 'seiten|fehlen:2', text: 'Laut den Seitenzahlen fehlt Seite 2.' },
    });
  });

  it('nennt den Kopf, auch am Blatt gefragt', async () => {
    vertragOhneSeiteZwei();
    expect(await fehlendeSeiteZu(db.als(), 'v3')).toMatchObject({ ok: true, kopf_id: 'v1' });
  });

  it('schweigt, wenn nichts fehlt', async () => {
    vertragOhneSeiteZwei();
    blatt('v2', 'Kaution\n\nSeite 2 von 3', { teil_von: 'v1', seite: 3 });
    expect(await fehlendeSeiteZu(db.als(), 'v1')).toEqual({ ok: true, kopf_id: 'v1', hinweis: null });
  });

  it('sagt ab, wenn es das Dokument nicht gibt', async () => {
    expect(await fehlendeSeiteZu(db.als(), 'weg')).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
  });
});

describe('Den Hinweis wegklicken (ADR 0446, Punkt 13)', () => {
  it('bleibt weg und liegt am Kopf', async () => {
    vertragOhneSeiteZwei();
    expect(await klickeFehlendeSeiteWeg(db.als(), 'v3', { schluessel: 'seiten|fehlen:2' }))
      .toEqual({ ok: true, kopf_id: 'v1', schluessel: 'seiten|fehlen:2' });
    expect(await fehlendeSeiteZu(db.als(), 'v1')).toMatchObject({ ok: true, hinweis: null });
    expect(db.tabellen.beleg.find((b) => b.id === 'v1')?.hinweis_antworten)
      .toMatchObject({ 'seiten|fehlen:2': { antwort: 'weggeklickt' } });
  });

  it('kommt wieder, wenn eine andere Seite fehlt', async () => {
    vertragOhneSeiteZwei();
    await klickeFehlendeSeiteWeg(db.als(), 'v1', { schluessel: 'seiten|fehlen:2' });
    db.tabellen.beleg_extraktion.find((e) => e.beleg_id === 'v1')!.rohantwort = { pages: [{ index: 0, markdown: 'Seite 1 von 4' }] };
    expect(await fehlendeSeiteZu(db.als(), 'v1')).toMatchObject({
      ok: true, hinweis: { schluessel: 'seiten|fehlen:2,4' },
    });
  });

  it('nimmt nur den Schluessel der Luecke, die heute besteht', async () => {
    vertragOhneSeiteZwei();
    expect(await klickeFehlendeSeiteWeg(db.als(), 'v1', { schluessel: 'seiten|fehlen:7' }))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'frage_erledigt' });
    expect(await klickeFehlendeSeiteWeg(db.als(), 'v1', {})).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await fehlendeSeiteZu(db.als(), 'v1')).toMatchObject({ ok: true, hinweis: { schluessel: 'seiten|fehlen:2' } });
  });

  it('laesst andere Antworten am Kopf stehen', async () => {
    vertragOhneSeiteZwei();
    db.tabellen.beleg[0].hinweis_antworten = { 'vertrag_lage_vorhanden|e1': { antwort: 'andere_einheit', am: 'x' } };
    await klickeFehlendeSeiteWeg(db.als(), 'v1', { schluessel: 'seiten|fehlen:2' });
    expect(Object.keys(db.tabellen.beleg[0].hinweis_antworten as object).sort())
      .toEqual(['seiten|fehlen:2', 'vertrag_lage_vorhanden|e1']);
  });
});
