/* ===========================================================================
   Was eine Absage ueber den Satz hinaus traegt (ADR 0334, Issue #983).

   Seit #978 und #979 schickt der Server zu einer Absage die Kennung der
   Ursache, ihre Werte, das Feld und bei einem Serverfehler, ob ein neuer
   Versuch helfen kann; zu einer Liste von Maengeln dieselbe Liste noch einmal
   mit Kennung und Feld (`maengel_mit_kennung`). Die Anbindung reicht den
   ganzen Rumpf als `ApiFehler.daten` durch (ADR 0218); hier wird er gelesen.

   Wer liest, prueft die Form selbst: ein aelterer Server oder der Nachbau
   schickt die Felder nicht, und dann bleibt es beim Satz.
   =========================================================================== */

import { MELDUNGEN, type Mangel, type Meldungskennung, type Meldungsstufe } from "@/lib/meldungen";
import { ApiFehler } from "./typen";

export type { Mangel } from "@/lib/meldungen";

/** Die Maengel mit Feld, in der Reihenfolge von `maengel`. Leer, wo der Server keine schickt. */
export function maengelMitFeld(f: unknown): Mangel[] {
  if (!(f instanceof ApiFehler)) return [];
  const liste = (f.daten as { maengel_mit_kennung?: unknown } | null | undefined)?.maengel_mit_kennung;
  if (!Array.isArray(liste)) return [];
  return liste.filter(
    (m): m is Mangel =>
      typeof m === "object" && m !== null && typeof (m as Mangel).satz === "string" &&
      ((m as Mangel).feld === null || typeof (m as Mangel).feld === "string"),
  ).map((m) => ({ kennung: (m.kennung ?? null) as Meldungskennung | null, werte: m.werte ?? {}, feld: m.feld, satz: m.satz }));
}

/**
 * Ein Feldpfad des Servers in seine Teile: `position.2.betrag_cent` wird
 * `["position", 2, "betrag_cent"]`. Die Nummern zaehlen ab 1, wie im Satz
 * („Position 2“), nicht ab 0 wie die Listen der Formulare.
 */
export function feldteile(feld: string): (string | number)[] {
  return feld.split(".").map((t) => (/^\d+$/.test(t) ? Number(t) : t));
}

/**
 * Ob ein neuer Versuch helfen kann (#983).
 *
 * `false` nur, wenn der Server ausdruecklich sagt, dass er nicht hilft
 * (`voruebergehend: false`, etwa eine fehlende Spalte). Bei `true`, bei
 * `null` und ohne das Feld `true`, ebenso ohne Antwort
 * (`netz_nicht_erreichbar`) und bei einem 504 des Hosters ohne Rumpf: gerade
 * dort hilft ein neuer Versuch. Regel von Nico am 2026-10-12, von Lasse im
 * Issue angenommen.
 *
 * Den Knopf „Wiederholen“ nimmt der Wert heute nirgends weg: jede Seite mit
 * Ladefehler hat sonst keinen Weg, und dann bleibt er (ADR 0334, Punkt 5;
 * Ausnahme in docs/oberflaeche/ARBEITSWEISE.md). Er entscheidet nur ueber den
 * Satz der Startseite, bei `false` ohne „gerade“.
 */
export function wiederholbar(f: unknown): boolean {
  if (!(f instanceof ApiFehler)) return true;
  return (f.daten as { voruebergehend?: unknown } | null | undefined)?.voruebergehend !== false;
}

/**
 * Die Kennung einer Absage, wie der Server sie im Rumpf schickt (ADR 0334,
 * Punkt 2). `null` ohne Kennung oder bei einem anderen Fehler.
 */
export function kennungVon(f: unknown): string | null {
  if (!(f instanceof ApiFehler)) return null;
  const kennung = (f.daten as { kennung?: unknown } | null | undefined)?.kennung;
  return typeof kennung === "string" ? kennung : null;
}

/**
 * Die Stufe einer Absage nach ihrer Kennung im Katalog (ADR 0334, Punkt 2;
 * Stufen nach ADR 0307). `null`, wo der Server keine Kennung schickt oder
 * eine, die dieser Stand des Katalogs nicht kennt; dann bleibt die Stufe der
 * Stelle.
 */
export function stufeVon(f: unknown): Meldungsstufe | null {
  if (!(f instanceof ApiFehler)) return null;
  const kennung = (f.daten as { kennung?: unknown } | null | undefined)?.kennung;
  if (typeof kennung !== "string" || !Object.prototype.hasOwnProperty.call(MELDUNGEN, kennung)) return null;
  return MELDUNGEN[kennung as Meldungskennung].stufe;
}

/**
 * Die Art des Kastens zu einer Absage (ADR 0307): rot, was anhaelt, neutral,
 * was nur zur Kenntnis ist, gruen, was erledigt ist. Ohne Kennung, bei einem
 * Systemfehler und bei einer Frage bleibt `sonst`.
 */
export function hinweisartVon(
  f: unknown,
  sonst: "neutral" | "pruefen" | "erfolg" | "fehler" = "fehler",
): "neutral" | "pruefen" | "erfolg" | "fehler" {
  switch (stufeVon(f)) {
    case "haelt_an": return "fehler";
    case "zu_pruefen": return "pruefen";
    case "zur_kenntnis": return "neutral";
    case "erledigt": return "erfolg";
    default: return sonst;
  }
}
