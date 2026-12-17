// Die eigene Betriebskostenabrechnung, gelesen und gegengerechnet.
//
// Das Blatt ist ein Sperrfach und wird trotzdem gelesen (ADR 0098). Die Proben
// hier gelten dem EINZELNEN Blatt; was sich erst ueber mehrere Blaetter
// desselben Hauses zeigt, prueft praxis.test.ts.

import { describe, expect, it } from 'vitest';
import {
  nutzungszeitraumAus,
  pruefeEigeneAbrechnung,
  zahlungskontoAus,
  type RohEigeneAbrechnung,
  type RohKostenartzeile,
} from '../pruefung.ts';

function zeile(ueber: Partial<RohKostenartzeile> = {}): RohKostenartzeile {
  return {
    kostenart_text: 'Müllbeseitigung',
    gesamtbetrag: '1.284,60',
    schluessel_text: 'Wohnfläche',
    grundanteil_prozent: null,
    bezugsgroesse_gesamt: '340,50 m2',
    bezugsgroesse_einheit: '72,50 m2',
    betrag_einheit: '273,55',
    fundstelle: 'Müllbeseitigung 1.284,60 Wohnfläche 72,50/340,50 273,55',
    ...ueber,
  };
}

/* Ein Haus mit 340,50 m2 und sechs Wohnungen, abgerechnet fuer die Wohnung mit
   72,50 m2. Zwei Kostenarten, 273,55 + 511,00 = 784,55 Euro, davon 600,00
   vorausgezahlt: Nachforderung 184,55. */
function blatt(ueber: Partial<RohEigeneAbrechnung> = {}): RohEigeneAbrechnung {
  return {
    dokumentart: 'eigene_abrechnung',
    anmerkung: null,
    absender: 'Hausverwaltung Beispiel GbR',
    absender_fundstelle: 'Hausverwaltung Beispiel GbR, Teststr. 1',
    objekt_strasse: 'Teststraße',
    objekt_hausnummer: '12',
    objekt_plz: '12345',
    objekt_ort: 'Teststadt',
    anschrift_fundstelle: 'Teststraße 12, 12345 Teststadt',
    einheit_bezeichnung: '2. OG links',
    einheit_fundstelle: 'Wohnung: 2. OG links',
    abrechnungszeitraum_von: '2023-01-01',
    abrechnungszeitraum_bis: '2023-12-31',
    zeitraum_fundstelle: 'Abrechnungszeitraum 01.01.2023 bis 31.12.2023',
    erstellt_am: '2024-06-30',
    gesamtflaeche: '340,50',
    gesamtflaeche_fundstelle: 'Gesamtfläche 340,50 m2',
    gesamt_personen: '11',
    einheiten_gesamt: '6',
    bezugsgroesse_einheit: '72,50',
    vorauszahlung: '600,00',
    vorauszahlung_fundstelle: 'Vorauszahlungen 600,00 EUR',
    saldo: '184,55',
    saldo_fundstelle: 'Nachzahlung 184,55 EUR',
    kostenarten: [
      zeile(),
      zeile({
        kostenart_text: 'Grundsteuer',
        gesamtbetrag: '2.400,00',
        betrag_einheit: '511,00',
        fundstelle: 'Grundsteuer 2.400,00 Wohnfläche 511,00',
      }),
    ],
    co2_menge_kg: null,
    co2_kostenanteil_vermieter: null,
    co2_kostenanteil_mieter: null,
    ...ueber,
  };
}

const schwere = (g: ReturnType<typeof pruefeEigeneAbrechnung>) =>
  g.befunde.filter((b) => b.gewicht === 'schwer').map((b) => b.feld);

describe('Ein vollstaendiges Blatt', () => {
  const g = pruefeEigeneAbrechnung(blatt());

  it('wird als eigene Abrechnung erkannt', () => {
    expect(g.form).toBe('eigene_abrechnung');
    expect(g.istEigeneAbrechnung).toBe(true);
  });

  it('bleibt gesperrt, auch vollstaendig gelesen', () => {
    // Beides zugleich: alle Pflichtangaben da, und nie eine Kostenzeile daraus.
    expect(g.ausgang).toBe('gesperrt');
    expect(g.fehlend).toEqual([]);
  });

  it('gibt die Betraege in Cent', () => {
    expect(g.kostenarten).toHaveLength(2);
    expect(g.kostenarten[0].gesamtCent).toBe(128_460);
    expect(g.kostenarten[0].betragEinheitCent).toBe(27_355);
    expect(g.vorauszahlungCent).toBe(60_000);
    expect(g.saldoCent).toBe(18_455);
  });

  it('gibt Flaechen und Personen in Hundertsteln, die Einheitenzahl aber ganz', () => {
    // Die Falle: euroZuCent rechnet in Hundertstel um, und aus "6 Einheiten"
    // wuerden 600. Fuer eine Anzahl ist das die falsche Skala.
    expect(g.gesamtflaecheHundertstel).toBe(34_050);
    expect(g.bezugsgroesseEinheitHundertstel).toBe(7_250);
    expect(g.gesamtPersonenHundertstel).toBe(1_100);
    expect(g.einheitenGesamt).toBe(6);
  });

  it('behaelt den Schluesseltext woertlich', () => {
    // Nicht gedeutet: die Zuordnung ist nach ADR 0015 ein eigener Schritt.
    expect(g.kostenarten[0].schluesselText).toBe('Wohnfläche');
  });

  it('rechnet den Saldo nach und findet ihn richtig', () => {
    expect(g.saldoprobe).toEqual({
      summeCent: 78_455, erwartetCent: 18_455, genanntCent: 18_455, stimmt: true,
    });
    expect(schwere(g)).toEqual([]);
  });

  it('ist sicher', () => {
    expect(g.konfidenz).toBe(1);
  });
});

describe('Was kein eigenes Blatt ist', () => {
  it('gibt bei einer fremden Art ein leeres Ergebnis', () => {
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'nicht_eigene_abrechnung' }));
    expect(g.istEigeneAbrechnung).toBe(false);
    expect(g.kostenarten).toEqual([]);
    expect(g.konfidenz).toBe(0);
  });

  it('sperrt im Rueckfall bei einer Messdienstabrechnung, ohne zu den Rechnungen zu raten', () => {
    // Die wichtigste der drei Absagen. Die Verwechslung ist im Bestand
    // gemessen, und DIESE Richtung ist die gefaehrliche: eine
    // Messdienstabrechnung traegt Kosten, eine eigene nie. Wer sie hier
    // ablegt, verliert 52 Prozent der umlagefaehigen Jahreskosten.
    //
    // Geaendert mit ADR 0321, Punkt 3 und 4: ohne feste Art (das Textmodell
    // ist ausgefallen) sperrt das Feld weiter, aber der Rat "zu den
    // Rechnungen" haengt jetzt am Absender. Ihn kennt im Rueckfall niemand,
    // und bei der eigenen Abrechnung aus #783 waere der Rat die Doppelbuchung
    // gewesen. Bis zum 2026-10-07 stand hier `toContain('Rechnungen')`.
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'messdienstabrechnung' }));
    expect(g.istEigeneAbrechnung).toBe(false);
    expect(g.befunde[0].text).toContain('Messdienstes');
    expect(g.befunde[0].text).not.toContain('Rechnungen');
    expect(g.befunde[0].text).toContain('Art des Dokuments');
  });

  it('schickt ein unlesbares Blatt zur neuen Aufnahme', () => {
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'unlesbar' }));
    expect(g.befunde[0].text).toContain('schärfere Aufnahme');
  });
});

/* ADR 0321, Punkt 3: steht die Art fest (Textmodell oder Vermieter), weist der
   Fragebogen nicht mehr ab. Der Fall aus #783: die eigene Abrechnung, deren
   Fragebogen dreimal `messdienstabrechnung` sagte, obwohl er den Absender
   richtig als den Vermieter las. */
describe('Mit fester Art (ADR 0321)', () => {
  const vomVermieter = { art: 'eigene_abrechnung', absenderRolle: 'vermieter' } as const;

  it('behaelt die gelesenen Werte, wenn das Feld des Fragebogens anders lautet', () => {
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'messdienstabrechnung' }), vomVermieter);
    expect(g.istEigeneAbrechnung).toBe(true);
    expect(g.kostenarten).toHaveLength(2);
    expect(g.saldoCent).toBe(18_455);
    expect(g.absender).toBe('Hausverwaltung Beispiel GbR');
  });

  it('macht daraus einen leichten Hinweis und keine Sperre', () => {
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'messdienstabrechnung' }), vomVermieter);
    const hinweis = g.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab');
    expect(hinweis).toHaveLength(1);
    expect(hinweis[0].gewicht).toBe('leicht');
    expect(hinweis[0].herkunft).toBe('werte_widersprechen');
    expect(g.befunde.every((b) => !b.text.includes('Rechnungen'))).toBe(true);
    // `gesperrt` ist der Ausgang jeder eigenen Abrechnung (Sperrfach,
    // ADR 0098); entscheidend ist, dass es derselbe ist wie ohne Abweichung.
    expect(g.ausgang).toBe(pruefeEigeneAbrechnung(blatt(), vomVermieter).ausgang);
    expect(g.befunde.filter((b) => b.gewicht === 'schwer')).toEqual([]);
  });

  it('aendert an der Konfidenz nichts', () => {
    // Der Hinweis sagt etwas ueber das eine Feld, nicht darueber, ob die
    // Zahlen zusammenpassen.
    const ohne = pruefeEigeneAbrechnung(blatt(), vomVermieter);
    const mit = pruefeEigeneAbrechnung(blatt({ dokumentart: 'messdienstabrechnung' }), vomVermieter);
    expect(mit.konfidenz).toBe(ohne.konfidenz);
  });

  it('gibt keinen Hinweis, wenn das Feld dieselbe Art nennt', () => {
    const g = pruefeEigeneAbrechnung(blatt(), vomVermieter);
    expect(g.befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(false);
  });

  it('sperrt, wenn das Textmodell einen Messdienst als Absender nennt, und raet zu den Rechnungen', () => {
    // Die gefaehrliche Richtung haelt jetzt der Absender zu. Nur hier steht
    // der Rat: dort wird die Abrechnung als Kostenbeleg gelesen.
    const g = pruefeEigeneAbrechnung(blatt(), { art: 'eigene_abrechnung', absenderRolle: 'messdienst' });
    expect(g.istEigeneAbrechnung).toBe(false);
    expect(g.ausgang).toBe('gesperrt');
    expect(g.kostenarten).toEqual([]);
    expect(g.befunde[0].text).toContain('Rechnungen');
  });

  it('sperrt nicht nach dem Absender, wo das Textmodell nichts zu ihm gesagt hat', () => {
    // Vom Vermieter bestaetigt: die Rolle ist null.
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'messdienstabrechnung' }), {
      art: 'eigene_abrechnung', absenderRolle: null,
    });
    expect(g.istEigeneAbrechnung).toBe(true);
  });

  it('sperrt ein unlesbares Blatt weiter', () => {
    const g = pruefeEigeneAbrechnung(blatt({ dokumentart: 'unlesbar' }), vomVermieter);
    expect(g.istEigeneAbrechnung).toBe(false);
    expect(g.befunde[0].text).toContain('schärfere Aufnahme');
  });
});

describe('Die Proben des einzelnen Blattes', () => {
  it('verlangt einen Absender, weil er der zweite Riegel ist', () => {
    // Ohne ihn ruht das Sperrfach allein auf dem Urteil des Modells ueber die
    // Dokumentart. Eine Sperre mit einem einzigen Riegel.
    const g = pruefeEigeneAbrechnung(blatt({ absender: null }));
    expect(schwere(g)).toContain('absender');
  });

  it('verlangt einen vollstaendigen Abrechnungszeitraum', () => {
    const g = pruefeEigeneAbrechnung(blatt({ abrechnungszeitraum_bis: null }));
    expect(schwere(g)).toContain('abrechnungszeitraum');
  });

  it('faengt einen verdrehten Zeitraum', () => {
    const g = pruefeEigeneAbrechnung(blatt({
      abrechnungszeitraum_von: '2023-12-31', abrechnungszeitraum_bis: '2023-01-01',
    }));
    expect(g.befunde.some((b) => b.text.includes('vor seinem Anfang'))).toBe(true);
  });

  it('verlangt mindestens eine Kostenart', () => {
    const g = pruefeEigeneAbrechnung(blatt({ kostenarten: [] }));
    expect(schwere(g)).toContain('kostenarten');
  });

  // Issue #358: ein Anschreiben zur Abrechnung, mit Anschrift, Datum und einem
  // Betrag im Fliesstext, lief als eigene Abrechnung durch. Ohne Kostenart ist
  // es keine.
  it('haelt ein Blatt ohne jede Kostenart nicht fuer eine eigene Abrechnung', () => {
    expect(pruefeEigeneAbrechnung(blatt({ kostenarten: [] })).istEigeneAbrechnung).toBe(false);
    expect(pruefeEigeneAbrechnung(blatt()).istEigeneAbrechnung).toBe(true);
  });

  it('benennt eine Zeile ohne Bezeichnung mit ihrer Nummer', () => {
    const g = pruefeEigeneAbrechnung(blatt({
      kostenarten: [zeile(), zeile({ kostenart_text: null })],
    }));
    expect(schwere(g)).toContain('kostenart.2');
  });

  it('faengt eine Wohnung, die groesser ist als das ganze Haus', () => {
    // Auf EINEM Blatt gilt das: die dort genannte Gesamtflaeche ist die
    // Grundlage, nach der genau diese Wohnung ihren Anteil bekommt. Ueber
    // mehrere Blaetter hinweg gilt es nicht — objekt.gesamtflaeche_m2 ist die
    // Umlageflaeche und darf kleiner sein als die Summe aller Wohnungen.
    const g = pruefeEigeneAbrechnung(blatt({ bezugsgroesse_einheit: '400,00' }));
    const leichte = g.befunde.filter((b) => b.gewicht === 'leicht').map((b) => b.feld);
    expect(leichte).toContain('bezugsgroesse_einheit');
  });
});

describe('Die Saldoprobe', () => {
  it('schlaegt an, wenn sie nicht aufgeht', () => {
    const g = pruefeEigeneAbrechnung(blatt({ saldo: '200,00' }));
    expect(g.saldoprobe?.stimmt).toBe(false);
    expect(schwere(g)).toContain('saldo');
    expect(g.befunde.find((b) => b.feld === 'saldo')?.text).toContain('184,55');
  });

  it('schweigt, wenn ein Betrag fehlt', () => {
    // Unbeantwortbar ist nicht dasselbe wie falsch. Dieselbe Linie wie in
    // praxis.ts: eine Probe, die in einer bekannten Lage immer anschlaegt,
    // wird ueberlesen.
    const g = pruefeEigeneAbrechnung(blatt({
      kostenarten: [zeile(), zeile({ betrag_einheit: null })],
    }));
    expect(g.saldoprobe).toBeNull();
    expect(schwere(g)).not.toContain('saldo');
  });

  it('schweigt, wenn keine Vorauszahlung ausgewiesen ist', () => {
    const g = pruefeEigeneAbrechnung(blatt({ vorauszahlung: null }));
    expect(g.saldoprobe).toBeNull();
  });
});

describe('Die Vollstaendigkeit', () => {
  it('meldet eine fehlende Pflichtangabe', () => {
    const g = pruefeEigeneAbrechnung(blatt({ objekt_strasse: null }));
    expect(g.ausgang).toBe('unvollstaendig');
    expect(g.fehlend.map((f) => f.feld)).toEqual(['objekt_strasse']);
    expect(schwere(g)).toContain('objekt_strasse');
  });

  it('verlangt den Zeitraum nur vollstaendig', () => {
    // Ein Anfang ohne Ende sagt nicht, in welches Jahr die Praxis gehoert.
    const g = pruefeEigeneAbrechnung(blatt({ abrechnungszeitraum_bis: null }));
    expect(g.fehlend.map((f) => f.feld)).toContain('abrechnungszeitraum');
  });
});

describe('Der geteilte Schluessel', () => {
  it('kommt als Grundanteil in Hundertsteln durch', () => {
    const g = pruefeEigeneAbrechnung(blatt({
      kostenarten: [zeile({
        kostenart_text: 'Heizung',
        schluessel_text: '30 % Grundkosten nach Fläche, 70 % nach Verbrauch',
        grundanteil_prozent: '30',
      })],
    }));
    expect(g.kostenarten[0].grundanteilHundertstel).toBe(3_000);
    expect(g.kostenarten[0].schluesselText)
      .toBe('30 % Grundkosten nach Fläche, 70 % nach Verbrauch');
  });
});

// ADR 0272, Issue #632: beim Mieterwechsel nennt jede Abrechnung den Zeitraum
// ihres Mieters. Nur ein stimmiger wird uebernommen.
describe('Der Nutzungszeitraum', () => {
  it('nimmt einen Teil des Abrechnungszeitraums', () => {
    const g = pruefeEigeneAbrechnung(blatt({
      abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
      nutzungszeitraum_von: '2024-01-01', nutzungszeitraum_bis: '2024-06-30',
    }));
    expect([g.nutzungVon, g.nutzungBis]).toEqual(['2024-01-01', '2024-06-30']);
    expect(g.befunde.map((b) => b.art)).not.toContain('eigene_nutzungszeitraum_unstimmig');
  });

  it('ist leer, wenn keiner dasteht oder er dem Abrechnungszeitraum gleicht', () => {
    expect(nutzungszeitraumAus({
      abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
    })).toEqual({ von: null, bis: null, gelesen: false });
    expect(nutzungszeitraumAus({
      abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
      nutzungszeitraum_von: '2024-01-01', nutzungszeitraum_bis: '2024-12-31',
    })).toEqual({ von: null, bis: null, gelesen: false });
  });

  it('verwirft einen unstimmigen mit leichtem Befund: halb, verdreht, ausserhalb, kein Datum', () => {
    for (const [von, bis] of [
      ['2024-07-01', null], ['2024-09-30', '2024-07-01'], ['2023-12-01', '2024-06-30'], ['2024-02-30', '2024-06-30'],
    ] as const) {
      const g = pruefeEigeneAbrechnung(blatt({
        abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
        nutzungszeitraum_von: von, nutzungszeitraum_bis: bis,
      }));
      expect([g.nutzungVon, g.nutzungBis]).toEqual([null, null]);
      const befund = g.befunde.find((b) => b.art === 'eigene_nutzungszeitraum_unstimmig');
      expect(befund?.gewicht).toBe('leicht');
    }
  });
});


/* ADR 0369, Punkt 4: das Konto des Vermieters, auf das die Mieter zahlen.
   Ein Vorschlag fuer das Profil, nie still gespeichert; deshalb nur mit einer
   IBAN, deren Pruefziffer stimmt. */
describe('Das Konto, auf das die Mieter zahlen (ADR 0369)', () => {
  const konto = {
    zahlungskonto_iban: 'DE02 1203 0000 0000 2020 51',
    zahlungskonto_inhaber: ' Erbengemeinschaft Muster ',
    zahlungskonto_fundstelle: 'Bitte überweisen Sie auf IBAN DE02 1203 0000 0000 2020 51, Inhaber Erbengemeinschaft Muster',
  };

  it('liest IBAN und Inhaber, ohne Leerzeichen und mit Fundstelle', () => {
    expect(zahlungskontoAus(konto)).toEqual({
      iban: 'DE02120300000000202051',
      kontoinhaber: 'Erbengemeinschaft Muster',
      fundstelle: konto.zahlungskonto_fundstelle,
    });
  });

  it('eine IBAN mit falscher Pruefziffer wird nicht vorgeschlagen', () => {
    expect(zahlungskontoAus({ ...konto, zahlungskonto_iban: 'DE03 1203 0000 0000 2020 51' })).toBeNull();
  });

  it('ohne IBAN kein Konto, auch wenn ein Inhaber dasteht', () => {
    expect(zahlungskontoAus({ ...konto, zahlungskonto_iban: null })).toBeNull();
    expect(zahlungskontoAus({})).toBeNull();
  });

  it('ohne Inhaber bleibt er leer und wird nicht aus dem Absender ergaenzt', () => {
    expect(zahlungskontoAus({ ...konto, zahlungskonto_inhaber: '' })?.kontoinhaber).toBeNull();
  });

  it('steht im Ergebnis des Blattes; eine aeltere Lesung ohne die Felder hat keines', () => {
    expect(pruefeEigeneAbrechnung(blatt(konto)).zahlungskonto?.iban).toBe('DE02120300000000202051');
    expect(pruefeEigeneAbrechnung(blatt()).zahlungskonto).toBeNull();
  });
});

/* ADR 0400, Issue #1179 Punkt 2: getrennt genannte Vorauszahlungen liest das
   Modell einzeln, die Summe bildet die Pruefung. Dasselbe Blatt wie oben:
   600,00 vorausgezahlt, hier als 360,00 Betriebskosten und 240,00 Heizkosten. */
describe('Getrennt genannte Vorauszahlungen', () => {
  const teile = [
    { bezeichnung: 'Vorauszahlung Betriebskosten', betrag: '360,00', fundstelle: 'Vorauszahlung Betriebskosten 360,00' },
    { bezeichnung: 'Vorauszahlung Heizkosten', betrag: '240,00', fundstelle: 'Vorauszahlung Heizkosten 240,00' },
  ];

  it('bildet die Vorauszahlung aus den Teilen, wenn keine Summe dasteht', () => {
    const g = pruefeEigeneAbrechnung(blatt({ vorauszahlung: null, vorauszahlung_fundstelle: null, vorauszahlungen: teile }));
    expect(g.vorauszahlungCent).toBe(60_000);
    expect(g.vorauszahlungTeile).toEqual([1, 2]);
    // Die Rechenprobe des Blattes laeuft mit der gebildeten Summe.
    expect(g.saldoprobe?.stimmt).toBe(true);
    expect(schwere(g)).toEqual([]);
  });

  it('nimmt die Summe, die dasteht, und prueft sie an den Teilen', () => {
    const g = pruefeEigeneAbrechnung(blatt({ vorauszahlungen: teile }));
    expect(g.vorauszahlungCent).toBe(60_000);
    expect(g.vorauszahlungTeile).toBeUndefined();
    expect(g.befunde.map((b) => b.art)).not.toContain('eigene_vorauszahlung_teile');
  });

  it('meldet leicht, wenn die Teile nicht die Summe ergeben', () => {
    const g = pruefeEigeneAbrechnung(blatt({ vorauszahlungen: [teile[0], { ...teile[1], betrag: '204,00' }] }));
    const b = g.befunde.find((x) => x.art === 'eigene_vorauszahlung_teile');
    expect(b?.gewicht).toBe('leicht');
    expect(g.vorauszahlungCent).toBe(60_000);
  });

  it('bildet nichts, wenn ein Teil keine Zahl ist', () => {
    const g = pruefeEigeneAbrechnung(blatt({ vorauszahlung: null, vorauszahlungen: [teile[0], { ...teile[1], betrag: 'siehe Anlage' }] }));
    expect(g.vorauszahlungCent).toBeNull();
    expect(g.vorauszahlungTeile).toBeUndefined();
  });

  it('bleibt ohne die Liste, wie es war', () => {
    const g = pruefeEigeneAbrechnung(blatt());
    expect(g.vorauszahlungCent).toBe(60_000);
    expect(g.vorauszahlungTeile).toBeUndefined();
  });
});
