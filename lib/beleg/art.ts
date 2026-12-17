// Die Art eines Dokuments, bestimmt vom Textmodell aus dem gelesenen Text.
// ADR 0321, ADR 0322.
//
// Warum es das gibt. Bis zum 2026-10-07 entschied die Texterkennung ueber die
// Art, nebenbei, waehrend sie die Seitenbilder las und Felder fuellte: einmal
// mit dem Fragebogen der Einordnung, einmal mit dem Feld `dokumentart` des
// Fragebogens der Art. Im Testlauf vom 2026-10-06 lag sie an zwei Stellen
// falsch (#783, #785), und bei derselben Datei an zwei Tagen verschieden.
//
// Seitdem bekommt ein Textmodell den schon gelesenen Text aller Seiten und
// antwortet mit der Art und vier Merkmalen. Den Schluss aus zwei Merkmalen
// (keine Kostenaufstellung, aber eine Aenderung ab Stichtag) zieht nicht das
// Modell, sondern `artNachRegel` hier im Code: das Modell erkennt, der Code
// entscheidet (AGENTS.md Regel 3).
//
// Anweisung und Antwortform sind die der Messung vom 2026-10-07
// (`messe-art-textmodell.mjs` im Laufordner, 41 von 41 richtig), inhaltlich
// unveraendert, damit der Betrieb liest wie gemessen. Die Beschreibung der
// Arten kommt woertlich aus einordnung-schema.json.
//
// Rein und ohne Netz. Der Aufruf selbst steht in lib/server/modell.ts
// (`artaufruf`) und wird uebergeben, wie der Modellaufruf (ADR 0045).

import EINORDNUNG from './einordnung-schema.json' with { type: 'json' };
import { istDokumentart, type Dokumentart } from './feldverzeichnis.ts';
import { schemaFuer, type Lesebogen } from './weiche.ts';

type Einordnungsschema = {
  schema: { properties: { dokumentart: { enum: string[]; description: string } } };
};

/** Die Arten, aus denen das Textmodell waehlt: dieselben wie in der Einordnung. */
export const ARTEN: readonly string[] = (EINORDNUNG as unknown as Einordnungsschema).schema.properties.dokumentart.enum;

/** Die Beschreibung der Arten, woertlich aus einordnung-schema.json. */
const BESCHREIBUNG: string = (EINORDNUNG as unknown as Einordnungsschema).schema.properties.dokumentart.description;

/** Wer ein Dokument schreibt oder bekommt, nach seiner Rolle. Die Liste der Antwortform. */
export const ABSENDERROLLEN = [
  'vermieter', 'verwalter_der_weg', 'messdienst', 'versorger_oder_dienstleister', 'behoerde', 'versicherung',
  'mieter', 'bank', 'unklar',
] as const;
export type Absenderrolle = typeof ABSENDERROLLEN[number];

export const EMPFAENGERROLLEN = ['vermieter', 'mieter', 'wohnungseigentuemer', 'unklar'] as const;
export type Empfaengerrolle = typeof EMPFAENGERROLLEN[number];

/**
 * Die Anweisung an das Textmodell. Woertlich die der Messung, mit der
 * Beschreibung der Arten aus einordnung-schema.json.
 */
export const ART_ANWEISUNG = `Du bekommst den vollstaendigen, schon gelesenen Text eines Dokuments, das ein privater Vermieter in seine Hausverwaltungssoftware hochgeladen hat. Lies das GANZE Dokument, nicht nur die Betreffzeile oder die erste Seite, und bestimme, was fuer ein Dokument es ist.

Ueberlege zuerst, wer an wen schreibt (Absender und Empfaenger nach ihrer Rolle), ob eine Kostenaufstellung mit mehreren Kostenarten auf dem Blatt steht, und ob Betraege ab einem Stichtag geaendert werden (alt und neu, bisher und kuenftig). Ein Dienstleister, der im Text nur erwaehnt wird, ist nicht der Absender.

Nenne ausserdem die Anschrift des Hauses, um das es in dem Dokument geht (das vermietete Objekt, die Liegenschaft, die Verbrauchs- oder Leistungsstelle), wenn sie auf dem Blatt steht. Das ist ausdruecklich NICHT die Anschrift des Absenders und NICHT die Anschrift, an die der Brief geht, ausser das Blatt sagt ausdruecklich, dass es um genau dieses Haus geht. Steht keine solche Anschrift da, null.

Die Arten:
${BESCHREIBUNG}`;

/** Die Form der Antwort, als JSON-Schema fuer die strukturierte Ausgabe. Die der Messung. */
export const ART_ANTWORTFORM = {
  name: 'art',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'absender_rolle', 'empfaenger_rolle', 'kostenaufstellung', 'aenderung_ab_stichtag', 'objekt_anschrift',
      'begruendung', 'dokumentart',
    ],
    properties: {
      absender_rolle: { type: 'string', enum: [...ABSENDERROLLEN] },
      empfaenger_rolle: { type: 'string', enum: [...EMPFAENGERROLLEN] },
      kostenaufstellung: {
        type: 'boolean',
        description: 'Steht auf dem Blatt selbst eine Aufstellung mehrerer Kostenarten mit Betraegen?',
      },
      aenderung_ab_stichtag: {
        type: 'boolean',
        description: 'Aendert das Schreiben Miete oder Vorauszahlung ab einem Stichtag?',
      },
      objekt_anschrift: {
        type: ['object', 'null'],
        additionalProperties: false,
        required: ['strasse', 'hausnummer', 'plz', 'ort', 'fundstelle'],
        description: 'Die Anschrift des Hauses, um das es geht. Nie Absender oder Empfaenger. Null, wenn keine dasteht.',
        properties: {
          strasse: { type: ['string', 'null'] },
          hausnummer: { type: ['string', 'null'] },
          plz: { type: ['string', 'null'] },
          ort: { type: ['string', 'null'] },
          fundstelle: {
            type: ['string', 'null'],
            description: 'Woertlich die Stelle, an der sie steht, mit dem Wort davor (etwa "Verbrauchsstelle:").',
          },
        },
      },
      begruendung: { type: 'string', description: 'Zwei bis drei Saetze, woran die Art zu erkennen ist.' },
      dokumentart: { type: 'string', enum: [...ARTEN] },
    },
  },
};

/**
 * Hoechstens so viele Zeichen Text gehen an das Textmodell. Die Grenze der
 * Messung; gesetzt, nicht gemessen.
 */
export const ART_HOECHSTENS_ZEICHEN = 60_000;

/**
 * Was das Textmodell bekommt: der Text aller Seiten, jede mit ihrer Nummer
 * davor, wie in der Messung. Rein.
 */
export function artNachricht(seitentexte: readonly string[]): string {
  return seitentexte.map((t, i) => `--- Seite ${i + 1} ---\n${t}`).join('\n').slice(0, ART_HOECHSTENS_ZEICHEN);
}

/**
 * Der Aufruf an das Textmodell, uebergeben wie der Modellaufruf.
 *
 * Bekommt den Text aller Seiten und gibt zurueck, was das Modell geantwortet
 * hat, ungedeutet (meist eine Zeichenkette mit JSON), oder null, wenn der
 * Aufruf gescheitert ist. Gedeutet wird hier, in `liesArtantwort`: so ist die
 * Annahme der Antwort rein und geprueft, und der Aufruf weiss nichts von ihr.
 */
export type Artaufruf = (seitentexte: string[]) => Promise<unknown>;

/** Die Anschrift des Hauses, um das es im Dokument geht. ADR 0322. */
export type Objektanschrift = {
  strasse: string | null;
  hausnummer: string | null;
  plz: string | null;
  ort: string | null;
  /** Woertlich die Stelle, an der sie steht. */
  fundstelle: string | null;
};

/** Die angenommene Antwort des Textmodells. */
export type Artantwort = {
  dokumentart: Dokumentart;
  absender_rolle: Absenderrolle;
  empfaenger_rolle: Empfaengerrolle;
  kostenaufstellung: boolean;
  aenderung_ab_stichtag: boolean;
  objekt_anschrift: Objektanschrift | null;
  begruendung: string;
};

/**
 * Was vom Textmodell an der Lesung festgehalten wird, unter
 * `beleg_extraktion.einordnung.textmodell`. ADR 0321, Punkt 4.
 *
 * `art` ist die Art nach der Regel und stellt die Weiche; `dokumentart` ist,
 * was das Modell selbst genannt hat. `regel` sagt, ob beide verschieden sind,
 * weil die Regel gegriffen hat.
 */
export type Textmodellurteil = Omit<Artantwort, 'dokumentart'> & {
  art: Dokumentart;
  dokumentart: Dokumentart;
  regel: boolean;
  /**
   * Seit ADR 0492, Punkt 7: die Regel „Bescheid ohne Zahlung“ hat die Art zum
   * Informationsblatt gemacht. Hier steht die Art, die vorher galt; die
   * Antwort des Modells steht weiter in `dokumentart`. Fehlt sonst.
   */
  vor_bescheidregel?: Dokumentart;
};

export type Artlesung = { ok: true; antwort: Artantwort } | { ok: false; grund: string };

const alsText = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w.trim() : null);

function anschriftAus(w: unknown): Objektanschrift | null {
  if (w === null || typeof w !== 'object' || Array.isArray(w)) return null;
  const a = w as Record<string, unknown>;
  const anschrift: Objektanschrift = {
    strasse: alsText(a.strasse), hausnummer: alsText(a.hausnummer), plz: alsText(a.plz), ort: alsText(a.ort),
    fundstelle: alsText(a.fundstelle),
  };
  // Lauter leere Felder sind keine Anschrift, sondern ein umstaendliches null.
  return anschrift.strasse === null && anschrift.hausnummer === null && anschrift.plz === null && anschrift.ort === null
    ? null : anschrift;
}

/**
 * Nimmt die Antwort des Textmodells an. Rein.
 *
 * Genommen wird sie nur, wenn die Art eine bekannte aus der Liste ist, beide
 * Rollen aus ihrer Liste stammen und beide Merkmale ja oder nein sagen. Sonst
 * sagt das Ergebnis warum, und es gilt die Einordnung (ADR 0321, Punkt 4).
 * Die Anschrift ist nachrangig: ist sie nicht in Form, bleibt sie leer, und
 * die Art gilt trotzdem. JSON in einem Codezaun wird angenommen, wie beim
 * Zusammenfuegen.
 */
export function liesArtantwort(roh: unknown): Artlesung {
  if (roh === null || roh === undefined) return { ok: false, grund: 'Keine Antwort des Textmodells.' };
  let wert: unknown = roh;
  if (typeof roh === 'string') {
    const zaun = /^\s*```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/i.exec(roh);
    try {
      wert = JSON.parse(zaun ? zaun[1] : roh);
    } catch {
      return { ok: false, grund: 'Die Antwort ist kein JSON.' };
    }
  }
  if (wert === null || typeof wert !== 'object' || Array.isArray(wert)) {
    return { ok: false, grund: 'Die Antwort ist kein Objekt.' };
  }
  const a = wert as Record<string, unknown>;
  const art = typeof a.dokumentart === 'string' ? a.dokumentart : null;
  if (art === null || !ARTEN.includes(art) || !istDokumentart(art)) {
    return { ok: false, grund: `Die Antwort nennt keine bekannte Art (${JSON.stringify(a.dokumentart ?? null)}).` };
  }
  if (!(ABSENDERROLLEN as readonly unknown[]).includes(a.absender_rolle)) {
    return { ok: false, grund: 'Die Antwort nennt keine bekannte Rolle des Absenders.' };
  }
  if (!(EMPFAENGERROLLEN as readonly unknown[]).includes(a.empfaenger_rolle)) {
    return { ok: false, grund: 'Die Antwort nennt keine bekannte Rolle des Empfaengers.' };
  }
  if (typeof a.kostenaufstellung !== 'boolean' || typeof a.aenderung_ab_stichtag !== 'boolean') {
    return { ok: false, grund: 'Die Antwort sagt nicht ja oder nein zu Kostenaufstellung und Stichtag.' };
  }
  return {
    ok: true,
    antwort: {
      dokumentart: art,
      absender_rolle: a.absender_rolle as Absenderrolle,
      empfaenger_rolle: a.empfaenger_rolle as Empfaengerrolle,
      kostenaufstellung: a.kostenaufstellung,
      aenderung_ab_stichtag: a.aenderung_ab_stichtag,
      objekt_anschrift: anschriftAus(a.objekt_anschrift),
      begruendung: typeof a.begruendung === 'string' ? a.begruendung.trim() : '',
    },
  };
}

/**
 * Wer als der Vermieter schreibt: er selbst, oder seine Verwaltung fuer ihn
 * ("auch durch seine Hausverwaltung", ADR 0321 Punkt 2). Die Antwortform kennt
 * keine eigene Rolle fuer die Mietverwaltung; die naechste ist die Verwaltung.
 * Ein Wirtschaftsplan der WEG-Verwaltung bleibt trotzdem draussen: er geht an
 * den Eigentuemer, nicht an den Mieter.
 */
const SCHREIBT_ALS_VERMIETER: readonly Absenderrolle[] = ['vermieter', 'verwalter_der_weg'];

/**
 * Die feste Regel aus ADR 0321, Punkt 2. Rein.
 *
 * Sagt das Textmodell `eigene_abrechnung` oder `informationsblatt`, schreibt
 * der Vermieter an den Mieter, steht keine Kostenaufstellung auf dem Blatt,
 * aber eine Aenderung ab Stichtag, dann ist es eine `mietanpassung`, gleich
 * was in der Betreffzeile steht. Alle vier Bedingungen zugleich; sonst gilt
 * die Art des Modells.
 */
export function artNachRegel(antwort: Artantwort): Dokumentart {
  const erhoehungsschreiben = (antwort.dokumentart === 'eigene_abrechnung' || antwort.dokumentart === 'informationsblatt')
    && SCHREIBT_ALS_VERMIETER.includes(antwort.absender_rolle)
    && antwort.empfaenger_rolle === 'mieter'
    && !antwort.kostenaufstellung
    && antwort.aenderung_ab_stichtag;
  if (erhoehungsschreiben) return 'mietanpassung';
  // ADR 0480, Punkt 2: eine Mietanpassung schreibt der Vermieter, nie ein
  // Versorger (Strompreisschreiben im Lauf vom 2026-11-09). Und was das
  // Modell in seiner eigenen Begruendung als Mietantrag benennt oder als
  // Vertrag verneint, ist keiner.
  if (antwort.dokumentart === 'mietanpassung' && FREMDE_ABSENDER.includes(antwort.absender_rolle)) return 'informationsblatt';
  if ((antwort.dokumentart === 'mietvertrag' || antwort.dokumentart === 'mietanpassung')
    && verneintDieArt(antwort.begruendung, antwort.dokumentart)) {
    return 'sonstiges';
  }
  return antwort.dokumentart;
}

/** „keine Zahlung … zu leisten“, auch ueber Zeilen und mit Zusaetzen dazwischen. */
const KEINE_ZAHLUNG = /\bkeine\s+zahlung(?:en)?\b[^.]{0,80}?\bzu\s+leisten\b/;
/** Ein Zeichen des Messbescheids im Text: Messbetrag (auch Steuer-, Grundsteuer-), Messbescheid, Grundlagenbescheid. */
const MESSBESCHEID_IM_TEXT = /messbetrag|messbescheid|grundlagenbescheid/;
/**
 * Ein zweites Zeichen des Messbescheids neben dem Wort Messbetrag (Durchsicht
 * 1 zu A2, Befund 6a): der Messbetrag mit seinem Betrag oder „festgesetzt“,
 * der Einspruch (der Rechtsbehelf gegen das Finanzamt; gegen die Gemeinde ist
 * es der Widerspruch), oder dass nicht an Finanzamt oder Finanzkasse zu zahlen
 * ist. Ein Messbetrag, der nur in der Rechtsbehelfsbelehrung einer
 * Gemeindeseite erwaehnt ist, traegt keines davon.
 */
const ZWEITES_ZEICHEN = /messbetrag.{0,80}?(?:\d[\d.]*,\d{2}\s*(?:€|eur)|festgesetzt)|festgesetzt.{0,80}?messbetrag|\beinspruch|nicht\s+an\s+(?:das\s+finanzamt|die\s+finanzkasse)/;
/** Der Rechtsbehelf gegen einen Bescheid der Gemeinde. */
const WIDERSPRUCH = /\bwiderspruch/;
/**
 * Das Finanzamt als der, der schreibt (Durchsicht 2 zu A2, Befunde 1 und 2):
 * „Finanzamt“ oder „Finanzkasse“, aber nicht nur als der, durch den der
 * Messbetrag festgesetzt ist („durch das Finanzamt“, „vom Finanzamt“), wie es
 * die Gemeinde schreibt. Alle sechs Blaetter des Messbescheids aus dem Lauf
 * tragen es.
 */
const FINANZAMT = /finanzamt|finanzkasse/g;
const FINANZAMT_ALS_DRITTER = /(?:durch|vom|von)\s+(?:das\s+|dem\s+)?finanzamt/g;
function nenntFinanzamt(text: string): boolean {
  return (text.match(FINANZAMT) ?? []).length > (text.match(FINANZAMT_ALS_DRITTER) ?? []).length;
}
/**
 * Was einen Messbetrag zur Rechnung der Gemeinde macht: der Hebesatz daneben
 * (Messbetrag mal Hebesatz ist die Steuer), oder ein Weg zur Zahlung. Am
 * Grundsteuerbescheid aus Stuttgart steht die Faelligkeit erst auf Seite 2;
 * Seite 1 traegt Messbetrag, Hebesatz und die Stadtkasse (Lauf vom
 * 2026-11-10).
 */
const MESSBETRAG_MIT_ZAHLUNG = /hebesatz|kassenzeichen|buchungszeichen|stadtkasse|gemeindekasse|\biban\b|(?:ü|ue)berweis/;
/**
 * Ein Betrag, der doch verrechnet wird: dann ist der Bescheid ein
 * Kostendokument, auch wenn „keine Zahlung … zu leisten“ dasteht (Befund 6b).
 */
const VERRECHNET = /guthaben|verrechnet|verrechnung|erstattung|erstattet|nachzahlung/;
/**
 * Eine Faelligkeit (Durchsicht 1 und 2 zu A2): ein Datum mit „faellig“ davor
 * oder danach, „faellig am/zum/jeweils“, „Faelligkeit(en)“,
 * „Faelligkeitstermin(e)“, „zahlbar“, „zu entrichten“, „abgebucht“,
 * „Zahlungstermin“. „zu zahlen“ allein ist keine: am Messbescheid steht „an die
 * Gemeinde zu zahlen“.
 */
const FAELLIGKEIT = new RegExp([
  String.raw`f(?:ä|ae|a)llig(?:keit|keiten|keitstag|keitstermine?)?\s*(?:am|zum|bis|jeweils|:)?`
    + String.raw`(?:\s*(?:am|zum))?\s*\d{1,2}\.\s*\d{1,2}\.`,
  String.raw`\d{1,2}\.\s*\d{1,2}\.(?:\s*\d{2,4})?\s+f(?:ä|ae|a)llig`,
  String.raw`f(?:ä|ae|a)llig\s+(?:am|zum|jeweils)\b`,
  String.raw`f(?:ä|ae|a)lligkeit(?:en|stermine?)?\b`,
  String.raw`zahlbar`, String.raw`zu\s+entrichten`, String.raw`abgebucht`, String.raw`zahlungstermin`,
].join('|'));

/**
 * Ob ein als Gebuehrenbescheid eingeordnetes Blatt ein Bescheid ohne Zahlung
 * ist (ADR 0492, Punkt 7; Folgen 2026-11-12), etwa der
 * Grundsteuermessbescheid des Finanzamts. Dann ist es ein
 * `informationsblatt`. Rein, unabhaengig vom Modell (Regel 3: das Modell
 * erkennt, der Code entscheidet). Ein Bescheid der Gemeinde wird es nie.
 *
 * Nie mit einer Faelligkeit, nie ohne das Finanzamt als Schreibenden
 * (`nenntFinanzamt`). Dann eines von zwei:
 * - „keine Zahlung … zu leisten“, dazu ein Zeichen des Messbescheids im Text,
 *   und kein Betrag, der verrechnet oder erstattet wird;
 * - ein Messbetrag im Text und ein zweites Zeichen des Messbescheids
 *   (`ZWEITES_ZEICHEN`), kein Widerspruch, ohne Hebesatz und ohne Weg zur
 *   Zahlung.
 */
export function istBescheidOhneZahlung(art: string | null | undefined, seitentexte: readonly string[]): boolean {
  if (art !== 'gebuehrenbescheid') return false;
  const form = (t: string) => t.toLowerCase().replace(/\\(?=[^\p{L}\p{N}\s])/gu, '').replace(/\s+/g, ' ');
  const text = form(seitentexte.join('\n'));
  if (text.trim() === '' || FAELLIGKEIT.test(text) || !nenntFinanzamt(text)) return false;
  if (KEINE_ZAHLUNG.test(text)) return MESSBESCHEID_IM_TEXT.test(text) && !VERRECHNET.test(text);
  return /messbetrag/.test(text) && ZWEITES_ZEICHEN.test(text) && !WIDERSPRUCH.test(text) && !MESSBETRAG_MIT_ZAHLUNG.test(text);
}

/** Wer nie eine Mietanpassung schreibt. ADR 0480, Punkt 2. */
const FREMDE_ABSENDER: readonly Absenderrolle[] = ['versorger_oder_dienstleister', 'messdienst', 'behoerde', 'versicherung', 'bank'];

/**
 * Ob ein Satz des Modells das Dokument als ein anderes benennt als Vertrag
 * oder Anpassung, oder die Art verneint. Rein. ADR 0480, Punkte 2 und 3.
 *
 * Gemessen am 2026-11-09: „Das Dokument ist ein Mietantrag …“,
 * „… handelt es sich nicht um einen unterzeichneten Mietvertrag“,
 * „Strompreisanpassung, nicht eine Mietanpassung“. Ein Vertrag, der eine
 * Selbstauskunft nur erwaehnt („die Selbstauskunft ist Bestandteil“), nennt
 * das Wort nicht als das, was er ist, und bleibt.
 */
export function verneintDieArt(satz: string | null | undefined, art: 'mietvertrag' | 'mietanpassung'): boolean {
  if (typeof satz !== 'string' || satz.trim() === '') return false;
  const s = satz.toLowerCase();
  // Verneint wird nur die eigene Art: „nicht eine Mieterhoehung, sondern der
  // Mietvertrag“ spricht fuer den Vertrag.
  const wort = art === 'mietvertrag' ? 'mietvertrag' : '(?:mietanpassung|mieterh[oö]hung)';
  const istEin = /\b(?:ist|handelt es sich um|es handelt sich um|vorliegend ist|liegt)\s+(?:hier\s+)?(?:ein(?:e|en)?|die|der|das)\s+(?:ausgefuellte[nr]?\s+|ausgefüllte[nr]?\s+)?(?:mietantrag|mietinteressent|mieterselbstauskunft|selbstauskunft|expos[eé]|makler)/;
  const verneint = new RegExp(String.raw`\b(?:kein(?:e|en)?|nicht\s+(?:um\s+)?(?:ein(?:e|en)?|der|die|das)?)\s*(?:\w+\s+){0,2}?${wort}\b`);
  return istEin.test(s) || verneint.test(s);
}

/**
 * Die Art nach der Regel aus einer ungedeuteten Antwort, oder null, wenn die
 * Antwort nicht zu nehmen ist (dann gilt die Einordnung). Rein.
 */
export function artAusTextmodell(roh: unknown): Dokumentart | null {
  const gelesen = liesArtantwort(roh);
  return gelesen.ok ? artNachRegel(gelesen.antwort) : null;
}

/** Das Urteil, wie es an der Lesung festgehalten wird. Rein. */
export function urteilAus(antwort: Artantwort): Textmodellurteil {
  const art = artNachRegel(antwort);
  return { ...antwort, art, regel: art !== antwort.dokumentart };
}

/**
 * Das festgehaltene Urteil des Textmodells aus einer abgelegten Einordnung
 * (`beleg_extraktion.einordnung`), oder null, wenn keines dasteht oder es
 * nicht in Form ist.
 */
export function textmodellAus(einordnung: unknown): Textmodellurteil | null {
  const t = (einordnung as { textmodell?: unknown } | null | undefined)?.textmodell;
  if (t === null || t === undefined || typeof t !== 'object') return null;
  const u = t as Record<string, unknown>;
  if (typeof u.art !== 'string' || !istDokumentart(u.art)) return null;
  if (!(ABSENDERROLLEN as readonly unknown[]).includes(u.absender_rolle)) return null;
  return t as Textmodellurteil;
}

/**
 * Die Anschrift des Hauses, die das Textmodell an einer abgelegten Einordnung
 * festgehalten hat, oder null, wenn es keines gab, ausgefallen ist, nichts
 * nannte oder die Form nicht stimmt (Lesungen von vor ADR 0322 tragen das Feld
 * nicht). Rein. ADR 0322.
 */
export function objektanschriftAus(einordnung: unknown): Objektanschrift | null {
  const t = textmodellAus(einordnung);
  return t === null ? null : anschriftAus((t as { objekt_anschrift?: unknown }).objekt_anschrift);
}

/**
 * Die Art, die eine abgelegte Einordnung nennt: die des Textmodells, wo es
 * geantwortet hat, sonst die der Texterkennung. ADR 0321, Punkt 1 und 4.
 *
 * Fuer jede Stelle, die aus `beleg_extraktion.einordnung` die Art eines
 * Blattes liest. Die Einordnung selbst bleibt unveraendert daneben stehen,
 * damit messbar bleibt, wie oft beide uneins sind.
 */
export function artDerEinordnung(einordnung: unknown): string | null {
  const t = textmodellAus(einordnung);
  if (t !== null) return t.art;
  const e = (einordnung as { dokumentart?: unknown } | null | undefined)?.dokumentart;
  return typeof e === 'string' ? e : null;
}

/**
 * Die Art eines Blattes fuer die Frage, ob es an ein anderes gehoert: das
 * Grenzsignal "andere Art" (`artenVertraeglich`, die harte Grenze `art`, der
 * Anschluss beim Lesen) und was das Zusammenfuegen ueber das Blatt erfaehrt.
 *
 * Wie `artDerEinordnung`, mit einer Ausnahme: hat erst die Regel aus Punkt 2
 * das Blatt zur Mietanpassung gemacht (`regel`), zaehlt hier die Art, die das
 * Textmodell selbst genannt hat. Die letzte Seite einer fotografierten
 * eigenen Abrechnung ("Nachzahlung ..., Ihre Vorauszahlung ab ... neu ...")
 * traegt fuer sich genau dieses Muster; abgespalten wuerde sie nur wegen der
 * Regel. Ob sie dazugehoert, entscheiden die uebrigen Zeichen und das
 * Textmodell des Zusammenfuegens (ADR 0278). Fuer die Art des Dokuments gilt
 * weiter `artDerEinordnung`. Entscheidung im Rahmen der ADR nach der
 * Durchsicht vom 2026-10-07.
 */
export function artFuerGrenzen(einordnung: unknown): string | null {
  const t = textmodellAus(einordnung);
  // Die Regel „Bescheid ohne Zahlung“ gilt auch fuer die Grenzen, mit und
  // ohne Textmodell dieselbe Art (ADR 0492, Folgen 2026-11-12).
  if (t !== null && t.vor_bescheidregel !== undefined) return t.art;
  if (t !== null && t.regel && istDokumentart(t.dokumentart)) return t.dokumentart;
  return artDerEinordnung(einordnung);
}

/**
 * Die Art eines Blattes steht fest, bevor sein Fragebogen liest: das
 * Textmodell hat sie bestimmt, oder der Vermieter hat sie bestaetigt, oder sie
 * ist die Art des Dokuments, zu dem das Blatt gehoert. Dann weist der
 * Fragebogen nicht mehr ab (ADR 0321, Punkt 3).
 *
 * `absenderRolle` ist die Rolle des Absenders nach dem Textmodell, und null,
 * wo es dazu nichts gesagt hat. Nur an ihr haengt noch die Sperre einer
 * eigenen Abrechnung: ein Messdienst als Absender.
 */
export type FesteArt = { art: Dokumentart; absenderRolle: Absenderrolle | null };

/**
 * Die feste Art, wenn sie zum Fragebogen fuehrt, mit dem gelesen wird; sonst
 * null. Liest ein Blatt mit dem Fragebogen eines anderen Dokuments (Seite 7
 * eines Vertrags), steht seine eigene Art fuer diesen Fragebogen nicht fest.
 */
export function festFuer(feste: FesteArt | null | undefined, bogen: Lesebogen): FesteArt | null {
  return feste && schemaFuer(feste.art) === bogen ? feste : null;
}

/**
 * Die feste Art eines Dokuments aus der Art seines Kopfes und den
 * Einordnungen seiner eigenen Lesungen, neueste zuerst. Rein. Fuer eine Art,
 * die der Vermieter **nicht** bestaetigt hat; eine bestaetigte steht immer
 * fest, und das entscheidet der Aufrufer.
 *
 * Fest ist `art` nur, wenn ein Urteil des Textmodells zu genau dieser Art am
 * Kopf vorliegt (Durchsicht vom 2026-10-07). Die Rolle des Absenders kommt
 * aus dem juengsten solchen Urteil. Die blosse Art des Kopfes, ohne Urteil --
 * aus der Einordnung, aus dem Fragebogen, aus dem Zusammenfuegen --, steht
 * nicht fest: dann gilt der Rueckfall aus ADR 0321, Punkt 4, und der
 * Fragebogen sperrt wie bisher.
 */
export function festeArtDesDokuments(art: Dokumentart | null, einordnungen: readonly unknown[]): FesteArt | null {
  if (art === null) return null;
  const urteil = einordnungen.map(textmodellAus).find((u) => u !== null && u.art === art);
  return urteil ? { art, absenderRolle: urteil.absender_rolle } : null;
}
