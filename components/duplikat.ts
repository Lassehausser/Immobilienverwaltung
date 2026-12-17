import { geltendeArt, type Beleg } from "@/app/anbindung";
import { DOKUMENTGRUPPE, type DieselbeDatei } from "@/lib/vertrag";
import { artVon, dieselbeDateiSatz } from "./dieselbe-datei";

/* ===========================================================================
   Die Duplikat-Seite (ADR 0367), ihr reiner Teil: welche Exemplare in
   welcher Reihenfolge nebeneinander stehen und was an jedem steht. Die Seite
   selbst ist components/duplikat-seite.tsx.

   **Die Reihenfolge kommt vom Server, die Oberflaeche vergleicht nichts.**
   - Dieselbe Datei im selben Objekt: `erstes_exemplar` sagt, ob das
     geoeffnete Dokument das zuerst hochgeladene ist. Dann steht es links,
     sonst das andere (`beleg_id`). Der Server nennt nur ein anderes
     Exemplar; liegt dieselbe Datei dreimal im Konto, fehlt das dritte
     (Issue #1109, Punkt 2).
   - Doppelverdacht und dieselbe Datei aus einem anderen Objekt: die
     beteiligten Dokumente (beim Verdacht alle aus `fruehere`), in der
     Reihenfolge der Liste. Der Server liefert sie nach `erstellt_am`
     aufsteigend (`.order('erstellt_am')` in `belegeAuflisten`,
     lib/server/belege.ts). Am Verdacht selbst steht keine Hochladezeit
     (Issue #1109, Punkt 3); verglichen werden hier keine Zeitpunkte.

   Welcher Fall gilt, folgt dem Wort der Marke (`doppelmarkeText`): dieselbe
   Datei im selben Objekt vor dem Verdacht, der Verdacht vor der Datei aus
   einem anderen Objekt.

   **Kein Ein-Klick hier** (ADR 0367, Verworfene Alternativen). "Behalten"
   ist ein Verweis in die Pruefung des Exemplars (Punkt 2); entfernt wird mit
   den Woertern der vorhandenen Hinweise.
   =========================================================================== */

export type Duplikatfall = "dieselbe_datei" | "verdacht" | "uebernommen";

type Kopf = Pick<Beleg, "id" | "vom_nutzer_geprueft" | "dieselbe_datei" | "doppelverdacht"> & { erstellt_am?: string };

/** Der Fall des geoeffneten Dokuments, oder null, wenn es keinen Hinweis mehr traegt. */
export function duplikatfall(b: Kopf): Duplikatfall | null {
  if (b.vom_nutzer_geprueft) return null;
  if (b.dieselbe_datei?.grund === "hochgeladen") return "dieselbe_datei";
  if (b.doppelverdacht && b.doppelverdacht.fruehere.length > 0) return "verdacht";
  if (b.dieselbe_datei?.grund === "uebernommen") return "uebernommen";
  return null;
}

export type Exemplar<B> = {
  beleg: B;
  /* Das Dokument, von dem aus die Seite geoeffnet wurde. */
  hier: boolean;
  /* Nur bei derselben Datei im selben Objekt: das zuerst hochgeladene. */
  erstes: boolean;
};

/**
 * Die Exemplare nebeneinander, links das zuerst hochgeladene. `alle` ist die
 * Liste der Dokumente, wie `belegeAuflisten` sie liefert. Ein anderes
 * Exemplar, das in der Liste fehlt (eben entfernt), faellt weg.
 */
export function exemplare<B extends Kopf>(b: B, alle: readonly B[]): Exemplar<B>[] {
  const fall = duplikatfall(b);
  if (fall === null) return [];
  if (fall === "verdacht") {
    const ids = new Set([b.id, ...b.doppelverdacht!.fruehere.map((d) => d.belegId)]);
    return alle.filter((x) => ids.has(x.id)).map((x) => ({ beleg: x, hier: x.id === b.id, erstes: false }));
  }
  const d = b.dieselbe_datei!;
  /* Aus einem anderen Objekt: `erstes_exemplar` vergleicht nur innerhalb
     eines Objekts (`nichtErstes` in `fruehereDateien`, lib/doppelerfassung.ts)
     und ist hier fast immer wahr. Dann die Reihenfolge der Liste, wie beim
     Verdacht, und kein "Erstes Exemplar". */
  /* Alle anderen Exemplare, nach der Reihenfolge des Hochladens (#1109,
     `andere`); das erste ist das aus `beleg_id`. Ohne `andere` (Nachbau,
     aelterer Server) nur dieses eine, wie bis zum 2026-10-22. */
  const andereIds = d.andere && d.andere.length > 0 ? d.andere.map((a) => a.beleg_id) : [d.beleg_id];
  if (fall === "uebernommen") {
    const ids = new Set([b.id, ...andereIds]);
    return alle.filter((x) => ids.has(x.id))
      .map((x) => ({ beleg: x, hier: x.id === b.id, erstes: false }));
  }
  const dort = andereIds
    .map((id) => alle.find((x) => x.id === id && x.id !== b.id))
    .filter((x): x is B => x !== undefined)
    .map((x): Exemplar<B> => ({ beleg: x, hier: false, erstes: false }));
  const hier: Exemplar<B> = { beleg: b, hier: true, erstes: false };
  if (dort.length === 0) return [hier];
  /* Das geoeffnete steht vorn, wenn es das zuerst hochgeladene ist; sonst an
     seiner Stelle nach dem Hochladen, ohne Zeit hinter den anderen. Ohne
     `erstes_exemplar` wie vor #1100: das geoeffnete ist das spaetere. */
  if (d.erstes_exemplar === true) return [{ ...hier, erstes: true }, ...dort];
  const zeit = (e: Exemplar<B>) => (e.hier ? b.erstellt_am : d.andere?.find((a) => a.beleg_id === e.beleg.id)?.hochgeladen_am) ?? null;
  const [erstes, ...rest] = dort;
  const hinten = [...rest, hier].sort((x, y) => {
    const a = zeit(x);
    const c = zeit(y);
    return a === null || c === null ? 0 : a.localeCompare(c);
  });
  /* Fehlt das erste aus `andere` in der Liste (eben entfernt), heisst keines "Erstes Exemplar". */
  return [{ ...erstes, erstes: erstes.beleg.id === andereIds[0] }, ...hinten];
}

type Exemplarkopf = Pick<Beleg, "id" | "kostenbeleg" | "vom_nutzer_geprueft" | "uebernahme">;
type Pruefkopf = Exemplarkopf & Pick<Beleg, "dokumentart" | "geltende_art" | "frueherer_vertrag" | "erklaerte_art" | "bestaetigte_art">;

/**
 * Ob es zu diesem Exemplar eine Pruefung gibt, in der es bestaetigt wird
 * (Nico am 2026-10-14, Pruefrunde 1, Befund 1). Dieselben Bedingungen wie
 * die Karten in app/(anwendung)/dokumente/[id]/page.tsx:
 * - eine Rechnung (`kostenbeleg`), geprueft in der Rechnungsmaske. Dazu
 *   gehoert auch ein Paket des Messdienstes: die Messdienstabrechnung liegt
 *   in der Gruppe "rechnung" (DOKUMENTGRUPPE, lib/vertrag.ts) und ist ein
 *   Kostenbeleg (`istKostenbeleg`, lib/server/belege.ts), hat also
 *   "Behalten". Ebenso eine Art, die schon bestaetigt ist und Kosten hat;
 * - ein offener Mietvertrag, kein frueherer (`vertragOffen`, Vertragspruefung);
 * - eine offene eigene Abrechnung (`eigeneAbrechnung`, Abrechnungspruefung);
 * - eine Art mit Kosten, hochgeladen unter "Betriebskostenabrechnung", deren
 *   Art nicht bestaetigt ist (`artOffen`, ArtWahl).
 * Alles andere (Gruppe "sonstiges", ungelesen, unlesbar, frueherer Vertrag,
 * eine Unterlage ueber 0,00 EUR, ADR 0260) hat dort nichts zu bestaetigen und bekommt
 * kein "Behalten", nur Entfernen. Dass die Marke "Duplikat" an solchen
 * Dokumenten trotzdem steht und sich nur durch Entfernen loest, ist an
 * Lasse gemeldet (#1109); der Server setzt den Hinweis an jedes
 * unbestaetigte Exemplar.
 */
export function hatPruefung(b: Pruefkopf): boolean {
  if (b.vom_nutzer_geprueft) return false;
  if (b.kostenbeleg) return true;
  const art = geltendeArt(b);
  if (art === "mietvertrag") return !b.frueherer_vertrag;
  if (art === "eigene_abrechnung") return true;
  return DOKUMENTGRUPPE[art ?? "sonstiges"] === "rechnung"
    && b.erklaerte_art === "betriebskostenabrechnung" && !b.bestaetigte_art;
}

/**
 * Wohin "Behalten" fuehrt: bei einer Rechnung in die Rechnung, sonst auf die
 * Dokumentseite mit ihrer Pruefkarte (ADR 0367, Punkt 2). Wie die Zeile in
 * der Liste der Dokumente. Ohne Pruefung (`hatPruefung`) und am schon
 * bestaetigten Exemplar keiner.
 */
export function behaltenZiel(b: Pruefkopf): string | null {
  if (!hatPruefung(b)) return null;
  const id = encodeURIComponent(b.id);
  return b.kostenbeleg ? `/belege/${id}` : `/dokumente/${id}`;
}

/**
 * Der Knopf zum Entfernen, mit dem Wort des vorhandenen Hinweises: "Diese
 * Kopie entfernen" bei derselben Datei (components/dieselbe-datei.tsx),
 * "Diese Rechnung entfernen" beim Verdacht
 * (components/doppelverdacht-hinweis.tsx). Bei der Datei aus einem anderen
 * Objekt hat der Hinweis keinen, und hier steht auch keiner (von Nico
 * abgenommen, 2026-10-14). Ein bestaetigtes
 * Exemplar entfernt der Hinweis nie; er steht dort nicht.
 */
export function entfernenText(b: Exemplarkopf, fall: Duplikatfall): "Diese Kopie entfernen" | "Diese Rechnung entfernen" | null {
  if (b.vom_nutzer_geprueft) return null;
  if (fall === "dieselbe_datei") return "Diese Kopie entfernen";
  if (fall === "verdacht") return "Diese Rechnung entfernen";
  return null;
}

/* Der Stand eines Exemplars ist `dokumentstand` aus
   components/dokumentstand.ts, dieselbe Regel wie in der Liste der
   Dokumente (Pruefrunde 2, Befund 1). Bis dahin stand hier eine eigene, die
   jedes ungepruefte Exemplar "zu prüfen" nannte. */

/** Der Titel der Seite, aus dem Wort der Marke. */
export const DUPLIKATTITEL: Record<Duplikatfall, string> = {
  dieselbe_datei: "Duplikat",
  verdacht: "Vermutlich Duplikat",
  uebernommen: "Ist das ein Duplikat?",
};

/* Der Satz unter dem Kopf, hoechstens zwei Saetze (ADR 0334): der Grund,
   dann was hier geht. Bei der Datei aus einem anderen Objekt steht statt
   seiner der Satz des Hinweises (`dieselbeDateiSatz`).

   Der zweite Satz muss fuer die ganze Seite stimmen (Pruefrunde 1, Befund
   1): gezaehlt werden nur die unbestaetigten Exemplare, und davon die mit
   und ohne "Behalten". */
export const GRUNDSATZ: Record<Exclude<Duplikatfall, "uebernommen">, string> = {
  dieselbe_datei: "Dieselbe Datei wurde mehr als einmal hochgeladen.",
  verdacht: "Diese Dokumente zu einem Objekt sehen aus wie dieselbe Rechnung.",
};
export const HANDLUNGSSATZ = {
  alle: "„Behalten“ öffnet das Exemplar zum Prüfen; bestätigt wird dort.",
  gemischt: "„Behalten“ öffnet ein Exemplar zum Prüfen; die Exemplare ohne Prüfung lassen sich nur entfernen.",
  /* Ohne "Zu prüfen ist hier nichts" (Nico am 2026-10-14, Pruefrunde 3):
     eine Karte kann trotzdem "zu prüfen" tragen, etwa eine Rechnung ueber
     0,00 EUR (ADR 0260). Kommt nur bei dieselbe Datei und Verdacht, und
     dort hat jedes unbestaetigte Exemplar Entfernen (`entfernenText`). */
  keins: "Ein nicht geprüftes Exemplar lässt sich hier nur entfernen.",
} as const;

export function handlungssatz(reihe: readonly Exemplar<Pruefkopf>[]): string {
  const offen = reihe.filter((e) => !e.beleg.vom_nutzer_geprueft);
  const mit = offen.filter((e) => hatPruefung(e.beleg)).length;
  if (mit === offen.length) return HANDLUNGSSATZ.alle;
  return mit === 0 ? HANDLUNGSSATZ.keins : HANDLUNGSSATZ.gemischt;
}

export function duplikatsatz(fall: Exclude<Duplikatfall, "uebernommen">, reihe: readonly Exemplar<Pruefkopf>[]): string {
  return `${GRUNDSATZ[fall]} ${handlungssatz(reihe)}`;
}

/**
 * Der Satz bei der Datei aus einem anderen Objekt (Grund `uebernommen`), wenn
 * das offene Exemplar keine Pruefung hat (`hatPruefung` falsch). Dann passt
 * die Aufforderung des Hinweises ("Übernehmen Sie es hier nur, …") nicht:
 * zu uebernehmen gibt es nichts. Nico am 2026-10-14, nur auf der
 * Duplikat-Seite; der Hinweis auf der Dokumentseite bleibt. Der Name des
 * Objekts wie im Satz des Hinweises (`objekt_name` vom Server). "Zu prüfen
 * ist hier nichts" ist gestrichen (Nico am 2026-10-14, Pruefrunde 3): das
 * Exemplar im anderen Objekt kann noch zu pruefen sein und behaelt dann
 * "Behalten".
 */
export function uebernommenOhnePruefungSatz(d: Pick<DieselbeDatei, "objekt_name">): string {
  return `Dieselbe Datei liegt auch bei ${d.objekt_name ?? "einem anderen Objekt"}.`;
}

/**
 * Der Satz unter dem Kopf der Seite (Pruefrunde 3, Befund 2): bei derselben
 * Datei und beim Verdacht Grund und Handlungssatz (`duplikatsatz`), bei der
 * Datei aus einem anderen Objekt mit Pruefung der Satz des Hinweises
 * (`dieselbeDateiSatz`), ohne Pruefung `uebernommenOhnePruefungSatz`.
 */
export function kopfsatz(
  fall: Duplikatfall,
  beleg: Pruefkopf & Pick<Beleg, "dieselbe_datei">,
  reihe: readonly Exemplar<Pruefkopf>[],
): string {
  if (fall !== "uebernommen") return duplikatsatz(fall, reihe);
  const d = beleg.dieselbe_datei!;
  return hatPruefung(beleg) ? dieselbeDateiSatz(d, artVon(beleg)) : uebernommenOhnePruefungSatz(d);
}

export { NEBENEINANDER, duplikatSeite } from "./duplikat-weg";
