// Vom Wort auf dem Blatt zum Begriff, den die Software kennt.
//
// Zwei Abbildungen, die es bis zum 2026-09-14 nirgends gab: der Schluesseltext
// auf den Enumwert, und der Kostenarttext auf den Katalogcode. Ohne sie traegt
// die eigene Abrechnung zwar Text, aber nichts, womit sich rechnen liesse.
//
// **Hier deutet kein Modell.** Regel 3, und derselbe Grund wie im Kopf von
// objektzuordnung.ts: ein Modell hat den Text gelesen, und was auf dem Blatt
// steht, ist Extraktion — was daraus folgt, ist es nicht. Der Schluessel
// entscheidet, WIE ein Betrag verteilt wird, und die Kostenart, OB er ueberhaupt
// umgelegt werden darf.
//
// Drei praktische Gruende kommen dazu. Die Wortliste ist wiederholbar und
// pruefbar, sie kostet nichts je Blatt, und die Menge ist klein: die neun
// gemessenen Abrechnungen tragen ein knappes Dutzend Formulierungen. Vor allem
// aber sagt der Katalog bei genau den Namen, bei denen ein Modell helfen
// wuerde, bereits "frag den Nutzer" — fuenf Eintraege stehen auf
// `klaerung_erforderlich`. Ein Modell, das "Abrechnungsdienst" zuversichtlich
// zuordnet, ueberschreibt eine Entscheidung, die der Katalog dem Vermieter
// vorbehaelt.
//
// Eine Datei und nicht zwei, obwohl es zwei Abbildungen sind: sie teilen sich
// den Vergleich und die Wortliste. Zwei Dateien hiessen denselben Vergleich an
// zwei Orten, und der laeuft auseinander.
//
// Bei Zweifel kein Vorschlag. `mehrdeutig` heisst: erkannt, aber nicht
// entscheidbar — der Vermieter waehlt. Das ist dieselbe Linie wie in
// objektzuordnung.ts und in praxis.ts, und sie hat denselben Grund: ein
// falscher Vorschlag ist schlechter als keiner, weil er aussieht wie eine
// Antwort.

import { kostenart as katalogeintrag, type Umlageschluessel } from '../katalog.ts';
import { satzZu } from '../meldungen.ts';
import WORTE from './zuordnung-worte.json' with { type: 'json' };

type Eintrag = {
  worte: string[];
  hinweis?: string;
  gesehen?: string[];
  /**
   * Zaehlt nie als Teil eines zusammengesetzten Wortes. ADR 0214. Wahr fuer
   * alle Woerter des Eintrags, oder seit ADR 0486 eine Liste der Woerter, fuer
   * die das gilt („Versicherung“ allein, nie das Ende von
   * „Rechtsschutzversicherung“).
   */
  nur_als_ganzes_wort?: boolean | string[];
  /**
   * Zaehlt nur, wenn die ganze Zeile genau so heisst -- abgesehen von einer
   * Nummer vorn und Zahlen hinten, etwa der Position und dem Betrag
   * (`ohneNummerUndBetrag`, seit ADR 0319).
   */
  nur_genau?: boolean;
};
type Mehrdeutig = { kandidaten: string[]; warum: string; gesehen?: string[] };
/**
 * Ein Wort, das bekanntermassen mehreres meint, samt dem Satz dazu. ADR 0214.
 *
 * `sammel`: das Wort nennt **alle** Kandidaten zugleich ("Frisch- und
 * Abwasser"), nicht einen von ihnen. Dann ist die Zeile eine Sammelzeile, und
 * die Kandidaten werden vorangekreuzt (ADR 0286).
 */
type Hinweis = Eintrag & { kandidaten: string[]; warum: string; sammel?: boolean };

/**
 * Ein Wort, das eine Kostenart ergibt, aber nur mit „pruefen“ und einem Satz
 * (ADR 0486, Punkt 3 und 4): „Versicherung“ ohne Art, „Haftpflicht“ ohne
 * Haus oder Gebaeude, „Elektronikversicherung“. Jedes Wort steht auch bei
 * seiner Kostenart; hier steht nur der Vorbehalt. `ausser_auf`: die
 * Dokumentarten, auf denen das Wort ohne Vorbehalt gilt.
 */
type Vorbehalt = { worte: string[]; kennung: Vorbehaltskennung; ausser_auf?: string[]; gesehen?: string[] };

/** Die Saetze der Vorbehalte, je eine Kennung aus lib/meldungen.ts (ADR 0334). */
export type Vorbehaltskennung = 'kostenart_versicherung_ohne_art' | 'kostenart_haftpflicht_ohne_art' | 'kostenart_elektronikversicherung'
  | 'kostenart_strom_ohne_art' | 'kostenart_gas_ohne_art';

const LISTE = WORTE as unknown as {
  schluessel: Record<string, Eintrag>;
  schluessel_mehrdeutig: Record<string, Mehrdeutig>;
  /** Seit ADR 0400: Schluessel, die keiner der acht Werte abbildet. */
  schluessel_nicht_abbildbar: Record<string, Eintrag>;
  /** Seit ADR 0400: Woerter eines Schluessels, die nur als ganzer Text gelten. */
  schluessel_genau: Record<string, Eintrag>;
  kostenart: Record<string, Eintrag>;
  kostenart_mehrdeutig: Record<string, Hinweis>;
  /** Seit ADR 0486. */
  kostenart_vorbehalt: Record<string, Vorbehalt>;
  grundwoerter: Eintrag;
  /** Seit ADR 0484, Punkt 3, Sperre 1: Gewerkwoerter machen nichts klar. */
  gewerkwoerter: Eintrag;
  /** Seit ADR 0484, Punkt 3, Sperre 2: die kurze Liste fuer das Gewerk im Briefkopf, je Kostenart. */
  gewerk_im_briefkopf: Record<string, Eintrag>;
  /** Seit ADR 0484, Punkt 2: Nebenzeilen, die nie allein durch den Kopf klar werden. */
  nebenzeilen: Eintrag;
  /** Seit ADR 0484, Punkt 4: Namen, die als Messdienst bekannt sind. */
  messdienste: Eintrag;
  /** Seit der Durchsicht vom 2026-11-11: Verzugskosten, nie ohne „pruefen“. */
  verzug: Eintrag;
  /** Seit der Durchsicht vom 2026-11-11: neben „Grundsteuer“ ein Mess- oder Wertbescheid, keine Zahlung. */
  messbescheid: Eintrag;
  /** Seit der Durchsicht vom 2026-11-11: ein neues Geraet ist keine Wartung der Heizungsanlage. */
  geraetetausch: Eintrag;
  /** Seit der Durchsicht 2: Wartung oder Kundendienst und ein Heizgeraet, auch getrennt. */
  wartungswendung: { gruppen: string[][]; gesehen?: string[] };
  /** Seit der Durchsicht 2: neben diesen Woertern gilt eine verbundene umlegbare Versicherung nicht. */
  verbunden_nicht_bei: Eintrag;
  /** Seit der Durchsicht vom 2026-11-11: Miete im Kopf und ein Geraet an der Zeile. */
  geraetemiete: { kopf: string[]; geraete: Record<string, string[]>; gesehen?: string[] };
};

/**
 * Die bekannt mehrdeutigen Woerter suchen mit, unter einem Namen, der kein
 * Katalogcode sein kann. Gewinnt eines, wird daraus kein Vorschlag, sondern
 * seine Kandidaten und sein Satz. Steckt es in einem laengeren Wort einer
 * Kostenart ("Gerätemiete Rauchwarnmelder"), gewinnt wie immer das laengere.
 */
const HINWEIS = '?';
const KOSTENART_UND_HINWEISE: Record<string, Eintrag> = {
  ...LISTE.kostenart,
  ...Object.fromEntries(
    Object.entries(LISTE.kostenart_mehrdeutig).map(([name, h]) => [HINWEIS + name, h]),
  ),
};

/**
 * Ein Text mit verbundenen Bindestrichen: „Hausrat-Versicherung“ wird
 * „Hausratversicherung“. Nur zwischen zwei Buchstaben; „Frisch- und Abwasser“
 * bleibt, wie es ist. Seit der Durchsicht vom 2026-11-11 zu ADR 0486.
 */
function verbunden(text: string): string {
  return text.replace(/(\p{L})-(?=\p{L})/gu, '$1');
}

/** Dieselbe Liste mit verbundenen Woertern, fuer `deuteKostenart`. */
const KOSTENART_UND_HINWEISE_VERBUNDEN: Record<string, Eintrag> = Object.fromEntries(
  Object.entries(KOSTENART_UND_HINWEISE).map(([name, e]) => [name, {
    ...e,
    worte: e.worte.map(verbunden),
    ...(Array.isArray(e.nur_als_ganzes_wort) ? { nur_als_ganzes_wort: e.nur_als_ganzes_wort.map(verbunden) } : {}),
  }]),
);

/** Wie Kostenarten gesucht werden. ADR 0214. */
const KOSTENART_SUCHE: Suchart = {
  grundwoerter: LISTE.grundwoerter.worte.map(vergleichsform),
  getrennteSindMehrdeutig: true,
};

/**
 * Wie ein Wort verglichen wird.
 *
 * Kleinschreibung, Umlaute auf ae/oe/ue, alles zusammengezogen bis auf ein
 * Leerzeichen zwischen den Woertern. Die Umlaute muessen mit: auf demselben
 * Blatt steht einmal "Entwaesserung" und einmal "Entwässerung", je nachdem wie
 * die Texterkennung den Buchstaben gelesen hat, und beide meinen dasselbe.
 *
 * Was NICHT passiert: Abkuerzungen aufloesen. "Fl." wird nicht zu "Flaeche".
 * Ob "Fl." in einem fremden Haus die Flaeche meint, ist nicht gemessen, und
 * eine geratene Aufloesung ist hier teurer als eine fehlende.
 */
export function vergleichsform(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[²³]/g, '2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Die Vergleichsform ohne Zahlen vorn und hinten: „13. Auslagen 23,80“ wird
 * „auslagen“. Nur fuer `nur_genau`; dort soll die Nummer der Position oder ein
 * mitgelesener Betrag ein ganzes Wort nicht verdecken. ADR 0319, Durchsicht.
 */
function ohneNummerUndBetrag(norm: string): string {
  return norm.replace(/^(\d+ )+/, '').replace(/( \d+)+$/, '');
}

/** Ein Treffer: welcher Begriff, welches Wort (in der Vergleichsform), wie lang, und wo es im Text steht. */
type Treffer = { begriff: string; wort: string; laenge: number; von: number; bis: number };

/** Ob ein Wort des Eintrags nur als ganzes Wort zaehlt (ADR 0214, seit ADR 0486 auch je Wort). */
function nurGanz(eintrag: Eintrag, wort: string): boolean {
  const n = eintrag.nur_als_ganzes_wort;
  return n === true || (Array.isArray(n) && n.includes(wort));
}

/**
 * Ab dieser Laenge (in der Vergleichsform) zaehlt ein Wort auch am Ende eines
 * zusammengesetzten Wortes: "wohn|gebaeudeversicherung". ADR 0214. Gesetzt,
 * nicht gemessen; kuerzere Woerter stehen zu oft zufaellig am Ende.
 */
const MINDESTLAENGE_AM_ENDE = 8;

/**
 * Wie eine Kostenart gesucht wird, und worin sie sich vom Schluessel
 * unterscheidet. ADR 0214.
 *
 * `grundwoerter`: steht ein Listenwort am Anfang eines zusammengesetzten
 * Wortes und ist der Rest eines davon, wahlweise mit Fugen-s, zaehlt es
 * ("heizung|s|kosten", "schmutzwasser|gebuehr"). Nur vor einem Grundwort, weil
 * der Anfang taeuschen kann: die "Heizkostenverteilermiete" ist keine Heizung.
 *
 * `getrennteSindMehrdeutig`: treffen verschiedene Begriffe an getrennten
 * Stellen der Zeile, ist sie eine Sammelzeile und bleibt offen. Die
 * Laengenregel gilt dann nur noch unter Treffern, die sich ueberdecken.
 */
type Suchart = { grundwoerter: string[]; getrennteSindMehrdeutig: boolean };

/**
 * Sucht den Begriff, dessen Wort am laengsten auf den Text passt.
 *
 * Zuerst die genaue Uebereinstimmung, dann das enthaltene Wort. Die Laenge
 * entscheidet, und das ist keine Feinheit: "Wartung Heizung" enthaelt
 * "Heizung", und ohne die Laengenregel wuerde die Wartung der Heizungsanlage
 * zur Heizung selbst — aus einer Position mit Rueckfrage waere eine ohne
 * geworden.
 *
 * Passen zwei verschiedene Begriffe mit derselben Laenge, ist nichts
 * entschieden. Ohne `art` sucht sie wie bis zum 2026-09-28: nur ganze Woerter,
 * und der laengste Treffer gewinnt, wo immer er steht.
 */
function suche(text: string, eintraege: Record<string, Eintrag>, art?: Suchart): {
  begriff: string | null;
  mehrdeutig: string[];
  /**
   * Nur bei getrennten Stellen (`getrennteSindMehrdeutig`): jede Stelle der
   * Zeile hat genau einen Begriff, und es sind mindestens zwei verschiedene.
   * Das ist eine Sammelzeile (ADR 0286) und kein Gleichstand an einer Stelle.
   * Sonst leer.
   */
  sammel?: string[];
  /**
   * Seit ADR 0484: das Wort der Liste, das den Begriff ergeben hat, in der
   * Vergleichsform -- bei einem Gleichstand an getrennten Stellen das der
   * ersten Stelle. Nur, wo `begriff` gesetzt ist. Daran sieht die
   * Vorbelegung, ob eine Ueberschrift ein Gewerk nennt oder eine Leistung.
   */
  wort?: string;
} {
  const norm = vergleichsform(text);
  if (norm === '') return { begriff: null, mehrdeutig: [] };
  const kern = ohneNummerUndBetrag(norm);

  const genau: Array<{ begriff: string; wort: string }> = [];
  const enthalten: Treffer[] = [];

  for (const [begriff, eintrag] of Object.entries(eintraege)) {
    for (const wort of eintrag.worte) {
      const w = vergleichsform(wort);
      if (w === '') continue;
      if (norm === w || (eintrag.nur_genau && kern === w)) {
        if (!genau.some((g) => g.begriff === begriff)) genau.push({ begriff, wort: w });
        continue;
      }
      if (eintrag.nur_genau) continue;
      for (const von of stellen(norm, w, nurGanz(eintrag, wort) ? undefined : art)) {
        enthalten.push({ begriff, wort: w, laenge: w.length, von, bis: von + w.length });
      }
    }
  }

  if (genau.length === 1) return { begriff: genau[0].begriff, mehrdeutig: [], wort: genau[0].wort };
  if (genau.length > 1) return { begriff: null, mehrdeutig: genau.map((g) => g.begriff).sort() };

  if (enthalten.length === 0) return { begriff: null, mehrdeutig: [] };

  const gruppen = art?.getrennteSindMehrdeutig ? nachStellen(enthalten) : [enthalten];
  const jeGruppe = gruppen.map((g) => [...new Set(laengste(g).map((t) => t.begriff))]);
  const beste = [...new Set(jeGruppe.flat())];
  if (beste.length === 1) {
    const sieger = gruppen.flatMap((g) => laengste(g)).find((t) => t.begriff === beste[0]);
    return { begriff: beste[0], mehrdeutig: [], ...(sieger ? { wort: sieger.wort } : {}) };
  }
  const sammel = gruppen.length > 1 && jeGruppe.every((b) => b.length === 1) ? [...beste].sort() : [];
  return { begriff: null, mehrdeutig: beste.sort(), sammel };
}

/** Die Treffer mit dem laengsten Wort einer Gruppe. Mehr als ein Begriff heisst Gleichstand. */
function laengste(treffer: Treffer[]): Treffer[] {
  const laenge = Math.max(...treffer.map((t) => t.laenge));
  return treffer.filter((t) => t.laenge === laenge);
}

/**
 * Teilt die Treffer in Gruppen, die sich im Text ueberdecken.
 *
 * "Heizung, Warm/Kaltwasser" gibt zwei Gruppen, "Heizung" und "Kaltwasser",
 * und damit zwei Begriffe: die Zeile ist eine Sammelzeile. "Wartung Heizung"
 * gibt eine, denn "Heizung" steckt in "Wartung Heizung", und dort entscheidet
 * wie immer die Laenge.
 */
function nachStellen(treffer: Treffer[]): Treffer[][] {
  const sortiert = [...treffer].sort((a, b) => a.von - b.von || b.bis - a.bis);
  const gruppen: Treffer[][] = [];
  let ende = -1;
  for (const t of sortiert) {
    if (t.von < ende) {
      gruppen[gruppen.length - 1].push(t);
      ende = Math.max(ende, t.bis);
    } else {
      gruppen.push([t]);
      ende = t.bis;
    }
  }
  return gruppen;
}

/**
 * Wo das Wort im Text zaehlt.
 *
 * Immer an Wortgrenzen. Ohne diese Probe faende "mea" jedes
 * "Gemeinschaftsantenne". Der Vergleich laeuft auf der Vergleichsform, in der
 * nur Kleinbuchstaben, Ziffern und einzelne Leerzeichen vorkommen — die Grenze
 * ist deshalb schlicht der Rand oder ein Leerzeichen.
 *
 * Mit `art` dazu am Ende eines zusammengesetzten Wortes, wenn es lang genug
 * ist, und am Anfang, wenn ein Grundwort folgt.
 */
function stellen(norm: string, wort: string, art?: Suchart): number[] {
  const gefunden: number[] = [];
  let ab = 0;
  for (;;) {
    const i = norm.indexOf(wort, ab);
    if (i === -1) return gefunden;
    ab = i + 1;
    const ende = i + wort.length;
    const davor = i === 0 || norm[i - 1] === ' ';
    const danach = ende === norm.length || norm[ende] === ' ';
    if (davor && danach) gefunden.push(i);
    else if (art && !davor && danach && wort.length >= MINDESTLAENGE_AM_ENDE) gefunden.push(i);
    else if (art && davor && !danach && istGrundwort(restDesWortes(norm, ende), art)) gefunden.push(i);
  }
}

/** Was vom zusammengesetzten Wort hinter dem Treffer uebrig bleibt. */
function restDesWortes(norm: string, ab: number): string {
  const leer = norm.indexOf(' ', ab);
  return norm.slice(ab, leer === -1 ? norm.length : leer);
}

/**
 * Ob der Rest des Wortes aus Grundwoertern besteht, jedes wahlweise mit
 * Fugen-s davor. Seit ADR 0484 (Punkt 8) auch mehrere hintereinander:
 * „abfall|gebuehren|bescheid“. Ein Teil, der kein Grundwort ist, macht alles
 * ungueltig: „grundsteuer|mess|bescheid“ trifft nicht.
 */
function istGrundwort(rest: string, art: Suchart): boolean {
  if (rest === '') return false;
  const ohneFuge = rest.startsWith('s') ? [rest, rest.slice(1)] : [rest];
  return ohneFuge.some((r) => art.grundwoerter.some((g) => r === g || (r.startsWith(g) && istGrundwort(r.slice(g.length), art))));
}

export type Schluesseldeutung = {
  /** Der gedeutete Schluessel. Null heisst: keine Deutung, keine Vorbelegung. */
  schluessel: Umlageschluessel | null;
  /**
   * Die Kandidaten, wenn der Text auf mehrere passt. Nicht leer heisst
   * ausdruecklich: erkannt, aber nicht entschieden.
   *
   * Auch leer, wo ein Wort zwar erkannt wurde, aber im Enum keinen Platz hat —
   * "Messgeraete" ist so ein Fall. Dann steht der Grund in `warum`.
   */
  mehrdeutig: Umlageschluessel[];
  /** Warum nicht entschieden wurde, wenn es eine gemessene Begruendung gibt. */
  warum: string | null;
  /**
   * Gesetzt, wenn der Text einen Schluessel nennt, den das System noch nicht
   * abbilden kann, etwa „nach Garage“ fuer einen Teil der Einheiten
   * (ADR 0400, Punkt 5; #941). `schluessel` ist dann null, `mehrdeutig` leer,
   * und `warum` traegt den Satz zur Kennung. Fehlt sonst.
   */
  kennung?: 'schluessel_noch_nicht_moeglich';
};

/**
 * Deutet den Verteilerschluessel, so wie er auf dem Blatt steht.
 *
 * Die Mehrdeutigkeiten werden zuerst geprueft, und zwar nur bei genauer
 * Uebereinstimmung: "Einheiten" allein ist mehrdeutig, "Nutzeinheiten" nicht.
 * Gemessen an den eigenen Blaettern — beim Messdienst sind "Einheiten" die
 * Verbrauchseinheiten der Heizkostenverteiler, bei der Treppenhausreinigung
 * sind es drei Wohnungen.
 */
export function deuteSchluessel(text: string | null): Schluesseldeutung {
  if (text === null || text.trim() === '') {
    return { schluessel: null, mehrdeutig: [], warum: null };
  }

  const norm = vergleichsform(text);
  // Woerter, die nur als ganzer Text gelten (ADR 0400): "Heizk. Abr." ist die
  // externe Abrechnung, "Heizkostenabrechnung nach Verbrauch" nennt dagegen
  // den Verbrauch und bleibt der Suche unten.
  for (const [schluessel, eintrag] of Object.entries(LISTE.schluessel_genau)) {
    if (eintrag.worte.some((w) => vergleichsform(w) === norm)) {
      return { schluessel: schluessel as Umlageschluessel, mehrdeutig: [], warum: null };
    }
  }
  for (const [wort, eintrag] of Object.entries(LISTE.schluessel_mehrdeutig)) {
    if (norm === vergleichsform(wort)) {
      return {
        schluessel: null,
        mehrdeutig: eintrag.kandidaten as Umlageschluessel[],
        warum: eintrag.warum,
      };
    }
  }

  const { begriff, mehrdeutig } = suche(text, LISTE.schluessel);
  if (begriff === null && mehrdeutig.length === 0) {
    const kurz = kuerzel(text);
    if (kurz !== null) return { schluessel: kurz, mehrdeutig: [], warum: null };
    // Was sich nicht abbilden laesst (ADR 0400, Punkt 5), wenn sonst nichts
    // passt: "nach Garage" ja, "Wohnfläche (ohne Garage)" bleibt Wohnflaeche.
    // Ein still gewaehlter Schluessel wuerde als Praxis gelernt.
    if (suche(text, LISTE.schluessel_nicht_abbildbar).begriff !== null) {
      return {
        schluessel: null, mehrdeutig: [],
        warum: satzZu('schluessel_noch_nicht_moeglich', { schluessel: text.trim() }),
        kennung: 'schluessel_noch_nicht_moeglich',
      };
    }
  }
  return {
    schluessel: (begriff as Umlageschluessel | null),
    mehrdeutig: mehrdeutig as Umlageschluessel[],
    warum: null,
  };
}

/**
 * Ein Schluesselkuerzel mit Punkt: "Miteigent." ist Miteigentumsanteile.
 * ADR 0280, Punkt 7, festgelegt von Lasse am 2026-10-05.
 *
 * Der Text endet mit einem Punkt, ist ohne ihn ein einzelnes Wort aus
 * mindestens fuenf Buchstaben, und genau **ein** Schluessel der Wortliste hat
 * ein Wort mit diesem Anfang. Passen Woerter zweier Schluessel, ist es keines:
 * im Zweifel nicht gedeutet. Der Punkt ist die Bedingung -- er sagt, dass das
 * Wort abgeschnitten ist; ohne ihn ist "Miteigent" ein anderes Wort.
 */
export function kuerzel(text: string): Umlageschluessel | null {
  const roh = text.trim();
  if (!roh.endsWith('.')) return null;
  const stamm = vergleichsform(roh.slice(0, -1));
  if (!/^[a-z]+$/.test(stamm) || stamm.length < 5) return null;
  const treffer = new Set<string>();
  for (const [schluessel, eintrag] of Object.entries(LISTE.schluessel)) {
    for (const wort of eintrag.worte) {
      if (vergleichsform(wort).startsWith(stamm)) treffer.add(schluessel);
    }
  }
  return treffer.size === 1 ? ([...treffer][0] as Umlageschluessel) : null;
}

export type Kostenartdeutung = {
  /** Der Katalogcode. Null heisst: keine Zuordnung, der Vermieter waehlt. */
  code: string | null;
  /** Die Kandidaten, wenn der Text auf mehrere passt. */
  mehrdeutig: string[];
  /**
   * Ein Satz fuer den Vermieter, warum es keinen Vorschlag gibt. Null genau
   * dann, wenn `code` gesetzt ist. ADR 0214.
   */
  warum: string | null;
  /**
   * Seit ADR 0484: das Wort der Liste, das den Code ergeben hat, in der
   * Vergleichsform. Nur, wo `code` gesetzt ist. Fuer die Vorbelegung: ein
   * Gewerkwort in der Ueberschrift macht nichts klar (Sperre 1), und an
   * einem Wort mit Vorbehalt haengt ein Satz (ADR 0486).
   */
  wort?: string;
};

/** „A, B oder C“. */
function oder(namen: string[]): string {
  return namen.length < 2 ? (namen[0] ?? '') : `${namen.slice(0, -1).join(', ')} oder ${namen[namen.length - 1]}`;
}

/**
 * Deutet die Kostenart, so wie sie auf dem Blatt steht.
 *
 * Die Zuordnung loest ausdruecklich **keine** Rueckfrage auf. Trifft sie eine
 * Position, die der Katalog auf `klaerung_erforderlich` fuehrt — "Wartung
 * Heizung", "Hauswart", "Abrechnungsdienst" —, dann ist genau das das
 * richtige Ergebnis: der Code fuehrt die Frage herbei, statt sie zu
 * beantworten. Siehe ADR 0015.
 */
export function deuteKostenart(text: string | null): Kostenartdeutung {
  if (text === null || text.trim() === '') return { code: null, mehrdeutig: [], warum: null };
  let d = deuteMit(text, KOSTENART_UND_HINWEISE, KOSTENART_UND_HINWEISE_VERBUNDEN);
  // Wartung oder Kundendienst mit einem Geraet dazwischen („Wartung an
  // Beispiel Gasheizkessel“), wo sonst nichts gefunden ist (Durchsicht 2).
  if (d.code === null && d.mehrdeutig.length === 0) {
    const w = wendungDerWartung(text);
    if (w !== null) d = { code: 'heizung_wartung', mehrdeutig: [], warum: null, wort: w };
  }
  // Wartung und zugleich ein neues Geraet, Montage oder Austausch: Wartung
  // oder Instandhaltung, nie Heizkosten, nie still (Durchsicht vom 2026-11-11).
  if (d.code === 'heizung_wartung' && beginntEinWortMit(text, LISTE.geraetetausch.worte)) {
    const kandidaten = ['heizung_wartung', 'instandhaltung'];
    return {
      code: null, mehrdeutig: kandidaten,
      warum: satzZu('kostenart_mehrere', { bezeichnung: text, kostenarten: oder(kandidaten.map((c) => katalogeintrag(c)?.bezeichnung ?? c)) }),
    };
  }
  // Neben „Grundsteuer“ ein Mess- oder Wertbescheid: keine Zahlung, keine Grundsteuer.
  if (d.code === 'grundsteuer' && enthaeltEinesVon(text, LISTE.messbescheid.worte)) {
    return { code: null, mehrdeutig: [], warum: satzZu('kostenart_nicht_zugeordnet', { bezeichnung: text }) };
  }
  return d;
}

/**
 * „Wartung“ oder „Kundendienst“ und ein Heizgeraet im selben Text, auch mit
 * Woertern dazwischen: die Wendung als Fundwort, sonst null. Durchsicht 2 vom
 * 2026-11-11: „Kundendienst Heizkessel“, „Wartung an Beispiel Gasheizkessel“.
 */
function wendungDerWartung(text: string): string | null {
  const woerter = vergleichsform(verbunden(text)).split(' ');
  const [taetigkeiten, geraete] = LISTE.wartungswendung.gruppen.map((g) => g.map((w) => vergleichsform(verbunden(w))));
  const t = woerter.find((w) => taetigkeiten.includes(w));
  const g = woerter.find((w) => geraete.some((x) => w.endsWith(x)));
  return t !== undefined && g !== undefined ? `${t} ${g}` : null;
}

/** Ob ein Wort des Textes, in der Vergleichsform, mit einem der Woerter beginnt. */
function beginntEinWortMit(text: string, woerter: readonly string[]): boolean {
  const anfaenge = woerter.map(vergleichsform);
  return vergleichsform(text).split(' ').some((w) => anfaenge.some((a) => a !== '' && w.startsWith(a)));
}

/**
 * Die Deutung ueber eine Liste. Steht ein Bindestrich zwischen zwei
 * Buchstaben, sucht sie auch im verbundenen Text: „Hausrat-Versicherung“
 * soll die Hausratversicherung treffen und nicht „Versicherung“ allein. Der
 * verbundene Treffer gilt, wenn er laenger ist als der getrennte, oder wenn
 * getrennt nichts gefunden ist.
 */
function deuteMit(text: string, eintraege: Record<string, Eintrag>, verbundeneEintraege: Record<string, Eintrag>): Kostenartdeutung {
  let { begriff, mehrdeutig, wort } = suche(text, eintraege, KOSTENART_SUCHE);
  if (/\p{L}-\p{L}/u.test(text)) {
    const v = suche(verbunden(text), verbundeneEintraege, KOSTENART_SUCHE);
    const getrenntLeer = begriff === null && mehrdeutig.length === 0;
    // Getrennt mehrdeutig: der verbundene gilt, wenn sein Wort laenger ist als
    // jedes Wort des getrennten Textes („Rechtsschutz-Versicherung“), nicht
    // aber „Wasser-Abwasser“.
    const laengstesWort = Math.max(...vergleichsform(text).split(' ').map((w) => w.length));
    const laenger = begriff !== null ? (v.wort?.length ?? 0) > (wort?.length ?? 0) : (v.wort?.length ?? 0) > laengstesWort;
    // Neben Solaranlage oder Photovoltaik bleibt eine umlegbare Versicherung beim Vorbehalt.
    const gesperrt = v.begriff === 'versicherung_umlegbar' && beginntEinWortMit(text, LISTE.verbunden_nicht_bei.worte);
    if (v.begriff !== null && !v.begriff.startsWith(HINWEIS) && !gesperrt && (getrenntLeer || laenger)) {
      ({ begriff, mehrdeutig, wort } = v);
    }
  }

  if (begriff !== null && !begriff.startsWith(HINWEIS)) {
    return { code: begriff, mehrdeutig: [], warum: null, ...(wort !== undefined ? { wort } : {}) };
  }
  if (begriff !== null) {
    const h = LISTE.kostenart_mehrdeutig[begriff.slice(HINWEIS.length)];
    return { code: null, mehrdeutig: [...h.kandidaten].sort(), warum: h.warum };
  }
  if (mehrdeutig.length === 0) {
    return { code: null, mehrdeutig: [], warum: satzZu('kostenart_nicht_zugeordnet', { bezeichnung: text }) };
  }

  // Mehrere Stellen der Zeile, oder ein bekannt mehrdeutiges Wort neben einer
  // Kostenart: die Zeile nennt mehreres. Die Kandidaten des Hinweises gehen
  // in die Liste ein, sein Satz nicht; er sagt nur die Haelfte.
  const kandidaten = [...new Set(mehrdeutig.flatMap((b) => (b.startsWith(HINWEIS)
    ? LISTE.kostenart_mehrdeutig[b.slice(HINWEIS.length)].kandidaten
    : [b])))].sort();
  const namen = kandidaten.map((c) => katalogeintrag(c)?.bezeichnung ?? c);
  return {
    code: null,
    mehrdeutig: kandidaten,
    warum: satzZu('kostenart_mehrere', { bezeichnung: text, kostenarten: oder(namen) }),
  };
}

/**
 * Die Kostenarten einer Sammelzeile, die vorangekreuzt werden, oder keine.
 * ADR 0286, festgelegt von Lasse am 2026-10-05.
 *
 * Eine Sammelzeile nennt an getrennten Stellen je eine Kostenart, die die
 * Wortliste erkennt ("Heizung/Wasser", "Strassenreinigung und Muellabfuhr"),
 * oder ein Wort der Liste, das ausdruecklich alle seine Kandidaten nennt
 * (`sammel`, "Frisch- und Abwasser"). Ein einzelnes
 * Wort, das bekanntermassen mehreres meint ("Versicherung"), ist keine: dort
 * ist offen, welche Lesart gemeint ist, und nichts wird gesetzt. Steht ein
 * solches Wort neben einer erkannten Kostenart, ebenfalls nicht. Leer heisst:
 * nichts vorankreuzen. Eine Zeile mit genau einer Kostenart ist auch leer;
 * dort steht der Code in `deuteKostenart`.
 */
export function sammelzeile(text: string | null): string[] {
  if (text === null || text.trim() === '') return [];
  const { begriff, sammel } = suche(text, KOSTENART_UND_HINWEISE, KOSTENART_SUCHE);
  // Ein Wort der Liste, das ausdruecklich alle seine Kandidaten nennt.
  if (begriff !== null && begriff.startsWith(HINWEIS)) {
    const h = LISTE.kostenart_mehrdeutig[begriff.slice(HINWEIS.length)];
    return h.sammel === true ? [...h.kandidaten].sort() : [];
  }
  if (begriff !== null || !sammel || sammel.length < 2) return [];
  return sammel.some((b) => b.startsWith(HINWEIS)) ? [] : sammel;
}

// --- Die Kostenart vom Blatt, ADR 0484 --------------------------------------
//
// Was die Vorbelegung ueber Ueberschrift, Betreff, Briefkopf und Absender
// wissen muss, bevor sie eine Kostenart weitergibt. Gedeutet wird hier wie
// oben nur ueber Listen; ein Modell deutet nichts (Regel 3).

/** Die Eintraege eines Abschnitts der Liste, ohne seinen Kommentar (`$comment`). */
function eintraegeVon<T>(abschnitt: Record<string, T>): Array<[string, T]> {
  return Object.entries(abschnitt).filter(([name]) => !name.startsWith('$'));
}

/** Ob ein Wort an einer Wortgrenze im Text steht, oder ein langes irgendwo darin. */
function stehtDarin(norm: string, wort: string): boolean {
  if (wort === '') return false;
  if (wort.length >= MINDESTLAENGE_AM_ENDE) return norm.includes(wort);
  return ` ${norm} `.includes(` ${wort} `);
}

/**
 * Ob das Wort, das eine Kostenart ergeben hat, ein **Gewerkwort** ist, oder
 * der Text eine Zeile der Form „Leistungsumfang: …“. ADR 0484, Punkt 3,
 * Sperre 1: ein Gewerkwort ergibt nie eine Kostenart ohne „pruefen“, und
 * steht es in Ueberschrift oder Betreff allein, gar keine, ausser ueber die
 * kurze Liste des Briefkopfs. `wort` ist das aus `deuteKostenart`.
 */
export function istGewerkwort(text: string, wort: string | undefined): boolean {
  if (/^leistungsumfang( |$)/.test(vergleichsform(text))) return true;
  if (wort === undefined) return false;
  return LISTE.gewerkwoerter.worte.some((g) => vergleichsform(g) === wort);
}

/**
 * Die Kostenart aus dem Gewerk im Briefkopf, ueber die kurze Liste und nie
 * ueber die Wortliste der Zeilen. ADR 0484, Punkt 3, Sperre 2. Rein.
 *
 * Gezaehlt wird an den Trennzeichen des Briefkopfs -- Strich und Punkt
 * zwischen Leerzeichen, senkrechter Strich, Komma, Schraegstrich, Semikolon,
 * Zeilenumbruch, „und“, „&“ --, nicht an den Treffern der Liste. Jedes Stueck
 * muss zu derselben Kostenart der kurzen Liste gehoeren; ein Stueck, das zu
 * keiner gehoert, ist ein anderes Gewerk. Mehrere Leistungen desselben
 * Gewerks („Rohr- und Kanal-Inspektion, Rohrreinigung“) sind eines.
 */
export function kostenartDesGewerks(text: string | null | undefined): string | null {
  if (!text || text.trim() === '') return null;
  const stuecke = text
    .split(/\s[-–—]\s|\s[.·•]\s|[·•|,;/\n]|\s+und\s+|\s*&\s*|\s\+\s/i)
    .map((s) => vergleichsform(s))
    .filter((s) => s !== '');
  if (stuecke.length === 0) return null;
  const arten = stuecke.map((s) => {
    const passend = eintraegeVon(LISTE.gewerk_im_briefkopf)
      .filter(([, e]) => e.worte.some((w) => stehtDarin(s, vergleichsform(w))))
      .map(([code]) => code);
    return passend.length === 1 ? passend[0] : null;
  });
  const erste = arten[0];
  return erste !== null && arten.every((a) => a === erste) ? erste : null;
}

/**
 * Ob eine Zeile eine Nebenzeile ist: Anfahrt, Material, Kleinteile,
 * Entsorgung, Zuschlaege, Mahn- und Saeumnisgebuehren. Sie wird nie allein
 * durch Ueberschrift oder Betreff klar (ADR 0484, Punkt 2 und Sperre 3).
 */
export function istNebenzeile(text: string | null | undefined): boolean {
  return enthaeltEinesVon(text, LISTE.nebenzeilen.worte) || istVerzug(text);
}

/** Ob eines der Woerter im Text steht, als Teil eines Wortes, ohne Leerzeichen verglichen. */
function enthaeltEinesVon(text: string | null | undefined, woerter: readonly string[]): boolean {
  const zusammen = vergleichsform(text ?? '').replace(/ /g, '');
  if (zusammen === '') return false;
  return woerter.some((w) => zusammen.includes(vergleichsform(w).replace(/ /g, '')));
}

/**
 * Ob eine Zeile Verzugskosten nennt: Saeumniszuschlag, Mahngebuehr,
 * Mahnkosten, Verzugszinsen. Eine solche Zeile wird nie ohne „pruefen“, auch
 * wenn ein Wort der Zeile selbst eine Kostenart ergibt (Durchsicht vom
 * 2026-11-11 zu ADR 0484, Punkt 2: „Säumniszuschlag zum Grundsteuerbescheid“).
 */
export function istVerzug(text: string | null | undefined): boolean {
  return enthaeltEinesVon(text, LISTE.verzug.worte);
}

/**
 * Die Mietart eines Geraets, wenn Ueberschrift oder Betreff eine Miete nennen
 * und die Zeile ein Geraet: „Mietrechnung“ und „Heizkostenverteiler“ ist die
 * Miete der Heizkostenverteiler (#1639, Durchsicht vom 2026-11-11). Sonst
 * null; ebenso, wenn die Zeile Geraete zweier Mietarten nennt. Ein Geraet im
 * laengeren zaehlt nicht: der Warmwasserzaehler ist kein Wasserzaehler.
 */
export function mietartDesGeraets(kopf: ReadonlyArray<string | null | undefined>, zeile: string | null | undefined): string | null {
  const mietwoerter = LISTE.geraetemiete.kopf.map(vergleichsform);
  const nenntMiete = kopf.some((t) => vergleichsform(t ?? '').split(' ').some((w) => mietwoerter.includes(w) || w.endsWith('miete')));
  if (!nenntMiete) return null;
  const zusammen = vergleichsform(zeile ?? '').replace(/ /g, '');
  const treffer = Object.entries(LISTE.geraetemiete.geraete).flatMap(([code, geraete]) => geraete
    .map((g) => vergleichsform(g).replace(/ /g, ''))
    .filter((g) => g !== '' && zusammen.includes(g))
    .map((g) => ({ code, g })));
  // Ein Geraet, das in einem laengeren steckt, zaehlt nicht fuer sich.
  const eigene = treffer.filter((t) => !treffer.some((u) => u.g.length > t.g.length && u.g.includes(t.g)));
  const codes = new Set(eigene.map((t) => t.code));
  return codes.size === 1 ? [...codes][0] : null;
}

/**
 * Ob der Lieferant ein bekannter Messdienst ist: ein Wort seines Namens ist
 * einer der Namen der kurzen Liste (ADR 0484, Punkt 4). Nur der Name des
 * Messdienstes zaehlt, nie das Gewerkwort „Messtechnik“.
 */
export function istBekannterMessdienst(lieferant: string | null | undefined): boolean {
  const woerter = vergleichsform(lieferant ?? '').split(' ');
  return LISTE.messdienste.worte.some((n) => woerter.includes(vergleichsform(n)));
}

/**
 * Der Satz zu einer Kostenart, die das Wort der Zeile nur unter Vorbehalt
 * ergibt (ADR 0486, Punkt 3 und 4), als Kennung aus lib/meldungen.ts, oder
 * null. Nur, wenn genau das Wort mit Vorbehalt den Code ergeben hat: ein
 * genaueres daneben („Wohngebäudeversicherung“) gilt ohne. Auf den
 * Dokumentarten in `ausser_auf` gilt das Wort ohne Vorbehalt.
 */
export function vorbehaltDerKostenart(d: Kostenartdeutung, dokumentart: string | null | undefined): Vorbehaltskennung | null {
  if (d.code === null || d.wort === undefined) return null;
  for (const [, v] of eintraegeVon(LISTE.kostenart_vorbehalt)) {
    if (!v.worte.some((w) => vergleichsform(w) === d.wort)) continue;
    if (dokumentart && (v.ausser_auf ?? []).includes(dokumentart)) return null;
    return v.kennung;
  }
  return null;
}

/** Die Wortliste, fuer die Tests, die sie gegen den Katalog halten. */
export const ZUORDNUNGSWORTE = LISTE;
