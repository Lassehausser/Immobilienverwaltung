// Der Feldabgleich, ADR 0173: bei jeder Uebernahme wird festgehalten, was
// gelesen wurde und was der Vermieter daraus gemacht hat.
//
// Geprueft werden hier die drei Zuordnungen in lib/server/feldabgleich.ts,
// ohne Datenbank: welches Feld des Vorschlags in welchem Feld des Rumpfes
// ankommt, und ob die Einheiten dabei stimmen. Der Kern -- gleich oder
// verschieden, leer oder gefuellt -- steht in lib/beleg/abgleich.ts und hat
// dort seine eigenen Tests. Das Ablegen braucht Bestand und steht in
// tests/uebernahme.test.ts und im Isolationstest.
//
// Die Zahlen sind die des Vertrags vom 2026-09-11, wie in
// tests/vertragsvorschlag.test.ts.

import { describe, expect, it } from 'vitest';
import {
  ANGESEHEN_PFLICHT, angesehenAngabe, vergleicheAbrechnung, vergleicheRechnung, vergleicheVertrag, vertragseingangAusBestand,
  VERTRAGSFELDER, zweiterAbgleich,
} from '@/lib/server/feldabgleich';
import { baueVorschlag } from '@/lib/server/vertragsvorschlag';
import type { Uebernahmeeingabe } from '@/lib/server/uebernahme';
import type { GepruefterBeleg, GepruefterMietvertrag } from '@/lib/beleg/pruefung';
import type { Verankerung } from '@/lib/beleg/verankerung';
import type { Fundstelle } from '@/lib/beleg/bloecke';
import type {
  AbrechnungUebernahmeeingabe, BestaetigungEingang, Einheit, Mietverhaeltnis, Objekt,
} from '@/lib/vertrag';

function geprueft(aenderung: Partial<GepruefterMietvertrag> = {}): GepruefterMietvertrag {
  return {
    form: 'mietvertrag',
    istMietvertrag: true,
    ausgang: 'gesperrt',
    fehlend: [],
    mietbeginn: '2010-06-01',
    mietende: null,
    wohnflaecheHundertstel: 10_400,
    kaltmieteCent: 90_000,
    kaltmieteRechnerischCent: null,
    vorauszahlungBetriebskostenCent: 16_000,
    vorauszahlungHeizkostenCent: null,
    kautionCent: 180_000,
    mieter: 2,
    hatUmlagevereinbarung: true,
    befunde: [],
    konfidenz: 1,
    ...aenderung,
  } as GepruefterMietvertrag;
}

function roh(aenderung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    dokumentart: 'mietvertrag',
    vermieter: 'Erika und Max Mustermann GbR',
    mieter: [
      { vorname: 'Beate', nachname: 'Frey', fundstelle: 'Beate Frey' },
      { vorname: 'Uwe', nachname: 'Fleischer', fundstelle: 'Uwe Fleischer' },
    ],
    objekt_strasse: 'Gruenleswiesen',
    objekt_hausnummer: '21',
    objekt_plz: '70619',
    objekt_ort: 'Stuttgart',
    einheit_lage: '2. OG links',
    einheit_etage: '2',
    zimmer: '4',
    nutzungsart: 'wohnen',
    mieter_iban: 'DE89 3704 0044 0532 0130 00',
    mieter_email: null,
    mieter_telefon: null,
    personenzahl_bei_einzug: '2',
    ...aenderung,
  };
}

function anker(minimum: number, gefunden = true): Verankerung {
  return { gesucht: true, gefunden, treffer: 1, von: 0, bis: 10, minimum, mittel: minimum, woerter: 2 };
}

const STELLE: Fundstelle = {
  seite: 1,
  beleg_id: 'b-1',
  kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 },
  sicherheit: 0.9,
  woerter: 4,
  text: 'Kaltmiete 900,00 EUR',
  art: 'text',
};

/** Der Rumpf, wie der Pruefbildschirm ihn aus dem unveraenderten Vorschlag baut. */
function unveraendert(aenderung: Partial<Uebernahmeeingabe> = {}): Uebernahmeeingabe {
  return {
    objekt_id: null,
    objekt: {
      bezeichnung: 'Gruenleswiesen 21',
      strasse: 'Gruenleswiesen', hausnummer: '21', plz: '70619', ort: 'Stuttgart',
      heizungsart: null, warmwasser_verbunden: false,
      verbrauchsanteil_heizung: 0.7, verbrauchsanteil_warmwasser: 0.7,
      ist_wohngebaeude: true, baujahr: null, ist_weg: false, miteigentumsanteile_gesamt: null,
      abrechnungsprinzip: 'abfluss', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    },
    einheit_id: null,
    einheit: {
      bezeichnung: '2. OG links', etage: '2', wohnflaeche_m2: 104, miteigentumsanteil: null,
      zimmer: 4, nutzungsart: 'wohnen', wird_vermietet: true, hat_feuerstaette: false,
    },
    mietverhaeltnis: {
      bezeichnung: 'Beate Frey',
      hauptmieter: { vorname: 'Beate', nachname: 'Frey', iban: 'DE89 3704 0044 0532 0130 00', email: null, telefon: null },
      beginn: '2010-06-01',
      ende: null,
      kaltmiete_cent: 90_000,
      kaltmieten: [{ gueltig_ab: '2010-06-01', betrag_cent: 90_000 }],
      kaution_cent: 180_000,
      vorauszahlungen: [{ gueltig_ab: '2010-06-01', betriebskosten_cent: 16_000, heizkosten_cent: 0 }],
      personenzahlen: [{ gueltig_ab: '2010-06-01', personen_hundertstel: 200 }],
    },
    ...aenderung,
  };
}

function felder(verankerung: Record<string, Verankerung> = {}, stellen: Record<string, Fundstelle> = {}) {
  return baueVorschlag(geprueft(), roh(), verankerung, stellen).felder;
}

function je(zeilen: { feld: string; ausgang: string }[]): Record<string, string> {
  return Object.fromEntries(zeilen.map((z) => [z.feld, z.ausgang]));
}

describe('Der Vertragsabgleich', () => {
  it('kennt jedes Feld, das er abgleicht, auch im Vorschlag', () => {
    // Der Riegel gegen eine Umbenennung: benennt jemand ein Feld im Vorschlag
    // um, ohne die Zuordnung hier nachzuziehen, vergliche der Abgleich
    // stumm gegen nichts.
    const alle = felder();
    for (const name of VERTRAGSFELDER) {
      expect(alle, `Feld ${name} fehlt im Vorschlag`).toHaveProperty(name);
    }
  });

  it('gibt bei einem neuen Haus mit neuer Wohnung eine Zeile je Feld', () => {
    const zeilen = vergleicheVertrag(felder(), unveraendert());
    expect(zeilen.map((z) => z.feld).sort()).toEqual([...VERTRAGSFELDER].sort());
  });

  it('sieht ein unveraendert uebernommenes Blatt als bestaetigt', () => {
    const zeilen = vergleicheVertrag(felder(), unveraendert());
    const ausgaenge = je(zeilen);
    for (const name of [
      'objekt_strasse', 'objekt_plz', 'einheit_bezeichnung', 'zimmer', 'wohnflaeche_hundertstel',
      'nutzungsart', 'beginn', 'kaltmiete_cent', 'kaution_cent',
      'vorauszahlung_betriebskosten_cent', 'mieter_vorname', 'mieter_nachname', 'mieter_iban',
      'personenzahl_bei_einzug',
    ]) {
      expect(ausgaenge[name], name).toBe('bestaetigt');
    }
    // Leer blieb leer.
    expect(ausgaenge.ende).toBe('bestaetigt');
    expect(ausgaenge.mieter_email).toBe('bestaetigt');
  });

  it('vergleicht die Wohnflaeche in Hundertsteln und die Personen in Hundertsteln', () => {
    // Der Vorschlag fuehrt 10400, der Rumpf 104 Quadratmeter. Verglichen wird
    // in der Form des Vorschlags, sonst hiesse jede Uebernahme "korrigiert".
    const zeilen = vergleicheVertrag(felder(), unveraendert());
    const flaeche = zeilen.find((z) => z.feld === 'wohnflaeche_hundertstel')!;
    expect(flaeche.gelesen).toBe('10400');
    expect(flaeche.eingegeben).toBe('10400');
    const personen = zeilen.find((z) => z.feld === 'personenzahl_bei_einzug')!;
    expect(personen.gelesen).toBe('200');
    expect(personen.eingegeben).toBe('200');
  });

  it('erkennt eine berichtigte Kaution und ein ergaenztes Ende', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.kaution_cent = 200_000;
    eingabe.mietverhaeltnis!.ende = '2030-12-31';
    const ausgaenge = je(vergleicheVertrag(felder(), eingabe));
    expect(ausgaenge.kaution_cent).toBe('korrigiert');
    expect(ausgaenge.ende).toBe('ergaenzt');
  });

  it('erkennt eine geleerte IBAN', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.hauptmieter.iban = null;
    expect(je(vergleicheVertrag(felder(), eingabe)).mieter_iban).toBe('geleert');
  });

  it('nimmt Sicherheit und Fundstelle aus dem Vorschlag mit', () => {
    const zeilen = vergleicheVertrag(
      felder({ kaltmiete: anker(0.93), kaution: anker(0.61) }, { kaltmiete: STELLE }),
      unveraendert(),
    );
    const km = zeilen.find((z) => z.feld === 'kaltmiete_cent')!;
    expect(km.sicherheit).toBe(0.93);
    expect(km.verankert).toBe(true);
    expect(km.fundstelle).toEqual(STELLE);
    const kt = zeilen.find((z) => z.feld === 'kaution_cent')!;
    expect(kt.sicherheit).toBe(0.61);
    expect(kt.fundstelle).toBeNull();
    // Ein Feld ohne Verankerung sagt nichts ueber seine Sicherheit.
    expect(zeilen.find((z) => z.feld === 'beginn')!.sicherheit).toBeNull();
  });

  it('laesst die Anschrift weg, wenn ein vorhandenes Haus gewaehlt wurde', () => {
    // Wer ein Haus waehlt, hat die gelesene Anschrift uebergangen, nicht
    // bestaetigt. Eine Zeile "bestaetigt" waere hier eine Luege.
    const zeilen = vergleicheVertrag(felder(), unveraendert({ objekt_id: 'o-1', objekt: null }));
    expect(zeilen.some((z) => z.feld.startsWith('objekt_'))).toBe(false);
    expect(zeilen.some((z) => z.feld === 'kaltmiete_cent')).toBe(true);
  });

  it('laesst die Wohnungsfelder weg, wenn eine vorhandene Wohnung gewaehlt wurde', () => {
    const zeilen = vergleicheVertrag(
      felder(), unveraendert({ objekt_id: 'o-1', objekt: null, einheit_id: 'e-1', einheit: null }),
    );
    for (const name of ['einheit_bezeichnung', 'zimmer', 'wohnflaeche_hundertstel', 'nutzungsart']) {
      expect(zeilen.some((z) => z.feld === name), name).toBe(false);
    }
  });

  it('legt eine gelesene Garage als Garage vor (#1284, Punkt 6)', () => {
    // Der Pruefbildschirm bietet wohnen, gewerbe und garage an und zeigt die
    // gelesene Garage. Uebernimmt der Vermieter sie, hat er nichts berichtigt.
    // Bis zum 2026-10-21 legte der Abgleich hier 'wohnen' vor, und die
    // Dokumentseite sagte „Gelesen war garage, von Ihnen berichtigt.“
    const alle = baueVorschlag(geprueft(), roh({ nutzungsart: 'garage' }), {}).felder;
    const eingabe = unveraendert();
    eingabe.einheit!.nutzungsart = 'garage';
    const z = vergleicheVertrag(alle, eingabe).find((x) => x.feld === 'nutzungsart')!;
    expect(z.gelesen).toBe('garage');
    expect(z.vorgeschlagen).toBe('garage');
    expect(z.eingegeben).toBe('garage');
    expect(z.ausgang).toBe('bestaetigt');
  });

  it('haelt bei der Nutzungsart gelesen und vorgelegt auseinander', () => {
    // Das Modell darf 'gemischt' sagen; der Pruefbildschirm bietet das nicht
    // an und laesst das Feld leer. Waehlt der Vermieter 'wohnen', hat er
    // ergaenzt -- und `gelesen` sagt daneben, was das Modell gesagt hatte.
    const alle = baueVorschlag(geprueft(), roh({ nutzungsart: 'gemischt' }), {}).felder;
    const z = vergleicheVertrag(alle, unveraendert()).find((x) => x.feld === 'nutzungsart')!;
    expect(z.gelesen).toBe('gemischt');
    expect(z.vorgeschlagen).toBeNull();
    expect(z.eingegeben).toBe('wohnen');
    expect(z.ausgang).toBe('ergaenzt');
  });

  it('nimmt die Kaltmiete aus der Stufe, wenn eine dasteht', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.kaltmieten = [{ gueltig_ab: '2010-06-01', betrag_cent: 95_000 }];
    eingabe.mietverhaeltnis!.kaltmiete_cent = 90_000;
    expect(je(vergleicheVertrag(felder(), eingabe)).kaltmiete_cent).toBe('korrigiert');
  });

  /* ADR 0318, Punkt 6: eine fehlende Kaltmiete fehlt auch hier. Bis zum
     2026-10-07 stand der Notbehelf 0 als uebernommener Wert da, und "nicht
     gelesen, nichts eingetragen" zaehlte als Ergaenzung auf 0. */
  it('vermerkt eine fehlende Kaltmiete als fehlend und nicht als 0', () => {
    const ohne = baueVorschlag(geprueft({ kaltmieteCent: null }), roh(), {}).felder;
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.kaltmieten = [];
    eingabe.mietverhaeltnis!.kaltmiete_cent = 0;
    const z = vergleicheVertrag(ohne, eingabe).find((x) => x.feld === 'kaltmiete_cent')!;
    expect(z.eingegeben).toBeNull();
    expect(z.ausgang).toBe('bestaetigt');
  });

  it('vermerkt eine geleerte Kaltmiete als geleert und nicht als auf 0 berichtigt', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.kaltmieten = [];
    eingabe.mietverhaeltnis!.kaltmiete_cent = 0;
    expect(je(vergleicheVertrag(felder(), eingabe)).kaltmiete_cent).toBe('geleert');
  });

  it('haelt eine angegebene Kaltmiete von 0 als Angabe fest', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.kaltmieten = [{ gueltig_ab: '2010-06-01', betrag_cent: 0 }];
    const z = vergleicheVertrag(felder(), eingabe).find((x) => x.feld === 'kaltmiete_cent')!;
    expect(z.eingegeben).toBe('0');
    expect(z.ausgang).toBe('korrigiert');
  });

  it('nimmt den Hauptmieter aus der Mieterliste, wenn sie dasteht', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.mieter = [
      { rolle: 'mitmieter', vorname: 'Uwe', nachname: 'Fleischer' },
      { rolle: 'hauptmieter', vorname: 'Beate', nachname: 'Frey-Fleischer' },
    ];
    expect(je(vergleicheVertrag(felder(), eingabe)).mieter_nachname).toBe('korrigiert');
  });

  it('ohne Vorauszahlungszeile sind beide Felder leer gelassen', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.vorauszahlungen = [];
    const ausgaenge = je(vergleicheVertrag(felder(), eingabe));
    expect(ausgaenge.vorauszahlung_betriebskosten_cent).toBe('geleert');
    expect(ausgaenge.vorauszahlung_heizkosten_cent).toBe('bestaetigt');
  });

  it('gibt ohne Mietverhaeltnis nur Haus und Wohnung zurueck', () => {
    const zeilen = vergleicheVertrag(felder(), unveraendert({ mietverhaeltnis: null }));
    expect(zeilen.some((z) => z.feld === 'kaltmiete_cent')).toBe(false);
    expect(zeilen.some((z) => z.feld === 'objekt_plz')).toBe(true);
  });
});

describe('Der Abrechnungsabgleich', () => {
  const eingang: AbrechnungUebernahmeeingabe = {
    objekt_id: 'o-1', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', positionen: [],
  };

  it('vergleicht beide Enden des Zeitraums mit derselben Fundstelle', () => {
    const zeilen = vergleicheAbrechnung(
      { zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-30' },
      { abrechnungszeitraum: anker(0.88) },
      { abrechnungszeitraum: STELLE },
      eingang,
    );
    expect(zeilen.map((z) => [z.feld, z.ausgang])).toEqual([
      ['zeitraum_von', 'bestaetigt'],
      ['zeitraum_bis', 'korrigiert'],
    ]);
    for (const z of zeilen) {
      expect(z.sicherheit).toBe(0.88);
      expect(z.verankert).toBe(true);
      expect(z.fundstelle).toEqual(STELLE);
    }
  });

  it('meldet einen ergaenzten Zeitraum, wenn nichts gelesen war', () => {
    const zeilen = vergleicheAbrechnung({ zeitraum_von: null, zeitraum_bis: null }, {}, {}, eingang);
    expect(zeilen.every((z) => z.ausgang === 'ergaenzt')).toBe(true);
    expect(zeilen[0].sicherheit).toBeNull();
    expect(zeilen[0].verankert).toBe(false);
  });
});

describe('Der Rechnungsabgleich', () => {
  const gelesen = {
    form: 'rechnung',
    lieferant: 'Stadtwerke Karlsruhe',
    rechnungsnummer: '2024-0815',
    rechnungsdatum: '2024-03-01',
    bruttobetragCent: 147_746,
    nettobetragCent: 124_157,
  } as GepruefterBeleg;

  const eingang: BestaetigungEingang = {
    lieferant: 'Stadtwerke Karlsruhe GmbH',
    rechnungsnummer: '2024-0815',
    rechnungsdatum: '2024-03-01',
    bruttobetrag_cent: 147_746,
    nettobetrag_cent: null,
    positionen: [],
  };

  // Bis zum 2026-10-07 stand hier eine fuenfte Zeile ['nettobetrag_cent',
  // 'geleert']: die Maske hat kein Nettofeld und schickt es leer, und der
  // Abgleich hielt das fuer eine Loeschung. Entschieden von Lasse am
  // 2026-10-07 (Issue #791, Variante a): verglichen wird Netto nur, wenn eines
  // eingegeben ist (ADR 0173, Punkt 3).
  it('vergleicht die Kopffelder unter dem Namen des Rumpfes', () => {
    const zeilen = vergleicheRechnung(gelesen, { bruttobetrag: anker(0.97) }, { bruttobetrag: STELLE }, eingang);
    expect(zeilen.map((z) => [z.feld, z.ausgang])).toEqual([
      ['lieferant', 'korrigiert'],
      ['rechnungsnummer', 'bestaetigt'],
      ['rechnungsdatum', 'bestaetigt'],
      ['bruttobetrag_cent', 'bestaetigt'],
    ]);
    // Die Sicherheit kommt unter dem Schluessel der Befunde, das Feld heisst
    // wie die Spalte.
    const brutto = zeilen.find((z) => z.feld === 'bruttobetrag_cent')!;
    expect(brutto.sicherheit).toBe(0.97);
    expect(brutto.fundstelle).toEqual(STELLE);
    expect(brutto.gelesen).toBe('147746');
  });

  describe('Monat und Tag der Zahlung (#1191, B12-A)', () => {
    const zahlung = (zeilen: ReturnType<typeof vergleicheRechnung>) => zeilen.filter((z) => z.feld === 'bezahlt_im_monat' || z.feld === 'zahlungsdatum');
    it('stehen im Abgleich, wenn der Rumpf sie traegt, als Eingabe des Vermieters', () => {
      const zeilen = zahlung(vergleicheRechnung(gelesen, {}, {}, { ...eingang, bezahlt_im_monat: '2025-09', zahlungsdatum: '2025-09-03' }));
      expect(zeilen.map((z) => z.feld)).toEqual(['bezahlt_im_monat', 'zahlungsdatum']);
      expect(zeilen.every((z) => z.gelesen === null && z.ausgang === 'ergaenzt')).toBe(true);
    });
    it('fehlt das Feld im Rumpf, kein Eintrag', () => {
      expect(zahlung(vergleicheRechnung(gelesen, {}, {}, eingang))).toEqual([]);
    });
  });

  describe('Der Nettobetrag (Issue #791)', () => {
    const tausend = { ...gelesen, nettobetragCent: 100_000 } as GepruefterBeleg;
    const netto = (zeilen: ReturnType<typeof vergleicheRechnung>) => zeilen.filter((z) => z.feld === 'nettobetrag_cent');

    it('gelesen 1000 Euro, leer geschickt: kein Eintrag', () => {
      expect(netto(vergleicheRechnung(tausend, {}, {}, { ...eingang, nettobetrag_cent: null }))).toEqual([]);
      const ohneFeld: BestaetigungEingang = { ...eingang };
      delete ohneFeld.nettobetrag_cent;
      expect(netto(vergleicheRechnung(tausend, {}, {}, ohneFeld))).toEqual([]);
    });

    it('gelesen 1000 Euro, eingegeben 900 Euro: eine Abweichung wie bisher', () => {
      const [z] = netto(vergleicheRechnung(tausend, {}, {}, { ...eingang, nettobetrag_cent: 90_000 }));
      expect(z).toMatchObject({ feld: 'nettobetrag_cent', ausgang: 'korrigiert', gelesen: '100000', eingegeben: '90000' });
    });
  });
});

describe('Der Vertragsabgleich haelt alle Mieter fest (ADR 0223)', () => {
  const vorschlag = baueVorschlag(geprueft(), roh(), {});

  it('legt fuer den zweiten Mieter nichts an, solange die Uebernahme keine Liste traegt', () => {
    // So schickt die Oberflaeche heute: nur `hauptmieter`. Der zweite war nicht
    // zu sehen und gilt als nicht gezeigt, nicht als geloescht. Bis zur
    // Durchsicht vom 2026-09-29 stand er hier als geleert.
    const zeilen = vergleicheVertrag(vorschlag.felder, unveraendert(), vorschlag.mieter);
    expect(zeilen.some((z) => z.feld.startsWith('mieter.'))).toBe(false);
    expect(je(zeilen).mieter_nachname).toBe('bestaetigt');
  });

  it('haelt den zweiten Mieter als geleert fest, wenn die Liste ihn nicht mehr traegt', () => {
    // Traegt die Uebernahme eine Liste, hat der Vermieter sie gesehen, und wer
    // darin fehlt, ist entfernt (Issue #467).
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.mieter = [{ rolle: 'hauptmieter', vorname: 'Beate', nachname: 'Frey' }];
    const zeilen = vergleicheVertrag(vorschlag.felder, eingabe, vorschlag.mieter);
    expect(je(zeilen)).toMatchObject({ 'mieter.2.vorname': 'geleert', 'mieter.2.nachname': 'geleert' });
    expect(zeilen.find((z) => z.feld === 'mieter.2.nachname')!.gelesen).toBe('Fleischer');
  });

  it('bestaetigt, was als Liste unveraendert ankommt, und nennt einen Ergaenzten', () => {
    const eingabe = unveraendert();
    eingabe.mietverhaeltnis!.mieter = [
      { rolle: 'hauptmieter', vorname: 'Beate', nachname: 'Frey' },
      { rolle: 'mitmieter', vorname: 'Uwe', nachname: 'Fleischer' },
      { rolle: 'mitmieter', vorname: 'Ida', nachname: 'Frey' },
    ];
    const ausgaenge = je(vergleicheVertrag(vorschlag.felder, eingabe, vorschlag.mieter));
    expect(ausgaenge['mieter.2.nachname']).toBe('bestaetigt');
    expect(ausgaenge['mieter.3.vorname']).toBe('ergaenzt');
    expect(ausgaenge.mieter_nachname).toBe('bestaetigt');
  });

  it('legt ohne gelesene Liste keine solchen Zeilen an', () => {
    const zeilen = vergleicheVertrag(vorschlag.felder, unveraendert());
    expect(zeilen.some((z) => z.feld.startsWith('mieter.'))).toBe(false);
  });
});

// --- Hat ein Mensch die Werte gesehen? ADR 0206 ------------------------------

describe('Die Angabe angesehen (ADR 0206, Punkt 3)', () => {
  it('nimmt wahr und falsch, wie sie kommen', () => {
    expect(angesehenAngabe(true)).toEqual({ ok: true, angesehen: true });
    expect(angesehenAngabe(false)).toEqual({ ok: true, angesehen: false });
  });

  it('deutet keine Zeichenkette und keine Zahl', () => {
    for (const wert of ['false', 'nein', 0, null]) {
      const angabe = angesehenAngabe(wert);
      expect(angabe.ok ? 'angenommen' : [angabe.code, angabe.feld], String(wert)).toEqual(['rumpf_ungueltig', 'angesehen']);
    }
  });

  it('weist eine fehlende Angabe ab, sobald die Pflicht gilt', () => {
    const angabe = angesehenAngabe(undefined, true);
    expect(angabe.ok ? 'angenommen' : angabe.code).toBe('rumpf_ungueltig');
  });

  // Seit dem 2026-10-10 gilt sie (Issue #617).
  it('die Pflicht gilt: ohne Angabe weist der Server ab', () => {
    expect(ANGESEHEN_PFLICHT).toBe(true);
    const angabe = angesehenAngabe(undefined);
    expect(angabe.ok ? 'angenommen' : angabe.code).toBe('rumpf_ungueltig');
  });

  /* Der Uebergang, bis die Oberflaeche die Angabe schickt: ihre beiden
     Knoepfe stehen auf dem Pruefbildschirm. Eine Uebernahme ohne Blick gibt
     es erst mit `angesehen: false`, und die kann nicht vergessen werden. */
  it('nimmt eine fehlende Angabe im Uebergang als angesehen', () => {
    expect(angesehenAngabe(undefined, false)).toEqual({ ok: true, angesehen: true });
  });
});

describe('Der Bestand in der Form einer Uebernahme (ADR 0206, Punkt 6)', () => {
  /** Das Haus, das aus `unveraendert()` entstanden waere, wie der Bestand es liefert. */
  function bestand(): { haus: Objekt; wohnung: Einheit; mv: Mietverhaeltnis } {
    const u = unveraendert();
    const mv = {
      ...u.mietverhaeltnis!,
      id: 'mv-1', einheit_id: 'e-1', beleg_id: 'b-1',
      // Der Bestand sagt keine Reihenfolge zu: die spaetere Stufe zuerst.
      kaltmieten: [
        { id: 'k-2', mietverhaeltnis_id: 'mv-1', gueltig_ab: '2019-07-01', betrag_cent: 95_000, erfasst_am: '', gueltig_bis: null },
        { id: 'k-1', mietverhaeltnis_id: 'mv-1', gueltig_ab: '2010-06-01', betrag_cent: 90_000, erfasst_am: '', gueltig_bis: '2019-06-30' },
      ],
      kaltmiete_cent: 95_000,
      vorauszahlungen: u.mietverhaeltnis!.vorauszahlungen.map((v) => ({
        ...v, id: 'v-1', mietverhaeltnis_id: 'mv-1', erfasst_am: '', gueltig_bis: null,
      })),
      personenzahlen: u.mietverhaeltnis!.personenzahlen.map((p) => ({
        ...p, id: 'p-1', mietverhaeltnis_id: 'mv-1', gueltig_bis: null,
      })),
    } as Mietverhaeltnis;
    const wohnung = { ...u.einheit!, id: 'e-1', objekt_id: 'o-1', mietverhaeltnisse: [mv] } as Einheit;
    const haus = { ...u.objekt!, id: 'o-1', einheiten: [wohnung] } as Objekt;
    return { haus, wohnung, mv };
  }

  it('ergibt dieselben Zeilen wie die Uebernahme, aus der der Bestand entstand', () => {
    const { haus, wohnung, mv } = bestand();
    const zurueck = vergleicheVertrag(
      felder(), vertragseingangAusBestand(haus, wohnung, mv, { objektNeu: true, einheitNeu: true }),
    );
    const damals = vergleicheVertrag(felder(), unveraendert());
    expect(zurueck.map((z) => z.feld).sort()).toEqual([...VERTRAGSFELDER].sort());
    expect(Object.fromEntries(zurueck.map((z) => [z.feld, z.eingegeben])))
      .toEqual(Object.fromEntries(damals.map((z) => [z.feld, z.eingegeben])));
  });

  it('vergleicht die erste Stufe, auch wenn der Bestand sie nicht zuerst nennt', () => {
    const { haus, wohnung, mv } = bestand();
    const zeilen = vergleicheVertrag(
      felder(), vertragseingangAusBestand(haus, wohnung, mv, { objektNeu: true, einheitNeu: true }),
    );
    expect(zeilen.find((z) => z.feld === 'kaltmiete_cent')).toMatchObject({ eingegeben: '90000', ausgang: 'bestaetigt' });
  });

  it('laesst Anschrift und Wohnung weg, wenn beides schon da war', () => {
    const { haus, wohnung, mv } = bestand();
    const zeilen = vergleicheVertrag(
      felder(), vertragseingangAusBestand(haus, wohnung, mv, { objektNeu: false, einheitNeu: false }),
    );
    expect(zeilen.some((z) => z.feld.startsWith('objekt_') || z.feld === 'einheit_bezeichnung')).toBe(false);
  });
});

describe('Der zweite Abgleich bei der Bestaetigung (ADR 0206, Punkt 6)', () => {
  const erster = vergleicheVertrag(felder({ mietbeginn: anker(0.97) }), unveraendert());

  it('behaelt gelesen, vorgeschlagen und Sicherheit und nimmt, was jetzt gilt', () => {
    const berichtigt = unveraendert();
    berichtigt.mietverhaeltnis!.kaution_cent = 200_000;
    const jetzt = vergleicheVertrag(felder(), berichtigt);
    const zweiter = zweiterAbgleich(erster, jetzt);

    expect(zweiter.map((z) => z.feld)).toEqual(erster.map((z) => z.feld));
    expect(zweiter.find((z) => z.feld === 'kaution_cent'))
      .toMatchObject({ gelesen: '180000', eingegeben: '200000', ausgang: 'korrigiert' });
    const beginn = zweiter.find((z) => z.feld === 'beginn')!;
    expect(beginn).toMatchObject({ ausgang: 'bestaetigt', sicherheit: 0.97, verankert: true });
  });

  it('nennt ein Feld, das jetzt fehlt, geleert, und nimmt ein neues dazu', () => {
    const jetzt = vergleicheVertrag(felder(), unveraendert()).filter((z) => z.feld !== 'mieter_iban');
    const zusatz = { ...jetzt[0], feld: 'mieter.3.vorname', gelesen: null, vorgeschlagen: null, eingegeben: 'Ida' };
    const zweiter = zweiterAbgleich(erster, [...jetzt, zusatz]);
    expect(zweiter.find((z) => z.feld === 'mieter_iban')).toMatchObject({ eingegeben: null, ausgang: 'geleert' });
    expect(zweiter.find((z) => z.feld === 'mieter.3.vorname')).toMatchObject({ eingegeben: 'Ida', ausgang: 'ergaenzt' });
  });
});

// ADR 0281, Durchsicht vom 2026-10-05: ein Betrag, den der Vorschlag leert,
// steht im Abgleich mit dem gelesenen Wert. Sonst waere der Lesefehler aus
// dem Lauf vom 2026-10-04 (940 als Heizkosten, eingetragen 0) nicht messbar.
describe('Ein geleerter Betrag im Vertragsabgleich (ADR 0281)', () => {
  it('legt den gelesenen Wert als gelesen ab und das leere Feld als vorgeschlagen', () => {
    const f = felder();
    f.vorauszahlung_heizkosten_cent = { ...f.vorauszahlung_heizkosten_cent, wert: null, gelesen_vor_bereinigung: 94_000 };
    const zeile = vergleicheVertrag(f, unveraendert()).find((z) => z.feld === 'vorauszahlung_heizkosten_cent');
    expect(zeile).toMatchObject({ gelesen: '94000', vorgeschlagen: null, eingegeben: '0', ausgang: 'ergaenzt' });
  });

  it('laesst ein Feld ohne Bereinigung, wie es war', () => {
    const zeile = vergleicheVertrag(felder(), unveraendert()).find((z) => z.feld === 'vorauszahlung_betriebskosten_cent');
    expect(zeile).toMatchObject({ gelesen: '16000', vorgeschlagen: '16000', ausgang: 'bestaetigt' });
  });
});
