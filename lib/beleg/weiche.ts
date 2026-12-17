// Welcher Fragebogen liest dieses Blatt?
//
// Warum es das gibt. Bis zum 2026-09-09 gab es die Frage nicht: jedes Blatt
// lief durch rechnung-schema.json, und dessen erste Frage war nebenbei "was
// fuer ein Dokument ist das". Das trug, solange es ein Schema gab. Mit dem
// zweiten (Messdienst, ADR 0056) und dem dritten (Mietvertrag, ADR 0072) war
// absehbar, dass es ein viertes gibt — und die Einordnung gehoert dann keinem
// von ihnen mehr.
//
// Seit ADR 0073 laeuft sie deshalb als eigener Durchgang mit
// einordnung-schema.json, und diese Datei sagt, was danach zu lesen ist.
//
// Dazu kommt eine zweite Quelle, die es vorher auch schon gab und die niemand
// benutzt hat: die Uploadstufe. Der Nutzer laedt Mietvertraege in der Stufe
// "Mietvertraege" hoch und Rechnungen in der Stufe "Rechnungen". Er hat also
// bereits gesagt, was kommt.
//
// Beides zusammenzubringen ist der ganze Zweck dieser Datei, und die
// wichtigste Regel dabei ist die dritte:
//
//   1. Die Stufe grenzt ein, sie bestimmt nicht. Vier Stufen stehen sechzehn
//      Arten gegenueber.
//   2. Die Einordnung bestimmt, welcher Fragebogen liest.
//   3. Widersprechen sich beide, wird das **nicht still aufgeloest**, in keine
//      Richtung. Es wird ein Befund und geht an den Vermieter. Dieselbe Linie
//      wie bei der Kostenartzuordnung (ADR 0015) und beim Pflichtschritt aus
//      ADR 0002.
//
// Reine Funktionen und reine Daten. Kein Netz, keine Uhr, kein Modell.

import {
  DOKUMENTARTEN, VERZEICHNIS, istDokumentart, type Dokumentart,
} from './feldverzeichnis.ts';
import type { Befund } from './pruefung.ts';

/**
 * Was der Nutzer beim Hochladen ueber das Blatt gesagt hat.
 *
 * Die vier Werte sind die Uploadstufen der Oberflaeche. Sie stehen hier noch
 * einmal, weil lib/ nichts aus app/ importiert — die Abhaengigkeit zeigt vom
 * Rand zum Kern und nicht umgekehrt. Dass beide Listen dieselben sind, haelt
 * ein Test fest; er darf beides importieren, dieser Code nicht.
 */
export type Vorauswahl =
  | 'mietvertrag'
  | 'betriebskostenabrechnung'
  | 'rechnung'
  | 'stammdaten';

export const VORAUSWAHLEN: Vorauswahl[] = [
  'mietvertrag', 'betriebskostenabrechnung', 'rechnung', 'stammdaten',
];

/** Die Fragebogen, die es gibt. Waechst mit jeder neuen Dokumentart. */
export type Schemaname =
  | 'einordnung'
  | 'rechnung'
  | 'messdienstabrechnung'
  | 'mietvertrag'
  | 'mietanpassung'
  | 'eigene_abrechnung';

/**
 * Die Fragebogen des **zweiten** Durchgangs.
 *
 * `einordnung` faellt heraus, und das ist keine Feinheit: sie ist der erste
 * Durchgang und fragt, was fuer ein Blatt vorliegt. Sie als zweiten auszugeben
 * hiesse, dieselbe Frage zweimal zu stellen. `schemaFuer` hat das nie getan;
 * bis zum 2026-09-11 stand es nur nicht im Typ. Siehe ADR 0073 und ADR 0083.
 */
export type Lesebogen = Exclude<Schemaname, 'einordnung'>;

/**
 * Welche Arten hinter einer Uploadstufe stehen koennen.
 *
 * Leere Liste heisst ausdruecklich **keine Eingrenzung** und nicht "keine
 * Art passt". Die Stufe `stammdaten` sagt das von sich selbst: welches
 * Dokument genau vorliegt, entscheidet dort die Erkennung und nicht der
 * Nutzer.
 */
export function erwarteteArten(vorauswahl: Vorauswahl): Dokumentart[] {
  switch (vorauswahl) {
    // Zum Vertrag gehoert, was ihn spaeter aendert: ein Erhoehungsschreiben
    // oder eine Anpassung der Vorauszahlung liegt im selben Ordner wie der
    // Vertrag, und der Vermieter legt beides in dieselbe Stufe. ADR 0085.
    case 'mietvertrag':
      return ['mietvertrag', 'mietanpassung'];

    // Nur die eigene, ausgehende Abrechnung an einen Mieter und ihr
    // Anschreiben. Bis zum 2026-10-01 standen hier auch Messdienstpaket und
    // Rechnung, weil alle drei im Alltag "Betriebskostenabrechnung" heissen;
    // seit ADR 0245 gehoert alles, was Kosten in Rechnung stellt, unter
    // "Rechnungen". Was hier trotzdem als Kostenart gelesen wird, ist ein
    // Vorschlag (`istKostenbeleg`, `artUngeklaert`).
    case 'betriebskostenabrechnung':
      return ['eigene_abrechnung', 'informationsblatt'];

    // Alles, was dem Vermieter Kosten in Rechnung stellt: die
    // Hausgeldabrechnung als Rechnung mit eigenem Namen (ADR 0242), das
    // Messdienstpaket seit ADR 0245.
    case 'rechnung':
      return [
        'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag', 'mahnung',
        'messdienstabrechnung', 'hausgeldabrechnung',
      ];

    case 'stammdaten':
      return [];
  }
}

/**
 * Mit welchem Fragebogen diese Art zu lesen ist.
 *
 * Null heisst: kein zweiter Durchgang. Entweder steht nichts drauf, was zu
 * lesen waere, oder das Blatt ist nicht zu entziffern. Ein zweiter Aufruf
 * kostet Geld und braechte nichts.
 */
export function schemaFuer(art: Dokumentart): Lesebogen | null {
  if (art === 'messdienstabrechnung') return 'messdienstabrechnung';
  if (art === 'mietvertrag') return 'mietvertrag';
  if (art === 'mietanpassung') return 'mietanpassung';
  // Die eigene Abrechnung ist ein Sperrfach mit eigenem Fragebogen, und dieser
  // Zweig steht deshalb VOR der Sperrfachpruefung unten. Das ist kein
  // Durchbrechen der Sperre: die Kategorie steuert, ob aus dem Blatt Geld
  // werden darf, und nicht, ob es gelesen wird. `istKostenbeleg` fragt die
  // Kategorie und bleibt unberuehrt. Siehe ADR 0098.
  if (art === 'eigene_abrechnung') return 'eigene_abrechnung';

  // sonstiges und unlesbar: es ist nichts zu behaupten. Bei einem unlesbaren
  // Blatt hilft ein zweiter Blick nicht, es hilft eine neue Aufnahme.
  if (VERZEICHNIS[art].kategorie === 'unklar') return null;

  // Die uebrigen Sperrfaecher tragen keine Pflichtfelder. Sie werden erkannt,
  // abgelegt und nicht weiter gelesen — aus ihnen darf ohnehin nie eine
  // Kostenzeile entstehen. Bekommt eines von ihnen spaeter eine Feldliste,
  // bekommt es hier einen eigenen Fragebogen, so wie der Mietvertrag.
  if (VERZEICHNIS[art].kategorie === 'sperrfach') return null;

  // Alles, was Kosten traegt, und die Blaetter ohne Geld: sie brauchen
  // Lieferant und Datum, und die liest das Rechnungsschema.
  return 'rechnung';
}

/**
 * Mit welchem Fragebogen ein Blatt dieser Stufe vermutlich zu lesen ist,
 * bevor die Einordnung es sagt. ADR 0444.
 *
 * Die erste Art, die die Stufe erwartet: der Mietvertrag in der Station
 * Mietvertraege, die eigene Abrechnung in der Station
 * Betriebskostenabrechnungen, die Rechnung in der Station Rechnungen.
 * `stammdaten` grenzt nichts ein und vermutet deshalb nichts.
 *
 * Eine Vermutung und nie eine Weiche: gelesen wird, was die Einordnung sagt.
 * Stimmt die Vermutung nicht, ist der vorgezogene Aufruf verworfen.
 */
export function vermuteterBogen(vorauswahl: Vorauswahl | null): Lesebogen | null {
  if (vorauswahl === null) return null;
  const erste = erwarteteArten(vorauswahl)[0];
  return erste === undefined ? null : schemaFuer(erste);
}

/** Die Fragebogen des zweiten Durchgangs als Liste, fuer die Pruefung einer abgelegten Form. */
const LESEBOEGEN: readonly Lesebogen[] = [
  'rechnung', 'messdienstabrechnung', 'mietvertrag', 'mietanpassung', 'eigene_abrechnung',
];

/**
 * Mit welchem Fragebogen eine abgelegte Lesung entstanden ist.
 *
 * Abgelesen an der Form ihres geprueften Vorschlags (`vorschlag.form`), die
 * denselben Namen traegt wie der Fragebogen (ADR 0083). Null heisst: kein
 * zweiter Durchgang — ein Blatt, das nur eingeordnet wurde, oder ein
 * Fehlversuch.
 */
export function bogenDerLesung(vorschlag: unknown): Lesebogen | null {
  const form = (vorschlag as { form?: unknown } | null | undefined)?.form;
  return typeof form === 'string' && (LESEBOEGEN as readonly string[]).includes(form)
    ? form as Lesebogen : null;
}

/**
 * Mit welchem Fragebogen ein Dokument neu zu lesen ist, nachdem seine Art
 * bestaetigt oder die Bestaetigung zurueckgenommen wurde. ADR 0234, Punkt 4.
 *
 * Genau dann, wenn die geltende Art einen Fragebogen hat und er ein anderer
 * ist als der, mit dem die juengste fehlerfreie Lesung entstanden ist
 * (`bisher`). Derselbe Fragebogen — `rechnung` und `abschlagsrechnung` — oder
 * gar keiner — `sonstiges`, ein Sperrfach ohne Feldliste — heisst: nichts zu
 * lesen. Null ist diese Antwort.
 */
export function neuZuLesenMit(art: Dokumentart | null, bisher: Lesebogen | null): Lesebogen | null {
  if (art === null) return null;
  const bogen = schemaFuer(art);
  return bogen !== null && bogen !== bisher ? bogen : null;
}

/** Nur fuer Befundtexte. Dieselben Worte wie in der Oberflaeche. */
const VORAUSWAHL_TEXT: Record<Vorauswahl, string> = {
  mietvertrag: 'Mietvertrag',
  betriebskostenabrechnung: 'Betriebskostenabrechnung',
  rechnung: 'Rechnung',
  stammdaten: 'Dokument zum Objekt',
};

export type Weichenstellung = {
  /** Was nun zu lesen ist. Null heisst: fertig, kein zweiter Durchgang. */
  schema: Lesebogen | null;
  /** Die Art, auf die die Weiche gestellt hat. */
  art: Dokumentart | null;
  /**
   * Ob die Uploadstufe etwas anderes erwartet hat als gelesen wurde.
   *
   * Das ist keine Fehlermeldung. Es kann heissen, dass der Nutzer eine Datei
   * in die falsche Stufe gelegt hat, oder dass die Einordnung danebenlag.
   * Welches von beidem, entscheidet niemand hier.
   */
  widerspruch: boolean;
  befunde: Befund[];
};

/**
 * Stellt die Weiche nach dem ersten Durchgang.
 *
 * `gelesen` ist die Antwort der Einordnung, `vorauswahl` das, was die
 * Uploadstufe gesagt hat — null, wenn sie nichts gesagt hat.
 */
export function stelleWeiche(
  gelesen: string | null,
  vorauswahl: Vorauswahl | null,
): Weichenstellung {
  const befunde: Befund[] = [];

  if (!istDokumentart(gelesen)) {
    befunde.push({
      feld: 'dokumentart',
      gewicht: 'schwer',
      text: gelesen === null
        ? 'Die Einordnung hat keine Dokumentart genannt. Das Dokument wird nicht weiter gelesen.'
        : `Die Einordnung nennt "${gelesen}", und das ist keine bekannte Dokumentart.`,
    });
    return { schema: null, art: null, widerspruch: false, befunde };
  }

  const erwartet = vorauswahl === null ? [] : erwarteteArten(vorauswahl);

  // sonstiges und unlesbar sind keine Behauptung ueber die Art, sondern das
  // Eingestaendnis, keine gefunden zu haben. Sie widersprechen der Stufe
  // deshalb nicht. Sie als Widerspruch zu melden hiesse dem Vermieter sagen,
  // die Datei liege womoeglich in der falschen Stufe — und das stimmt hier
  // gerade nicht. Was er sehen muss, steht ohnehin schon in der
  // Vollstaendigkeitspruefung: neu aufnehmen, mit mehr Licht.
  const bekenntnis = VERZEICHNIS[gelesen].kategorie === 'unklar';
  const widerspruch = !bekenntnis && erwartet.length > 0 && !erwartet.includes(gelesen);

  if (widerspruch) {
    // Gelesen wird trotzdem, und zwar nach dem, was auf dem Blatt steht. Die
    // Stufe ist eine Angabe des Nutzers ueber einen Stapel, die Einordnung
    // eine ueber dieses eine Blatt. Aber der Befund geht mit.
    befunde.push({
      feld: 'dokumentart',
      gewicht: 'leicht',
      text: `Hochgeladen unter "${VORAUSWAHL_TEXT[vorauswahl as Vorauswahl]}", gelesen als `
        + `${VERZEICHNIS[gelesen].was.toLowerCase()}. `
        + 'Entweder liegt die Datei in der falschen Stufe, oder die Einordnung hat sich vertan.',
    });
  }

  const schema = schemaFuer(gelesen);

  // Ein Sperrfach ohne zweiten Fragebogen wird erkannt und dann nicht weiter
  // gelesen. Ohne diesen Satz erfaehrt das niemand: es laeuft keine
  // Vollstaendigkeitspruefung mehr, die ihn sagen koennte, und der Vermieter
  // sieht eine Datei, die abgelegt ist und aus der nichts entsteht.
  //
  // Der haeufigste Fall ist die eigene ausgehende Abrechnung in der Stufe
  // "Betriebskostenabrechnung". Sie ist dort **richtig** abgelegt — die Stufe
  // heisst ja so — und erzeugt deshalb keinen Widerspruch. Trotzdem entsteht
  // aus ihr nie eine Kostenzeile, und das ist genau der Fall, in dem die
  // Betraege doppelt gezaehlt wuerden. Neun der 124 Aufnahmen des Gruenders
  // waren solche Blaetter. Siehe ADR 0040 und ADR 0073.
  if (schema === null && VERZEICHNIS[gelesen].kategorie === 'sperrfach') {
    befunde.push({
      feld: 'dokumentart',
      gewicht: 'leicht',
      // Wortgleich mit pruefeVollstaendigkeit(): derselbe Sachverhalt soll im
      // Produkt nicht in zwei Formulierungen auftauchen.
      text: sperrfachSatz(gelesen),
    });
  }

  return { schema, art: gelesen, widerspruch, befunde };
}

/**
 * Der Satz zu einem Sperrfach: aus diesem Blatt entsteht keine Kostenzeile.
 *
 * Ausgefuehrt, weil ihn seit ADR 0234 eine zweite Stelle braucht: wer eine
 * Datei aus einem Sperrfach in eine Art bestaetigt, die Kosten traegt, tut das
 * mit genau diesem Satz vor Augen (`sperrfach_verlassen`).
 */
export function sperrfachSatz(art: Dokumentart): string {
  return `${VERZEICHNIS[art].was}. Das Dokument ist abgelegt und eingeordnet. `
    + 'Daraus entsteht keine Kostenzeile, auch wenn Beträge darauf stehen.';
}

/** Ob dieser Wert eine Uploadstufe ist. Fuer die Route, die ihn entgegennimmt. */
export function istVorauswahl(wert: string | null | undefined): wert is Vorauswahl {
  return typeof wert === 'string' && (VORAUSWAHLEN as string[]).includes(wert);
}

/**
 * Jede Art, die von keiner Stufe erwartet wird.
 *
 * Nicht fuer den Betrieb, sondern fuer den Test: er soll sagen koennen, was
 * ueber die vier Stufen ueberhaupt nicht hereinkommt. Heute sind das die
 * Blaetter ohne Geld, die eigene Notiz und die beiden unklaren Faelle. Sie
 * kommen ueber die Stufe `stammdaten` herein, die nichts eingrenzt.
 */
export function ohneStufe(): Dokumentart[] {
  const erwartet = new Set(VORAUSWAHLEN.flatMap((v) => erwarteteArten(v)));
  return DOKUMENTARTEN.filter((a) => !erwartet.has(a));
}
