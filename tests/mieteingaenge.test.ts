// Das Fenster „Mieteingänge“ am Server. ADR 0458, ADR 0466, Migration 0151, Issue #1539.
//
// Gemessen gegen einen Nachbau der Datenbank, der die Filter der Abfragen
// anwendet und schreibt; gerechnet wird mit dem echten Kern. Das Haus hat
// eine Wohnung mit 800 € Kaltmiete und 200 € Vorauszahlung je Monat,
// Kalenderjahr. Die Zugriffsregel der Tabelle prueft tests/isolation.test.ts
// gegen eine eingespielte Datenbank, nur in der CI.

import { describe, expect, it } from 'vitest';
import { ladeMieteingaenge, setzeMieteingaenge } from '@/lib/server/mieteingang';
import { ladeFinanzuebersicht, setzeMietbestaetigung } from '@/lib/server/finanzen';
import { ladeZahlungen } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet und schreibt, auch `upsert`. */
function datenbank(tabellen: Record<string, Zeile[]>) {
  let naechste = 1;
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let schreiben: { art: 'update' | 'insert' | 'delete' | 'upsert'; werte: unknown; konflikt?: string[] } | null = null;
      const ausfuehren = () => {
        if (!schreiben) return { data: zeilen, error: null };
        if (schreiben.art === 'update') {
          for (const z of zeilen) Object.assign(z, schreiben.werte);
          return { data: zeilen, error: null };
        }
        if (schreiben.art === 'delete') {
          for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
          return { data: zeilen, error: null };
        }
        const werte = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte]) as Zeile[];
        const neu: Zeile[] = [];
        for (const w of werte) {
          const da = schreiben.art === 'upsert'
            ? alle.find((z) => schreiben!.konflikt!.every((s) => z[s] === w[s]))
            : undefined;
          if (da) Object.assign(da, w);
          else { const z = { id: `neu-${naechste++}`, ...w }; alle.push(z); neu.push(z); }
        }
        return { data: neu, error: null };
      };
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
        update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
        insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
        upsert: (werte: unknown, o: { onConflict: string }) => {
          schreiben = { art: 'upsert', werte, konflikt: o.onConflict.split(',') };
          return kette;
        },
        delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
        maybeSingle: async () => ({ data: (ausfuehren().data as Zeile[])[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, tabellen };
}

function bestand(teile: { zahlung?: Zeile[]; miete_monat?: Zeile[]; mietverhaeltnis?: Zeile[] } = {}): Record<string, Zeile[]> {
  return {
    objekt: [
      { id: 'haus', bezeichnung: 'Haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' },
    ],
    einheit: [
      { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '70', wird_vermietet: true, nutzungsart: 'wohnen' },
      { id: 'og', objekt_id: 'haus', bezeichnung: 'OG', wohnflaeche_m2: '70', wird_vermietet: false, nutzungsart: 'wohnen' },
    ],
    mietverhaeltnis: teile.mietverhaeltnis ?? [
      { id: 'mv', einheit_id: 'eg', beginn: '2020-01-01', ende: null, beleg_id: null },
      // Selbst bewohnt: die Wohnung wird nicht vermietet und zaehlt nicht.
      { id: 'mv-og', einheit_id: 'og', beginn: '2020-01-01', ende: null, beleg_id: null },
    ],
    mietverhaeltnis_mieter: [{ id: 'mm', mietverhaeltnis_id: 'mv', mieter_id: 'm', rolle: 'hauptmieter', reihenfolge: 0 }],
    mieter: [{ id: 'm', vorname: 'Erika', nachname: 'Muster' }],
    kaltmiete_zeitraum: [{ id: 'k', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', betrag_cent: 80_000 }],
    vorauszahlung_zeitraum: [{
      id: 'v', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', betriebskosten_cent: 20_000, heizkosten_cent: 0,
    }],
    zahlung: teile.zahlung ?? [],
    miete_monat: teile.miete_monat ?? [],
  };
}

const HEUTE = '2026-11-10';
const JETZT = new Date('2026-11-10T09:30:00Z');

async function lies(d: ReturnType<typeof datenbank>, heute = HEUTE) {
  const r = await ladeMieteingaenge(d.angemeldet, heute);
  if (!r.ok) throw new Error(r.meldung);
  return r;
}

describe('ladeMieteingaenge', () => {
  it('liefert die Monate des laufenden Jahres mit Objekt, Wohnung, Mieter und Soll, ohne selbst bewohnte Wohnung', async () => {
    const r = await lies(datenbank(bestand()));
    expect(r.heute).toBe(HEUTE);
    expect(r.zeilen.map((z) => z.monat)).toEqual([
      '2026-12', '2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04', '2026-03', '2026-02', '2026-01',
    ]);
    expect(r.zeilen[1]).toEqual({
      mietverhaeltnis_id: 'mv', monat: '2026-11', objekt_id: 'haus', objekt: 'Haus', einheit_id: 'eg', einheit: 'EG',
      mieter: 'Erika Muster', soll_cent: 100_000, faellig: true, bezahlt: false, bank_am: null, von_hand: false,
      aus_jahresbestaetigung: false, geaendert_am: null,
    });
    expect(r.zeilen[0]).toMatchObject({ monat: '2026-12', faellig: false });
  });

  it('ohne jeden Eingang: die Kachel sagt „nichts bekannt“', async () => {
    const r = await lies(datenbank(bestand()));
    expect(r.kachel).toEqual({ monat: '2026-11', erwartet: 1, eingegangen: null, bestaetigt_am: null });
  });

  it('bis zum dritten Werktag gilt die Kachel dem Vormonat', async () => {
    const r = await lies(datenbank(bestand()), '2026-11-04');
    expect(r.kachel?.monat).toBe('2026-10');
  });

  it('liest eine Jahresbestaetigung „vollständig“ als bezahlte Monate bis zu ihrem Tag', async () => {
    const r = await lies(datenbank(bestand({ zahlung: [{
      id: 'j', mietverhaeltnis_id: 'mv', datum: '2026-12-31', art: 'vermieter_bestaetigt', umfang: 'miete',
      betrag_cent: 1_000_000, miete_vollstaendig: true, miete_bestaetigt_bis: '2026-10-31',
    }] })));
    const bezahlt = r.zeilen.filter((z) => z.bezahlt).map((z) => z.monat);
    expect(bezahlt).toHaveLength(10);
    expect(bezahlt[0]).toBe('2026-10');
    expect(r.zeilen.find((z) => z.monat === '2026-10')).toMatchObject({ von_hand: true, aus_jahresbestaetigung: true, geaendert_am: null });
    expect(r.kachel).toEqual({ monat: '2026-11', erwartet: 1, eingegangen: null, bestaetigt_am: null });
  });

  it('zeigt eine Einzelzahlung als ueberwiesen, ohne Knopf', async () => {
    const r = await lies(datenbank(bestand({ zahlung: [{
      id: 'b', mietverhaeltnis_id: 'mv', datum: '2026-11-02', art: 'miete', umfang: 'vorauszahlung', betrag_cent: 100_000,
    }] })));
    expect(r.zeilen.find((z) => z.monat === '2026-11')).toMatchObject({ bezahlt: true, bank_am: '2026-11-02', von_hand: false });
    expect(r.kachel).toMatchObject({ eingegangen: 1, bestaetigt_am: null });
  });
});

describe('setzeMieteingaenge', () => {
  it('Sollwert aus dem Issue: ein Klick im Oktober gilt sofort und nach dem Neuladen, ein zweiter nimmt ihn zurueck', async () => {
    const d = datenbank(bestand());
    const heute = '2026-10-20';
    const r = await setzeMieteingaenge(d.angemeldet, { monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-10' }], bezahlt: true }, heute, JETZT);
    if (!r.ok) throw new Error(r.meldung);
    expect(d.tabellen.miete_monat).toEqual([expect.objectContaining({
      benutzer_id: 'nutzer-1', mietverhaeltnis_id: 'mv', monat: '2026-10-01', bezahlt: true, geaendert_am: JETZT.toISOString(),
    })]);
    expect(r.kachel).toEqual({ monat: '2026-10', erwartet: 1, eingegangen: 1, bestaetigt_am: '2026-11-10' });
    const neu = await lies(d, heute);
    expect(neu.zeilen.find((z) => z.monat === '2026-10')).toMatchObject({ bezahlt: true, von_hand: true, geaendert_am: '2026-11-10' });

    const zurueck = await setzeMieteingaenge(d.angemeldet, { monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-10' }], bezahlt: false }, heute, JETZT);
    if (!zurueck.ok) throw new Error(zurueck.meldung);
    expect(d.tabellen.miete_monat).toHaveLength(1);
    expect(d.tabellen.miete_monat[0]).toMatchObject({ bezahlt: false });
    expect(zurueck.kachel).toMatchObject({ eingegangen: null, bestaetigt_am: null });
  });

  it('setzt mehrere Monate auf einmal, doppelte zaehlen einmal, auch einen kommenden', async () => {
    const d = datenbank(bestand());
    const r = await setzeMieteingaenge(d.angemeldet, {
      monate: [
        { mietverhaeltnis_id: 'mv', monat: '2026-11' },
        { mietverhaeltnis_id: 'mv', monat: '2026-12' },
        { mietverhaeltnis_id: 'mv', monat: '2026-11' },
      ],
      bezahlt: true,
    }, HEUTE, JETZT);
    if (!r.ok) throw new Error(r.meldung);
    expect(d.tabellen.miete_monat.map((z) => z.monat)).toEqual(['2026-11-01', '2026-12-01']);
  });

  it('nimmt einen Monat aus einer Jahresbestaetigung zurueck, ohne die anderen', async () => {
    const d = datenbank(bestand({ zahlung: [{
      id: 'j', mietverhaeltnis_id: 'mv', datum: '2026-12-31', art: 'vermieter_bestaetigt', umfang: 'miete',
      betrag_cent: 1_000_000, miete_vollstaendig: true, miete_bestaetigt_bis: '2026-10-31',
    }] }));
    const r = await setzeMieteingaenge(d.angemeldet, { monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-03' }], bezahlt: false }, HEUTE, JETZT);
    if (!r.ok) throw new Error(r.meldung);
    expect(r.zeilen.find((z) => z.monat === '2026-03')).toMatchObject({ bezahlt: false, aus_jahresbestaetigung: false });
    expect(r.zeilen.find((z) => z.monat === '2026-04')).toMatchObject({ bezahlt: true, aus_jahresbestaetigung: true });
    expect(d.tabellen.zahlung).toHaveLength(1);
  });

  it('sagt ab, was nicht passt, und schreibt dann nichts', async () => {
    const d = datenbank(bestand());
    const setze = (eingabe: unknown) => setzeMieteingaenge(d.angemeldet, eingabe as never, HEUTE, JETZT);
    const ohneBezahlt = await setze({ monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-10' }] });
    expect(!ohneBezahlt.ok && [ohneBezahlt.kennung, ohneBezahlt.feld]).toEqual(['angaben_unvollstaendig', 'bezahlt']);
    const leer = await setze({ monate: [], bezahlt: true });
    expect(!leer.ok && leer.feld).toBe('monate');
    const keinMonat = await setze({ monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-13' }], bezahlt: true });
    expect(!keinMonat.ok && keinMonat.kennung).toBe('angaben_unvollstaendig');
    const fremd = await setze({ monate: [{ mietverhaeltnis_id: 'gibt-es-nicht', monat: '2026-10' }], bezahlt: true });
    expect(!fremd.ok && fremd.kennung).toBe('gibt_es_nicht_mehr');
    // Das Vorjahr endete vor der Einfuehrung, aber der vorige Zeitraum darf gesetzt werden.
    const vorjahr = await setze({ monate: [{ mietverhaeltnis_id: 'mv', monat: '2025-12' }], bezahlt: true });
    expect(vorjahr.ok).toBe(true);
    d.tabellen.miete_monat.length = 0;
    const zuAlt = await setze({ monate: [{ mietverhaeltnis_id: 'mv', monat: '2024-12' }], bezahlt: true });
    expect(!zuAlt.ok && zuAlt.kennung).toBe('nicht_im_zeitraum');
    const zuWeit = await setze({ monate: [{ mietverhaeltnis_id: 'mv', monat: '2027-01' }], bezahlt: true });
    expect(!zuWeit.ok && zuWeit.kennung).toBe('nicht_im_zeitraum');
    // Ganz oder gar nicht: ein gueltiger und ein ungueltiger Monat schreiben nichts.
    const gemischt = await setze({
      monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-10' }, { mietverhaeltnis_id: 'mv', monat: '2027-02' }], bezahlt: true,
    });
    expect(gemischt.ok).toBe(false);
    expect(d.tabellen.miete_monat).toEqual([]);
  });

  it('sagt ab fuer einen Monat vor dem Einzug', async () => {
    const d = datenbank(bestand({ mietverhaeltnis: [{ id: 'mv', einheit_id: 'eg', beginn: '2026-05-15', ende: null, beleg_id: null }] }));
    const r = await setzeMieteingaenge(d.angemeldet, { monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-04' }], bezahlt: true }, HEUTE, JETZT);
    expect(!r.ok && r.kennung).toBe('nicht_im_zeitraum');
    const mai = await setzeMieteingaenge(d.angemeldet, { monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-05' }], bezahlt: true }, HEUTE, JETZT);
    expect(mai.ok).toBe(true);
  });
});

describe('Finanzen und Schritt Kosten lesen die Monate (ADR 0466, Punkte 7 und 8)', () => {
  const klick = (monat: string, bezahlt = true): Zeile => ({
    id: `k-${monat}`, mietverhaeltnis_id: 'mv', monat: `${monat}-01`, bezahlt, geaendert_am: '2026-11-10T09:30:00Z',
  });

  it('die Finanzen zaehlen die bezahlten Monate gegen das Soll bis heute', async () => {
    const d = datenbank(bestand({ miete_monat: ['2026-01', '2026-02', '2026-03'].map((m) => klick(m)) }));
    const r = await ladeFinanzuebersicht(d.angemeldet, 2026, '2026-04-20');
    if (!r.ok) throw new Error(r.meldung);
    const haus = r.objekte[0];
    expect(haus.kennzahlen.istCent).toBe(300_000);
    expect(haus.kennzahlen.sollBisHeuteCent).toBe(400_000);
    expect(haus.kennzahlen.abweichungVomSollCent).toBe(-100_000);
  });

  it('ein zurueckgenommener Monat schlaegt die Jahresbestaetigung auch in den Finanzen', async () => {
    const d = datenbank(bestand());
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, '2026-03-01');
    d.tabellen.miete_monat.push(klick('2025-06', false));
    const r = await ladeFinanzuebersicht(d.angemeldet, 2025, '2026-03-01');
    if (!r.ok) throw new Error(r.meldung);
    expect(r.objekte[0].kennzahlen.abweichungVomSollCent).toBe(-100_000);
  });

  it('der Schritt Kosten nimmt die Vorauszahlung nur aus einem ganz bezahlten Jahr', async () => {
    const alle = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => klick(`2025-${m}`));
    const ganz = datenbank(bestand({ miete_monat: alle }));
    const a = await ladeZahlungen(ganz.angemeldet, 'haus', 2025);
    if (!a.ok) throw new Error(a.meldung);
    expect(a.mietverhaeltnisse[0]).toMatchObject({ ist_cent: 240_000, stand: 'vollstaendig', vorauszahlung_aus_miete: true });

    const ohneDezember = datenbank(bestand({ miete_monat: alle.slice(0, 11) }));
    const b = await ladeZahlungen(ohneDezember.angemeldet, 'haus', 2025);
    if (!b.ok) throw new Error(b.meldung);
    expect(b.mietverhaeltnisse[0]).toMatchObject({ ist_cent: null, stand: 'offen', vorauszahlung_aus_miete: false });
  });

  it('der Schritt Kosten liest eine zurueckgenommene Jahresbestaetigung nicht mehr als ganz bezahlt', async () => {
    const d = datenbank(bestand());
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, '2026-03-01');
    d.tabellen.miete_monat.push(klick('2025-12', false));
    const z = await ladeZahlungen(d.angemeldet, 'haus', 2025);
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0]).toMatchObject({ ist_cent: null, vorauszahlung_aus_miete: false });
  });
});
