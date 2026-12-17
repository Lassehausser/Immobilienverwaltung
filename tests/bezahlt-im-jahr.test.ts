// "Bezahlt im Abrechnungsjahr" durch den Server, ADR 0253, Issue #582.
//
// Die Regel selbst ist rein und steht in tests/abfluss.test.ts. Hier wird
// gemessen, ob sie **angeschlossen** ist: an die Berechnung
// (`ladeUndRechne`), an die Abrechnungspruefung (`ladePruefung`), an die
// Liste der Entwuerfe (`ladeEntwuerfe`), an die Finanzen, an den neuen Haken
// (`setzeBelegzahlung`) und an das Bestaetigen -- gegen einen Nachbau der
// Datenbank, der die Filter der Abfragen anwendet und Schreibvorgaenge
// ausfuehrt. Das Ergebnis kommt aus dem echten Rechenkern.
//
// Der Bestand ist der des Testfalls "Abrechnung 2025" vom 2026-10-02, ohne
// Namen und ohne Anschrift, nach dem Abflussprinzip, mit den Rechnungsdaten
// der echten Unterlagen: die beiden Hausgeldabrechnungen sind am 20.06.2026
// gestellt, der Grundsteuerbescheid am 08.01.2025, die Messdienstabrechnung
// traegt keines, die Wasserrechnung den 06.08.2026. Lasse hat fuer Hausgeld,
// Garage, Messdienst und Grundsteuer "bezahlt 2025" bestaetigt; beim Wasser
// ist es offen (#583). Pruefwert ohne Wasser: 1.519,75 Euro.

import { describe, expect, it } from 'vitest';
import { ladeUndRechne, nachfristEnde, ungepruefterBelegNachLeistung } from '@/lib/server/abrechnung';
import { ladeEntwuerfe, ladePruefung } from '@/lib/server/pruefung';
import {
  gibFrei, gleichzeitigAngelegt, halteFest, ohneBelege, vermerkeRechnungenDerAbrechnung,
} from '@/lib/server/schnappschuss';
import { HINWEIS_MESSDIENST, ladeFinanzuebersicht } from '@/lib/server/finanzen';
import { setzeBelegzahlung } from '@/lib/server/belegzahlung';
import { bestaetigeBeleg } from '@/lib/server/bestaetigen';
import { listeBelege } from '@/lib/server/belege';
import { formeEntwurf } from '@/lib/belegentwurf';
import type { Angemeldet } from '@/lib/server/supabase';
import type { Abrechnungshinweis } from '@/lib/vertrag';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet und schreibt. */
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
        // Nur fuer "ende.is.null,ende.gte.<tag>": alle Mietverhaeltnisse hier laufen offen.
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
        insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
        delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        // Fuer insert(...).select().single() beim Festhalten (#1194).
        single: async () => ({ data: (ausfuehren().data as Zeile[])[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, geschrieben, tabellen };
}

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

function beleg(id: string, art: string, teile: Zeile = {}): Zeile {
  return {
    id, objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: art,
    bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: null, rechnungsdatum: null,
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 1, automatisch_uebernommen_am: null,
    erstellt_am: id, ...teile,
  };
}

function zeile(id: string, belegId: string, kostenart: string, betrag: number, schluessel = 'einheiten'): Zeile {
  return {
    id, beleg_id: belegId, objekt_id: 'haus', kostenart_id: kostenart, betrag_cent: betrag,
    leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis, umlageschluessel: schluessel,
    einheit_id: schluessel === 'direktzuordnung' ? 'og' : null,
  };
}

const KOSTENARTEN = [
  'heizung', 'warmwasser', 'gartenpflege', 'gebaeudereinigung', 'versicherung_gebaeude',
  'muellbeseitigung', 'niederschlagswasser', 'allgemeinstrom', 'wartung_unbestimmt', 'grundsteuer',
  'wasserversorgung',
].map((code) => ({ id: code, code, bezeichnung: code, benutzer_id: null }));

/** Die Zahlungsangaben je Beleg; ohne Angabe wie im Testfall bestaetigt. */
type Zahlung = { bezahlt_im_jahr?: number | null; zahlungsdatum?: string | null; rechnungsdatum?: string | null };

function bestand(teile: {
  hausgeld?: Zahlung; garage?: Zahlung; grundsteuer?: Zahlung; messdienst?: Zahlung; wasser?: Zahlung;
  prinzip?: 'abfluss' | 'leistung'; weitere?: Zeile[];
} = {}): Record<string, Zeile[]> {
  const bezahlt2025 = { bezahlt_im_jahr: 2025 };
  const belege = [
    beleg('hausgeld', 'hausgeldabrechnung', { rechnungsdatum: '2026-06-20', ...bezahlt2025, ...teile.hausgeld }),
    beleg('garage', 'hausgeldabrechnung', { rechnungsdatum: '2026-06-20', ...bezahlt2025, ...teile.garage }),
    beleg('grundsteuer', 'gebuehrenbescheid', { rechnungsdatum: '2025-01-08', ...bezahlt2025, ...teile.grundsteuer }),
    beleg('messdienst', 'messdienstabrechnung', { rechnungsdatum: null, ...bezahlt2025, ...teile.messdienst }),
    // Das Wasser: bezahlt_im_jahr offen (#583), also nach dem Rechnungsdatum 2026.
    beleg('wasser', 'rechnung', { rechnungsdatum: '2026-08-06', ...teile.wasser }),
    ...(teile.weitere ?? []),
  ];
  const positionen = [
    zeile('hg-heiz', 'hausgeld', 'heizung', 75_350),
    zeile('hg-1', 'hausgeld', 'gartenpflege', 4_626),
    zeile('hg-2', 'hausgeld', 'gebaeudereinigung', 34_038),
    zeile('hg-3', 'hausgeld', 'versicherung_gebaeude', 12_742),
    zeile('hg-4', 'hausgeld', 'muellbeseitigung', 7_468),
    zeile('hg-5', 'hausgeld', 'niederschlagswasser', 1_493),
    zeile('hg-6', 'hausgeld', 'allgemeinstrom', 966),
    zeile('ga-1', 'garage', 'versicherung_gebaeude', 2_328),
    zeile('ga-2', 'garage', 'allgemeinstrom', 280),
    zeile('ga-3', 'garage', 'wartung_unbestimmt', 833),
    zeile('gst', 'grundsteuer', 'grundsteuer', 11_851),
    zeile('md-heiz', 'messdienst', 'heizung', 40_368, 'externe_abrechnung'),
    zeile('md-ww', 'messdienst', 'warmwasser', 34_982, 'externe_abrechnung'),
    zeile('wa', 'wasser', 'wasserversorgung', 6_306),
  ];
  return {
    objekt: [{
      id: 'haus', bezeichnung: 'Haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
      abrechnungsprinzip: teile.prinzip ?? 'abfluss',
    }],
    einheit: [{ id: 'og', objekt_id: 'haus', bezeichnung: 'OG links', wohnflaeche_m2: '64.5', miteigentumsanteil: null }],
    mietverhaeltnis: [{ id: 'mv', einheit_id: 'og', beginn: '2020-01-01', ende: null, beleg_id: null }],
    vorauszahlung_zeitraum: [{
      id: 'vz', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null,
      betriebskosten_cent: 13_000, heizkosten_cent: 0,
    }],
    zahlung: vollstaendigGezahlt(['mv']),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: belege,
    kostenposition: positionen,
    kostenposition_einheit: [
      { id: 'je-1', kostenposition_id: 'md-heiz', einheit_id: 'og', betrag_cent: 40_368 },
      { id: 'je-2', kostenposition_id: 'md-ww', einheit_id: 'og', betrag_cent: 34_982 },
    ],
    kostenart: KOSTENARTEN,
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
    abrechnung: [],
  };
}

/** Die Zahlungshinweise unter den Hinweisen zur Abrechnung (ADR 0253, Punkt 4). */
const zahlung = (r: { hinweise_abrechnung?: Abrechnungshinweis[] }) => (r.hinweise_abrechnung ?? [])
  .flatMap((h) => (h.art === 'zahlung_nahe_zeitraumende' ? [h] : []));

const rechne = async (b: Record<string, Zeile[]>, jahr = 2025) =>
  ladeUndRechne(datenbank(b).angemeldet, 'haus', jahr);

describe('Die Abrechnung 2025 des Testfalls, mit "bezahlt 2025"', () => {
  it('ergibt weiter 1.519,75 Euro ohne Wasser', async () => {
    const befund = await rechne(bestand());
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
    // Heizkosten einmal (ADR 0259): die Messdienstabrechnung zaehlt in 2025.
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['hg-heiz']);
    expect(zahlung(befund)).toEqual([]);
  });

  it('das Wasser faellt ohne Angabe in das Jahr seines Rechnungsdatums, 2026', async () => {
    const befund = await rechne(bestand(), 2026);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(6_306);
  });

  it('mit "bezahlt 2025" auch beim Wasser: 1.582,81 Euro wie die alte Abrechnung', async () => {
    const befund = await rechne(bestand({ wasser: { bezahlt_im_jahr: 2025 } }));
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(158_281);
  });

  // Was ohne die Angabe geschaehe. Die Hausgeldabrechnung 2025 ist im Juni
  // 2026 gestellt; nach dem Rechnungsdatum fiele sie in 2026.
  // Lasse am 2026-10-02, zweite Antwort: bei Hausgeld und Messdienst zaehlt
  // ohne Angabe der Leistungszeitraum, nicht das Rechnungsdatum (20.06.2026).
  it('Hausgeld, Garage und Messdienst ohne jede Angabe zaehlen nach ihrem Zeitraum in 2025', async () => {
    const ohne = { bezahlt_im_jahr: null };
    const befund = await rechne(bestand({ hausgeld: ohne, garage: ohne, messdienst: ohne }));
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['hg-heiz']);
    const im2026 = await rechne(bestand({ hausgeld: ohne, garage: ohne, messdienst: ohne }), 2026);
    expect(im2026.ok && im2026.abrechnung.gesamtCent).toBe(6_306);
  });

  it('eine gewoehnliche Rechnung faellt ohne Angabe weiter nach dem Rechnungsdatum', async () => {
    // Die Grundsteuer, gestellt im Januar 2026 statt 2025: ohne Jahr in 2026.
    const befund = await rechne(bestand({ grundsteuer: { bezahlt_im_jahr: null, rechnungsdatum: '2026-01-08' } }));
    expect(befund.ok && befund.abrechnung.gesamtCent).toBe(151_975 - 11_851);
  });

  it('eine Heizperiode ueber zwei Jahre zaehlt im Jahr mit den meisten Tagen', async () => {
    // 01.07.2024 bis 30.06.2025: 184 Tage in 2024, 181 in 2025.
    const b = bestand({ messdienst: { bezahlt_im_jahr: null } });
    for (const p of b.kostenposition.filter((x) => x.beleg_id === 'messdienst')) {
      Object.assign(p, { leistungszeitraum_von: '2024-07-01', leistungszeitraum_bis: '2025-06-30' });
    }
    const im2024 = await rechne(b, 2024);
    expect(im2024.ok && im2024.abrechnung.gesamtCent).toBe(75_350);
  });
});

describe('Ohne jede Zahlungsangabe haelt die Abrechnung an (Punkt 3)', () => {
  const ohneJedes = { wasser: { bezahlt_im_jahr: null, rechnungsdatum: null } };

  it('eine Rechnung ohne Jahr, Datum und Rechnungsdatum', async () => {
    const befund = await rechne(bestand(ohneJedes));
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toEqual([{ art: 'zahlungsangabe_fehlt', beleg: 'wasser', lieferant: null }]);
  });

  it('in jedem Jahr, denn sie kann in jedes gehoeren', async () => {
    const befund = await rechne(bestand(ohneJedes), 2026);
    expect(befund.ok).toBe(false);
  });

  it('eine Messdienstabrechnung ohne Rechnungsdatum haelt nicht an, sie hat ihren Zeitraum', async () => {
    const befund = await rechne(bestand({ messdienst: { bezahlt_im_jahr: null, rechnungsdatum: null } }));
    expect(befund.ok).toBe(true);
  });

  it('eine bestaetigte Unterlage ueber 0,00 Euro haelt nicht an (ADR 0260)', async () => {
    const nullbescheid = beleg('schmutzwasser', 'gebuehrenbescheid', { bruttobetrag_cent: 0 });
    const befund = await rechne(bestand({ weitere: [nullbescheid] }));
    expect(befund.ok).toBe(true);
  });

  it('beim Leistungsprinzip zaehlt die Zahlung nicht, und nichts haelt an', async () => {
    const befund = await rechne(bestand({ prinzip: 'leistung', ...ohneJedes }));
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(158_281);
  });

  it('die Abrechnungspruefung nennt es als Hindernis', async () => {
    const p = await ladePruefung(datenbank(bestand(ohneJedes)).angemeldet, 'haus', 2025);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.hindernisse.map((h) => h.art)).toEqual(['zahlungsangabe_fehlt']);
  });
});

describe('Der Hinweis 45 Tage vor Ende des Zeitraums (Punkt 4)', () => {
  const spaet = (teile: Zeile) => beleg('handwerker', 'rechnung', { rechnungsdatum: '2025-12-01', ...teile });
  const mitHandwerker = (teile: Zeile) => {
    const b = bestand({ weitere: [spaet(teile)] });
    b.kostenposition.push(zeile('hw', 'handwerker', 'gartenpflege', 10_000));
    return b;
  };

  it('eine Dezemberrechnung ohne Zahlungsdatum: Hinweis, gerechnet wird trotzdem', async () => {
    const befund = await rechne(mitHandwerker({}));
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(151_975 + 10_000);
    // Seit ADR 0355, Punkt 5, steht daneben das Wasser: ohne Angabe faellt es
    // nach seinem Rechnungsdatum (06.08.2026) in 2026, seine Leistung ist 2025.
    expect(befund.hinweise_abrechnung?.map((h) => [h.art, h.beleg_id])).toEqual([
      ['rechnung_in_anderem_jahr', 'wasser'], ['zahlung_nahe_zeitraumende', 'handwerker'],
    ]);
    expect(zahlung(befund)).toEqual([{
      art: 'zahlung_nahe_zeitraumende',
      meldung: 'Eine Rechnung vom 01.12.2025 liegt in den letzten 45 Tagen des Abrechnungszeitraums. '
        + 'Prüfen Sie, wann sie bezahlt wurde.',
      beleg_id: 'handwerker', lieferant: null, rechnungsdatum: '2025-12-01',
      bezahlt_im_jahr: null, im_zeitraum: true, ab: '2025-11-17',
    }]);
  });

  it('auch mit "bezahlt 2026", dann nicht im Zeitraum, aber genannt', async () => {
    const befund = await rechne(mitHandwerker({ bezahlt_im_jahr: 2026 }));
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
    expect(zahlung(befund).map((h) => [h.beleg_id, h.im_zeitraum])).toEqual([['handwerker', false]]);
  });

  it('mit genauem Zahlungsdatum kein Hinweis', async () => {
    const befund = await rechne(mitHandwerker({ zahlungsdatum: '2025-12-15' }));
    expect(befund.ok && zahlung(befund)).toEqual([]);
  });

  it('beim Leistungsprinzip kein Hinweis', async () => {
    const b = mitHandwerker({});
    b.objekt[0].abrechnungsprinzip = 'leistung';
    const befund = await rechne(b);
    expect(befund.ok && zahlung(befund)).toEqual([]);
  });

  it('steht in der Abrechnungspruefung, nicht als Hindernis', async () => {
    const p = await ladePruefung(datenbank(mitHandwerker({})).angemeldet, 'haus', 2025);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.hindernisse).toEqual([]);
    expect(zahlung(p).map((h) => h.beleg_id)).toEqual(['handwerker']);
  });

  it('auch wenn aus anderem Grund nicht gerechnet wird', async () => {
    const b = { ...mitHandwerker({}), vorauszahlung_zeitraum: [] };
    const befund = await rechne(b);
    expect(befund.ok).toBe(false);
    expect(zahlung(befund).map((h) => h.beleg_id)).toEqual(['handwerker']);
  });
});

/** Die Kennungen der Belege in der Warnung `belege_ungeprueft` (ADR 0315). */
function gewarnt(befund: { hinweise_abrechnung?: Abrechnungshinweis[] }): string[] {
  return (befund.hinweise_abrechnung ?? [])
    .flatMap((h) => (h.art === 'belege_ungeprueft' ? h.belege.map((b) => b.beleg_id) : []));
}

// Bis zum 2026-10-07 hielt ein solcher Beleg an (ADR 0122, 0295). Seit ADR
// 0315 wird ohne ihn gerechnet und gewarnt; gemessen wird nach derselben
// Regel wie vorher. Die Faelle unten fragten frueher `ok` falsch und
// `beleg_ungeprueft` ab.
describe('Ein ungepruefter Beleg nach derselben Regel (ADR 0122, ADR 0315)', () => {
  const offen = (teile: Zeile) => beleg('gas', 'rechnung', {
    vom_nutzer_geprueft: false, rechnungsdatum: '2025-12-20', bruttobetrag_cent: 50_000, ...teile,
  });

  it('mit "bezahlt 2026" wird er 2025 nicht gewarnt, aber 2026, und beide Jahre rechnen', async () => {
    const im2025 = await rechne(bestand({ weitere: [offen({ bezahlt_im_jahr: 2026 })] }));
    expect(im2025.ok).toBe(true);
    expect(gewarnt(im2025)).toEqual([]);
    const im2026 = await rechne(bestand({ weitere: [offen({ bezahlt_im_jahr: 2026 })] }), 2026);
    expect(gewarnt(im2026)).toEqual(['gas']);
    if (im2026.ok) return;
    expect(im2026.gruende.map((g) => g.art)).not.toContain('beleg_ungeprueft');
  });

  it('ohne Angabe nach dem Rechnungsdatum, und ohne jedes Datum ueberall', async () => {
    const befund = await rechne(bestand({ weitere: [offen({})] }));
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual(['gas']);
    expect(gewarnt(await rechne(bestand({ weitere: [offen({ rechnungsdatum: null })] }), 2026))).toEqual(['gas']);
  });

  it('die Warnung nennt, was ueber den Beleg bekannt ist', async () => {
    const befund = await rechne(bestand({ weitere: [offen({ lieferant: 'Gasversorger' })] }));
    const warnung = (befund.hinweise_abrechnung ?? []).find((h) => h.art === 'belege_ungeprueft');
    expect(warnung).toMatchObject({
      art: 'belege_ungeprueft', beleg_id: null,
      belege: [{ beleg_id: 'gas', lieferant: 'Gasversorger', rechnungsdatum: '2025-12-20', betrag_cent: 50_000 }],
    });
    expect(warnung?.meldung).toContain('Gasversorger vom 20.12.2025');
  });

  it('die Summe ist dieselbe wie ohne ihn: mit einem Vorschlag wird nicht gerechnet', async () => {
    const ohne = await rechne(bestand());
    const mit = await rechne(bestand({ weitere: [offen({})] }));
    expect(ohne.ok && mit.ok).toBe(true);
    if (!ohne.ok || !mit.ok) return;
    expect(mit.abrechnung.gesamtCent).toBe(ohne.abrechnung.gesamtCent);
  });
});

describe('Abgezogen wird die geleistete Vorauszahlung (ADR 0303, #719)', () => {
  const mitZahlung = (zahlung: Zeile[]) => ({ ...bestand(), zahlung });
  const summe = (zeilen: Zeile[]) => ({ id: 'z', mietverhaeltnis_id: 'mv', datum: '2025-12-31', vorauszahlung_vollstaendig: false, ...zeilen[0] });

  it('ohne Angabe haelt die Abrechnung an und nennt das Mietverhaeltnis', async () => {
    const befund = await rechne(mitZahlung([]));
    expect(befund.ok).toBe(false);
    if (!befund.ok) expect(befund.gruende).toEqual([{ art: 'vorauszahlung_geleistet_offen', mietverhaeltnis: 'mv' }]);
  });

  // Lasse, 2026-10-10, Issue #928: im laufenden Zeitraum wird nicht gefragt.
  it('solange der Zeitraum laeuft, wird mit dem vereinbarten Betrag gerechnet und darauf hingewiesen', async () => {
    const laufend = await ladeUndRechne(datenbank(mitZahlung([])).angemeldet, 'haus', 2025, '2025-12-31');
    const voll = await rechne(bestand());
    expect(laufend.ok && voll.ok).toBe(true);
    if (!laufend.ok || !voll.ok) return;
    expect(laufend.abrechnung.jeMietverhaeltnis[0].ergebnisCent).toBe(voll.abrechnung.jeMietverhaeltnis[0].ergebnisCent);
    expect(laufend.hinweise_abrechnung).toContainEqual(expect.objectContaining({
      art: 'vorauszahlung_angenommen', beleg_id: null, mietverhaeltnisse: ['mv'],
    }));
    // Ist die Angabe da, gibt es keinen Hinweis.
    const angegeben = await ladeUndRechne(datenbank(bestand()).angemeldet, 'haus', 2025, '2025-12-31');
    expect(angegeben.ok && angegeben.hinweise_abrechnung?.some((h) => h.art === 'vorauszahlung_angenommen')).toBe(false);
  });

  it('am Tag nach dem Ende kommt die Frage von selbst', async () => {
    const danach = await ladeUndRechne(datenbank(mitZahlung([])).angemeldet, 'haus', 2025, '2026-01-01');
    expect(!danach.ok && danach.gruende).toEqual([{ art: 'vorauszahlung_geleistet_offen', mietverhaeltnis: 'mv' }]);
  });

  it('eine Mietzahlung vom Konto zaehlt nicht als Vorauszahlung', async () => {
    const befund = await rechne(mitZahlung([summe([{ art: 'miete', betrag_cent: 90_000 }])]));
    expect(!befund.ok && befund.gruende.map((g) => g.art)).toEqual(['vorauszahlung_geleistet_offen']);
  });

  it('ein eingetragener Betrag wird abgezogen statt des vereinbarten', async () => {
    const voll = await rechne(bestand());
    const befund = await rechne(mitZahlung([summe([{ art: 'vermieter_bestaetigt', betrag_cent: 100_000 }])]));
    expect(voll.ok && befund.ok).toBe(true);
    if (!voll.ok || !befund.ok) return;
    const [v, b] = [voll.abrechnung.jeMietverhaeltnis[0], befund.abrechnung.jeMietverhaeltnis[0]];
    // Vereinbart sind 12 x 130,00 Euro.
    expect(v.vorauszahlungCent).toBe(156_000);
    expect(v.vorauszahlungGeleistetCent).toBeUndefined();
    expect(b).toMatchObject({ vorauszahlungBetriebskostenCent: 156_000, vorauszahlungGeleistetCent: 100_000, vorauszahlungCent: 100_000 });
    expect(b.ergebnisCent).toBe(v.ergebnisCent + 56_000);
    expect(b.summeCent).toBe(v.summeCent);
  });

  it('"vollstaendig gezahlt" zieht den vereinbarten Betrag ab, gleich was als Betrag dabeisteht', async () => {
    const befund = await rechne(mitZahlung([summe([{ art: 'vermieter_bestaetigt', betrag_cent: 1, vorauszahlung_vollstaendig: true }])]));
    expect(befund.ok).toBe(true);
    if (befund.ok) expect(befund.abrechnung.jeMietverhaeltnis[0].vorauszahlungCent).toBe(156_000);
  });
});

describe('Eine liegengebliebene alte Abrechnung ist ein Hinweis (ADR 0304, #720)', () => {
  const alt = (teile: Zeile = {}) => beleg('alt', 'eigene_abrechnung', {
    vom_nutzer_geprueft: false, erklaerte_art: 'betriebskostenabrechnung', rechnungsdatum: '2025-03-01', ...teile,
  });
  const hinweis = (r: { hinweise_abrechnung?: Abrechnungshinweis[] }) => (r.hinweise_abrechnung ?? [])
    .filter((h) => h.art === 'alte_abrechnung_nicht_uebernommen').map((h) => h.beleg_id);

  it('steht da, und gerechnet wird trotzdem', async () => {
    const befund = await rechne(bestand({ weitere: [alt()] }));
    expect(befund.ok).toBe(true);
    expect(hinweis(befund)).toEqual(['alt']);
    expect((befund as { hinweise_abrechnung: Abrechnungshinweis[] }).hinweise_abrechnung
      .find((h) => h.art === 'alte_abrechnung_nicht_uebernommen')!.meldung).toContain('nicht mit dem Vorjahr verglichen');
  });

  it('auch fuer ein Blatt ohne Objekt, nicht fuer eines an einem anderen', async () => {
    expect(hinweis(await rechne(bestand({ weitere: [alt({ objekt_id: null })] })))).toEqual(['alt']);
    expect(hinweis(await rechne(bestand({ weitere: [alt({ objekt_id: 'anderes' })] })))).toEqual([]);
  });

  it('nicht, wenn das Blatt bestaetigt oder ohne Pruefbildschirm uebernommen ist', async () => {
    expect(hinweis(await rechne(bestand({ weitere: [alt({ vom_nutzer_geprueft: true })] })))).toEqual([]);
    expect(hinweis(await rechne(bestand({ weitere: [alt({ automatisch_uebernommen_am: '2026-01-01' })] })))).toEqual([]);
  });

  it('nicht, wenn es eine bestaetigte Umlagepraxis gibt, die fuer dieses Jahr gilt', async () => {
    const mitPraxis = (abJahr: number) => ({
      ...bestand({ weitere: [alt()] }),
      umlagepraxis: [{ id: 'p', objekt_id: 'haus', kostenart_id: 'grundsteuer', gilt_ab_jahr: abJahr, schluessel: 'wohnflaeche' }],
    });
    expect(hinweis(await rechne(mitPraxis(2024)))).toEqual([]);
    expect(hinweis(await rechne(mitPraxis(2026)))).toEqual(['alt']);
  });

  it('nicht, wenn das Vorjahr bestaetigte Kostenzeilen hat', async () => {
    const b = bestand({ weitere: [alt()] });
    b.kostenposition.push({ ...zeile('vj', 'grundsteuer', 'grundsteuer', 11_000), leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31' });
    expect(hinweis(await rechne(b))).toEqual([]);
  });
});

describe('Beim Leistungsprinzip nach dem gelesenen Zeitraum (ADR 0295, #703)', () => {
  // Die Wasserrechnung fuer 2025 kommt im Februar 2026 und ist nicht
  // bestaetigt. Bis zum 2026-10-06 hielt sie 2025 nicht an.
  const offen = (teile: Zeile, gelesen?: { von: string; bis: string }) => {
    const b = bestand({ prinzip: 'leistung', weitere: [beleg('nachzuegler', 'rechnung', {
      vom_nutzer_geprueft: false, rechnungsdatum: '2026-02-10', bruttobetrag_cent: 30_000, ...teile,
    })] });
    if (gelesen) {
      b.beleg_extraktion = [{
        beleg_id: 'nachzuegler', erstellt_am: '2026-02-11',
        vorschlag: { form: 'rechnung', positionen: [{ ...gelesen, betragCent: 30_000 }] },
      }];
    }
    return b;
  };
  // Seit ADR 0315 heisst "haelt an": steht in der Warnung. Die Regel, wann er
  // in den Zeitraum faellt, ist unveraendert.
  const haeltAn = async (b: Record<string, Zeile[]>, jahr = 2025) => {
    const befund = await rechne(b, jahr);
    if (!befund.ok && befund.gruende.some((g) => g.art === 'beleg_ungeprueft')) throw new Error('haelt noch an');
    return gewarnt(befund).includes('nachzuegler');
  };

  it('ohne ihn rechnet der Bestand nach dem Leistungsprinzip', async () => {
    expect((await rechne(bestand({ prinzip: 'leistung' }))).ok).toBe(true);
  });

  it('mit gelesenem Zeitraum 2025 haelt er 2025 an und 2026 nicht', async () => {
    const zeitraum = { von: '2025-01-01', bis: '2025-12-31' };
    expect(await haeltAn(offen({}, zeitraum))).toBe(true);
    expect(await haeltAn(offen({}, zeitraum), 2026)).toBe(false);
  });

  it('mit gelesenem Zeitraum 2026 haelt er 2025 nicht an, auch wenn das Rechnungsdatum in der Nachfrist liegt', async () => {
    expect(await haeltAn(offen({}, { von: '2026-01-01', bis: '2026-01-31' }))).toBe(false);
  });

  it('ohne gelesenen Zeitraum nach dem Rechnungsdatum bis drei Monate nach dem Zeitraum', async () => {
    expect(await haeltAn(offen({ rechnungsdatum: '2026-02-10' }))).toBe(true);
    expect(await haeltAn(offen({ rechnungsdatum: '2026-03-31' }))).toBe(true);
    expect(await haeltAn(offen({ rechnungsdatum: '2026-04-01' }))).toBe(false);
    expect(await haeltAn(offen({ rechnungsdatum: '2024-12-31' }))).toBe(false);
  });

  it('ohne jedes Datum haelt er an', async () => {
    expect(await haeltAn(offen({ rechnungsdatum: null }))).toBe(true);
  });
});

describe('Die Nachfrist, rein (ADR 0295)', () => {
  it('endet drei Monate nach dem Zeitraum, am Monatsende abgeschnitten', () => {
    expect(nachfristEnde('2025-12-31')).toBe('2026-03-31');
    expect(nachfristEnde('2025-11-30')).toBe('2026-02-28');
    expect(nachfristEnde('2027-11-30')).toBe('2028-02-29');
    expect(nachfristEnde('2026-06-30')).toBe('2026-09-30');
    expect(nachfristEnde('2025-02-28')).toBe('2025-05-31');
    expect(nachfristEnde('2027-04-30')).toBe('2027-07-31');
    expect(nachfristEnde('2025-01-15')).toBe('2025-04-15');
    expect(nachfristEnde('2025-11-30')).toBe('2026-02-28');
  });

  it('nimmt fuer Hausgeld und Messdienst das Jahr, in dem der gelesene Zeitraum endet', () => {
    const hausgeld = { zahlungsdatum: null, rechnungsdatum: '2026-06-20', geltende_art: 'hausgeldabrechnung' };
    const heizperiode = { von: '2024-07-01', bis: '2025-06-30' };
    expect(ungepruefterBelegNachLeistung(hausgeld, heizperiode, JAHR)).toBe(true);
    expect(ungepruefterBelegNachLeistung(hausgeld, heizperiode, { von: '2024-01-01', bis: '2024-12-31' })).toBe(false);
  });
});

describe('Abschlag und Mahnung tragen keine eigenen Kosten (ADR 0296, #703)', () => {
  // Der Bestand nach dem Leistungsprinzip; die Wasserrechnung kommt von den
  // Stadtwerken. Dazu ein Abschlag oder eine Mahnung mit eigener Kostenzeile.
  const mit = (teil: Zeile, zeilen: Zeile[], wasser: Zeile = {}, prinzip: 'abfluss' | 'leistung' = 'leistung') => {
    const b = bestand({ prinzip, weitere: [teil] });
    Object.assign(b.beleg.find((x) => x.id === 'wasser')!, { lieferant: 'Stadtwerke Musterstadt', ...wasser });
    b.kostenposition.push(...zeilen);
    return b;
  };
  const abschlag = (teile: Zeile = {}) => beleg('abschlag', 'abschlagsrechnung', {
    lieferant: 'Stadtwerke  Musterstadt', rechnungsdatum: '2025-04-01', ...teile,
  });
  const fehlt = (r: Awaited<ReturnType<typeof rechne>>) => (r.ok ? [] : r.gruende.filter((g) => g.art === 'rechnung_fehlt'));

  it('neben der Schlussrechnung zaehlt der Abschlag nicht, und nichts haelt an', async () => {
    const ohne = await rechne(mit(beleg('leer', 'mahnung'), []));
    const befund = await rechne(mit(abschlag(), [zeile('ab-1', 'abschlag', 'wasserversorgung', 2_000)]));
    expect(ohne.ok && befund.ok).toBe(true);
    if (!ohne.ok || !befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(ohne.abrechnung.gesamtCent);
  });

  it('ohne Rechnung desselben Lieferanten haelt er an und nennt sich', async () => {
    const befund = await rechne(mit(abschlag(), [zeile('ab-1', 'abschlag', 'wasserversorgung', 2_000)], { lieferant: 'Anderer Versorger' }));
    expect(fehlt(befund)).toEqual([{ art: 'rechnung_fehlt', beleg: 'abschlag', lieferant: 'Stadtwerke  Musterstadt', belegart: 'abschlagsrechnung' }]);
  });

  it('die Wasserrechnung deckt keinen Stromabschlag desselben Lieferanten', async () => {
    const befund = await rechne(mit(abschlag(), [zeile('ab-1', 'abschlag', 'allgemeinstrom', 2_000)]));
    expect(fehlt(befund).map((g) => g.beleg)).toEqual(['abschlag']);
  });

  it('eine Mahnung findet ihre Rechnung ueber die Nummer, auch bei anderem Lieferantennamen', async () => {
    const mahnung = beleg('mahnung', 'mahnung', { lieferant: 'SWM Inkasso', rechnungsnummer: 'RE-2025/0815', rechnungsdatum: '2025-09-01' });
    const ohneNummer = await rechne(mit(mahnung, [zeile('ma-1', 'mahnung', 'wasserversorgung', 6_306)]));
    expect(fehlt(ohneNummer).map((g) => g.belegart)).toEqual(['mahnung']);
    const befund = await rechne(mit(mahnung, [zeile('ma-1', 'mahnung', 'wasserversorgung', 6_306)], { rechnungsnummer: 're 2025 0815' }));
    expect(befund.ok).toBe(true);
  });

  it('ein Abschlag oder eine Mahnung ohne Kostenzeile haelt nichts an', async () => {
    expect((await rechne(mit(abschlag(), [], { lieferant: 'Anderer Versorger' }))).ok).toBe(true);
  });

  it('beim Abflussprinzip deckt auch eine Schlussrechnung, die erst im Folgejahr zaehlt, und keine Zahlungsangabe fehlt', async () => {
    const befund = await rechne(mit(abschlag({ rechnungsdatum: null, bezahlt_im_jahr: 2025 }),
      [zeile('ab-1', 'abschlag', 'wasserversorgung', 2_000)], {}, 'abfluss'));
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
    const ohneDatum = await rechne(mit(abschlag({ rechnungsdatum: null }),
      [zeile('ab-1', 'abschlag', 'wasserversorgung', 2_000)], {}, 'abfluss'));
    expect(ohneDatum.ok).toBe(true);
  });

  it('beim Abflussprinzip haelt ein Abschlag ohne Rechnung und ohne Zahlungsangabe an', async () => {
    const befund = await rechne(mit(abschlag({ rechnungsdatum: null }),
      [zeile('ab-1', 'abschlag', 'wasserversorgung', 2_000)], { lieferant: 'Anderer Versorger' }, 'abfluss'));
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toContainEqual({ art: 'zahlungsangabe_fehlt', beleg: 'abschlag', lieferant: 'Stadtwerke  Musterstadt' });
  });

  it('die Liste der Entwuerfe zeigt seine Zeile nicht und rechnet dieselbe Summe', async () => {
    const b = mit(abschlag(), [zeile('ab-1', 'abschlag', 'wasserversorgung', 2_000)]);
    const liste = await ladeEntwuerfe(datenbank(b).angemeldet);
    const befund = await rechne(b);
    expect(liste.ok && befund.ok).toBe(true);
    if (!liste.ok || !befund.ok) return;
    const e2025 = liste.entwuerfe.find((e) => e.jahr === 2025)!;
    expect(e2025.positionen.map((p) => p.id)).not.toContain('ab-1');
    expect(e2025.umlagefaehig_gesamt_cent).toBe(befund.abrechnung.gesamtCent - befund.abrechnung.nichtUmlagefaehigCent);
  });
});

describe('Eine ungepruefte Hausgeldabrechnung nach dem Zeitraum ihrer Lesung', () => {
  // Gestellt am 20.06.2026, gelesen 01.01. bis 31.12.2025: sie haelt 2025
  // an, nicht 2026 (ADR 0253, ADR 0122).
  const offen = () => {
    const b = bestand({ weitere: [beleg('hg-neu', 'hausgeldabrechnung', {
      vom_nutzer_geprueft: false, rechnungsdatum: '2026-06-20', bruttobetrag_cent: 236_097,
    })] });
    b.beleg_extraktion = [{
      beleg_id: 'hg-neu', erstellt_am: '2026-10-02',
      vorschlag: { form: 'rechnung', positionen: [{ von: '2025-01-01', bis: '2025-12-31', betragCent: 4_626 }] },
    }];
    return b;
  };

  // Bis zum 2026-10-07: "haelt 2025 an" mit `beleg_ungeprueft`. Seit ADR
  // 0315 rechnet 2025 und warnt.
  it('wird 2025 gewarnt, und 2025 rechnet', async () => {
    const befund = await rechne(offen());
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual(['hg-neu']);
  });

  it('und 2026 nicht', async () => {
    const befund = await rechne(offen(), 2026);
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual([]);
  });

  it('der Haken weg nennt das Jahr ihres Zeitraums', async () => {
    const d = datenbank(offen());
    const r = await setzeBelegzahlung(d.angemeldet, 'hg-neu', { bezahlt_im_jahr: null });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025 });
  });
});

describe('Die Liste der Entwuerfe ordnet wie die Berechnung (B-pruef-4)', () => {
  it('Jahre und Zeilen nach derselben Regel', async () => {
    const liste = await ladeEntwuerfe(datenbank(bestand()).angemeldet);
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    expect(liste.entwuerfe.map((e) => e.jahr)).toEqual([2026, 2025]);
    const belegeIn = (jahr: number) => [...new Set(
      liste.entwuerfe.find((e) => e.jahr === jahr)!.positionen.map((p) => p.beleg_id),
    )].sort();
    expect(belegeIn(2025)).toEqual(['garage', 'grundsteuer', 'hausgeld', 'messdienst']);
    expect(belegeIn(2026)).toEqual(['wasser']);
  });

  it('eine bestaetigte Rechnung ohne Zahlungsdatum steht in ihrem Jahr', async () => {
    // Der Fall aus dem Befund: Rechnungsdatum 2026-08-06, kein Zahlungsdatum.
    // Bis zum 2026-10-02 zaehlte die Berechnung sie, die Liste nicht.
    const liste = await ladeEntwuerfe(datenbank(bestand()).angemeldet);
    const befund = await rechne(bestand(), 2026);
    expect(liste.ok && befund.ok).toBe(true);
    if (!liste.ok || !befund.ok) return;
    const zeilenListe = liste.entwuerfe.find((e) => e.jahr === 2026)!.positionen.map((p) => p.id);
    expect(zeilenListe).toEqual(['wa']);
    expect(befund.abrechnung.gesamtCent).toBe(6_306);
  });

  it('ein Beleg ohne Kostenzeile bringt kein Jahr mit', async () => {
    const vertrag = beleg('vertrag', 'mietvertrag', { rechnungsdatum: '2019-12-01' });
    const liste = await ladeEntwuerfe(datenbank(bestand({ weitere: [vertrag] })).angemeldet);
    expect(liste.ok && liste.entwuerfe.map((e) => e.jahr)).toEqual([2026, 2025]);
  });
});

describe('Die Finanzen nach derselben Regel', () => {
  it('zaehlen das Wasser mit "bezahlt 2025" in 2025, ohne in 2026', async () => {
    const b = bestand();
    Object.assign(b, { anschaffung: [], darlehen: [], zahlung: [], mietsache: [], kaltmiete_zeitraum: [] });
    const d = datenbank(b);
    const ohne = await ladeFinanzuebersicht(d.angemeldet, 2025);
    const mit = await ladeFinanzuebersicht(datenbank({
      ...b, beleg: b.beleg.map((x) => (x.id === 'wasser' ? { ...x, bezahlt_im_jahr: 2025 } : x)),
    }).angemeldet, 2025);
    expect(mit.ok && ohne.ok).toBe(true);
    if (!mit.ok || !ohne.ok) return;
    // Die Kosten des Hauses in 2025, ueber alle Arten. Ohne Angabe faellt das
    // Wasser nach seinem Rechnungsdatum in 2026, mit "bezahlt 2025" in 2025.
    // Das Hausgeld steht ohnehin in 2025, mit seiner Angabe wie mit seinem
    // Zeitraum.
    const kosten = (r: typeof mit) => (r.ok ? r.objekte[0].kosten_nach_art.reduce((n, k) => n + k.betragCent, 0) : NaN);
    expect(kosten(mit) - kosten(ohne)).toBe(6_306);
    expect(mit.ok && mit.jahre).toContain(2025);
  });

  /* ADR 0369, Punkt 5: auch die Finanzen sagen, wie das Jahr heisst. Der
     Nachbau rechnet im Kalenderjahr: dann heisst es nur nach dem Jahr. */
  it('nennen den Namen des Jahres je Haus, ueber alle und je Reiter', async () => {
    const b = bestand();
    Object.assign(b, { anschaffung: [], darlehen: [], zahlung: [], mietsache: [], kaltmiete_zeitraum: [] });
    const r = await ladeFinanzuebersicht(datenbank(b).angemeldet, 2025);
    if (!r.ok) throw new Error(r.meldung);
    expect(r.jahr_bezeichnung).toBe('2025');
    expect(r.objekte[0].jahr_bezeichnung).toBe('2025');
    expect(r.jahre_bezeichnungen).toEqual(r.jahre.map(String));
  });

  /* ADR 0393: der Server gibt den heutigen Tag mit, und die Abweichung zaehlt
     das Soll der begonnenen Monate bis dahin. Das Haus hat 130 Euro
     Vorauszahlung je Monat und keine Kaltmiete; gezahlt ist Januar bis Juni,
     einzeln je am Ersten. */
  it('halten das Eingegangene gegen das Soll bis heute, je Haus und in der Summe', async () => {
    const b = bestand();
    Object.assign(b, {
      anschaffung: [], darlehen: [], mietsache: [], kaltmiete_zeitraum: [],
      zahlung: Array.from({ length: 6 }, (_, i) => ({
        id: `z${i}`, mietverhaeltnis_id: 'mv', datum: `2025-0${i + 1}-01`, art: 'nebenkosten', betrag_cent: 13_000,
      })),
    });
    const juni = await ladeFinanzuebersicht(datenbank(b).angemeldet, 2025, '2025-06-15');
    if (!juni.ok) throw new Error(juni.meldung);
    expect(juni.objekte[0].kennzahlen.sollBisHeuteCent).toBe(78_000);
    expect(juni.objekte[0].kennzahlen.abweichungVomSollCent).toBe(0);
    expect(juni.gesamt.abweichungVomSollCent).toBe(0);
    // Das Soll des ganzen Jahres bleibt, wo es war.
    expect(juni.objekte[0].kennzahlen.sollGesamtCent).toBe(156_000);

    const spaeter = await ladeFinanzuebersicht(datenbank(b).angemeldet, 2025, '2026-01-10');
    if (!spaeter.ok) throw new Error(spaeter.meldung);
    expect(spaeter.objekte[0].kennzahlen.abweichungVomSollCent).toBe(-78_000);
    expect(spaeter.gesamt.abweichungVomSollCent).toBe(-78_000);
  });
});

describe('Der Bezahlt-Haken speichert (B8)', () => {
  const ungeprueft = () => {
    const b = bestand({ weitere: [beleg('neu', 'rechnung', { vom_nutzer_geprueft: false, rechnungsdatum: '2025-03-01' })] });
    return datenbank(b);
  };

  it('bei einer ungeprueften Rechnung, ohne sie zu bestaetigen', async () => {
    const d = ungeprueft();
    const r = await setzeBelegzahlung(d.angemeldet, 'neu', { bezahlt_im_jahr: 2025 });
    // Eine ungepruefte Rechnung steht in keiner Abrechnung: keine Fassung getroffen (ADR 0287).
    // Monat, Zeitraum und Grenzmonat seit ADR 0355.
    expect(r).toEqual({
      ok: true, beleg_id: 'neu', zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: 2025, abflussjahr: 2025,
      zeitraum: { von: '2025-01-01', bis: '2025-12-31' }, grenzmonat: false,
      freigegebene_fassungen: [],
    });
    const neu = d.tabellen.beleg.find((b) => b.id === 'neu')!;
    expect(neu).toMatchObject({ bezahlt_im_jahr: 2025, vom_nutzer_geprueft: false });
    expect(d.geschrieben).toEqual([{
      tabelle: 'beleg', art: 'update', werte: { zahlungsdatum: null, bezahlt_im_jahr: 2025 },
    }]);
  });

  it('bei einer bestaetigten Rechnung, ohne sie zu entsichern', async () => {
    const d = datenbank(bestand());
    const r = await setzeBelegzahlung(d.angemeldet, 'wasser', { bezahlt_im_jahr: 2025, zahlungsdatum: '2025-09-01' });
    expect(r.ok).toBe(true);
    expect(d.tabellen.beleg.find((b) => b.id === 'wasser')).toMatchObject({
      vom_nutzer_geprueft: true, bezahlt_im_jahr: 2025, zahlungsdatum: '2025-09-01',
    });
    // Nur die beiden Spalten.
    expect(Object.keys(d.geschrieben[0].werte as object).sort()).toEqual(['bezahlt_im_jahr', 'zahlungsdatum']);
    // Und die Abrechnung 2025 nimmt das Wasser jetzt mit.
    const befund = await ladeUndRechne(d.angemeldet, 'haus', 2025);
    expect(befund.ok && befund.abrechnung.gesamtCent).toBe(158_281);
  });

  it('der Haken weg leert beides', async () => {
    const d = datenbank(bestand());
    const r = await setzeBelegzahlung(d.angemeldet, 'grundsteuer', { bezahlt_im_jahr: null, zahlungsdatum: null });
    // Ohne Angabe gilt das Rechnungsdatum, 08.01.2025.
    expect(r).toMatchObject({ ok: true, bezahlt_im_jahr: null, zahlungsdatum: null, abflussjahr: 2025 });
  });

  it('ein Datum ausserhalb des Jahres wird abgewiesen, und nichts wird geschrieben', async () => {
    const d = datenbank(bestand());
    const r = await setzeBelegzahlung(d.angemeldet, 'hausgeld', { zahlungsdatum: '2026-07-01' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('angaben_unvollstaendig');
    expect(d.geschrieben).toEqual([]);
  });

  it('nach dem Wirtschaftsjahr des Objekts', async () => {
    const b = bestand();
    Object.assign(b.objekt[0], { wirtschaftsjahr_beginn_monat: 8 });
    const d = datenbank(b);
    const r = await setzeBelegzahlung(d.angemeldet, 'wasser', { bezahlt_im_jahr: 2025, zahlungsdatum: '2026-03-01' });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025 });
  });

  it('weist leeren Rumpf, Folgeseite und fremden Beleg ab', async () => {
    const b = bestand({ weitere: [beleg('seite2', 'rechnung', { teil_von: 'wasser' })] });
    const d = datenbank(b);
    expect(await setzeBelegzahlung(d.angemeldet, 'wasser', {})).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await setzeBelegzahlung(d.angemeldet, 'wasser', null)).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await setzeBelegzahlung(d.angemeldet, 'seite2', { bezahlt_im_jahr: 2025 }))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(await setzeBelegzahlung(d.angemeldet, 'gibt-es-nicht', { bezahlt_im_jahr: 2025 }))
      .toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    expect(d.geschrieben).toEqual([]);
  });

  it('ein Beleg im Eingang nach dem Kalenderjahr', async () => {
    const d = datenbank(bestand({ weitere: [beleg('eingang', 'rechnung', { objekt_id: null, vom_nutzer_geprueft: false })] }));
    const r = await setzeBelegzahlung(d.angemeldet, 'eingang', { bezahlt_im_jahr: 2025, zahlungsdatum: '2025-12-31' });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025 });
  });
});

/*
 * Bis zum 2026-10-05 hielt ein festgehaltener Stand den Haken auf (Durchsicht,
 * Befund 1). Seit ADR 0287 sperrt eine freigegebene Abrechnung nichts mehr;
 * die Antwort nennt nur die freigegebenen Fassungen, die der Wechsel des
 * Jahres trifft. Die Faelle stehen deshalb umgekehrt, und die neue Erwartung
 * kommt mit der neuen Entscheidung.
 */
describe('Eine freigegebene Abrechnung haelt den Haken nicht auf (ADR 0287)', () => {
  const mitStand = (jahr: number, status: string) => {
    const b = bestand();
    b.abrechnung = [{ id: `a-${jahr}`, objekt_id: 'haus', zeitraum_von: `${jahr}-01-01`, zeitraum_bis: `${jahr}-12-31`, status }];
    return datenbank(b);
  };

  /** Der Testfall mit der Abrechnung 2025 als freigegebener Fassung beim Mieter. */
  async function mitFreigegebenerFassung(teile: Parameters<typeof bestand>[0] = {}) {
    const b = bestand(teile);
    const befund = await ladeUndRechne(datenbank(bestand(teile)).angemeldet, 'haus', 2025);
    if (!befund.ok) throw new Error('Die Abrechnung 2025 des Testfalls rechnet nicht.');
    b.abrechnung = [{ id: 'a-2025', objekt_id: 'haus', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', status: 'entwurf' }];
    b.abrechnung_position = [{
      abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv',
      detail_snapshot: JSON.parse(JSON.stringify(befund.abrechnung.jeMietverhaeltnis[0])),
    }];
    b.ausgangsfassung = [{
      id: 'f-1', abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv', fassung: 1, zustand: 'geprueft',
      art: 'betriebskostenabrechnung',
    }];
    return datenbank(b);
  }

  it('ein freigegebener Altstand im neuen Jahr sperrt nicht mehr, und geschrieben wird', async () => {
    // Das Wasser faellt bisher nach dem Rechnungsdatum in 2026, danach in 2025.
    const d = mitStand(2025, 'geprueft');
    const r = await setzeBelegzahlung(d.angemeldet, 'wasser', { bezahlt_im_jahr: 2025 });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025, freigegebene_fassungen: [] });
    expect(d.tabellen.beleg.find((b) => b.id === 'wasser')).toMatchObject({ bezahlt_im_jahr: 2025 });
  });

  it('ein versendeter Altstand im bisherigen Jahr ebenso', async () => {
    const d = mitStand(2025, 'versendet');
    const r = await setzeBelegzahlung(d.angemeldet, 'hausgeld', { bezahlt_im_jahr: 2026 });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2026 });
  });

  it('faellt der Beleg aus dem Jahr einer freigegebenen Fassung heraus, nennt die Antwort sie', async () => {
    const d = await mitFreigegebenerFassung();
    const r = await setzeBelegzahlung(d.angemeldet, 'grundsteuer', { bezahlt_im_jahr: 2026 });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2026 });
    if (!r.ok) return;
    expect(r.freigegebene_fassungen).toEqual([{
      fassung_id: 'f-1', abrechnung_id: 'a-2025', jahr: 2025, zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
      mietverhaeltnis_id: 'mv', bezeichnung: expect.any(String), fassung: 1, zustand: 'geprueft', beleg: 'enthalten',
    }]);
  });

  it('faellt er in ihr Jahr hinein, nennt sie die Antwort als die, der er fehlt', async () => {
    const d = await mitFreigegebenerFassung();
    const r = await setzeBelegzahlung(d.angemeldet, 'wasser', { bezahlt_im_jahr: 2025 });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025 });
    if (!r.ok) return;
    expect(r.freigegebene_fassungen?.map((f) => [f.fassung_id, f.beleg])).toEqual([['f-1', 'fehlt']]);
  });

  it('eine Rechnung ohne umgelegte Kosten fehlt den Mietern nirgends (Durchsicht, Befund 1)', async () => {
    const d = await mitFreigegebenerFassung();
    d.tabellen.beleg.push(beleg('reparatur', 'rechnung', { rechnungsdatum: '2026-02-01' }));
    d.tabellen.kostenposition.push(zeile('rep', 'reparatur', 'wartung_unbestimmt', 50_000, 'nicht_umlagefaehig'));
    const r = await setzeBelegzahlung(d.angemeldet, 'reparatur', { bezahlt_im_jahr: 2025 });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025, freigegebene_fassungen: [] });
  });

  it('bleibt das Jahr, trifft sie nichts', async () => {
    const d = await mitFreigegebenerFassung();
    const r = await setzeBelegzahlung(d.angemeldet, 'grundsteuer', { zahlungsdatum: '2025-02-15' });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2025, freigegebene_fassungen: [] });
  });

  it('beim Leistungsprinzip zaehlt die Zahlung nicht, also trifft sie nichts', async () => {
    const d = await mitFreigegebenerFassung({ prinzip: 'leistung' });
    const r = await setzeBelegzahlung(d.angemeldet, 'grundsteuer', { bezahlt_im_jahr: 2026 });
    expect(r).toMatchObject({ ok: true, freigegebene_fassungen: [] });
  });

  it('eine abgeloeste Fassung zaehlt nicht', async () => {
    const d = await mitFreigegebenerFassung();
    d.tabellen.ausgangsfassung[0].zustand = 'ersetzt';
    const r = await setzeBelegzahlung(d.angemeldet, 'grundsteuer', { bezahlt_im_jahr: 2026 });
    expect(r).toMatchObject({ ok: true, freigegebene_fassungen: [] });
  });
});

describe('Das Zahlungsjahr reicht bis zum laufenden Jahr plus eins (Durchsicht, Befund 2)', () => {
  it('am Haken, mit dem laufenden Jahr von aussen', async () => {
    const d = datenbank(bestand());
    expect(await setzeBelegzahlung(d.angemeldet, 'wasser', { bezahlt_im_jahr: 2052 }, 2026))
      .toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect(await setzeBelegzahlung(d.angemeldet, 'wasser', { bezahlt_im_jahr: 2027 }, 2026))
      .toMatchObject({ ok: true, abflussjahr: 2027 });
  });

  it('beim Bestaetigen', async () => {
    const d = datenbank(bestand({ weitere: [beleg('neu', 'gebuehrenbescheid', { vom_nutzer_geprueft: false, datei_pfad: null })] }));
    const eingang = {
      lieferant: 'Stadt', rechnungsdatum: '2025-01-08', bruttobetrag_cent: 11_851, bezahlt_im_jahr: 2052,
      positionen: [{
        kostenart_code: 'grundsteuer', betrag_cent: 11_851,
        leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten' as const,
      }],
    };
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', eingang, 2026);
    expect(r).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
  });
});

describe('Das Bestaetigen nimmt das Jahr an und behaelt das vom Haken', () => {
  const eingang = (teile: Zeile = {}) => ({
    lieferant: 'Stadt', rechnungsdatum: '2025-01-08', bruttobetrag_cent: 11_851,
    positionen: [{
      kostenart_code: 'grundsteuer', betrag_cent: 11_851,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten' as const,
    }],
    ...teile,
  });
  const mitOffenem = (teile: Zeile = {}) => datenbank(bestand({
    weitere: [beleg('neu', 'gebuehrenbescheid', { vom_nutzer_geprueft: false, datei_pfad: null, ...teile })],
  }));

  it('das Jahr aus dem Rumpf wird gespeichert', async () => {
    const d = mitOffenem();
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', { ...eingang(), bezahlt_im_jahr: 2025 });
    expect(r.ok).toBe(true);
    expect(d.tabellen.beleg.find((b) => b.id === 'neu')).toMatchObject({
      vom_nutzer_geprueft: true, bezahlt_im_jahr: 2025, zahlungsdatum: null,
    });
  });

  it('ohne Feld bleibt das Jahr, das der Haken gesetzt hat', async () => {
    const d = mitOffenem({ bezahlt_im_jahr: 2025 });
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', eingang());
    expect(r.ok).toBe(true);
    expect(d.tabellen.beleg.find((b) => b.id === 'neu')).toMatchObject({ bezahlt_im_jahr: 2025 });
  });

  it('ein Datum, das nicht zum Jahr passt, ist ein Mangel', async () => {
    const d = mitOffenem();
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', { ...eingang(), bezahlt_im_jahr: 2025, zahlungsdatum: '2026-01-05' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('angaben_unvollstaendig');
    expect('maengel' in r && r.maengel.some((m) => m.includes('Abrechnungsjahr 2025'))).toBe(true);
    expect(d.tabellen.beleg.find((b) => b.id === 'neu')).toMatchObject({ vom_nutzer_geprueft: false });
  });

  it('Datum und Jahr nach dem Wirtschaftsjahr des Objekts', async () => {
    // Ab dem 1. August liegt der 15.03.2025 im Abrechnungsjahr 2024.
    const d = mitOffenem();
    Object.assign(d.tabellen.objekt[0], { wirtschaftsjahr_beginn_monat: 8 });
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', { ...eingang(), bezahlt_im_jahr: 2024, zahlungsdatum: '2025-03-15' });
    expect(r.ok).toBe(true);
  });

  it('ein Zahlungsdatum wird nicht mehr verlangt', async () => {
    const d = mitOffenem();
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', eingang());
    expect(r.ok).toBe(true);
  });
});

// ADR 0262, Issue #591: die Messdienstabrechnung ist in den Finanzen keine
// Ausgabe. Gezahlt hat der Eigentuemer die Heizkosten ueber das Hausgeld.
describe('Die Messdienstabrechnung in den Finanzen (ADR 0262)', () => {
  const summe = (r: Awaited<ReturnType<typeof ladeFinanzuebersicht>>) =>
    (r.ok ? r.objekte[0].kosten_nach_art.reduce((n, k) => n + k.betragCent, 0) : NaN);

  it('zaehlt die Heizkosten einmal, ueber das Hausgeld', async () => {
    const b = bestand();
    const mit = await ladeFinanzuebersicht(datenbank(b).angemeldet, 2025);
    const ohneMessdienst = await ladeFinanzuebersicht(datenbank({
      ...b, beleg: b.beleg.filter((x) => x.id !== 'messdienst'),
    }).angemeldet, 2025);
    expect(mit.ok && ohneMessdienst.ok).toBe(true);
    // Die Messdienstabrechnung aendert die Kosten nicht: 753,50 Euro stehen
    // einmal da, im Sammelkonto des Hausgelds.
    expect(summe(mit)).toBe(summe(ohneMessdienst));
    // Hausgeld 2025 mit Heizung, Garage, Grundsteuer; das Wasser faellt nach
    // seinem Rechnungsdatum in 2026.
    expect(summe(mit)).toBe(75_350 + 61_333 + 3_441 + 11_851);
    expect(mit.ok && mit.objekte[0].hinweise).toEqual([]);
  });

  it('ohne Hausgeld zaehlt sie trotzdem nicht, und ein Hinweis sagt es', async () => {
    const b = bestand();
    const r = await ladeFinanzuebersicht(datenbank({
      ...b, beleg: b.beleg.filter((x) => x.id !== 'hausgeld' && x.id !== 'garage'),
    }).angemeldet, 2025);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(summe(r)).toBe(11_851);
    expect(r.objekte[0].hinweise).toEqual([HINWEIS_MESSDIENST]);
  });

  it('eine Messdienstabrechnung in einem anderen Jahr gibt keinen Hinweis', async () => {
    const b = bestand({ messdienst: { bezahlt_im_jahr: 2026 } });
    const r = await ladeFinanzuebersicht(datenbank({
      ...b, beleg: b.beleg.filter((x) => x.id !== 'hausgeld' && x.id !== 'garage'),
    }).angemeldet, 2025);
    expect(r.ok && r.objekte[0].hinweise).toEqual([]);
  });
});

// ADR 0315: eine ohne Karte uebernommene Rechnung zaehlt, steht in keiner
// Warnung und wird mit der Freigabe der Abrechnung geprueft; die Freigabe
// sagt, ohne welche noch zu pruefenden Belege sie abrechnet.
describe('Eine ohne Karte uebernommene Rechnung (ADR 0315)', () => {
  const mitKlarer = () => {
    const b = bestand({ weitere: [
      beleg('klar', 'rechnung', {
        vom_nutzer_geprueft: false, automatisch_uebernommen_am: '2026-10-07T08:00:00Z',
        lieferant: 'Entsorgung Muster', rechnungsdatum: '2025-06-30', bezahlt_im_jahr: 2025, bruttobetrag_cent: 5_000,
      }),
      beleg('offen', 'rechnung', { vom_nutzer_geprueft: false, rechnungsdatum: '2025-12-20', bruttobetrag_cent: 50_000 }),
    ] });
    b.kostenposition.push(zeile('kl-1', 'klar', 'muellbeseitigung', 5_000));
    b.abrechnung = [{
      id: 'abr', status: 'entwurf', objekt_id: 'haus', zeitraum_von: JAHR.von, zeitraum_bis: JAHR.bis,
    }];
    b.abrechnung_position = [];
    return b;
  };

  it('zaehlt mit, steht in keiner Warnung und wird als ungeprueft uebernommen genannt', async () => {
    const ohne = await rechne(bestand());
    const befund = await rechne(mitKlarer());
    expect(ohne.ok && befund.ok).toBe(true);
    if (!ohne.ok || !befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(ohne.abrechnung.gesamtCent + 5_000);
    expect(befund.ungeprueft_uebernommen).toEqual(['klar']);
    expect(gewarnt(befund)).toEqual(['offen']);
  });

  it('ausserhalb des Zeitraums wird sie weder gerechnet noch genannt', async () => {
    const befund = await rechne(mitKlarer(), 2026);
    expect(befund.ungeprueft_uebernommen).toEqual([]);
  });

  it('die Liste der Entwuerfe kennzeichnet ihre Zeile und rechnet dieselbe Summe', async () => {
    const b = mitKlarer();
    const liste = await ladeEntwuerfe(datenbank(b).angemeldet);
    const befund = await rechne(b);
    expect(liste.ok && befund.ok).toBe(true);
    if (!liste.ok || !befund.ok) return;
    const e2025 = liste.entwuerfe.find((e) => e.jahr === 2025)!;
    const kl = e2025.positionen.find((p) => p.id === 'kl-1')!;
    expect(kl).toMatchObject({ geprueft: false, ungeprueft_uebernommen: true });
    expect(e2025.positionen.find((p) => p.id === 'hg-1')).toMatchObject({ geprueft: true, ungeprueft_uebernommen: false });
    expect(e2025.umlagefaehig_gesamt_cent).toBe(befund.abrechnung.gesamtCent - befund.abrechnung.nichtUmlagefaehigCent);
  });

  it('die Freigabe vermerkt sie als geprueft und nennt die Belege, ohne die abgerechnet ist', async () => {
    const d = datenbank(mitKlarer());
    const r = await gibFrei(d.angemeldet, 'abr', 'geprueft');
    expect(r).toMatchObject({ ok: true, status: 'geprueft', rechnungen_geprueft: ['klar'], ohne_belege: ['offen'] });
    expect(d.tabellen.beleg.find((b) => b.id === 'klar')).toMatchObject({ vom_nutzer_geprueft: true });
    // Der noch zu pruefende Beleg bleibt, wie er ist.
    expect(d.tabellen.beleg.find((b) => b.id === 'offen')).toMatchObject({ vom_nutzer_geprueft: false });
  });

  it('eine abgelehnte Freigabe vermerkt nichts', async () => {
    const b = mitKlarer();
    b.abrechnung[0].status = 'versendet';
    const d = datenbank(b);
    const r = await gibFrei(d.angemeldet, 'abr', 'geprueft');
    expect(r.ok).toBe(false);
    expect(d.tabellen.beleg.find((x) => x.id === 'klar')).toMatchObject({ vom_nutzer_geprueft: false });
  });

  // Freigegeben wird seit ADR 0246 am PDF je Mieter. Schon das erste
  // Dokument vermerkt sie (Lasse, 2026-10-10, Issue #793).
  it('die Freigabe am Dokument vermerkt sie als geprueft, den noch zu pruefenden Beleg nicht', async () => {
    const d = datenbank(mitKlarer());
    expect(await vermerkeRechnungenDerAbrechnung(d.angemeldet, 'abr')).toEqual(['klar']);
    expect(d.tabellen.beleg.find((x) => x.id === 'klar')).toMatchObject({ vom_nutzer_geprueft: true });
    expect(d.tabellen.beleg.find((x) => x.id === 'offen')).toMatchObject({ vom_nutzer_geprueft: false });
    // Beim naechsten Dokument steht nichts mehr an, und es wird nicht neu gerechnet.
    const vorher = d.geschrieben.length;
    expect(await vermerkeRechnungenDerAbrechnung(d.angemeldet, 'abr')).toEqual([]);
    expect(d.geschrieben.length).toBe(vorher);
  });

  it('eine Abrechnung eines anderen Jahres vermerkt sie nicht', async () => {
    const b = mitKlarer();
    Object.assign(b.abrechnung[0], { zeitraum_von: '2026-01-01', zeitraum_bis: '2026-12-31' });
    const d = datenbank(b);
    expect(await vermerkeRechnungenDerAbrechnung(d.angemeldet, 'abr')).toEqual([]);
    expect(d.tabellen.beleg.find((x) => x.id === 'klar')).toMatchObject({ vom_nutzer_geprueft: false });
  });

  // Die Freigabe am Dokument hat eben gerechnet und reicht die Liste weiter;
  // ein zweites Rechnen entfaellt (#1194).
  it('mit der Liste der eben gerechneten Rechnungen vermerkt sie genau diese, ohne zu rechnen', async () => {
    const d = datenbank(mitKlarer());
    expect(await vermerkeRechnungenDerAbrechnung(d.angemeldet, 'abr', [])).toEqual([]);
    expect(d.tabellen.beleg.find((x) => x.id === 'klar')).toMatchObject({ vom_nutzer_geprueft: false });
    expect(await vermerkeRechnungenDerAbrechnung(d.angemeldet, 'abr', ['klar'])).toEqual(['klar']);
    expect(d.tabellen.beleg.find((x) => x.id === 'klar')).toMatchObject({ vom_nutzer_geprueft: true });
  });

  it('eine unbekannte Abrechnung vermerkt nichts und wirft nicht', async () => {
    expect(await vermerkeRechnungenDerAbrechnung(datenbank(mitKlarer()).angemeldet, 'gibt-es-nicht')).toEqual([]);
  });

  // Lasse am 2026-10-07: "gleich mitzaehlen" (ADR 0315, Folgen).
  it('die Finanzen zaehlen sie sofort, einen nur gelesenen Beleg nicht', async () => {
    const kosten = (r: Awaited<ReturnType<typeof ladeFinanzuebersicht>>) =>
      (r.ok ? r.objekte[0].kosten_nach_art.reduce((n, k) => n + k.betragCent, 0) : NaN);
    const ohne = await ladeFinanzuebersicht(datenbank(bestand()).angemeldet, 2025);
    const mit = await ladeFinanzuebersicht(datenbank(mitKlarer()).angemeldet, 2025);
    expect(kosten(mit) - kosten(ohne)).toBe(5_000);
    // Dieselbe Zeile an einem Beleg ohne Vermerk zaehlt nicht: was nur
    // gelesen ist, ist ein Vorschlag.
    const b = mitKlarer();
    Object.assign(b.beleg.find((x) => x.id === 'klar')!, { automatisch_uebernommen_am: null });
    expect(kosten(await ladeFinanzuebersicht(datenbank(b).angemeldet, 2025))).toBe(kosten(ohne));
  });

  it('ohneBelege liest die Kennungen aus der Warnung, rein', async () => {
    expect(ohneBelege(await rechne(mitKlarer()))).toEqual(['offen']);
    expect(ohneBelege(await rechne(bestand()))).toEqual([]);
  });
});

// --- ADR 0355, Issue #1034 -----------------------------------------------------
//
// Der Testlauf vom 2026-10-12, ohne Namen und Kennungen: ein Objekt mit
// Wirtschaftsjahr ab 01.08., nach dem Abflussprinzip. Der Bescheid der Stadt
// vom 08.01.2025 ueber 1.850,67 Euro (Grundsteuer 975,81, Niederschlagswasser
// 162,06, Abfall 712,80, je Leistung 2025) und die Jahresrechnung Strom vom
// 31.07.2026 ueber 683,08 Euro (Leistung 31.07.2025 bis 30.07.2026). Die
// Abrechnung ist die vom 01.08.2025 bis 31.07.2026.

const AJ_2025 = { von: '2025-08-01', bis: '2026-07-31' };

function abAugust(stadt: Zeile = {}, strom: Zeile = {}, weitere: Zeile[] = []): Record<string, Zeile[]> {
  const b = bestand();
  Object.assign(b.objekt[0], { wirtschaftsjahr_beginn_monat: 8 });
  b.beleg = [
    beleg('stadt', 'gebuehrenbescheid', { lieferant: 'Stadt', rechnungsdatum: '2025-01-08', bruttobetrag_cent: 185_067, ...stadt }),
    beleg('strom', 'rechnung', { lieferant: 'Versorger', rechnungsdatum: '2026-07-31', bruttobetrag_cent: 68_308, ...strom }),
    ...weitere,
  ];
  const leistung2025 = { leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' };
  b.kostenposition = [
    { ...zeile('st-1', 'stadt', 'grundsteuer', 97_581), ...leistung2025 },
    { ...zeile('st-2', 'stadt', 'niederschlagswasser', 16_206), ...leistung2025 },
    { ...zeile('st-3', 'stadt', 'muellbeseitigung', 71_280), ...leistung2025 },
    { ...zeile('sv', 'strom', 'allgemeinstrom', 68_308), leistungszeitraum_von: '2025-07-31', leistungszeitraum_bis: '2026-07-30' },
  ];
  b.kostenposition_einheit = [];
  return b;
}

const anderesJahr = (r: { hinweise_abrechnung?: Abrechnungshinweis[] }) => (r.hinweise_abrechnung ?? [])
  .flatMap((h) => (h.art === 'rechnung_in_anderem_jahr' ? [h] : []));

describe('D3: der Bescheid ohne Zahlungsangabe (ADR 0355, Punkte 5 und 6)', () => {
  it('fehlt in der Abrechnung, und der Hinweis nennt, wohin er faellt', async () => {
    const befund = await rechne(abAugust());
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(68_308);
    expect(anderesJahr(befund)).toEqual([{
      art: 'rechnung_in_anderem_jahr',
      meldung: 'Die Rechnung von Stadt vom 08.01.2025 über 1.850,67 € zählt nach ihrem Rechnungsdatum im '
        + 'Abrechnungszeitraum 01.08.2024–31.07.2025, ihre Leistung reicht in diesen. Tragen Sie den Monat der Zahlung ein.',
      beleg_id: 'stadt', lieferant: 'Stadt', rechnungsdatum: '2025-01-08', betrag_cent: 185_067,
      faellt_in: { von: '2024-08-01', bis: '2025-07-31' },
    }]);
  });

  it('die Vollstaendigkeitspruefung meldet Grundsteuer, Niederschlagswasser und Abfall', async () => {
    // Bis zum 2026-10-14: „Alle erwarteten Kostenarten sind belegt“, weil die
    // Zeilen des Bescheids beide Fenster beruehrten.
    const p = await ladePruefung(datenbank(abAugust()).angemeldet, 'haus', 2025);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.vollstaendigkeit.quelle).toBe('vorjahr');
    expect(p.vollstaendigkeit.fehlend).toEqual(['grundsteuer', 'niederschlagswasser', 'muellbeseitigung']);
    expect(anderesJahr(p).map((h) => h.beleg_id)).toEqual(['stadt']);
  });

  it('mit „August 2025“ zaehlt er, ohne Hinweis, und die Kostenarten sind belegt', async () => {
    const b = abAugust({ bezahlt_im_monat: '2025-08-01' });
    const befund = await rechne(b);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(185_067 + 68_308);
    expect(anderesJahr(befund)).toEqual([]);
    const p = await ladePruefung(datenbank(b).angemeldet, 'haus', 2025);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    for (const code of ['grundsteuer', 'niederschlagswasser', 'muellbeseitigung', 'allgemeinstrom']) {
      expect(p.vollstaendigkeit.fehlend).not.toContain(code);
    }
  });

  it('mit Zahlungsdatum ebenso, und im Jahr davor ohne Hinweis', async () => {
    const b = abAugust({ zahlungsdatum: '2025-08-15' });
    expect(anderesJahr(await rechne(b))).toEqual([]);
    // Auch nicht auf den Strom: seine Leistung beginnt am 31.07.2025, dem
    // letzten Tag jenes Zeitraums. Ein Tag ist unter 30 (ADR 0355, Folgen
    // vom 2026-10-14).
    expect(anderesJahr(await rechne(b, 2024))).toEqual([]);
  });

  it('beim Leistungsprinzip kein Hinweis, und der Bescheid zaehlt nach Tagen', async () => {
    const b = abAugust();
    b.objekt[0].abrechnungsprinzip = 'leistung';
    const befund = await rechne(b);
    expect(anderesJahr(befund)).toEqual([]);
    const p = await ladePruefung(datenbank(b).angemeldet, 'haus', 2025);
    expect(p.ok && p.vollstaendigkeit.fehlend).not.toContain('grundsteuer');
  });

  it('nicht bei einer Hausgeldabrechnung, und nicht an einer Folgeseite', async () => {
    const hausgeld = abAugust({ geltende_art: 'hausgeldabrechnung' });
    expect(anderesJahr(await rechne(hausgeld))).toEqual([]);
    const folge = abAugust({ teil_von: 'strom' });
    expect(anderesJahr(await rechne(folge))).toEqual([]);
  });
});

describe('Der Strom: der 45-Tage-Hinweis und der Monat (ADR 0355, Punkt 4)', () => {
  const strom = (r: { hinweise_abrechnung?: Abrechnungshinweis[] }) => zahlung(r).filter((h) => h.beleg_id === 'strom');

  it('ohne Angabe: Hinweis', async () => {
    expect(strom(await rechne(abAugust())).map((h) => h.ab)).toEqual(['2026-06-17']);
  });

  it('mit „Juli 2026“ kein Hinweis mehr', async () => {
    expect(strom(await rechne(abAugust({}, { bezahlt_im_monat: '2026-07-01' })))).toEqual([]);
  });

  it('mit „bezahlt im Jahr 2025“ bleibt er', async () => {
    expect(strom(await rechne(abAugust({}, { bezahlt_im_jahr: 2025 })))).toHaveLength(1);
  });
});

describe('Die Belegliste: Jahr und Frage mit dem Objekt oder dem vorbelegten (ADR 0355, Punkte 1 und 8)', () => {
  const schornstein = (teile: Zeile = {}) => beleg('schorn', 'rechnung', {
    objekt_id: null, objekt_vorbelegt_id: 'haus', vom_nutzer_geprueft: false,
    lieferant: 'Schornsteinfeger', rechnungsdatum: '2026-04-16', bruttobetrag_cent: 14_025, ...teile,
  });
  const liste = async (b: Record<string, Zeile[]>) => {
    const r = await listeBelege(datenbank(b).angemeldet);
    if (!r.ok) throw new Error(r.meldung);
    return r.belege;
  };

  it('der Schornsteinfeger ohne Objekt, fuer dieses vorbelegt: 2025, 01.08.2025 bis 31.07.2026', async () => {
    const b = (await liste(abAugust({}, {}, [schornstein()]))).find((x) => x.id === 'schorn')!;
    expect(b.abflussjahr).toBe(2025);
    expect(b.zahlungsfrage).toMatchObject({
      gestellt: true, monat: null, grenzmonat: false, eingeordnet_nach: 'rechnungsdatum',
      zeitraum: AJ_2025, objekt_id: 'haus',
    });
    // Die Monate zur Wahl tragen ihren Zeitraum: April 2026 faellt in 2025/26.
    expect(b.zahlungsfrage?.monate.find((m) => m.monat === '2026-04')).toEqual({ monat: '2026-04', ...AJ_2025, grenzmonat: false });
    expect(b.zahlungsfrage?.monate.find((m) => m.monat === '2026-08')).toMatchObject({ von: '2026-08-01', bis: '2027-07-31' });
  });

  it('ohne Objekt und ohne Vorbelegung: kein Zeitraum, nur der Monat', async () => {
    const b = (await liste(abAugust({}, {}, [schornstein({ objekt_vorbelegt_id: null, bezahlt_im_monat: '2026-04-01' })])))
      .find((x) => x.id === 'schorn')!;
    expect(b.bezahlt_im_monat).toBe('2026-04');
    expect(b.zahlungsfrage).toMatchObject({ gestellt: true, monat: '2026-04', zeitraum: null, objekt_id: null });
    expect(b.zahlungsfrage?.monate.every((m) => m.von === null && m.bis === null)).toBe(true);
  });

  it('beim Leistungsprinzip wird nicht gefragt, bei offenem Prinzip schon', async () => {
    const leistung = abAugust({}, {}, [schornstein()]);
    leistung.objekt[0].abrechnungsprinzip = 'leistung';
    expect((await liste(leistung)).find((x) => x.id === 'schorn')!.zahlungsfrage)
      .toMatchObject({ gestellt: false, monate: [], zeitraum: AJ_2025 });
    const offen = abAugust({}, {}, [schornstein()]);
    offen.objekt[0].abrechnungsprinzip = null as unknown as string;
    expect((await liste(offen)).find((x) => x.id === 'schorn')!.zahlungsfrage?.gestellt).toBe(true);
  });

  it('bei 0,00 Euro wird nicht gefragt (ADR 0260)', async () => {
    const b = (await liste(abAugust({}, {}, [schornstein({ bruttobetrag_cent: 0 })]))).find((x) => x.id === 'schorn')!;
    expect(b.zahlungsfrage?.gestellt).toBe(false);
  });

  it('der bestaetigte Bescheid mit Objekt: wohin er ohne Angabe faellt', async () => {
    const b = (await liste(abAugust())).find((x) => x.id === 'stadt')!;
    expect(b.zahlungsfrage).toMatchObject({
      gestellt: true, eingeordnet_nach: 'rechnungsdatum', zeitraum: { von: '2024-08-01', bis: '2025-07-31' },
    });
  });
});

describe('Der Monat am Haken und beim Bestaetigen (ADR 0355, Punkt 7)', () => {
  it('wird am Ersten gespeichert, und die Antwort schreibt den Zeitraum aus', async () => {
    const d = datenbank(abAugust());
    const r = await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_monat: '2025-08' });
    expect(r).toMatchObject({
      ok: true, bezahlt_im_monat: '2025-08', bezahlt_im_jahr: null, zahlungsdatum: null,
      abflussjahr: 2025, zeitraum: AJ_2025, grenzmonat: false,
    });
    expect(d.geschrieben).toEqual([{
      tabelle: 'beleg', art: 'update', werte: { zahlungsdatum: null, bezahlt_im_jahr: null, bezahlt_im_monat: '2025-08-01' },
    }]);
    expect(d.tabellen.beleg.find((b) => b.id === 'stadt')).toMatchObject({ vom_nutzer_geprueft: true });
    const befund = await ladeUndRechne(d.angemeldet, 'haus', 2025);
    expect(befund.ok && befund.abrechnung.gesamtCent).toBe(185_067 + 68_308);
  });

  it('ein neuer Monat leert das gespeicherte Jahr, null leert den Monat', async () => {
    const d = datenbank(abAugust({ bezahlt_im_jahr: 2024, bezahlt_im_monat: null }));
    expect(await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_monat: '2025-08' }))
      .toMatchObject({ ok: true, bezahlt_im_jahr: null, abflussjahr: 2025 });
    expect(await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_monat: null }))
      .toMatchObject({ ok: true, bezahlt_im_monat: null, abflussjahr: 2024, zeitraum: { von: '2024-08-01', bis: '2025-07-31' } });
    expect(d.tabellen.beleg.find((b) => b.id === 'stadt')).toMatchObject({ bezahlt_im_monat: null });
  });

  it('ein Datum ausserhalb des Monats wird abgewiesen, und nichts wird geschrieben', async () => {
    const d = datenbank(abAugust({ bezahlt_im_monat: '2025-08-01' }));
    const r = await setzeBelegzahlung(d.angemeldet, 'stadt', { zahlungsdatum: '2025-09-02' });
    expect(r).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect(d.geschrieben).toEqual([]);
  });

  it('ohne Objekt nach dem vorbelegten, ohne beides ohne Zeitraum', async () => {
    const vorbelegt = beleg('schorn', 'rechnung', {
      objekt_id: null, objekt_vorbelegt_id: 'haus', vom_nutzer_geprueft: false, rechnungsdatum: '2026-04-16',
    });
    const d = datenbank(abAugust({}, {}, [vorbelegt, { ...vorbelegt, id: 'frei', objekt_vorbelegt_id: null }]));
    expect(await setzeBelegzahlung(d.angemeldet, 'schorn', { bezahlt_im_monat: '2026-04' }))
      .toMatchObject({ ok: true, abflussjahr: 2025, zeitraum: AJ_2025 });
    expect(await setzeBelegzahlung(d.angemeldet, 'frei', { bezahlt_im_monat: '2026-04' }))
      .toMatchObject({ ok: true, abflussjahr: 2026, zeitraum: null, grenzmonat: false });
  });

  it('der Grenzmonat: bei Beginn am 15.08. reicht „August 2025“ nicht', async () => {
    const b = abAugust();
    Object.assign(b.objekt[0], { wirtschaftsjahr_beginn_tag: 15 });
    const d = datenbank(b);
    const r = await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_monat: '2025-08' });
    // Gespeichert wird er, gezaehlt nicht: es gilt weiter das Rechnungsdatum.
    expect(r).toMatchObject({ ok: true, bezahlt_im_monat: '2025-08', grenzmonat: true, abflussjahr: 2024 });
    // Der Hinweis aus Punkt 5 kommt nicht: ein Monat ist eingetragen, nach dem
    // Tag fragt die Seite (Durchsicht, Befund 1). Ohne den Monat kaeme er.
    expect(anderesJahr(await ladeUndRechne(d.angemeldet, 'haus', 2025))).toEqual([]);
    const frisch = abAugust();
    Object.assign(frisch.objekt[0], { wirtschaftsjahr_beginn_tag: 15 });
    const ohne = datenbank(frisch);
    expect(anderesJahr(await ladeUndRechne(ohne.angemeldet, 'haus', 2025)).map((h) => h.faellt_in))
      .toEqual([{ von: '2024-08-15', bis: '2025-08-14' }]);
    const liste = await listeBelege(d.angemeldet);
    expect(liste.ok && liste.belege.find((x) => x.id === 'stadt')!.zahlungsfrage)
      .toMatchObject({ monat: '2025-08', grenzmonat: true });
  });

  it('das Bestaetigen nimmt den Monat an und behaelt ihn ohne Feld', async () => {
    const eingang = {
      lieferant: 'Stadt', rechnungsdatum: '2025-01-08', bruttobetrag_cent: 11_851,
      positionen: [{
        kostenart_code: 'grundsteuer', betrag_cent: 11_851,
        leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten' as const,
      }],
    };
    const offen = () => datenbank(abAugust({}, {}, [beleg('neu', 'gebuehrenbescheid', { vom_nutzer_geprueft: false, datei_pfad: null })]));
    const d = offen();
    expect((await bestaetigeBeleg(d.angemeldet, 'neu', { ...eingang, bezahlt_im_monat: '2025-08' })).ok).toBe(true);
    expect(d.tabellen.beleg.find((b) => b.id === 'neu')).toMatchObject({ vom_nutzer_geprueft: true, bezahlt_im_monat: '2025-08-01' });

    const ohne = offen();
    Object.assign(ohne.tabellen.beleg.find((b) => b.id === 'neu')!, { bezahlt_im_monat: '2025-08-01' });
    expect((await bestaetigeBeleg(ohne.angemeldet, 'neu', eingang)).ok).toBe(true);
    expect(ohne.tabellen.beleg.find((b) => b.id === 'neu')).toMatchObject({ bezahlt_im_monat: '2025-08-01' });

    const falsch = await bestaetigeBeleg(offen().angemeldet, 'neu', { ...eingang, bezahlt_im_monat: '2025-08', zahlungsdatum: '2025-09-01' });
    expect(falsch).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    if (falsch.ok || !('maengel_mit_kennung' in falsch)) return;
    expect(falsch.maengel_mit_kennung?.map((m) => m.feld)).toContain('zahlungsdatum');
  });
});

describe('Entwuerfe und Finanzen folgen dem Monat (ADR 0355, Punkt 2)', () => {
  it('die Liste der Entwuerfe stellt den Bescheid mit „August 2025“ in 2025/26', async () => {
    const ohne = await ladeEntwuerfe(datenbank(abAugust()).angemeldet);
    const mit = await ladeEntwuerfe(datenbank(abAugust({ bezahlt_im_monat: '2025-08-01' })).angemeldet);
    expect(ohne.ok && mit.ok).toBe(true);
    if (!ohne.ok || !mit.ok) return;
    const belegeIn = (l: typeof mit, jahr: number) => [...new Set(
      (l.ok ? l.entwuerfe.find((e) => e.jahr === jahr)?.positionen ?? [] : []).map((p) => p.beleg_id),
    )].sort();
    expect(belegeIn(ohne, 2024)).toEqual(['stadt']);
    expect(belegeIn(mit, 2025)).toEqual(['stadt', 'strom']);
  });

  it('die Finanzen zaehlen ihn mit „August 2025“ in 2025', async () => {
    const leer = { anschaffung: [], darlehen: [], zahlung: [], mietsache: [], kaltmiete_zeitraum: [] };
    const kosten = (r: Awaited<ReturnType<typeof ladeFinanzuebersicht>>) =>
      (r.ok ? r.objekte[0].kosten_nach_art.reduce((n, k) => n + k.betragCent, 0) : NaN);
    const ohne = await ladeFinanzuebersicht(datenbank({ ...abAugust(), ...leer }).angemeldet, 2025);
    const mit = await ladeFinanzuebersicht(datenbank({ ...abAugust({ bezahlt_im_monat: '2025-08-01' }), ...leer }).angemeldet, 2025);
    expect(kosten(mit) - kosten(ohne)).toBe(185_067);
  });
});

describe('Nachbesserungen nach der Durchsicht (ADR 0355, Punkt 7)', () => {
  it('Befund 2: eine ohne Karte uebernommene Rechnung nennt ihre freigegebene Fassung', async () => {
    const uebernommen = () => {
      const b = bestand();
      Object.assign(b.beleg.find((x) => x.id === 'grundsteuer')!, {
        vom_nutzer_geprueft: false, automatisch_uebernommen_am: '2026-10-07T08:00:00Z',
      });
      return b;
    };
    const befund = await ladeUndRechne(datenbank(uebernommen()).angemeldet, 'haus', 2025);
    if (!befund.ok) throw new Error('Die Abrechnung 2025 des Testfalls rechnet nicht.');
    const b = uebernommen();
    b.abrechnung = [{ id: 'a-2025', objekt_id: 'haus', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', status: 'entwurf' }];
    b.abrechnung_position = [{
      abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv',
      detail_snapshot: JSON.parse(JSON.stringify(befund.abrechnung.jeMietverhaeltnis[0])),
    }];
    b.ausgangsfassung = [{
      id: 'f-1', abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv', fassung: 1, zustand: 'geprueft',
      art: 'betriebskostenabrechnung',
    }];
    const r = await setzeBelegzahlung(datenbank(b).angemeldet, 'grundsteuer', { bezahlt_im_monat: '2026-02' });
    expect(r).toMatchObject({ ok: true, abflussjahr: 2026 });
    if (!r.ok) return;
    expect(r.freigegebene_fassungen?.map((f) => [f.fassung_id, f.beleg])).toEqual([['f-1', 'enthalten']]);
  });

  it('Befund 3: ein gespeicherter Entwurf zieht die Zahlungsfelder mit, im selben Schreibweg', async () => {
    const entwurf = {
      objekt_id: null, lieferant: 'Stadt', rechnungsnummer: null, rechnungsdatum: '2025-01-08',
      zahlungsdatum: null, bezahlt_im_jahr: 2024, bezahlt_im_monat: null, bruttobetrag_cent: 185_067,
      nettobetrag_cent: null, notiz: null, positionen: [],
    };
    const d = datenbank(abAugust({ entwurf, entwurf_geaendert_am: '2026-10-13T10:00:00Z' }));
    expect((await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_monat: '2025-08' })).ok).toBe(true);
    expect(d.geschrieben).toHaveLength(1);
    const zeile = d.tabellen.beleg.find((b) => b.id === 'stadt')!;
    expect(zeile.entwurf).toEqual({ ...entwurf, bezahlt_im_monat: '2025-08', bezahlt_im_jahr: null });
    expect(zeile.entwurf_geaendert_am).toBe('2026-10-13T10:00:00Z');
    // Ebenso Datum und Jahr.
    expect((await setzeBelegzahlung(d.angemeldet, 'stadt', { zahlungsdatum: '2025-08-20' })).ok).toBe(true);
    expect(zeile.entwurf).toMatchObject({ zahlungsdatum: '2025-08-20', bezahlt_im_monat: '2025-08', bezahlt_im_jahr: null });
    // Ein widersprechendes Jahr ersetzt den Monat, auch im Entwurf.
    expect((await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_jahr: 2024, zahlungsdatum: null })).ok).toBe(true);
    expect(zeile.entwurf).toMatchObject({ zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: 2024 });
    // Ohne Entwurf wird keiner angelegt.
    const ohne = datenbank(abAugust());
    await setzeBelegzahlung(ohne.angemeldet, 'stadt', { bezahlt_im_monat: '2025-08' });
    expect(Object.keys(ohne.geschrieben[0].werte as object).sort()).toEqual(['bezahlt_im_jahr', 'bezahlt_im_monat', 'zahlungsdatum']);
  });

  it('Befund 4: ein widersprechendes Jahr ohne Monatsfeld ersetzt den Monat, der alte Haken „aus“ leert beides', async () => {
    const d = datenbank(abAugust({ bezahlt_im_monat: '2025-08-01' }));
    expect(await setzeBelegzahlung(d.angemeldet, 'stadt', { bezahlt_im_jahr: 2024 }))
      .toMatchObject({ ok: true, bezahlt_im_monat: null, bezahlt_im_jahr: 2024, abflussjahr: 2024 });
    expect(d.geschrieben.at(-1)?.werte).toEqual({ zahlungsdatum: null, bezahlt_im_jahr: 2024, bezahlt_im_monat: null });
    const aus = datenbank(abAugust({ bezahlt_im_monat: '2025-08-01', bezahlt_im_jahr: null }));
    expect(await setzeBelegzahlung(aus.angemeldet, 'stadt', { bezahlt_im_jahr: null, zahlungsdatum: null }))
      .toMatchObject({ ok: true, bezahlt_im_monat: null, bezahlt_im_jahr: null, abflussjahr: 2024 });
    expect(aus.tabellen.beleg.find((b) => b.id === 'stadt')).toMatchObject({ bezahlt_im_monat: null });
  });
});

/*
 * Nico an #1081: die Rechnungsmaske schickt beim Speichern und Bestaetigen
 * immer `bezahlt_im_jahr`, nie einen Monat -- das Jahr, das sie zeigt
 * (`bezahlt_im_jahr ?? abflussjahr`). Ein anderswo gesetzter Monat darf dabei
 * nicht still verschwinden.
 */
describe('Die alte Maske schickt das Jahr ohne Monat (Nico an #1081)', () => {
  const eingang = (teile: Zeile = {}) => ({
    lieferant: 'Stadt', rechnungsdatum: '2025-01-08', bruttobetrag_cent: 11_851,
    positionen: [{
      kostenart_code: 'grundsteuer', betrag_cent: 11_851,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten' as const,
    }],
    ...teile,
  });
  const mitMonat = (teile: Zeile = {}) => datenbank(abAugust({}, {}, [beleg('neu', 'gebuehrenbescheid', {
    vom_nutzer_geprueft: false, datei_pfad: null, bezahlt_im_monat: '2025-08-01', ...teile,
  })]));
  const zeile = (d: ReturnType<typeof datenbank>) => d.tabellen.beleg.find((b) => b.id === 'neu')!;

  it('Zahlungsweg: das passende Jahr laesst den Monat stehen und wird nicht dazu gespeichert', async () => {
    const d = mitMonat();
    expect(await setzeBelegzahlung(d.angemeldet, 'neu', { bezahlt_im_jahr: 2025 }))
      .toMatchObject({ ok: true, bezahlt_im_monat: '2025-08', bezahlt_im_jahr: null, abflussjahr: 2025, zeitraum: AJ_2025 });
    expect(zeile(d)).toMatchObject({ bezahlt_im_monat: '2025-08-01', bezahlt_im_jahr: null });
  });

  it('Bestaetigen: das passende Jahr laesst den Monat stehen, ein widersprechendes ersetzt ihn', async () => {
    const d = mitMonat();
    expect((await bestaetigeBeleg(d.angemeldet, 'neu', eingang({ bezahlt_im_jahr: 2025 }))).ok).toBe(true);
    expect(zeile(d)).toMatchObject({ vom_nutzer_geprueft: true, bezahlt_im_monat: '2025-08-01', bezahlt_im_jahr: null });

    const w = mitMonat();
    expect((await bestaetigeBeleg(w.angemeldet, 'neu', eingang({ bezahlt_im_jahr: 2024 }))).ok).toBe(true);
    expect(zeile(w)).toMatchObject({ bezahlt_im_monat: null, bezahlt_im_jahr: 2024 });

    const aus = mitMonat();
    expect((await bestaetigeBeleg(aus.angemeldet, 'neu', eingang({ bezahlt_im_jahr: null, zahlungsdatum: null }))).ok).toBe(true);
    expect(zeile(aus)).toMatchObject({ bezahlt_im_monat: null, bezahlt_im_jahr: null });
  });

  it('Entwurf: ein Entwurf der Maske traegt nur das Jahr, und das Bestaetigen daraus behaelt den Monat', async () => {
    const geformt = formeEntwurf({ ...eingang({ bezahlt_im_jahr: 2025 }), objekt_id: null, rechnungsnummer: null, zahlungsdatum: null, notiz: null });
    expect(geformt.ok).toBe(true);
    if (!geformt.ok) return;
    expect('bezahlt_im_monat' in geformt.entwurf).toBe(false);
    const d = mitMonat();
    const { positionen, ...kopf } = geformt.entwurf;
    const r = await bestaetigeBeleg(d.angemeldet, 'neu', {
      ...kopf, lieferant: kopf.lieferant ?? undefined, bruttobetrag_cent: kopf.bruttobetrag_cent ?? 0, objekt_id: undefined,
      positionen: positionen.map((p) => ({
        kostenart_code: p.kostenart_code!, betrag_cent: p.betrag_cent!, leistungszeitraum_von: p.leistungszeitraum_von!,
        leistungszeitraum_bis: p.leistungszeitraum_bis!, umlageschluessel: p.umlageschluessel,
      })),
    });
    expect(r.ok).toBe(true);
    expect(zeile(d)).toMatchObject({ bezahlt_im_monat: '2025-08-01', bezahlt_im_jahr: null });
  });

  it('Grenzmonat: jedes der beiden Jahre passt', async () => {
    for (const jahr of [2024, 2025]) {
      const d = mitMonat();
      Object.assign(d.tabellen.objekt[0], { wirtschaftsjahr_beginn_tag: 15 });
      expect(await setzeBelegzahlung(d.angemeldet, 'neu', { bezahlt_im_jahr: jahr }))
        .toMatchObject({ ok: true, bezahlt_im_monat: '2025-08', bezahlt_im_jahr: null, grenzmonat: true });
    }
  });

  it('ohne Objekt nach dem Kalenderjahr', async () => {
    const d = mitMonat({ objekt_id: null });
    expect(await setzeBelegzahlung(d.angemeldet, 'neu', { bezahlt_im_jahr: 2025 }))
      .toMatchObject({ ok: true, bezahlt_im_monat: '2025-08', bezahlt_im_jahr: null, zeitraum: null });
    const w = mitMonat({ objekt_id: null });
    expect(await setzeBelegzahlung(w.angemeldet, 'neu', { bezahlt_im_jahr: 2024 }))
      .toMatchObject({ ok: true, bezahlt_im_monat: null, bezahlt_im_jahr: 2024 });
  });
});

/**
 * Zwei Aufrufe halten gleichzeitig fest (#1194). Am 2026-10-15 stiess der
 * zweite an die Regel "ein Stand je Zeitraum und Zustand", und der Vermieter
 * las "Diesen Eintrag gibt es schon.". Der Nachbau kennt die Regel nicht; er
 * legt beim Einfuegen den Stand des anderen Aufrufs an und meldet dann den
 * Zusammenstoss, wie Postgres es taete.
 */
describe('Gleichzeitiges Festhalten (#1194)', () => {
  const ZUSAMMENSTOSS = 'duplicate key value violates unique constraint '
    + '"abrechnung_objekt_id_zeitraum_von_zeitraum_bis_status_key"';

  function mitZusammenstoss(d: ReturnType<typeof datenbank>, mal: number, gleich: boolean) {
    const client = d.angemeldet.client as unknown as { from: (t: string) => Record<string, unknown> };
    const from = client.from.bind(client);
    let uebrig = mal;
    let nummer = 0;
    client.from = (tabelle: string) => {
      const kette = from(tabelle);
      if (tabelle !== 'abrechnung') return kette;
      const einfuegen = kette.insert as (w: unknown) => unknown;
      kette.insert = (werte: unknown) => {
        if (uebrig === 0) return einfuegen(werte);
        uebrig -= 1;
        const w = werte as Zeile;
        (d.tabellen.abrechnung ??= []).push({
          ...w, id: `gleichzeitig-${++nummer}`, ergebnis_snapshot: gleich ? w.ergebnis_snapshot : { anders: true },
        });
        const gescheitert: Record<string, unknown> = {};
        Object.assign(gescheitert, {
          select: () => gescheitert,
          single: async () => ({ data: null, error: { code: '23505', message: ZUSAMMENSTOSS } }),
        });
        return gescheitert;
      };
      return kette;
    };
  }

  const entwuerfe = (d: ReturnType<typeof datenbank>) => (d.tabellen.abrechnung ?? [])
    .filter((a) => a.status === 'entwurf' && a.zeitraum_von === JAHR.von);

  it('erkennt den Zusammenstoss an der Regel und nicht an jeder Eindeutigkeit', () => {
    expect(gleichzeitigAngelegt({ message: ZUSAMMENSTOSS })).toBe(true);
    expect(gleichzeitigAngelegt({ message: 'duplicate key value violates unique constraint "beleg_pkey"' })).toBe(false);
    expect(gleichzeitigAngelegt(null)).toBe(false);
  });

  it('nimmt den Entwurf des anderen Aufrufs, wenn er dasselbe Ergebnis traegt', async () => {
    const d = datenbank(bestand());
    mitZusammenstoss(d, 1, true);
    const r = await halteFest(d.angemeldet, 'haus', 2025);
    expect(r).toMatchObject({ ok: true, abrechnung_id: 'gleichzeitig-1', status: 'entwurf', beibehalten: true });
    expect(entwuerfe(d)).toHaveLength(1);
  });

  it('ersetzt ihn wie einen alten, wenn er ein anderes Ergebnis traegt', async () => {
    const d = datenbank(bestand());
    mitZusammenstoss(d, 1, false);
    const r = await halteFest(d.angemeldet, 'haus', 2025);
    expect(r).toMatchObject({ ok: true, status: 'entwurf', beibehalten: false });
    expect(entwuerfe(d).map((a) => a.id)).toEqual([r.ok ? r.abrechnung_id : '']);
    expect(d.tabellen.abrechnung_position?.length).toBe(1);
  });

  it('sagt nach zwei Zusammenstoessen, dass ein neuer Versuch hilft, statt "gibt es schon"', async () => {
    const d = datenbank(bestand());
    mitZusammenstoss(d, 2, false);
    const r = await halteFest(d.angemeldet, 'haus', 2025);
    expect(r).toMatchObject({ ok: false, code: 'serverfehler', kennung: 'abrechnung_gleichzeitig', voruebergehend: true });
    expect(r.ok ? '' : r.meldung).not.toContain('gibt es schon');
  });

  it('haelt an, wenn der andere Aufruf inzwischen freigegeben hat', async () => {
    const d = datenbank(bestand());
    mitZusammenstoss(d, 1, true);
    const client = d.angemeldet.client as unknown as { from: (t: string) => Record<string, unknown> };
    const from = client.from.bind(client);
    client.from = (t: string) => {
      const kette = from(t);
      // Nach dem Zusammenstoss liest der Server neu; dann ist der Stand des anderen schon freigegeben.
      for (const a of d.tabellen.abrechnung ?? []) if (String(a.id).startsWith('gleichzeitig')) a.status = 'geprueft';
      return kette;
    };
    const r = await halteFest(d.angemeldet, 'haus', 2025);
    expect(r).toMatchObject({ ok: false, kennung: 'freigegeben_unveraenderlich' });
  });
});
