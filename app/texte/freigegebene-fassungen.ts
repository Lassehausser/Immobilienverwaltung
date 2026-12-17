import type { GetroffeneFassung } from "@/lib/vertrag";

/* ===========================================================================
   Die Saetze zu einer freigegebenen Abrechnung, die eine Aenderung an einem
   Beleg nicht mehr trifft (ADR 0287, Issue #674).

   **Ein Hinweis, keine Sperre.** Wenn die Angabe ankommt, ist die Aenderung
   geschrieben. Die Fassung beim Mieter bleibt freigegeben und unveraendert;
   ob eine neue entsteht, entscheidet der Vermieter. Der Server schickt nur
   die Fassungen (`GetroffeneFassung`), die Saetze stehen hier, wie bei
   `doppelverdacht`. Wortvorschlaege aus der Sitzung mit Lasse.

   Je Jahr und Art ein Satz; die Mieter eines Jahres stehen zusammen.
   =========================================================================== */

/* `aendern` seit ADR 0359: Speichern an einer uebernommenen Rechnung, die in
   einer freigegebenen Abrechnung steht oder durch die Aenderung in deren Jahr
   faellt. Wortlaut Platzhalter (ADR 0334). */
export type Fassungsanlass = "entfernen" | "schluessel" | "zahlung" | "aendern";

function nennen(namen: string[]): string {
  if (namen.length <= 1) return namen[0] ?? "";
  return `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}

export function fassungensaetze(fassungen: readonly GetroffeneFassung[], anlass: Fassungsanlass): string[] {
  const gruppen = new Map<string, { jahr: number; beleg: GetroffeneFassung["beleg"]; namen: string[] }>();
  for (const f of fassungen) {
    const schluessel = `${f.jahr}|${f.beleg}`;
    const g = gruppen.get(schluessel) ?? { jahr: f.jahr, beleg: f.beleg, namen: [] };
    if (!g.namen.includes(f.bezeichnung)) g.namen.push(f.bezeichnung);
    gruppen.set(schluessel, g);
  }
  return [...gruppen.values()]
    .sort((a, b) => a.jahr - b.jahr)
    .map(({ jahr, beleg, namen }) => {
      const fuer = `die freigegebene Abrechnung ${jahr} für ${nennen(namen)}`;
      if (anlass === "schluessel") {
        return `${gross(fuer)} ist noch mit dem bisherigen Schlüssel gerechnet. Soll die Änderung gelten, erstellen Sie dort eine neue Fassung.`;
      }
      if (anlass === "aendern" && beleg === "fehlt") {
        return `Die Rechnung fällt jetzt in das Jahr ${jahr}, aber ${fuer} enthält sie nicht. Soll sie dort gelten, erstellen Sie eine neue Fassung.`;
      }
      if (anlass === "aendern") {
        return `${gross(fuer)} ist mit dem bisherigen Stand dieser Rechnung gerechnet. Soll die Änderung gelten, erstellen Sie dort eine neue Fassung.`;
      }
      if (anlass === "zahlung" && beleg === "fehlt") {
        return `Die Rechnung fällt jetzt in das Jahr ${jahr}, aber ${fuer} enthält sie nicht. Soll sie dort gelten, erstellen Sie eine neue Fassung.`;
      }
      if (anlass === "zahlung") {
        return `${gross(fuer)} enthält diese Rechnung, die jetzt in ein anderes Jahr fällt. Soll das gelten, erstellen Sie dort eine neue Fassung.`;
      }
      return `Dieses Dokument steht in ${fuer}. Die Abrechnung bleibt, wie sie ist, aber ihre Kostenzeile hat dann kein Dokument mehr im System. `
        + "Soll sie ohne diese Kosten gelten, erstellen Sie dort eine neue Fassung.";
    });
}

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
