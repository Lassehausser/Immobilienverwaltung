// Was an einer alten Abrechnung zu beanstanden ist — und warum erst eines davon.
//
// Nach ADR 0100. Hier steht die zweite Art von Befund: eine **Rechtsaussage**.
// Die erste, die Arithmetik, steht in lib/beleg/praxis.ts und in
// lib/beleg/pruefung.ts; sie laeuft immer und behauptet nichts.
//
// **Der Pruefstatus ist der Schalter, und es gibt keinen zweiten.** Eine Regel,
// deren Grundlage nicht `belegt` ist, wird gerechnet und ihr Ergebnis verworfen.
// Am 2026-09-14 hiess das: `beanstande()` lieferte leer, weil im Repository
// keine einzige Rechtsgrundlage geprueft war. Das war der beabsichtigte
// Zustand und kein Ausfall.
//
// **Seit dem 2026-09-21 ist eine von fuenf scharf**: eine nicht umlagefaehige
// Position, die trotzdem verteilt wurde. §§ 1 und 2 BetrKV sind bei
// gesetze-im-internet.de im Wortlaut gelesen, die beiden BGH-Entscheidungen zu
// Rauchwarnmeldern im Volltext aus der Datenbank des Bundesamts fuer Justiz.
// Siehe docs/fachwissen/umlage.md und Issue #87, Zeile 2.
//
// **Warum ein Schalter fuer sieben Positionen genuegt.** Die Regel feuert
// allein bei `umlagefaehigkeit === 'nein'`, und das sind sieben Eintraege im
// Katalog. Alles Schwierige -- Heizungswartung, Hauswart, Abrechnungsdienst,
// unbestimmte Wartung -- steht auf `klaerung_erforderlich` und laeuft an ihr
// vorbei. Der Katalog hat die Last also vorher getrennt; das ist nicht
// selbstverstaendlich und der eigentliche Grund.
//
// **Und warum das eine Luecke laesst.** `fachwissen` zeigt auf **eine** Zeile,
// deren Pruefstatus fuer alle sieben steht. Eine achte Position auf `nein`
// erbte die Schaerfe sofort, ohne dass ihre Grundlage je angesehen worden
// waere. Dagegen steht ein Abzaehltest in tests/umlagepruefung.test.ts -- und
// nur der, nicht der Mechanismus hier.
//
// Am 2026-10-07 hat er angeschlagen, wie gedacht: Auslagenpauschale und
// Direktkosten Eigentuemer kamen auf `nein`, mit ungepruefter Grundlage
// (ADR 0319). Sie erben die Schaerfe nicht, `NEIN_UNGEPRUEFT` unten nimmt sie
// je Kostenart heraus.
//
// Warum die Regeln trotzdem schon dastehen: sie zu schreiben kostet am
// wenigsten, solange der Fall frisch ist und die Belege danebenliegen. Und ein
// Schalter mit sichtbarer Wirkung macht das Warten sichtbar, statt es zu
// vergessen. Die Liste unten ist zugleich die Arbeitsliste fuer die rechtliche
// Pruefung; sie steht als Aenderungswunsch im Repository.
//
// **Die Wiederholung des Pruefstatus im Code ist Absicht, und sie beruehrt
// ADR 0034.** Jene haelt fest, dass der Status an zwei Stellen gefuehrt und im
// Code nicht wiederholt wird — sie strich einen Kommentar, der 26 Tage lang
// unbefolgt blieb, ohne dass es jemand bemerkte. Der Unterschied traegt: ein
// Kommentar hat keine Wirkung und verrottet deshalb unbemerkt, ein Schalter hat
// eine und kann es nicht. Damit die Wiederholung keine zweite Wahrheit wird,
// haelt ein Test sie gegen docs/fachwissen/.
//
// Kein deutscher Satz, nach dem Muster von `hindernisse()` in lib/rechnen.ts.

import { KATALOG, type Umlageschluessel } from './katalog.ts';
import { kostenartCodes, type Praxiszeile } from './beleg/praxis.ts';
import type { GeltendePraxis } from './umlagepraxis.ts';
import { fristEnde } from './abrechnung/zeit.ts';
import type { Umlagewarnung } from './vertrag.ts';

/**
 * Die drei Werte aus docs/fachwissen/README.md, hier als Schalter.
 *
 * Sie sagen, **woher** eine Aussage kommt: `belegt` heisst, der Gesetzestext
 * oder die Entscheidung wurde im Wortlaut gelesen; `sekundaer` heisst, es gibt
 * nur eine Fachquelle und niemand hat die Primaerquelle aufgeschlagen;
 * `ungeprueft` heisst, es gibt nicht einmal die.
 *
 * **Scharf ist allein `belegt`** — siehe `beanstande()`. ADR 0105
 */
export type Pruefstatus = 'ungeprueft' | 'sekundaer' | 'belegt';

/**
 * Was zu beanstanden ist. Jede Art ist eine Aussage ueber Recht.
 *
 * Was **keine** Rechtsaussage ist, steht nicht hier: dass Zahlen nicht
 * zusammenpassen, ist eine Probe (praxis.ts), und dass der Vermieter hinsehen
 * soll, ist eine Auffaelligkeit (umlagepraxis.ts).
 */
export type Beanstandung =
  /**
   * Eine Kostenart wurde umgelegt, die der Katalog als nicht umlagefaehig
   * fuehrt. Die Grundlage steht je Position am Katalogeintrag.
   */
  | { art: 'nicht_umlagefaehig_verteilt'; kostenart: string; kostenartCode: string; rechtsgrundlage: string | null }
  /**
   * Der Verteilerschluessel hat gegenueber dem Vorjahr gewechselt.
   *
   * **Die Frage danach stellt bereits `vorlagen()` in umlagepraxis.ts**, und
   * sie ist heute wirksam — eine Frage behauptet nichts. Diese Regel ist die
   * staerkere Aussage: dass der Wechsel **unzulaessig** war. Sie braucht die
   * geprueffte Grundlage, und die Fachaussage ist zudem enger als der Fall: sie
   * betrifft die Aenderung wegen Leerstands.
   */
  | { art: 'schluessel_gewechselt'; kostenart: string; kostenartCode: string; bisher: Umlageschluessel; jetzt: Umlageschluessel }
  /**
   * Bei Heizung oder Warmwasser liegt der Verbrauchsanteil ausserhalb der
   * Spanne von 50 bis 70 Prozent.
   *
   * Der erste Kandidat fuers Scharfschalten: die Datenbank fuehrt die Spanne
   * seit Migration 0001 als Bedingung, und lib/server/stammdaten.ts nennt sie
   * in einem Satz. Das Produkt handelt dort also bereits nach einer Grundlage,
   * deren Pruefstatus `ungeprueft` lautet.
   */
  | { art: 'verbrauchsanteil_ausser_spanne'; kostenart: string; kostenartCode: string; verbrauchsanteilHundertstel: number }
  /**
   * Eine Kostenart wurde umgelegt, die der Mietvertrag nicht vereinbart.
   *
   * **Doppelt gesperrt.** Neben dem Pruefstatus fehlt die Angabe selbst:
   * `mietverhaeltnis_kostenart` ist totes Schema, und ob sie gefuellt oder
   * geloescht wird, entscheidet ADR 0102. Bis dahin bekommt diese Regel nie
   * ein `false` zu sehen.
   */
  | { art: 'umlage_ohne_vereinbarung'; kostenart: string; kostenartCode: string }
  /**
   * Die Abrechnung wurde nach Ablauf der Frist erteilt.
   *
   * Zwoelf Monate nach Ende des Abrechnungszeitraums, wie die erzeugte Spalte
   * `abrechnung.frist_ende` sie rechnet.
   */
  | { art: 'frist_abgelaufen'; zeitraumBis: string; erstelltAm: string; fristEnde: string };

/**
 * Wo die Fachaussage zu dieser Regel steht.
 *
 * `null` heisst: es gibt sie noch nicht. Das ist erlaubt und abzaehlbar — ein
 * Test nennt genau die Regeln, bei denen es so ist.
 */
export type Fundstelle = {
  datei: string;
  /** Eine Wendung, die die Zeile in jener Datei eindeutig macht. */
  zeile: string;
};

export type Regel = {
  grundlage: string;
  /** Der Schalter. Solange nicht `belegt`, beanstandet die Regel nicht. */
  status: Pruefstatus;
  fachwissen: Fundstelle | null;
};

/**
 * Jede Beanstandungsart mit ihrer Grundlage und ihrem Pruefstatus.
 *
 * `Record<Beanstandung['art'], Regel>` ist der Waechter: eine neue Art ohne
 * Eintrag ist ein Uebersetzerfehler und nicht ein Versehen, das auffaellt, wenn
 * es schadet. Dasselbe Muster wie bei den Hindernistexten in app/texte/.
 *
 * **Scharfschalten heisst: ein Wort in einer Zeile.** Das ist ein Diff, den
 * jemand ohne Codekenntnis beurteilen kann — und das war der Zweck.
 */
export const REGELN: Record<Beanstandung['art'], Regel> = {
  nicht_umlagefaehig_verteilt: {
    grundlage: '§ 1 Abs. 1 und Abs. 2 BetrKV, § 2 BetrKV',
    status: 'belegt',
    fachwissen: { datei: 'docs/fachwissen/umlage.md', zeile: 'Verwaltervergütung' },
  },
  schluessel_gewechselt: {
    grundlage: 'BGH VIII ZR 159/05',
    status: 'ungeprueft',
    fachwissen: {
      datei: 'docs/fachwissen/umlage.md',
      zeile: 'Darf der Umlageschlüssel wegen Leerstands geändert werden',
    },
  },
  verbrauchsanteil_ausser_spanne: {
    grundlage: '§ 7 Abs. 1 HeizkostenV',
    status: 'ungeprueft',
    fachwissen: {
      datei: 'docs/fachwissen/heizkosten.md',
      zeile: 'Der Verbrauchsanteil der Heizkosten liegt zwischen 50 und 70 Prozent',
    },
  },
  umlage_ohne_vereinbarung: {
    grundlage: '§ 556 Abs. 1 BGB',
    status: 'ungeprueft',
    fachwissen: {
      datei: 'docs/fachwissen/umlage.md',
      zeile: 'Umgelegt werden darf nur, was der Mietvertrag vereinbart',
    },
  },
  frist_abgelaufen: {
    grundlage: '§ 556 Abs. 3 BGB',
    // fristen.md ist ebenfalls geplant und nicht vorhanden.
    status: 'ungeprueft',
    fachwissen: null,
  },
};

/** Die Spanne des Verbrauchsanteils nach § 7 Abs. 1 HeizkostenV, in Hundertsteln. */
const VERBRAUCHSANTEIL_MINDESTENS = 5_000;
const VERBRAUCHSANTEIL_HOECHSTENS = 7_000;

/** Die Kostenarten, fuer die die Spanne gilt. Gegen den Katalog gehalten. */
const MIT_SPANNE = ['heizung', 'warmwasser', 'heizung_warmwasser_verbunden'];

export type Pruefeingabe = {
  /** Die zusammengefassten Zeilen des Blattes. */
  zeilen: Praxiszeile[];
  /** Was bisher galt, je Kostenart die juengste Zeile bis zum Stichjahr. */
  bisher: GeltendePraxis[];
  /** Das Ende des Abrechnungszeitraums, JJJJ-MM-TT. */
  zeitraumBis: string | null;
  /** Das Datum des Schreibens, JJJJ-MM-TT. */
  erstelltAm: string | null;
  /**
   * Ob die Umlage je Kostenart im Vertrag vereinbart ist.
   *
   * Null heisst **unbekannt** und nicht "nicht vereinbart". Heute ist es immer
   * null: die Angabe laege in `mietverhaeltnis_kostenart`, und die ist totes
   * Schema (ADR 0102).
   */
  vereinbartJeKostenart: Record<string, boolean> | null;
};

/**
 * Alle Beanstandungen, **ungeachtet** ihres Pruefstatus.
 *
 * Nicht fuer den Betrieb, sondern fuer die Tests: so laesst sich jede Regel
 * einzeln pruefen, waehrend `beanstande()` schweigt. Ohne diesen Zugang waere
 * eine stumme Regel eine ungeprueffte Regel, und die verrottet.
 */
export function alleRegeln(eingabe: Pruefeingabe): Beanstandung[] {
  const gefunden: Beanstandung[] = [];
  const bisherJeCode = new Map(eingabe.bisher.map((b) => [b.kostenartCode, b]));

  // Je Kostenart der Zeile, als stuende sie allein (ADR 0215, Punkt 5). Eine
  // Sammelzeile aus einer umlagefaehigen und einer nicht umlagefaehigen
  // Kostenart beanstandet nur die zweite. `kostenart` bleibt der Text vom
  // Blatt, `kostenartCode` sagt, welche der Kostenarten gemeint ist.
  for (const zeile of eingabe.zeilen) {
    for (const code of kostenartCodes(zeile)) {
      const katalog = KATALOG.find((k) => k.code === code);

      // Umgelegt heisst: mit einem Schluessel verteilt, der etwas verteilt.
      const wirdUmgelegt = zeile.schluessel !== null && zeile.schluessel !== 'nicht_umlagefaehig';

      if (wirdUmgelegt && katalog?.umlagefaehigkeit === 'nein') {
        gefunden.push({
          art: 'nicht_umlagefaehig_verteilt',
          kostenart: zeile.kostenartText,
          kostenartCode: code,
          rechtsgrundlage: katalog.rechtsgrundlage,
        });
      }

      const bisher = bisherJeCode.get(code);
      if (bisher !== undefined && zeile.schluessel !== null && zeile.schluessel !== bisher.schluessel) {
        gefunden.push({
          art: 'schluessel_gewechselt',
          kostenart: zeile.kostenartText,
          kostenartCode: code,
          bisher: bisher.schluessel,
          jetzt: zeile.schluessel,
        });
      }

      // Der Grundanteil steht auf dem Blatt, der Verbrauchsanteil ist sein Rest.
      if (MIT_SPANNE.includes(code) && zeile.grundanteilHundertstel !== null) {
        const verbrauch = 10_000 - zeile.grundanteilHundertstel;
        if (verbrauch < VERBRAUCHSANTEIL_MINDESTENS || verbrauch > VERBRAUCHSANTEIL_HOECHSTENS) {
          gefunden.push({
            art: 'verbrauchsanteil_ausser_spanne',
            kostenart: zeile.kostenartText,
            kostenartCode: code,
            verbrauchsanteilHundertstel: verbrauch,
          });
        }
      }

      // Nur ein ausdrueckliches `false` beanstandet. Fehlt die Angabe, ist sie
      // unbekannt, und aus Unbekanntem folgt keine Rechtsaussage.
      if (wirdUmgelegt && eingabe.vereinbartJeKostenart?.[code] === false) {
        gefunden.push({ art: 'umlage_ohne_vereinbarung', kostenart: zeile.kostenartText, kostenartCode: code });
      }
    }
  }

  if (eingabe.zeitraumBis !== null && eingabe.erstelltAm !== null) {
    const frist = fristEnde(eingabe.zeitraumBis);
    if (eingabe.erstelltAm > frist) {
      gefunden.push({
        art: 'frist_abgelaufen',
        zeitraumBis: eingabe.zeitraumBis,
        erstelltAm: eingabe.erstelltAm,
        fristEnde: frist,
      });
    }
  }

  return gefunden;
}

/**
 * Der eine Schalter. Eine Regel ohne belegte Grundlage beanstandet nicht.
 *
 * Das ist die ganze Mechanik, und sie ist mit Absicht eine Zeile: wer sie
 * umgeht, sieht es.
 *
 * **Warum `belegt` und nicht `!== 'ungeprueft'`.** Mit der dreiwertigen Skala
 * aus ADR 0105 kam `sekundaer` hinzu, ein Wert, den die alte Skala nicht
 * hatte. Scharf war dort `am_gesetzestext_gelesen`, und das entspricht
 * `belegt`. Eine Verneinung haette `sekundaer` stillschweigend mit scharf
 * geschaltet und damit die Schwelle verschoben, ohne dass jemand darueber
 * entschieden haette. Eine Aussage, deren Primaerquelle niemand gelesen hat,
 * sagt dem Vermieter nicht, er habe etwas nicht umlegen duerfen.
 */
export function beanstande(eingabe: Pruefeingabe): Beanstandung[] {
  return alleRegeln(eingabe).filter((b) => istScharf(pruefstatusDer(b)));
}

/**
 * Die Kostenarten auf `nein`, deren Grundlage **nicht** belegt ist. ADR 0319,
 * Punkt 7, Issue #789.
 *
 * Der Schalter oben steht fuer die Regel, und bis zum 2026-10-07 waren alle
 * Positionen auf `nein` belegt; eine Zeile genuegte. Auslagenpauschale und
 * Direktkosten Eigentuemer hat Lasse als nicht umlagefaehig festgelegt, ihre
 * Grundlage hat niemand gelesen. Fuer sie gilt deshalb der Grundsatz dieses
 * Kopfes je Kostenart: gerechnet wird die Beanstandung, verworfen wird sie,
 * und die Warnung nennt die Grundlage `ungeprueft`.
 *
 * Steht ihre Zeile in docs/fachwissen/umlage.md eines Tages auf `belegt`,
 * kommt sie hier heraus; tests/umlagepruefung.test.ts haelt beide Orte
 * gegeneinander.
 */
export const NEIN_UNGEPRUEFT: readonly string[] = [
  'auslagenpauschale', 'direktkosten_eigentuemer',
  // Seit Migration 0156 (ADR 0486): recherchiert, nicht gelesen und nicht geprueft.
  'versicherung_nicht_umlegbar', 'nutzerwechselgebuehr',
];

/** Der Pruefstatus einer Beanstandung: der ihrer Regel, ausser bei `NEIN_UNGEPRUEFT`. */
export function pruefstatusDer(b: Beanstandung): Pruefstatus {
  if (b.art === 'nicht_umlagefaehig_verteilt' && NEIN_UNGEPRUEFT.includes(b.kostenartCode)) return 'ungeprueft';
  return REGELN[b.art].status;
}

/**
 * Wo die Schwelle liegt. Steht hier und nicht im Filter, damit ein Test sie
 * gegen jeden der drei Werte halten kann — ohne `REGELN` dafuer zu verbiegen.
 */
export function istScharf(status: Pruefstatus): boolean {
  return status === 'belegt';
}

/** Die Kostenarten mit Beanstandung, in der Form, die `vorlagen()` erwartet. */
export function beanstandetJeKostenart(
  eingabe: Pruefeingabe,
): { kostenartCode: string; regel: string }[] {
  const heraus: { kostenartCode: string; regel: string }[] = [];
  for (const b of beanstande(eingabe)) {
    if (b.art === 'frist_abgelaufen') continue; // betrifft das Blatt, keine Kostenart
    heraus.push({ kostenartCode: b.kostenartCode, regel: b.art });
  }
  return heraus;
}

/** Die Codes mit Spanne, fuer den Test, der sie gegen den Katalog haelt. */
export const KOSTENARTEN_MIT_SPANNE: readonly string[] = MIT_SPANNE;

// --- Die Warnung beim Verteilen trotz „nie umlagefaehig“, ADR 0316 ----------

/**
 * Die Daten der Warnung an einer Kostenzeile, die verteilt wird, obwohl ihre
 * Kostenart nie umlagefaehig ist. ADR 0316, Punkt 2 (#796). Gelesen wird die
 * Kostenart, wie die Datenbank sie fuehrt (`umlagefaehigkeit`,
 * `rechtsgrundlage`); `lib/katalog.ts` spiegelt sie.
 *
 * **Der Pruefstatus ist derselbe wie der Schalter oben.**
 * `REGELN.nicht_umlagefaehig_verteilt` steht fuer alle Kostenarten auf `nein`
 * (siehe Kopf dieser Datei), und tests/umlagepruefung.test.ts haelt ihn gegen
 * docs/fachwissen/umlage.md. Hier wird er nur weitergereicht, nicht ein
 * zweites Mal gefuehrt. Anwaltlich geprueft ist keine Grundlage, `geprueft`
 * ist deshalb immer false.
 *
 * Bei einer Kostenart, die nicht auf `nein` steht, gibt es nichts zu warnen:
 * `nie_umlagefaehig` ist false und die Grundlage null. Dort traegt der
 * Pruefhinweis der Zeile, was der Katalog sagt (ADR 0288).
 *
 * Kein deutscher Satz: den schreibt die Oberflaeche.
 */
export function umlagewarnung(
  art: { code?: string | null; umlagefaehigkeit?: string | null; rechtsgrundlage?: string | null } | null | undefined,
): Umlagewarnung {
  if (art?.umlagefaehigkeit !== 'nein') return { nie_umlagefaehig: false, rechtsgrundlage: null };
  const text = art.rechtsgrundlage?.trim() ?? '';
  // Eine Kostenart mit ungepruefter Grundlage (ADR 0319, Punkt 7) traegt
  // nicht den Status der Regel. Ohne Code bleibt es beim Status der Regel:
  // die beiden Kostenarten kommen nur ueber ihren Code hierher.
  const pruefstatus = art.code != null && NEIN_UNGEPRUEFT.includes(art.code)
    ? 'ungeprueft' : REGELN.nicht_umlagefaehig_verteilt.status;
  return {
    nie_umlagefaehig: true,
    rechtsgrundlage: text === '' ? null : { text, pruefstatus, geprueft: false },
  };
}
