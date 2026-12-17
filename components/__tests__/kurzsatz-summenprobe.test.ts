import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kurzsatz } from "@/app/texte/vertragsbefunde";

/* Nico am 2026-11-02: „Warum ist da so viel Text“ unter der Kaltmiete. Die
   Summenprobe steht kurz da, die Aufzaehlung hinter „Mehr“. */

const lang =
  "Kaltmiete (730,00 Euro), Vorauszahlung Betriebskosten (120,00 Euro) und Garage (50,00 Euro) "
  + "ergeben zusammen 2630,00 Euro; als Gesamtmiete steht 830,00 Euro da.";

describe("Summenprobe kurz", () => {
  it("nennt nur die beiden Beträge aus dem Satz des Kerns", () => {
    expect(kurzsatz({ feld: "gesamtmiete", gewicht: "schwer", art: "vertrag_gesamtmiete", text: lang } as never))
      .toBe("Die Beträge ergeben zusammen 2630,00 Euro, als Gesamtmiete steht 830,00 Euro da.");
  });

  it("lässt andere Befunde und einen unbekannten Satz unverändert", () => {
    expect(kurzsatz({ feld: "x", gewicht: "leicht", art: "vertrag_einmalzahlung_frage", text: lang } as never)).toBeNull();
    expect(kurzsatz({
      feld: "gesamtmiete", gewicht: "schwer", art: "vertrag_gesamtmiete",
      text: "Gelesen wurde nur die Kaltmiete (730,00 Euro); als Gesamtmiete steht 830,00 Euro da.",
    } as never)).toBeNull();
  });

  it("zeigt den ganzen Satz hinter „Mehr“", () => {
    const k = readFileSync(new URL("../klarzeile.tsx", import.meta.url), "utf8");
    /* Seit dem Testlauf am selben Tag (Notiz 12) kuerzt der Baustein jeden
       Grund selbst auf den ersten Satz, wenn keine Kurzfassung kommt. */
    expect(k).toContain("{mitVerweisen(lang && offen ? lang : kurz)}");
    expect(k).toContain('{offen ? "Weniger" : "Mehr"}');
  });
});

/* Testlauf 2026-11-02, Notizen 8 und 12: auch die gelben Saetze kurz. */
describe("Weitere Befunde kurz", () => {
  it("ein errechneter Betrag", () => {
    expect(kurzsatz({
      feld: "vorauszahlung_betriebskosten", gewicht: "leicht", art: "vertrag_betrag_gerechnet",
      text: "Gelesen wurde Vorauszahlung Betriebskosten mit 100,00 Euro, aber dieser Betrag steht nicht im gelesenen Text und ist genau Gesamtmiete (950,00 Euro) minus Kaltmiete (730,00 Euro) und Vorauszahlung Heizkosten (120,00 Euro). Er ist deshalb nicht vorbelegt.",
    } as never)).toBe("100,00 Euro steht nicht im Vertrag, nur errechnet.");
  });

  it("ein Betrag, der nicht im Text steht", () => {
    expect(kurzsatz({
      feld: "kaution", gewicht: "leicht", art: "vertrag_betrag_unverankert",
      text: "Gelesen wurde Kaution mit 1.560,00 Euro, aber dieser Betrag wurde im gelesenen Text nicht gefunden. Er ist deshalb nicht vorbelegt. Tragen Sie ihn selbst ein, wenn es die Zeile gibt.",
    } as never)).toBe("1.560,00 Euro steht nicht im Vertrag.");
  });

  it("ein Vertrag in Mark", () => {
    expect(kurzsatz({ feld: "kaltmiete", gewicht: "leicht", art: "vertrag_waehrung_dm", text: "Die Beträge dieses Vertrags stehen in DM …" } as never))
      .toBe("Beträge in DM werden nicht übernommen.");
  });

  it("ohne eigene Kurzfassung der erste Satz, im Baustein", () => {
    const k = readFileSync(new URL("../klarzeile.tsx", import.meta.url), "utf8");
    expect(k).toContain("const [erster, rest] = ersterSatz(text);");
  });
});
