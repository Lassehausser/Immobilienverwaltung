// Die Bezeichnung einer Wohnung, wie sie auf einem Blatt steht, getrennt in
// Lage und Nummer. ADR 0340.
//
// Auf Vertraegen steht "Wohnung Nr: 09 EG rechts" oder "20 DG rechts", auf
// Abrechnungen des Messdienstes "5-DG rechts". Die Nummer gehoert nicht in den
// Namen der Wohnung: sie steht getrennt daneben. Welche Nummer es ist -- die
// des Vermieters oder die des Messdienstes --, weiss diese Datei nicht; das
// sagt das Dokument, aus dem sie stammt.
//
// Rein: kein Netz, kein Modell.

import { verankere, type Wort } from './verankerung.ts';

/** Woerter, mit denen eine Lage beginnt: Geschoss oder Kuerzel. */
const LAGE_ANFANG =
  /^(?:EG|OG|DG|UG|KG|SG|HP|Erdgescho(?:ss|ß)|Obergescho(?:ss|ß)|Dachgescho(?:ss|ß)|Untergescho(?:ss|ß)|Kellergescho(?:ss|ß)|Souterrain|Hochparterre|Parterre|Dachwohnung|Penthouse|\d{1,2}\s*\.\s*(?:OG|Obergescho(?:ss|ß)|Stock|Etage))\b/i;

/**
 * Die Nummer vor der Lage, und die Lage ohne sie. Null, wo keine Nummer vor
 * einer Lage steht.
 *
 * - "5-DG rechts", "5 – DG rechts": Zahl, Strich, Lage (#685).
 * - "09 EG rechts", "004 1.OG li", "20 DG rechts": eine Zahl mit mindestens
 *   zwei Stellen oder mit fuehrender Null, Leerraum, Lage (#927).
 * - "Wohnung Nr: 09 EG rechts", "Whg. 3 DG": das Wort davor faellt weg.
 *
 * **Nicht** "1 OG links" und nicht "1. OG": eine einzelne Ziffer vor dem
 * Geschoss ist das Geschoss, keine Nummer.
 */
export function wohnungsnummerVorDerLage(bezeichnung: string | null | undefined): { nummer: string; lage: string } | null {
  const wert = (bezeichnung ?? '').trim();
  if (wert === '') return null;
  const ohneWort = wert.replace(/^(?:Wohnung|Whg\.?|WE)\s*(?:Nr\.?|Nummer)?\s*:?\s*/i, '');
  const mitWort = ohneWort !== wert;

  // Auch mit Strich nur vor einer Lage: "3-Zimmer-Wohnung" ist keine Nummer 3
  // (Durchsicht vom 2026-10-11).
  const strich = /^(\d+)\s*[-–]\s*([A-Za-zÄÖÜäöüß].*)$/.exec(ohneWort);
  if (strich && LAGE_ANFANG.test(strich[2].trim())) return { nummer: strich[1], lage: strich[2].trim() };

  const leer = /^(\d+)\s+(.+)$/.exec(ohneWort);
  if (!leer) return null;
  const [, nummer, rest] = leer;
  const zaehlt = mitWort || nummer.length >= 2 || nummer.startsWith('0');
  if (!zaehlt || !LAGE_ANFANG.test(rest.trim())) return null;
  return { nummer, lage: rest.trim() };
}

/**
 * Die Wohnungsnummer, wie sie im Kopf oder in § 1 eines Vertrags steht:
 * "Wohnung Nr: 19", "Wohnungs-Nr. 19", "Whg.-Nr. 3", oder vor einer Lage
 * "Wohnung 19 2.OG links". ADR 0390, Issue #936: gelesen war bei Wohnung 19
 * nur "2. OG links", obwohl der Vertrag die Nummer zweimal nennt, und ohne sie
 * liess sich die Wohnung nicht von ihrer Nachbarin unterscheiden.
 *
 * Gelesen am Text der Seiten, ohne Modell. Null, wo keine steht, und auch,
 * wo zwei verschiedene stehen: eine falsche Nummer legte eine Einheit doppelt
 * an, weil eine andere Nummer sicher eine andere Einheit heisst. Nicht "WE":
 * die Nummer der Wohneinheit stammt aus der Teilungserklaerung und ist eine
 * andere Art (docs/fachwissen/wohnung-wiedererkennen.md, 2.5). Rein.
 *
 * Dazu die Lesesicherheit (Durchsicht zu ADR 0390, Befund 3): die
 * schwaechste Wortsicherheit an allen Stellen, an denen die Nummer steht, und
 * ob jede Stelle in den Woertern der Texterkennung wiederzufinden war. Ohne
 * Woerter keine Sicherheit; dann gilt die Nummer nicht als sicher gelesen.
 */
export function wohnungsnummerImText(
  seiten: readonly { text: string; woerter?: readonly Wort[] }[],
): { nummer: string; sicherheit: number | null; verankert: boolean } | null {
  // Je Nummer zum Vergleichen die erste Schreibweise, wie sie dasteht ("09"),
  // und die schwaechste Wortsicherheit ueber alle Stellen, an denen sie steht.
  const gefunden = new Map<string, string>();
  let sicherheit: number | null = null;
  let verankert = true;
  const nimm = (n: string, stelle: string, seite: { text: string; woerter?: readonly Wort[] }) => {
    const form = n.replace(/\s+/g, '').toLowerCase().replace(/^0+(?=\d)/, '');
    if (!gefunden.has(form)) gefunden.set(form, n.replace(/\s+/g, ''));
    const anker = verankere(seite.text, [...(seite.woerter ?? [])], stelle);
    if (!anker.gefunden || anker.minimum === null) {
      verankert = false;
      return;
    }
    sicherheit = sicherheit === null ? anker.minimum : Math.min(sicherheit, anker.minimum);
  };
  // "Wohnung Nr.", "Wohnungs-Nr.", "Wohnungsnummer", "Whg.-Nr.", "Mietwohnung Nr.",
  // und seit dem 2026-10-26 "Einheit Nr." (Issue #1317, Notiz 26: die
  // Gewerbeeinheit "Einheit Nr. 11"; Lasse, 2026-10-22: ja).
  const MIT_WORT = /(?<![\p{L}-])(?:Miet)?(?:Wohnung|Whg\.?|Einheit)(?:s)?\s*-?\s*(?:Nr\.?|Nummer)\s*[:.]?\s*(\d{1,4}(?:\s?[a-z])?)(?![\d\p{L}])/giu;
  const VOR_LAGE = /(?<![\p{L}-])(?:Wohnung|Whg\.?)\s+(\d{1,4})\s+([^\n|]{2,40})/giu;
  // "Wohnung 2 OG links" kann auch die Wohnung im 2. OG sein: eine einzelne
  // Ziffer vor einem Obergeschoss ohne eigene Zahl zaehlt nicht.
  const ZAEHLT_ZUM_GESCHOSS = /^(?:OG|Obergescho(?:ss|ß)|Stock|Etage)\b/i;
  for (const seite of seiten) {
    for (const m of seite.text.matchAll(MIT_WORT)) nimm(m[1], m[0], seite);
    for (const m of seite.text.matchAll(VOR_LAGE)) {
      const rest = m[2].trim();
      if (!LAGE_ANFANG.test(rest)) continue;
      if (m[1].length === 1 && ZAEHLT_ZUM_GESCHOSS.test(rest)) continue;
      nimm(m[1], `${m[0].slice(0, m[0].indexOf(m[1]))}${m[1]}`, seite);
    }
  }
  if (gefunden.size !== 1) return null;
  return { nummer: [...gefunden.values()][0], sicherheit, verankert: verankert && sicherheit !== null };
}

/**
 * Was in derselben Zeile hinter einer Wohnungsnummer steht: „Wohnung Nr: 005
 * 2.OG re“ gibt „2.OG re“. Null, wo die Nummer nicht mit ihrem Wort dasteht
 * oder dahinter nichts folgt. Rein. Issue #1317, Notiz 14: die Fundstelle der
 * Lage war ohne „Nr:“ abgeschrieben und fand sich nicht wieder, die Nummer in
 * derselben Zeile las die Erkennung sicher.
 */
export function lageNebenDerNummer(seiten: readonly { text: string }[], nummer: string): string | null {
  const n = nummer.replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
  if (n === '') return null;
  const vorne = /(?<![\p{L}-])(?:Miet)?(?:Wohnung|Whg\.?|Einheit)(?:s)?\s*-?\s*(?:Nr\.?|Nummer)?\s*[:.]?\s*0*/u.source;
  const hinten = /(?![\d\p{L}])[ \t:,.-]*([^\n|]{2,40})/u.source;
  const muster = new RegExp(vorne + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + hinten, 'iu');
  for (const seite of seiten) {
    const m = muster.exec(seite.text);
    if (m) return m[1].trim();
  }
  return null;
}

/** Woerter, die nur in der Erlaeuterung unter dem Feld eines Vordrucks stehen. */
const VORDRUCKWORT = /\b(?:Vorderhaus|Seitenfl[uü]gel|Quer(?:e)?geb[aä]ude|Hinterhaus|Stockwerk|Gartenhaus)\b/gi;

/**
 * Ob ein gelesener Wert die Erlaeuterung unter dem Feld des Vordrucks ist und
 * nicht der Eintrag darin. ADR 0340, Punkt 3.
 *
 * Gemessen am 2026-10-09: als Lage einer Wohnung stand "nicht spezifiziert
 * (Vorderhaus, Seitenfluegel, Queregebaeude, Stockwerk, rechts, links,
 * Mitte)". Erkannt wird "nicht spezifiziert" oder eine Aufzaehlung von
 * mindestens drei Woertern, die nur in solchen Erlaeuterungen vorkommen.
 * Zwei genuegen nicht: "Hinterhaus, Seitenfluegel rechts" ist eine Lage
 * (Durchsicht vom 2026-10-11).
 */
export function istVordruckerlaeuterung(wert: string | null | undefined): boolean {
  const text = (wert ?? '').trim();
  if (text === '') return false;
  if (/nicht\s+spezifiziert/i.test(text)) return true;
  return (text.match(VORDRUCKWORT) ?? []).length >= 3;
}
