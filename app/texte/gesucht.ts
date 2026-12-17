import type { Uploadart } from "@/app/anbindung";

/* ===========================================================================
   Was beim Lesen gesucht wird, je Station - fuer die Zeile „Gesucht wird: …"
   (ADR 0212).

   **Keine erfundenen Schritte.** ADR 0163 hat Schrittnamen wie
   „Texterkennung laeuft" verworfen, weil die Oberflaeche diese Schritte nicht
   mitbekommt. Diese Liste behauptet etwas anderes: nicht, was gerade
   passiert, sondern wonach gefragt wird. Jeder Eintrag entspricht einem
   Feld im Fragebogen des Lesens (lib/beleg/*-schema.json); der Test
   `gesucht.test.ts` haelt das fest. Ein Eintrag, dessen Feld es nicht gibt,
   waere genau die Luege, die ADR 0163 vermeiden wollte.

   Reihenfolge wie auf einem echten Dokument von oben nach unten, gekuerzt auf
   das, was ein Vermieter wiedererkennt.
   =========================================================================== */

export type GesuchteAngabe = {
  /** Wie die Angabe auf dem Bildschirm heisst. */
  text: string;
  /** Das Feld im Fragebogen, aus dem sie stammt. */
  feld: string;
};

/** Der Fragebogen, aus dem eine Station liest. */
export const FRAGEBOGEN_JE_STATION: Record<Uploadart, string> = {
  mietvertrag: "mietvertrag",
  betriebskostenabrechnung: "eigene-abrechnung",
  rechnung: "rechnung",
  /* Unterlagen zum Objekt laufen durch die Einordnung und landen meist im
     Mietvertragsbogen, der Anschrift, Lage und Flaeche abfragt. */
  stammdaten: "mietvertrag",
};

export const GESUCHT: Record<Uploadart, GesuchteAngabe[]> = {
  mietvertrag: [
    { text: "Vermieter", feld: "vermieter" },
    { text: "Mieter", feld: "mieter" },
    { text: "Anschrift", feld: "objekt_strasse" },
    { text: "Einheit", feld: "einheit_lage" },
    { text: "Wohnfläche", feld: "wohnflaeche_m2" },
    { text: "Mietbeginn", feld: "mietbeginn" },
    { text: "Kaltmiete", feld: "kaltmiete" },
    { text: "Vorauszahlung Betriebskosten", feld: "vorauszahlung_betriebskosten" },
    { text: "Vorauszahlung Heizkosten", feld: "vorauszahlung_heizkosten" },
  ],
  betriebskostenabrechnung: [
    { text: "Absender", feld: "absender" },
    { text: "Anschrift", feld: "objekt_strasse" },
    { text: "Abrechnungszeitraum", feld: "abrechnungszeitraum_von" },
    { text: "Gesamtfläche", feld: "gesamtflaeche" },
    { text: "Kostenarten", feld: "kostenarten" },
    { text: "Vorauszahlung", feld: "vorauszahlung" },
    { text: "Nachzahlung oder Guthaben", feld: "saldo" },
  ],
  rechnung: [
    { text: "Absender", feld: "lieferant" },
    { text: "Rechnungsnummer", feld: "rechnungsnummer" },
    { text: "Rechnungsdatum", feld: "rechnungsdatum" },
    { text: "Positionen", feld: "positionen" },
    { text: "Gesamtbetrag", feld: "bruttobetrag" },
  ],
  stammdaten: [
    { text: "Anschrift", feld: "objekt_strasse" },
    { text: "Einheit", feld: "einheit_lage" },
    { text: "Zimmer", feld: "zimmer" },
    { text: "Wohnfläche", feld: "wohnflaeche_m2" },
    { text: "Nutzungsart", feld: "nutzungsart" },
  ],
};
