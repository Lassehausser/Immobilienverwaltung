import { ApiFehler } from "@/app/anbindung/typen";
import { kennungVon } from "@/app/anbindung/meldung";

/* ===========================================================================
   Absagen beim Speichern einer Rechnung, nach denen die Maske neu laedt
   (ADR 0359, #1039). Was im Formular steht, passt dann nicht mehr zum Stand
   am Server.

   Alle kommen mit dem Code `bereits_bestaetigt`:
   - Kennung `stand_geaendert`: die Rechnung hat sich inzwischen geaendert.
   - Kennung `schon_uebernommen`: sie ist von anderswo zuerst uebernommen.
   - Kennung `schon_geprueft` oder `erst_bestaetigung_zuruecknehmen`, oder
     ohne Kennung: sie war hier nicht als uebernommen geladen, ist es am
     Server aber inzwischen. Ohne `neu_uebernehmen` weist der Server ein
     zweites Bestaetigen ab (lib/server/bestaetigen.ts, Pruefung von
     `vom_nutzer_geprueft`), ebenso das Zuordnen zu einem anderen Objekt
     (lib/server/belege.ts). Bis #1561 kamen beide ohne Kennung; seitdem
     tragen sie eine. Die Maske sagt in diesem Fall selbst, was gilt.
   =========================================================================== */

/**
 * Schickt die Maske `neu_uebernehmen` (ADR 0359)? An einer Rechnung, die sie
 * als uebernommen geladen hat, und seit Runde 3 der Pruefung (Befund 3) auch
 * an einer ungeprueften, die schon Kostenzeilen traegt: Reste eines
 * abgebrochenen Neuuebernehmens oder eine Uebernahme ohne Karte. Am Server
 * (`uebernimmNeu` in lib/server/bestaetigen.ts) ersetzt dieser Weg die Reste
 * (`ersetzeReste`); das gewoehnliche Bestaetigen legte die neuen Zeilen
 * daneben. Ohne Kostenzeilen bleibt es beim gewoehnlichen Bestaetigen. Der
 * Ein-Klick-Knopf schickt den Modus nie.
 */
export function neuUebernehmenFuer(beleg: { vom_nutzer_geprueft: boolean; positionen: readonly unknown[] } | null): boolean {
  if (!beleg) return false;
  return beleg.vom_nutzer_geprueft || beleg.positionen.length > 0;
}

export const NEU_LADEN_BEI =["stand_geaendert", "schon_uebernommen"] as const;

/**
 * Kennungen, die wie die fruehere Absage ohne Kennung gelten: neu geladen nur
 * an einer ungeprueft geladenen Rechnung, und mit dem eigenen Satz der Maske.
 * Seit #1561 schickt der Server sie, wo er vorher keine Kennung schickte.
 */
const WIE_OHNE_KENNUNG: readonly string[] = ["schon_geprueft", "erst_bestaetigung_zuruecknehmen"];

/**
 * Laedt die Maske nach dieser Absage neu? `geladenUngeprueft`: die Rechnung
 * war beim Laden ungeprueft. Nur dann heisst `bereits_bestaetigt` ohne
 * Kennung, dass sie inzwischen anderswo uebernommen ist (Pruefung, Runde 5).
 * An einer als geprueft geladenen Rechnung kommt dieselbe Absage aus einem
 * anderen Grund, etwa beim Zuordnen zu einem anderen Objekt, und ein
 * Neuladen naehme die Eingaben weg.
 */
export function laedtNeuNach(f: unknown, geladenUngeprueft: boolean): boolean {
  if (!(f instanceof ApiFehler)) return false;
  const kennung = kennungVon(f);
  if (kennung !== null && !WIE_OHNE_KENNUNG.includes(kennung)) return (NEU_LADEN_BEI as readonly string[]).includes(kennung);
  return f.code === "bereits_bestaetigt" && geladenUngeprueft;
}

const DANACH = "Ihre Änderung ist nicht gespeichert; hier steht jetzt der aktuelle Stand.";

/** Der Satz, der nach dem Neuladen am Knopf steht (Platzhalter, ADR 0334). */
export function neuLadenSatz(f: ApiFehler): string {
  const kennung = kennungVon(f);
  return kennung === null || WIE_OHNE_KENNUNG.includes(kennung)
    ? `Die Rechnung ist inzwischen als geprüft gespeichert. ${DANACH}`
    : `${f.message} ${DANACH}`;
}
