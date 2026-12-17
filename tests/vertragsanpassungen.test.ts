// Mieterhoehungen unter dem Vertrag, dessen Miete sie aendern. ADR 0226,
// Issue #470.
//
// Der Fall ist der vom 2026-09-29, ohne Personenbezug nachgebaut (ADR 0018):
// ein Haus mit fuenf Wohnungen, sechs Vertraege, acht Schreiben. Die Daten,
// Betraege und Lesefehler sind die des Tages -- die Kaltmiete "zusaetzlich NK"
// im Feld Gesamtmiete, der verlesene Nachname im Vertrag, die vertauschte
// Postleitzahl, die Bestaetigung ohne Stichtag, die Vormieterin ohne Vertrag
// --, Namen und Anschrift sind erfunden.
//
// Geprueft wird ohne Datenbank: die Zuordnung und die Liste je Vertrag sind
// rein, und die Pruefung der bestaetigten Erhoehungen auch. Das Anlegen steht
// in tests/uebernahme.test.ts und laeuft in der CI.

import { describe, expect, it } from 'vitest';
import {
  anfangAusFeldern, bestaetigungsmaengel, ordneSchreibenDemVertragZu, planeAnpassungen,
  type Vertragsanpassung,
} from '@/lib/server/vertragsanpassungen';
import {
  aendertNichts, anwendungsmaengel, betraegeFuerStufe, betraegeMitAngaben, betragFehlt, schreibenAusLesung,
  stichtagsmangel, vertragszielAusLesung, vorbelegbar, zieleAusBestand,
  type GelesenesSchreiben, type Vertragsziel,
} from '@/lib/server/mietanpassung';
import { hinweisAufZweitesSchreiben } from '@/lib/beleg/schreiben';
import { grenzeDerSchreiben } from '@/lib/abrechnungsjahr';
import type { Befund } from '@/lib/beleg/pruefung';
import type { Objekt } from '@/lib/vertrag';

// --- Das Haus ----------------------------------------------------------------

const ANSCHRIFT = { objekt_strasse: 'Grünleswiesen', objekt_hausnummer: '21', objekt_plz: '70619', objekt_ort: 'Stuttgart' };

function vertrag(id: string, beginn: string, mieter: [string, string][], strasse = 'Grünleswiesen'): Vertragsziel {
  const ziel = vertragszielAusLesung(
    id,
    { form: 'mietvertrag', mietbeginn: beginn },
    { ...ANSCHRIFT, objekt_strasse: strasse, mieter: mieter.map(([vorname, nachname]) => ({ vorname, nachname })) },
  );
  if (!ziel) throw new Error(id);
  return ziel;
}

const UG = vertrag('ug', '2013-03-01', [['Bernd', 'Beispiel'], ['Anna', 'Beispiel']]);
// Der Vertrag von 1982, in Mark, beim Voreigentuemer geschlossen. Seine
// Anschrift nennt den Ort mit Stadtteil und keine Postleitzahl -- fuer die
// Zuordnung eines Schreibens gleich: sie zaehlt Strasse und Hausnummer.
const EG = vertrag('eg', '1982-10-01', [['Clara', 'Muster']], 'Grünleswiesen');
// Der Nachname ist im Vertrag verlesen: "Hohler" statt "Köhler".
const OG2 = vertrag('og2', '1997-01-14', [['Doris', 'Hohler'], ['Eva', 'Linde']]);
const OG1 = vertrag('og1', '2025-11-01', [['Frieda', 'Neu'], ['Paul', 'Neu']]);
const DG_ALT = vertrag('dg-alt', '2023-05-15', [['Frieda', 'Neu'], ['Paul', 'Neu']]);
const DG = vertrag('dg', '2025-12-01', [['Gustav', 'Oben']]);
const ZIELE = [UG, EG, OG2, OG1, DG_ALT, DG];

/** Die Betraege der Vertraege, wie der Vorschlag sie zeigt. Der von 1982 steht in Mark und hat keine. */
const ANFANG: Record<string, ReturnType<typeof anfangAusFeldern>> = {
  ug: anfangAusFeldern({ kaltmiete_cent: { wert: 30_000 }, vorauszahlung_betriebskosten_cent: { wert: 5_000 } }),
  eg: anfangAusFeldern({}),
  og2: anfangAusFeldern({}),
};

// --- Die Schreiben -----------------------------------------------------------

function schreiben(id: string, roh: Record<string, unknown>, geprueft = false): GelesenesSchreiben {
  const s = schreibenAusLesung(
    { id, objekt_id: null, vom_nutzer_geprueft: geprueft },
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
  mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
  kaltmiete_neu: '340,00', kaltmiete_neu_fundstelle: 'beträgt € 340,00 zusätzlich Nebenkosten.',
});
// Die Bestaetigung von 2025: kein Stichtag, und die Postleitzahl steht auf dem
// Blatt mit zwei vertauschten Ziffern.
const UG_2025 = schreiben('ug-2025', {
  anlass: null, nur_bestaetigung: true, objekt_plz: '70169',
  mieter: an(['Anna', 'Beispiel'], ['Bernd', 'Beispiel']), schreiben_datum: '2025-10-28', gilt_ab: null,
  kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00',
});
// Wie am 29.09. gelesen: die neue Kaltmiete unter der Gesamtmiete.
const EG_2009 = schreiben('eg-2009', {
  anlass: 'modernisierung', mieter: an(['Clara', 'Muster']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  gesamtmiete_neu: '620,00', gesamtmiete_neu_fundstelle: '€ 620,00 zusätzlich NK',
  erhoehung_betrag: '55,00',
});
const EG_2019 = schreiben('eg-2019', {
  mieter: an(['Clara', 'Muster']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
  kaltmiete_neu: '700,00', kaltmiete_neu_fundstelle: '€ 700,00 zusätzlich Nebenkosten',
});
const OG2_2009 = schreiben('og2-2009', {
  anlass: 'modernisierung', mieter: an(['Doris', 'Köhler']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  gesamtmiete_neu: '590,00', gesamtmiete_neu_fundstelle: '€ 590,00 zusätzlich NK', erhoehung_betrag: '50,00',
});
const OG2_2019 = schreiben('og2-2019', {
  mieter: an(['Doris', 'Köhler']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
  kaltmiete_neu: '670,00',
});
// Die Vormieterin im 1. OG. Ihr Vertrag ist nie angekommen.
const VM_2009 = schreiben('vm-2009', {
  anlass: 'modernisierung', mieter: an(['Hanna', 'Vorher']), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01',
  kaltmiete_neu: '640,00', erhoehung_betrag: '50.00',
});
const VM_2019 = schreiben('vm-2019', {
  mieter: an(['Hanna', 'Vorher']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
});
const SCHREIBEN = [UG_2019, UG_2025, EG_2009, EG_2019, OG2_2009, OG2_2019, VM_2009, VM_2019];

/** Der Tag der Einrichtung, fest, damit die Zustimmung nicht vom Kalender abhaengt. */
const HEUTE = '2026-09-30';

/**
 * ADR 0392, Punkt 7: eine Bestaetigung ohne Stichtag gilt nur dann ohne Frage
 * spaetestens ab ihrem Datum, wenn es vor dem Abrechnungsjahr liegt. Ohne
 * Haus ist die Grenze die des Kalenderjahres, am 30.09.2026 der 01.01.2025,
 * und die Bestaetigung vom 28.10.2025 fragt „Seit wann?“.
 *
 * Fuer die Faelle, die den Weg ohne Frage pruefen, ein Stand, den der Server
 * wirklich erzeugt (Durchsicht vom 2026-10-16, Punkt 9): derselbe Vertrag ein
 * halbes Jahr spaeter, am 15.04.2027, das Haus nach Kalenderjahr, 2025
 * abgerechnet. Die Grenze ist dann der 01.01.2026 (`grenzeDerSchreiben`).
 */
const SPAETER = '2027-04-15';
const NACH_DER_ABRECHNUNG_2025 = {
  tag: SPAETER,
  grenze: grenzeDerSchreiben(SPAETER, null, [{ von: '2025-01-01', bis: '2025-12-31' }]),
};

function liste(
  ziel: Vertragsziel, schreiben = SCHREIBEN, zweites: Map<string, Befund[]> = new Map(),
  stand: { tag: string; grenze: string } | null = null,
): Vertragsanpassung[] {
  return ordneSchreibenDemVertragZu(
    { art: 'vertrag', ziel }, schreiben, ZIELE, new Map(), ANFANG[ziel.id] ?? null, zweites, stand?.tag ?? HEUTE, stand?.grenze,
  );
}
const vorbelegt = (l: Vertragsanpassung[]) => l.filter((e) => e.vorbelegt).map((e) => e.beleg_id);

describe('Die Schreiben vom 2026-09-29 landen bei ihren Vertraegen', () => {
  it('UG: die Erhoehung von 2019 und die Bestaetigung von 2025', () => {
    // ADR 0392, Punkt 7: im noch nicht abgerechneten Zeitraum fragt die
    // Bestaetigung „Seit wann?“ und ist nicht vorbelegt; davor schon.
    expect(vorbelegt(liste(UG))).toEqual(['ug-2019']);
    expect(liste(UG).find((e) => e.beleg_id === 'ug-2025')).toMatchObject({ gilt_ab: null, frage: 'seit_wann' });
    const l = liste(UG, SCHREIBEN, new Map(), NACH_DER_ABRECHNUNG_2025);
    expect(vorbelegt(l)).toEqual(['ug-2019', 'ug-2025']);
    const e2019 = l.find((e) => e.beleg_id === 'ug-2019')!;
    // Vor heute, mit dem Vertrag bestaetigt: keine Frage nach der Zustimmung.
    expect(e2019).toMatchObject({ gilt_ab: '2019-07-01', neu: { kaltmiete_cent: 34_000 }, zustimmung: 'nicht_noetig' });
    expect(e2019.zeichen).toEqual({ anschrift: true, empfaenger: true, empfaenger_genau: true, datum: true });
  });

  it('EG: 620 mit dem Erhoehungsbetrag 55, dann 700 -- obwohl die 620 unter der Gesamtmiete gelesen waren', () => {
    const l = liste(EG);
    expect(vorbelegt(l)).toEqual(['eg-2009', 'eg-2019']);
    expect(l[0]).toMatchObject({ gilt_ab: '2010-01-01', neu: { kaltmiete_cent: 62_000 }, erhoehung_cent: 5_500 });
    expect(l.find((e) => e.beleg_id === 'eg-2019')?.neu.kaltmiete_cent).toBe(70_000);
  });

  it('2. OG: 590 mit 50, dann 670 -- trotz des verlesenen Nachnamens im Vertrag', () => {
    const l = liste(OG2);
    expect(vorbelegt(l)).toEqual(['og2-2009', 'og2-2019']);
    expect(l[0]).toMatchObject({ neu: { kaltmiete_cent: 59_000 }, erhoehung_cent: 5_000 });
  });

  /* Ihr Vertrag ist nie angekommen, und ihr Name steht in keinem anderen.
     Anschrift und Datum passen auf die Vertraege im UG, EG und 2. OG, die vor
     ihren Schreiben begannen -- das ist kein Treffer (Entscheidung von Lasse
     vom 2026-09-29). */
  it('die Schreiben der Vormieterin erscheinen unter keinem Vertrag', () => {
    for (const z of ZIELE) {
      const ids = liste(z).map((e) => e.beleg_id);
      expect(ids).not.toContain('vm-2009');
      expect(ids).not.toContain('vm-2019');
    }
  });

  it('die neuen Vertraege im 1. OG und im DG bekommen keine Erhoehung', () => {
    for (const z of [OG1, DG, DG_ALT]) expect(vorbelegt(liste(z))).toEqual([]);
  });

  /* Ein Schreiben, das bei einem anderen Vertrag vorbelegt ist, gehoert
     dorthin: unter dem UG-Vertrag, der ebenfalls vor 2019 begann, stuende die
     Erhoehung aus dem EG nur im Weg. */
  it('nennt ein Schreiben nicht, das woanders vorbelegt ist', () => {
    const ids = liste(UG).map((e) => e.beleg_id);
    expect(ids).not.toContain('eg-2019');
    expect(ids).not.toContain('og2-2019');
  });

  /* Durchsicht vom 2026-09-30, Befund 1: waere der Name der Vormieterin dem
     der Mieterin im EG nur aehnlich -- beide Namensteile um einen Lesefehler
     --, stuende ihr Schreiben dort als vorbelegt, mit dem Satz "alle drei
     passen", und die Miete des EG stiege mit einem Klick. Jetzt ist es dort
     nur moeglich, mit dem Satz, der sagt, warum. */
  it('belegt ein Schreiben an einen nur aehnlichen Namen nicht vor', () => {
    const aehnlich = schreiben('vm-aehnlich', {
      mieter: an(['Klara', 'Mustert']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00',
    });
    const x = liste(EG, [aehnlich])[0];
    expect(x).toMatchObject({ beleg_id: 'vm-aehnlich', vorbelegt: false });
    expect(x.zeichen).toEqual({ anschrift: true, empfaenger: true, empfaenger_genau: false, datum: true });
    expect(x.satz).toBe('Anschrift und Datum passen; der Name des Empfängers stimmt nur teilweise mit einem Mieter dieses Vertrags überein.');
  });

  it('belegt ein Schreiben ohne Vornamen nicht vor', () => {
    const ohneVorname = schreiben('ohne-vorname', {
      mieter: [{ vorname: 'Frau', nachname: 'Muster', fundstelle: null }], schreiben_datum: '2019-03-26',
      gilt_ab: '2019-07-01', kaltmiete_neu: '700,00',
    });
    expect(liste(EG, [ohneVorname])[0]).toMatchObject({ beleg_id: 'ohne-vorname', vorbelegt: false });
  });

  /* Befund 2: das Schreiben an den Ehemann, wenn der Vertrag nur die Ehefrau
     nennt, steht unter ihrem Vertrag als moeglich -- nicht vorbelegt. */
  it('nennt ein Schreiben an denselben Familiennamen mit anderem Vornamen als moeglich', () => {
    const ehemann = schreiben('ehemann', {
      mieter: an(['Otto', 'Muster']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00',
    });
    expect(liste(EG, [ehemann])[0]).toMatchObject({
      beleg_id: 'ehemann', vorbelegt: false, zeichen: { empfaenger: true, empfaenger_genau: false },
    });
  });
});

/* Zweite Durchsicht vom 2026-09-30, entschieden von Lasse: derselbe Mensch
   mit zwei Vertraegen im Haus, beide mit passendem Vornamen oder
   Anfangsbuchstaben, sind zwei genaue Treffer -- vorbelegt bei keinem; und
   derselbe Familienname zaehlt ohne die Anschrift nicht. Namen erfunden. */
describe('Derselbe Mensch zweimal, derselbe Familienname anderswo', () => {
  const WOHNUNG = vertrag('wohnung', '2012-01-01', [['Karl', 'Beispiel']]);
  const GARAGE = vertrag('garage', '2015-01-01', [['K.', 'Beispiel']]);
  const LINDENWEG = vertrag('lindenweg', '2012-05-01', [['Egon', 'Beispiel']], 'Lindenweg');
  const ziele = [WOHNUNG, GARAGE, LINDENWEG];
  const zu = (ziel: Vertragsziel, s: GelesenesSchreiben) => ordneSchreibenDemVertragZu(
    { art: 'vertrag', ziel }, [s], ziele, new Map(), null, new Map(), HEUTE,
  );

  it('steht unter Wohnung und Garage als moeglich, vorbelegt bei keinem', () => {
    const karl = schreiben('karl', { mieter: an(['Karl', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '950,00' });
    expect(zu(WOHNUNG, karl)).toMatchObject([{ beleg_id: 'karl', vorbelegt: false, zeichen: { empfaenger_genau: true } }]);
    expect(zu(GARAGE, karl)).toMatchObject([{ beleg_id: 'karl', vorbelegt: false, zeichen: { empfaenger_genau: true } }]);
  });

  it('steht nicht unter dem Vertrag eines Mieters gleichen Familiennamens in einem anderen Objekt', () => {
    const erna = schreiben('erna', { mieter: an(['Erna', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '950,00' });
    expect(zu(LINDENWEG, erna)).toEqual([]);
    expect(zu(WOHNUNG, erna).map((e) => e.beleg_id)).toEqual(['erna']);
  });
});

describe('Die Zustimmung einer Erhoehung, die mit dem Vertrag kommt', () => {
  /* Festgelegt von Lasse: die Bestaetigung beim Einrichten sagt, dass die
     Miete so gilt; wie die Stufe von Hand in der Mietermaske fragt sie nicht.
     Erst eine Erhoehung ab heute fragt wie bisher (ADR 0119). */
  it('fragt nicht bei einer Erhoehung, die vor heute gilt', () => {
    for (const e of [...liste(UG), ...liste(EG), ...liste(OG2)]) expect(e.zustimmung).toBe('nicht_noetig');
  });

  // Seit ADR 0407 fragt auch sie nicht mehr.
  it('fragt auch bei einer Erhoehung nicht, die ab heute oder spaeter gilt', () => {
    const kuenftig = schreiben('ug-2027', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2026-09-15', gilt_ab: '2027-01-01', kaltmiete_neu: '360,00',
    });
    expect(liste(UG, [kuenftig])[0]).toMatchObject({ gilt_ab: '2027-01-01', zustimmung: 'nicht_noetig', vorbelegt: true });
  });
});

describe('Die Bestaetigung von 2025', () => {
  // Vor dem Abrechnungsjahr: ohne Frage, spaetestens ab ihrem Datum (ADR 0392).
  const e = liste(UG, SCHREIBEN, new Map(), NACH_DER_ABRECHNUNG_2025).find((x) => x.beleg_id === 'ug-2025')!;

  it('gilt spaetestens ab ihrem Datum, ohne Frage', () => {
    expect(NACH_DER_ABRECHNUNG_2025.grenze).toBe('2026-01-01');
    expect(e).toMatchObject({ spaetestens: true, frage: null, vorbelegt: true });
  });

  it('fragt „Seit wann?“, wenn ihr Datum im noch nicht abgerechneten Zeitraum liegt (ADR 0392)', () => {
    const offen = liste(UG).find((x) => x.beleg_id === 'ug-2025')!;
    expect(offen).toMatchObject({ gilt_ab: null, frage: 'seit_wann', spaetestens: false, vorbelegt: false });
    expect(offen.frage_satz).toBe('Seit wann gelten die Beträge aus dem Schreiben vom 28.10.2025?');
    expect(offen.stichtag_aus_schreiben).toBe(false);
  });

  it('steht zum Datum des Schreibens, mit dem Satz dazu', () => {
    expect(e.gilt_ab).toBe('2025-10-28');
    expect(e.stichtag_aus_schreiben).toBe(true);
    expect(e.stichtag_satz).toBe('Seit wann genau, sagt das Schreiben nicht.');
    expect(e.nur_bestaetigung).toBe(true);
  });

  it('aendert die Betriebskosten auf 95 und laesst die Kaltmiete, die seit 2019 gilt', () => {
    expect(e.neu).toMatchObject({ kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 9_500 });
    expect(e.unveraendert).toEqual({
      kaltmiete_cent: true, vorauszahlung_betriebskosten_cent: false, vorauszahlung_heizkosten_cent: false,
    });
  });

  it('fragt nicht nach einer Zustimmung', () => {
    expect(e.zustimmung).toBe('nicht_noetig');
    expect(e.anlass).toBe('sonstiges');
  });

  /* Die Postleitzahl mit dem Zahlendreher aendert nichts: die Anschrift ist
     Strasse und Hausnummer. */
  it('passt trotz der vertauschten Postleitzahl', () => {
    expect(e.zeichen.anschrift).toBe(true);
  });

  it('wird nicht vorbelegt, wenn sie bestaetigt, was schon gilt', () => {
    const gleich = schreiben('ug-2025-gleich', {
      anlass: null, nur_bestaetigung: true, mieter: an(['Anna', 'Beispiel']),
      schreiben_datum: '2025-10-28', gilt_ab: null, kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '50,00',
    });
    const x = liste(UG, [UG_2019, gleich], new Map(), NACH_DER_ABRECHNUNG_2025).find((y) => y.beleg_id === 'ug-2025-gleich')!;
    expect(x.vorbelegt).toBe(false);
    expect(x.satz).toContain('bestätigt, was schon gilt');
  });

  it('haelt sich ohne die Erhoehung davor an den Vertrag', () => {
    const x = liste(UG, [UG_2025], new Map(), NACH_DER_ABRECHNUNG_2025).find((y) => y.beleg_id === 'ug-2025')!;
    expect(x.unveraendert?.kaltmiete_cent).toBe(false);
  });
});

describe('Was nicht vorbelegt wird', () => {
  /* Am 2026-09-29 stand die Bestaetigung von 2025 und die Erhoehung von 2019
     in einer Datei, gelesen als Mischung: der Stichtag von 2019 mit den
     Betriebskosten von 2025. Kein Betrag auf ein frueheres Datum, als ein
     Blatt belegt -- vorbelegt wird dann nichts. */
  it('ein Schreiben aus einer Datei mit einem zweiten Schreiben', () => {
    const gemischt = schreiben('ug-gemischt', {
      mieter: an(['Anna', 'Beispiel'], ['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
      kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00',
    });
    const zweites = new Map([['ug-gemischt', [hinweisAufZweitesSchreiben({ seite: 1, datum: '28.10.2025' }, 'mietanpassung')]]]);
    const x = liste(UG, [gemischt], zweites)[0];
    expect(x.vorbelegt).toBe(false);
    expect(x.befunde.map((b) => b.art)).toContain('anpassung_zweites_schreiben');
  });

  it('ein Schreiben ohne Stichtag', () => {
    const ohne = schreiben('ohne', { mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: null, kaltmiete_neu: '340,00' });
    const x = liste(UG, [ohne])[0];
    expect(x.gilt_ab).toBeNull();
    expect(x.vorbelegt).toBe(false);
  });

  it('ein Schreiben in Mark', () => {
    const mark = schreiben('mark', {
      mieter: an(['Clara', 'Muster']), schreiben_datum: '1995-04-01', gilt_ab: '1995-07-01',
      kaltmiete_neu: '800,00', kaltmiete_neu_fundstelle: 'künftig 800,- DM',
    });
    const x = liste(EG, [mark])[0];
    expect(x.neu.kaltmiete_cent).toBeNull();
    expect(x.vorbelegt).toBe(false);
    expect(x.betrag_fehlt).toBe(true);
    expect(x.befunde.map((b) => b.art)).toContain('anpassung_waehrung_dm');
  });

  /* Zweite Durchsicht vom 2026-09-30, Befund C: eine Erhoehung, von der nur
     die Gesamtmiete gelesen ist -- der Fehlerfall aus #470 --, nennt keinen
     Betrag, den eine Stufe nehmen koennte. Das heisst `betrag_fehlt`: die
     Oberflaeche fragt den Betrag ab. */
  it('ein Schreiben ohne Betrag in Euro, und es sagt, dass der Betrag fehlt', () => {
    const ohneBetrag = schreiben('nur-gesamt', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
      gesamtmiete_alt: '590,00', gesamtmiete_neu: '640,00', erhoehung_betrag: '50,00',
    });
    const x = liste(UG, [ohneBetrag])[0];
    expect(x).toMatchObject({ vorbelegt: false, betrag_fehlt: true, neu: { kaltmiete_cent: null } });
    expect(liste(UG, [UG_2019])[0].betrag_fehlt).toBe(false);
  });

  /* Seit der Durchsicht vom 2026-09-30 auch dann, wenn daneben ein Betrag
     ausdruecklich in Euro dasteht: ein Schreiben in Mark wird nie vorbelegt. */
  it('ein Schreiben in Mark, auch mit einem Betrag in Euro daneben', () => {
    const gemischt = schreiben('mark-euro', {
      mieter: an(['Clara', 'Muster']), schreiben_datum: '2001-09-01', gilt_ab: '2002-01-01',
      kaltmiete_neu: '800,- DM', vorauszahlung_betriebskosten_neu: '60,00 EUR',
    });
    expect(gemischt.geprueft).toMatchObject({ inMark: true, kaltmieteNeuCent: null, vorauszahlungBetriebskostenNeuCent: 6_000 });
    expect(liste(EG, [gemischt])[0].vorbelegt).toBe(false);
    expect(vorbelegbar(gemischt.geprueft, false)).toBe(false);
    expect(vorbelegbar(EG_2019.geprueft, false)).toBe(true);
    expect(vorbelegbar(EG_2019.geprueft, true)).toBe(false);
  });
});

describe('Schon uebernommene Schreiben', () => {
  it('stehen am eigenen Mietverhaeltnis als angewendet und fehlen anderswo', () => {
    const objekte: Objekt[] = [{
      id: 'haus', strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', ort: 'Stuttgart',
      einheiten: [{
        id: 'e-ug', objekt_id: 'haus', bezeichnung: 'UG',
        mietverhaeltnisse: [{
          id: 'mv-ug', einheit_id: 'e-ug', beleg_id: 'ug', beginn: '2013-03-01', ende: null,
          hauptmieter: { vorname: 'Bernd', nachname: 'Beispiel' },
          kaltmieten: [{ id: 'k1', mietverhaeltnis_id: 'mv-ug', gueltig_ab: '2013-03-01', gueltig_bis: '2019-06-30', betrag_cent: 30_000, erfasst_am: '' },
            { id: 'k2', mietverhaeltnis_id: 'mv-ug', gueltig_ab: '2019-07-01', gueltig_bis: null, betrag_cent: 34_000, erfasst_am: '' }],
          vorauszahlungen: [{ id: 'v1', mietverhaeltnis_id: 'mv-ug', gueltig_ab: '2013-03-01', gueltig_bis: null, betriebskosten_cent: 5_000, heizkosten_cent: 0 }],
          personenzahlen: [],
        }],
      }],
    }] as unknown as Objekt[];
    const [mv] = zieleAusBestand(objekte);
    const angewendet = new Map([['ug-2019', 'mv-ug']]);
    const l = ordneSchreibenDemVertragZu(
      { art: 'mietverhaeltnis', ziel: mv }, SCHREIBEN, [mv, ...ZIELE.filter((z) => z.id !== 'ug')], angewendet, null, new Map(),
      NACH_DER_ABRECHNUNG_2025.tag, NACH_DER_ABRECHNUNG_2025.grenze,
    );
    expect(l.find((e) => e.beleg_id === 'ug-2019')).toMatchObject({ angewendet: true, vorbelegt: false });
    // Die Bestaetigung haelt sich jetzt an den Bestand: seit 2019 gelten 340.
    expect(l.find((e) => e.beleg_id === 'ug-2025')?.unveraendert?.kaltmiete_cent).toBe(true);

    const anderswo = ordneSchreibenDemVertragZu({ art: 'vertrag', ziel: EG }, SCHREIBEN, ZIELE, angewendet, null, new Map(), HEUTE);
    expect(anderswo.map((e) => e.beleg_id)).not.toContain('ug-2019');
  });

  it('fehlen, wenn sie ohne Stufe bestaetigt sind', () => {
    const abgehakt = schreiben('abgehakt', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '340,00',
    }, true);
    expect(liste(UG, [abgehakt])).toEqual([]);
  });
});

describe('Die Lesung eines Schreibens', () => {
  it('rechnet die Gegenrechnung aus der Rohfassung neu, damit die neuen Regeln auch fuer alte Lesungen gelten', () => {
    // Die abgelegte Fassung von damals hatte keine Kaltmiete.
    const s = schreibenAusLesung(
      { id: 'x', objekt_id: null },
      { form: 'mietanpassung', kaltmieteNeuCent: null, gesamtmieteNeuCent: 62_000 },
      { dokumentart: 'mietanpassung', mieter: [], gesamtmiete_neu: '620,00', gesamtmiete_neu_fundstelle: '€ 620,00 zusätzlich NK' },
    );
    expect(s?.geprueft.kaltmieteNeuCent).toBe(62_000);
  });

  it('nimmt die abgelegte Fassung, wo keine Rohfassung da ist', () => {
    const s = schreibenAusLesung({ id: 'x', objekt_id: null }, { form: 'mietanpassung', giltAb: '2019-07-01', schreibenDatum: '2019-03-26', befunde: [] }, {});
    expect(s?.stichtag).toBe('2019-07-01');
    expect(s?.zeichen.datum).toBe('2019-03-26');
  });

  it('ist keine Mietanpassung, wenn die Lesung eine andere ist', () => {
    expect(schreibenAusLesung({ id: 'x', objekt_id: null }, { form: 'mietvertrag' }, {})).toBeNull();
    expect(vertragszielAusLesung('x', { form: 'mietanpassung' }, {})).toBeNull();
  });

  it('nimmt beim Vertrag kein gelesenes Ende', () => {
    const z = vertragszielAusLesung('x', { form: 'mietvertrag', mietbeginn: '2013-03-01', mietende: '2015-02-28' }, ANSCHRIFT);
    expect(z?.ende).toBeNull();
  });
});

describe('Was mit dem Vertrag bestaetigt wird', () => {
  const gut = { beleg_id: 'ug-2019', gilt_ab: '2019-07-01', kaltmiete_neu_cent: 34_000, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null };

  it('hat keine Maengel, wenn alles stimmt, und keine ohne Liste', () => {
    expect(bestaetigungsmaengel([gut], '2013-03-01', null)).toEqual([]);
    expect(bestaetigungsmaengel(undefined, '2013-03-01', null)).toEqual([]);
    expect(bestaetigungsmaengel([], '2013-03-01', null)).toEqual([]);
  });

  it('verlangt eine Liste', () => {
    expect(bestaetigungsmaengel({ beleg_id: 'x' }, '2013-03-01', null)).toEqual(['mietanpassungen ist keine Liste.']);
  });

  it('verlangt ein Schreiben, ein Datum und einen Betrag', () => {
    const m = bestaetigungsmaengel([{ gilt_ab: '2019-02-30', kaltmiete_neu_cent: null }], '2013-03-01', null);
    expect(m.join(' ')).toContain('nennt kein Schreiben');
    expect(m.join(' ')).toContain('der Tag, ab dem sie gilt, fehlt');
    expect(m.join(' ')).toContain('nennt keinen Betrag');
  });

  it('weist einen Betrag ab, der kein ganzer Cent ist', () => {
    expect(bestaetigungsmaengel([{ ...gut, kaltmiete_neu_cent: 340.5 }], '2013-03-01', null)[0]).toContain('kein Betrag in Euro');
    expect(bestaetigungsmaengel([{ ...gut, kaltmiete_neu_cent: -1 }], '2013-03-01', null)[0]).toContain('kein Betrag in Euro');
  });

  /* Eine Stufe am Beginn ersetzte die Miete des Vertrags selbst, eine nach
     dem Ende gaelte fuer niemanden. */
  it('verlangt den Stichtag nach dem Beginn und nicht nach dem Ende', () => {
    expect(bestaetigungsmaengel([{ ...gut, gilt_ab: '2013-03-01' }], '2013-03-01', null)[0]).toContain('beginnt am 01.03.2013');
    expect(bestaetigungsmaengel([gut], '2013-03-01', '2019-06-30')[0]).toContain('endet am 30.06.2019');
  });

  it('nimmt dasselbe Schreiben und denselben Stichtag nur einmal', () => {
    const m = bestaetigungsmaengel([gut, gut], '2013-03-01', null).join(' ');
    expect(m).toContain('dasselbe Schreiben steht zweimal da');
    expect(m).toContain('ab demselben Tag');
  });
});

describe('Was aus einer Bestaetigung in die Stufen geht', () => {
  const bisher = { kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 5_000, vorauszahlung_heizkosten_cent: 0 };
  const neu = { kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null };

  it('nur, was von dem abweicht, was am Stichtag gilt', () => {
    expect(betraegeFuerStufe(neu, true, bisher)).toEqual({
      kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null,
    });
  });

  it('bei einer Erhoehung alles, was das Schreiben nennt', () => {
    expect(betraegeFuerStufe(neu, false, bisher)).toEqual(neu);
  });
});

describe('Die bestaetigten Erhoehungen vor dem Anlegen', () => {
  const bestaetigt = (beleg_id: string, gilt_ab: string, kalt: number | null) => ({
    beleg_id, gilt_ab, kaltmiete_neu_cent: kalt, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
  });

  it('plant jede, die unter dem Vertrag steht, mit der Zustimmung zum bestaetigten "gilt ab"', () => {
    const p = planeAnpassungen(
      [bestaetigt('ug-2019', '2019-07-01', 34_000)], liste(UG), SCHREIBEN, new Map(), HEUTE,
    );
    expect(p).toMatchObject({ ok: true, plan: [{ beleg_id: 'ug-2019', anlass: 'mieterhoehung', zustimmung: 'nicht_noetig' }] });
    // Legt der Vermieter das Datum auf heute oder spaeter, fragt sie wie bisher.
    const spaeter = planeAnpassungen(
      [bestaetigt('ug-2019', '2026-10-01', 34_000)], liste(UG), SCHREIBEN, new Map(), HEUTE,
    );
    // Seit ADR 0407 auch spaeter ohne Frage.
    expect(spaeter).toMatchObject({ ok: true, plan: [{ zustimmung: 'nicht_noetig' }] });
  });

  /* Durchsicht vom 2026-09-30, Befund 6: ein Schreiben, das schon woanders zu
     einer Stufe geworden ist, steht nicht mehr unter dem Vertrag. Bis dahin
     kam deshalb 422 "steht nicht unter den Erhoehungen" -- ein falscher Grund.
     Jetzt zuerst die Antwort, die stimmt. */
  it('antwortet mit bereits_bestaetigt, wenn ein Schreiben schon angewendet ist, auch anderswo', () => {
    const angewendet = new Map([['ug-2019', 'mv-anderswo']]);
    const zumVertrag = ordneSchreibenDemVertragZu(
      { art: 'vertrag', ziel: UG }, SCHREIBEN, ZIELE, angewendet, ANFANG.ug, new Map(), HEUTE,
    );
    expect(zumVertrag.map((e) => e.beleg_id)).not.toContain('ug-2019');
    const p = planeAnpassungen([bestaetigt('ug-2019', '2019-07-01', 34_000)], zumVertrag, SCHREIBEN, angewendet, HEUTE);
    expect(p).toMatchObject({
      ok: false, code: 'bereits_bestaetigt', feld: 'mietanpassungen',
      meldung: 'Aus einem der Schreiben ist schon eine Mietanpassung entstanden.',
    });
  });

  /* Zweite Durchsicht vom 2026-09-30, Befund E: geprueft ohne Stufe heisst
     entweder "ohne Stufe erledigt" oder "nach einer gescheiterten Uebernahme
     so stehen geblieben" -- in der Datenbank sieht beides gleich aus. Die
     Absage nennt beide, statt zu behaupten, es sei erledigt. */
  it('antwortet mit bereits_bestaetigt, wenn ein Schreiben ohne Stufe geprueft ist, und nennt beide Lesarten', () => {
    const erledigt = schreiben('ug-2019', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '340,00',
    }, true);
    const p = planeAnpassungen([bestaetigt('ug-2019', '2019-07-01', 34_000)], liste(UG), [erledigt], new Map(), HEUTE);
    expect(p).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(!p.ok && p.meldung).toBe('Eines der Schreiben ist schon als geprüft vermerkt, ohne dass eine Mietanpassung '
      + 'daraus entstanden ist: ohne Mietanpassung erledigt, oder nach einem Fehler, der sich nicht ganz zurücknehmen ließ, '
      + 'so stehen geblieben.');
  });

  /* Zweite Durchsicht, Befund B: ein Schreiben ohne Stichtag steht unter dem
     Vertrag ohne "gilt ab" und nicht vorbelegt; bestaetigt der Vermieter es
     mit einem Datum, nimmt die Uebernahme es an. Ohne Datum weist sie es ab
     (`bestaetigungsmaengel`). */
  it('nimmt ein Schreiben ohne Stichtag an, wenn der Vermieter das "gilt ab" angibt', () => {
    const ohne = schreiben('ohne-stichtag', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: null, kaltmiete_neu: '340,00',
    });
    const zumVertrag = liste(UG, [ohne]);
    expect(zumVertrag).toMatchObject([{ beleg_id: 'ohne-stichtag', gilt_ab: null, vorbelegt: false }]);
    const p = planeAnpassungen([bestaetigt('ohne-stichtag', '2019-07-01', 34_000)], zumVertrag, [ohne], new Map(), HEUTE);
    expect(p).toMatchObject({ ok: true, plan: [{ beleg_id: 'ohne-stichtag', gilt_ab: '2019-07-01', zustimmung: 'nicht_noetig' }] });
    expect(bestaetigungsmaengel([{ ...bestaetigt('ohne-stichtag', '2019-07-01', 34_000), gilt_ab: null }], '2013-03-01', null)[0])
      .toContain('der Tag, ab dem sie gilt, fehlt');
  });

  it('antwortet mit rumpf_ungueltig, wenn ein Schreiben nicht unter diesem Vertrag steht', () => {
    const p = planeAnpassungen([bestaetigt('eg-2019', '2019-07-01', 70_000)], liste(UG), SCHREIBEN, new Map(), HEUTE);
    expect(p).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'mietanpassungen' });
  });
});

describe('Die Belegseite: Datum, Betraege und erledigt ohne Stufe', () => {
  /* Durchsicht vom 2026-09-30, Befund 3: die Belegseite nahm nur das
     Mietverhaeltnis. Eine Bestaetigung blieb auf dem Datum des Schreibens,
     ein Schreiben in Mark liess sich nicht eintragen, und eine Bestaetigung
     ohne Abweichung liess sich weder anwenden noch erledigen. */
  it('nimmt "gilt ab", Betraege und ohne_stufe, alles wahlweise', () => {
    expect(anwendungsmaengel(null)).toEqual([]);
    expect(anwendungsmaengel({ mietverhaeltnis_id: 'mv' })).toEqual([]);
    expect(anwendungsmaengel({ gilt_ab: '2025-01-01', kaltmiete_neu_cent: 34_000, vorauszahlung_betriebskosten_neu_cent: null })).toEqual([]);
    expect(anwendungsmaengel({ ohne_stufe: true })).toEqual([]);
  });

  it('weist ein falsches Datum, einen halben Cent und Stufenloses mit Betraegen ab', () => {
    expect(anwendungsmaengel({ gilt_ab: '2025-02-30' })).toEqual(['Der Tag, ab dem die neue Miete gilt, ist kein Datum.']);
    expect(anwendungsmaengel({ kaltmiete_neu_cent: 340.5 })[0]).toContain('kein Betrag in Euro');
    expect(anwendungsmaengel({ vorauszahlung_heizkosten_neu_cent: -1 })[0]).toContain('kein Betrag in Euro');
    expect(anwendungsmaengel({ ohne_stufe: 'ja' })).toEqual(['ohne_stufe ist weder ja noch nein.']);
    expect(anwendungsmaengel({ ohne_stufe: true, gilt_ab: '2025-01-01' })).toEqual(['Ohne Stufe werden weder „gilt ab“ noch Beträge genommen.']);
    expect(anwendungsmaengel('x')).toEqual(['Die Angaben sind kein Objekt.']);
  });

  /* ADR 0394, Punkt 3: „Ab Briefdatum“ auch auf der Belegseite. Ob die
     Antwort zur Frage passt, prueft `wendeAnpassungAn` am Vorschlag
     (Datenbanktest in tests/uebernahme.test.ts); hier nur die Form. */
  it('nimmt „Ab Briefdatum“ als ja oder nein, und nie zusammen mit ohne Stufe', () => {
    expect(anwendungsmaengel({ gilt_ab: '2025-10-28', gilt_ab_briefdatum: true })).toEqual([]);
    expect(anwendungsmaengel({ gilt_ab_briefdatum: false })).toEqual([]);
    expect(anwendungsmaengel({ gilt_ab_briefdatum: 'ja' })).toEqual(['gilt_ab_briefdatum ist weder ja noch nein.']);
    expect(anwendungsmaengel({ ohne_stufe: true, gilt_ab_briefdatum: true }))
      .toEqual(['Ohne Stufe werden weder „gilt ab“ noch Beträge genommen.']);
  });

  /* Zweite Durchsicht vom 2026-09-30, Befund C: `aendert_nichts` heisst nur
     noch, dass eine Bestaetigung bestaetigt, was schon gilt. Ein Schreiben
     ohne Betrag in Euro -- auch eines in Mark -- aendert etwas, es ist nur
     nicht zu lesen, wie viel: das sagt `betrag_fehlt`, und die Oberflaeche
     fragt den Betrag ab, statt "ohne Stufe erledigen" anzubieten. */
  it('sagt nur bei einer Bestaetigung mit gelesenen, gleichen Betraegen, dass sie nichts aendert', () => {
    const bestand = { kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: 0 };
    const gleich = schreiben('gleich', {
      anlass: null, nur_bestaetigung: true, mieter: an(['Anna', 'Beispiel']), schreiben_datum: '2025-10-28', gilt_ab: null,
      kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00',
    });
    expect(aendertNichts(gleich.geprueft, bestand)).toBe(true);
    expect(aendertNichts(gleich.geprueft, { ...bestand, vorauszahlung_betriebskosten_cent: 5_000 })).toBe(false);
    expect(aendertNichts(gleich.geprueft, null)).toBe(false);
    expect(aendertNichts(UG_2025.geprueft, { ...bestand, vorauszahlung_betriebskosten_cent: 5_000 })).toBe(false);

    const ohneBetrag = schreiben('ohne-betrag', {
      anlass: null, nur_bestaetigung: true, mieter: an(['Anna', 'Beispiel']), schreiben_datum: '2025-10-28', gilt_ab: null,
    });
    const nurGesamt = schreiben('nur-gesamt', {
      mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', gesamtmiete_neu: '640,00',
    });
    const mark = schreiben('mark', { mieter: an(['Bernd', 'Beispiel']), schreiben_datum: '1995-04-01', gilt_ab: '1995-07-01', kaltmiete_neu: '800,- DM' });
    for (const s of [ohneBetrag, nurGesamt, mark]) {
      expect(aendertNichts(s.geprueft, bestand)).toBe(false);
      expect(betragFehlt(s.geprueft)).toBe(true);
    }
    expect(betragFehlt(UG_2019.geprueft)).toBe(false);
  });

  it('ersetzt nur die Betraege, die der Vermieter nennt', () => {
    const gelesen = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null };
    expect(betraegeMitAngaben(gelesen, { kaltmiete_neu_cent: 34_000 })).toEqual({ ...gelesen, kaltmiete_cent: 34_000 });
    expect(betraegeMitAngaben(gelesen, { vorauszahlung_betriebskosten_neu_cent: null })).toEqual({ ...gelesen, vorauszahlung_betriebskosten_cent: null });
    expect(betraegeMitAngaben(gelesen, {})).toEqual(gelesen);
  });

  /* Befund 4: auch auf der Belegseite gilt der Stichtag nach dem Beginn und
     nicht nach dem Ende. Eine Stufe am Beginn ersetzte die Anfangsmiete, eine
     davor gaelte fuer eine Zeit ohne dieses Mietverhaeltnis -- etwa ein
     Schreiben zum frueheren Vertrag desselben Mieters. */
  it('haelt den Stichtag gegen Beginn und Ende des Mietverhaeltnisses', () => {
    const mv = { beginn: '2015-03-01', ende: null };
    expect(stichtagsmangel('2019-07-01', mv)).toBeNull();
    expect(stichtagsmangel('2015-03-01', mv)).toBe('Das Schreiben gilt ab dem 01.03.2015, das Mietverhältnis beginnt am 01.03.2015. '
      + 'Eine Anpassung gilt nach dem Beginn; bis dahin gilt die Miete des Vertrags.');
    expect(stichtagsmangel('2010-01-01', mv)).toContain('beginnt am 01.03.2015');
    expect(stichtagsmangel('2019-07-01', { beginn: '2015-03-01', ende: '2018-12-31' }))
      .toBe('Das Schreiben gilt ab dem 01.07.2019, das Mietverhältnis endet am 31.12.2018.');
  });
});
