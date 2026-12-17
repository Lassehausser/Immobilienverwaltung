// Die Bewertung eines Objekts vor dem Kauf. ADR 0349.
//
// Aus den Annahmen des Vermieters -- Kaufpreis, Mieten, Kosten, Finanzierung,
// Steuersatz -- folgt, was das Objekt kostet, was es im ersten Jahr einbringt,
// was nach Bank und Steuer bleibt, und wie sich das ueber fuenfzig Jahre
// entwickelt. Der Rechenweg folgt der Objektkalkulation, die der Wunsch als
// Vorlage mitgebracht hat, mit den vier Abweichungen, die ADR 0349 nennt:
//
//   1. Mietausfall je Nutzungsart auf deren eigene Miete, in jedem Jahr.
//   2. Die Ruecklage mindert die Steuer nicht, der Mietausfall schon.
//   3. Grunderwerbsteuer als Satz, vorbelegt nach dem Land.
//   4. Abschreibung linear, ohne stille Sonderregel; auch die Ausstattung
//      nur bis zu ihrem Wert.
//
// Anders als die Vorlage beginnt die Rechnung im Monat nach dem Kauf, nicht
// am ersten Januar danach; das Kaufjahr ist ein Teiljahr. Das Darlehen wird
// Monat fuer Monat getilgt, der Wert steigt Monat fuer Monat um ein Zwoelftel
// des Jahressatzes; Miete und Kosten steigen einmal je Jahr, ab dem zweiten
// vollen. Nach der Zinsbindung gilt der Anschlusszins.
//
// Diese Datei rechnet und liest nichts: keine Datenbank, kein Netz, keine Uhr.
// AGENTS.md Regel 1: Betraege ganze Cent, jede Division ueber geld.ts.
// Prozentsaetze als Hundertstel Prozent, Faktoren als Zehntel. Was mangels
// Nenner nicht zu rechnen ist, ist null und nicht 0.

import { anteil } from '../abrechnung/geld';
import {
  VORSCHAU_JAHRE,
  type Kaufbewertungseingabe,
  type Nutzungsartangaben,
} from './kaufbewertung-vorgaben';

export type { Kaufbewertungseingabe, Nutzungsartangaben };

// --- Ergebnis ---------------------------------------------------------------

export type Kaufnebenkosten = {
  maklerCent: number;
  notarCent: number;
  grundbuchCent: number;
  grunderwerbsteuerCent: number;
  renovierungCent: number;
  summeCent: number;
};

export type Jahreszeile = {
  jahr: number;
  /** Wie viele Monate dieses Jahr zaehlt: im Kaufjahr weniger als zwoelf. */
  monate: number;
  /** Der erste gerechnete Monat, 1 bis 12. */
  ersterMonat: number;
  kaltmieteCent: number;
  /** Verwaltung, Instandhaltung, Ruecklage, Kontofuehrung und Mietausfall. */
  bewirtschaftungCent: number;
  zinsCent: number;
  tilgungCent: number;
  cashflowVorSteuernCent: number;
  abschreibungCent: number;
  /** Kaltmiete minus abziehbare Kosten, Zins und Abschreibung. Negativ: ein Verlust. */
  zuVersteuernCent: number;
  /** Negativ: eine Erstattung. */
  steuerCent: number;
  cashflowNachSteuernCent: number;
  /** Summe der Cashflows nach Steuern bis einschliesslich dieses Jahres. */
  kumuliertCent: number;
  /** Dasselbe, abzueglich des eingesetzten Eigenkapitals. */
  kumuliertMitEigenkapitalCent: number;
  restschuldCent: number;
  wertCent: number;
  /** Wert minus Restschuld am Jahresende. */
  nettovermoegenCent: number;
};

export type Kaufbewertungsergebnis = {
  investition: {
    kaufpreisCent: number;
    nebenkosten: Kaufnebenkosten;
    gesamtCent: number;
    ausstattungCent: number;
    /** Kaufpreis ohne Stellplaetze je m² Wohn- und Nutzflaeche. Null ohne Flaeche. */
    kaufpreisJeQmCent: number | null;
  };
  finanzierung: {
    eigenkapitalCent: number;
    foerderungCent: number;
    darlehenCent: number;
    rateMonatCent: number;
    /** Jahr und Monat (JJJJ-MM) der letzten Rate. Null, wenn nicht binnen der Vorschau getilgt. */
    volltilgung: string | null;
    /** Jahr und Monat (JJJJ-MM) der letzten Rate zum festen Zins. Null ohne Zinsbindung oder wenn vorher getilgt. */
    zinsbindungEnde: string | null;
    /** Was danach noch offen ist. */
    restschuldZinsbindungCent: number | null;
    /** Die Rate danach: die hoehere von bisheriger Rate und Restschuld mal Anschlusszins und anfaenglicher Tilgung. */
    anschlussRateMonatCent: number | null;
  };
  miete: {
    wohnungenMonatCent: number;
    wgZimmerMonatCent: number;
    sonstigeFlaechenMonatCent: number;
    stellplaetzeMonatCent: number;
    gesamtMonatCent: number;
    gesamtJahrCent: number;
  };
  /** Was der Vermieter im ersten Jahr selbst traegt. */
  bewirtschaftung: {
    verwaltungCent: number;
    instandhaltungCent: number;
    ruecklageCent: number;
    kontofuehrungCent: number;
    mietausfallCent: number;
    summeCent: number;
  };
  abschreibung: {
    gebaeudebasisCent: number;
    gebaeudeJahrCent: number;
    ausstattungJahrCent: number;
  };
  /** Das erste volle Jahr, je Monat. */
  monat: {
    kaltmieteCent: number;
    bewirtschaftungCent: number;
    zinsCent: number;
    tilgungCent: number;
    cashflowVorSteuernCent: number;
    /** Negativ: eine Erstattung. */
    steuerCent: number;
    /** Der Betrag der Steuer ohne Vorzeichen, fuer die Anzeige neben `erstattung`. */
    steuerBetragCent: number;
    /** Wahr, wenn das Finanzamt erstattet statt fordert. */
    erstattung: boolean;
    cashflowNachSteuernCent: number;
  };
  /** Das erste volle Kalenderjahr, aus dem Kennzahlen und "je Monat" stammen. */
  erstesVollesJahr: number;
  kennzahlen: {
    /** Kaltmiete im Jahr zu Kaufpreis minus Foerderung. */
    bruttomietrenditeHundertstel: number | null;
    /** Kaltmiete minus Bewirtschaftung zu Gesamtinvestition minus Foerderung. */
    nettomietrenditeHundertstel: number | null;
    /** Kaufpreis minus Foerderung durch Jahreskaltmiete. */
    kaufpreisfaktorZehntel: number | null;
    /** Tilgung, Cashflow nach Steuern und Wertzuwachs des ersten Jahres zum Eigenkapital. */
    eigenkapitalrenditeHundertstel: number | null;
    /** Dasselbe ohne Wertzuwachs. */
    eigenkapitalrenditeOhneWertHundertstel: number | null;
  };
  gewinnschwelle: {
    /** Erstes Jahr mit positivem Cashflow nach Steuern. */
    cashflowPositivAb: number | null;
    /** Erstes Jahr, in dem die Summe der Cashflows positiv ist. */
    kumuliertPositivAb: number | null;
    /** Erstes Jahr, in dem auch das Eigenkapital zurueck ist. */
    eigenkapitalZurueckAb: number | null;
    /** Was ueber alle Jahre mit negativem Cashflow zugezahlt wird, als positiver Betrag. */
    zuzahlungCent: number;
  };
  /** Der Verkauf nach der Haltedauer. Null ohne Verkauf oder wenn er hinter der Vorschau laege. */
  verkauf: Verkauf | null;
  jahre: Jahreszeile[];
};

export type Verkauf = {
  /** Verkauft wird am Ende dieses Jahres. */
  jahr: number;
  haltedauerJahre: number;
  verkaufspreisCent: number;
  verkaufskostenCent: number;
  restschuldCent: number;
  /** Mehr als zehn Jahre zwischen Kauf und Verkauf. Rechtlich ungeprueft (ADR 0349). */
  steuerfrei: boolean;
  /** Steuer auf den Veraeusserungsgewinn, 0 wenn steuerfrei oder ohne Gewinn. */
  steuerCent: number;
  /** Was nach Kosten, Abloesung und Steuer uebrig bleibt. */
  erloesCent: number;
  /** Summe der Cashflows nach Steuern bis zum Verkauf. */
  cashflowsCent: number;
  /** Erloes plus Cashflows minus Eigenkapital. */
  gesamtgewinnCent: number;
  /** Interner Zinsfuss auf das Eigenkapital je Jahr. Null ohne Eigenkapital oder ohne Loesung. */
  renditeHundertstel: number | null;
  /** Verkauft wird, bevor die Zinsbindung endet: eine Vorfaelligkeitsentschaedigung ist nicht eingerechnet. */
  vorZinsbindungsende: boolean;
};

// --- Hilfen -----------------------------------------------------------------

/** Ein Satz in Hundertstel Prozent auf einen Betrag, abgeschnitten nach unten. */
function satz(betragCent: number, hundertstel: number): number {
  return anteil(betragCent, hundertstel, 10_000);
}

/** Um einen Satz gesteigert. */
function gesteigert(betragCent: number, hundertstel: number): number {
  return anteil(betragCent, 10_000 + hundertstel, 10_000);
}

/** Ein Verhaeltnis in einer Skala (10.000 fuer Hundertstel Prozent). Null ohne positiven Nenner. */
/**
 * Dasselbe wie `bewerteKauf`, aber null statt eines Abbruchs.
 *
 * Abgebrochen wird, wenn ein Zwischenwert nicht mehr exakt zu rechnen ist
 * (`anteil` in geld.ts): bei einem hohen Kaufpreis zusammen mit einer hohen
 * Steigerung ueber fuenfzig Jahre. Feste Grenzen je Angabe fangen das nicht,
 * weil die Angaben zusammenwirken; deshalb wird gerechnet und nachgesehen.
 * Durchsicht von Lasse an #1051, 2026-10-13.
 */
export function bewerteKaufSicher(e: Kaufbewertungseingabe): Kaufbewertungsergebnis | null {
  try {
    return bewerteKauf(e);
  } catch {
    return null;
  }
}

/**
 * Der interne Zinsfuss einer Reihe von Jahreszahlungen, in Hundertstel
 * Prozent: der Satz, bei dem ihr Barwert null ist. Die erste Zahlung ist der
 * Einsatz (negativ), jede weitere liegt ein Jahr spaeter.
 *
 * Gesucht wird durch Halbieren ueber ganze Hundertstel Prozent, abgezinst mit
 * `anteil` -- ohne Fliesskomma, wie jede andere Rechnung hier (Regel 1). Null,
 * wenn der Barwert zwischen -90 % und +1000 % das Vorzeichen nicht wechselt.
 */
export function zinsfussHundertstel(zahlungen: number[]): number | null {
  // Von hinten nach vorn abgezinst (Horner). Bei einem stark negativen Satz
  // waechst der Wert mit jedem Jahr; gekappt wird bei 1 Milliarde Euro, weil
  // die Suche nur das Vorzeichen braucht und `anteil` exakt bleiben muss.
  const GRENZE = 100_000_000_000;
  const barwert = (r: number) => {
    let wert = 0;
    for (let t = zahlungen.length - 1; t >= 0; t--) {
      const abgezinst = t === zahlungen.length - 1 ? 0 : anteil(wert, 10_000, 10_000 + r);
      wert = Math.max(-GRENZE, Math.min(GRENZE, zahlungen[t] + abgezinst));
    }
    return wert;
  };
  let unten = -9_000;
  let oben = 100_000;
  const bu = barwert(unten);
  const bo = barwert(oben);
  if (bu === 0) return unten;
  if (Math.sign(bu) === Math.sign(bo)) return null;
  while (oben - unten > 1) {
    const mitte = Math.floor((unten + oben) / 2);
    const bm = barwert(mitte);
    if (bm === 0) return mitte;
    if (Math.sign(bm) === Math.sign(bu)) unten = mitte; else oben = mitte;
  }
  return unten;
}

function verhaeltnis(zaehlerCent: number, nennerCent: number, skala: number): number | null {
  if (nennerCent <= 0) return null;
  return anteil(zaehlerCent, skala, nennerCent);
}

/** Flaeche in Zehntel m² mal Betrag je m². */
function jeFlaeche(zehntel: number, jeQmCent: number): number {
  return anteil(jeQmCent * zehntel, 1, 10);
}

/** Die Kaltmiete einer Nutzungsart je Monat. Flaechen je m², sonst je Stueck. */
function monatsmiete(a: Nutzungsartangaben, nachFlaeche: boolean): number {
  return nachFlaeche ? jeFlaeche(a.flaecheZehntel, a.mieteCent) : a.anzahl * a.mieteCent;
}

function ruecklage(a: Nutzungsartangaben, nachFlaeche: boolean): number {
  return nachFlaeche ? jeFlaeche(a.flaecheZehntel, a.ruecklageCent) : a.anzahl * a.ruecklageCent;
}

const ARTEN = [
  { schluessel: 'wohnungen', nachFlaeche: true },
  { schluessel: 'wgZimmer', nachFlaeche: false },
  { schluessel: 'sonstigeFlaechen', nachFlaeche: true },
  { schluessel: 'stellplaetze', nachFlaeche: false },
] as const;

// --- Rechnung ---------------------------------------------------------------

export function bewerteKauf(e: Kaufbewertungseingabe): Kaufbewertungsergebnis {
  // Investition
  const nebenkosten: Kaufnebenkosten = {
    maklerCent: satz(e.kaufpreisCent, e.maklerHundertstel),
    notarCent: satz(e.kaufpreisCent, e.notarHundertstel),
    grundbuchCent: satz(e.kaufpreisCent, e.grundbuchHundertstel),
    grunderwerbsteuerCent: satz(e.kaufpreisCent, e.grunderwerbsteuerHundertstel),
    renovierungCent: e.renovierungCent,
    summeCent: 0,
  };
  nebenkosten.summeCent = nebenkosten.maklerCent + nebenkosten.notarCent + nebenkosten.grundbuchCent
    + nebenkosten.grunderwerbsteuerCent + nebenkosten.renovierungCent;
  const gesamtCent = e.kaufpreisCent + nebenkosten.summeCent;
  // Sanitaer gehoert zum Gebaeude und wird mit ihm abgeschrieben, nicht ueber
  // zehn Jahre (Durchsicht von Lasse an #1051, steuerlich ungeprueft). Das
  // Feld bleibt in der Eingabe, damit aeltere Bewertungen lesbar sind.
  const ausstattungCent = e.kuecheCent + e.sonstigeAusstattungCent;
  const flaecheZehntel = e.wohnungen.flaecheZehntel + e.sonstigeFlaechen.flaecheZehntel;
  const ohneStellplaetze = e.kaufpreisCent - e.stellplaetze.anzahl * e.kaufpreisStellplatzCent;
  const kaufpreisJeQmCent = flaecheZehntel > 0 && ohneStellplaetze > 0
    ? anteil(ohneStellplaetze, 10, flaecheZehntel)
    : null;

  // Finanzierung
  const darlehenCent = Math.max(0, gesamtCent - e.eigenkapitalCent - e.foerderungCent);
  const rateMonatCent = anteil(darlehenCent, e.zinsHundertstel + e.tilgungHundertstel, 120_000);

  // Miete und Kosten des ersten Jahres je Nutzungsart, je Monat
  const mieteJeArt = ARTEN.map((a) => monatsmiete(e[a.schluessel], a.nachFlaeche));
  const anzahlen = ARTEN.map((a) => e[a.schluessel].anzahl);
  // Bei einer Eigentumswohnung kommen Verwaltung und Ruecklage aus dem
  // Hausgeld: was nicht umgelegt wird und nicht in die Ruecklage geht, traegt
  // der Vermieter und kann es absetzen (wie die Verwaltung); die Ruecklage
  // traegt er auch, absetzen kann er sie nicht. Die Instandhaltung je Einheit
  // bleibt -- sie ist das eigene Sondereigentum, das kein Hausgeld deckt.
  const wohnung = e.objektart === 'wohnung';
  const verwaltungMonat = wohnung
    ? Math.max(0, e.hausgeldCent - e.hausgeldUmlagefaehigCent - e.hausgeldRuecklageCent)
    : ARTEN.reduce((s, a, i) => s + anzahlen[i] * e[a.schluessel].verwaltungCent, 0);
  const instandhaltungMonat = ARTEN.reduce((s, a, i) => s + anzahlen[i] * e[a.schluessel].instandhaltungCent, 0);
  const ruecklageMonat = wohnung
    ? e.hausgeldRuecklageCent
    : ARTEN.reduce((s, a) => s + ruecklage(e[a.schluessel], a.nachFlaeche), 0);

  // Abschreibung: Gebaeudeanteil von Kaufpreis und Nebenkosten ohne Ausstattung.
  // Die Renovierung betrifft nie den Grund: sie zaehlt ganz zum Gebaeude und
  // wird nicht mit dem Gebaeudeanteil geteilt (Durchsicht von Lasse).
  const gebaeudebasisCent =
    satz(Math.max(0, gesamtCent - nebenkosten.renovierungCent - ausstattungCent), e.gebaeudeanteilHundertstel)
    + nebenkosten.renovierungCent;
  const afaGebaeudeJahr = satz(gebaeudebasisCent, e.afaGebaeudeHundertstel);
  const afaAusstattungJahr = satz(ausstattungCent, e.afaAusstattungHundertstel);

  // Vorschau. Sie beginnt im Monat nach dem Kauf, wenn Miete und Kosten
  // uebergehen; das Kaufjahr ist dann ein Teiljahr. Miete und Kosten stehen
  // als Jahresbetrag und gelten im Teiljahr anteilig, ebenso die
  // Abschreibung (zeitanteilig im Jahr der Anschaffung). Gesteigert wird
  // ab dem zweiten vollen Jahr: im ersten gilt, was der Vermieter eintraegt.
  const kaufmonat = Number(e.kaufdatum.slice(5, 7)) || 12;
  const kaufjahr = Number(e.kaufdatum.slice(0, 4));
  const startjahr = kaufmonat === 12 ? kaufjahr + 1 : kaufjahr;
  const startmonat = kaufmonat === 12 ? 1 : kaufmonat + 1;
  let restschuld = darlehenCent;
  let wert = e.kaufpreisCent;
  let restGebaeude = gebaeudebasisCent;
  let restAusstattung = ausstattungCent;
  let volltilgung: string | null = null;
  let zinsbindungEnde: string | null = null;
  let restschuldZinsbindungCent: number | null = null;
  let anschlussRateMonatCent: number | null = null;
  let zinsAktuell = e.zinsHundertstel;
  let rateAktuell = rateMonatCent;
  const wechselNachMonaten = e.zinsbindungJahre > 0 ? e.zinsbindungJahre * 12 : null;
  let mieten = mieteJeArt.map((m) => m * 12);
  let verwaltung = verwaltungMonat * 12;
  let instandhaltung = instandhaltungMonat * 12;
  let ruecklageJahr = ruecklageMonat * 12;
  let kontofuehrung = e.kontofuehrungMonatCent * 12;
  let kumuliert = 0;
  let laufend = 0;
  let volleJahre = 0;
  const jahre: Jahreszeile[] = [];
  const monatText = (jahr: number, monat: number) => `${jahr}-${String(monat).padStart(2, '0')}`;

  for (let j = 0; j < VORSCHAU_JAHRE; j++) {
    const jahr = startjahr + j;
    const ersterMonat = j === 0 ? startmonat : 1;
    const monate = 13 - ersterMonat;
    if (monate === 12) {
      volleJahre += 1;
      if (volleJahre > 1) {
        mieten = mieten.map((m) => gesteigert(m, e.mietsteigerungHundertstel));
        verwaltung = gesteigert(verwaltung, e.kostensteigerungHundertstel);
        instandhaltung = gesteigert(instandhaltung, e.kostensteigerungHundertstel);
        ruecklageJahr = gesteigert(ruecklageJahr, e.kostensteigerungHundertstel);
        kontofuehrung = gesteigert(kontofuehrung, e.kostensteigerungHundertstel);
      }
    }
    const teil = (jahresbetrag: number) => (monate === 12 ? jahresbetrag : anteil(jahresbetrag, monate, 12));
    const mietenJetzt = mieten.map(teil);
    const kaltmiete = mietenJetzt.reduce((s, m) => s + m, 0);
    const mietausfall = ARTEN.reduce((s, a, i) => s + satz(mietenJetzt[i], e[a.schluessel].mietausfallHundertstel), 0);
    const verwaltungJetzt = teil(verwaltung);
    const instandhaltungJetzt = teil(instandhaltung);
    const kontofuehrungJetzt = teil(kontofuehrung);
    const bewirtschaftung = verwaltungJetzt + instandhaltungJetzt + teil(ruecklageJahr) + kontofuehrungJetzt + mietausfall;

    let zins = 0;
    let tilgung = 0;
    for (let monat = ersterMonat; monat <= 12; monat++, laufend++) {
      wert = anteil(wert, 120_000 + e.wertsteigerungHundertstel, 120_000);
      if (restschuld === 0) continue;
      // Ende der Zinsbindung: fuer die Restschuld gilt der Anschlusszins. Die
      // Rate ist die hoehere von bisheriger Rate und dem Angebot einer Bank
      // (Restschuld mal Anschlusszins und dieselbe anfaengliche Tilgung). Sie
      // sinkt also nie: die Bankrechnung allein liesse sie auf der kleineren
      // Restschuld oft fallen, und der Cashflow saehe nach dem Zinsanstieg
      // besser aus als vorher (Nico, 2026-10-13).
      if (wechselNachMonaten !== null && laufend === wechselNachMonaten) {
        zinsbindungEnde = monat === 1 ? monatText(jahr - 1, 12) : monatText(jahr, monat - 1);
        restschuldZinsbindungCent = restschuld;
        zinsAktuell = e.anschlusszinsHundertstel;
        rateAktuell = Math.max(rateMonatCent, anteil(restschuld, e.anschlusszinsHundertstel + e.tilgungHundertstel, 120_000));
        anschlussRateMonatCent = rateAktuell;
      }
      const zinsMonat = anteil(restschuld, zinsAktuell, 120_000);
      const tilgungMonat = Math.min(restschuld, Math.max(0, rateAktuell - zinsMonat));
      zins += zinsMonat;
      tilgung += tilgungMonat;
      restschuld -= tilgungMonat;
      if (restschuld === 0) volltilgung = monatText(jahr, monat);
    }

    const afaGebaeude = Math.min(restGebaeude, teil(afaGebaeudeJahr));
    const afaAusstattung = Math.min(restAusstattung, teil(afaAusstattungJahr));
    restGebaeude -= afaGebaeude;
    restAusstattung -= afaAusstattung;
    const abschreibung = afaGebaeude + afaAusstattung;

    const cashflowVor = kaltmiete - bewirtschaftung - zins - tilgung;
    // Miete, die ausfaellt, wird auch nicht versteuert: der Mietausfall mindert
    // die Steuer, die Ruecklage nicht (Durchsicht von Lasse an #1051).
    const zuVersteuern = kaltmiete - mietausfall - verwaltungJetzt - instandhaltungJetzt - kontofuehrungJetzt - zins - abschreibung;
    const steuer = satz(zuVersteuern, e.grenzsteuersatzHundertstel);
    const cashflowNach = cashflowVor - steuer;
    kumuliert += cashflowNach;

    jahre.push({
      jahr,
      monate,
      ersterMonat,
      kaltmieteCent: kaltmiete,
      bewirtschaftungCent: bewirtschaftung,
      zinsCent: zins,
      tilgungCent: tilgung,
      cashflowVorSteuernCent: cashflowVor,
      abschreibungCent: abschreibung,
      zuVersteuernCent: zuVersteuern,
      steuerCent: steuer,
      cashflowNachSteuernCent: cashflowNach,
      kumuliertCent: kumuliert,
      kumuliertMitEigenkapitalCent: kumuliert - e.eigenkapitalCent,
      restschuldCent: restschuld,
      wertCent: wert,
      nettovermoegenCent: wert - restschuld,
    });
  }

  // Kennzahlen und "je Monat" aus dem ersten vollen Jahr: ein Teiljahr
  // verzerrte jede Rendite.
  const ersterVollerIndex = jahre.findIndex((z) => z.monate === 12);
  const erstes = jahre[ersterVollerIndex];
  const mietausfallErstes = ARTEN.reduce((s, a, i) => s + satz(mieteJeArt[i] * 12, e[a.schluessel].mietausfallHundertstel), 0);
  const wertDavor = ersterVollerIndex > 0 ? jahre[ersterVollerIndex - 1].wertCent : e.kaufpreisCent;
  const wertzuwachs = erstes.wertCent - wertDavor;
  const ek = e.eigenkapitalCent;

  return {
    investition: {
      kaufpreisCent: e.kaufpreisCent,
      nebenkosten,
      gesamtCent,
      ausstattungCent,
      kaufpreisJeQmCent,
    },
    finanzierung: {
      eigenkapitalCent: ek,
      foerderungCent: e.foerderungCent,
      darlehenCent,
      rateMonatCent,
      volltilgung,
      zinsbindungEnde,
      restschuldZinsbindungCent,
      anschlussRateMonatCent,
    },
    miete: {
      wohnungenMonatCent: mieteJeArt[0],
      wgZimmerMonatCent: mieteJeArt[1],
      sonstigeFlaechenMonatCent: mieteJeArt[2],
      stellplaetzeMonatCent: mieteJeArt[3],
      gesamtMonatCent: mieteJeArt.reduce((s, m) => s + m, 0),
      gesamtJahrCent: erstes.kaltmieteCent,
    },
    bewirtschaftung: {
      verwaltungCent: verwaltungMonat * 12,
      instandhaltungCent: instandhaltungMonat * 12,
      ruecklageCent: ruecklageMonat * 12,
      kontofuehrungCent: e.kontofuehrungMonatCent * 12,
      mietausfallCent: mietausfallErstes,
      summeCent: erstes.bewirtschaftungCent,
    },
    abschreibung: {
      gebaeudebasisCent,
      gebaeudeJahrCent: afaGebaeudeJahr,
      ausstattungJahrCent: Math.min(ausstattungCent, afaAusstattungJahr),
    },
    monat: {
      kaltmieteCent: anteil(erstes.kaltmieteCent, 1, 12),
      bewirtschaftungCent: anteil(erstes.bewirtschaftungCent, 1, 12),
      zinsCent: anteil(erstes.zinsCent, 1, 12),
      tilgungCent: anteil(erstes.tilgungCent, 1, 12),
      cashflowVorSteuernCent: anteil(erstes.cashflowVorSteuernCent, 1, 12),
      steuerCent: anteil(erstes.steuerCent, 1, 12),
      steuerBetragCent: Math.abs(anteil(erstes.steuerCent, 1, 12)),
      erstattung: erstes.steuerCent < 0,
      cashflowNachSteuernCent: anteil(erstes.cashflowNachSteuernCent, 1, 12),
    },
    erstesVollesJahr: erstes.jahr,
    kennzahlen: {
      bruttomietrenditeHundertstel: verhaeltnis(erstes.kaltmieteCent, e.kaufpreisCent - e.foerderungCent, 10_000),
      nettomietrenditeHundertstel: verhaeltnis(
        erstes.kaltmieteCent - erstes.bewirtschaftungCent, gesamtCent - e.foerderungCent, 10_000,
      ),
      kaufpreisfaktorZehntel: verhaeltnis(e.kaufpreisCent - e.foerderungCent, erstes.kaltmieteCent, 10),
      eigenkapitalrenditeHundertstel: verhaeltnis(
        erstes.tilgungCent + erstes.cashflowNachSteuernCent + wertzuwachs, ek, 10_000,
      ),
      eigenkapitalrenditeOhneWertHundertstel: verhaeltnis(
        erstes.tilgungCent + erstes.cashflowNachSteuernCent, ek, 10_000,
      ),
    },
    gewinnschwelle: {
      cashflowPositivAb: jahre.find((z) => z.cashflowNachSteuernCent > 0)?.jahr ?? null,
      kumuliertPositivAb: jahre.find((z) => z.kumuliertCent > 0)?.jahr ?? null,
      eigenkapitalZurueckAb: jahre.find((z) => z.kumuliertMitEigenkapitalCent > 0)?.jahr ?? null,
      zuzahlungCent: jahre.reduce((s, z) => s - Math.min(0, z.cashflowNachSteuernCent), 0),
    },
    verkauf: verkaufNach(e, jahre, ersterVollerIndex, gesamtCent),
    jahre,
  };
}

/**
 * Der Verkauf am Ende des letzten Haltejahres. Gezaehlt werden volle Jahre ab
 * dem ersten vollen; das Teiljahr davor gehoert mit dazu.
 *
 * Steuer: ein Gewinn ist nach mehr als zehn Jahren zwischen Kauf und Verkauf
 * steuerfrei, sonst gilt der Grenzsteuersatz auf Verkaufspreis minus Kosten
 * minus Anschaffungskosten abzueglich der Abschreibung. Ein Verlust wird nicht
 * gegengerechnet. Rechtlich ungeprueft (ADR 0349).
 */
function verkaufNach(
  e: Kaufbewertungseingabe,
  jahre: Jahreszeile[],
  ersterVollerIndex: number,
  gesamtCent: number,
): Verkauf | null {
  if (e.haltedauerJahre <= 0) return null;
  const letzter = ersterVollerIndex + e.haltedauerJahre - 1;
  if (letzter >= jahre.length) return null;
  const zeile = jahre[letzter];
  const gehalten = jahre.slice(0, letzter + 1);

  const verkaufskostenCent = satz(zeile.wertCent, e.verkaufskostenHundertstel);
  const kaufjahr = Number(e.kaufdatum.slice(0, 4));
  const steuerfrei = zeile.jahr - kaufjahr > 10 || (zeile.jahr - kaufjahr === 10 && e.kaufdatum.slice(5) !== '12-31');
  const abgeschrieben = gehalten.reduce((s, z) => s + z.abschreibungCent, 0);
  const gewinn = zeile.wertCent - verkaufskostenCent - (gesamtCent - abgeschrieben);
  const steuerCent = steuerfrei || gewinn <= 0 ? 0 : satz(gewinn, e.grenzsteuersatzHundertstel);
  const erloesCent = zeile.wertCent - verkaufskostenCent - zeile.restschuldCent - steuerCent;
  const cashflowsCent = gehalten.reduce((s, z) => s + z.cashflowNachSteuernCent, 0);

  // Jahreszahlungen fuer den Zinsfuss: der Einsatz am Anfang, das Teiljahr
  // zusammen mit dem ersten vollen Jahr, der Erloes im letzten.
  const zahlungen = [-e.eigenkapitalCent];
  for (let i = ersterVollerIndex; i <= letzter; i++) {
    let z = jahre[i].cashflowNachSteuernCent;
    if (i === ersterVollerIndex) for (let k = 0; k < ersterVollerIndex; k++) z += jahre[k].cashflowNachSteuernCent;
    if (i === letzter) z += erloesCent;
    zahlungen.push(z);
  }

  const monateBisVerkauf = gehalten.reduce((s, z) => s + z.monate, 0);
  return {
    jahr: zeile.jahr,
    haltedauerJahre: e.haltedauerJahre,
    verkaufspreisCent: zeile.wertCent,
    verkaufskostenCent,
    restschuldCent: zeile.restschuldCent,
    steuerfrei,
    steuerCent,
    erloesCent,
    cashflowsCent,
    gesamtgewinnCent: erloesCent + cashflowsCent - e.eigenkapitalCent,
    renditeHundertstel: e.eigenkapitalCent > 0 ? zinsfussHundertstel(zahlungen) : null,
    vorZinsbindungsende: e.zinsbindungJahre > 0 && zeile.restschuldCent > 0 && monateBisVerkauf < e.zinsbindungJahre * 12,
  };
}
