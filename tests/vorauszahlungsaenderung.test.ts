// Die Aenderung der Vorauszahlung aus der eigenen Abrechnung. ADR 0325,
// Issue #865.
//
// Die Probe ist der Fall aus #865, ohne Personenbezug: eine eigene
// Abrechnung fuer den Zeitraum 01.03.2024 bis 28.02.2025, die im Anschreiben
// die Nebenkostenvorauszahlung ab der Mietzahlung fuer August 2025 von
// derzeit 200 EUR auf neu 240 EUR anpasst. Namen erfunden (ADR 0224).
//
// Drei Zusagen:
// 1. Gelesen wird die Aenderung, und der Monatsbetrag ist nie die
//    Vorauszahlung des Zeitraums.
// 2. Daraus wird ein Vorschlag am Mietverhaeltnis der Abrechnung, eine
//    Aufgabe ohne passendes Mietverhaeltnis, und eingetragen wird nichts.
// 3. Erst die Bestaetigung traegt ein, ueber dieselbe Stelle wie jede
//    andere Anpassung, mit dem Anlass `vorauszahlungsanpassung`.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  pruefeEigeneAbrechnung, vorauszahlungsaenderungAus, type RohEigeneAbrechnung,
} from '@/lib/beleg/pruefung';
import { ausgeloest, eingabemaengel, entscheideAenderung, type Aenderungsgrundlage } from '@/lib/vorauszahlungsaenderung';
import type { Objekt } from '@/lib/vertrag';

// --- Der Bestand und die Stelle, an der eingetragen wird, nachgebaut ---------

const bestand = vi.hoisted(() => ({ objekte: [] as unknown[] }));
vi.mock('@/lib/server/stammdaten', () => ({
  ladeObjektbaeume: async () => ({ ok: true, objekte: bestand.objekte }),
}));
const eingetragen = vi.hoisted(() => ({ aufrufe: [] as unknown[] }));
const tragein = vi.hoisted(() => ({ ersatz: null as null | ((...a: unknown[]) => Promise<unknown>) }));
vi.mock('@/lib/server/mietanpassung', async (original) => {
  const echt = await original<typeof import('@/lib/server/mietanpassung')>();
  return {
    ...echt,
    trageAnpassungEin: async (_angemeldet: unknown, a: unknown) => {
      if (tragein.ersatz !== null) return tragein.ersatz(a);
      eingetragen.aufrufe.push(a);
      return { ok: true, mietanpassung_id: 'anpassung-neu' };
    },
  };
});

import {
  bestaetigeVorauszahlungsaenderung, offeneVorauszahlungsaenderungen, vorauszahlungsaenderungZu,
} from '@/lib/server/vorauszahlungsaenderung';
import type { Angemeldet } from '@/lib/server/supabase';

// --- Die Abrechnung ----------------------------------------------------------

function roh(teil: Partial<RohEigeneAbrechnung> = {}): RohEigeneAbrechnung {
  return {
    dokumentart: 'eigene_abrechnung', anmerkung: null, absender: 'Vermieter GbR',
    objekt_strasse: 'Uebungsweg', objekt_hausnummer: '3', objekt_plz: '12345', objekt_ort: 'Uebungsstadt',
    mieter: [{ vorname: 'Erika', nachname: 'Beispielmann', fundstelle: 'Frau Erika Beispielmann' }],
    einheit_bezeichnung: 'Whg. 2',
    abrechnungszeitraum_von: '2024-03-01', abrechnungszeitraum_bis: '2025-02-28', erstellt_am: '2025-06-20',
    gesamtflaeche: null, gesamt_personen: null, einheiten_gesamt: null, bezugsgroesse_einheit: null,
    vorauszahlung: '2.400,00', saldo: '312,40',
    vorauszahlungsaenderung: {
      gilt_ab: '2025-08-01', gilt_ab_fundstelle: 'ab der Mietzahlung für August 2025',
      vorauszahlung_betriebskosten_alt: '200 €', vorauszahlung_betriebskosten_neu: '240 €',
      vorauszahlung_heizkosten_alt: null, vorauszahlung_heizkosten_neu: null,
      fundstelle: 'Anpassung Ihrer Nebenkostenvorauszahlung ab der Mietzahlung für August 2025 von derzeit 200 € auf neu 240 €',
    },
    kostenarten: [{
      kostenart_text: 'Grundsteuer', gesamtbetrag: null, schluessel_text: 'Wohnfläche', grundanteil_prozent: null,
      bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '2.712,40', fundstelle: null,
    }],
    ...teil,
  };
}

describe('Gelesen wird die Aenderung', () => {
  it('mit Tag, bisher und neu, monatlich, in Cent', () => {
    const g = pruefeEigeneAbrechnung(roh());
    expect(g.vorauszahlungsaenderung).toEqual({
      giltAb: '2025-08-01', betriebskostenAltCent: 20_000, betriebskostenNeuCent: 24_000,
      heizkostenAltCent: null, heizkostenNeuCent: null,
      fundstelle: roh().vorauszahlungsaenderung!.fundstelle, giltAbFundstelle: 'ab der Mietzahlung für August 2025',
    });
    expect(g.vorauszahlungCent).toBe(240_000);
  });

  it('ist null, wenn das Blatt keine ausspricht', () => {
    expect(pruefeEigeneAbrechnung(roh({ vorauszahlungsaenderung: null })).vorauszahlungsaenderung).toBeNull();
    expect(vorauszahlungsaenderungAus({ gilt_ab: '2025-08-01', vorauszahlung_betriebskosten_alt: '200' })).toBeNull();
    expect(pruefeEigeneAbrechnung(roh({ vorauszahlungsaenderung: undefined })).vorauszahlungsaenderung).toBeNull();
  });

  it('laesst einen Tag, der keiner ist, leer, nicht die Aenderung', () => {
    expect(vorauszahlungsaenderungAus({ gilt_ab: 'August 2025', vorauszahlung_betriebskosten_neu: '240,00' })?.giltAb).toBeNull();
  });
});

describe('Der Monatsbetrag ist nie die Vorauszahlung des Zeitraums', () => {
  it('nimmt 240 EUR nicht als Vorauszahlung des Jahres und sagt es', () => {
    const g = pruefeEigeneAbrechnung(roh({ vorauszahlung: '240,00' }));
    expect(g.vorauszahlungCent).toBeNull();
    const befund = g.befunde.find((b) => b.art === 'eigene_vorauszahlung_monatsbetrag');
    expect(befund?.feld).toBe('vorauszahlung');
    expect(befund?.gewicht).toBe('leicht');
    expect(befund?.herkunft).toBe('werte_widersprechen');
  });

  it('auch nicht den bisherigen Monatsbetrag', () => {
    expect(pruefeEigeneAbrechnung(roh({ vorauszahlung: '200,00' })).vorauszahlungCent).toBeNull();
  });

  it('laesst die Summe des Zeitraums stehen', () => {
    const g = pruefeEigeneAbrechnung(roh());
    expect(g.vorauszahlungCent).toBe(240_000);
    expect(g.befunde.map((b) => b.art)).not.toContain('eigene_vorauszahlung_monatsbetrag');
  });

  it('ohne Aenderung auf dem Blatt wie bisher', () => {
    expect(pruefeEigeneAbrechnung(roh({ vorauszahlung: '240,00', vorauszahlungsaenderung: null })).vorauszahlungCent).toBe(24_000);
  });
});

describe('Der Ausloeser ist das Merkmal des Textmodells', () => {
  it('ja, wenn ein Urteil die Aenderung meldet, oder keines geantwortet hat', () => {
    expect(ausgeloest([true])).toBe(true);
    expect(ausgeloest([false, true])).toBe(true);
    expect(ausgeloest([])).toBe(true);
  });
  it('nein, wenn die Urteile sagen, es aendere sich nichts', () => {
    expect(ausgeloest([false])).toBe(false);
  });
});

// --- Was daraus wird, rein ---------------------------------------------------

function grundlage(teil: Partial<Aenderungsgrundlage> = {}): Aenderungsgrundlage {
  return {
    belegId: 'abrechnung', aenderung: pruefeEigeneAbrechnung(roh()).vorauszahlungsaenderung!,
    objektId: 'haus', einheitId: 'whg2', ziel: { id: 'mv', beginn: '2020-03-01', ende: null }, ohneZiel: null,
    waehlbar: ['mv', 'mv-anderes'], bisher: { kaltmiete_cent: 65_000, vorauszahlung_betriebskosten_cent: 20_000, vorauszahlung_heizkosten_cent: 0 },
    eingetragen: null,
    ...teil,
  };
}

describe('Was aus der Aenderung wird', () => {
  it('200 auf 240 ab August 2025: ein Vorschlag am Mietverhaeltnis, nicht eingetragen', () => {
    const v = entscheideAenderung(grundlage());
    expect(v).toMatchObject({
      stand: 'vorschlag', mietverhaeltnis_id: 'mv', gilt_ab: '2025-08-01',
      neu: { betriebskosten_cent: 24_000, heizkosten_cent: null },
      alt_laut_blatt: { betriebskosten_cent: 20_000, heizkosten_cent: null },
      bisher: { betriebskosten_cent: 20_000, heizkosten_cent: 0 },
      mietanpassung_id: null, hinweise: [],
    });
    expect(v.satz).toBe('Ab dem 01.08.2025: 240,00 € Vorauszahlung im Monat, laut Abrechnung.');
  });

  it('sagt, wenn der bisherige Betrag laut Blatt von dem am Mietverhaeltnis abweicht', () => {
    const v = entscheideAenderung(grundlage({ bisher: { kaltmiete_cent: 65_000, vorauszahlung_betriebskosten_cent: 18_000, vorauszahlung_heizkosten_cent: 0 } }));
    expect(v.stand).toBe('vorschlag');
    expect(v.hinweise).toEqual(['Laut Abrechnung galten bisher 200,00 € im Monat, am Mietverhältnis stehen an diesem Tag 180,00 €.']);
  });

  it('sagt, wenn der neue Betrag nach einem Jahresbetrag aussieht, und sperrt nicht (Durchsicht 2026-10-07)', () => {
    const jahr = pruefeEigeneAbrechnung(roh({ vorauszahlungsaenderung: { ...roh().vorauszahlungsaenderung!, vorauszahlung_betriebskosten_neu: '2.880,00' } }));
    const v = entscheideAenderung(grundlage({ aenderung: jahr.vorauszahlungsaenderung! }));
    expect(v.stand).toBe('vorschlag');
    expect(v.hinweise.some((h) => h.includes('nicht der Betrag eines Jahres'))).toBe(true);
    const klein = pruefeEigeneAbrechnung(roh({ vorauszahlungsaenderung: { ...roh().vorauszahlungsaenderung!, vorauszahlung_betriebskosten_neu: '20,00' } }));
    expect(entscheideAenderung(grundlage({ aenderung: klein.vorauszahlungsaenderung! })).hinweise).toHaveLength(1);
    expect(entscheideAenderung(grundlage()).hinweise).toEqual([]);
  });

  it('ohne Mietverhaeltnis eine Aufgabe, mit dem Grund und den waehlbaren', () => {
    const v = entscheideAenderung(grundlage({ ziel: null, bisher: null, ohneZiel: 'Die Einheit dieser Abrechnung ist nicht sicher erkannt.' }));
    expect(v.stand).toBe('aufgabe');
    expect(v.mietverhaeltnis_id).toBeNull();
    expect(v.waehlbar).toEqual(['mv', 'mv-anderes']);
    expect(v.satz).toContain('nicht sicher erkannt');
  });

  it('eine Aufgabe, wenn das Mietverhaeltnis vor dem Tag endet', () => {
    const v = entscheideAenderung(grundlage({ ziel: { id: 'mv', beginn: '2020-03-01', ende: '2025-05-31' } }));
    expect(v.stand).toBe('aufgabe');
    expect(v.satz).toContain('endet am 31.05.2025');
  });

  it('nichts zu tun, wenn am Tag schon die neue Vorauszahlung gilt', () => {
    const v = entscheideAenderung(grundlage({ bisher: { kaltmiete_cent: 65_000, vorauszahlung_betriebskosten_cent: 24_000, vorauszahlung_heizkosten_cent: 0 } }));
    expect(v.stand).toBe('schon_erfasst');
  });

  it('eingetragen, wenn aus der Abrechnung schon eine Anpassung entstanden ist', () => {
    expect(entscheideAenderung(grundlage({ eingetragen: 'anpassung-alt' }))).toMatchObject({ stand: 'eingetragen', mietanpassung_id: 'anpassung-alt' });
  });

  it('prueft die Eingabe der Bestaetigung auf einmal', () => {
    expect(eingabemaengel({ mietverhaeltnis_id: 'mv' })).toEqual([]);
    expect(eingabemaengel({ gilt_ab: '1.8.2025', betriebskosten_neu_cent: 240.5 })).toHaveLength(3);
    expect(eingabemaengel(null)).toEqual(['Der Rumpf ist kein Objekt.']);
  });
});

// --- Am Server, gegen einen Nachbau ------------------------------------------

type Zeile = Record<string, unknown>;
const db = { tabellen: {} as Record<string, Zeile[]>, geschrieben: [] as string[] };

function from(tabelle: string) {
  let zeilen = [...(db.tabellen[tabelle] ?? [])];
  const kette: Record<string, unknown> = {};
  const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
  const schreibt = () => { db.geschrieben.push(tabelle); return kette; };
  Object.assign(kette, {
    select: () => kette,
    order: () => kette,
    limit: () => kette,
    eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
    is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
    in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
    insert: schreibt, update: schreibt, delete: schreibt, upsert: schreibt,
    maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
    then: (fertig: (a: unknown) => unknown) => Promise.resolve({ data: zeilen, error: null }).then(fertig),
  });
  return kette;
}
const angemeldet = { client: { from }, benutzerId: 'nutzer' } as unknown as Angemeldet;

const URTEIL = (aenderung: boolean) => ({
  textmodell: {
    art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung', absender_rolle: 'vermieter', empfaenger_rolle: 'mieter',
    kostenaufstellung: true, aenderung_ab_stichtag: aenderung, objekt_anschrift: null, begruendung: '', regel: false,
  },
});

function haus(mietverhaeltnisse: unknown[]): Objekt {
  return {
    id: 'haus',
    einheiten: [
      { id: 'whg2', bezeichnung: 'Wohnung 2', etage: null, wird_vermietet: true, mietverhaeltnisse },
      { id: 'whg1', bezeichnung: 'Wohnung 1', etage: null, wird_vermietet: true, mietverhaeltnisse: [{
        id: 'mv-anderes', beginn: '2019-01-01', ende: null, hauptmieter: { vorname: 'Petra', nachname: 'Musterfrau' },
        mieter: [{ vorname: 'Petra', nachname: 'Musterfrau', rolle: 'hauptmieter' }], kaltmieten: [], vorauszahlungen: [],
      }] },
    ],
  } as unknown as Objekt;
}
const ERIKA = {
  id: 'mv', beginn: '2020-03-01', ende: null, hauptmieter: { vorname: 'Erika', nachname: 'Beispielmann' },
  mieter: [{ vorname: 'Erika', nachname: 'Beispielmann', rolle: 'hauptmieter' }],
  kaltmieten: [{ gueltig_ab: '2020-03-01', gueltig_bis: null, betrag_cent: 65_000 }],
  vorauszahlungen: [{ gueltig_ab: '2020-03-01', gueltig_bis: null, betriebskosten_cent: 20_000, heizkosten_cent: 0 }],
};

const geprueft = () => pruefeEigeneAbrechnung(roh());

beforeEach(() => {
  eingetragen.aufrufe = [];
  db.geschrieben = [];
  bestand.objekte = [haus([ERIKA])];
  db.tabellen = {
    beleg: [{ id: 'abrechnung', teil_von: null, objekt_id: 'haus', geltende_art: 'eigene_abrechnung' }],
    beleg_extraktion: [{ beleg_id: 'abrechnung', einordnung: URTEIL(true), vorschlag: geprueft(), erstellt_am: '2026-10-07T10:00:00Z' }],
    mietanpassung: [],
    eigene_abrechnung: [],
  };
});

describe('Der Vorschlag am Server', () => {
  it('findet die Wohnung ueber den Namen und schlaegt am Mietverhaeltnis vor, ohne etwas zu schreiben', async () => {
    const v = await vorauszahlungsaenderungZu(angemeldet, 'abrechnung', geprueft(), 'haus');
    expect(v).toMatchObject({ stand: 'vorschlag', einheit_id: 'whg2', mietverhaeltnis_id: 'mv', gilt_ab: '2025-08-01' });
    expect(eingetragen.aufrufe).toEqual([]);
    expect(db.geschrieben).toEqual([]);
  });

  it('nimmt die Wohnung der uebernommenen Abrechnung', async () => {
    db.tabellen.eigene_abrechnung = [{ beleg_id: 'abrechnung', objekt_id: 'haus', einheit_id: 'whg2' }];
    const ohneNamen = pruefeEigeneAbrechnung(roh({ mieter: [] }));
    expect(await vorauszahlungsaenderungZu(angemeldet, 'abrechnung', ohneNamen, null)).toMatchObject({ stand: 'vorschlag', mietverhaeltnis_id: 'mv' });
  });

  it('schlaegt nichts vor, wenn das Textmodell sagt, es aendere sich nichts', async () => {
    db.tabellen.beleg_extraktion[0].einordnung = URTEIL(false);
    expect(await vorauszahlungsaenderungZu(angemeldet, 'abrechnung', geprueft(), 'haus')).toBeNull();
  });

  it('ohne Mietverhaeltnis im Zeitraum eine Aufgabe', async () => {
    bestand.objekte = [haus([])];
    const v = await vorauszahlungsaenderungZu(angemeldet, 'abrechnung', pruefeEigeneAbrechnung(roh({ einheit_bezeichnung: 'Wohnung 2' })), 'haus');
    expect(v).toMatchObject({ stand: 'aufgabe', mietverhaeltnis_id: null, waehlbar: ['mv-anderes'] });
  });

  it('ohne Objekt eine Aufgabe ohne Wahl', async () => {
    const v = await vorauszahlungsaenderungZu(angemeldet, 'abrechnung', geprueft(), null);
    expect(v).toMatchObject({ stand: 'aufgabe', waehlbar: [], objekt_id: null });
  });

  it('nennt die offenen in der Liste', async () => {
    const liste = await offeneVorauszahlungsaenderungen(angemeldet);
    expect(liste.ok && liste.offen.map((v) => [v.beleg_id, v.stand])).toEqual([['abrechnung', 'vorschlag']]);
  });

  it('nennt eine eingetragene nicht mehr in der Liste', async () => {
    db.tabellen.mietanpassung = [{ id: 'anpassung-alt', beleg_id: 'abrechnung' }];
    const liste = await offeneVorauszahlungsaenderungen(angemeldet);
    expect(liste.ok && liste.offen).toEqual([]);
  });
});

describe('Erst die Bestaetigung traegt ein', () => {
  it('eine Anpassung der Vorauszahlung ab August 2025 auf 240 EUR, die Kaltmiete bleibt', async () => {
    const e = await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv' });
    expect(e).toEqual({ ok: true, beleg_id: 'abrechnung', mietverhaeltnis_id: 'mv', mietanpassung_id: 'anpassung-neu', gilt_ab: '2025-08-01' });
    expect(eingetragen.aufrufe).toEqual([{
      mietverhaeltnisId: 'mv', belegId: 'abrechnung', anlass: 'vorauszahlungsanpassung', giltAb: '2025-08-01',
      schreibenDatum: '2025-06-20',
      neu: { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 24_000, vorauszahlung_heizkosten_cent: null },
      alt: { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 20_000, vorauszahlung_heizkosten_cent: null },
      zustimmung: 'nicht_noetig',
      bisher: { kaltmiete_cent: 65_000, vorauszahlung_betriebskosten_cent: 20_000, vorauszahlung_heizkosten_cent: 0 },
    }]);
  });

  it('nimmt einen geaenderten Tag und Betrag', async () => {
    await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv', gilt_ab: '2025-09-01', betriebskosten_neu_cent: 25_000 });
    expect(eingetragen.aufrufe[0]).toMatchObject({ giltAb: '2025-09-01', neu: { vorauszahlung_betriebskosten_cent: 25_000 } });
  });

  it('nimmt kein anderes Mietverhaeltnis als das der Abrechnung', async () => {
    const e = await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv-anderes' });
    expect(e).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(eingetragen.aufrufe).toEqual([]);
  });

  it('nimmt bei einer Aufgabe ein Mietverhaeltnis des Hauses von Hand', async () => {
    bestand.objekte = [haus([])];
    db.tabellen.beleg_extraktion[0].vorschlag = pruefeEigeneAbrechnung(roh({ einheit_bezeichnung: 'Wohnung 2' }));
    const ohne = await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv-anderes' });
    expect(ohne).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    const mit = await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv-anderes', von_hand: true });
    expect(mit).toMatchObject({ ok: true, mietverhaeltnis_id: 'mv-anderes' });
  });

  it('traegt nicht zweimal ein', async () => {
    db.tabellen.mietanpassung = [{ id: 'anpassung-alt', beleg_id: 'abrechnung' }];
    expect(await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv' }))
      .toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
  });

  it('sagt "schon eingetragen", wenn eine zweite Bestaetigung zugleich am Index scheitert', async () => {
    const original = eingetragen.aufrufe;
    // Die erste ist zwischen Pruefung und Eintragen durchgegangen.
    const zweite = vi.fn(async () => {
      db.tabellen.mietanpassung = [{ id: 'anpassung-erste', beleg_id: 'abrechnung' }];
      return { ok: false, code: 'rumpf_ungueltig', meldung: 'Zu diesem Stichtag gibt es für dieses Mietverhältnis bereits eine geltende Anpassung.' };
    });
    tragein.ersatz = zweite;
    expect(await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv', gilt_ab: '2025-09-01' }))
      .toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    tragein.ersatz = null;
    eingetragen.aufrufe = original;
  });

  it('traegt nichts ein, wenn die neue Vorauszahlung schon gilt', async () => {
    bestand.objekte = [haus([{ ...ERIKA, vorauszahlungen: [
      ...ERIKA.vorauszahlungen.map((s) => ({ ...s, gueltig_bis: '2025-07-31' })),
      { gueltig_ab: '2025-08-01', gueltig_bis: null, betriebskosten_cent: 24_000, heizkosten_cent: 0 },
    ] }])];
    expect(await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv' }))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(eingetragen.aufrufe).toEqual([]);
    const liste = await offeneVorauszahlungsaenderungen(angemeldet);
    expect(liste.ok && liste.offen).toEqual([]);
  });

  it('nur an einer eigenen Abrechnung', async () => {
    db.tabellen.beleg[0].geltende_art = 'rechnung';
    expect(await bestaetigeVorauszahlungsaenderung(angemeldet, 'abrechnung', { mietverhaeltnis_id: 'mv' }))
      .toMatchObject({ ok: false, code: 'falsche_art' });
  });
});
