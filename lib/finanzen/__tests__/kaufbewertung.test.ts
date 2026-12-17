// Die Bewertung vor dem Kauf, von Hand nachgerechnet. ADR 0349.
//
// Jede erwartete Zahl ist auf dem Papier gerechnet; die Rechenwege stehen
// daneben. Abschneiden heisst: ganze Cent nach unten (geld.ts).

import { describe, expect, it } from 'vitest';
import { bewerteKauf, bewerteKaufSicher, zinsfussHundertstel } from '../kaufbewertung';
import { afaNachBaujahr, vorgabeKaufbewertung, type Kaufbewertungseingabe } from '../kaufbewertung-vorgaben';

/**
 * Eine Einheit mit 100 m² zu 10 Euro je m², 25 Euro Verwaltung im Monat.
 * 200.000 Euro Kaufpreis, Notar 1 %, Grundbuch 0,5 %, Grunderwerbsteuer 5 %.
 * Ganz aus Eigenkapital, keine Steigerung, keine Kontofuehrung.
 */
function ohneDarlehen(): Kaufbewertungseingabe {
  const e = vorgabeKaufbewertung('2024-12-15');
  return {
    ...e,
    wohnungen: { ...e.wohnungen, anzahl: 1, flaecheZehntel: 1000, mieteCent: 1000, verwaltungCent: 2500, mietausfallHundertstel: 0 },
    kaufpreisCent: 20_000_000,
    kontofuehrungMonatCent: 0,
    kostensteigerungHundertstel: 0,
    mietsteigerungHundertstel: 0,
    wertsteigerungHundertstel: 0,
    eigenkapitalCent: 21_300_000,
  };
}

describe('bewerteKauf, ohne Darlehen', () => {
  const r = bewerteKauf(ohneDarlehen());

  it('rechnet die Gesamtinvestition aus Kaufpreis und Nebenkosten', () => {
    // 2.000 + 1.000 + 10.000 Euro Nebenkosten
    expect(r.investition.nebenkosten).toEqual({
      maklerCent: 0, notarCent: 200_000, grundbuchCent: 100_000,
      grunderwerbsteuerCent: 1_000_000, renovierungCent: 0, summeCent: 1_300_000,
    });
    expect(r.investition.gesamtCent).toBe(21_300_000);
    // 200.000 Euro / 100 m²
    expect(r.investition.kaufpreisJeQmCent).toBe(200_000);
    expect(r.finanzierung.darlehenCent).toBe(0);
    expect(r.finanzierung.volltilgung).toBeNull();
  });

  it('rechnet das erste Jahr bis zum Cashflow nach Steuern', () => {
    const j = r.jahre[0];
    expect(j.jahr).toBe(2025);
    expect(j.kaltmieteCent).toBe(1_200_000);
    expect(j.bewirtschaftungCent).toBe(30_000);
    expect(j.cashflowVorSteuernCent).toBe(1_170_000);
    // 213.000 * 75 % = 159.750 Gebaeudebasis, davon 2 % = 3.195
    expect(r.abschreibung.gebaeudebasisCent).toBe(15_975_000);
    expect(j.abschreibungCent).toBe(319_500);
    // 12.000 - 300 - 3.195 = 8.505, davon 42 % = 3.572,10
    expect(j.zuVersteuernCent).toBe(850_500);
    expect(j.steuerCent).toBe(357_210);
    expect(j.cashflowNachSteuernCent).toBe(812_790);
    expect(r.monat.cashflowNachSteuernCent).toBe(67_732); // 8.127,90 / 12 = 677,325
  });

  it('rechnet die Kennzahlen', () => {
    expect(r.kennzahlen.bruttomietrenditeHundertstel).toBe(600); // 12.000 / 200.000
    expect(r.kennzahlen.nettomietrenditeHundertstel).toBe(549); // 11.700 / 213.000 = 5,4929 %
    expect(r.kennzahlen.kaufpreisfaktorZehntel).toBe(166); // 200.000 / 12.000 = 16,67
    expect(r.kennzahlen.eigenkapitalrenditeOhneWertHundertstel).toBe(381); // 8.127,90 / 213.000
  });

  it('findet die Gewinnschwelle', () => {
    expect(r.gewinnschwelle.cashflowPositivAb).toBe(2025);
    expect(r.gewinnschwelle.kumuliertPositivAb).toBe(2025);
    // 213.000 / 8.127,90 = 26,2 -> im 27. Jahr
    expect(r.gewinnschwelle.eigenkapitalZurueckAb).toBe(2051);
    expect(r.gewinnschwelle.zuzahlungCent).toBe(0);
  });
});

describe('bewerteKauf, mit Darlehen', () => {
  const e: Kaufbewertungseingabe = { ...ohneDarlehen(), eigenkapitalCent: 1_300_000, zinsHundertstel: 300, tilgungHundertstel: 200 };
  const r = bewerteKauf(e);

  it('leiht, was das Eigenkapital nicht deckt, mit Rate aus Zins und Tilgung', () => {
    expect(r.finanzierung.darlehenCent).toBe(20_000_000);
    // 200.000 * 5 % / 12 = 833,333
    expect(r.finanzierung.rateMonatCent).toBe(83_333);
  });

  it('teilt jede Rate in Zins und Tilgung, bis nichts mehr offen ist', () => {
    const j = r.jahre[0];
    expect(j.zinsCent + j.tilgungCent).toBe(12 * 83_333);
    const getilgt = r.jahre.reduce((s, z) => s + z.tilgungCent, 0);
    expect(getilgt + r.jahre[r.jahre.length - 1].restschuldCent).toBe(20_000_000);
    expect(r.finanzierung.volltilgung).not.toBeNull();
    const ende = Number(r.finanzierung.volltilgung!.slice(0, 4));
    expect(r.jahre.find((z) => z.jahr === ende)!.restschuldCent).toBe(0);
  });

  it('beginnt den Zins beim ersten Monat mit der ganzen Summe', () => {
    // Monat 1: 200.000 * 3 % / 12 = 500,00 Zins, 333,33 Tilgung
    // Monat 2: 199.666,67 * 3 % / 12 = 499,1666 -> 499,16
    const j = r.jahre[0];
    expect(j.zinsCent).toBeLessThan(12 * 50_000);
    expect(j.zinsCent).toBeGreaterThan(12 * 49_000);
  });

  it('zieht den Zins von der Steuer ab und die Tilgung nicht', () => {
    const j = r.jahre[0];
    expect(j.zuVersteuernCent).toBe(1_200_000 - 30_000 - j.zinsCent - j.abschreibungCent);
    expect(j.cashflowVorSteuernCent).toBe(1_200_000 - 30_000 - j.zinsCent - j.tilgungCent);
  });

  it('zeigt das Nettovermoegen als Wert minus Restschuld', () => {
    for (const z of r.jahre) expect(z.nettovermoegenCent).toBe(z.wertCent - z.restschuldCent);
  });
});

describe('bewerteKauf, Beginn im Monat nach dem Kauf', () => {
  // Kauf am 13.10.2024: gerechnet ab November, das Kaufjahr hat zwei Monate.
  const e: Kaufbewertungseingabe = {
    ...ohneDarlehen(), kaufdatum: '2024-10-13', eigenkapitalCent: 1_300_000,
    zinsHundertstel: 300, tilgungHundertstel: 200, zinsbindungJahre: 10, anschlusszinsHundertstel: 400,
    mietsteigerungHundertstel: 150,
  };
  const r = bewerteKauf(e);

  it('rechnet das Kaufjahr als Teiljahr mit zwei Monaten', () => {
    expect(r.jahre[0]).toMatchObject({ jahr: 2024, monate: 2, ersterMonat: 11 });
    expect(r.jahre[0].kaltmieteCent).toBe(200_000); // 2 * 1.000 Euro
    expect(r.jahre[0].zinsCent + r.jahre[0].tilgungCent).toBe(2 * 83_333);
    // Abschreibung zeitanteilig: 2/12 von 3.195 Euro
    expect(r.jahre[0].abschreibungCent).toBe(53_250);
    expect(r.jahre[1]).toMatchObject({ jahr: 2025, monate: 12 });
  });

  it('nimmt Kennzahlen und Monatswerte aus dem ersten vollen Jahr', () => {
    expect(r.erstesVollesJahr).toBe(2025);
    expect(r.miete.gesamtJahrCent).toBe(1_200_000);
    expect(r.kennzahlen.bruttomietrenditeHundertstel).toBe(600);
  });

  it('steigert die Miete erst im zweiten vollen Jahr', () => {
    expect(r.jahre[1].kaltmieteCent).toBe(1_200_000);
    expect(r.jahre[2].kaltmieteCent).toBe(1_218_000);
  });

  it('zaehlt die Zinsbindung ab dem ersten Monat', () => {
    // 120 Monate ab November 2024: die letzte Rate zum festen Zins im Oktober 2034
    expect(r.finanzierung.zinsbindungEnde).toBe('2034-10');
  });
});

describe('bewerteKauf, Zinsbindung und Anschlusszins', () => {
  const basis: Kaufbewertungseingabe = {
    ...ohneDarlehen(), eigenkapitalCent: 1_300_000, zinsHundertstel: 300, tilgungHundertstel: 200,
  };

  it('wechselt nach der Zinsbindung auf den Anschlusszins mit neuer Rate', () => {
    const r = bewerteKauf({ ...basis, zinsbindungJahre: 10, anschlusszinsHundertstel: 450 });
    // Zehn volle Jahre ab 2025: die letzte Rate zum festen Zins im Dezember 2034.
    expect(r.finanzierung.zinsbindungEnde).toBe('2034-12');
    const rest = r.jahre[9].restschuldCent;
    expect(r.finanzierung.restschuldZinsbindungCent).toBe(rest);
    // Die hoehere von alter Rate und Restschuld * (4,5 % + 2 %) / 12
    expect(r.finanzierung.anschlussRateMonatCent).toBe(Math.max(83_333, Math.floor((rest * 650) / 120_000)));
    // Bis dahin dieselbe Rate, danach die neue
    expect(r.jahre[9].zinsCent + r.jahre[9].tilgungCent).toBe(12 * 83_333);
    expect(r.jahre[10].zinsCent + r.jahre[10].tilgungCent).toBe(12 * r.finanzierung.anschlussRateMonatCent!);
  });

  it('laesst die Rate nie sinken, auch wenn die Bankrechnung weniger ergaebe', () => {
    const r = bewerteKauf({ ...basis, zinsbindungJahre: 10, anschlusszinsHundertstel: 350 });
    // Restschuld rund 177.000 Euro * 5,5 % / 12 = rund 811 Euro, also weniger als 833,33
    expect(r.finanzierung.anschlussRateMonatCent).toBe(83_333);
  });

  it('erhoeht die Rate, wenn der Anschlusszins sie ueber die alte hebt', () => {
    const r = bewerteKauf({ ...basis, zinsbindungJahre: 10, anschlusszinsHundertstel: 800 });
    expect(r.finanzierung.anschlussRateMonatCent).toBeGreaterThan(83_333);
  });

  it('kennt ohne Zinsbindung keinen Wechsel', () => {
    const r = bewerteKauf({ ...basis, zinsbindungJahre: 0 });
    expect(r.finanzierung.zinsbindungEnde).toBeNull();
    expect(r.finanzierung.anschlussRateMonatCent).toBeNull();
    expect(r.jahre[15].zinsCent + r.jahre[15].tilgungCent).toBe(12 * 83_333);
  });

  it('rechnet mit hoeherem Anschlusszins einen schlechteren Cashflow', () => {
    const gleich = bewerteKauf({ ...basis, zinsbindungJahre: 10, anschlusszinsHundertstel: 300 });
    const teurer = bewerteKauf({ ...basis, zinsbindungJahre: 10, anschlusszinsHundertstel: 500 });
    expect(teurer.jahre[10].zinsCent).toBeGreaterThan(gleich.jahre[10].zinsCent);
    expect(teurer.jahre[10].cashflowVorSteuernCent).toBeLessThan(gleich.jahre[10].cashflowVorSteuernCent);
  });
});

describe('bewerteKauf, die Abweichungen von der Vorlage (ADR 0349)', () => {
  it('nimmt den Mietausfall je Nutzungsart von deren eigener Miete', () => {
    const e = ohneDarlehen();
    e.wohnungen.mietausfallHundertstel = 0;
    e.stellplaetze = { ...e.stellplaetze, anzahl: 2, mieteCent: 5_000, mietausfallHundertstel: 1000 };
    const r = bewerteKauf(e);
    // 2 * 50 Euro * 12 = 1.200 Euro, davon 10 % = 120 Euro
    expect(r.bewirtschaftung.mietausfallCent).toBe(12_000);
  });

  it('laesst die Ruecklage nicht die Steuer mindern, den Mietausfall schon', () => {
    const ohne = bewerteKauf(ohneDarlehen());
    const e = ohneDarlehen();
    e.wohnungen.ruecklageCent = 100; // 1 Euro je m², 100 m², 12 Monate = 1.200 Euro
    e.wohnungen.mietausfallHundertstel = 300; // 3 % von 12.000 Euro = 360 Euro
    const mit = bewerteKauf(e);
    // Miete, die ausfaellt, wird nicht versteuert (Durchsicht von Lasse an #1051)
    expect(mit.jahre[0].zuVersteuernCent).toBe(ohne.jahre[0].zuVersteuernCent - 36_000);
    expect(mit.jahre[0].bewirtschaftungCent).toBe(30_000 + 120_000 + 36_000);
  });

  it('schreibt die Ausstattung nur bis zu ihrem Wert ab', () => {
    const e = ohneDarlehen();
    e.kuecheCent = 1_000_000; // 10.000 Euro, 10 % im Jahr
    const r = bewerteKauf(e);
    const gesamt = r.jahre.reduce((s, z) => s + z.abschreibungCent, 0);
    const gebaeude = r.abschreibung.gebaeudebasisCent;
    expect(r.abschreibung.ausstattungJahrCent).toBe(100_000);
    // Gebaeude in 50 Jahren zu 2 % ganz, Ausstattung in 10 Jahren ganz
    expect(gesamt).toBe(gebaeude + 1_000_000);
  });

  it('steigert Miete und Kosten erst ab dem zweiten Jahr', () => {
    const e = { ...ohneDarlehen(), mietsteigerungHundertstel: 150, kostensteigerungHundertstel: 200 };
    const r = bewerteKauf(e);
    expect(r.jahre[0].kaltmieteCent).toBe(1_200_000);
    expect(r.jahre[1].kaltmieteCent).toBe(1_218_000);
    expect(r.jahre[1].bewirtschaftungCent).toBe(30_600);
  });

  it('nennt null statt einer Rendite, wo der Nenner fehlt', () => {
    const r = bewerteKauf(vorgabeKaufbewertung('2026-01-01'));
    expect(r.kennzahlen.bruttomietrenditeHundertstel).toBeNull();
    expect(r.kennzahlen.kaufpreisfaktorZehntel).toBeNull();
    expect(r.kennzahlen.eigenkapitalrenditeHundertstel).toBeNull();
    expect(r.investition.kaufpreisJeQmCent).toBeNull();
  });
});

describe('zinsfussHundertstel', () => {
  it('findet den Zins, bei dem der Barwert null ist', () => {
    expect(zinsfussHundertstel([-10_000_00, 11_000_00])).toBe(1000);
    expect(zinsfussHundertstel([-1_000_00, 0, 1_210_00])).toBe(1000);
  });

  it('kennt keinen Zins, wenn nie etwas zurueckkommt', () => {
    expect(zinsfussHundertstel([-1_000_00, -10_00, -10_00])).toBeNull();
  });
});

describe('bewerteKauf, Verkauf', () => {
  it('verkauft nach zehn vollen Jahren steuerfrei und rechnet den Gewinn', () => {
    // Kauf am 15.12.2024, gerechnet ab Januar 2025, Verkauf Ende 2034.
    const r = bewerteKauf(ohneDarlehen());
    const v = r.verkauf!;
    expect(v.jahr).toBe(2034);
    expect(v.steuerfrei).toBe(true);
    expect(v.steuerCent).toBe(0);
    expect(v.verkaufspreisCent).toBe(20_000_000); // ohne Wertsteigerung
    expect(v.verkaufskostenCent).toBe(714_000); // 3,57 %
    expect(v.erloesCent).toBe(19_286_000);
    expect(v.cashflowsCent).toBe(10 * 812_790);
    expect(v.gesamtgewinnCent).toBe(19_286_000 + 8_127_900 - 21_300_000);
    expect(v.renditeHundertstel).toBeGreaterThan(200);
    expect(v.renditeHundertstel).toBeLessThan(400);
  });

  it('versteuert den Gewinn bei einem Verkauf vor zehn Jahren', () => {
    const r = bewerteKauf({ ...ohneDarlehen(), haltedauerJahre: 5, wertsteigerungHundertstel: 500 });
    expect(r.verkauf!.steuerfrei).toBe(false);
    expect(r.verkauf!.steuerCent).toBeGreaterThan(0);
  });

  it('warnt vor einem Verkauf in der Zinsbindung', () => {
    const r = bewerteKauf({
      ...ohneDarlehen(), eigenkapitalCent: 1_300_000, zinsHundertstel: 300, tilgungHundertstel: 200,
      zinsbindungJahre: 15, anschlusszinsHundertstel: 400,
    });
    expect(r.verkauf!.vorZinsbindungsende).toBe(true);
    expect(r.verkauf!.restschuldCent).toBeGreaterThan(0);
  });

  it('kennt ohne Haltedauer keinen Verkauf', () => {
    expect(bewerteKauf({ ...ohneDarlehen(), haltedauerJahre: 0 }).verkauf).toBeNull();
  });
});

describe('bewerteKauf, Eigentumswohnung', () => {
  it('rechnet mit dem Hausgeld ohne umlagefaehigen Teil, die Ruecklage ohne Steuerwirkung', () => {
    const e: Kaufbewertungseingabe = {
      ...ohneDarlehen(), objektart: 'wohnung',
      hausgeldCent: 35_000, hausgeldUmlagefaehigCent: 20_000, hausgeldRuecklageCent: 8_000,
    };
    e.wohnungen = { ...e.wohnungen, verwaltungCent: 99_999, ruecklageCent: 99_999, instandhaltungCent: 1_000 };
    const r = bewerteKauf(e);
    // Verwaltung aus dem Hausgeld: 350 - 200 - 80 = 70 Euro im Monat; die Felder je Einheit zaehlen nicht
    expect(r.bewirtschaftung.verwaltungCent).toBe(7_000 * 12);
    expect(r.bewirtschaftung.ruecklageCent).toBe(8_000 * 12);
    expect(r.bewirtschaftung.instandhaltungCent).toBe(1_000 * 12);
    // Steuer: Kaltmiete minus Verwaltung und Instandhaltung minus Abschreibung, ohne Ruecklage
    expect(r.jahre[0].zuVersteuernCent).toBe(1_200_000 - 84_000 - 12_000 - r.jahre[0].abschreibungCent);
  });
});

describe('afaNachBaujahr', () => {
  it('schlaegt den Satz nach dem Jahr der Fertigstellung vor', () => {
    expect(afaNachBaujahr(1910)).toBe(250);
    expect(afaNachBaujahr(1925)).toBe(200);
    expect(afaNachBaujahr(2022)).toBe(200);
    expect(afaNachBaujahr(2023)).toBe(300);
    expect(afaNachBaujahr(null)).toBeNull();
  });
});

describe('bewerteKauf, Durchsicht von Lasse an #1051', () => {
  it('schreibt Sanitaer mit dem Gebaeude ab, nicht ueber zehn Jahre', () => {
    const ohne = bewerteKauf(ohneDarlehen());
    const mit = bewerteKauf({ ...ohneDarlehen(), sanitaerCent: 3_000_000 });
    expect(mit.abschreibung.ausstattungJahrCent).toBe(0);
    expect(mit.abschreibung.gebaeudebasisCent).toBe(ohne.abschreibung.gebaeudebasisCent);
  });

  it('rechnet die Renovierung ganz zum Gebaeude', () => {
    // 21.300.000 + 1.000.000 Renovierung: der Gebaeudeanteil gilt nur fuer
    // Kaufpreis und Nebenkosten, die Renovierung kommt ganz dazu.
    const r = bewerteKauf({ ...ohneDarlehen(), renovierungCent: 1_000_000, eigenkapitalCent: 22_300_000 });
    expect(r.abschreibung.gebaeudebasisCent).toBe(15_975_000 + 1_000_000);
  });

  it('meldet null statt abzubrechen, wenn die Betraege zu gross werden', () => {
    const e = { ...ohneDarlehen(), kaufpreisCent: 30_000_000, eigenkapitalCent: 40_000_000 };
    expect(bewerteKaufSicher({ ...e, wertsteigerungHundertstel: 1500 })).not.toBeNull();
    expect(bewerteKaufSicher({ ...e, wertsteigerungHundertstel: 2000 })).toBeNull();
  });
});
