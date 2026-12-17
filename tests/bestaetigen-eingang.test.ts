// Eine Rechnung aus "Neue Rechnung" laesst sich bestaetigen. Issue #578.
//
// Der Fall vom 2026-10-02: acht Unterlagen ueber "Neue Rechnung" hochgeladen,
// alle ohne Objekt im Eingang, und keine liess sich speichern. Das Feld
// "Objekt" auf der Seite war ausgefuellt, der Server kannte es nicht.
// Festlegung von Lasse am selben Tag: der Server nimmt das gewaehlte Objekt
// beim Bestaetigen an, und er sagt "liegt im Eingang" vor den Maengeln der
// Positionen.
//
// Dazu der Bescheid ueber 0,00 Euro (ADR 0260): er wird ohne Kostenzeile
// geprueft.
//
// Gegen einen Nachbau des Clients, der Filter anwendet und Schreibvorgaenge
// ausfuehrt: gemessen wird der Weg von der Route bis in die Tabellen, ohne
// Datenbank. Dieselben Faelle gegen eine echte Datenbank stehen in
// tests/bestaetigen.test.ts und laufen in der CI.

import { describe, expect, it } from 'vitest';
import { bestaetigeBeleg, maengel, unterlagenmaengel } from '@/lib/server/bestaetigen';
import type { Angemeldet } from '@/lib/server/supabase';
import type { BestaetigungEingang } from '@/lib/vertrag';

type Zeile = Record<string, unknown>;

function datenbank(tabellen: Record<string, Zeile[]>) {
  const geschrieben: { tabelle: string; art: string; werte: unknown }[] = [];
  let naechste = 1;
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let schreiben: { art: 'update' | 'insert' | 'delete'; werte: unknown } | null = null;
      const ausfuehren = () => {
        if (!schreiben) return { data: zeilen, error: null };
        geschrieben.push({ tabelle, art: schreiben.art, werte: schreiben.werte });
        if (schreiben.art === 'update') {
          for (const z of zeilen) Object.assign(z, schreiben.werte);
          return { data: zeilen, error: null };
        }
        if (schreiben.art === 'delete') {
          for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
          return { data: zeilen, error: null };
        }
        const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte])
          .map((w) => ({ id: `neu-${naechste++}`, ...(w as Zeile) }));
        alle.push(...neu);
        return { data: neu, error: null };
      };
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
        insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
        delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, geschrieben, tabellen };
}

function bestand(beleg: Zeile = {}): Record<string, Zeile[]> {
  return {
    objekt: [{ id: 'haus' }],
    kostenart: [{ id: 'k-grundsteuer', code: 'grundsteuer', benutzer_id: null }],
    beleg: [{
      id: 'b-1', objekt_id: null, datei_pfad: null, vom_nutzer_geprueft: false,
      geltende_art: 'gebuehrenbescheid', bestaetigte_art: null, erklaerte_art: 'rechnung', ...beleg,
    }],
    kostenposition: [],
    kostenposition_einheit: [],
    beleg_extraktion: [],
  };
}

/** Der Grundsteuerbescheid des Laufs, wie die Seite ihn schickt. */
function grundsteuer(teile: Partial<BestaetigungEingang> = {}): BestaetigungEingang {
  return {
    lieferant: 'Stadt',
    rechnungsdatum: '2025-01-20',
    bruttobetrag_cent: 11_851,
    positionen: [{
      kostenart_code: 'grundsteuer', betrag_cent: 11_851,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten',
    }],
    ...teile,
  };
}

describe('Ein Beleg im Eingang', () => {
  it('wird mit dem gewaehlten Objekt bestaetigt und ihm zugeordnet', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer({ objekt_id: 'haus' }));
    expect(antwort).toMatchObject({ ok: true, positionen: 1, objekt_zugeordnet: 'haus' });
    expect(d.tabellen.beleg[0]).toMatchObject({ objekt_id: 'haus', vom_nutzer_geprueft: true });
    expect(d.tabellen.kostenposition[0]).toMatchObject({ objekt_id: 'haus', betrag_cent: 11_851 });
  });

  it('sagt ohne Objekt zuerst, dass er im Eingang liegt, vor den Maengeln der Positionen', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', { bruttobetrag_cent: 11_851, positionen: [] });
    expect(antwort).toMatchObject({ ok: false, code: 'objekt_nicht_gefunden', feld: 'objekt_id' });
    if (antwort.ok) return;
    expect(antwort.meldung).toBe(
      'Dieses Dokument liegt noch im Eingang. Ordnen Sie es einem Objekt zu, bevor Sie es bestätigen.',
    );
    expect(d.geschrieben).toEqual([]);
  });

  it('nimmt kein fremdes oder unbekanntes Objekt', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer({ objekt_id: 'fremd' }));
    expect(antwort).toMatchObject({ ok: false, code: 'objekt_nicht_gefunden' });
    expect(d.geschrieben).toEqual([]);
  });

  it('ordnet nicht zu, wenn die Positionen Maengel haben', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer({ objekt_id: 'haus', positionen: [] }));
    expect(antwort).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect(d.tabellen.beleg[0].objekt_id).toBeNull();
    expect(d.geschrieben).toEqual([]);
  });

  it('weist eine Angabe ab, die keine Kennung sein kann', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(
      d.angemeldet, 'b-1', grundsteuer({ objekt_id: 42 as unknown as string }),
    );
    expect(antwort).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'objekt_id' });
  });
});

describe('Ein Beleg, der schon ein Objekt hat', () => {
  it('bleibt bestaetigbar wie bisher, ohne Objekt im Rumpf', async () => {
    const d = datenbank(bestand({ objekt_id: 'haus' }));
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer());
    expect(antwort).toMatchObject({ ok: true, positionen: 1 });
    expect(antwort.ok && 'objekt_zugeordnet' in antwort).toBe(false);
  });

  it('nimmt dasselbe Objekt im Rumpf hin', async () => {
    const d = datenbank(bestand({ objekt_id: 'haus' }));
    expect((await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer({ objekt_id: 'haus' }))).ok).toBe(true);
  });

  it('wird nicht still umgehaengt', async () => {
    const d = datenbank({ ...bestand({ objekt_id: 'haus' }), objekt: [{ id: 'haus' }, { id: 'anderes' }] });
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer({ objekt_id: 'anderes' }));
    expect(antwort).toMatchObject({ ok: false, code: 'zustand_unmoeglich', feld: 'objekt_id' });
    expect(d.tabellen.beleg[0].objekt_id).toBe('haus');
    expect(d.geschrieben).toEqual([]);
  });
});

describe('Ein Bescheid ueber 0,00 Euro', () => {
  const nullBescheid = (teile: Partial<BestaetigungEingang> = {}): BestaetigungEingang => ({
    lieferant: 'Stadt (über den Versorger)', rechnungsdatum: '2025-01-15', bruttobetrag_cent: 0, positionen: [],
    objekt_id: 'haus', ...teile,
  });

  it('wird ohne Kostenzeile, Schluessel und Zahlungsdatum geprueft', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', nullBescheid());
    expect(antwort).toMatchObject({ ok: true, positionen: 0, objekt_zugeordnet: 'haus' });
    expect(d.tabellen.beleg[0]).toMatchObject({
      vom_nutzer_geprueft: true, bruttobetrag_cent: 0, zahlungsdatum: null, objekt_id: 'haus',
    });
    expect(d.tabellen.kostenposition).toEqual([]);
  });

  it('nimmt keine Kostenzeile an', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', nullBescheid({
      positionen: grundsteuer({ bruttobetrag_cent: 0 }).positionen.map((p) => ({ ...p, betrag_cent: 0 })),
    }));
    expect(antwort).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect(d.tabellen.kostenposition).toEqual([]);
  });

  it('gilt nur fuer Rechnung und Bescheid: eine Hausgeldabrechnung ueber null braucht weiter Positionen', async () => {
    const d = datenbank(bestand({ geltende_art: 'hausgeldabrechnung' }));
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', nullBescheid());
    expect(antwort).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
  });

  it('wer den Betrag berichtigt, bestaetigt eine Rechnung wie jede andere', async () => {
    // Gelesen war 0, der Vermieter traegt den Betrag vom Blatt ein: seine Zahl gilt.
    const d = datenbank(bestand({ bruttobetrag_cent: 0 }));
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', grundsteuer({ objekt_id: 'haus' }));
    expect(antwort).toMatchObject({ ok: true, positionen: 1 });
  });
});

describe('Was an einer Unterlage ueber 0,00 Euro fehlt', () => {
  const kopf = { lieferant: 'Stadt', rechnungsdatum: '2025-01-15' };

  it('nichts, wenn keine Position dabei ist', () => {
    expect(unterlagenmaengel({ ...kopf, bruttobetrag_cent: 0, positionen: [] })).toEqual([]);
  });

  it('kein Zahlungsdatum, und ein falsch geschriebenes bleibt ein Mangel', () => {
    expect(unterlagenmaengel({ ...kopf, bruttobetrag_cent: 0, positionen: [], zahlungsdatum: '10.07.2025' }))
      .toEqual(['Das Zahlungsdatum ist kein Datum.']);
  });

  // Issue #863 (Lasse, 2026-10-10): dieselben Pflichtangaben wie die Oberflaeche.
  it('eine Rechnung braucht Absender, Datum und Betrag', () => {
    const zeile = {
      kostenart_code: 'grundsteuer', betrag_cent: 100,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
    };
    expect(maengel({ ...kopf, bruttobetrag_cent: 100, positionen: [zeile] })).toEqual([]);
    expect(maengel({ bruttobetrag_cent: null as never, positionen: [zeile] })).toEqual([
      'Der Rechnungsbetrag fehlt.',
      'Der Absender der Rechnung fehlt.',
      'Das Rechnungsdatum fehlt.',
    ]);
  });

  it('Absender und Datum sind auch hier Pflicht, der Betrag nicht', () => {
    expect(unterlagenmaengel({ bruttobetrag_cent: 0, positionen: [] })).toEqual([
      'Der Absender der Rechnung fehlt.',
      'Das Rechnungsdatum fehlt.',
    ]);
    expect(unterlagenmaengel({ ...kopf, lieferant: '  ', bruttobetrag_cent: 0, positionen: [] }))
      .toEqual(['Der Absender der Rechnung fehlt.']);
  });
});
