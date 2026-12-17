// Der Weg durch den Server: Heizkosten zaehlen einmal (ADR 0259), und ein
// Bescheid ueber 0,00 Euro haelt nichts an (ADR 0260).
//
// Die Regeln selbst sind rein und stehen in tests/heizkostenvorrang.test.ts
// und tests/belegroute.test.ts. Hier wird gemessen, ob sie **angeschlossen**
// sind: `ladeUndRechne` und `ladePruefung` laufen gegen einen Nachbau der
// Datenbank, der die Filter der Abfragen selbst anwendet, und das Ergebnis
// kommt aus dem echten Rechenkern. Gruene Tests einer reinen Funktion
// beweisen keinen Anschluss.
//
// Der Bestand ist der des Testfalls "Abrechnung 2025" vom 2026-10-02, ohne
// Namen und ohne Anschrift: eine Wohnung, ein Mietverhaeltnis, die
// umlagefaehigen Zeilen beider Hausgeldabrechnungen, der Messdienst, die
// Grundsteuer, das Wasser, und daneben das Sammelkonto Heizkosten des
// Hausgelds. Die Wasserrechnung bleibt draussen: ob sie in 2025 faellt, ist
// offen (Testfall), und der Pruefwert ohne sie ist 1.519,75 Euro.

import { describe, expect, it } from 'vitest';
import { ladeUndRechne, verteileVorwegabzug } from '@/lib/server/abrechnung';
import type { Kostenzeile } from '@/lib/abrechnung/abrechnung';
import { ladeEntwuerfe, ladePruefung } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';
import { katalogangebot, katalogVorschlag } from '@/lib/schluesselvorlage';
import { hatRueckfrage } from '@/lib/klaerung';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Liest nur. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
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
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

function beleg(id: string, art: string, teile: Zeile = {}): Zeile {
  return {
    id, objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: art,
    bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: null, rechnungsdatum: '2025-06-30',
    zahlungsdatum: null, bruttobetrag_cent: 1, automatisch_uebernommen_am: null, erstellt_am: id, ...teile,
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
].map((code) => ({ id: code, code, bezeichnung: code, benutzer_id: null }));

function bestand(teile: {
  messdienst?: boolean; nullbescheid?: Zeile | null; abfluss?: boolean; messdienstBezahlt?: string;
} = {}): Record<string, Zeile[]> {
  const messdienst = teile.messdienst ?? true;
  const bezahlt = { zahlungsdatum: '2025-06-30' };
  const belege = [
    beleg('hausgeld', 'hausgeldabrechnung', bezahlt),
    beleg('garage', 'hausgeldabrechnung', bezahlt),
    beleg('grundsteuer', 'gebuehrenbescheid', bezahlt),
    ...(messdienst ? [beleg('messdienst', 'messdienstabrechnung', { zahlungsdatum: teile.messdienstBezahlt ?? '2025-06-30' })] : []),
    ...(teile.nullbescheid ? [teile.nullbescheid] : []),
  ];
  const positionen = [
    // Das Sammelkonto Heizkosten der Hausgeldabrechnung.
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
    ...(messdienst ? [
      zeile('md-heiz', 'messdienst', 'heizung', 40_368, 'externe_abrechnung'),
      zeile('md-ww', 'messdienst', 'warmwasser', 34_982, 'externe_abrechnung'),
    ] : []),
  ];
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: teile.abfluss ? 'abfluss' : 'leistung' }],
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
    kostenposition_einheit: messdienst ? [
      { id: 'je-1', kostenposition_id: 'md-heiz', einheit_id: 'og', betrag_cent: 40_368 },
      { id: 'je-2', kostenposition_id: 'md-ww', einheit_id: 'og', betrag_cent: 34_982 },
    ] : [],
    kostenart: KOSTENARTEN,
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

describe('Liegt eine Messdienstabrechnung vor, zaehlt das Sammelkonto Heizkosten nicht', () => {
  it('rechnet 1.519,75 Euro und nicht 2.273,25 Euro', async () => {
    const befund = await ladeUndRechne(datenbank(bestand()), 'haus', 2025);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    // Doppelt gezaehlt waeren es 227.325 Cent: das Sammelkonto mit 753,50
    // Euro und der Messdienst mit denselben 753,50 Euro.
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
  });

  it('nennt die ausgelassene Zeile mit Grund und mit dem Messdienst', async () => {
    const befund = await ladeUndRechne(datenbank(bestand()), 'haus', 2025);
    expect(befund.ausgelassen).toEqual([{
      grund: 'heizkosten_beim_messdienst',
      position_id: 'hg-heiz',
      beleg_id: 'hausgeld',
      kostenart_code: 'heizung',
      betrag_cent: 75_350,
      leistungszeitraum_von: JAHR.von,
      leistungszeitraum_bis: JAHR.bis,
      messdienst_belege: ['messdienst'],
    }]);
  });

  it('bringt sie in die Abrechnungspruefung, als Hinweis und nicht als Hindernis', async () => {
    const pruefung = await ladePruefung(datenbank(bestand()), 'haus', 2025);
    expect(pruefung.ok).toBe(true);
    if (!pruefung.ok) return;
    expect(pruefung.hindernisse).toEqual([]);
    expect(pruefung.ausgelassen?.map((a) => a.position_id)).toEqual(['hg-heiz']);
  });

  it('nimmt die Zeile wieder, sobald keine Messdienstabrechnung mehr vorliegt', async () => {
    const befund = await ladeUndRechne(datenbank(bestand({ messdienst: false })), 'haus', 2025);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    // Das Sammelkonto traegt dieselben 753,50 Euro wie der Messdienst: die
    // Summe bleibt, nur die Quelle ist eine andere. Ausgelassen wird nichts.
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
    expect(befund.ausgelassen).toEqual([]);
  });

  it('nennt die Auslassung auch, wenn aus anderem Grund nicht gerechnet wird', async () => {
    const ohneVorauszahlung = { ...bestand(), vorauszahlung_zeitraum: [] };
    const befund = await ladeUndRechne(datenbank(ohneVorauszahlung), 'haus', 2025);
    expect(befund.ok).toBe(false);
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['hg-heiz']);
  });
});

/* Durchsicht, Befund N2: eine Heizperiode, die das Jahr nur zum Teil deckt.
   Die Heizzeile des Hausgelds zaehlt, und die Pruefung sagt, dass der
   gedeckte Teil doppelt zaehlen kann. Gerechnet wird trotzdem. */
describe('Deckt der Messdienst nur teilweise, sagt die Pruefung es', () => {
  const teilweise = () => {
    const b = bestand();
    for (const p of b.kostenposition) {
      // Endet im Abrechnungsjahr: beim Leistungsprinzip faellt eine
      // Messdienstabrechnung ganz in das Jahr, in dem ihr Zeitraum endet
      // (ADR 0290). Bis dahin stand hier 2025-05-01 bis 2026-04-30, und die
      // gehoert seither nach 2026.
      if (p.beleg_id === 'messdienst') Object.assign(p, { leistungszeitraum_von: '2024-05-01', leistungszeitraum_bis: '2025-04-30' });
    }
    return b;
  };

  it('laesst nichts aus und rechnet beide', async () => {
    const befund = await ladeUndRechne(datenbank(teilweise()), 'haus', 2025);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.ausgelassen).toEqual([]);
    expect(befund.abrechnung.gesamtCent).toBe(151_975 + 75_350);
  });

  it('gibt in der Pruefung einen sichtbaren Hinweis mit beiden Betraegen, kein Hindernis', async () => {
    const pruefung = await ladePruefung(datenbank(teilweise()), 'haus', 2025);
    expect(pruefung.ok).toBe(true);
    if (!pruefung.ok) return;
    expect(pruefung.hindernisse).toEqual([]);
    expect(pruefung.hinweise_abrechnung).toEqual([expect.objectContaining({
      art: 'heizkosten_teilweise_gedeckt', position_id: 'hg-heiz', beleg_id: 'hausgeld',
      // Heizung gegen Heizung: die Zeile hat die Kostenart `heizung`, also
      // zaehlt nur die Heizzeile des Messdienstes (ADR 0259, Punkt 3).
      betrag_cent: 75_350, messdienst_cent: 40_368, messdienst_belege: ['messdienst'],
    })]);
    expect(pruefung.hinweise_abrechnung?.[0].meldung).toContain('Heizkosten können doppelt zählen');
  });

  it('schweigt, wenn ganz gedeckt ist', async () => {
    const pruefung = await ladePruefung(datenbank(bestand()), 'haus', 2025);
    expect(pruefung.ok && pruefung.hinweise_abrechnung).toEqual([]);
  });
});

/* Durchsicht, Befund E1: beim Abflussprinzip zaehlt eine Messdienstabrechnung
   in dem Jahr, in dem sie bezahlt ist. Ist sie erst im Folgejahr bezahlt,
   darf sie die Heizkosten des Hausgelds in diesem Jahr nicht verdraengen --
   sonst fehlten sie in beiden Jahren. */
describe('Beim Abflussprinzip zaehlt der Messdienst nur im Jahr seiner Zahlung', () => {
  it('im selben Jahr bezahlt: das Sammelkonto bleibt draussen', async () => {
    const befund = await ladeUndRechne(datenbank(bestand({ abfluss: true })), 'haus', 2025);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.ausgelassen?.map((a) => a.position_id)).toEqual(['hg-heiz']);
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
  });

  it('erst im Folgejahr bezahlt: das Sammelkonto zaehlt in diesem Jahr', async () => {
    const d = datenbank(bestand({ abfluss: true, messdienstBezahlt: '2026-03-15' }));
    const befund = await ladeUndRechne(d, 'haus', 2025);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.ausgelassen).toEqual([]);
    // Hausgeld mit Sammelkonto, Garage, Grundsteuer; der Messdienst faellt ins Folgejahr.
    expect(befund.abrechnung.gesamtCent).toBe(151_975);
  });

  it('und im Folgejahr zaehlt der Messdienst, ohne etwas zu verdraengen', async () => {
    const d = datenbank(bestand({ abfluss: true, messdienstBezahlt: '2026-03-15' }));
    const befund = await ladeUndRechne(d, 'haus', 2026);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.ausgelassen).toEqual([]);
    expect(befund.abrechnung.gesamtCent).toBe(75_350);
  });
});

describe('Ein Bescheid ueber 0,00 Euro haelt die Abrechnung nicht an', () => {
  const ungeprueft = (brutto: number | null) => beleg('schmutzwasser', 'gebuehrenbescheid', {
    vom_nutzer_geprueft: false, bruttobetrag_cent: brutto, rechnungsdatum: '2025-07-10',
  });
  /** Der Bestand mit dem Bescheid und seiner juengsten Lesung. */
  const mitLesung = (brutto: number | null, vorschlag: Zeile | null) => ({
    ...bestand({ nullbescheid: ungeprueft(brutto) }),
    beleg_extraktion: vorschlag === null ? [] : [
      { beleg_id: 'schmutzwasser', erstellt_am: '2026-10-01', vorschlag: { form: 'rechnung', bruttobetragCent: 9_999 } },
      { beleg_id: 'schmutzwasser', erstellt_am: '2026-10-02', vorschlag },
    ],
  });
  const stimmigNull = {
    form: 'rechnung', bruttobetragCent: 0, zahlbetragCent: 0, positionen: [{ betragCent: 0 }], befunde: [],
  };

  /** Die Kennungen in der Warnung `belege_ungeprueft` (ADR 0315). */
  const gewarnt = (befund: Awaited<ReturnType<typeof ladeUndRechne>>) => (befund.hinweise_abrechnung ?? [])
    .flatMap((h) => (h.art === 'belege_ungeprueft' ? h.belege.map((b) => b.beleg_id) : []));

  it('auch ungeprueft nicht, wenn die Lesung stimmig null ist, und er steht in keiner Warnung', async () => {
    const befund = await ladeUndRechne(datenbank(mitLesung(0, stimmigNull)), 'haus', 2025);
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual([]);
  });

  // Die drei Faelle darunter erwarteten bis zum 2026-10-07 `ok` falsch mit
  // `beleg_ungeprueft` (ADR 0122). Seit ADR 0315 haelt ein zu pruefender Beleg
  // nicht mehr an, sondern steht in der Warnung; welcher darin steht, ist
  // unveraendert.

  /* Durchsicht, Befund E2: eine aufgehende Endabrechnung, deren 0,00 zu
     zahlen ins Brutto gelesen wurde. Die Positionen stehen dagegen; sie ist
     eine Rechnung und wird gewarnt, bis jemand sie prueft. */
  it('eine Endabrechnung mit 0,00 zu zahlen, aber Kosten in den Zeilen, wird gewarnt', async () => {
    const endabrechnung = { ...stimmigNull, positionen: [{ betragCent: 36_836 }] };
    const befund = await ladeUndRechne(datenbank(mitLesung(0, endabrechnung)), 'haus', 2025);
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual(['schmutzwasser']);
  });

  it('ohne Lesung wird er gewarnt', async () => {
    const befund = await ladeUndRechne(datenbank(mitLesung(0, null)), 'haus', 2025);
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual(['schmutzwasser']);
  });

  it('ein Bescheid, dessen Betrag nicht zu lesen war, wird weiter gewarnt', async () => {
    const befund = await ladeUndRechne(datenbank(mitLesung(null, stimmigNull)), 'haus', 2025);
    expect(befund.ok).toBe(true);
    expect(gewarnt(befund)).toEqual(['schmutzwasser']);
  });
});

/* Issue #511: die Summe "Umlagefaehig gesamt" unter der Positionstabelle
   kommt vom Server, aus derselben Auswahl wie die Abrechnung. Gemessen am
   selben Bestand: die Entwurfsliste gegen den Rechenkern hinter
   `ladeUndRechne`, und daneben die Summe, die die Oberflaeche bis heute selbst
   bildet (die Haken an den Positionen). */
describe('Die Entwurfsliste traegt die umlagefaehigen Kosten aus der Rechnung', () => {
  async function entwurf(b: Record<string, Zeile[]>, jahr: number) {
    const liste = await ladeEntwuerfe(datenbank(b));
    if (!liste.ok) throw new Error(liste.meldung);
    const e = liste.entwuerfe.find((x) => x.jahr === jahr);
    if (!e) throw new Error(`Kein Entwurf fuer ${jahr}`);
    return e;
  }
  /** Was der Rechenkern umlegt: alle Zeilen ohne die nicht umlagefaehigen. */
  async function kern(b: Record<string, Zeile[]>, jahr: number) {
    const befund = await ladeUndRechne(datenbank(b), 'haus', jahr);
    if (!befund.ok) throw new Error('nicht gerechnet');
    return befund.abrechnung.gesamtCent - befund.abrechnung.nichtUmlagefaehigCent;
  }
  /** Die Summe, wie components/positionstabelle.tsx sie bis heute bildet. */
  const haken = (e: { positionen: { umlagefaehig: boolean; betrag_cent: number }[] }) =>
    e.positionen.filter((p) => p.umlagefaehig).reduce((s, p) => s + p.betrag_cent, 0);

  it('laesst das vom Messdienst gedeckte Sammelkonto Heizkosten aus, wie die Abrechnung', async () => {
    const e = await entwurf(bestand(), 2025);
    expect(e.umlagefaehig_gesamt_cent).toBe(151_975);
    expect(e.umlagefaehig_gesamt_cent).toBe(await kern(bestand(), 2025));
    // Die Haken zaehlen die Zeile mit: 753,50 Euro mehr, als umgelegt wird.
    // Die Tabelle zeigt sie weiter, sie geht nur nicht in die Summe.
    expect(haken(e)).toBe(151_975 + 75_350);
    expect(e.positionen.map((p) => p.id)).toContain('hg-heiz');
  });

  it('zaehlt das Sammelkonto, solange kein Messdienst vorliegt', async () => {
    const b = bestand({ messdienst: false });
    const e = await entwurf(b, 2025);
    expect(e.umlagefaehig_gesamt_cent).toBe(151_975);
    expect(e.umlagefaehig_gesamt_cent).toBe(await kern(b, 2025));
    expect(haken(e)).toBe(e.umlagefaehig_gesamt_cent);
  });

  it('laesst eine nicht umlagefaehige Zeile aus, wie der Rechenkern', async () => {
    const b = bestand();
    Object.assign(b.kostenposition.find((p) => p.id === 'hg-6')!, { umlageschluessel: 'nicht_umlagefaehig' });
    const e = await entwurf(b, 2025);
    expect(e.umlagefaehig_gesamt_cent).toBe(151_975 - 966);
    expect(e.umlagefaehig_gesamt_cent).toBe(await kern(b, 2025));
  });

  it('zaehlt eine Zeile ohne Schluessel nicht, und die Abrechnung haelt an', async () => {
    const b = bestand();
    Object.assign(b.kostenposition.find((p) => p.id === 'gst')!, { umlageschluessel: null });
    const e = await entwurf(b, 2025);
    expect(e.umlagefaehig_gesamt_cent).toBe(151_975 - 11_851);
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
    expect(befund.ok).toBe(false);
  });

  it('folgt beim Abflussprinzip dem Jahr der Zahlung, in beiden Jahren', async () => {
    const b = bestand({ abfluss: true, messdienstBezahlt: '2026-03-15' });
    // 2025: Hausgeld mit Sammelkonto, Garage, Grundsteuer. Der Messdienst ist
    // erst 2026 bezahlt und verdraengt hier nichts.
    const e2025 = await entwurf(b, 2025);
    expect(e2025.umlagefaehig_gesamt_cent).toBe(151_975);
    expect(e2025.umlagefaehig_gesamt_cent).toBe(await kern(b, 2025));
    const e2026 = await entwurf(b, 2026);
    expect(e2026.umlagefaehig_gesamt_cent).toBe(75_350);
    expect(e2026.umlagefaehig_gesamt_cent).toBe(await kern(b, 2026));
  });
});

/* Issue #511, Festlegung von Lasse am 2026-10-02: die umlagefaehigen Kosten
   stehen vor dem Vorwegabzug (ADR 0148), der Abzug als eigene Zahl daneben.
   Die Differenz ist, was der Rechenkern auf die Wohnungen umlegt. */
describe('Die Entwurfsliste traegt den Vorwegabzug als eigene Zahl', () => {
  /** Der Bestand mit der Gebaeudereinigung nach Wohnflaeche, und ein Abzug darauf. */
  function mitAbzug(betrag: number | null): Record<string, Zeile[]> {
    const b = bestand();
    Object.assign(b.kostenposition.find((p) => p.id === 'hg-2')!, { umlageschluessel: 'wohnflaeche' });
    b.vorwegabzug = betrag === null ? [] : [{
      id: 'vwa-1', objekt_id: 'haus', jahr: 2025, kostenart_id: 'gebaeudereinigung', betrag_cent: betrag,
      quelle: 'eigene_rechnung',
    }];
    return b;
  }
  async function entwurf(b: Record<string, Zeile[]>) {
    const liste = await ladeEntwuerfe(datenbank(b));
    if (!liste.ok) throw new Error(liste.meldung);
    return liste.entwuerfe.find((x) => x.jahr === 2025)!;
  }
  /** Was der Rechenkern je Kostenzeile umlegt, ohne die nicht umlagefaehigen. */
  async function umgelegt(b: Record<string, Zeile[]>) {
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
    if (!befund.ok) throw new Error('nicht gerechnet');
    const jeZeile = new Map<string, number>();
    for (const mv of befund.abrechnung.jeMietverhaeltnis) {
      for (const z of mv.zeilen) if (z.schluessel !== 'nicht_umlagefaehig') jeZeile.set(z.kostenzeileId, z.umgelegtCent);
    }
    return [...jeZeile.values()].reduce((s, n) => s + n, 0);
  }

  it('ohne Abzug: null, und umgelegt wird die ganze Summe', async () => {
    const b = mitAbzug(null);
    const e = await entwurf(b);
    expect(e.vorwegabzug_gesamt_cent).toBe(0);
    expect(e.umlagefaehig_gesamt_cent).toBe(151_975);
    expect(e.umlagefaehig_gesamt_cent - e.vorwegabzug_gesamt_cent).toBe(await umgelegt(b));
  });

  it('mit Abzug: die Summe bleibt vor dem Abzug, die Differenz legt der Rechenkern um', async () => {
    const b = mitAbzug(10_000);
    const e = await entwurf(b);
    expect(e.umlagefaehig_gesamt_cent).toBe(151_975);
    expect(e.vorwegabzug_gesamt_cent).toBe(10_000);
    expect(e.umlagefaehig_gesamt_cent - e.vorwegabzug_gesamt_cent).toBe(141_975);
    expect(e.umlagefaehig_gesamt_cent - e.vorwegabzug_gesamt_cent).toBe(await umgelegt(b));
  });

  it('ein Abzug ueber den Kosten zaehlt nicht, und die Abrechnung haelt an', async () => {
    const b = mitAbzug(50_000);
    expect((await entwurf(b)).vorwegabzug_gesamt_cent).toBe(0);
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
    expect(befund.ok).toBe(false);
  });

  /* Wie die Abrechnung: was `verteile()` nicht auf ganze Cent aufteilen kann,
     geht in keine Zeile ein, und dann auch nicht in die Summe. Das haelt den
     Stand von heute fest, keine Entscheidung: der Rest landet so in der
     Umlage statt beim Abzug, und ob das so bleiben darf, ist gemeldet und
     offen (#511, 2026-10-02). */
  it('nimmt den Rest der Verteilung nicht mit, wie die Abrechnung', () => {
    const zeile = (id: string): Kostenzeile & { kostenartId: string } => ({
      id, bezeichnung: '', betragCent: 100, schluessel: 'wohnflaeche', kostenartId: 'reinigung',
    });
    const { zeilen } = verteileVorwegabzug(
      [zeile('a'), zeile('b'), zeile('c')], [{ kostenart_id: 'reinigung', betrag_cent: 100 }],
    );
    expect(zeilen.map((z) => z.vorwegabzugCent)).toEqual([33, 33, 33]);
  });

  /* ADR 0266: mehrere Abzuege einer Kostenart, einer je Einheit. Sie werden
     nacheinander nach dem verteilt, was an den Zeilen noch frei ist.
     Laden 50 Cent auf zwei Zeilen zu je 100: je 25, frei bleiben je 75.
     Imbiss 30 Cent auf 75 und 75: je 15. Je Zeile also 40 Cent Abzug. */
  it('verteilt die Abzuege mehrerer Einheiten nacheinander und nennt die Einheit', () => {
    const zeile = (id: string): Kostenzeile & { kostenartId: string } => ({
      id, bezeichnung: '', betragCent: 100, schluessel: 'wohnflaeche', kostenartId: 'muell',
    });
    const { zeilen, zuViel } = verteileVorwegabzug([zeile('a'), zeile('b')], [
      { kostenart_id: 'muell', betrag_cent: 50, einheit_id: 'laden', in_pauschalmiete: false },
      { kostenart_id: 'muell', betrag_cent: 30, einheit_id: 'imbiss', in_pauschalmiete: true },
    ]);
    expect(zuViel).toEqual([]);
    expect(zeilen.map((z) => z.vorwegabzugCent)).toEqual([40, 40]);
    expect(zeilen[0].vorwegabzuege).toEqual([
      { einheitId: 'laden', betragCent: 25, traegtVermieter: false },
      { einheitId: 'imbiss', betragCent: 15, traegtVermieter: true },
    ]);
  });

  /* Kommt auf eine Zeile kein Cent, faellt die Einheit dort trotzdem aus dem
     Rest: sie steht mit 0 in der Liste. Ein Cent auf zwei Zeilen zu je 100
     ergibt abgerundet je 0; anders als ohne Einheit geht der Cent nicht
     verloren, sondern an die erste der beiden gleich grossen Zeilen. */
  it('nennt die Einheit auch an einer Zeile, auf die kein Cent kam', () => {
    const zeile = (id: string): Kostenzeile & { kostenartId: string } => ({
      id, bezeichnung: '', betragCent: 100, schluessel: 'wohnflaeche', kostenartId: 'muell',
    });
    const { zeilen } = verteileVorwegabzug([zeile('a'), zeile('b')], [
      { kostenart_id: 'muell', betrag_cent: 1, einheit_id: 'laden', in_pauschalmiete: false },
    ]);
    expect(zeilen.map((z) => z.vorwegabzuege)).toEqual([
      [{ einheitId: 'laden', betragCent: 1, traegtVermieter: false }],
      [{ einheitId: 'laden', betragCent: 0, traegtVermieter: false }],
    ]);
  });

  /* Der Laden traegt auf den Cent, was eingetragen ist. 100 Cent auf drei
     Zeilen zu je 100: abgerundet je 33, der eine Cent geht an die erste. */
  it('verteilt den Abzug einer Einheit auf den Cent genau', () => {
    const zeile = (id: string): Kostenzeile & { kostenartId: string } => ({
      id, bezeichnung: '', betragCent: 100, schluessel: 'wohnflaeche', kostenartId: 'reinigung',
    });
    const { zeilen } = verteileVorwegabzug(
      [zeile('a'), zeile('b'), zeile('c')],
      [{ kostenart_id: 'reinigung', betrag_cent: 100, einheit_id: 'laden' }],
    );
    expect(zeilen.map((z) => z.vorwegabzugCent)).toEqual([34, 33, 33]);
  });

  it('haelt an, wenn die Abzuege einer Kostenart zusammen ueber ihren Kosten liegen', () => {
    const zeile: Kostenzeile & { kostenartId: string } = {
      id: 'a', bezeichnung: '', betragCent: 100, schluessel: 'wohnflaeche', kostenartId: 'muell',
    };
    const { zuViel } = verteileVorwegabzug([zeile], [
      { kostenart_id: 'muell', betrag_cent: 60, einheit_id: 'laden' },
      { kostenart_id: 'muell', betrag_cent: 60, einheit_id: 'imbiss' },
    ]);
    expect(zuViel).toEqual([{ kostenartId: 'muell', abzug: 120, summe: 100 }]);
  });
});

/* ADR 0374, Nachtrag vom 2026-10-15: eine Vorauszahlung, die ueber die Liste
   in der Abrechnung eingetragen wird, gilt ab Zeitraumbeginn. Die Abrechnung
   dieses Zeitraums haelt danach nicht mehr an, der Rechenkern rechnet
   dasselbe wie mit einer Stufe ab Mietbeginn, und ein frueherer Zeitraum
   fragt wieder. */
describe('Eine Vorauszahlung ab Zeitraumbeginn', () => {
  const abZeitraum = (ab: string) => {
    const b = bestand();
    b.vorauszahlung_zeitraum = [{ ...b.vorauszahlung_zeitraum[0], gueltig_ab: ab }];
    return b;
  };

  it('haelt die Abrechnung des Zeitraums nicht an und rechnet wie ab Mietbeginn', async () => {
    const ab2020 = await ladeUndRechne(datenbank(bestand()), 'haus', 2025);
    const ab2025 = await ladeUndRechne(datenbank(abZeitraum('2025-01-01')), 'haus', 2025);
    expect(ab2025.ok).toBe(true);
    if (!ab2025.ok || !ab2020.ok) return;
    expect(ab2025.abrechnung).toEqual(ab2020.abrechnung);
  });

  it('ein frueherer Zeitraum fragt wieder, und zwar als fehlende Vorauszahlung', async () => {
    const befund = await ladeUndRechne(datenbank(abZeitraum('2025-01-01')), 'haus', 2024);
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toContainEqual({ art: 'keine_vorauszahlung', mietverhaeltnis: 'mv' });
    expect(befund.gruende.map((g) => g.art)).not.toContain('rechenkern');
  });

  it('beginnt sie erst im Zeitraum, fehlt sie fuer diesen Zeitraum', async () => {
    const befund = await ladeUndRechne(datenbank(abZeitraum('2025-06-01')), 'haus', 2025);
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    expect(befund.gruende).toContainEqual({ art: 'keine_vorauszahlung', mietverhaeltnis: 'mv' });
    expect(befund.gruende.map((g) => g.art)).not.toContain('rechenkern');
    const pruefung = await ladePruefung(datenbank(abZeitraum('2025-06-01')), 'haus', 2025);
    if (!pruefung.ok) throw new Error(pruefung.meldung);
    expect(pruefung.gebuendelt).toContainEqual({ art: 'vorauszahlungen_fehlen', mietverhaeltnisse: ['mv'] });
  });
});

/* ADR 0374 mit ADR 0368, Punkt 3: das Buendel zum Schluessel traegt je
   Kostenart das Angebot des Katalogs, nach derselben Regel wie an der
   Rechnung (`schluesselvorlage` -> `katalogangebot`). */
describe('Das Angebot des Katalogs im Buendel zum Schluessel', () => {
  const ohneSchluessel = (teile: { praxis?: boolean } = {}) => {
    // Eine Rechnung mit Kennung in der Form der Datenbank: den Zusammenhang
    // der Rechnung liest der Server wie an der Rechnung selbst.
    const b = bestand();
    const id = 'e0000000-0000-4000-8000-000000000001';
    b.beleg.push(beleg(id, 'rechnung', { zahlungsdatum: '2025-06-30' }));
    b.kostenposition.push(zeile('neu-1', id, 'muellbeseitigung', 1_000), zeile('neu-2', id, 'wartung_unbestimmt', 500));
    for (const p of b.kostenposition) if (p.id === 'neu-1' || p.id === 'neu-2') p.umlageschluessel = null;
    if (teile.praxis) {
      b.umlagepraxis = [{ objekt_id: 'haus', kostenart_id: 'muellbeseitigung', schluessel: 'personen', gilt_ab_jahr: 2020, quelle_beleg_id: null, einheit_id: null }];
    }
    return b;
  };
  const angebote = (p: Awaited<ReturnType<typeof ladePruefung>>) => (p.ok ? p.gebuendelt ?? [] : [])
    .flatMap((x) => (x.art === 'schluessel_je_kostenart' ? [[x.kostenart_code, x.katalog_vorschlag, x.rueckfrage]] : []));

  it('bietet an, wo kein Schluessel bekannt ist und keine Rueckfrage steht', async () => {
    const p = await ladePruefung(datenbank(ohneSchluessel()), 'haus', 2025);
    expect(angebote(p)).toEqual([
      ['muellbeseitigung', katalogVorschlag('muellbeseitigung'), false],
      // Eine Kostenart ohne festen Umlagewert im Katalog bietet nichts an.
      ['wartung_unbestimmt', katalogangebot('wartung_unbestimmt', false), hatRueckfrage('wartung_unbestimmt')],
    ]);
    expect(katalogVorschlag('muellbeseitigung')).not.toBeNull();
  });

  it('bietet nichts an, wo die Praxis des Objekts den Schluessel kennt', async () => {
    const p = await ladePruefung(datenbank(ohneSchluessel({ praxis: true })), 'haus', 2025);
    expect(angebote(p)[0]).toEqual(['muellbeseitigung', null, false]);
  });
});
