import { afterEach, describe, expect, it, vi } from "vitest";
import { mockClient } from "@/app/anbindung/mock";
import { unsichereAngaben } from "../leseguete";
import { LESEDATEN_FEHLEN, unsicherSatz } from "../mietverhaeltnisse-erfassung";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   #1456: nach dem Uebernehmen gelten Vorname, Nachname und Beginn im
   Schritt Mieter als bestaetigt, auch im Nachbau. Der Server schreibt dafuer
   je Feld eine Zeile (lib/server/feldabgleich.ts); der Nachbau gab bis zum
   2026-11-02 nur drei feste Beispielzeilen zurueck, ohne diese drei Felder.
   =========================================================================== */

afterEach(() => vi.unstubAllGlobals());

const mietverhaeltnis = {
  id: "mv1", einheit_id: "eg", beleg_id: "v1", beginn: "2024-03-01", ende: null,
  hauptmieter: { vorname: "Erika", nachname: "Muster" },
};

function bestand(geprueft: boolean) {
  const objekt = mockObjekt();
  objekt.einheiten[0].mietverhaeltnisse = [mietverhaeltnis as never];
  return {
    sitzung: SITZUNG,
    objekte: [objekt],
    belege: [mockBeleg({ id: "v1", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", kostenbeleg: false, vom_nutzer_geprueft: geprueft })],
  };
}

describe("Feldabgleich im Nachbau nach dem Uebernehmen (#1456)", () => {
  it("traegt Vorname, Nachname und Beginn als bestaetigt, mit den Werten des Mietverhaeltnisses", async () => {
    vi.stubGlobal("window", mockFenster(bestand(true)).fenster);
    const a = await mockClient().feldabgleich("v1");
    const zeile = (f: string) => a.zeilen.find((z) => z.feld === f);
    expect(zeile("mieter_vorname")).toMatchObject({ ausgang: "bestaetigt", eingegeben: "Erika" });
    expect(zeile("mieter_nachname")).toMatchObject({ ausgang: "bestaetigt", eingegeben: "Muster" });
    expect(zeile("beginn")).toMatchObject({ ausgang: "bestaetigt", eingegeben: "2024-03-01" });
    expect(unsichereAngaben({ beleg_id: "v1" }, a)).toEqual([]);
  });

  it("vor dem Uebernehmen weiter ohne Zeilen", async () => {
    vi.stubGlobal("window", mockFenster(bestand(false)).fenster);
    const a = await mockClient().feldabgleich("v1");
    expect(a.zeilen).toEqual([]);
    expect(unsichereAngaben({ beleg_id: "v1" }, a)).toEqual(["Vorname", "Nachname", "Beginn"]);
  });
});

describe("Die Saetze ohne „Bitte“ (ADR 0334)", () => {
  it("eine oder mehrere Angaben", () => {
    expect(unsicherSatz(["Beginn"])).toBe("Noch nicht bestätigt: Beginn. Vergleichen Sie die Angabe mit dem Vertrag.");
    expect(unsicherSatz(["Vorname", "Nachname"])).toBe("Noch nicht bestätigt: Vorname, Nachname. Vergleichen Sie die Angaben mit dem Vertrag.");
    expect(LESEDATEN_FEHLEN).not.toContain("Bitte");
  });
});
