// Umlegbarkeit an der Rechnung (ADR 0495, #1645) und das Haus mit einer
// Einheit (ADR 0496, #1646), rein. Erfundene Daten nach den Sollwerten der
// Issues; die Vertragsfrage steht in tests/vertragsklausel.test.ts.
import { describe, expect, it } from 'vitest';
import { aufDieEinzigeEinheit, nieUmlagefaehigerSchluessel, vorbelegungAus, type Belegkopf, type Rechnungsbestand } from '../lib/belegvorbelegung.ts';
import { antwortDerPosition, klaerungsmaengel, rueckfrageErlassen } from '../lib/klaerung.ts';
import { maengelMitKennung, wasGeaendert } from '../lib/server/bestaetigen.ts';
import { alsSelbstGetragen, beantworteVertragsfrage, trageSelbst, vertragsfrageAus } from '../lib/server/umlegbarkeit.ts';
import { vorgeschlagenIn, vorgeschlagenInAllen } from '../lib/server/selbst-gewaehlt.ts';
import { mitAntwortBeiNichtUmlagefaehig } from '../lib/server/belegentwurf.ts';
import { satzZu } from '../lib/meldungen.ts';
import { vertragslageDerPositionen } from '../lib/vertragsklausel.ts';
import { rechneAbrechnung, type Mietverhaeltnis } from '../lib/abrechnung/abrechnung.ts';
import type { GepruefterBeleg, GeprueftePosition } from '../lib/beleg/pruefung.ts';
import type { Belegvorbelegung, BestaetigungEingang, PositionEingang, PositionEntwurf } from '../lib/vertrag.ts';

const KOPF: Belegkopf = {
  objekt_id: 'o', lieferant: 'Handwerk', rechnungsnummer: '1', rechnungsdatum: '2026-07-18', zahlungsdatum: null,
  bezahlt_im_jahr: null, bruttobetrag_cent: 38_324, nettobetrag_cent: null, notiz: null,
};

function rechnung(zeilen: GeprueftePosition[], mehr: Record<string, unknown> = {}): GepruefterBeleg {
  return {
    form: 'rechnung', istRechnung: true, dokumentart: 'rechnung', empfaenger: null, kategorie: 'traegt_kosten', ausgang: 'vollstaendig',
    vollstaendigkeit: {}, lieferant: 'Handwerk', rechnungsnummer: '1', rechnungsdatum: '2026-07-18',
    bruttobetragCent: zeilen.reduce((n, z) => n + (z.betragCent ?? 0), 0), nettobetragCent: null, ustSatzHundertstel: null,
    positionen: zeilen, positionsbasis: 'brutto', bereitsGezahltCent: null, zahlbetragCent: null, befunde: [], konfidenz: 1,
    ...mehr,
  } as unknown as GepruefterBeleg;
}
const zeile = (bezeichnung: string, betragCent: number): GeprueftePosition =>
  ({ bezeichnung, betragCent, von: '2026-07-03', bis: '2026-07-03', fundstelle: bezeichnung }) as GeprueftePosition;

const BESTAND: Rechnungsbestand = {
  wohnungen: [{ id: 'eg', bezeichnung: 'Erdgeschoss' }, { id: 'og1', bezeichnung: '1. Geschoss mitte' }],
  mietverhaeltnisse: [
    { id: 'mv-eg', einheit_id: 'eg', beginn: '2000-01-01', ende: null, mieter: [{ vorname: 'Erika', nachname: 'Muster' }] },
    { id: 'mv-og1', einheit_id: 'og1', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Max', nachname: 'Beispiel' }] },
  ],
};

function mitPositionen(ps: Partial<PositionEntwurf>[]): Belegvorbelegung {
  const positionen = ps.map((p) => ({
    kostenart_code: null, betrag_cent: 100, leistungszeitraum_von: '2026-01-01', leistungszeitraum_bis: '2026-01-01',
    umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], ...p,
  })) as PositionEntwurf[];
  return {
    entwurf: { ...KOPF, positionen },
    zeilen: positionen.map(() => ({ wortlaut: null, fundstelle: null, warum: null, kandidaten: [], betrag_aus: 'zeile' })),
  } as unknown as Belegvorbelegung;
}

describe('Nie Umlagefähiges geht nie direkt auf eine Wohnung (ADR 0495, Punkt 1)', () => {
  it('Reparatur mit dem Namen des Mieters: nicht umlagefähig, keine Wohnung (Testfall Duscharmatur)', () => {
    const g = rechnung([zeile('Reparatur Duscharmatur', 38_324)], { wohnung: { wortlaut: 'Wohnung Herr Beispiel', fundstelle: null } });
    const p = vorbelegungAus(g, KOPF, BESTAND)!.entwurf.positionen[0];
    expect(p.kostenart_code).toBe('instandhaltung');
    expect(p).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', einheit_id: null });
  });

  it('eine umlegbare Zeile mit demselben Namen geht weiter direkt auf die Wohnung', () => {
    const g = rechnung([zeile('Wartung Rauchwarnmelder', 2_000)], { wohnung: { wortlaut: 'Wohnung Herr Beispiel', fundstelle: null } });
    expect(vorbelegungAus(g, KOPF, BESTAND)!.entwurf.positionen[0]).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: 'og1' });
  });

  it('ohne Kostenart keine Wohnung aus der Rechnung und kein Hinweis darauf (Durchsicht 1, Befund 5)', () => {
    const g = rechnung([zeile('Anfahrt', 2_000)], { wohnung: { wortlaut: 'Wohnung Herr Beispiel', fundstelle: null } });
    const v = vorbelegungAus(g, KOPF, BESTAND)!;
    expect(v.entwurf.positionen[0]).toMatchObject({ kostenart_code: null, umlageschluessel: null, einheit_id: null });
    expect(v.zeilen[0].einheit_aus).toBeUndefined();
  });

  it('auch ohne Haus: nie Umlagefähiges trägt seinen Standardschlüssel', () => {
    const p = vorbelegungAus(rechnung([zeile('Reparatur Fassade', 110_305)]), KOPF, null)!.entwurf.positionen[0];
    expect(p).toMatchObject({ kostenart_code: 'instandhaltung', umlageschluessel: 'nicht_umlagefaehig' });
  });

  it('nieUmlagefaehigerSchluessel liest den Katalog', () => {
    expect(nieUmlagefaehigerSchluessel('instandhaltung')).toBe('nicht_umlagefaehig');
    expect(nieUmlagefaehigerSchluessel('versicherung_nicht_umlegbar')).toBe('nicht_umlagefaehig');
    expect(nieUmlagefaehigerSchluessel('grundsteuer')).toBeNull();
    expect(nieUmlagefaehigerSchluessel('heizung_wartung')).toBeNull();
    expect(nieUmlagefaehigerSchluessel(null)).toBeNull();
  });
});

describe('Haus mit einer Einheit: „umlegbar ja oder nein“ aus dem Katalog (ADR 0496, Punkt 3)', () => {
  const v = aufDieEinzigeEinheit(mitPositionen([
    { kostenart_code: 'instandhaltung' },
    { kostenart_code: 'versicherung_umlegbar' },
    { kostenart_code: 'heizung_wartung' },
    { kostenart_code: 'heizung_wartung', klaerung_antwort: 'umlagefaehig' },
    { kostenart_code: 'rauchwarnmelder_wartung' },
    { kostenart_code: null },
    { kostenart_code: 'grundsteuer', umlageschluessel: 'wohnflaeche' },
  ]), 'e1');
  const ps = v.entwurf.positionen;

  it('nie umlagefähig: nein (Testfall Zimmerei: nicht direkt)', () => expect(ps[0]).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', einheit_id: null }));
  it('umlagefähig: ja, direkt auf die Einheit (kein kein_schluessel)', () => expect(ps[1]).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: 'e1' }));
  it('Rückfrage offen: offen, kein ja aus einer fehlenden Antwort', () => expect(ps[2]).toMatchObject({ umlageschluessel: null, einheit_id: null }));
  it('Rückfrage mit umlagefähig beantwortet: ja', () => expect(ps[3]).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: 'e1' }));
  it('§ 2 Nr. 17 ohne bekannten Vertrag: offen', () => expect(ps[4].umlageschluessel).toBeNull());
  it('ohne Kostenart: offen', () => expect(ps[5].umlageschluessel).toBeNull());
  it('ein Schlüssel bleibt', () => expect(ps[6]).toMatchObject({ umlageschluessel: 'wohnflaeche', einheit_id: null }));

  it('eine Direktzuordnung aus der Wohnung der Rechnung an einer offenen Rückfrage wird offen (E-Check)', () => {
    const w = aufDieEinzigeEinheit(mitPositionen([
      { kostenart_code: 'sonstige_betriebskosten', umlageschluessel: 'direktzuordnung', einheit_id: 'e1' },
      { kostenart_code: 'instandhaltung', umlageschluessel: 'direktzuordnung', einheit_id: 'e1' },
      { kostenart_code: 'schornsteinfeger', umlageschluessel: 'direktzuordnung', einheit_id: 'e1' },
    ]), 'e1').entwurf.positionen;
    expect(w.map((p) => [p.umlageschluessel, p.einheit_id])).toEqual([[null, null], ['nicht_umlagefaehig', null], ['direktzuordnung', 'e1']]);
  });

  it('wird die Zuordnung offen, fällt der Hinweis auf die Wohnung mit (Durchsicht 1, Befund 9)', () => {
    const vor = mitPositionen([
      { kostenart_code: 'sonstige_betriebskosten', umlageschluessel: 'direktzuordnung', einheit_id: 'e1' },
      { kostenart_code: 'schornsteinfeger', umlageschluessel: 'direktzuordnung', einheit_id: 'e1' },
    ]);
    vor.zeilen = vor.zeilen.map((z) => ({ ...z, einheit_aus: 'name' as const }));
    const w = aufDieEinzigeEinheit(vor, 'e1');
    expect(w.zeilen.map((z) => z.einheit_aus ?? null)).toEqual([null, 'name']);
  });

  it('§ 2 Nr. 17 mit vereinbartem Vertrag: ja', () => {
    const vor = mitPositionen([{ kostenart_code: 'rauchwarnmelder_wartung' }]);
    vor.zeilen[0] = { ...vor.zeilen[0], vertragslage: { vorschlag: { umlageschluessel: null, satz: '' } } as never };
    expect(aufDieEinzigeEinheit(vor, 'e1').entwurf.positionen[0]).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: 'e1' });
  });
});

describe('Keine Frage bei „nicht umlagefähig“ (ADR 0495, Punkt 2)', () => {
  it('die Rückfrage gilt als beantwortet, auch ohne Antwort (Testfall Rohrreinigung)', () => {
    expect(klaerungsmaengel({ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig' }, 'Position 1')).toEqual([]);
    expect(antwortDerPosition({ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig' })).toBe('nicht_umlagefaehig');
  });

  it('ohne Schlüssel bleibt die Rückfrage Pflicht', () => {
    expect(klaerungsmaengel({ kostenart_code: 'rohrreinigung', umlageschluessel: null }, 'Position 1')).toHaveLength(1);
    expect(antwortDerPosition({ kostenart_code: 'rohrreinigung', umlageschluessel: null })).toBeNull();
  });

  it('ein ausdrücklicher Widerspruch bleibt ein Mangel', () => {
    expect(klaerungsmaengel({ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'umlagefaehig' }, 'Position 1')).toHaveLength(1);
  });

  it('die Vorbelegung trägt die Antwort, gleich woher der Schlüssel kommt', () => {
    const v = mitAntwortBeiNichtUmlagefaehig(mitPositionen([
      { kostenart_code: 'hauswart', umlageschluessel: 'nicht_umlagefaehig' },
      { kostenart_code: 'instandhaltung', umlageschluessel: 'nicht_umlagefaehig' },
    ]));
    expect(v.entwurf.positionen.map((p) => p.klaerung_antwort ?? null)).toEqual(['nicht_umlagefaehig', null]);
  });
});

describe('Selbst gewählte Wartung ohne Rückfrage (ADR 0495, Punkt 5)', () => {
  it('erlassen nur, was der Server nicht vorschlägt; nicht festzustellen heißt fragen', () => {
    expect(rueckfrageErlassen([])).toEqual(['heizung_wartung']);
    expect(rueckfrageErlassen(['heizung_wartung'])).toEqual([]);
    expect(rueckfrageErlassen(null)).toEqual([]);
  });

  it('selbst gewählt: keine Rückfrage, der Server setzt „umlagefähig“ (Testfall Durchlauferhitzer)', () => {
    const p = { kostenart_code: 'heizung_wartung', umlageschluessel: 'direktzuordnung' as const };
    expect(klaerungsmaengel(p, 'Position 1', ['heizung_wartung'])).toEqual([]);
    expect(antwortDerPosition(p, ['heizung_wartung'])).toBe('umlagefaehig');
  });

  it('vorgeschlagen: genau eine Frage', () => {
    expect(klaerungsmaengel({ kostenart_code: 'heizung_wartung', umlageschluessel: null }, 'Position 1', [])).toHaveLength(1);
  });

  it('nur die Heizungswartung, nicht die übrigen Kostenarten mit Rückfrage', () => {
    expect(klaerungsmaengel({ kostenart_code: 'wartung_unbestimmt', umlageschluessel: null }, 'Position 1', ['heizung_wartung'])).toHaveLength(1);
  });

  it('über alle Lesungen; die jüngste fehlgeschlagen oder ohne Vorschlag heißt fragen (Durchsicht 1, Befund 3)', () => {
    const wartung = rechnung([zeile('Wartung an Gasheizkessel', 20_000)]);
    const fassade = rechnung([zeile('Reparatur Fassade', 1_000)]);
    expect(vorgeschlagenInAllen([])).toEqual([]);
    expect(vorgeschlagenInAllen([{ vorschlag: fassade }, { vorschlag: wartung }])).toContain('heizung_wartung');
    expect(rueckfrageErlassen(vorgeschlagenInAllen([{ vorschlag: fassade }, { vorschlag: wartung }]))).toEqual([]);
    expect(vorgeschlagenInAllen([{ vorschlag: null }, { vorschlag: fassade }])).toBeNull();
    expect(vorgeschlagenInAllen([{ vorschlag: fassade, fehler: 'Zeitueberschreitung' }])).toBeNull();
    expect(rueckfrageErlassen(vorgeschlagenInAllen([{ vorschlag: fassade }]))).toEqual(['heizung_wartung']);
  });

  it('die vom Server gesetzte Antwort zählt beim Neuübernehmen nicht als Änderung (Durchsicht 1, Befund 7)', () => {
    const gespeichert = eingang([{ kostenart_code: 'heizung_wartung', umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' }]);
    const neu = eingang([{ kostenart_code: 'heizung_wartung', umlageschluessel: 'wohnflaeche' }]);
    expect(wasGeaendert(gespeichert, neu, 'rechnung', ['heizung_wartung'])).toBe('nichts');
    expect(wasGeaendert(gespeichert, neu, 'rechnung', [])).toBe('mehr');
    const nu = eingang([{ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' }]);
    expect(wasGeaendert(nu, eingang([{ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig' }]), 'rechnung')).toBe('nichts');
  });

  it('die Vorbelegung einer Kesselwartung schlägt sie vor, auch als Kandidat', () => {
    expect(vorgeschlagenIn(rechnung([zeile('Wartung an Gasheizkessel', 20_000)]))).toContain('heizung_wartung');
    expect(vorgeschlagenIn(rechnung([zeile('Reparatur Fassade', 1_000)]))).not.toContain('heizung_wartung');
    expect(vorgeschlagenIn(null)).toEqual([]);
    expect(vorgeschlagenIn({ form: 'messdienstabrechnung' })).toBeNull();
  });
});

function eingang(positionen: Partial<PositionEingang>[]): BestaetigungEingang {
  return {
    lieferant: 'Handwerk', rechnungsnummer: '1', rechnungsdatum: '2026-07-18', zahlungsdatum: null, bezahlt_im_jahr: null,
    bruttobetrag_cent: 38_324, nettobetrag_cent: null,
    positionen: positionen.map((p) => ({
      kostenart_code: 'instandhaltung', betrag_cent: 100, leistungszeitraum_von: '2026-07-03', leistungszeitraum_bis: '2026-07-03', ...p,
    })) as PositionEingang[],
  } as BestaetigungEingang;
}

describe('Kostenart freiwillig bei „nicht umlagefähig“ (ADR 0495, Punkt 6)', () => {
  const kostenartFehlt = (e: BestaetigungEingang) => maengelMitKennung(e).filter((m) => m.feld === 'position.1.kostenart_code');

  it('Elektrikerrechnung ohne Kostenart mit „nicht umlagefähig“: kein Mangel', () => {
    expect(kostenartFehlt(eingang([{ kostenart_code: '', umlageschluessel: 'nicht_umlagefaehig' }]))).toEqual([]);
    expect(kostenartFehlt(eingang([{ kostenart_code: null as unknown as string, umlageschluessel: 'nicht_umlagefaehig' }]))).toEqual([]);
  });

  it('ohne Kostenart und verteilt: Mangel', () => {
    expect(kostenartFehlt(eingang([{ kostenart_code: '', umlageschluessel: 'wohnflaeche' }]))).toHaveLength(1);
    expect(kostenartFehlt(eingang([{ kostenart_code: '', umlageschluessel: null }]))).toHaveLength(1);
  });

  it('eine Rückfrage-Kostenart mit „nicht umlagefähig“ ohne Antwort: kein Mangel', () => {
    expect(maengelMitKennung(eingang([{ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig' }]))).toEqual([]);
  });

  it('die selbst gewählte Wartung ohne Antwort: kein Mangel, wenn erlassen', () => {
    const e = eingang([{ kostenart_code: 'heizung_wartung', umlageschluessel: 'wohnflaeche' }]);
    expect(maengelMitKennung(e, false, ['heizung_wartung'])).toEqual([]);
    expect(maengelMitKennung(e, false, [])).toHaveLength(1);
  });
});

describe('„Reparatur, trage ich selbst“ (ADR 0495, Punkt 7)', () => {
  it('eine Position: Summe in ganzen Cent, Instandhaltung, nicht umlagefähig, ganzer Zeitraum, Lohnkosten summiert', () => {
    const e = alsSelbstGetragen(eingang([
      { kostenart_code: 'heizung', betrag_cent: 14_280, leistungszeitraum_von: '2026-07-10', leistungszeitraum_bis: '2026-07-17', umlageschluessel: 'direktzuordnung', einheit_id: 'og1', lohnkosten_cent: 5_000 },
      { kostenart_code: '', betrag_cent: 10_383, leistungszeitraum_von: '2026-07-03', leistungszeitraum_bis: '2026-07-03' },
      { betrag_cent: 4_641, lohnkosten_cent: 1_000, klaerung_antwort: 'umlagefaehig' },
      { betrag_cent: 9_020 },
    ]));
    expect(e.positionen).toEqual([{
      kostenart_code: 'instandhaltung', betrag_cent: 38_324, leistungszeitraum_von: '2026-07-03', leistungszeitraum_bis: '2026-07-17',
      umlageschluessel: 'nicht_umlagefaehig', einheit_id: null, betraege_je_einheit: [], lohnkosten_cent: 6_000,
    }]);
    expect(maengelMitKennung(e)).toEqual([]);
  });

  it('ohne Lohnkosten keine; der Kopf bleibt', () => {
    const e = alsSelbstGetragen(eingang([{ betrag_cent: 1 }, { betrag_cent: 2 }]));
    expect(e.positionen[0]).not.toHaveProperty('lohnkosten_cent');
    expect(e.lieferant).toBe('Handwerk');
  });

  it('ein Betrag, der keiner ist, wird nicht geraten: der Mangel kommt vom Bestätigen', () => {
    const e = alsSelbstGetragen(eingang([{ betrag_cent: 1 }, { betrag_cent: 1.5 }]));
    expect(e.positionen[0].betrag_cent).toBeNull();
    expect(maengelMitKennung(e).map((m) => m.feld)).toContain('position.1.betrag_cent');
  });

  it('ohne Zeitraum an jeder Position wird keiner erfunden', () => {
    const e = alsSelbstGetragen(eingang([{ leistungszeitraum_von: '', leistungszeitraum_bis: '' }]));
    expect(maengelMitKennung(e).map((m) => m.feld)).toContain('position.1.leistungszeitraum');
  });
});

/** Ein Client, der nur den Beleg kennt und jedes Schreiben verweigert. */
function nurBeleg(beleg: Record<string, unknown>) {
  const abfrage = (tabelle: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'is', 'order', 'limit']) q[m] = () => q;
    q.maybeSingle = async () => ({ data: tabelle === 'beleg' ? beleg : null, error: null });
    q.then = (ok: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok);
    for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = () => { throw new Error(`Schreiben ${tabelle}`); };
    return q;
  };
  return { client: { from: abfrage }, benutzerId: 'u' } as never;
}

describe('Die Handlungen an der Rechnung sagen ab, wo sie nicht gelten', () => {
  it('„Reparatur, trage ich selbst“ nur an einer Rechnung (Durchsicht 1, Befund 11)', async () => {
    for (const art of ['hausgeldabrechnung', 'messdienstabrechnung', 'gebuehrenbescheid', null]) {
      const r = await trageSelbst(nurBeleg({ id: 'b', geltende_art: art }), 'b', eingang([{}]));
      expect(r).toMatchObject({ ok: false, kennung: 'selbst_tragen_nur_rechnung' });
    }
  });

  it('die Vertragsfrage an einer Zeile mit „nicht umlagefähig“: abgesagt, nichts geschrieben (Durchsicht 1, Befund 6)', async () => {
    const r = await beantworteVertragsfrage(nurBeleg({ id: 'b', objekt_id: 'o', rechnungsdatum: null, vom_nutzer_geprueft: false }), 'b', {
      position: { kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: null }, umlegen: false,
    });
    expect(r).toMatchObject({ ok: false, kennung: 'vertragsfrage_nicht_gestellt' });
  });
});

describe('Der gespeicherte Entwurf (Durchsicht 2 zu A3)', () => {
  const unbekannt = ['a', 'b'].map((id) => ({
    id, einheit_id: `e-${id}`, einheit: `Wohnung ${id}`, beginn: '2020-01-01', ende: null, art: null, zeilen: [], beleg_id: null,
  }));
  const positionen = mitPositionen([
    { kostenart_code: 'rohrreinigung', umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' },
    { kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' },
    { kostenart_code: 'sonstige_betriebskosten', umlageschluessel: null },
    { kostenart_code: 'instandhaltung', umlageschluessel: 'nicht_umlagefaehig' },
  ]).entwurf.positionen;

  it('trägt die Vertragsfrage je Position, mit denselben Ausnahmen, und ändert die Positionen nicht', () => {
    const vorher = JSON.stringify(positionen);
    const lagen = vertragslageDerPositionen(positionen, unbekannt, '2026-01-10');
    expect(lagen.map((l) => (l === null ? null : { ids: l.frage?.mietverhaeltnis_ids, nach: l.frage?.nach_rueckfrage }))).toEqual([
      { ids: ['a', 'b'], nach: true }, null, { ids: ['a', 'b'], nach: true }, null,
    ]);
    expect(JSON.stringify(positionen)).toBe(vorher);
  });

  it('im Haus mit einer Einheit keine Frage', () => {
    expect(vertragslageDerPositionen(positionen, unbekannt.slice(0, 1), '2026-01-10', true)).toEqual([null, null, null, null]);
  });

  it('die leere Kostenart ist gespeichert wie geschickt: kein Neuübernehmen (#1039)', () => {
    const gespeichert = eingang([{ kostenart_code: '', umlageschluessel: 'nicht_umlagefaehig' }]);
    for (const neu of [
      eingang([{ kostenart_code: null as unknown as string, umlageschluessel: 'nicht_umlagefaehig' }]),
      eingang([{ kostenart_code: undefined as unknown as string, umlageschluessel: 'nicht_umlagefaehig' }]),
    ]) expect(wasGeaendert(gespeichert, neu, 'rechnung')).toBe('nichts');
  });
});

describe('Der Rumpf der Vertragsfrage (ADR 0495, Punkt 4)', () => {
  it('geformt nur mit Kostenart und Antwort', () => {
    const p = { kostenart_code: 'rohrreinigung', umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' };
    expect(vertragsfrageAus({ position: p, umlegen: false })?.position).toMatchObject({ kostenart_code: 'rohrreinigung', klaerung_antwort: 'umlagefaehig' });
    expect(vertragsfrageAus({ position: p })).toBeNull();
    expect(vertragsfrageAus({ position: { ...p, umlageschluessel: 'quer' }, umlegen: true })).toBeNull();
    expect(vertragsfrageAus({ position: { ...p, klaerung_antwort: 'vielleicht' }, umlegen: true })).toBeNull();
    expect(vertragsfrageAus(null)).toBeNull();
  });
});

describe('Der Titel (ADR 0495, Punkt 8)', () => {
  it('steht im Katalog', () => expect(satzZu('umlegbar_frage', {})).toBe('Darf die Rechnung auf den Mieter umgelegt werden?'));
});

describe('Mieterwechsel im Haus mit einer Einheit (ADR 0496, Punkt 5)', () => {
  it('eine umlegbare Direktzuordnung wird nach Tagen auf beide Mietverhältnisse geteilt', () => {
    const jahr = { von: '2025-01-01', bis: '2025-12-31' };
    const mv = (id: string, von: string, bis: string): Mietverhaeltnis => ({
      id, einheitId: 'e1', bezeichnung: id, von, bis,
      belegungen: [{ von, bis, personenHundertstel: 100 }],
      vorauszahlungen: [{ abTag: von, betriebskostenCent: 0, heizkostenCent: 0 }],
    });
    // 01.01. bis 30.06. = 181 Tage, 01.07. bis 31.12. = 184 Tage.
    //   36.500 * 181 / 365 = 18.100, 36.500 * 184 / 365 = 18.400.
    const a = rechneAbrechnung(jahr, [{ id: 'e1', wohnflaecheZehntel: 800, miteigentumsanteil: 1 }],
      [mv('alt', '2025-01-01', '2025-06-30'), mv('neu', '2025-07-01', '2025-12-31')],
      [{ id: 'k', bezeichnung: 'Versicherung umlegbar', betragCent: 36_500, schluessel: 'direktzuordnung', vorgabe: { einheitId: 'e1' } }]);
    expect(a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'alt')!.summeCent).toBe(18_100);
    expect(a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'neu')!.summeCent).toBe(18_400);
    expect(a.vermieterCent).toBe(0);
  });
});
