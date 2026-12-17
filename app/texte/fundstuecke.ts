/* Was auf einem gelesenen Blatt gefunden wurde, als Zeile fuer den
   Wartebildschirm.

   Warum es diese Datei gibt: waehrend des Lesens stand bisher nur ein Ring und
   "3 von 12". Buell und Norton haben 2011 gemessen, dass dieselbe Wartezeit
   kuerzer wirkt und das Ergebnis hoeher bewertet wird, wenn die Arbeit dahinter
   sichtbar ist. Der Vermieter sieht jetzt, was ihm abgenommen wird.

   **Jede Zeile hier ist gemessen und nicht erfunden.** Sie entsteht aus der
   Antwort auf `belegAuslesen`, also aus dem, was wirklich auf dem Blatt stand.
   Ein Fortschritt, der Felder erfindet, waere genau der Betrug, den die
   Untersuchung nicht meint: dort ist die Arbeit echt und nur ihre Sichtbarkeit
   neu. Wo nichts gelesen wurde, steht hier nichts — eine kurze Liste ist eine
   Auskunft und kein Mangel.

   Die drei Formen von `vorschlag` unterscheiden sich am Feld `form` und nicht
   am Vorhandensein anderer Felder (ADR 0083). Was hier ankommt, ist `unknown`:
   es hat den Server, die Route und die Anbindung passiert, und keine dieser
   Stellen prueft die Form. Deshalb wird sie hier geprueft und nicht geglaubt. */

import { centZuEuro } from "@/lib/geld-text";

export type Fundstueck = {
  /** Wie das Feld heisst, im Wortlaut des Produkts. */
  feld: string;
  /** Was darauf stand, fertig formatiert. */
  wert: string;
};

/* Ein Datum kommt als ISO vom Server und wird deutsch angezeigt:
   "2026-03-04" wird "04.03.2026". Kein `Date`, weil das die Zeitzone
   hereinholt und ein Blatt kein Uhrzeitproblem hat. */
function datum(iso: string | null): string | null {
  if (typeof iso !== "string") return null;
  const teile = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return teile ? `${teile[3]}.${teile[2]}.${teile[1]}` : null;
}

function geld(cent: unknown): string | null {
  return typeof cent === "number" ? `${centZuEuro(cent)} EUR` : null;
}

function text(wert: unknown): string | null {
  return typeof wert === "string" && wert.trim() !== "" ? wert.trim() : null;
}

/* Hundertstel Quadratmeter als "72,50 m²". */
function flaeche(hundertstel: unknown): string | null {
  if (typeof hundertstel !== "number") return null;
  return `${(hundertstel / 100).toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m²`;
}

/* Eine Anzahl mit ihrem Wort, im Singular oder Plural. Null bei 0: "0 Mieter"
   ist keine Fundstelle, sondern das Ausbleiben einer. */
function anzahl(wert: unknown, eins: string, viele: string): string | null {
  if (typeof wert !== "number" || wert <= 0) return null;
  return `${wert} ${wert === 1 ? eins : viele}`;
}

/* Hilft beim Zusammenbauen: nimmt nur auf, was wirklich dasteht. */
function sammle(paare: [string, string | null][]): Fundstueck[] {
  const raus: Fundstueck[] = [];
  for (const [feld, wert] of paare) if (wert !== null) raus.push({ feld, wert });
  return raus;
}

function alsSatz(von: unknown, bis: unknown): string | null {
  const a = datum(typeof von === "string" ? von : null);
  const b = datum(typeof bis === "string" ? bis : null);
  if (a && b) return `${a} bis ${b}`;
  return a ?? b;
}

/**
 * Was auf diesem Blatt gefunden wurde, in der Reihenfolge, in der es angezeigt
 * wird: das Kennzeichnende zuerst, die Zahlen danach.
 *
 * Gibt eine leere Liste zurueck, wenn die Form unbekannt ist oder nichts
 * gelesen wurde. Der Wartebildschirm zeigt dann weiter den Zaehler.
 */
export function fundstuecke(vorschlag: unknown): Fundstueck[] {
  if (typeof vorschlag !== "object" || vorschlag === null) return [];
  const v = vorschlag as Record<string, unknown>;

  switch (v.form) {
    case "rechnung":
      return sammle([
        ["Lieferant", text(v.lieferant)],
        ["Rechnungsdatum", datum(typeof v.rechnungsdatum === "string" ? v.rechnungsdatum : null)],
        ["Betrag", geld(v.bruttobetragCent)],
        ["Empfänger", text(v.empfaenger)],
        ["Positionen", Array.isArray(v.positionen) ? anzahl(v.positionen.length, "Position", "Positionen") : null],
      ]);

    case "mietvertrag":
      return sammle([
        ["Mietbeginn", datum(typeof v.mietbeginn === "string" ? v.mietbeginn : null)],
        ["Mieter", anzahl(v.mieter, "Mieter", "Mieter")],
        ["Wohnfläche", flaeche(v.wohnflaecheHundertstel)],
        ["Kaltmiete", geld(v.kaltmieteCent)],
        ["Kaution", geld(v.kautionCent)],
      ]);

    case "messdienstabrechnung":
      return sammle([
        ["Lieferant", text(v.lieferant)],
        ["Objekt", text(v.liegenschaft)],
        ["Zeitraum", alsSatz(v.von, v.bis)],
        ["Einheiten", anzahl(v.einheiten, "Einheit", "Einheiten")],
        ["Kostenarten", anzahl(v.kostenarten, "Kostenart", "Kostenarten")],
      ]);

    default:
      return [];
  }
}
