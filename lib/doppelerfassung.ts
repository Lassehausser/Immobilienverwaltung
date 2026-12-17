// Wann zwei Belege dieselbe Rechnung sein könnten.
//
// **Warum es das gibt.** Wird dieselbe Rechnung zweimal erfasst — als zwei
// Belege, oder weil ein mehrseitiges Blatt falsch getrennt wurde —, fließt sie
// zweimal in die Abrechnung, und nichts schlägt an. Der Vermieter legt eine zu
// hohe Abrechnung, der Mieter widerspricht, und in der Aufstellung steht
// zweimal dieselbe Position; beide sehen richtig aus. Issue #137.
//
// **Ein Verdacht, keine Feststellung.** Diese Datei sagt nie, dass etwas doppelt
// ist. Sie sagt, dass zwei Belege sich so ähnlich sehen, dass der Vermieter
// hinsehen sollte. Der Unterschied ist die ganze Entscheidung: eine Sperre
// hielte den Sonderfall auf, den es wirklich gibt — dieselbe Rechnungsnummer
// bei zwei Lieferanten, ein verlesener Beleg, eine Rechnung, die zweimal
// gestellt wurde. → ADR 0130
//
// Rein: keine Datenbank, keine Uhr, kein Modell. Der deutsche Satz steht nicht
// hier, sondern dort, wo er angezeigt wird.

/** Was von einem Beleg zum Vergleichen reicht. */
export type Belegkennzeichen = {
  id: string;
  lieferant: string | null;
  rechnungsnummer: string | null;
  /** JJJJ-MM-TT oder null. */
  rechnungsdatum: string | null;
  bruttobetragCent: number;
  /**
   * Die geltende Art des Dokuments: die bestaetigte, sonst die gelesene
   * (`beleg.geltende_art`, ADR 0234). An einem `gebuehrenbescheid` zaehlt
   * keine Nummer (ADR 0314). Fehlt die Angabe, gilt das Dokument als keiner.
   */
  dokumentart?: string | null;
  /** Wann der Beleg hochgeladen wurde, ISO-Zeitpunkt. Fehlt die Angabe, traegt der Verdacht keine Zeit. */
  erstelltAm?: string;
};

/** Woran der Verdacht hängt. */
export type Verdachtsgrund =
  /** Dieselbe Rechnungsnummer beim selben Haus. Das stärkere Zeichen. */
  | 'rechnungsnummer'
  /**
   * Keine brauchbare Nummer, aber Lieferant, Betrag und Rechnungsdatum
   * stimmen überein. Das schwächere — und das einzige, das greift, wenn die
   * Nummer nicht auf dem Blatt stand oder nicht gelesen wurde.
   */
  | 'lieferant_betrag_datum';

export type Doppelverdacht = {
  /** Der **andere** Beleg, der schon da ist. */
  belegId: string;
  grund: Verdachtsgrund;
  lieferant: string | null;
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  bruttobetragCent: number;
  /**
   * Wann der andere Beleg hochgeladen wurde, ISO-Zeitpunkt (Issue #1109).
   * Damit kennt die Duplikat-Seite die Reihenfolge, ohne die Liste der
   * Dokumente danebenzulegen. Null, wo der Bestand die Zeit nicht mitgibt.
   * `doppelverdacht` setzt es immer; freiwillig nur fuer Nachbauten.
   */
  hochgeladenAm?: string | null;
};

/**
 * Wie kurz eine Rechnungsnummer sein darf, damit sie als Zeichen taugt.
 *
 * Eine „7" oder „12" kommt in einem Bestand mehrfach vor, ohne dass etwas
 * doppelt wäre — Kleinbetragsrechnungen und Quittungen tragen oft
 * durchlaufende Nummern je Lieferant. Vier Zeichen sind die Grenze, unterhalb
 * derer die Nummer allein nichts aussagt; solche Belege fallen auf die zweite
 * Regel zurück, die Lieferant, Betrag und Datum verlangt.
 *
 * Die Zahl ist gesetzt und nicht gemessen. Es gibt keinen Bestand, an dem sie
 * zu messen wäre. → ADR 0130, offener Punkt
 */
export const NUMMER_MINDESTLAENGE = 4;

/**
 * Eine Rechnungsnummer auf ihren Kern.
 *
 * Großbuchstaben, und alles weg, was kein Buchstabe und keine Ziffer ist:
 * „RE-2024/0815", „RE 2024 0815" und „re2024-0815" sind dieselbe Nummer,
 * verschieden abgeschrieben. Genau diese Streuung erzeugt die Texterkennung,
 * und ohne das Zusammenziehen fände die Regel die Doppelung nicht, um die es
 * geht.
 *
 * `null`, wenn nach dem Zusammenziehen zu wenig übrig bleibt. Das ist der
 * Unterschied zwischen „keine Nummer" und „eine Nummer, die nichts sagt" —
 * beide taugen nicht als Zeichen, und beide sollen hier gleich aussehen.
 */
export function kernDerNummer(roh: string | null | undefined): string | null {
  if (typeof roh !== 'string') return null;
  const kern = roh.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return kern.length >= NUMMER_MINDESTLAENGE ? kern : null;
}

/**
 * Die Nummer, die fuer das Doppel zaehlt: der Kern der Rechnungsnummer, aber
 * nie an einem Gebuehrenbescheid.
 *
 * Was auf einem Bescheid an Nummern steht -- Kassenzeichen, Buchungszeichen,
 * Aktenzeichen --, bezeichnet das Objekt oder den Vorgang und bleibt von Jahr
 * zu Jahr gleich. Bis zum 2026-10-07 stand das Kassenzeichen in der
 * Rechnungsnummer, und jeder Jahresbescheid meldete den des Vorjahres
 * (Issue #795). Ein Bescheid faellt deshalb immer auf die zweite Regel
 * zurueck: Lieferant, Betrag und Datum. Das eigene Feld `kassenzeichen` kommt
 * hier gar nicht erst an. → ADR 0314
 */
function nummerFuerDasDoppel(b: Belegkennzeichen): string | null {
  if (b.dokumentart === 'gebuehrenbescheid') return null;
  return kernDerNummer(b.rechnungsnummer);
}

/**
 * Ein Lieferantenname auf seinen Kern.
 *
 * Weniger scharf als bei der Nummer: hier bleiben Buchstaben und Ziffern, und
 * Groß- und Kleinschreibung sowie Abstände fallen weg. Rechtsformen werden
 * **nicht** abgeschnitten — „Meier GmbH" und „Meier KG" können zwei Firmen
 * sein, und diese Datei rät nicht.
 */
export function kernDesNamens(roh: string | null | undefined): string | null {
  if (typeof roh !== 'string') return null;
  const kern = roh.toUpperCase().replace(/[^A-Z0-9ÄÖÜß]/g, '');
  return kern.length > 0 ? kern : null;
}

/**
 * Welche vorhandenen Belege wie derselbe aussehen.
 *
 * `bestand` sind die übrigen Belege **desselben Hauses**. Die Einschränkung ist
 * wesentlich und steht nicht hier, sondern bei dem, der die Liste holt: eine
 * Handwerkerrechnung über zwei Häuser wird zu Recht zweimal erfasst, einmal je
 * Haus, und darf keinen Verdacht auslösen.
 *
 * Der Beleg selbst darf in `bestand` stehen; er wird über seine Kennung
 * ausgelassen.
 *
 * Die Reihenfolge ist die von `bestand`. Mehrere Treffer sind möglich und
 * werden alle genannt — wer dreimal dieselbe Rechnung erfasst hat, soll nicht
 * zweimal nacheinander denselben Hinweis wegklicken.
 */
export function doppelverdacht(
  neu: Belegkennzeichen,
  bestand: readonly Belegkennzeichen[],
): Doppelverdacht[] {
  const meineNummer = nummerFuerDasDoppel(neu);
  const meinName = kernDesNamens(neu.lieferant);
  const treffer: Doppelverdacht[] = [];

  for (const alt of bestand) {
    if (alt.id === neu.id) continue;

    const seineNummer = nummerFuerDasDoppel(alt);

    // 1. Dieselbe Nummer. Das stärkere Zeichen, und es genügt allein: wer
    //    zweimal dieselbe Rechnungsnummer beim selben Haus hat, hat fast immer
    //    dieselbe Rechnung. Betrag und Datum werden hier bewusst **nicht**
    //    zusätzlich verlangt — bei einer falsch getrennten mehrseitigen
    //    Rechnung sind sie verschieden, und genau dieser Fall ist der
    //    gefährlichste.
    if (meineNummer !== null && seineNummer !== null && meineNummer === seineNummer) {
      treffer.push(alsVerdacht(alt, 'rechnungsnummer'));
      continue;
    }

    // 2. Ohne brauchbare Nummer auf mindestens einer Seite: Lieferant, Betrag
    //    und Datum müssen **alle drei** stimmen, und alle drei müssen dastehen.
    //    Zwei Belege ohne Lieferant und ohne Datum wären sonst allein durch
    //    denselben Betrag verdächtig, und gleiche Beträge sind häufig.
    //
    //    Haben beide eine brauchbare Nummer und sind sie verschieden, ist es
    //    nicht dieselbe Rechnung — dann schweigt auch diese Regel.
    if (meineNummer !== null && seineNummer !== null) continue;

    const seinName = kernDesNamens(alt.lieferant);
    const gleicherName = meinName !== null && seinName !== null && meinName === seinName;
    const gleichesDatum = neu.rechnungsdatum !== null
      && alt.rechnungsdatum !== null
      && neu.rechnungsdatum === alt.rechnungsdatum;
    const gleicherBetrag = neu.bruttobetragCent === alt.bruttobetragCent;

    if (gleicherName && gleichesDatum && gleicherBetrag) {
      treffer.push(alsVerdacht(alt, 'lieferant_betrag_datum'));
    }
  }

  return treffer;
}

// --- Beim Laden, einmal je Dokument, ADR 0314 ---------------------------------
//
// `doppelverdacht()` vergleicht einen Beleg mit einem Bestand und gibt je
// frueherem Treffer einen Verdacht zurueck. Das ist die Form der Antwort auf
// das Bestaetigen. Beim Laden der Liste soll der Vermieter den Verdacht
// sehen, sobald er das Dokument oeffnet (Lasse am 2026-10-06, Frage 8), und
// **einmal**: bei zwei frueheren Belegen standen bis dahin zwei fast gleiche
// Kaesten untereinander (Notiz 27).

/** Ein Dokument des Bestands, mit dem, was die Reihenfolge und die Datei sagen. */
export type Bestandsbeleg = Belegkennzeichen & {
  /** Das Objekt des Dokuments. Ohne Objekt gibt es kein Haus und keinen Verdacht. */
  objektId: string | null;
  /** Wann das Dokument hochgeladen wurde, ISO-Zeitpunkt. */
  erstelltAm: string;
  /**
   * Die Fingerabdruecke aller Dateien des Dokuments, Kopf und Folgeseiten.
   * Ein frueheres Dokument mit einer gleichen Datei nennt schon
   * `dieselbe_datei` (`fruehereDateien` unten); es steht nicht noch einmal
   * im Doppelverdacht.
   */
  abdruecke?: readonly string[];
  /**
   * Ob der Vermieter das Dokument bestaetigt hat (`vom_nutzer_geprueft`). Ein
   * bestaetigtes traegt keinen Verdacht, loest aber einen aus (ADR 0365).
   * Fehlt die Angabe, gilt es als nicht bestaetigt.
   */
  bestaetigt?: boolean;
};

/** Ein Verdacht je Dokument, mit allen anderen, die wie dasselbe aussehen. */
export type GebuendelterDoppelverdacht = {
  /**
   * Die anderen Dokumente desselben Objekts, in der Reihenfolge des
   * Hochladens. Nie leer: ohne Treffer gibt es keinen Verdacht. Der Name ist
   * aelter als ADR 0365: seither stehen hier auch spaeter hochgeladene.
   */
  fruehere: Doppelverdacht[];
};

/** Ob `a` vor `b` hochgeladen wurde; bei gleichem Zeitpunkt entscheidet die Kennung. */
function vorher(a: Bestandsbeleg, b: Bestandsbeleg): boolean {
  const ta = Date.parse(a.erstelltAm);
  const tb = Date.parse(b.erstelltAm);
  return ta !== tb ? ta < tb : a.id < b.id;
}

/**
 * Der Doppelverdacht je Dokument, wie die Liste ihn mitliefert.
 *
 * Dieselbe Regel wie beim Bestaetigen (`doppelverdacht`), mit drei
 * Festlegungen aus ADR 0365 (bis zum 2026-10-14 ADR 0314):
 *
 * - **Jedes unbestaetigte Dokument traegt ihn**, gleich ob es frueher oder
 *   spaeter hochgeladen wurde: verglichen wird es mit allen anderen. Ein
 *   bestaetigtes traegt keinen, ist aber fuer die anderen ein Treffer. Bis
 *   zum 2026-10-14 trug ihn nur das spaetere (Issue #1037: das aeltere war
 *   das ungepruefte, das weg sollte).
 * - **Einmal je Dokument**, mit der Liste der anderen.
 * - **Dieselbe Datei steht nicht noch einmal da.** Teilt ein anderes
 *   Dokument einen Fingerabdruck mit diesem, nennt es `dieselbe_datei`.
 *
 * Nur Dokumente desselben Objekts (ADR 0130, "Viertens"); was ohne Objekt
 * ist, bekommt keinen Verdacht und loest keinen aus. Welche Dokumente in
 * `belege` stehen -- nur Koepfe, nur mit Betrag --, entscheidet, wer den
 * Bestand holt, wie bei `doppelverdacht`.
 */
export function doppelverdachtJeDokument(
  belege: readonly Bestandsbeleg[],
): Map<string, GebuendelterDoppelverdacht> {
  const jeObjekt = new Map<string, Bestandsbeleg[]>();
  for (const b of belege) {
    if (b.objektId === null) continue;
    const liste = jeObjekt.get(b.objektId) ?? [];
    liste.push(b);
    jeObjekt.set(b.objektId, liste);
  }

  const raus = new Map<string, GebuendelterDoppelverdacht>();
  for (const liste of jeObjekt.values()) {
    const geordnet = [...liste].sort((a, b) => (vorher(a, b) ? -1 : vorher(b, a) ? 1 : 0));
    for (const neu of geordnet) {
      if (neu.bestaetigt === true) continue;
      const meine = new Set(neu.abdruecke ?? []);
      const andere = geordnet
        .filter((alt) => alt !== neu && !(alt.abdruecke ?? []).some((a) => meine.has(a)));
      const treffer = doppelverdacht(neu, andere);
      if (treffer.length > 0) raus.set(neu.id, { fruehere: treffer });
    }
  }
  return raus;
}

function alsVerdacht(alt: Belegkennzeichen, grund: Verdachtsgrund): Doppelverdacht {
  return {
    belegId: alt.id,
    grund,
    lieferant: alt.lieferant,
    rechnungsnummer: alt.rechnungsnummer,
    rechnungsdatum: alt.rechnungsdatum,
    bruttobetragCent: alt.bruttobetragCent,
    hochgeladenAm: alt.erstelltAm ?? null,
  };
}

// ---------------------------------------------------------------------------
// Die zweite Stelle: die fertige Abrechnung, kurz vor der Freigabe.
//
// `doppelverdacht()` oben schaut beim **Bestaetigen eines Belegs** und beim
// Laden der Liste (`doppelverdachtJeDokument`), ob derselbe
// schon einmal erfasst wurde. Das faengt den haeufigen Fall und nicht jeden:
// zwei Belege, die sich nicht aehnlich sehen — verschiedene Lieferantennamen,
// keine Nummer, ein anderes Datum — kommen durch, und ihre Kosten stehen
// danach zweimal in derselben Abrechnung.
//
// Hier ist die letzte Gelegenheit, es zu sehen, bevor das Blatt an den Mieter
// geht. Auch das ist **ein Verdacht und keine Feststellung**: zwei gleiche
// Betraege derselben Kostenart im selben Zeitraum kommen vor, ohne dass etwas
// doppelt waere — zwei baugleiche Heizungen, zwei Aufzuege, eine
// Abschlagszahlung, die zweimal in derselben Hoehe anfaellt. → Issue #137
// ---------------------------------------------------------------------------

/** Was von einer Kostenposition zum Vergleichen reicht. */
export type Kostenpositionskennzeichen = {
  id: string;
  belegId: string;
  kostenartId: string;
  betragCent: number;
  /** Leistungszeitraum als JJJJ-MM-TT, oder null, wenn er nicht gefuehrt wird. */
  vonDatum: string | null;
  bisDatum: string | null;
};

/** Zwei oder mehr Positionen, die dieselbe Rechnung sein koennten. */
export type Doppelbefund = {
  kostenartId: string;
  betragCent: number;
  /** Die Kennungen der beteiligten Positionen, in der Reihenfolge der Eingabe. */
  positionen: string[];
  /** Die Belege dahinter. Immer mindestens zwei verschiedene. */
  belege: string[];
};

/**
 * Ueberlappen zwei Leistungszeitraeume?
 *
 * Ein fehlendes Datum schliesst nichts aus, also gilt es als ueberlappend.
 * Die Gegenannahme waere schlechter: sie liesse genau die Positionen durch,
 * bei denen am wenigsten bekannt ist.
 */
function ueberlappt(a: Kostenpositionskennzeichen, b: Kostenpositionskennzeichen): boolean {
  if (a.bisDatum !== null && b.vonDatum !== null && a.bisDatum < b.vonDatum) return false;
  if (b.bisDatum !== null && a.vonDatum !== null && b.bisDatum < a.vonDatum) return false;
  return true;
}

/**
 * Kostenpositionen einer Abrechnung, die dieselbe Rechnung sein koennten.
 *
 * Zusammen muessen kommen: dieselbe Kostenart, derselbe Betrag auf den Cent,
 * ueberlappende Leistungszeitraeume — und **verschiedene Belege**. Das letzte
 * ist die wichtigste der vier Bedingungen: zwei gleiche Zeilen auf demselben
 * Beleg sind der Normalfall (zwei Zaehler, zwei Aufgaenge, zwei Wohnungen).
 * Erst zwei Belege machen aus der Wiederholung einen Verdacht.
 *
 * Die Reihenfolge ist die der Eingabe, und jede Gruppe erscheint einmal — wer
 * dieselbe Rechnung dreimal erfasst hat, bekommt einen Befund mit drei
 * Positionen und nicht drei Befunde.
 */
export function doppelteKostenpositionen(
  positionen: readonly Kostenpositionskennzeichen[],
): Doppelbefund[] {
  const gruppen = new Map<string, Kostenpositionskennzeichen[]>();
  for (const p of positionen) {
    // Die Kostenart ist eine Kennung ohne Leerzeichen, der Betrag eine Zahl.
    const schluessel = `${p.kostenartId} ${p.betragCent}`;
    const vorhanden = gruppen.get(schluessel);
    if (vorhanden) vorhanden.push(p);
    else gruppen.set(schluessel, [p]);
  }

  const befunde: Doppelbefund[] = [];
  for (const gruppe of gruppen.values()) {
    if (gruppe.length < 2) continue;

    // Nur die Positionen behalten, die mit mindestens einer anderen aus einem
    // ANDEREN Beleg ueberlappen. Ohne das zaehlte eine Gruppe aus drei Zeilen
    // desselben Belegs plus einer vierten mit fremdem Zeitraum als Befund.
    const beteiligt = gruppe.filter((p) => gruppe.some(
      (q) => q.id !== p.id && q.belegId !== p.belegId && ueberlappt(p, q),
    ));
    if (beteiligt.length < 2) continue;

    befunde.push({
      kostenartId: beteiligt[0].kostenartId,
      betragCent: beteiligt[0].betragCent,
      positionen: beteiligt.map((p) => p.id),
      belege: [...new Set(beteiligt.map((p) => p.belegId))],
    });
  }
  return befunde;
}

// --- Dieselbe Datei zweimal, Issue #436 ---------------------------------------
//
// Eine dritte Probe neben den beiden oben, und die einfachste: nicht zwei
// Belege, die sich aehneln, sondern zwei Dateien mit **denselben Bytes**. Ihr
// Fingerabdruck (sha256, `beleg.datei_sha256`, Migration 0065) ist gleich
// genau dann, wenn die Datei dieselbe ist. Auch hier ein Hinweis und keine
// Sperre (ADR 0130). Zwei Faelle, entschieden von Lasse am 2026-09-30:
//
//   hochgeladen  Dieselbe Datei liegt **im selben Objekt** noch einmal, oder
//                eines der beiden Dokumente hat noch kein Objekt (Einrichtung,
//                Eingang). Seit ADR 0365 (Issue #1037) traegt jedes Exemplar
//                den Hinweis, das der Vermieter nicht bestaetigt hat, gleich
//                ob es frueher oder spaeter kam; bis zum 2026-10-14 nur das
//                spaetere. Ohne Klick zaehlt nur das zuerst hochgeladene
//                (`frei`). Zwischen zwei verschiedenen Objekten nie: "Viertens" aus
//                ADR 0130 gilt weiter -- eine Rechnung, die mit Absicht je
//                Haus einmal hochgeladen wurde, ist kein Doppel.
//   uebernommen  Dieselbe Datei liegt in einem **anderen** Objekt und ist dort
//                schon bestaetigt oder uebernommen. Das Dokument, das noch zu
//                pruefen ist, traegt die Warnung, gleich welches zuerst da
//                war: gilt die Rechnung fuer beide Haeuser, darf der
//                Vermieter sie trotzdem uebernehmen.

/** Was von einer Zeile `beleg` fuer die Probe reicht. */
export type Dateikennzeichen = {
  id: string;
  /** Der Kopf des Dokuments, wenn diese Zeile eine Folgeseite ist (ADR 0088). */
  teilVon: string | null;
  /** sha256 hexadezimal; null bei Belegen von vor Migration 0065 und ohne Datei. */
  sha256: string | null;
  /** Wann die Datei abgelegt wurde, ISO-Zeitpunkt. */
  erstelltAm: string;
  /** Das Objekt der Zeile. Zaehlt nur am Kopf: das Dokument liegt, wo sein Kopf liegt. */
  objektId: string | null;
  /**
   * Ob die Zeile bestaetigt oder uebernommen ist (`vom_nutzer_geprueft`, oder
   * ohne Pruefbildschirm uebernommen, ADR 0206). Zaehlt nur am Kopf: dort
   * sitzt der Haken (Kopfblatt-Regel).
   */
  uebernommen: boolean;
  /**
   * Ob der Vermieter die Zeile selbst bestaetigt hat (`vom_nutzer_geprueft`).
   * Ein bestaetigtes Dokument traegt den Hinweis `hochgeladen` nicht mehr
   * (ADR 0365). Zaehlt nur am Kopf. Fehlt die Angabe, gilt `uebernommen`.
   */
  bestaetigt?: boolean;
};

/** Welcher der beiden Faelle, und welche andere Zeile ihn ausloest. */
export type Dateibefund = {
  grund: 'hochgeladen' | 'uebernommen';
  /** Die Zeile mit derselben Datei im anderen Dokument. Wer den Hinweis baut, nennt ihren Kopf. */
  zeile: Dateikennzeichen;
  /** Ob dieses Dokument vor jedem anderen Exemplar hochgeladen wurde. */
  erstes: boolean;
  /**
   * Alle anderen Exemplare zu diesem Grund, je Dokument die frueheste Zeile,
   * nach der Reihenfolge des Hochladens (ADR 0365, Punkt 2; Issue #1109).
   * Das erste ist `zeile`.
   */
  andere: Dateikennzeichen[];
  /**
   * Ob dieses Dokument trotz des Hinweises ohne Klick zaehlen darf
   * (ADR 0365, Punkt 4): es ist das erste Exemplar, und kein anderes ist
   * bestaetigt oder uebernommen, auch in keinem anderen Objekt. Sonst zaehlte
   * dieselbe Rechnung zweimal.
   */
  frei: boolean;
};

/** Ob `a` vor `b` hochgeladen wurde; bei gleichem Zeitpunkt entscheidet die Kennung. */
function frueher(a: Dateikennzeichen, b: Dateikennzeichen): boolean {
  const ta = Date.parse(a.erstelltAm);
  const tb = Date.parse(b.erstelltAm);
  return ta !== tb ? ta < tb : a.id < b.id;
}

/**
 * Welche Dokumente eine Datei tragen, die schon in einem anderen Dokument
 * liegt, und aus welchem der beiden Gruende.
 *
 * Zurueck kommt je betroffenem Dokument -- seinem Kopf, `teilVon ?? id` --
 * ein Befund. Objekt und Haken eines Dokuments liest die Regel an seinem
 * Kopf; steht der Kopf nicht in `zeilen`, an der Zeile selbst.
 *
 * - Zwei Seiten **desselben** Dokuments mit denselben Bytes sind keine
 *   Kopie im Bestand: das meldet das Zusammenfuegen (lib/beleg/gruppierung.ts,
 *   Grund 'duplikat').
 * - Traegt ein Dokument beides, geht `hochgeladen` vor: die Kopie im selben
 *   Objekt ist die, die der Vermieter entfernen will.
 * - Je Grund zaehlt die frueheste andere Zeile, auch wenn sie spaeter als
 *   dieses Dokument kam. `andere` nennt dazu alle anderen Dokumente dieses
 *   Grundes, je Dokument einmal.
 * - `hochgeladen` traegt nur ein Dokument, das der Vermieter nicht bestaetigt
 *   hat (ADR 0365).
 * - Faellt das andere Dokument weg oder aendert es Objekt oder Haken, aendert
 *   sich der Befund mit: die Probe laeuft bei jeder Abfrage.
 */
export function fruehereDateien(zeilen: readonly Dateikennzeichen[]): Map<string, Dateibefund> {
  const jeKennung = new Map(zeilen.map((z) => [z.id, z]));
  const kopf = (z: Dateikennzeichen) => z.teilVon ?? z.id;
  const amKopf = (z: Dateikennzeichen) => jeKennung.get(kopf(z)) ?? z;
  const objekt = (z: Dateikennzeichen) => amKopf(z).objektId;
  const uebernommen = (z: Dateikennzeichen) => amKopf(z).uebernommen;
  const bestaetigt = (z: Dateikennzeichen) => {
    const k = amKopf(z);
    return k.bestaetigt ?? k.uebernommen;
  };

  const jeAbdruck = new Map<string, Dateikennzeichen[]>();
  for (const z of zeilen) {
    if (z.sha256 === null) continue;
    const liste = jeAbdruck.get(z.sha256) ?? [];
    liste.push(z);
    jeAbdruck.set(z.sha256, liste);
  }

  // Je Dokument die anderen Exemplare, je anderem Dokument dessen frueheste Zeile.
  const hochgeladen = new Map<string, Map<string, Dateikennzeichen>>();
  const schonUebernommen = new Map<string, Map<string, Dateikennzeichen>>();
  // Dokumente, vor denen ein anderes Exemplar kam, und solche, neben denen
  // ein anderes Exemplar schon zaehlt: beide duerfen nicht ohne Klick zaehlen.
  const nichtErstes = new Set<string>();
  const nebenGezaehltem = new Set<string>();
  const merke = (ziel: Map<string, Map<string, Dateikennzeichen>>, dokument: string, o: Dateikennzeichen) => {
    const andere = ziel.get(dokument) ?? new Map<string, Dateikennzeichen>();
    const bisher = andere.get(kopf(o));
    if (!bisher || frueher(o, bisher)) andere.set(kopf(o), o);
    ziel.set(dokument, andere);
  };

  for (const gleiche of jeAbdruck.values()) {
    if (gleiche.length < 2) continue;
    for (const z of gleiche) {
      for (const o of gleiche) {
        if (kopf(o) === kopf(z)) continue;
        const hier = objekt(z);
        const dort = objekt(o);
        if (uebernommen(o)) nebenGezaehltem.add(kopf(z));
        if (hier === null || dort === null || hier === dort) {
          if (frueher(o, z)) nichtErstes.add(kopf(z));
          if (!bestaetigt(z)) merke(hochgeladen, kopf(z), o);
        } else if (uebernommen(o) && !uebernommen(z)) {
          merke(schonUebernommen, kopf(z), o);
        }
      }
    }
  }

  const raus = new Map<string, Dateibefund>();
  const befund = (
    grund: Dateibefund['grund'],
    dokument: string,
    andere: ReadonlyMap<string, Dateikennzeichen>,
  ): Dateibefund => {
    const erstes = !nichtErstes.has(dokument);
    const geordnet = [...andere.values()].sort((a, b) => (frueher(a, b) ? -1 : frueher(b, a) ? 1 : 0));
    return {
      grund,
      zeile: geordnet[0],
      erstes,
      andere: geordnet,
      frei: grund === 'hochgeladen' && erstes && !nebenGezaehltem.has(dokument),
    };
  };
  for (const [dokument, andere] of schonUebernommen) raus.set(dokument, befund('uebernommen', dokument, andere));
  for (const [dokument, andere] of hochgeladen) raus.set(dokument, befund('hochgeladen', dokument, andere));
  return raus;
}
