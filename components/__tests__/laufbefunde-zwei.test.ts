import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abweichung, beschriftung, lesbar, zeileZeigen } from "../feldabgleich";
import { zeilenlueckeText } from "../../app/texte/zeilenluecke";

/* ===========================================================================
   Befunde aus dem Lauf vom 2026-10-06, zweites Paket: #791 (Gelesen und
   uebernommen ohne interne Namen), #796 (Hindernisse getrennt, Weg zum
   Miteigentumsanteil, Satz nach "nicht rechenbar"), #789 (Zeilenluecke).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("#791", () => {
  it("Kostenzeilen heissen wie fuer Menschen, Codes werden zu Bezeichnungen", () => {
    expect(beschriftung("position.3.kostenart_code")).toBe("Kostenart der Zeile 3");
    expect(beschriftung("position.3.betrag_cent")).toBe("Betrag der Zeile 3");
    expect(lesbar("position.1.kostenart_code", "grundsteuer")).not.toBe("grundsteuer");
    expect(lesbar("position.1.kostenart_code", "Versicherung Haftpflicht")).toBe("Versicherung Haftpflicht");
  });
  it("der Nettobetrag, den die Maske nie hatte, steht nicht als geloescht da", () => {
    expect(zeileZeigen({ feld: "nettobetrag_cent", eingegeben: null })).toBe(false);
    expect(zeileZeigen({ feld: "bruttobetrag_cent", eingegeben: null })).toBe(true);
  });
  it("eine fehlende Kostenzeile heisst nicht uebernommen, nicht geloescht", () => {
    expect(lies("../feldabgleich.tsx")).toContain("nicht übernommen.`");
  });
});

describe("#796", () => {
  const wege = lies("../hinderniswege.tsx");
  it("die Punkte sind nummeriert und getrennt", () => {
    expect(wege).toContain('<ol className="flex flex-col divide-y divide-beige-32">');
  });
  /* Seit #976 traegt man den Anteil im Schritt selbst ein (ADR 0374); der
     Sprung in die Einheit am Objekt bleibt fuer andere Wege. */
  it("der fehlende Miteigentumsanteil wird im Schritt eingetragen", () => {
    expect(wege).toContain('art="miteigentumsanteil" objektId={objektId} einheiten={h.einheiten}');
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain('new URLSearchParams(window.location.search).get("einheit")');
  });
  it("kein Satz ueber halbe Ergebnisse mehr", () => {
    const b = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx");
    expect(b).not.toContain("Ein halbes Ergebnis gibt es nicht, es wäre ihm nicht anzusehen, was fehlt.{");
    /* Seit dem 2026-11-05 statt des Satzes ein Knopf zu den Fragen
       (lauf-offen-statt-haken.test.ts). */
    expect(b).toContain("Angaben eintragen");
  });
});

describe("#789", () => {
  it("die Zeilenluecke kommt an und steht nach dem Speichern da", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("luecke = a.zeilenluecke ?? null;");
    expect(lies("../rechnungsmaske.tsx")).toContain("setLuecke(gespeichert.zeilenluecke ?? null);");
    const { titel, satz } = zeilenlueckeText({ summeCent: 437479, betragCent: 544410, luecke: 106931 });
    expect(titel).toBe("Nicht alle Zeilen erfasst");
    expect(satz).toContain("1.069,31");
  });
});

describe("Gelesen gleich uebernommen", () => {
  const z = (ausgang: "bestaetigt" | "korrigiert", gelesen: string | null, eingegeben: string | null) =>
    ({ feld: "nutzungsart", ausgang, gelesen, eingegeben });
  it("steht bei 'korrigiert' nichts, wenn der gezeigte Wert gleich geblieben ist", () => {
    expect(abweichung(z("korrigiert", "garage", "garage"))).toBeNull();
  });
  it("steht der Satz weiter da, wenn der Wert ein anderer ist", () => {
    expect(abweichung(z("korrigiert", "wohnen", "garage"))).toBe("Gelesen war wohnen, von Ihnen berichtigt.");
  });
  it("vergleicht den gezeigten Text, nicht die Rohform", () => {
    const betrag = { feld: "kaltmiete_cent", ausgang: "korrigiert" as const, gelesen: "90000", eingegeben: "90000" };
    expect(abweichung(betrag)).toBeNull();
  });
});
