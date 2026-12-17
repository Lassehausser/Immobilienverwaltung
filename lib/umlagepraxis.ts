// Was vorbelegt wird, und wo der Vermieter hinsehen muss.
//
// Warum es das gibt. ADR 0097 belegt den Verteilerschluessel aus der
// bestaetigten Praxis des Hauses vor und verlangt einen Haken nur bei
// Auffaelligkeit. Damit ist die Liste der Auffaelligkeiten die eigentliche
// Entscheidung: sie bestimmt, wie oft der Vermieter hinsieht.
//
// **Die Liste ist abzaehlbar, und was nicht darin steht, loest keinen Haken
// aus.** Das ist der Punkt. Ein Haken, der in der Haelfte der Faelle faellig
// ist, wird nach dem zweiten Jahr mechanisch geklickt — dasselbe Argument, mit
// dem ADR 0059 die allgemeine Freigabepflicht abgeschafft hat. Ein Haken, der
// selten faellig ist, wird gelesen.
//
// Aus demselben Grund loest die **Abweichung vom Katalogwert keinen Haken aus**,
// und das ist gemessen: der Katalog stellt `muellbeseitigung` auf Wohnflaeche,
// obwohl die Umlage nach Personen mindestens ebenso verbreitet ist, und
// `wasserversorgung` auf Verbrauch, was in jedem Haus ohne Wohnungszaehler
// unmoeglich ist. Bei einer vollkommen korrekten Praxis waere in etwa der
// Haelfte der Kostenarten ein Haken faellig. Der Katalogwert bleibt, was
// ADR 0021 aus ihm gemacht hat und ADR 0097 beibehaelt: ein sichtbarer Hinweis.
//
// Rein. Kein Netz, keine Uhr, kein Modell — und kein deutscher Satz, nach dem
// Muster von `hindernisse()` in lib/rechnen.ts. Die Texte stehen in
// app/texte/, und dort macht ein `Record<Auffaelligkeit['art'], …>` eine neue
// Art ohne Text zu einem Uebersetzerfehler.
//
// Nicht in lib/abrechnung/: Regel 2 verbietet dort jeden Import, und diese
// Datei braucht den Katalog.

import { KATALOG, type Umlageschluessel } from './katalog.ts';
import { kostenartCodes, type Praxiszeile } from './beleg/praxis.ts';

/**
 * Woher eine vorbelegte Entscheidung stammt. Dieselben vier Werte wie die
 * Bedingung an `umlagepraxis.herkunft` in Migration 0039; ein Test haelt beide
 * gegeneinander.
 */
export type Herkunft = 'eigene_abrechnung' | 'vorjahr' | 'katalog' | 'vermieter';

/**
 * Die Kostenarten, die einen geteilten Schluessel abbilden koennen.
 *
 * Ihr Verbrauchsanteil wohnt an `objekt` (`verbrauchsanteil_heizung` und
 * `_warmwasser`, mit einer Bedingung auf 0,50 bis 0,70 nach § 7 HeizkostenV).
 * Fuer jede andere Kostenart hat das Enum `umlageschluessel` keinen Platz fuer
 * einen geteilten Schluessel — siehe ADR 0101, offen.
 *
 * Die Datenbank fuehrt dafuer `kostenart.ist_heizkosten` und `ist_warmwasser`;
 * `lib/katalog.ts` fuehrt die beiden Kennzeichen nicht, deshalb stehen die
 * Codes hier. Ein Test haelt sie gegen den Katalog, damit ein umbenannter Code
 * nicht stillschweigend durchfaellt.
 */
export const MIT_VERBRAUCHSANTEIL = [
  'heizung',
  'warmwasser',
  'heizung_warmwasser_verbunden',
] as const;

/** Was fuer eine Kostenart bisher galt. Die juengste Zeile bis zum Stichjahr. */
export type GeltendePraxis = {
  kostenartCode: string;
  schluessel: Umlageschluessel;
  giltAbJahr: number;
  /**
   * Nur bei `direktzuordnung`: die Wohnung, die die Kostenart allein traegt
   * (`umlagepraxis.einheit_id`, Migration 0088, ADR 0280). Fehlt oder null:
   * keine gespeichert.
   */
  einheitId?: string | null;
};

/**
 * Dieselbe Zeile, wie der Vermieter sie zu sehen bekommt.
 *
 * Drei Angaben mehr, und sie sind der Grund, aus dem es diesen Typ gibt:
 * **Herkunft, Bestaetigungsdatum und der Weg zum Beleg.** ADR 0097 macht die
 * Vorbelegung ausdruecklich davon abhaengig — "ohne diese Anzeige gilt die
 * Entscheidung nicht". Eine Vorbelegung ohne sichtbare Quelle ist von einer
 * Modelllesung nicht zu unterscheiden, und die hat ADR 0021 aus den Feldern
 * verbannt.
 *
 * Die Angaben stehen seit Migration 0039 in der Tabelle und wurden bis zum
 * 2026-09-20 nirgends gelesen. → Issue #115, ADR 0146
 */
export type GeltendeZeile = GeltendePraxis & {
  grundanteilHundertstel: number | null;
  herkunft: Herkunft;
  /** Das Blatt, aus dem die Entscheidung stammt. Null: keines vermerkt. */
  quelleBelegId: string | null;
  /** Wann der Vermieter bestaetigt hat, als Zeitstempel aus der Datenbank. */
  bestaetigtAm: string;
  /** Womit er es begruendet hat. Nie leer — `praxismaengel` weist Leeres ab. */
  begruendung: string;
};

/**
 * Warum eine Zeile hinsehen verlangt.
 *
 * Acht Arten, und die Liste ist vollstaendig: was hier nicht steht, wird
 * vorbelegt und braucht keinen Haken.
 */
export type Auffaelligkeit =
  /**
   * Auf dieser Kostenart liegt eine scharfe Beanstandung (ADR 0100).
   *
   * `kostenartCode` nennt sie, weil eine Zeile seit ADR 0215 mehrere tragen
   * kann; dasselbe gilt fuer die beiden Arten unten, die ihn auch tragen.
   */
  | { art: 'beanstandet'; regel: string; kostenartCode: string }
  /**
   * Der Schluessel weicht von dem ab, der bisher galt. Der rechtlich
   * erhebliche Fall — und ausdruecklich eine **Frage** und keine Beanstandung:
   * die Fachaussage dazu ist enger als der Fall (sie betrifft die Aenderung
   * wegen Leerstands) und ihr Pruefstatus lautet ungeprueft. Eine Frage
   * behauptet nichts und ist deshalb auch heute zulaessig.
   */
  | { art: 'schluessel_gewechselt'; bisher: Umlageschluessel; bisherAbJahr: number; kostenartCode: string }
  /** Die Blaetter sind sich nicht einig, aber es gibt eine Mehrheit. */
  | { art: 'blaetter_uneins'; abweichendeBlaetter: string[]; von: number }
  /** Kein Mehrheitswert: 3:3 oder 2:2:2. Keine Vorbelegung. */
  | { art: 'ohne_mehrheit'; werte: string[] }
  /** Kostenart oder Schluessel liessen sich nicht zuordnen. Keine Vorbelegung. */
  | { art: 'keine_zuordnung'; kostenart: boolean; schluessel: boolean }
  /** Die Kostenart trat bisher nicht auf. Einmal hinsehen, danach nie wieder. */
  | { art: 'neue_kostenart'; kostenartCode: string }
  /** Ein geteilter Schluessel ohne Platz im Modell, ADR 0101. */
  | { art: 'geteilter_schluessel_ohne_darstellung'; grundanteilHundertstel: number }
  /**
   * Der Schluessel waere `externe_abrechnung`, aber das Blatt nennt nicht fuer
   * jede Wohnung einen Betrag.
   *
   * Jener Schluessel heisst "der Messdienst hat bereits verteilt, hier wird
   * nichts nachgerechnet" (ADR 0020). Fehlen die Betraege, ist nichts zu
   * uebernehmen — und `bestaetigen.ts` weist den Beleg dann ab. Vorbelegt wird
   * deshalb nichts: sonst schuefe die Vorbelegung den Hinderungsgrund selbst.
   *
   * Der Ausweg steht dem Vermieter offen und ist keiner, den die Software
   * waehlen darf: er nimmt fuer diese Position einen anderen Schluessel, und
   * dann verteilt die Software selbst.
   */
  | { art: 'externe_abrechnung_ohne_betraege'; aufBlaettern: number; vonBlaettern: number };

/** Eine Zeile, so wie sie dem Vermieter vorgelegt wird. */
export type Vorlage = {
  kostenartText: string;
  /** Der Code, wenn es genau einer ist. Sonst null, siehe `kostenartCodes`. */
  kostenartCode: string | null;
  /**
   * Die Kostenarten der Zeile, sortiert. Eine Sammelzeile wie "Frisch- und
   * Abwasser" traegt zwei, und der Schluessel gilt fuer beide: beim Bestaetigen
   * wird je Kostenart eine Zeile geschickt (ADR 0215).
   */
  kostenartCodes: string[];
  /**
   * Der vorbelegte Schluessel. Null heisst: nichts vorbelegt, der Vermieter
   * waehlt. Vorbelegt wird nur, wenn Kostenart **und** Schluessel zugeordnet
   * sind und die Blaetter eine Mehrheit haben.
   */
  schluessel: Umlageschluessel | null;
  grundanteilHundertstel: number | null;
  /**
   * Nur bei einer vorbelegten `direktzuordnung`: die Wohnung des Blattes
   * (ADR 0280, Punkt 6). Ohne eindeutige Wohnung wird eine Direktzuordnung
   * nicht vorbelegt.
   */
  einheitId: string | null;
  herkunft: Herkunft | null;
  /**
   * Was der Katalog vorschlaegt. Wird angezeigt und **nie** vorbelegt
   * (ADR 0021, fortgefuehrt in ADR 0097).
   */
  katalogHinweis: Umlageschluessel | null;
  /**
   * Die Blaetter, aus denen diese Zeile stammt.
   *
   * **Die Bedingung und nicht die Zierde.** ADR 0097 erlaubt eine Vorbelegung
   * nur, wenn Herkunft, Datum und ein Weg zum Beleg danebenstehen — sonst ist
   * ein gefuelltes Feld von einer Modelllesung nicht zu unterscheiden, und
   * genau die hat ADR 0021 aus den Feldern verbannt.
   *
   * Leer heisst: keine Blattkennung bekannt. Bei einer vorbelegten Zeile darf
   * das nicht vorkommen. → Issue #115, ADR 0146
   */
  quelleBelegIds: string[];
  auffaelligkeiten: Auffaelligkeit[];
  /**
   * Ob ein Haken faellig ist. Nur wo etwas vorbelegt ist: wo nichts steht, muss
   * der Vermieter ohnehin waehlen, und ein Haken daneben waere eine zweite
   * Handlung fuer dieselbe Entscheidung.
   */
  hakenFaellig: boolean;
};

export type Praxiseingabe = {
  /** Das Jahr, fuer das abgerechnet wird. */
  jahr: number;
  /** Die zusammengefassten Zeilen aus `fasseBlaetterZusammen`. */
  zeilen: Praxiszeile[];
  /** Was bisher galt, je Kostenart die juengste Zeile bis `jahr`. */
  bisher: GeltendePraxis[];
  /** Kostenarten, auf denen eine **scharfe** Beanstandung liegt (ADR 0100). */
  beanstandet: { kostenartCode: string; regel: string }[];
};

/**
 * Was der Katalog fuer die Kostenarten einer Zeile vorschlaegt. Bei mehreren
 * nur, wenn er fuer alle dasselbe vorschlaegt; sonst waere der Hinweis fuer
 * eine von ihnen falsch.
 */
function katalogschluessel(codes: string[]): Umlageschluessel | null {
  const vorschlaege = new Set(codes.map((code) =>
    KATALOG.find((k) => k.code === code)?.standardSchluessel ?? null));
  if (vorschlaege.size !== 1) return null;
  return [...vorschlaege][0];
}

/**
 * Macht aus den zusammengefassten Zeilen die Vorlage fuer den Vermieter.
 *
 * Die Reihenfolge bleibt die der Zeilen, also die des Papiers.
 */
export function vorlagen(eingabe: Praxiseingabe): Vorlage[] {
  const bisherJeCode = new Map(eingabe.bisher.map((b) => [b.kostenartCode, b]));
  const beanstandetJeCode = new Map(
    eingabe.beanstandet.map((b) => [b.kostenartCode, b.regel]),
  );

  // Dieselbe Kostenart in zwei Zeilen mit verschiedenem Schluessel (ADR 0215,
  // Punkt 4): "Frisch- und Abwasser" nach Personen und "Abwasser" nach
  // Flaeche. Jede Vorbelegung verwuerfe eine der beiden Lesarten still; beide
  // Zeilen bleiben deshalb leer. Den Hinweis dazu gibt die Probe
  // `kostenart_doppelt` in lib/beleg/praxis.ts. Eine Zeile ohne Schluessel
  // zaehlt nicht mit: sie wird ohnehin nicht vorbelegt.
  const verteilungenJeCode = new Map<string, Set<string>>();
  for (const zeile of eingabe.zeilen) {
    if (zeile.schluessel === null) continue;
    for (const code of kostenartCodes(zeile)) {
      const verteilungen = verteilungenJeCode.get(code) ?? new Set<string>();
      verteilungen.add(`${zeile.schluessel}|${zeile.grundanteilHundertstel ?? ''}`);
      verteilungenJeCode.set(code, verteilungen);
    }
  }
  const strittig = new Set([...verteilungenJeCode]
    .filter(([, verteilungen]) => verteilungen.size > 1)
    .map(([code]) => code));

  return eingabe.zeilen.map((zeile) => {
    const auffaelligkeiten: Auffaelligkeit[] = [];
    const codes = kostenartCodes(zeile);

    // (e) Keine Zuordnung. Sperrt die Vorbelegung: ohne Kostenart gibt es keine
    // Zeile in `umlagepraxis`, und ohne Schluessel nichts zu belegen. Der Text
    // und der Betrag bleiben trotzdem stehen — verworfen wird nie etwas.
    const ohneKostenart = codes.length === 0;
    const ohneSchluessel = zeile.schluessel === null;
    if (ohneKostenart || ohneSchluessel) {
      auffaelligkeiten.push({
        art: 'keine_zuordnung',
        kostenart: ohneKostenart,
        schluessel: ohneSchluessel,
      });
    }

    // (d) und (c) Die Einigkeit der Blaetter.
    if (zeile.einigkeit.art === 'ohne_mehrheit') {
      auffaelligkeiten.push({ art: 'ohne_mehrheit', werte: zeile.einigkeit.werte });
    } else if (zeile.einigkeit.art === 'mehrheit') {
      auffaelligkeiten.push({
        art: 'blaetter_uneins',
        abweichendeBlaetter: zeile.einigkeit.abweichendeBlaetter,
        von: zeile.vonBlaettern,
      });
    }

    // (f) Neu, und (b) gewechselt. Die beiden schliessen einander aus: was es
    // bisher nicht gab, kann nicht gewechselt haben. Je Kostenart der Zeile,
    // als stuende sie allein (ADR 0215, Punkt 5).
    for (const code of codes) {
      const bisher = bisherJeCode.get(code);
      if (bisher === undefined) {
        auffaelligkeiten.push({ art: 'neue_kostenart', kostenartCode: code });
      } else if (zeile.schluessel !== null && zeile.schluessel !== bisher.schluessel) {
        auffaelligkeiten.push({
          art: 'schluessel_gewechselt',
          bisher: bisher.schluessel,
          bisherAbJahr: bisher.giltAbJahr,
          kostenartCode: code,
        });
      }
    }

    // (g) Ein geteilter Schluessel, der nicht abzubilden ist. Bei Heizung und
    // Warmwasser gibt es ein Zuhause am Objekt; sonst nicht. Bei mehreren
    // Kostenarten nur, wenn jede eines hat.
    if (
      zeile.grundanteilHundertstel !== null
      && (codes.length === 0
        || !codes.every((c) => (MIT_VERBRAUCHSANTEIL as readonly string[]).includes(c)))
    ) {
      auffaelligkeiten.push({
        art: 'geteilter_schluessel_ohne_darstellung',
        grundanteilHundertstel: zeile.grundanteilHundertstel,
      });
    }

    // (a) Eine scharfe Beanstandung. Eine Regel mit ungeprueftem Pruefstatus
    // erreicht diese Liste gar nicht erst — das entscheidet `beanstande()` in
    // lib/umlagepruefung.ts, nicht diese Datei.
    for (const code of codes) {
      const regel = beanstandetJeCode.get(code);
      if (regel !== undefined) auffaelligkeiten.push({ art: 'beanstandet', regel, kostenartCode: code });
    }

    // Ein Schluessel, der auf eine fremde Verteilung verweist, ohne dass die
    // Verteilung mitgeliefert wurde. Siehe den Typ oben.
    const externOhneBetraege = zeile.schluessel === 'externe_abrechnung'
      && !zeile.betraegeVollstaendig;
    if (externOhneBetraege) {
      auffaelligkeiten.push({
        art: 'externe_abrechnung_ohne_betraege',
        aufBlaettern: zeile.aufBlaettern,
        vonBlaettern: zeile.vonBlaettern,
      });
    }

    // Eine Direktzuordnung ohne eine Wohnung verteilt nichts (ADR 0280,
    // Punkt 6): dann waehlt der Vermieter.
    const direktOhneWohnung = zeile.schluessel === 'direktzuordnung' && (zeile.einheitId ?? null) === null;
    const vorbelegbar = !ohneKostenart && !ohneSchluessel
      && zeile.einigkeit.art !== 'ohne_mehrheit'
      && !externOhneBetraege
      && !direktOhneWohnung
      && !codes.some((c) => strittig.has(c));

    return {
      kostenartText: zeile.kostenartText,
      kostenartCode: codes.length === 1 ? codes[0] : null,
      kostenartCodes: codes,
      schluessel: vorbelegbar ? zeile.schluessel : null,
      grundanteilHundertstel: vorbelegbar ? zeile.grundanteilHundertstel : null,
      einheitId: vorbelegbar && zeile.schluessel === 'direktzuordnung' ? zeile.einheitId ?? null : null,
      herkunft: vorbelegbar ? 'eigene_abrechnung' : null,
      katalogHinweis: katalogschluessel(codes),
      quelleBelegIds: zeile.quelleBelegIds,
      auffaelligkeiten,
      hakenFaellig: vorbelegbar && auffaelligkeiten.length > 0,
    };
  });
}

/**
 * Die geltende Praxis fuer ein Jahr: je Kostenart die juengste Zeile, deren
 * `giltAbJahr` nicht darueber liegt.
 *
 * Rein und ohne Datenbank, damit die Auswahlregel dort gepruefft wird, wo sie
 * steht. Der Aufrufer laedt alle Zeilen eines Hauses und laesst sie hier
 * filtern — eine Abfrage mit "das groesste Jahr je Kostenart" waere in SQL
 * moeglich und an zwei Orten zu pflegen.
 *
 * **Gattungsoffen**, damit die Auswahlregel genau einmal dasteht: die
 * Abrechnung braucht von einer Zeile nur Code, Schluessel und Jahr, die
 * Anzeige zusaetzlich Herkunft, Datum und Beleg (ADR 0097). Eine zweite
 * Fassung dieser Funktion fuer den reicheren Typ waere die, die veraltet.
 */
export function geltendeFuer<T extends GeltendePraxis>(jahr: number, alle: T[]): T[] {
  const juengste = new Map<string, T>();
  for (const zeile of alle) {
    if (zeile.giltAbJahr > jahr) continue;
    const bisher = juengste.get(zeile.kostenartCode);
    if (bisher === undefined || zeile.giltAbJahr > bisher.giltAbJahr) {
      juengste.set(zeile.kostenartCode, zeile);
    }
  }
  return [...juengste.values()];
}
