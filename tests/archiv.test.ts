// Mieterhoehungsschreiben ohne Wirkung, und solche ohne Mietverhaeltnis.
// ADR 0227, Issue #495.
//
// Die Einstufung ist rein: aus dem Schreiben, dem Bestand und den offenen
// Vertraegen, ob es ins Archiv gehoert, warum, und wohin. Hier ohne Datenbank;
// ebenso, in welchem Objekt der Vermieter ein Mietverhaeltnis von Hand waehlen
// darf.
//
// Der Fall ist der vom 2026-09-29, ohne Personenbezug nachgebaut (ADR 0018),
// wie in tests/vertragsanpassungen.test.ts: ein Objekt mit fuenf Einheiten,
// die Schreiben mit ihren Daten und Betraegen, die Vormieterin im 1. OG ohne
// Vertrag. Namen und Anschriften sind erfunden.

import { describe, expect, it } from 'vitest';
import {
  alsFruehererVertrag, archivsatz, ARCHIVGRUENDE, AUFGABENGRUENDE, ENDE_DER_MARK, KEIN_MIETVERHAELTNIS, lageVertraeglich,
  schonErfasst, stufeAlleEin, stufeSchreibenEin, vonIhnenArchiviert, ZURUECKGEHOLT, type Einstufung, type Einstufungslage,
} from '@/lib/server/archiv';
import {
  anwendungsmaengel, fruehererVertragAusLesung, grundOhneKandidat, handwahlObjekt, objektDesSchreibens, schreibenAusLesung,
  vertragszielAusLesung, zieleAusBestand, zurAnschrift,
  type FruehererVertrag, type GelesenesSchreiben, type Vertragsziel,
} from '@/lib/server/mietanpassung';
import { gleicherEmpfaenger } from '@/lib/mietanpassung';
import { zerlegeLage } from '@/lib/beleg/wiedererkennung';
import { DOKUMENTGRUPPE, DOKUMENTART_TEXT, dokumentgruppe, type Archivgrund, type Dokumentart, type Objekt } from '@/lib/vertrag';
import { VERZEICHNIS } from '@/lib/beleg/feldverzeichnis';

/** Der Tag der Probe. Der Stichtag aus ADR 0213 ist damit der 01.01.2025. */
const HEUTE = '2026-09-30';
const ANSCHRIFT = { objekt_strasse: 'Grünleswiesen', objekt_hausnummer: '21', objekt_plz: '70619', objekt_ort: 'Stuttgart' };

// --- Die Schreiben -----------------------------------------------------------

function schreiben(id: string, roh: Record<string, unknown>, kopf: { objekt_id?: string; geprueft?: boolean } = {}): GelesenesSchreiben {
  const s = schreibenAusLesung(
    { id, objekt_id: kopf.objekt_id ?? null, vom_nutzer_geprueft: kopf.geprueft ?? false },
    { form: 'mietanpassung' },
    {
      dokumentart: 'mietanpassung', anmerkung: null, anlass: 'mieterhoehung', vermieter: null, ...ANSCHRIFT,
      einheit_lage: null, kaltmiete_alt: null, kaltmiete_neu: null, vorauszahlung_betriebskosten_alt: null,
      vorauszahlung_betriebskosten_neu: null, vorauszahlung_heizkosten_alt: null, vorauszahlung_heizkosten_neu: null,
      gesamtmiete_alt: null, gesamtmiete_neu: null, zustimmung_erforderlich: null, zustimmung_datum: null,
      erhoehung_betrag: null, nur_bestaetigung: false,
      ...roh,
    },
  );
  if (!s) throw new Error(id);
  return s;
}
const an = (...namen: [string, string][]) => namen.map(([vorname, nachname]) => ({ vorname, nachname, fundstelle: null }));

const UG_2019 = schreiben('ug-2019', {
  mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '340,00',
});
// Die Bestaetigung von 2025: kein Stichtag, sie gilt zum Datum des Schreibens.
const UG_2025 = schreiben('ug-2025', {
  anlass: null, nur_bestaetigung: true, mieter: an(['Anna', 'Beispiel'], ['Bernd', 'Beispiel']),
  schreiben_datum: '2025-10-28', gilt_ab: null, kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00',
});
const EG_2009 = schreiben('eg-2009', {
  anlass: 'modernisierung', mieter: an(['Clara', 'Muster']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  gesamtmiete_neu: '620,00', gesamtmiete_neu_fundstelle: '€ 620,00 zusätzlich NK', erhoehung_betrag: '55,00',
});
const EG_2019 = schreiben('eg-2019', {
  mieter: an(['Clara', 'Muster']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00',
});
const OG2_2009 = schreiben('og2-2009', {
  anlass: 'modernisierung', mieter: an(['Doris', 'Köhler']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  kaltmiete_neu: '590,00', erhoehung_betrag: '50,00',
});
const OG2_2019 = schreiben('og2-2019', {
  mieter: an(['Doris', 'Köhler']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670,00',
});
// Die Vormieterin im 1. OG. Ihr Vertrag ist nie angekommen.
const VM_2009 = schreiben('vm-2009', {
  anlass: 'modernisierung', mieter: an(['Hanna', 'Vorher']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  kaltmiete_neu: '640,00', erhoehung_betrag: '50,00',
});
const VM_2019 = schreiben('vm-2019', {
  mieter: an(['Hanna', 'Vorher']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
});
const SCHREIBEN = [UG_2019, UG_2025, EG_2009, EG_2019, OG2_2009, OG2_2019, VM_2009, VM_2019];

// --- Der Bestand ----------------------------------------------------------------

type Stufen = { km?: [string, number][]; vz?: [string, number, number][] };

function mv(id: string, beginn: string, ende: string | null, mieter: [string, string][], stufen: Stufen = {}) {
  return {
    id, einheit_id: `e-${id}`, beleg_id: null, beginn, ende,
    hauptmieter: { vorname: mieter[0][0], nachname: mieter[0][1] },
    mieter: mieter.map(([vorname, nachname]) => ({ vorname, nachname })),
    kaltmieten: (stufen.km ?? []).map(([gueltig_ab, betrag_cent], i) => (
      { id: `${id}-k${i}`, mietverhaeltnis_id: id, gueltig_ab, gueltig_bis: null, betrag_cent, erfasst_am: '' })),
    vorauszahlungen: (stufen.vz ?? []).map(([gueltig_ab, betriebskosten_cent, heizkosten_cent], i) => (
      { id: `${id}-v${i}`, mietverhaeltnis_id: id, gueltig_ab, gueltig_bis: null, betriebskosten_cent, heizkosten_cent, erfasst_am: '' })),
    personenzahlen: [],
  };
}
type Mv = ReturnType<typeof mv>;

function objekt(id: string, strasse: string, hausnummer: string, einheiten: [string, Mv[]][]): Objekt {
  return {
    id, strasse, hausnummer, plz: '70619', ort: 'Stuttgart', bezeichnung: `${strasse} ${hausnummer}`,
    einheiten: einheiten.map(([bezeichnung, mvs]) => ({
      id: `${id}-${bezeichnung}`, objekt_id: id, bezeichnung, etage: null,
      mietverhaeltnisse: mvs.map((m) => ({ ...m, einheit_id: `${id}-${bezeichnung}` })),
    })),
  } as unknown as Objekt;
}

/** Nach der Einrichtung: alle Vertraege uebernommen, die Erhoehungen mit ihnen bestaetigt. */
function hausNachDerEinrichtung(extra: { eg?: Stufen; ug?: Stufen } = {}): Objekt {
  return objekt('haus', 'Grünleswiesen', '21', [
    ['UG', [mv('mv-ug', '2013-03-01', null, [['Bernd', 'Beispiel'], ['Anna', 'Beispiel']], extra.ug ?? {
      km: [['2013-03-01', 30_000], ['2019-07-01', 34_000]], vz: [['2013-03-01', 5_000, 0], ['2025-10-28', 9_500, 0]],
    })]],
    ['EG', [mv('mv-eg', '1982-10-01', null, [['Clara', 'Muster']], extra.eg ?? {
      km: [['2010-01-01', 62_000], ['2019-07-01', 70_000]],
    })]],
    ['2. OG', [mv('mv-og2', '1997-01-14', null, [['Doris', 'Hohler'], ['Eva', 'Linde']], {
      km: [['2010-01-01', 59_000], ['2019-07-01', 67_000]],
    })]],
    ['1. OG', [mv('mv-og1', '2025-11-01', null, [['Frieda', 'Neu'], ['Paul', 'Neu']], { km: [['2025-11-01', 89_000]] })]],
    ['DG', [
      mv('mv-dg', '2025-12-01', null, [['Gustav', 'Oben']], { km: [['2025-12-01', 80_000]] }),
      mv('mv-dg-alt', '2023-05-15', '2025-11-30', [['Frieda', 'Neu'], ['Paul', 'Neu']], { km: [['2023-05-15', 70_000]] }),
    ]],
  ]);
}

const LINDENWEG = objekt('lindenweg', 'Lindenweg', '4', [
  ['EG', [mv('mv-linden', '2012-05-01', '2020-12-31', [['Egon', 'Beispiel']], { km: [['2012-05-01', 50_000]] })]],
]);

/** Die Lage der Einstufung. Im Profil steht keine Anschrift, wenn keine genannt ist. */
function lage(
  objekte: Objekt[], vertraege: Vertragsziel[] = [], heute = HEUTE, fruehere: FruehererVertrag[] = [],
  vermieteranschrift: Einstufungslage['vermieteranschrift'] = null,
): Einstufungslage {
  return { bestand: zieleAusBestand(objekte), vertraege, objekte, heute, fruehere, vermieteranschrift };
}
const NACH_DER_EINRICHTUNG = lage([hausNachDerEinrichtung(), LINDENWEG]);

function vertrag(id: string, beginn: string, mieter: [string, string][], anschrift = ANSCHRIFT): Vertragsziel {
  const z = vertragszielAusLesung(id, { form: 'mietvertrag', mietbeginn: beginn },
    { ...anschrift, mieter: mieter.map(([vorname, nachname]) => ({ vorname, nachname })) });
  if (!z) throw new Error(id);
  return z;
}

/** Ein Vertrag, der als frueherer abgelegt ist (ADR 0213), unter seinem Objekt. */
function frueherer(
  id: string, objektId: string | null, beginn: string, mieter: [string, string][],
  extra: { mietende?: string; einheit_lage?: string; einheit_etage?: string } = {},
): FruehererVertrag {
  const v = fruehererVertragAusLesung({ id, objekt_id: objektId }, { form: 'mietvertrag', mietbeginn: beginn, mietende: extra.mietende ?? null },
    { ...ANSCHRIFT, einheit_lage: extra.einheit_lage ?? null, einheit_etage: extra.einheit_etage ?? null,
      mieter: mieter.map(([vorname, nachname]) => ({ vorname, nachname })) });
  if (!v) throw new Error(id);
  return v;
}

const ein = (s: GelesenesSchreiben, l: Einstufungslage = NACH_DER_EINRICHTUNG, zweites: boolean | null = false): Einstufung =>
  stufeSchreibenEin(s, l, zweites);
const handwahl = (s: GelesenesSchreiben, l: Einstufungslage = NACH_DER_EINRICHTUNG) =>
  handwahlObjekt(s, l.bestand, l.vertraege, l.objekte);
/** Ein Dokument im Archiv traegt keine Zuordnung zu Mietverhaeltnis oder Vertrag (ADR 0227, Punkt 6). */
function imArchiv(e: Einstufung): Einstufung {
  expect(e).not.toHaveProperty('mietverhaeltnis_id');
  expect(e).not.toHaveProperty('vertrag_id');
  return e;
}

// --- Der Fall vom 2026-09-29 -------------------------------------------------------

describe('Die Schreiben vom 2026-09-29', () => {
  /* Nach der Einrichtung sind die sechs Erhoehungen der UG, des EG und des
     2. OG mit ihren Vertraegen bestaetigt: eine Anpassung je Schreiben, die
     Bestaetigung von 2025 geprueft ohne eigene Stufe. Uebrig bleiben die
     beiden Schreiben der Vormieterin -- und zu ihnen wurde kein
     Mietverhaeltnis gefunden. Aufgabe, nicht Archiv (Lasse, 2026-09-30). */
  it('nach der Einrichtung bleiben die Schreiben der Vormieterin, beide als Aufgabe ohne Mietverhaeltnis', () => {
    const angewendet = new Map(['ug-2019', 'eg-2009', 'eg-2019', 'og2-2009', 'og2-2019'].map((id) => [id, 'mv']));
    const alle = stufeAlleEin(
      [...SCHREIBEN.filter((s) => s.beleg_id !== 'ug-2025'), { ...UG_2025, vom_nutzer_geprueft: true }],
      NACH_DER_EINRICHTUNG, new Set(), angewendet,
    );
    expect(alle.map((e) => [e.beleg_id, e.archiv, e.grund])).toEqual([
      ['vm-2009', false, 'kein_mietverhaeltnis'],
      ['vm-2019', false, 'kein_mietverhaeltnis'],
    ]);
    expect(alle[1]).toMatchObject({
      objekt_id: 'haus', mietverhaeltnis_id: null, vertrag_id: null,
      satz: 'Zu diesem Schreiben wurde kein Mietverhältnis gefunden.', grund_text: 'kein Mietverhältnis gefunden',
    });
  });

  /* Am Mittag des 29.09. waren vier Vertraege uebernommen, der des EG und der
     des 2. OG noch nicht, und keine Erhoehung angewendet. */
  it('am Mittag: lauter Aufgaben', () => {
    const mittag = lage(
      [objekt('haus', 'Grünleswiesen', '21', [
        ['UG', [mv('mv-ug', '2013-03-01', null, [['Bernd', 'Beispiel'], ['Anna', 'Beispiel']], {
          km: [['2013-03-01', 30_000]], vz: [['2013-03-01', 5_000, 0]],
        })]],
        ['1. OG', [mv('mv-og1', '2025-11-01', null, [['Frieda', 'Neu'], ['Paul', 'Neu']], { km: [['2025-11-01', 89_000]] })]],
      ])],
      [vertrag('v-eg', '1982-10-01', [['Clara', 'Muster']]), vertrag('v-og2', '1997-01-14', [['Doris', 'Hohler'], ['Eva', 'Linde']])],
    );
    const alle = stufeAlleEin(SCHREIBEN, mittag, new Set(), new Map());
    expect(Object.fromEntries(alle.map((e) => [e.beleg_id, `${e.archiv ? 'Archiv' : 'Aufgabe'}:${e.grund}`]))).toEqual({
      'ug-2019': 'Aufgabe:aendert_miete',
      'ug-2025': 'Aufgabe:aendert_miete',
      'eg-2009': 'Aufgabe:vertrag_offen',
      'eg-2019': 'Aufgabe:vertrag_offen',
      'og2-2009': 'Aufgabe:vertrag_offen',
      'og2-2019': 'Aufgabe:vertrag_offen',
      'vm-2009': 'Aufgabe:kein_mietverhaeltnis',
      'vm-2019': 'Aufgabe:kein_mietverhaeltnis',
    });
    expect(alle.find((e) => e.beleg_id === 'ug-2019')).toMatchObject({
      mietverhaeltnis_id: 'mv-ug', objekt_id: 'haus', satz: 'Ändert ab dem 01.07.2019 die Miete in der Einheit „UG“.',
    });
    expect(alle.find((e) => e.beleg_id === 'eg-2019')).toMatchObject({ vertrag_id: 'v-eg', mietverhaeltnis_id: null });
  });

  /* Die Probe vom 2026-09-30, der Grund fuer Lasses Entscheidung: fehlen die
     Vertraege des EG und des 2. OG ganz -- einer war entfernt, einer hing als
     Folgeseite an einem anderen Dokument --, sind ihre Mieter niemand im
     System. Die Erhoehungen von 2019 bestimmen aber deren heutige Miete. Sie
     duerfen nicht still ins Archiv. */
  it('ohne die Vertraege des EG und des 2. OG: deren Schreiben sind Aufgaben, nicht Archiv', () => {
    const ohneVertraege = lage([objekt('haus', 'Grünleswiesen', '21', [
      ['UG', [mv('mv-ug', '2013-03-01', null, [['Bernd', 'Beispiel'], ['Anna', 'Beispiel']], { km: [['2013-03-01', 30_000]] })]],
    ])]);
    for (const s of [EG_2009, EG_2019, OG2_2009, OG2_2019]) {
      expect(ein(s, ohneVertraege)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: 'haus' });
    }
  });

  it('jeder Grund hat seine kurzen Worte, und die Einstufung traegt sie', () => {
    // ADR 0391, neue Entscheidung: `von_ihnen_keinem_objekt` fuer die eigene
    // Abrechnung, die zu keinem Objekt gehoert (#942).
    expect(Object.keys(ARCHIVGRUENDE).sort()).toEqual([
      'fremde_anschrift', 'frueherer_vertrag', 'in_mark', 'schon_erfasst', 'ueberholt', 'vermieter_ist_jemand_anderes',
      'von_ihnen_als_frueherer_vertrag', 'von_ihnen_archiviert', 'von_ihnen_keinem_objekt', 'vor_beginn', 'vormieter_vor_grenze',
    ]);
    expect(ARCHIVGRUENDE.frueherer_vertrag).toBe('gehört zu einem früheren Vertrag');
    expect(Object.keys(AUFGABENGRUENDE)).toHaveLength(13);
    expect(KEIN_MIETVERHAELTNIS).toBe('Zu diesem Schreiben wurde kein Mietverhältnis gefunden.');
    const e = ein(EG_2019, lage([hausNachDerEinrichtung({ eg: { km: [['2010-01-01', 62_000]] } })]));
    expect(e).toMatchObject({ archiv: false, grund: 'aendert_miete', grund_text: AUFGABENGRUENDE.aendert_miete });
  });
});

// --- Kein Mietverhaeltnis ------------------------------------------------------------

describe('Zu diesem Schreiben wurde kein Mietverhaeltnis gefunden', () => {
  const vorher = (gilt_ab: string) => schreiben(`vorher-${gilt_ab}`, {
    mieter: an(['Hanna', 'Vorher']), schreiben_datum: gilt_ab, gilt_ab, kaltmiete_neu: '720,00',
  });

  it('ist eine Aufgabe, gleich wie alt, mit dem Objekt der Anschrift', () => {
    for (const tag of ['2010-01-01', '2024-12-31', '2025-01-01', '2026-06-01']) {
      expect(ein(vorher(tag))).toMatchObject({
        archiv: false, grund: 'kein_mietverhaeltnis', satz: KEIN_MIETVERHAELTNIS, objekt_id: 'haus', mietverhaeltnis_id: null,
      });
    }
  });

  it('auch ohne Betrag, ohne Stichtag, in DM oder ohne gelesenen Namen', () => {
    const faelle = [
      schreiben('ohne-betrag', { mieter: an(['Hanna', 'Vorher']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01' }),
      schreiben('ohne-stichtag', { mieter: an(['Hanna', 'Vorher']), schreiben_datum: '2009-09-02', kaltmiete_neu: '640,00' }),
      schreiben('in-mark', { mieter: an(['Hanna', 'Vorher']), schreiben_datum: '1995-03-01', gilt_ab: '1995-07-01', kaltmiete_neu: '1.150,00 DM' }),
      schreiben('niemand', { mieter: [], schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00' }),
    ];
    for (const s of faelle) expect(ein(s)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: 'haus' });
  });

  it('gehoert zu einem Vertrag, sobald ihr Vertrag gelesen ist', () => {
    const mitVertrag = lage([hausNachDerEinrichtung()], [vertrag('v-vorher', '2001-05-01', [['Hanna', 'Vorher']])]);
    expect(ein(VM_2019, mitVertrag)).toMatchObject({ archiv: false, grund: 'vertrag_offen', vertrag_id: 'v-vorher' });
  });

  it('nennt das Objekt, das am Schreiben steht, und sucht nur in dessen Mietverhaeltnissen', () => {
    const imLindenweg = schreiben('im-lindenweg', {
      mieter: an(['Clara', 'Muster']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00',
    }, { objekt_id: 'lindenweg' });
    expect(ein(imLindenweg)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: 'lindenweg' });
  });
});

describe('Das Mietverhaeltnis von Hand waehlen', () => {
  it('nur, wenn kein Mietverhaeltnis gefunden wurde, und nur im Objekt der Anschrift', () => {
    expect(handwahl(VM_2019)).toBe('haus');
    expect(handwahl(EG_2019)).toBeNull();
    // Auch ein nur aehnlicher Name ist ein Treffer: dann waehlt der Vermieter
    // unter den Vorschlaegen, nicht von Hand.
    expect(handwahl(schreiben('otto', { mieter: an(['Otto', 'Beispiel']), gilt_ab: '2019-07-01', kaltmiete_neu: '340,00' }))).toBeNull();
  });

  it('nicht, wenn ein gelesener Vertrag passt, der noch nicht uebernommen ist', () => {
    const mitVertrag = lage([hausNachDerEinrichtung()], [vertrag('v-vorher', '2001-05-01', [['Hanna', 'Vorher']])]);
    expect(handwahl(VM_2019, mitVertrag)).toBeNull();
  });

  it('nicht ohne Objekt: fremde, unlesbare oder doppelte Anschrift', () => {
    const fremd = schreiben('fremd', { mieter: an(['Otto', 'Fremd']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00' });
    const ohne = schreiben('ohne', { mieter: an(['Hanna', 'Vorher']), objekt_strasse: null, objekt_hausnummer: null, gilt_ab: '2019-07-01', kaltmiete_neu: '720,00' });
    const doppelt = lage([hausNachDerEinrichtung(), objekt('zweites', 'Grünleswiesen', '21', [['EG', []]])]);
    expect(handwahl(fremd)).toBeNull();
    expect(handwahl(ohne)).toBeNull();
    expect(handwahl(VM_2019, doppelt)).toBeNull();
  });

  it('im Objekt, das am Schreiben steht', () => {
    const imLindenweg = schreiben('im-lindenweg', { mieter: an(['Hanna', 'Vorher']), gilt_ab: '2019-07-01', kaltmiete_neu: '720,00' }, { objekt_id: 'lindenweg' });
    expect(handwahl(imLindenweg)).toBe('lindenweg');
  });

  it('die Angabe von_hand ist ja oder nein', () => {
    expect(anwendungsmaengel({ von_hand: true })).toEqual([]);
    expect(anwendungsmaengel({ von_hand: 'ja' })).toEqual(['von_hand ist weder ja noch nein.']);
  });
});

describe('Das Objekt eines Schreibens, mit der Anschrift als Anker', () => {
  const bestand = NACH_DER_EINRICHTUNG.bestand;
  const objekte = NACH_DER_EINRICHTUNG.objekte;

  it('ueber die Anschrift, auch wenn der Name zu keinem Mieter passt', () => {
    expect(objektDesSchreibens(VM_2019, objekte, bestand)).toEqual({
      objekt_id: 'haus', lesbar: true, passend: 1, objekte_der_anschrift: ['haus'], anderswo: false, fremd: false,
    });
  });

  it('ohne lesbare Anschrift ueber den Mieter, zu dem der Empfaenger genau passt', () => {
    const ohne = { ...EG_2019, zeichen: { ...EG_2019.zeichen, strasse: null, hausnummer: null } };
    expect(objektDesSchreibens(ohne, objekte, bestand)).toMatchObject({ objekt_id: 'haus', lesbar: false, passend: 0 });
  });

  it('eine lesbare Anschrift ueberstimmt den Namen: passt sie zu keinem Objekt, ist es keines', () => {
    const verlesen = schreiben('verlesen', { mieter: an(['Clara', 'Muster']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00' });
    expect(objektDesSchreibens(verlesen, objekte, bestand)).toMatchObject({ objekt_id: null, lesbar: true, passend: 0 });
  });

  /* Die eine Stelle, an der eine gelesene Anschrift einem Objekt zugeordnet
     wird. Heute der Vergleich aus ADR 0226, unveraendert; die Regel fuer
     Anschriften in der ganzen Anwendung steht aus. */
  it('die Anschrift gehoert zu einem Objekt ueber zurAnschrift, sonst zu keinem', () => {
    expect(zurAnschrift({ strasse: 'Grünleswiesen', hausnummer: '21' }, objekte).passend.map((o) => o.id)).toEqual(['haus']);
    // Die Hausnummer weicht ab: weder passend noch fremd, sondern unklar (ADR 0228).
    expect(zurAnschrift({ strasse: 'Grünleswiesen', hausnummer: '12' }, objekte)).toEqual({ lesbar: true, passend: [], eines: null, fremd: false });
    expect(zurAnschrift({ strasse: 'Grünleswiesen', hausnummer: null }, objekte)).toEqual({ lesbar: false, passend: [], eines: null, fremd: false });
    expect(zurAnschrift({ strasse: 'Birkenallee', hausnummer: '9' }, objekte)).toMatchObject({ lesbar: true, passend: [], fremd: true });
  });
});

// --- Woran es scheitert, Issue #741 -------------------------------------------------------

describe('Der Grund, wenn zu einem Schreiben kein Mietverhaeltnis vorgeschlagen ist (#741)', () => {
  const grund = (s: GelesenesSchreiben, l: Einstufungslage = NACH_DER_EINRICHTUNG) =>
    grundOhneKandidat(s, l.bestand, l.vertraege, l.objekte, l.bestand);

  /* Die Vormieterin: die Anschrift passt bei allen sechs Mietverhaeltnissen
     des Hauses, ihr Name bei keinem. Das Datum entscheidet nicht (Durchsicht
     zu #741): es bleibt bei "mehrere". Archiviert wird unter dem Haus. */
  it('nennt bei der Vormieterin was auf dem Schreiben steht, die gleich nahen und das Objekt', () => {
    const g = grund(VM_2019);
    expect(g.gelesen).toEqual({
      empfaenger: ['Hanna Vorher'],
      anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', ort: 'Stuttgart' },
      datum: '2019-03-26',
    });
    expect(g.mietverhaeltnis).toMatchObject({
      antwort: 'mehrere', kandidaten: ['mv-ug', 'mv-eg', 'mv-og2', 'mv-og1', 'mv-dg', 'mv-dg-alt'],
    });
    expect(g.mietverhaeltnis.satz).toBe('Kein Mietverhältnis passt sicher, und 6 liegen gleich nah: bei jedem passt Anschrift; '
      + 'der Empfänger „Hanna Vorher“ ist bei keinem davon Mieter.');
    expect(g).toMatchObject({ objekt_id: 'haus', objekt_satz: null });
    expect(g.objekt_erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'haus' });
  });

  /* Die Anschrift gehoert zu keinem Objekt: Archivieren wird abgelehnt, und
     der Grund nennt die gelesene Anschrift. */
  it('nennt bei einer Anschrift, die zu keinem Haus passt, die gelesene Anschrift', () => {
    const fremd = schreiben('fremd', {
      mieter: an(['Otto', 'Fremdling']), objekt_strasse: 'Nirgendwoweg', objekt_hausnummer: '7',
      schreiben_datum: '2026-03-02', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
    });
    const g = grund(fremd);
    expect(g.objekt_id).toBeNull();
    expect(g.objekt_satz).toBe('Die Anschrift auf dem Schreiben, „Nirgendwoweg 7, 70619 Stuttgart“, passt zu keinem Ihrer Objekte.');
    expect(g.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
    expect(g.mietverhaeltnis).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
    expect(g.mietverhaeltnis.satz).toContain('Kein Mietverhältnis liegt nah');
    expect(g.mietverhaeltnis.satz).toContain('„Otto Fremdling“');
  });

  it('sagt, wenn Anschrift und Empfaenger auf zwei verschiedene Objekte zeigen', () => {
    const karla = schreiben('karla', {
      mieter: an(['Karla', 'Umzug']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', gesamtmiete_neu: '690,00',
    });
    const zwei = lage([
      hausNachDerEinrichtung(),
      objekt('linden', 'Lindenweg', '4', [['1. OG', [mv('mv-karla', '2012-05-01', null, [['Karla', 'Umzug']])]]]),
    ]);
    const g = grund(karla, zwei);
    expect(g.objekt_id).toBeNull();
    expect(g.objekt_satz).toBe('Die Anschrift auf dem Schreiben, „Grünleswiesen 21, 70619 Stuttgart“, gehört zu einem Ihrer Objekte, '
      + 'der Empfänger ist aber Mieter in einem anderen. Eines von beiden ist verlesen.');
  });

  it('nennt bei einem anderen Ort beide Postleitzahlen und Orte', () => {
    const olga = schreiben('olga', {
      mieter: an(['Olga', 'Zweite']), objekt_strasse: 'Grünleswiesen', objekt_hausnummer: '21', objekt_plz: '80331',
      objekt_ort: 'Andernorts', schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '610,00',
    });
    const g = grund(olga);
    expect(g.objekt_id).toBeNull();
    expect(g.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'haus' });
    expect(g.objekt_erkennung.abweichungen).toEqual([
      { feld: 'plz', gelesen: '80331', bestand: '70619' }, { feld: 'ort', gelesen: 'Andernorts', bestand: 'Stuttgart' },
    ]);
    expect(g.objekt_satz).toBe('Die Anschrift auf dem Schreiben, „Grünleswiesen 21, 80331 Andernorts“, passt zu keinem Ihrer Objekte sicher. '
      + 'Straße und Hausnummer stimmen überein, Postleitzahl und Ort nicht: Das Schreiben nennt „80331 Andernorts“, '
      + 'das Objekt liegt in „70619 Stuttgart“.');
  });

  /* Durchsicht zu #741: die Hausnummer steht im Strassenfeld, das
     Nummernfeld ist leer. Die Erkennung des Objekts las sie, die Zuordnung
     zum Archiv nicht -- "sicher" neben "keine Anschrift gelesen". Beide lesen
     jetzt dieselben Lesarten. */
  it('liest die Hausnummer im Strassenfeld fuer Erkennung und Archiv gleich', () => {
    const imFeld = schreiben('im-feld', {
      mieter: an(['Hanna', 'Vorher']), objekt_strasse: 'Grünleswiesen 21', objekt_hausnummer: null,
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
    });
    const g = grund(imFeld);
    expect(g.objekt_erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'haus' });
    expect(g).toMatchObject({ objekt_id: 'haus', objekt_satz: null });
  });

  /* Am Objekt steht die Hausnummer im Strassenfeld. Die Einstufung nimmt das
     Objekt dann nicht (Durchsicht vom 2026-09-30, "nie im Archiv"), die
     Erkennung schon: der Satz sagt, woran es liegt. */
  it('sagt, wenn am Objekt die Hausnummer im Strassenfeld steht', () => {
    const ohneNummer = lage([objekt('haus', 'Grünleswiesen 21', '', [['EG', [mv('mv-eg', '1982-10-01', null, [['Clara', 'Muster']])]]])]);
    const g = grund(VM_2019, ohneNummer);
    expect(g.objekt_id).toBeNull();
    expect(g.objekt_erkennung.antwort).toBe('sicher');
    expect(g.objekt_satz).toBe('Die Anschrift auf dem Schreiben, „Grünleswiesen 21, 70619 Stuttgart“, passt zu einem Ihrer '
      + 'Objekte nur, wenn man dort die Hausnummer aus dem Straßenfeld liest. Tragen Sie die Hausnummer am Objekt in ihr eigenes Feld ein.');
  });

  /* Hat der Vermieter das Schreiben einem Objekt zugeordnet, wird nur dort
     gesucht; der Satz behauptet dann nichts ueber die anderen Objekte. */
  it('sagt bei einem zugeordneten Objekt nur, was dort gesucht wurde', () => {
    const fremd = schreiben('fremd-zugeordnet', {
      mieter: an(['Otto', 'Fremdling']), objekt_strasse: 'Nirgendwoweg', objekt_hausnummer: '7',
      schreiben_datum: '2026-03-02', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
    }, { objekt_id: 'lindenweg' });
    const l = NACH_DER_EINRICHTUNG;
    const g = grundOhneKandidat(fremd, l.bestand.filter((z) => z.objekt_id === 'lindenweg'), [], l.objekte, l.bestand);
    expect(g.mietverhaeltnis.satz).toContain('Der Empfänger „Otto Fremdling“ ist bei keinem Mietverhältnis in diesem Objekt Mieter');
    expect(g.objekt_id).toBe('lindenweg');
  });

  it('sagt ohne lesbare Anschrift, was gelesen ist', () => {
    const ohne = schreiben('ohne', {
      mieter: an(['Otto', 'Fremdling']), objekt_strasse: null, objekt_hausnummer: null,
      schreiben_datum: '2026-03-02', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
    });
    expect(grund(ohne).objekt_satz).toBe('Auf dem Schreiben ist keine Anschrift mit Straße und Hausnummer gelesen '
      + '(nur „70619 Stuttgart“), und der Empfänger ist nicht in genau einem Ihrer Objekte Mieter.');
  });
});

// --- Die Zuordnung ist berechnet (Durchsicht vom 2026-09-30, Befunde 3 und 4) -------------

describe('Das Objekt eines Schreibens, wenn der Empfaenger in einem anderen Objekt wohnt', () => {
  /* Karla Umzug wohnt im Lindenweg 4, ihr Mietverhaeltnis ist im Bestand. Ihr
     Schreiben traegt die Anschrift eines anderen Objekts des Vermieters und
     nennt nur die Gesamtmiete. Bis zur Durchsicht ordnete die Einstufung es
     dem Objekt der Anschrift zu, und das "Fertig" schrieb das fest: danach
     standen fremde Mieter zur Wahl von Hand. */
  const ZWEI_OBJEKTE = lage([
    hausNachDerEinrichtung(),
    objekt('linden', 'Lindenweg', '4', [['1. OG', [mv('mv-karla', '2012-05-01', null, [['Karla', 'Umzug']], { km: [['2012-05-01', 50_000]] })]]]),
  ]);
  const KARLA = schreiben('karla', {
    mieter: an(['Karla', 'Umzug']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', gesamtmiete_neu: '690,00',
  });

  it('steht kein Objekt fest, und von Hand waehlen laesst sich nicht', () => {
    expect(objektDesSchreibens(KARLA, ZWEI_OBJEKTE.objekte, ZWEI_OBJEKTE.bestand)).toMatchObject({ objekt_id: null, anderswo: true });
    expect(ein(KARLA, ZWEI_OBJEKTE)).toMatchObject({ archiv: false, grund: 'betrag_fehlt', objekt_id: null, mietverhaeltnis_id: null });
    expect(handwahl(KARLA, ZWEI_OBJEKTE)).toBeNull();
  });

  it('ohne den Empfaenger dort gilt die Anschrift', () => {
    const ohneKarla = lage([hausNachDerEinrichtung()]);
    expect(ein(KARLA, ohneKarla)).toMatchObject({ grund: 'kein_mietverhaeltnis', objekt_id: 'haus' });
    expect(handwahl(KARLA, ohneKarla)).toBe('haus');
  });

  /* Die Hauptstrasse 5 gibt es zweimal, in zwei Orten; im System ist nur das
     erste Objekt. Das Schreiben geht an eine Mieterin des zweiten. Bis zur
     Durchsicht schrieb das "Fertig" das erste Objekt fest, und nach dem
     Anlegen des zweiten liess sich die Erhoehung an Karl Erster von Hand
     anwenden: seine Kaltmiete ging ab 01.07.2019 von 500 auf 610 Euro. Seit
     ADR 0228 weichen hier Postleitzahl und Ort beide ab: ein anderer Ort, und
     schon vor dem Anlegen steht kein Objekt fest. */
  it('ein spaeter angelegtes Objekt findet die Einstufung, und die Wahl von Hand im ersten entfaellt', () => {
    const erstes = objekt('haupt-1', 'Hauptstraße', '5', [['EG', [mv('mv-karl', '2010-01-01', null, [['Karl', 'Erster']], { km: [['2010-01-01', 50_000]] })]]]);
    const zweites = {
      ...objekt('haupt-2', 'Hauptstraße', '5', [['1. OG', [mv('mv-olga', '2012-01-01', null, [['Olga', 'Zweite']], { km: [['2012-01-01', 55_000]] })]]]),
      plz: '80331', ort: 'Andernorts',
    } as Objekt;
    const olga = schreiben('olga', {
      mieter: an(['Olga', 'Zweite']), objekt_strasse: 'Hauptstraße', objekt_hausnummer: '5', objekt_plz: '80331', objekt_ort: 'Andernorts',
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '610,00',
    });
    const vorher = lage([erstes]);
    expect(ein(olga, vorher)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen', objekt_id: null });
    expect(handwahl(olga, vorher)).toBeNull();
    // Ohne Postleitzahl und Ort entscheiden Strasse und Hausnummer, wie vor ADR 0228.
    const ohneOrt = { ...olga, zeichen: { ...olga.zeichen, plz: null, ort: null } };
    expect(ein(ohneOrt, vorher)).toMatchObject({ grund: 'kein_mietverhaeltnis', objekt_id: 'haupt-1' });
    // Das "Fertig" schreibt nichts: das Schreiben traegt weiter kein Objekt.
    expect(olga.objekt_id).toBeNull();
    const nachher = lage([erstes, zweites]);
    expect(ein(olga, nachher)).toMatchObject({ archiv: false, grund: 'aendert_miete', objekt_id: 'haupt-2', mietverhaeltnis_id: 'mv-olga' });
    expect(handwahl(olga, nachher)).toBeNull();
  });

  it('die Wahl von Hand steht nur im Objekt, das die Einstufung nennt', () => {
    const faelle = [VM_2009, VM_2019, KARLA, schreiben('egon', {
      mieter: an(['Egon', 'Beispiel']), objekt_strasse: 'Lindenweg', objekt_hausnummer: '4',
      schreiben_datum: '2021-01-15', gilt_ab: '2021-04-01', kaltmiete_neu: '520,00',
    })];
    for (const l of [NACH_DER_EINRICHTUNG, ZWEI_OBJEKTE]) {
      for (const s of faelle) {
        const h = handwahl(s, l);
        if (h !== null) expect(ein(s, l).objekt_id).toBe(h);
      }
    }
  });
});

// --- Die Gruende im Archiv -----------------------------------------------------------------

describe('Vor Beginn des Mietverhaeltnisses', () => {
  /* Das Ahornweg 3: im 1. OG wohnte Karl Alt von 2005 bis Ende 2012, seit
     2013 wohnt dort Rita Jetzt. Karl Alts Mietverhaeltnis ist ein frueheres:
     in seiner Einheit folgte schon ein anderes. Ein Schreiben an ihn von vor
     2005 stammt aus einem Vertrag davor. */
  const AHORN = objekt('ahorn', 'Ahornweg', '3', [
    ['1. OG', [
      mv('mv-alt', '2005-05-01', '2012-12-31', [['Karl', 'Alt']], { km: [['2005-05-01', 45_000]] }),
      mv('mv-jetzt', '2013-01-01', null, [['Rita', 'Jetzt']], { km: [['2013-01-01', 60_000]] }),
    ]],
  ]);
  const MIT_AHORN = lage([hausNachDerEinrichtung(), AHORN]);
  const anKarl = (id: string, roh: Record<string, unknown> = {}) => schreiben(id, {
    mieter: an(['Karl', 'Alt']), objekt_strasse: 'Ahornweg', objekt_hausnummer: '3',
    schreiben_datum: '2003-09-01', gilt_ab: '2004-01-01', kaltmiete_neu: '420,00', ...roh,
  });

  it('ins Archiv: an den Mieter eines frueheren Mietverhaeltnisses, geschrieben und gueltig vor dessen Beginn', () => {
    expect(imArchiv(ein(anKarl('karl-2004'), MIT_AHORN))).toMatchObject({
      archiv: true, grund: 'vor_beginn', objekt_id: null,
      satz: 'Gilt ab dem 01.01.2004 und ist vom 01.09.2003, vor Beginn des früheren Mietverhältnisses in der Einheit „1. OG“ '
        + 'am 01.05.2005.',
    });
  });

  /* Durchsicht vom 2026-09-30, Befund 2: bis dahin genuegte der genaue Name
     eines Mieters und ein "gilt ab" vor dessen Beginn. */
  it('Aufgabe, wenn das Mietverhaeltnis das heutige seiner Einheit ist: eine Erhoehung vor dem Einzug', () => {
    const frueher = schreiben('frueher', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '280,00',
    });
    expect(ein(frueher)).toMatchObject({
      archiv: false, grund: 'vor_beginn_offen', objekt_id: 'haus', mietverhaeltnis_id: 'mv-ug',
      grund_text: 'vor dem Beginn des Mietverhältnisses',
      satz: 'Gilt ab dem 01.01.2010, vor Beginn des Mietverhältnisses in der Einheit „UG“ am 01.03.2013. '
        + 'Zu welchem Vertrag es gehört, ist offen.',
    });
  });

  it('Aufgabe bei einem verlesenen "gilt ab" in der heutigen Mietzeit: das Datum des Schreibens widerspricht', () => {
    for (const gilt_ab of ['2009-07-01', '2013-01-15']) {
      const verlesen = schreiben(`verlesen-${gilt_ab}`, {
        mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab, kaltmiete_neu: '340,00',
      });
      expect(ein(verlesen)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen', mietverhaeltnis_id: 'mv-ug' });
      expect(ein(verlesen).satz).toContain('ist aber vom 26.03.2019: eines der beiden Daten ist verlesen');
    }
    // Ebenso am frueheren Mietverhaeltnis: ein Schreiben von 2019 mit einem "gilt ab" von 2004.
    expect(ein(anKarl('karl-verlesen', { schreiben_datum: '2019-03-26' }), MIT_AHORN)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
    // Richtig gelesen faellt dasselbe Schreiben in die heutige Mietzeit.
    const richtig = schreiben('richtig', { mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '345,00' });
    expect(ein(richtig)).toMatchObject({ archiv: false, grund: 'aendert_miete' });
  });

  it('Aufgabe ohne gelesenes Datum des Schreibens', () => {
    expect(ein(anKarl('karl-ohne-datum', { schreiben_datum: null }), MIT_AHORN)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
  });

  /* "Petra Maier" wohnt im 1. OG ohne Vertrag im System, "Petra Meier" im DG.
     Nach ADR 0226 sind die beiden Namen genau: ein Lesefehler im
     Familiennamen. Ein Archiv ohne Rueckfrage verlangt denselben Namen. */
  it('Aufgabe an "Petra Maier", wenn im System nur "Petra Meier" steht -- heutig oder frueher', () => {
    const maier = (id: string) => schreiben(id, {
      mieter: an(['Petra', 'Maier']), objekt_strasse: 'Ahornweg', objekt_hausnummer: '3',
      schreiben_datum: '2012-03-01', gilt_ab: '2012-06-01', kaltmiete_neu: '520,00',
    });
    const heutig = objekt('ahorn', 'Ahornweg', '3', [['DG', [mv('mv-meier', '2015-04-01', null, [['Petra', 'Meier']], { km: [['2015-04-01', 60_000]] })]]]);
    expect(ein(maier('maier-1'), lage([heutig]))).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
    const frueher = objekt('ahorn', 'Ahornweg', '3', [['DG', [
      mv('mv-meier', '2013-04-01', '2018-03-31', [['Petra', 'Meier']], { km: [['2013-04-01', 60_000]] }),
      mv('mv-danach', '2018-04-01', null, [['Uwe', 'Danach']], { km: [['2018-04-01', 65_000]] }),
    ]]]);
    expect(ein(maier('maier-2'), lage([frueher]))).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
    // Mit demselben Namen waere es das Archiv.
    const meier = schreiben('meier', {
      mieter: an(['Petra', 'Meier']), objekt_strasse: 'Ahornweg', objekt_hausnummer: '3',
      schreiben_datum: '2012-03-01', gilt_ab: '2012-06-01', kaltmiete_neu: '520,00',
    });
    expect(imArchiv(ein(meier, lage([frueher])))).toMatchObject({ archiv: true, grund: 'vor_beginn' });
    expect(gleicherEmpfaenger([{ vorname: 'Petra', nachname: 'Maier' }], [{ vorname: 'Petra', nachname: 'Meier' }])).toBe(false);
  });

  /* Bernd Beispiel mietet neben dem UG seit 2008 die Garage 3; deren Vertrag
     ist nicht im System. Die Erhoehung der Garagenmiete von 2010 bestimmt
     vielleicht die heutige. */
  it('Aufgabe bei der Garage desselben Mieters, deren Vertrag fehlt', () => {
    const garage = schreiben('garage', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2009-10-01', gilt_ab: '2010-01-01', kaltmiete_neu: '60,00',
      einheit_lage: 'Garage 3',
    });
    expect(ein(garage)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
    // Und am frueheren Mietverhaeltnis: eine Lage, die der Katalog nicht kennt, ist ein Zweifel.
    expect(ein(anKarl('karl-garage', { einheit_lage: 'Garage 3' }), MIT_AHORN)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
  });

  it('eine gelesene Lage muss zur Einheit passen', () => {
    expect(ein(anKarl('karl-eg', { einheit_lage: 'EG' }), MIT_AHORN)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
    expect(ein(anKarl('karl-1og', { einheit_lage: '1. OG' }), MIT_AHORN)).toMatchObject({ archiv: true, grund: 'vor_beginn' });
    expect(lageVertraeglich(null, null)).toBe(true);
    expect(lageVertraeglich('1. OG links', zerlegeLage('1. OG'))).toBe(true);
    expect(lageVertraeglich('DG', zerlegeLage('1. OG'))).toBe(false);
    expect(lageVertraeglich('1. OG', null)).toBe(false);
  });

  /* Mutter und Tochter heissen beide Erna Beispiel. Die Tochter wohnt seit
     2015 im 1. OG, der Vertrag der Mutter fehlt. */
  it('Aufgabe an Mutter und Tochter gleichen Namens, wenn das Mietverhaeltnis der Tochter das heutige ist', () => {
    const tochter = objekt('ahorn', 'Ahornweg', '3', [['1. OG', [mv('mv-tochter', '2015-04-01', null, [['Erna', 'Beispiel']], { km: [['2015-04-01', 55_000]] })]]]);
    const anMutter = schreiben('mutter', {
      mieter: an(['Erna', 'Beispiel']), objekt_strasse: 'Ahornweg', objekt_hausnummer: '3',
      schreiben_datum: '2012-03-01', gilt_ab: '2012-06-01', kaltmiete_neu: '480,00', einheit_lage: 'EG',
    });
    expect(ein(anMutter, lage([tochter]))).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
  });

  /* Das fruehere Mietverhaeltnis begann erst im Abrechnungszeitraum: der
     Vertrag davor kann dort noch gegolten haben. */
  it('Aufgabe, wenn das fruehere Mietverhaeltnis erst im Abrechnungszeitraum begann', () => {
    const spaet = objekt('ahorn', 'Ahornweg', '3', [['1. OG', [
      mv('mv-kurz', '2025-02-01', '2025-06-30', [['Karl', 'Alt']], { km: [['2025-02-01', 45_000]] }),
      mv('mv-neu', '2025-07-01', null, [['Rita', 'Jetzt']], { km: [['2025-07-01', 60_000]] }),
    ]]]);
    const brief = anKarl('karl-2024', { schreiben_datum: '2024-09-01', gilt_ab: '2025-01-01' });
    expect(ein(brief, lage([spaet]))).toMatchObject({ archiv: false, grund: 'frueherer_vertrag_im_zeitraum', mietverhaeltnis_id: 'mv-kurz' });
    // Ein Jahr spaeter liegt der Beginn vor dem Stichtag.
    expect(ein(brief, lage([spaet], [], '2027-02-01'))).toMatchObject({ archiv: true, grund: 'vor_beginn' });
  });

  it('Aufgabe bei einem Namen, der nur aehnlich ist', () => {
    const otto = schreiben('otto', {
      mieter: an(['Otto', 'Beispiel']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '280,00',
    });
    expect(ein(otto)).toMatchObject({ archiv: false, grund: 'mehrdeutig', mietverhaeltnis_id: null });
  });
});

// --- Ein Vertrag, der als frueherer abgelegt ist (Durchsicht vom 2026-09-30, Befund 5) ------

describe('Gehoert zu einem frueheren Vertrag', () => {
  /* Die Vormieterin im 1. OG: ihr Vertrag von 2001 wird nachgereicht und als
     frueherer abgelegt (ADR 0213). Bis zur Durchsicht blieb ihr Schreiben
     danach "kein Mietverhaeltnis gefunden": der abgelegte Vertrag zaehlte
     nirgends. */
  const VORHER = frueherer('v-vorher', 'haus', '2001-05-01', [['Hanna', 'Vorher']]);
  const MIT_VERTRAG = lage([hausNachDerEinrichtung(), LINDENWEG], [], HEUTE, [VORHER]);

  it('ins Archiv, wenn das Schreiben in seiner Zeit liegt: nach dem Beginn, vor dem naechsten Beginn im Objekt', () => {
    expect(imArchiv(ein(VM_2009, MIT_VERTRAG))).toMatchObject({
      archiv: true, grund: 'frueherer_vertrag', grund_text: 'gehört zu einem früheren Vertrag', objekt_id: null,
      satz: 'Das Schreiben vom 02.09.2009 gehört zu einem früheren Vertrag, der am 01.05.2001 begann und als früherer markiert ist.',
      archivsatz: 'Von der Software eingeordnet, nicht von Ihnen geprüft: gehört zu einem früheren Vertrag.',
    });
    // Die Wahl von Hand bleibt: wer es fuer falsch haelt, wendet es an.
    expect(handwahl(VM_2009, MIT_VERTRAG)).toBe('haus');
  });

  /* Die Einheit des frueheren Vertrags ist nicht gespeichert, sein Nachfolger
     also auch nicht. Als Grenze gilt der naechste Beginn im ganzen Objekt,
     hier das UG ab 01.03.2013: eher zu frueh als zu spaet. */
  it('Aufgabe, wenn das Schreiben nach dem naechsten Beginn im Objekt liegt', () => {
    expect(ein(VM_2019, MIT_VERTRAG)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
  });

  it('Aufgabe bei einem Namen mit Lesefehler, in einem anderen Objekt, vor seinem Beginn oder nach seinem Ende', () => {
    const verlesen = schreiben('vm-verlesen', {
      mieter: an(['Hanna', 'Vorhar']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '640,00',
    });
    expect(ein(verlesen, MIT_VERTRAG)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
    const woanders = lage([hausNachDerEinrichtung(), LINDENWEG], [], HEUTE, [{ ...VORHER, objekt_id: 'lindenweg' }]);
    expect(ein(VM_2009, woanders)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
    const spaeter = lage([hausNachDerEinrichtung()], [], HEUTE, [frueherer('v-spaet', 'haus', '2010-05-01', [['Hanna', 'Vorher']])]);
    expect(ein(VM_2009, spaeter)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
    const mitEnde = lage([hausNachDerEinrichtung()], [], HEUTE, [frueherer('v-ende', 'haus', '2001-05-01', [['Hanna', 'Vorher']], { mietende: '2008-12-31' })]);
    expect(ein(VM_2009, mitEnde)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
  });

  it('Aufgabe, wenn keine Grenze bekannt ist: kein spaeterer Beginn im Objekt und kein gelesenes Ende', () => {
    const allein = objekt('allein', 'Grünleswiesen', '21', [['1. OG', []]]);
    expect(ein(VM_2009, lage([allein], [], HEUTE, [frueherer('v-allein', 'allein', '2001-05-01', [['Hanna', 'Vorher']])])))
      .toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: 'allein' });
    // Mit gelesenem Ende gibt es eine.
    expect(ein(VM_2009, lage([allein], [], HEUTE, [frueherer('v-allein', 'allein', '2001-05-01', [['Hanna', 'Vorher']], { mietende: '2012-12-31' })])))
      .toMatchObject({ archiv: true, grund: 'frueherer_vertrag' });
  });

  it('eine gelesene Lage muss zu der des Vertrags passen', () => {
    const mitLage = (lageDesVertrags: string) => lage([hausNachDerEinrichtung()], [], HEUTE,
      [frueherer('v-lage', 'haus', '2001-05-01', [['Hanna', 'Vorher']], { einheit_lage: lageDesVertrags })]);
    const imOG = { ...VM_2009, roh: { ...VM_2009.roh, einheit_lage: '1. OG' } };
    expect(ein(imOG, mitLage('1. OG'))).toMatchObject({ archiv: true, grund: 'frueherer_vertrag' });
    expect(ein(imOG, mitLage('DG'))).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
  });

  /* Derselbe Mieter hat einen neuen Vertrag im Bestand, und der alte ist als
     frueherer abgelegt: ein Schreiben von vor dem neuen Vertrag gehoert zum
     alten. */
  it('auch neben einem heutigen Mietverhaeltnis desselben Mieters', () => {
    const alt = frueherer('v-bernd', 'haus', '2005-03-01', [['Bernd', 'Beispiel']]);
    const brief = schreiben('bernd-2010', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '280,00',
    });
    expect(imArchiv(ein(brief, lage([hausNachDerEinrichtung()], [], HEUTE, [alt])))).toMatchObject({
      archiv: true, grund: 'frueherer_vertrag', objekt_id: null,
    });
    expect(ein(brief)).toMatchObject({ archiv: false, grund: 'vor_beginn_offen' });
  });
});

describe('Die Miete ist schon so erfasst', () => {
  it('eine Bestaetigung, deren Betraege gelten', () => {
    expect(imArchiv(ein(UG_2025))).toMatchObject({
      archiv: true, grund: 'schon_erfasst', satz: 'Die Miete ist am 28.10.2025 schon so erfasst.',
    });
  });

  it('eine Bestaetigung, die etwas aendert, ist Aufgabe', () => {
    const l = lage([hausNachDerEinrichtung({ ug: { km: [['2013-03-01', 30_000], ['2019-07-01', 34_000]], vz: [['2013-03-01', 5_000, 0]] } })]);
    expect(ein(UG_2025, l)).toMatchObject({ archiv: false, grund: 'aendert_miete' });
  });

  /* Dasselbe Schreiben ein zweites Mal hochgeladen, oder die Stufe von Hand
     eingetragen: eine Stufe beginnt genau am Stichtag mit genau dem Betrag. */
  it('eine Erhoehung, deren Stufe genau an ihrem Tag mit ihrem Betrag beginnt', () => {
    const kopie = { ...EG_2019, beleg_id: 'eg-2019-kopie' };
    expect(imArchiv(ein(kopie))).toMatchObject({
      archiv: true, grund: 'schon_erfasst', satz: 'Die Miete ist ab dem 01.07.2019 schon so erfasst.',
    });
  });

  it('Aufgabe, wenn derselbe Betrag schon seit einem anderen Tag gilt', () => {
    const l = lage([hausNachDerEinrichtung({ eg: { km: [['2015-01-01', 70_000]] } })]);
    expect(ein(EG_2019, l)).toMatchObject({ archiv: false, grund: 'aendert_miete' });
  });

  it('Aufgabe bei einer kuenftigen Erhoehung: sie fragt noch nach der Zustimmung', () => {
    const kuenftig = schreiben('kuenftig', {
      mieter: an(['Clara', 'Muster']), schreiben_datum: '2026-09-15', gilt_ab: '2027-01-01', kaltmiete_neu: '740,00',
    });
    const l = lage([hausNachDerEinrichtung({ eg: { km: [['2019-07-01', 70_000], ['2027-01-01', 74_000]] } })]);
    expect(ein(kuenftig, l)).toMatchObject({ archiv: false, grund: 'aendert_miete' });
  });

  it('nie ohne Betrag in Euro', () => {
    const tag = '2019-07-01';
    expect(schonErfasst(EG_2019.geprueft, tag, { kaltmieten: [], vorauszahlungen: [] }, HEUTE)).toBe(false);
    const ohne = schreiben('ohne', { mieter: an(['Clara', 'Muster']), gilt_ab: tag, schreiben_datum: '2019-03-26' });
    expect(schonErfasst(ohne.geprueft, tag, { kaltmieten: [], vorauszahlungen: [] }, HEUTE)).toBe(false);
  });
});

describe('Betraege in DM', () => {
  const mark = (id: string, gilt_ab: string, extra: Record<string, unknown> = {}) => schreiben(id, {
    mieter: an(['Clara', 'Muster']), schreiben_datum: `${gilt_ab.slice(0, 4)}-03-01`, gilt_ab,
    kaltmiete_neu: '1.150,00 DM', ...extra,
  });

  it('ins Archiv, wenn keiner in Euro steht und das Schreiben aus der Zeit der DM stammt', () => {
    expect(imArchiv(ein(mark('dm-1995', '1995-07-01')))).toMatchObject({
      archiv: true, grund: 'in_mark', objekt_id: null, satz: 'Die Beträge stehen in DM.',
    });
    expect(ENDE_DER_MARK).toBe('2002-01-01');
  });

  it('Aufgabe, wenn das Schreiben nach der Zeit der DM gilt: dann ist eher die Waehrung verlesen', () => {
    expect(ein(mark('dm-2019', '2019-07-01'))).toMatchObject({ archiv: false, grund: 'betrag_fehlt' });
  });

  it('Aufgabe, wenn daneben ein Betrag in Euro steht', () => {
    const gemischt = mark('gemischt', '2001-07-01', { vorauszahlung_betriebskosten_neu: '60,00 €' });
    expect(gemischt.geprueft).toMatchObject({ inMark: true, vorauszahlungBetriebskostenNeuCent: 6_000 });
    expect(ein(gemischt)).toMatchObject({ archiv: false, grund: 'betrag_fehlt' });
  });
});

describe('Eine Anschrift, die zu keinem Objekt gehoert', () => {
  const fremd = schreiben('fremd', {
    mieter: an(['Otto', 'Fremd']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
    schreiben_datum: '2026-03-01', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
  });

  /* Bis zur Durchsicht vom 2026-09-30 stand ein solches Schreiben von selbst
     im Archiv, und eine Hausnummer, die um ein Zeichen abwich, legte so
     Erhoehungen ab, die die heutige Miete bestimmen. Seit ADR 0228 ist
     "fremd" erst eine klar andere Strasse, und drei Gegenproben halten den
     Rest aus dem Archiv (ADR 0227, Punkt 2). */
  it('im Archiv, gleich wie alt, wenn die Strasse klar eine andere ist und keine Gegenprobe anschlaegt', () => {
    expect(ein(fremd)).toEqual({
      beleg_id: 'fremd', archiv: true, grund: 'fremde_anschrift', eingeordnet_von: 'software',
      grund_text: 'die Anschrift gehört zu keinem Ihrer Objekte',
      satz: 'Das Schreiben ist an die Anschrift Birkenallee 9 gerichtet, und die gehört zu keinem Ihrer Objekte.',
      archivsatz: 'Von der Software eingeordnet, nicht von Ihnen geprüft: die Anschrift gehört zu keinem Ihrer Objekte.',
      dokumentgruppe: 'mietschreiben', objekt_id: null,
      anschrift: { strasse: 'Birkenallee', hausnummer: '9', plz: '70619', ort: 'Stuttgart' },
      empfaenger: ['Otto Fremd'], datum: '2026-03-01',
    });
    const alt = schreiben('fremd-alt', { mieter: an(['Otto', 'Fremd']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
      schreiben_datum: '2003-03-01', gilt_ab: '2003-06-01', kaltmiete_neu: '500,00' });
    expect(ein(alt)).toMatchObject({ archiv: true, grund: 'fremde_anschrift' });
  });

  it('Aufgabe, wenn die Anschrift die im Profil ist, oder das Profil nicht gelesen', () => {
    const [objekte] = [[hausNachDerEinrichtung(), LINDENWEG]];
    const eigene = lage(objekte, [], HEUTE, [], { strasse: 'Birkenallee', hausnummer: '9', plz: '70619', ort: 'Stuttgart' });
    expect(ein(fremd, eigene)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen', objekt_id: null });
    expect(ein(fremd, eigene).satz).toBe('Die Anschrift auf dem Schreiben gleicht Ihrer eigenen; vermutlich ist der Absender gelesen.');
    // Um eine Hausnummer daneben ist es noch immer die eigene: nicht fremd.
    const daneben = lage(objekte, [], HEUTE, [], { strasse: 'Birkenallee', hausnummer: '11', plz: '70619', ort: 'Stuttgart' });
    expect(ein(fremd, daneben)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen' });
    // Eine andere Strasse im Profil: die Probe schlaegt nicht an.
    const andere = lage(objekte, [], HEUTE, [], { strasse: 'Vermieterweg', hausnummer: '1', plz: '70173', ort: 'Stuttgart' });
    expect(ein(fremd, andere)).toMatchObject({ archiv: true, grund: 'fremde_anschrift' });
    // Ist das Profil nicht gelesen, wird nicht eingeordnet.
    const unbekannt = { ...andere, vermieteranschrift: undefined };
    expect(ein(fremd, unbekannt)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen' });
  });

  it('Aufgabe, wenn die Anschrift der eines offenen Vertrags aehnelt', () => {
    const aehnlich = vertrag('v-birken', '2020-01-01', [['Karla', 'Neumann']],
      { ...ANSCHRIFT, objekt_strasse: 'Birkenallee', objekt_hausnummer: '19' });
    expect(ein(fremd, lage([hausNachDerEinrichtung()], [aehnlich]))).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen' });
  });

  /* Die Faelle der Durchsicht: eine Anschrift, die um ein Zeichen abweicht,
     der Briefkopf statt der Anschrift des Empfaengers, eine Strasse ohne
     bekannte Endung mit einem Lesefehler, ein Objekt ohne getrennte
     Hausnummer. Keiner kommt ins Archiv. */
  it('nie im Archiv: Hausnummer, Briefkopf, Strasse ohne Endung, Objekt ohne getrennte Hausnummer', () => {
    const muster = (id: string, roh: Record<string, unknown>) => schreiben(id, {
      mieter: [{ vorname: null, nachname: 'Muster', fundstelle: null }], schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
      kaltmiete_neu: '700,00', ...roh,
    });
    const koehler = (id: string, roh: Record<string, unknown>) => schreiben(id, {
      mieter: an(['Doris', 'Köhler']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '670,00', ...roh,
    });
    // Der Bestand vom Mittag: das 2. OG ohne Vertrag im System. Im Profil die
    // Anschrift des Vermieters, die im Briefkopf steht (ADR 0227, Punkt 2).
    const mittag = lage([objekt('haus', 'Grünleswiesen', '21', [
      ['EG', [mv('mv-eg', '1982-10-01', null, [['Clara', 'Muster']], { km: [['2010-01-01', 62_000]] })]],
    ])], [], HEUTE, [], { strasse: 'Parkallee', hausnummer: '3', plz: '70173', ort: 'Stuttgart' });
    const faelle = [
      muster('12', { objekt_hausnummer: '12' }), muster('21a', { objekt_hausnummer: '21a' }),
      muster('21-23', { objekt_hausnummer: '21-23' }), muster('briefkopf', { objekt_strasse: 'Parkallee', objekt_hausnummer: '3' }),
      muster('weisen', { objekt_strasse: 'Grünlesweisen' }),
      koehler('27', { objekt_hausnummer: '27' }), koehler('briefkopf-2og', { objekt_strasse: 'Parkallee', objekt_hausnummer: '3' }),
    ];
    for (const s of faelle) expect(ein(s, mittag)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen' });
    // Seit ADR 0364 zaehlen die fehlenden Punkte eines Umlauts nicht, auch
    // ohne Endung: die Anschrift ist die des Objekts, und das Schreiben ist
    // eine Aufgabe zu dessen Mietverhaeltnis, nicht mehr "nicht zuzuordnen".
    expect(ein(muster('umlaut', { objekt_strasse: 'Grunleswiesen' }), mittag))
      .toMatchObject({ archiv: false, grund: 'aendert_miete', objekt_id: 'haus' });
    // Ein Objekt, dessen Hausnummer im Strassenfeld steht oder fehlt.
    for (const [strasse, nummer] of [['Grünleswiesen 21', ''], ['Grünleswiesen', '']]) {
      const ohneNummer = lage([objekt('haus', strasse, nummer, [
        ['EG', [mv('mv-eg', '1982-10-01', null, [['Clara', 'Muster']], { km: [['2010-01-01', 62_000]] })]],
      ])], [], HEUTE, [], { strasse: 'Parkallee', hausnummer: '3', plz: '70173', ort: 'Stuttgart' });
      expect(ein(muster(`ohne-${strasse}`, {}), ohneNummer)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen' });
    }
  });

  it('Aufgabe, sobald das Objekt angelegt ist', () => {
    const birken = objekt('birken', 'Birkenallee', '9', [['EG', [mv('mv-birken', '2020-01-01', null, [['Otto', 'Fremd']], { km: [['2020-01-01', 85_000]] })]]]);
    expect(ein(fremd, lage([hausNachDerEinrichtung(), birken]))).toMatchObject({
      archiv: false, grund: 'aendert_miete', objekt_id: 'birken', mietverhaeltnis_id: 'mv-birken',
    });
    const leer = objekt('birken', 'Birkenallee', '9', [['EG', []]]);
    expect(ein(fremd, lage([hausNachDerEinrichtung(), leer]))).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: 'birken' });
  });

  it('Aufgabe, wenn die Anschrift zu einem Vertrag gehoert, der noch nicht uebernommen ist', () => {
    const neu = vertrag('v-birken', '2020-01-01', [['Karla', 'Neumann']],
      { ...ANSCHRIFT, objekt_strasse: 'Birkenallee', objekt_hausnummer: '9' });
    expect(ein(fremd, lage([hausNachDerEinrichtung()], [neu]))).toMatchObject({ archiv: false, grund: 'vertrag_offen', vertrag_id: 'v-birken' });
  });

  it('Aufgabe, wenn der Empfaenger genau ein Mieter ist: dann ist eher die Anschrift verlesen; ein aehnlicher Name nicht', () => {
    const verlesen = schreiben('verlesen', {
      mieter: an(['Clara', 'Muster']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
    });
    expect(ein(verlesen)).toMatchObject({ archiv: false, grund: 'mehrdeutig', mietverhaeltnis_id: null, objekt_id: null });
    expect(ein(verlesen).satz).toBe('Gilt ab dem 01.07.2019; der Empfänger ist Mieter in der Einheit „EG“, '
      + 'die Anschrift auf dem Schreiben gehört aber nicht zu deren Objekt.');

    // Auch vor dem Einzug dieses Mieters, wo das Schreiben kein Treffer ist.
    const vorher = schreiben('vorher', {
      mieter: an(['Gustav', 'Oben']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
    });
    expect(ein(vorher)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen', mietverhaeltnis_id: null, objekt_id: null });
    expect(ein(vorher).satz).toBe('Die Anschrift gehört zu keinem Ihrer Objekte, der Empfänger heißt aber wie ein Mieter.');
    // Auch ein nur aehnlicher Name -- derselbe Familienname -- kommt nicht ins
    // Archiv. Bis zur Durchsicht vom 2026-09-30 stand es dort.
    const aehnlich = schreiben('aehnlich', {
      mieter: an(['Olga', 'Oben']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
      schreiben_datum: '2026-03-01', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
    });
    expect(ein(aehnlich)).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen', objekt_id: null });
  });
});

// --- Was nie von selbst ins Archiv kommt ------------------------------------------------------

describe('Nie von selbst im Archiv', () => {
  it('eine Erhoehung, die in ein Mietverhaeltnis faellt und etwas aendert', () => {
    const neu = schreiben('eg-2026', {
      mieter: an(['Clara', 'Muster']), schreiben_datum: '2026-03-01', gilt_ab: '2026-06-01', kaltmiete_neu: '740,00',
    });
    expect(ein(neu)).toMatchObject({ archiv: false, grund: 'aendert_miete', mietverhaeltnis_id: 'mv-eg', objekt_id: 'haus' });
  });

  it('ein Schreiben ohne Betrag in Euro', () => {
    const ohne = schreiben('ohne-betrag', { mieter: an(['Clara', 'Muster']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01' });
    expect(ein(ohne)).toMatchObject({ archiv: false, grund: 'betrag_fehlt' });
  });

  it('ein Schreiben ohne Stichtag', () => {
    const ohne = schreiben('ohne-stichtag', { mieter: an(['Clara', 'Muster']), schreiben_datum: '2019-03-26', kaltmiete_neu: '700,00' });
    expect(ein(ohne)).toMatchObject({ archiv: false, grund: 'ohne_stichtag' });
  });

  it('ein Schreiben aus einer Datei mit einem zweiten, oder mit Seiten ohne Text, das sonst ins Archiv gehoerte', () => {
    const kopie = { ...EG_2019, beleg_id: 'eg-2019-kopie' };
    expect(ein(kopie, NACH_DER_EINRICHTUNG, true)).toMatchObject({ archiv: false, grund: 'zweites_schreiben', mietverhaeltnis_id: 'mv-eg' });
    expect(ein(kopie, NACH_DER_EINRICHTUNG, null).satz).toContain('ließ sich nicht erkennen');
    // Fuer eine Aufgabe aendert das zweite Schreiben nichts.
    expect(ein(VM_2019, NACH_DER_EINRICHTUNG, true)).toMatchObject({ grund: 'kein_mietverhaeltnis' });
  });

  it('ein Schreiben, das nach der Lesung keine Mietanpassung ist', () => {
    const anderes = schreiben('anderes', { dokumentart: 'sonstiges', mieter: an(['Hanna', 'Vorher']), gilt_ab: '2010-01-01', kaltmiete_neu: '640,00' });
    expect(ein(anderes)).toMatchObject({ archiv: false, grund: 'keine_anpassung' });
  });

  /* Alt allein ist kein Grund: eine Erhoehung von 2019 fuer einen heutigen
     Mieter bestimmt dessen heutige Miete (Lasse, 2026-09-30). */
  it('ein Schreiben, zu dem weder Anschrift noch Name fuehrt, auch wenn es alt ist', () => {
    const nirgends = schreiben('nirgends', {
      mieter: an(['Hanna', 'Vorher']), objekt_strasse: null, objekt_hausnummer: null,
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
    });
    expect(ein(nirgends)).toMatchObject({
      archiv: false, grund: 'nicht_zuzuordnen', objekt_id: null,
      satz: 'Weder Anschrift noch Empfänger passen zu einem Ihrer Objekte.',
    });
  });

  it('eine Anschrift, die zu zwei Objekten passt', () => {
    const doppelt = lage([hausNachDerEinrichtung(), objekt('zweites', 'Grünleswiesen', '21', [['EG', []]])]);
    expect(ein(VM_2019, doppelt)).toMatchObject({
      archiv: false, grund: 'nicht_zuzuordnen', satz: 'Die Anschrift passt zu mehr als einem Ihrer Objekte.',
    });
  });

  it('ein Schreiben, das zu einem Vertrag gehoert, der noch nicht uebernommen ist', () => {
    const l = lage([hausNachDerEinrichtung()], [vertrag('v-neu', '2026-01-01', [['Ida', 'Neumann']])]);
    const ida = schreiben('ida', { mieter: an(['Ida', 'Neumann']), schreiben_datum: '2026-05-01', gilt_ab: '2026-08-01', kaltmiete_neu: '600,00' });
    expect(ein(ida, l)).toMatchObject({ archiv: false, grund: 'vertrag_offen', vertrag_id: 'v-neu' });
  });

  it('ein Schreiben, das in zwei Mietverhaeltnisse desselben Mieters faellt', () => {
    const zwei = objekt('zwei', 'Grünleswiesen', '21', [
      ['EG', [mv('mv-wohnung', '2012-01-01', null, [['Karl', 'Beispiel']], { km: [['2012-01-01', 60_000]] })]],
      ['Garage', [mv('mv-garage', '2015-01-01', null, [['Karl', 'Beispiel']], { km: [['2015-01-01', 5_000]] })]],
    ]);
    const karl = schreiben('karl', { mieter: an(['Karl', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '650,00' });
    expect(ein(karl, lage([zwei]))).toMatchObject({ archiv: false, grund: 'mehrdeutig' });
  });

  /* Ein Ende im Bestand ist oft ein gelesenes und kein Auszug (#424). Ein
     Schreiben danach spricht eher dafuer, dass das Mietverhaeltnis weiterlief. */
  it('ein Schreiben nach dem Ende des Mietverhaeltnisses desselben Mieters', () => {
    const egon = schreiben('egon', {
      mieter: an(['Egon', 'Beispiel']), objekt_strasse: 'Lindenweg', objekt_hausnummer: '4',
      schreiben_datum: '2021-01-15', gilt_ab: '2021-04-01', kaltmiete_neu: '520,00',
    });
    expect(ein(egon)).toMatchObject({
      archiv: false, grund: 'nach_ende', objekt_id: 'lindenweg', mietverhaeltnis_id: 'mv-linden',
      satz: 'Gilt ab dem 01.04.2021, nach dem Ende des Mietverhältnisses am 31.12.2020.',
    });
    /* Die Belegseite schlaegt das beendete Mietverhaeltnis nicht vor. Seit der
       Durchsicht vom 2026-09-30 waehlt der Vermieter dann von Hand, im Objekt
       dieses Schreibens, oder archiviert es. */
    expect(handwahl(egon)).toBe('lindenweg');
    // Faellt es noch in ein Mietverhaeltnis desselben Mieters, das die Belegseite vorschlaegt, nicht.
    expect(handwahl({ ...egon, zeichen: { ...egon.zeichen, stichtag: '2020-10-01' } })).toBeNull();
  });

  it('ein Schreiben an einen nur aehnlichen Namen, das in ein Mietverhaeltnis faellt', () => {
    const otto = schreiben('otto-2019', { mieter: an(['Otto', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '340,00' });
    expect(ein(otto)).toMatchObject({ archiv: false, grund: 'aendert_miete', mietverhaeltnis_id: null, objekt_id: 'haus' });
  });
});

describe('Die Zuordnung', () => {
  /* ADR 0227, Punkt 2: `schon_erfasst` nur, wo die Anschrift das Objekt
     nennt. Ohne lesbare Anschrift fuehrt der Mieter zum Objekt, und die
     Aufgabe traegt die Zuordnung; ins Archiv kommt es nicht. */
  it('ohne lesbare Anschrift ueber den Mieter, zu dem der Empfaenger genau passt -- als Aufgabe', () => {
    const ohneAnschrift = { ...EG_2019, beleg_id: 'ohne-anschrift', zeichen: { ...EG_2019.zeichen, strasse: null, hausnummer: null } };
    expect(ein(ohneAnschrift)).toMatchObject({ archiv: false, grund: 'mehrdeutig', objekt_id: 'haus', mietverhaeltnis_id: 'mv-eg' });
    // Hat der Vermieter es dem Objekt zugeordnet, nennt er es.
    const zugeordnet = { ...ohneAnschrift, objekt_id: 'haus' };
    expect(ein(zugeordnet)).toMatchObject({ archiv: true, grund: 'schon_erfasst', objekt_id: 'haus' });
  });

  /* ADR 0227, Punkt 6 und Festlegung 21: am Dokument im Archiv keine
     Zuordnung zu Mieter oder Mietverhaeltnis, kein berechnetes Objekt. */
  it('traegt im Archiv das Gelesene, nie Mietverhaeltnis, Vertrag oder ein berechnetes Objekt', () => {
    const e = ein({ ...EG_2019, beleg_id: 'eg-2019-kopie' });
    expect(e).toEqual({
      beleg_id: 'eg-2019-kopie', archiv: true, grund: 'schon_erfasst', eingeordnet_von: 'software',
      grund_text: 'Miete ist schon so erfasst', satz: 'Die Miete ist ab dem 01.07.2019 schon so erfasst.',
      archivsatz: 'Von der Software eingeordnet, nicht von Ihnen geprüft: Miete ist schon so erfasst.',
      dokumentgruppe: 'mietschreiben', objekt_id: null,
      anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', ort: 'Stuttgart' },
      empfaenger: ['Clara Muster'], datum: '2019-03-26',
    });
  });
});

describe('Was eingestuft wird', () => {
  it('nur, was weder geprueft noch zu einer Stufe geworden ist', () => {
    const geprueft = { ...VM_2019, beleg_id: 'geprueft', vom_nutzer_geprueft: true };
    const alle = stufeAlleEin([VM_2009, geprueft, EG_2019], NACH_DER_EINRICHTUNG, new Set(), new Map([['eg-2019', 'mv-eg']]));
    expect(alle.map((e) => e.beleg_id)).toEqual(['vm-2009']);
  });
});

// --- Zurueckgeholt, ADR 0227, Punkt 10 --------------------------------------------------------

describe('Was der Vermieter zurueckgeholt hat', () => {
  const zurueck = (s: GelesenesSchreiben): GelesenesSchreiben => ({ ...s, zurueckgeholt: true });

  /* Die Software ordnet es nie wieder von selbst ein, gleich was sich am
     Bestand aendert: jeder Grund, aus dem sie es einordnen wuerde, wird zur
     Aufgabe `zurueckgeholt`, mit der Zuordnung, die die Einstufung berechnet. */
  it('wird nie wieder eingeordnet: Aufgabe mit der berechneten Zuordnung', () => {
    const kopie = { ...EG_2019, beleg_id: 'eg-2019-kopie' };
    expect(ein(kopie)).toMatchObject({ archiv: true, grund: 'schon_erfasst' });
    expect(ein(zurueck(kopie))).toEqual({
      beleg_id: 'eg-2019-kopie', archiv: false, grund: 'zurueckgeholt', grund_text: 'von Ihnen zurückgeholt',
      satz: ZURUECKGEHOLT, objekt_id: 'haus', mietverhaeltnis_id: 'mv-eg', vertrag_id: null,
    });
    const fremd = schreiben('fremd', {
      mieter: an(['Otto', 'Fremd']), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
      schreiben_datum: '2026-03-01', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
    });
    expect(ein(fremd)).toMatchObject({ archiv: true, grund: 'fremde_anschrift' });
    expect(ein(zurueck(fremd))).toMatchObject({ archiv: false, grund: 'zurueckgeholt', objekt_id: null });
    // Auch vor der Pruefung der Seiten: zurueckgeholt geht vor.
    expect(ein(zurueck(kopie), NACH_DER_EINRICHTUNG, true)).toMatchObject({ grund: 'zurueckgeholt' });
  });

  it('traegt sonst den Grund, den die Einstufung ohnehin nennt', () => {
    expect(ein(zurueck(VM_2019))).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
    expect(ein(zurueck(EG_2019), lage([hausNachDerEinrichtung({ eg: { km: [['2010-01-01', 62_000]] } })])))
      .toMatchObject({ archiv: false, grund: 'aendert_miete' });
  });
});

// --- Was am Dokument im Archiv steht, ADR 0227, Punkte 7 bis 9 --------------------------------

describe('Die Dokumentgruppe', () => {
  it('ordnet jede der neunzehn Arten genau einer von fuenf Gruppen zu', () => {
    const arten = Object.keys(DOKUMENTART_TEXT) as Dokumentart[];
    expect(arten).toHaveLength(19);
    expect(Object.keys(DOKUMENTGRUPPE).sort()).toEqual([...arten].sort());
    expect([...new Set(Object.values(DOKUMENTGRUPPE))].sort()).toEqual(
      ['betriebskostenabrechnung', 'mietschreiben', 'mietvertrag', 'rechnung', 'sonstiges'],
    );
    expect(DOKUMENTGRUPPE.mietvertrag).toBe('mietvertrag');
    expect(DOKUMENTGRUPPE.mietanpassung).toBe('mietschreiben');
    expect(DOKUMENTGRUPPE.eigene_abrechnung).toBe('betriebskostenabrechnung');
    expect(DOKUMENTGRUPPE.messdienstabrechnung).toBe('rechnung');
    expect(DOKUMENTGRUPPE.hausgeldabrechnung).toBe('rechnung');
    // Eine Unterlage und keine Rechnung (ADR 0250).
    expect(DOKUMENTGRUPPE.wirtschaftsplan).toBe('sonstiges');
    expect(DOKUMENTGRUPPE.unlesbar).toBe('sonstiges');
  });

  it('"Rechnung" sind genau die Arten, die Kosten tragen', () => {
    for (const art of Object.keys(DOKUMENTGRUPPE) as Dokumentart[]) {
      expect(DOKUMENTGRUPPE[art] === 'rechnung').toBe(VERZEICHNIS[art].kategorie === 'traegt_kosten');
    }
  });

  it('folgt der geltenden Art, auch als blosses string; ungelesen oder unbekannt ist Sonstiges', () => {
    expect(dokumentgruppe('mietvertrag')).toBe('mietvertrag');
    expect(dokumentgruppe(null)).toBe('sonstiges');
    expect(dokumentgruppe('gibt_es_nicht')).toBe('sonstiges');
  });
});

describe('Der Satz, wer es eingeordnet hat', () => {
  it('nennt die Software und dass niemand geprueft hat, oder den Vermieter', () => {
    const gruende = Object.keys(ARCHIVGRUENDE) as Archivgrund[];
    for (const g of gruende) {
      const satz = archivsatz(g);
      // ADR 0389, Punkt 9, und ADR 0391: der Vertrag eines anderen Vermieters und die Abrechnung,
      // die zu keinem Objekt gehoert, stehen auf seine Antwort hin dort, nie durch die Software.
      if (g === 'von_ihnen_archiviert' || g === 'von_ihnen_als_frueherer_vertrag' || g === 'vermieter_ist_jemand_anderes'
        || g === 'von_ihnen_keinem_objekt') {
        expect(satz).toMatch(/^Von Ihnen /);
      } else {
        expect(satz).toBe(`Von der Software eingeordnet, nicht von Ihnen geprüft: ${ARCHIVGRUENDE[g]}.`);
      }
      // Nicht "abgelegt": das heisst im Produkt "hochgeladen, noch nicht gelesen" (Punkt 9).
      expect(satz).not.toMatch(/abgelegt/i);
      expect(ARCHIVGRUENDE[g]).not.toMatch(/abgelegt/i);
    }
    expect(archivsatz('vor_beginn')).toBe('Von der Software eingeordnet, nicht von Ihnen geprüft: gilt vor Beginn des heutigen Mietverhältnisses.');
    expect(archivsatz('von_ihnen_archiviert')).toBe('Von Ihnen archiviert.');
  });

  it('steht am archivierten Schreiben und am frueheren Vertrag, mit dem Gelesenen', () => {
    expect(vonIhnenArchiviert({ id: 'vm-2019', objekt_id: 'haus' }, VM_2019)).toMatchObject({
      archiv: true, grund: 'von_ihnen_archiviert', eingeordnet_von: 'vermieter', archivsatz: 'Von Ihnen archiviert.',
      dokumentgruppe: 'mietschreiben', objekt_id: 'haus', empfaenger: ['Hanna Vorher'], datum: '2019-03-26',
    });
    const v = alsFruehererVertrag(frueherer('v-vorher', 'haus', '2001-05-01', [['Hanna', 'Vorher']]));
    expect(v).toMatchObject({
      beleg_id: 'v-vorher', grund: 'von_ihnen_als_frueherer_vertrag', eingeordnet_von: 'vermieter', dokumentgruppe: 'mietvertrag',
      objekt_id: 'haus', empfaenger: ['Hanna Vorher'], datum: '2001-05-01',
      anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', ort: 'Stuttgart' },
    });
    expect(v.grund).not.toBe('frueherer_vertrag');
  });
});
