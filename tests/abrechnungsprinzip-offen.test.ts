// Das Abrechnungsprinzip ist „noch offen“, bis der Vermieter es waehlt
// (ADR 0353, Issue #1044).
//
// Bis hierher stand jedes Haus aus einem Vertrag still auf „Wann bezahlt
// wurde“: die Spalte hatte den Vorgabewert `abfluss`. Jetzt darf sie leer
// sein, und leer heisst weder Abfluss noch Leistung.
//
// Drei Ebenen wie in leistungsprinzip.test.ts: die Auswahl der Zeilen (rein),
// der Anschluss an `ladeUndRechne` und an die Entwurfsliste gegen einen
// Nachbau der Datenbank, und die Antwort auf das Hindernis. Dass ein Haus aus
// einem Vertrag ohne Prinzip entsteht, prueft tests/uebernahme.test.ts gegen
// die Datenbank.

import { describe, expect, it } from 'vitest';
import { belegImAbrechnungszeitraum, ladeUndRechne, zeilenDerAbrechnung } from '@/lib/server/abrechnung';
import { setzeAbrechnungsprinzip } from '@/lib/server/abrechnungsprinzip';
import { ladeEntwuerfe } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

type Zeile = Record<string, unknown>;

const J2024 = { von: '2024-01-01', bis: '2024-12-31' };
const VERSICHERT = { von: '2024-07-01', bis: '2025-06-30' };

const beleg = {
  id: 'vers', zahlungsdatum: '2024-07-10', bezahlt_im_jahr: null, rechnungsdatum: '2024-06-15',
  geltende_art: 'versicherungsbeitrag',
};
const zeile = {
  id: 'p', beleg_id: 'vers', kostenart_id: 'versicherung_gebaeude', betrag_cent: 120_000,
  leistungszeitraum_von: VERSICHERT.von, leistungszeitraum_bis: VERSICHERT.bis, umlageschluessel: 'einheiten',
};

describe('Ohne Prinzip faellt keine Rechnung in ein Jahr', () => {
  it('weder nach dem Zahltag noch nach dem Leistungszeitraum', () => {
    expect(belegImAbrechnungszeitraum('abfluss', beleg, [zeile], J2024)).toBe(true);
    expect(belegImAbrechnungszeitraum('leistung', beleg, [zeile], J2024)).toBe(true);
    expect(belegImAbrechnungszeitraum(null, beleg, [zeile], J2024)).toBe(false);
  });

  it('und keine Zeile zaehlt', () => {
    const { imZeitraum, gezaehlt } = zeilenDerAbrechnung(null, [beleg], [zeile], () => 'versicherung_gebaeude', J2024);
    expect(imZeitraum).toEqual([]);
    expect(gezaehlt).toEqual([]);
  });
});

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

function haus(prinzip: string | null): Record<string, Zeile[]> {
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: prinzip }],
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
      zahlungsdatum: '2024-07-10', bruttobetrag_cent: 120_000, automatisch_uebernommen_am: null, erstellt_am: 'vers',
    }],
    kostenposition: [{ ...zeile, objekt_id: 'haus', einheit_id: null }],
    kostenposition_einheit: [],
    kostenart: [{ id: 'versicherung_gebaeude', code: 'versicherung_gebaeude', bezeichnung: 'Gebäudeversicherung', benutzer_id: null }],
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

describe('Angeschlossen: die Abrechnung haelt an und fragt', () => {
  it('rechnet nicht und nennt das Prinzip, nicht „keine Rechnung“', async () => {
    const befund = await ladeUndRechne(datenbank(haus(null)), 'haus', 2024);
    expect(befund.ok).toBe(false);
    if (befund.ok || !('gruende' in befund)) throw new Error('haette anhalten muessen');
    const arten = befund.gruende.map((g) => g.art);
    expect(arten).toContain('abrechnungsprinzip_offen');
    expect(arten).not.toContain('keine_rechnung');
  });

  it('rechnet wie bisher, sobald gewaehlt ist', async () => {
    const befund = await ladeUndRechne(datenbank(haus('abfluss')), 'haus', 2024);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.gesamtCent).toBe(120_000);
  });
});

describe('Angeschlossen: die Entwurfsliste zeigt die Jahre, aber keine Zeile', () => {
  it('bringt die Jahre nach beiden Regeln mit, damit die Abrechnung sich oeffnen laesst', async () => {
    const liste = await ladeEntwuerfe(datenbank(haus(null)));
    if (!liste.ok) throw new Error(liste.meldung);
    const meine = liste.entwuerfe.filter((e) => e.objekt_id === 'haus');
    expect(meine.map((e) => e.jahr).sort()).toEqual([2024, 2025]);
    for (const e of meine) {
      expect(e.positionen).toEqual([]);
      expect(e.umlagefaehig_gesamt_cent).toBe(0);
    }
  });
});

/** Ein Nachbau, der nur das Setzen kennt und mitschreibt, was gesetzt wurde. */
function setzbar(gefunden: boolean) {
  const gesetzt: Zeile[] = [];
  const client = {
    from(tabelle: string) {
      if (tabelle === 'protokoll') return { insert: async () => ({ error: null }) };
      return {
        update(werte: Zeile) {
          return {
            eq: () => ({
              select: async () => {
                if (gefunden) gesetzt.push(werte);
                return { data: gefunden ? [{ id: 'haus' }] : [], error: null };
              },
            }),
          };
        },
      };
    },
  };
  return { angemeldet: { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet, gesetzt };
}

describe('Die Antwort auf das Hindernis', () => {
  it('setzt genau das Prinzip', async () => {
    const { angemeldet, gesetzt } = setzbar(true);
    const ergebnis = await setzeAbrechnungsprinzip(angemeldet, 'haus', { abrechnungsprinzip: 'leistung' });
    expect(ergebnis).toEqual({ ok: true, objekt_id: 'haus', abrechnungsprinzip: 'leistung' });
    expect(gesetzt).toEqual([{ abrechnungsprinzip: 'leistung' }]);
  });

  it('nimmt keine leere Antwort und keinen anderen Wert an: zurueck auf „noch offen“ ist keine Antwort', async () => {
    for (const rumpf of [{}, { abrechnungsprinzip: null }, { abrechnungsprinzip: 'kalenderjahr' }, null]) {
      const { angemeldet, gesetzt } = setzbar(true);
      const ergebnis = await setzeAbrechnungsprinzip(angemeldet, 'haus', rumpf);
      expect(ergebnis.ok).toBe(false);
      if (!ergebnis.ok) {
        expect(ergebnis.code).toBe('rumpf_ungueltig');
        expect(ergebnis.kennung).toBe('angabe_fehlt');
        expect(ergebnis.feld).toBe('abrechnungsprinzip');
      }
      expect(gesetzt).toEqual([]);
    }
  });

  it('sagt, wenn es das Objekt nicht mehr gibt', async () => {
    const { angemeldet } = setzbar(false);
    const ergebnis = await setzeAbrechnungsprinzip(angemeldet, 'weg', { abrechnungsprinzip: 'abfluss' });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) {
      expect(ergebnis.code).toBe('objekt_nicht_gefunden');
      expect(ergebnis.kennung).toBe('gibt_es_nicht_mehr');
    }
  });
});
