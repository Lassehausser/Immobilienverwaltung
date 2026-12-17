// Woher der Verteilerschluessel einer Rechnung vorbelegt wird, und was der
// Katalog nur anbietet. ADR 0254, Issue #581.
//
// Drei Quellen, in dieser Rangfolge:
//
//   1. die bestaetigte Praxis des Hauses (`umlagepraxis`, ADR 0097). Sie ist
//      eine Entscheidung des Vermieters und gilt ohne Durchsicht.
//   2. die alte Abrechnung des Objekts (`eigene_abrechnung_position`). Sie
//      belegt vor, mit Herkunft, auch wenn der Umlage-Schritt der Einrichtung
//      nie bestaetigt wurde. Seit ADR 0280 auch aus einer uebernommenen, noch
//      nicht geprueften, dann mit Kennzeichen. Seit ADR 0368 gilt ein
//      Schluessel von dort als durchgesehen, sobald die Rechnung uebernommen
//      ist; eine eigene Durchsicht in der Abrechnung gibt es nicht mehr.
//   3. der Katalog. Er belegt **nie** vor, er liefert ein Angebot ("Wenn nichts
//      anderes vereinbart ist: ..."), das die Oberflaeche erst auf Knopfdruck
//      eintraegt -- und seit ADR 0368, Punkt 3, nur, wo fuer die Kostenart
//      kein Schluessel bekannt ist (`katalogangebot`).
//
// **Heizung und Warmwasser** sind die Ausnahme (Festlegung vom 2026-10-02,
// ADR 0254 Punkt 2a): aus der alten Abrechnung bekommen sie keine
// Vorbelegung. Ist der Beleg eine Messdienstabrechnung mit Betraegen je
// Einheit, ist `externe_abrechnung` vorbelegt, Herkunft "vom Messdienst
// abgerechnet" -- das steht auf dem Blatt, und das alte "Direktzuord." einer
// Hausgeldabrechnung meinte genau das. Sonst keine Vorbelegung.
//
// **Im Zweifel keine Vorbelegung.** Eine falsche Vorbelegung sieht aus wie
// eine Antwort; eine fehlende fragt. Deshalb zaehlt an einer alten Zeile nur
// die bestaetigte Kostenart (die Zuordnung je Zeile aus Migration 0063,
// ersatzweise `kostenart_id`), nie ein Vorschlag des Lesens
// (`kostenart_vorschlag_id`, Kandidaten). Sind sich die Zeilen des juengsten
// Jahres nicht einig, wird nichts vorbelegt.
//
// Rein: kein Netz, keine Uhr, kein Modell (Regel 3), kein deutscher Satz. Die
// Daten liest lib/server/schluesselvorlage.ts. Nicht in lib/abrechnung/:
// Regel 2 verbietet dort jeden Import, und diese Datei braucht den Katalog.

import { KATALOG, type Umlageschluessel } from './katalog.ts';
import { deuteSchluessel, vergleichsform } from './beleg/zuordnung.ts';
import { geltendeFuer, MIT_VERBRAUCHSANTEIL, type GeltendePraxis } from './umlagepraxis.ts';
import { hatRueckfrage } from './klaerung.ts';

/** Eine Zeile einer alten Abrechnung, so weit die Vorbelegung sie braucht. */
export type Altzeile = {
  /**
   * Die bestaetigten Kostenarten der Zeile. Eine Sammelzeile traegt mehrere,
   * und der Schluessel gilt fuer jede (ADR 0215). Leer: keine bestaetigte
   * Zuordnung -- die Zeile belegt nichts vor.
   */
  kostenartCodes: string[];
  /** Der gespeicherte Schluessel. Null: keiner gedeutet oder bestaetigt. */
  schluessel: Umlageschluessel | null;
  /** Wortlich vom Blatt, fuer die eine Deutung unten. */
  schluesselText: string | null;
  /**
   * Der Betrag dieser Zeile fuer die Einheit des Blattes und der Betrag des
   * ganzen Objekts, in Cent (`betrag_einheit_cent`, `gesamt_cent`). Nur fuer
   * die Anteile einer Direktzuordnung (ADR 0357, Punkt 2). Fehlt: unbekannt.
   */
  betragEinheitCent?: number | null;
  gesamtCent?: number | null;
};

/** Ein Blatt einer alten Abrechnung. */
export type Altblatt = {
  belegId: string;
  /** Das Jahr des Zeitraumendes, wie in `praxisvorschlag`. */
  jahr: number;
  /** Ob der Vermieter das Blatt geprueft hat (`beleg.vom_nutzer_geprueft`, ADR 0206). */
  geprueft: boolean;
  zeilen: Altzeile[];
  /**
   * Die Einheit des Blattes: eingetragen, oder nach ADR 0356, Punkt 1
   * gefunden (lib/server/wohnung-der-abrechnung.ts). Null: keine eindeutige.
   * Fehlt: nicht gesucht. Nur fuer die Anteile (ADR 0357).
   */
  einheitId?: string | null;
  /** Der Abrechnungszeitraum des Blattes, JJJJ-MM-TT. Nur fuer die Anteile. */
  zeitraumVon?: string;
  zeitraumBis?: string;
};

/**
 * Ein gemerkter Anteil des Objekts (`umlagepraxis_anteil`, ADR 0357 Punkt 4).
 * `einheitId` null: die Einheit ist entfernt worden.
 */
export type GemerkterAnteil = {
  kostenartCode: string;
  einheitId: string | null;
  anteil: number;
  herkunft: 'abrechnung' | 'hand';
  quelleBelegId: string | null;
  zeitraumVon: string | null;
  zeitraumBis: string | null;
};

/** Die vorbelegten Anteile einer Direktzuordnung. Siehe `Anteilsvorbelegung` in lib/vertrag.ts. */
export type Anteilsvorlage = {
  /** Nach Einheit geordnet. */
  anteile: { einheitId: string; anteil: number }[];
  herkunft: 'abrechnung' | 'hand';
  gemerkt: boolean;
  zeitraumVon: string | null;
  zeitraumBis: string | null;
  quelleBelegIds: string[];
  nochNichtGeprueft: boolean;
};

/** Was die Vorbelegung braucht, fuer ein Objekt. */
export type Vorlagengrundlage = {
  blaetter: Altblatt[];
  /** Alle Zeilen der bestaetigten Praxis des Objekts, ungefiltert. */
  praxis: (GeltendePraxis & { quelleBelegId: string | null })[];
  /** Die Einheiten des Objekts, die vermietet werden (`einheit.wird_vermietet`). */
  vermieteteEinheiten: string[];
  /** Die gemerkten Anteile des Objekts, alle Kostenarten (ADR 0357). Fehlt: keine. */
  gemerkteAnteile?: GemerkterAnteil[];
  /**
   * Alle Einheiten des Objekts ohne die Garagen (ADR 0346), vermietet oder
   * nicht. Eine alte Abrechnung, deren Einheit nicht darunter ist, traegt
   * keine Anteile: eine Garage bekaeme sonst einen, den das Bestaetigen
   * abweist. Fehlt: nicht geprueft.
   */
  einheitenOhneGaragen?: string[];
};

/** Woher eine Vorbelegung stammt. `messdienst`: vom Messdienst abgerechnet. */
export type Vorbelegungsherkunft = 'praxis' | 'eigene_abrechnung' | 'messdienst';

/**
 * Was die Vorbelegung ueber den Beleg wissen muss, auf dem sie steht. Nur fuer
 * Heizung und Warmwasser von Belang. Ohne Angabe: kein Messdienst.
 */
export type Belegzusammenhang = {
  belegId: string;
  /** Eine Messdienstabrechnung, deren Lesung Betraege je Einheit traegt. */
  messdienstMitBetraegen: boolean;
};

export type Vorbelegung = {
  schluessel: Umlageschluessel;
  /** Nur bei `direktzuordnung`: die eine vermietete Einheit. */
  einheitId: string | null;
  herkunft: Vorbelegungsherkunft;
  /** Das Jahr der alten Abrechnung, bei der Praxis `gilt_ab_jahr`, beim Messdienst null. */
  jahr: number | null;
  /** Die Blaetter, aus denen sie stammt. Der Weg zum Beleg (ADR 0097). */
  quelleBelegIds: string[];
  /**
   * Nur bei `eigene_abrechnung`: eines der Blaetter, aus denen sie stammt,
   * hat der Vermieter noch nicht geprueft (ADR 0280). Sonst immer falsch.
   */
  nochNichtGeprueft: boolean;
};

/**
 * Warum nichts vorbelegt ist. Abzaehlbar, damit die Oberflaeche jeden Fall
 * benennen kann; ein Text steht hier nicht.
 *
 *   nicht_in_alter_abrechnung     die juengste alte Abrechnung nennt die Kostenart nicht,
 *                                 oder es gibt keine
 *   juengste_ungeprueft           wird seit ADR 0280 nicht mehr geliefert: auch eine
 *                                 ungepruefte belegt vor, mit Kennzeichen. Bleibt im
 *                                 Typ, damit eine Oberflaeche, die ihn kennt, nicht bricht.
 *   ohne_schluessel               sie nennt sie, aber ohne Schluessel
 *   zeilen_uneins                 die Zeilen des juengsten Jahres nennen verschiedene
 *   direktzuordnung_ohne_einheit  Direktzuordnung, aber nicht genau eine vermietete Einheit
 *   heizkosten_ohne_messdienst    Heizung oder Warmwasser, und der Beleg ist keine
 *                                 Messdienstabrechnung mit Betraegen je Einheit
 *   externe_ohne_messdienst       die alte Abrechnung sagt "Direktzuord.", und das
 *                                 heisst bei dieser Kostenart "laut Messdienst"
 *                                 (Kaltwasser, ADR 0280 Punkt 6); vorbelegt wird das
 *                                 nur von einer Messdienstabrechnung
 */
export type OhneVorbelegung =
  | 'nicht_in_alter_abrechnung'
  | 'juengste_ungeprueft'
  | 'ohne_schluessel'
  | 'zeilen_uneins'
  | 'direktzuordnung_ohne_einheit'
  | 'heizkosten_ohne_messdienst'
  | 'externe_ohne_messdienst';

/**
 * Ob ein Beleg eine Messdienstabrechnung mit Betraegen je Einheit ist: die
 * geltende Art, und die juengste Lesung ist ein Messdienstpaket mit
 * mindestens einer Einheit (`GeprueftesPaket.einheiten`). Rein.
 */
export function messdienstMitBetraegen(geltendeArt: string | null, vorschlag: unknown): boolean {
  if (geltendeArt !== 'messdienstabrechnung') return false;
  const v = vorschlag as { form?: unknown; einheiten?: unknown } | null;
  return v !== null && typeof v === 'object' && v.form === 'messdienstabrechnung'
    && typeof v.einheiten === 'number' && v.einheiten > 0;
}

/** Heizung und Warmwasser: vorbelegt nur vom Messdienst, nie aus der alten Abrechnung. */
export function istHeizkostenart(code: string): boolean {
  return (MIT_VERBRAUCHSANTEIL as readonly string[]).includes(code);
}

export type Schluesselvorlage = {
  kostenartCode: string;
  vorbelegung: Vorbelegung | null;
  /** Null genau dann, wenn vorbelegt ist. */
  ohneVorbelegung: OhneVorbelegung | null;
  /**
   * Das Angebot des Katalogs. Wird nie vorbelegt (ADR 0254, Punkt 3), und
   * seit ADR 0368, Punkt 3, nur geliefert, wo fuer die Kostenart kein
   * Schluessel bekannt ist, sie keine Rueckfrage stellt und der Katalog nicht
   * "nicht umlagefaehig" sagt. Sonst null.
   */
  katalogVorschlag: Umlageschluessel | null;
  /**
   * Die Anteile einer Direktzuordnung, wo das Objekt sie fuer diese
   * Kostenart kennt (ADR 0357), auch ohne vorbelegten Schluessel. Null: keine.
   */
  anteile?: Anteilsvorlage | null;
};

/**
 * Ob der Schluesseltext eine Direktzuordnung nennt ("Direktzuord.",
 * "direkt zugeordnet").
 *
 * **Warum das hier steht und nicht in der Wortliste** (lib/beleg/zuordnung-worte.json):
 * die Wortliste speist auch die Praxis des Hauses, und eine Direktzuordnung
 * ist nach ADR 0099 keine Praxis, sondern eine Eigenschaft der einzelnen
 * Kostenzeile. Hier wird sie nur gelesen, wo der gespeicherte Schluessel leer
 * ist; die Wortliste hat sie nie angeboten, ein leerer Schluessel bei diesem
 * Text heisst also "nicht gedeutet" und nicht "abgelehnt".
 */
export function nenntDirektzuordnung(text: string | null): boolean {
  if (text === null) return false;
  const kompakt = vergleichsform(text).replace(/ /g, '');
  return kompakt === 'direkt' || /^direktzu(ord|geord)/.test(kompakt);
}

/** Der Schluessel einer Kostenart einer Zeile, samt Wohnung bei einer Direktzuordnung. */
export type SchluesselJeKostenart = { code: string; schluessel: Umlageschluessel; einheitId: string | null };

/**
 * Der Schluessel einer gespeicherten Zeile der alten Abrechnung, wie ihn die
 * Umlage des Hauses vorschlaegt, samt Wohnung. Rein. ADR 0280, Punkte 6 und 7.
 *
 * - Ein gespeicherter Schluessel gilt. Ist es eine Direktzuordnung, gehoert
 *   die Wohnung des Blattes dazu.
 * - Ohne gespeicherten deutet derselbe Weg wie beim Lesen
 *   (`deuteSchluessel`), also auch ein Kuerzel mit Punkt ("Miteigent.").
 * - Nennt der Text eine Direktzuordnung ("Direktzuord."), entscheidet
 *   `direktzuordnungAlsPraxis` **je Kostenart**. Sind sich die Kostenarten
 *   einer Sammelzeile nicht einig (Grundsteuer und Heizung), bleibt der
 *   Schluessel der Zeile leer, und `jeKostenart` traegt ihn je Kostenart;
 *   `fasseBlaetterZusammen` trennt die Zeile danach (Lasse, 2026-10-05).
 *
 * `wohnung` ist die Wohnung des Blattes oder null. Ohne sie bleibt eine
 * Direktzuordnung ohne Wohnung, und die Vorlage belegt sie nicht vor.
 */
export function schluesselFuerPraxis(
  zeile: { kostenartCodes: readonly string[]; schluessel: Umlageschluessel | null; schluesselText: string | null },
  wohnung: string | null,
): { schluessel: Umlageschluessel | null; einheitId: string | null; jeKostenart?: SchluesselJeKostenart[] } {
  const mitWohnung = (s: Umlageschluessel) => ({ schluessel: s, einheitId: s === 'direktzuordnung' ? wohnung : null });
  if (zeile.schluessel !== null) return mitWohnung(zeile.schluessel);
  const gedeutet = deuteSchluessel(zeile.schluesselText).schluessel;
  if (gedeutet !== null) return mitWohnung(gedeutet);
  if (!nenntDirektzuordnung(zeile.schluesselText)) return { schluessel: null, einheitId: null };
  const je = [...zeile.kostenartCodes].sort().map((code) => ({ code, ...mitWohnung(direktzuordnungAlsPraxis(code)) }));
  const verschieden = new Set(je.map((j) => j.schluessel));
  if (verschieden.size <= 1) return mitWohnung(je[0]?.schluessel ?? direktzuordnungAlsPraxis(''));
  return { schluessel: null, einheitId: null, jeKostenart: je };
}

/**
 * Kostenarten, bei denen "Direktzuord." auf einer alten Abrechnung "laut
 * Messdienst" heisst: Heizung und Warmwasser (`istHeizkostenart`) und
 * Kaltwasser, auch Frisch- und Abwasser nach Wasserzaehler. Lasse, 2026-10-05.
 */
const LAUT_MESSDIENST_BEI_DIREKTZUORDNUNG: readonly string[] = ['wasserversorgung', 'entwaesserung'];

/**
 * Was "Direktzuord." auf einer alten Abrechnung als Gewohnheit des Hauses
 * bei **einer** Kostenart heisst. Rein. ADR 0280, Punkt 6.
 *
 * **Die eine Stelle dieser Regel.** Lasse, 2026-10-05:
 * - Heizung, Warmwasser und Kaltwasser (auch Frisch- und Abwasser nach
 *   Wasserzaehler): `externe_abrechnung`, "laut Messdienst";
 * - jede andere Kostenart, auch die Wartung der Heizung: `direktzuordnung`
 *   an die Wohnung des Blattes;
 * - eine Sammelzeile wird je Kostenart getrennt (`schluesselFuerPraxis`).
 */
export function direktzuordnungAlsPraxis(code: string): Umlageschluessel {
  return istHeizkostenart(code) || LAUT_MESSDIENST_BEI_DIREKTZUORDNUNG.includes(code)
    ? 'externe_abrechnung' : 'direktzuordnung';
}

/**
 * Der Schluessel einer gelesenen Zeile, die "Direktzuord." nennt, schon beim
 * Lesen der alten Abrechnung. Rein. Issue #784.
 *
 * Dieselbe Regel wie in der Umlage (`direktzuordnungAlsPraxis`, ADR 0280
 * Punkt 6), damit Pruefseite, Uebernahme ohne Klick und Umlage dasselbe
 * sagen: Heizung, Warmwasser und Wasser "laut Messdienst", jede andere
 * Kostenart die Wohnung des Blattes. Welche Wohnung, steht an der Abrechnung,
 * nicht an der Zeile.
 *
 * Null, wenn der Text keine Direktzuordnung nennt, keine Kostenart erkannt
 * ist, oder sich die Kostenarten einer Sammelzeile nicht einig sind (die
 * trennt erst die Umlage, `schluesselFuerPraxis`).
 */
export function schluesselAusDirektzuordnung(
  kostenartCodes: readonly string[],
  schluesselText: string | null,
): Umlageschluessel | null {
  if (!nenntDirektzuordnung(schluesselText) || kostenartCodes.length === 0) return null;
  const je = new Set(kostenartCodes.map(direktzuordnungAlsPraxis));
  return je.size === 1 ? [...je][0] : null;
}

/** Der Wert des Katalogs fuer eine Kostenart, ohne die Bedingungen aus ADR 0368. */
export function katalogVorschlag(code: string): Umlageschluessel | null {
  return KATALOG.find((k) => k.code === code)?.standardSchluessel ?? null;
}

/**
 * Was der Katalog fuer eine Kostenart anbietet, oder null. ADR 0368, Punkt 3.
 *
 * Angeboten wird nur, wenn alle drei Bedingungen gelten:
 *
 *   - fuer die Kostenart ist kein Schluessel bekannt (`bekannt`): keine
 *     bestaetigte Praxis, keine Vorbelegung aus der alten Abrechnung, kein
 *     Messdienst mit Betraegen je Einheit. Neben einer Gewohnheit des Hauses
 *     liesse ein anderer Wert den Vermieter an der richtigen Vorbelegung
 *     zweifeln (im Lauf vom 2026-10-12 bei 11 von 18 Kostenzeilen);
 *   - die Kostenart stellt keine Rueckfrage zur Umlagefaehigkeit (ADR 0317):
 *     jeder Schluessel waere eine Antwort auf eine Frage, die erst gestellt
 *     werden muss;
 *   - der Katalogwert ist nicht "nicht umlagefaehig".
 *
 * `externe_abrechnung` weiter nur auf einer Messdienstabrechnung mit
 * Betraegen je Einheit: ohne Betraege verteilt der Schluessel nichts, und die
 * Abrechnung hielte an (`externe_ohne_betraege`).
 */
export function katalogangebot(
  code: string,
  bekannt: boolean,
  beleg?: Belegzusammenhang,
  /** Warum nichts vorbelegt ist, wenn es die alte Abrechnung sagt. */
  ohneVorbelegung?: OhneVorbelegung | null,
): Umlageschluessel | null {
  if (bekannt || hatRueckfrage(code)) return null;
  const wert = katalogVorschlag(code);
  if (wert === 'nicht_umlagefaehig') return null;
  if (wert === 'externe_abrechnung' && beleg?.messdienstMitBetraegen !== true) return null;
  // Nennt die juengste alte Abrechnung die Kostenart mit einem Schluessel,
  // aber nicht eindeutig, hat das Haus eine Gewohnheit, nur keine eindeutige:
  // auch dann ist ein Schluessel bekannt (ADR 0368, Punkt 3, "kein Schluessel
  // bekannt"), und "nach Wohnflaeche" waere geraten (Lasse, 2026-10-15,
  // Frage 35). Ausgenommen der Katalogwert, der die Gewohnheit selbst ist:
  // "laut Messdienst" auf einer Messdienstabrechnung mit Betraegen.
  if (ohneVorbelegung != null && GEWOHNHEIT_UNEINDEUTIG.includes(ohneVorbelegung)) {
    return ohneVorbelegung === 'externe_ohne_messdienst' && wert === 'externe_abrechnung' ? wert : null;
  }
  return wert;
}

/**
 * Die Gruende ohne Vorbelegung, bei denen die juengste alte Abrechnung die
 * Kostenart mit einem Schluessel nennt, aber nicht eindeutig. Lasse,
 * 2026-10-15, Frage 35.
 *
 *   zeilen_uneins                 die Zeilen nennen verschiedene Schluessel
 *   direktzuordnung_ohne_einheit  Direktzuordnung, aber keine eindeutige Wohnung
 *   externe_ohne_messdienst       "Direktzuord." heisst "laut Messdienst", und
 *                                 das belegt nur ein Messdienst vor
 *
 * Nicht darunter: `nicht_in_alter_abrechnung` (die Kostenart steht dort gar
 * nicht), `ohne_schluessel` (sie steht dort ohne jeden Schluessel, eine
 * Gewohnheit ist nicht bekannt), `heizkosten_ohne_messdienst` (die alte
 * Abrechnung wird bei Heizung und Warmwasser nicht gelesen) und
 * `juengste_ungeprueft` (wird nicht mehr geliefert).
 */
const GEWOHNHEIT_UNEINDEUTIG: readonly OhneVorbelegung[] = [
  'zeilen_uneins', 'direktzuordnung_ohne_einheit', 'externe_ohne_messdienst',
];

/** Die Direktzuordnung braucht genau eine vermietete Einheit, sonst keine Vorbelegung. */
function mitEinheit(
  schluessel: Umlageschluessel,
  vermietet: readonly string[],
): { einheitId: string | null } | null {
  if (schluessel !== 'direktzuordnung') return { einheitId: null };
  return vermietet.length === 1 ? { einheitId: vermietet[0] } : null;
}

/** Aus der alten Abrechnung, nach den Regeln im Kopf. */
function ausAlterAbrechnung(
  code: string,
  g: Vorlagengrundlage,
  anteile: Anteilsvorlage | null,
): Vorbelegung | OhneVorbelegung {
  // Nur die juengste uebernommene Abrechnung des Objekts, die mit dem
  // spaetesten Zeitraum (ADR 0280, Punkt 2; vorher ADR 0254). Nennt sie die
  // Kostenart nicht, gibt es keine Vorbelegung, auch wenn eine aeltere sie
  // nennt: das Fehlen kann Absicht sein. Mehrere Blaetter desselben Jahres
  // (eines je Wohnung) zaehlen zusammen, **geprueft oder nicht**. Bis zum
  // 2026-10-05 zaehlten nur die gepruefften, und eine ohne Karte uebernommene
  // Abrechnung belegte bis zur Umlage nichts vor (Issue #657). Ob ein Blatt
  // geprueft ist, sagt jetzt das Kennzeichen an der Vorbelegung.
  if (g.blaetter.length === 0) return 'nicht_in_alter_abrechnung';
  const jahr = Math.max(...g.blaetter.map((b) => b.jahr));
  const juengste = g.blaetter.filter((b) => b.jahr === jahr);
  const imJahr = juengste.flatMap((b) => b.zeilen
    .filter((z) => z.kostenartCodes.includes(code))
    .map((z) => ({ blatt: b, zeile: z })));
  if (imJahr.length === 0) return 'nicht_in_alter_abrechnung';

  // Ohne gespeicherten Schluessel derselbe Weg wie beim Lesen, also auch ein
  // Kuerzel mit Punkt (ADR 0280, Punkt 7), und sonst die Direktzuordnung aus
  // dem Text.
  // "Direktzuord." je Kostenart nach derselben Regel wie die Praxis
  // (`direktzuordnungAlsPraxis`): bei Kaltwasser heisst es "laut Messdienst",
  // und das belegt nur eine Messdienstabrechnung vor (ADR 0254, Punkt 3).
  //
  // Nennt das Blatt einen Schluessel, der nur einen Teil der Einheiten
  // trifft ("nach Garage"), ist es seit dem 2026-10-28 eine Direktzuordnung,
  // auch wenn etwas anderes gespeichert ist; die Anteile kommen unten aus den
  // Einzelblaettern (#941, ADR 0357). Bis dahin wurde nichts vorbelegt
  // (ADR 0400, Punkt 5).
  const werte = new Set(imJahr.map((t) => schluesselDerZeile(t.zeile, code)));
  if (werte.size > 1) return 'zeilen_uneins';
  const [schluessel] = [...werte];
  if (schluessel === null) return 'ohne_schluessel';
  // Seit #784 steht der aus "Direktzuord." gedeutete Schluessel auch
  // gespeichert da, ohne dass jemand ihn gewaehlt hat: an einem ungeprueften
  // Blatt zaehlt er deshalb wie ein leerer.
  const nurAusDemText = (t: (typeof imJahr)[number]) => (t.zeile.schluessel === null
      || (!t.blatt.geprueft && nenntDirektzuordnung(t.zeile.schluesselText)))
    && deuteSchluessel(t.zeile.schluesselText).schluessel === null;
  if (schluessel === 'externe_abrechnung' && imJahr.every(nurAusDemText)) {
    return 'externe_ohne_messdienst';
  }

  // Eine Direktzuordnung an mehrere Einheiten traegt keine Einheit, sondern
  // Anteile (ADR 0357). Ohne sie bleibt es bei genau einer vermieteten.
  const einheit = mitEinheit(schluessel, g.vermieteteEinheiten)
    ?? (schluessel === 'direktzuordnung' && anteile !== null ? { einheitId: null } : null);
  if (einheit === null) return 'direktzuordnung_ohne_einheit';

  return {
    schluessel,
    einheitId: einheit.einheitId,
    herkunft: 'eigene_abrechnung',
    jahr,
    quelleBelegIds: [...new Set(imJahr.map((t) => t.blatt.belegId))].sort(),
    // Ein ungepruefftes Blatt unter den Quellen genuegt (ADR 0280): der
    // Vermieter hat dann nicht alles gesehen, woraus die Vorbelegung stammt.
    nochNichtGeprueft: imJahr.some((t) => !t.blatt.geprueft),
  };
}

/**
 * Die Vorlage fuer eine Kostenart.
 *
 * `stichjahr` waehlt die geltende Praxis (die juengste Zeile bis dahin, wie
 * ueberall, `geltendeFuer`). Null: die juengste ueberhaupt. Die alte Abrechnung
 * haengt nicht am Stichjahr: es zaehlt die juengste des Objekts, auch fuer
 * eine aeltere Rechnung -- die Herkunft nennt ihr Jahr.
 *
 * Das Katalogangebot steht nur, wo nichts vorbelegt ist und die Bedingungen
 * aus `katalogangebot` gelten (ADR 0368, Punkt 3). `externe_abrechnung` gibt
 * es nur auf einer Messdienstabrechnung mit Betraegen je Einheit; Heizung und
 * Warmwasser haben ohne Messdienst deshalb kein Angebot.
 *
 * Bei Heizung und Warmwasser geht der Messdienst vor: steht auf dem Beleg
 * selbst, wie verteilt ist, gilt das. Eine bestaetigte Praxis gilt danach
 * weiter (sie ist eine Entscheidung des Vermieters, ADR 0097); die alte
 * Abrechnung nie.
 */
export function schluesselvorlage(
  code: string,
  g: Vorlagengrundlage,
  stichjahr: number | null,
  beleg?: Belegzusammenhang,
): Schluesselvorlage {
  const heizkosten = istHeizkostenart(code);
  const anteile = anteilsvorlage(code, g);

  if (heizkosten && beleg?.messdienstMitBetraegen === true) {
    return {
      anteile,
      kostenartCode: code,
      vorbelegung: {
        schluessel: 'externe_abrechnung', einheitId: null, herkunft: 'messdienst', jahr: null,
        quelleBelegIds: [beleg.belegId], nochNichtGeprueft: false,
      },
      ohneVorbelegung: null,
      // Vom Messdienst abgerechnet: der Schluessel ist bekannt (ADR 0368, Punkt 3).
      katalogVorschlag: null,
    };
  }

  const praxis = geltendeFuer(stichjahr ?? Number.MAX_SAFE_INTEGER, g.praxis)
    .find((p) => p.kostenartCode === code);
  // Eine bestaetigte Praxis macht den Schluessel bekannt, auch wo sie mangels
  // eindeutiger Wohnung nichts vorbelegt (ADR 0368, Punkt 3: "keine bestaetigte
  // Praxis"). Ohne Praxis entscheidet die Vorbelegung unten.
  const ohneBekannten = (bekannt: boolean) => katalogangebot(code, bekannt || praxis !== undefined, beleg);
  if (praxis !== undefined) {
    // Eine Direktzuordnung der Praxis nennt ihre Wohnung (ADR 0280, Punkt 6;
    // Migration 0088). Ohne Wohnung -- eine Zeile von vor Migration 0088, oder
    // die Wohnung ist geloescht -- wie vor ADR 0280 (ADR 0254, Punkt 2): genau
    // eine vermietete Einheit, dann diese, sonst nichts (Durchsicht 2 zu E2).
    // Mit Anteilen und ohne Wohnung an der Praxis: an mehrere Einheiten
    // (ADR 0357). Eine Wohnung an der Praxis geht vor, sie ist ausdruecklich
    // gewaehlt.
    const einheit = praxis.schluessel === 'direktzuordnung' && (praxis.einheitId ?? null) !== null
      ? { einheitId: praxis.einheitId as string }
      : mitEinheit(praxis.schluessel, g.vermieteteEinheiten)
        ?? (praxis.schluessel === 'direktzuordnung' && anteile !== null ? { einheitId: null } : null);
    if (einheit !== null) {
      return {
        anteile,
        kostenartCode: code,
        vorbelegung: {
          schluessel: praxis.schluessel,
          einheitId: einheit.einheitId,
          herkunft: 'praxis',
          jahr: praxis.giltAbJahr,
          quelleBelegIds: praxis.quelleBelegId === null ? [] : [praxis.quelleBelegId],
          nochNichtGeprueft: false,
        },
        ohneVorbelegung: null,
        katalogVorschlag: null,
      };
    }
  }

  if (heizkosten) {
    return {
      kostenartCode: code, vorbelegung: null, ohneVorbelegung: 'heizkosten_ohne_messdienst',
      katalogVorschlag: ohneBekannten(false), anteile,
    };
  }

  const alt = ausAlterAbrechnung(code, g, anteile);
  if (typeof alt === 'string') {
    return {
      kostenartCode: code, vorbelegung: null, ohneVorbelegung: alt,
      katalogVorschlag: katalogangebot(code, praxis !== undefined, beleg, alt), anteile,
    };
  }
  return { kostenartCode: code, vorbelegung: alt, ohneVorbelegung: null, katalogVorschlag: null, anteile };
}

// --- Die Anteile einer Direktzuordnung, ADR 0357 ------------------------------

/**
 * Ob ein Schluessel der eigenen Abrechnung nur einen Teil der Einheiten
 * trifft, etwa „Verteilt nach Garage“ (#941). Lasse am 2026-10-27: eine
 * solche Zeile ist eine Direktzuordnung mit Anteilen, die Einheiten mit Anteil
 * laut den Einzelblaettern (ADR 0357, Punkt 2), kein neuer Schluessel. Nur bei
 * der eigenen Abrechnung: dort stehen die Blaetter aller Einheiten mit ihrem
 * Betrag. Eine Rechnung nennt sie nicht, und dort bleibt es bei der Kennung
 * aus ADR 0400.
 */
export function teilmengeAlsDirektzuordnung(schluesselText: string | null): boolean {
  return deuteSchluessel(schluesselText).kennung === 'schluessel_noch_nicht_moeglich';
}

/** Der Schluessel einer alten Zeile fuer eine Kostenart, nach derselben Regel wie `ausAlterAbrechnung`. */
function schluesselDerZeile(z: Altzeile, code: string): Umlageschluessel | null {
  if (teilmengeAlsDirektzuordnung(z.schluesselText)) return 'direktzuordnung';
  return z.schluessel
    ?? deuteSchluessel(z.schluesselText).schluessel
    ?? (nenntDirektzuordnung(z.schluesselText) ? direktzuordnungAlsPraxis(code) : null);
}

const ganzAbNull = (w: unknown): w is number => typeof w === 'number' && Number.isSafeInteger(w) && w >= 0;

/**
 * Die Anteile aus der eigenen Abrechnung des Objekts. Rein. ADR 0357,
 * Punkt 2.
 *
 * Hat das Objekt fuer diese Kostenart in seinen eigenen Abrechnungen eine
 * Direktzuordnung mit Betrag je Einheit, sind diese Betraege die Anteile.
 * Genommen wird der juengste Abrechnungszeitraum, fuer den alles gilt:
 *
 * - jede Zeile dieser Kostenart im Zeitraum ist eine Direktzuordnung (sonst
 *   sind sich die Abrechnungen nicht einig);
 * - jede Abrechnung des Zeitraums ist ihrer Einheit eindeutig zugeordnet
 *   (ADR 0356, Punkt 1), und die ist keine Garage (ADR 0346);
 * - fuer jede vermietete Einheit liegt eine Abrechnung des Zeitraums vor, so
 *   dass eine Einheit ohne Zeile wirklich keinen Anteil hat (sie bekommt 0);
 * - die Betraege je Einheit ergeben den Gesamtbetrag, den die Zeilen nennen,
 *   ganzzahlig und auf den Cent (die Summenprobe);
 * - mindestens ein Betrag ist groesser als 0.
 *
 * Fehlt eine Bedingung, zaehlt der naechstaeltere Zeitraum; gilt keiner,
 * gibt es keine Anteile. Nur Addition und Vergleich, keine Division.
 */
export function anteileAusAlterAbrechnung(code: string, g: Vorlagengrundlage): Anteilsvorlage | null {
  const zeitraeume = new Map<string, Altblatt[]>();
  for (const b of g.blaetter) {
    if (b.zeitraumVon === undefined || b.zeitraumBis === undefined) continue;
    const k = `${b.zeitraumBis}|${b.zeitraumVon}`;
    zeitraeume.set(k, [...(zeitraeume.get(k) ?? []), b]);
  }
  // Der juengste zuerst: nach dem Ende, dann nach dem Beginn.
  for (const [k, blaetter] of [...zeitraeume].sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))) {
    const [bis, von] = k.split('|');
    const zeilen = blaetter.flatMap((b) => b.zeilen
      .filter((z) => z.kostenartCodes.includes(code))
      .map((z) => ({ blatt: b, zeile: z })));
    if (zeilen.length === 0) continue;
    if (zeilen.some((t) => schluesselDerZeile(t.zeile, code) !== 'direktzuordnung')) continue;
    if (blaetter.some((b) => (b.einheitId ?? null) === null)) continue;
    const erlaubt = g.einheitenOhneGaragen === undefined ? null : new Set(g.einheitenOhneGaragen);
    if (erlaubt !== null && blaetter.some((b) => !erlaubt.has(b.einheitId as string))) continue;
    const mitBlatt = new Set(blaetter.map((b) => b.einheitId as string));
    if (g.vermieteteEinheiten.some((e) => !mitBlatt.has(e))) continue;

    const gesamt = zeilen[0].zeile.gesamtCent;
    if (!ganzAbNull(gesamt) || zeilen.some((t) => t.zeile.gesamtCent !== gesamt)) continue;
    if (zeilen.some((t) => !ganzAbNull(t.zeile.betragEinheitCent))) continue;
    const jeEinheit = new Map<string, number>([...mitBlatt, ...g.vermieteteEinheiten].map((e) => [e, 0]));
    for (const t of zeilen) {
      const e = t.blatt.einheitId as string;
      jeEinheit.set(e, (jeEinheit.get(e) ?? 0) + (t.zeile.betragEinheitCent as number));
    }
    const summe = [...jeEinheit.values()].reduce((a, b) => a + b, 0);
    if (summe !== gesamt || summe === 0) continue;

    return {
      anteile: [...jeEinheit].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([einheitId, anteil]) => ({ einheitId, anteil })),
      herkunft: 'abrechnung',
      gemerkt: false,
      zeitraumVon: von,
      zeitraumBis: bis,
      quelleBelegIds: [...new Set(blaetter.map((b) => b.belegId))].sort(),
      nochNichtGeprueft: blaetter.some((b) => !b.geprueft),
    };
  }
  return null;
}

/**
 * Die gemerkten Anteile des Objekts fuer eine Kostenart (ADR 0357, Punkt 4).
 * Rein. Keine, wenn eine ihrer Einheiten entfernt ist (der Satz hat dann eine
 * Luecke, und die uebrigen truegen still deren Anteil), wenn eine vermietete
 * Einheit keinen Eintrag hat (sie ist seit dem Merken dazugekommen) oder wenn
 * kein Anteil groesser als 0 ist.
 */
export function gemerkteAnteile(code: string, g: Vorlagengrundlage): Anteilsvorlage | null {
  const zeilen = (g.gemerkteAnteile ?? []).filter((a) => a.kostenartCode === code);
  if (zeilen.length === 0) return null;
  if (zeilen.some((a) => a.einheitId === null || !ganzAbNull(a.anteil))) return null;
  if (!zeilen.some((a) => a.anteil > 0)) return null;
  // Jede vermietete Einheit braucht einen gemerkten Eintrag, auch 0. Ist seit
  // dem Merken eine dazugekommen, wuerde sie still mit 0 vorbelegt, obwohl
  // niemand ueber sie entschieden hat (Durchsicht vom 2026-10-14). Dann gilt
  // die alte Abrechnung, und traegt die nicht, traegt der Vermieter ein.
  const gemerkt = new Set(zeilen.map((a) => a.einheitId as string));
  if (g.vermieteteEinheiten.some((e) => !gemerkt.has(e))) return null;
  // Je Objekt und Kostenart schreibt der Server alle Zeilen auf einmal; ihre
  // Herkunft ist dieselbe. Steht doch Verschiedenes da, gilt `hand`.
  const ausAbrechnung = zeilen.every((a) => a.herkunft === 'abrechnung');
  const erste = zeilen[0];
  return {
    anteile: zeilen.map((a) => ({ einheitId: a.einheitId as string, anteil: a.anteil }))
      .sort((a, b) => (a.einheitId < b.einheitId ? -1 : a.einheitId > b.einheitId ? 1 : 0)),
    herkunft: ausAbrechnung ? 'abrechnung' : 'hand',
    gemerkt: true,
    zeitraumVon: ausAbrechnung ? erste.zeitraumVon : null,
    zeitraumBis: ausAbrechnung ? erste.zeitraumBis : null,
    quelleBelegIds: ausAbrechnung
      ? [...new Set(zeilen.flatMap((a) => (a.quelleBelegId === null ? [] : [a.quelleBelegId])))].sort()
      : [],
    nochNichtGeprueft: false,
  };
}

/**
 * Die Anteile, die eine Rechnung dieser Kostenart vorbelegen. Rein.
 * ADR 0357.
 *
 * **Die gemerkten gehen vor.** Was der Vermieter bei einer Rechnung als
 * Anteile bestaetigt hat, gilt fuer die naechste, „bis er es aendert“
 * (Punkt 4). Ginge die alte Abrechnung vor, belegte sie nach einer Aenderung
 * wieder die alten Zahlen vor, still und als klar gelesen. Beim ersten Mal
 * ist nichts gemerkt, und die alte Abrechnung belegt vor (Punkt 2).
 */
export function anteilsvorlage(code: string, g: Vorlagengrundlage): Anteilsvorlage | null {
  return gemerkteAnteile(code, g) ?? anteileAusAlterAbrechnung(code, g);
}

/** Positive Anteile je Einheit; eine Einheit mit 0 traegt nichts und zaehlt wie eine ohne Angabe. */
function positiv(anteile: ReadonlyArray<{ einheitId: string; anteil: number }>): Map<string, number> {
  return new Map(anteile.filter((a) => a.anteil > 0).map((a) => [a.einheitId, a.anteil]));
}

/**
 * Ob zwei Saetze Anteile dasselbe Verhaeltnis sagen: dieselben Einheiten mit
 * einem Anteil ueber 0, und ueber Kreuz multipliziert gleich (3 : 2 wie
 * 6 : 4, nicht wie 1.390 : 927). Rein, ohne Division.
 */
export function gleichesVerhaeltnis(
  a: ReadonlyArray<{ einheitId: string; anteil: number }>,
  b: ReadonlyArray<{ einheitId: string; anteil: number }>,
): boolean {
  const pa = positiv(a);
  const pb = positiv(b);
  if (pa.size === 0 || pa.size !== pb.size) return false;
  const [bezug] = [...pa.keys()];
  if (!pb.has(bezug)) return false;
  const ra = BigInt(pa.get(bezug)!);
  const rb = BigInt(pb.get(bezug)!);
  for (const [e, x] of pa) {
    const y = pb.get(e);
    if (y === undefined || BigInt(x) * rb !== BigInt(y) * ra) return false;
  }
  return true;
}

/**
 * Woher die Anteile stammen, die mit einer Rechnung bestaetigt werden, fuer
 * das Merken (ADR 0357, Punkt 4). Der Server bestimmt sie, nicht die Seite,
 * wie beim Schluessel (`herkunftDesSchluessels`): dieselben Zahlen wie die
 * Vorbelegung heissen deren Herkunft, alles andere `hand`. Rein.
 */
export function herkunftDerAnteile(
  anteile: ReadonlyArray<{ einheitId: string; anteil: number }>,
  vorlage: Anteilsvorlage | null | undefined,
): { herkunft: 'abrechnung' | 'hand'; quelleBelegId: string | null; zeitraumVon: string | null; zeitraumBis: string | null } {
  const gleich = vorlage !== null && vorlage !== undefined
    && JSON.stringify([...positiv(anteile)].sort()) === JSON.stringify([...positiv(vorlage.anteile)].sort());
  if (gleich && vorlage.herkunft === 'abrechnung' && vorlage.zeitraumVon !== null && vorlage.zeitraumBis !== null) {
    return {
      herkunft: 'abrechnung',
      quelleBelegId: vorlage.quelleBelegIds[0] ?? null,
      zeitraumVon: vorlage.zeitraumVon,
      zeitraumBis: vorlage.zeitraumBis,
    };
  }
  return { herkunft: 'hand', quelleBelegId: null, zeitraumVon: null, zeitraumBis: null };
}

/** Die Vorlagen fuer mehrere Kostenarten, in der gegebenen Reihenfolge, ohne doppelte. */
export function schluesselvorlagen(
  codes: readonly string[],
  g: Vorlagengrundlage,
  stichjahr: number | null,
  beleg?: Belegzusammenhang,
): Schluesselvorlage[] {
  return [...new Set(codes)].map((code) => schluesselvorlage(code, g, stichjahr, beleg));
}

/** Woher ein gespeicherter Schluessel stammt. Dieselben Werte wie die Bedingung in Migration 0078. */
export type Schluesselherkunft = 'eigene_abrechnung' | 'vermieter';

/**
 * Die Herkunft eines Schluessels beim Bestaetigen einer Rechnung.
 *
 * **Der Server bestimmt sie, nicht die Seite.** Stimmt der geschickte
 * Schluessel mit der Vorbelegung aus der alten Abrechnung ueberein -- bei einer
 * Direktzuordnung auch in der Einheit --, gilt er als von dort uebernommen.
 * Die Herkunft bleibt gespeichert und wird angezeigt; eine eigene Durchsicht
 * verlangt sie seit ADR 0368 nicht mehr. Alles andere hat er gewaehlt, auch
 * den Katalogvorschlag ueber den Knopf und eine Vorbelegung aus der
 * bestaetigten Praxis.
 *
 * Null genau dann, wenn kein Schluessel da ist (Bedingung
 * `kp_herkunft_genau_mit_schluessel`).
 */
export function herkunftDesSchluessels(
  position: {
    schluessel: Umlageschluessel | null;
    einheitId: string | null;
    /** Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357). */
    anteile?: ReadonlyArray<{ einheitId: string; anteil: number }> | null;
  },
  vorlage: Schluesselvorlage | undefined,
): Schluesselherkunft | null {
  if (position.schluessel === null) return null;
  const v = vorlage?.vorbelegung;
  // Bei einer Direktzuordnung auch die Einheit, und an mehrere Einheiten die
  // Anteile: dieselbe Einheit, oder dasselbe Verhaeltnis wie die vorbelegten.
  const direktGleich = (): boolean => {
    if (v?.einheitId != null) return v.einheitId === position.einheitId;
    const vorbelegt = vorlage?.anteile?.anteile ?? null;
    if (vorbelegt === null) return false;
    const geschickt = position.anteile && position.anteile.length > 0
      ? position.anteile
      : position.einheitId !== null ? [{ einheitId: position.einheitId, anteil: 1 }] : [];
    return gleichesVerhaeltnis(geschickt, vorbelegt);
  };
  if (
    v !== undefined && v !== null
    && v.herkunft === 'eigene_abrechnung'
    && v.schluessel === position.schluessel
    && (position.schluessel !== 'direktzuordnung' || direktGleich())
  ) return 'eigene_abrechnung';
  return 'vermieter';
}

/** Eine Kostenzeile, soweit `offeneSchluessel` sie braucht. */
export type Schluesselstand = {
  id: string;
  schluessel: Umlageschluessel | null;
};

/**
 * Was eine Abrechnung an den Schluesseln anhaelt: Zeilen ohne Schluessel.
 *
 * Bis zum 2026-10-15 hielt auch ein Schluessel aus der alten Abrechnung an,
 * bis er in der gesammelten Durchsicht bestaetigt war (`nichtDurchgesehen`,
 * ADR 0254, Punkt 4). Seit ADR 0368, Punkt 4, zaehlt eine Zeile mit
 * Schluessel mit diesem Schluessel, gleich woher er stammt.
 */
export function offeneSchluessel<T extends Schluesselstand>(zeilen: readonly T[]): {
  ohneSchluessel: T[];
} {
  return { ohneSchluessel: zeilen.filter((z) => z.schluessel === null) };
}
