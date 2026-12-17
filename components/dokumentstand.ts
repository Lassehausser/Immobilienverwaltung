import { anzahl } from "@/app/anbindung/format";
import { belegOffen, geltendeArt, type Beleg } from "@/app/anbindung";
import { DOKUMENTGRUPPE } from "@/lib/vertrag";
import type { Statusart } from "./status";

/* ===========================================================================
   Der Stand eines Dokuments, wie die Liste der Dokumente ihn zeigt. Bis zum
   2026-10-14 stand er in app/(anwendung)/dokumente/page.tsx; seitdem hier,
   weil die Duplikat-Seite (ADR 0367) dieselben Woerter braucht (Pruefrunde 2,
   Befund 1: dort hiess jedes ungepruefte Exemplar "zu prüfen", auch ein
   Angebot oder ein frueherer Vertrag). Unveraendert uebernommen.
   =========================================================================== */

/* Stand einer Rechnung, aus belegOffen(). */
export function rechnungsstand(b: Beleg): { art: Statusart; text: string } {
  const offen = belegOffen(b);
  /* Klar gelesen und ohne Klick uebernommen (ADR 0315): nicht offen, aber
     auch noch nicht geprueft. */
  if (offen.length === 0 && !b.vom_nutzer_geprueft && b.uebernahme === "ungeprueft") return { art: "neutral", text: "übernommen" };
  if (offen.length === 0) return { art: "erfolg", text: "geprüft" };
  /* Nicht gelesen statt „zu erfassen“ (#1035): die Rechnung hat einen
     Lesefehler, und an der Rechnung steht „Wiederholen“. */
  /* Liest der Server sie gerade, etwa nach „Wiederholen“, steht das da
     statt „nicht lesbar“ oder „zu erfassen“, wie bei `dokumentstand` (#1035). */
  if (b.liest_gerade === true) return { art: "neutral", text: "wird gelesen" };
  if (b.lesefehler) return { art: "fehler", text: "nicht lesbar" };
  if (!b.lieferant.trim() && !b.objekt_id) return { art: "fehler", text: "zu erfassen" };
  return { art: "pruefen", text: `${anzahl(offen.length)} offen` };
}

/* Ein Dokument, das keine Rechnung im Sinne der Liste ist und trotzdem vor
   der Abrechnung geprueft sein muss. Seit dem 2026-10-05 (Wunsch von Nico):
   bis dahin stand es grau als "gelesen" da, wie ein Blatt, das nur abgelegt
   ist.

   - Ein Mietvertrag: das Mietverhaeltnis entsteht erst mit der Uebernahme.
     Bis dahin fehlt der Mieter in der Abrechnung.
   - Ein Dokument der Gruppe "rechnung", dessen Art noch nicht bestaetigt ist,
     etwa eine Hausgeld- oder Messdienstabrechnung aus dem Upload der
     Abrechnungen (ADR 0245). Der Server haelt die Abrechnung daran an
     (`beleg_ungeprueft`, lib/server/abrechnung.ts); bis dahin fehlen die Kosten.

   Eine alte eigene Abrechnung gehoert nicht dazu: sie liefert Vorschlaege,
   ohne sie laesst sich rechnen. Die Gruppe kommt aus dem Vertrag
   (DOKUMENTGRUPPE, ADR 0227), nicht aus einer eigenen Liste hier. */
export function vorDerAbrechnungZuPruefen(b: Beleg): boolean {
  /* Nach der geltenden Art, wie der Server (`geltende_art`,
     lib/server/abrechnung.ts): ein Mietvertrag, den der Vermieter auf
     „Sonstiges – nur ablegen“ gestellt hat, ist nicht mehr zu pruefen
     (Nachpruefung #1609, 2026-11-11). */
  const art = geltendeArt(b);
  if (b.kostenbeleg || b.vom_nutzer_geprueft || b.frueherer_vertrag || !art) return false;
  const gruppe = DOKUMENTGRUPPE[art];
  return gruppe === "mietvertrag" || gruppe === "rechnung";
}

/* Was der Vermieter noch pruefen soll, auch wenn die Abrechnung ohne es
   rechnen koennte: dazu eine alte eigene Abrechnung, die nicht im Archiv
   liegt, und ein Mieterhoehungsschreiben, das noch nicht angewendet ist.
   Beide haben auf ihrer Seite eine Pruefkarte (dokumente/[id]) und standen
   in der Liste trotzdem grau als „gelesen“ (Testlauf 2026-11-02, Notiz 15:
   „soll da stehen prüfen wie bei den anderen Dokumenten“). */
export function zuPruefen(b: Beleg): boolean {
  if (vorDerAbrechnungZuPruefen(b)) return true;
  const art = geltendeArt(b);
  if (b.kostenbeleg || b.vom_nutzer_geprueft || !art) return false;
  if (art === "eigene_abrechnung") return b.abrechnung_im_archiv !== true;
  return DOKUMENTGRUPPE[art] === "mietschreiben";
}

/* Ein gelesener Mietvertrag, der noch zu pruefen ist: dieselbe Regel wie
   oben, nur die Vertraege. Fuer die Seite „Mietverträge prüfen“
   (app/(anwendung)/dokumente/vertraege, Nico 2026-10-28). */
export function vertragZuPruefen(b: Beleg): boolean {
  const art = geltendeArt(b);
  return vorDerAbrechnungZuPruefen(b) && art !== null && DOKUMENTGRUPPE[art] === "mietvertrag";
}

/* Stand eines Dokuments im Archiv: bestaetigt, nicht lesbar, zu pruefen,
   gelesen, abgelegt. Ein frueherer Vertrag steht als solcher da (ADR 0213). */
export function dokumentstand(b: Beleg): { art: Statusart; text: string } {
  if (b.kostenbeleg) return rechnungsstand(b);
  if (b.frueherer_vertrag) return { art: "neutral", text: "früherer Vertrag" };
  if (b.vom_nutzer_geprueft) return { art: "erfolg", text: "geprüft" };
  /* „nicht lesbar“ sagt etwas ueber das Lesen, nicht ueber die Art: hier
     bleibt die gelesene. Waehlen laesst sich „unlesbar“ nicht
     (BESTAETIGBARE_ARTEN, lib/vertrag.ts). */
  if (b.lesefehler || b.dokumentart === "unlesbar") return { art: "fehler", text: "nicht lesbar" };
  if (zuPruefen(b)) return { art: "pruefen", text: "zu prüfen" };
  if (geltendeArt(b)) return { art: "neutral", text: "gelesen" };
  /* Der Server liest es gerade oder fuegt den Stapel noch zusammen
     (ADR 0362, #1035). */
  if (b.status === "abgelegt" && b.liest_gerade === true) return { art: "neutral", text: "wird gelesen" };
  return { art: "neutral", text: "abgelegt" };
}
