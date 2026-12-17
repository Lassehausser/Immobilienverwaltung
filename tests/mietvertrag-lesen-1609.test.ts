// Mietvertrag lesen nach dem Testlauf „Objekt anlegen“ vom 2026-11-09,
// Issue #1609, ADR 0479 und 0480. Die Faelle der Eigentumswohnung mit
// Garage, des Mietantrags und des Strompreisschreibens, ohne Personenbezug.

import { describe, expect, it } from 'vitest';
import { artNachRegel, verneintDieArt, type Artantwort } from '@/lib/beleg/art';
import {
  befristungAmKaestchen, eigentumswohnungAngekreuzt, einzelneZiffer, istUnterschriftszeile, ortGegenTabelle,
} from '@/lib/beleg/vertragsangaben';
import { andererIstDieSumme } from '@/lib/beleg/zwei-betraege';
import { pruefeMietanpassung, pruefeMietvertrag, type GepruefterMietvertrag, type RohMietanpassung } from '@/lib/beleg/pruefung';
import { sachbetraegeDerStufe } from '@/lib/mietanpassung';
import { baueVorschlag } from '@/lib/server/vertragsvorschlag';
import { ohneWirkung } from '@/lib/server/ablage';

const antwort = (mehr: Partial<Artantwort>): Artantwort => ({
  absender_rolle: 'vermieter', empfaenger_rolle: 'mieter', kostenaufstellung: false, aenderung_ab_stichtag: false,
  objekt_anschrift: null, begruendung: '', dokumentart: 'mietvertrag', ...mehr,
} as Artantwort);

describe('Die Art: Mietantrag und Versorgerschreiben (ADR 0480, Punkt 2)', () => {
  it('ein Mietantrag, den das Modell selbst so nennt, ist kein Mietvertrag', () => {
    expect(artNachRegel(antwort({ begruendung: 'Das Dokument ist ein Mietantrag mit Angaben zur Wohnung und zum Einkommen.' }))).toBe('sonstiges');
    expect(artNachRegel(antwort({ begruendung: 'Es handelt sich nicht um einen unterzeichneten Mietvertrag.' }))).toBe('sonstiges');
  });

  it('ein Strompreisschreiben vom Versorger ist ein Informationsblatt', () => {
    expect(artNachRegel(antwort({ dokumentart: 'mietanpassung', absender_rolle: 'versorger_oder_dienstleister', aenderung_ab_stichtag: true })))
      .toBe('informationsblatt');
  });

  it('laesst einen echten Vertrag und eine echte Mieterhoehung stehen', () => {
    expect(artNachRegel(antwort({ begruendung: 'Mietvertrag ueber Wohnraum, beide Parteien haben unterschrieben; die Selbstauskunft ist Anlage.' })))
      .toBe('mietvertrag');
    expect(artNachRegel(antwort({ dokumentart: 'mietanpassung', begruendung: 'Kein Mietvertrag, sondern ein Erhöhungsschreiben: die Kaltmiete steigt ab dem 01.04.2025.' })))
      .toBe('mietanpassung');
    expect(verneintDieArt('Es ist nicht eine Mieterhöhung, sondern der Mietvertrag.', 'mietvertrag')).toBe(false);
  });

  it('macht die Art am Fragebogen unklar, wenn seine Anmerkung sie verneint (Punkt 3)', () => {
    const g = pruefeMietvertrag({ dokumentart: 'mietvertrag', anmerkung: 'Es handelt sich nicht um einen unterzeichneten Mietvertrag.' } as never);
    expect(g.befunde.find((b) => b.feld === 'dokumentart')).toMatchObject({ gewicht: 'schwer', art: 'fragebogen_art_weicht_ab' });
  });
});

describe('Der Ort folgt der Postleitzahl (ADR 0479, Punkt 1)', () => {
  it('erkennt den Ortsteil hinter dem Ort der Tabelle', () => {
    expect(ortGegenTabelle('Musterstadt - Falschteil', 'Musterstadt')).toEqual({ art: 'ortsteil', ort: 'Musterstadt', ortsteil: 'Falschteil' });
    expect(ortGegenTabelle('Musterstadt OT Nord', 'Musterstadt')).toMatchObject({ art: 'ortsteil', ortsteil: 'Nord' });
    expect(ortGegenTabelle('musterstadt', 'Musterstadt')).toEqual({ art: 'gleich' });
    expect(ortGegenTabelle('Anderswo', 'Musterstadt')).toEqual({ art: 'anders', ort: 'Musterstadt' });
    expect(ortGegenTabelle('Musterstadt', null)).toBeNull();
  });
});

describe('Unterschrift, Ziffer, Kaestchen (ADR 0479, Punkte 2 bis 5)', () => {
  it('eine Unterschriftszeile', () => {
    expect(istUnterschriftszeile('Erika Muster (Mieter/in)')).toBe(true);
    expect(istUnterschriftszeile('Unterschrift Mieter: Erika Muster')).toBe(true);
    expect(istUnterschriftszeile('Frau Erika Muster, wohnhaft in')).toBe(false);
  });

  it('eine einzelne Ziffer ist kein Betrag, ein geschriebener kleiner Betrag schon', () => {
    expect(einzelneZiffer('2', 'Vorauszahlung Heizkosten 2')).toBe(true);
    expect(einzelneZiffer('2,00', 'Vorauszahlung Heizkosten 2')).toBe(true);
    expect(einzelneZiffer('5,00', 'Kabel 5,00 €')).toBe(false);
    expect(einzelneZiffer('190,00', 'Betriebskosten 190,00')).toBe(false);
  });

  it('das Kaestchen der Mietzeit', () => {
    expect(befristungAmKaestchen(['Der Vertrag läuft ☒ auf unbestimmte Zeit ☐ auf die Dauer von ___ Jahren'])).toBe('unbefristet');
    expect(befristungAmKaestchen(['☐ auf unbestimmte Zeit ☒ befristet bis 31.12.2027'])).toBe('befristet');
    expect(befristungAmKaestchen(['auf unbestimmte Zeit'])).toBeNull();
    expect(befristungAmKaestchen(['☒ auf unbestimmte Zeit ☒ befristet'])).toBeNull();
  });

  it('angekreuzte Eigentumswohnung', () => {
    expect(eigentumswohnungAngekreuzt(['☒ Es handelt sich um eine Eigentumswohnung.'])).toBe(true);
    expect(eigentumswohnungAngekreuzt(['☐ Es handelt sich um eine Eigentumswohnung.'])).toBe(false);
  });

  it('die gedruckte Gesamtmiete ist keine Berichtigung (Punkt 6)', () => {
    expect(andererIstDieSumme([19_000, 116_500], 19_000, 116_500)).toBe(true);
    expect(andererIstDieSumme([200_000, 126_000], 200_000, 200_000)).toBe(false);
  });
});

describe('Der Vertrag der Eigentumswohnung mit Garage (Sollwerte)', () => {
  const seite1 = [
    '# Mietvertrag',
    'Mieterin: Erika Muster',
    'Wohnung: Musterweg 1, 12345 Musterstadt - Falschteil',
    '☒ Es handelt sich um eine Eigentumswohnung.',
    '§ 2 Mietzeit: Das Mietverhältnis beginnt am 01.04.2021 und läuft ☒ auf unbestimmte Zeit ☐ auf die Dauer von ____ Jahren.',
    '| Miete Wohnung | 900,00 |',
    '| Garage | 75,00 |',
    '| Vorauszahlung Betriebskosten | 190,00 |',
    '|   | 1.165,00 |',
    '| Vorauszahlung Heizkosten | 2 |',
    'Kaution 1.950,00 €',
  ].join('\n');
  const seite7 = 'Musterstadt, den 01.03.2021\nErika Muster (Mieter/in)';
  const geprueft = {
    form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [], mietbeginn: '2021-04-01', mietende: null,
    wohnflaecheHundertstel: null, kaltmieteCent: 90_000, kaltmieteRechnerischCent: null, vorauszahlungBetriebskostenCent: 19_000,
    vorauszahlungHeizkostenCent: 200, kautionCent: 195_000, mieter: 2, hatUmlagevereinbarung: false, konfidenz: 0.8,
    sonstigeMieteCent: 7_500, sonstigeMieteBezeichnung: null, befunde: [],
  } as unknown as GepruefterMietvertrag;
  const roh = {
    dokumentart: 'mietvertrag', befristung: 'befristet', befristung_fundstelle: '☒ auf die Dauer von', mietbeginn: '2021-04-01',
    objekt_plz: '12345', objekt_ort: 'Musterstadt - Falschteil', anschrift_fundstelle: 'Musterweg 1, 12345 Musterstadt - Falschteil',
    kaltmiete: '900,00', kaltmiete_fundstelle: '| Miete Wohnung | 900,00 |',
    vorauszahlung_betriebskosten: '190,00', vorauszahlung_betriebskosten_fundstelle: '| Vorauszahlung Betriebskosten | 190,00 |',
    vorauszahlung_heizkosten: '2,00', vorauszahlung_heizkosten_fundstelle: '| Vorauszahlung Heizkosten | 2 |',
    mietsachen: [{ art: 'garage', bezeichnung: null, betrag: '75,00', fundstelle: '| Garage | 75,00 |' }],
    kaution: '1.950,00', kaution_fundstelle: 'Kaution 1.950,00 €',
    mieter: [
      { vorname: 'Erika', nachname: 'Muster', fundstelle: 'Mieterin: Erika Muster' },
      { vorname: 'Erika', nachname: 'Muster', fundstelle: 'Erika Muster (Mieter/in)' },
    ],
  };
  const v = baueVorschlag(geprueft, roh, {}, {}, [{ nummer: 1, datei: 'v.pdf', text: seite1 }, { nummer: 7, datei: 'v.pdf', text: seite7 }], {}, 'Musterstadt');

  it('Ort wie in der Tabelle, Eigentumswohnung angekreuzt', () => {
    expect(v.felder.objekt_ort?.wert).toBe('Musterstadt');
    expect(v.felder.eigentumswohnung?.wert).toBe('ja');
  });
  it('eine Mieterin, unbefristet', () => {
    expect(v.mieter).toHaveLength(1);
    expect(v.felder.mieter_anzahl?.wert).toBe(1);
    expect(v.felder.befristung?.wert).toBe('unbefristet');
    expect(v.felder.ende?.wert ?? null).toBeNull();
  });
  it('Kaltmiete 900 €, Vorauszahlung 190 € gemeinsam, keine 2,00 € Heizkosten', () => {
    expect(v.felder.kaltmiete_cent?.wert).toBe(90_000);
    expect(v.felder.vorauszahlung_betriebskosten_cent?.wert).toBe(19_000);
    expect(v.felder.vorauszahlung_heizkosten_cent?.wert ?? null).toBeNull();
    expect(v.felder.vorauszahlung_gemeinsam?.wert).toBe('ja');
    expect(v.befunde.some((b) => b.art === 'vertrag_zwei_betraege')).toBe(false);
    expect(v.befunde.some((b) => b.art === 'vertrag_kaution_hoch')).toBe(false);
  });
});

describe('Kaestchen und Unterschrift ueber die Zeile hinaus (Nachpruefung vom 2026-11-10)', () => {
  // So setzt die Texterkennung das Formular des Laufs: jedes Kaestchen ein
  // eigener Absatz, und unter dem Namen der Unterschrift die Rolle.
  const mietzeit = [
    '1. Das Mietverhältnis beginnt am', '', '1.4.2021', '',
    '☑', '', 'und wird auf unbestimmte Zeit geschlossen.', '',
    '☐', '', 'und wird auf die Dauer von ______ Jahren, also bis ______ geschlossen, weil',
  ].join('\n');

  it('das Kaestchen im eigenen Absatz gilt fuer die Zeile darunter', () => {
    expect(befristungAmKaestchen([mietzeit])).toBe('unbefristet');
    expect(befristungAmKaestchen([mietzeit.replace('☑', '☐').replace('☐\n\nund wird auf die Dauer', '☒\n\nund wird auf die Dauer')])).toBe('befristet');
  });

  it('ein Kaestchen mit eigenem Text auf seiner Zeile gilt nicht fuer die Zeile darunter', () => {
    // Das Kaestchen gehoert zur Garage; die Mietzeit darunter traegt keines.
    expect(befristungAmKaestchen(['☒ Garage\nauf unbestimmte Zeit\n☐ auf die Dauer von ___ Jahren'])).toBeNull();
    // Ein leeres Kaestchen vor einem Absatz ohne Wahl der Mietzeit zaehlt nicht.
    expect(befristungAmKaestchen(['der auf unbestimmte Zeit vermietet ist.\n\n☐\n\nBeide Parteien können eine ordentliche Kündigung'])).toBeNull();
  });

  it('die Rolle in der Zeile unter dem Namen macht ihn zur Unterschrift', () => {
    const seite = 'Unterschrift:\n\n(Vermieter/in)\n\nErika Muster\n(Mieter/in)\n\nMuster\n\nSeite 7 von 8';
    expect(istUnterschriftszeile('Erika Muster', [seite])).toBe(true);
    expect(istUnterschriftszeile('Erika Muster', ['Erika Muster\nMieterin'])).toBe(true);
    expect(istUnterschriftszeile('Erika Muster', ['Erika Muster\n\nUnterschrift des Mieters'])).toBe(true);
    // Eine Beschriftung des Kopfes ist keine Rolle unter einer Unterschrift.
    expect(istUnterschriftszeile('Erika Muster 26.11.1993', ['Erika Muster 26.11.1993\n(Vor- und Zuname) (Geburtsdatum)'])).toBe(false);
    expect(istUnterschriftszeile('Erika Muster', ['Erika Muster\n(Vermieter/in)'])).toBe(false);
    expect(istUnterschriftszeile('Erika Muster', ['Erika Muster\nMieter zahlt die Kaution in drei Raten'])).toBe(false);
    expect(istUnterschriftszeile('Erika Muster', [])).toBe(false);
  });

  it('am Vertrag: eine Mieterin aus dem Kopf, unbefristet', () => {
    const seite1 = ['# Mietvertrag', 'Mieterin: Erika Muster', '§ 2 Mietzeit', mietzeit, '| Miete Wohnung | 900,00 |'].join('\n');
    const seite7 = 'Musterstadt, den 01.03.2021\n\nUnterschrift:\n\n(Vermieter/in)\n\nEva Musterfrau\n(Mieter/in)';
    const geprueft = {
      form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [], mietbeginn: '2021-04-01', mietende: null,
      wohnflaecheHundertstel: null, kaltmieteCent: 90_000, kaltmieteRechnerischCent: null, vorauszahlungBetriebskostenCent: null,
      vorauszahlungHeizkostenCent: null, kautionCent: null, mieter: 2, hatUmlagevereinbarung: false, konfidenz: 0.8,
      sonstigeMieteCent: null, sonstigeMieteBezeichnung: null, befunde: [],
    } as unknown as GepruefterMietvertrag;
    const roh = {
      dokumentart: 'mietvertrag', befristung: 'befristet', befristung_fundstelle: '☐ und wird auf die Dauer von', mietbeginn: '2021-04-01',
      kaltmiete: '900,00', kaltmiete_fundstelle: '| Miete Wohnung | 900,00 |',
      mieter: [
        { vorname: 'Erika', nachname: 'Muster', fundstelle: 'Mieterin: Erika Muster' },
        // Die Unterschrift, gelesen mit einem anderen Vornamen; die Rolle steht eine Zeile tiefer.
        { vorname: 'Eva', nachname: 'Musterfrau', fundstelle: 'Eva Musterfrau' },
      ],
    };
    const v = baueVorschlag(geprueft, roh, {}, {}, [{ nummer: 1, datei: 'v.pdf', text: seite1 }, { nummer: 7, datei: 'v.pdf', text: seite7 }], {});
    expect(v.mieter).toHaveLength(1);
    expect(v.felder.mieter_nachname?.wert).toBe('Muster');
    expect(v.felder.mieter_anzahl?.wert).toBe(1);
    expect(v.felder.befristung?.wert).toBe('unbefristet');
  });
});

describe('Die Garage in der Mieterhoehung (ADR 0479, Punkt 7)', () => {
  const roh = {
    dokumentart: 'mietanpassung', anlass: 'mieterhoehung', gilt_ab: '2025-04-01', schreiben_datum: '2025-01-20',
    kaltmiete_alt: '900,00', kaltmiete_neu: '1.035,00',
    vorauszahlung_betriebskosten_alt: '235,00', vorauszahlung_betriebskosten_neu: '235,00',
    gesamtmiete_alt: '1.210,00', gesamtmiete_neu: '1.355,00',
    mietsachen: [{ art: 'garage', betrag_alt: '75,00', betrag_alt_fundstelle: 'Garage 75,00', betrag_neu: '85,00', fundstelle: 'Garage 85,00' }],
    mieter: [{ vorname: 'Erika', nachname: 'Muster', fundstelle: null }],
  } as unknown as RohMietanpassung;

  it('rechnet die Garage in der Summenprobe mit und haelt sie fest', () => {
    const g = pruefeMietanpassung(roh);
    expect(g.befunde.some((b) => b.art === 'anpassung_gesamtmiete')).toBe(false);
    expect(g.sachen).toEqual([{ art_code: 'garage', alt_cent: 7_500, neu_cent: 8_500 }]);
  });

  it('gibt der Garage des Mietverhaeltnisses den neuen Betrag, wenn es genau eine ist', () => {
    expect(sachbetraegeDerStufe([{ art_code: 'garage', neu_cent: 8_500 }], [{ id: 'g1', art_code: 'garage' }]))
      .toEqual([{ mietsache_id: 'g1', betrag_cent: 8_500 }]);
    expect(sachbetraegeDerStufe([{ art_code: 'garage', neu_cent: 8_500 }], [{ id: 'g1', art_code: 'garage' }, { id: 'g2', art_code: 'garage' }]))
      .toEqual([]);
  });
});

describe('Ablage beim Mietverhaeltnis (ADR 0480, Punkt 6)', () => {
  it('nur fuer ein Dokument ohne Wirkung', () => {
    expect(ohneWirkung('sonstiges')).toBe(true);
    expect(ohneWirkung('informationsblatt')).toBe(true);
    expect(ohneWirkung('mietvertrag')).toBe(false);
    expect(ohneWirkung('rechnung')).toBe(false);
    expect(ohneWirkung(null)).toBe(false);
  });
});
