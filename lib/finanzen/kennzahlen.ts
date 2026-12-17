// Die Finanzkennzahlen eines Hauses und eines Bestands. ADR 0109.
//
// Was ein Vermieter von seinem Haus wissen will, in einer Handvoll Zahlen:
// was hereinkommt, was er selbst traegt, was die Bank bekommt, was uebrig
// bleibt — und wie sich das zum Kaufpreis und zum eingesetzten Eigenkapital
// verhaelt. Die Kennzahlen folgen dem, was Renditerechner und Vermieter-Excel
// ueblicherweise fuehren: Brutto- und Nettomietrendite, Eigenkapitalrendite,
// Kaufpreisfaktor, Cashflow vor Steuern, Kapitaldienst mit Zins und Tilgung,
// Restschuld, Beleihung, Schuldendienstdeckung, Leerstandsquote.
//
// Diese Datei rechnet und liest nichts: keine Datenbank, kein Netz, kein
// Datum von der Uhr. Wer sie aufruft, gibt Zeilen herein und bekommt Zahlen
// zurueck (lib/server/finanzen.ts am Server, app/anbindung/mock.ts im
// Browser). Sie liegt neben und nicht in lib/abrechnung/: sie ist keine
// Umlage, und die Umlagelogik ist einzweckgebunden (AGENTS.md). Die
// Kalenderarithmetik der Stufen nimmt sie aber von dort — eine zweite Fassung
// liefe auseinander, und die schlechtere merkt niemand (ADR 0050).
//
// AGENTS.md Regel 1: Betraege sind ganze Cent, jede Division laeuft ueber
// geld.ts. Prozentsaetze sind deshalb ganze Zahlen in Hundertstel Prozent
// (4,37 % stehen als 437), Faktoren ganze Zahlen in Zehnteln (22,4 als 224).
// Was nicht zu rechnen ist, weil ein Nenner fehlt, ist null und nicht 0 —
// eine Rendite von 0 % waere eine Aussage, "unbekannt" ist keine.

import { anteil } from '../abrechnung/geld';
import { betragImZeitraum, type Betragsstufe } from '../abrechnung/abrechnung';
import { tage, type Tag, type Zeitraum } from '../abrechnung/zeit';

// --- Eingaben ---------------------------------------------------------------

export type Einheitfinanz = {
  id: string;
  /** Zehntel Quadratmeter, 72,5 m² als 725. Null, wenn unbekannt. */
  wohnflaecheZehntel: number;
};

export type Mietverhaeltnisfinanz = {
  id: string;
  einheitId: string;
  von: Tag;
  /** Ein laufendes Mietverhaeltnis endet am Weltende: '9999-12-31'. */
  bis: Tag;
  /** Die Mietstufen. Leer heisst unbekannt, nicht null Euro. */
  kaltmieten: Betragsstufe[];
  /** Betriebs- und Heizkostenvorauszahlung je Stufe als eine Summe. Leer: unbekannt. */
  vorauszahlungen: Betragsstufe[];
};

export type Zahlungseingang = {
  tag: Tag;
  betragCent: number;
  /**
   * Eine einzelne Zahlung und nicht die vom Vermieter bestaetigte Summe.
   *
   * Entscheidet, ob sich ueberhaupt etwas ueber einzelne Monate sagen laesst.
   * Eine Jahressumme, verbucht auf das Ende des Zeitraums, taugt dafuer nicht
   * -- sie sagt, wieviel im Jahr kam, und nichts darueber, wann.
   *
   * **Freiwillig, und fehlend heisst `false`.** Wer es nicht setzt, bekommt
   * die vorsichtige Lesart: keine Monatsaufloesung behauptet. Der umgekehrte
   * Vorbelegungswert waere gefaehrlich -- eine vergessene Angabe liesse die
   * Oberflaeche Saeulen zeichnen, die nichts messen.
   * → ADR 0157, ADR 0171
   */
  einzeln?: boolean;
  /**
   * Das Mietverhaeltnis, an dem die Zahlung steht. Verglichen wird je
   * Mietverhaeltnis (ADR 0399, Punkt 4): Einzelzahlungen vor der bestaetigten
   * Summe, nie beide addiert (ADR 0157), und eines ohne jede Angabe zieht sein
   * Soll nicht ab. **Fehlt es**, gelten alle Zahlungen ohne Kennung als eine
   * Gruppe gegen das Soll aller Mietverhaeltnisse des Hauses; entweder alle
   * Zahlungen tragen es oder keine. Der Server gibt es immer mit.
   */
  mietverhaeltnisId?: string;
  /**
   * Nur an der bestaetigten Summe: wofuer sie steht (Migration 0140). Die
   * Vorauszahlung aus dem Schritt Kosten wird nur mit der vereinbarten
   * Vorauszahlung verglichen, die Kaltmiete ist dann "nicht erfasst"; die in
   * den Finanzen bestaetigte Miete mit Kaltmiete und Vorauszahlung. Fehlt es:
   * `vorauszahlung`.
   *
   * `monat` (ADR 0466): die Miete dieses einen Monats ist bezahlt, aus dem
   * Fenster „Mieteingänge“ oder einer in Monate gelesenen Jahresbestaetigung.
   * `tag` ist der Erste des Monats, `betragCent` zaehlt nicht: als eingegangen
   * gilt die Gesamtmiete des Monats. Eine Zeile je Monat; ein Monat ohne
   * Zeile ist nicht bezahlt.
   */
  umfang?: 'vorauszahlung' | 'miete' | 'monat';
  /**
   * Nur an der bestaetigten Summe: "vollstaendig gezahlt" (ADR 0303, ADR
   * 0399). Dann gilt als eingegangen das vereinbarte Soll, nicht `betragCent`.
   */
  vollstaendig?: boolean;
  /**
   * Nur an der bestaetigten Miete: bis zu welchem Tag sie reicht, das Ende der
   * begonnenen Monate beim Bestaetigen (ADR 0399, Punkt 3). Fehlt es, das Ende
   * des Zeitraums.
   */
  bestaetigtBis?: Tag;
};

export type Kostenzeilefinanz = {
  /** Die Kostenart, etwa "Hauswart". Gleiche Bezeichnungen werden zusammengefasst. */
  bezeichnung: string;
  betragCent: number;
  /**
   * Geht die Zeile auf die Mieter oder bleibt sie beim Vermieter. Null: noch
   * nicht verteilt -- die Zeile hat noch keinen Verteilerschluessel, der wird
   * bei der Abrechnung festgelegt (ADR 0254). Sie zaehlt dann weder zu den
   * umlagefaehigen noch zu den nicht umlagefaehigen Kosten.
   */
  umlagefaehig: boolean | null;
};

export type Anschaffungfinanz = {
  kaufpreisCent: number;
  nebenkostenCent: number;
  gekauftAm: Tag | null;
};

export type Darlehenfinanz = {
  id: string;
  bezeichnung: string;
  darlehenssummeCent: number;
  auszahlungAm: Tag;
  /** 3,25 % als 325. */
  zinsHundertstel: number;
  rateMonatCent: number;
  restschuldCent: number;
  restschuldAm: Tag;
  zinsbindungBis: Tag | null;
};

export type Finanzeingabe = {
  zeitraum: Zeitraum;
  /** Nur die Wohnungen, die vermietet werden. Eine selbst bewohnte zaehlt nicht als Leerstand. */
  einheiten: Einheitfinanz[];
  mietverhaeltnisse: Mietverhaeltnisfinanz[];
  zahlungen: Zahlungseingang[];
  /** Die Kostenzeilen, die in den Zeitraum fallen. Die Auswahl trifft der Aufrufer. */
  kosten: Kostenzeilefinanz[];
  anschaffung: Anschaffungfinanz | null;
  darlehen: Darlehenfinanz[];
  /**
   * Heute, JJJJ-MM-TT, vom Aufrufer; diese Datei liest keine Uhr. Bis zum
   * Ende des Monats, in dem heute liegt, zaehlt das Soll fuer die Abweichung
   * vom Soll (ADR 0393): die begonnenen Monate des Zeitraums, nicht
   * tagesgenau, weil die Miete zu Monatsbeginn faellig ist. Dazu der Tag der
   * aktuellen Kaltmiete im laufenden Zeitraum (#1284, Punkt 3).
   *
   * **Fehlt es, zaehlt das Soll des ganzen Zeitraums**, wie bei einem
   * vergangenen. Der Server gibt es immer mit (lib/server/finanzen.ts).
   */
  heute?: Tag;
};

// --- Ergebnis ---------------------------------------------------------------

/**
 * Die Summen, aus denen alles Weitere folgt.
 *
 * Getrennt von den Kennzahlen, weil sich Summen ueber mehrere Haeuser
 * addieren lassen und Renditen nicht: die Rendite eines Bestands ist die
 * Rendite seiner Summen, nicht der Durchschnitt der Renditen.
 */
export type Finanzbasis = {
  tage: number;
  einheiten: number;
  wohnflaecheZehntel: number;

  /** Was laut Vertrag hereinkommen sollte. */
  sollKaltmieteCent: number;
  sollVorauszahlungCent: number;
  sollGesamtCent: number;
  /** Falsch, wenn ein Mietverhaeltnis im Zeitraum keine Mietstufe traegt. Dann ist das Soll zu niedrig. */
  mieteBekannt: boolean;
  /**
   * Die Kaltmiete je Monat am Tag `monatsmieteAm`, ueber alle Mietverhaeltnisse,
   * die an diesem Tag laufen. Im laufenden Zeitraum ist das heute, in einem
   * vergangenen sein letzter Tag (#1284, Punkt 3). Bis zum 2026-10-21 war es
   * immer der letzte Tag, und die „aktuelle“ Miete wechselte mit dem Reiter.
   */
  monatsmieteAktuellCent: number;
  /**
   * Der Tag, an dem `monatsmieteAktuellCent` gilt. Ueber mehrere Haeuser nur,
   * wenn er fuer alle derselbe ist, sonst null (verschiedene Wirtschaftsjahre).
   */
  monatsmieteAm: Tag | null;

  /**
   * Was tatsaechlich eingegangen ist, soweit erfasst: je Mietverhaeltnis
   * Einzelzahlungen vor bestaetigter Miete vor bestaetigter Vorauszahlung, nie
   * addiert (ADR 0157, ADR 0399); "vollstaendig gezahlt" mit dem Soll.
   */
  istCent: number;
  zahlungenErfasst: boolean;
  /**
   * Das Soll, gegen das die Abweichung steht: Kaltmiete und Vorauszahlung
   * der begonnenen Monate bis heute (`Finanzeingabe.heute`, ADR 0393), je
   * Mietverhaeltnis nur so weit und nur von der Art, wie ein Eingang dagegen
   * steht (ADR 0399, Punkt 4): bei bestaetigter Vorauszahlung nur die
   * Vorauszahlung, ohne jede Angabe nichts. Liegt
   * der Zeitraum ganz zurueck, ist es `sollGesamtCent`; liegt er ganz vorn,
   * null Cent. Null, solange keine Zahlung erfasst ist -- dann gibt es keinen
   * Vergleich. In der Summe mehrerer Haeuser nur die Haeuser mit Abweichung.
   */
  sollBisHeuteCent: number | null;
  /**
   * Eingegangen abzueglich `sollBisHeuteCent`: unter null fehlt Geld, ueber
   * null ist mehr eingegangen. Null, solange keine Zahlung erfasst ist, denn
   * dann ist das Ist unbekannt und nicht null. Ueber mehrere Haeuser die
   * Summe der Abweichungen, die bekannt sind; null, wenn keine bekannt ist
   * (ADR 0393, Punkt 4). Steht hier, damit die Oberflaeche die Differenz
   * nicht selbst rechnet (#1178, Punkt 1). Das Ist selbst ist unveraendert,
   * mit seinen bekannten Grenzen (#702).
   */
  abweichungVomSollCent: number | null;
  /**
   * Die Kaltmiete, gegen die kein Eingang steht, weil fuer ihr
   * Mietverhaeltnis nur die Vorauszahlung bestaetigt ist (ADR 0399, Punkt 4):
   * das Kaltmiete-Soll derselben Monate. Sie steht nicht in
   * `sollBisHeuteCent`; die Oberflaeche nennt sie "nicht erfasst". Null Cent,
   * wenn es keine solche gibt.
   */
  kaltmieteNichtErfasstCent: number;
  /**
   * Ob die Zahlungen auf mehr als einen Tag verteilt sind. Falsch, wenn nur
   * eine bestaetigte Jahressumme dasteht (verbucht auf das Ende des
   * Zeitraums): dann sagt eine Saeule je Monat nichts, und die Oberflaeche
   * zeigt das Ist nur als Summe.
   */
  zahlungenMonatlich: boolean;

  /** Alle Kosten: umlagefaehig, nicht umlagefaehig und noch nicht verteilt. */
  kostenGesamtCent: number;
  kostenUmlagefaehigCent: number;
  kostenNichtUmlagefaehigCent: number;
  /**
   * Kosten ohne Verteilerschluessel, noch nicht verteilt (ADR 0254). Eine
   * dritte Klasse: sie gehen nicht in die Vermieterkosten, den Leerstandsanteil
   * und alles, was daraus folgt (Nettomietertrag, Cashflow, Renditen) -- dort
   * wuerden sie still als getragen oder umgelegt gezaehlt. Steht hier mehr als
   * null, sind diese Zahlen vorlaeufig; die Oberflaeche sagt es mit der Zahl
   * der Zeilen darunter.
   */
  kostenNochNichtVerteiltCent: number;
  /** Wie viele Kostenzeilen noch keinen Verteilerschluessel haben. Der Anlass fuer den Hinweis. */
  kostenNochNichtVerteiltZeilen: number;
  /** Der Teil der umlagefaehigen Kosten, der auf leere Tage entfaellt, tagesanteilig geschaetzt. */
  leerstandsanteilCent: number;
  /** Nicht umlagefaehige Kosten und Leerstandsanteil: was der Vermieter selbst traegt. */
  vermieterkostenCent: number;

  leerstandstage: number;
  einheitentage: number;

  /** Kaltmiete abzueglich Vermieterkosten. Die Zahl vor der Bank. */
  nettoMietertragCent: number;

  kaufpreisCent: number | null;
  nebenkostenCent: number | null;
  darlehenssummeCent: number;

  kapitaldienstCent: number;
  zinsCent: number;
  tilgungCent: number;
  restschuldAnfangCent: number;
  restschuldEndeCent: number;

  /** Nettomietertrag abzueglich Kapitaldienst. Was vor Steuern uebrig bleibt. */
  cashflowCent: number;
  /** Cashflow plus Tilgung: was der Vermieter je Jahr an Vermoegen aufbaut. */
  vermoegenszuwachsCent: number;
};

export type Finanzkennzahlen = Finanzbasis & {
  /** Kaufpreis plus Nebenkosten abzueglich Darlehen. Null ohne Kaufpreis. */
  eigenkapitalCent: number | null;
  /** Jahreskaltmiete zu Kaufpreis. */
  bruttomietrenditeHundertstel: number | null;
  /** Nettomietertrag zu Kaufpreis samt Nebenkosten. */
  nettomietrenditeHundertstel: number | null;
  /** Cashflow zu Eigenkapital. */
  eigenkapitalrenditeHundertstel: number | null;
  /** Cashflow samt Tilgung zu Eigenkapital. */
  gesamtrenditeHundertstel: number | null;
  /** Kaufpreis in Jahreskaltmieten, in Zehnteln. */
  kaufpreisfaktorZehntel: number | null;
  /** Restschuld am Ende zu Kaufpreis. */
  beleihungHundertstel: number | null;
  /** Nettomietertrag zu Kapitaldienst. Ueber 100 traegt sich das Haus. */
  schuldendienstdeckungHundertstel: number | null;
  /** Leere Wohnungstage zu allen Wohnungstagen. */
  leerstandsquoteHundertstel: number;
  /** Vermieterkosten zu Kaltmiete. */
  kostenquoteHundertstel: number | null;
  /** Die aktuelle Kaltmiete je Quadratmeter und Monat. */
  mieteJeQmMonatCent: number | null;
};

export type Finanzmonat = {
  /** JJJJ-MM. */
  monat: string;
  sollCent: number;
  istCent: number;
};

export type Kostenart = {
  bezeichnung: string;
  betragCent: number;
  /** Null: noch nicht verteilt, siehe `Kostenzeilefinanz`. */
  umlagefaehig: boolean | null;
};

export type Darlehensstand = {
  id: string;
  bezeichnung: string;
  zinsHundertstel: number;
  rateMonatCent: number;
  zinsbindungBis: Tag | null;
  /** Falsch, wenn das Darlehen im Zeitraum noch nicht ausgezahlt oder schon getilgt war. */
  laeuft: boolean;
  restschuldAnfangCent: number;
  zinsCent: number;
  tilgungCent: number;
  kapitaldienstCent: number;
  restschuldEndeCent: number;
};

export type Restschuldjahr = {
  jahr: number;
  restschuldCent: number;
};

export type Objektfinanzen = {
  kennzahlen: Finanzkennzahlen;
  monate: Finanzmonat[];
  kostenNachArt: Kostenart[];
  darlehen: Darlehensstand[];
  /** Die Restschuld am Ende des Zeitraums und der folgenden Jahre, bis sie null ist. */
  restschuldverlauf: Restschuldjahr[];
  /**
   * Die Mietverhaeltnisse, deren Miete fuer die begonnenen Monate nicht
   * bestaetigt ist und fuer die keine Einzelzahlungen vorliegen: nach ihnen
   * fragen die Finanzen dezent (ADR 0399, Punkt 1). In der Reihenfolge von
   * `Finanzeingabe.mietverhaeltnisse`. Im laufenden Abrechnungsjahr gilt eine
   * Bestaetigung bis zu dessen Ende; danach steht ein Mietverhaeltnis wieder
   * hier, wenn sie nicht ueber das ganze Jahr reicht (Festlegung 2026-10-18,
   * offen in ADR 0399).
   */
  mieteOffen: MieteOffen[];
  /**
   * Bis zu welchem Tag eine Bestaetigung jetzt gaelte: das Ende der begonnenen
   * Monate (ADR 0393, 0399 Punkt 3). Null, wenn der Zeitraum nach heute
   * beginnt; dann gibt es nichts zu bestaetigen.
   */
  mieteBestaetigungBis: Tag | null;
  /**
   * Dieselben Kennzahlen und Monate unter der Annahme, dass seit der letzten
   * Bestaetigung alles bezahlt wurde (Issue #1234, ADR 0399, Folgen vom
   * 2026-10-18). Null, wenn es keinen Unterschied zum bestaetigten Stand gibt:
   * alles bis heute bestaetigt, Einzelzahlungen der Bank, oder der Zeitraum
   * beginnt erst nach heute. **Eine Annahme, kein Eingang**: die Oberflaeche
   * zeigt sie nur deutlich als solche gekennzeichnet und rechnet nichts selbst.
   */
  unterAnnahme: UnterAnnahme | null;
};

/** Die Finanzen unter der Annahme „alles bezahlt seit der letzten Bestätigung“ (#1234). */
export type UnterAnnahme = {
  kennzahlen: Finanzkennzahlen;
  monate: Finanzmonat[];
  /**
   * Ab welchem Tag angenommen ist: der frueheste Tag ueber alle
   * Mietverhaeltnisse, fuer den kein bestaetigter Eingang steht und das Soll
   * als eingegangen gilt. Fuer „alles bezahlt seit …“.
   */
  angenommenAb: Tag;
};

export type MieteOffen = {
  mietverhaeltnisId: string;
  /** Bis wohin die Miete schon bestaetigt ist, oder null. */
  bestaetigtBis: Tag | null;
  /** Ob die Vorauszahlung im Schritt Kosten bestaetigt ist. */
  vorauszahlungBestaetigt: boolean;
};

// --- Kalender ---------------------------------------------------------------

function zerlege(t: Tag): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) throw new Error(`"${t}" ist kein Datum im Format JJJJ-MM-TT.`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function zwei(n: number): string {
  return String(n).padStart(2, '0');
}

/** Ein Monat als fortlaufende Zahl, damit sich Monate vergleichen und zaehlen lassen. */
function monatsindex(t: Tag): number {
  const [j, m] = zerlege(t);
  return j * 12 + (m - 1);
}

function jahrVon(index: number): number {
  return Math.floor(index / 12);
}

function ersterTag(index: number): Tag {
  return `${jahrVon(index)}-${zwei((index % 12) + 1)}-01`;
}

function letzterTag(index: number): Tag {
  const jahr = jahrVon(index);
  const monat = (index % 12) + 1;
  const laenge = new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
  return `${jahr}-${zwei(monat)}-${zwei(laenge)}`;
}

function spaeter(a: Tag, b: Tag): Tag {
  return a > b ? a : b;
}

function frueher(a: Tag, b: Tag): Tag {
  return a < b ? a : b;
}

/** Die Monate eines Zeitraums, an den Raendern beschnitten. */
function monateIm(zeitraum: Zeitraum): Array<{ monat: string; von: Tag; bis: Tag }> {
  const liste: Array<{ monat: string; von: Tag; bis: Tag }> = [];
  for (let k = monatsindex(zeitraum.von); k <= monatsindex(zeitraum.bis); k++) {
    liste.push({
      monat: ersterTag(k).slice(0, 7),
      von: spaeter(ersterTag(k), zeitraum.von),
      bis: frueher(letzterTag(k), zeitraum.bis),
    });
  }
  return liste;
}

/** Ein Zeitraum auf das Mietverhaeltnis beschnitten, oder null, wenn es nicht hineinfaellt. */
function schnitt(mv: { von: Tag; bis: Tag }, z: Zeitraum): Zeitraum | null {
  const von = spaeter(mv.von, z.von);
  const bis = frueher(mv.bis, z.bis);
  return von <= bis ? { von, bis } : null;
}

/**
 * Ob eine Zahlung in den Zeitraum gehoert. Ein bezahlter Monat gehoert dazu,
 * sobald er den Zeitraum beruehrt: sein Erster kann vor dem Beginn eines
 * Wirtschaftsjahres liegen, das am 15. anfaengt (ADR 0466).
 */
function imZeitraumVon(x: Zahlungseingang, z: Zeitraum): boolean {
  if (x.umfang === 'monat') {
    const k = monatsindex(x.tag);
    return ersterTag(k) <= z.bis && letzterTag(k) >= z.von;
  }
  return x.tag >= z.von && x.tag <= z.bis;
}

/** Die bezahlten Monate einer Gruppe, als Monatsindex, ohne doppelte. */
function bezahlteMonate(zeilen: readonly Zahlungseingang[]): Set<number> {
  return new Set(zeilen.filter((x) => x.einzeln !== true && x.umfang === 'monat').map((x) => monatsindex(x.tag)));
}

/**
 * Die begonnenen Monate eines Mietverhaeltnisses bis `ende`, je mit dem Teil,
 * der in Zeitraum und Mietverhaeltnis faellt.
 */
function begonneneMonate(mvs: readonly Mietverhaeltnisfinanz[], z: Zeitraum, ende: Tag): Array<{ index: number; von: Tag; bis: Tag }> {
  const liste: Array<{ index: number; von: Tag; bis: Tag }> = [];
  for (let k = monatsindex(z.von); k <= monatsindex(ende); k++) {
    const von = spaeter(ersterTag(k), z.von);
    const bis = frueher(letzterTag(k), ende);
    if (von > bis) continue;
    if (!mvs.some((mv) => schnitt(mv, { von, bis }) !== null)) continue;
    liste.push({ index: k, von, bis });
  }
  return liste;
}

// --- Verhaeltnisse ----------------------------------------------------------

/**
 * Ein Verhaeltnis in Hundertstel Prozent, abgeschnitten (geld.ts).
 *
 * Der Zaehler darf negativ sein — ein negativer Cashflow ist eine negative
 * Rendite. Der Nenner nicht: ohne Nenner gibt es kein Verhaeltnis, und dann
 * steht hier null.
 */
function hundertstelProzent(zaehlerCent: number, nennerCent: number | null): number | null {
  if (nennerCent === null || nennerCent <= 0) return null;
  return anteil(zaehlerCent * 10_000, 1, nennerCent);
}

// --- Die Einnahmenseite -----------------------------------------------------

/**
 * Das Ende der begonnenen Monate eines Zeitraums: der letzte Tag des Monats,
 * in dem `heute` liegt, auf den Zeitraum beschnitten. Begonnen ist ein Monat,
 * dessen Beginn im Zeitraum nicht nach heute liegt (ADR 0393). Null, wenn der
 * Zeitraum nach heute beginnt; ohne `heute` sein Ende.
 */
export function endeDerBegonnenenMonate(z: Zeitraum, heute: Tag | undefined): Tag | null {
  if (heute === undefined) return z.bis;
  const begonnen = monateIm(z).filter((m) => m.von <= heute);
  return begonnen.length === 0 ? null : begonnen[begonnen.length - 1].bis;
}

/**
 * Das Soll eines Mietverhaeltnisses in einem Zeitraum, Kaltmiete und
 * Vorauszahlung zusammen, wie es die Finanzen je Monat rechnen. Fuer den
 * Vermerk an einer bestaetigten Miete (ADR 0399), nur zur Auskunft.
 */
export function sollGesamtIm(mv: Mietverhaeltnisfinanz, z: Zeitraum): number {
  const s = sollIm(mv, z);
  return s.kaltmiete + s.vorauszahlung;
}

function sollIm(mv: Mietverhaeltnisfinanz, z: Zeitraum): { kaltmiete: number; vorauszahlung: number } {
  const s = schnitt(mv, z);
  if (!s) return { kaltmiete: 0, vorauszahlung: 0 };
  return {
    kaltmiete: mv.kaltmieten.length ? betragImZeitraum(mv.kaltmieten, s.von, s.bis) : 0,
    vorauszahlung: mv.vorauszahlungen.length ? betragImZeitraum(mv.vorauszahlungen, s.von, s.bis) : 0,
  };
}

/** Die Stufe, die an einem Tag gilt. Vor der ersten gilt die erste. */
function stufeAn(stufen: Betragsstufe[], t: Tag): Betragsstufe | null {
  if (stufen.length === 0) return null;
  const sortiert = [...stufen].sort((a, b) => (a.abTag < b.abTag ? -1 : 1));
  let gefunden = sortiert[0];
  for (const s of sortiert) if (s.abTag <= t) gefunden = s;
  return gefunden;
}

/** Ohne Kennung des Mietverhaeltnisses: eine Gruppe gegen das ganze Haus. */
const OHNE_KENNUNG = '';

/** Was je Mietverhaeltnis eingegangen ist und wogegen es steht. */
type Eingangsgruppe = {
  schluessel: string;
  art: 'einzeln' | 'monat' | 'miete' | 'vorauszahlung';
  istCent: number;
  /** Das Soll derselben Art und derselben Monate. */
  sollCent: number;
  kaltmieteNichtErfasstCent: number;
  /** Die Betraege an ihren Tagen, fuer die Monatsreihe. */
  buchungen: Array<{ tag: Tag; betragCent: number }>;
  /** Nur bei `miete`: bis wohin bestaetigt. */
  bestaetigtBis: Tag | null;
};

function gruppeVon(x: Zahlungseingang): string {
  return x.mietverhaeltnisId ?? OHNE_KENNUNG;
}

/** Die bestaetigte Miete einer Gruppe: wie weit sie reicht und ob vollstaendig. */
function bestaetigteMiete(zeilen: readonly Zahlungseingang[], z: Zeitraum): { bis: Tag; vollstaendig: boolean } | null {
  const miete = zeilen.filter((x) => x.einzeln !== true && x.umfang === 'miete');
  if (miete.length === 0) return null;
  const bis = miete.reduce((b, x) => spaeter(b, x.bestaetigtBis ?? z.bis), miete[0].bestaetigtBis ?? z.bis);
  return { bis: frueher(bis, z.bis), vollstaendig: miete.some((x) => x.vollstaendig === true) };
}

/**
 * Ob der Zeitraum noch laeuft: heute liegt in ihm. Dann gilt eine bestaetigte
 * Miete bis zum Ende der begonnenen Monate, auch wenn sie frueher bestaetigt
 * wurde -- die Frage kommt einmal zum Ende des Jahres wieder, nicht mit jedem
 * Monat (Festlegung vom 2026-10-18, offen in ADR 0399).
 */
function laeuftNoch(e: Finanzeingabe): boolean {
  return e.heute !== undefined && e.heute >= e.zeitraum.von && e.heute <= e.zeitraum.bis;
}

/**
 * Das Eingegangene je Mietverhaeltnis gegen das Soll derselben Art (ADR 0399,
 * Punkt 4), in dieser Rangfolge:
 *
 *  1. Einzelzahlungen (Bank): ihre Summe gegen Kaltmiete und Vorauszahlung
 *     der begonnenen Monate. Sie schlagen jede bestaetigte Summe (ADR 0157).
 *  2. Die in den Finanzen bestaetigte Miete: gegen Kaltmiete und
 *     Vorauszahlung bis dorthin, wohin sie reicht. "Vollstaendig" ist das Soll
 *     selbst.
 *  3. Die im Schritt Kosten bestaetigte Vorauszahlung: nur gegen die
 *     vereinbarte Vorauszahlung; die Kaltmiete derselben Monate ist "nicht
 *     erfasst".
 *
 * Ein Mietverhaeltnis ohne jede Angabe fehlt in der Liste: sein Ist ist
 * unbekannt, nicht null (ADR 0157, Punkt 4). Bis zum 2026-10-18 stand das
 * Ist des Hauses gegen Kaltmiete plus Vorauszahlung, und ein Haus mit nur
 * bestaetigter Vorauszahlung stand rot, ohne dass Geld fehlte (#702, Punkt 1).
 */
function eingangJeMietverhaeltnis(e: Finanzeingabe, zeilen: readonly Zahlungseingang[], ende: Tag | null): Eingangsgruppe[] {
  const z = e.zeitraum;
  const soll = (schluessel: string, bis: Tag | null): { kaltmiete: number; vorauszahlung: number } => {
    const mvs = schluessel === OHNE_KENNUNG ? e.mietverhaeltnisse : e.mietverhaeltnisse.filter((m) => m.id === schluessel);
    let kaltmiete = 0;
    let vorauszahlung = 0;
    if (bis === null) return { kaltmiete, vorauszahlung };
    for (const mv of mvs) {
      const s = sollIm(mv, { von: z.von, bis });
      kaltmiete += s.kaltmiete;
      vorauszahlung += s.vorauszahlung;
    }
    return { kaltmiete, vorauszahlung };
  };
  const summe = (liste: readonly Zahlungseingang[]) => liste.reduce((n, x) => n + x.betragCent, 0);

  const jeGruppe = new Map<string, Zahlungseingang[]>();
  for (const x of zeilen) jeGruppe.set(gruppeVon(x), [...(jeGruppe.get(gruppeVon(x)) ?? []), x]);

  const gruppen: Eingangsgruppe[] = [];
  for (const [schluessel, liste] of jeGruppe) {
    const einzeln = liste.filter((x) => x.einzeln === true);
    if (einzeln.length > 0) {
      const s = soll(schluessel, ende);
      gruppen.push({
        schluessel, art: 'einzeln', istCent: summe(einzeln), sollCent: s.kaltmiete + s.vorauszahlung,
        kaltmieteNichtErfasstCent: 0, buchungen: einzeln.map((x) => ({ tag: x.tag, betragCent: x.betragCent })),
        bestaetigtBis: null,
      });
      continue;
    }
    // Bezahlte Monate (ADR 0466, Punkt 7): eingegangen ist die Gesamtmiete
    // der bezahlten unter den begonnenen Monaten, gegen das Soll aller
    // begonnenen. Sie gehen einer Jahressumme vor, die es daneben noch gibt.
    const monate = bezahlteMonate(liste);
    if (monate.size > 0) {
      const s = soll(schluessel, ende);
      const mvs = schluessel === OHNE_KENNUNG ? e.mietverhaeltnisse : e.mietverhaeltnisse.filter((m) => m.id === schluessel);
      const buchungen: Array<{ tag: Tag; betragCent: number }> = [];
      if (ende !== null) {
        for (const m of begonneneMonate(mvs, z, ende)) {
          if (!monate.has(m.index)) continue;
          const betrag = mvs.reduce((n, mv) => n + sollGesamtIm(mv, m), 0);
          buchungen.push({ tag: m.von, betragCent: betrag });
        }
      }
      gruppen.push({
        schluessel, art: 'monat', istCent: buchungen.reduce((n, b) => n + b.betragCent, 0),
        sollCent: s.kaltmiete + s.vorauszahlung, kaltmieteNichtErfasstCent: 0, buchungen, bestaetigtBis: null,
      });
      continue;
    }
    const miete = bestaetigteMiete(liste, z);
    if (miete !== null) {
      // Im laufenden Jahr reicht "vollstaendig" bis heute; sonst, und bei
      // einem Betrag, bis zum Tag der Bestaetigung.
      const grenze = miete.vollstaendig && laeuftNoch(e) && ende !== null ? ende : miete.bis;
      const bis = ende === null ? null : frueher(grenze, ende);
      const s = soll(schluessel, bis);
      const mieteZeilen = liste.filter((x) => x.umfang === 'miete');
      const istCent = miete.vollstaendig ? s.kaltmiete + s.vorauszahlung : summe(mieteZeilen);
      gruppen.push({
        schluessel, art: 'miete', istCent, sollCent: s.kaltmiete + s.vorauszahlung, kaltmieteNichtErfasstCent: 0,
        buchungen: [{ tag: mieteZeilen[mieteZeilen.length - 1].tag, betragCent: istCent }], bestaetigtBis: miete.bis,
      });
      continue;
    }
    const vorschuss = liste.filter((x) => x.umfang !== 'miete');
    const s = soll(schluessel, ende);
    const istCent = vorschuss.some((x) => x.vollstaendig === true) ? s.vorauszahlung : summe(vorschuss);
    gruppen.push({
      schluessel, art: 'vorauszahlung', istCent, sollCent: s.vorauszahlung, kaltmieteNichtErfasstCent: s.kaltmiete,
      buchungen: [{ tag: vorschuss[vorschuss.length - 1].tag, betragCent: istCent }], bestaetigtBis: null,
    });
  }
  return gruppen;
}

/**
 * Nach welchen Mietverhaeltnissen die Finanzen fragen (ADR 0399, Punkt 1):
 * die mit begonnenen Monaten im Zeitraum, fuer die weder Einzelzahlungen
 * noch eine bestaetigte Miete vorliegen, die so weit reicht. Im laufenden
 * Jahr reicht "vollstaendig gezahlt" bis zu dessen Ende; ein Betrag reicht
 * bis zum Tag seiner Bestaetigung. Nach dem Ende des Jahres reicht nur, was
 * bis zum Ende des Zeitraums oder des Mietverhaeltnisses bestaetigt ist.
 */
function mieteOffen(e: Finanzeingabe, zeilen: readonly Zahlungseingang[], ende: Tag | null): MieteOffen[] {
  if (ende === null) return [];
  const z = e.zeitraum;
  const ohneKennung = zeilen.filter((x) => x.mietverhaeltnisId === undefined);
  const raus: MieteOffen[] = [];
  for (const mv of e.mietverhaeltnisse) {
    if (!schnitt(mv, { von: z.von, bis: ende })) continue;
    const meine = ohneKennung.length > 0 ? ohneKennung : zeilen.filter((x) => x.mietverhaeltnisId === mv.id);
    if (meine.some((x) => x.einzeln === true)) continue;
    // Mit bezahlten Monaten: offen, solange ein begonnener Monat fehlt
    // (ADR 0466). Bestaetigt reicht dann bis zum Ende der lueckenlos bezahlten
    // Monate vom Anfang an.
    const monate = bezahlteMonate(meine);
    if (monate.size > 0) {
      const begonnen = begonneneMonate([mv], z, ende);
      const fehlt = begonnen.findIndex((m) => !monate.has(m.index));
      if (fehlt === -1) continue;
      raus.push({
        mietverhaeltnisId: mv.id,
        bestaetigtBis: fehlt === 0 ? null : begonnen[fehlt - 1].bis,
        vorauszahlungBestaetigt: meine.some((x) => x.einzeln !== true && x.umfang === 'vorauszahlung'),
      });
      continue;
    }
    const miete = bestaetigteMiete(meine, z);
    // "Vollstaendig" gilt im laufenden Jahr bis heute; ein Betrag nur bis zum
    // Tag, an dem er bestaetigt wurde -- danach fragt die Zeile wieder, sonst
    // stuende fuer die Monate danach still kein Vergleich (Durchsicht).
    const reicht = miete === null ? false
      : miete.vollstaendig && laeuftNoch(e) ? true
        : miete.bis >= frueher(frueher(mv.bis, z.bis), ende);
    if (reicht) continue;
    raus.push({
      mietverhaeltnisId: mv.id,
      bestaetigtBis: miete?.bis ?? null,
      vorauszahlungBestaetigt: meine.some((x) => x.einzeln !== true && x.umfang !== 'miete'),
    });
  }
  return raus;
}

/** Der Tag nach `t`. */
function tagDanach(t: Tag): Tag {
  const [j, m, d] = t.split('-').map(Number);
  const x = new Date(Date.UTC(j, m - 1, d + 1));
  return `${String(x.getUTCFullYear()).padStart(4, '0')}-${zwei(x.getUTCMonth() + 1)}-${zwei(x.getUTCDate())}`;
}

/**
 * Die Zahlungen unter der Annahme „seit der letzten Bestaetigung alles
 * bezahlt“ (Issue #1234, ADR 0399, Folgen vom 2026-10-18). Rein; „heute“
 * kommt aus der Eingabe. Null, wenn nichts anzunehmen ist.
 *
 * Je Mietverhaeltnis (ohne Kennung: das ganze Haus als eine Gruppe):
 *
 *  - **Einzelzahlungen** (Bank) bleiben, wie sie sind; angenommen wird dort
 *    nichts (Festlegung nach Empfehlung, offen in ADR 0399).
 *  - **Bestaetigte Miete**: sie gilt bis zum Stand ihrer Bestaetigung; fuer
 *    die begonnenen Monate danach bis heute gilt als eingegangen, was in
 *    ihnen faellig war (Soll der begonnenen Monate, ADR 0393, Kaltmiete und
 *    Vorauszahlung). Bestaetigt bis Maerz 3.000 €, heute der 15. Mai, 800 € und
 *    200 € im Monat: angenommen 5.000 € gegen ein Soll von 5.000 €.
 *  - **Nur die Vorauszahlung bestaetigt** (Schritt Kosten): sie gilt bis zu
 *    ihrem Tag, die nie bestaetigte Kaltmiete der begonnenen Monate gilt als
 *    eingegangen.
 *  - **Ohne jede Bestaetigung**: das ganze Soll bis heute gilt als
 *    eingegangen.
 *
 * Die angenommene Summe steht als eine bestaetigte Miete bis heute da, damit
 * dieselbe Rechnung wie fuer den bestaetigten Stand sie liest; addiert wird
 * nur in Cent, geteilt nichts.
 */
function annahmeAllesBezahlt(e: Finanzeingabe): { zahlungen: Zahlungseingang[]; angenommenAb: Tag } | null {
  const z = e.zeitraum;
  // Ohne `heute` gibt es kein „bis heute“, unter dem etwas anzunehmen waere
  // (Durchsicht). Der Server gibt es immer mit.
  if (e.heute === undefined) return null;
  const ende = endeDerBegonnenenMonate(z, e.heute);
  if (ende === null) return null;
  const imZeitraum = e.zahlungen.filter((x) => imZeitraumVon(x, z));
  const ohneKennung = imZeitraum.some((x) => x.mietverhaeltnisId === undefined);
  const gruppen = ohneKennung
    ? [{ id: undefined as string | undefined, mvs: e.mietverhaeltnisse, zeilen: imZeitraum }]
    : e.mietverhaeltnisse.map((mv) => ({
        id: mv.id as string | undefined, mvs: [mv], zeilen: imZeitraum.filter((x) => x.mietverhaeltnisId === mv.id),
      }));
  const soll = (mvs: readonly Mietverhaeltnisfinanz[], von: Tag, bis: Tag) => {
    let kaltmiete = 0;
    let vorauszahlung = 0;
    if (von > bis) return { kaltmiete, vorauszahlung };
    for (const mv of mvs) {
      const s = sollIm(mv, { von, bis });
      kaltmiete += s.kaltmiete;
      vorauszahlung += s.vorauszahlung;
    }
    return { kaltmiete, vorauszahlung };
  };
  const summe = (liste: readonly Zahlungseingang[]) => liste.reduce((n, x) => n + x.betragCent, 0);

  const weg = new Set<Zahlungseingang>();
  const dazu: Zahlungseingang[] = [];
  let ab: Tag | null = null;
  for (const g of gruppen) {
    if (g.mvs.length === 0 || g.zeilen.some((x) => x.einzeln === true)) continue;
    // Bezahlte Monate: jeder begonnene Monat ohne Bezahlung gilt als bezahlt
    // (ADR 0466, Punkt 7). Dann ist das ganze Soll bis heute eingegangen.
    const monate = bezahlteMonate(g.zeilen);
    if (monate.size > 0) {
      const fehlt = begonneneMonate(g.mvs, z, ende).find((m) => !monate.has(m.index));
      if (!fehlt) continue;
      if (ab === null || fehlt.von < ab) ab = fehlt.von;
      for (const x of g.zeilen) weg.add(x);
      dazu.push({
        tag: z.bis,
        betragCent: 0,
        umfang: 'miete',
        vollstaendig: true,
        bestaetigtBis: ende,
        ...(g.id === undefined ? {} : { mietverhaeltnisId: g.id }),
      });
      continue;
    }
    const miete = bestaetigteMiete(g.zeilen, z);
    const vorschuss = g.zeilen.filter((x) => x.umfang !== 'miete');
    let zusatz: number;
    let seit: Tag;
    // `null`: das ganze Soll bis heute; sonst die Summe in Cent.
    let betrag: number | null;
    if (miete !== null) {
      const grenze = miete.vollstaendig && laeuftNoch(e) ? ende : miete.bis;
      if (grenze >= ende) continue;
      // Nie vor dem Zeitraum: das Soll eines Vorjahres zaehlt hier nicht (Durchsicht).
      seit = spaeter(tagDanach(grenze), z.von);
      const s = soll(g.mvs, seit, ende);
      zusatz = s.kaltmiete + s.vorauszahlung;
      betrag = miete.vollstaendig ? null : summe(g.zeilen.filter((x) => x.umfang === 'miete')) + zusatz;
    } else if (vorschuss.length > 0) {
      const kalt = soll(g.mvs, z.von, ende).kaltmiete;
      if (vorschuss.some((x) => x.vollstaendig === true)) {
        // „Vollstaendig“ steht schon fuer die ganze Vorauszahlung bis heute.
        zusatz = kalt;
        seit = z.von;
        betrag = null;
      } else {
        const letzter = vorschuss.reduce((t, x) => spaeter(t, x.tag), vorschuss[0].tag);
        const vorausDanach = letzter < ende ? soll(g.mvs, tagDanach(letzter), ende).vorauszahlung : 0;
        zusatz = kalt + vorausDanach;
        seit = kalt > 0 ? z.von : tagDanach(letzter);
        betrag = summe(vorschuss) + zusatz;
      }
    } else {
      seit = z.von;
      const s = soll(g.mvs, z.von, ende);
      zusatz = s.kaltmiete + s.vorauszahlung;
      betrag = null;
    }
    if (zusatz === 0) continue;
    const beginn = g.mvs.reduce((t, mv) => (mv.von < t ? mv.von : t), g.mvs[0].von);
    const angenommen = spaeter(seit, beginn);
    if (ab === null || angenommen < ab) ab = angenommen;
    for (const x of g.zeilen) weg.add(x);
    dazu.push({
      tag: z.bis,
      betragCent: betrag ?? 0,
      umfang: 'miete',
      vollstaendig: betrag === null,
      bestaetigtBis: ende,
      ...(g.id === undefined ? {} : { mietverhaeltnisId: g.id }),
    });
  }
  if (ab === null) return null;
  return { zahlungen: [...e.zahlungen.filter((x) => !weg.has(x)), ...dazu], angenommenAb: ab };
}

// --- Die Darlehensseite -----------------------------------------------------

/**
 * Der Zins eines Monats auf eine Restschuld: Restschuld mal Jahreszins durch
 * zwoelf. 120.000 sind 100 Prozent in Hundertsteln mal zwoelf Monate.
 */
function monatszins(restschuldCent: number, zinsHundertstel: number): number {
  return anteil(restschuldCent, zinsHundertstel, 120_000);
}

/**
 * Der Zins im Monat der Auszahlung: auf die Darlehenssumme vom Tag der
 * Auszahlung bis zum Monatsende, beide Tage eingeschlossen, nach Kalendertagen
 * durch die Tage des Jahres (ADR 0398, Punkt 4). Eine Rate faellt in diesem
 * Monat nicht an, getilgt wird nichts; die erste Rate kommt im Folgemonat.
 * Bei einer Auszahlung am 28.12. sind das vier Tage Zins, nicht eine Rate.
 * 10.000 sind 100 Prozent in Hundertsteln.
 */
function zinsImAuszahlungsmonat(d: Darlehenfinanz, z: Zeitraum): number {
  const jahr = zerlege(d.auszahlungAm)[0];
  const tageImJahr = tage({ von: `${jahr}-01-01`, bis: `${jahr}-12-31` });
  // Auf den Zeitraum beschnitten: ein Wirtschaftsjahr ab dem 15. teilt den
  // Auszahlungsmonat, und jeder Teil zaehlt seine Tage (Durchsicht).
  const von = spaeter(d.auszahlungAm, z.von);
  const bis = frueher(letzterTag(monatsindex(d.auszahlungAm)), z.bis);
  if (von > bis) return 0;
  return anteil(d.darlehenssummeCent, d.zinsHundertstel * tage({ von, bis }), 10_000 * tageImJahr);
}

/**
 * Die Restschuld am Ende jedes Monats, vom Stichtag aus in beide Richtungen.
 *
 * Vorwaerts wie die Bank rechnet: Zins auf die Restschuld, der Rest der Rate
 * tilgt. Rueckwaerts dieselbe Gleichung umgestellt — was am Monatsanfang stand,
 * war die Restschuld am Ende plus Rate, geteilt durch eins plus Monatszins. Das
 * ist eine Naeherung auf den Cent, keine Nachbildung der Bankrechnung; die
 * Wahrheit ist die Restschuld zum Stichtag, und je naeher der Stichtag am
 * Zeitraum liegt, desto genauer ist der Rest.
 *
 * Vor dem Auszahlungsmonat gibt es keine Restschuld; die Zeile davor traegt
 * die Darlehenssumme als Obergrenze, damit die Rueckrechnung nicht darueber
 * hinauslaeuft. Am Ende des Auszahlungsmonats steht die ganze Darlehenssumme:
 * getilgt wird erst ab dem Folgemonat (ADR 0398, Punkt 4).
 */
function restschuldJeMonat(d: Darlehenfinanz, vonIndex: number, bisIndex: number): Map<number, number> {
  const m0 = monatsindex(d.restschuldAm);
  const ma = monatsindex(d.auszahlungAm);
  const stand = new Map<number, number>([[m0, d.restschuldCent]]);

  let b = d.restschuldCent;
  for (let k = m0 + 1; k <= bisIndex; k++) {
    const zins = monatszins(b, d.zinsHundertstel);
    const tilgung = Math.max(0, Math.min(d.rateMonatCent - zins, b));
    b -= tilgung;
    stand.set(k, b);
  }

  b = d.restschuldCent;
  for (let k = m0 - 1; k >= Math.min(vonIndex, ma - 1); k--) {
    b = k <= ma
      ? d.darlehenssummeCent
      : Math.min(d.darlehenssummeCent, anteil(b + d.rateMonatCent, 120_000, 120_000 + d.zinsHundertstel));
    stand.set(k, b);
  }
  return stand;
}

/** Wie viele Jahre der Verlauf nach vorn zeigt, wenn das Darlehen so lange laeuft. */
const VERLAUF_JAHRE = 35;

function darlehenImZeitraum(
  d: Darlehenfinanz,
  z: Zeitraum,
): { stand: Darlehensstand; verlauf: Restschuldjahr[] } {
  const ma = monatsindex(d.auszahlungAm);
  const kVon = Math.max(monatsindex(z.von), ma);
  const kBis = monatsindex(z.bis);
  const kEnde = kBis + 12 * VERLAUF_JAHRE;
  const stand = restschuldJeMonat(d, kVon - 1, kEnde);
  const m0 = monatsindex(d.restschuldAm);
  const am = (k: number): number => stand.get(k) ?? 0;

  // Im Monat der Auszahlung nur der Zins ab dem Auszahlungstag, keine Rate
  // (ADR 0398, Punkt 4). Bis zum 2026-10-18 stand hier eine volle Rate,
  // bei einer Auszahlung am 28.12. rund ein Monatszins zu viel (#702, Punkt 3).
  let zins = kVon === ma && ma <= kBis ? zinsImAuszahlungsmonat(d, z) : 0;
  let tilgung = 0;
  for (let k = Math.max(kVon, ma + 1); k <= kBis; k++) {
    const vorher = k - 1 < ma ? d.darlehenssummeCent : am(k - 1);
    if (vorher <= 0) continue;
    const getilgt = Math.max(0, vorher - am(k));
    // Vorwaerts vom Stichtag ist der Zins gerechnet und die Tilgung der Rest
    // der Rate; rueckwaerts ist die Tilgung gerechnet und der Zins der Rest.
    // So bleibt die Summe je Monat die Rate, solange etwas zu tilgen ist.
    zins += k > m0
      ? monatszins(vorher, d.zinsHundertstel)
      : Math.max(0, d.rateMonatCent - getilgt);
    tilgung += getilgt;
  }

  // Noch nicht ausgezahlt: auch dann, wenn die Auszahlung im letzten Monat
  // des Zeitraums, aber nach seinem Ende liegt (Wirtschaftsjahr ab dem 15.).
  const nochNicht = kBis < ma || d.auszahlungAm > z.bis;
  const restschuldAnfang = nochNicht ? 0 : (kVon - 1 < ma ? d.darlehenssummeCent : am(kVon - 1));
  const restschuldEnde = nochNicht ? 0 : am(kBis);

  const verlauf: Restschuldjahr[] = [];
  for (let n = 0; n <= VERLAUF_JAHRE; n++) {
    const k = kBis + 12 * n;
    const rest = k < ma ? 0 : am(k);
    verlauf.push({ jahr: jahrVon(k), restschuldCent: rest });
    if (rest === 0 && n > 0) break;
  }

  return {
    stand: {
      id: d.id,
      bezeichnung: d.bezeichnung,
      zinsHundertstel: d.zinsHundertstel,
      rateMonatCent: d.rateMonatCent,
      zinsbindungBis: d.zinsbindungBis,
      laeuft: !nochNicht && restschuldAnfang > 0,
      restschuldAnfangCent: restschuldAnfang,
      zinsCent: zins,
      tilgungCent: tilgung,
      kapitaldienstCent: zins + tilgung,
      restschuldEndeCent: restschuldEnde,
    },
    verlauf,
  };
}

// --- Der Zusammenbau --------------------------------------------------------

/**
 * Aus den Summen die Verhaeltnisse. Fuer ein Haus wie fuer den ganzen Bestand.
 *
 * **Fehlt eine Kaltmiete, gibt es kein Verhaeltnis, das aus ihr folgt**
 * (ADR 0318, Punkt 6). `sollKaltmieteCent` ist dann zu niedrig, und mit ihm
 * Nettomietertrag, Cashflow und Vermoegenszuwachs: eine Rendite daraus waere
 * mit 0 gerechnet, ohne dass es jemand sieht. Dieselbe Regel wie beim
 * fehlenden Kaufpreis: null statt einer falschen Zahl. Die Summen bleiben
 * stehen, `mieteBekannt` sagt, dass sie unvollstaendig sind. Beleihung und
 * Leerstand haengen nicht an der Miete und bleiben.
 */
export function kennzahlenAus(b: Finanzbasis): Finanzkennzahlen {
  const anschaffung = b.kaufpreisCent === null ? null : b.kaufpreisCent + (b.nebenkostenCent ?? 0);
  const eigenkapital = anschaffung === null ? null : Math.max(0, anschaffung - b.darlehenssummeCent);
  const ausMiete = <T>(wert: T): T | null => (b.mieteBekannt ? wert : null);

  return {
    ...b,
    eigenkapitalCent: eigenkapital,
    bruttomietrenditeHundertstel: ausMiete(hundertstelProzent(b.sollKaltmieteCent, b.kaufpreisCent)),
    nettomietrenditeHundertstel: ausMiete(hundertstelProzent(b.nettoMietertragCent, anschaffung)),
    eigenkapitalrenditeHundertstel: ausMiete(hundertstelProzent(b.cashflowCent, eigenkapital)),
    gesamtrenditeHundertstel: ausMiete(hundertstelProzent(b.vermoegenszuwachsCent, eigenkapital)),
    kaufpreisfaktorZehntel: !b.mieteBekannt || b.kaufpreisCent === null || b.sollKaltmieteCent <= 0
      ? null
      : anteil(b.kaufpreisCent * 10, 1, b.sollKaltmieteCent),
    beleihungHundertstel: hundertstelProzent(b.restschuldEndeCent, b.kaufpreisCent),
    schuldendienstdeckungHundertstel: ausMiete(hundertstelProzent(b.nettoMietertragCent, b.kapitaldienstCent || null)),
    leerstandsquoteHundertstel: b.einheitentage > 0
      ? anteil(b.leerstandstage * 10_000, 1, b.einheitentage)
      : 0,
    kostenquoteHundertstel: ausMiete(hundertstelProzent(b.vermieterkostenCent, b.sollKaltmieteCent || null)),
    mieteJeQmMonatCent: b.mieteBekannt && b.wohnflaecheZehntel > 0
      ? anteil(b.monatsmieteAktuellCent * 10, 1, b.wohnflaecheZehntel)
      : null,
  };
}

/**
 * Rechnet ein Haus fuer einen Zeitraum.
 *
 * Es wird nichts geschaetzt, was sich nicht aus den Angaben ergibt. Fehlt der
 * Kaufpreis, fehlen die Renditen; fehlen Zahlungen, ist das Ist unbekannt und
 * nicht null. Beides steht im Ergebnis, damit die Oberflaeche es sagen kann.
 */
export function rechneObjekt(e: Finanzeingabe): Objektfinanzen {
  const bestaetigt = rechneBestaetigt(e);
  // Dieselbe Rechnung noch einmal, unter der Annahme „seit der letzten
  // Bestaetigung alles bezahlt“ (Issue #1234). Nur die Zahlungen sind andere.
  const annahme = annahmeAllesBezahlt(e);
  if (annahme === null) return { ...bestaetigt, unterAnnahme: null };
  const angenommen = rechneBestaetigt({ ...e, zahlungen: annahme.zahlungen });
  return {
    ...bestaetigt,
    unterAnnahme: { kennzahlen: angenommen.kennzahlen, monate: angenommen.monate, angenommenAb: annahme.angenommenAb },
  };
}

/** `rechneObjekt` ohne die Rechnung unter der Annahme. */
function rechneBestaetigt(e: Finanzeingabe): Omit<Objektfinanzen, 'unterAnnahme'> {
  const z = e.zeitraum;
  const tageImZeitraum = tage(z);

  // Einnahmen, Soll.
  let sollKaltmiete = 0;
  let sollVorauszahlung = 0;
  let mieteBekannt = true;
  for (const mv of e.mietverhaeltnisse) {
    if (!schnitt(mv, z)) continue;
    if (mv.kaltmieten.length === 0) mieteBekannt = false;
    const s = sollIm(mv, z);
    sollKaltmiete += s.kaltmiete;
    sollVorauszahlung += s.vorauszahlung;
  }

  // Im laufenden Zeitraum die Miete von heute, sonst die am letzten Tag.
  const monatsmieteAm = laeuftNoch(e) ? e.heute! : z.bis;
  let monatsmieteAktuell = 0;
  for (const mv of e.mietverhaeltnisse) {
    if (mv.von > monatsmieteAm || mv.bis < monatsmieteAm) continue;
    const stufe = stufeAn(mv.kaltmieten, monatsmieteAm);
    if (stufe) monatsmieteAktuell += stufe.betragCent;
  }

  // Einnahmen, Ist, und wogegen es steht: je Mietverhaeltnis (ADR 0399,
  // Punkt 4) und nur ueber die begonnenen Monate bis heute (ADR 0393).
  const imZeitraum = e.zahlungen.filter((x) => imZeitraumVon(x, z));
  const ende = endeDerBegonnenenMonate(z, e.heute);
  const eingang = eingangJeMietverhaeltnis(e, imZeitraum, ende);
  const ist = eingang.reduce((n, g) => n + g.istCent, 0);
  const zahlungenErfasst = eingang.length > 0;
  const sollBisHeute = eingang.reduce((n, g) => n + g.sollCent, 0);
  const kaltmieteNichtErfasst = eingang.reduce((n, g) => n + g.kaltmieteNichtErfasstCent, 0);
  const buchungen = eingang.flatMap((g) => g.buchungen);

  // Je Monat.
  const monate: Finanzmonat[] = monateIm(z).map((m) => {
    let soll = 0;
    for (const mv of e.mietverhaeltnisse) {
      const s = sollIm(mv, { von: m.von, bis: m.bis });
      soll += s.kaltmiete + s.vorauszahlung;
    }
    const istImMonat = buchungen
      .filter((x) => x.tag >= m.von && x.tag <= m.bis)
      .reduce((s, x) => s + x.betragCent, 0);
    return { monat: m.monat, sollCent: soll, istCent: istImMonat };
  });

  // Leerstand: die Tage einer vermieteten Wohnung ohne Mietverhaeltnis.
  let leerstandstage = 0;
  for (const einheit of e.einheiten) {
    let belegt = 0;
    for (const mv of e.mietverhaeltnisse) {
      if (mv.einheitId !== einheit.id) continue;
      const s = schnitt(mv, z);
      if (s) belegt += tage(s);
    }
    leerstandstage += Math.max(0, tageImZeitraum - belegt);
  }
  const einheitentage = e.einheiten.length * tageImZeitraum;

  // Kosten.
  let kostenUmlagefaehig = 0;
  let kostenNicht = 0;
  // Die dritte Klasse (ADR 0254): ohne Schluessel noch nicht verteilt. Sie
  // geht in keine der beiden anderen Summen und damit in keine Kennzahl, die
  // aus ihnen folgt.
  let kostenOffen = 0;
  let zeilenOffen = 0;
  const nachArt = new Map<string, Kostenart>();
  for (const k of e.kosten) {
    if (k.umlagefaehig === null) { kostenOffen += k.betragCent; zeilenOffen += 1; }
    else if (k.umlagefaehig) kostenUmlagefaehig += k.betragCent;
    else kostenNicht += k.betragCent;
    const schluessel = `${k.umlagefaehig === null ? 'o' : k.umlagefaehig ? 'u' : 'n'}:${k.bezeichnung}`;
    const bisher = nachArt.get(schluessel);
    if (bisher) bisher.betragCent += k.betragCent;
    else nachArt.set(schluessel, { bezeichnung: k.bezeichnung, betragCent: k.betragCent, umlagefaehig: k.umlagefaehig });
  }
  const leerstandsanteil = einheitentage > 0 && leerstandstage > 0
    ? anteil(kostenUmlagefaehig, leerstandstage, einheitentage)
    : 0;
  const vermieterkosten = kostenNicht + leerstandsanteil;
  const nettoMietertrag = sollKaltmiete - vermieterkosten;

  // Darlehen.
  const darlehen = e.darlehen.map((d) => darlehenImZeitraum(d, z));
  const kapitaldienst = darlehen.reduce((s, d) => s + d.stand.kapitaldienstCent, 0);
  const zins = darlehen.reduce((s, d) => s + d.stand.zinsCent, 0);
  const tilgung = darlehen.reduce((s, d) => s + d.stand.tilgungCent, 0);
  const cashflow = nettoMietertrag - kapitaldienst;

  const basis: Finanzbasis = {
    tage: tageImZeitraum,
    einheiten: e.einheiten.length,
    wohnflaecheZehntel: e.einheiten.reduce((s, x) => s + x.wohnflaecheZehntel, 0),
    sollKaltmieteCent: sollKaltmiete,
    sollVorauszahlungCent: sollVorauszahlung,
    sollGesamtCent: sollKaltmiete + sollVorauszahlung,
    mieteBekannt,
    monatsmieteAktuellCent: monatsmieteAktuell,
    monatsmieteAm,
    istCent: ist,
    zahlungenErfasst,
    sollBisHeuteCent: zahlungenErfasst ? sollBisHeute : null,
    abweichungVomSollCent: zahlungenErfasst ? ist - sollBisHeute : null,
    kaltmieteNichtErfasstCent: kaltmieteNichtErfasst,
    /* Gefragt ist, ob Einzelzahlungen vorliegen -- nicht, auf wie viele Tage
       sich verteilt, was dasteht. Bis zum 2026-09-22 stand hier
       `new Set(...tag).size > 1`, und das ist eine Naeherung: eine bestaetigte
       Jahressumme UND eine einzelne Zahlung ergeben zwei Tage, und die
       Oberflaeche zeichnete dann Saeulen, von denen elf fast auf null stuenden.
       Dieselbe Vorrangregel wie in ADR 0157: Einzelzahlungen schlagen die
       bestaetigte Summe. → Issue #325, ADR 0171 */
    // Bezahlte Monate sagen ebenso, wann etwas kam (ADR 0466).
    zahlungenMonatlich: imZeitraum.some((x) => x.einzeln === true || x.umfang === 'monat'),
    kostenGesamtCent: kostenUmlagefaehig + kostenNicht + kostenOffen,
    kostenUmlagefaehigCent: kostenUmlagefaehig,
    kostenNichtUmlagefaehigCent: kostenNicht,
    kostenNochNichtVerteiltCent: kostenOffen,
    kostenNochNichtVerteiltZeilen: zeilenOffen,
    leerstandsanteilCent: leerstandsanteil,
    vermieterkostenCent: vermieterkosten,
    leerstandstage,
    einheitentage,
    nettoMietertragCent: nettoMietertrag,
    kaufpreisCent: e.anschaffung?.kaufpreisCent ?? null,
    nebenkostenCent: e.anschaffung ? e.anschaffung.nebenkostenCent : null,
    darlehenssummeCent: e.darlehen.reduce((s, d) => s + d.darlehenssummeCent, 0),
    kapitaldienstCent: kapitaldienst,
    zinsCent: zins,
    tilgungCent: tilgung,
    restschuldAnfangCent: darlehen.reduce((s, d) => s + d.stand.restschuldAnfangCent, 0),
    restschuldEndeCent: darlehen.reduce((s, d) => s + d.stand.restschuldEndeCent, 0),
    cashflowCent: cashflow,
    vermoegenszuwachsCent: cashflow + tilgung,
  };

  return {
    kennzahlen: kennzahlenAus(basis),
    monate,
    kostenNachArt: [...nachArt.values()].sort((a, b) => b.betragCent - a.betragCent),
    darlehen: darlehen.map((d) => d.stand),
    restschuldverlauf: summiereVerlauf(darlehen.map((d) => d.verlauf)),
    mieteOffen: mieteOffen(e, imZeitraum, ende),
    mieteBestaetigungBis: ende,
  };
}

// --- Ueber mehrere Haeuser --------------------------------------------------

/**
 * Die Summen mehrerer Haeuser. Der Kaufpreis bleibt null, solange er bei einem fehlt.
 *
 * Die Abweichung vom Soll ist die Summe der Abweichungen, die bekannt sind,
 * und ihr Soll die Summe der Solls dieser Haeuser (ADR 0393, Punkt 4). Ein
 * Haus ohne erfasste Zahlung zieht sein Soll nicht ab: sein Ist ist
 * unbekannt, nicht null. Bis zum 2026-10-18 stand hier Ist aller Haeuser
 * minus Soll aller Haeuser, sobald eines Zahlungen hatte (Durchsicht #1222).
 */
export function summiereBasis(basen: Finanzbasis[]): Finanzbasis {
  const summe = (f: (b: Finanzbasis) => number) => basen.reduce((s, b) => s + f(b), 0);
  const alleMitKaufpreis = basen.length > 0 && basen.every((b) => b.kaufpreisCent !== null);
  const mitAbweichung = basen.filter((b) => b.abweichungVomSollCent !== null);
  const ueberBekannte = (f: (b: Finanzbasis) => number | null) =>
    mitAbweichung.length === 0 ? null : mitAbweichung.reduce((s, b) => s + (f(b) ?? 0), 0);
  return {
    tage: basen[0]?.tage ?? 0,
    einheiten: summe((b) => b.einheiten),
    wohnflaecheZehntel: summe((b) => b.wohnflaecheZehntel),
    sollKaltmieteCent: summe((b) => b.sollKaltmieteCent),
    sollVorauszahlungCent: summe((b) => b.sollVorauszahlungCent),
    sollGesamtCent: summe((b) => b.sollGesamtCent),
    mieteBekannt: basen.every((b) => b.mieteBekannt),
    monatsmieteAktuellCent: summe((b) => b.monatsmieteAktuellCent),
    monatsmieteAm: basen.length > 0 && basen.every((b) => b.monatsmieteAm === basen[0].monatsmieteAm)
      ? basen[0].monatsmieteAm : null,
    istCent: summe((b) => b.istCent),
    zahlungenErfasst: basen.some((b) => b.zahlungenErfasst),
    sollBisHeuteCent: ueberBekannte((b) => b.sollBisHeuteCent),
    abweichungVomSollCent: ueberBekannte((b) => b.abweichungVomSollCent),
    kaltmieteNichtErfasstCent: summe((b) => b.kaltmieteNichtErfasstCent),
    zahlungenMonatlich: basen.some((b) => b.zahlungenMonatlich),
    kostenGesamtCent: summe((b) => b.kostenGesamtCent),
    kostenUmlagefaehigCent: summe((b) => b.kostenUmlagefaehigCent),
    kostenNichtUmlagefaehigCent: summe((b) => b.kostenNichtUmlagefaehigCent),
    kostenNochNichtVerteiltCent: summe((b) => b.kostenNochNichtVerteiltCent),
    kostenNochNichtVerteiltZeilen: summe((b) => b.kostenNochNichtVerteiltZeilen),
    leerstandsanteilCent: summe((b) => b.leerstandsanteilCent),
    vermieterkostenCent: summe((b) => b.vermieterkostenCent),
    leerstandstage: summe((b) => b.leerstandstage),
    einheitentage: summe((b) => b.einheitentage),
    nettoMietertragCent: summe((b) => b.nettoMietertragCent),
    kaufpreisCent: alleMitKaufpreis ? summe((b) => b.kaufpreisCent ?? 0) : null,
    nebenkostenCent: alleMitKaufpreis ? summe((b) => b.nebenkostenCent ?? 0) : null,
    darlehenssummeCent: summe((b) => b.darlehenssummeCent),
    kapitaldienstCent: summe((b) => b.kapitaldienstCent),
    zinsCent: summe((b) => b.zinsCent),
    tilgungCent: summe((b) => b.tilgungCent),
    restschuldAnfangCent: summe((b) => b.restschuldAnfangCent),
    restschuldEndeCent: summe((b) => b.restschuldEndeCent),
    cashflowCent: summe((b) => b.cashflowCent),
    vermoegenszuwachsCent: summe((b) => b.vermoegenszuwachsCent),
  };
}

/** Monate mehrerer Haeuser, nach JJJJ-MM zusammengelegt. */
export function summiereMonate(listen: Finanzmonat[][]): Finanzmonat[] {
  const je = new Map<string, Finanzmonat>();
  for (const liste of listen) {
    for (const m of liste) {
      const bisher = je.get(m.monat) ?? { monat: m.monat, sollCent: 0, istCent: 0 };
      bisher.sollCent += m.sollCent;
      bisher.istCent += m.istCent;
      je.set(m.monat, bisher);
    }
  }
  return [...je.values()].sort((a, b) => (a.monat < b.monat ? -1 : 1));
}

/** Restschuldverlaeufe mehrerer Darlehen oder Haeuser, je Jahr addiert. */
export function summiereVerlauf(listen: Restschuldjahr[][]): Restschuldjahr[] {
  const je = new Map<number, number>();
  for (const liste of listen) {
    for (const j of liste) je.set(j.jahr, (je.get(j.jahr) ?? 0) + j.restschuldCent);
  }
  // Ein Darlehen, das frueher endet, traegt in spaeteren Jahren null bei —
  // sonst saehe der Verlauf so aus, als fiele die Restschuld schlagartig.
  const jahre = [...je.keys()].sort((a, b) => a - b);
  return jahre.map((jahr) => ({ jahr, restschuldCent: je.get(jahr) ?? 0 }));
}
