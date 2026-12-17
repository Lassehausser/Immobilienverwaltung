import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Woher der Beginn des Abrechnungsjahres eines Hauses stammt, und der
   Widerspruch zweier Abrechnungen (ADR 0335, Punkt 1, Issue #919).

   Seit #980 traegt der Server den Beginn aus der juengsten vollen eigenen
   Abrechnung ein, ohne Rueckfrage (`wirtschaftsjahr_herkunft: "abrechnung"`).
   Ueberschneiden sich zwei volle mit verschiedenem Beginn, traegt er nichts
   ein und nennt beide Zeitraeume (`wirtschaftsjahr_widerspruch`).

   PLATZHALTER: Wortlaut offen, Meldungsdurchsicht.
   =========================================================================== */

const tag = (iso: string) => {
  const [j, m, t] = iso.split("-");
  return `${t}.${m}.${j}`;
};

/* Der Zusatz hinter dem Beginn, oder nichts. */
export function abrechnungsjahrHerkunft(o: Pick<Objekt, "wirtschaftsjahr_herkunft">): string {
  return o.wirtschaftsjahr_herkunft === "abrechnung" ? "aus Ihren Abrechnungen" : "";
}

/* Der Satz zum Widerspruch, oder null. */
export function abrechnungsjahrWiderspruch(o: Pick<Objekt, "wirtschaftsjahr_widerspruch">): string | null {
  const w = o.wirtschaftsjahr_widerspruch;
  if (!w) return null;
  return `Zwei Ihrer Abrechnungen beginnen verschieden: ${tag(w[0].von)} bis ${tag(w[0].bis)} und ${tag(w[1].von)} bis ${tag(w[1].bis)}. `
    /* Zwei Saetze, ohne „Bitte“ (ADR 0334, Punkt 4; #1008). */
    + "Tragen Sie den Beginn deshalb selbst ein.";
}
