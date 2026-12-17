// Der Weg einer Belegdatei bis zum geprueften Vorschlag, an einer Stelle.
//
// Sortieren, lesen, gegenrechnen. Bis zum 2026-09-05 stand diese Kette zweimal
// in scripts/messe-extraktion.mjs, einmal fuer den Ordnerlauf und einmal fuer
// den Lesemodus. Zwei Fassungen derselben Entscheidung laufen auseinander, und
// sie waren bereits auseinander: der Lesemodus brach bei einer XRechnung ohne
// Zeilen ab, der Ordnerlauf schickte sie ans Modell. Erreicht hat diesen
// Unterschied nie jemand, weil der Ordnerlauf keine XML-Dateien aufnimmt und im
// Korpus keine einzige XRechnung ohne Zeilen liegt. Siehe ADR 0050.
//
// Rein und ohne Netz. Der Modellaufruf wird uebergeben, nicht importiert:
// damit kennt diese Datei keinen Schluessel (ADR 0045, Pruefung 1), und ein
// Test kann sie ohne Anbieter durchspielen.
//
// Die Reihenfolge ist die Entscheidung, nicht die Umsetzung: was exakt in der
// Datei steht, wird nicht geraten. Ein Modell laeuft nur ueber das, was
// nirgends sonst zu holen ist. Siehe ADR 0038.

import { sortiere, type Sortierung } from './sortierung.ts';
import { stelleWeiche, vermuteterBogen, type Lesebogen, type Schemaname, type Vorauswahl, type Weichenstellung } from './weiche.ts';
import type { RohEinordnung } from './schemata.ts';
import { istDokumentart, VERZEICHNIS, type Dokumentart } from './feldverzeichnis.ts';
import { lieseERechnung, verschmelze, type ERechnung } from './erechnung.ts';
import {
  befundArtWeichtAb, ordneKassenzeichenEin, pruefe, pruefeMessdienst, pruefeMietvertrag, pruefeMietanpassung,
  pruefeEigeneAbrechnung,
  type GepruefterBeleg, type GeprueftesPaket, type GepruefterMietvertrag, type GepruefteMietanpassung,
  type GepruefteEigeneAbrechnung, type Gewicht,
  type RohBeleg, type RohMessdienst, type RohMietvertrag, type RohMietanpassung,
  type RohEigeneAbrechnung,
} from './pruefung.ts';
import { seitenAus, verankereGelesenes, type Verankerung } from './verankerung.ts';
import { seitentexteAus } from './seiten.ts';
import { blattprobe } from './vertragsangaben.ts';
import { festFuer, istBescheidOhneZahlung, liesArtantwort, urteilAus, type Artaufruf, type FesteArt, type Textmodellurteil } from './art.ts';
import { engAmBlatt } from './am-blatt.ts';

/**
 * Die Einordnung, wie sie an der Lesung steht (`beleg_extraktion.einordnung`).
 *
 * Die Antwort der Texterkennung unveraendert, und seit ADR 0321 daneben das
 * Urteil des Textmodells unter `textmodell`:
 *
 * - fehlt der Schluessel, wurde das Textmodell nicht gefragt (kein Aufruf
 *   uebergeben, oder kein Text gelesen);
 * - `null` heisst, es ist ausgefallen, und `textmodell_grund` sagt warum
 *   (der Aufruf selbst steht mit seinem Fehler in `aufrufe`);
 * - sonst das Urteil (`Textmodellurteil`), und dann hat **seine** Art die
 *   Weiche gestellt.
 *
 * Beide bleiben stehen, damit im Betrieb messbar ist, wie oft sie uneins sind
 * (ADR 0321, Punkt 4).
 */
export type Einordnung = RohEinordnung & {
  textmodell?: Textmodellurteil | null;
  textmodell_grund?: string;
  /**
   * Seit ADR 0492, Punkt 7: ohne Textmodell hat die Regel „Bescheid ohne
   * Zahlung“ `dokumentart` zum Informationsblatt gemacht; hier steht, was der
   * erste Durchgang gelesen hatte. Fehlt sonst.
   */
  dokumentart_modell?: string | null;
};

/**
 * Der Aufruf an das Modell. Bekommt die Datei, ihren Medientyp und den
 * Fragebogen, mit dem gelesen werden soll. Gibt die Rohantwort des Anbieters
 * zurueck, oder null, wenn der Aufruf gescheitert ist.
 *
 * Absichtlich zweimal `unknown`. Die Rohantwort geht diese Datei nichts an.
 * Und `gelesen` haengt in seiner Form am Fragebogen: ein Rechnungsschema
 * liefert etwas anderes als ein Vertragsschema. Der Aufrufer weiss, wonach er
 * gefragt hat, und ordnet zu.
 *
 * Der dritte Parameter kam mit ADR 0073 dazu. Bis dahin gab es nur einen
 * Fragebogen, und er stand in lib/server/modell.ts fest importiert.
 */
export type Modellaufruf = (
  daten: Uint8Array,
  medientyp: string,
  fragebogen: Schemaname,
) => Promise<{ rohantwort: unknown; gelesen: unknown } | null>;

/** Woher die Zahlen stammen, die am Ende dastehen. */
export type Herkunft =
  /** Die Datei kommt nicht in Frage. `sortierung.grund` sagt warum. */
  | 'abgelehnt'
  /** Alles stand exakt im eingebetteten XML. Kein Modellaufruf. */
  | 'xml'
  /** Kopfdaten exakt aus dem XML, die Zeilen aus dem Bild. */
  | 'xml-und-modell'
  /** Kein XML, alles aus dem Bild. */
  | 'modell'
  /**
   * Eingeordnet und dabei belassen. Die Weiche hat keinen zweiten Fragebogen
   * ausgegeben: bei `sonstiges` und `unlesbar` ist nichts zu behaupten, und
   * die Sperrfaecher ohne Feldliste tragen nichts, was zu lesen waere. Ein
   * zweiter Aufruf kostet Geld und braechte nichts.
   */
  | 'nur-eingeordnet'
  /**
   * Zeilen fehlen im XML, und es gibt kein Bild, aus dem sie zu lesen waeren:
   * eine XRechnung ist reines XML. Die Aufteilung ist von Hand einzutragen.
   */
  | 'ohne-bildquelle'
  /** Der Modellaufruf ist gescheitert. Was davor stand, bleibt erhalten. */
  | 'modellfehler'
  /**
   * Aus mehreren Seiten vereinigt, seit ADR 0088.
   *
   * Traegt kein einzelner Modellaufruf, sondern `verschmelzeSeiten` ueber die
   * Lesungen aller Blaetter eines Dokuments. Steht nur am Kopf; jedes Blatt
   * behaelt daneben seine eigene Lesung mit seiner eigenen Herkunft.
   */
  | 'zusammengefuehrt';

export type Verarbeitung = {
  herkunft: Herkunft;
  sortierung: Sortierung;
  /** Nur beim XML-Weg gesetzt, und dort null, wenn das XML unlesbar war. */
  erechnung: ERechnung | null;
  /**
   * Was der erste Durchgang gesagt hat. Null, wenn keiner noetig war: eine
   * E-Rechnung ist eine Rechnung, das steht im XML und muss nicht geraten
   * werden. Seit ADR 0321 mit dem Urteil des Textmodells daneben.
   */
  einordnung: Einordnung | null;
  /**
   * Wie die Weiche gestellt wurde, samt ihrer Befunde.
   *
   * Die Befunde stehen hier und werden **nicht** in `geprueft` einsortiert.
   * Zwei Gruende: die Konfidenz dort ist aus ihren eigenen Pruefungen
   * gerechnet (ADR 0037), und ein nachtraeglich eingeschobener Befund
   * veraenderte eine Zahl, die niemand nachrechnen kann. Und der Widerspruch
   * zwischen Uploadstufe und Einordnung sagt etwas ueber die Ablage, nicht
   * ueber die Lesbarkeit des Blattes. Wer entscheidet, liest beide Listen.
   */
  weiche: Weichenstellung | null;
  gelesen: RohBeleg | null;
  /** Die Gegenrechnung nach ADR 0037. Null, wenn nichts zu pruefen war. */
  geprueft: GepruefterBeleg | null;
  /** Nur gesetzt, wenn das Blatt ein Abrechnungspaket eines Messdienstes war. */
  messdienst: GeprueftesPaket | null;
  /** Nur gesetzt, wenn das Blatt ein Mietvertrag war. */
  mietvertrag: GepruefterMietvertrag | null;
  /** Nur gesetzt, wenn das Blatt eine Mietanpassung war (ADR 0085). */
  mietanpassung: GepruefteMietanpassung | null;
  /**
   * Nur gesetzt, wenn das Blatt die eigene Betriebskostenabrechnung des
   * Vermieters war (ADR 0098). Ein Sperrfach mit eigenem Fragebogen: gelesen
   * ja, gebucht nie.
   */
  eigeneAbrechnung: GepruefteEigeneAbrechnung | null;
  /**
   * Wie sicher jedes gelesene Feld auf dem Blatt zu lesen war, nach ADR 0042.
   *
   * Der Schluessel ist derselbe wie bei den Befunden, also 'lieferant' oder
   * 'position.2.betrag'. Steht **neben** der Konfidenz aus der Gegenrechnung
   * und fliesst nicht in sie ein: die eine sagt, ob die Zahlen zusammenpassen,
   * die andere, wie klar die Zeichen zu lesen waren.
   *
   * Null, wo kein Fragebogen gelaufen ist — bei einer abgelehnten Datei, einer
   * E-Rechnung aus reinem XML, einem gescheiterten Aufruf und einem Blatt, das
   * nur eingeordnet wurde. Dort gibt es keine Seite und nichts zu verankern.
   * Siehe ADR 0083.
   */
  verankerung: Record<string, Verankerung> | null;
  /** Was der Anbieter geliefert hat, unveraendert. Null ohne Modellaufruf. */
  rohantwort: unknown | null;
  /**
   * Was der Anbieter auf den ersten Durchgang geliefert hat, unveraendert.
   * Null ohne ersten Durchgang. Bis zum 2026-10-02 ging die Antwort verloren,
   * sobald ein zweiter Fragebogen lief, und bei `nur-eingeordnet` ganz: dort
   * war sie der einzige bezahlte Aufruf. ADR 0265.
   */
  einordnungRoh?: unknown | null;
};

/**
 * Die drei geprueften Formen, die aus einem Blatt entstehen koennen.
 *
 * Welche vorliegt, sagt ihr Feld `form`. Sie gehen in dieselbe Spalte und ueber
 * dasselbe Vertragsfeld an die Oberflaeche, siehe ADR 0083.
 */
export type Geprueftes =
  | GepruefterBeleg
  | GeprueftesPaket
  | GepruefterMietvertrag
  | GepruefteMietanpassung
  | GepruefteEigeneAbrechnung;

/**
 * Das geprueffte Ergebnis, gleich welcher Form.
 *
 * Es kann hoechstens eines gesetzt sein: die Weiche gibt genau einen
 * Fragebogen aus, und jeder Rueckgabezweig setzt die beiden anderen auf null.
 */
export function geprueftesAus(v: Verarbeitung): Geprueftes | null {
  return v.geprueft ?? v.messdienst ?? v.mietvertrag ?? v.mietanpassung
    ?? v.eigeneAbrechnung ?? null;
}

/**
 * Ob aus dieser Datei ueberhaupt ein Bild zu gewinnen ist.
 *
 * Eine XRechnung ist reines XML. Sie einem Modell vorzulegen, das Bilder liest,
 * kann nichts liefern — es gibt keine Seite. Ein ZUGFeRD ist dagegen ein PDF
 * und traegt sein Blatt bei sich.
 */
function hatBildquelle(s: Sortierung): boolean {
  return !(s.weg === 'e-rechnung' && s.format === 'xrechnung');
}

/**
 * Was nach dem **ersten** Durchgang feststeht.
 *
 * Warum es diesen Zwischenstand gibt: der Server liest ein Blatt je Anfrage
 * (ADR 0079), und ob dieses Blatt an das Dokument davor gehoert, entscheidet
 * sich an seinem Text — den es erst nach dem ersten Durchgang gibt. Bis zum
 * 2026-09-11 hat `verarbeiteBeleg` beide Durchgaenge in einem Zug gemacht und
 * die Rohantwort des ersten weggeworfen. Siehe ADR 0088.
 *
 * `verarbeiteBeleg` gibt es unveraendert weiter; es ist jetzt die
 * Hintereinanderschaltung von `ordneEin` und `leseMit`.
 */
export type Vorlauf = {
  /**
   * Das Ergebnis, wenn niemand einen anderen Fragebogen verlangt.
   *
   * Gesetzt, sobald der Weg hier zu Ende ist: abgelehnte Datei, E-Rechnung mit
   * allem im XML, Blatt ohne Bildquelle, gescheiterter erster Aufruf, oder ein
   * Blatt, das eingeordnet und dabei belassen wird.
   */
  fertig: Verarbeitung | null;
  /** Welcher Fragebogen nach der Einordnung an der Reihe waere. */
  bogen: Lesebogen | null;
  /**
   * Der erkannte Text des Blattes, aus dem ersten Durchgang.
   *
   * Leer, wo kein Durchgang lief. **Auch dann gefuellt, wenn `fertig` gesetzt
   * ist** — gerade ein Blatt, das als `informationsblatt` eingeordnet und dabei
   * belassen wurde, kann die zweite Seite eines Briefes sein, und dann wird es
   * mit dem Fragebogen des Kopfes doch noch gelesen.
   */
  seitentexte: string[];
  /** Was der erste Durchgang gesagt hat, und das Textmodell daneben. Null bei einer E-Rechnung. */
  einordnung: Einordnung | null;
  /** Innerer Zustand fuer `leseMit`. Nicht von aussen deuten. */
  zustand: Zustand;
};

type Zustand = {
  daten: Uint8Array;
  /** Null heisst: diese Datei geht nicht ans Modell. */
  medientyp: string | null;
  sortierung: Sortierung;
  erechnung: ERechnung | null;
  weiche: Weichenstellung | null;
  einordnung: Einordnung | null;
  /** Die Antwort des Anbieters auf den ersten Durchgang. ADR 0265. */
  einordnungRoh: unknown | null;
  /**
   * Die Art steht fest, bevor der Fragebogen liest: das Textmodell hat sie
   * bestimmt, oder sie ist von aussen gegeben (`ordneNachBestaetigung`).
   * Null im Rueckfall auf die Einordnung. ADR 0321, Punkt 3.
   */
  feste: FesteArt | null;
};

/** Ein Ergebnis ohne zweiten Durchgang, aus dem Zustand gebaut. */
function ohneZweiten(z: Zustand, herkunft: Herkunft): Verarbeitung {
  return {
    herkunft,
    sortierung: z.sortierung,
    erechnung: z.erechnung,
    einordnung: z.einordnung,
    weiche: z.weiche,
    gelesen: z.erechnung?.beleg ?? null,
    geprueft: z.erechnung ? pruefe(z.erechnung.beleg) : null,
    messdienst: null,
    mietvertrag: null,
    mietanpassung: null,
    eigeneAbrechnung: null,
    // Kein zweiter Durchgang, also kein Blatt und keine Woerter. Was hier noch
    // aus dem XML dasteht, ist exakt und traegt keine Fundstelle.
    verankerung: null,
    rohantwort: null,
    einordnungRoh: z.einordnungRoh,
  };
}

/**
 * Durchgang 1: was fuer ein Blatt ist das, und was steht darauf.
 *
 * `vorauswahl` ist die Uploadstufe, in der der Nutzer die Datei abgelegt hat.
 * Sie grenzt ein und bestimmt nicht: eingeordnet wird nach dem Blatt, und ein
 * Widerspruch wird ein Befund. Null heisst, dass niemand etwas gesagt hat.
 *
 * `artaufruf` ist das Textmodell aus ADR 0321. Ist es uebergeben und hat der
 * erste Durchgang Text gelesen, bestimmt es die Art aus dem Text aller
 * Seiten, und seine Art stellt die Weiche. Faellt es aus, gilt die Einordnung
 * wie bisher (Punkt 4). Ohne `artaufruf` laeuft alles wie bis zum 2026-10-07.
 */
export async function ordneEin(
  daten: Uint8Array,
  dateiname: string,
  modell: Modellaufruf,
  vorauswahl: Vorauswahl | null = null,
  artaufruf: Artaufruf | null = null,
): Promise<Vorlauf> {
  const sortierung = sortiere(daten, dateiname);
  const leer = (z: Zustand, h: Herkunft): Vorlauf =>
    ({ fertig: ohneZweiten(z, h), bogen: null, seitentexte: [], einordnung: z.einordnung, zustand: z });

  const grund: Zustand = {
    daten, medientyp: null, sortierung, erechnung: null, weiche: null, einordnung: null,
    einordnungRoh: null, feste: null,
  };

  if (sortierung.weg === 'abgelehnt') return leer(grund, 'abgelehnt');

  let erechnung: ERechnung | null = null;

  if (sortierung.weg === 'e-rechnung') {
    erechnung = lieseERechnung(sortierung.xml);

    // Der gute Fall: alles steht exakt da, kein Modell noetig.
    if (erechnung?.zeilenImXml) {
      const z = { ...grund, erechnung };
      return {
        fertig: {
          ...ohneZweiten(z, 'xml'),
          gelesen: erechnung.beleg,
          geprueft: pruefe(erechnung.beleg),
        },
        bogen: null, seitentexte: [], einordnung: null, zustand: z,
      };
    }

    // Ohne Blatt ist hier Schluss, unabhaengig davon, ob das XML lesbar war.
    // Die Bedingung steht bewusst vor der Frage nach `erechnung`: ein
    // unlesbares XRechnungs-XML dem Modell vorzulegen kann nichts liefern, es
    // gibt keine Seite. Was aus dem XML kam, bleibt erhalten und ist exakt.
    if (!hatBildquelle(sortierung)) return leer({ ...grund, erechnung }, 'ohne-bildquelle');
  }

  // Ab hier ist `weg === 'e-rechnung'` gleichbedeutend mit ZUGFeRD, also einem
  // PDF: die XRechnung ist oben ausgestiegen.
  const medientyp = sortierung.weg === 'e-rechnung' ? 'application/pdf' : sortierung.medientyp;
  const zustand: Zustand = { ...grund, medientyp, erechnung };

  // Eine E-Rechnung ueberspringt den ersten Durchgang. Dass sie eine Rechnung
  // ist, steht im eingebetteten XML und muss nicht geraten werden; ein Aufruf
  // dafuer waere Geld fuer eine Auskunft, die schon vorliegt.
  if (erechnung) {
    zustand.weiche = stelleWeiche('rechnung', vorauswahl);
    return { fertig: null, bogen: 'rechnung', seitentexte: [], einordnung: null, zustand };
  }

  const erst = await modell(daten, medientyp, 'einordnung');
  if (erst === null) return leer(zustand, 'modellfehler');

  const eingeordnet = erst.gelesen as RohEinordnung;
  const seitentexte = seitentexteAus(erst.rohantwort);

  // ADR 0321: das Textmodell liest den Text aller Seiten und bestimmt die Art.
  // Die Einordnung bleibt unveraendert stehen, das Urteil daneben.
  let einordnung: Einordnung = eingeordnet;
  let urteil: Textmodellurteil | null = null;
  if (artaufruf !== null && seitentexte.some((t) => t.trim() !== '')) {
    let antwort: unknown = null;
    try {
      antwort = await artaufruf(seitentexte);
    } catch {
      // Der Aufruf gibt nie einen Fehler weiter (`frageTextmodell`); geschieht
      // es doch, ist das ein Ausfall wie jeder andere.
      antwort = null;
    }
    const gelesen = liesArtantwort(antwort);
    if (gelesen.ok) {
      urteil = urteilAus(gelesen.antwort);
      einordnung = { ...eingeordnet, textmodell: urteil };
    } else {
      einordnung = { ...eingeordnet, textmodell: null, textmodell_grund: gelesen.grund };
    }
  }

  // ADR 0492, Punkt 7: ein Gebuehrenbescheid ohne Zahlung ist ein
  // Informationsblatt, gleich was Einordnung und Textmodell sagen. Am Urteil
  // vermerkt wie jede andere Regel (`regel`).
  // Mit Urteil steht die Regel am Urteil; ohne (das Textmodell fiel aus)
  // an der Einordnung selbst, denn aus ihr liest das Zusammenfuegen die Art
  // (`artDerEinordnung`; Durchsicht 1 zu A2, Befund 7).
  const ohneZahlung = istBescheidOhneZahlung(urteil?.art ?? eingeordnet?.dokumentart ?? null, seitentexte);
  // Die Antwort des Modells bleibt daneben stehen, damit der Vergleich nach
  // ADR 0321 messbar bleibt: am Urteil in `dokumentart` und `vor_bescheidregel`,
  // an der Einordnung in `dokumentart_modell`.
  if (ohneZahlung && urteil !== null) {
    urteil = { ...urteil, art: 'informationsblatt', regel: true, vor_bescheidregel: urteil.art };
    einordnung = { ...einordnung, textmodell: urteil };
  } else if (ohneZahlung) {
    einordnung = { ...einordnung, dokumentart: 'informationsblatt', dokumentart_modell: eingeordnet?.dokumentart ?? null };
  }

  zustand.einordnung = einordnung;
  zustand.einordnungRoh = erst.rohantwort;
  // Ohne Urteil haelt die Regel die Art fuer den zweiten Durchgang fest: ein
  // Informationsblatt liest der Fragebogen der Rechnung, und dessen Art gilt
  // sonst (ADR 0492, Punkt 7).
  zustand.feste = urteil === null
    ? (ohneZahlung ? { art: 'informationsblatt', absenderRolle: null } : null)
    : { art: urteil.art, absenderRolle: urteil.absender_rolle };
  zustand.weiche = stelleWeiche(ohneZahlung ? 'informationsblatt' : urteil?.art ?? eingeordnet?.dokumentart ?? null, vorauswahl);

  if (zustand.weiche.schema === null) {
    // Erkannt und dabei belassen. Kein Mangel, sondern eine Einordnung — und
    // kein Grund, den Text wegzuwerfen: das Blatt kann die Fortsetzung des
    // Dokuments davor sein.
    return {
      fertig: ohneZweiten(zustand, 'nur-eingeordnet'),
      bogen: null, seitentexte, einordnung, zustand,
    };
  }

  return { fertig: null, bogen: zustand.weiche.schema, seitentexte, einordnung, zustand };
}

/**
 * Der Stand nach dem ersten Durchgang, **ohne** ihn zu fahren: die Art hat
 * der Vermieter bestaetigt. ADR 0234, Punkt 4.
 *
 * Ergibt die bestaetigte Art einen anderen Fragebogen als den, mit dem das
 * Dokument gelesen wurde, wird es einmal mit dem neuen gelesen — nur der
 * zweite Durchgang, die Einordnung nicht noch einmal. Diese Funktion baut den
 * Zustand, den `leseMit` dafuer braucht, aus der Datei und der bestaetigten
 * Art: sortieren, bei einer E-Rechnung das XML lesen, die Weiche auf die
 * bestaetigte Art stellen. Kein Modellaufruf.
 *
 * `seitentexte` bleibt leer: ein bestaetigtes Dokument sucht keinen Anschluss,
 * seine Kette bleibt, wie sie ist (ADR 0234, Offene Punkte).
 */
export function ordneNachBestaetigung(
  daten: Uint8Array,
  dateiname: string,
  art: Dokumentart,
  vorauswahl: Vorauswahl | null = null,
  /**
   * Ob die Art feststeht (ADR 0321, Punkt 3). Ohne Angabe: ja, der Vermieter
   * hat sie bestaetigt. Liest das Zusammenfuegen mit der Art des Dokuments,
   * gibt es `festeArtDesDokuments` mit: fest nur mit einem Urteil des
   * Textmodells zu dieser Art, sonst null, und der Fragebogen sperrt wie
   * bisher.
   */
  feste: FesteArt | null = { art, absenderRolle: null },
): Vorlauf {
  const sortierung = sortiere(daten, dateiname);
  const grund: Zustand = {
    daten, medientyp: null, sortierung, erechnung: null, weiche: null, einordnung: null,
    einordnungRoh: null, feste,
  };
  const leer = (z: Zustand, h: Herkunft): Vorlauf =>
    ({ fertig: ohneZweiten(z, h), bogen: null, seitentexte: [], einordnung: null, zustand: z });

  if (sortierung.weg === 'abgelehnt') return leer(grund, 'abgelehnt');

  let erechnung: ERechnung | null = null;
  if (sortierung.weg === 'e-rechnung') {
    erechnung = lieseERechnung(sortierung.xml);
    if (!hatBildquelle(sortierung)) return leer({ ...grund, erechnung }, 'ohne-bildquelle');
  }

  const medientyp = sortierung.weg === 'e-rechnung' ? 'application/pdf' : sortierung.medientyp;
  const zustand: Zustand = { ...grund, medientyp, erechnung, weiche: stelleWeiche(art, vorauswahl) };
  const bogen = zustand.weiche?.schema ?? null;
  return {
    fertig: bogen === null ? ohneZweiten(zustand, 'nur-eingeordnet') : null,
    bogen, seitentexte: [], einordnung: null, zustand,
  };
}

/**
 * Rechnet eine gelesene Rohfassung mit dem Fragebogen gegen, der zu ihr gehoert.
 *
 * Dieselbe Zuordnung wie in `leseMit`, aber ohne Modellaufruf: gebraucht wird
 * sie fuer die **vereinigte** Lesung eines mehrseitigen Dokuments, die nicht
 * von einem Aufruf kommt, sondern aus `verschmelzeSeiten`. Die Gegenrechnung
 * selbst kennt den Unterschied nicht und soll ihn nicht kennen — sie
 * bekommt eine Rohfassung und prueft sie. Siehe ADR 0088.
 */
/**
 * Wer das Blatt geschickt hat, fuer die Kopfzeile des Belegs.
 *
 * Bei einer Rechnung aus `gelesen`. Ein Messdienstpaket hat kein `gelesen`
 * -- sein Fragebogen ist ein anderer --, traegt den Messdienst aber in seinem
 * geprueften Paket. Bis zum 2026-10-02 stand er nur dort, und die Liste nannte
 * eine Messdienstabrechnung ohne Absender (Issue #586).
 */
export function kopflieferant(v: Pick<Verarbeitung, 'gelesen' | 'messdienst'>): string | null {
  return v.gelesen?.lieferant ?? v.messdienst?.lieferant ?? null;
}

/**
 * Nummer und Datum fuer die Kopfzeile des Belegs, auf demselben Weg wie der
 * Lieferant: bei einer Rechnung aus `gelesen`, bei einem Messdienstpaket seit
 * ADR 0447 aus dem geprueften Paket. Das Datum noch ungeprueft, wie es in der
 * Lesung steht; `alsDatum` am Server prueft es.
 */
export function kopfrechnung(v: Pick<Verarbeitung, 'gelesen' | 'messdienst'>): {
  rechnungsnummer: string | null; rechnungsdatum: string | null;
} {
  if (v.gelesen) return { rechnungsnummer: v.gelesen.rechnungsnummer ?? null, rechnungsdatum: v.gelesen.rechnungsdatum };
  return { rechnungsnummer: v.messdienst?.rechnungsnummer ?? null, rechnungsdatum: v.messdienst?.rechnungsdatum ?? null };
}

export function pruefeNach(
  bogen: Lesebogen,
  roh: Record<string, unknown>,
  /** Die feste Art des Dokuments (ADR 0321), oder null im Rueckfall. */
  feste: FesteArt | null = null,
  /** Der Text der Seiten, fuer gerechnete Betraege (ADR 0437). Leer: wie bisher. */
  seitentexte: readonly string[] = [],
): Geprueftes {
  const fest = festFuer(feste, bogen);
  const stehtDa = seitentexte.some((t) => t.trim() !== '') ? blattprobe(seitentexte) : null;
  if (bogen === 'messdienstabrechnung') return pruefeMessdienst(roh as unknown as RohMessdienst, fest);
  if (bogen === 'mietvertrag') return pruefeMietvertrag(roh as unknown as RohMietvertrag, fest, stehtDa);
  if (bogen === 'mietanpassung') return pruefeMietanpassung(roh as unknown as RohMietanpassung, fest, stehtDa);
  if (bogen === 'eigene_abrechnung') {
    return pruefeEigeneAbrechnung(roh as unknown as RohEigeneAbrechnung, fest);
  }
  const { gelesen, abweichung } = mitFesterArt(roh as unknown as RohBeleg, fest);
  return mitAbweichung(pruefe(gelesen), abweichung);
}

/** Ob eine Art Kosten traegt. Was keine bekannte Art ist, traegt keine. */
function traegtKosten(art: string | null | undefined): boolean {
  return istDokumentart(art ?? null) && VERZEICHNIS[art as Dokumentart].kategorie === 'traegt_kosten';
}

/**
 * Beim Fragebogen der Rechnung gilt die feste Art fuer `dokumentart`, wenn
 * beide auf derselben Seite stehen. ADR 0321, Punkt 1 und 3.
 *
 * Bis zum 2026-10-07 ueberschrieb das Feld `dokumentart` dieses Fragebogens
 * die Art, und so wurde aus einem Wirtschaftsplan eine Hausgeldabrechnung.
 * Steht die Art fest und fuehrt sie zu diesem Fragebogen, gilt sie fuer die
 * Gegenrechnung und fuer `beleg.dokumentart`; der Wert des Fragebogens bleibt
 * in der Rohantwort, und ein leichter Hinweis sagt, dass beide abweichen.
 *
 * **Die Gegenprobe der Kosten.** Nur, wenn beide Kosten tragen oder beide
 * nicht (Kategorie im Feldverzeichnis). Liegen sie ueber Kreuz -- das
 * Textmodell sagt `rechnung`, der Fragebogen `eigene_abrechnung` --, bleibt
 * der Wert des Fragebogens stehen wie vor ADR 0321: eine Sperrfach-Art
 * bekommt keinen Betrag und keine Kostenzeile. Dazu kommt der Hinweis als
 * schwerer Befund, damit niemand die Rechnung ohne Blick uebernimmt.
 * Entscheidung im Rahmen der ADR nach der Durchsicht vom 2026-10-07.
 *
 * `unlesbar` bleibt, was es ist: es sperrt weiter.
 */
function mitFesterArt(
  gelesen: RohBeleg,
  fest: FesteArt | null,
): { gelesen: RohBeleg; abweichung: Gewicht | null } {
  if (fest === null || gelesen.dokumentart === fest.art || gelesen.dokumentart === 'unlesbar') {
    return { gelesen, abweichung: null };
  }
  if (traegtKosten(gelesen.dokumentart) !== traegtKosten(fest.art)) return { gelesen, abweichung: 'schwer' };
  return { gelesen: { ...gelesen, dokumentart: fest.art }, abweichung: 'leicht' };
}

/**
 * Haengt den Hinweis aus `mitFesterArt` an die geprueffte Rechnung. Ein
 * schwerer haelt die Konfidenz unter der Haelfte, nach derselben Regel wie
 * `konfidenzAus`; ein leichter laesst sie, wie sie ist.
 */
function mitAbweichung(geprueft: GepruefterBeleg, abweichung: Gewicht | null): GepruefterBeleg {
  if (abweichung === null) return geprueft;
  geprueft.befunde.push(befundArtWeichtAb(abweichung));
  if (abweichung === 'schwer') geprueft.konfidenz = Math.min(geprueft.konfidenz, 0.49);
  return geprueft;
}

/**
 * Durchgang 2: das Blatt mit einem Fragebogen lesen und gegenrechnen.
 *
 * `bogen` ist **nicht** zwingend der aus `vorlauf.bogen`. Gehoert das Blatt an
 * ein Dokument, das schon laeuft, wird es mit dem Fragebogen des Kopfes
 * gelesen — Seite 7 eines Mietvertrags traegt fuer sich genommen nichts, was
 * sie als Mietvertrag ausweist, und wuerde allein als `sonstiges` enden.
 */
export async function leseMit(
  vorlauf: Vorlauf,
  bogen: Lesebogen,
  modell: Modellaufruf,
): Promise<Verarbeitung> {
  const z = vorlauf.zustand;
  if (z.medientyp === null) return vorlauf.fertig ?? ohneZweiten(z, 'abgelehnt');

  const ausModell = await modell(z.daten, z.medientyp, bogen);
  // Fest nur fuer den Fragebogen, zu dem die feste Art fuehrt. Liest das Blatt
  // mit dem Fragebogen eines anderen Dokuments, gilt der Rueckfall.
  const fest = festFuer(z.feste, bogen);

  if (ausModell === null) {
    // Ein gescheiterter Aufruf loescht nicht, was schon dasteht. Bei einem
    // ZUGFeRD mit reduziertem Profil sind die Kopfdaten bereits exakt bekannt,
    // und die Einordnung von eben bleibt ebenfalls stehen.
    return ohneZweiten(z, 'modellfehler');
  }

  // ADR 0363: bei einer Rechnung gilt nur, was im Text des Blattes steht
  // (`engAmBlatt`). Nicht bei einer E-Rechnung: dort steht der Kopf exakt im
  // XML, und ein Wert von dort muss nicht im erkannten Text stehen.
  const amBlatt = bogen === 'rechnung' && !z.erechnung
    ? engAmBlatt(ausModell.gelesen as RohBeleg, seitentexteAus(ausModell.rohantwort))
    : null;

  // ADR 0437: ob ein gelesener Betrag im Text steht, fuer Vertrag und
  // Schreiben. Ohne Text wird nichts als gerechnet erkannt.
  const texteDesModells = seitentexteAus(ausModell.rohantwort);
  const blattDesModells = texteDesModells.some((t) => t.trim() !== '') ? blattprobe(texteDesModells) : null;

  const gemeinsam = {
    sortierung: z.sortierung,
    erechnung: z.erechnung,
    einordnung: z.einordnung,
    weiche: z.weiche,
    herkunft: (z.erechnung ? 'xml-und-modell' : 'modell') as Herkunft,
    rohantwort: ausModell.rohantwort,
    einordnungRoh: z.einordnungRoh,
    // Verankert wird, was das **Modell** gelesen hat, und nicht das
    // verschmolzene Ergebnis: beim ZUGFeRD gewinnt im Kopf das XML, und ein
    // Wert aus dem XML stand nie auf einer Seite, die Woerter traegt. Ihm eine
    // Wortsicherheit zuzuordnen hiesse, ueber die falsche Quelle zu reden.
    // Was `engAmBlatt` verworfen hat, gilt nicht als gelesen und bekommt
    // keine Fundstelle (ADR 0363).
    verankerung: verankereGelesenes(
      bogen,
      (amBlatt ?? ausModell.gelesen) as Record<string, unknown>,
      seitenAus(ausModell.rohantwort),
    ),
  };

  if (bogen === 'messdienstabrechnung') {
    return {
      ...gemeinsam,
      gelesen: null,
      geprueft: null,
      messdienst: pruefeMessdienst(ausModell.gelesen as RohMessdienst, fest),
      mietvertrag: null,
      mietanpassung: null,
      eigeneAbrechnung: null,
    };
  }

  if (bogen === 'mietvertrag') {
    return {
      ...gemeinsam,
      gelesen: null,
      geprueft: null,
      messdienst: null,
      mietvertrag: pruefeMietvertrag(ausModell.gelesen as RohMietvertrag, fest, blattDesModells),
      mietanpassung: null,
      eigeneAbrechnung: null,
    };
  }

  if (bogen === 'mietanpassung') {
    return {
      ...gemeinsam,
      gelesen: null,
      geprueft: null,
      messdienst: null,
      mietvertrag: null,
      mietanpassung: pruefeMietanpassung(ausModell.gelesen as RohMietanpassung, fest, blattDesModells),
      eigeneAbrechnung: null,
    };
  }

  if (bogen === 'eigene_abrechnung') {
    return {
      ...gemeinsam,
      gelesen: null,
      geprueft: null,
      messdienst: null,
      mietvertrag: null,
      mietanpassung: null,
      eigeneAbrechnung: pruefeEigeneAbrechnung(ausModell.gelesen as RohEigeneAbrechnung, fest),
    };
  }

  const ausDemBild = amBlatt ?? (ausModell.gelesen as RohBeleg);
  // Die feste Art zuerst (ADR 0321): an ihr haengt auch, ob ein Kassenzeichen
  // stehen bleibt.
  const { gelesen: mitArt, abweichung } = mitFesterArt(
    z.erechnung ? verschmelze(z.erechnung.beleg, ausDemBild) : ausDemBild, fest,
  );
  // Ein Kassenzeichen ausserhalb eines Bescheids ist eine Rechnungsnummer im
  // falschen Feld (ADR 0314). Eingeordnet, bevor `gelesen` abgelegt wird: aus
  // ihm schreibt das Lesen die Rechnungsnummer in die Zeile des Belegs, und
  // gegen die vergleicht der Doppelverdacht.
  const gelesen = ordneKassenzeichenEin(mitArt);
  const geprueft = mitAbweichung(pruefe(gelesen), abweichung);

  return {
    ...gemeinsam,
    gelesen,
    geprueft,
    messdienst: null,
    mietvertrag: null,
    mietanpassung: null,
    eigeneAbrechnung: null,
  };
}

/**
 * Eine Belegdatei bis zum geprueften Vorschlag.
 *
 * Zwei Durchgaenge, seit ADR 0073. Der erste fragt nur, was fuer ein Blatt
 * vorliegt; danach sagt die Weiche, welcher Fragebogen es liest. Ein Blatt,
 * aus dem nichts zu holen ist, kostet nur den ersten.
 *
 * Seit ADR 0088 ist das die Hintereinanderschaltung von `ordneEin` und
 * `leseMit`. Wer beide Schritte einzeln braucht — weil zwischen ihnen zu
 * entscheiden ist, ob das Blatt an ein laufendes Dokument gehoert —, ruft sie
 * einzeln. Am Ergebnis dieser Funktion aendert das nichts.
 */
export async function verarbeiteBeleg(
  daten: Uint8Array,
  dateiname: string,
  modell: Modellaufruf,
  vorauswahl: Vorauswahl | null = null,
  artaufruf: Artaufruf | null = null,
): Promise<Verarbeitung> {
  const vorlauf = await ordneEin(daten, dateiname, modell, vorauswahl, artaufruf);
  if (vorlauf.bogen === null) return vorlauf.fertig as Verarbeitung;
  return leseMit(vorlauf, vorlauf.bogen, modell);
}

/**
 * Der Fragebogen, gleichzeitig mit der Einordnung begonnen. ADR 0444.
 *
 * In einer Station laesst die Stufe den Fragebogen meist schon vermuten
 * (`vermuteterBogen`). Statt nach der Einordnung zu beginnen, beginnt er hier
 * sofort, und `modell` reicht ihn an `leseMit` weiter, wenn die Einordnung
 * denselben Fragebogen nennt. Nennt sie einen anderen oder keinen, liest
 * `leseMit` wie bisher neu, und der vorgezogene Aufruf ist verworfen. An der
 * Einordnung und an der Weiche aendert das nichts; langsamer als ohne
 * Vorgriff wird es nie, teurer um einen Aufruf, wo die Vermutung danebenliegt.
 *
 * Null, wenn nichts zu vermuten ist: ohne Stufe, in `stammdaten`, und bei
 * einer Datei, die ohnehin nicht den Weg ueber die Einordnung nimmt (eine
 * E-Rechnung, eine abgelehnte Datei).
 *
 * `vorab` ist ein eigener Modellaufruf, damit sein Fehler nur zaehlt, wenn er
 * genommen wird: `uebernimm` bekommt dann das Ergebnis, auch null.
 */
export type Vorgriff = {
  bogen: Lesebogen;
  /** Fuer `leseMit`: nimmt den vorgezogenen Aufruf einmal, wenn Datei und Fragebogen passen, sonst `sonst`. */
  modell: (sonst: Modellaufruf) => Modellaufruf;
  /** Ob `leseMit` den vorgezogenen Aufruf genommen hat. */
  genommen: () => boolean;
  /** Wartet einen nicht genommenen Aufruf ab, damit er bezahlt und gezaehlt ist, bevor gezaehlt wird. */
  abgeschlossen: () => Promise<void>;
};

export function greifeVor(
  daten: Uint8Array,
  dateiname: string,
  vorauswahl: Vorauswahl | null,
  vorab: Modellaufruf,
  uebernimm: (ergebnis: Awaited<ReturnType<Modellaufruf>>) => void = () => {},
): Vorgriff | null {
  const bogen = vermuteterBogen(vorauswahl);
  if (bogen === null) return null;
  const sortierung = sortiere(daten, dateiname);
  if (sortierung.weg !== 'modell') return null;
  const medientyp = sortierung.medientyp;

  const laeuft = vorab(daten, medientyp, bogen);
  let genommen = false;
  return {
    bogen,
    modell: (sonst) => async (d, m, b) => {
      if (genommen || d !== daten || m !== medientyp || b !== bogen) return sonst(d, m, b);
      genommen = true;
      const ergebnis = await laeuft;
      uebernimm(ergebnis);
      return ergebnis;
    },
    genommen: () => genommen,
    abgeschlossen: async () => {
      if (!genommen) await laeuft.catch(() => null);
    },
  };
}
