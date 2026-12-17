// Steht in einer Datei ein zweites Schreiben?
//
// Warum es das gibt. Am 2026-09-29 enthielten zwei Dateien je zwei Schreiben
// und wurden als eines gelesen. Ein neunseitiger Mietvertrag trug als letzte
// Seite einen eigenen Brief (Umzug in eine andere Wohnung, Kautionserhoehung),
// und das Modell nahm von dort die Etage des Vertrags. Eine zweiseitige
// "Mieterhoehung" war eine Bestaetigung von 2025 und eine Erhoehung von 2019;
// gelesen wurde eine Mischung aus beiden, und die Summenprobe stimmte nicht.
//
// Getrennt wird hier nichts. Wo ein Dokument endet und das naechste beginnt,
// entscheidet das Zusammenfuegen der Blaetter (ADR 0088, lib/beleg/
// gruppierung.ts), und innerhalb einer Datei entscheidet es gar nicht: eine
// Datei ist dort immer ein Stueck. Diese Datei sagt nur, **ab welcher Seite
// vermutlich ein eigenes Schreiben steht**, damit der Vermieter weiss, wo er
// nachsehen muss. ADR 0219.
//
// Rein und ohne Modell. Zwei Merkmale muessen zusammenkommen:
//
//   1. Das vorige Schreiben ist zu Ende: die Seite davor traegt "Seite N von
//      N" als letzte Seitenangabe, oder sie schliesst mit einem Gruss.
//   2. Die Seite beginnt wie ein Brief: eine Anrede, und davor, im Briefkopf,
//      ein Datum.
//
// Eines allein reicht nicht. Ein Gruss steht auch auf der letzten Seite eines
// einzelnen Briefes, und ein Datum auf jeder Vertragsseite mit Mietbeginn.
//
// Und zwei Faelle sind ausgenommen, obwohl sie so aussehen (Durchsicht vom
// 2026-09-29): eine Anlage des Dokuments davor — die Hausordnung hinter dem
// Vertrag beginnt mit "Stand: 01.01.2012" und "Liebe Mieterinnen und Mieter" —
// und eine Zustimmung, die auf das Schreiben davor antwortet und dessen Datum
// nennt.
// Die Muster stehen hier und nicht in gruppierung.ts, obwohl sie aehnlich
// aussehen: dort entscheiden sie ueber das Zusammenfuegen, hier nur ueber
// einen Hinweis, und eine Aenderung am einen soll das andere nicht still
// mitnehmen.

import { HERKUNFT, type Befund } from './pruefung.ts';
import type { Wort } from './verankerung.ts';

/** Eine Seite eines Dokuments: ihre Nummer, ihre Datei, ihr Text. */
export type Textseite = {
  /** Die laufende Nummer im Dokument, ab 1, wie der Pruefbildschirm sie zeigt. */
  nummer: number;
  /** Die Datei, aus der die Seite kommt. Ein Schreiben wird nur innerhalb einer Datei gesucht. */
  datei: string;
  text: string;
  /**
   * Die Woerter der Texterkennung mit ihrer Sicherheit, wo sie zur Hand sind.
   * Fuer Angaben, die am Text gelesen werden, etwa die Wohnungsnummer aus Kopf
   * oder Paragraph 1 (ADR 0390). Fehlend heisst: keine Sicherheit.
   */
  woerter?: Wort[];
};

/** Wo ein zweites Schreiben beginnt, und von wann es ist, wenn das dasteht. */
export type ZweitesSchreiben = { seite: number; datum: string | null };

const SEITENANGABE = /Seite\s+(\d+)\s+von\s+(\d+)/gi;

const GRUSS = /(?:mit\s+)?(?:freundlich(?:e|en|em)|besten|beste|viele[nr]?|herzliche[nr]?|liebe[nr]?)\s+gr(?:ü|ue)(?:ß|ss)(?:e|en)?\b|mit\s+freundlichem\s+gru(?:ß|ss)\b|hochachtungsvoll/i;

/* Eine Anrede am Zeilenanfang, auch hinter Auszeichnung. */
const ANREDE = /^[\s#>*_-]*(?:sehr\s+geehrte[rs]?|liebe[rs]?|guten\s+tag|hallo)\b/im;

/* Ein Datum im Briefkopf: "26.11.2025", "Musterstadt, 26.03.2019", "1. Oktober 2019". */
const DATUM = /(?<!\d)\d{1,2}\s*\.\s*\d{1,2}\s*\.\s*(?:\d{4}|\d{2})(?!\d)|(?<!\d)\d{1,2}\.\s*(?:Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4}/gi;

/* Wie weit oben die Anrede stehen darf. Ein Briefkopf mit Absender,
   Empfaenger, Ort und Datum und einer Betreffzeile sind gemessen gut 300
   Zeichen; das Fuenffache laesst Raum fuer Fusszeilen und Logos. */
const KOPF_HOECHSTENS = 1500;

/* Eine Anlage des Dokuments davor, kein eigenes Schreiben: die Hausordnung
   eines Vertrags, das Uebergabeprotokoll, "Anlage 1". Steht im Kopf der Seite,
   also vor der Anrede. */
const ANLAGE = /\b(?:Anlage|Hausordnung|(?:Wohnungs)?(?:Ü|Ue|U)bergabeprotokoll|Lastschriftmandat)/i;

/* Eine Antwort auf das Schreiben davor: eine Zustimmung, ein Einverstaendnis. */
const ANTWORT = /zustimm|einverst(?:ä|ae)ndnis|einverstanden/i;

function beendet(text: string): boolean {
  const angaben = [...text.matchAll(SEITENANGABE)];
  const letzte = angaben[angaben.length - 1];
  if (letzte && Number(letzte[1]) === Number(letzte[2]) && Number(letzte[2]) > 0) return true;
  return GRUSS.test(text);
}

function briefanfang(text: string, davor: string): { datum: string } | null {
  const anrede = ANREDE.exec(text);
  if (!anrede || anrede.index > KOPF_HOECHSTENS) return null;
  const kopf = text.slice(0, anrede.index);
  const daten = [...kopf.matchAll(DATUM)].map((d) => d[0].replace(/\s+/g, ' ').trim());
  if (daten.length === 0) return null;
  // Eine Anlage gehoert zum Dokument davor, auch wenn sie mit Datum und
  // Anrede beginnt ("Stand: 01.01.2012 ... Liebe Mieterinnen und Mieter").
  if (ANLAGE.test(kopf)) return null;
  // Eine Zustimmung, die ein Datum der Seite davor nennt ("... zu Ihrem
  // Mieterhoehungsverlangen vom 15.03.2019"), antwortet auf dieses Schreiben
  // und ist kein neues.
  const kompakt = (s: string) => s.replace(/\s+/g, '');
  if (ANTWORT.test(kopf) && daten.some((d) => kompakt(davor).includes(kompakt(d)))) return null;
  return { datum: daten[daten.length - 1] };
}

/**
 * Die erste Seite, auf der innerhalb derselben Datei ein eigenes Schreiben
 * beginnt, oder null.
 *
 * Die erste Seite einer Datei zaehlt nie: dort beginnt das Dokument selbst.
 * Ein Uebergang zwischen zwei Dateien zaehlt ebenfalls nicht — ob zwei
 * Dateien zusammengehoeren, ist die Frage des Zusammenfuegens, nicht dieses
 * Hinweises.
 */
export function zweitesSchreiben(seiten: readonly Textseite[]): ZweitesSchreiben | null {
  return schreibenAnfaenge(seiten)[0] ?? null;
}

/**
 * Jede Seite, auf der innerhalb derselben Datei ein eigenes Schreiben
 * beginnt, in ihrer Reihenfolge. Dieselben Merkmale wie `zweitesSchreiben`.
 * Seit ADR 0392: nennt der Text mehr Briefe, als gelesen sind, bleibt der
 * Hinweis auf den ersten, der fehlt.
 */
export function schreibenAnfaenge(seiten: readonly Textseite[]): ZweitesSchreiben[] {
  const raus: ZweitesSchreiben[] = [];
  for (let i = 1; i < seiten.length; i += 1) {
    const vorige = seiten[i - 1];
    const diese = seiten[i];
    if (vorige.datei !== diese.datei) continue;
    if (!beendet(vorige.text)) continue;
    const anfang = briefanfang(diese.text, vorige.text);
    if (anfang) raus.push({ seite: diese.nummer, datum: anfang.datum });
  }
  return raus;
}

/**
 * Die Seiten, die zu einem anderen Schreiben gehoeren als das Dokument selbst,
 * fuer den Rahmen (Issue #1240): ab jedem Anfang aus `schreibenAnfaenge` bis
 * zum Ende seiner Datei, und die erste Seite einer Datei, die als Brief
 * beginnt und endet, ein Anschreiben vor dem Vertrag. Waeren das alle Seiten,
 * ist das Dokument selbst ein Schreiben, und keine Seite ist fremd.
 */
export function seitenFremderSchreiben(seiten: readonly Textseite[]): Set<number> {
  const anfaenge = new Set(schreibenAnfaenge(seiten).map((a) => a.seite));
  const fremd = new Set<number>();
  let imSchreiben = false;
  seiten.forEach((seite, i) => {
    const ersteDerDatei = i === 0 || seiten[i - 1].datei !== seite.datei;
    if (ersteDerDatei) imSchreiben = false;
    if (anfaenge.has(seite.nummer)) imSchreiben = true;
    const anschreiben = ersteDerDatei && briefanfang(seite.text, '') !== null && beendet(seite.text);
    if (imSchreiben || anschreiben) fremd.add(seite.nummer);
  });
  return fremd.size === seiten.length ? new Set() : fremd;
}

/**
 * Der Hinweis dazu, fuer den Vertrag oder die Mietanpassung.
 *
 * Leicht und `nur_auffaellig`: er widerspricht keinem Wert, er sagt, wo die
 * Werte herkommen koennten. Welche davon zum Vertrag gehoeren, entscheidet der
 * Vermieter.
 */
export function hinweisAufZweitesSchreiben(
  z: ZweitesSchreiben,
  bogen: 'mietvertrag' | 'mietanpassung',
): Befund {
  const von = z.datum ? ` vom ${z.datum}` : '';
  const art = bogen === 'mietvertrag' ? 'vertrag_zweites_schreiben' : 'anpassung_zweites_schreiben';
  return {
    feld: 'dokument',
    gewicht: 'leicht',
    art,
    herkunft: HERKUNFT[art],
    text: bogen === 'mietvertrag'
      ? `Ab Seite ${z.seite} steht vermutlich ein eigenes Schreiben${von}. Die Datei wurde als ein `
        + 'Dokument gelesen; Angaben von dort können in die gelesenen Werte geraten sein. '
        + 'Prüfen Sie, ob sie zum Vertrag gehören.'
      : `Ab Seite ${z.seite} steht vermutlich ein eigenes Schreiben${von}. Die Datei wurde als ein `
        + 'Dokument gelesen; Beträge und Daten können aus beiden Schreiben stammen. '
        + 'Prüfen Sie, welches Schreiben gemeint ist.',
  };
}
