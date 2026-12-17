// Wo auf dem Bild steht das, was gelesen wurde?
//
// Warum es das gibt. `verankerung.ts` sagt, an welcher **Zeichenstelle** des
// Seitentextes ein Feld steht und wie sicher die Woerter dort gelesen wurden.
// Das genuegt fuer eine Marke neben einer Zahl, aber nicht fuer einen Rahmen
// auf dem Blatt: Zeichen haben keine Bildpunkte.
//
// Die Bildpunkte stehen woanders. Die Antwort des Anbieters fuehrt je Seite
// `blocks` mit `topLeftX`, `topLeftY`, `bottomRightX`, `bottomRightY` und dazu
// `dimensions` mit `width`, `height` und `dpi`. Bis heute wurde davon nichts
// gelesen — der Typ `Seite` in verankerung.ts nimmt ausdruecklich nur
// `markdown` und `confidenceScores`.
//
// Diese Datei schliesst die Luecke, und sie tut es ueber denselben
// Zeichenvergleich: **ein Block traegt seinen eigenen Text**. Wird er im
// Seitentext wiedergefunden, hat auch er einen Zeichenbereich, und der Block,
// dessen Bereich den des Feldes ueberdeckt, ist der gesuchte. Kein Modell,
// keine Heuristik ueber Abstaende — Regel 3 bleibt unberuehrt.
//
// **Es zaehlt das Minimum, nie der Durchschnitt.** Gemessen wird je Wort,
// und seit ADR 0285 ueber die **Zeile** des Feldes: sobald ein einziges Wort
// von Beschriftung oder Wert schwach gelesen ist, gilt der Wert als schwach.
// Eine einzige verlesene Ziffer ist der ganze Schaden, und ein Mittel ueber
// zwoelf klare Woerter deckt sie zu (Issue #40). Bis zum 2026-10-05 war es der
// ganze Block; eine Tabelle ist aber ein Block, und ein schwaches Wort in
// einer Zeile machte jeden Betrag der Tabelle schwach (Issue #656).
//
// **Eine Schwelle steht hier nicht.** Ab welchem Wert ein Block als schwach
// gilt, ist seit ADR 0037 offen und wird in der Oberflaeche gezogen, an genau
// einer Stelle. Diese Datei liefert die Zahl und faellt kein Urteil.
//
// Reine Funktionen, kein Netz, keine Uhr. Siehe ADR 0092.

import { dreheKasten, vertauschtSeiten, type Ausrichtung, type Kasten } from './ausrichtung.ts';
import {
  alleVerankerungen, feldsuchen, sicherheitDerZeile, stelleImBereich, verankere, verankereBetrag, verankereMitFolgezeile, verankereSelbst,
  verankereSuche, verankereUnscharf,
  type Seite, type Stuetze, type Verankerung, type Wort,
} from './verankerung.ts';
import type { Lesebogen } from './weiche.ts';

/**
 * Ein Block aus der Anbieterantwort.
 *
 * Die Feldnamen stammen aus einer echten Antwort von mistral-ocr-4-1 und nicht
 * aus der Dokumentation. Alles ist freiwillig: bei Koernung `word` traegt der
 * Block **keine** eigene Konfidenz mehr, und ein Block ohne Kasten kommt vor.
 */
export type Block = {
  topLeftX?: number;
  topLeftY?: number;
  bottomRightX?: number;
  bottomRightY?: number;
  /** Der Text des Blockes. Ueber ihn laeuft die Zuordnung. */
  content?: string;
  /** `text`, `table`, `picture`. Geht unveraendert mit. */
  type?: string;
};

/** Die Masse der gelesenen Seite, in Bildpunkten der gespeicherten Datei. */
export type Seitenmasse = {
  width?: number;
  height?: number;
  dpi?: number;
};

/** Eine Seite der Anbieterantwort, diesmal mit Kaesten. */
export type Blockseite = Seite & {
  blocks?: Block[];
  dimensions?: Seitenmasse;
};

/**
 * Eine Seite eines Dokuments, mit allem, was sie zum Anzeigen braucht.
 *
 * Ein Dokument besteht nach ADR 0088 aus mehreren Belegen, und jeder Beleg ist
 * eine Datei mit einer eigenen Ausrichtung. Ein PDF kann daneben selbst
 * mehrere Seiten haben. Deshalb steht hier beides: der Beleg, aus dem die
 * Seite kommt, und ihre laufende Nummer im ganzen Dokument.
 */
export type Dokumentseite = {
  /** Die laufende Nummer im ganzen Dokument, ab 1. */
  nummer: number;
  /** Der Beleg, aus dessen Datei diese Seite kommt. */
  beleg_id: string;
  /**
   * Die EXIF-Ausrichtung der Datei, 1 bis 8.
   *
   * Sie entscheidet, ob die Kaesten gedreht werden muessen: der Anbieter meldet
   * sie im gespeicherten Rahmen, der Browser zeigt das Bild gedreht.
   */
  ausrichtung: Ausrichtung;
  inhalt: Blockseite;
};

/**
 * Ein Kasten in **Prozent der angezeigten Seite**, 0 bis 100.
 *
 * Prozent und nicht Bildpunkte, aus zwei Gruenden. Erstens ist die
 * Anzeigegroesse im Browser eine andere als die der Datei, und zweitens rechnet
 * die Oberflaeche nie (ADR 0045): `left: ${links}%` ist eine Zuweisung und
 * keine Rechnung.
 */
export type Kastenanteil = {
  links: number;
  oben: number;
  breite: number;
  hoehe: number;
};

/** Wo ein gelesenes Feld auf dem Blatt steht. */
export type Fundstelle = {
  /** Die laufende Nummer der Seite im Dokument, ab 1. */
  seite: number;
  /** Der Beleg, aus dessen Datei diese Seite kommt. */
  beleg_id: string;
  /** Der Kasten des Blockes, schon aufgerichtet und in Prozent. */
  kasten: Kastenanteil;
  /**
   * Die kleinste Wortsicherheit **in der Zeile des Feldes**: Beschriftung und
   * Wert, so weit der Block reicht, der die Stelle traegt. ADR 0285. Traegt
   * die Zeile keine Beschriftung (nur der Wert steht darin), die kleinste im
   * ganzen Block, wie vorher (ADR 0285, Punkt 1a).
   *
   * Das ist die Zahl, um die es geht. Ein sauber gelesener Betrag neben einer
   * verlesenen Beschriftung gehoert angesehen, also zaehlt die Beschriftung
   * mit. Bis zum 2026-10-05 war es das Minimum ueber den **ganzen Block**
   * (ADR 0092, ADR 0213 Punkt 9), und eine Tabelle ist ein Block: ein
   * schwaches Wort in einer Zeile machte jeden Betrag der Tabelle schwach.
   *
   * Null heisst keine Aussage: es lagen keine Wortsicherheiten darueber.
   */
  sicherheit: number | null;
  /** Wieviele Woerter in diese Sicherheit eingehen. */
  woerter: number;
  /** Der Text des Blockes, unveraendert wie der Anbieter ihn gemeldet hat. */
  text: string;
  /** `text`, `table`, `picture` — was der Anbieter ueber den Block sagt. */
  art: string | null;
};

/** Ein Block mit seinem Zeichenbereich im Seitentext. */
type Blockbereich = {
  von: number;
  bis: number;
  block: Block;
  anker: Verankerung;
};

/** Auf zwei Nachkommastellen. Bei 4000 Bildpunkten sind das 0,4 Punkte. */
function gerundet(wert: number): number {
  return Math.round(wert * 100) / 100;
}

function woerterVon(seite: Blockseite): Wort[] {
  return seite.confidenceScores?.wordConfidenceScores ?? [];
}

/**
 * Die Zeichenbereiche aller Bloecke einer Seite.
 *
 * Gesucht wird der Blocktext im Seitentext, mit derselben Suche, die auch
 * die Felder sucht. Ein Block ohne Text oder ohne Kasten faellt heraus: er
 * kann nichts umrahmen.
 *
 * **Jeder Block bekommt sein eigenes Vorkommen.** Der Anbieter nennt die
 * Bloecke in Lesereihenfolge, und in derselben Reihenfolge steht ihr Text im
 * Seitentext. Ein Block nimmt deshalb das erste Vorkommen seines Textes hinter
 * dem Anfang des vorigen Blockes. Bis zum 2026-09-29 nahm jeder das
 * schlechteste Vorkommen, und vier Bloecke "(Vor- und Zuname)" lagen auf
 * derselben Stelle (Issue #471). Findet sich hinter dem vorigen kein
 * Vorkommen, etwa bei einem Randtext, der ausser der Reihe gemeldet wird,
 * bleibt es beim schlechtesten, und die Reihenfolge laeuft vom vorigen weiter.
 */
export function blockbereiche(seite: Blockseite): Blockbereich[] {
  const text = seite.markdown ?? '';
  const woerter = woerterVon(seite);
  const gefunden: Blockbereich[] = [];
  let vorigerAnfang = -1;

  for (const block of seite.blocks ?? []) {
    if (typeof block.topLeftX !== 'number' || typeof block.topLeftY !== 'number') continue;
    if (typeof block.bottomRightX !== 'number' || typeof block.bottomRightY !== 'number') continue;
    if (typeof block.content !== 'string' || block.content.trim() === '') continue;

    const vorkommen = alleVerankerungen(text, woerter, block.content);
    const derReiheNach = vorkommen.find((v) => (v.von as number) > vorigerAnfang);
    const anker = derReiheNach ?? verankere(text, woerter, block.content);
    if (!anker.gefunden || anker.von === null || anker.bis === null) continue;
    if (derReiheNach) vorigerAnfang = anker.von;
    gefunden.push({ von: anker.von, bis: anker.bis, block, anker });
  }

  return gefunden;
}

/** Der Block mit der groessten Ueberdeckung; bei Gleichstand der engere. */
function groessteDeckung(bereiche: Blockbereich[], von: number, bis: number): Blockbereich | null {
  let bester: Blockbereich | null = null;
  let besteDeckung = 0;

  for (const b of bereiche) {
    const deckung = Math.min(bis, b.bis) - Math.max(von, b.von);
    if (deckung <= 0) continue;
    if (bester === null || deckung > besteDeckung) {
      bester = b;
      besteDeckung = deckung;
      continue;
    }
    if (deckung === besteDeckung && b.bis - b.von < bester.bis - bester.von) bester = b;
  }

  return bester;
}

/**
 * Der Block, der diesen Zeichenbereich traegt.
 *
 * **Zuerst der Block, der den Wert enthaelt.** `wert` ist die Stelle des
 * gelesenen Wertes innerhalb des Ausschnitts (`stelleImBereich`). Der
 * Ausschnitt des Modells ist oft laenger als der Wert: beim Vermieter reichte
 * er am 2026-09-29 vom Namen bis zur Anschrift darunter, und die Anschrift
 * deckte mehr Zeichen als der Name (37 gegen 31). Nach der groessten
 * Ueberdeckung allein lag der Rahmen deshalb auf der Strasse. ADR 0219.
 *
 * Ohne Wertstelle, oder wenn kein Block sie deckt, gilt die groesste
 * Ueberdeckung des ganzen Ausschnitts. Bei gleicher Ueberdeckung gewinnt der
 * **kleinere** Block: eine Tabelle und eine Zelle darin koennen beide passen,
 * und der engere Kasten sagt mehr.
 *
 * Null heisst: kein Block deckt die Stelle. Das kommt vor, wenn der Anbieter
 * keine Kaesten geliefert hat oder der Block seinen eigenen Text nicht
 * wiederfindet — und es wird dann ehrlich als "kein Rahmen" gemeldet und nicht
 * durch den naechstgelegenen ersetzt.
 */
export function blockZu(
  bereiche: Blockbereich[],
  von: number,
  bis: number,
  wert: { von: number; bis: number } | null = null,
): Blockbereich | null {
  const amWert = wert === null ? null : groessteDeckung(bereiche, wert.von, wert.bis);
  return amWert ?? groessteDeckung(bereiche, von, bis);
}

/**
 * Rechnet einen Kasten in Prozent der **angezeigten** Seite um.
 *
 * Zwei Schritte, und der erste wird gern vergessen. Ein iPhone speichert ein
 * Hochformatfoto quer und legt die Drehung nur als EXIF-Angabe dazu; der Leser
 * hat die Bildpunkte des gespeicherten Rahmens gesehen, der Browser dreht beim
 * Anzeigen. Bei 113 von 124 Aufnahmen aus dem Bestand ist das so. Ohne
 * `dreheKasten` laegen die Rahmen um 90 Grad verdreht und zusammengedrueckt
 * ueber dem Bild.
 */
export function anteilVon(
  kasten: Kasten,
  masse: Seitenmasse,
  ausrichtung: Ausrichtung,
): Kastenanteil | null {
  const breite = masse.width;
  const hoehe = masse.height;
  if (typeof breite !== 'number' || typeof hoehe !== 'number') return null;
  if (breite <= 0 || hoehe <= 0) return null;

  const gedreht = dreheKasten(kasten, breite, hoehe, ausrichtung);
  const anzeigeBreite = vertauschtSeiten(ausrichtung) ? hoehe : breite;
  const anzeigeHoehe = vertauschtSeiten(ausrichtung) ? breite : hoehe;

  return {
    links: gerundet((gedreht.x1 / anzeigeBreite) * 100),
    oben: gerundet((gedreht.y1 / anzeigeHoehe) * 100),
    breite: gerundet(((gedreht.x2 - gedreht.x1) / anzeigeBreite) * 100),
    hoehe: gerundet(((gedreht.y2 - gedreht.y1) / anzeigeHoehe) * 100),
  };
}

/** Die angezeigten Masse einer Seite, nach dem Aufrichten. */
export function anzeigemasse(
  masse: Seitenmasse | undefined,
  ausrichtung: Ausrichtung,
): { breite: number; hoehe: number } | null {
  const breite = masse?.width;
  const hoehe = masse?.height;
  if (typeof breite !== 'number' || typeof hoehe !== 'number') return null;
  return vertauschtSeiten(ausrichtung)
    ? { breite: hoehe, hoehe: breite }
    : { breite, hoehe };
}

/**
 * Wohin der Rahmen eines Feldes zeigt, wenn sein Ausschnitt mehrmals im
 * Dokument steht (Issue #1240, Lasse 2026-10-26). Bis dahin zeigte er auf das
 * am schwaechsten gelesene Vorkommen der ersten Seite, auf der es stand: fuer
 * die Sicherheit richtig, fuer den Ort zufaellig, und manchmal auf ein
 * mitgeschicktes Schreiben.
 *
 * Mit einer Ortswahl gilt, der Reihe nach:
 * 1. das erste Vorkommen, in dessen Zeile die Beschriftung des Feldes steht
 *    (`beschriftung`), zuerst auf den Seiten des Dokuments selbst;
 * 2. sonst das erste Vorkommen auf einer Seite des Dokuments selbst, also
 *    keiner aus `fremdeSeiten`;
 * 3. sonst kein Rahmen. Die Sicherheit des Feldes steht dann in `ohneRahmen`,
 *    damit der Aufrufer sie nicht verliert.
 *
 * Die Sicherheit bleibt in jedem Fall die des schwaechsten Vorkommens, wie
 * vorher. Ohne Ortswahl bleibt alles wie vorher.
 */
export type Ortswahl = {
  /** Je Schluessel die Beschriftung, die in der Zeile des Vorkommens stehen muss. */
  beschriftung: Readonly<Record<string, RegExp>>;
  /** Die Nummern der Seiten, die zu einem anderen Schreiben gehoeren (`seitenFremderSchreiben`). */
  fremdeSeiten: ReadonlySet<number>;
  /** Wird gefuellt: je Feld ohne Rahmen die Sicherheit, die die Fundstelle getragen haette. */
  ohneRahmen?: Map<string, number | null>;
};

type Ortstreffer = { seite: Dokumentseite; kasten: Kastenanteil; block: Block };

/** Die Zeile des Seitentextes, in der `von` bis `bis` steht. */
function zeileUm(text: string, von: number, bis: number): string {
  const anfang = text.lastIndexOf('\n', Math.max(von - 1, 0)) + 1;
  const ende = text.indexOf('\n', Math.max(bis - 1, von));
  return text.slice(anfang, ende === -1 ? text.length : ende);
}

/**
 * Der Ort nach der Ortswahl. `unveraendert`, wo der Ausschnitt nur einmal
 * steht: dann gibt es nichts zu waehlen und der Rahmen bleibt, wo er war,
 * ausser er steht auf der Seite eines anderen Schreibens. Null: kein Rahmen.
 */
function waehleOrt(
  seiten: Dokumentseite[],
  hole: (seite: Dokumentseite) => Blockbereich[],
  nadel: string,
  fokus: string | null,
  beschriftung: RegExp | null,
  fremdeSeiten: ReadonlySet<number>,
): Ortstreffer | 'unveraendert' | null {
  const kandidaten: { seite: Dokumentseite; zeile: string; ort: Ortstreffer }[] = [];
  for (const seite of seiten) {
    const text = seite.inhalt.markdown ?? '';
    for (const v of alleVerankerungen(text, woerterVon(seite.inhalt), nadel)) {
      if (v.von === null || v.bis === null) continue;
      const treffer = blockZu(hole(seite), v.von, v.bis, stelleImBereich(text, v.von, v.bis, fokus));
      if (treffer === null) continue;
      const kasten = anteilVon(
        {
          x1: treffer.block.topLeftX as number,
          y1: treffer.block.topLeftY as number,
          x2: treffer.block.bottomRightX as number,
          y2: treffer.block.bottomRightY as number,
        },
        seite.inhalt.dimensions ?? {},
        seite.ausrichtung,
      );
      if (kasten === null) continue;
      kandidaten.push({ seite, zeile: zeileUm(text, v.von, v.bis), ort: { seite, kasten, block: treffer.block } });
    }
  }
  // Ohne Kandidaten fand die Suche nach dem Wortlaut der Stelle diese nicht
  // wieder; dann bleibt der Rahmen, wo die Verankerung ihn fand.
  if (kandidaten.length === 0) return 'unveraendert';
  const eigene = kandidaten.filter((k) => !fremdeSeiten.has(k.seite.nummer));
  if (kandidaten.length === 1 && eigene.length === 1) return 'unveraendert';
  if (beschriftung !== null) {
    const beschriftet = [...eigene, ...kandidaten.filter((k) => fremdeSeiten.has(k.seite.nummer))]
      .find((k) => beschriftung.test(k.zeile));
    if (beschriftet) return beschriftet.ort;
  }
  return eigene[0]?.ort ?? null;
}

/**
 * Wo jedes gelesene Feld auf dem Blatt steht.
 *
 * Die Schluessel sind dieselben wie bei `verankereGelesenes` und bei den
 * Befunden aus pruefung.ts — sie kommen aus derselben Aufzaehlung
 * (`feldsuchen`), damit ein Rahmen nie an einem anderen Feld haengt als seine
 * Sicherheit.
 *
 * Gesucht wird Seite fuer Seite in der Reihenfolge des Dokuments, und genommen
 * wird die **erste** Seite, auf der der Ausschnitt steht — genau wie bei der
 * Verankerung. Ein Feld, dessen Ausschnitt nirgends zu finden ist oder dessen
 * Stelle von keinem Block gedeckt wird, steht nicht im Ergebnis. Das ist die
 * ehrliche Auskunft: kein Rahmen ist besser als ein falscher.
 *
 * Ebenso ein Feld, dessen Wert im eigenen Ausschnitt keine Stuetze hat
 * (`ohneStuetze`, ADR 0219): ein Rahmen sagt "hier steht es", und fuer einen
 * Wert, der nirgends steht, gibt es kein Hier. Ausgenommen ist die Anschrift
 * im Briefkopf, deren Postleitzahl in der Zeile unter dem Ausschnitt stehen
 * darf (`verankereMitFolgezeile`).
 */
export function findeFundstellen(
  bogen: Lesebogen,
  gelesen: Record<string, unknown> | null | undefined,
  seiten: Dokumentseite[],
  /** Seit Issue #1240 (seit dem 2026-10-30 fuer jeden Fragebogen): wohin der Rahmen zeigt, siehe `Ortswahl`. */
  ortswahl: Ortswahl | null = null,
): Record<string, Fundstelle> {
  const ergebnis: Record<string, Fundstelle> = {};
  if (!gelesen) return ergebnis;

  // Je Seite einmal gerechnet und nicht je Feld: ein Mietvertrag hat gut
  // zwanzig Felder und eine Seite ein Dutzend Bloecke.
  const bereicheJeSeite = new Map<number, Blockbereich[]>();
  const hole = (seite: Dokumentseite): Blockbereich[] => {
    const bekannt = bereicheJeSeite.get(seite.nummer);
    if (bekannt) return bekannt;
    const frisch = blockbereiche(seite.inhalt);
    bereicheJeSeite.set(seite.nummer, frisch);
    return frisch;
  };

  for (const feld of feldsuchen(bogen, gelesen)) {
    const { schluessel, ausschnitt, wert, ohneStuetze, stuetzeInFolgezeile, wertIstBeschriftung } = feld;
    if (ohneStuetze && stuetzeInFolgezeile === null && feld.selbst === undefined) continue;
    // Erst ueber den Ausschnitt; findet er die Stelle nicht, und darf der Wert
    // sich selbst suchen (die IBAN, Issue #920), ein zweiter Durchgang mit dem
    // Wert allein. Der Rahmen faellt dann auf die Nummer, nie auf die
    // Beschriftung davor. Ein Betrag sucht sich zuletzt als Zahl (ADR 0434),
    // davor der Ausschnitt mit wenigen abweichenden Zeichen (ADR 0460), beide
    // erst, wenn der Ausschnitt auf keiner Seite woertlich steht.
    const durchgaenge: ('ausschnitt' | 'selbst' | 'unscharf' | 'betrag')[] = ohneStuetze && stuetzeInFolgezeile === null
      ? ['selbst'] : feld.selbst !== undefined ? ['ausschnitt', 'selbst'] : ['ausschnitt'];
    if (!ohneStuetze) durchgaenge.push('unscharf');
    if (!ohneStuetze && feld.betrag !== undefined) durchgaenge.push('betrag');
    let gefundenIrgendwo = false;
    for (const durchgang of durchgaenge) {
      if (gefundenIrgendwo) break;
      for (const seite of seiten) {
        const text = seite.inhalt.markdown ?? '';
        // Ohne Stuetze im Ausschnitt bleibt nur die Zeile darunter, wo sie
        // erlaubt ist (Anschrift im Briefkopf); der Bereich reicht dann bis
        // dorthin, und der Rahmen sucht den Wert darin. Sonst dieselben
        // Rueckfaelle wie bei der Verankerung, auch fuer ein Datum in der
        // Schreibweise der Seite (ADR 0363).
        const gesucht = durchgang === 'selbst'
          ? { anker: verankereSelbst(text, woerterVon(seite.inhalt), feld.selbst ?? null), fokus: null }
          : durchgang === 'betrag'
            ? { anker: verankereBetrag(text, woerterVon(seite.inhalt), feld.betrag ?? null), fokus: null }
          : durchgang === 'unscharf'
            ? { anker: verankereUnscharf(text, woerterVon(seite.inhalt), ausschnitt, { wert, betrag: feld.betrag ?? null }), fokus: wert }
          : ohneStuetze
            ? { anker: verankereMitFolgezeile(text, woerterVon(seite.inhalt), ausschnitt, wert, stuetzeInFolgezeile as Stuetze), fokus: wert }
            : verankereSuche(text, woerterVon(seite.inhalt), feld);
        const { anker } = gesucht;
        if (!anker.gefunden || anker.von === null || anker.bis === null) continue;

        // Der Block, der den Wert traegt, und nicht der, der am meisten vom
        // Ausschnitt deckt. ADR 0219.
        const fokus = stelleImBereich(text, anker.von, anker.bis, gesucht.fokus);
        const treffer = blockZu(hole(seite), anker.von, anker.bis, fokus);
        if (treffer === null) break;

        const kasten = anteilVon(
          {
            x1: treffer.block.topLeftX as number,
            y1: treffer.block.topLeftY as number,
            x2: treffer.block.bottomRightX as number,
            y2: treffer.block.bottomRightY as number,
          },
          seite.inhalt.dimensions ?? {},
          seite.ausrichtung,
        );
        if (kasten === null) break;

        // Die Sicherheit der Zeile, nicht des ganzen Blocks (ADR 0285): die
        // Woerter von Beschriftung und Wert dieser Zeile, im Block, der sie
        // traegt. Der Kasten bleibt der des Blocks; er zeigt, wo das Feld steht.
        // **Nur, wenn die Zeile die Beschriftung traegt** (Punkt 1a): steht in
        // ihr nur der Wert, etwa in einer Betragsspalte ohne Beschriftung, gilt
        // wie bisher das Minimum ueber den Block. Sonst wuerde ein Wert klar,
        // von dem niemand sieht, wessen Wert er ist.
        const zeile = sicherheitDerZeile(
          text, woerterVon(seite.inhalt), anker.von, anker.bis, treffer.von, treffer.bis,
          fokus, wertIstBeschriftung === true,
        );
        // Eigens gesetzt ist die Sicherheit ohne Tag (0) und die einer
        // Jahresangabe (die der Zahl). ADR 0363, Punkt 4 und 5.
        const eigens = 'sicherheit' in gesucht ? gesucht.sicherheit : undefined;
        const sicherheit = eigens !== undefined ? eigens : zeile.beschriftet ? zeile.minimum : treffer.anker.minimum;
        const woerter = zeile.beschriftet ? zeile.anzahl : treffer.anker.woerter;
        gefundenIrgendwo = true;

        // Die Sicherheit bleibt die dieses Vorkommens, des schwaechsten der
        // ersten Seite; nur der Ort kann ein anderer sein (Issue #1240).
        let ort: Ortstreffer = { seite, kasten, block: treffer.block };
        if (ortswahl !== null && (durchgang === 'ausschnitt' || durchgang === 'unscharf' || durchgang === 'betrag') && !ohneStuetze) {
          const gewaehlt = waehleOrt(
            seiten, hole, text.slice(anker.von, anker.bis), gesucht.fokus,
            ortswahl.beschriftung[schluessel] ?? null, ortswahl.fremdeSeiten,
          );
          if (gewaehlt === null) {
            ortswahl.ohneRahmen?.set(schluessel, sicherheit);
            break;
          }
          if (gewaehlt !== 'unveraendert') ort = gewaehlt;
        }
        ergebnis[schluessel] = {
          seite: ort.seite.nummer,
          beleg_id: ort.seite.beleg_id,
          kasten: ort.kasten,
          sicherheit,
          woerter,
          text: ort.block.content ?? '',
          art: ort.block.type ?? null,
        };
        break;
      }
    }
  }

  return ergebnis;
}
