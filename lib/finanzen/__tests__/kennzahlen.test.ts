// Die Finanzkennzahlen, von Hand nachgerechnet. ADR 0109.
//
// Ein Haus mit zwei Wohnungen, Kalenderjahr 2025, ein Darlehen. Jede Zahl
// unten ist auf dem Papier gerechnet und nicht aus dem Modul abgeschrieben.

import { describe, expect, it } from 'vitest';
import {
  kennzahlenAus, rechneObjekt, summiereBasis, summiereMonate, summiereVerlauf,
  type Finanzeingabe,
} from '../kennzahlen';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

/** Zwei Wohnungen, ganzjaehrig vermietet, 800 und 600 Euro kalt, je 200 Euro Vorauszahlung. */
function haus(): Finanzeingabe {
  return {
    zeitraum: JAHR,
    einheiten: [
      { id: 'eg', wohnflaecheZehntel: 800 },
      { id: 'og', wohnflaecheZehntel: 600 },
    ],
    mietverhaeltnisse: [
      {
        id: 'mv-eg', einheitId: 'eg', von: '2020-01-01', bis: '9999-12-31',
        kaltmieten: [{ abTag: '2020-01-01', betragCent: 80_000 }],
        vorauszahlungen: [{ abTag: '2020-01-01', betragCent: 20_000 }],
      },
      {
        id: 'mv-og', einheitId: 'og', von: '2021-06-01', bis: '9999-12-31',
        kaltmieten: [{ abTag: '2021-06-01', betragCent: 60_000 }],
        vorauszahlungen: [{ abTag: '2021-06-01', betragCent: 20_000 }],
      },
    ],
    zahlungen: [],
    kosten: [
      { bezeichnung: 'Hauswart', betragCent: 120_000, umlagefaehig: true },
      { bezeichnung: 'Instandhaltung', betragCent: 300_000, umlagefaehig: false },
      { bezeichnung: 'Hauswart', betragCent: 30_000, umlagefaehig: true },
    ],
    anschaffung: { kaufpreisCent: 30_000_000, nebenkostenCent: 3_000_000, gekauftAm: '2020-01-01' },
    darlehen: [],
  };
}

describe('rechneObjekt: die Einnahmenseite', () => {
  it('summiert Kaltmiete und Vorauszahlung ueber das Jahr', () => {
    const k = rechneObjekt(haus()).kennzahlen;
    // 12 x 800 + 12 x 600 = 16.800 Euro kalt, 12 x 400 = 4.800 Euro Vorauszahlung.
    expect(k.sollKaltmieteCent).toBe(1_680_000);
    expect(k.sollVorauszahlungCent).toBe(480_000);
    expect(k.sollGesamtCent).toBe(2_160_000);
    expect(k.mieteBekannt).toBe(true);
    expect(k.monatsmieteAktuellCent).toBe(140_000);
  });

  it('rechnet einen Einzug mitten im Jahr anteilig', () => {
    const e = haus();
    e.mietverhaeltnisse[1].von = '2025-07-01';
    e.mietverhaeltnisse[1].kaltmieten = [{ abTag: '2025-07-01', betragCent: 60_000 }];
    e.mietverhaeltnisse[1].vorauszahlungen = [{ abTag: '2025-07-01', betragCent: 20_000 }];
    const k = rechneObjekt(e).kennzahlen;
    // 12 x 800 + 6 x 600 = 13.200 Euro.
    expect(k.sollKaltmieteCent).toBe(1_320_000);
    // Die OG stand 181 Tage leer (Januar bis Juni 2025).
    expect(k.leerstandstage).toBe(181);
    expect(k.einheitentage).toBe(730);
    // 181 / 730 = 24,79 Prozent, abgeschnitten.
    expect(k.leerstandsquoteHundertstel).toBe(2479);
  });

  it('meldet eine fehlende Mietstufe als unbekannt und nicht als null Euro', () => {
    const e = haus();
    e.mietverhaeltnisse[1].kaltmieten = [];
    const k = rechneObjekt(e).kennzahlen;
    expect(k.mieteBekannt).toBe(false);
    expect(k.sollKaltmieteCent).toBe(960_000);
  });

  it('zaehlt eingegangene Zahlungen nur im Zeitraum', () => {
    const e = haus();
    e.zahlungen = [
      { tag: '2025-03-01', betragCent: 100_000 },
      { tag: '2025-04-01', betragCent: 100_000 },
      { tag: '2024-12-31', betragCent: 999 },
    ];
    const k = rechneObjekt(e).kennzahlen;
    expect(k.istCent).toBe(200_000);
    expect(k.zahlungenErfasst).toBe(true);
  });

  /* `zahlungenMonatlich` entscheidet, ob die Oberflaeche ueberhaupt Ist-Saeulen
     je Monat zeichnet. Bis zum 2026-09-22 war es ungeprueft und wurde aus der
     Zahl der verschiedenen Tage geschlossen -- eine Naeherung, die im
     gemischten Fall danebenliegt. → Issue #325, ADR 0157 */
  describe('Ob sich ueberhaupt etwas ueber Monate sagen laesst', () => {
    it('sagt nein bei einer bestaetigten Jahressumme', () => {
      const e = haus();
      e.zahlungen = [{ tag: '2025-12-31', betragCent: 1_200_000 }];
      expect(rechneObjekt(e).kennzahlen.zahlungenMonatlich).toBe(false);
    });

    it('sagt ja bei Einzelzahlungen', () => {
      const e = haus();
      e.zahlungen = [
        { tag: '2025-03-01', betragCent: 100_000, einzeln: true },
        { tag: '2025-04-01', betragCent: 100_000, einzeln: true },
      ];
      expect(rechneObjekt(e).kennzahlen.zahlungenMonatlich).toBe(true);
    });

    it('sagt ja schon bei einer einzigen Einzelzahlung', () => {
      // Eine einzelne Zahlung an einem Tag ist eine Aussage ueber diesen Tag.
      // Die alte Naeherung sagte hier nein, weil es nur ein Tag war.
      const e = haus();
      e.zahlungen = [{ tag: '2025-03-01', betragCent: 100_000, einzeln: true }];
      expect(rechneObjekt(e).kennzahlen.zahlungenMonatlich).toBe(true);
    });

    it('sagt nein bei zwei bestaetigten Summen an verschiedenen Tagen', () => {
      /* Der Fall, an dem die alte Naeherung zerbrach: zwei Tage, also hiess
         es "monatlich" -- und das Diagramm zeichnete zwoelf Saeulen, von denen
         zehn nichts messen. */
      const e = haus();
      e.zahlungen = [
        { tag: '2025-06-30', betragCent: 600_000 },
        { tag: '2025-12-31', betragCent: 600_000 },
      ];
      expect(rechneObjekt(e).kennzahlen.zahlungenMonatlich).toBe(false);
    });

    it('sagt nein, wenn gar nichts erfasst ist', () => {
      expect(rechneObjekt(haus()).kennzahlen.zahlungenMonatlich).toBe(false);
    });

    it('fehlendes `einzeln` heisst nein, nicht ja', () => {
      /* Die vorsichtige Lesart. Der umgekehrte Vorbelegungswert liesse eine
         vergessene Angabe Saeulen zeichnen, die nichts messen. */
      const e = haus();
      e.zahlungen = [{ tag: '2025-03-01', betragCent: 100_000 }];
      expect(rechneObjekt(e).kennzahlen.zahlungenMonatlich).toBe(false);
    });
  });

  it('sagt, wenn keine Zahlung erfasst ist', () => {
    expect(rechneObjekt(haus()).kennzahlen.zahlungenErfasst).toBe(false);
  });

  /* #1178, Punkt 1: die Differenz kommt vom Server, die Oberflaeche rechnet sie nicht. */
  /* Seit ADR 0399, Punkt 4 (Regel 5: neue Entscheidung, keine
     Testanpassung) steht eine bestaetigte Summe nur dann gegen Kaltmiete und
     Vorauszahlung, wenn sie die Miete ist (`umfang: 'miete'`); die
     Vorauszahlung aus dem Schritt Kosten steht nur gegen die Vorauszahlung.
     Die Faelle dieses und der beiden folgenden Bloecke meinen die ganze
     Miete und tragen deshalb seit dem 2026-10-18 `umfang: 'miete'`. */
  describe('die Abweichung vom Soll', () => {
    it('ist Eingegangen abzueglich Soll, unter null fehlt Geld', () => {
      const e = haus();
      e.zahlungen = [{ tag: '2025-03-01', betragCent: 2_000_000, umfang: 'miete' }];
      const k = rechneObjekt(e).kennzahlen;
      // 20.000 Euro eingegangen, 21.600 Euro Soll.
      expect(k.abweichungVomSollCent).toBe(-160_000);
    });

    it('ist ueber null, wenn mehr eingegangen ist', () => {
      const e = haus();
      e.zahlungen = [{ tag: '2025-03-01', betragCent: 2_200_000, umfang: 'miete' }];
      expect(rechneObjekt(e).kennzahlen.abweichungVomSollCent).toBe(40_000);
    });

    it('ist null und nicht 0, solange keine Zahlung erfasst ist', () => {
      expect(rechneObjekt(haus()).kennzahlen.abweichungVomSollCent).toBeNull();
    });

    /* Bis zum 2026-10-18 hiess dieser Fall „folgt ueber mehrere Haeuser aus
       den Summen“ und erwartete 20.000 Euro Ist gegen 43.200 Euro Soll beider
       Haeuser, obwohl Haus B keine Zahlung hat. Das war der Fehler aus der
       Durchsicht von #1222; ADR 0393, Punkt 4, hat neu entschieden (Regel 5:
       neue Entscheidung, keine Testanpassung). */
    it('zaehlt ueber mehrere Haeuser nur die Haeuser mit erfassten Zahlungen', () => {
      const a = haus();
      a.zahlungen = [{ tag: '2025-03-01', betragCent: 2_000_000, umfang: 'miete' }];
      const b = haus();
      const gesamt = kennzahlenAus(summiereBasis([rechneObjekt(a).kennzahlen, rechneObjekt(b).kennzahlen]));
      // 20.000 Euro eingegangen gegen 21.600 Euro Soll von Haus A; Haus B zieht nichts ab.
      expect(gesamt.abweichungVomSollCent).toBe(-160_000);
      expect(gesamt.sollBisHeuteCent).toBe(2_160_000);
      // Kaltmiete und Soll gesamt bleiben die Summe beider Haeuser.
      expect(gesamt.sollGesamtCent).toBe(4_320_000);
    });

    it('steht voll bezahlt neben einem Haus ohne Zahlungen auf null und nicht unter Soll', () => {
      const a = haus();
      a.zahlungen = [{ tag: '2025-12-31', betragCent: 2_160_000, umfang: 'miete' }];
      const b = haus();
      b.mietverhaeltnisse[0].kaltmieten = [{ abTag: '2020-01-01', betragCent: 100_000 }];
      const gesamt = kennzahlenAus(summiereBasis([rechneObjekt(a).kennzahlen, rechneObjekt(b).kennzahlen]));
      expect(gesamt.abweichungVomSollCent).toBe(0);
    });

    it('ist ueber mehrere Haeuser die Summe der Abweichungen', () => {
      const a = haus();
      a.zahlungen = [{ tag: '2025-03-01', betragCent: 2_000_000, umfang: 'miete' }];
      const b = haus();
      b.zahlungen = [{ tag: '2025-03-01', betragCent: 2_200_000, umfang: 'miete' }];
      const gesamt = kennzahlenAus(summiereBasis([rechneObjekt(a).kennzahlen, rechneObjekt(b).kennzahlen]));
      expect(gesamt.abweichungVomSollCent).toBe(-160_000 + 40_000);
      expect(gesamt.sollBisHeuteCent).toBe(4_320_000);
    });

    it('bleibt ueber mehrere Haeuser null, solange keines Zahlungen hat', () => {
      const gesamt = kennzahlenAus(summiereBasis([rechneObjekt(haus()).kennzahlen, rechneObjekt(haus()).kennzahlen]));
      expect(gesamt.abweichungVomSollCent).toBeNull();
      expect(gesamt.sollBisHeuteCent).toBeNull();
      expect(kennzahlenAus(summiereBasis([])).abweichungVomSollCent).toBeNull();
    });
  });

  /* ADR 0393: verglichen wird mit dem Soll der begonnenen Monate bis heute,
     nicht tagesgenau. Das Haus hat 1.800 Euro Soll je Monat (800 + 200 und
     600 + 200). */
  describe('die Abweichung im laufenden Jahr', () => {
    /** Zehn Monatszahlungen von 1.800 Euro, je am Ersten, Januar bis Oktober. */
    function puenktlichBisOktober(): Finanzeingabe {
      const e = haus();
      e.zahlungen = Array.from({ length: 10 }, (_, i) => ({
        tag: `2025-${String(i + 1).padStart(2, '0')}-01`, betragCent: 180_000, einzeln: true,
      }));
      return e;
    }

    it('steht Mitte Oktober bei puenktlicher Zahlung auf null', () => {
      const e = puenktlichBisOktober();
      e.heute = '2025-10-15';
      const k = rechneObjekt(e).kennzahlen;
      expect(k.sollBisHeuteCent).toBe(1_800_000);
      expect(k.abweichungVomSollCent).toBe(0);
    });

    it('zaehlt den laufenden Monat ganz, schon am Ersten und noch am Letzten', () => {
      const e = puenktlichBisOktober();
      e.heute = '2025-10-01';
      expect(rechneObjekt(e).kennzahlen.abweichungVomSollCent).toBe(0);
      e.heute = '2025-10-31';
      expect(rechneObjekt(e).kennzahlen.abweichungVomSollCent).toBe(0);
    });

    it('sagt Mitte Oktober, was fehlt, wenn die Oktobermiete fehlt', () => {
      const e = puenktlichBisOktober();
      e.zahlungen.pop();
      e.heute = '2025-10-15';
      expect(rechneObjekt(e).kennzahlen.abweichungVomSollCent).toBe(-180_000);
    });

    it('laesst Kaltmiete, Soll gesamt und die Monatsreihe beim ganzen Jahr', () => {
      const e = puenktlichBisOktober();
      e.heute = '2025-10-15';
      const r = rechneObjekt(e);
      expect(r.kennzahlen.sollKaltmieteCent).toBe(1_680_000);
      expect(r.kennzahlen.sollGesamtCent).toBe(2_160_000);
      expect(r.monate).toHaveLength(12);
      const ohneHeute = rechneObjekt(puenktlichBisOktober());
      expect(r.kennzahlen.cashflowCent).toBe(ohneHeute.kennzahlen.cashflowCent);
      expect(r.kennzahlen.nettomietrenditeHundertstel).toBe(ohneHeute.kennzahlen.nettomietrenditeHundertstel);
    });

    it('ist die Summe der Monatsreihe bis zum laufenden Monat, auch bei einem Einzug mitten im Monat', () => {
      const e = puenktlichBisOktober();
      e.mietverhaeltnisse[1].von = '2025-10-16';
      e.mietverhaeltnisse[1].kaltmieten = [{ abTag: '2025-10-16', betragCent: 60_000 }];
      e.mietverhaeltnisse[1].vorauszahlungen = [{ abTag: '2025-10-16', betragCent: 20_000 }];
      e.heute = '2025-10-20';
      const r = rechneObjekt(e);
      const bisOktober = r.monate.slice(0, 10).reduce((s, m) => s + m.sollCent, 0);
      expect(r.kennzahlen.sollBisHeuteCent).toBe(bisOktober);
      // Neun Monate nur EG (9 x 1.000 Euro), im Oktober EG ganz und OG ab dem 16.: 800 Euro x 16/31, aufgerundet.
      expect(bisOktober).toBe(9 * 100_000 + 100_000 + 41_291);
    });

    it('zaehlt bei einem Wirtschaftsjahr ab dem 15. den ersten, kurzen Monat erst ab seinem Beginn', () => {
      const e = haus();
      e.zeitraum = { von: '2025-07-15', bis: '2026-07-14' };
      e.zahlungen = [{ tag: '2025-07-20', betragCent: 1, umfang: 'miete' }];
      e.heute = '2025-07-20';
      const r = rechneObjekt(e);
      expect(r.kennzahlen.sollBisHeuteCent).toBe(r.monate[0].sollCent);
      expect(r.monate[0].monat).toBe('2025-07');
      // Der kurze erste Monat vom 15. bis 31.07., 17 von 31 Tagen, jede Stufe
      // fuer sich aufgerundet: 800 -> 438,71, 200 -> 109,68, 600 -> 329,04, 200 -> 109,68 Euro.
      expect(r.kennzahlen.sollBisHeuteCent).toBe(43_871 + 10_968 + 32_904 + 10_968);
    });

    it('hat vor dem Beginn eines Wirtschaftsjahres ab dem 15. im selben Monat noch kein Soll', () => {
      const e = haus();
      e.zeitraum = { von: '2025-07-15', bis: '2026-07-14' };
      e.zahlungen = [{ tag: '2025-07-15', betragCent: 1, umfang: 'miete' }];
      e.heute = '2025-07-10';
      expect(rechneObjekt(e).kennzahlen.sollBisHeuteCent).toBe(0);
    });
  });

  describe('die Abweichung in einem abgeschlossenen und in einem kuenftigen Zeitraum', () => {
    it('zaehlt bei einem abgeschlossenen Jahr das Soll des ganzen Jahres', () => {
      const e = haus();
      e.zahlungen = [{ tag: '2025-03-01', betragCent: 2_000_000, umfang: 'miete' }];
      e.heute = '2026-03-01';
      const k = rechneObjekt(e).kennzahlen;
      expect(k.sollBisHeuteCent).toBe(k.sollGesamtCent);
      expect(k.abweichungVomSollCent).toBe(-160_000);
    });

    it('rechnet ohne heute wie ein abgeschlossenes Jahr', () => {
      const e = haus();
      e.zahlungen = [{ tag: '2025-03-01', betragCent: 2_000_000, umfang: 'miete' }];
      const mit = { ...e, heute: '2025-12-31' };
      expect(rechneObjekt(e).kennzahlen.abweichungVomSollCent).toBe(rechneObjekt(mit).kennzahlen.abweichungVomSollCent);
    });

    it('hat bei einem Zeitraum nach heute kein Soll bis heute', () => {
      const e = haus();
      e.zahlungen = [{ tag: '2025-01-05', betragCent: 50_000, umfang: 'miete' }];
      e.heute = '2024-12-31';
      const k = rechneObjekt(e).kennzahlen;
      expect(k.sollBisHeuteCent).toBe(0);
      expect(k.abweichungVomSollCent).toBe(50_000);
    });

    it('bleibt null ohne Zahlung, auch im laufenden Jahr', () => {
      const e = haus();
      e.heute = '2025-06-15';
      const k = rechneObjekt(e).kennzahlen;
      expect(k.abweichungVomSollCent).toBeNull();
      expect(k.sollBisHeuteCent).toBeNull();
    });
  });

  it('teilt das Soll auf zwoelf Monate', () => {
    const { monate } = rechneObjekt(haus());
    expect(monate).toHaveLength(12);
    expect(monate[0].monat).toBe('2025-01');
    expect(monate[0].sollCent).toBe(180_000);
    expect(monate.reduce((s, m) => s + m.sollCent, 0)).toBe(2_160_000);
  });
});

describe('rechneObjekt: die Kostenseite', () => {
  it('trennt umlagefaehige von nicht umlagefaehigen Kosten und fasst Arten zusammen', () => {
    const r = rechneObjekt(haus());
    expect(r.kennzahlen.kostenGesamtCent).toBe(450_000);
    expect(r.kennzahlen.kostenUmlagefaehigCent).toBe(150_000);
    expect(r.kennzahlen.kostenNichtUmlagefaehigCent).toBe(300_000);
    // Ohne Leerstand traegt der Vermieter genau die nicht umlagefaehigen.
    expect(r.kennzahlen.leerstandsanteilCent).toBe(0);
    expect(r.kennzahlen.vermieterkostenCent).toBe(300_000);
    expect(r.kennzahlen.nettoMietertragCent).toBe(1_380_000);
    expect(r.kostenNachArt).toEqual([
      { bezeichnung: 'Instandhaltung', betragCent: 300_000, umlagefaehig: false },
      { bezeichnung: 'Hauswart', betragCent: 150_000, umlagefaehig: true },
    ]);
  });

  /* ADR 0254, Festlegung nach der Durchsicht (B2): eine Zeile ohne
     Verteilerschluessel ist noch nicht verteilt. Sie steht in den Kosten
     insgesamt und in einer eigenen Summe, aber in keiner Kennzahl, die vom
     Vermieteranteil abhaengt. Nachgerechnet: dieselben Zahlen wie oben, nur
     die Gesamtkosten und die neue Summe wachsen um 500 Euro. */
  it('fuehrt Kosten ohne Schluessel als dritte Klasse, ohne Vermieterkosten und Ertrag zu aendern', () => {
    const e = haus();
    e.kosten.push(
      { bezeichnung: 'Grundsteuer', betragCent: 40_000, umlagefaehig: null },
      { bezeichnung: 'Grundsteuer', betragCent: 10_000, umlagefaehig: null },
    );
    const r = rechneObjekt(e);
    expect(r.kennzahlen.kostenGesamtCent).toBe(500_000);
    expect(r.kennzahlen.kostenUmlagefaehigCent).toBe(150_000);
    expect(r.kennzahlen.kostenNichtUmlagefaehigCent).toBe(300_000);
    expect(r.kennzahlen.kostenNochNichtVerteiltCent).toBe(50_000);
    expect(r.kennzahlen.kostenNochNichtVerteiltZeilen).toBe(2);
    expect(r.kennzahlen.vermieterkostenCent).toBe(300_000);
    expect(r.kennzahlen.nettoMietertragCent).toBe(1_380_000);
    expect(r.kostenNachArt).toContainEqual({ bezeichnung: 'Grundsteuer', betragCent: 50_000, umlagefaehig: null });
    const summe = summiereBasis([r.kennzahlen, r.kennzahlen]);
    expect(summe.kostenNochNichtVerteiltCent).toBe(100_000);
    expect(summe.kostenNochNichtVerteiltZeilen).toBe(4);
  });

  it('rechnet den Leerstandsanteil der umlagefaehigen Kosten nach Tagen', () => {
    const e = haus();
    e.mietverhaeltnisse[1].von = '2025-07-01';
    const k = rechneObjekt(e).kennzahlen;
    // 1.500 Euro x 181 / 730 = 371,91 Euro, abgeschnitten.
    expect(k.leerstandsanteilCent).toBe(37_191);
    expect(k.vermieterkostenCent).toBe(337_191);
  });
});

describe('rechneObjekt: Rendite und Faktor', () => {
  it('rechnet Brutto- und Nettomietrendite und den Kaufpreisfaktor', () => {
    const k = rechneObjekt(haus()).kennzahlen;
    // 16.800 / 300.000 = 5,6 Prozent.
    expect(k.bruttomietrenditeHundertstel).toBe(560);
    // 13.800 / 330.000 = 4,1818 Prozent.
    expect(k.nettomietrenditeHundertstel).toBe(418);
    // 300.000 / 16.800 = 17,857, in Zehnteln 178.
    expect(k.kaufpreisfaktorZehntel).toBe(178);
    // 1.400 Euro auf 140 m² = 10 Euro je m².
    expect(k.mieteJeQmMonatCent).toBe(1_000);
    // 3.000 / 16.800 = 17,85 Prozent.
    expect(k.kostenquoteHundertstel).toBe(1785);
  });

  it('laesst die Renditen offen, wenn der Kaufpreis fehlt', () => {
    const e = haus();
    e.anschaffung = null;
    const k = rechneObjekt(e).kennzahlen;
    expect(k.kaufpreisCent).toBeNull();
    expect(k.bruttomietrenditeHundertstel).toBeNull();
    expect(k.nettomietrenditeHundertstel).toBeNull();
    expect(k.eigenkapitalCent).toBeNull();
    expect(k.eigenkapitalrenditeHundertstel).toBeNull();
    expect(k.kaufpreisfaktorZehntel).toBeNull();
  });

  /* ADR 0318, Punkt 6: fehlt eine Kaltmiete, rechnen die Finanzen nicht mit 0.
     Das Soll laesst das Mietverhaeltnis aus (`mieteBekannt` falsch), und jede
     Verhaeltniszahl, die aus der Kaltmiete folgt, bleibt leer -- wie beim
     fehlenden Kaufpreis. Beleihung und Leerstand haengen nicht an ihr. */
  it('laesst die Verhaeltniszahlen aus der Kaltmiete offen, wenn eine fehlt', () => {
    const e = haus();
    e.mietverhaeltnisse[1].kaltmieten = [];
    e.darlehen = [{
      id: 'd', bezeichnung: 'Bank', darlehenssummeCent: 10_000_000, auszahlungAm: '2020-01-01',
      zinsHundertstel: 300, rateMonatCent: 50_000, restschuldCent: 9_000_000, restschuldAm: '2025-01-01',
      zinsbindungBis: null,
    }];
    const k = rechneObjekt(e).kennzahlen;
    expect(k.mieteBekannt).toBe(false);
    expect(k.sollKaltmieteCent).toBe(960_000);
    expect(k.bruttomietrenditeHundertstel).toBeNull();
    expect(k.nettomietrenditeHundertstel).toBeNull();
    expect(k.eigenkapitalrenditeHundertstel).toBeNull();
    expect(k.gesamtrenditeHundertstel).toBeNull();
    expect(k.kaufpreisfaktorZehntel).toBeNull();
    expect(k.schuldendienstdeckungHundertstel).toBeNull();
    expect(k.kostenquoteHundertstel).toBeNull();
    expect(k.mieteJeQmMonatCent).toBeNull();
    // Was nicht an der Miete haengt, bleibt.
    expect(k.beleihungHundertstel).not.toBeNull();
    expect(k.eigenkapitalCent).not.toBeNull();
    expect(k.leerstandsquoteHundertstel).toBe(0);
  });

  it('rechnet mit einer angegebenen Kaltmiete von 0, sie fehlt nicht', () => {
    const e = haus();
    e.mietverhaeltnisse[1].kaltmieten = [{ abTag: '2021-06-01', betragCent: 0 }];
    const k = rechneObjekt(e).kennzahlen;
    expect(k.mieteBekannt).toBe(true);
    // 9.600 / 300.000 = 3,2 Prozent.
    expect(k.bruttomietrenditeHundertstel).toBe(320);
  });

  it('laesst auch die Summe ueber alle Haeuser offen, wenn bei einem eine Kaltmiete fehlt', () => {
    const a = rechneObjekt(haus());
    const ohne = haus();
    ohne.mietverhaeltnisse[0].kaltmieten = [];
    const b = rechneObjekt(ohne);
    const gesamt = kennzahlenAus(summiereBasis([a.kennzahlen, b.kennzahlen]));
    expect(gesamt.mieteBekannt).toBe(false);
    expect(gesamt.bruttomietrenditeHundertstel).toBeNull();
    expect(a.kennzahlen.bruttomietrenditeHundertstel).toBe(560);
  });

  it('rechnet die Eigenkapitalrendite ohne Darlehen auf das ganze Kapital', () => {
    const k = rechneObjekt(haus()).kennzahlen;
    expect(k.eigenkapitalCent).toBe(33_000_000);
    expect(k.cashflowCent).toBe(1_380_000);
    expect(k.eigenkapitalrenditeHundertstel).toBe(418);
    expect(k.gesamtrenditeHundertstel).toBe(418);
    expect(k.schuldendienstdeckungHundertstel).toBeNull();
  });
});

describe('rechneObjekt: das Darlehen', () => {
  function mitDarlehen(): Finanzeingabe {
    const e = haus();
    e.darlehen = [{
      id: 'd1', bezeichnung: 'Hausbank',
      darlehenssummeCent: 24_000_000, auszahlungAm: '2020-01-01',
      zinsHundertstel: 300, rateMonatCent: 100_000,
      restschuldCent: 20_000_000, restschuldAm: '2024-12-31',
      zinsbindungBis: '2030-01-01',
    }];
    return e;
  }

  it('rechnet Zins und Tilgung vom Stichtag aus vorwaerts, Monat fuer Monat', () => {
    const r = rechneObjekt(mitDarlehen());
    const d = r.darlehen[0];
    expect(d.laeuft).toBe(true);
    expect(d.restschuldAnfangCent).toBe(20_000_000);
    // Erster Monat: 200.000 x 3 % / 12 = 500 Euro Zins, 500 Euro Tilgung.
    // Ueber zwoelf Monate sinkt der Zins leicht; die Summe der Raten ist
    // 12.000 Euro, und Zins plus Tilgung ist genau das.
    expect(d.kapitaldienstCent).toBe(1_200_000);
    expect(d.zinsCent + d.tilgungCent).toBe(1_200_000);
    expect(d.zinsCent).toBeGreaterThan(590_000);
    expect(d.zinsCent).toBeLessThan(600_000);
    expect(d.restschuldEndeCent).toBe(20_000_000 - d.tilgungCent);
  });

  it('ergibt Cashflow, Vermoegenszuwachs und Deckung', () => {
    const k = rechneObjekt(mitDarlehen()).kennzahlen;
    expect(k.kapitaldienstCent).toBe(1_200_000);
    expect(k.cashflowCent).toBe(1_380_000 - 1_200_000);
    expect(k.vermoegenszuwachsCent).toBe(k.cashflowCent + k.tilgungCent);
    // 330.000 - 240.000 = 90.000 Euro Eigenkapital.
    expect(k.eigenkapitalCent).toBe(9_000_000);
    // 1.800 / 90.000 = 2 Prozent.
    expect(k.eigenkapitalrenditeHundertstel).toBe(200);
    // 13.800 / 12.000 = 115 Prozent Deckung.
    expect(k.schuldendienstdeckungHundertstel).toBe(11_500);
    // Beleihung: Restschuld zu Kaufpreis, knapp unter 66 Prozent.
    expect(k.beleihungHundertstel).toBeLessThan(6_667);
    expect(k.beleihungHundertstel).toBeGreaterThan(6_400);
  });

  it('rechnet vom Stichtag rueckwaerts, wenn er im Zeitraum liegt', () => {
    const e = mitDarlehen();
    e.darlehen[0].restschuldAm = '2025-12-31';
    e.darlehen[0].restschuldCent = 19_400_000;
    const d = rechneObjekt(e).darlehen[0];
    expect(d.restschuldEndeCent).toBe(19_400_000);
    expect(d.kapitaldienstCent).toBe(1_200_000);
    // Rueckwaerts gerechnet steht der Anfang bei rund 200.000 Euro.
    expect(d.restschuldAnfangCent).toBeGreaterThan(19_950_000);
    expect(d.restschuldAnfangCent).toBeLessThan(20_050_000);
  });

  /* Geaendert mit ADR 0398, Punkt 4 (Regel 5: neue Entscheidung, nicht
     angepasst). Bis zum 2026-10-18 standen hier sechs Raten von Juli bis
     Dezember, 6.000 Euro. Jetzt: im Juli nur der Zins ab dem Auszahlungstag,
     die erste Rate im August. */
  it('zaehlt ein Darlehen erst ab seiner Auszahlung, die erste Rate im Folgemonat', () => {
    const e = mitDarlehen();
    e.darlehen[0].auszahlungAm = '2025-07-01';
    e.darlehen[0].restschuldAm = '2025-07-01';
    e.darlehen[0].restschuldCent = 24_000_000;
    const d = rechneObjekt(e).darlehen[0];
    // Juli: 240.000 Euro x 3 % x 31/365 = 611,50 Euro Zins, abgeschnitten.
    // August bis Dezember fuenf Raten zu 1.000 Euro.
    expect(d.kapitaldienstCent).toBe(61_150 + 500_000);
    expect(d.zinsCent + d.tilgungCent).toBe(561_150);
    expect(d.restschuldAnfangCent).toBe(24_000_000);
    expect(d.laeuft).toBe(true);
  });

  it('bucht bei einer Auszahlung am 28.12. nur vier Tage Zins und keine Tilgung', () => {
    const e = mitDarlehen();
    e.darlehen[0].auszahlungAm = '2025-12-28';
    e.darlehen[0].restschuldAm = '2025-12-28';
    e.darlehen[0].restschuldCent = 24_000_000;
    const d = rechneObjekt(e).darlehen[0];
    // 240.000 Euro x 3 % x 4/365 = 78,90 Euro, abgeschnitten (geld.ts).
    expect(d.zinsCent).toBe(7_890);
    expect(d.tilgungCent).toBe(0);
    expect(d.kapitaldienstCent).toBe(7_890);
    expect(d.restschuldEndeCent).toBe(24_000_000);
    // Im Jahr darauf zwoelf volle Raten.
    const naechstes = mitDarlehen();
    Object.assign(naechstes.darlehen[0], { auszahlungAm: '2025-12-28', restschuldAm: '2025-12-28', restschuldCent: 24_000_000 });
    naechstes.zeitraum = { von: '2026-01-01', bis: '2026-12-31' };
    expect(rechneObjekt(naechstes).darlehen[0].kapitaldienstCent).toBe(1_200_000);
  });

  it('rechnet den Zins im Schaltjahr durch 366 Tage', () => {
    const e = mitDarlehen();
    Object.assign(e.darlehen[0], { auszahlungAm: '2024-12-28', restschuldAm: '2024-12-28', restschuldCent: 24_000_000 });
    e.zeitraum = { von: '2024-01-01', bis: '2024-12-31' };
    // 240.000 Euro x 3 % x 4/366 = 78,68 Euro.
    expect(rechneObjekt(e).darlehen[0].zinsCent).toBe(7_868);
  });

  it('teilt den Zins des Auszahlungsmonats bei einem Wirtschaftsjahr ab dem 15. auf beide Zeitraeume', () => {
    const e = mitDarlehen();
    Object.assign(e.darlehen[0], { auszahlungAm: '2026-07-10', restschuldAm: '2026-07-10', restschuldCent: 24_000_000 });
    e.zeitraum = { von: '2025-07-15', bis: '2026-07-14' };
    const vorher = rechneObjekt(e).darlehen[0];
    // 10. bis 14.07.: 5 Tage, 240.000 Euro x 3 % x 5/365 = 98,63 Euro.
    expect(vorher.zinsCent).toBe(9_863);
    e.zeitraum = { von: '2026-07-15', bis: '2027-07-14' };
    const nachher = rechneObjekt(e).darlehen[0];
    // 15. bis 31.07.: 17 Tage = 335,34 Euro, dazu die Raten ab August.
    expect(nachher.zinsCent + nachher.tilgungCent).toBe(33_534 + 12 * 100_000);
    // Nach dem Ende des Zeitraums ausgezahlt: dort laeuft es noch nicht.
    Object.assign(e.darlehen[0], { auszahlungAm: '2026-07-20', restschuldAm: '2026-07-20' });
    e.zeitraum = { von: '2025-07-15', bis: '2026-07-14' };
    const davor = rechneObjekt(e).darlehen[0];
    expect(davor).toMatchObject({ zinsCent: 0, tilgungCent: 0, laeuft: false, restschuldEndeCent: 0 });
  });

  it('nimmt eine Restschuld vom Stichtag nach der Auszahlung rueckwaerts bis zur vollen Summe im Auszahlungsmonat', () => {
    const e = mitDarlehen();
    Object.assign(e.darlehen[0], { auszahlungAm: '2025-07-15', restschuldAm: '2025-12-31', restschuldCent: 23_800_000 });
    const d = rechneObjekt(e).darlehen[0];
    expect(d.restschuldAnfangCent).toBe(24_000_000);
    expect(d.restschuldEndeCent).toBe(23_800_000);
    // Juli: 17 Tage Zins, keine Rate; die Tilgung August bis Dezember fuehrt
    // von der vollen Summe auf den Stichtag.
    expect(d.tilgungCent).toBe(200_000);
  });

  it('zeigt den Restschuldverlauf bis zur vollstaendigen Tilgung', () => {
    const { restschuldverlauf } = rechneObjekt(mitDarlehen());
    expect(restschuldverlauf[0].jahr).toBe(2025);
    for (let i = 1; i < restschuldverlauf.length; i++) {
      expect(restschuldverlauf[i].restschuldCent).toBeLessThanOrEqual(restschuldverlauf[i - 1].restschuldCent);
    }
    // 200.000 Euro bei 1.000 Euro Rate und 3 Prozent sind in gut 20 Jahren getilgt.
    const letztes = restschuldverlauf[restschuldverlauf.length - 1];
    expect(letztes.restschuldCent).toBe(0);
    expect(letztes.jahr).toBeGreaterThan(2040);
    expect(letztes.jahr).toBeLessThan(2050);
  });

  it('laesst ein getilgtes Darlehen bei null stehen', () => {
    const e = mitDarlehen();
    e.darlehen[0].restschuldCent = 1_000;
    e.darlehen[0].restschuldAm = '2024-12-31';
    const d = rechneObjekt(e).darlehen[0];
    expect(d.restschuldEndeCent).toBe(0);
    expect(d.tilgungCent).toBe(1_000);
    expect(d.kapitaldienstCent).toBeLessThan(100_000);
  });
});

describe('ueber mehrere Haeuser', () => {
  it('addiert die Summen und rechnet die Rendite aus den Summen', () => {
    const a = rechneObjekt(haus());
    const zweites = haus();
    zweites.anschaffung = { kaufpreisCent: 10_000_000, nebenkostenCent: 0, gekauftAm: null };
    const b = rechneObjekt(zweites);
    const gesamt = kennzahlenAus(summiereBasis([a.kennzahlen, b.kennzahlen]));
    expect(gesamt.sollKaltmieteCent).toBe(3_360_000);
    expect(gesamt.kaufpreisCent).toBe(40_000_000);
    // 33.600 / 400.000 = 8,4 Prozent — nicht der Durchschnitt aus 5,6 und 16,8.
    expect(gesamt.bruttomietrenditeHundertstel).toBe(840);
  });

  it('laesst den Kaufpreis offen, sobald er bei einem Haus fehlt', () => {
    const a = rechneObjekt(haus());
    const ohne = haus();
    ohne.anschaffung = null;
    const b = rechneObjekt(ohne);
    const gesamt = kennzahlenAus(summiereBasis([a.kennzahlen, b.kennzahlen]));
    expect(gesamt.kaufpreisCent).toBeNull();
    expect(gesamt.bruttomietrenditeHundertstel).toBeNull();
    expect(gesamt.sollKaltmieteCent).toBe(3_360_000);
  });

  it('legt Monate und Verlaeufe nach Monat und Jahr zusammen', () => {
    const monate = summiereMonate([
      [{ monat: '2025-01', sollCent: 1, istCent: 0 }],
      [{ monat: '2025-01', sollCent: 2, istCent: 3 }, { monat: '2025-02', sollCent: 4, istCent: 0 }],
    ]);
    expect(monate).toEqual([
      { monat: '2025-01', sollCent: 3, istCent: 3 },
      { monat: '2025-02', sollCent: 4, istCent: 0 },
    ]);
    const verlauf = summiereVerlauf([
      [{ jahr: 2025, restschuldCent: 100 }, { jahr: 2026, restschuldCent: 0 }],
      [{ jahr: 2025, restschuldCent: 50 }, { jahr: 2026, restschuldCent: 40 }, { jahr: 2027, restschuldCent: 0 }],
    ]);
    expect(verlauf).toEqual([
      { jahr: 2025, restschuldCent: 150 },
      { jahr: 2026, restschuldCent: 40 },
      { jahr: 2027, restschuldCent: 0 },
    ]);
  });
});

/* ADR 0399, Punkt 4 (#702, Punkt 1): was als Eingang gegen das Soll steht,
   je Mietverhaeltnis. Ein Haus, eine Wohnung, 800 Euro kalt und 200 Euro
   Vorauszahlung je Monat, Kalenderjahr 2025. */
describe('rechneObjekt: die bestaetigte Miete gegen das Soll', () => {
  function einHaus(): Finanzeingabe {
    const e = haus();
    e.mietverhaeltnisse = [e.mietverhaeltnisse[0]];
    e.einheiten = [e.einheiten[0]];
    return e;
  }
  const vorschuss = (teile: Partial<Finanzeingabe['zahlungen'][number]> = {}) => ({
    tag: '2025-12-31', betragCent: 0, mietverhaeltnisId: 'mv-eg', umfang: 'vorauszahlung' as const, vollstaendig: true, ...teile,
  });
  const miete = (teile: Partial<Finanzeingabe['zahlungen'][number]> = {}) => ({
    tag: '2025-12-31', betragCent: 0, mietverhaeltnisId: 'mv-eg', umfang: 'miete' as const, vollstaendig: true,
    bestaetigtBis: '2025-12-31', ...teile,
  });

  it('haelt eine bestaetigte Vorauszahlung nur gegen die Vorauszahlung, die Kaltmiete ist nicht erfasst', () => {
    // Der Fall aus #702: bis zum 2026-10-18 stand hier rot "9.600 Euro unter Soll".
    const e = einHaus();
    e.zahlungen = [vorschuss({ vollstaendig: false, betragCent: 240_000 })];
    e.heute = '2026-03-01';
    const k = rechneObjekt(e).kennzahlen;
    expect(k.abweichungVomSollCent).toBe(0);
    expect(k.sollBisHeuteCent).toBe(240_000);
    expect(k.kaltmieteNichtErfasstCent).toBe(960_000);
    expect(k.istCent).toBe(240_000);
  });

  it('nimmt bei "vollstaendig gezahlt" das vereinbarte Soll, nicht den gespeicherten Betrag', () => {
    const e = einHaus();
    e.zahlungen = [vorschuss({ betragCent: 123 })];
    e.heute = '2026-03-01';
    expect(rechneObjekt(e).kennzahlen.istCent).toBe(240_000);
    e.zahlungen = [miete({ betragCent: 123 })];
    const k = rechneObjekt(e).kennzahlen;
    expect(k.istCent).toBe(1_200_000);
    expect(k.abweichungVomSollCent).toBe(0);
    expect(k.kaltmieteNichtErfasstCent).toBe(0);
  });

  it('haelt eine bestaetigte Miete gegen Kaltmiete und Vorauszahlung', () => {
    const e = einHaus();
    e.zahlungen = [miete({ vollstaendig: false, betragCent: 1_100_000 })];
    e.heute = '2026-03-01';
    const k = rechneObjekt(e).kennzahlen;
    expect(k.abweichungVomSollCent).toBe(-100_000);
    expect(k.sollBisHeuteCent).toBe(1_200_000);
  });

  it('nimmt die Miete vor der Vorauszahlung und Einzelzahlungen vor beidem, ohne zu addieren', () => {
    const e = einHaus();
    e.heute = '2026-03-01';
    e.zahlungen = [vorschuss(), miete()];
    expect(rechneObjekt(e).kennzahlen.istCent).toBe(1_200_000);
    e.zahlungen = [vorschuss(), miete(), { tag: '2025-02-01', betragCent: 100_000, mietverhaeltnisId: 'mv-eg', einzeln: true }];
    const k = rechneObjekt(e).kennzahlen;
    expect(k.istCent).toBe(100_000);
    expect(k.abweichungVomSollCent).toBe(100_000 - 1_200_000);
  });

  it('zieht das Soll eines Mietverhaeltnisses ohne Angabe nicht ab und fragt danach', () => {
    const e = haus();
    e.heute = '2026-03-01';
    e.zahlungen = [miete()];
    const r = rechneObjekt(e);
    expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
    expect(r.kennzahlen.sollBisHeuteCent).toBe(1_200_000);
    expect(r.mieteOffen).toEqual([{ mietverhaeltnisId: 'mv-og', bestaetigtBis: null, vorauszahlungBestaetigt: false }]);
    expect(r.mieteBestaetigungBis).toBe('2025-12-31');
  });

  it('fragt nach der Miete, auch wenn die Vorauszahlung bestaetigt ist', () => {
    const e = einHaus();
    e.heute = '2026-03-01';
    e.zahlungen = [vorschuss()];
    expect(rechneObjekt(e).mieteOffen).toEqual([{ mietverhaeltnisId: 'mv-eg', bestaetigtBis: null, vorauszahlungBestaetigt: true }]);
  });

  describe('im laufenden Jahr: "bis heute vollstaendig" (ADR 0399, Punkt 3)', () => {
    it('gilt bis zum Ende der begonnenen Monate, auch in den Monaten danach', () => {
      const e = einHaus();
      e.zahlungen = [miete({ bestaetigtBis: '2025-10-31' })];
      e.heute = '2025-11-20';
      const r = rechneObjekt(e);
      // Bis November: 11 x 1.000 Euro, und die Bestaetigung reicht so weit.
      expect(r.kennzahlen.sollBisHeuteCent).toBe(1_100_000);
      expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
      expect(r.mieteOffen).toEqual([]);
      expect(r.mieteBestaetigungBis).toBe('2025-11-30');
    });

    it('fragt nach dem Ende des Jahres einmal wieder, wenn sie nicht ueber das Jahr reicht', () => {
      const e = einHaus();
      e.zahlungen = [miete({ bestaetigtBis: '2025-10-31' })];
      e.heute = '2026-01-10';
      const r = rechneObjekt(e);
      expect(r.mieteOffen).toEqual([{ mietverhaeltnisId: 'mv-eg', bestaetigtBis: '2025-10-31', vorauszahlungBestaetigt: false }]);
      // Verglichen wird nur, soweit bestaetigt ist: kein Rot fuer zwei Monate ohne Angabe.
      expect(r.kennzahlen.sollBisHeuteCent).toBe(1_000_000);
      expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
    });

    it('fragt nicht nach einem Mietverhaeltnis, das vor dem Ende der Bestaetigung endet', () => {
      const e = einHaus();
      e.mietverhaeltnisse[0].bis = '2025-09-30';
      e.zahlungen = [miete({ bestaetigtBis: '2025-10-31' })];
      e.heute = '2026-01-10';
      expect(rechneObjekt(e).mieteOffen).toEqual([]);
    });

    it('fragt nach einem Betrag wieder, sobald ein Monat nach der Bestaetigung beginnt', () => {
      const e = einHaus();
      e.zahlungen = [miete({ vollstaendig: false, betragCent: 100_000, bestaetigtBis: '2025-01-31' })];
      e.heute = '2025-10-10';
      const r = rechneObjekt(e);
      expect(r.mieteOffen).toEqual([{ mietverhaeltnisId: 'mv-eg', bestaetigtBis: '2025-01-31', vorauszahlungBestaetigt: false }]);
      expect(r.kennzahlen.abweichungVomSollCent).toBe(0);
      e.heute = '2025-01-20';
      expect(rechneObjekt(e).mieteOffen).toEqual([]);
    });

    it('fragt bei einem Zeitraum nach heute nicht', () => {
      const e = einHaus();
      e.heute = '2024-11-01';
      const r = rechneObjekt(e);
      expect(r.mieteOffen).toEqual([]);
      expect(r.mieteBestaetigungBis).toBeNull();
    });
  });

  it('summiert die nicht erfasste Kaltmiete ueber mehrere Haeuser', () => {
    const a = einHaus();
    a.heute = '2026-03-01';
    a.zahlungen = [vorschuss()];
    const b = einHaus();
    b.heute = '2026-03-01';
    b.zahlungen = [miete()];
    const gesamt = summiereBasis([rechneObjekt(a).kennzahlen, rechneObjekt(b).kennzahlen]);
    expect(gesamt.kaltmieteNichtErfasstCent).toBe(960_000);
    expect(gesamt.abweichungVomSollCent).toBe(0);
    expect(gesamt.sollBisHeuteCent).toBe(240_000 + 1_200_000);
  });
});

/* #1284, Punkt 3 (Lasse, 2026-10-21): „aktuell“ heisst im laufenden Jahr
   heute, in einem vergangenen der letzte Tag. Bis dahin war es immer der
   letzte Tag, und die Zahl wechselte mit dem Reiter. */
describe('rechneObjekt: die aktuelle Kaltmiete', () => {
  /** EG steigt am 01.12. auf 850 Euro, OG zieht am 30.11. aus. */
  function mitWechselImDezember(heute: string): Finanzeingabe {
    const e = haus();
    e.mietverhaeltnisse[0].kaltmieten = [
      { abTag: '2020-01-01', betragCent: 80_000 },
      { abTag: '2025-12-01', betragCent: 85_000 },
    ];
    e.mietverhaeltnisse[1].bis = '2025-11-30';
    e.heute = heute;
    return e;
  }

  it('nimmt im laufenden Jahr die Miete von heute', () => {
    const k = rechneObjekt(mitWechselImDezember('2025-10-15')).kennzahlen;
    // Am 15.10. laufen beide, noch zur alten Miete: 800 + 600.
    expect(k.monatsmieteAktuellCent).toBe(140_000);
    expect(k.monatsmieteAm).toBe('2025-10-15');
  });

  it('nimmt in einem vergangenen Jahr die Miete am letzten Tag', () => {
    const k = rechneObjekt(mitWechselImDezember('2026-03-01')).kennzahlen;
    // Am 31.12.2025 laeuft nur noch EG, zur neuen Miete.
    expect(k.monatsmieteAktuellCent).toBe(85_000);
    expect(k.monatsmieteAm).toBe('2025-12-31');
  });

  it('nennt ueber mehrere Haeuser den Tag nur, wenn er fuer alle gilt', () => {
    const laufend = rechneObjekt(mitWechselImDezember('2025-10-15')).kennzahlen;
    const vergangen = rechneObjekt(mitWechselImDezember('2026-03-01')).kennzahlen;
    expect(summiereBasis([laufend, laufend]).monatsmieteAm).toBe('2025-10-15');
    expect(summiereBasis([laufend, vergangen]).monatsmieteAm).toBeNull();
    expect(summiereBasis([laufend, vergangen]).monatsmieteAktuellCent).toBe(225_000);
  });
});
