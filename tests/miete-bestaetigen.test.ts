// Die gezahlte Miete in den Finanzen bestaetigen. ADR 0399, Migration 0140, #702 Punkt 1.
//
// Gemessen am Server gegen einen Nachbau der Datenbank, der die Filter der
// Abfragen anwendet und schreibt; gerechnet wird mit dem echten Rechenkern.
// Das Haus hat eine Wohnung mit 800 Euro Kaltmiete und 200 Euro Vorauszahlung
// je Monat, Kalenderjahr. Die Datenbanktests dazu (Index je Umfang, die
// Pruefregeln aus 0140) laufen nur in der CI, gegen eine eingespielte
// Datenbank; hier steht, was der Server schreibt und liest.

import { describe, expect, it } from 'vitest';
import { ladeFinanzuebersicht, setzeMietbestaetigung } from '@/lib/server/finanzen';
import { ladeZahlungen, setzeZahlung } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet und schreibt. */
function datenbank(tabellen: Record<string, Zeile[]>) {
  let naechste = 1;
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let schreiben: { art: 'update' | 'insert' | 'delete'; werte: unknown } | null = null;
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

/** Die im Schritt Kosten bestaetigte Vorauszahlung 2025, "vollstaendig gezahlt". */
const vorschuss2025: Zeile = {
  id: 'vz-2025', mietverhaeltnis_id: 'mv', datum: '2025-12-31', art: 'vermieter_bestaetigt', betrag_cent: 240_000,
  umfang: 'vorauszahlung', vorauszahlung_vollstaendig: true, miete_vollstaendig: false, miete_bestaetigt_bis: null,
};

function bestand(zahlung: Zeile[] = []): Record<string, Zeile[]> {
  return {
    objekt: [
      { id: 'haus', bezeichnung: 'Haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' },
      { id: 'anderes', bezeichnung: 'Anderes', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' },
    ],
    einheit: [
      { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '70', wird_vermietet: true, nutzungsart: 'wohnen' },
      { id: 'fremd', objekt_id: 'anderes', bezeichnung: 'OG', wohnflaeche_m2: '50', wird_vermietet: true, nutzungsart: 'wohnen' },
    ],
    mietverhaeltnis: [
      { id: 'mv', einheit_id: 'eg', beginn: '2020-01-01', ende: null, beleg_id: null },
      { id: 'mv-fremd', einheit_id: 'fremd', beginn: '2020-01-01', ende: null, beleg_id: null },
    ],
    kaltmiete_zeitraum: [{ id: 'k', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', betrag_cent: 80_000 }],
    vorauszahlung_zeitraum: [{
      id: 'v', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', betriebskosten_cent: 20_000, heizkosten_cent: 0,
    }],
    zahlung,
  };
}

const NACH_2025 = '2026-03-01';

async function finanzen(d: ReturnType<typeof datenbank>, jahr = 2025, heute = NACH_2025) {
  const r = await ladeFinanzuebersicht(d.angemeldet, jahr, heute);
  if (!r.ok) throw new Error(r.meldung);
  return r.objekte.find((o) => o.objekt_id === 'haus')!;
}

describe('Der Fall aus #702: nur die Vorauszahlung ist bestaetigt', () => {
  it('steht nicht mehr 9.600 Euro unter Soll; die Kaltmiete ist nicht erfasst, und gefragt wird nach der Miete', async () => {
    const haus = await finanzen(datenbank(bestand([{ ...vorschuss2025 }])));
    expect(haus.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(haus.kennzahlen.sollBisHeuteCent).toBe(240_000);
    expect(haus.kennzahlen.kaltmieteNichtErfasstCent).toBe(960_000);
    expect(haus.miete_nicht_bestaetigt).toEqual([{
      mietverhaeltnis_id: 'mv', einheit_id: 'eg', einheit: 'EG', mieter: null, beginn: '2020-01-01', ende: null,
      bestaetigt_bis: null, vorauszahlung_bestaetigt: true,
    }]);
    expect(haus.miete_bestaetigung_bis).toBe('2025-12-31');
  });
});

describe('setzeMietbestaetigung', () => {
  it('schreibt "vollstaendig gezahlt" als eigene Zeile neben der Vorauszahlung', async () => {
    const d = datenbank(bestand([{ ...vorschuss2025 }]));
    const r = await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(d.tabellen.zahlung).toHaveLength(2);
    expect(d.tabellen.zahlung.find((z) => z.id === 'vz-2025')).toMatchObject({ umfang: 'vorauszahlung', betrag_cent: 240_000 });
    expect(d.tabellen.zahlung.find((z) => z.umfang === 'miete')).toMatchObject({
      mietverhaeltnis_id: 'mv', datum: '2025-12-31', art: 'vermieter_bestaetigt', miete_vollstaendig: true,
      miete_bestaetigt_bis: '2025-12-31', vorauszahlung_vollstaendig: false,
      // Nur zur Auskunft: das Soll beim Bestaetigen, 12 x 1.000 Euro.
      betrag_cent: 1_200_000,
    });
    const haus = r.objekte.find((o) => o.objekt_id === 'haus')!;
    expect(haus.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(haus.kennzahlen.sollBisHeuteCent).toBe(1_200_000);
    expect(haus.kennzahlen.kaltmieteNichtErfasstCent).toBe(0);
    expect(haus.miete_nicht_bestaetigt).toEqual([]);
  });

  it('ein zweites Bestaetigen aendert dieselbe Zeile, ein Betrag ersetzt den Vermerk', async () => {
    const d = datenbank(bestand());
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    const r = await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', betrag_cent: 1_100_000 }, NACH_2025);
    expect(d.tabellen.zahlung).toHaveLength(1);
    expect(d.tabellen.zahlung[0]).toMatchObject({ miete_vollstaendig: false, betrag_cent: 1_100_000 });
    if (!r.ok) throw new Error(r.meldung);
    expect(r.objekte.find((o) => o.objekt_id === 'haus')!.kennzahlen.abweichungVomSollCent).toBe(-100_000);
  });

  it('nimmt mit betrag_cent null nur die Miete zurueck, nie die Vorauszahlung', async () => {
    const d = datenbank(bestand([{ ...vorschuss2025 }]));
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', betrag_cent: null }, NACH_2025);
    expect(d.tabellen.zahlung.map((z) => z.id)).toEqual(['vz-2025']);
  });

  it('bestaetigt im laufenden Jahr bis zum Ende des laufenden Monats', async () => {
    const d = datenbank(bestand());
    const r = await setzeMietbestaetigung(d.angemeldet, 'haus', 2026, { mietverhaeltnis_id: 'mv', vollstaendig: true }, '2026-10-18');
    expect(d.tabellen.zahlung[0]).toMatchObject({ datum: '2026-12-31', miete_bestaetigt_bis: '2026-10-31', betrag_cent: 1_000_000 });
    if (!r.ok) throw new Error(r.meldung);
    const haus = r.objekte.find((o) => o.objekt_id === 'haus')!;
    expect(haus.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(haus.miete_nicht_bestaetigt).toEqual([]);
    // Seit ADR 0466, Punkt 5 (Lasse, 2026-11-04) gilt „vollständig“ fuer jeden
    // Monat bis `miete_bestaetigt_bis` und nicht weiter: der November ist nicht
    // bezahlt, bis ihn jemand bestaetigt. Bis dahin galt sie im laufenden Jahr
    // bis heute (Festlegung vom 2026-10-18), und die Zeile kam erst nach dem
    // Jahr wieder.
    const november = await finanzen(d, 2026, '2026-11-20');
    expect(november.miete_nicht_bestaetigt?.map((m) => m.bestaetigt_bis)).toEqual(['2026-10-31']);
    expect(november.kennzahlen.abweichungVomSollCent).toBe(-100_000);
    const danach = await finanzen(d, 2026, '2027-01-05');
    expect(danach.miete_nicht_bestaetigt?.map((m) => m.bestaetigt_bis)).toEqual(['2026-10-31']);
  });

  it('lehnt ab, was nicht passt', async () => {
    const d = datenbank(bestand());
    const beides = await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true, betrag_cent: 5 }, NACH_2025);
    expect(!beides.ok && beides.kennung).toBe('angaben_unvollstaendig');
    const nichts = await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv' }, NACH_2025);
    expect(!nichts.ok && nichts.kennung).toBe('angaben_unvollstaendig');
    const negativ = await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', betrag_cent: -1 }, NACH_2025);
    expect(!negativ.ok && negativ.kennung).toBe('kein_betrag');
    const fremd = await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv-fremd', vollstaendig: true }, NACH_2025);
    expect(!fremd.ok && fremd.kennung).toBe('nicht_in_diesem_objekt');
    const kuenftig = await setzeMietbestaetigung(d.angemeldet, 'haus', 2027, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    expect(!kuenftig.ok && kuenftig.kennung).toBe('nicht_im_zeitraum');
    const weg = await setzeMietbestaetigung(d.angemeldet, 'nicht-da', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    expect(!weg.ok && weg.kennung).toBe('gibt_es_nicht_mehr');
    expect(d.tabellen.zahlung).toEqual([]);
  });
});

describe('Der Schritt Kosten liest die bestaetigte Miete (ADR 0399, Punkt 5)', () => {
  it('zeigt die Vorauszahlung als gezahlt, wenn die ganze Miete vollstaendig bestaetigt ist', async () => {
    const d = datenbank(bestand());
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    const z = await ladeZahlungen(d.angemeldet, 'haus', 2025);
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0]).toMatchObject({
      soll_cent: 240_000, ist_cent: 240_000, stand: 'vollstaendig', vollstaendig: true, vorauszahlung_aus_miete: true,
    });
  });

  it('nimmt einen Betrag der Miete nur, wenn er das ganze Jahr in Monaten bezahlt, und ein "bis heute" nicht', async () => {
    // Seit ADR 0466, Punkte 5 und 8 (Lasse, 2026-11-04): ein Betrag wird vom
    // aeltesten Monat an aufgefuellt. 12.000 € bei 1.000 € Gesamtmiete im Monat
    // bezahlen jeden Monat des Jahres, und dann gilt die Vorauszahlung aus der
    // Miete. Bis dahin zaehlte ein Betrag hier nie.
    const betrag = datenbank(bestand());
    await setzeMietbestaetigung(betrag.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', betrag_cent: 1_200_000 }, NACH_2025);
    const a = await ladeZahlungen(betrag.angemeldet, 'haus', 2025);
    if (!a.ok) throw new Error(a.meldung);
    expect(a.mietverhaeltnisse[0]).toMatchObject({ ist_cent: 240_000, stand: 'vollstaendig', vorauszahlung_aus_miete: true });

    // 11.000 € bezahlen Januar bis November; der Dezember fehlt, also fragt der Schritt Kosten.
    const elf = datenbank(bestand());
    await setzeMietbestaetigung(elf.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', betrag_cent: 1_100_000 }, NACH_2025);
    const c = await ladeZahlungen(elf.angemeldet, 'haus', 2025);
    if (!c.ok) throw new Error(c.meldung);
    expect(c.mietverhaeltnisse[0]).toMatchObject({ ist_cent: null, stand: 'offen', vorauszahlung_aus_miete: false });

    const laufend = datenbank(bestand());
    await setzeMietbestaetigung(laufend.angemeldet, 'haus', 2026, { mietverhaeltnis_id: 'mv', vollstaendig: true }, '2026-10-18');
    const b = await ladeZahlungen(laufend.angemeldet, 'haus', 2026);
    if (!b.ok) throw new Error(b.meldung);
    expect(b.mietverhaeltnisse[0]).toMatchObject({ ist_cent: null, vorauszahlung_aus_miete: false });
  });

  it('eine eigene Angabe im Schritt Kosten geht vor und laesst die Miete stehen', async () => {
    const d = datenbank(bestand());
    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    const z = await setzeZahlung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', ist_cent: 200_000 });
    if (!z.ok) throw new Error(z.meldung);
    expect(z.mietverhaeltnisse[0]).toMatchObject({ ist_cent: 200_000, vorauszahlung_aus_miete: false });
    expect(d.tabellen.zahlung).toHaveLength(2);
    expect(d.tabellen.zahlung.find((x) => x.umfang === 'miete')).toMatchObject({ miete_vollstaendig: true });
    // Die Finanzen halten weiter die Miete gegen das Soll, nicht den Vorschuss.
    const haus = await finanzen(d);
    expect(haus.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(haus.kennzahlen.istCent).toBe(1_200_000);
  });
});

describe('Die Finanzen unter der Annahme „alles bezahlt“ (#1234)', () => {
  it('liefert je Haus und in der Summe die Werte unter der Annahme mit, und null ohne Unterschied', async () => {
    const d = datenbank(bestand([{ ...vorschuss2025 }]));
    const r = await ladeFinanzuebersicht(d.angemeldet, 2025, NACH_2025);
    if (!r.ok) throw new Error(r.meldung);
    const haus = r.objekte.find((o) => o.objekt_id === 'haus')!;
    // Nur die Vorauszahlung ist bestaetigt: angenommen wird die Kaltmiete des Jahres.
    expect(haus.unter_annahme?.kennzahlen.istCent).toBe(1_200_000);
    expect(haus.unter_annahme?.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(haus.unter_annahme?.angenommenAb).toBe('2025-01-01');
    expect(r.gesamt_unter_annahme?.kennzahlen.istCent).toBe(1_200_000);
    expect(r.gesamt_unter_annahme?.angenommenAb).toBe('2025-01-01');
    // Der bestaetigte Stand bleibt daneben, wie er ist.
    expect(haus.kennzahlen.istCent).toBe(240_000);

    await setzeMietbestaetigung(d.angemeldet, 'haus', 2025, { mietverhaeltnis_id: 'mv', vollstaendig: true }, NACH_2025);
    const danach = await ladeFinanzuebersicht(d.angemeldet, 2025, NACH_2025);
    if (!danach.ok) throw new Error(danach.meldung);
    expect(danach.objekte.find((o) => o.objekt_id === 'haus')!.unter_annahme).toBeNull();
    expect(danach.gesamt_unter_annahme).toBeNull();
  });
});
