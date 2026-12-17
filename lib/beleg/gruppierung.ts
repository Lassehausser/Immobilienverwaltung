// Welche Aufnahmen gehoeren zu einem Dokument.
//
// Warum es das gibt. 124 Aufnahmen aus dem eigenen Bestand sind 60 Dokumente:
// 36 mehrseitige Gruppen und 24 Einzelblaetter (docs/fachwissen/belegarten.md).
// Wer sie einzeln durch die Extraktion schickt, bekommt aus einer dreiseitigen
// Rechnung drei Rechnungen, von denen zwei keinen Gesamtbetrag haben und die
// dritte keine Positionen.
//
// Warum kein Modell. Einen Stapel von einem Sprachmodell zerlegen zu lassen,
// ohne es dafuer nachzutrainieren, ist gemessen ein Reinfall: 9,4 Prozent
// vollstaendig richtig getrennte Dokumente gegen 80 Prozent bei einem
// nachtrainierten Modell (arXiv:2408.11981). Benutzt werden deshalb
// strukturelle Merkmale, und die sind deterministisch und kostenlos.
//
// Was gemessen wurde, am eigenen Bestand, am 2026-09-02:
//
//   - **Die Seitenangabe traegt.** 73 Prozent der Aufnahmen fuehren eine, und
//     sie liefert Grenze, Reihenfolge und die Erkennung fehlender Seiten in
//     einem.
//   - **Der Aufnahmeabstand traegt nicht.** Der Abstand zwischen zwei
//     Aufnahmen hat den Median 5 Sekunden, 90 Prozent liegen unter 9. Zwischen
//     "naechste Seite desselben Dokuments" und "naechstes Dokument" liegt keine
//     Luecke: der Fotografierende hat gleichmaessig durchgearbeitet. Eine
//     Schwelle mitten im Median waere eine Muenze.
//
// Der Abstand steht deshalb hier als **schwaches** Merkmal, das nur greift, wo
// gar nichts anderes da ist, und das seine Unsicherheit meldet.
//
// Reine Funktionen. Kein Netz, keine Uhr, kein Modell.

import { VERZEICHNIS, istDokumentart } from './feldverzeichnis.ts';

export type Seitenangabe = { seite: number; von: number };

/**
 * Die groesste Seitenzahl, die noch plausibel ist.
 *
 * Gesetzt und nicht gemessen. Sie faengt den Fehler, den die Messung gezeigt
 * hat: ohne Grenze liest ein Muster aus "95456/10877" eine Seitenangabe heraus.
 * Ein Beleg mit mehr als fuenfzig Seiten ist ein Fall zum Ansehen und keiner
 * fuer eine automatische Gruppierung.
 */
const HOECHSTE_SEITE = 50;

const MIT_WORT = [
  /\bseite\s+(\d+)\s*(?:von|\/)\s*(\d+)\b/i,
  /\bblatt\s+(\d+)\s*(?:von|\/)\s*(\d+)\b/i,
  /\bpage\s+(\d+)\s*(?:of|\/)\s*(\d+)\b/i,
];

/**
 * Liest "Seite 2 von 3" aus dem erkannten Text, oder null.
 *
 * Ohne das Wort davor wird nichts gelesen. Die Messung am eigenen Bestand hat
 * gezeigt, warum: ein blosses `n/m` trifft Tabellennummern und Betraege. Von 91
 * vermeintlichen Treffern waren zwei erfunden, und ein erfundener Treffer ist
 * hier teurer als ein verpasster — er klebt zwei fremde Dokumente zusammen.
 */
export function seitenangabe(text: string | null): Seitenangabe | null {
  if (!text) return null;
  for (const muster of MIT_WORT) {
    const treffer = muster.exec(text);
    if (!treffer) continue;
    const seite = Number(treffer[1]);
    const von = Number(treffer[2]);
    if (!Number.isInteger(seite) || !Number.isInteger(von)) continue;
    if (seite < 1 || von < 1 || von > HOECHSTE_SEITE || seite > von) continue;
    return { seite, von };
  }
  return null;
}

/**
 * Die Kennung eines Belegs, wie sie im Kopf oder Fuss jeder Seite wiederholt
 * wird: die Rechnungsnummer.
 *
 * Zweites starkes Merkmal neben der Seitenangabe, und es greift dort, wo die
 * Seitenangabe fehlt: mehrseitige Belege wiederholen ihre Nummer auf jedem
 * Blatt, verschiedene Belege haben verschiedene. Gelesen wird nur mit Wort
 * davor, aus demselben Grund wie bei der Seitenangabe.
 */
// Nur eine Nummer mit mindestens einer Ziffer (ADR 0524, Issue #1777): auf
// den Rechnungen des Messdiensts steht unter „Rechnungsnummer“ die naechste
// Beschriftung, „Auftragsnummer“, und ohne diese Probe galt das Wort als
// Nummer. Der Ausdruck sucht dann weiter, bis eine Nummer mit Ziffer folgt.
const KENNUNG = [
  /\brechnungs?[-\s]?(?:nr|nummer)\.?[:\s]+((?=[A-Za-z\-\/.]*\d)[A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/i,
  /\bbeleg[-\s]?(?:nr|nummer)\.?[:\s]+((?=[A-Za-z\-\/.]*\d)[A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/i,
  /\bkundennummer\.?[:\s]+((?=[A-Za-z\-\/.]*\d)[A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/i,
];

export function kennung(text: string | null): string | null {
  if (!text) return null;
  for (const muster of KENNUNG) {
    const treffer = muster.exec(text);
    if (treffer) return treffer[1].replace(/[.\s]+$/, '').toLowerCase();
  }
  return null;
}

/**
 * Jede Kennung eines Blattes nach ihrer Art: Rechnungs-, Beleg- und
 * Kundennummer, je die erste. `kennung` nimmt davon nur die erste, die es
 * findet; die harte Grenze beim Zusammenfuegen vergleicht nur Nummern gleicher
 * Art (zweite Durchsicht zu ADR 0278): eine Fortsetzungsseite, die nur die
 * Kundennummer wiederholt, widerspricht der Rechnungsnummer der ersten Seite
 * nicht.
 */
function kennungenJeArt(text: string | null): { rechnung: string | null; beleg: string | null; kunde: string | null } {
  const [rechnung, beleg, kunde] = KENNUNG.map((muster) => {
    const treffer = text ? muster.exec(text) : null;
    return treffer ? treffer[1].replace(/[.\s]+$/, '').toLowerCase() : null;
  });
  return { rechnung, beleg, kunde };
}

/**
 * Welche Wohnung ein Blatt nennt.
 *
 * Der Anlass ist die eigene Betriebskostenabrechnung (ADR 0098): der Vermieter
 * laedt je Wohnung eine hoch, und sechs Blaetter desselben Hauses tragen fast
 * denselben Text und sehr wahrscheinlich dieselbe Fusszeile. Ohne dieses
 * Merkmal passiert eines von zwei Dingen, und beide sind falsch — entweder
 * schlaegt die Aehnlichkeitsprobe an und das Produkt meldet fuenfmal eine
 * Kopie, wo keine ist, oder die Fusszeile traegt, und Blatt 2 wird Seite 2 von
 * Blatt 1. Dann verschwinden fuenf Wohnungen in einem zusammengefuehrten
 * Dokument, und es faellt niemandem auf, weil das Ergebnis fuer sich plausibel
 * bleibt.
 *
 * Die Wirkungsrichtung ist mit Absicht die sichere: das Merkmal schlaegt NUR
 * an, wenn beide Blaetter eine Wohnung nennen und die Wohnungen verschieden
 * sind. Nennt ein Blatt keine, entsteht kein Widerspruch und nichts wird
 * getrennt. Ein zu viel getrenntes Dokument sieht der Vermieter; ein zu viel
 * zusammengeklebtes sieht niemand.
 *
 * **Die Musterliste ist noch nicht gemessen.** Sie gehoert an die echten
 * Aufnahmen gehalten, so wie synonyme.json es mit seinem Feld `gesehen`
 * verlangt, und bis dahin ist sie eine begruendete Vermutung. Was sie heute
 * schon leistet, ist der Riegel gegen das stille Zusammenkleben.
 */
const WOHNUNGSKENNUNG = [
  /\bwohnung\s*(?:nr\.?|nummer)?\s*[:.]?\s*([0-9]{1,3}[a-z]?)\b/i,
  /\bwhg\.?\s*(?:nr\.?)?\s*[:.]?\s*([0-9]{1,3}[a-z]?)\b/i,
  /\b(?:nutzer|mieteinheit|nutzeinheit)\s*(?:nr\.?|nummer)?\s*[:.]?\s*([0-9]{1,4})\b/i,
  /\bmieternummer\.?\s*[:.]?\s*([A-Za-z0-9][A-Za-z0-9\-\/.]{2,})/i,
];

export function wohnungskennung(text: string | null): string | null {
  if (!text) return null;
  for (const muster of WOHNUNGSKENNUNG) {
    const treffer = muster.exec(text);
    if (treffer) return treffer[1].replace(/[.\s]+$/, '').toLowerCase();
  }
  return null;
}

export type Aufnahme = {
  name: string;
  /** Der erkannte Text der Seite. Aus ihm kommt die Seitenangabe. */
  seitentext?: string | null;
  /** Aus EXIF, als JJJJ-MM-TTThh:mm:ss. Nur ein schwaches Merkmal. */
  aufnahmezeit?: string | null;
};

export type Gruppe = {
  /** Die Namen der Aufnahmen, in Leserichtung. */
  dateien: string[];
  /**
   * Woran die Gruppe erkannt wurde.
   *
   * `seitenangabe` und `kennung` sind belastbar, `abstand` ausdruecklich nicht,
   * `einzeln` heisst: es gab kein Merkmal, das dieses Blatt an ein anderes
   * bindet.
   */
  grund: 'seitenangabe' | 'kennung' | 'abstand' | 'einzeln';
  /** Wieviele Seiten das Dokument selbst ankuendigt, oder null. */
  seitenErwartet: number | null;
  /** Falsch, wenn weniger Blaetter da sind als angekuendigt. */
  vollstaendig: boolean;
  /** Ein Satz fuer den Nutzer, wenn etwas nicht stimmt. */
  befund: string | null;
};

export type Optionen = {
  /**
   * Ab welchem Abstand in Sekunden ein neues Dokument angenommen wird, wenn
   * keine Seitenangabe da ist.
   *
   * **Standard null, also aus.** Die Messung am eigenen Bestand zeigt, dass
   * der Abstand hier gar nicht trennt: Median 5 Sekunden, 90 Prozent unter 9,
   * und zwischen "naechste Seite" und "naechstes Dokument" liegt keine Luecke.
   * Eine Schwelle mitten in dieser Verteilung waere eine Muenze, und sie hat
   * beim ersten Versuch 124 Aufnahmen zu 35 statt zu 60 Dokumenten
   * zusammengeklebt.
   *
   * Der Weg steht offen, falls sich ein anderer Bestand anders verhaelt. Wer
   * ihn einschaltet, misst vorher.
   */
  abstandSekunden?: number;
};

function sekunden(a: string | null | undefined, b: string | null | undefined): number | null {
  if (!a || !b) return null;
  const x = Date.parse(a);
  const y = Date.parse(b);
  if (Number.isNaN(x) || Number.isNaN(y)) return null;
  return Math.abs(y - x) / 1000;
}

/**
 * Fasst Aufnahmen zu Dokumenten zusammen.
 *
 * Die Reihenfolge der Eingabe wird uebernommen und nicht umsortiert: sie ist
 * die Reihenfolge, in der der Nutzer die Blaetter hingelegt hat, und die traegt
 * mehr Wissen als jede Sortierung, die dieser Code sich ausdenken koennte.
 *
 * Grundsatz: **im Zweifel zusammenlassen.** Eine zu grosse Gruppe faellt beim
 * Ansehen auf, eine zerrissene nicht — dort fehlt einfach ein Betrag, und
 * niemand weiss, warum.
 */
export function gruppiere(aufnahmen: Aufnahme[], optionen: Optionen = {}): Gruppe[] {
  const abstand = optionen.abstandSekunden ?? 0;
  const gruppen: Gruppe[] = [];

  let offen: {
    gruppe: Gruppe;
    letzte: Aufnahme;
    naechsteSeite: number | null;
    kennung: string | null;
  } | null = null;

  const abschliessen = () => {
    if (offen === null) return;
    const g = offen.gruppe;
    if (g.seitenErwartet !== null && g.dateien.length < g.seitenErwartet) {
      g.vollstaendig = false;
      g.befund =
        `Das Dokument kuendigt ${g.seitenErwartet} Seiten an, erfasst sind ${g.dateien.length}. ` +
        'Fehlende Seiten sind neu aufzunehmen; aus einem unvollständigen Dokument entsteht keine Kostenzeile.';
    }
    gruppen.push(g);
    offen = null;
  };

  for (const a of aufnahmen) {
    const angabe = seitenangabe(a.seitentext ?? null);

    // Eine Seitenangabe ist das starke Merkmal und schlaegt alles andere.
    if (angabe !== null) {
      const passtAnsOffene =
        offen !== null &&
        offen.gruppe.seitenErwartet === angabe.von &&
        offen.naechsteSeite === angabe.seite;

      if (passtAnsOffene && offen !== null) {
        offen.gruppe.dateien.push(a.name);
        offen.naechsteSeite = angabe.seite + 1;
        offen.letzte = a;
        if (angabe.seite === angabe.von) abschliessen();
        continue;
      }

      abschliessen();
      const gruppe: Gruppe = {
        dateien: [a.name],
        grund: 'seitenangabe',
        seitenErwartet: angabe.von,
        vollstaendig: true,
        befund: null,
      };
      if (angabe.seite !== 1) {
        gruppe.vollstaendig = false;
        gruppe.befund =
          `Auf dieser Aufnahme steht Seite ${angabe.seite} von ${angabe.von}, aber die Seiten davor ` +
          'fehlen. Entweder sind sie nicht aufgenommen worden oder sie stehen an anderer Stelle im Stapel.';
      }
      if (angabe.seite === angabe.von) {
        gruppen.push(gruppe);
        continue;
      }
      offen = { gruppe, letzte: a, naechsteSeite: angabe.seite + 1, kennung: kennung(a.seitentext ?? null) };
      continue;
    }

    const eigene = kennung(a.seitentext ?? null);

    // Zweites starkes Merkmal: dieselbe Rechnungsnummer wie das Blatt davor.
    // Ein mehrseitiger Beleg wiederholt sie, zwei verschiedene Belege haben
    // verschiedene.
    if (offen !== null && eigene !== null && offen.kennung !== null && eigene === offen.kennung) {
      offen.gruppe.dateien.push(a.name);
      offen.letzte = a;
      offen.naechsteSeite = null;
      if (offen.gruppe.grund === 'einzeln') offen.gruppe.grund = 'kennung';
      if (offen.gruppe.seitenErwartet !== null && offen.gruppe.dateien.length === offen.gruppe.seitenErwartet) {
        abschliessen();
      }
      continue;
    }

    // Eine andere Kennung als das Blatt davor ist ein sicherer Schnitt: hier
    // faengt ein neuer Beleg an, auch wenn die offene Gruppe noch Seiten
    // erwartet. Die fehlenden werden dann gemeldet.
    const andereKennung = offen !== null && eigene !== null && offen.kennung !== null && eigene !== offen.kennung;

    // Keine Kennung, aber eine offene Gruppe, die noch Seiten erwartet: das
    // Blatt gehoert vermutlich dazu und traegt seine Nummer nur nicht.
    if (
      !andereKennung && offen !== null && offen.gruppe.seitenErwartet !== null &&
      offen.gruppe.dateien.length < offen.gruppe.seitenErwartet
    ) {
      offen.gruppe.dateien.push(a.name);
      offen.naechsteSeite = null;
      offen.letzte = a;
      if (offen.gruppe.dateien.length === offen.gruppe.seitenErwartet) abschliessen();
      continue;
    }

    // Sonst bleibt nur der Abstand, und der ist nach der Messung schwach.
    // Standardmaessig aus.
    const luecke: number | null =
      offen === null ? null : sekunden(offen.letzte.aufnahmezeit, a.aufnahmezeit);
    if (
      !andereKennung && abstand > 0 && offen !== null && offen.gruppe.seitenErwartet === null &&
      luecke !== null && luecke <= abstand
    ) {
      offen.gruppe.dateien.push(a.name);
      offen.letzte = a;
      continue;
    }

    abschliessen();
    offen = {
      gruppe: {
        dateien: [a.name],
        grund: 'einzeln',
        seitenErwartet: null,
        vollstaendig: true,
        befund: null,
      },
      letzte: a,
      naechsteSeite: null,
      kennung: eigene,
    };
  }

  abschliessen();
  return gruppen;
}

// --- Blatt fuer Blatt, im Serverweg ------------------------------------------
//
// `gruppiere()` oben bekommt einen ganzen Stapel und zerlegt ihn. Der Server
// hat den Stapel nie: er liest ein Blatt je Anfrage (ADR 0079), und der
// Seitentext entsteht erst beim Lesen. Was er hat, ist das Dokument davor.
//
// Deshalb hier dieselbe Frage in der anderen Richtung: gehoert dieses eine
// Blatt an das Dokument, das gerade offen ist? Dieselben zwei starken Merkmale
// wie oben, dazu vier weitere, die am Mietvertrag vom 2026-09-11 gemessen
// sind — elf Blaetter ohne Rechnungsnummer, bei denen die Seitenangabe allein
// getragen haette, aber eben nur, weil dieser Vordruck eine fuehrt.
//
// **Im Zweifel wird getrennt.** Das ist die Entscheidung aus ADR 0058, und sie
// gilt hier schaerfer als bei `gruppiere()`: dort liegt der ganze Stapel vor
// und eine zu grosse Gruppe faellt beim Durchsehen auf, hier entscheidet ein
// Blatt allein und niemand sieht es nach. Ein falsch angeklebtes Blatt
// verschmilzt seine Werte mit einem fremden Dokument, und die Gegenrechnung
// addiert dann Betraege, die nichts miteinander zu tun haben.

/** Woran ein Blatt an das Dokument davor angeschlossen wurde. */
export type Anschlussgrund =
  /** "Seite 3 von 11", und drei ist die naechste erwartete. Das staerkste. */
  | 'seitenangabe'
  /** Dieselbe Rechnungs- oder Belegnummer wie das Dokument davor. */
  | 'kennung'
  /** Dieselbe Fusszeile, woertlich. Der Vordruck wiederholt sich auf jedem Blatt. */
  | 'fusszeile'
  /** Die Paragraphenfolge laeuft ueber die Blattgrenze weiter. */
  | 'gliederung'
  /** Der Satz bricht am Blattende ab und laeuft oben weiter. */
  | 'satzabbruch'
  /** Das Blatt traegt den Schluss eines Briefes, dessen Anfang davor steht. */
  | 'briefschluss'
  /**
   * Das Blatt ist die Zustimmungserklaerung zu dem Schreiben davor:
   * "Einverstanden" oder "Ich stimme ... zu", dazu Datum oder Unterschrift,
   * kurz und ohne eigene Anrede. ADR 0218.
   */
  | 'zustimmung'
  /**
   * Das Blatt traegt oben „Fortsetzung“ (`fortsetzungImKopf`). Es gilt vor der
   * Art, wie Seitenangabe und Kennung, und traegt nur, wo kein anderes
   * Merkmal traegt. ADR 0524.
   */
  | 'fortsetzung';

/** Warum ein Blatt ausdruecklich **nicht** angeschlossen wurde. */
export type Trenngrund =
  /** Das Blatt nennt eine andere Kennung. Sicherer Schnitt. */
  | 'andere_kennung'
  /**
   * Das Blatt ist nach seiner eigenen Einordnung eine andere Art von Dokument
   * als der Kopf, oder es ist eine erkannte Art und der Kopf keine. Ein
   * Mietvertrag setzt kein Schreiben fort und eine Mieterhoehung keinen
   * Mietvertrag. ADR 0218.
   */
  | 'andere_art'
  /**
   * Das Blatt nennt eine andere Wohnung. Ebenso sicherer Schnitt: je Wohnung
   * liegt eine eigene Abrechnung vor (ADR 0098).
   */
  | 'andere_wohnung'
  /** Das Blatt nennt sich selbst Seite 1. Ein Dokument faengt hier an. */
  | 'eigener_anfang'
  /** Fast derselbe Text wie das Blatt davor. Eine Kopie, keine zweite Seite. */
  | 'duplikat'
  /**
   * Die Seite, die dieses Blatt nennt, liegt im Dokument schon.
   *
   * Der Widerspruch, der in den gelockerten Arten an die Stelle von
   * `eigener_anfang` tritt: nicht mehr "das Blatt ist nicht das naechste",
   * sondern "dieser Platz ist besetzt". Zwei Blaetter, die beide Seite 4 von 11
   * sein wollen, gehoeren zu zwei Dokumenten. ADR 0115.
   */
  | 'seite_belegt'
  /** Kein Merkmal hat getragen. */
  | 'ohne_merkmal';

/**
 * Die Dokumentarten, in denen die Seitenangabe den Platz bestimmt statt ihn zu
 * bestaetigen.
 *
 * ADR 0115: "Im Zweifel wird getrennt" gilt weiter, aber nicht mehr fuer diese
 * beiden. Der Grund ist die Fehlerrichtung. Ein Mietvertrag ist ein Sperrfach —
 * aus ihm entsteht nie eine Kostenzeile (ADR 0083) —, und die eigene
 * Betriebskostenabrechnung ebenso (ADR 0098); ein zu gross geratenes Dokument
 * kostet dort Aufmerksamkeit und kein Geld. Bei einer Rechnung ist das anders,
 * und deshalb bleibt sie draussen.
 *
 * Die eigene Abrechnung ist ausserdem die Art mit dem schaerfsten Riegel
 * daneben: `andere_wohnung` trennt sechs Blaetter desselben Hauses zuverlaessig,
 * auch wenn die Seitenangabe sie zusammenfuehren wollte.
 */
export const GELOCKERTE_ARTEN = ['mietvertrag', 'eigene_abrechnung'] as const;

function istGelockert(art: string | null | undefined): boolean {
  return art !== null && art !== undefined
    && (GELOCKERTE_ARTEN as readonly string[]).includes(art);
}

/**
 * Ob eine Einordnung etwas darueber sagt, zu welchem Dokument ein Blatt gehoert.
 *
 * Nichts sagen `sonstiges` und `unlesbar` — sie sind das Eingestaendnis, keine
 * Art gefunden zu haben (ADR 0040) —, ein Wert, der gar keine Dokumentart ist,
 * und `informationsblatt`. Das letzte steht mit Absicht hier, obwohl es eine
 * Art ist: es ist das Fach fuer Text ohne Zahlungsaufforderung, und genau dort
 * landet ein Blatt, das fuer sich allein nichts ist. Die Zustimmungsseite eines
 * Erhoehungsschreibens wurde am 2026-09-11 so eingeordnet (ADR 0088, Kontext);
 * ohne diese Ausnahme risse die Regel unten genau den Fall ab, fuer den
 * `briefschluss` gebaut wurde.
 */
function sagtNichts(art: string | null | undefined): boolean {
  if (art === null || art === undefined || !istDokumentart(art)) return true;
  return VERZEICHNIS[art].kategorie === 'unklar' || art === 'informationsblatt';
}

/**
 * Verschieden benannte Arten, die trotzdem ein Dokument sein koennen: je Paar
 * die Art des Kopfes und die des Blattes dahinter. ADR 0218.
 *
 * - Die Rechnungsfamilie untereinander. Die zweite Seite einer Stromrechnung
 *   heisst fuer sich `abschlagsrechnung`, weil dort der neue Abschlag steht
 *   (gemessen am Bestand), und eine Abschlagsrechnung mit Verbrauchsseite
 *   umgekehrt `rechnung`. Weiter reicht die Familie nicht, bis ein weiteres
 *   Paar gemessen ist.
 * - Anlagen hinter einem Mietvertrag: ein Uebergabeprotokoll heisst fuer sich
 *   `leistungsnachweis`. Ein `informationsblatt` darf ohnehin ueberall hin
 *   (`sagtNichts`).
 *
 * Nie verwandt: Mietvertrag und Mietanpassung, in keiner Richtung — genau
 * dieses Paar hat am 2026-09-29 zwei fremde Dokumente verbunden.
 */
const VERWANDT: ReadonlyArray<readonly [kopf: string, blatt: string]> = [
  ['rechnung', 'abschlagsrechnung'],
  ['abschlagsrechnung', 'rechnung'],
  ['mietvertrag', 'leistungsnachweis'],
];

/**
 * Ob ein Blatt dieser Art ein Dokument jener Art fortsetzen kann.
 *
 * Vier Faelle, ADR 0218:
 *
 *   - Sagt die Einordnung des Blattes nichts, darf es an jeden Kopf. Seite 7
 *     eines Mietvertrags traegt fuer sich nichts, was sie als Mietvertrag
 *     ausweist, und eine Anlage ist oft `sonstiges`.
 *   - Ist das Blatt eine erkannte Art und der Kopf keine, nie. Am 2026-09-29
 *     hing so ein zehnseitiger Mietvertrag hinter einem einseitigen Schreiben
 *     und verschwand mit ihm.
 *   - Sind beide erkannt, bei derselben Art.
 *   - Und bei einem verwandten Paar (`VERWANDT`). Eine Mieterhoehung setzt
 *     keinen Mietvertrag fort, auch wenn beide in derselben Station liegen.
 *
 * Fehlt die Art des Blattes ganz (`undefined`), gilt der erste Fall: wer sie
 * nicht uebergibt, bekommt das Urteil ohne diese Probe.
 */
export function artenVertraeglich(
  kopfArt: string | null | undefined,
  blattArt: string | null | undefined,
): boolean {
  if (sagtNichts(blattArt)) return true;
  if (sagtNichts(kopfArt)) return false;
  if (kopfArt === blattArt) return true;
  return VERWANDT.some(([kopf, blatt]) => kopf === kopfArt && blatt === blattArt);
}

/** Das Dokument, an das angeschlossen werden soll. */
export type Offenes = {
  /** Die Seitentexte der bisherigen Blaetter, in Leserichtung. */
  seiten: string[];
  /** Wieviele Seiten das Dokument ankuendigt, aus seiner Seitenangabe. */
  seitenErwartet: number | null;
  /** Die Kennung des Dokuments, falls eine gelesen wurde. */
  kennung: string | null;
  /** Die Wohnung, die das Dokument nennt, falls eine gelesen wurde. */
  wohnung: string | null;
  /**
   * Die Dokumentart des Kopfes. Entscheidet, ob gelockert wird (ADR 0115).
   *
   * Fehlt sie, gilt die strenge Fassung. Das ist die sichere Seite: eine noch
   * nicht eingeordnete Art ist keine der beiden gelockerten.
   */
  art?: string | null;
  /**
   * Die **gedruckten** Seitenzahlen der bisherigen Blaetter, in derselben
   * Reihenfolge wie `seiten`. Null, wo ein Blatt keine nennt.
   *
   * Nicht abgelegt, sondern aus den Seitentexten zurueckgelesen. Eine eigene
   * Spalte daneben waere dieselbe Auskunft an einem zweiten Ort, und zwei Orte
   * fuer dieselbe Sache laufen auseinander.
   */
  gedruckt?: (number | null)[];
};

export type Anschluss = {
  anschluss: boolean;
  grund: Anschlussgrund | null;
  trenngrund: Trenngrund | null;
  /** Die Seitenzahl dieses Blattes, wenn das Blatt sie selbst nennt. */
  seite: number | null;
  /** Was dieses Blatt ankuendigt, wenn es eine Seitenangabe traegt. */
  seitenErwartet: number | null;
  /** Ein Satz fuer den Nutzer, wenn etwas auffaellt. Sonst null. */
  befund: string | null;
  /**
   * Das Blatt gehoert **vor** das Dokument, nicht dahinter.
   *
   * Dann wird umgehaengt: dieses Blatt wird der Kopf, der bisherige Kopf und
   * seine Geschwister haengen sich daran. ADR 0115, Frage 2.
   */
  vorne?: boolean;
};

const OHNE_ANSCHLUSS = (trenngrund: Trenngrund, seite: number | null = null): Anschluss => ({
  anschluss: false, grund: null, trenngrund, seite, seitenErwartet: null, befund: null,
});

/** Die letzte Zeile mit Inhalt, zum Vergleich normiert. */
function fusszeile(text: string): string | null {
  const zeilen = text.split('\n').map((z) => z.replace(/[|*#_`~]/g, '').trim()).filter((z) => z !== '');
  const letzte = zeilen[zeilen.length - 1];
  if (letzte === undefined) return null;
  // Eine Fusszeile traegt nur dann, wenn sie lang genug ist, um ein Vordruck zu
  // sein, und nicht bloss eine Zahl. "Seite 4 von 11" allein wuerde sonst zwei
  // verschiedene Vertraege desselben Verlags zusammenkleben.
  const ohneZahlen = letzte.replace(/[\d\s.,/-]/g, '');
  if (ohneZahlen.length < 20) return null;
  return letzte.toLowerCase().replace(/\s+/g, ' ');
}

// --- Kopf und Ueberschrift eines Blattes, ADR 0524 ---------------------------
//
// Am Stapel vom 2026-11-16 trugen die Folgeblaetter des Messdiensts oben
// „(Fortsetzung)“, und keine Regel kannte das Wort (Issue #1777). Umgekehrt
// hing ein Blatt mit eigener Ueberschrift nur ueber den gleichen Vordruck am
// Folgeblatt eines anderen Dokuments. Beides steht im Kopf des Blattes.

/** Die erste Seite eines Blattes: dort steht sein Kopf. */
function ersteSeite(text: string): string {
  const i = text.indexOf(SEITENWECHSEL);
  return i < 0 ? text : text.slice(0, i);
}

/** Wie viele Zeilen mit Inhalt oben als Kopf zaehlen. Gesetzt, wie in der Messung zu #1777. */
const KOPFZEILEN = 4;

/** Wie weit oben die Ueberschrift hoechstens anfaengt, in Zeilen mit Inhalt. Gesetzt. */
const UEBERSCHRIFT_BIS = 8;

/**
 * Eine Rautezeile, die einen Abschnitt anfaengt und kein Dokument: „§ 4
 * Betriebskosten“, „4. Mietzeit“. Ein Vertrag traegt solche auf jeder Seite,
 * und jede waere sonst eine eigene Ueberschrift.
 */
const GLIEDERUNG = /^#+\s*(?:[*_]+\s*)?(?:§|\d{1,2}\s*[.)](?!\d)|\(?[a-z]\)\s)/i;

/**
 * Eine Rautezeile aus einem einzigen kurzen Wort: meist das Zeichen des
 * Absenders („# Minol“), das die Texterkennung als Ueberschrift liest. Sie
 * steht auf jedem Blatt desselben Absenders und sagt nichts ueber das
 * Dokument. Zehn Buchstaben, damit „Mietvertrag“ noch zaehlt. Gesetzt.
 */
const ZEICHEN = /^#+\s*[*_]*\s*[\p{L}.&-]{1,9}\s*[*_]*\s*$/u;

/** „Fortsetzung“ als Wort, aber nicht der Verweis „Fortsetzung auf Seite 2“ am Fuss. */
const FORTSETZUNG = /(?<!\p{L})fortsetzung(?!\p{L})(?!\s+(?:auf|siehe|s\.|seite|blatt|folgt)\b)/iu;

/**
 * Ob das Blatt oben „Fortsetzung“ traegt: in den ersten vier Zeilen mit Inhalt
 * seiner ersten Seite. Rein. ADR 0524.
 */
export function fortsetzungImKopf(text: string | null): boolean {
  if (!text) return false;
  const zeilen = ersteSeite(text).split('\n').map((z) => z.replace(/[#*_|`]/g, '').trim()).filter((z) => z !== '');
  return FORTSETZUNG.test(zeilen.slice(0, KOPFZEILEN).join(' '));
}

/**
 * Die Ueberschrift eines Blattes, zum Vergleichen: die erste Zeile mit Raute
 * oben auf der ersten Seite, mit den Rautezeilen direkt darunter, klein, ohne
 * Ziffern, Satzzeichen und ohne das Wort „Fortsetzung“. Null ohne Raute, oder
 * wenn danach weniger als vier Buchstaben bleiben. Rein. ADR 0524.
 *
 * Nur Zeilen mit Raute: so markiert die Texterkennung eine Ueberschrift. Ohne
 * sie ist nicht zu sagen, welche Zeile eine ist, und dann gilt keine.
 */
export function ueberschrift(text: string | null): string | null {
  if (!text) return null;
  const zeilen = ersteSeite(text).split('\n').map((z) => z.trim()).filter((z) => /[\p{L}\d]/u.test(z));
  const erste = zeilen.slice(0, UEBERSCHRIFT_BIS).findIndex((z) => z.startsWith('#') && !GLIEDERUNG.test(z) && !ZEICHEN.test(z));
  if (erste < 0) return null;
  const teile: string[] = [];
  for (let i = erste; i < zeilen.length && zeilen[i].startsWith('#') && !GLIEDERUNG.test(zeilen[i]); i += 1) {
    teile.push(zeilen[i]);
  }
  const form = teile.join(' ').toLowerCase()
    .replace(/(?<!\p{L})fortsetzung(?!\p{L})/gu, ' ')
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return form.replace(/\s/g, '').length < 4 ? null : form;
}

/**
 * Ob `blatt` eine eigene Ueberschrift traegt: eine Ueberschrift, kein
 * „Fortsetzung“ im Kopf, und eine andere Ueberschrift als oben auf der letzten
 * Seite von `davor`. Rein. ADR 0524.
 */
export function eigeneUeberschrift(davor: string | null, blatt: string | null): boolean {
  const eigene = ueberschrift(blatt);
  if (eigene === null || fortsetzungImKopf(blatt)) return false;
  return ueberschrift(davor === null ? null : letzteSeite(davor)) !== eigene;
}

/**
 * Ob `blatt` nach einem Folgeblatt ein neues Dokument anfaengt: das Blatt
 * davor traegt „Fortsetzung“ im Kopf, dieses eine eigene Ueberschrift. Rein.
 * ADR 0524. Am Stapel vom 2026-11-16 hing so die „Information zur Abrechnung“
 * hinter der Fortsetzung der Gesamtabrechnung.
 */
export function neuerTitelNachFortsetzung(davor: string | null, blatt: string | null): boolean {
  return davor !== null && fortsetzungImKopf(letzteSeite(davor)) && eigeneUeberschrift(davor, blatt);
}

/** Ob zwei Blaetter dieselbe Ueberschrift tragen. Rein. ADR 0524. */
export function gleicheUeberschrift(davor: string | null, blatt: string | null): boolean {
  const a = ueberschrift(davor === null ? null : letzteSeite(davor));
  return a !== null && a === ueberschrift(blatt);
}

/** Die Paragraphennummern, die auf diesem Blatt eine Ueberschrift anfangen. */
function paragraphen(text: string): number[] {
  // Nur am Zeilenanfang, notfalls hinter Markdown-Rauten. Ein Verweis mitten
  // im Satz — "§ 545 BGB", "gemaess § 2 BetrKV" — zaehlt nicht: er nennt ein
  // Gesetz und nicht die Gliederung dieses Blattes.
  const treffer = [...text.matchAll(/^[#\s]*§\s*(\d{1,2})\b/gm)].map((t) => Number(t[1]));
  return treffer.filter((n) => Number.isInteger(n) && n >= 1 && n <= 99);
}

const ANREDE = /\b(sehr geehrte|sehr geehrter|guten tag|liebe[rn]?\s+(?:frau|herr))\b/i;

/**
 * Die Grussformel am Schluss eines Briefes.
 *
 * Bis zum 2026-09-29 stand hier auch "einverstanden". Das Wort steht in fast
 * jedem Mietvertragsvordruck ("... ausdruecklich einverstanden"), und damit
 * galt ein zehnseitiger Vertrag als Briefschluss des Schreibens davor
 * (Issue #460). Es ist kein Gruss, sondern Vertragstext.
 *
 * Die Schreibweisen sind die, die auf echten Schreiben stehen: "Mit
 * freundlichem Gruss", "Mit den besten Gruessen", mit ue und ss so gut wie mit
 * Umlaut und Eszett. Der fruehere Ausdruck endete mit `\b` hinter "gr" und traf
 * deshalb nur, wenn danach kein ASCII-Buchstabe kam (ADR 0115, Offene Punkte).
 */
const GRUSS = /\b(?:(?:mit\s+)?(?:den\s+)?(?:freundliche[mnr]?|beste[mn]?|herzliche[mn]?)\s+gr(?:ü|ue|u)(?:ß|ss)|hochachtungsvoll)/i;

/**
 * Wo im Text eines Blattes eine Seite endet und die naechste anfaengt.
 *
 * Eine Datei kann mehrere Seiten haben — ein PDF mit zehn —, und ihr Text
 * kommt hier als eine Zeichenkette an. Der Server setzt dieses Zeichen
 * zwischen die Seiten (`lib/server/dokument.ts`), damit sich die letzte Seite
 * wiederfinden laesst. Ein Text ohne dieses Zeichen ist eine Seite. Fuer alle
 * uebrigen Merkmale ist es Leerraum und aendert nichts.
 */
export const SEITENWECHSEL = '\f';

/** Die letzte Seite eines Textes, oder der ganze Text, wenn er nur eine hat. */
function letzteSeite(text: string): string {
  return text.slice(text.lastIndexOf(SEITENWECHSEL) + 1);
}

/**
 * Ob ein Text mit einem Brief schliesst: der Gruss steht auf seiner **letzten
 * Seite** und nicht irgendwo im ganzen Text.
 *
 * Das ist die Probe, ob ein Text wirklich ein Briefende traegt. Ein Gruss auf
 * Seite 6 eines zehnseitigen Vertrages zaehlt nicht mehr. Auf der letzten
 * Seite zaehlt er ueberall, nicht nur in ihren letzten Zeilen: die zweite
 * Seite eines Beitragsschreibens im Bestand traegt den Gruss oben und darunter
 * eine Tabelle, und eine engere Fassung haette genau diese echte Folgeseite
 * verloren (gemessen am 2026-09-29, ADR 0218).
 */
export function grussAufLetzterSeite(text: string | null): boolean {
  return text ? GRUSS.test(letzteSeite(text)) : false;
}

/** Die Zeilen mit Inhalt, ohne Markdown-Zeichen. Eine Tabellenlinie hat keinen. */
function inhaltszeilen(text: string): string[] {
  return text.split('\n')
    .map((z) => z.replace(/[|*#_`~]/g, '').trim())
    .filter((z) => /[\p{L}\d]/u.test(z));
}

/**
 * Wieviele Zeilen mit Inhalt am Textende zur Unterschrift zaehlen: der Gruss
 * und darunter Name, Firma oder eine Anlagenzeile. Auf den Schreiben vom
 * 2026-09-29 und der Zustimmungsseite vom 2026-09-11 stand der Gruss zwei bis
 * vier Zeilen vor dem Ende.
 */
const UNTERSCHRIFTZEILEN = 4;

/** Ob der Text auf eine Unterschrift endet: Gruss, darunter ein Name. */
function unterschriftAmEnde(text: string): boolean {
  return GRUSS.test(inhaltszeilen(text).slice(-UNTERSCHRIFTZEILEN).join('\n'));
}

/**
 * Die Zustimmung des Mieters unter einem Schreiben: eine Zeile, die mit
 * "Einverstanden" anfaengt, "Ich stimme ... zu" oder eine
 * Zustimmungserklaerung. Eng mit Absicht: "einverstanden" mitten im Satz —
 * "... ist der Mieter ausdruecklich einverstanden" — ist Vertragstext und
 * trifft hier nicht (Issue #460).
 */
const ZUSTIMMUNG = /^\s*einverstanden\b|\b(?:ich|wir)\s+stimmen?\b[^.\n]{0,120}?\bzu\b|\bzustimmungserkl/im;

/** Ein Datum oder eine Unterschriftzeile, wie sie unter einer Zustimmung steht. */
const DATUM_ODER_UNTERSCHRIFT = /\b\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}\b|\bdatum\b|\bunterschrift|_{5,}/i;

/**
 * Wie kurz eine Zustimmungsseite hoechstens ist, in Zeilen mit Inhalt. Die vom
 * 2026-09-11 hatte sechs; ein Vertrag hat auf jeder Seite mehr. Gesetzt.
 */
const ZUSTIMMUNG_HOECHSTENS = 15;

/**
 * Ob ein Blatt die Zustimmungsseite zu einem Schreiben ist: kurz, ohne eigene
 * Anrede, mit einer Zustimmung und einem Datum oder einer Unterschriftzeile.
 *
 * Bis zum 2026-09-29 hing eine solche Seite nur deshalb an ihrem Schreiben,
 * weil "einverstanden" als Gruss zaehlte — dasselbe Wort, das einen Vertrag an
 * ein fremdes Schreiben gehaengt hat. Seither ist es ein eigenes, enges
 * Merkmal (ADR 0218).
 */
function istZustimmungsseite(text: string): boolean {
  const zeilen = inhaltszeilen(text);
  return zeilen.length > 0 && zeilen.length <= ZUSTIMMUNG_HOECHSTENS
    && !ANREDE.test(text)
    && ZUSTIMMUNG.test(text.replace(/[|*#`~]/g, ''))
    && DATUM_ODER_UNTERSCHRIFT.test(text);
}

/**
 * Was am Rand eines Vordrucks steht und kein Satz ist.
 *
 * Verlagsvordrucke tragen am Rand eine Adresse im Netz und eine Seriennummer,
 * senkrecht gedruckt, und die Texterkennung stellt sie an den Anfang des
 * Textes. "www.verlag.example - Seriennummer: ..." faengt klein an und galt
 * damit als Satz, der mittendrin beginnt — so hing am 2026-09-29 eine
 * Mieterhoehung vor einem fremden Mietvertrag (Issue #460).
 */
const RANDAUFDRUCK = [
  // Eine Adresse im Netz am Zeilenanfang, mit oder ohne www.
  /^(?:https?:\/\/|www\.)/i,
  /^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:de|com|net|org|eu|at|ch|info)\b/i,
  // Die Nummer des Vordrucks.
  /\bserien(?:nummer|-?nr\b)/i,
  /^(?:formular|vordruck|bestell|artikel)[\s.-]*(?:nr\b|nummer)/i,
];

/** Wieviele Zeilen Randaufdruck am Textanfang hoechstens uebersprungen werden. */
const RANDZEILEN = 3;

/**
 * Ob der Text mitten im Satz aufhoert.
 *
 * Nicht, wenn er mit einem Gruss und der Unterschrift darunter schliesst: ein
 * Brief endet auf einen Namen, "Anna Meier" endet klein, und bis zum
 * 2026-09-29 galt deshalb jedes unterschriebene Schreiben als abgebrochener
 * Satz (Issue #460).
 */
function brichtAb(text: string): boolean {
  const ende = text.replace(/[|*#_`~]/g, '').trimEnd();
  if (ende === '') return false;
  if (unterschriftAmEnde(text)) return false;
  // Ein Trennstrich am Zeilenende ist der eindeutige Fall: "Zu-" / "Zurueck".
  if (/[a-zaeoeuess]-$/i.test(ende)) return true;
  return /[a-zäöüß,]$/.test(ende.slice(-1));
}

/**
 * Ob der Text mitten im Satz anfaengt.
 *
 * Ein Randaufdruck am Anfang zaehlt nicht mit: geprueft wird die erste Zeile
 * danach. Sonst wie bisher — die erste Zeile mit Zeichen entscheidet.
 */
function faengtMittendrinAn(text: string): boolean {
  const zeilen = text.replace(/[|*#_`~]/g, '').split('\n')
    .map((z) => z.trim()).filter((z) => z !== '');
  let i = 0;
  while (i < RANDZEILEN && i < zeilen.length && RANDAUFDRUCK.some((m) => m.test(zeilen[i]))) i += 1;
  return /^[a-zäöüß]/.test(zeilen[i] ?? '');
}

/** Wie aehnlich sich zwei Texte sind, als Anteil gemeinsamer Woerter. */
function aehnlichkeit(a: string, b: string): number {
  const worte = (t: string) => t.toLowerCase().match(/[a-zäöüß0-9]{4,}/g) ?? [];
  const x = worte(a);
  const y = new Set(worte(b));
  if (x.length < 20 || y.size < 20) return 0;
  const treffer = x.filter((w) => y.has(w)).length;
  return treffer / x.length;
}

/**
 * Gehoert dieses Blatt an das Dokument davor?
 *
 * `offenes` ist das Dokument, das gerade offen ist, `blatt` der erkannte Text
 * des neuen Blattes. Null heisst: kein Text, also nichts zu entscheiden.
 *
 * Ein Widerspruch schlaegt jedes Merkmal. Steht kein Widerspruch dagegen,
 * genuegt **ein** Merkmal — die Merkmale sind so geschnitten, dass jedes
 * einzelne fuer sich schon selten zufaellig zutrifft.
 *
 * `blattArt` ist die eigene Einordnung des Blattes aus dem ersten Durchgang.
 * Passt sie nicht zur Art des Kopfes (`artenVertraeglich`), tragen nur noch die
 * gedruckte Seitenangabe und dieselbe Kennung: sie sind Aussagen des Dokuments
 * ueber sich selbst, die Einordnung eines einzelnen Blattes dagegen eine
 * Vermutung ueber einen Ausschnitt. ADR 0218.
 */
export function gehoertDazu(
  offenes: Offenes,
  blatt: string | null,
  blattArt?: string | null,
): Anschluss {
  if (!blatt || blatt.trim() === '') return OHNE_ANSCHLUSS('ohne_merkmal');

  const davor = offenes.seiten[offenes.seiten.length - 1] ?? '';
  const angabe = seitenangabe(blatt);
  const eigene = kennung(blatt);

  // --- Widersprueche, die jedes Merkmal schlagen ----------------------------

  // Eine andere Kennung ist ein sicherer Schnitt, auch wenn die Fusszeile
  // dieselbe ist: zwei Rechnungen desselben Lieferanten sehen gleich aus.
  if (eigene !== null && offenes.kennung !== null && eigene !== offenes.kennung) {
    return OHNE_ANSCHLUSS('andere_kennung', angabe?.seite ?? null);
  }

  // Eine andere Wohnung ist derselbe sichere Schnitt, und er greift dort, wo
  // die Kennung fehlt: eine Betriebskostenabrechnung traegt keine
  // Rechnungsnummer. Sechs Blaetter desselben Hauses teilen sich Anschrift,
  // Kostenarten und Fusszeile und unterscheiden sich genau hier. ADR 0098.
  const eigeneWohnung = wohnungskennung(blatt);
  if (eigeneWohnung !== null && offenes.wohnung !== null && eigeneWohnung !== offenes.wohnung) {
    return OHNE_ANSCHLUSS('andere_wohnung', angabe?.seite ?? null);
  }

  // Ob fuer diese Art die Seitenangabe den Platz bestimmt statt ihn zu
  // bestaetigen. ADR 0115, Frage 1 und 3.
  const gelockert = istGelockert(offenes.art);
  const belegt = new Set((offenes.gedruckt ?? []).filter((n): n is number => n !== null));
  const passtZumDokument = angabe !== null && offenes.seitenErwartet === angabe.von;
  const platzFrei = angabe !== null && !belegt.has(angabe.seite);

  // Das Blatt nennt sich selbst Seite 1. Hier faengt ein Dokument an, und zwar
  // unabhaengig davon, was das Dokument davor noch erwartet.
  //
  // In den gelockerten Arten gilt das nur noch, wenn Seite 1 im offenen
  // Dokument schon liegt. Sonst ist dies die fehlende erste Seite, und sie
  // gehoert nach vorn — genau der Fall, in dem der Vermieter seinen Stapel von
  // unten nach oben ausgewaehlt hat. ADR 0115, Frage 2.
  if (angabe !== null && angabe.seite === 1) {
    if (!(gelockert && passtZumDokument && platzFrei)) {
      return { ...OHNE_ANSCHLUSS('eigener_anfang', 1), seitenErwartet: angabe.von };
    }
  }

  // Eine Kopie direkt neben dem Original ist keine zweite Seite. Der offene
  // Punkt aus ADR 0058, an IMG_9495/9496 benannt.
  if (aehnlichkeit(blatt, davor) >= 0.9) {
    return {
      ...OHNE_ANSCHLUSS('duplikat', angabe?.seite ?? null),
      befund: 'Diese Aufnahme trägt fast denselben Text wie die davor. Entweder ist es eine Kopie '
        + 'oder dieselbe Aufnahme zweimal; als zweite Seite wird sie nicht geführt.',
    };
  }

  // --- Merkmale, in der Reihenfolge ihrer Staerke ---------------------------

  const naechste = offenes.seiten.length + 1;

  if (angabe !== null) {
    const passt = offenes.seitenErwartet === angabe.von && angabe.seite === naechste;
    if (passt) {
      return {
        anschluss: true, grund: 'seitenangabe', trenngrund: null,
        seite: angabe.seite, seitenErwartet: angabe.von, befund: null,
      };
    }

    // Die gelockerte Fassung. Die Seitenangabe sagt, wo das Blatt hingehoert,
    // und das wird jetzt benutzt statt bestritten: kuendigt das Dokument
    // dieselbe Seitenzahl an und ist dieser Platz noch frei, kommt das Blatt
    // dorthin — auch wenn es nicht das naechste in der Ankunftsreihenfolge ist.
    // Genau daran zerfiel ein rueckwaerts hochgeladener Stapel in lauter
    // Einzelblaetter. ADR 0115.
    if (gelockert && passtZumDokument) {
      if (!platzFrei) {
        // Der Widerspruch, der hier an die Stelle des alten tritt. Zwei
        // Blaetter, die beide Seite 4 von 11 sein wollen, sind zwei Dokumente.
        return {
          ...OHNE_ANSCHLUSS('seite_belegt', angabe.seite),
          seitenErwartet: angabe.von,
          befund: `Auf dieser Aufnahme steht Seite ${angabe.seite} von ${angabe.von}, und diese `
            + 'Seite liegt im Dokument bereits. Entweder ist es eine zweite Aufnahme derselben '
            + 'Seite oder der Anfang eines weiteren Dokuments desselben Vordrucks.',
        };
      }
      // Kleiner als alles, was schon daliegt: das Blatt gehoert nach vorn, und
      // der bisherige Kopf haengt sich daran.
      const kleinsteBisher = belegt.size > 0 ? Math.min(...belegt) : Number.POSITIVE_INFINITY;
      return {
        anschluss: true, grund: 'seitenangabe', trenngrund: null,
        seite: angabe.seite, seitenErwartet: angabe.von, befund: null,
        vorne: angabe.seite < kleinsteBisher,
      };
    }

    // Die Seitenzahl laeuft weiter, nur das „von“ passt nicht, oder das
    // Dokument davor kuendigt keines an: dann entscheidet die gelesene Zahl
    // nicht allein (ADR 0524, Issue #1777). Am Vertrag vom 2026-11-16 stand
    // auf jedem Blatt „Seite x von 8“, gelesen waren 3, 6 und 9. Es gelten
    // dann die uebrigen Merkmale, als truege das Blatt keine Angabe.
    const zahlFolgt = angabe.seite === naechste;
    // Sonst bleibt es dabei: eine Seitenangabe, die nicht passt, ist selbst der
    // Widerspruch — das Blatt weiss, wo es hingehoert, und es ist nicht hier.
    if (!zahlFolgt) return {
      ...OHNE_ANSCHLUSS('eigener_anfang', angabe.seite),
      seitenErwartet: angabe.von,
      befund: offenes.seitenErwartet === null
        ? null
        : `Auf dieser Aufnahme steht Seite ${angabe.seite} von ${angabe.von}; erwartet war Seite `
          + `${naechste} von ${offenes.seitenErwartet}. Die Seiten dazwischen fehlen oder liegen anderswo.`,
    };
  }

  const merkmal = (grund: Anschlussgrund): Anschluss => ({
    anschluss: true, grund, trenngrund: null, seite: naechste, seitenErwartet: null, befund: null,
  });

  if (eigene !== null && offenes.kennung !== null && eigene === offenes.kennung) return merkmal('kennung');

  // Zwei Arten, die nicht zusammengehen, sind zwei Dokumente. Die Probe steht
  // hinter der Seitenangabe und der Kennung und vor allen uebrigen Merkmalen:
  // eine passende gedruckte Seitenzahl oder dieselbe Rechnungs- oder
  // Kundennummer setzt das Dokument fort, gleich wie ein einzelnes Blatt
  // eingeordnet wurde — die Unterschriftsseite eines Auftragsbelegs heisst fuer
  // sich `leistungsnachweis`, die zweite Seite einer Stromrechnung
  // `abschlagsrechnung` (gemessen am Bestand, ADR 0218). Satzabbruch,
  // Gliederung, Fusszeile, Briefschluss und Zustimmung sagen dagegen weniger als
  // zwei verschiedene Arten, und genau sie haben am 2026-09-29 fremde Dokumente
  // verbunden.
  //
  // „Fortsetzung“ oben auf dem Blatt gilt vor der Art (ADR 0524): am Stapel
  // vom 2026-11-16 las die Einordnung die Fortsetzung einer Gesamtabrechnung
  // als eigene Abrechnung, und die Regel trennte.
  const fortsetzung = fortsetzungImKopf(blatt);
  if (!artenVertraeglich(offenes.art, blattArt)) {
    return fortsetzung ? merkmal('fortsetzung') : OHNE_ANSCHLUSS('andere_art');
  }

  // Ein Blatt mit eigener Ueberschrift haengt nicht allein ueber den gleichen
  // Vordruck am Blatt davor (ADR 0524): der Messdienst druckt dieselbe
  // Fusszeile auf fast jedes Blatt.
  const fussDavor = fusszeile(davor);
  if (fussDavor !== null && fussDavor === fusszeile(blatt) && !eigeneUeberschrift(davor, blatt)) {
    return merkmal('fusszeile');
  }

  const davorPar = paragraphen(davor);
  const blattPar = paragraphen(blatt);
  if (davorPar.length > 0 && blattPar.length > 0) {
    const hoechsteDavor = Math.max(...davorPar);
    const niedrigsteHier = Math.min(...blattPar);
    // Fortlaufend heisst: das Blatt faengt da an, wo das davor aufgehoert hat,
    // oder eine Nummer spaeter. Faengt es bei 1 an, ist es ein neues Dokument.
    if (niedrigsteHier > 1 && niedrigsteHier >= hoechsteDavor && niedrigsteHier <= hoechsteDavor + 1) {
      return merkmal('gliederung');
    }
  }

  if (brichtAb(davor) && faengtMittendrinAn(blatt)) return merkmal('satzabbruch');

  // Ein Briefschluss ohne eigene Anrede gehoert an den Brief davor. Genau so
  // liegt die Zustimmungsseite eines Erhoehungsschreibens: Gruss, Unterschrift,
  // Datum — und kein "Sehr geehrte" mehr, weil das eine Blatt vorher stand.
  //
  // Seit ADR 0218 nur, wenn es wirklich ein Brief ist: der Gruss steht auf der
  // letzten Seite des Blattes und nicht irgendwo darin, und der Brief davor ist
  // noch offen. Ein Schreiben, das selbst schon mit einem Gruss schliesst, hat
  // keinen zweiten Schluss.
  if (grussAufLetzterSeite(blatt) && !ANREDE.test(blatt) && ANREDE.test(davor)
    && !grussAufLetzterSeite(davor)) {
    return merkmal('briefschluss');
  }

  // Die Zustimmungsseite ohne Gruss: "Einverstanden", Datum, Unterschrift, unter
  // einem Schreiben mit Anrede. Anders als beim Briefschluss darf das Schreiben
  // davor selbst schon geschlossen sein — die Zustimmung steht unter dem
  // fertigen Brief. ADR 0218.
  if (istZustimmungsseite(blatt) && ANREDE.test(davor)) return merkmal('zustimmung');

  // --- Derselbe Fluss, rueckwaerts gelesen ---------------------------------
  //
  // Alle Merkmale oben fragen dasselbe: laeuft der Text des Dokuments auf
  // diesem Blatt weiter. Sie fragen es aber nur in eine Richtung, und ein
  // Stapel, der verkehrt herum ankommt, beantwortet genau die andere: gehoert
  // dieses Blatt **vor** das Dokument.
  //
  // Zwei der Merkmale lassen sich ohne weiteres umdrehen, weil sie an einer
  // Kante haengen und nicht an einer Richtung — der abgebrochene Satz und die
  // fortlaufende Paragraphenfolge. Verglichen wird dann gegen das **erste**
  // Blatt des Dokuments statt gegen das letzte.
  //
  // Nur fuer die gelockerten Arten. Anderswo bleibt es bei einer Richtung.
  if (gelockert) {
    const erstes = offenes.seiten[0] ?? '';
    const vornAn = (grund: Anschlussgrund): Anschluss => ({
      anschluss: true, grund, trenngrund: null, seite: 1, seitenErwartet: null,
      befund: null, vorne: true,
    });

    if (brichtAb(blatt) && faengtMittendrinAn(erstes)) return vornAn('satzabbruch');

    const erstesPar = paragraphen(erstes);
    if (blattPar.length > 0 && erstesPar.length > 0) {
      const hoechsteHier = Math.max(...blattPar);
      const niedrigsteDort = Math.min(...erstesPar);
      if (niedrigsteDort > 1 && hoechsteHier <= niedrigsteDort && hoechsteHier >= niedrigsteDort - 1) {
        return vornAn('gliederung');
      }
    }

    // Ein Blatt mit Anrede vor einem Dokument, das mit einem Gruss aufhoert und
    // selbst keine Anrede traegt: der Briefkopf zu einem Schluss, der schon
    // dasteht.
    //
    // Seit ADR 0218 zaehlt der Gruss nur auf der letzten Seite des letzten
    // Blattes, und das neue Blatt darf nicht selbst schon mit einem Gruss
    // schliessen — dann ist es ein ganzer Brief und kein Briefkopf. Vorher trug
    // hier das "einverstanden" auf Seite 7 eines Mietvertrags.
    const letztes = offenes.seiten[offenes.seiten.length - 1] ?? '';
    if (ANREDE.test(blatt) && !grussAufLetzterSeite(blatt) && !ANREDE.test(erstes)
      && grussAufLetzterSeite(letztes)) {
      return vornAn('briefschluss');
    }
  }

  if (fortsetzung) return merkmal('fortsetzung');

  return OHNE_ANSCHLUSS('ohne_merkmal');
}

/**
 * Die einzelnen Merkmale, die `gehoertDazu` zu einem Urteil verbindet, fuer
 * sich abfragbar. Seit dem 2026-10-05 fuer die Signale je Grenze beim
 * Zusammenfuegen (ADR 0278): dort wird nicht geurteilt, sondern jedes Merkmal
 * einzeln gewichtet und dem Modell als Hinweis genannt. Dieselben Funktionen,
 * damit Urteil und Signal dasselbe meinen.
 */
export const MERKMALE = {
  kennungenJeArt,
  paragraphen,
  brichtAb,
  faengtMittendrinAn,
  fusszeile,
  istZustimmungsseite,
  hatAnrede: (text: string): boolean => ANREDE.test(text),
  fortsetzungImKopf,
  ueberschrift,
  eigeneUeberschrift,
  gleicheUeberschrift,
  neuerTitelNachFortsetzung,
} as const;
