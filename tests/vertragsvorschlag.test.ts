// Aus einem gelesenen Mietvertrag wird ein Vorschlag fuer die Stammdaten.
//
// Der Anlass steht in ADR 0089: das Lesen war fertig und bewirkte nichts. Die
// Werte lagen gelesen da und wurden nie zu Haus, Wohnung und Mietverhaeltnis.
//
// Geprueft wird hier der Kern, `baueVorschlag`, ohne Datenbank und ohne Modell.
// Die Zahlen sind die des Vertrags vom 2026-09-11, an dem gemessen wurde:
// Gruenleswiesen 21, 104 Quadratmeter, Kaltmiete 900,00, Vorauszahlung 160,00,
// Kaution 1.800,00, Mietbeginn 01.06.2010.

import { describe, expect, it } from 'vitest';
import { baueVorschlag, objektvorschlagAus, vermieterhinweis } from '@/lib/server/vertragsvorschlag';
import { findeHaus } from '@/lib/anschrift';
import { pruefeMietvertrag, type GepruefterMietvertrag, type RohMietvertrag } from '@/lib/beleg/pruefung';
import { verankereGelesenes, type Verankerung } from '@/lib/beleg/verankerung';
import type { Fundstelle } from '@/lib/beleg/bloecke';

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
    kautionDmPfennig: null,
    kautionAusDmCent: null,
    mieter: 2,
    hatUmlagevereinbarung: true,
    befunde: [],
    konfidenz: 1,
    ...aenderung,
  } as GepruefterMietvertrag;
}

/** Die Rohfassung, wie das Modell sie liefert. */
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

describe('Der Vorschlag traegt, was die Stammdatenmaske braucht', () => {
  it('nimmt die Betraege in Cent aus der Gegenrechnung', () => {
    // Umgerechnet wird auf dem Server. Die Oberflaeche rechnet nie (ADR 0045).
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.kaltmiete_cent.wert).toBe(90_000);
    expect(felder.kaution_cent.wert).toBe(180_000);
    expect(felder.vorauszahlung_betriebskosten_cent.wert).toBe(16_000);
    expect(felder.wohnflaeche_hundertstel.wert).toBe(10_400);
    expect(felder.beginn.wert).toBe('2010-06-01');
  });

  it('nimmt die Anschrift aus der Rohfassung, weil die Pruefung sie nicht fuehrt', () => {
    // Der ueberraschende Teil: die Gegenrechnung eines Vertrags rechnet
    // Betraege, Flaechen und Daten nach und reicht alles andere nicht weiter.
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.objekt_strasse.wert).toBe('Gruenleswiesen');
    expect(felder.objekt_hausnummer.wert).toBe('21');
    expect(felder.objekt_plz.wert).toBe('70619');
    expect(felder.objekt_ort.wert).toBe('Stuttgart');
    expect(felder.einheit_bezeichnung.wert).toBe('2. OG links');
    expect(felder.nutzungsart.wert).toBe('wohnen');
    expect(felder.mieter_iban.wert).toBe('DE89 3704 0044 0532 0130 00');
  });

  it('nennt den Hauptmieter und wieviele der Vertrag fuehrt', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.mieter_vorname.wert).toBe('Beate');
    expect(felder.mieter_nachname.wert).toBe('Frey');
    expect(felder.mieter_anzahl.wert).toBe(2);
  });

  it('uebergeht einen Mieter ohne Nachnamen beim Hauptmieter', () => {
    // Ein Vorname allein traegt keine Abrechnung, und ADR 0064 macht den
    // Nachnamen zum Pflichtfeld.
    const { felder } = baueVorschlag(geprueft(), roh({
      mieter: [{ vorname: 'Beate', nachname: null }, { vorname: 'Uwe', nachname: 'Fleischer' }],
    }), {});
    expect(felder.mieter_nachname.wert).toBe('Fleischer');
  });
});

describe('Wie sicher ein Feld gelesen wurde', () => {
  it('gibt die kleinste Wortsicherheit je Feld weiter', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {
      kaltmiete: anker(0.989),
      objekt_strasse: anker(0.504),
    });
    expect(felder.kaltmiete_cent.sicherheit).toBe(0.989);
    expect(felder.objekt_strasse.sicherheit).toBe(0.504);
    expect(felder.kaltmiete_cent.verankert).toBe(true);
  });

  it('sagt null, wo nichts verankert ist — und das heisst keine Aussage', () => {
    // Null ist etwas anderes als eine schwache Sicherheit. Entweder hat das
    // Modell nichts gelesen, oder sein Ausschnitt war nicht wiederzufinden.
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.kaltmiete_cent.sicherheit).toBeNull();
    expect(felder.kaltmiete_cent.verankert).toBe(false);
  });

  it('unterscheidet gesucht und nicht gefunden von gar nicht gesucht', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), { kaution: anker(0.9, false) });
    expect(felder.kaution_cent.verankert).toBe(false);
    expect(felder.kaution_cent.sicherheit).toBe(0.9);
  });

  it('teilt die Fundstelle der Anschrift auf ihre vier Teile auf', () => {
    // Die Anschrift steht auf dem Blatt in einer Zeile und hat deshalb eine
    // Fundstelle fuer vier Felder. ADR 0083.
    const { felder } = baueVorschlag(geprueft(), roh(), {
      objekt_strasse: anker(0.5), objekt_hausnummer: anker(0.5),
      objekt_plz: anker(0.5), objekt_ort: anker(0.5),
    });
    for (const f of ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort']) {
      expect(felder[f].sicherheit, f).toBe(0.5);
    }
  });
});

describe('Was fehlt und warum es gebraucht wird', () => {
  it('reicht den Satz aus dem Feldverzeichnis unveraendert durch', () => {
    // "Wohnflaeche fehlt" ist eine Fehlermeldung, "Standardschluessel fast
    // jeder Umlage" ist eine Handlungsanweisung. Der Satz geht an den Nutzer.
    const { felder } = baueVorschlag(geprueft({
      wohnflaecheHundertstel: null,
      fehlend: [{ feld: 'wohnflaeche_m2', wozu: 'Standardschluessel fast jeder Umlage' }],
    }), roh(), {});
    expect(felder.wohnflaeche_hundertstel.wert).toBeNull();
    expect(felder.wohnflaeche_hundertstel.fehlt).toBe('Standardschluessel fast jeder Umlage');
  });

  it('laesst fehlt null, wo das Feld dasteht', () => {
    expect(baueVorschlag(geprueft(), roh(), {}).felder.kaltmiete_cent.fehlt).toBeNull();
  });
});

describe('Der rechnerische Vorschlag am leeren Feld, ADR 0114', () => {
  it('haengt die gerechnete Kaltmiete an das Feld, das leer ist', () => {
    // Der gemessene Fall vom 2026-09-11: Gesamtmiete 1.060,00 und
    // Vorauszahlung 160,00 gelesen, die handschriftliche Kaltmiete nicht.
    // Bis zum 2026-09-18 stand die Differenz allein im Fliesstext eines
    // Befundes und hat den Server nie verlassen.
    const { felder } = baueVorschlag(geprueft({
      kaltmieteCent: null,
      kaltmieteRechnerischCent: 90_000,
      fehlend: [{ feld: 'kaltmiete', wozu: 'Grundlage jeder Abrechnung' }],
    }), roh(), {});
    expect(felder.kaltmiete_cent.wert).toBeNull();
    expect(felder.kaltmiete_cent.rechnerisch).toBe(90_000);
  });

  it('haelt den Vorschlag von dem getrennt, was gelesen wurde', () => {
    // Steht die Kaltmiete auf dem Blatt, gibt es nichts zu rechnen. `wert`
    // und `rechnerisch` duerfen nie beide belegt sein -- sonst waere nicht
    // mehr zu sagen, welche Zahl vom Blatt kommt.
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.kaltmiete_cent.wert).toBe(90_000);
    expect(felder.kaltmiete_cent.rechnerisch).toBeNull();
  });

  it('gibt keinem anderen Feld einen Vorschlag', () => {
    // Die Rueckrechnung gilt allein der Kaltmiete. Fuer die Vorauszahlungen
    // ginge dieselbe Arithmetik, sobald genau ein Wert fehlt -- sie ist aber
    // nicht zugesichert: eine Gesamtmiete kann einen Stellplatz enthalten,
    // und dann ist die Differenz die Garage. Siehe Issue #96 und ADR 0114.
    const { felder } = baueVorschlag(geprueft({
      kaltmieteRechnerischCent: 90_000,
    }), roh(), {});
    const mitVorschlag = Object.entries(felder)
      .filter(([, f]) => f.rechnerisch !== null)
      .map(([name]) => name);
    expect(mitVorschlag).toEqual(['kaltmiete_cent']);
  });

  it('schlaegt bei einer Kaution in Mark den Betrag zum amtlichen Kurs vor', () => {
    // Issue #315. Die Umrechnung ist in der Gegenrechnung passiert; hier
    // wird sie nur an das leere Feld gehaengt, mit dem Betrag vom Blatt.
    const { felder } = baueVorschlag(geprueft({
      kautionCent: null, kautionDmPfennig: 352_000, kautionAusDmCent: 179_975,
    }), roh(), {});
    expect(felder.kaution_cent.wert).toBeNull();
    expect(felder.kaution_cent.rechnerisch).toBe(179_975);
    expect(felder.kaution_cent.aus_dm_pfennig).toBe(352_000);
  });

  it('nennt ohne Mark auch keinen Markbetrag', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.kaution_cent.rechnerisch).toBeNull();
    expect(Object.values(felder).every((f) => f.aus_dm_pfennig === null)).toBe(true);
  });

  it('macht aus dem Vorschlag keinen Wert und keine Fundstelle', () => {
    // Eine gerechnete Zahl hat keine Wortsicherheit, sie fehlt nicht, und sie
    // steht an keiner Stelle des Blattes. Deshalb geht sie nicht durch
    // AUS_DER_PRUEFUNG.
    const { felder } = baueVorschlag(geprueft({
      kaltmieteCent: null,
      kaltmieteRechnerischCent: 90_000,
    }), roh(), {}, {});
    expect(felder.kaltmiete_cent.fundstelle).toBeNull();
    expect(felder.kaltmiete_cent.verankert).toBe(false);
  });

  it('reicht die Befunde und die Konfidenz der Gegenrechnung durch', () => {
    const gebaut = baueVorschlag(geprueft({
      konfidenz: 0.49,
      befunde: [{ feld: 'kaution', gewicht: 'schwer', text: 'Die Kaution ist nicht zu lesen.' }],
    }), roh(), {});
    expect(gebaut.konfidenz).toBe(0.49);
    expect(gebaut.befunde).toHaveLength(1);
  });
});

describe('Wenn die Rohfassung fehlt', () => {
  it('bleiben ihre Felder leer, statt erfunden zu werden', () => {
    // Das war der Fall bei jedem mehrseitigen Vertrag, bevor ADR 0089 der
    // vereinigten Lesung eine Spalte gab.
    const { felder } = baueVorschlag(geprueft(), {}, {});
    expect(felder.objekt_strasse.wert).toBeNull();
    expect(felder.mieter_nachname.wert).toBeNull();
    // Was die Gegenrechnung fuehrt, steht trotzdem da.
    expect(felder.kaltmiete_cent.wert).toBe(90_000);
  });
});

describe('Wo der Wert auf dem Blatt steht, ADR 0092', () => {
  const stelle = (sicherheit: number | null): Fundstelle => ({
    seite: 1,
    beleg_id: 'blatt-1',
    kasten: { links: 10, oben: 15, breite: 60, hoehe: 3 },
    sicherheit,
    woerter: 3,
    text: 'Kaltmiete 900,00 EUR',
    art: 'text',
  });

  it('haengt die Fundstelle an das Feld, zu dem sie gehoert', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {}, { kaltmiete: stelle(0.41) });
    expect(felder.kaltmiete_cent.fundstelle?.kasten.links).toBe(10);
    expect(felder.kaltmiete_cent.fundstelle?.seite).toBe(1);
  });

  it('gibt beide Sicherheiten nebeneinander: die des Feldes und die des Blockes', () => {
    // Sie sind nicht dasselbe und duerfen nicht ineinander umgerechnet werden.
    // Am Feld steht das schwaechste Wort seiner eigenen Fundstelle, am Block
    // das schwaechste Wort der ganzen Zeile. Korrigiert wird je Block.
    const { felder } = baueVorschlag(
      geprueft(), roh(), { kaltmiete: anker(0.989) }, { kaltmiete: stelle(0.41) },
    );
    expect(felder.kaltmiete_cent.sicherheit).toBe(0.989);
    expect(felder.kaltmiete_cent.fundstelle?.sicherheit).toBeCloseTo(0.41);
  });

  // Issue #1525, ADR 0455: die Gesamtmiete ist kein Feld der Maske, ihr
  // Rahmen geht als Pruefwert mit.
  it('gibt die Stelle der Gesamtmiete als Pruefwert mit', () => {
    const { felder, pruefwerte } = baueVorschlag(geprueft(), roh(), {}, { gesamtmiete: stelle(0.9) });
    expect(pruefwerte.gesamtmiete.fundstelle?.kasten.links).toBe(10);
    expect(felder.gesamtmiete).toBeUndefined();
    expect(baueVorschlag(geprueft(), roh(), {}).pruefwerte.gesamtmiete.fundstelle).toBeNull();
  });

  it('laesst die Fundstelle null, wo keine gefunden wurde', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.kaltmiete_cent.fundstelle).toBeNull();
    expect(felder.mieter_anzahl.fundstelle).toBeNull();
  });

  it('teilt die Fundstelle der Anschrift wie die Verankerung auf vier Felder auf', () => {
    const anschrift = { ...stelle(0.5), text: 'Gruenleswiesen 21, 70619 Stuttgart' };
    const { felder } = baueVorschlag(geprueft(), roh(), {}, {
      objekt_strasse: anschrift, objekt_hausnummer: anschrift,
      objekt_plz: anschrift, objekt_ort: anschrift,
    });
    for (const f of ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort']) {
      expect(felder[f].fundstelle?.text, f).toBe('Gruenleswiesen 21, 70619 Stuttgart');
    }
  });
});

describe('Die Gegenproben am Textausschnitt', () => {
  // Der Vertrag vom 2026-09-20: beim Objekt nur Strasse und Ortsteil, die
  // Postleitzahl kam aus der Anschrift des Vermieters; die Lage trug die
  // Auswahl des Vordrucks; Betriebs- und Heizkosten in einem Betrag.
  const fall = () => roh({
    objekt_plz: '73760',
    anschrift_fundstelle: 'des Hauses Fiechelstrasse 54 in Stuttgart-Hermaden',
    einheit_lage: 'DG Geschoss-links – rechts',
    vorauszahlung_betriebskosten: '160,00',
    vorauszahlung_heizkosten: null,
    vorauszahlung_betriebskosten_fundstelle: 'Vorauszahlung auf Betriebs- und Heizkosten 160,00',
  });

  it('eine fremde Postleitzahl kommt nicht beim Objekt an, und es steht ein Befund da', () => {
    const { felder, befunde } = baueVorschlag(geprueft(), fall(), {});
    expect(felder.objekt_plz.wert).toBeNull();
    expect(befunde.map((b) => b.feld)).toContain('objekt_plz');
  });

  it('die Auswahl des Vordrucks ist keine Lage', () => {
    const { felder, befunde } = baueVorschlag(geprueft(), fall(), {});
    // ADR 0390, Punkt 8: das gedruckte „Geschoss“ kommt nicht in die Lage (bis
    // zum 2026-10-16 „DG Geschoss“), und die Seite bleibt offen und wird gefragt.
    expect(felder.einheit_bezeichnung.wert).toBe('DG');
    expect(felder.einheit_bezeichnung.seite_offen).toEqual(['links', 'rechts']);
    expect(felder.einheit_bezeichnung.verankert).toBe(false);
    expect(befunde.map((b) => b.feld)).toContain('einheit_lage');
  });

  it('die gemeinsame Vorauszahlung wird als solche gemeldet', () => {
    expect(baueVorschlag(geprueft(), fall(), {}).felder.vorauszahlung_gemeinsam.wert).toBe('ja');
    expect(baueVorschlag(geprueft(), roh(), {}).felder.vorauszahlung_gemeinsam.wert).toBe('nein');
  });

  it('ein Vertrag ohne diese Eigenheiten bleibt, wie er gelesen wurde', () => {
    const { felder, befunde } = baueVorschlag(geprueft(), roh({ anschrift_fundstelle: 'Gruenleswiesen 21, 70619 Stuttgart' }), {});
    expect(felder.objekt_plz.wert).toBe('70619');
    expect(felder.einheit_bezeichnung.wert).toBe('2. OG links');
    expect(befunde).toEqual(geprueft().befunde);
  });

  it('die Befunde der Pruefung werden ergaenzt und nicht veraendert', () => {
    const vorher = geprueft();
    const anzahl = vorher.befunde.length;
    baueVorschlag(vorher, fall(), {});
    expect(vorher.befunde.length).toBe(anzahl);
  });
});

// --- ADR 0219: lesen, was dasteht ---------------------------------------------

describe('Keine geliehenen Rahmen mehr', () => {
  const stelle = (text: string): Fundstelle => ({
    seite: 1, beleg_id: 'blatt-1', kasten: { links: 10, oben: 15, breite: 60, hoehe: 3 },
    sicherheit: 0.9, woerter: 3, text, art: 'text',
  });

  it('Zimmer, Nutzung, Personenzahl, Etage, E-Mail und Telefon leihen sich nichts von Lage und IBAN', () => {
    // Bis zum 2026-09-29 zeigten sie auf den Rahmen der Lage oder der IBAN,
    // also auf eine Zeile, in der sie nicht standen. Lieber keiner.
    const { felder } = baueVorschlag(geprueft(), roh({
      mieter_email: 'erika@example.org', mieter_telefon: '0176 1234567',
      personenzahl_bei_einzug_fundstelle: 'Die Wohnung wird von 2 Personen bezogen.',
    }), { einheit_lage: anker(0.9), mieter_iban: anker(0.9) }, {
      einheit_lage: stelle('Wohnung: 2. OG links'), mieter_iban: stelle('IBAN DE89 3704 0044 0532 0130 00'),
    });
    for (const name of ['zimmer', 'nutzungsart', 'personenzahl_bei_einzug', 'einheit_etage', 'mieter_email', 'mieter_telefon']) {
      expect(felder[name].fundstelle, name).toBeNull();
      expect(felder[name].sicherheit, name).toBeNull();
    }
    expect(felder.einheit_bezeichnung.fundstelle?.text).toBe('Wohnung: 2. OG links');
  });

  it('nehmen ihre eigene Stelle, wo es sie gibt', () => {
    const { felder } = baueVorschlag(geprueft(), roh({ mieter_email: 'erika@example.org' }), {
      mieter_email: anker(0.95), zimmer: anker(0.97),
    }, {
      mieter_email: stelle('E-Mail: erika@example.org'), zimmer: stelle('4 Zimmer'),
    });
    expect(felder.mieter_email.fundstelle?.text).toBe('E-Mail: erika@example.org');
    expect(felder.mieter_email.sicherheit).toBe(0.95);
    expect(felder.zimmer.fundstelle?.text).toBe('4 Zimmer');
  });
});

describe('Nicht gelesen, was nicht dasteht', () => {
  it('eine Postleitzahl ohne Stuetze ist leer, ohne Sicherheit und ohne Rahmen', () => {
    // Auch wenn eine Verankerung von vor ADR 0219 sie als gefunden fuehrt.
    const { felder } = baueVorschlag(geprueft(), roh({
      objekt_plz: '12345', anschrift_fundstelle: 'des Hauses Gruenleswiesen 21 in Musterstadt-Nord',
    }), { objekt_plz: anker(0.99) });
    expect(felder.objekt_plz.wert).toBeNull();
    expect(felder.objekt_plz.sicherheit).toBeNull();
    expect(felder.objekt_plz.verankert).toBe(false);
  });

  it('eine gezaehlte Personenzahl faellt weg, eine gelesene bleibt', () => {
    // Zwei Mieter, "2", keine Fundstelle, obwohl der Fragebogen nach ihr
    // gefragt hat: gezaehlt. Der Fall vom 2026-09-29.
    expect(baueVorschlag(geprueft(), roh({
      personenzahl_bei_einzug_fundstelle: null,
    }), {}).felder.personenzahl_bei_einzug.wert).toBeNull();
    expect(baueVorschlag(geprueft(), roh({
      personenzahl_bei_einzug_fundstelle: 'Die Wohnung wird von 2 Personen bezogen.',
    }), {}).felder.personenzahl_bei_einzug.wert).toBe('2');
  });

  it('eine aeltere Lesung behaelt ihre Personenzahl: dort war nach keiner Fundstelle gefragt', () => {
    // Die Durchsicht vom 2026-09-29: sonst fiel bei jeder Lesung von vor
    // ADR 0219 der Normalfall weg, zwei Mieter und zwei Personen.
    expect('personenzahl_bei_einzug_fundstelle' in roh()).toBe(false);
    expect(baueVorschlag(geprueft(), roh(), {}).felder.personenzahl_bei_einzug.wert).toBe('2');
  });

  it('ein Mietbeginn, der in seinem Ausschnitt nicht steht, wird zur Pruefung vorgelegt und nicht geaendert', () => {
    const { felder, befunde } = baueVorschlag(
      geprueft({ mietbeginn: '1997-01-14' }), roh({ mietbeginn_fundstelle: 'beginnt am 14.1997' }), {},
    );
    expect(felder.beginn.wert).toBe('1997-01-14');
    expect(befunde.find((b) => b.art === 'vertrag_datum_ohne_stuetze')?.feld).toBe('mietbeginn');
  });

  it('die Anmerkung des Modells wird ein leichter Befund, wie bei Rechnung und Anpassung', () => {
    const { befunde } = baueVorschlag(geprueft(), roh({
      anmerkung: "Der Mietbeginn ist als '14.1997' angegeben, was vermutlich ein Tippfehler ist.",
    }), {});
    const b = befunde.find((x) => x.art === 'vertrag_modellanmerkung');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.herkunft).toBeNull();
    expect(b?.text).toContain('vermutlich ein Tippfehler');
  });

  it('bewegt die Konfidenz dabei nicht', () => {
    expect(baueVorschlag(geprueft({ konfidenz: 0.88 }), roh({ anmerkung: 'Die Wohnfläche fehlt.' }), {}).konfidenz).toBe(0.88);
  });
});

describe('Befristung und Waehrung im Vorschlag', () => {
  it('fuehrt die Befristung mit ihrer Stelle, und das Ende bleibt leer', () => {
    const kreuz: Fundstelle = {
      seite: 2, beleg_id: 'blatt-1', kasten: { links: 5, oben: 20, breite: 70, hoehe: 2 },
      sicherheit: 0.97, woerter: 7, text: '☒ und wird auf unbestimmte Zeit geschlossen.', art: 'text',
    };
    const { felder } = baueVorschlag(geprueft(), roh({
      befristung: 'unbefristet', befristung_fundstelle: '☒ und wird auf unbestimmte Zeit geschlossen.',
    }), { befristung: anker(0.97) }, { befristung: kreuz });
    expect(felder.befristung.wert).toBe('unbefristet');
    expect(felder.befristung.fundstelle?.seite).toBe(2);
    expect(felder.ende.wert).toBeNull();
  });

  it('fuehrt beides als null, wo eine aeltere Lesung nichts davon weiss', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.befristung.wert).toBeNull();
    expect(felder.waehrung.wert).toBeNull();
  });

  it('nimmt bei einer aelteren Lesung in Mark die Betraege zurueck', () => {
    // Die Lesung von vor ADR 0219 hat "1050,00" als Euro in Cent gerechnet;
    // im Ausschnitt stand "1.050,- DM".
    const alt = geprueft({
      kaltmieteCent: 105_000, vorauszahlungBetriebskostenCent: 18_000, kautionCent: 210_000,
      befunde: [{ feld: 'gesamtmiete', gewicht: 'schwer', art: 'vertrag_gesamtmiete', text: 'ergeben 2460,00 Euro' }],
    });
    const { felder, befunde } = baueVorschlag(alt, roh({
      kaltmiete: '1050,00', kaltmiete_fundstelle: 'a) Wohnung\n1.050,- DM',
      kaution: '2100,00', kaution_fundstelle: 'Kaution in Höhe von 2.100,- DM',
    }), {});
    expect(felder.waehrung.wert).toBe('DM');
    expect(felder.kaltmiete_cent.wert).toBeNull();
    expect(felder.vorauszahlung_betriebskosten_cent.wert).toBeNull();
    expect(felder.kaution_cent.wert).toBeNull();
    expect(felder.kaution_cent.rechnerisch).toBe(107_371);
    expect(felder.kaution_cent.aus_dm_pfennig).toBe(210_000);
    // Die Summenprobe in "Euro" ueber Markbetraege sagt nichts mehr.
    expect(befunde.map((b) => b.art)).toEqual(['vertrag_waehrung_dm']);
  });

  it('rechnet bei einer aelteren Lesung die Kaution um, wenn nur sie in Mark steht, und laesst die Miete', () => {
    // Issue #315 und die Durchsicht vom 2026-09-29: Miete in Euro, Kaution
    // "3000,00" zum Ausschnitt "3.000,- DM". Bis dahin 3.000,00 Euro.
    const alt = geprueft({ kaltmieteCent: 62_000, vorauszahlungBetriebskostenCent: 15_000, kautionCent: 300_000 });
    const { felder, befunde } = baueVorschlag(alt, roh({
      kaltmiete: '620,00', kaltmiete_fundstelle: 'Grundmiete 620,00 EUR',
      vorauszahlung_betriebskosten: '150,00', vorauszahlung_betriebskosten_fundstelle: 'Vorauszahlung 150,00 EUR',
      kaution: '3000,00', kaution_fundstelle: 'Kaution 3.000,- DM',
    }), {});
    expect(felder.waehrung.wert).toBe('EUR');
    expect(felder.kaltmiete_cent.wert).toBe(62_000);
    expect(felder.kaution_cent.wert).toBeNull();
    expect(felder.kaution_cent.rechnerisch).toBe(153_388);
    expect(felder.kaution_cent.aus_dm_pfennig).toBe(300_000);
    expect(befunde).toEqual([]);
  });

  it('sagt bei einer Kaution in Mark und einer Miete ohne Waehrung, dass auch die Miete in Mark stehen kann', () => {
    // Die Durchsicht vom 2026-09-29: Kaltmiete "1050,00" zum Ausschnitt
    // "| a) Wohnung | 1.050,00 |", Kaution zum Ausschnitt "2.100,- DM". Die
    // Kaution wird Vorschlag, die Miete bleibt stehen, und ein Hinweis bittet
    // darum, nachzusehen -- geschlossen wird aus dem Datum nichts.
    const rohfassung = roh({
      kaltmiete: '1050,00', kaltmiete_fundstelle: '| a) Wohnung | 1.050,00 |',
      vorauszahlung_betriebskosten: '180,00', vorauszahlung_betriebskosten_fundstelle: '| b) Nebenkosten | 180,00 |',
      kaution: '2100,00', kaution_fundstelle: 'Der Mieter leistet eine Kaution in Höhe von 2.100,- DM',
    });
    const alt = baueVorschlag(geprueft({
      kaltmieteCent: 105_000, vorauszahlungBetriebskostenCent: 18_000, kautionCent: 210_000,
    }), rohfassung, {});
    expect(alt.felder.waehrung.wert).toBeNull();
    expect(alt.felder.kaltmiete_cent.wert).toBe(105_000);
    expect(alt.felder.kaution_cent.wert).toBeNull();
    expect(alt.felder.kaution_cent.rechnerisch).toBe(107_371);
    expect(alt.befunde.map((b) => b.art)).toEqual(['vertrag_waehrung_offen']);

    // Eine neuere Lesung: die Gegenrechnung hat die Kaution schon umgerechnet,
    // der Hinweis kommt beim Vorschlag dazu.
    const neu = baueVorschlag(geprueft({
      waehrung: null, kaltmieteCent: 105_000, vorauszahlungBetriebskostenCent: 18_000,
      kautionCent: null, kautionDmPfennig: 210_000, kautionAusDmCent: 107_371,
    }), { ...rohfassung, waehrung: null }, {});
    expect(neu.felder.kaution_cent.rechnerisch).toBe(107_371);
    expect(neu.befunde.map((b) => b.art)).toEqual(['vertrag_waehrung_offen']);
  });

  it('laesst eine neuere Lesung in Mark, wie die Gegenrechnung sie gebaut hat', () => {
    const neu = geprueft({
      waehrung: 'DM', kaltmieteCent: null, vorauszahlungBetriebskostenCent: null, kautionCent: null,
      kautionDmPfennig: 210_000, kautionAusDmCent: 107_371,
      befunde: [{ feld: 'kaltmiete', gewicht: 'leicht', art: 'vertrag_waehrung_dm', text: 'in DM' }],
    });
    const { felder, befunde } = baueVorschlag(neu, roh({ waehrung: 'DM' }), {});
    expect(befunde.filter((b) => b.art === 'vertrag_waehrung_dm')).toHaveLength(1);
    expect(felder.kaution_cent.rechnerisch).toBe(107_371);
    expect(felder.vorauszahlung_gemeinsam.wert).toBe('nein');
  });
});

describe('Betraege und Seiten', () => {
  it('meldet zwei Felder mit demselben Betrag aus derselben Stelle', () => {
    const seiten = [{ nummer: 3, datei: 'blatt-1', text: '|  300,00 | EURO  |\n|   | EURO  |\n|  50,00 | EURO  |\n|  350,00 | EURO  |' }];
    const { befunde } = baueVorschlag(geprueft(), roh({
      vorauszahlung_betriebskosten: '50,00', vorauszahlung_betriebskosten_fundstelle: '|  50,00 | EURO |',
      sonstige_miete: '50,00', sonstige_miete_fundstelle: '|  50,00 | EURO |',
    }), {}, {}, seiten);
    expect(befunde.find((b) => b.art === 'vertrag_betrag_doppelt')?.feld).toBe('vorauszahlung_betriebskosten');
  });

  it('meldet gleiche Betraege aus zwei Zeilen nicht, und ohne Seiten gar nichts', () => {
    // Die Durchsicht vom 2026-09-29: Betriebs- und Heizkosten je 80,00, fuer
    // beide die Zelle "| 80,00 | EURO |" -- zwei Stellen, nicht eine.
    const zwei = roh({
      vorauszahlung_betriebskosten: '80,00', vorauszahlung_betriebskosten_fundstelle: '| 80,00 | EURO |',
      vorauszahlung_heizkosten: '80,00', vorauszahlung_heizkosten_fundstelle: '| 80,00 | EURO |',
    });
    const seiten = [{ nummer: 1, datei: 'blatt-1', text: '| d) Heizkosten | 80,00 | EURO |\n| e) Betriebskosten | 80,00 | EURO |' }];
    expect(baueVorschlag(geprueft(), zwei, {}, {}, seiten).befunde.filter((b) => b.art === 'vertrag_betrag_doppelt')).toEqual([]);
    expect(baueVorschlag(geprueft(), zwei, {}).befunde.filter((b) => b.art === 'vertrag_betrag_doppelt')).toEqual([]);
  });

  it('erkennt die gemeinsame Vorauszahlung am Vordruck ohne Heizkostenzeile', () => {
    const seiten = [
      { nummer: 1, datei: 'blatt-1', text: '2. Beheizung\n☑ Zentralheizung\n☐ Etagenheizung' },
      { nummer: 2, datei: 'blatt-1', text: 'd) Betriebskosten-Vorauszahlung (siehe folg. Ziffer 2) 160,00 €\nzusammen 1060,00 €' },
    ];
    const { felder } = baueVorschlag(geprueft(), roh({
      vorauszahlung_betriebskosten: '160,00', vorauszahlung_heizkosten: null,
      vorauszahlung_betriebskosten_fundstelle: 'd) Betriebskosten-Vorauszahlung (siehe folg. Ziffer 2) 160,00 €',
    }), {}, {}, seiten);
    expect(felder.vorauszahlung_gemeinsam.wert).toBe('ja');
  });

  it('sagt, ab welcher Seite ein zweites Schreiben in derselben Datei steht', () => {
    const seiten = [
      { nummer: 1, datei: 'blatt-1', text: '# Mietvertrag\n\nSeite 1 von 1' },
      {
        nummer: 2, datei: 'blatt-1',
        text: 'Anna Meier\nAmselweg 3\n\n26.11.2025\n\nSehr geehrte Frau Beispiel,\n\nzur Kaution ...\n\nFreundliche Grüße',
      },
    ];
    const { befunde } = baueVorschlag(geprueft(), roh(), {}, {}, seiten);
    const b = befunde.find((x) => x.art === 'vertrag_zweites_schreiben');
    expect(b?.text).toContain('Ab Seite 2 steht vermutlich ein eigenes Schreiben vom 26.11.2025.');
  });

  it('nennt eine fremde Postleitzahl nur dann "an anderer Stelle", wenn sie auf einer Seite steht', () => {
    const fremd = roh({ objekt_plz: '12345', anschrift_fundstelle: 'des Hauses Gruenleswiesen 21 in Musterstadt-Nord' });
    const ohne = baueVorschlag(geprueft(), fremd, {}, {}, [{ nummer: 1, datei: 'blatt-1', text: 'Gruenleswiesen 21 in Musterstadt-Nord' }]);
    expect(ohne.befunde.find((b) => b.feld === 'objekt_plz')?.text).not.toContain('anderer Stelle');
    const mit = baueVorschlag(geprueft(), fremd, {}, {}, [{ nummer: 1, datei: 'blatt-1', text: 'Anna Meier, 12345 Musterstadt' }]);
    expect(mit.befunde.find((b) => b.feld === 'objekt_plz')?.text).toContain('anderer Stelle');
  });
});

// --- ADR 0223: alle Mieter, die gezaehlte Personenzahl, der Vermieter ---------

describe('Der Vorschlag liefert alle Mieter samt Fundstelle (ADR 0223)', () => {
  const STELLE2: Fundstelle = {
    seite: 1, beleg_id: 'b-1', kasten: { links: 10, oben: 40, breite: 30, hoehe: 3 },
    sicherheit: 0.88, woerter: 2, text: 'Uwe Fleischer', art: 'text',
  };

  it('fuehrt beide Mieter, den ersten als Hauptmieter und den zweiten als Mitmieter', () => {
    const { mieter } = baueVorschlag(geprueft(), roh(), { 'mieter.2': anker(0.88) }, { 'mieter.2': STELLE2 });
    expect(mieter).toEqual([
      { rolle: 'hauptmieter', vorname: 'Beate', nachname: 'Frey', sicherheit: null, verankert: false, fundstelle: null },
      { rolle: 'mitmieter', vorname: 'Uwe', nachname: 'Fleischer', sicherheit: 0.88, verankert: true, fundstelle: STELLE2 },
    ]);
  });

  it('laesst einen Eintrag ohne Nachnamen aus und behaelt die Stelle der Verankerung', () => {
    const { mieter } = baueVorschlag(geprueft(), roh({
      mieter: [{ vorname: 'Beate', nachname: null }, { vorname: 'Uwe', nachname: 'Fleischer' }],
    }), { 'mieter.2': anker(0.9) });
    expect(mieter).toHaveLength(1);
    expect(mieter[0]).toMatchObject({ rolle: 'hauptmieter', nachname: 'Fleischer', sicherheit: 0.9 });
  });

  it('bricht die bisherigen Felder nicht', () => {
    const { felder } = baueVorschlag(geprueft(), roh(), {});
    expect(felder.mieter_vorname.wert).toBe('Beate');
    expect(felder.mieter_anzahl.wert).toBe(2);
  });
});

describe('Die Personenzahl wird nie gezaehlt und beim Vertrag nicht vorgeschlagen (ADR 0223, ADR 0338)', () => {
  it('schlaegt die Zahl der Mieter am leeren Feld nicht mehr vor', () => {
    // Bis zum 2026-10-10 stand hier die Zahl der Mieter als Vorschlag
    // (ADR 0223, Punkt 7). Seit ADR 0338 fragt die Abrechnung danach.
    const { felder } = baueVorschlag(geprueft(), roh({
      personenzahl_bei_einzug: null, personenzahl_bei_einzug_fundstelle: null,
    }), {});
    expect(felder.personenzahl_bei_einzug.wert).toBeNull();
    expect(felder.personenzahl_bei_einzug.rechnerisch).toBeNull();
  });

  it('verwirft eine gezaehlte Zahl, ohne sie vorzuschlagen', () => {
    // ADR 0219: "2" ohne Fundstelle bei zwei Mietern hat das Modell gezaehlt.
    // Sie kommt nicht als gelesen zurueck und seit ADR 0338 auch nicht als
    // Vorschlag.
    const { felder } = baueVorschlag(geprueft(), roh({ personenzahl_bei_einzug_fundstelle: null }), {});
    expect(felder.personenzahl_bei_einzug.wert).toBeNull();
    expect(felder.personenzahl_bei_einzug.rechnerisch).toBeNull();
    expect(felder.personenzahl_bei_einzug.sicherheit).toBeNull();
  });

  it('laesst eine gelesene Personenzahl stehen und schlaegt nichts vor', () => {
    const { felder } = baueVorschlag(geprueft(), roh({
      personenzahl_bei_einzug: '3', personenzahl_bei_einzug_fundstelle: 'Die Wohnung wird von 3 Personen bezogen.',
    }), {});
    expect(felder.personenzahl_bei_einzug.wert).toBe('3');
    expect(felder.personenzahl_bei_einzug.rechnerisch).toBeNull();
  });

  it('schlaegt ohne Mieter nichts vor', () => {
    const { felder } = baueVorschlag(geprueft({ mieter: 0 }), roh({
      mieter: [], personenzahl_bei_einzug: null, personenzahl_bei_einzug_fundstelle: null,
    }), {});
    expect(felder.personenzahl_bei_einzug.rechnerisch).toBeNull();
  });
});

describe('Die Gegenprobe Vermieter gegen Profil (ADR 0223)', () => {
  const profil = {
    anzeigename: 'Erika und Max Mustermann GbR', vorname: 'Max', nachname: 'Mustermann',
    gesellschaft: { name: 'Erika und Max Mustermann GbR' },
  } as Parameters<typeof vermieterhinweis>[1];

  it('schweigt beim eigenen Vermieter, in jeder Schreibweise', () => {
    expect(vermieterhinweis('Max & Erika Mustermann', profil)).toBeNull();
    expect(vermieterhinweis('Mustermann GbR', profil)).toBeNull();
  });

  it('nennt einen anderen Vermieter und fragt, ob der Mieter noch dort wohnt', () => {
    expect(vermieterhinweis('Erich Vormann', profil)).toEqual({
      feld: 'vermieter',
      gewicht: 'leicht',
      art: 'vertrag_anderer_vermieter',
      herkunft: 'nur_auffaellig',
      // Der gelesene Name ist der Widerspruch, auf den eine Antwort sich bezieht (ADR 0256).
      bezug: 'erich vormann',
      text: 'Dieser Vertrag nennt als Vermieter „Erich Vormann“, Ihr Profil „Erika und Max Mustermann GbR“. '
        + 'Das kann ein früherer Eigentümer sein. Wohnt der Mieter noch dort? '
        + 'Ist er ausgezogen, nutzen Sie ‚Mieter ausgezogen‘.',
    });
  });

  it('schweigt ohne Vermieter oder ohne Profil', () => {
    expect(vermieterhinweis(null, profil)).toBeNull();
    expect(vermieterhinweis('Erich Vormann', null)).toBeNull();
  });
});

describe('Die Gegenprobe haelt die Wortsicherheit gegen SCHWELLE_KLAR (ADR 0223)', () => {
  // Nachgebaut ohne die echten Namen: der Vorname mit drei Lesefehlern, der
  // Familienname richtig, die Wortsicherheit 0,50 wie am 2026-09-29.
  const gesellschaft = {
    anzeigename: 'Erika und Max Beispiel GbR', vorname: 'Lasse', nachname: 'Beispiel',
    gesellschaft: { name: 'Erika und Max Beispiel GbR' },
  } as Parameters<typeof vermieterhinweis>[1];

  it('schweigt beim laufenden eigenen Vertrag, der unsicher gelesen ist', () => {
    expect(vermieterhinweis('Erika + Mcrtu Beispiel', gesellschaft, 0.5)).toBeNull();
  });
  it('gibt den Hinweis, wenn dieselbe Schreibweise klar gelesen ist', () => {
    expect(vermieterhinweis('Erika + Mcrtu Beispiel', gesellschaft, 0.95)?.art).toBe('vertrag_anderer_vermieter');
    expect(vermieterhinweis('Erika + Mcrtu Beispiel', gesellschaft)?.art).toBe('vertrag_anderer_vermieter');
  });
  it('gibt ihn bei einem Voreigentuemer mit anderem Namen auch bei unsicherer Lesung', () => {
    expect(vermieterhinweis('Erich Vormann', gesellschaft, 0.5)?.art).toBe('vertrag_anderer_vermieter');
  });
  it('schweigt bei einem Ehepaar, das die Person des Profils nennt', () => {
    const person = { anzeigename: 'Anna Beispiel', vorname: 'Anna', nachname: 'Beispiel', gesellschaft: null } as
      Parameters<typeof vermieterhinweis>[1];
    expect(vermieterhinweis('Anna und Bernd Beispiel', person, 0.99)).toBeNull();
    expect(vermieterhinweis('Anna Vormann', person, 0.99)?.art).toBe('vertrag_anderer_vermieter');
  });
});

describe('Der Ort mit Stadtteil erreicht die Oberflaeche als Feld (ADR 0223)', () => {
  const HAUS = { id: 'h1', strasse: 'Grünleswiesenstr.', hausnummer: '21', plz: '70619', ort: 'Stuttgart' };

  it('reicht ort_abweichend im Objektvorschlag durch', () => {
    const haus = findeHaus(
      { strasse: 'Grünleswiesenstraße', hausnummer: '21', plz: null, ort: 'Stuttgart-Degerloch' }, [HAUS], { wer: 'Der Vertrag' },
    );
    expect(objektvorschlagAus(haus)).toEqual({
      objekt_id: 'h1',
      grund: 'strasse_und_hausnummer',
      // Nur die Strasse macht ein Haus `ungefaehr` (ADR 0213), und sie ist hier
      // gleich. Bis zum 2026-09-30 war es wahr, und die Oberflaeche erklaerte
      // es mit "Die Straße ist nur fast gleich"; der Ort steht im Satz.
      ungefaehr: false,
      // ADR 0390, Punkt 7: dieselbe Stadt mit Stadtteil ist kein abweichender
      // Ort mehr; bis zum 2026-10-16 stand er hier und im Satz.
      satz: 'Straße und Hausnummer stimmen überein, eine Postleitzahl war nicht gelesen, der Ort ist dieselbe Stadt.',
      ort_abweichend: null,
      // Seit ADR 0228 ebenso die Postleitzahl, hier keine.
      plz_abweichend: null,
    });
  });
  it('setzt ihn sonst auf null, und ohne Haus bleibt der Vorschlag null', () => {
    const haus = findeHaus({ strasse: 'Grünleswiesenstr.', hausnummer: '21', plz: '70619' }, [HAUS], { wer: 'Der Vertrag' });
    expect(objektvorschlagAus(haus)).toMatchObject({ grund: 'strasse_hausnummer_und_plz', ungefaehr: false, ort_abweichend: null });
    expect(objektvorschlagAus(null)).toBeNull();
  });
});

// Issue #653, der Fall vom 2026-10-04 ohne Namen: die Betraege in einer
// eigenen Spalte. Die Verankerung entsteht wie beim Lesen
// (`verankereGelesenes`): die Ausschnitte stehen so nicht auf der Seite, also
// findet der Rueckfall den Wert an seinem einzigen Vorkommen.
describe('Ein Betrag, eine Zeile, im Vorschlag (Issue #653)', () => {
  const seite = [
    '# § 3 Miete', '', '1. Die Miete beträgt monatlich für', '',
    'a) Wohnung', 'b) Garage/Stellplatz', 'c) Einbauküche/Möblierung',
    'd) Heizkosten / Warmwasser-Vorauszahlung',
    'e) sonstige Betriebskosten-Vorauszahlungen (siehe folg. Ziffer 2)', '', 'zusammen', '',
    '780.00 €', '160.00 €', '940.00 €',
  ].join('\n');
  const gelesen: Record<string, unknown> = {
    dokumentart: 'mietvertrag', vermieter: 'Beispiel GbR',
    mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel' }],
    kaltmiete: '780.00', kaltmiete_fundstelle: 'a) Wohnung 780.00 €',
    vorauszahlung_betriebskosten: '160.00', vorauszahlung_betriebskosten_fundstelle: 'b) Garage/Stellplatz 160.00 €',
    vorauszahlung_heizkosten: '940.00', vorauszahlung_heizkosten_fundstelle: 'd) Heizkosten / Warmwasser-Vorauszahlung 940.00 €',
    mietsachen: [{ art: 'garage', betrag: '160.00', fundstelle: 'b) Garage/Stellplatz 160.00 €', bezeichnung: null }],
    gesamtmiete: '1880.00', gesamtmiete_fundstelle: 'zusammen 1880.00 €',
  };
  // Die Gegenrechnung des Laufs, mit ihrem Befund ueber 2.040 gegen 1.880.
  const gegenrechnung = geprueft({
    kaltmieteCent: 78_000, vorauszahlungBetriebskostenCent: 16_000, vorauszahlungHeizkostenCent: 94_000,
    mietsachen: [{ art_code: 'garage', bezeichnung: null, betragCent: 16_000, schluessel: 'mietsache.1' }],
    sonstigeMieteCent: 16_000, sonstigeMieteBezeichnung: null,
    befunde: [{ feld: 'gesamtmiete', gewicht: 'schwer', art: 'vertrag_gesamtmiete', text: 'ergeben zusammen 2040,00 Euro' }],
  });
  const verankerung = verankereGelesenes('mietvertrag', gelesen, [{ markdown: seite }]);

  it('die Verankerung ist die des Laufs: 160 zweimal an derselben Stelle, 1.880 nirgends', () => {
    expect(verankerung.vorauszahlung_betriebskosten.von).toBe(verankerung['mietsache.1'].von);
    expect(verankerung.gesamtmiete.gefunden).toBe(false);
  });

  it('schlaegt 780 und 160 vor, ohne Heizkosten, ohne Garage und ohne die 1.880', () => {
    const v = baueVorschlag(gegenrechnung, gelesen, verankerung, {}, [{ nummer: 2, datei: 'blatt-1', text: seite }]);
    expect(v.felder.kaltmiete_cent.wert).toBe(78_000);
    expect(v.felder.vorauszahlung_betriebskosten_cent.wert).toBe(16_000);
    expect(v.felder.vorauszahlung_heizkosten_cent.wert).toBeNull();
    expect(v.mietsachen).toEqual([]);
    expect(v.befunde.some((b) => b.art === 'vertrag_gesamtmiete')).toBe(false);
    expect(v.befunde.filter((b) => b.art === 'vertrag_betrag_doppelt' || b.art === 'vertrag_betrag_ist_summe')
      .map((b) => [b.art, b.feld])).toEqual([
      ['vertrag_betrag_doppelt', 'mietsache.1'],
      ['vertrag_betrag_doppelt', 'vorauszahlung_betriebskosten'],
      ['vertrag_betrag_ist_summe', 'vorauszahlung_heizkosten'],
    ]);
    // Der Feldabgleich (ADR 0173) bekommt die 940 als gelesen, nicht das leere Feld.
    expect(v.felder.vorauszahlung_heizkosten_cent.gelesen_vor_bereinigung).toBe(94_000);
    expect(v.felder.vorauszahlung_betriebskosten_cent.gelesen_vor_bereinigung).toBeUndefined();
  });
});

// Die Faelle der ersten Durchsicht vom 2026-10-05, je ueber Gegenrechnung,
// Verankerung und Vorschlag wie beim Lesen. Ohne Namen.
describe('Ein Betrag, eine Zeile: was nicht geschehen darf (Durchsicht vom 2026-10-05)', () => {
  const blatt = (z: string[]) => `# Mietvertrag\n\n§ 3 Miete\n\n${z.join('\n')}\n`;
  const lauf = (werte: Record<string, unknown>, text: string) => {
    const r: Record<string, unknown> = {
      dokumentart: 'mietvertrag', vermieter: 'Beispiel GbR',
      mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel' }],
      objekt_strasse: 'Musterweg', objekt_hausnummer: '1', objekt_plz: '12345', objekt_ort: 'Beispielstadt',
      mietbeginn: '2020-01-01', waehrung: 'EUR', mietsachen: [], ...werte,
    };
    const g = pruefeMietvertrag(r as unknown as RohMietvertrag);
    const anker = verankereGelesenes('mietvertrag', r, [{ markdown: text }]);
    return baueVorschlag(g, r, anker, {}, [{ nummer: 1, datei: 'blatt-1', text }]);
  };
  const sache = (art: string, betrag: string, fundstelle: string) => ({ art, betrag, fundstelle, bezeichnung: null });

  it('H: ein Wert mit "EUR" neben einem Blatt mit "€" wird nicht geleert', () => {
    const v = lauf({
      kaltmiete: '600,00 EUR', kaltmiete_fundstelle: 'a) Wohnung 600,00 EUR',
      vorauszahlung_betriebskosten: '150,00 EUR', vorauszahlung_betriebskosten_fundstelle: 'b) Vorauszahlung 150,00 EUR',
    }, blatt(['a) Wohnung', 'b) Vorauszahlung', '', '600,00 €', '150,00 €']));
    expect([v.felder.kaltmiete_cent.wert, v.felder.vorauszahlung_betriebskosten_cent.wert]).toEqual([60_000, 15_000]);
    expect(v.befunde.some((b) => b.art === 'vertrag_betrag_unverankert')).toBe(false);
  });

  it('J: ohne Text der Seiten wird nichts geleert', () => {
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      vorauszahlung_betriebskosten: '150,00', vorauszahlung_betriebskosten_fundstelle: 'BK 150,00',
    }, '');
    expect([v.felder.kaltmiete_cent.wert, v.felder.vorauszahlung_betriebskosten_cent.wert]).toEqual([60_000, 15_000]);
  });

  it('K: Garage und Stellplatz "je 50,00" bleiben beide, mit Hinweis', () => {
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      mietsachen: [sache('garage', '50,00', 'Garage und Stellplatz je 50,00 EUR'), sache('stellplatz', '50,00', 'Garage und Stellplatz je 50,00 EUR')],
    }, blatt(['Miete 600,00 EUR', 'Garage und Stellplatz je 50,00 EUR']));
    expect(v.mietsachen.map((s) => [s.art_code, s.betrag_cent])).toEqual([['garage', 5_000], ['stellplatz', 5_000]]);
    expect(v.befunde.filter((b) => b.art === 'vertrag_betrag_doppelt')).toHaveLength(1);
  });

  it('L: Kaltmiete 0 leert keine Zeile', () => {
    const v = lauf({
      kaltmiete: '0,00', kaltmiete_fundstelle: 'Miete 0,00',
      vorauszahlung_betriebskosten: '100,00', vorauszahlung_betriebskosten_fundstelle: 'BK 100,00',
      vorauszahlung_heizkosten: '50,00', vorauszahlung_heizkosten_fundstelle: 'HK 50,00',
      mietsachen: [sache('garage', '50,00', 'Garage 50,00')],
    }, blatt(['Miete 0,00 EUR', 'BK 100,00 EUR', 'HK 50,00 EUR', 'Garage 50,00 EUR']));
    expect([v.felder.vorauszahlung_betriebskosten_cent.wert, v.felder.vorauszahlung_heizkosten_cent.wert]).toEqual([10_000, 5_000]);
    expect(v.mietsachen.map((s) => s.betrag_cent)).toEqual([5_000]);
    expect(v.befunde.some((b) => b.art === 'vertrag_betrag_ist_summe')).toBe(false);
  });

  it('M: eine Abloese, die zufaellig die Summe ist, bleibt eine Einmalzahlung', () => {
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      vorauszahlung_betriebskosten: '150,00', vorauszahlung_betriebskosten_fundstelle: 'BK 150,00',
      vorauszahlung_heizkosten: '250,00', vorauszahlung_heizkosten_fundstelle: 'HK 250,00',
      mietsachen: [sache('sonstiges', '1.000,00', 'Ablöse Einbauküche 1.000,00 einmalig')],
    }, blatt(['Miete 600,00 EUR', 'BK 150,00 EUR', 'HK 250,00 EUR', 'Ablöse Einbauküche 1.000,00 einmalig']));
    expect(v.befunde.map((b) => b.art)).toContain('vertrag_einmalzahlung');
    expect(v.befunde.some((b) => b.art === 'vertrag_betrag_ist_summe')).toBe(false);
  });

  it('S: Betriebs- und Heizkosten aus derselben Zeile: Betriebskosten behalten den Betrag, gemeinsam', () => {
    const zeile = 'Vorauszahlung Betriebskosten und Heizung 240,00';
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      vorauszahlung_betriebskosten: '240,00', vorauszahlung_betriebskosten_fundstelle: zeile,
      vorauszahlung_heizkosten: '240,00', vorauszahlung_heizkosten_fundstelle: zeile,
    }, blatt(['Miete 600,00 EUR', `${zeile} EUR`]));
    expect([v.felder.vorauszahlung_betriebskosten_cent.wert, v.felder.vorauszahlung_heizkosten_cent.wert]).toEqual([24_000, null]);
    expect(v.felder.vorauszahlung_gemeinsam.wert).toBe('ja');
    expect(v.befunde.filter((b) => b.art === 'vertrag_betrag_doppelt').map((b) => b.feld)).toEqual(['vorauszahlung_heizkosten']);
  });

  it('D: "je 80,00 EUR für Betriebs- und Heizkosten" behaelt beide Betraege, nicht gemeinsam', () => {
    const satz = 'Vorauszahlung je 80,00 EUR für Betriebs- und Heizkosten';
    const v = lauf({
      kaltmiete: '500,00', kaltmiete_fundstelle: 'Miete 500,00',
      vorauszahlung_betriebskosten: '80,00', vorauszahlung_betriebskosten_fundstelle: satz,
      vorauszahlung_heizkosten: '80,00', vorauszahlung_heizkosten_fundstelle: satz,
    }, blatt(['Miete 500,00 EUR', satz]));
    expect([v.felder.vorauszahlung_betriebskosten_cent.wert, v.felder.vorauszahlung_heizkosten_cent.wert]).toEqual([8_000, 8_000]);
    expect(v.felder.vorauszahlung_gemeinsam.wert).toBe('nein');
    expect(v.befunde.filter((b) => b.art === 'vertrag_betrag_doppelt')).toHaveLength(1);
  });

  it('C: 80 und 80 an zwei Stellen bleiben beide, ohne Hinweis', () => {
    const v = lauf({
      kaltmiete: '500,00', kaltmiete_fundstelle: 'Miete 500,00',
      vorauszahlung_betriebskosten: '80,00', vorauszahlung_betriebskosten_fundstelle: 'Betriebskosten 80,00 EUR',
      vorauszahlung_heizkosten: '80,00', vorauszahlung_heizkosten_fundstelle: 'Heizkosten 80,00 EUR',
    }, blatt(['Miete 500,00 EUR', 'Betriebskosten 80,00 EUR', 'Heizkosten 80,00 EUR']));
    expect([v.felder.vorauszahlung_betriebskosten_cent.wert, v.felder.vorauszahlung_heizkosten_cent.wert]).toEqual([8_000, 8_000]);
    expect(v.befunde.some((b) => b.art === 'vertrag_betrag_doppelt')).toBe(false);
  });
});

// ADR 0401, Issue #1145: ein sichtbar leeres Kaestchen schlaegt den Betrag
// daneben. Nachgebaut nach dem Vertrag in Mark aus der Nachpruefung vom
// 2026-10-15 (Vordruck 10/97), ohne Namen und Anschrift: in § 1 "Garage(n) ☐
// Einstellplatz Garten", in § 3 die Betraege getrennt unter den Zeilen.
describe('Ein leeres Kaestchen vor oder hinter der Sache (ADR 0401)', () => {
  const lauf = (werte: Record<string, unknown>, seiten: string[]) => {
    const r: Record<string, unknown> = {
      dokumentart: 'mietvertrag', vermieter: 'Beispiel GbR',
      mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel' }],
      objekt_strasse: 'Musterweg', objekt_hausnummer: '1', objekt_plz: '12345', objekt_ort: 'Beispielstadt',
      mietbeginn: '1998-07-01', waehrung: 'EUR', mietsachen: [], ...werte,
    };
    const g = pruefeMietvertrag(r as unknown as RohMietvertrag);
    const anker = verankereGelesenes('mietvertrag', r, seiten.map((markdown) => ({ markdown })));
    return baueVorschlag(g, r, anker, {}, seiten.map((text, i) => ({ nummer: i + 1, datei: `blatt-${i + 1}`, text })));
  };
  const garage = (betrag: string, fundstelle: string) => ({ art: 'garage', betrag, fundstelle, bezeichnung: null });
  const mietzins = ['# § 3 Mietzins', '', 'Wohnung', '', 'Sonstiges (Garage, Einstellplatz, Garten)', '', 'Heizkosten', '',
    '1.130,00', '', '700,00 DM', '', 'DM', '', '150,00 DM', '', '850,00 DM'].join('\n');

  it('der Fall aus #1145: keine Garage, der Betrag steht als nicht angelegte Sache und als leichter Befund', () => {
    const v = lauf({
      waehrung: 'DM', kaltmiete: '1.130,00', kaltmiete_fundstelle: 'Wohnung 1.130,00',
      mietsachen: [garage('700,00 DM', 'Zeile "Sonstiges (Garage, Einstellplatz, Garten)" im Mietzinsblock: "700,00 DM".')],
    }, [['# 3. Sonstiges', '', 'Garage(n) ☐ Einstellplatz Garten'].join('\n'), mietzins]);
    expect(v.mietsachen).toEqual([]);
    expect(v.mietsachenLeer.map((s) => [s.art_code, s.aus_dm_pfennig])).toEqual([['garage', 70_000]]);
    const b = v.befunde.filter((x) => x.art === 'vertrag_mietsache_kaestchen_leer');
    expect(b.map((x) => [x.feld, x.gewicht])).toEqual([['mietsache.1', 'leicht']]);
    expect(b[0].text).toContain('„Garage(n)“ ist nicht angelegt');
    expect(b[0].text).toContain('700,00 DM');
    // Der Betrag wandert nicht von selbst auf eine andere Zeile (Punkt 3).
    expect(v.felder.kaltmiete_cent.wert).toBeNull();
  });

  it('das Kaestchen vor dem Wort, in Euro', () => {
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      mietsachen: [garage('50,00', 'Garage 50,00')],
    }, ['☐ Garage ☐ Stellplatz ☑ Keller', 'Miete 600,00 EUR\nGarage 50,00 EUR']);
    expect(v.mietsachen).toEqual([]);
    expect(v.mietsachenLeer.map((s) => [s.art_code, s.betrag_cent])).toEqual([['garage', 5_000]]);
    expect(v.befunde.find((x) => x.art === 'vertrag_mietsache_kaestchen_leer')?.text).toContain('50,00 €');
  });

  it('eine angekreuzte Garage mit Betrag geht durch', () => {
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      mietsachen: [garage('50,00', 'Garage 50,00')],
    }, ['☑ Garage(n) ☐ Einstellplatz ☐ Garten', 'Miete 600,00 EUR\nGarage 50,00 EUR']);
    expect(v.mietsachen.map((s) => [s.art_code, s.betrag_cent])).toEqual([['garage', 5_000]]);
    expect(v.mietsachenLeer).toEqual([]);
    expect(v.befunde.some((x) => x.art === 'vertrag_mietsache_kaestchen_leer')).toBe(false);
  });

  it('ein x in der Tabelle und ein Strich ohne Kaestchen lassen die Sache stehen', () => {
    for (const markiert of ['| x | Garage | ☐ | Keller |', 'Garage(n) / Einstellplatz Garten']) {
      const v = lauf({
        kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
        mietsachen: [garage('50,00', 'Garage 50,00')],
      }, [markiert, 'Miete 600,00 EUR\nGarage 50,00 EUR']);
      expect(v.mietsachen.map((s) => s.art_code), markiert).toEqual(['garage']);
    }
  });

  it('ohne Kaestchen bleibt eine Sache mit Betrag eine Sache mit Betrag (Punkt 4)', () => {
    const v = lauf({
      kaltmiete: '600,00', kaltmiete_fundstelle: 'Miete 600,00',
      mietsachen: [garage('50,00', 'Garage 50,00')],
    }, ['Miete 600,00 EUR\nGarage 50,00 EUR']);
    expect(v.mietsachen.map((s) => s.art_code)).toEqual(['garage']);
  });
});
