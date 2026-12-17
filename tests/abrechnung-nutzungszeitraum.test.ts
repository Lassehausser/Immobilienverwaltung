// Die Uebernahme einer eigenen Abrechnung beim Mieterwechsel (ADR 0272, #632).
//
// Ohne Datenbank, gegen einen Nachbau des Clients, der jede Anfrage
// mitschreibt: die Absage kommt, bevor etwas angelegt ist, und scheitert der
// Vermerk am Beleg, wird die eben angelegte Abrechnung wieder entfernt.

import { describe, expect, it } from 'vitest';
import { uebernimmAbrechnung, type AbrechnungUebernahmeeingabe } from '@/lib/server/eigene-abrechnung';
import { fasseBlaetterZusammen, type Abrechnungsblatt } from '@/lib/beleg/praxis';
import type { Angemeldet } from '@/lib/server/supabase';

const KOPF = '11111111-1111-4111-8111-111111111111';
const HAUS = '22222222-2222-4222-8222-222222222222';
const WOHNUNG = '33333333-3333-4333-8333-333333333333';

type Anfrage = { tabelle: string; art: string; daten?: unknown; filter: unknown[][] };

function nachbau(antwort: (a: Anfrage) => { data?: unknown; error?: { message: string } | null }) {
  const protokoll: Anfrage[] = [];
  const client = {
    from(tabelle: string) {
      const a: Anfrage = { tabelle, art: 'select', filter: [] };
      const kette: Record<string, unknown> = {};
      const fertig = () => {
        protokoll.push(a);
        const r = antwort(a);
        return { data: r.data ?? null, error: r.error ?? null };
      };
      kette.select = () => kette;
      for (const art of ['insert', 'update', 'delete', 'upsert']) {
        kette[art] = (daten?: unknown) => { a.art = art; a.daten = daten; return kette; };
      }
      for (const name of ['eq', 'neq', 'is', 'in', 'not', 'order', 'limit', 'lte', 'gte', 'or']) {
        kette[name] = (...args: unknown[]) => { a.filter.push([name, ...args]); return kette; };
      }
      kette.maybeSingle = async () => fertig();
      kette.single = async () => fertig();
      kette.then = (weiter: (x: unknown) => unknown, abbruch?: (x: unknown) => unknown) =>
        Promise.resolve().then(fertig).then(weiter, abbruch);
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, protokoll, geschrieben: () => protokoll.filter((a) => a.art !== 'select') };
}

/** Die Lesung eines Blattes, wie sie abgelegt ist. Nur, was die Uebernahme braucht. */
const lesung = {
  form: 'eigene_abrechnung', istEigeneAbrechnung: true, ausgang: 'vollstaendig', fehlend: [],
  absender: 'Vermieter', objektStrasse: 'Uebungsweg', objektHausnummer: '1', objektPlz: '34117', objektOrt: 'Kassel',
  einheitBezeichnung: 'EG', von: '2024-01-01', bis: '2024-12-31', nutzungVon: '2024-07-01', nutzungBis: '2024-12-31',
  erstelltAm: '2025-05-01', gesamtflaecheHundertstel: null, gesamtPersonenHundertstel: null, einheitenGesamt: 2,
  bezugsgroesseEinheitHundertstel: null, vorauszahlungCent: null, saldoCent: null, kostenarten: [],
  saldoprobe: null, befunde: [], konfidenz: 1,
};

function eingang(ueber: Partial<AbrechnungUebernahmeeingabe> = {}): AbrechnungUebernahmeeingabe {
  return {
    objekt_id: HAUS, einheit_id: WOHNUNG, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31',
    positionen: [], angesehen: true,
    ...ueber,
  } as AbrechnungUebernahmeeingabe;
}

/** Der Bestand: ein noch nicht uebernommenes Blatt, und was sonst dasteht. */
function bestand(ueber: { vorhanden?: Record<string, unknown>[]; vermerkScheitert?: boolean } = {}) {
  return (a: Anfrage) => {
    switch (a.tabelle) {
      case 'beleg':
        if (a.art === 'update') return ueber.vermerkScheitert ? { error: { message: 'gesperrt' } } : {};
        // Die Blaetter des Dokuments fuer die Fundstellen: eine Liste.
        if (a.filter.some((f) => f[0] === 'or')) return { data: [] };
        if (a.filter.some((f) => f[0] === 'eq' && f[1] === 'id' && f[2] === 'vorhanden-kopf')) {
          return { data: { original_dateiname: 'BKA 2024 Vormieter.pdf' } };
        }
        return {
          data: {
            id: KOPF, teil_von: null, seitenzahl: 1, geltende_art: 'eigene_abrechnung', objekt_id: HAUS,
            vom_nutzer_geprueft: false, automatisch_uebernommen_am: null,
          },
        };
      case 'beleg_extraktion':
        return { data: [{ id: 'ex-1', vorschlag: lesung, verankerung: {}, gelesen: null, rohantwort: null }] };
      case 'eigene_abrechnung':
        if (a.art === 'insert') return { data: { id: 'ea-neu' } };
        if (a.art === 'select') return { data: ueber.vorhanden ?? [] };
        return {};
      default:
        return { data: a.art === 'select' ? [] : null };
    }
  };
}

describe('Uebernahme beim Mieterwechsel (ADR 0272)', () => {
  it('nimmt den Nachmieter neben dem Vormieter an und schreibt den Nutzungszeitraum', async () => {
    const n = nachbau(bestand({
      vorhanden: [{
        id: 'ea-alt', beleg_id: 'vorhanden-kopf', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
        nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30',
      }],
    }));
    const antwort = await uebernimmAbrechnung(n.angemeldet, KOPF, eingang());
    if (!antwort.ok) throw new Error(antwort.meldung);
    const angelegt = n.geschrieben().find((a) => a.tabelle === 'eigene_abrechnung' && a.art === 'insert')!;
    expect(angelegt.daten).toMatchObject({ einheit_id: WOHNUNG, nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' });
  });

  it('weist eine ueberschneidende Abrechnung vorher ab, nennt die vorhandene und legt nichts an', async () => {
    const n = nachbau(bestand({
      vorhanden: [{
        id: 'ea-alt', beleg_id: 'vorhanden-kopf', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
        nutzung_von: null, nutzung_bis: null,
      }],
    }));
    const antwort = await uebernimmAbrechnung(n.angemeldet, KOPF, eingang());
    expect(antwort.ok).toBe(false);
    if (antwort.ok) return;
    expect(antwort.code).toBe('ueberschneidung');
    expect(antwort.feld).toBe('nutzung_von');
    expect(antwort.meldung).toContain('für den Zeitraum 01.01.2024 bis 31.12.2024 schon eine Abrechnung übernommen');
    expect(antwort.meldung).toContain('„BKA 2024 Vormieter.pdf“');
    expect(n.geschrieben()).toEqual([]);
  });

  it('entfernt die angelegte Abrechnung wieder, wenn der Vermerk am Beleg scheitert', async () => {
    const n = nachbau(bestand({ vermerkScheitert: true }));
    const antwort = await uebernimmAbrechnung(n.angemeldet, KOPF, eingang());
    expect(antwort.ok).toBe(false);
    const schritte = n.geschrieben().map((a) => `${a.art} ${a.tabelle}`);
    expect(schritte).toContain('insert eigene_abrechnung');
    const entfernt = n.geschrieben().find((a) => a.tabelle === 'eigene_abrechnung' && a.art === 'delete');
    expect(entfernt?.filter).toContainEqual(['eq', 'id', 'ea-neu']);
    expect(schritte.indexOf('delete eigene_abrechnung')).toBeGreaterThan(schritte.indexOf('update beleg'));
  });
});

describe('Die Umlagepraxis zaehlt Einheiten, nicht Blaetter (ADR 0272)', () => {
  const blatt = (belegId: string, einheitId: string | null): Abrechnungsblatt => ({
    belegId, einheitBezeichnung: null, einheitId, zeitraumVon: '2024-01-01', zeitraumBis: '2024-12-31',
    gesamtflaecheHundertstel: null, bezugsgroesseEinheitHundertstel: null, einheitenGesamt: 2,
    vorauszahlungCent: null, saldoCent: null, positionen: [],
  });

  it('zwei Blaetter derselben Einheit decken eine von zwei Einheiten: eines fehlt', () => {
    const { proben } = fasseBlaetterZusammen([blatt('vor', 'eg'), blatt('nach', 'eg')]);
    expect(proben).toContainEqual({ art: 'blatt_fehlt', blaetter: 1, einheiten: 2 });
  });

  it('zwei Einheiten, eine davon mit Mieterwechsel: vollstaendig', () => {
    const { proben } = fasseBlaetterZusammen([blatt('vor', 'eg'), blatt('nach', 'eg'), blatt('og', 'og')]);
    expect(proben.map((p) => p.art)).not.toContain('blatt_fehlt');
  });
});
