// Was aus den Stammdaten und dem festgehaltenen Stand auf das Dokument
// kommt, als Text. ADR 0246.
//
// Reine Funktionen, ohne Datenbank: `lib/server/ausgang.ts` liest, diese Datei
// formt, `betriebskostenabrechnung.ts` setzt. Getrennt, damit sich jede Regel
// hier ohne Server pruefen laesst -- wer das Dokument bekommt, an welche
// Anschrift, und wie eine Bezugsgroesse heisst.
//
// **Kein Betrag entsteht hier.** Die Bezugsgroessen sind keine Geldbetraege,
// sondern die Gewichte des Rechenkerns, fuer die Anzeige in ihre Einheit
// gebracht: Zehntel-m² in m², Personentage in Personen im Mittel des
// Zeitraums. Gerundet wird nur, was gedruckt wird.

import type { Ausgangsmangel, Umlageschluessel } from '../vertrag.ts';
import { kubikmeterText } from '../menge.ts';

/** Eine ganze Zahl mit deutschem Tausenderpunkt. */
function ganz(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 0 });
}

/** Ganze Zahl in Zehnteln als "1.234,5". */
function zehntel(n: number): string {
  const vorzeichen = n < 0 ? '-' : '';
  const betrag = Math.abs(n);
  return `${vorzeichen}${ganz(Math.floor(betrag / 10))},${betrag % 10}`;
}

/** Ganze Zahl in Zehntausendsteln als "207,5" -- Nullen am Ende fallen weg. */
function zehntausendstel(n: number): string {
  const vorne = ganz(Math.floor(n / 10_000));
  const hinten = String(n % 10_000).padStart(4, '0').replace(/0+$/, '');
  return hinten ? `${vorne},${hinten}` : vorne;
}

export type Bezugsangaben = {
  schluessel: Umlageschluessel;
  /** Aus dem Stand: Summe der Gewichte aller Wohnungen, Gewicht dieser. */
  gesamt: number | null | undefined;
  wohnung: number | null | undefined;
  /** Aus dem Stand: Personengewicht einer Person an einem Tag. */
  personenSkala: number | undefined;
  /** Tage im Abrechnungszeitraum. */
  zeitraumTage: number;
  /**
   * Die Miteigentumsanteile in Zehntausendsteln, wie sie in den Stammdaten
   * stehen: alle Wohnungen des Hauses und diese. Der Rechenkern verteilt mit
   * gekuerzten Gewichten (ADR 0232); gedruckt wird, was in der
   * Teilungserklaerung steht -- aber nur, wenn es dasselbe Verhaeltnis ist,
   * mit dem gerechnet wurde. Sonst die Gewichte des Standes.
   */
  miteigentum?: {
    gesamt: number;
    wohnung: number;
    /**
     * Die Anteile des ganzen Hauses (`objekt.miteigentumsanteile_gesamt`),
     * wenn sie eingetragen sind. Geht in keine Rechnung ein (ADR 0230), nur in
     * den Satz: "207 von 207" sagt dem Mieter nichts (#784).
     */
    haus?: number;
  };
  /**
   * Nur bei einer Direktzuordnung an mehrere Einheiten (ADR 0357), aus dem
   * Stand: woher die Anteile stammen und der Anteil der Wohnung in
   * Hundertstel Prozent, im Rechenkern gerechnet.
   */
  anteileHerkunft?: 'abrechnung' | 'hand';
  anteilHundertstelProzent?: number;
  /** Neben den Anteilen: was gezaehlt wird, im Plural (ADR 0510). */
  anteileBezeichnung?: string;
};

/**
 * Die Bezugsgroesse einer Zeile, fertig zum Drucken -- oder null, wo nicht
 * nach einer Groesse verteilt wird oder der Stand sie nicht traegt (ein Stand
 * von vor dem 2026-10-01).
 *
 * Der Kopf der Gruppe liest sich dann „Ihre Wohnung {wohnung} von {gesamt}“;
 * die Einheit steht deshalb am Ende von `gesamt`.
 */
/** Hundertstel als Text mit zwei Stellen: 5999 als "59,99". Nur Anzeige. */
function hundertstel(n: number): string {
  return `${ganz(Math.floor(n / 100))},${String(n % 100).padStart(2, '0')}`;
}

export function bezugText(a: Bezugsangaben): { gesamt: string; wohnung: string; hinweis?: string; prozent?: string; anzahl?: string } | null {
  if (a.gesamt === null || a.gesamt === undefined || a.wohnung === null || a.wohnung === undefined) return null;
  switch (a.schluessel) {
    case 'direktzuordnung': {
      // Nur an mehrere Einheiten (ADR 0357): dann steht die Herkunft im
      // Stand. An eine einzige gibt es keine Bezugsgroesse, und es bleibt
      // „Nur Ihre Wohnung“. Aus der eigenen Abrechnung der Anteil in Prozent,
      // wie der Kern ihn gerechnet hat; sonst die Stueckzahl.
      if (a.anteileHerkunft === undefined) return null;
      // Mit einer Bezeichnung ist es eine Verteilung nach Anzahl (ADR 0510).
      const bezeichnung = a.anteileBezeichnung?.trim();
      const stueck = { gesamt: ganz(a.gesamt), wohnung: ganz(a.wohnung), ...(bezeichnung ? { anzahl: bezeichnung } : {}) };
      return a.anteileHerkunft === 'abrechnung' && a.anteilHundertstelProzent !== undefined
        ? { ...stueck, prozent: `${hundertstel(a.anteilHundertstelProzent)} %` }
        : stueck;
    }
    case 'wohnflaeche':
      return { gesamt: `${zehntel(a.gesamt)} m²`, wohnung: `${zehntel(a.wohnung)} m²` };
    case 'einheiten':
      return { gesamt: `${ganz(a.gesamt)} Wohnungen`, wohnung: ganz(a.wohnung) };
    case 'personen': {
      if (!a.personenSkala || a.zeitraumTage <= 0) return null;
      // Personentage geteilt durch die Tage des Zeitraums: Personen im Mittel,
      // auf ein Zehntel gerundet. Nur fuer die Anzeige.
      const nenner = a.personenSkala * a.zeitraumTage;
      const zehntelPersonen = (gewicht: number) => Math.round((gewicht * 10) / nenner);
      const gesamt = zehntelPersonen(a.gesamt);
      const wohnung = zehntelPersonen(a.wohnung);
      // Ganze Personen ohne Nachkomma und ohne „im Mittel“: „1 von 2
      // Personen“ (Lasse, 2026-11-17, #1763). Nur wo im Jahr ein Teil einer
      // Person dazukommt, das Zehntel und „im Mittel“.
      if (gesamt % 10 === 0 && wohnung % 10 === 0) {
        return { gesamt: `${ganz(gesamt / 10)} ${gesamt === 10 ? 'Person' : 'Personen'}`, wohnung: ganz(wohnung / 10) };
      }
      return { gesamt: `${zehntel(gesamt)} Personen im Mittel`, wohnung: zehntel(wohnung) };
    }
    case 'miteigentumsanteile': {
      // Stimmt das Verhaeltnis der Stammdaten mit dem des Standes ueberein?
      // Ueber Kreuz multipliziert, als BigInt, damit nichts ueberlaeuft. Ist
      // seit dem Festhalten ein Anteil geaendert worden, steht auf dem Blatt,
      // womit gerechnet wurde, nicht was heute in den Stammdaten steht.
      const m = a.miteigentum;
      const gleich = m !== undefined && m.gesamt > 0
        && BigInt(m.wohnung) * BigInt(a.gesamt) === BigInt(a.wohnung) * BigInt(m.gesamt);
      if (!gleich) return { gesamt: `${ganz(a.gesamt)} Anteilen`, wohnung: ganz(a.wohnung) };
      // Hat das Haus mehr Anteile als die Wohnungen des Vermieters, steht der
      // Betrag schon als dessen Anteil laut Hausgeldabrechnung da (ADR 0230),
      // und das muss dabeistehen: "207 von 1.000" allein liesse den Mieter
      // 207/1.000 vom schon geteilten Betrag nachrechnen (#784, Lasse
      // 2026-10-07, Weg b).
      const haus = m.haus ?? 0;
      if (haus > m.gesamt) {
        return m.wohnung === m.gesamt
          ? {
            gesamt: `${zehntausendstel(haus)} Anteilen am Haus`, wohnung: zehntausendstel(m.wohnung),
            hinweis: 'Die Kosten sind schon der Anteil Ihrer Wohnung laut Hausgeldabrechnung',
          }
          : {
            gesamt: `${zehntausendstel(m.gesamt)} Anteilen (das Haus hat ${zehntausendstel(haus)})`,
            wohnung: zehntausendstel(m.wohnung),
            hinweis: `Die Kosten sind schon der Anteil dieser ${zehntausendstel(m.gesamt)} Anteile laut Hausgeldabrechnung`,
          };
      }
      return { gesamt: `${zehntausendstel(m.gesamt)} Anteilen`, wohnung: zehntausendstel(m.wohnung) };
    }
    case 'verbrauch': {
      // Die Mengen kommen in Litern (ADR 0289); auf dem Blatt stehen
      // Kubikmeter, wie auf der Wasseruhr.
      return { gesamt: `${kubikmeterText(a.gesamt)} laut Ablesung`, wohnung: kubikmeterText(a.wohnung) };
    }
    default:
      return null;
  }
}

// --- Empfaenger --------------------------------------------------------------

export type Empfaengerangaben = {
  /** Die Mieter, Hauptmieter zuerst. `id` geht in die Kennung eines Mangels. */
  mieter: Array<{ id?: string; vorname: string; nachname: string; adresse_nach_auszug: string | null }>;
  /** Die Anschrift der Wohnung: Strasse mit Hausnummer, PLZ mit Ort. */
  wohnungsanschrift: string[];
  /** Das Ende des Mietverhaeltnisses, wie der Vermieter es eingetragen hat. */
  ende: string | null;
  /** Der Tag, an dem das Dokument entsteht. */
  datum: string;
  /**
   * Der Vermieter hat gewaehlt, dass die Abrechnung nach dem Auszug an die
   * bisherige Anschrift der Wohnung geht (`mietverhaeltnis.
   * nach_auszug_an_wohnungsanschrift`, ADR 0316, Punkt 3). Fehlt: nein.
   */
  anWohnungsanschrift?: boolean;
};

export type Empfaenger =
  | { ok: true; namen: string[]; anschrift: string[] }
  | { ok: false; mangel: string; art: 'kein_mieter'; mieter: string[] }
  | { ok: false; mangel: string; art: 'anschrift_nach_auszug'; mieter: string[]; ende: string };

/**
 * An wen und wohin das Dokument geht. ADR 0243, in 0246 weitergefuehrt.
 *
 * An die Anschrift der Wohnung -- ausser der Vermieter hat erklaert, dass das
 * Mietverhaeltnis vor dem Tag des Dokuments geendet hat. Dann an die Anschrift
 * nach Auszug, und fehlt sie, entsteht kein Dokument; geraten wird sie nie.
 * Haben die Mieter verschiedene Anschriften nach Auszug, gilt vorerst die des
 * ersten, der eine hat; ob dann je Anschrift ein Dokument hinausgeht, ist in
 * ADR 0246 offen.
 *
 * Seit ADR 0316, Punkt 3, gibt es einen Ausweg: der Vermieter waehlt die
 * bisherige Anschrift der Wohnung. Dann geht das Dokument dorthin, und der
 * Mangel entfaellt. Eine eingetragene Anschrift geht vor; beide zugleich
 * laesst der Server beim Speichern nicht stehen, und faellt ein Speichern
 * halb aus, bleibt so die genauere Angabe.
 *
 * Der Mangel traegt seine Art und die Mieter (ADR 0316, Punkt 1): bei
 * `anschrift_nach_auszug` alle, bei `kein_mieter` die ohne Namen.
 */
export function empfaenger(a: Empfaengerangaben): Empfaenger {
  const namen = a.mieter
    .map((m) => `${m.vorname} ${m.nachname}`.trim())
    .filter((n) => n !== '');
  const kennungen = a.mieter.map((m) => m.id).filter((id): id is string => typeof id === 'string');
  if (namen.length === 0) {
    return {
      ok: false,
      art: 'kein_mieter',
      mieter: kennungen,
      mangel: 'Zu diesem Mietverhältnis ist kein Mieter mit Namen erfasst.',
    };
  }

  const ende = a.ende;
  if (ende === null || ende >= a.datum) return { ok: true, namen, anschrift: a.wohnungsanschrift };

  const nachAuszug = a.mieter.map((m) => m.adresse_nach_auszug?.trim() ?? '').find((t) => t !== '');
  if (!nachAuszug) {
    if (a.anWohnungsanschrift === true) return { ok: true, namen, anschrift: a.wohnungsanschrift };
    return {
      ok: false,
      art: 'anschrift_nach_auszug',
      mieter: kennungen,
      ende,
      mangel: `${namen.join(' und ')} ${namen.length > 1 ? 'sind' : 'ist'} ausgezogen. `
        + 'Tragen Sie die Anschrift nach dem Auszug ein, damit die Abrechnung ankommt.',
    };
  }
  // Frei als Text erfasst, eine Zeile je Zeile oder durch Kommas getrennt.
  const zeilen = nachAuszug.split(/\n|,/).map((z) => z.trim()).filter((z) => z !== '');
  return { ok: true, namen, anschrift: zeilen };
}

// --- Maengel beim Erzeugen ---------------------------------------------------

/** Die Saetze der Maengel, wie sie seit ADR 0246 in `maengel` stehen. */
export const MANGELSATZ = {
  profil_fehlt: 'Ihr Profil fehlt. Ohne Absender entsteht kein Dokument.',
  kein_zahlungskonto: 'Es ist kein Bankkonto hinterlegt, weder in den Profildaten noch an diesem Objekt.',
} as const;

/**
 * Was dem Dokument an einen Mieter fehlt, alle Maengel auf einmal, jeder mit
 * seiner Kennung. ADR 0246; die Kennung seit ADR 0316, Punkt 1 (#796).
 *
 * Die Reihenfolge und die Saetze sind die von vorher: Profil, Zahlungskonto,
 * Empfaenger. Nach dem Konto wird nur gefragt, wenn ein Profil da ist. Leer
 * heisst: es fehlt nichts.
 */
export function ausgangsmaengel(a: {
  profil: boolean;
  zahlungskonto: boolean;
  empfaenger: Empfaenger;
  objekt: string;
  mietverhaeltnis: string;
}): Ausgangsmangel[] {
  const gefunden: Ausgangsmangel[] = [];
  if (!a.profil) gefunden.push({ art: 'profil_fehlt', satz: MANGELSATZ.profil_fehlt });
  if (a.profil && !a.zahlungskonto) {
    gefunden.push({ art: 'kein_zahlungskonto', satz: MANGELSATZ.kein_zahlungskonto, objekt: a.objekt });
  }
  const e = a.empfaenger;
  if (!e.ok) {
    gefunden.push(e.art === 'anschrift_nach_auszug'
      ? { art: e.art, satz: e.mangel, mietverhaeltnis: a.mietverhaeltnis, mieter: e.mieter, ende: e.ende }
      : { art: e.art, satz: e.mangel, mietverhaeltnis: a.mietverhaeltnis, mieter: e.mieter });
  }
  return gefunden;
}

/** Der Mangel, wenn sich Zeichen nicht drucken lassen. Kommt allein. */
export function nichtDruckbarMangel(zeichen: string[]): Ausgangsmangel {
  return {
    art: 'nicht_druckbar',
    zeichen,
    satz: `Diese Zeichen lassen sich nicht drucken: ${zeichen.join(' ')}. Ändern Sie die Angabe, in der sie stehen.`,
  };
}

// --- Frist -------------------------------------------------------------------

/**
 * Der Hinweis, wenn eine Abrechnung nach Ablauf der Frist mehr verlangt, als
 * der Mieter bisher in der Hand hat -- oder null. ADR 0243, in 0246
 * weitergefuehrt: **warnen, nicht sperren** (Lasse, 2026-10-01).
 *
 * Mehr als bisher heisst: mehr als die zuletzt versendete Fassung, oder
 * ueberhaupt eine Nachzahlung, wenn noch keine versendet war. Ein Guthaben
 * oder eine kleinere Nachzahlung ist nach der Frist kein Problem.
 *
 * `fristEnde` kommt aus dem Rechenkern (`lib/abrechnung/zeit.ts`); hier wird
 * nur verglichen.
 */
export function fristhinweis(a: {
  fristEnde: string;
  heute: string;
  ergebnisCent: number;
  bisherCent: number | null;
}): string | null {
  if (a.heute <= a.fristEnde) return null;
  const grenze = Math.max(a.bisherCent ?? 0, 0);
  if (a.ergebnisCent <= grenze) return null;
  const [j, m, t] = a.fristEnde.split('-');
  return `Die Frist für diese Abrechnung endete am ${t}.${m}.${j}. Nach § 556 Abs. 3 BGB ist eine `
    + 'Nachforderung danach in der Regel ausgeschlossen, außer die Verspätung lag nicht bei Ihnen. '
    + 'Sie können das Dokument trotzdem freigeben. (Hinweis, rechtlich nicht geprüft.)';
}

// --- Kontoinhaber und Absender, ADR 0380 Punkt 2, Issue #1196 ---------------

/**
 * Ob zwei Namen dieselben sind, wie der Brief sie vergleicht: ohne Gross- und
 * Kleinschreibung und ohne doppelte Leerzeichen. Eine Regel fuer die Zeile im
 * Brief (`bankzeile`) und die Warnung vorab, damit beide uebereinstimmen.
 */
export function gleicherName(a: string, b: string): boolean {
  const norm = (x: string) => x.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE');
  return norm(a) === norm(b);
}

/**
 * Laeuft das Zahlungskonto auf einen anderen Namen als den Absender? Nur, wenn
 * ein Kontoinhaber ausdruecklich eingetragen ist: ohne ihn laeuft das Konto auf
 * den Absender (`geltendesZahlungskonto`), und es gibt nichts zu sagen. Ein
 * Hinweis, keine Sperre (ADR 0380, Punkt 2: „sperren“ ist verworfen).
 */
export function kontoinhaberAbweichung(
  absender: string,
  konto: { kontoinhaber: string | null } | null,
): { absender: string; kontoinhaber: string } | null {
  const inhaber = konto?.kontoinhaber?.trim() ?? '';
  if (inhaber === '' || gleicherName(inhaber, absender)) return null;
  return { absender: absender.trim(), kontoinhaber: inhaber };
}
