// Saetze zu Befunden am gelesenen Mietvertrag, die die Oberflaeche selbst
// schreibt (ADR 0049: der Satz gehoert der Oberflaeche).
//
// Heute schreibt der Kern die Saetze der Gegenrechnung noch mit
// (lib/beleg/pruefung.ts, lib/beleg/vertragsangaben.ts). Issue #283 holt sie
// als Ganzes hierher. Bis dahin steht hier jeder Satz, der schon vorher
// gebraucht wird - einer je Feld, erkannt am Feld, weil diese Befunde keine
// eigene Kennung tragen. Was hier nicht steht, geht mit dem Satz des Kerns
// hinaus.

import type { Befund } from "@/app/anbindung";

/**
 * Die Lage der Einheit, wenn der Vordruck eine Auswahl ("links – rechts")
 * stehen hatte, von der eine Seite gestrichen war. Die Texterkennung liefert
 * den Strich nicht mit, also weiss niemand, welche Seite gilt.
 *
 * Bis zum 2026-09-23 stand dort der Satz des Kerns: "von der eines gestrichen
 * ist ... Bitte die Seite selbst ergaenzen" - grammatisch schief, und "Seite"
 * liess offen, ob die Blattseite oder die Seite im Haus gemeint war
 * (Issue #350).
 */
function lagesatz(b: Befund): string {
  /* Der Kern nennt die Auswahl in Anfuehrungszeichen; fehlt sie, bleibt der
     Satz ohne Klammer vollstaendig. */
  const auswahl = /"([^"]+)"/.exec(b.text)?.[1]?.trim();
  /* Seit dem 2026-09-30 ohne "eine davon ist durchgestrichen": der Kern
     erkennt einen Strich gar nicht (ADR 0219, #464) und sagt selbst nur, die
     Lage sei nicht sicher zu erkennen. Der Satz hier behauptete mehr, als
     bekannt ist. */
  return (
    `Im Vertrag steht bei der Lage eine Auswahl${auswahl ? ` („${auswahl}“)` : ""}. `
    + "Welche gilt, war nicht sicher zu erkennen. Wählen Sie die Lage."
  );
}

/**
 * Mehrere Flaechen im Vertrag, keine als Wohnflaeche bezeichnet (ADR 0342,
 * Issue #938). Der Kern nennt die Flaechen in Klammern; der Satz hier ohne
 * „Bitte“ (ADR 0334). Wortlaut Platzhalter, Nico.
 */
function flaechensatz(b: Befund): string {
  const flaechen = /\(([^)]+)\)/.exec(b.text)?.[1]?.trim();
  return `Im Vertrag stehen mehrere Flächen${flaechen ? ` (${flaechen})` : ""}, keine ist als Wohnfläche bezeichnet. `
    + "Prüfen Sie auf dem Dokument, welche gilt.";
}

/**
 * Ein Befund kurz, der ganze Satz bleibt hinter „Mehr“. Zuerst die
 * Summenprobe (Nico am 2026-11-02: „Warum ist da so viel Text“).
 * Der Kern zaehlt jede gelesene Zeile mit Betrag auf, unter dem Feld der
 * Kaltmiete standen so vier Zeilen. Kurz steht nur, was nicht aufgeht; die
 * Aufzaehlung bleibt hinter „Mehr“. Beide Betraege kommen aus dem Satz des
 * Kerns, hier wird nichts gerechnet. Passt der Satz nicht, bleibt er lang.
 */
export function kurzsatz(b: Befund): string | null {
  if (b.art === "vertrag_gesamtmiete") {
    const t = /ergeben zusammen (.+?); als Gesamtmiete steht (.+?) da\.$/.exec(b.text);
    return t ? `Die Beträge ergeben zusammen ${t[1]}, als Gesamtmiete steht ${t[2]} da.` : null;
  }
  /* Ein Betrag, der nicht im Text steht (ADR 0437): der Kern erklaert die
     Rechnung, aus der er aufgeht; kurz steht nur, dass er fehlt (Testlauf
     2026-11-02, Notiz 8). Der Betrag kommt aus dem Satz des Kerns. */
  const ort = b.art?.startsWith("anpassung_") ? "im Schreiben" : "im Vertrag";
  if (b.art === "vertrag_betrag_gerechnet" || b.art === "anpassung_betrag_gerechnet") {
    const t = / mit (.+?), aber dieser Betrag/.exec(b.text);
    return t ? `${t[1]} steht nicht ${ort}, nur errechnet.` : null;
  }
  if (b.art === "vertrag_betrag_unverankert") {
    const t = / mit (.+?), aber dieser Betrag/.exec(b.text);
    return t ? `${t[1]} steht nicht ${ort}.` : null;
  }
  /* Die Kaution ueber drei Kaltmieten (#1650, Notiz 7; Entwurf mit Nico am
     2026-11-11): der Grund kurz, als Frage. Beide Betraege kommen aus dem
     Satz des Kerns, hier wird nichts gerechnet. Den Hinweis auf § 551 BGB
     laesst die Kurzfassung weg; er ist nicht anwaltlich geprueft. */
  if (b.art === "vertrag_kaution_hoch") {
    const t = /^Die Kaution ist (.+?) bei (.+?) Kaltmiete,/.exec(b.text);
    return t ? `${t[1]} Kaution sind mehr als drei Kaltmieten zu je ${t[2]}. Ist eine Ziffer verlesen?` : null;
  }
  /* Am Betrag steht schon „Vertrag in DM“ mit der Umrechnung (Notiz 5). */
  if (b.art === "vertrag_waehrung_dm" || b.art === "anpassung_waehrung_dm") return "Beträge in DM werden nicht übernommen.";
  return null;
}

/** Der Befund mit dem Satz der Oberflaeche, wenn es fuer ihn einen gibt. */
export function mitSatz(b: Befund): Befund {
  if (b.feld === "einheit_lage") return { ...b, text: lagesatz(b) };
  if (b.art === "vertrag_wohnflaeche_mehrere") return { ...b, text: flaechensatz(b) };
  return b;
}
