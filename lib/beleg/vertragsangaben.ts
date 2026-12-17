// Gegenproben auf den Angaben eines gelesenen Mietvertrags.
//
// Alle sind rein und fragen kein Modell: sie halten, was gelesen wurde,
// gegen den Textausschnitt, aus dem es stammen soll, und gegen den Text der
// Seiten. Sie stehen hier und nicht in `pruefeMietvertrag`, weil sie beim
// **Vorschlag** wirken und nicht beim Lesen — so greifen sie auch bei
// Vertraegen, die schon gelesen sind.
//
// Anlass war ein Vertrag am 2026-09-20: die Postleitzahl des Vermieters stand
// beim Mietobjekt, die Lage hiess "DG Geschoss-links – rechts", und die
// gemeinsame Vorauszahlung war auf dem Bildschirm nicht als solche zu sehen.
//
// Seit ADR 0219 (2026-09-29) ein Grundsatz mehr: **ein Wert ohne Stuetze auf
// dem Blatt gilt nicht als gelesen**, und ein Hinweis behauptet nur, was
// festgestellt ist. Dazu kamen die Personenzahl, das Datum, doppelt benutzte
// Betraege, und die gemeinsame Vorauszahlung auf Vordrucken ohne eigene
// Heizkostenzeile.

import {
  HERKUNFT, aufzaehlung, datumAlsText, inEuro as inEuroText, istDatum, mietsachenAus, zahlDesBetrags, type Befund,
  type RohMietvertrag,
} from './pruefung.ts';
import {
  alleVerankerungen, datumsangaben, gestuetzt, istDasselbeDatum, stelleImBereich, type Verankerung,
} from './verankerung.ts';
import { gerechneteMietbetraege, rechnungAlsText, type Blattprobe, type Rechnung } from './gerechnet.ts';

/**
 * Die Postleitzahl des Mietobjekts, aber nur, wenn sie bei dessen Anschrift
 * steht.
 *
 * Nennt der Vertrag beim Objekt nur Strasse und Ortsteil, fuellt das Modell
 * die Luecke gern aus der Anschrift des Vermieters — oder, gemessen am
 * 2026-09-29, aus dem Ortsteil selbst: die gelesene Zahl stand auf keiner der
 * zehn Seiten. Ein leeres Feld fragt der Pruefbildschirm nach, ein falsch
 * gefuelltes bemerkt niemand.
 *
 * Der Satz dazu sagt nur, was festgestellt ist. Steht die Zahl an anderer
 * Stelle im Text der Seiten, sagt er das; steht sie nirgends oder sind die
 * Seiten nicht zur Hand, sagt er nur, dass bei der Anschrift keine steht.
 * Bis zum 2026-09-29 behauptete er immer "an anderer Stelle — vermutlich bei
 * Vermieter oder Mieter", auch fuer eine Zahl, die es im Dokument nicht gab.
 *
 * Ohne Textausschnitt gibt es nichts, wogegen zu halten waere; dann bleibt
 * der Wert stehen. Das ist keine Nachsicht, sondern die Grenze der Probe.
 */
export function plzAusObjektanschrift(
  plz: string | null,
  anschriftFundstelle: string | null,
  seitentexte: readonly string[] = [],
): { plz: string | null; befund: Befund | null } {
  const wert = plz?.trim() ?? '';
  if (wert === '') return { plz: null, befund: null };
  const stelle = anschriftFundstelle?.trim() ?? '';
  if (stelle === '') return { plz: wert, befund: null };
  // Dieselbe Stuetze, die auch die Verankerung verlangt (verankerung.ts):
  // steht sie dort, steht sie hier.
  if (gestuetzt('kompakt', wert, stelle)) return { plz: wert, befund: null };
  const anderswo = seitentexte.some((t) => gestuetzt('kompakt', wert, t));
  return {
    plz: null,
    befund: {
      feld: 'objekt_plz',
      gewicht: 'leicht',
      art: 'vertrag_plz_nicht_bei_anschrift',
      herkunft: HERKUNFT.vertrag_plz_nicht_bei_anschrift,
      // Die Zahl selbst steht nicht im Satz (ADR 0390, Issue #911): es war die
      // der Vermieterin, und wer sie im Satz liest, traegt sie ein. Bis zum
      // 2026-10-16 hiess es „‹Zahl› steht an anderer Stelle im Vertrag“.
      text: anderswo
        ? 'Im Vertrag steht bei der Anschrift des Objekts keine Postleitzahl. Die Postleitzahl an anderer '
          + 'Stelle im Vertrag gehört vermutlich zu Vermieter oder Mieter.'
        : 'Im Vertrag steht bei der Anschrift des Objekts keine Postleitzahl. Tragen Sie sie selbst ein.',
    },
  };
}

/* "links – rechts", "links - rechts", "links/rechts", "rechts – links – Mitte":
   mindestens zwei Seitenwoerter, getrennt durch Strich oder Schraegstrich. Ein
   einzelnes "links" ist eine Angabe und keine Auswahl. */
const SEITE = '(?:links|rechts|mitte)';
const AUSWAHL = new RegExp(`\\b${SEITE}(?:\\s*[–—/-]\\s*${SEITE})+\\b`, 'i');

/**
 * Die Lage der Wohnung ohne eine stehengebliebene Auswahl des Vordrucks.
 *
 * Auf Vordrucken steht "im ___ Geschoss links – rechts". Welche Seite gilt,
 * zeigt eine Streichung oder ein Kreuz — oder es ist gar nichts gestrichen
 * (gemessen am 2026-09-29: einmal nichts, einmal zwei von drei Seiten). Die
 * Texterkennung liefert den Strich nicht mit (gemessen am 2026-09-20: kein
 * Streichzeichen in der Lesung), also stehen alle Woerter gleichberechtigt
 * da. Welche Seite gilt, wird deshalb nicht geraten, sondern gefragt — und
 * der Satz dazu behauptet keine Streichung, die niemand gesehen hat.
 */
/* Nebenraeume, die neben der Einheit vermietet sind und nicht zu ihrer Lage gehoeren. */
const NEBENRAUM = String.raw`(?:Keller(?:raum|abteil)?|Stellpl(?:a|ä)tz(?:e)?|Garage|Dachboden(?:raum|abteil)?|Speicher(?:raum)?|Abstellraum|Bodenraum)`;
const VOR_NEBENRAUM = new RegExp(String.raw`\s*(?:[,;/]|\b[b-e]\)|\bund\b|\bsowie\b|\bnebst\b)\s*(?:[b-e]\)\s*)?(?:ein(?:en|e)?\s+)?${NEBENRAUM}\b[\s\S]*$`, 'i');

/**
 * Die Lage der Einheit ohne die Nebenraeume, die der Vertrag daneben nennt
 * (Issue #1317, Notiz 26; Lasse, 2026-10-22: ja). Rein.
 *
 * „Erdgeschoss: Einheit Nr. 11 (Gewerbe-Einheit), Kellerraum Nr. 1“ wird
 * „Erdgeschoss, Einheit Nr. 11“. Der Keller bleibt, was er ist: eine Sache in
 * `mietsachen`. Abgeschnitten wird nur vor einem Nebenraum, der nach einem
 * Trenner steht; eine Lage, die mit ihm beginnt („Kellergeschoss links“),
 * bleibt. Dazu faellt ein vorangestelltes „a)“ weg, eine Klammer, die nur die
 * Art der Einheit nennt, und der Doppelpunkt nach dem Geschoss.
 */
export function lageOhneNebenraeume(lage: string | null): string | null {
  if (lage === null) return null;
  const ohne = lage
    .replace(VOR_NEBENRAUM, '')
    .replace(/^\s*a\)\s*/i, '')
    .replace(/\s*\((?:Gewerbe|Wohn|Laden|B(?:ü|ue)ro)[- ]?(?:einheit|raum|fl(?:ä|ae)che)?\)/gi, '')
    .replace(/^([^:]{2,30}):\s*/, '$1, ')
    .replace(/[\s,;]+$/, '')
    .trim();
  return ohne === '' ? lage : ohne;
}

export function lageOhneAuswahl(lage: string | null): { lage: string | null; befund: Befund | null } {
  const wert = lage?.trim() ?? '';
  if (wert === '') return { lage: null, befund: null };
  const treffer = wert.match(AUSWAHL);
  if (!treffer) return { lage: ohneGeschosswort(wert), befund: null };

  const rest = ohneGeschosswort(wert.replace(AUSWAHL, ' ').replace(/\s+/g, ' ').replace(/[\s–—/,-]+$/, '').trim());
  return {
    lage: rest === '' ? null : rest,
    befund: {
      feld: 'einheit_lage',
      gewicht: 'leicht',
      art: 'vertrag_lage_auswahl',
      herkunft: HERKUNFT.vertrag_lage_auswahl,
      // Die Auswahl in geraden Anfuehrungszeichen: app/texte/vertragsbefunde.ts
      // liest sie dort heraus.
      text: `Bei der Lage stehen im Vertrag mehrere Angaben zur Auswahl ("${treffer[0]}"). `
        + 'Welche davon gilt, war nicht sicher zu erkennen. Prüfen und bestätigen Sie die Lage.',
    },
  };
}

/* Ein Geschosskuerzel, hinter dem das gedruckte Wort des Vordrucks steht:
   "im ___ Geschoss", handschriftlich "UG". "1. Geschoss" und "1 Geschoss"
   bleiben: dort ist das Wort das Geschoss selbst. */
const GESCHOSSWORT = /\b(EG|OG|DG|UG|KG)\s*[-–]?\s*Gescho(?:ss|ß)\b[\s-]*/gi;

/* "U6" vor dem gedruckten Wort: die Handschrift "UG", die Texterkennung las
   das G als 6. Ein sechstes Untergeschoss gibt es in einem Wohnhaus nicht. */
const U6_VOR_GESCHOSS = /\bU6\s*[-–]?\s*Gescho(?:ss|ß)\b[\s-]*/gi;

/**
 * Die Lage ohne das gedruckte Wort "Geschoss" hinter einem Geschosskuerzel.
 * ADR 0390, Issue #911 (Notiz 20): aus "UG Geschoss" wurde der Name der
 * Einheit "UG Geschoss", das Geschoss stand doppelt. Und "U6 Geschoss" ist
 * "UG": nur so steht es eindeutig da, mit dem gedruckten Wort dahinter; ein
 * "U6" ohne es bleibt, wie es ist, und gilt als unklar (`lageUnklar`). Rein.
 */
export function ohneGeschosswort(lage: string): string {
  return lage
    .replace(U6_VOR_GESCHOSS, 'UG ')
    .replace(GESCHOSSWORT, '$1 ')
    .replace(/\s+/g, ' ')
    .replace(/[\s–—/,-]+$/, '')
    .trim();
}

/**
 * Ob in einer Lage ein Geschoss steht, das sich nicht sicher lesen laesst:
 * "U" mit einer Ziffer, die kein Untergeschoss zaehlt ("U6" ohne das
 * gedruckte Wort dahinter). ADR 0390: im Zweifel fragen statt raten. Rein.
 */
export function lageUnklar(lage: string | null): boolean {
  return /\bU\s?[3-9]\b/i.test(lage ?? '');
}

/* Die Seiten, die ein Vordruck zur Wahl druckt: ausgeschrieben ("links –
   rechts", "links / Mitte / rechts") oder gekuerzt ("r./m./l."). */
const SEITE_KURZ_AUSWAHL = /\b([lrm])\.\s*\/\s*([lrm])\.(?:\s*\/\s*([lrm])\.)?/i;
const SEITENWORT: Record<string, string> = { l: 'links', r: 'rechts', m: 'Mitte', links: 'links', rechts: 'rechts', mitte: 'Mitte' };
const EINE_SEITE = /\b(links|rechts|mitte)\b/gi;

/**
 * Welche Seiten der Vordruck an der Stelle der Lage zur Wahl druckt, aus der
 * Fundstelle der Lage. Leer, wo keine Auswahl steht. Rein.
 */
export function seitenZurWahl(fundstelle: string | null): string[] {
  const text = fundstelle ?? '';
  const kurz = SEITE_KURZ_AUSWAHL.exec(text);
  if (kurz) return [...new Set(kurz.slice(1).filter(Boolean).map((k) => SEITENWORT[k.toLowerCase()]))];
  const lang = text.match(AUSWAHL);
  if (!lang) return [];
  return [...new Set((lang[0].match(EINE_SEITE) ?? []).map((w) => SEITENWORT[w.toLowerCase()]))];
}

/**
 * Die Lage ohne eine Seite, die nicht sicher gilt. ADR 0390 zu ADR 0219
 * (Offene Punkte: Streichungen und Kreuze in Auswahlzeilen). Rein.
 *
 * Druckt der Vordruck die Seiten zur Wahl, laesst sich nicht lesen, welche
 * gilt: Streichungen kommen in keiner Lesung an (gemessen am 2026-10-10), und
 * aus einem leeren "r./m./l." las das Modell "rechts" (Issue #911, B-B2;
 * gestrichenes "links" als "links", B-B3). Die Seite bleibt dann offen, und
 * gefragt wird; vorgegeben wird keine. `seiten` sind die zur Wahl, fuer die
 * Frage. Hat die Lage keine Seite oder der Vordruck keine Auswahl, bleibt sie.
 */
export function seiteOffen(
  lage: string | null,
  fundstelle: string | null,
): { lage: string | null; seiten: string[] } | null {
  const seiten = seitenZurWahl(fundstelle);
  if (seiten.length < 2) return null;
  const wert = lage ?? '';
  const ohne = wert.replace(EINE_SEITE, ' ').replace(/\s+/g, ' ').replace(/[\s–—/,-]+$/, '').replace(/^[\s–—/,-]+/, '').trim();
  return { lage: ohne === '' ? null : ohne, seiten };
}

/* Eine eigene Zeile fuer die Heizkostenvorauszahlung, gleich wie sie heisst
   und wie sie umbrochen ist: "d) Heizkosten / Warmwasser-Vorauszahlung" auch
   als "Warmwasser-\nVorauszahlung", "Heizkostenvorauszahlung",
   "Heizkosten-Voraus-\nzahlung", "Heizkostenvorschuss", "Abschlag Heizung",
   "Vorauszahlung auf die Heizkosten", "Heizung/Warmwasser",
   "Heizkostenpauschale". Gesucht wird im Fliesstext der Seite
   (`alsFliesstext`), damit ein Zeilenumbruch nichts versteckt. Die Durchsicht
   vom 2026-09-29 hat gezeigt, dass eine umbrochene oder anders benannte Zeile
   sonst als fehlend galt — und dann blendete das Kaestchen genau das leere
   Feld aus, das den Lesefehler zeigen wuerde. */
const ZAHLUNG = String.raw`(?:voraus\s*zahlung|vorschu(?:ss|ß)|abschlag|pauschale)`;
const HEIZKOSTENZEILE = [
  new RegExp(String.raw`heiz\w*[^;]{0,40}?${ZAHLUNG}`, 'i'),
  new RegExp(String.raw`${ZAHLUNG}\w*[^;]{0,40}?heiz`, 'i'),
  // Nicht die Beschreibung der Anlage: „Die Sammelheizung und
  // Warmwasserversorgung kann der Vermieter …“ auf Seite 6 und „Etagenheizung
  // und Warmwasserversorgungsanlagen“ im Anhang desselben Vordrucks sind keine
  // Zeile fuer einen Betrag (Issue #1317, Nachpruefung vom 2026-10-27: 0 von 16).
  /heiz(?:kosten|ung)\s*(?:\/|und|u\.|&|\+)\s*warmwasser(?!\s*-?\s*(?:versorgung|bereitung|erzeugung|anlage))/i,
];

/**
 * Eine Seite als eine Zeile, Umbrueche und Tabellenstriche zu Leerzeichen —
 * in zwei Lesarten des Strichs am Zeilenende. "Warmwasser-\nVorauszahlung"
 * behaelt ihn, "Voraus-\nzahlung" verliert ihn; welche gemeint ist, sagt der
 * Text nicht, also wird in beiden gesucht.
 */
function alsFliesstext(text: string): string[] {
  const t = text.replace(/­/g, '').replace(/¬/g, '-');
  const zeile = (s: string) => s.replace(/[|\s]+/g, ' ');
  const umbruch = /(\S)-[ \t]*\n\s*(?=\S)/g;
  return [zeile(t.replace(umbruch, '$1-')), zeile(t.replace(umbruch, '$1'))];
}

function hatHeizkostenzeile(seiten: readonly string[]): boolean {
  return seiten.some((t) => alsFliesstext(t).some((f) => HEIZKOSTENZEILE.some((m) => m.test(f))));
}

/* Eine Zusatzzeile, die die vermietete Einheit selbst nennt (Issue #1317). */
const PACHTSACHE = /Gewerbe(?:anteil|einheit|-Einheit|fl(?:ä|ae)che|raum|r(?:ä|ae)ume)|Pacht(?:sache|objekt|fl(?:ä|ae)che)|Gesch(?:ä|ae)ftsr(?:ä|ae)um|Laden(?:lokal|fl(?:ä|ae)che)?\b|Praxisr(?:ä|ae)um/i;

/* „sämtliche Betriebskosten“, in den Schreibweisen der Texterkennung (Issue #1317). */
const SAEMTLICHE_BETRIEBSKOSTEN = /s(?:ä|ae|a)mtliche(?:n)?\s+Betriebskosten/i;
const VORAUSZAHLUNG = /voraus|Vorschuss|Abschlag/i;
/* Eine Zeile der Heizkosten, die statt eines Betrags auf die Zeilen d und e verweist: „d + e“, „d+e“. */
const HEIZKOSTEN_MIT_VERWEIS = /Heiz\w*[^\n]{0,80}?\bd\s*\+\s*e\b/i;
/* Dasselbe, wenn der Vordruck Beschriftung und Betrag in zwei Spalten fuehrt:
   die Texterkennung gibt erst „a) Wohnung … d) Heizkosten / Warmwasser-
   Vorauszahlung“ aus und danach die Tabelle der Betraege, in der eine Zelle
   nur „d +e“ traegt. Dazwischen liegen ueber 200 Zeichen (Issue #1317,
   Nachpruefung vom 2026-10-27). Gilt nur, wenn die Zeile d die Heizkosten ist. */
const ZEILE_D_HEIZKOSTEN = /(?:^|\n)\s*d\)\s*Heiz/i;
const ZELLE_NUR_D_PLUS_E = /(?:^|\n|\|)[ \t]*d\s*\+\s*e[ \t]*(?:\||\n|$)/i;

/* Ein angekreuztes Kaestchen vor der Zentral- oder Sammelheizung, und keines
   vor einer Heizung, die der Mieter selbst betreibt. */
const KREUZ = '(?:☑|☒|✓|✔|✗|✘|\\[[xX]\\])';
const ZENTRAL_ANGEKREUZT = new RegExp(`${KREUZ}\\s*(?:Zentral|Sammel)heizung`, 'i');
const EIGENE_HEIZUNG_ANGEKREUZT = new RegExp(`${KREUZ}\\s*(?:Etagenheizung|Einzelofen|Einzel(?:ö|oe)fen|Gaseinzel|Nachtspeicher)`, 'i');

/**
 * Ob der Vertrag Betriebs- und Heizkosten in einem Betrag ausweist.
 *
 * Der Fragebogen traegt den gemeinsamen Betrag bei den Betriebskosten ein und
 * laesst die Heizkosten leer. Das allein sagt noch nichts — viele Vertraege
 * haben schlicht keine Heizkostenvorauszahlung. Gemeinsam heisst es erst, wenn
 * eines dieser Merkmale dasteht:
 *
 * 1. Der Textausschnitt des Betrags nennt die Heizung.
 * 2. Die Anmerkung des Modells nennt die Heizung und einen gemeinsamen Betrag.
 * 3. Seit ADR 0219: **Der Vordruck hat keine eigene Zeile fuer die
 *    Heizkostenvorauszahlung, und die Zentralheizung ist angekreuzt.** Das ist
 *    der Vordruck des Verlags fuer Hausbesitzer in der Fassung 10/2021: unter
 *    "Die Miete betraegt monatlich fuer" stehen Wohnung, Garage, Einbaukueche
 *    und "Betriebskosten-Vorauszahlung", und die Betriebskosten zaehlen die
 *    zentrale Heizungsanlage mit auf. Gemessen am 2026-09-29 an zwei
 *    Vertraegen dieser Fassung; die drei aelteren Vordrucke desselben Hauses
 *    haben die Zeile "d) Heizkosten / Warmwasser-Vorauszahlung" und fallen
 *    nicht darunter.
 *
 * Nicht darunter faellt auch die handschriftliche Klammer ueber zwei Zeilen,
 * obwohl sie auf drei Vertraegen genau das hiess: die Texterkennung las sie
 * einmal als "3" und zweimal gar nicht, und aus einer Ziffer auf einer
 * Zeile laesst sich keine Klammer machen. Im Zweifel wird nicht vorbelegt —
 * ein gesetztes Kaestchen versteckt das Feld fuer die Heizkosten.
 */
export function vorauszahlungInEinemBetrag(
  roh: {
    vorauszahlung_betriebskosten?: unknown;
    vorauszahlung_heizkosten?: unknown;
    vorauszahlung_betriebskosten_fundstelle?: unknown;
    anmerkung?: unknown;
  },
  seitentexte: readonly string[] = [],
): boolean {
  const text = (w: unknown) => (typeof w === 'string' ? w.trim() : '');
  if (text(roh.vorauszahlung_betriebskosten) === '') return false;
  if (text(roh.vorauszahlung_heizkosten) !== '') return false;
  const heizung = /heiz/i;
  const fundstelle = text(roh.vorauszahlung_betriebskosten_fundstelle);
  if (heizung.test(fundstelle)) return true;
  // Die Anmerkung des Modells nur mit ganzen Woertern (Issue #1317, Notiz 17):
  // „beheizte Fläche“ und „Restbetrag“ setzten den Haken bis zum 2026-10-26
  // zufaellig.
  const anmerkung = text(roh.anmerkung);
  if (/\bheiz(?:kosten|ung)\w*/i.test(anmerkung)
    && /\b(?:in einem Betrag|ein(?:en)? (?:gemeinsamen )?Betrag|zusammen|gemeinsam\w*)\b/i.test(anmerkung)) return true;

  const seiten = seitentexte.filter((t) => t.trim() !== '');
  if (seiten.length === 0) return false;
  // Die Heizkostenzeile verweist auf die Zeile davor: „d) Heizkosten: d + e“
  // (Issue #1317, Notiz 17, Vertrag im 2. OG links). Lasse am 2026-10-22: ja.
  if (seiten.some((t) => alsFliesstext(t).some((f) => HEIZKOSTEN_MIT_VERWEIS.test(f)))) return true;
  if (seiten.some((t) => ZEILE_D_HEIZKOSTEN.test(t) && ZELLE_NUR_D_PLUS_E.test(t))) return true;
  // Im Zweifel nicht: jede Spur einer eigenen Heizkostenzeile genuegt.
  if (hatHeizkostenzeile(seiten)) return false;
  // Ein Betrag fuer **saemtliche** Betriebskosten, ohne eigene Heizkostenzeile
  // (Issue #1317, Notiz 17): der Vordruck der Verwaltung aus dem Testlauf vom
  // 2026-10-22, 16 Vertraege. Lasse am 2026-10-22: er schliesst die Heizung
  // ein. Ob das nach § 2 BetrKV allgemein gilt, ist ungeprueft; die Regel
  // greift nur an diesem Wortlaut.
  if (SAEMTLICHE_BETRIEBSKOSTEN.test(fundstelle)
    || seiten.some((t) => alsFliesstext(t).some((f) => SAEMTLICHE_BETRIEBSKOSTEN.test(f) && VORAUSZAHLUNG.test(f)))) return true;
  return seiten.some((t) => ZENTRAL_ANGEKREUZT.test(t))
    && !seiten.some((t) => EIGENE_HEIZUNG_ANGEKREUZT.test(t));
}

// --- Die Beschriftung neben einem Wert (Issue #1240) ------------------------

/**
 * Je Feld des Mietvertrags die Woerter, die in der Zeile neben seinem Wert
 * stehen. Steht derselbe Wert mehrmals im Dokument, zeigt der Rahmen auf das
 * Vorkommen mit einer dieser Beschriftungen in derselben Zeile (`Ortswahl` in
 * bloecke.ts). Ein Feld, das hier fehlt, nimmt das erste Vorkommen im
 * Vertrag selbst.
 */
export const BESCHRIFTUNG_IM_VERTRAG: Readonly<Record<string, RegExp>> = {
  kaltmiete: /kalt|grundmiete|nettomiete|basismiete|\bpacht\b|\bwohnung\b|miete\s+f(?:ü|ue)r/i,
  vorauszahlung_betriebskosten: /betriebskosten|nebenkosten|betriebs-/i,
  vorauszahlung_heizkosten: /heiz|warmwasser/i,
  gesamtmiete: /gesamt|zusammen|insgesamt|\bsumme\b|(?:ü|ue)berweisungsbetrag/i,
  kaution: /kaution|sicherheit|b(?:ü|ue)rgschaft/i,
  mietbeginn: /beginn|einzug|(?:ü|ue)bergabe|\bab\s+(?:dem|den)\b/i,
  mietende: /\bende|endet|befristet|\bbis\s+(?:zum|einschlie)/i,
  wohnflaeche_m2: /fl(?:ä|ae)che|gr(?:ö|oe)(?:ß|ss)e/i,
  zimmer: /zimmer|r(?:ä|ae)ume/i,
  personenzahl_bei_einzug: /person/i,
};

// --- Ein Ende, das nur eine Kuendbarkeit ist (Issue #1317) -------------------

/* Ein Satz ueber die fruehestmoegliche Kuendigung, eine Mindestdauer oder
   einen Verzicht auf die Kuendigung: kein Ende des Mietverhaeltnisses. */
const NUR_KUENDBARKEIT = new RegExp([
  String.raw`fr(?:ü|ue|u)hestens\b[^§]{0,200}?k(?:ü|ue|u)ndb`,
  String.raw`k(?:ü|ue|u)ndb\w*[^§]{0,60}?fr(?:ü|ue|u)hestens`,
  String.raw`k(?:ü|ue|u)ndigungsverzicht`,
  String.raw`verzicht\w*[^§]{0,80}?k(?:ü|ue|u)ndigung`,
  String.raw`mindest(?:miet)?(?:dauer|laufzeit)`,
].join('|'), 'i');

/* Was ein Ende wirklich sagt: „endet am“, „befristet bis“, „auf die Dauer von“. */
const ECHTES_ENDE = /\bendet\b|\bbefristet\b|auf die Dauer von|\bl(?:ä|ae)uft\s+bis\b/i;

/** Die Schreibweisen eines Datums JJJJ-MM-TT, wie sie auf einem Vertrag stehen. */
function datumsformen(iso: string): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return [];
  const [, j, mo, t] = m;
  const tt = String(Number(t));
  const mm = String(Number(mo));
  return [...new Set([`${t}.${mo}.${j}`, `${tt}.${mm}.${j}`, `${t}.${mo}.${j.slice(2)}`, `${tt}.${mm}.${j.slice(2)}`])];
}

/**
 * Ob ein gelesenes Mietende nur der Tag ist, zu dem fruehestens gekuendigt
 * werden kann (Issue #1317, Notiz 11). Rein, ohne Modell (Regel 3).
 *
 * Im Testlauf vom 2026-10-22 standen in 13 Vertraegen desselben Vordrucks
 * „… laeuft auf unbestimmte Zeit. … frühestens zum 31.01.2025 ordentlich
 * kündbar“, und acht wurden als befristet mit Ende gelesen, einer davon ohne
 * Rueckfrage: das Mietverhaeltnis galt als beendet. Lasse am 2026-10-22:
 * „frühestens kündbar“ wird nie ein Ende, ohne Hinweis.
 *
 * **Nicht am gedruckten „unbestimmte Zeit“** (Lasse, 2026-10-26): Vordrucke
 * tragen beide Moeglichkeiten, und dort entscheidet das Kreuz, wie der
 * Fragebogen es verlangt. Die Regel schaut deshalb auf den Satz um das Datum:
 * steht es in einem Ausschnitt ueber die Kuendbarkeit, eine Mindestdauer oder
 * einen Verzicht, und sagt dieser Ausschnitt kein „endet“ und kein
 * „befristet“, ist es kein Ende. Geprueft werden die Fundstellen von Ende und
 * Befristung, und auf den Seiten jede Stelle, an der das Datum steht; zaehlt
 * eine davon als echtes Ende, bleibt es.
 */
export function endeNurKuendbarkeit(
  ende: string | null,
  fundstellen: readonly (string | null | undefined)[],
  seitentexte: readonly string[] = [],
): boolean {
  if (ende === null || ende === '') return false;
  const ausschnitte = fundstellen.filter((f): f is string => typeof f === 'string' && f.trim() !== '');
  const formen = datumsformen(ende);
  for (const seite of seitentexte) {
    for (const f of alsFliesstext(seite).slice(0, 1)) {
      for (const form of formen) {
        for (let i = f.indexOf(form); i !== -1; i = f.indexOf(form, i + 1)) {
          // Ziffern davor oder dahinter: ein anderes Datum, das so endet oder beginnt.
          if (/\d/.test(f[i - 1] ?? '') || /\d/.test(f[i + form.length] ?? '')) continue;
          ausschnitte.push(f.slice(Math.max(0, i - 220), i + form.length + 60));
        }
      }
    }
  }
  if (ausschnitte.length === 0) return false;
  if (ausschnitte.some((a) => ECHTES_ENDE.test(a) && !NUR_KUENDBARKEIT.test(a))) return false;
  return ausschnitte.some((a) => NUR_KUENDBARKEIT.test(a));
}

/**
 * Ob eine Personenzahl gezaehlt statt gelesen ist.
 *
 * Der Fragebogen verlangt eine ausdrueckliche Angabe und verbietet, die
 * Mieter zusammenzuzaehlen. Am 2026-09-29 stand trotzdem "2" da, auf einem
 * Vertrag, der keine Personenzahl nennt, aber zwei Mieter. Seit ADR 0219 hat
 * die Personenzahl eine eigene Fundstelle; ohne sie, und gleich der Zahl der
 * gelesenen Mieter, ist sie verworfen. Eine andere Zahl ohne Fundstelle
 * bleibt: sie laesst sich aus den Mietern nicht gezaehlt haben.
 *
 * **Nur, wo der Fragebogen die Fundstelle gefragt hat.** Eine Lesung von vor
 * ADR 0219 traegt den Schluessel gar nicht; an ihr ist eine fehlende
 * Fundstelle kein Zeichen, und zwei Personen bei zwei Mietern sind der
 * Normalfall. Dort bleibt die Zahl stehen.
 */
export function personenzahlGezaehlt(roh: Record<string, unknown>, mieter: number): boolean {
  if (!('personenzahl_bei_einzug_fundstelle' in roh)) return false;
  const personenzahl = roh.personenzahl_bei_einzug;
  const fundstelle = roh.personenzahl_bei_einzug_fundstelle;
  const wert = typeof personenzahl === 'string' ? personenzahl.trim() : '';
  if (wert === '' || mieter <= 0) return false;
  if (typeof fundstelle === 'string' && fundstelle.trim() !== '') return false;
  return /^\d+$/.test(wert) && Number(wert) === mieter;
}

/** Ein Ausschnitt fuer einen Satz: ohne Auszeichnung und Tabellenstriche, auf eine Zeile, gekuerzt. */
function zitat(ausschnitt: string, hoechstens = 80): string {
  const eine = ausschnitt.replace(/-{3,}|[|*#_`]/g, ' ').replace(/\s+/g, ' ').trim();
  return eine.length <= hoechstens ? eine : `${eine.slice(0, hoechstens - 1).trimEnd()}…`;
}

/**
 * Ob ein gelesenes Datum im eigenen Ausschnitt steht.
 *
 * Ein Datum wird nicht woertlich verglichen: es ist auf JJJJ-MM-TT
 * umgerechnet, und "1.3.2013", "01.03.13" und "1. Maerz 2013" sind dasselbe.
 * Gelesen wird deshalb jede Datumsangabe im Ausschnitt, und eine muss es
 * sein. Ist keine dabei, wird der Wert nicht verworfen und nicht berichtigt,
 * sondern zur Pruefung vorgelegt — ADR 0219, weil die Schreibweisen zu viele
 * sind, um aus einem Fehlgriff der Probe einen leeren Mietbeginn zu machen.
 *
 * Anlass am 2026-09-29: auf dem Papier "1. 4. 1997", im Text "14.1997", gelesen
 * als 1997-01-14. Der Monat war erfunden, und die eigene Anmerkung des
 * Modells vermutete einen Tippfehler.
 */
export function datumOhneStuetze(
  feld: 'mietbeginn' | 'mietende',
  wert: string | null,
  fundstelle: unknown,
): Befund | null {
  if (wert === null || !istDatum(wert)) return null;
  const stelle = typeof fundstelle === 'string' ? fundstelle.trim() : '';
  if (stelle === '') return null;
  if (datumsangaben(stelle).some((d) => istDasselbeDatum(d, wert))) return null;
  const name = feld === 'mietbeginn' ? 'Der gelesene Mietbeginn' : 'Das gelesene Mietende';
  return {
    feld,
    gewicht: 'leicht',
    art: 'vertrag_datum_ohne_stuetze',
    herkunft: HERKUNFT.vertrag_datum_ohne_stuetze,
    text: `${name} ${datumAlsText(wert)} steht so nicht im Vertrag; dort steht "${zitat(stelle)}". `
      + 'Sehen Sie auf dem Dokument nach.',
  };
}

/** Die Betragsfelder, in der Reihenfolge des Pruefbildschirms. */
const BETRAEGE: { feld: string; name: string }[] = [
  { feld: 'kaltmiete', name: 'Kaltmiete' },
  { feld: 'vorauszahlung_betriebskosten', name: 'Vorauszahlung Betriebskosten' },
  { feld: 'vorauszahlung_heizkosten', name: 'Vorauszahlung Heizkosten' },
  { feld: 'kaution', name: 'Kaution' },
  { feld: 'sonstige_miete', name: 'sonstige Miete' },
  { feld: 'gesamtmiete', name: 'Gesamtmiete' },
];

/** Wo ein Ausschnitt im Dokument steht, wenn genau einmal; sonst null. */
function einzigeStelle(
  ausschnitt: string,
  seitentexte: readonly string[],
): { seite: number; von: number; bis: number } | null {
  let gefunden: { seite: number; von: number; bis: number } | null = null;
  let anzahl = 0;
  seitentexte.forEach((text, seite) => {
    for (const v of alleVerankerungen(text, [], ausschnitt)) {
      anzahl += 1;
      gefunden = { seite, von: v.von as number, bis: v.bis as number };
    }
  });
  return anzahl === 1 ? gefunden : null;
}

/**
 * Betragsfelder, die denselben Betrag aus derselben Stelle des Blattes haben.
 *
 * Ein Betrag auf dem Blatt gehoert in genau eine Zeile. Am 2026-09-29 stand
 * "50,00" als sonstige Miete **und** als Vorauszahlung Betriebskosten da,
 * beide mit dem Ausschnitt "| 50,00 | EURO |", der auf der Seite genau einmal
 * steht; auf einem zweiten Vertrag die Gesamtmiete zugleich als
 * Vorauszahlung. Die Summenprobe schlug an, aber welcher Wert doppelt war,
 * sagte sie nicht.
 *
 * **Dieselbe Stelle heisst: beide Ausschnitte stehen im ganzen Dokument genau
 * einmal, und an derselben Stelle** — gefunden als Ausschnitt, nie ueber die
 * Suche nach dem Wert. Innerhalb des Ausschnitts zaehlt die Stelle des
 * Betrags selbst, wo er woertlich darin steht. Ein gleicher Wortlaut allein
 * reicht nicht: zwei Zeilen mit je "| 80,00 | EURO |" fuer Heiz- und
 * Betriebskosten tragen denselben Ausschnitt und sind doch zwei Stellen
 * (Durchsicht vom 2026-09-29), und wer den Wert "80,00" sucht, findet beide
 * Male dieselbe. Ohne die Seiten gibt es deshalb keinen Befund.
 *
 * Zwei Felder mit verschiedenen Betraegen aus einem langen Ausschnitt sind kein
 * Befund — "500 Euro zuzueglich 100 Euro Vorauszahlung" ist ein Satz mit zwei
 * Werten. Und die Gesamtmiete darf dasselbe sein wie der einzige andere
 * Betrag: ein Vertrag ohne Vorauszahlung nennt eine Miete, und die ist beides.
 */
export function doppelteBetraege(
  roh: Record<string, unknown>,
  seitentexte: readonly string[],
): Befund[] {
  // Die festen Zeilen, und je mitvermietete Sache eine eigene (Issue #96):
  // eine Garage kann mit einer Vorauszahlung verwechselt sein wie vorher die
  // eine sonstige Miete. Eine aeltere Lesung traegt `sonstige_miete` selbst.
  const text = (w: unknown): string => (typeof w === 'string' ? w : '');
  const quellen = [
    ...BETRAEGE.map(({ feld, name }) => ({ feld, name, wert: text(roh[feld]), stelle: text(roh[`${feld}_fundstelle`]) })),
    ...(Array.isArray(roh.mietsachen)
      ? mietsachenAus(roh as Partial<RohMietvertrag>).map((s) => ({
        feld: s.schluessel, name: s.name, wert: s.betrag ?? '', stelle: s.fundstelle ?? '',
      }))
      : []),
  ];
  const gelesen = quellen
    .map(({ feld, name, wert, stelle }) => {
      const zahl = wert.trim() === '' ? null : zahlDesBetrags(wert);
      const ort = stelle.trim() === '' ? null : einzigeStelle(stelle, seitentexte);
      // Der Betrag selbst im Ausschnitt, wo er woertlich darin steht; sonst
      // der ganze Ausschnitt.
      const genau = ort === null ? null : stelleImBereich(seitentexte[ort.seite], ort.von, ort.bis, wert);
      return { feld, name, zahl, stelle, ort: ort === null ? null : { seite: ort.seite, ...(genau ?? ort) } };
    })
    .filter((b): b is typeof b & { zahl: number } => b.zahl !== null);

  const mieteOhneGesamt = gelesen.filter((b) => b.feld !== 'gesamtmiete' && b.feld !== 'kaution');
  const gleich = (a: (typeof gelesen)[number], b: (typeof gelesen)[number]): boolean => {
    if (a.zahl !== b.zahl || a.ort === null || b.ort === null) return false;
    if (a.feld === 'gesamtmiete' || b.feld === 'gesamtmiete') {
      const anderes = a.feld === 'gesamtmiete' ? b : a;
      if (mieteOhneGesamt.length === 1 && mieteOhneGesamt[0].feld === anderes.feld) return false;
    }
    return a.ort.seite === b.ort.seite && a.ort.von === b.ort.von && a.ort.bis === b.ort.bis;
  };

  const befunde: Befund[] = [];
  const vergeben = new Set<string>();
  for (let i = 0; i < gelesen.length; i += 1) {
    if (vergeben.has(gelesen[i].feld)) continue;
    const gruppe = [gelesen[i], ...gelesen.slice(i + 1).filter((b) => !vergeben.has(b.feld) && gleich(gelesen[i], b))];
    if (gruppe.length < 2) continue;
    for (const b of gruppe) vergeben.add(b.feld);
    const quelle = gruppe.find((b) => b.stelle.trim() !== '')?.stelle ?? '';
    const namen = aufzaehlung(gruppe.map((b) => b.name));
    befunde.push({
      feld: gruppe[0].feld,
      gewicht: 'schwer',
      art: 'vertrag_betrag_doppelt',
      herkunft: HERKUNFT.vertrag_betrag_doppelt,
      text: `${namen.charAt(0).toUpperCase()}${namen.slice(1)} stammen von derselben Stelle im Vertrag`
        + `${quelle.trim() === '' ? '' : ` ("${zitat(quelle)}")`}. `
        + 'Ein Betrag gehört nur in eine Zeile; sehen Sie auf dem Dokument nach, in welche.',
    });
  }
  return befunde;
}

// --- Ein Betrag, eine Zeile (Issue #653, ADR 0281) --------------------------

/** Ein gelesener Mietbetrag, wie `bereinigeMietbetraege` ihn ansieht. */
export type Mietbetrag = {
  /** Der Schluessel der Verankerung: `kaltmiete`, `vorauszahlung_*`, `mietsache.N`, `sonstige_miete`. */
  feld: string;
  /** Der Name der Zeile am Pruefbildschirm. */
  name: string;
  /** Eine feste Zeile (Kaltmiete, Vorauszahlungen) oder eine mitvermietete Sache. */
  fest: boolean;
  cent: number | null;
  /** Der Wert, wie er gelesen wurde, fuer die Suche im Text der Seiten. */
  wert: string | null;
  /** Die beim Lesen abgelegte Verankerung, oder undefined, wenn es keine gibt. */
  anker: Verankerung | undefined;
  /**
   * Eine Einmalzahlung wie eine Abloese (ADR 0257). Sie ist keine Zeile der
   * Miete und bleibt der Summenregel fern; was mit ihr geschieht, regelt
   * ADR 0257.
   */
  einmalig?: boolean;
  /** Der Ausschnitt, aus dem der Betrag stammen soll (`*_fundstelle`). */
  fundstelle?: string | null;
};

/* Der Betrag gilt fuer jede der Zeilen: "jeweils" irgendwo im Ausschnitt,
   oder "je" unmittelbar vor dem Betrag ("je 80,00", "je € 80"). "je Monat",
   "je Wohnung", "je nach", "je qm" zaehlen nicht: dort steht kein Betrag
   dahinter (zweite Durchsicht vom 2026-10-05). */
const JE = /(?<![\p{L}\d])(?:jeweils(?![\p{L}\d])|je\s*(?:€|EUR|Euro)?\s*\d)/iu;

export type BereinigteMietbetraege = {
  /** Die Felder, die leer bleiben. */
  leer: Set<string>;
  /**
   * Die Gesamtmiete fuer die Summenprobe: die gelesene, wenn sie im Text
   * steht; sonst der Betrag, der sich als Summe gezeigt hat; sonst null.
   */
  gesamtmieteCent: number | null;
  /**
   * Betriebs- und Heizkosten waren derselbe Betrag an derselben Stelle: er
   * bleibt bei den Betriebskosten und ist ein gemeinsamer Betrag fuer beide
   * (Lasse, 2026-10-05).
   */
  gemeinsam: boolean;
  /** Die Felder, zu denen ein Befund "dieselbe Stelle" schon da ist. */
  gemeldet: Set<string>;
  befunde: Befund[];
  /**
   * Die gelesene Kaltmiete war die Gesamtmiete, und eine Vorauszahlung ist
   * gelesen (Issue #1239): die Kaltmiete ist geleert, und die Summenprobe
   * schlaegt Gesamtmiete minus Vorauszahlung vor. Freiwillig, damit aeltere
   * Nachbauten ohne sie gelten.
   */
  kaltmieteWarGesamtmiete?: boolean;
};

/** Ob ein Wert gesucht und nicht verankert wurde. Ohne Verankerung ist das nicht zu sagen. */
function unverankert(anker: Verankerung | undefined): boolean {
  return anker !== undefined && anker.gesucht && !anker.gefunden;
}

/** Wie oft ein gelesener Wert im Text aller Seiten steht, als ganze Zahl (ADR 0219, Punkt 9). */
function vorkommen(wert: string | null, seitentexte: readonly string[]): number {
  if (wert === null || wert.trim() === '') return 0;
  return seitentexte.reduce((n, text) => n + alleVerankerungen(text, [], wert.trim()).length, 0);
}

/* Ein Geldbetrag im Text: Ziffern mit Tausendertrennern (Punkt, Leerzeichen,
   geschuetztes oder schmales Leerzeichen, Apostroph), Komma oder Punkt und
   Nachkommastellen, auch "620,--" und "600,-", seit ADR 0341 auch "1.458.-". */
const TAUSENDER = "[. \u00A0\u202F\u2009']";
const GELDTOKEN = new RegExp(
  `(?<![\\d.,])\\d{1,3}(?:${TAUSENDER}\\d{3})+(?:[.,][-‐‑‒–—]{1,2}|,\\d{1,2})?(?![\\d])`
  // Vor der schlichten Zahl, sonst nimmt die Suche "80" und laesst ".-" liegen.
  + `|(?<![\\d.,])\\d{2,}\\.[-‐‑‒–—]{1,2}(?![\\d])`
  + `|(?<![\\d.,])\\d+(?:[.,]\\d{1,2}|,[-‐‑‒–—]{1,2})?(?![\\d])`,
  'g',
);
const WAEHRUNG_DAVOR = /(?:€|EUR|Euro)\s*$/i;
const WAEHRUNG_DAHINTER = /^\s*(?:€|EUR|Euro)(?![\p{L}])/iu;
/* Was vor einer Einheit oder hinter einer Kennung steht, ist keine Geldangabe. */
const KENNUNG_DAVOR = /(?:Nr\.?|§|Ziffer|Seiten?|Abs\.?|Absatz)\s*$/i;
const EINHEIT_DAHINTER = /^\s*(?:qm|m²|m2|Quadratmeter|Zimmer)(?![\p{L}\d])/iu;

/**
 * Ob ein Betrag als Zahl im Text einer Seite steht, gleich in welcher
 * Schreibweise: "600 €", "600,-- €", "EUR 600.00" und "600,00 €" sind alle
 * 600,00 Euro. Die Verankerung sucht die Zeichen; hier zaehlt der Wert.
 */
export function betragImText(cent: number, seitentexte: readonly string[]): boolean {
  for (const text of seitentexte) {
    for (const m of text.matchAll(GELDTOKEN)) {
      if (!alsGeld(text, m.index, m[0])) continue;
      if (zahlDesBetrags(m[0].replace(/[ \u00A0\u202F\u2009']/g, '')) === cent) return true;
    }
  }
  return false;
}

/**
 * Ob ein gelesener Betrag auf dem Blatt steht (ADR 0437): im Text der Seiten,
 * wo es ihn gibt. Ohne Text sagt es die Verankerung der Lesung: gesucht und
 * nicht gefunden heisst nicht da. Weiss keines von beiden etwas, gilt er als
 * da, und es bleibt beim Bisherigen.
 */
export function blattprobe(
  seitentexte: readonly string[],
  verankerung: Readonly<Record<string, Verankerung>> = {},
): Blattprobe {
  const mitText = seitentexte.some((t) => t.trim() !== '');
  return (feld, cent) => {
    if (mitText) return betragImText(cent, seitentexte);
    return !unverankert(verankerung[feld]);
  };
}

/**
 * Ob eine Zahl im Text als Geldbetrag gelten darf (zweite Durchsicht vom
 * 2026-10-05). Nie: ein Teil eines Datums ("16.04.2024", "16.04."), eine
 * Zahl vor einer Einheit ("85 qm", "4 Zimmer") oder hinter einer Kennung
 * ("Nr. 160", "§ 3"). Eine Zahl ohne Nachkommastellen nur mit Waehrung
 * unmittelbar davor oder dahinter ("600 €", "EUR 600").
 */
function alsGeld(text: string, von: number, token: string): boolean {
  const davor = text.slice(Math.max(0, von - 12), von);
  const dahinter = text.slice(von + token.length, von + token.length + 16);
  if (/\d\.\s*$/.test(davor) || /^\.\d/.test(dahinter)) return false;
  if (/^\d{1,2}\.\d{2}$/.test(token) && /^\.(?!\d)/.test(dahinter)) return false;
  if (KENNUNG_DAVOR.test(davor) || EINHEIT_DAHINTER.test(dahinter)) return false;
  const mitNachkomma = /[.,](?:\d{1,2}|[-‐‑‒–—]{1,2})$/.test(token);
  return mitNachkomma || WAEHRUNG_DAVOR.test(davor) || WAEHRUNG_DAHINTER.test(dahinter);
}

/** Wie der Satz zum doppelten Betrag die Vorauszahlungen nennt: „nur bei den Heizkosten“. */
const BEI_DEN: Record<string, string> = {
  vorauszahlung_betriebskosten: 'den Betriebskosten',
  vorauszahlung_heizkosten: 'den Heizkosten',
};

/**
 * Was von den gelesenen Mietbetraegen eines Vertrags vorbelegt wird. Issue
 * #653, entschieden von Lasse am 2026-10-04 und 2026-10-05, ADR 0281. Rein,
 * kein Modell (Regel 3).
 *
 * Anlass: ein Vertrag fuehrte die Betraege in einer eigenen Spalte neben den
 * Zeilen, "780.00 € / 160.00 € / 940.00 €", und gemeint war Miete 780,
 * Vorauszahlung 160, zusammen 940. Gelesen wurden 940 als
 * Heizkostenvorauszahlung, 160 zugleich als Garage, und eine Gesamtmiete von
 * 1.880, die nirgends steht.
 *
 * Drei Regeln, in dieser Reihenfolge:
 *
 * 1. **Nicht gefunden, nicht vorbelegt.** Ein Betrag, den die Verankerung
 *    nicht fand und der auch als Zahl in keiner Schreibweise im Text steht
 *    (`betragImText`), bleibt leer und zaehlt nicht in der Summenprobe. Ohne
 *    Verankerung oder ohne Seitentext wird nichts geschlossen.
 * 2. **Ein Betrag, eine Zeile.** Tragen zwei Zeilen denselben Betrag, beide
 *    an genau derselben Stelle verankert, und steht dieser Betrag im ganzen
 *    Dokument genau einmal, stammen beide aus derselben Stelle. Die
 *    schwaecher verankerte bleibt leer. Bei gleicher Staerke (an derselben
 *    Stelle immer): die mitvermietete Sache bleibt leer, wenn eine feste Zeile
 *    daneben steht; von Betriebs- und Heizkosten behalten die Betriebskosten
 *    den Betrag, als gemeinsamer Betrag fuer beide -- es sei denn, der
 *    Ausschnitt sagt "je" oder "jeweils", dann behalten beide den Betrag;
 *    jedes andere Paar bleibt stehen, nur mit Befund. Entschieden von Lasse
 *    am 2026-10-05.
 * 3. **Die Summe ist keine Zeile.** Ist ein Betrag genau die Summe aus der
 *    Kaltmiete (ueber null) und einem oder mehreren anderen, ist er die
 *    Gesamtmiete und bleibt leer. Geleerte Zeilen sind keine Summanden mehr,
 *    damit eine Leerung keine weitere nach sich zieht, und eine
 *    Einmalzahlung (ADR 0257) zaehlt weder als Summe noch als Summand.
 *    Festgelegt von Lasse am 2026-10-05.
 *
 * Kaution und Gesamtmiete sind keine Zeilen der Miete: die Kaution zaehlt
 * nirgends mit, die Gesamtmiete nur in der Summenprobe (Regel 1 gilt fuer
 * sie, die anderen nicht).
 *
 * Vor Regel 1 steht seit ADR 0437 eine Probe auf gerechnete Betraege
 * (`gerechneteMietbetraege`): steht ein Betrag nicht im Text und folgt er
 * genau aus anderen, die dort stehen, bleibt er leer, auch wenn sein
 * Ausschnitt gefunden ist, und der Satz nennt die Rechnung. Eine gerechnete
 * Gesamtmiete zaehlt in keiner Probe.
 */
export function bereinigeMietbetraege(
  zeilen: readonly Mietbetrag[],
  gesamtmiete: Pick<Mietbetrag, 'cent' | 'anker'>,
  seitentexte: readonly string[],
  /**
   * In welcher Waehrung die Betraege stehen. Bei Mark (ADR 0343) zaehlen sie
   * in Pfennig; gerechnet wird gleich, nur die Saetze nennen DM.
   */
  waehrung: 'EUR' | 'DM' = 'EUR',
): BereinigteMietbetraege {
  const inEuro = (betrag: number) => (waehrung === 'DM' ? inEuroText(betrag).replace(/ Euro$/, ' DM') : inEuroText(betrag));
  const leer = new Set<string>();
  const gemeldet = new Set<string>();
  const befunde: Befund[] = [];
  let gemeinsam = false;
  const mitText = seitentexte.some((t) => t.trim() !== '');
  const nichtImText = (cent: number | null, anker: Verankerung | undefined) => cent !== null
    && mitText && unverankert(anker) && !betragImText(cent, seitentexte);

  // 0. Gerechnet (ADR 0437): nicht im Text, und genau aus Betraegen, die dort
  // stehen. Ohne Text wird nichts geschlossen.
  const gerechnet = mitText
    ? gerechneteMietbetraege(
      zeilen.filter((z) => !z.einmalig).map((z) => ({ feld: z.feld, name: z.name, cent: z.cent })),
      { feld: 'gesamtmiete', name: 'Gesamtmiete', cent: gesamtmiete.cent },
      blattprobe(seitentexte),
    )
    : new Map<string, Rechnung>();
  for (const z of zeilen) {
    const r = gerechnet.get(z.feld);
    if (r === undefined) continue;
    leer.add(z.feld);
    befunde.push({
      feld: z.feld,
      gewicht: 'leicht',
      art: 'vertrag_betrag_gerechnet',
      herkunft: HERKUNFT.vertrag_betrag_gerechnet,
      text: `Gelesen wurde ${z.name} mit ${inEuro(z.cent as number)}, aber dieser Betrag steht nicht im gelesenen Text `
        + `und ist genau ${rechnungAlsText(r, inEuro)}. Er ist deshalb nicht vorbelegt.`,
    });
  }

  // 1. Nicht gefunden.
  for (const z of zeilen) {
    if (leer.has(z.feld) || !nichtImText(z.cent, z.anker)) continue;
    leer.add(z.feld);
    befunde.push({
      feld: z.feld,
      gewicht: 'leicht',
      art: 'vertrag_betrag_unverankert',
      herkunft: HERKUNFT.vertrag_betrag_unverankert,
      text: `Gelesen wurde ${z.name} mit ${inEuro(z.cent as number)}, aber dieser Betrag wurde im gelesenen Text `
        + 'nicht gefunden. Er ist deshalb nicht vorbelegt. Tragen Sie ihn selbst ein, wenn es die Zeile gibt.',
    });
  }
  const gesamtLesbar = gesamtmiete.cent !== null && !nichtImText(gesamtmiete.cent, gesamtmiete.anker)
    && !gerechnet.has('gesamtmiete');

  // 2. Ein Betrag, eine Zeile.
  const verankert = zeilen.filter((z): z is Mietbetrag & { cent: number; anker: Verankerung } => z.cent !== null
    && !leer.has(z.feld) && z.anker !== undefined && z.anker.gefunden && z.anker.von !== null);
  const gesehen = new Set<string>();
  for (const z of verankert) {
    if (gesehen.has(z.feld)) continue;
    const gruppe = verankert.filter((a) => a.cent === z.cent && a.anker.von === z.anker.von && a.anker.bis === z.anker.bis);
    for (const a of gruppe) gesehen.add(a.feld);
    if (gruppe.length < 2 || vorkommen(z.wert, seitentexte) !== 1) continue;

    const staerke = (a: (typeof gruppe)[number]) => a.anker.minimum ?? 0;
    const beste = Math.max(...gruppe.map(staerke));
    let bleibt = gruppe.filter((a) => staerke(a) === beste);
    if (bleibt.some((a) => a.fest) && bleibt.some((a) => !a.fest)) bleibt = bleibt.filter((a) => a.fest);
    const felder = bleibt.map((a) => a.feld).sort().join('|');
    // "je 80,00 € für Betriebs- und Heizkosten": der Betrag gilt fuer beide,
    // also behalten beide ihn (Lasse, 2026-10-05). Gesucht wird das Wort im
    // Ausschnitt, ohne Modell.
    const je = gruppe.some((a) => JE.test(a.fundstelle ?? ''));
    const bkHk = felder === 'vorauszahlung_betriebskosten|vorauszahlung_heizkosten' && !je;
    if (bkHk) {
      bleibt = bleibt.filter((a) => a.feld === 'vorauszahlung_betriebskosten');
      gemeinsam = true;
    }
    const geleert = gruppe.filter((a) => !bleibt.includes(a));
    for (const a of geleert) leer.add(a.feld);
    for (const a of gruppe) gemeldet.add(a.feld);
    // Die Pachtsache selbst als Zusatzzeile (Issue #1317, Notiz 28): beim
    // Gewerbepachtvertrag des Laufs vom 2026-10-22 stand die Pacht auch als
    // Sache „Gewerbeanteil Einheit Nr. 11 (Gewerbe-Einheit)“. Die Kaltmiete
    // bleibt, die Zeile faellt still weg: sie ist keine zweite Sache, und ein
    // schwerer Hinweis darauf hiesse den Vermieter etwas pruefen, das stimmt.
    const pachtsache = bleibt.length === 1 && bleibt[0].feld === 'kaltmiete' && geleert.length > 0
      && geleert.every((a) => !a.fest && PACHTSACHE.test(a.name));
    if (pachtsache) continue;

    // Zwei Saetze (ADR 0334, Issue #1525). In Mark ist das Feld leer und
    // traegt die Umrechnung nur als Vorschlag (ADR 0343), also "vorgeschlagen"
    // und nicht "vorbelegt". "Sehen Sie auf dem Dokument nach" entfaellt: die
    // Namen im Satz zeigen ihre Stelle auf dem Blatt (ADR 0455).
    const beideVorauszahlungen = gruppe.length === 2 && gruppe.every((a) => a.feld in BEI_DEN);
    const anfang = `${inEuro(z.cent)} steht nur einmal im Vertrag, war aber `
      + `${beideVorauszahlungen ? 'beiden Vorauszahlungen' : aufzaehlung(gruppe.map((a) => a.name))} zugeordnet. `;
    const belegt = waehrung === 'DM' ? 'Vorgeschlagen' : 'Vorbelegt';
    const bei = (a: (typeof gruppe)[number]) => BEI_DEN[a.feld] ?? a.name;
    const text = geleert.length === 0
      ? `${anfang}Ein Betrag gehört nur in eine Zeile; sehen Sie auf dem Dokument nach, in welche.`
      : bkHk
        ? `${anfang}${belegt} ist er bei ${bei(bleibt[0])}, als gemeinsamer Betrag für beide.`
        : `${anfang}${belegt} ist er nur bei ${aufzaehlung(bleibt.map(bei))}.`;
    // Der Befund haengt an jeder geleerten Zeile. Ist eine Sache geleert,
    // steht sie im Vorschlag nicht mehr; dann haengt er auch an der Zeile,
    // die den Betrag behaelt, damit er zu sehen ist. Ohne Leerung an der
    // ersten Zeile.
    const an = geleert.length === 0 ? [gruppe[0]]
      : [...geleert, ...(geleert.some((a) => !a.fest) ? bleibt : [])];
    for (const a of an) {
      befunde.push({
        feld: a.feld,
        gewicht: 'schwer',
        art: 'vertrag_betrag_doppelt',
        herkunft: HERKUNFT.vertrag_betrag_doppelt,
        text,
      });
    }
  }

  // 3. Die Summe ist keine Zeile.
  const kalt = zeilen.find((z) => z.feld === 'kaltmiete' && z.cent !== null && z.cent > 0 && !leer.has(z.feld)) ?? null;
  let summe: number | null = null;
  if (kalt !== null) {
    for (const z of zeilen) {
      if (z === kalt || z.cent === null || z.cent <= 0 || z.einmalig || leer.has(z.feld)) continue;
      const andere = zeilen.filter((a): a is Mietbetrag & { cent: number } => a !== z && a !== kalt
        && a.cent !== null && a.cent > 0 && !a.einmalig && !leer.has(a.feld));
      const teile = summanden(z.cent - (kalt.cent as number), andere);
      if (teile === null) continue;
      leer.add(z.feld);
      summe ??= z.cent;
      const posten = [kalt, ...teile].map((a) => `${a.name} (${inEuro(a.cent as number)})`);
      befunde.push({
        feld: z.feld,
        gewicht: 'leicht',
        art: 'vertrag_betrag_ist_summe',
        herkunft: HERKUNFT.vertrag_betrag_ist_summe,
        text: `${inEuro(z.cent)} ist die Summe aus ${aufzaehlung(posten)}, also die Gesamtmiete, `
          + `und keine eigene Zeile. Bei ${z.name} ist deshalb nichts vorbelegt.`,
      });
    }
  }

  // 4. Ein Betrag, der die Gesamtmiete ist (ADR 0344, Folge vom 2026-10-11):
  // keine Kaltmiete, genau so gross wie die gelesene Gesamtmiete, und daneben
  // steht noch ein weiterer Mietbetrag ueber null. Dann kann er keine eigene
  // Zeile sein. Fuer den Fall, dass die Kaltmiete nicht gelesen ist und
  // Regel 3 deshalb nicht greift: gemessen am 2026-10-10, "1.230,- DM" als
  // Betriebskosten neben "180,- DM", zusammen 1.230,- DM.
  // Nur fuer die Vorauszahlungen und nur ohne gelesene Kaltmiete: steht eine
  // Kaltmiete da, widersprechen sich zwei Zahlen, und welche falsch ist,
  // sagt keine Regel; die Summenprobe meldet es. Eine Sache kann bei Gewerbe
  // die ganze Miete sein (Durchsicht vom 2026-10-11).
  const kaltGelesen = zeilen.some((z) => z.feld === 'kaltmiete' && z.cent !== null && z.cent > 0 && !leer.has(z.feld));
  if (gesamtLesbar && !kaltGelesen) {
    for (const z of zeilen) {
      if (!z.feld.startsWith('vorauszahlung_') || z.cent === null || z.cent <= 0 || z.einmalig || leer.has(z.feld)) continue;
      if (z.cent !== gesamtmiete.cent) continue;
      const weitere = zeilen.some((a) => a !== z && a.cent !== null && a.cent > 0 && !a.einmalig && !leer.has(a.feld));
      if (!weitere) continue;
      leer.add(z.feld);
      // Wortlaut offen, Meldungsdurchsicht.
      befunde.push({
        feld: z.feld,
        gewicht: 'leicht',
        art: 'vertrag_betrag_ist_summe',
        herkunft: HERKUNFT.vertrag_betrag_ist_summe,
        text: `${inEuro(z.cent)} ist die Gesamtmiete, die im Vertrag steht, und keine eigene Zeile. `
          + `Bei ${z.name} ist deshalb nichts vorbelegt.`,
      });
    }
  }

  // 5. Die Kaltmiete ist die Gesamtmiete (Issue #1239, Lasse 2026-10-26):
  // gelesen ist als Kaltmiete genau der Betrag der Gesamtmiete, und daneben
  // eine Vorauszahlung ueber null. Dann ist sie die Zahlung im Ganzen, etwa
  // „monatliche Zahlung € 470,00 (€ 410,00 Miete und € 60,00 Nebenkosten-
  // vorauszahlungen)“ im Lauf vom 2026-10-16. Sie bleibt leer, und die
  // Summenprobe rechnet den Vorschlag: Gesamtmiete minus Vorauszahlungen und
  // Sachen. Den Satz dazu sagt die Summenprobe.
  const kaltZeile = zeilen.find((z) => z.feld === 'kaltmiete' && z.cent !== null && z.cent > 0 && !leer.has(z.feld)) ?? null;
  const mitVorauszahlung = zeilen.some((z) => z.feld.startsWith('vorauszahlung_') && z.cent !== null && z.cent > 0
    && !z.einmalig && !leer.has(z.feld));
  const kaltmieteWarGesamtmiete = gesamtLesbar && kaltZeile !== null && kaltZeile.cent === gesamtmiete.cent && mitVorauszahlung;
  if (kaltmieteWarGesamtmiete) leer.add('kaltmiete');

  return {
    leer,
    gesamtmieteCent: gesamtLesbar ? gesamtmiete.cent : summe,
    gemeinsam: gemeinsam && !leer.has('vorauszahlung_betriebskosten'),
    gemeldet,
    befunde,
    kaltmieteWarGesamtmiete,
  };
}

/**
 * Eine Auswahl von mindestens einem der `zeilen`, die genau `ziel` ergibt,
 * oder null. Die kleinste zuerst, bei gleicher Groesse die in der Reihenfolge
 * der Zeilen. Ein Vertrag hat eine Handvoll Betraege; alle Auswahlen
 * durchzugehen kostet nichts.
 */
function summanden<Z extends { cent: number | null }>(ziel: number, zeilen: readonly Z[]): Z[] | null {
  if (ziel <= 0) return null;
  const n = Math.min(zeilen.length, 12);
  let beste: Z[] | null = null;
  for (let maske = 1; maske < 2 ** n; maske += 1) {
    const auswahl = zeilen.filter((_, i) => i < n && (maske & (2 ** i)) !== 0);
    if (auswahl.reduce((s, a) => s + (a.cent as number), 0) !== ziel) continue;
    if (beste === null || auswahl.length < beste.length) beste = auswahl;
  }
  return beste;
}

// --- ADR 0479: Ort, Unterschrift, Ziffer, Kaestchen --------------------------

/** Ein Ort zum Vergleich: klein, einfache Leerzeichen. Wie `schluessel` in app/plz.ts. */
function ortsform(ort: string): string {
  return ort.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Was hinter dem Ort der Tabelle als Ortsteil abgetrennt steht: Leerzeichen, Bindestrich, Komma, „OT“. */
const ORTSTEIL_TRENNER = /^(?:\s*[-–—,/]\s*|\s+(?:OT\.?\s+|Ortsteil\s+)?)/i;

/**
 * Der gelesene Ort gegen den Ort, den die Tabelle der Postleitzahlen zur
 * gelesenen Postleitzahl nennt. Rein; die Tabelle liest der Aufrufer.
 * ADR 0479, Punkt 1.
 *
 * - `gleich`: nichts zu tun, auch wenn nur Gross- und Kleinschreibung abweichen.
 * - `ortsteil`: der gelesene Ort ist der Ort der Tabelle mit einem Rest dahinter.
 * - `anders`: der gelesene Ort ist ein anderer.
 *
 * Null, wenn eines von beiden fehlt.
 */
export function ortGegenTabelle(
  gelesen: string | null, tabelle: string | null,
): { art: 'gleich' } | { art: 'ortsteil'; ort: string; ortsteil: string } | { art: 'anders'; ort: string } | null {
  if (gelesen === null || tabelle === null || gelesen.trim() === '' || tabelle.trim() === '') return null;
  const g = ortsform(gelesen);
  const t = ortsform(tabelle);
  if (g === t) return { art: 'gleich' };
  if (g.startsWith(t)) {
    const rest = gelesen.trim().slice(tabelle.trim().length);
    const trenner = ORTSTEIL_TRENNER.exec(rest);
    const ortsteil = trenner ? rest.slice(trenner[0].length).trim() : '';
    if (trenner && trenner[0] !== '' && ortsteil !== '') return { art: 'ortsteil', ort: tabelle.trim(), ortsteil };
  }
  return { art: 'anders', ort: tabelle.trim() };
}

/* Die Rolle in Klammern: „(Mieter)“, „(Mieter/in)“, „(Mieterin)“. */
const ROLLE_IN_KLAMMERN = /\(\s*Mieter(?:\s*\/\s*in|in|\(in\)|\s*\/\s*-?in)?\s*\)/i;
/*
 * Eine Zeile, die nur die Rolle unter einer Unterschrift beschriftet:
 * „(Mieter/in)“, „Mieter“, „Mieterin“, „Unterschrift“, „Unterschrift Mieter“.
 */
const ROLLENZEILE = /^\(?\s*(?:Unterschrift(?:\s+(?:de[rs]\s+)?Mieter(?:s|in)?(?:\s*\/\s*-?in|\(in\))?)?|Mieter(?:s|in|innen)?(?:\s*\/\s*-?in|\(in\))?)\s*\)?[\s.:]*$/i;

/**
 * Ob die Fundstelle eines Namens eine Unterschriftszeile ist: die Rolle in
 * Klammern hinter dem Namen, oder das Wort „Unterschrift“. ADR 0479, Punkt 2.
 * Im Lauf vom 2026-11-09 stand auf der letzten Seite „Name (Mieter/in)“ unter
 * der Linie und wurde als zweite Mieterin gelesen.
 *
 * Mit dem Text der Seiten auch dann, wenn die Fundstelle nur den Namen traegt
 * und die naechste Zeile mit Text darunter allein die Rolle beschriftet
 * („Erika Muster“, darunter „(Mieter/in)“; Nachpruefung vom 2026-11-10).
 * Gezaehlt wird jede Zeile, auf der die Fundstelle steht.
 */
export function istUnterschriftszeile(fundstelle: unknown, seitentexte: readonly string[] = []): boolean {
  if (typeof fundstelle !== 'string') return false;
  if (ROLLE_IN_KLAMMERN.test(fundstelle) || /Unterschrift/i.test(fundstelle)) return true;
  const stelle = fundstelle.replace(/\s+/g, ' ').trim();
  if (stelle === '') return false;
  for (const text of seitentexte) {
    const zeilen = text.split(/\r?\n/).map((z) => z.replace(/\s+/g, ' ').trim()).filter((z) => z !== '');
    for (let i = 0; i + 1 < zeilen.length; i++) {
      if (!zeilen[i].includes(stelle)) continue;
      if (ROLLENZEILE.test(zeilen[i + 1])) return true;
    }
  }
  return false;
}

/**
 * Ob ein gelesener Mietbetrag nur eine einzelne Ziffer ist: unter 10 € und
 * ohne Komma geschrieben, im Wert oder, wo der Wert ein Komma traegt, in der
 * Fundstelle. Rein. ADR 0479, Punkt 3.
 *
 * Eine geschweifte Klammer ueber zwei Zeilen liest die Texterkennung als „2“
 * (Lauf vom 2026-11-09: „Vorauszahlung Heizkosten 2,00 EUR“, sicher gelesen).
 * Ein echter Betrag unter 10 € steht mit Komma da („5,00 €“) und bleibt.
 */
export function einzelneZiffer(wert: unknown, fundstelle: unknown): boolean {
  if (typeof wert !== 'string') return false;
  const w = wert.replace(/€|EUR(?:O)?|Euro/gi, '').trim();
  const m = /^(\d)(?:[,.](0{1,2}|-+))?$/.exec(w);
  if (m === null) return false;
  if (m[2] === undefined) return true;
  // Das Komma kann das Modell selbst gesetzt haben. Steht es auch in der
  // Fundstelle, ist der Betrag so geschrieben.
  const stelle = typeof fundstelle === 'string' ? fundstelle : '';
  return !new RegExp(String.raw`(?<![\d.,])${m[1]}[,.](?:0{1,2}|-+)`).test(stelle);
}

/* Ein Kaestchen, gesetzt oder leer. */
const KAESTCHEN_GESETZT = String.raw`☑|☒|■|✓|✔|✗|✘|\[[xX✓✔]\]`;
const KAESTCHEN_LEER = String.raw`☐|□|\[\s\]`;
/*
 * Das Kaestchen und seine Wahl auf derselben Zeile, oder das Kaestchen allein
 * am Ende seiner Zeile und die Wahl auf der naechsten Zeile mit Text. Die
 * Texterkennung setzt ein Kaestchen oft als eigenen Absatz vor den Text
 * („☑\n\nund wird auf unbestimmte Zeit geschlossen.“, Nachpruefung vom
 * 2026-11-10, #1609). Steht hinter dem Kaestchen auf seiner Zeile noch etwas,
 * gehoert es zu diesem und nicht zur Zeile darunter.
 */
const KAESTCHEN_MIT_TEXT = new RegExp(
  String.raw`(${KAESTCHEN_GESETZT}|${KAESTCHEN_LEER})(?:[ \t]*\r?\n\s*)?[^\n☐□☑☒■✓✔✗✘\[]{0,60}?(unbestimmte\s+Zeit|(?<!un)bestimmte\s+Zeit|auf\s+die\s+Dauer|(?<!un)befristet)`,
  'gi',
);

/**
 * Was die Kaestchen der Mietzeit im Text der Seiten sagen: `unbefristet`,
 * `befristet`, oder null, wenn nicht genau eine der beiden Wahlen angekreuzt
 * und die andere sichtbar leer ist. Rein. ADR 0479, Punkt 4.
 */
export function befristungAmKaestchen(seitentexte: readonly string[]): 'unbefristet' | 'befristet' | null {
  let unbefristet: boolean | null = null;
  let befristet: boolean | null = null;
  for (const text of seitentexte) {
    for (const m of text.matchAll(KAESTCHEN_MIT_TEXT)) {
      const gesetzt = new RegExp(`^(?:${KAESTCHEN_GESETZT})$`).test(m[1]);
      const wahl = /^unbestimmte/i.test(m[2]) ? 'u' : 'b';
      if (wahl === 'u') unbefristet = (unbefristet ?? false) || gesetzt;
      else befristet = (befristet ?? false) || gesetzt;
    }
  }
  if (unbefristet === null || befristet === null || unbefristet === befristet) return null;
  return unbefristet ? 'unbefristet' : 'befristet';
}

/**
 * Ob „Eigentumswohnung“ angekreuzt ist: ein gesetztes Kaestchen auf derselben
 * Zeile, hoechstens 60 Zeichen vor dem Wort. Ein leeres Kaestchen oder das
 * Wort allein sagt nichts. Rein. ADR 0479, Punkt 5.
 */
export function eigentumswohnungAngekreuzt(seitentexte: readonly string[]): boolean {
  const muster = new RegExp(String.raw`(?:${KAESTCHEN_GESETZT})[^\n☐□]{0,60}?Eigentumswohnung`, 'i');
  return seitentexte.some((t) => muster.test(t));
}
