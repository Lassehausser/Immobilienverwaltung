// Der zweite Pruefwert beim Bestaetigen, ADR 0319, Issue #789.
//
// Die Antwort des Bestaetigens traegt neben der Zeilenluecke den Vergleich
// der umlagefaehigen Zeilen mit der Zwischensumme vom Blatt, gelesen aus der
// juengsten Lesung. Gegen denselben Nachbau des Clients wie
// tests/bestaetigen-eingang.test.ts, ohne Datenbank.

import { describe, expect, it } from 'vitest';
import { bestaetigeBeleg } from '@/lib/server/bestaetigen';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';
import type { BestaetigungEingang, Umlageschluessel } from '@/lib/vertrag';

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
        // Der Abgleich sucht die Blaetter des Dokuments; hier gibt es nur eines.
        or: () => kette,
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

const UMLEGBAR = '1) Betriebskosten (auf Mieter umlegbar nach II. BV)';
const SONSTIGE = '2) Sonstige Kosten';

function zeile(text: string, betrag: string, abschnitt: string | null, umlegbar: boolean | null) {
  return {
    bezeichnung: text, betrag, ust_satz: null,
    leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31', fundstelle: text,
    gesamtbetrag: null, gesamtmenge: null, eigene_menge: null,
    abschnitt, abschnitt_fundstelle: abschnitt, abschnitt_umlegbar: umlegbar,
  };
}

function lesung(mitAbschnitten: boolean): RohBeleg {
  return {
    dokumentart: 'hausgeldabrechnung', lieferant: 'Hausverwaltung', rechnungsnummer: null,
    rechnungsdatum: '2025-05-20', bruttobetrag: '150,00', nettobetrag: null, ust_satz: null, anmerkung: null,
    positionen: [
      zeile('Winterdienst', '100,00', mitAbschnitten ? UMLEGBAR : null, mitAbschnitten ? true : null),
      zeile('Verw.Vergüt.', '50,00', mitAbschnitten ? SONSTIGE : null, null),
    ],
    zwischensummen: mitAbschnitten
      ? [{ bezeichnung: 'Summe', betrag: '100,00', fundstelle: null, abschnitt: UMLEGBAR }]
      : [],
  };
}

function bestand(mitAbschnitten: boolean): Record<string, Zeile[]> {
  const roh = lesung(mitAbschnitten);
  return {
    objekt: [{ id: 'haus' }],
    kostenart: [
      { id: 'k-winter', code: 'strassenreinigung', benutzer_id: null },
      { id: 'k-verw', code: 'verwalterverguetung', benutzer_id: null },
    ],
    beleg: [{
      id: 'b-1', objekt_id: 'haus', datei_pfad: null, vom_nutzer_geprueft: false,
      geltende_art: 'hausgeldabrechnung', bestaetigte_art: 'hausgeldabrechnung', erklaerte_art: 'rechnung',
    }],
    kostenposition: [],
    kostenposition_einheit: [],
    beleg_extraktion: [{
      id: 'e-1', beleg_id: 'b-1', vorschlag: pruefe(roh), gelesen: roh, verankerung: {},
      rohantwort: null, erstellt_am: '2026-10-07T10:00:00Z',
    }],
  };
}

function eingang(verwaltung: Umlageschluessel | null): BestaetigungEingang {
  const p = (kostenart_code: string, betrag_cent: number, umlageschluessel: Umlageschluessel | null) => ({
    kostenart_code, betrag_cent, leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31', umlageschluessel,
  });
  return {
    lieferant: 'Hausverwaltung', rechnungsdatum: '2025-05-20', bruttobetrag_cent: 15_000,
    positionen: [p('strassenreinigung', 10_000, null), p('verwalterverguetung', 5_000, verwaltung)],
  };
}

describe('Die Zwischensumme beim Bestaetigen', () => {
  it('geht auf, wenn die Zeile aus „Sonstige Kosten“ nicht umlagefaehig bleibt', async () => {
    const d = datenbank(bestand(true));
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', eingang('nicht_umlagefaehig'));
    expect(antwort).toMatchObject({
      ok: true,
      zeilenluecke: null,
      zwischensummenpruefung: { summeCent: 10_000, sollCent: 10_000, differenzCent: 0, zeilen: 1, ohneKostenart: 0, ohneBetrag: 0 },
    });
  });

  it('zaehlt nach dem Abschnitt: legt der Vermieter die Zeile aus „Sonstige Kosten“ doch um, bleibt sie draussen', async () => {
    const d = datenbank(bestand(true));
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', eingang(null));
    expect(antwort).toMatchObject({ ok: true, zwischensummenpruefung: { summeCent: 10_000, differenzCent: 0, zeilen: 1 } });
  });

  it('fehlt, wenn das Blatt keine Abschnitte hat', async () => {
    const d = datenbank(bestand(false));
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', eingang('nicht_umlagefaehig'));
    expect(antwort.ok).toBe(true);
    expect('zwischensummenpruefung' in antwort).toBe(false);
  });
});

describe('Die Zwischensumme haengt am Abschnitt, nicht am Schluessel', () => {
  /* Der Fall aus der Durchsicht: der Abrechnungsdienst (202,13) steht im
     umlegbaren Abschnitt 1, der Vermieter antwortet auf die Rueckfrage „nicht
     umlagefaehig“. Nach dem Schluessel gezaehlt hiesse das 4.172,66 gegen
     4.374,79, eine Luecke, wo nichts fehlt. */
  it('meldet keine Luecke, wenn eine Zeile aus Abschnitt 1 nicht umgelegt wird', async () => {
    const roh: RohBeleg = {
      dokumentart: 'hausgeldabrechnung', lieferant: 'Hausverwaltung', rechnungsnummer: null,
      rechnungsdatum: '2025-05-20', bruttobetrag: '5.444,10', nettobetrag: null, ust_satz: null, anmerkung: null,
      positionen: [
        zeile('Abrechnungsdienst', '202,13', UMLEGBAR, true),
        zeile('Übrige Betriebskosten', '4.172,66', UMLEGBAR, true),
        zeile('Sonstige', '1.069,31', SONSTIGE, null),
      ],
      zwischensummen: [{ bezeichnung: 'Summe', betrag: '4.374,79', fundstelle: null, abschnitt: UMLEGBAR }],
    };
    const b = bestand(true);
    b.kostenart.push({ id: 'k-abr', code: 'abrechnungsdienst', benutzer_id: null });
    b.beleg_extraktion[0] = { ...b.beleg_extraktion[0], vorschlag: pruefe(roh), gelesen: roh };
    const d = datenbank(b);
    const p = (kostenart_code: string, betrag_cent: number, umlageschluessel: Umlageschluessel | null, klaerung_antwort?: string) => ({
      kostenart_code, betrag_cent, leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31', umlageschluessel,
      ...(klaerung_antwort ? { klaerung_antwort } : {}),
    });
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', {
      lieferant: 'Hausverwaltung', rechnungsdatum: '2025-05-20', bruttobetrag_cent: 544_410,
      // Die Reihenfolge ist umgestellt; zugeordnet wird ueber den Betrag.
      positionen: [
        p('strassenreinigung', 417_266, null),
        p('abrechnungsdienst', 20_213, 'nicht_umlagefaehig', 'nicht_umlagefaehig'),
        p('verwalterverguetung', 106_931, 'nicht_umlagefaehig'),
      ],
    } as BestaetigungEingang);
    expect(antwort).toMatchObject({
      ok: true,
      zwischensummenpruefung: { summeCent: 437_479, sollCent: 437_479, differenzCent: 0, zeilen: 2 },
    });
  });

  it('gibt keinen Wert, wenn eine bestaetigte Zeile keiner gelesenen zuzuordnen ist', async () => {
    const d = datenbank(bestand(true));
    const e = eingang('nicht_umlagefaehig');
    e.positionen[0] = { ...e.positionen[0], betrag_cent: 9_999 };
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', { ...e, bruttobetrag_cent: 14_999 });
    expect(antwort.ok).toBe(true);
    expect('zwischensummenpruefung' in antwort).toBe(false);
  });
});
