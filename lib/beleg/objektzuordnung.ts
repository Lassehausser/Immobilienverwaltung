// Welches Haus ist gemeint, ADR 0065.
//
// Auf den meisten Rechnungen an einen Vermieter steht die Anschrift des
// Objekts: der Schornsteinfeger nennt sie als Kehrort, der Versorger als
// Verbrauchsstelle, die Grundsteuer als Lage des Grundstuecks. Wer zwei
// Haeuser hat, ordnet jede Rechnung sonst von Hand zu, und das ist genau die
// Arbeit, die die Software abnehmen soll.
//
// **Hier rechnet kein Modell.** Das ist Regel 3 und hier kein Nebensatz: die
// Zuordnung entscheidet, in welche Abrechnung ein Betrag faellt. Verglichen
// werden Zeichenketten, nachvollziehbar und wiederholbar. Ein Modell hat den
// Text gelesen — was auf dem Blatt steht, ist Extraktion. Was daraus folgt,
// ist es nicht.
//
// **Bei Zweifel kein Vorschlag.** Passen zwei Haeuser, wird keines
// vorgeschlagen. Ein falscher Vorschlag ist schlechter als keiner: er sieht
// aus wie eine Antwort, und der Vermieter bestaetigt ihn, statt hinzusehen.
// Dasselbe Argument wie in ADR 0021 gegen vorbelegte Verteilerschluessel.
//
// **Seit ADR 0228** (2026-09-30) vergleicht diese Datei nicht mehr selbst.
// Sie sucht im freien Text die Stellen, an denen eine Anschrift stehen kann,
// und entscheidet ueber `findeHaus` aus lib/anschrift.ts, nach derselben Regel
// wie Vertrag, Mieterhoehung und Warnung: die Strasse bis auf Lesefehler, die
// Hausnummer genau, Postleitzahl und Ort bestaetigen nur und trennen nur
// Haeuser mit gleicher Strasse und Hausnummer. Bis dahin galt hier eine eigene
// Vergleichsform (Umlaute, ß, "strasse" zu "str") ohne Lesefehler, und eine
// verlesene Strasse bekam keinen Vorschlag.

import { hausnummerform, hausnummerstamm, sucheFastPassendesHaus, sucheHaus, type GeleseneAnschrift, type Hauserkennung, type Hauskandidat } from '../anschrift.ts';
import { grundform } from '../lesefehler.ts';
import { HERKUNFT, type Befund } from './pruefung.ts';

/** Ein Haus, so viel davon, wie fuer den Vergleich gebraucht wird. */
export type Zuordnungsobjekt = {
  id: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
};

export type Objektvorschlag = {
  objekt_id: string;
  /**
   * Woran es erkannt wurde. Geht als Satz an den Nutzer: er soll sehen, warum
   * die Software das meint, und nicht nur, dass sie es meint.
   */
  grund: 'strasse_und_hausnummer' | 'strasse_hausnummer_und_plz';
  /**
   * Die Strasse ist nicht buchstabengleich, sondern nur bis auf Lesefehler
   * erkannt (ADR 0213; beim Belegeingang seit ADR 0228). **Nur die Strasse:** die
   * Oberflaeche begruendet das Feld mit "Die Straße ist nur fast gleich".
   * Abweichungen von Postleitzahl und Ort stehen allein in `plz_abweichend`,
   * `ort_abweichend` und im Satz. Optional, weil der Nachbau es nicht immer
   * liefert.
   */
  ungefaehr?: boolean;
  /** Woran es erkannt wurde und was abweicht, als Satz. Vertrag und Belegeingang, ADR 0228. */
  satz?: string;
  /**
   * Der Ort weicht ab (ADR 0228; zuerst der Ort mit Stadtteil, ADR 0223), und
   * Strasse und Hausnummer haben entschieden. `gelesen` ist der Ort aus dem
   * Dokument, `bestand` der am Objekt. `ungefaehr` bleibt davon unberuehrt: der
   * Grund ist der Ort, nicht die Strasse, und der Ort steht hier und im Satz.
   * Sonst null. Beim Belegeingang nur, wenn Postleitzahl und Ort unmittelbar
   * hinter der Anschrift stehen.
   */
  ort_abweichend?: { gelesen: string; bestand: string } | null;
  /** Ebenso die Postleitzahl, wenn sie abweicht. ADR 0228. Sonst null. */
  plz_abweichend?: { gelesen: string; bestand: string } | null;
  /**
   * Nur fast passend erkannt (ADR 0511): dieselbe Strasse mit dem Stamm der
   * Hausnummer, oder eine verlesene Strasse an Postleitzahl und Ort. Der
   * Grundsteuerbescheid an jemand anderen nimmt es nicht (ADR 0478). Sonst
   * fehlend.
   */
  fast_passend?: true;
};

/**
 * Die Woerter eines freien Textes in der Grundform (lib/lesefehler.ts), ein
 * Punkt dahinter bleibt stehen ("Lindenstr.", "Marktpl."). Eine Hausnummer
 * bleibt ein Wort: "14 a" ist "14a", "14 – 16" ist "14-16".
 *
 * - Eine Hausnummer hat hoechstens drei Ziffern, ein Bereich hat sie auf beiden
 *   Seiten ("12-14"). Sonst schluckte "14 - 70000" die Nummer 14 in ein Wort,
 *   und "2021-05" ebenso.
 * - Ein Buchstabe direkt an der Zahl gehoert zu ihr ("14a."), einer mit
 *   Leerzeichen nur, wenn kein Punkt folgt ("14 a", aber nicht "14 u. 16").
 * - Folgen der Zahl weitere Buchstaben oder Ziffern ("14ab"), ist es keine
 *   Hausnummer, sondern ein Wort: "14ab" wird nicht als "14" gelesen.
 * - Eine Unternummer mit Schraegstrich gehoert dazu: "18/1" und "18 / 1" sind
 *   "18/1", nicht "18" (Issue #1593). Bis zum 2026-11-09 zerfiel sie in zwei
 *   Woerter, und ein Haus mit der Nummer „18/1“ wurde nie erkannt, auch nicht
 *   von einer Rechnung, die genau diese Anschrift nannte.
 */
function textwoerter(text: string): string[] {
  const form = grundform(text).replace(/[‐‑‒–—−]/g, '-');
  return form.match(
    /(?<!\d)\d{1,3}(?!\d)(?:[ \t]*[-/][ \t]*\d{1,3}(?!\d))?(?:[a-z](?![a-z0-9])|[ \t][a-z](?![a-z0-9.]))?(?![a-z0-9])|[a-z0-9]+\.?/g,
  ) ?? [];
}

const ohnePunkt = (wort: string) => wort.replace(/\.$/, '');
const istWort = (wort: string) => /^[a-z]/.test(wort);

/**
 * Die Stellen im Text, an denen die Anschrift eines der Haeuser stehen kann,
 * als gelesene Anschriften fuer `findeHaus`.
 *
 * - An jeder Stelle, an der die Hausnummer eines Hauses als ganzes Wort
 *   steht, und davor hoechstens drei Woerter Abstand.
 * - Davor eine Strassenfassung aus einem bis vier Woertern. Welche davon die
 *   Strasse ist, entscheidet der Vergleich: jede wird gegen jedes Haus
 *   gehalten, und je Haus zaehlt die beste.
 * - Stehen **unmittelbar** dahinter eine fuenfstellige Postleitzahl und danach
 *   ein Wort, sind sie Postleitzahl und Ort **dieser** Anschrift, und sie
 *   bestaetigen oder weichen ab wie bei einem gelesenen Feld. Der Ort darf ein
 *   bis drei Woerter haben.
 * - Steht die fuenfstellige Zahl erst nach ein oder zwei anderen Woertern
 *   ("Kundennummer 12345 Rechnung", "Auftrag Nr 44711 Wartung", die Postleitzahl
 *   des naechsten Ortes hinter der naechsten Anschrift), darf sie bestaetigen,
 *   aber keine Anschrift verwerfen: dann gilt zusaetzlich die Lesung ohne
 *   Postleitzahl und Ort.
 *
 * Die Naehe haelt Briefkopf und Betragszeile auseinander: ohne sie faende
 * "Lindenstr." aus dem Briefkopf die "14" aus einer Betragszeile.
 */
function anschriftenImText(woerter: readonly string[], haeuser: readonly Zuordnungsobjekt[]): GeleseneAnschrift[] {
  const nummern = new Set(haeuser.map((h) => hausnummerform(h.hausnummer)).filter((n) => n !== ''));
  const staemme = new Set(haeuser.map((h) => hausnummerstamm(h.hausnummer)).filter((n) => n !== ''));
  const postleitzahlen = new Set(haeuser.map((h) => h.plz.trim()).filter((p) => p !== ''));
  const raus: GeleseneAnschrift[] = [];
  woerter.forEach((wort, i) => {
    const nummer = hausnummerform(wort);
    if (!/^\d/.test(nummer)) return;

    // Postleitzahl und Ort dieser Anschrift, wenn sie dahinter stehen.
    let plzOrt: { plz: string; orte: string[]; unmittelbar: boolean } | null = null;
    for (let j = i + 1; j <= i + 3 && j < woerter.length - 1; j++) {
      if (!/^\d{5}$/.test(woerter[j]) || !istWort(woerter[j + 1])) continue;
      const orte: string[] = [];
      for (let k = 1; k <= 3 && j + k < woerter.length && istWort(woerter[j + k]); k++) {
        orte.push(woerter.slice(j + 1, j + 1 + k).map(ohnePunkt).join(' '));
      }
      plzOrt = { plz: woerter[j], orte, unmittelbar: j === i + 1 };
      break;
    }

    // Eine Stelle ist eine Anschrift, wenn die Hausnummer eines Hauses dasteht,
    // seit ADR 0511 auch eine mit demselben Stamm ("18" fuer "18/1"), oder
    // wenn unmittelbar dahinter die Postleitzahl eines Hauses steht (die
    // Hausnummer verlesen). Ob sie fast passt, entscheidet
    // `sucheFastPassendesHaus`.
    const amHaus = nummern.has(nummer) || staemme.has(hausnummerstamm(nummer))
      || (plzOrt !== null && plzOrt.unmittelbar && postleitzahlen.has(plzOrt.plz));
    if (!amHaus) return;

    for (let abstand = 0; abstand <= 3; abstand++) {
      const ende = i - 1 - abstand;
      for (let laenge = 1; laenge <= 4 && ende - laenge + 1 >= 0; laenge++) {
        const strasse = woerter.slice(ende - laenge + 1, ende + 1).join(' ');
        if (plzOrt) {
          for (const ort of plzOrt.orte) raus.push({ strasse, hausnummer: nummer, plz: plzOrt.plz, ort });
          if (!plzOrt.unmittelbar) raus.push({ strasse, hausnummer: nummer, plz: null, ort: null });
        } else {
          raus.push({ strasse, hausnummer: nummer, plz: null, ort: null });
        }
      }
    }
  });
  return raus;
}

/**
 * Welches Haus auf diesem Beleg steht.
 *
 * Gibt null zurueck, wenn keines passt **oder mehrere**. Der zweite Fall ist
 * der wichtigere: zwei Haeuser derselben Strasse in verschiedenen Orten sind
 * beim Kleinvermieter nicht selten. Postleitzahl und Ort unmittelbar hinter
 * der Anschrift trennen **solche gleichnamigen Haeuser** (ADR 0228); zwischen
 * verschiedenen Strassen trennen sie nie: im Text stehen der Empfaenger, der
 * Absender und die Objektzeile, und die Anschrift mit der Postleitzahl ist nicht
 * deshalb die gemeinte. Stehen sie bei gleichnamigen Haeusern nicht dort, darf
 * eine Postleitzahl irgendwo im Text entscheiden, wenn sie genau eines
 * uebrig laesst, wie bisher.
 *
 * Die Hausnummer wird als **ganzes Wort** verglichen. "14" trifft deshalb
 * nicht auf "14a" zu, und die beiden Haeuser 14 und 14a derselben Strasse
 * bleiben unterscheidbar. Die Strasse darf Lesefehler haben: "Brakonistr. 12"
 * findet "Barkomistraße 12", als ungefaehr und mit einem Satz dazu.
 */
export function schlageObjektVor(
  text: string,
  objekte: Zuordnungsobjekt[],
): Objektvorschlag | null {
  return ordneObjektZu(text, objekte).vorschlag;
}

/**
 * Wie `schlageObjektVor`, und dazu die Objekte, zwischen denen die Regel nicht
 * entscheiden kann (Issue #86, Punkt 2). Die Regel ist dieselbe: passen
 * mehrere, bleibt `vorschlag` null. `mehrere` sagt nur, welche es waren.
 *
 * `erkennung` ist dasselbe in der Form aus ADR 0294 (Issue #729), und sagt
 * zusaetzlich, wenn keines passt, welches am naechsten liegt.
 */
export function ordneObjektZu(
  text: string,
  objekte: Zuordnungsobjekt[],
): { vorschlag: Objektvorschlag | null; mehrere: string[]; erkennung: Hauserkennung } {
  const nichts = (satz: string) => ({
    vorschlag: null, mehrere: [],
    erkennung: {
      antwort: 'nicht_sicher' as const, kandidat: null, kandidaten: [], satz, abweichungen: [], bestaetigt: [],
      berichtigen: false,
      sonst: 'anderes_waehlen' as const,
    },
  });
  if (objekte.length === 0) return nichts('Es ist noch kein Objekt angelegt.');
  const woerter = textwoerter(text ?? '');
  // Keine Stelle, an der die Hausnummer eines Objekts (oder ihr Stamm, oder
  // dahinter seine Postleitzahl) steht: dann steht keine Anschrift auf dem
  // Dokument, die einem Objekt nahe kaeme. Bis zum 2026-11-16 hiess der Satz
  // „Das Dokument nennt keine Anschrift, die zu einem Ihrer Objekte passt.“, und
  // er stand auch bei Dokumenten mit Anschrift (ADR 0511, Issue #1723).
  const lesungen = woerter.length === 0 ? [] : anschriftenImText(woerter, objekte);
  if (lesungen.length === 0) return nichts('Auf dem Dokument steht keine Anschrift eines Ihrer Objekte.');

  const imText = new Set(woerter);
  const haeuser: Hauskandidat[] = objekte;
  const optionen = { wer: 'Das Dokument', plzImText: (plz: string) => imText.has(plz) };
  const genau = sucheHaus(lesungen, haeuser, optionen);
  // Passt keines genau, und haben auch nicht mehrere genau gepasst: die fast
  // passenden (ADR 0511). Genau eines ist sicher, mehrere sind „prüfen“.
  const suche = !genau.haus && genau.mehrere.length === 0
    ? sucheFastPassendesHaus(lesungen, haeuser, optionen) ?? genau
    : genau;
  // Berichtigen wird aus dem freien Text nie angeboten. Der Ort steht dort
  // klein und mit ausgeschriebenen Umlauten (`textwoerter`), also nicht so, wie
  // er am Objekt stehen sollte; und die Berichtigung rechnet die Erkennung fuer
  // das Dokument neu (`objektAnschriftBerichtigen`, Lasse, 2026-10-06), was am
  // freien Text einer Rechnung nach dem Lesen nicht verlaesslich geht (eine
  // E-Rechnung hat ihn nur waehrend des Lesens). Gesetzt beim Bau.
  const erkennung: Hauserkennung = { ...suche.erkennung, berichtigen: false };
  const haus = suche.haus;
  if (!haus) return { vorschlag: null, mehrere: suche.mehrere, erkennung };

  // Der Grund nennt die Postleitzahl nur, wenn sie unmittelbar hinter der
  // Anschrift steht und stimmt -- wie beim Vertrag. Das sagt auch der Satz: eine
  // Postleitzahl irgendwo sonst im Text (der Absender im selben Ort) ist kein
  // Beleg fuer diese Anschrift, und hiess der Grund dann "Anschrift und
  // Postleitzahl stehen auf dem Beleg", widerspraeche er dem Satz.
  return {
    vorschlag: {
      objekt_id: haus.objekt_id,
      grund: haus.plz_ort.plz === 'passt' ? 'strasse_hausnummer_und_plz' : 'strasse_und_hausnummer',
      ungefaehr: haus.ungefaehr,
      satz: haus.satz,
      ort_abweichend: haus.ort_abweichend ?? null,
      plz_abweichend: haus.plz_abweichend ?? null,
      ...(haus.fast_passend ? { fast_passend: true as const } : {}),
    },
    mehrere: [],
    erkennung,
  };
}

/**
 * Der Hinweis, warum kein Objekt vorgeschlagen ist: die Anschrift passt auf
 * mehrere. Issue #86, Punkt 2. Null bei weniger als zwei Namen.
 *
 * Am Feld `objekt` (ADR 0114) und `nur_auffaellig` (ADR 0155): er widerspricht
 * nichts -- zwei Objekte an einer Anschrift gibt es (ADR 0147) --, er sagt,
 * warum die Software sich zurueckhaelt und zwischen welchen der Vermieter
 * waehlt. Gewaehlt wird hier nichts.
 *
 * `namen` sind die Namen, unter denen der Vermieter die Objekte kennt, in der
 * Form aus `hausnamen` (lib/anschrift.ts), damit "Grünleswiesen 21 (1)" und
 * "Grünleswiesen 21 (2)" auseinanderzuhalten sind.
 */
export function hinweisMehrereObjekte(namen: readonly string[]): Befund | null {
  if (namen.length < 2) return null;
  const genannt = namen.map((n) => `„${n}“`);
  const liste = `${genannt.slice(0, -1).join(', ')} und ${genannt[genannt.length - 1]}`;
  return {
    feld: 'objekt',
    gewicht: 'leicht',
    art: 'zuordnung_mehrere_objekte',
    herkunft: HERKUNFT.zuordnung_mehrere_objekte,
    text: `Die Anschrift passt auf ${liste}. Vorgeschlagen ist deshalb keines; wählen Sie das richtige Objekt aus.`,
  };
}

/** Der Satz zum Grund, fuer die Oberflaeche. */
export const ZUORDNUNGSGRUND: Record<Objektvorschlag['grund'], string> = {
  strasse_und_hausnummer: 'Straße und Hausnummer stehen auf dem Dokument.',
  strasse_hausnummer_und_plz: 'Anschrift und Postleitzahl stehen auf dem Dokument.',
};
