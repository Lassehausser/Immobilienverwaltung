import { lohnkostenDerPositionen, lohnkostenDerRechnung } from "@/lib/rechnen";
import { betrag, betragEur, centAus } from "@/app/anbindung/format";
import { LOHNKOSTEN_UEBLICH } from "@/lib/katalog";
import { satzZu } from "@/lib/meldungen";
import type { LohnkostenDesMessdienstes, LohnkostenDesMessdienstesEntwurf } from "@/lib/vertrag";

/* ===========================================================================
   Die Lohnkosten der ganzen Rechnung (#1193, Lasse am 2026-10-16, Frage 4):
   ein Feld „Lohnkosten der Rechnung“ im Kopf. Tragen alle Positionen
   dieselbe Kostenart, verteilt der Kern die Summe im Verhaeltnis der
   Betraege, und an den Positionen steht nur noch, was auf sie faellt. Bei
   verschiedenen Kostenarten verteilt er nicht; dann wird je Position
   eingetragen, und im Kopf steht die Summe zum Lesen.

   Gerechnet wird nur im Kern (`lohnkostenDerPositionen`,
   `lohnkostenDerRechnung` ueber `@/lib/rechnen`), dieselbe Regel wie am
   Server. Hier wird nur entschieden, welche Form gilt.
   =========================================================================== */

/** Eine Position, wie die Maske sie fuer die Lohnkosten braucht. */
export type Lohnzeile = {
  schluessel: string;
  kostenart_code: string;
  /* Der Betrag der Position in Cent, wie er geschickt wuerde; null: keiner. */
  betrag_cent: number | null;
  /* Das Lohnfeld der Position als Text, "" ohne. */
  lohnkosten: string;
};

export type Lohnlage =
  /* Keine Position, an der Lohnkosten ueblich sind, und nirgends ein Wert. */
  | { art: "keine" }
  /* Eine Kostenart: das Feld im Kopf gilt. `text` steht im Feld, `jePosition`
     ist, was der Kern daraus je Position macht (null: nichts zu verteilen),
     `gesendet` der Wert fuer den Server (undefined: nicht schicken). */
  | { art: "rechnung"; text: string; fehler: string | null; jePosition: Record<string, number | null> | null; gesendet: number | undefined }
  /* Verschiedene Kostenarten: je Position, im Kopf die Summe zum Lesen. */
  | { art: "je_position"; summeCent: number | null };

function lohnCent(z: Lohnzeile): number | null {
  const t = z.lohnkosten.trim();
  return t === "" ? null : centAus(t);
}

/**
 * Welche Form die Lohnkosten haben. `eingabe` ist der Text im Kopffeld, null,
 * solange der Vermieter ihn nicht angefasst hat: dann steht dort die Summe
 * der Positionen, und es geht nichts eigenes an den Server.
 */
export function lohnlage(zeilen: readonly Lohnzeile[], eingabe: string | null): Lohnlage {
  const zeigen = (eingabe ?? "").trim() !== ""
    || zeilen.some((z) => z.lohnkosten.trim() !== "" || LOHNKOSTEN_UEBLICH.has(z.kostenart_code));
  if (!zeigen) return { art: "keine" };

  const mitLohn = zeilen.map((z) => ({ kostenart_code: z.kostenart_code || null, betrag_cent: z.betrag_cent, lohnkosten_cent: lohnCent(z) }));
  const arten = new Set(zeilen.map((z) => z.kostenart_code || null));
  const eineArt = zeilen.length === 1 || (arten.size === 1 && !arten.has(null));
  if (!eineArt) return { art: "je_position", summeCent: lohnkostenDerPositionen(mitLohn) };

  const vorbelegt = lohnkostenDerPositionen(mitLohn);
  const text = eingabe ?? (vorbelegt == null ? "" : betrag(vorbelegt));
  const t = text.trim();
  /* Ein geleertes Feld heisst „keine Lohnkosten“ und geht als 0, nicht als
     „nicht geschickt“ (Lasse in #1193: sonst bleiben die alten je Zeile). */
  const kopfCent = eingabe === null ? vorbelegt : t === "" ? 0 : centAus(t);
  if (t !== "" && kopfCent == null) return { art: "rechnung", text, fehler: "Kein Betrag in Euro.", jePosition: null, gesendet: undefined };
  const gesendet = eingabe === null ? undefined : kopfCent ?? undefined;
  if (kopfCent == null) return { art: "rechnung", text, fehler: null, jePosition: null, gesendet };

  const v = lohnkostenDerRechnung(kopfCent, mitLohn);
  if (v.ok) {
    return { art: "rechnung", text, fehler: null, jePosition: Object.fromEntries(zeilen.map((z, i) => [z.schluessel, v.jePosition[i] ?? null])), gesendet };
  }
  const fehler = v.grund === "ueber_summe" ? satzZu("lohnkosten_ueber_rechnung", { lohnkosten: betragEur(kopfCent) }) : null;
  return { art: "rechnung", text, fehler, jePosition: null, gesendet };
}

/* ===========================================================================
   Die Lohnkosten des Messdienstes (#1172): je Wohnung und Kostenposition,
   wie die Heizkostenabrechnung sie nach § 35a ausweist. Klar ist eine Zeile
   nur, wenn sie klar gelesen ist und Wohnung und Art feststehen (Regel 9);
   sonst steht dort eine Wahl mit „prüfen“.
   =========================================================================== */

/** Die uebernommene Form als Zeile des Formulars (dieselbe Form wie der Entwurf). */
export function messdienstlohnAusBeleg(liste: readonly LohnkostenDesMessdienstes[]): LohnkostenDesMessdienstesEntwurf[] {
  return liste.map((l) => ({ ...l, gesamt_cent: l.gesamt_cent ?? null, lohnkosten_cent: l.lohnkosten_cent ?? null }));
}

export function messdienstlohnKlar(l: LohnkostenDesMessdienstesEntwurf): boolean {
  return l.lesezustand === "klar" && l.einheit_id !== null && l.art !== null;
}

export const LOHNART_TEXT: Record<"haushaltsnah" | "handwerk", string> = {
  haushaltsnah: "haushaltsnah",
  handwerk: "Handwerk",
};
