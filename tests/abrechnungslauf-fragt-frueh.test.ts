// Der Abrechnungslauf sagt frueh, was fehlt. ADR 0369, Punkte 1, 3, 4 und 5.
//
// Die Regeln selbst sind rein und stehen in den Faellen ganz unten. Hier wird
// zuerst gemessen, ob sie **angeschlossen** sind: `ladePruefung` und
// `ladeEntwuerfe` laufen gegen einen Nachbau der Datenbank, der die Filter der
// Abfragen selbst anwendet, wie in tests/abrechnung-vorrang.test.ts. Gruene
// Tests einer reinen Funktion beweisen keinen Anschluss.
//
// Der Bestand: ein Haus mit Wirtschaftsjahr ab August, eine Wohnung, ein
// Mietverhaeltnis, eine Grundsteuer, und eine uebernommene eigene Abrechnung
// 2024/2025, deren Lesung das Konto des Vermieters traegt. Im Profil steht
// kein Konto.

import { describe, expect, it } from 'vitest';
import { ladeEntwuerfe, ladePruefung, durchgesehenFuerAnzeige } from '@/lib/server/pruefung';
import { maengelDesHauses } from '@/lib/server/ausgangsangaben';
import { kontovorschlagMitZiel, zahlungskontoVorschlagAus } from '@/lib/server/zahlungskonto';
import { abrechnungsjahr } from '@/lib/abfluss';
import { jahrNameUeberAlle } from '@/lib/server/finanzen';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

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

const IBAN = 'DE02120300000000202051';

function bestand(teile: {
  profil?: Zeile | null; objektKonto?: string | null; lesungKonto?: Zeile | null; mieterName?: boolean;
} = {}): Record<string, Zeile[]> {
  const profil = teile.profil === undefined
    ? { id: 'nutzer-1', anzeigename: 'Erbengemeinschaft Muster', vorname: 'Eva', nachname: 'Muster', bank_iban: null, bank_kontoinhaber: null }
    : teile.profil;
  return {
    profil: profil === null ? [] : [profil],
    objekt: [{
      id: 'haus', bezeichnung: 'Haus', strasse: 'Weg', hausnummer: '1', plz: '70000', ort: 'Stadt',
      wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung', ist_weg: false,
      bank_iban: teile.objektKonto ?? null, bank_kontoinhaber: null,
    }],
    einheit: [{ id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '80', miteigentumsanteil: null, wird_vermietet: true, nutzungsart: 'wohnung' }],
    mietverhaeltnis: [{ id: 'mv', einheit_id: 'eg', beginn: '2020-01-01', ende: null, beleg_id: null, nach_auszug_an_wohnungsanschrift: false }],
    mietverhaeltnis_mieter: teile.mieterName === false ? [] : [{ mietverhaeltnis_id: 'mv', mieter_id: 'm1', rolle: 'hauptmieter' }],
    mieter: [{ id: 'm1', vorname: 'Max', nachname: 'Mieter', adresse_nach_auszug: null }],
    vorauszahlung_zeitraum: [{
      id: 'vz', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null,
      betriebskosten_cent: 10_000, heizkosten_cent: 0,
    }],
    zahlung: vollstaendigGezahlt(['mv']),
    personenzahl_zeitraum: [],
    beleg: [
      {
        id: 'gst', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'gebuehrenbescheid',
        bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Stadt', rechnungsdatum: '2025-09-01',
        zahlungsdatum: '2025-09-15', bruttobetrag_cent: 12_000, automatisch_uebernommen_am: null, erstellt_am: 'a',
      },
      {
        id: 'alt', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'eigene_abrechnung',
        bestaetigte_art: null, erklaerte_art: 'eigene_abrechnung', lieferant: null, rechnungsdatum: null,
        zahlungsdatum: null, bruttobetrag_cent: null, automatisch_uebernommen_am: null, erstellt_am: 'b',
      },
    ],
    kostenposition: [{
      id: 'gst-1', beleg_id: 'gst', objekt_id: 'haus', kostenart_id: 'grundsteuer', betrag_cent: 12_000,
      leistungszeitraum_von: '2025-08-01', leistungszeitraum_bis: '2026-07-31', umlageschluessel: 'wohnflaeche',
      einheit_id: null, schluessel_herkunft: 'eigene_abrechnung', schluessel_durchgesehen_am: null, umlage_bestaetigt_am: null,
    }],
    kostenposition_einheit: [],
    kostenart: [{ id: 'grundsteuer', code: 'grundsteuer', bezeichnung: 'Grundsteuer', benutzer_id: null, umlagefaehigkeit: 'ja' }],
    vorwegabzug: [],
    abrechnung_pruefung: [{ objekt_id: 'haus', jahr: 2025, art: 'mietverhaeltnis', schluessel: 'mv' }],
    umlagepraxis: [],
    eigene_abrechnung: [{
      id: 'kopf', beleg_id: 'alt', objekt_id: 'haus', einheit_id: 'eg',
      zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31', nutzung_von: null, nutzung_bis: null,
    }],
    // Der Nachbau rechnet die Pfade der Abfrage nicht; die Zeile traegt die
    // Namen, unter denen die Abfrage sie liest (`form`, `zahlungskonto`).
    beleg_extraktion: [{
      beleg_id: 'alt', erstellt_am: '2025-09-01', form: 'eigene_abrechnung',
      zahlungskonto: teile.lesungKonto === undefined
        ? { iban: IBAN, kontoinhaber: 'Erbengemeinschaft Muster', fundstelle: `IBAN ${IBAN}` }
        : teile.lesungKonto,
    }],
  };
}

describe('Schritt 1 sagt, was beim Erzeugen fehlen wuerde (ADR 0369, Punkt 3)', () => {
  it('ohne Konto: der Hinweis kein_zahlungskonto, ohne Sperre', async () => {
    const p = await ladePruefung(datenbank(bestand()), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.ausgangsmaengel?.map((m) => m.art)).toEqual(['kein_zahlungskonto']);
    // Kein Hindernis: gesperrt wird erst beim Erzeugen.
    expect(p.hindernisse.map((h) => h.art)).not.toContain('kein_zahlungskonto');
  });

  it('mit Konto am Haus fehlt nichts', async () => {
    const p = await ladePruefung(datenbank(bestand({ objektKonto: IBAN })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.ausgangsmaengel).toEqual([]);
  });

  it('ohne Profil der Mangel profil_fehlt, und nach dem Konto wird dann nicht gefragt', async () => {
    const p = await ladePruefung(datenbank(bestand({ profil: null })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.ausgangsmaengel?.map((m) => m.art)).toEqual(['profil_fehlt']);
  });

  it('ein Mieter ohne Namen steht mit seinem Mietverhaeltnis da', async () => {
    const p = await ladePruefung(datenbank(bestand({ mieterName: false, objektKonto: IBAN })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.ausgangsmaengel).toMatchObject([{ art: 'kein_mieter', mietverhaeltnis: 'mv' }]);
  });
});

describe('Das Konto aus der alten Abrechnung (ADR 0369, Punkt 4)', () => {
  it('fehlt es im Profil, steht es als Vorschlag da, mit Herkunft', async () => {
    const p = await ladePruefung(datenbank(bestand()), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zahlungskonto_vorschlag).toEqual({
      iban: IBAN,
      ziel: 'profil',
      kontoinhaber: 'Erbengemeinschaft Muster',
      fundstelle: `IBAN ${IBAN}`,
      quelle_beleg_ids: ['alt'],
      zeitraum_von: '2024-08-01',
      zeitraum_bis: '2025-07-31',
      jahr_bezeichnung: '2024/2025',
    });
  });

  // Issue #1568: das zweite Haus mit eigenem Konto. Im Profil steht das des
  // ersten, die alte Abrechnung dieses Hauses nennt ein anderes.
  it('steht im Profil ein anderes Konto, steht das gelesene als Vorschlag fuer das Haus da', async () => {
    const mitKonto = { id: 'nutzer-1', anzeigename: 'E', bank_iban: 'DE89370400440532013000', bank_kontoinhaber: null };
    const p = await ladePruefung(datenbank(bestand({ profil: mitKonto })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zahlungskonto_vorschlag).toMatchObject({ iban: IBAN, ziel: 'objekt', quelle_beleg_ids: ['alt'] });
    // Es fehlt nichts: das Konto aus dem Profil gaelte. Der Vorschlag fragt nur.
    expect(p.ausgangsmaengel).toEqual([]);
  });

  it('steht im Profil dasselbe Konto, gibt es keinen Vorschlag', async () => {
    const gleich = { id: 'nutzer-1', anzeigename: 'E', bank_iban: IBAN, bank_kontoinhaber: null };
    const p = await ladePruefung(datenbank(bestand({ profil: gleich })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zahlungskonto_vorschlag).toBeNull();
  });

  it('hat das Haus ein eigenes Konto, gibt es keinen Vorschlag', async () => {
    const p = await ladePruefung(datenbank(bestand({ objektKonto: IBAN })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zahlungskonto_vorschlag).toBeNull();
  });

  it('ohne Profil kein Vorschlag: gespeichert wird ins Profil', async () => {
    const p = await ladePruefung(datenbank(bestand({ profil: null })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zahlungskonto_vorschlag).toBeNull();
  });

  it('traegt die Lesung kein Konto, gibt es keinen Vorschlag', async () => {
    const p = await ladePruefung(datenbank(bestand({ lesungKonto: null })), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.zahlungskonto_vorschlag).toBeNull();
  });
});

describe('Kein "Stimmt" je Mietverhaeltnis (ADR 0369, Punkt 1)', () => {
  it('eine gespeicherte Bestaetigung je Mietverhaeltnis wird nicht gelesen; das veraltete Feld ist immer wahr', async () => {
    const p = await ladePruefung(datenbank(bestand()), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.mietverhaeltnisse.map((m) => m.bestaetigt)).toEqual([true]);
    // Und sie zaehlt nicht als bestaetigte Luecke.
    expect(p.vollstaendigkeit.bestaetigt).not.toContain('mv');
  });
});

describe('Der Name "2025/2026" (ADR 0369, Punkt 5)', () => {
  it('die Liste der Abrechnungen nennt beide Jahre, Kennung und Jahr bleiben', async () => {
    const e = await ladeEntwuerfe(datenbank(bestand()));
    if (!e.ok) throw new Error(e.meldung);
    const a = e.entwuerfe.find((x) => x.jahr === 2025);
    expect(a).toBeDefined();
    expect(a!.id).toBe('haus:2025');
    expect(a!.jahr_bezeichnung).toBe('2025/2026');
  });

  it('die Regel: ein Kalenderjahr heisst nach dem Jahr, sonst nach beiden', () => {
    expect(abrechnungsjahr('2025-01-01', '2025-12-31')).toBe('2025');
    expect(abrechnungsjahr('2025-08-01', '2026-07-31')).toBe('2025/2026');
    expect(abrechnungsjahr(null, null)).toBeNull();
  });

  it('die Finanzen ueber alle Haeuser: ein Name nur, wenn alle Haeuser gleich beginnen', () => {
    const januar = { monat: 1, tag: 1 };
    const august = { monat: 8, tag: 1 };
    expect(jahrNameUeberAlle(2025, [januar, januar])).toBe('2025');
    expect(jahrNameUeberAlle(2025, [august, august])).toBe('2025/2026');
    expect(jahrNameUeberAlle(2025, [januar, august])).toBe('2025');
    expect(jahrNameUeberAlle(2025, [])).toBe('2025');
  });
});

describe('Die Durchsicht des Schluessels ist entfallen (ADR 0368)', () => {
  it('die Liste sagt an einer uebernommenen Rechnung nie "nicht durchgesehen"', async () => {
    const e = await ladeEntwuerfe(datenbank(bestand()));
    if (!e.ok) throw new Error(e.meldung);
    const p = e.entwuerfe.flatMap((x) => x.positionen).find((x) => x.id === 'gst-1');
    expect(p?.schluessel_herkunft).toBe('eigene_abrechnung');
    expect(p?.schluessel_durchgesehen_am).not.toBeNull();
  });

  it('die Regel des Zeitpunkts', () => {
    const jetzt = '2026-10-15T10:00:00.000Z';
    expect(durchgesehenFuerAnzeige({ schluessel_durchgesehen_am: '2026-10-01T00:00:00Z' }, undefined, jetzt)).toBe('2026-10-01T00:00:00Z');
    expect(durchgesehenFuerAnzeige({}, { vom_nutzer_geprueft: true }, jetzt)).toBe(jetzt);
    expect(durchgesehenFuerAnzeige({ umlage_bestaetigt_am: '2026-10-02T00:00:00Z' }, { vom_nutzer_geprueft: true }, jetzt))
      .toBe('2026-10-02T00:00:00Z');
    expect(durchgesehenFuerAnzeige({}, { vom_nutzer_geprueft: false, automatisch_uebernommen_am: '2026-10-03T00:00:00Z' }, jetzt))
      .toBe('2026-10-03T00:00:00Z');
    // Noch nicht uebernommen: nichts durchgesehen.
    expect(durchgesehenFuerAnzeige({}, { vom_nutzer_geprueft: false, automatisch_uebernommen_am: null }, jetzt)).toBeNull();
    expect(durchgesehenFuerAnzeige({}, undefined, jetzt)).toBeNull();
  });
});

describe('Die reinen Regeln', () => {
  it('Profil und Konto einmal fuer das Haus, die Empfaenger je Mietverhaeltnis', () => {
    const konto = { art: 'kein_zahlungskonto' as const, satz: 'x', objekt: 'haus' };
    const karte = new Map([
      ['a', { maengel: [konto, { art: 'kein_mieter' as const, satz: 'y', mietverhaeltnis: 'a', mieter: [] }] }],
      ['b', { maengel: [konto, { art: 'kein_mieter' as const, satz: 'y', mietverhaeltnis: 'b', mieter: [] }] }],
    ]);
    const liste = maengelDesHauses({ mietverhaeltnisse: karte as never }, ['a', 'b']);
    expect(liste.map((m) => m.art)).toEqual(['kein_zahlungskonto', 'kein_mieter', 'kein_mieter']);
  });

  it('der Vorschlag nimmt die juengste Abrechnung mit Konto, und bei zwei IBANs desselben Jahres keinen', () => {
    const quellen = [
      { beleg_id: 'a23', zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31' },
      { beleg_id: 'a24-eg', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31' },
      { beleg_id: 'a24-og', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31' },
      { beleg_id: 'a25', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31' },
    ];
    const k = (iban: string) => ({ iban, kontoinhaber: null, fundstelle: null });
    // 2025 traegt keines: es zaehlt 2024, beide Blaetter.
    const einig = new Map([['a23', k('DE89370400440532013000')], ['a24-eg', k(IBAN)], ['a24-og', k(IBAN)]]);
    expect(zahlungskontoVorschlagAus(quellen, einig)).toMatchObject({
      iban: IBAN, quelle_beleg_ids: ['a24-eg', 'a24-og'], jahr_bezeichnung: '2024',
    });
    const uneins = new Map([['a24-eg', k(IBAN)], ['a24-og', k('DE89370400440532013000')]]);
    expect(zahlungskontoVorschlagAus(quellen, uneins)).toBeNull();
    expect(zahlungskontoVorschlagAus(quellen, new Map())).toBeNull();
    // Eine IBAN, deren Pruefziffer nicht stimmt, wird nie vorgeschlagen.
    expect(zahlungskontoVorschlagAus(quellen, new Map([['a25', k('DE03120300000000202051')]]))).toBeNull();
  });
});

describe('Die abweichende Wohnflaeche nur, wo nach Flaeche verteilt wird (ADR 0385, Punkt 1)', () => {
  /** Der Bestand mit einer Flaeche im Kopf der alten Abrechnung und einem Schluessel an der Grundsteuer. */
  function mitFlaeche(flaeche: number, schluessel: string, einheit: Zeile = {}): Record<string, Zeile[]> {
    const b = bestand({ objektKonto: IBAN });
    b.eigene_abrechnung = b.eigene_abrechnung.map((k) => ({ ...k, bezugsgroesse_einheit_m2: flaeche, gesamtflaeche_m2: 200 }));
    b.kostenposition = b.kostenposition.map((p) => ({ ...p, umlageschluessel: schluessel }));
    b.einheit = b.einheit.map((e) => ({ ...e, wohnflaeche_herkunft: 'vertrag', ...einheit }));
    return b;
  }
  const hinweis = async (tabellen: Record<string, Zeile[]>) => {
    const p = await ladePruefung(datenbank(tabellen), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    return (p.hinweise_abrechnung ?? []).find((h) => h.art === 'wohnflaeche_weicht_ab');
  };

  it('steht da, wenn eine Zeile im Zeitraum nach Wohnflaeche geht, und haelt nichts an', async () => {
    const h = await hinweis(mitFlaeche(82, 'wohnflaeche'));
    expect(h && h.art === 'wohnflaeche_weicht_ab' && h.einheiten.map((e) => [e.einheit_id, e.eingetragen_hundertstel, e.abrechnung_hundertstel, e.beleg_id]))
      .toEqual([['eg', 8_000, 8_200, 'alt']]);
    const p = await ladePruefung(datenbank(mitFlaeche(82, 'wohnflaeche')), 'haus', 2025);
    if (!p.ok) throw new Error(p.meldung);
    expect(p.hindernisse).toEqual([]);
  });

  it('fehlt, wenn nichts nach Wohnflaeche verteilt wird', async () => {
    expect(await hinweis(mitFlaeche(82, 'einheiten'))).toBeUndefined();
  });

  it('fehlt, wenn die Abweichung in Zehnteln verschwindet (ADR 0385, Folgen)', async () => {
    expect(await hinweis(mitFlaeche(80.04, 'wohnflaeche'))).toBeUndefined();
    expect(await hinweis(mitFlaeche(80.06, 'wohnflaeche'))).toBeDefined();
  });

  it('fehlt mit der gemerkten Antwort, und kommt mit einer anderen eingetragenen Flaeche wieder', async () => {
    const behalten = { wohnflaeche_behalten_m2: '80', wohnflaeche_behalten_abrechnung_m2: '82', wohnflaeche_behalten_beleg_id: 'alt' };
    expect(await hinweis(mitFlaeche(82, 'wohnflaeche', behalten))).toBeUndefined();
    expect(await hinweis(mitFlaeche(82, 'wohnflaeche', { ...behalten, wohnflaeche_m2: '79' }))).toBeDefined();
  });
});

describe('Wohin der Vorschlag gehoert (Issue #1568)', () => {
  const v = {
    iban: 'DE89370400440532013000', kontoinhaber: null, fundstelle: null, quelle_beleg_ids: ['a'],
    zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', jahr_bezeichnung: '2024',
  };
  it('ohne Konto im Profil ins Profil', () => {
    expect(kontovorschlagMitZiel(v, null)).toEqual({ ...v, ziel: 'profil' });
  });
  it('mit anderem Konto im Profil an das Haus', () => {
    expect(kontovorschlagMitZiel(v, { iban: 'DE02120300000000202051', kontoinhaber: null })?.ziel).toBe('objekt');
  });
  it('mit demselben Konto keiner, auch anders geschrieben und mit anderem Inhaber', () => {
    expect(kontovorschlagMitZiel(v, { iban: 'de89 3704 0044 0532 0130 00', kontoinhaber: 'Jemand' })).toBeNull();
  });
  it('ohne gelesenes Konto keiner', () => {
    expect(kontovorschlagMitZiel(null, null)).toBeNull();
  });
});
