// Wo jede Angabe eines Anpassungsschreibens steht, und ob sie klar gelesen
// ist. Issue #1177, Punkt 2; ADR 0306, Punkt 1, 2 und 5.
//
// Der Fragebogen liest je Angabe einen woertlichen Ausschnitt. Bis zum
// 2026-10-16 trug der Vorschlag nur die Werte, und die Belegseite konnte klar
// und unklar nicht unterscheiden. Geprueft wird hier die reine Messung
// (`anpassungsfelder`): dieselbe Regel wie beim Mietvertrag, mit den beiden
// Angaben, deren Wert von einer anderen Stelle kommt.

import { describe, expect, it } from 'vitest';
import { anpassungsfelder, schreibenAusLesung } from '@/lib/server/mietanpassung';
import { hinweisAufZweitesSchreiben } from '@/lib/beleg/schreiben';
import { pruefeMietanpassung, type RohMietanpassung } from '@/lib/beleg/pruefung';
import { verankereGelesenes, type Verankerung } from '@/lib/beleg/verankerung';
import type { Fundstelle } from '@/lib/beleg/bloecke';
import { SCHWELLE_KLAR } from '@/lib/vertrag';

function roh(teil: Partial<RohMietanpassung> = {}): RohMietanpassung {
  return {
    dokumentart: 'mietanpassung', anmerkung: null, anlass: 'mieterhoehung',
    vermieter: 'Erika Muster', mieter: [{ vorname: 'Max', nachname: 'Beispiel' }] as RohMietanpassung['mieter'],
    objekt_strasse: 'Hauptstraße', objekt_hausnummer: '1', objekt_plz: '70173', objekt_ort: 'Stuttgart',
    einheit_lage: 'EG links', schreiben_datum: '2025-01-10', gilt_ab: '2025-04-01',
    kaltmiete_alt: '500,00 EUR', kaltmiete_neu: '540,00 EUR',
    vorauszahlung_betriebskosten_alt: null, vorauszahlung_betriebskosten_neu: null,
    vorauszahlung_heizkosten_alt: null, vorauszahlung_heizkosten_neu: null,
    gesamtmiete_alt: null, gesamtmiete_neu: null,
    zustimmung_erforderlich: true, zustimmung_datum: null,
    erhoehung_betrag: null, nur_bestaetigung: false,
    ...teil,
  };
}

function stelle(sicherheit: number | null, text = 'Zeile'): Fundstelle {
  return { seite: 1, beleg_id: 'kopf', kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 }, sicherheit, woerter: 3, text, art: 'text' };
}

function anker(minimum: number | null, gefunden = true): Verankerung {
  return { gesucht: true, gefunden, treffer: gefunden ? 1 : 0, von: gefunden ? 0 : null, bis: gefunden ? 5 : null, minimum, mittel: minimum, woerter: 2 };
}

const KLAR = 0.99;

function messe(
  r: RohMietanpassung, verankerung: Record<string, Verankerung>, stellen: Record<string, Fundstelle>,
  stichtag?: { tag: string | null; ausSchreiben: boolean }, zweites: Parameters<typeof anpassungsfelder>[5] = null,
) {
  const g = pruefeMietanpassung(r);
  return anpassungsfelder(g, r as unknown as Record<string, unknown>, verankerung, stellen, stichtag ?? { tag: g.giltAb, ausSchreiben: false }, zweites);
}

describe('Eine Angabe mit Fundstelle', () => {
  it('ist klar, wenn sie verankert und ihre Zeile sicher gelesen ist', () => {
    const f = messe(roh(), { kaltmiete_neu: anker(KLAR) }, { kaltmiete_neu: stelle(KLAR, 'neu 540,00 EUR') });
    expect(f.kaltmiete_neu).toEqual({
      wert: 54000, sicherheit: KLAR, verankert: true, fundstelle: stelle(KLAR, 'neu 540,00 EUR'),
      zustand: 'klar', befunde: [], klar: true,
    });
  });

  it('ist schwach, wenn die Zeile unter der Schwelle liegt, auch bei sicherem Wort', () => {
    const f = messe(roh(), { kaltmiete_neu: anker(KLAR) }, { kaltmiete_neu: stelle(SCHWELLE_KLAR - 0.01) });
    expect(f.kaltmiete_neu.zustand).toBe('schwach');
    expect(f.kaltmiete_neu.klar).toBe(false);
  });

  it('ist schwach, wenn der Ausschnitt nicht im Text steht, gleich wie hoch die Zahl ist', () => {
    const f = messe(roh(), { kaltmiete_neu: anker(KLAR, false) }, {});
    expect(f.kaltmiete_neu.verankert).toBe(false);
    expect(f.kaltmiete_neu.zustand).toBe('schwach');
  });

  it('ist nicht gefunden, wenn das Schreiben sie nicht nennt', () => {
    const f = messe(roh(), {}, {});
    expect(f.vorauszahlung_heizkosten_neu.zustand).toBe('nicht_gefunden');
    expect(f.vorauszahlung_heizkosten_neu.klar).toBe(false);
  });
});

describe('Ein Befund an der Angabe', () => {
  it('macht sie zur Marke „prüfen“, auch wenn sie klar gelesen ist', () => {
    // Die Zustimmung liegt vor dem Schreiben: ein leichter Befund an ihr.
    const r = roh({ zustimmung_datum: '2025-01-05' });
    const f = messe(r, { zustimmung_datum: anker(KLAR) }, { zustimmung_datum: stelle(KLAR) });
    expect(f.zustimmung_datum.zustand).toBe('klar');
    expect(f.zustimmung_datum.befunde.map((b) => b.art)).toEqual(['anpassung_zustimmung_vor_schreiben']);
    expect(f.zustimmung_datum.klar).toBe(false);
  });

  it('haengt nur an seiner eigenen Angabe', () => {
    const r = roh({ zustimmung_datum: '2025-01-05' });
    const f = messe(r, { kaltmiete_neu: anker(KLAR) }, { kaltmiete_neu: stelle(KLAR) });
    expect(f.kaltmiete_neu.befunde).toEqual([]);
    expect(f.kaltmiete_neu.klar).toBe(true);
  });
});

describe('Gelesen, aber kein Wert daraus', () => {
  it('ist ein Betrag in Mark schwach und nie klar', () => {
    const r = roh({ kaltmiete_alt: '900,00 DM', kaltmiete_neu: '950,00 DM' });
    const f = messe(r, { kaltmiete_neu: anker(KLAR) }, { kaltmiete_neu: stelle(KLAR) });
    expect(f.kaltmiete_neu.wert).toBeNull();
    expect(f.kaltmiete_neu.zustand).toBe('schwach');
    expect(f.kaltmiete_neu.befunde.map((b) => b.art)).toEqual(['anpassung_waehrung_dm']);
  });

  it('ist ein Stichtag, der kein Datum ist, schwach', () => {
    const r = roh({ gilt_ab: 'ab sofort' });
    const f = messe(r, { gilt_ab: anker(KLAR) }, { gilt_ab: stelle(KLAR) }, { tag: null, ausSchreiben: false });
    expect(f.gilt_ab.wert).toBeNull();
    expect(f.gilt_ab.zustand).toBe('schwach');
    expect(f.gilt_ab.klar).toBe(false);
  });
});

describe('Angaben, deren Wert von einer anderen Stelle kommt', () => {
  it('misst den Stichtag einer reinen Bestaetigung am Datum des Schreibens', () => {
    const r = roh({ nur_bestaetigung: true, gilt_ab: null, anlass: null });
    const f = messe(r, { schreiben_datum: anker(KLAR) }, { schreiben_datum: stelle(KLAR, '10.01.2025') }, {
      tag: '2025-01-10', ausSchreiben: true,
    });
    expect(f.gilt_ab.wert).toBe('2025-01-10');
    expect(f.gilt_ab.fundstelle?.text).toBe('10.01.2025');
    expect(f.gilt_ab.klar).toBe(true);
  });

  it('misst die Kaltmiete „zuzueglich Nebenkosten“ an der Gesamtmiete, die dann nicht dasteht', () => {
    const r = roh({ kaltmiete_neu: null, gesamtmiete_neu: '540,00 EUR', gesamtmiete_neu_fundstelle: '540,00 EUR zzgl. Nebenkosten' });
    const f = messe(r, { gesamtmiete_neu: anker(KLAR) }, { gesamtmiete_neu: stelle(KLAR, '540,00 EUR zzgl. Nebenkosten') });
    expect(f.kaltmiete_neu.wert).toBe(54000);
    expect(f.kaltmiete_neu.fundstelle?.text).toBe('540,00 EUR zzgl. Nebenkosten');
    expect(f.kaltmiete_neu.klar).toBe(true);
    expect(f.gesamtmiete_neu).toBeUndefined();
  });
});

describe('Text und Empfaenger', () => {
  it('fuehrt Anschrift, Vermieter, Lage und je Empfaenger den Nachnamen', () => {
    const f = messe(roh(), { 'mieter.1': anker(KLAR) }, { 'mieter.1': stelle(KLAR, 'Herrn Max Beispiel') });
    expect(Object.keys(f)).toEqual(expect.arrayContaining([
      'vermieter', 'objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort', 'einheit_lage', 'mieter.1',
      'schreiben_datum', 'gilt_ab', 'zustimmung_datum', 'kaltmiete_alt', 'kaltmiete_neu', 'erhoehung_betrag',
    ]));
    expect(f['mieter.1']).toMatchObject({ wert: 'Beispiel', klar: true });
    expect(f.objekt_plz.wert).toBe('70173');
  });
});

describe('Verankert im Text', () => {
  /* Mit der echten Verankerung: ein Ausschnitt, der im Seitentext steht, ist
     verankert; einer, der dort nicht steht, nicht. Ohne Wortsicherheiten
     entscheidet allein die Verankerung (`zustandAusMessung`). */
  it('nimmt die Verankerung aus dem Seitentext', () => {
    const r = roh({
      kaltmiete_neu_fundstelle: 'ab dem 01.04.2025 540,00 EUR',
      // Verlesen: weder der Ausschnitt noch der Wert steht im Text.
      kaltmiete_alt: '499,00 EUR',
      kaltmiete_alt_fundstelle: 'bisher 499,00 EUR',
    });
    const text = 'Sehr geehrter Herr Beispiel,\nIhre Kaltmiete betraegt bisher 500,00 EUR und ab dem 01.04.2025 540,00 EUR.';
    const verankerung = verankereGelesenes('mietanpassung', r as unknown as Record<string, unknown>, [{ markdown: text }]);
    const f = messe(r, verankerung, {});
    expect(f.kaltmiete_neu.verankert).toBe(true);
    expect(f.kaltmiete_neu.zustand).toBe('klar');
    expect(f.kaltmiete_alt.verankert).toBe(false);
    expect(f.kaltmiete_alt.klar).toBe(false);
  });
});

describe('Durchsicht vom 2026-10-16', () => {
  it('ohne Fundstelle ist eine verankerte, sicher gelesene Angabe klar, wie beim Vertrag', () => {
    const f = messe(roh(), { kaltmiete_neu: anker(KLAR) }, {});
    expect(f.kaltmiete_neu.fundstelle).toBeNull();
    expect(f.kaltmiete_neu.klar).toBe(true);
    // Unter der Schwelle bleibt sie es ohne Fundstelle nicht.
    expect(messe(roh(), { kaltmiete_neu: anker(SCHWELLE_KLAR - 0.01) }, {}).kaltmiete_neu.klar).toBe(false);
  });

  it('ein zweites Schreiben in der Datei steht an jeder Betrags- und Datumsangabe', () => {
    const hinweis = hinweisAufZweitesSchreiben({ seite: 3, datum: '26.03.2019' }, 'mietanpassung');
    const alle = { schreiben_datum: anker(KLAR), gilt_ab: anker(KLAR), kaltmiete_neu: anker(KLAR), kaltmiete_alt: anker(KLAR), 'mieter.1': anker(KLAR) };
    const f = messe(roh(), alle, {}, undefined, hinweis);
    for (const k of ['schreiben_datum', 'gilt_ab', 'zustimmung_datum', 'kaltmiete_neu', 'kaltmiete_alt', 'vorauszahlung_heizkosten_neu', 'erhoehung_betrag']) {
      expect(f[k].befunde).toContain(hinweis);
      expect(f[k].klar).toBe(false);
    }
    // Name und Anschrift kommen nicht aus einem Betrag oder Datum.
    expect(f['mieter.1'].befunde).toEqual([]);
    expect(f['mieter.1'].klar).toBe(true);
  });

  it('eine Summenprobe, die nicht aufgeht, steht an der Kaltmiete derselben Seite, wie beim Vertrag', () => {
    const r = roh({ vorauszahlung_betriebskosten_neu: '100,00 EUR', gesamtmiete_neu: '700,00 EUR' });
    const alle = { kaltmiete_neu: anker(KLAR), kaltmiete_alt: anker(KLAR), vorauszahlung_betriebskosten_neu: anker(KLAR), gesamtmiete_neu: anker(KLAR) };
    const f = messe(r, alle, {});
    expect(f.kaltmiete_neu.befunde.map((b) => b.art)).toEqual(['anpassung_gesamtmiete']);
    expect(f.kaltmiete_neu.klar).toBe(false);
    expect(f.gesamtmiete_neu.klar).toBe(false);
    // Die Vorauszahlung behaelt ihren Haken, und die andere Seite auch.
    expect(f.vorauszahlung_betriebskosten_neu.klar).toBe(true);
    expect(f.kaltmiete_alt.klar).toBe(true);
  });

  it('das Schreiben traegt die beim Lesen abgelegte Verankerung, wenn sie mitkommt', () => {
    const r = roh() as unknown as Record<string, unknown>;
    const vorschlag = pruefeMietanpassung(roh());
    expect(schreibenAusLesung({ id: 'k', objekt_id: null }, vorschlag, r, { kaltmiete_neu: anker(KLAR) })?.verankerung)
      .toEqual({ kaltmiete_neu: anker(KLAR) });
    expect(schreibenAusLesung({ id: 'k', objekt_id: null }, vorschlag, r)).not.toHaveProperty('verankerung');
  });
});
