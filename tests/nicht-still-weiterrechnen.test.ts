// Fehlt eine Angabe oder passt sie nicht zur Verteilung, haelt die
// Abrechnung an und fragt, statt still weiterzurechnen. ADR 0288, Issues
// #669, #666 und #670.
//
// Wie in tests/abrechnung-vorrang.test.ts gegen einen Nachbau der Datenbank,
// der die Filter der Abfragen selbst anwendet: gemessen wird, ob die
// Pruefungen **angeschlossen** sind, und das Ergebnis kommt aus dem echten
// Rechenkern. Der Nachbau kann hier auch schreiben, fuer die beiden Wege, auf
// denen der Vermieter antwortet.

import { describe, expect, it } from 'vitest';
import { ersterTagOhnePersonenzahl, ladeUndRechne, vorwegabzuegeOhneZeile } from '@/lib/server/abrechnung';
import { aenderePosition, bestaetigeUmlage } from '@/lib/server/bestaetigen';
import { bestaetigePersonenzahlen, personenzahlNachtragen } from '@/lib/server/personenzahl';
import { ladeEntwuerfe } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let aenderung: Zeile | null = null;
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      const wende = () => {
        if (aenderung) for (const z of zeilen) Object.assign(z, aenderung);
        return zeilen;
      };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        // Nur fuer "ende.is.null,ende.gte.<tag>": alle Mietverhaeltnisse hier laufen in das Jahr.
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        insert: (neu: Zeile) => {
          alle.push({ id: `neu-${alle.length}`, ...neu });
          return Promise.resolve({ data: null, error: null });
        },
        update: (werte: Zeile) => { aenderung = werte; return kette; },
        maybeSingle: async () => ({ data: wende()[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: wende(), error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

const KOSTENARTEN = [
  { id: 'grundsteuer', umlagefaehigkeit: 'ja', klaerungshinweis: null },
  { id: 'muellbeseitigung', umlagefaehigkeit: 'ja', klaerungshinweis: null },
  { id: 'heizung', umlagefaehigkeit: 'ja', klaerungshinweis: null },
  { id: 'instandhaltung', umlagefaehigkeit: 'nein', klaerungshinweis: null, rechtsgrundlage: '§ 1 Abs. 2 Nr. 2 BetrKV' },
  {
    id: 'hauswart', umlagefaehigkeit: 'klaerung_erforderlich', rechtsgrundlage: '§ 2 Nr. 14 BetrKV',
    klaerungshinweis: 'Umlagefähig ist nur der Anteil für Hauswartstätigkeiten.',
  },
].map((a) => ({ code: a.id, bezeichnung: a.id, benutzer_id: null, rechtsgrundlage: null, ...a }));

function position(id: string, kostenart: string, betrag: number, schluessel: string | null, teile: Zeile = {}): Zeile {
  return {
    id, beleg_id: 'rechnung', objekt_id: 'haus', kostenart_id: kostenart, betrag_cent: betrag,
    leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis, umlageschluessel: schluessel,
    einheit_id: null, schluessel_herkunft: 'vermieter', schluessel_durchgesehen_am: null,
    umlage_bestaetigt_am: null, ...teile,
  };
}

/**
 * Zwei Wohnungen und ein Laden, alle ganzjaehrig vermietet. A wohnt mit vier
 * Personen, B mit zwei, der Laden mit null. Eine bestaetigte Rechnung mit den
 * Zeilen, die der Fall mitbringt.
 */
function bestand(positionen: Zeile[], teile: { personenB?: Zeile[] } = {}): Record<string, Zeile[]> {
  // Bestaetigt: in diesen Faellen kennt der Vermieter die Zahlen. Seit
  // ADR 0338 haelt eine unbestaetigte Zahl an; das pruefen die Faelle unten.
  const stufe = (mv: string, ab: string, hundertstel: number, bis: string | null = null): Zeile => ({
    id: `pz-${mv}-${ab}`, mietverhaeltnis_id: mv, gueltig_ab: ab, gueltig_bis: bis, personen_hundertstel: hundertstel,
    bestaetigt_bis: '2099-12-31',
  });
  const mv = (id: string, einheit: string): Zeile => ({ id, einheit_id: einheit, beginn: '2020-01-01', ende: null, beleg_id: null });
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung' }],
    einheit: [
      { id: 'a', objekt_id: 'haus', bezeichnung: 'Wohnung A', wohnflaeche_m2: '80', miteigentumsanteil: null },
      { id: 'b', objekt_id: 'haus', bezeichnung: 'Wohnung B', wohnflaeche_m2: '60', miteigentumsanteil: null },
      { id: 'laden', objekt_id: 'haus', bezeichnung: 'Laden', wohnflaeche_m2: '60', miteigentumsanteil: null },
    ],
    mietverhaeltnis: [mv('mv-a', 'a'), mv('mv-b', 'b'), mv('mv-laden', 'laden')],
    vorauszahlung_zeitraum: ['mv-a', 'mv-b', 'mv-laden'].map((id) => ({
      id: `vz-${id}`, mietverhaeltnis_id: id, gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null,
      betriebskosten_cent: 10_000, heizkosten_cent: 0,
    })),
    zahlung: vollstaendigGezahlt(['mv-a', 'mv-b', 'mv-laden']),
    personenzahl_zeitraum: [
      stufe('mv-a', '2020-01-01', 400),
      ...(teile.personenB ?? [stufe('mv-b', '2020-01-01', 200)]),
      stufe('mv-laden', '2020-01-01', 0),
    ],
    mietverhaeltnis_mieter: [],
    beleg: [{
      id: 'rechnung', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'rechnung',
      bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Stadt', rechnungsdatum: '2025-06-30',
      zahlungsdatum: '2025-06-30', bruttobetrag_cent: 1, automatisch_uebernommen_am: null, erstellt_am: '1',
    }],
    kostenposition: positionen,
    kostenposition_einheit: [],
    kostenart: KOSTENARTEN,
    vorwegabzug: [],
  };
}

async function gruende(b: Record<string, Zeile[]>) {
  const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
  return befund.ok ? [] : befund.gruende;
}

// --- ADR 0338: die Personenzahl wird je Abrechnung bestaetigt ---------------

describe('Die Personenzahl bei der Abrechnung (ADR 0338, #915)', () => {
  /** Derselbe Bestand, aber niemand hat die Zahlen bestaetigt: so steht jeder Bestand vor ADR 0338. */
  const unbestaetigt = () => {
    const b = bestand([position('muell', 'muellbeseitigung', 90_000, 'personen')]);
    for (const z of b.personenzahl_zeitraum) delete z.bestaetigt_bis;
    return b;
  };

  it('haelt einmal fuer alle Mietverhaeltnisse an, mit dem eingetragenen Wert als Vorschlag', async () => {
    const g = await gruende(unbestaetigt());
    expect(g.filter((h) => h.art === 'personenzahl_bestaetigen')).toEqual([{
      art: 'personenzahl_bestaetigen',
      zeitraum: JAHR,
      mietverhaeltnisse: [
        { mietverhaeltnis: 'mv-a', vorschlag: { personen_hundertstel: 400, quelle: 'eingetragen', beleg_id: null, stand: '2020-01-01' } },
        { mietverhaeltnis: 'mv-b', vorschlag: { personen_hundertstel: 200, quelle: 'eingetragen', beleg_id: null, stand: '2020-01-01' } },
        { mietverhaeltnis: 'mv-laden', vorschlag: { personen_hundertstel: 0, quelle: 'eingetragen', beleg_id: null, stand: '2020-01-01' } },
      ],
    }]);
  });

  it('fragt nicht, wo nicht nach Personen verteilt wird', async () => {
    const b = unbestaetigt();
    b.kostenposition[0].umlageschluessel = 'wohnflaeche';
    expect((await gruende(b)).map((h) => h.art)).not.toContain('personenzahl_bestaetigen');
  });

  it('„alle stimmen noch“ bestaetigt jede Zahl fuer das Jahr, dann wird gerechnet', async () => {
    const b = unbestaetigt();
    const db = datenbank(b);
    const antwort = await bestaetigePersonenzahlen(db, 'haus', {
      von: JAHR.von, bis: JAHR.bis,
      antworten: [
        { mietverhaeltnis_id: 'mv-a', personen_hundertstel: 400, ab: null },
        { mietverhaeltnis_id: 'mv-b', personen_hundertstel: 200, ab: null },
        { mietverhaeltnis_id: 'mv-laden', personen_hundertstel: 0, ab: null },
      ],
    });
    expect(antwort).toEqual({ ok: true, bestaetigt: ['mv-a', 'mv-b', 'mv-laden'] });
    expect(b.personenzahl_zeitraum.map((z) => z.bestaetigt_bis)).toEqual(['2025-12-31', '2025-12-31', '2025-12-31']);
    const befund = await ladeUndRechne(db, 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
  });

  it('eine neue Zahl ab einem Tag: davor bestaetigt, danach eine eigene Stufe', async () => {
    const b = unbestaetigt();
    const db = datenbank(b);
    const antwort = await bestaetigePersonenzahlen(db, 'haus', {
      von: JAHR.von, bis: JAHR.bis,
      antworten: [
        { mietverhaeltnis_id: 'mv-a', personen_hundertstel: 400, ab: null },
        { mietverhaeltnis_id: 'mv-b', personen_hundertstel: 300, ab: '2025-07-01' },
        { mietverhaeltnis_id: 'mv-laden', personen_hundertstel: 0, ab: null },
      ],
    });
    expect(antwort.ok).toBe(true);
    const b2 = b.personenzahl_zeitraum.filter((z) => z.mietverhaeltnis_id === 'mv-b')
      .sort((x, y) => String(x.gueltig_ab).localeCompare(String(y.gueltig_ab)));
    expect(b2.map((z) => [z.gueltig_ab, z.gueltig_bis, z.personen_hundertstel, z.bestaetigt_bis])).toEqual([
      ['2020-01-01', '2025-06-30', 200, '2025-06-30'],
      ['2025-07-01', null, 300, '2025-12-31'],
    ]);
    const befund = await ladeUndRechne(db, 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
  });

  it('schreibt nichts, wenn eine Antwort nicht zum Objekt gehoert', async () => {
    const b = unbestaetigt();
    const antwort = await bestaetigePersonenzahlen(datenbank(b), 'haus', {
      von: JAHR.von, bis: JAHR.bis, antworten: [{ mietverhaeltnis_id: 'mv-fremd', personen_hundertstel: 100, ab: null }],
    });
    expect(antwort).toMatchObject({ ok: false, feld: 'antworten' });
    expect(b.personenzahl_zeitraum.every((z) => z.bestaetigt_bis === undefined)).toBe(true);
  });

  it('fragt im laufenden Zeitraum nicht, wie bei der Vorauszahlung (#928)', async () => {
    const b = unbestaetigt();
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025, '2025-05-31');
    const arten = befund.ok ? [] : befund.gruende.map((h) => h.art);
    expect(arten).not.toContain('personenzahl_bestaetigen');
  });
});

// --- #666 Personenzahl ------------------------------------------------------

describe('ersterTagOhnePersonenzahl', () => {
  const stufe = (ab: string, hundertstel: number, bis: string | null = null) =>
    ({ gueltig_ab: ab, gueltig_bis: bis, personen_hundertstel: hundertstel });
  const seit2020 = { beginn: '2020-01-01', ende: null };

  it('null, wenn jeder Tag eine Angabe hat', () => {
    expect(ersterTagOhnePersonenzahl([stufe('2020-01-01', 200)], seit2020, JAHR)).toBeNull();
  });

  it('der Beginn des Zeitraums, wenn die Angabe erst im Juli beginnt, mit der Zahl ab Juli', () => {
    expect(ersterTagOhnePersonenzahl([stufe('2025-07-01', 300)], seit2020, JAHR))
      .toEqual({ ab: '2025-01-01', folgende: 300 });
  });

  it('der Mietbeginn, wenn er spaeter liegt als der Beginn des Zeitraums', () => {
    expect(ersterTagOhnePersonenzahl([stufe('2025-07-01', 300)], { beginn: '2025-03-15', ende: null }, JAHR))
      .toEqual({ ab: '2025-03-15', folgende: 300 });
  });

  it('der Tag nach der letzten Angabe, wenn sie vor dem Ende aufhoert', () => {
    expect(ersterTagOhnePersonenzahl([stufe('2020-01-01', 200, '2025-03-31')], seit2020, JAHR))
      .toEqual({ ab: '2025-04-01', folgende: null });
  });

  it('ohne jede Angabe: der Beginn des Zeitraums, und es folgt keine', () => {
    expect(ersterTagOhnePersonenzahl([], seit2020, JAHR)).toEqual({ ab: '2025-01-01', folgende: null });
  });

  it('eine Angabe, die erst nach dem Auszug beginnt, zaehlt nicht', () => {
    expect(ersterTagOhnePersonenzahl([stufe('2025-06-01', 200)], { beginn: '2020-01-01', ende: '2025-05-31' }, JAHR))
      .toEqual({ ab: '2025-01-01', folgende: null });
  });

  it('null, wenn das Mietverhaeltnis vor dem Zeitraum endet', () => {
    expect(ersterTagOhnePersonenzahl([], { beginn: '2020-01-01', ende: '2024-12-31' }, JAHR)).toBeNull();
  });

  it('eine Stufe ohne Ende vor der naechsten gilt bis zu ihr, auch wenn gueltig_bis frueher steht', () => {
    expect(ersterTagOhnePersonenzahl(
      [stufe('2020-01-01', 200, '2025-03-31'), stufe('2025-07-01', 300)], seit2020, JAHR,
    )).toBeNull();
  });
});

describe('Personenzahl fuer einen Teil der Mietzeit (#666)', () => {
  /* Der Fall aus dem Wunsch: B ganzjaehrig vermietet, die Personenzahl erst
     ab 01.07. eingetragen. Bis zum 2026-10-05 rechnete der Server mit dem
     Hausdurchschnitt fuer Januar bis Juni, ohne Meldung. */
  const nachPersonen = () => bestand(
    [position('muell', 'muellbeseitigung', 100_000, 'personen')],
    { personenB: [{
      id: 'pz-b', mietverhaeltnis_id: 'mv-b', gueltig_ab: '2025-07-01', gueltig_bis: null, personen_hundertstel: 200,
      bestaetigt_bis: '2099-12-31',
    }] },
  );

  it('haelt an und nennt den ersten Tag ohne Angabe und die Zahl danach', async () => {
    expect(await gruende(nachPersonen())).toContainEqual({
      art: 'keine_personenzahl', mietverhaeltnis: 'mv-b', ab: '2025-01-01', folgende_personen_hundertstel: 200,
      // Seit ADR 0338 mit Vorschlag: die eingetragene Zahl.
      vorschlag: { personen_hundertstel: 200, quelle: 'eingetragen', beleg_id: null, stand: '2025-07-01' },
    });
  });

  it('haelt nicht an, wo nicht nach Personen verteilt wird', async () => {
    const b = nachPersonen();
    b.kostenposition[0].umlageschluessel = 'wohnflaeche';
    expect((await gruende(b)).map((g) => g.art)).not.toContain('keine_personenzahl');
  });

  it('„gilt seit“: die Zahl danach ab dem genannten Tag nachgetragen, dann wird gerechnet', async () => {
    const b = nachPersonen();
    const db = datenbank(b);
    const stufe = await personenzahlNachtragen(db, 'mv-b', { ab: '2025-01-01', personen_hundertstel: 200 });
    expect(stufe).toEqual({
      ok: true, mietverhaeltnis_id: 'mv-b', gueltig_ab: '2025-01-01', gueltig_bis: '2025-06-30', personen_hundertstel: 200,
    });
    const befund = await ladeUndRechne(db, 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    // A vier, B zwei, Laden null Personen, das ganze Jahr: B traegt ein Drittel.
    const mvB = befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'mv-b')!;
    expect(mvB.summeCent).toBe(33_333);
  });

  it('weist einen Tag ab, fuer den schon eine Zahl gilt', async () => {
    const antwort = await personenzahlNachtragen(datenbank(nachPersonen()), 'mv-b', { ab: '2025-08-01', personen_hundertstel: 100 });
    expect(antwort).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'ab' });
  });

  it('weist einen Tag vor dem Mietbeginn ab', async () => {
    const antwort = await personenzahlNachtragen(datenbank(nachPersonen()), 'mv-b', { ab: '2019-12-31', personen_hundertstel: 100 });
    expect(antwort).toMatchObject({ ok: false, code: 'rumpf_ungueltig', meldung: 'Dieser Tag liegt nicht in der Mietzeit.' });
  });

  it('weist eine Zahl ab, die keine ganze Zahl von null an ist', async () => {
    for (const p of [-1, 1.5, '2', null]) {
      const antwort = await personenzahlNachtragen(datenbank(nachPersonen()), 'mv-b', { ab: '2025-01-01', personen_hundertstel: p });
      expect(antwort).toMatchObject({ ok: false, feld: 'personen_hundertstel' });
    }
  });

  it('weist einen Tag ab, den es nicht gibt', async () => {
    const antwort = await personenzahlNachtragen(datenbank(nachPersonen()), 'mv-b', { ab: '2025-02-30', personen_hundertstel: 100 });
    expect(antwort).toMatchObject({ ok: false, feld: 'ab' });
  });
});

// --- #669 Vorwegabzug -------------------------------------------------------

describe('vorwegabzuegeOhneZeile', () => {
  const abzug = (kostenart: string, betrag: number) => ({ kostenart_id: kostenart, betrag_cent: betrag });

  it('leer, wenn eine Zeile den Abzug traegt, bei jedem Schluessel, der nach einer Groesse verteilt', () => {
    for (const s of ['wohnflaeche', 'miteigentumsanteile', 'einheiten', 'personen', 'verbrauch']) {
      expect(vorwegabzuegeOhneZeile([{ kostenart_id: 'k', umlageschluessel: s }], [abzug('k', 100)])).toEqual([]);
    }
  });

  it('nennt die Kostenart, wenn ihre Zeilen nur Schluessel ohne Abzug tragen', () => {
    expect(vorwegabzuegeOhneZeile(
      [
        { kostenart_id: 'k', umlageschluessel: 'externe_abrechnung' },
        { kostenart_id: 'k', umlageschluessel: 'direktzuordnung' },
        { kostenart_id: 'k', umlageschluessel: 'externe_abrechnung' },
      ],
      [abzug('k', 60), abzug('k', 40)],
    )).toEqual([{ kostenartId: 'k', betragCent: 100, schluessel: ['direktzuordnung', 'externe_abrechnung'] }]);
  });

  it('nennt die Kostenart mit leerer Liste, wenn sie im Zeitraum gar keine Zeile hat', () => {
    expect(vorwegabzuegeOhneZeile([], [abzug('k', 100)])).toEqual([{ kostenartId: 'k', betragCent: 100, schluessel: [] }]);
  });

  it('eine Zeile ohne Schluessel zaehlt als tragend: sie haelt schon selbst an', () => {
    expect(vorwegabzuegeOhneZeile([{ kostenart_id: 'k', umlageschluessel: null }], [abzug('k', 100)])).toEqual([]);
  });

  it('ein Abzug von null haelt nichts an', () => {
    expect(vorwegabzuegeOhneZeile([], [abzug('k', 0)])).toEqual([]);
  });
});

describe('Vorwegabzug bei jedem Schluessel (#669)', () => {
  const ladenAbzug = (kostenart: string, betrag: number): Zeile => ({
    id: `vwa-${kostenart}`, objekt_id: 'haus', jahr: 2025, kostenart_id: kostenart, betrag_cent: betrag,
    quelle: 'eigene_rechnung', einheit_id: 'laden', in_pauschalmiete: false,
  });

  /* Der Fall aus dem Wunsch: Grundsteuer nach Einheiten, 400 EUR Vorwegabzug
     fuer den Laden. Bis zum 2026-10-05 fiel der Abzug still weg, und jede
     Einheit trug ein Drittel. */
  it('Grundsteuer nach Einheiten: der Laden traegt seinen Abzug, die Wohnungen teilen den Rest', async () => {
    const b = bestand([position('gst', 'grundsteuer', 120_000, 'einheiten')]);
    b.vorwegabzug = [ladenAbzug('grundsteuer', 40_000)];
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    const summe = (id: string) => befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === id)!.summeCent;
    expect(summe('mv-laden')).toBe(40_000);
    expect(summe('mv-a')).toBe(40_000);
    expect(summe('mv-b')).toBe(40_000);
    expect(befund.abrechnung.vermieterCent).toBe(0);
  });

  it('Muell nach Personen: der Laden traegt seinen Abzug, die Wohnungen den Rest nach Personen', async () => {
    const b = bestand([position('muell', 'muellbeseitigung', 90_000, 'personen')]);
    b.vorwegabzug = [ladenAbzug('muellbeseitigung', 30_000)];
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    const summe = (id: string) => befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === id)!.summeCent;
    expect(summe('mv-laden')).toBe(30_000);
    expect(summe('mv-a')).toBe(40_000);
    expect(summe('mv-b')).toBe(20_000);
  });

  it('haelt an, wenn die Kostenart nur direkt zugeordnet ist, statt den Abzug fallen zu lassen', async () => {
    const b = bestand([position('gst', 'grundsteuer', 120_000, 'direktzuordnung', { einheit_id: 'a' })]);
    b.vorwegabzug = [ladenAbzug('grundsteuer', 40_000)];
    expect(await gruende(b)).toContainEqual({
      art: 'vorwegabzug_ohne_zeile', kostenart_code: 'grundsteuer', betrag_cent: 40_000, schluessel: ['direktzuordnung'],
    });
  });

  it('haelt an, wenn es im Zeitraum keine Zeile der Kostenart gibt, und nennt sie trotzdem', async () => {
    const b = bestand([position('muell', 'muellbeseitigung', 90_000, 'einheiten')]);
    b.vorwegabzug = [ladenAbzug('heizung', 10_000)];
    expect(await gruende(b)).toContainEqual({
      art: 'vorwegabzug_ohne_zeile', kostenart_code: 'heizung', betrag_cent: 10_000, schluessel: [],
    });
  });
});

// --- #670 Umlagefaehigkeit --------------------------------------------------

describe('Nie umlagefaehig und trotzdem verteilt (#670)', () => {
  const instandhaltung = (schluessel: string, teile: Zeile = {}) =>
    bestand([position('reparatur', 'instandhaltung', 50_000, schluessel, teile)]);

  it('Instandhaltung nach Wohnflaeche haelt an, je Zeile', async () => {
    expect(await gruende(instandhaltung('wohnflaeche'))).toContainEqual({
      art: 'nicht_umlagefaehig_verteilt', position: 'reparatur', beleg: 'rechnung', lieferant: 'Stadt',
      kostenart_code: 'instandhaltung', schluessel: 'wohnflaeche',
      // Die Daten der Warnung (ADR 0316, Punkt 2).
      nie_umlagefaehig: true,
      rechtsgrundlage: { text: '§ 1 Abs. 2 Nr. 2 BetrKV', pruefstatus: 'belegt', geprueft: false },
    });
  });

  /* ADR 0316, Punkt 2: der Ausweg bleibt, aber er wird gewarnt. Die Daten
     dazu stehen am Hindernis und an der Antwort auf die Bestaetigung. */
  it('das Hindernis traegt das Kennzeichen und die Grundlage ohne Text als null', async () => {
    const b = instandhaltung('wohnflaeche');
    b.kostenart = b.kostenart.map((a) => (a.id === 'instandhaltung' ? { ...a, rechtsgrundlage: null } : a));
    expect((await gruende(b)).find((g) => g.art === 'nicht_umlagefaehig_verteilt'))
      .toMatchObject({ nie_umlagefaehig: true, rechtsgrundlage: null });
  });

  it('die Bestaetigung traegt das Kennzeichen und die Grundlage, auch beim zweiten Mal', async () => {
    const db = datenbank(instandhaltung('wohnflaeche'));
    const warnung = {
      nie_umlagefaehig: true,
      rechtsgrundlage: { text: '§ 1 Abs. 2 Nr. 2 BetrKV', pruefstatus: 'belegt', geprueft: false },
    };
    expect(await bestaetigeUmlage(db, 'reparatur')).toMatchObject({ ok: true, ...warnung });
    expect(await bestaetigeUmlage(db, 'reparatur')).toMatchObject({ ok: true, ...warnung });
  });

  it('auf „nicht umlagefaehig“ haelt sie nicht an', async () => {
    expect((await gruende(instandhaltung('nicht_umlagefaehig'))).map((g) => g.art))
      .not.toContain('nicht_umlagefaehig_verteilt');
  });

  /* ADR 0486, Folgen vom 2026-11-11 (Lasse): die Nutzerwechselgebuehr und die
     nicht umlegbare Versicherung erscheinen nie von selbst in der Abrechnung;
     verteilt der Vermieter sie ausdruecklich, haelt sie an wie jede Art auf
     „nein“ (ADR 0316), mit der Grundlage als `ungeprueft`. */
  it.each(['nutzerwechselgebuehr', 'versicherung_nicht_umlegbar'])('auch %s nach Wohnflaeche haelt an, mit ungepruefter Grundlage', async (code) => {
    const b = bestand([position('neu', code, 21_419, 'wohnflaeche')]);
    const rechtsgrundlage = code === 'nutzerwechselgebuehr'
      ? '§ 1 Abs. 2 Nr. 1 BetrKV, BGH, Urteil vom 14.11.2007 – VIII ZR 19/07' : '§ 1 Abs. 1 BetrKV';
    b.kostenart = [...b.kostenart, { id: code, code, bezeichnung: code, benutzer_id: null, umlagefaehigkeit: 'nein', klaerungshinweis: null, rechtsgrundlage }];
    expect((await gruende(b)).find((g) => g.art === 'nicht_umlagefaehig_verteilt')).toMatchObject({
      kostenart_code: code, schluessel: 'wohnflaeche', nie_umlagefaehig: true,
      rechtsgrundlage: { text: rechtsgrundlage, pruefstatus: 'ungeprueft', geprueft: false },
    });
  });

  it('weggedrueckt haelt sie nicht an, und sie wird verteilt', async () => {
    const b = instandhaltung('wohnflaeche');
    const db = datenbank(b);
    const antwort = await bestaetigeUmlage(db, 'reparatur');
    expect(antwort).toMatchObject({ ok: true, id: 'reparatur', beleg_id: 'rechnung' });
    const befund = await ladeUndRechne(db, 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    expect(befund.abrechnung.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0)).toBe(50_000);
  });

  it('wegdruecken geht nur bei einer Kostenart, die nie umlagefaehig ist', async () => {
    const b = bestand([position('muell', 'muellbeseitigung', 90_000, 'einheiten')]);
    expect(await bestaetigeUmlage(datenbank(b), 'muell')).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
  });

  it('wegdruecken geht nicht an einer Zeile, die gar nicht verteilt wird', async () => {
    const antwort = await bestaetigeUmlage(datenbank(instandhaltung('nicht_umlagefaehig')), 'reparatur');
    expect(antwort).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
  });

  /* Befund aus der Durchsicht: bestaetigt, dann auf „nicht umlagefaehig“,
     dann versehentlich zurueck auf Wohnflaeche. Die Bestaetigung galt dem
     Schluessel von vorher und haelt jetzt wieder an. */
  it('ein Schluesselwechsel nimmt die Bestaetigung zurueck', async () => {
    const b = instandhaltung('wohnflaeche', { umlage_bestaetigt_am: '2026-10-05T10:00:00Z' });
    const db = datenbank(b);
    expect(await gruende(b)).toEqual([]);
    await aenderePosition(db, 'reparatur', { umlagefaehig: false });
    await aenderePosition(db, 'reparatur', { umlageschluessel: 'wohnflaeche' });
    expect((await gruende(b)).map((g) => g.art)).toContain('nicht_umlagefaehig_verteilt');
  });

  it('eine Kostenart mit Klaerungsbedarf haelt nicht an', async () => {
    const b = bestand([position('hw', 'hauswart', 30_000, 'wohnflaeche')]);
    expect(await gruende(b)).toEqual([]);
  });
});

describe('Die Zeilen der Abrechnung tragen Umlagefaehigkeit und Pruefhinweis (#670)', () => {
  it('der Hinweis aus dem Katalog an der Zeile mit Klaerungsbedarf, null an den uebrigen', async () => {
    const b = bestand([
      position('hw', 'hauswart', 30_000, 'wohnflaeche'),
      position('reparatur', 'instandhaltung', 50_000, 'wohnflaeche', { umlage_bestaetigt_am: '2026-10-05T10:00:00Z' }),
    ]);
    const liste = await ladeEntwuerfe(datenbank(b));
    if (!liste.ok) throw new Error(liste.meldung);
    const zeilen = liste.entwuerfe.find((e) => e.jahr === 2025)!.positionen;
    const hw = zeilen.find((z) => z.id === 'hw')!;
    expect(hw.kostenart_umlagefaehigkeit).toBe('klaerung_erforderlich');
    expect(hw.pruefhinweis).toEqual({
      text: 'Umlagefähig ist nur der Anteil für Hauswartstätigkeiten.', rechtsgrundlage: '§ 2 Nr. 14 BetrKV', geprueft: false,
    });
    const reparatur = zeilen.find((z) => z.id === 'reparatur')!;
    expect(reparatur.kostenart_umlagefaehigkeit).toBe('nein');
    expect(reparatur.pruefhinweis).toBeNull();
    expect(reparatur.umlage_bestaetigt_am).toBe('2026-10-05T10:00:00Z');
  });
});

// --- ADR 0433: was der Mietvertrag nicht vereinbart, wird gefragt ------------

describe('Nicht vereinbarte Umlage (ADR 0433)', () => {
  // Wohnflaeche A 80, B 60, Laden 60, zusammen 200 m².
  // Grundsteuer 200,00 €: A 80,00, B 60,00, Laden 60,00 €.
  // Muell 1.000,00 €: A 400,00, B 300,00, Laden 300,00 €.
  const mitVereinbarung = (art: string | null, zeilen: Zeile[] = []) => {
    const b = bestand([
      position('steuer', 'grundsteuer', 20_000, 'wohnflaeche'),
      position('muell', 'muellbeseitigung', 100_000, 'wohnflaeche'),
    ]);
    b.mietverhaeltnis = b.mietverhaeltnis.map((m) => (m.id === 'mv-b' ? { ...m, umlagevereinbarung: art } : m));
    b.mietverhaeltnis_kostenart = zeilen;
    return b;
  };
  const vertrag = (code: string): Zeile => ({ mietverhaeltnis_id: 'mv-b', kostenart_id: code, quelle: 'vertrag', umlegen: true });
  const antwort = (code: string, umlegen: boolean): Zeile => ({
    mietverhaeltnis_id: 'mv-b', kostenart_id: code, quelle: 'vermieter', umlegen, beantwortet_am: '2026-10-28T00:00:00Z',
  });

  it('eine Einzelliste ohne Muell haelt an und nennt den Muell', async () => {
    expect(await gruende(mitVereinbarung('einzeln', [vertrag('grundsteuer')]))).toContainEqual({
      art: 'umlage_nicht_vereinbart', mietverhaeltnis: 'mv-b', vereinbarung: 'einzeln', kostenart_codes: ['muellbeseitigung'],
    });
  });

  it('keine Umlage fragt beide Kostenarten', async () => {
    expect((await gruende(mitVereinbarung('keine'))).find((g) => g.art === 'umlage_nicht_vereinbart'))
      .toMatchObject({ vereinbarung: 'keine', kostenart_codes: ['grundsteuer', 'muellbeseitigung'] });
  });

  it('pauschal und unbekannt halten nicht an', async () => {
    for (const art of ['pauschal', null]) {
      expect((await gruende(mitVereinbarung(art))).map((g) => g.art)).not.toContain('umlage_nicht_vereinbart');
    }
  });

  it('„nicht umlegen“: B traegt den Muell nicht, der Vermieter traegt seinen Anteil, A zahlt nicht mehr', async () => {
    const befund = await ladeUndRechne(datenbank(mitVereinbarung('einzeln', [vertrag('grundsteuer'), antwort('muellbeseitigung', false)])), 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    const je = new Map(befund.abrechnung.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m]));
    // B: nur die Grundsteuer, 60,00 €. A: 80,00 + 400,00 € wie ohne Antwort.
    expect(je.get('mv-b')!.summeCent).toBe(6_000);
    expect(je.get('mv-a')!.summeCent).toBe(48_000);
    expect(je.get('mv-b')!.zeilen.find((z) => z.kostenzeileId === 'muell')).toMatchObject({ anteilCent: 0, nichtUmgelegtCent: 30_000 });
    expect(befund.abrechnung.vermieterCent).toBe(30_000);
  });

  it('„umlegen“: B traegt den Muell wie ohne Vertrag', async () => {
    const befund = await ladeUndRechne(datenbank(mitVereinbarung('einzeln', [vertrag('grundsteuer'), antwort('muellbeseitigung', true)])), 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    expect(befund.abrechnung.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'mv-b')!.summeCent).toBe(36_000);
    expect(befund.abrechnung.vermieterCent).toBe(0);
  });

  it('ein uebernommener Vertrag ohne bekannte Vereinbarung gibt einen Hinweis und haelt nicht an', async () => {
    const b = mitVereinbarung(null);
    b.mietverhaeltnis = b.mietverhaeltnis.map((m) => (m.id === 'mv-b' ? { ...m, beleg_id: 'vertrag' } : m));
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025);
    if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
    expect(befund.hinweise_abrechnung).toContainEqual(expect.objectContaining({
      art: 'umlagevereinbarung_unbekannt', kennung: 'umlagevereinbarung_unbekannt', mietverhaeltnisse: ['mv-b'],
    }));
  });
});
