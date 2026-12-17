// Leistungsprinzip: eine Rechnung ueber die Jahresgrenze zaehlt in jedem
// Abrechnungsjahr nur mit dem Teil, der hineinfaellt (ADR 0290, Issue #667).
//
// Bis hierher genuegte es, dass der Leistungszeitraum das Jahr beruehrt, und
// der Betrag ging voll ein: eine Gebaeudeversicherung vom 01.07.2024 bis
// 30.06.2025 ueber 1.200 Euro stand in 2024 und in 2025 mit je 1.200 Euro.
//
// Drei Ebenen: die Teilung selbst (rein, im Rechenkern), die Auswahl der
// Zeilen (rein, am Server) und der Anschluss an `ladeUndRechne` gegen einen
// Nachbau der Datenbank -- gruene Tests einer reinen Funktion beweisen keinen
// Anschluss.

import { describe, expect, it } from 'vitest';
import { anteilImZeitraum } from '@/lib/abrechnung/zeit';
import {
  belegImAbrechnungszeitraum, ladeUndRechne, umlagefaehigGesamtCent, zeilenDerAbrechnung,
} from '@/lib/server/abrechnung';
import { ladeEntwuerfe } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

const J2024 = { von: '2024-01-01', bis: '2024-12-31' };
const J2025 = { von: '2025-01-01', bis: '2025-12-31' };
const VERSICHERT = { von: '2024-07-01', bis: '2025-06-30' };

describe('Der Teil eines Betrags, der nach Tagen in einen Zeitraum faellt', () => {
  it('teilt die Versicherung nach 184 und 181 von 365 Tagen', () => {
    expect(anteilImZeitraum(120_000, VERSICHERT, J2024)).toEqual({ betragCent: 60_493, tage: 184, tageGesamt: 365 });
    expect(anteilImZeitraum(120_000, VERSICHERT, J2025)).toEqual({ betragCent: 59_506, tage: 181, tageGesamt: 365 });
  });

  it('schneidet allein ab; den einen Cent bringt erst anteilImJahrOhneVerlust in ein Jahr (seit 2026-10-18)', () => {
    const summe = anteilImZeitraum(120_000, VERSICHERT, J2024).betragCent
      + anteilImZeitraum(120_000, VERSICHERT, J2025).betragCent;
    expect(summe).toBe(119_999);
  });

  it('laesst den Betrag, wie er ist, wenn der Leistungszeitraum ganz im Jahr liegt', () => {
    expect(anteilImZeitraum(12_345, { von: '2025-03-01', bis: '2025-03-31' }, J2025).betragCent).toBe(12_345);
    expect(anteilImZeitraum(12_345, { von: '2025-06-15', bis: '2025-06-15' }, J2025).betragCent).toBe(12_345);
  });

  it('gibt null, wenn der Leistungszeitraum das Jahr nicht beruehrt', () => {
    expect(anteilImZeitraum(12_345, { von: '2026-01-01', bis: '2026-03-31' }, J2025)).toEqual({ betragCent: 0, tage: 0, tageGesamt: 90 });
  });

  it('zaehlt den 29. Februar mit', () => {
    // 2024 ist ein Schaltjahr: 01.01. bis 31.12.2024 sind 366 Tage.
    const ueberZweiJahre = { von: '2024-01-01', bis: '2025-12-31' };
    expect(anteilImZeitraum(73_100, ueberZweiJahre, J2024)).toEqual({ betragCent: 36_600, tage: 366, tageGesamt: 731 });
  });

  it('teilt auch eine Gutschrift, ohne sie groesser zu machen als sie ist', () => {
    const g = anteilImZeitraum(-120_000, VERSICHERT, J2024).betragCent;
    expect(g).toBeLessThan(0);
    expect(Math.abs(g)).toBeLessThanOrEqual(60_494);
  });
});

type Zeile = Record<string, unknown>;

function rechnung(id: string, art = 'versicherungsbeitrag'): {
  id: string; zahlungsdatum: string | null; bezahlt_im_jahr: number | null; rechnungsdatum: string | null; geltende_art: string | null;
} {
  return { id, zahlungsdatum: null, bezahlt_im_jahr: null, rechnungsdatum: '2024-06-15', geltende_art: art };
}

function position(id: string, belegId: string, betrag: number, lz: { von: string; bis: string }, schluessel = 'wohnflaeche') {
  return {
    id, beleg_id: belegId, kostenart_id: 'versicherung_gebaeude', betrag_cent: betrag,
    leistungszeitraum_von: lz.von, leistungszeitraum_bis: lz.bis, umlageschluessel: schluessel,
  };
}

describe('Welche Zeile mit welchem Betrag in die Abrechnung eingeht', () => {
  const code = () => 'versicherung_gebaeude';

  it('beim Leistungsprinzip mit dem Teil des Jahres, in beiden Jahren', () => {
    const belege = [rechnung('vers')];
    const zeilen = [position('p', 'vers', 120_000, VERSICHERT)];
    const in2024 = zeilenDerAbrechnung('leistung', belege, zeilen, code, J2024).gezaehlt;
    const in2025 = zeilenDerAbrechnung('leistung', belege, zeilen, code, J2025).gezaehlt;
    expect(in2024.map((p) => p.betrag_cent)).toEqual([60_493]);
    // Seit dem 2026-10-18 (Lasse, Frage 61, ADR 0290 Folgen, ADR 0398 Punkt 5): der
    // abgeschnittene Cent geht in das Jahr mit der niedrigeren Summe; bis dahin 59_506.
    expect(in2025.map((p) => p.betrag_cent)).toEqual([59_507]);
  });

  it('beim Abflussprinzip unveraendert mit dem ganzen Betrag', () => {
    const belege = [{ ...rechnung('vers'), zahlungsdatum: '2024-07-10' }];
    const zeilen = [position('p', 'vers', 120_000, VERSICHERT)];
    expect(zeilenDerAbrechnung('abfluss', belege, zeilen, code, J2024).gezaehlt.map((p) => p.betrag_cent)).toEqual([120_000]);
    expect(zeilenDerAbrechnung('abfluss', belege, zeilen, code, J2025).gezaehlt).toEqual([]);
  });

  it('nimmt von einem Beleg nur die Zeilen, die das Jahr beruehren', () => {
    // Bis hierher zaehlte der Beleg mit allen seinen Zeilen, auch der von 2025.
    const belege = [rechnung('wartung', 'rechnung')];
    const zeilen = [
      position('alt', 'wartung', 30_000, { von: '2024-01-01', bis: '2024-12-31' }),
      position('neu', 'wartung', 31_000, { von: '2025-01-01', bis: '2025-12-31' }),
    ];
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2024).gezaehlt.map((p) => p.id)).toEqual(['alt']);
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2025).gezaehlt.map((p) => p.id)).toEqual(['neu']);
  });

  it('teilt eine Messdienstabrechnung nicht, sie faellt ganz in das Jahr, in dem sie endet', () => {
    // Heizperiode 01.10.2024 bis 30.09.2025, wie im Fall BGH VIII ZR 240/07.
    const belege = [rechnung('md', 'messdienstabrechnung')];
    const zeilen = [position('heiz', 'md', 80_000, { von: '2024-10-01', bis: '2025-09-30' }, 'externe_abrechnung')];
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2024).gezaehlt).toEqual([]);
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2025).gezaehlt.map((p) => p.betrag_cent)).toEqual([80_000]);
    expect(belegImAbrechnungszeitraum('leistung', belege[0], zeilen, J2024)).toBe(false);
    expect(belegImAbrechnungszeitraum('leistung', belege[0], zeilen, J2025)).toBe(true);
  });

  it('teilt auch eine Hausgeldabrechnung nicht', () => {
    const belege = [rechnung('hg', 'hausgeldabrechnung')];
    const zeilen = [position('hg-1', 'hg', 50_000, { von: '2024-07-01', bis: '2025-06-30' })];
    // 184 Tage in 2024, 181 in 2025 -- und trotzdem ganz nach 2025, wo der
    // Zeitraum endet. Nach den meisten Tagen waere es 2024, und die
    // Abrechnung 2024 koennte erst fertig werden, wenn dieses Blatt im
    // Sommer 2025 vorliegt.
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2024).gezaehlt).toEqual([]);
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2025).gezaehlt.map((p) => p.betrag_cent)).toEqual([50_000]);
  });

  it('teilt eine Zeile mit Betraegen je Einheit nicht, auch auf einer gewoehnlichen Rechnung', () => {
    const belege = [rechnung('wasser', 'rechnung')];
    const zeilen = [position('w', 'wasser', 40_000, { von: '2024-10-01', bis: '2025-09-30' }, 'externe_abrechnung')];
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2024).gezaehlt).toEqual([]);
    expect(zeilenDerAbrechnung('leistung', belege, zeilen, code, J2025).gezaehlt.map((p) => p.betrag_cent)).toEqual([40_000]);
  });

  it('die Summe der umlagefaehigen Kosten folgt dem geteilten Betrag', () => {
    const { gezaehlt } = zeilenDerAbrechnung('leistung', [rechnung('vers')], [position('p', 'vers', 120_000, VERSICHERT)], code, J2024);
    expect(umlagefaehigGesamtCent(gezaehlt)).toBe(60_493);
  });
});

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Liest nur. Wie in tests/abrechnung-vorrang.test.ts. */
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

function haus(): Record<string, Zeile[]> {
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung' }],
    einheit: [{ id: 'og', objekt_id: 'haus', bezeichnung: 'OG links', wohnflaeche_m2: '64.5', miteigentumsanteil: null }],
    mietverhaeltnis: [{ id: 'mv', einheit_id: 'og', beginn: '2020-01-01', ende: null, beleg_id: null }],
    vorauszahlung_zeitraum: [{
      id: 'vz', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null,
      betriebskosten_cent: 10_000, heizkosten_cent: 0,
    }],
    zahlung: vollstaendigGezahlt(['mv']),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: [{
      id: 'vers', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'versicherungsbeitrag',
      bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Versicherung', rechnungsdatum: '2024-06-15',
      zahlungsdatum: null, bruttobetrag_cent: 120_000, automatisch_uebernommen_am: null, erstellt_am: 'vers',
    }],
    kostenposition: [{
      id: 'p', beleg_id: 'vers', objekt_id: 'haus', kostenart_id: 'versicherung_gebaeude', betrag_cent: 120_000,
      leistungszeitraum_von: VERSICHERT.von, leistungszeitraum_bis: VERSICHERT.bis, umlageschluessel: 'einheiten',
      einheit_id: null,
    }],
    kostenposition_einheit: [],
    kostenart: [{ id: 'versicherung_gebaeude', code: 'versicherung_gebaeude', bezeichnung: 'Gebäudeversicherung', benutzer_id: null }],
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

describe('Angeschlossen: die Abrechnung rechnet mit dem geteilten Betrag', () => {
  it('2024 mit 604,93 Euro und 2025 mit 595,07 Euro, zusammen 1.200 Euro, nicht zweimal', async () => {
    const in2024 = await ladeUndRechne(datenbank(haus()), 'haus', 2024);
    const in2025 = await ladeUndRechne(datenbank(haus()), 'haus', 2025);
    expect(in2024.ok).toBe(true);
    expect(in2025.ok).toBe(true);
    if (!in2024.ok || !in2025.ok) return;
    expect(in2024.abrechnung.gesamtCent).toBe(60_493);
    // Seit dem 2026-10-18 (Lasse, Frage 61, ADR 0290 Folgen, ADR 0398 Punkt 5): der
    // abgeschnittene Cent geht in das Jahr mit der niedrigeren Summe; bis dahin 59_506.
    expect(in2025.abrechnung.gesamtCent).toBe(59_507);
  });
});

/* Durchsicht vom 2026-10-05: die Entwurfsliste nahm beim Leistungsprinzip nur
   das Jahr, in dem eine Zeile beginnt. Der Teil der Versicherung in 2025 hatte
   keinen Entwurf, und die Positionstabelle zeigte 1.200 Euro, wo die
   Abrechnung mit 604,93 Euro rechnet. */
describe('Angeschlossen: die Entwurfsliste folgt derselben Regel', () => {
  it('bringt 2024 und 2025 je mit dem Teil des Jahres', async () => {
    const liste = await ladeEntwuerfe(datenbank(haus()));
    if (!liste.ok) throw new Error(liste.meldung);
    const jahre = liste.entwuerfe.filter((e) => e.objekt_id === 'haus').map((e) => e.jahr).sort();
    expect(jahre).toEqual([2024, 2025]);
    const in2024 = liste.entwuerfe.find((e) => e.jahr === 2024)!;
    const in2025 = liste.entwuerfe.find((e) => e.jahr === 2025)!;
    expect(in2024.positionen.map((p) => p.betrag_cent)).toEqual([60_493]);
    // Seit dem 2026-10-18 (Lasse, Frage 61, ADR 0290 Folgen, ADR 0398 Punkt 5): der
    // abgeschnittene Cent geht in das Jahr mit der niedrigeren Summe; bis dahin 59_506.
    expect(in2025.positionen.map((p) => p.betrag_cent)).toEqual([59_507]);
    expect(in2024.umlagefaehig_gesamt_cent).toBe(60_493);
    expect(in2025.umlagefaehig_gesamt_cent).toBe(59_507);
  });

  it('bringt eine Messdienstabrechnung nur in das Jahr, in dem sie endet', async () => {
    const b = haus();
    Object.assign(b.beleg[0], { geltende_art: 'messdienstabrechnung' });
    Object.assign(b.kostenposition[0], { leistungszeitraum_von: '2024-10-01', leistungszeitraum_bis: '2025-09-30' });
    const liste = await ladeEntwuerfe(datenbank(b));
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.entwuerfe.filter((e) => e.objekt_id === 'haus').map((e) => e.jahr)).toEqual([2025]);
    expect(liste.entwuerfe[0].positionen.map((p) => p.betrag_cent)).toEqual([120_000]);
  });
});
