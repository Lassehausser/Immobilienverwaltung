import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { vorschlagAusVermieter } from "../abgleich-vermieter";
import { LEERES_PROFIL, profilMaengel, type Profilwerte } from "../profilformular";

/* ===========================================================================
   Das Fenster zum abweichenden Vermieter (2026-10-02).

   Geprueft wird zweierlei: wie der gelesene Name als Profil vorgeschlagen
   wird, und dass der Pruefbildschirm das Fenster statt des langen Satzes
   zeigt. Gespeichert wird nur auf Antwort des Vermieters - das steht im
   Baustein und hier als Quelltext.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const NICO: Profilwerte = {
  ...LEERES_PROFIL,
  vorname: "Nico",
  nachname: "Weber",
  rechtsform: "privatperson",
  strasse: "Hauptstraße",
  hausnummer: "1",
  plz: "70173",
  ort: "Stuttgart",
};

describe("Der gelesene Vermieter als Vorschlag fuers Profil", () => {
  it("macht aus einer GbR eine Gesellschaft mit Form GbR und behaelt die eigene Person", () => {
    const w = vorschlagAusVermieter("Erika Mustermann GBR", NICO);
    expect(w.rechtsform).toBe("gesellschaft");
    expect(w.gesellschaftsname).toBe("Erika Mustermann GBR");
    expect(w.gesellschaftsform).toBe("gbr");
    expect(w.vorname).toBe("Nico");
    expect(w.nachname).toBe("Weber");
    expect(w.strasse).toBe("Hauptstraße");
    expect(profilMaengel(w)).toEqual({});
  });

  it("erkennt GmbH & Co. KG vor GmbH", () => {
    expect(vorschlagAusVermieter("Muster Immobilien GmbH & Co. KG", NICO).gesellschaftsform).toBe("gmbh_co_kg");
    expect(vorschlagAusVermieter("Muster Immobilien GmbH", NICO).gesellschaftsform).toBe("gmbh");
  });

  it("macht aus einem Personennamen eine Privatperson mit Vor- und Nachname", () => {
    const w = vorschlagAusVermieter("Maria  Schulz", { ...NICO, rechtsform: "gesellschaft", gesellschaftsname: "Alt GbR", gesellschaftsform: "gbr" });
    expect(w.rechtsform).toBe("privatperson");
    expect(w.vorname).toBe("Maria");
    expect(w.nachname).toBe("Schulz");
    expect(w.gesellschaftsname).toBe("");
  });

  it("laesst bei einem einzelnen Wort den Vornamen leer, und das Fenster verlangt ihn", () => {
    const w = vorschlagAusVermieter("Mustermann", NICO);
    expect(w.nachname).toBe("Mustermann");
    expect(profilMaengel(w).vorname).toBe("Der Vorname fehlt.");
  });
});

describe("Der Pruefbildschirm fragt im Fenster", () => {
  const q = lies("../pruefbildschirm.tsx");

  it("oeffnet das Fenster beim Hinweis vertrag_anderer_vermieter", () => {
    expect(q).toContain('b.art === "vertrag_anderer_vermieter"');
    expect(q).toContain("<AbgleichVermieter");
  });

  it("zeigt in der Zeile statt des Satzes einen Weg zurueck ins Fenster", () => {
    expect(q).toContain("Weicht von Ihrem Profil ab.");
    expect(q).toContain("onClick={() => setAbgleichOffen(true)}");
  });

  /* Seit ADR 0389 (#910) fuenf Rollen am Server, siehe vermieter-fenster.test.ts. */
});

describe("Nach der Bestaetigung steht der Vermieter als bestaetigt da", () => {
  const q = lies("../pruefbildschirm.tsx");
  const f = lies("../abgleich-vermieter.tsx");

  it("Später schickt nichts", () => {
    expect(f).toContain('<Knopf art="still" onClick={onSchliessen} disabled={laeuft}>Später</Knopf>');
  });

  it("gilt als bestaetigt, wenn der Server nicht mehr fragt", () => {
    expect(q).toContain('const vermieterBestaetigt = gelesenerVermieter !== "" && (vermieterAbgleich?.ergebnis === "passt"');
    expect(q).not.toContain("hausverwaltung.vermieter.bestaetigt.");
    expect(q).toContain('if (vermieterBestaetigt && g.z.felder.includes("vermieter")) return true;');
  });

  it("zeigt dann den gruenen Haken der klaren Zeile und keine Lesesicherheit", () => {
    expect(q).toContain('bestaetigt={vermieterBestaetigt && g.z.felder.includes("vermieter")}');
    expect(lies("../klarzeile.tsx")).toContain('<span className="sr-only">{bestaetigt ? "bestätigt" : "sicher gelesen"}</span>');
  });
});
