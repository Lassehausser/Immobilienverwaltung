// Die Saetze zur Aenderung der Vorauszahlung aus einer eigenen Abrechnung
// (ADR 0325, Issue #865).
//
// Was ist und warum, sagt der Server in `satz` und `hinweise`. Hier steht nur,
// was die Oberflaeche selbst dazuschreibt: die Betraege als Text, der Name
// eines Mietverhaeltnisses und die Zeile der Aufgabe auf der Zentrale. Keine
// Zahl wird hier gebildet, nur geschrieben.

import { betragEur, datum } from "@/app/anbindung/format";
import type { Objekt, Vorauszahlungsaenderung, Vorauszahlungsbetraege } from "@/app/anbindung";

/** "240,00 EUR Betriebskosten und 80,00 EUR Heizkosten"; was das Blatt nicht nennt, faellt weg. */
export function vorauszahlungText(b: Vorauszahlungsbetraege): string {
  return [
    b.betriebskosten_cent !== null ? `${betragEur(b.betriebskosten_cent)} Betriebskosten` : null,
    b.heizkosten_cent !== null ? `${betragEur(b.heizkosten_cent)} Heizkosten` : null,
  ].filter((x): x is string => x !== null).join(" und ");
}

/** Je Mietverhaeltnis ein Name: Hauptmieter, Einheit, Objekt. */
export function mietverhaeltnisNamen(objekte: Objekt[]): Map<string, string> {
  const namen = new Map<string, string>();
  for (const o of objekte) {
    for (const e of o.einheiten) {
      for (const mv of e.mietverhaeltnisse) {
        const mieter = [mv.hauptmieter.vorname, mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ") || "Mieter";
        namen.set(mv.id, [mieter, e.bezeichnung, o.bezeichnung].filter((x) => x && x.trim()).join(", "));
      }
    }
  }
  return namen;
}

export const AENDERUNG_INFO =
  "Die Abrechnung nennt eine neue monatliche Vorauszahlung. Mit dem Eintragen gilt sie ab dem genannten Tag am Mietverhältnis; die Abrechnung selbst bleibt, wie sie ist.";

/** Die Zeile auf der Zentrale (ADR 0325, Punkt 8): ohne Karte uebernommene Abrechnungen verlieren ihre Aenderung nicht. */
export function aenderungAufgabe(v: Vorauszahlungsaenderung, namen: Map<string, string>): { titel: string; text: string } {
  const ab = v.gilt_ab ? ` ab ${datum(v.gilt_ab)}` : "";
  if (v.stand === "vorschlag" && v.mietverhaeltnis_id) {
    return {
      titel: "Neue Vorauszahlung eintragen",
      text: `${namen.get(v.mietverhaeltnis_id) ?? "Mietverhältnis"}: ${vorauszahlungText(v.neu)} im Monat${ab}, laut Abrechnung.`,
    };
  }
  return {
    titel: "Neue Vorauszahlung: Mietverhältnis wählen",
    text: `${vorauszahlungText(v.neu)} im Monat${ab}, laut Abrechnung. Zu welchem Mietverhältnis sie gehört, ist nicht klar.`,
  };
}
