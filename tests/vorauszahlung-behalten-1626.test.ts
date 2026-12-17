// „Eingetragene behalten“ haelt. Issue #1626, ADR 0488.
//
// Im Schritt „Kosten“ fragt der Durchgang je Mietverhaeltnis, dessen
// eingetragene Vorauszahlung von der eigenen alten Abrechnung abweicht. Die
// Antwort „Eingetragene behalten“ steht seitdem in `abrechnung_pruefung`, mit
// Mietverhaeltnis und beiden Betraegen im Schluessel; solange sich keiner der
// beiden aendert, ist `vorauszahlung_vergleich` null.
//
// Die Regeln sind rein und stehen in den ersten Faellen. Danach wird der
// **Anschluss** gemessen: `ladePruefung` und `setzePruefbestaetigung` laufen
// gegen einen Nachbau der Datenbank, der die Filter selbst anwendet und
// Schreiben und Loeschen nachspielt, wie in
// tests/abrechnungslauf-fragt-frueh.test.ts. Die Bedingung aus Migration 0157
// haelt tests/abrechnungslauf.test.ts gegen die echte Datenbank, in der CI.
//
// Der Bestand: ein Haus mit Wirtschaftsjahr ab August, eine Wohnung, ein
// Mietverhaeltnis mit 100 € Vorauszahlung im Monat, und eine eigene
// Abrechnung 2024/2025, die 1.500 € Vorauszahlung nennt. Eingetragen sind fuer
// denselben Zeitraum 1.200 €.

import { describe, expect, it } from 'vitest';
import { ladePruefung, setzePruefbestaetigung } from '@/lib/server/pruefung';
import { behaltenSchluessel, behaltenVon, nachBehaltenen, type Vorauszahlungsvergleich } from '@/lib/vorauszahlungsvergleich';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet, mit Schreiben und Loeschen. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      const alle = () => tabellen[tabelle] ?? (tabellen[tabelle] = []);
      let zeilen = [...alle()];
      let loeschen = false;
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      const fertig = () => {
        if (loeschen) tabellen[tabelle] = alle().filter((z) => !zeilen.includes(z));
        return { data: loeschen ? null : zeilen, error: null };
      };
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
        delete: () => { loeschen = true; return kette; },
        upsert: async (zeile: Zeile, wie: { onConflict: string }) => {
          const schluessel = wie.onConflict.split(',');
          const rest = alle().filter((z) => !schluessel.every((s) => z[s] === zeile[s]));
          tabellen[tabelle] = [...rest, zeile];
          return { data: null, error: null };
        },
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (weiter: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(fertig()).then(weiter, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

function bestand(teile: { abrechnungCent?: number; behalten?: string[] } = {}): Record<string, Zeile[]> {
  return {
    profil: [{ id: 'nutzer-1', anzeigename: 'Beispiel', vorname: 'Eva', nachname: 'Beispiel', bank_iban: null, bank_kontoinhaber: null }],
    objekt: [{
      id: 'haus', bezeichnung: 'Haus', strasse: 'Weg', hausnummer: '1', plz: '70000', ort: 'Stadt',
      wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung', ist_weg: false,
      bank_iban: 'DE02120300000000202051', bank_kontoinhaber: null,
    }],
    einheit: [{ id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '80', miteigentumsanteil: null, wird_vermietet: true, nutzungsart: 'wohnung' }],
    mietverhaeltnis: [{ id: 'mv', einheit_id: 'eg', beginn: '2020-01-01', ende: null, beleg_id: null, nach_auszug_an_wohnungsanschrift: false }],
    mietverhaeltnis_mieter: [{ mietverhaeltnis_id: 'mv', mieter_id: 'm1', rolle: 'hauptmieter' }],
    mieter: [{ id: 'm1', vorname: 'Max', nachname: 'Beispiel', adresse_nach_auszug: null }],
    vorauszahlung_zeitraum: [{
      id: 'vz', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null,
      betriebskosten_cent: 10_000, heizkosten_cent: 0,
    }],
    zahlung: vollstaendigGezahlt(['mv']),
    personenzahl_zeitraum: [],
    beleg: [{
      id: 'alt', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'eigene_abrechnung',
      bestaetigte_art: null, erklaerte_art: 'eigene_abrechnung', lieferant: null, rechnungsdatum: null,
      zahlungsdatum: null, bruttobetrag_cent: null, automatisch_uebernommen_am: null, erstellt_am: 'b',
    }],
    kostenposition: [],
    kostenposition_einheit: [],
    kostenart: [],
    vorwegabzug: [],
    abrechnung_pruefung: [
      // Eine alte Bestaetigung je Mietverhaeltnis (ADR 0369, Punkt 1) bleibt liegen und stoert nicht.
      { objekt_id: 'haus', jahr: 2025, art: 'mietverhaeltnis', schluessel: 'mv' },
      ...(teile.behalten ?? []).map((schluessel) => ({ objekt_id: 'haus', jahr: 2025, art: 'vorauszahlung_behalten', schluessel })),
    ],
    umlagepraxis: [],
    eigene_abrechnung: [{
      id: 'kopf', beleg_id: 'alt', objekt_id: 'haus', einheit_id: 'eg',
      zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31', nutzung_von: null, nutzung_bis: null,
      vorauszahlung_cent: teile.abrechnungCent ?? 150_000,
    }],
    beleg_extraktion: [{ beleg_id: 'alt', erstellt_am: '2025-09-01', form: 'eigene_abrechnung', zahlungskonto: null }],
  };
}

const VERGLEICH: Vorauszahlungsvergleich = {
  beleg_id: 'alt', von: '2024-08-01', bis: '2025-07-31', abrechnung_cent: 150_000, eingetragen_cent: 120_000,
};

describe('Der Schluessel der Antwort (ADR 0488)', () => {
  it('traegt Mietverhaeltnis und beide Betraege', () => {
    expect(behaltenSchluessel('mv', VERGLEICH)).toBe('mv|120000|150000');
  });

  it('passt er, ist der Vergleich null; passt er nicht, bleibt der Vergleich', () => {
    expect(nachBehaltenen('mv', VERGLEICH, new Set(['mv|120000|150000']))).toBeNull();
    // Die eingetragene hat sich geaendert, oder die alte Abrechnung.
    expect(nachBehaltenen('mv', VERGLEICH, new Set(['mv|110000|150000']))).toEqual(VERGLEICH);
    expect(nachBehaltenen('mv', VERGLEICH, new Set(['mv|120000|140000']))).toEqual(VERGLEICH);
    // Ein anderes Mietverhaeltnis mit denselben Betraegen.
    expect(nachBehaltenen('mv-2', VERGLEICH, new Set(['mv|120000|150000']))).toEqual(VERGLEICH);
    expect(nachBehaltenen('mv', null, new Set(['mv|120000|150000']))).toBeNull();
  });

  it('gehoert zu genau einem Mietverhaeltnis', () => {
    expect(behaltenVon('mv|120000|150000', 'mv')).toBe(true);
    expect(behaltenVon('mv-2|120000|150000', 'mv')).toBe(false);
  });
});

describe('Die Pruefung liest die Antwort (Anschluss)', () => {
  it('ohne Antwort steht der Vergleich da, wie bisher', async () => {
    const p = await ladePruefung(datenbank(bestand()), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.mietverhaeltnisse[0].vorauszahlung_vergleich).toEqual(VERGLEICH);
  });

  it('mit der Antwort zu genau diesen Betraegen ist er null', async () => {
    const p = await ladePruefung(datenbank(bestand({ behalten: ['mv|120000|150000'] })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.mietverhaeltnisse[0].vorauszahlung_vergleich).toBeNull();
  });

  it('nennt die alte Abrechnung inzwischen einen anderen Betrag, kommt die Frage wieder', async () => {
    const p = await ladePruefung(datenbank(bestand({ abrechnungCent: 140_000, behalten: ['mv|120000|150000'] })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.mietverhaeltnisse[0].vorauszahlung_vergleich).toMatchObject({ abrechnung_cent: 140_000, eingetragen_cent: 120_000 });
  });

  it('eine Antwort zaehlt nicht als bestaetigte Luecke', async () => {
    const p = await ladePruefung(datenbank(bestand({ behalten: ['mv|120000|150000'] })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.vollstaendigkeit.bestaetigt).toEqual([]);
  });
});

describe('Die Antwort setzen und zuruecknehmen (Anschluss)', () => {
  const behalten = (tabellen: Record<string, Zeile[]>) => tabellen.abrechnung_pruefung
    .filter((z) => z.art === 'vorauszahlung_behalten').map((z) => z.schluessel);

  it('der Browser nennt nur das Mietverhaeltnis, den Schluessel bildet der Server', async () => {
    const tabellen = bestand();
    const p = await setzePruefbestaetigung(datenbank(tabellen), 'haus', 2025, {
      art: 'vorauszahlung_behalten', schluessel: 'mv', bestaetigt: true,
    });
    if (!p.ok) throw new Error(p.meldung);
    expect(behalten(tabellen)).toEqual(['mv|120000|150000']);
    expect(tabellen.abrechnung_pruefung.find((z) => z.art === 'vorauszahlung_behalten'))
      .toMatchObject({ benutzer_id: 'nutzer-1', objekt_id: 'haus', jahr: 2025 });
    // Die Antwort traegt schon den Stand nach dem Speichern.
    expect(p.mietverhaeltnisse[0].vorauszahlung_vergleich).toBeNull();
    // Und ein neues Laden zeigt dasselbe: die Frage kommt nicht wieder.
    const danach = await ladePruefung(datenbank(tabellen), 'haus', 2025);
    if (!danach.ok) throw new Error(danach.meldung);
    expect(danach.mietverhaeltnisse[0].vorauszahlung_vergleich).toBeNull();
  });

  it('eine Antwort zu alten Betraegen faellt beim Setzen weg, je Mietverhaeltnis steht eine', async () => {
    const tabellen = bestand({ abrechnungCent: 140_000, behalten: ['mv|120000|150000', 'anderes|1|2'] });
    const p = await setzePruefbestaetigung(datenbank(tabellen), 'haus', 2025, {
      art: 'vorauszahlung_behalten', schluessel: 'mv', bestaetigt: true,
    });
    if (!p.ok) throw new Error(p.meldung);
    expect(behalten(tabellen).sort()).toEqual(['anderes|1|2', 'mv|120000|140000']);
  });

  it('zuruecknehmen loescht die Antwort, und die Frage steht wieder da', async () => {
    const tabellen = bestand({ behalten: ['mv|120000|150000', 'anderes|1|2'] });
    const p = await setzePruefbestaetigung(datenbank(tabellen), 'haus', 2025, {
      art: 'vorauszahlung_behalten', schluessel: 'mv', bestaetigt: false,
    });
    if (!p.ok) throw new Error(p.meldung);
    expect(behalten(tabellen)).toEqual(['anderes|1|2']);
    expect(p.mietverhaeltnisse[0].vorauszahlung_vergleich).toEqual(VERGLEICH);
  });

  it('ohne offenen Vergleich gibt es nichts zu behalten, und nichts wird gespeichert', async () => {
    const tabellen = bestand({ abrechnungCent: 120_000 });
    const p = await setzePruefbestaetigung(datenbank(tabellen), 'haus', 2025, {
      art: 'vorauszahlung_behalten', schluessel: 'mv', bestaetigt: true,
    });
    if (!p.ok) throw new Error(p.meldung);
    expect(p.mietverhaeltnisse[0].vorauszahlung_vergleich).toBeNull();
    expect(behalten(tabellen)).toEqual([]);
  });

  it('ein Mietverhaeltnis, das in der Pruefung nicht vorkommt, ist ein Fehler der Anfrage', async () => {
    for (const bestaetigt of [true, false]) {
      const tabellen = bestand();
      const p = await setzePruefbestaetigung(datenbank(tabellen), 'haus', 2025, {
        art: 'vorauszahlung_behalten', schluessel: 'fremd', bestaetigt,
      });
      expect(p).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'schluessel' });
      expect(behalten(tabellen)).toEqual([]);
    }
  });
});
