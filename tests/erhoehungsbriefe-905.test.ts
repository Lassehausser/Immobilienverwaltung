// Jeder Brief einer Mieterhoehung bleibt eine eigene Mietanpassung.
// ADR 0392, Issue #905.
//
// Der Fall ist der vom 2026-10-08, ohne Personenbezug nachgebaut (ADR 0018):
// Haus A rechnet von Maerz bis Februar ab, abgerechnet ist bis Februar 2025.
// Drei Wohnungen, die Lesungen in der Form, in der sie am Tag ankamen:
//
// - EG (Vertrag 1982 in Mark): zwei Briefe vom 02.09.2009 und 26.03.2019,
//   620 ab 01.01.2010 und 700 ab 01.07.2019, jeweils zuzueglich Nebenkosten.
// - 2. OG (Vertrag 1997 in Mark): zwei Dateien mit je einem Brief vom selben
//   Tag, 590 (Erhoehung um 50) ab 01.01.2010 und 670 ab 01.07.2019. Das Modell
//   hatte sie zu einem Dokument zusammengefuegt.
// - UG (Vertrag 2013, 300 und 50): eine Datei mit einer Bestaetigung vom
//   28.10.2025 (340 und 95, ohne Stichtag) und einem Brief vom 26.03.2019
//   (340 ab 01.07.2019).
//
// Sollwerte aus #905: EG 620 ab 01.01.2010, 700 ab 01.07.2019; 2. OG 590 ab
// 01.01.2010, 670 ab 01.07.2019; UG 300/50 bis 30.06.2019, 340/50 ab
// 01.07.2019, die 95 ab einem Tag, den niemand kennt -- also eine Frage.
// Geprueft wird ohne Datenbank, und jede Lesung in beiden Reihenfolgen der
// Dateien: das Ergebnis muss gleich bleiben.

import { describe, expect, it } from 'vitest';
import { verschmelzeSeiten, type Seitenlesung } from '@/lib/beleg/seiten';
import { briefeAus } from '@/lib/beleg/briefe';
import { verstoesse, wendeGrenzenAn, type Grenzblatt } from '@/lib/beleg/zusammenfuegen';
import { grenzeDerSchreiben } from '@/lib/abrechnungsjahr';
import { fruehestensVor, stichtagNachGrenze } from '@/lib/mietanpassung';
import {
  briefeDesSchreibens, schreibenAusLesung, vertragszielAusLesung, type GelesenesSchreiben, type Vertragsziel,
} from '@/lib/server/mietanpassung';
import {
  abwahlmaengel, anfangAusFeldern, bestaetigungsmaengel, erledigteDateien, ordneSchreibenDemVertragZu, planeAnpassungen,
  type Vertragsanpassung,
} from '@/lib/server/vertragsanpassungen';
import { betraegeFuerStufe, erledigtschluessel, ordneAnpassungenZu, ungelesenesSchreiben } from '@/lib/server/mietanpassung';
import { weitereSchreiben } from '@/lib/beleg/briefe';
import { beginntSchreiben } from '@/lib/beleg/zusammenfuegen';
import { erhoehungFragbar, erhoehungsfrage, erhoehungsschluessel } from '@/lib/rueckfragen';
import { hinweisAufZweitesSchreiben } from '@/lib/beleg/schreiben';

const HEUTE = '2026-10-16';
const ANSCHRIFT = { objekt_strasse: 'Grünleswiesen', objekt_hausnummer: '21', objekt_plz: '70619', objekt_ort: 'Stuttgart' };

/** Haus A: Abrechnungsjahr ab 1. Maerz, abgerechnet sind 2023/24 und 2024/25. */
const ABGERECHNET = [{ von: '2023-03-01', bis: '2024-02-29' }, { von: '2024-03-01', bis: '2025-02-28' }];
const GRENZE = grenzeDerSchreiben(HEUTE, { monat: 3, tag: 1 }, ABGERECHNET);

function vertrag(id: string, beginn: string, mieter: [string, string][]): Vertragsziel {
  const ziel = vertragszielAusLesung(id, { form: 'mietvertrag', mietbeginn: beginn }, {
    ...ANSCHRIFT, mieter: mieter.map(([vorname, nachname]) => ({ vorname, nachname })),
  });
  if (!ziel) throw new Error(id);
  return ziel;
}
const EG = vertrag('eg', '1982-10-01', [['Clara', 'Muster']]);
const OG2 = vertrag('og2', '1997-01-14', [['Doris', 'Köhler']]);
const UG = vertrag('ug', '2013-03-01', [['Bernd', 'Beispiel'], ['Anna', 'Beispiel']]);
const ZIELE = [EG, OG2, UG];
const ANFANG = {
  // Die Vertraege in Mark haben keinen Betrag in Euro; der des UG bleibt der des Vertrags.
  eg: anfangAusFeldern({}),
  og2: anfangAusFeldern({}),
  ug: anfangAusFeldern({ kaltmiete_cent: { wert: 30_000 }, vorauszahlung_betriebskosten_cent: { wert: 5_000 } }),
};

const LEER = {
  dokumentart: 'mietanpassung', anmerkung: null, anlass: 'mieterhoehung', vermieter: null, ...ANSCHRIFT,
  einheit_lage: null, kaltmiete_alt: null, kaltmiete_neu: null, vorauszahlung_betriebskosten_alt: null,
  vorauszahlung_betriebskosten_neu: null, vorauszahlung_heizkosten_alt: null, vorauszahlung_heizkosten_neu: null,
  gesamtmiete_alt: null, gesamtmiete_neu: null, zustimmung_erforderlich: true, zustimmung_datum: null,
  erhoehung_betrag: null, nur_bestaetigung: false, gilt_ab: null, schreiben_datum: null,
};
const an = (...namen: [string, string][]) => namen.map(([vorname, nachname]) => ({ vorname, nachname, fundstelle: null }));

// --- Die Lesungen je Datei --------------------------------------------------

const EG_2009 = {
  ...LEER, anlass: 'modernisierung', mieter: an(['Clara', 'Muster']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  kaltmiete_neu: '620,00', kaltmiete_neu_fundstelle: '€ 620,00 zusätzlich Nebenkosten', erhoehung_betrag: '55,00',
};
const EG_2019 = {
  ...LEER, mieter: an(['Clara', 'Muster']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
  kaltmiete_neu: '700,00', kaltmiete_neu_fundstelle: '€ 700,00 zusätzlich Nebenkosten',
};
const OG2_2009 = {
  ...LEER, anlass: 'modernisierung', mieter: an(['Doris', 'Köhler']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  kaltmiete_neu: '590,00', erhoehung_betrag: '50,00',
};
const OG2_2019 = {
  ...LEER, mieter: an(['Doris', 'Köhler']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670,00',
};
const UG_2019 = {
  schreiben_datum: '2019-03-26', anlass: 'mieterhoehung', gilt_ab: '2019-07-01', kaltmiete_neu: '340,00',
  vorauszahlung_betriebskosten_neu: '50,00', nur_bestaetigung: false, zustimmung_erforderlich: true,
};
const UG_2025 = {
  schreiben_datum: '2025-10-28', anlass: null, gilt_ab: null, kaltmiete_neu: '340,00',
  vorauszahlung_betriebskosten_neu: '95,00', nur_bestaetigung: true, zustimmung_erforderlich: false,
};
/** Die eine Datei im UG, wie der neue Fragebogen sie liest: das erste Schreiben oben, das zweite in der Liste. */
function ugDatei(erstes: Record<string, unknown>, zweites: Record<string, unknown>): Record<string, unknown> {
  return { ...LEER, mieter: an(['Anna', 'Beispiel'], ['Bernd', 'Beispiel']), ...erstes, weitere_schreiben: [zweites] };
}

/** Ein Dokument aus mehreren Dateien, in der Reihenfolge des Hochladens. */
function dokument(...dateien: Record<string, unknown>[]): Record<string, unknown> {
  const lesungen: Seitenlesung[] = dateien.map((gelesen, i) => ({ seite: i + 1, gelesen }));
  return verschmelzeSeiten(lesungen).roh;
}

function schreibenAus(id: string, roh: Record<string, unknown>): GelesenesSchreiben[] {
  const s = schreibenAusLesung({ id, objekt_id: null, vom_nutzer_geprueft: false }, { form: 'mietanpassung' }, roh);
  if (!s) throw new Error(id);
  return briefeDesSchreibens(s);
}

function reihe(ziel: Vertragsziel, schreiben: GelesenesSchreiben[], zweites = new Map()): Vertragsanpassung[] {
  return ordneSchreibenDemVertragZu(
    { art: 'vertrag', ziel }, schreiben, ZIELE, new Map(), ANFANG[ziel.id as keyof typeof ANFANG], zweites, HEUTE, GRENZE,
  );
}

/** Das, was von einer Reihe zaehlt: je Brief Datum, Stichtag, Betraege und Kennzeichen. */
const kurz = (l: Vertragsanpassung[]) => l.map((e) => ({
  schreiben_datum: e.schreiben_datum, gilt_ab: e.gilt_ab, kaltmiete: e.neu.kaltmiete_cent,
  betriebskosten: e.neu.vorauszahlung_betriebskosten_cent, erhoehung: e.erhoehung_cent, vorbelegt: e.vorbelegt,
  frage: e.frage, abgeloest: e.abgeloest, vor_dem_abrechnungsjahr: e.vor_dem_abrechnungsjahr,
}));

// --- Die Faelle ---------------------------------------------------------------

describe('Die Grenze „vor dem Abrechnungsjahr“ (ADR 0392, Punkt 6)', () => {
  it('ist fuer Haus A heute der 01.03.2025', () => {
    expect(GRENZE).toBe('2025-03-01');
  });

  it('ohne Abrechnung der Beginn des zuletzt abgeschlossenen Zeitraums', () => {
    expect(grenzeDerSchreiben(HEUTE, { monat: 3, tag: 1 })).toBe('2025-03-01');
    expect(grenzeDerSchreiben('2026-02-10', { monat: 3, tag: 1 })).toBe('2024-03-01');
  });

  it('der aelteste noch nicht abgerechnete, auch in einer Luecke', () => {
    // 2022/23 und 2024/25 abgerechnet, 2023/24 nicht: die Grenze ist 2023/24.
    expect(grenzeDerSchreiben(HEUTE, { monat: 3, tag: 1 }, [
      { von: '2022-03-01', bis: '2023-02-28' }, { von: '2024-03-01', bis: '2025-02-28' },
    ])).toBe('2023-03-01');
    // Nur bis 2023/24 abgerechnet: 2024/25 ist der aelteste offene.
    expect(grenzeDerSchreiben(HEUTE, { monat: 3, tag: 1 }, [{ von: '2023-03-01', bis: '2024-02-29' }])).toBe('2024-03-01');
  });

  it('ohne Haus nach dem Kalenderjahr', () => {
    expect(grenzeDerSchreiben(HEUTE, null)).toBe('2025-01-01');
  });
});

describe('Ein Schreiben ohne lesbaren Stichtag (ADR 0392, Punkt 7)', () => {
  it('eine Erhoehung fragt immer „Ab wann?“, auch eine alte', () => {
    expect(stichtagNachGrenze({ stichtag: null, aus_schreiben: false, nurBestaetigung: false }, GRENZE))
      .toEqual({ stichtag: null, spaetestens: false, frage: 'ab_wann' });
  });

  it('eine Bestaetigung vor dem Abrechnungsjahr gilt spaetestens ab ihrem Datum, ohne Frage', () => {
    expect(stichtagNachGrenze({ stichtag: '2024-11-05', aus_schreiben: true, nurBestaetigung: true }, GRENZE))
      .toEqual({ stichtag: '2024-11-05', spaetestens: true, frage: null });
  });

  it('eine Bestaetigung im Abrechnungsjahr fragt „Seit wann?“', () => {
    expect(stichtagNachGrenze({ stichtag: '2025-10-28', aus_schreiben: true, nurBestaetigung: true }, GRENZE))
      .toEqual({ stichtag: null, spaetestens: false, frage: 'seit_wann' });
  });
});

describe('Zwei Briefe mit verschiedenem Datum werden nie zusammengefuegt (ADR 0392, Punkt 1)', () => {
  const brief = (iso: string | null) => `Musterstadt, ${iso === null ? '' : iso.split('-').reverse().join('.')}\n\n`
    + 'Betrifft: Mieterhöhung\n\nSehr geehrte Frau Köhler,\nwir bitten Sie, der Erhöhung zuzustimmen.';
  const blatt = (id: string, briefdatum: string | null, art = 'mietanpassung', text = brief(briefdatum)): Grenzblatt =>
    ({ id, art, lage: null, etage: null, text, briefdatum });

  it('ist eine harte Grenze', () => {
    const b = new Map([['a', blatt('a', '2009-09-02')], ['b', blatt('b', '2019-03-26')]]);
    expect(verstoesse(['a', 'b'], b).map((v) => v.grenze)).toContain('brief');
  });

  it('auch gegen das Modell, wie im 2. OG', () => {
    const b = new Map([['a', blatt('a', '2009-09-02')], ['b', blatt('b', '2019-03-26')]]);
    // Die Regeln trennten, das Modell legte zusammen.
    expect(wendeGrenzenAn([['a', 'b']], [['a'], ['b']], b).dokumente).toEqual([['a'], ['b']]);
  });

  it('nicht bei demselben Datum oder einer Seite ohne gelesenes Datum', () => {
    const gleich = new Map([['a', blatt('a', '2019-03-26')], ['b', blatt('b', '2019-03-26')]]);
    expect(verstoesse(['a', 'b'], gleich).map((v) => v.grenze)).not.toContain('brief');
    const ohne = new Map([['a', blatt('a', '2019-03-26')], ['b', blatt('b', null)]]);
    expect(verstoesse(['a', 'b'], ohne).map((v) => v.grenze)).not.toContain('brief');
  });

  /* Nachbesserung vom 2026-10-16: die Grenze gilt nur zwischen zwei
     Blaettern, die jedes ein Schreiben beginnen. Eine Zustimmungsseite traegt
     das Datum der Unterschrift, und die Lesung nennt es als Briefdatum. */
  it('nicht zwischen dem Brief und seiner Zustimmungsseite mit spaeterem Datum', () => {
    const zustimmung = 'Einverstanden\n\nIch stimme der Mieterhöhung zu.\n\nMusterstadt, 15.04.2019\n\n(Unterschrift Mieter)';
    expect(beginntSchreiben(zustimmung)).toBe(false);
    const b = new Map([['a', blatt('a', '2019-03-26')], ['b', blatt('b', '2019-04-15', 'mietanpassung', zustimmung)]]);
    expect(verstoesse(['a', 'b'], b).map((v) => v.grenze)).not.toContain('brief');
    expect(wendeGrenzenAn([['a', 'b']], [['a'], ['b']], b).dokumente).toEqual([['a', 'b']]);
  });

  it('nicht zwischen dem Brief und der Antwort des Mieters, die sein Datum nennt', () => {
    const antwort = 'Musterstadt, 10.04.2019\n\nSehr geehrte Frau Muster,\nIhrem Schreiben vom 26.03.2019 stimmen wir zu.';
    const b = new Map([['a', blatt('a', '2019-03-26')], ['b', blatt('b', '2019-04-10', 'mietanpassung', antwort)]]);
    expect(verstoesse(['a', 'b'], b).map((v) => v.grenze)).not.toContain('brief');
  });

  it('nicht bei einer Fortsetzungsseite ohne Kopf', () => {
    const seite2 = 'Die neue Miete beträgt ab dem 01.07.2019 670,00 €.\n\nMit freundlichen Grüßen';
    expect(beginntSchreiben(seite2)).toBe(false);
    const b = new Map([['a', blatt('a', '2019-03-26')], ['b', blatt('b', '2019-03-27', 'mietanpassung', seite2)]]);
    expect(verstoesse(['a', 'b'], b).map((v) => v.grenze)).not.toContain('brief');
  });

  it('nicht zwischen anderen Arten', () => {
    const b = new Map([['a', blatt('a', '2009-09-02', 'rechnung')], ['b', blatt('b', '2019-03-26', 'rechnung')]]);
    expect(verstoesse(['a', 'b'], b).map((v) => v.grenze)).not.toContain('brief');
  });
});

describe('2. OG: zwei Briefe in einem Dokument, in beiden Reihenfolgen (ADR 0392, Punkt 2)', () => {
  const vorn2009 = dokument(OG2_2009, OG2_2019);
  const vorn2019 = dokument(OG2_2019, OG2_2009);

  it('ergibt dieselbe Lesung, gleich welche Datei vorn lag', () => {
    expect(vorn2019).toEqual(vorn2009);
  });

  it('mischt nichts: der Brief von 2019 traegt nicht die Erhoehung von 2009', () => {
    const [erstes, zweites] = briefeAus(vorn2009);
    expect(erstes).toMatchObject({ schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670,00', erhoehung_betrag: null });
    expect(zweites).toMatchObject({ schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '590,00', erhoehung_betrag: '50,00' });
  });

  it('steht als Reihe nach Briefdatum unter dem Vertrag, beide vorbelegt', () => {
    const l = reihe(OG2, schreibenAus('og2', vorn2009));
    expect(kurz(l)).toEqual([
      { schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete: 59_000, betriebskosten: null, erhoehung: 5_000, vorbelegt: true, frage: null, abgeloest: true, vor_dem_abrechnungsjahr: true },
      { schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete: 67_000, betriebskosten: null, erhoehung: null, vorbelegt: true, frage: null, abgeloest: false, vor_dem_abrechnungsjahr: true },
    ]);
    expect(kurz(reihe(OG2, schreibenAus('og2', vorn2019)))).toEqual(kurz(l));
  });

  it('jeder Brief hat seine eigene Kennung, und beide lassen sich zusammen bestaetigen', () => {
    const l = reihe(OG2, schreibenAus('og2', vorn2009));
    expect(l.map((e) => e.schreiben_id)).toEqual(['og2@2009-09-02~2010-01-01~59000.-.-', 'og2@2019-03-26~2019-07-01~67000.-.-']);
    const liste = l.map((e) => ({
      beleg_id: e.beleg_id, schreiben_id: e.schreiben_id, gilt_ab: e.gilt_ab as string,
      kaltmiete_neu_cent: e.neu.kaltmiete_cent, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
    }));
    expect(bestaetigungsmaengel(liste, '1997-01-14', null)).toEqual([]);
    const plan = planeAnpassungen(liste, l, schreibenAus('og2', vorn2009), new Map(), HEUTE);
    expect(plan.ok && plan.plan.map((p) => [p.brief, p.gilt_ab, p.neu.kaltmiete_cent])).toEqual([
      ['2009-09-02~2010-01-01~59000.-.-', '2010-01-01', 59_000], ['2019-03-26~2019-07-01~67000.-.-', '2019-07-01', 67_000],
    ]);
  });

  it('weist eine Bestaetigung ohne schreiben_id ab, wenn die Datei mehrere Briefe traegt (Durchsicht, Punkt 1)', () => {
    const l = reihe(OG2, schreibenAus('og2', vorn2009));
    const ohne = [{ beleg_id: 'og2', gilt_ab: '2019-07-01', kaltmiete_neu_cent: 67_000, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null }];
    const plan = planeAnpassungen(ohne, l, schreibenAus('og2', vorn2009), new Map(), HEUTE);
    expect(plan).toMatchObject({ ok: false, kennung: 'brief_nicht_genannt' });
  });
});

describe('EG: zwei Briefe zu einem Dokument gelegt, keiner geht verloren', () => {
  it('620 ab 01.01.2010, dann 700 ab 01.07.2019, in beiden Reihenfolgen', () => {
    const a = reihe(EG, schreibenAus('eg', dokument(EG_2009, EG_2019)));
    const b = reihe(EG, schreibenAus('eg', dokument(EG_2019, EG_2009)));
    expect(kurz(a)).toEqual(kurz(b));
    expect(a.map((e) => [e.gilt_ab, e.neu.kaltmiete_cent, e.vorbelegt])).toEqual([
      ['2010-01-01', 62_000, true], ['2019-07-01', 70_000, true],
    ]);
  });

  it('der letzte Brief ist vorbelegt und nicht abgeloest: aus ihm wird die heutige Miete (ADR 0392, Punkt 5)', () => {
    const l = reihe(EG, schreibenAus('eg', dokument(EG_2009, EG_2019)));
    const letzter = l[l.length - 1];
    expect(letzter).toMatchObject({ gilt_ab: '2019-07-01', vorbelegt: true, abgeloest: false });
    // Der Betrag des Vertrags bleibt, wie er ist: er steht nicht in der Reihe.
    expect(ANFANG.eg.kaltmiete_cent).toBeNull();
  });
});

describe('UG: eine Datei mit zwei Briefen bleibt ganz, je Brief eine Mietanpassung (ADR 0392, Punkt 3 und 4)', () => {
  const vorn2025 = schreibenAus('ug', ugDatei(UG_2025, UG_2019));
  const vorn2019 = schreibenAus('ug', ugDatei(UG_2019, UG_2025));

  it('ein Dokument, zwei Schreiben', () => {
    expect(vorn2025.map((s) => s.beleg_id)).toEqual(['ug', 'ug']);
    expect(vorn2025.every((s) => s.briefe_getrennt === true)).toBe(true);
  });

  it('340 ab 01.07.2019 vorbelegt, trotz des zweiten Schreibens in der Datei; die 95 fragen „Seit wann?“', () => {
    // Der Text laesst auf Seite 2 ein zweites Schreiben beginnen; beide sind
    // einzeln gelesen, also bleibt kein Hinweis, und er sperrt nichts.
    expect(ungelesenesSchreiben([{ seite: 2, datum: '26.03.2019' }], vorn2025[0])).toBeNull();
    const l = reihe(UG, vorn2025);
    expect(kurz(l)).toEqual([
      { schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete: 34_000, betriebskosten: 5_000, erhoehung: null, vorbelegt: true, frage: null, abgeloest: true, vor_dem_abrechnungsjahr: true },
      { schreiben_datum: '2025-10-28', gilt_ab: null, kaltmiete: 34_000, betriebskosten: 9_500, erhoehung: null, vorbelegt: false, frage: 'seit_wann', abgeloest: false, vor_dem_abrechnungsjahr: false },
    ]);
    expect(l.every((e) => !e.befunde.some((b) => b.art === 'anpassung_zweites_schreiben'))).toBe(true);
    expect(l[1].frage_satz).toBe('Seit wann gelten die Beträge aus dem Schreiben vom 28.10.2025?');
  });

  it('gleich, welches Schreiben das Modell nach oben stellt', () => {
    expect(kurz(reihe(UG, vorn2019))).toEqual(kurz(reihe(UG, vorn2025)));
  });

  it('der Brief von 2019 laesst sich als Kurzabfrage bestaetigen, je Brief eine eigene Frage', () => {
    const l = reihe(UG, vorn2025);
    expect(erhoehungFragbar(l[0], l, { beginn: '2013-03-01', ende: null })).toBe(true);
    // Die Bestaetigung ohne Tag nicht: sie fragt „Seit wann?“ auf der Pruefseite.
    expect(erhoehungFragbar(l[1], l, { beginn: '2013-03-01', ende: null })).toBe(false);
    const frage = erhoehungsfrage({ ...l[0], gilt_ab: '2019-07-01' }, {});
    expect(frage.schluessel).toBe(erhoehungsschluessel({ ...l[0], gilt_ab: '2019-07-01' }));
    expect(frage.schluessel).toContain('ug@2019-03-26~2019-07-01');
  });

  it('eine Datei mit zwei Schreiben, die nicht einzeln gelesen sind, belegt weiter nichts vor', () => {
    const alt = schreibenAusLesung({ id: 'ug-alt', objekt_id: null, vom_nutzer_geprueft: false }, { form: 'mietanpassung' },
      { ...LEER, mieter: an(['Bernd', 'Beispiel']), ...UG_2019 });
    const zweites = new Map([['ug-alt', [hinweisAufZweitesSchreiben({ seite: 1, datum: '28.10.2025' }, 'mietanpassung')]]]);
    expect(reihe(UG, [alt!], zweites)[0].vorbelegt).toBe(false);
  });
});

describe('Ein Brief verschwindet nicht, weil er nicht angehakt war (Nachbesserung ADR 0392)', () => {
  const briefe = schreibenAus('ug', ugDatei(UG_2025, UG_2019));
  const [b2019, b2025] = [...briefe].sort((a, b) => (a.geprueft.schreibenDatum ?? '').localeCompare(b.geprueft.schreibenDatum ?? ''));
  const id = (b: GelesenesSchreiben) => b.schreiben_id as string;

  it('die Datei gilt erst als erledigt, wenn jeder Brief eine Mietanpassung hat oder ohne erledigt ist', () => {
    // Nur der Brief von 2019 angehakt, die Bestaetigung weder angehakt noch abgewaehlt: offen.
    expect(erledigteDateien(briefe, [b2019], [], new Map())).toEqual([]);
    expect(erledigteDateien(briefe, [b2019], [id(b2025)], new Map())).toEqual(['ug']);
    // Schon frueher zu einer Stufe geworden zaehlt mit.
    expect(erledigteDateien(briefe, [b2019], [], new Map([[id(b2025), 'mv-ug']]))).toEqual(['ug']);
    // Ein Brief ohne Wirkung nach der Archivregel haelt die Datei nicht offen (Punkt 3).
    expect(erledigteDateien(briefe, [b2019], [], new Map(), (b) => id(b) === id(b2025))).toEqual(['ug']);
  });

  it('ein nicht angehakter Brief erscheint wieder, ein abgewaehlter oder ohne Stufe erledigter nicht', () => {
    expect(reihe(UG, briefe).map((e) => e.schreiben_datum)).toEqual(['2019-03-26', '2025-10-28']);
    for (const wie of ['abgewaehlt', 'ohne_stufe'] as const) {
      const erledigt = briefe.map((b) => (id(b) === id(b2025) ? { ...b, erledigt: wie } : b));
      expect(reihe(UG, erledigt).map((e) => e.schreiben_datum)).toEqual(['2019-03-26']);
    }
  });

  it('merkt die Erledigung je Brief am Kopf', () => {
    expect(erledigtschluessel(id(b2019))).toBe(`brief_erledigt|${id(b2019)}`);
  });

  it('prueft die Liste der abgewaehlten Briefe', () => {
    expect(abwahlmaengel(undefined, [])).toEqual([]);
    expect(abwahlmaengel([id(b2025)], [{ beleg_id: 'ug', schreiben_id: id(b2019) }])).toEqual([]);
    expect(abwahlmaengel('ug', [])).toEqual(['abgewaehlt ist keine Liste.']);
    expect(abwahlmaengel([id(b2019)], [{ beleg_id: 'ug', schreiben_id: id(b2019) }]))
      .toEqual(['Das 1. abgewählte Schreiben ist zugleich bestätigt.']);
  });
});

describe('Was schon angewendet ist, je Brief (Durchsicht, Punkt 6, Migration 0135)', () => {
  const briefe = schreibenAus('ug', ugDatei(UG_2025, UG_2019));
  const b2019 = briefe.find((b) => b.geprueft.schreibenDatum === '2019-03-26')!;
  const b2025 = briefe.find((b) => b.geprueft.schreibenDatum === '2025-10-28')!;

  it('der zweite Brief gilt nach dem ersten nicht als angewendet', () => {
    const stand = ordneAnpassungenZu(briefe, [{ beleg_id: 'ug', mietverhaeltnis_id: 'mv-ug', schreiben_datum: '2019-03-26', brief: b2019.brief! }]);
    expect([...stand.angewendet.keys()]).toEqual([b2019.schreiben_id]);
    expect(stand.unklar.size).toBe(0);
    const l = ordneSchreibenDemVertragZu({ art: 'vertrag', ziel: UG }, briefe, ZIELE, stand.angewendet, ANFANG.ug, new Map(), HEUTE, GRENZE);
    // Der Brief von 2019 steht unter einem anderen Mietverhaeltnis und fehlt hier; der von 2025 bleibt offen.
    expect(l.map((e) => [e.schreiben_datum, e.angewendet])).toEqual([['2025-10-28', false]]);
  });

  it('der erste Brief ist nicht doppelt anwendbar', () => {
    const stand = ordneAnpassungenZu(briefe, [{ beleg_id: 'ug', mietverhaeltnis_id: 'mv-ug', schreiben_datum: '2019-03-26', brief: b2019.brief! }]);
    const nochmal = [{ beleg_id: 'ug', schreiben_id: b2019.schreiben_id, gilt_ab: '2019-07-01', kaltmiete_neu_cent: 34_000, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null }];
    expect(planeAnpassungen(nochmal, reihe(UG, briefe), briefe, stand.angewendet, HEUTE)).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
  });

  it('eine alte Zeile ohne Kennung: eindeutiges Datum ordnet zu, mehrdeutiges laesst die Datei unklar', () => {
    expect(ordneAnpassungenZu(briefe, [{ beleg_id: 'ug', mietverhaeltnis_id: 'mv-ug', schreiben_datum: '2025-10-28', brief: null }])
      .angewendet.has(b2025.schreiben_id!)).toBe(true);
    const unklar = ordneAnpassungenZu(briefe, [{ beleg_id: 'ug', mietverhaeltnis_id: 'mv-ug', schreiben_datum: null, brief: null }]);
    expect(unklar.angewendet.size).toBe(0);
    expect([...unklar.unklar]).toEqual(['ug']);
    // Mit Hinweis offen, nicht vorbelegt, und nicht anwendbar.
    const l = ordneSchreibenDemVertragZu({ art: 'vertrag', ziel: UG }, briefe, ZIELE, unklar.angewendet, ANFANG.ug, new Map(), HEUTE, GRENZE, unklar.unklar);
    expect(l.every((e) => e.angewendet_unklar && !e.vorbelegt && e.unklar_satz !== null)).toBe(true);
    const liste = [{ beleg_id: 'ug', schreiben_id: b2019.schreiben_id, gilt_ab: '2019-07-01', kaltmiete_neu_cent: 34_000, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null }];
    expect(planeAnpassungen(liste, l, briefe, unklar.angewendet, HEUTE, unklar.unklar)).toMatchObject({ ok: false, kennung: 'brief_angewendet_unklar' });
  });
});

describe('Brief und Zustimmungsseite in einem Dokument (Durchsicht, Punkt 4)', () => {
  const brief = { ...OG2_2019, schreiben_datum: '2019-03-26' };
  const zustimmung = { ...LEER, mieter: an(['Doris', 'Köhler']), schreiben_datum: '2019-04-05', zustimmung_datum: '2019-04-05' };
  const BRIEFTEXT = 'Musterstadt, 26.03.2019\n\nSehr geehrte Frau Köhler,\nwir bitten Sie, der Erhöhung auf 670,00 € zuzustimmen.';
  const ZUSTIMMUNGSTEXT = 'Einverstanden\n\nIch stimme der Mieterhöhung zu.\n\nMusterstadt, 05.04.2019\n\n(Unterschrift Mieter)';

  it('ist ein Brief, gleich in welcher Reihenfolge', () => {
    const a = verschmelzeSeiten([{ seite: 1, gelesen: brief, text: BRIEFTEXT }, { seite: 2, gelesen: zustimmung, text: ZUSTIMMUNGSTEXT }]).roh;
    const b = verschmelzeSeiten([{ seite: 1, gelesen: zustimmung, text: ZUSTIMMUNGSTEXT }, { seite: 2, gelesen: brief, text: BRIEFTEXT }]).roh;
    for (const roh of [a, b]) {
      expect(briefeAus(roh)).toHaveLength(1);
      expect(roh).toMatchObject({ schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670,00' });
    }
  });

  it('auch wenn die Zustimmungsseite die Betraege wiederholt', () => {
    const mitBetrag = { ...zustimmung, kaltmiete_neu: '670,00' };
    const roh = verschmelzeSeiten([{ seite: 1, gelesen: brief, text: BRIEFTEXT }, { seite: 2, gelesen: mitBetrag, text: ZUSTIMMUNGSTEXT }]).roh;
    expect(briefeAus(roh)).toHaveLength(1);
  });
});

describe('Gleiche Briefe und Briefe ohne Datum (Durchsicht, Punkt 5)', () => {
  it('gleich nur bei gleichem Datum, Stichtag und Betraegen', () => {
    const erstes = { ...LEER, schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670,00' };
    const weitere = [
      { schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670.00 €' },
      { schreiben_datum: '2019-03-26', gilt_ab: '2020-01-01', kaltmiete_neu: '690,00' },
    ];
    expect(weitereSchreiben({ ...erstes, weitere_schreiben: weitere }).map((e) => e.gilt_ab)).toEqual(['2020-01-01']);
  });

  it('behaelt einen Brief ohne Datum, und der fragt nach dem Tag', () => {
    const datei = ugDatei(UG_2019, { ...UG_2025, schreiben_datum: null });
    expect(weitereSchreiben(datei)).toHaveLength(1);
    const l = reihe(UG, schreibenAus('ug', datei));
    const ohne = l.find((e) => e.schreiben_datum === null)!;
    expect(ohne).toMatchObject({ datum_fehlt: true, gilt_ab: null, frage: 'seit_wann', vorbelegt: false });
  });
});

describe('Eine offene Frage klappt nicht zu (Durchsicht, Punkt 7)', () => {
  it('eine Erhoehung, die „Ab wann?“ fragt, liegt nicht „vor dem Abrechnungsjahr“', () => {
    const alt = { ...EG_2009, gilt_ab: null };
    const l = reihe(EG, schreibenAus('eg', dokument(alt, EG_2019)));
    const offen = l.find((e) => e.schreiben_datum === '2009-09-02')!;
    expect(offen).toMatchObject({ frage: 'ab_wann', vor_dem_abrechnungsjahr: false });
  });
});

describe('Der Text nennt mehr Briefe als gelesen (Durchsicht, Punkt 8)', () => {
  const zwei = schreibenAus('ug', ugDatei(UG_2025, UG_2019));

  it('der Hinweis bleibt am ersten, der fehlt', () => {
    const anfaenge = [{ seite: 2, datum: '26.03.2019' }, { seite: 3, datum: '01.01.2021' }];
    expect(ungelesenesSchreiben(anfaenge, zwei[0])).toEqual({ seite: 3, datum: '01.01.2021' });
  });

  it('nicht einzeln gelesen: der Hinweis wie bisher', () => {
    expect(ungelesenesSchreiben([{ seite: 2, datum: '26.03.2019' }], {})).toEqual({ seite: 2, datum: '26.03.2019' });
  });

  it('dann ist nichts aus der Datei vorbelegt', () => {
    const hinweis = new Map([['ug', [hinweisAufZweitesSchreiben({ seite: 3, datum: '01.01.2021' }, 'mietanpassung')]]]);
    expect(reihe(UG, zwei, hinweis).some((e) => e.vorbelegt)).toBe(false);
  });
});

describe('„Seit wann?“ mit „Ab Briefdatum“ beantwortet (Frage 37)', () => {
  const briefe = schreibenAus('ug', ugDatei(UG_2025, UG_2019));
  const l = reihe(UG, briefe);
  const e2019 = l.find((e) => e.schreiben_datum === '2019-03-26')!;
  const e2025 = l.find((e) => e.schreiben_datum === '2025-10-28')!;
  const bestaetigung = (e: Vertragsanpassung, gilt_ab: string, briefdatum = false) => ({
    beleg_id: e.beleg_id, schreiben_id: e.schreiben_id, gilt_ab,
    kaltmiete_neu_cent: e.neu.kaltmiete_cent, vorauszahlung_betriebskosten_neu_cent: e.neu.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_neu_cent: null, ...(briefdatum ? { gilt_ab_briefdatum: true } : {}),
  });

  it('bietet den Knopf nur an der Frage „Seit wann?“, mit dem Datum des Schreibens', () => {
    expect(e2025).toMatchObject({ frage: 'seit_wann', ab_briefdatum: true, schreiben_datum: '2025-10-28' });
    expect(e2019.ab_briefdatum).toBe(false);
  });

  it('UG: 95 € ab 28.10.2025, spaetestens; davor 50 €', () => {
    const plan = planeAnpassungen(
      [bestaetigung(e2019, '2019-07-01'), bestaetigung(e2025, '2025-10-28', true)], l, briefe, new Map(), HEUTE,
    );
    if (!plan.ok) throw new Error(plan.meldung);
    expect(plan.plan.map((p) => [p.gilt_ab, p.spaetestens ?? false])).toEqual([['2019-07-01', false], ['2025-10-28', true]]);
    // Die Bestaetigung aendert nur, was abweicht: vorher gelten 340 und 50.
    const vorher = { kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 5_000, vorauszahlung_heizkosten_cent: null };
    expect(betraegeFuerStufe(plan.plan[1].neu, plan.plan[1].nur_bestaetigung, vorher))
      .toEqual({ kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null });
  });

  it('nie bei „Ab wann?“ und nie mit einem anderen Tag', () => {
    const alt = { ...EG_2009, gilt_ab: null };
    const eg = schreibenAus('eg', dokument(alt, EG_2019));
    const r = reihe(EG, eg);
    const offen = r.find((x) => x.frage === 'ab_wann')!;
    expect(offen.ab_briefdatum).toBe(false);
    expect(planeAnpassungen([bestaetigung(offen, '2009-09-02', true)], r, eg, new Map(), HEUTE))
      .toMatchObject({ ok: false, kennung: 'ab_briefdatum_nur_seit_wann' });
    expect(planeAnpassungen([bestaetigung(e2025, '2025-11-01', true)], l, briefe, new Map(), HEUTE))
      .toMatchObject({ ok: false, kennung: 'ab_briefdatum_nur_seit_wann' });
  });
});

describe('„Spaetestens seit“ bleibt an der Stufe (ADR 0392, Form aus ADR 0236)', () => {
  const reihen = {
    kaltmieten: [{ gueltig_ab: '2013-03-01', gueltig_bis: '2019-06-30' }, { gueltig_ab: '2019-07-01', gueltig_bis: null }],
    vorauszahlungen: [{ gueltig_ab: '2013-03-01', gueltig_bis: null }],
  };

  it('UG: die 95 € stehen am 28.10.2025, fruehestens am Tag nach dem Beginn der 50 €', () => {
    expect(fruehestensVor(reihen, '2025-10-28', { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null }))
      .toEqual({ kaltmiete: null, vorauszahlung: '2013-03-02' });
  });

  it('nur fuer die Reihe, die sich aendert, und nur mit einer Spanne', () => {
    expect(fruehestensVor(reihen, '2025-10-28', { kaltmiete_cent: 36_000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null }))
      .toEqual({ kaltmiete: '2019-07-02', vorauszahlung: null });
    expect(fruehestensVor({ kaltmieten: [{ gueltig_ab: '2025-10-27', gueltig_bis: null }] }, '2025-10-28',
      { kaltmiete_cent: 36_000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null }).kaltmiete).toBeNull();
  });

  it('eine alte Bestaetigung „spaetestens ab Briefdatum“ traegt die Kennzeichnung in den Plan, ein geaenderter Tag nicht', () => {
    // Am 15.04.2027, Haus nach Kalenderjahr, 2025 abgerechnet: die Bestaetigung vom 28.10.2025 fragt nicht.
    const tag = '2027-04-15';
    const grenze = grenzeDerSchreiben(tag, null, [{ von: '2025-01-01', bis: '2025-12-31' }]);
    const briefe = schreibenAus('ug', ugDatei(UG_2025, UG_2019));
    const l = ordneSchreibenDemVertragZu({ art: 'vertrag', ziel: UG }, briefe, ZIELE, new Map(), ANFANG.ug, new Map(), tag, grenze);
    const e = l.find((x) => x.schreiben_datum === '2025-10-28')!;
    expect(e).toMatchObject({ spaetestens: true, gilt_ab: '2025-10-28', frage: null });
    const b = (gilt_ab: string) => [{
      beleg_id: e.beleg_id, schreiben_id: e.schreiben_id, gilt_ab,
      kaltmiete_neu_cent: 34_000, vorauszahlung_betriebskosten_neu_cent: 9_500, vorauszahlung_heizkosten_neu_cent: null,
    }];
    const so = planeAnpassungen(b('2025-10-28'), l, briefe, new Map(), tag);
    const anders = planeAnpassungen(b('2025-09-01'), l, briefe, new Map(), tag);
    expect(so.ok && so.plan[0].spaetestens).toBe(true);
    expect(anders.ok && (anders.plan[0].spaetestens ?? false)).toBe(false);
  });
});
