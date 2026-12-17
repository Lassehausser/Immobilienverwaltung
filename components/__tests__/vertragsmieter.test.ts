import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mieterliste, personenmaengel, weiterePersonen } from "../vertragsmieter";
import type { Vorschlagsmieter } from "@/app/anbindung";

/* ===========================================================================
   Issue #472, Teil 4b: die weiteren Personen aus `vorschlag.mieter` und
   "Mieter ausgezogen" (ADR 0223, aus #465 und #467).
   =========================================================================== */

const person = (teil: Partial<Vorschlagsmieter> = {}): Vorschlagsmieter => ({
  rolle: "mitmieter",
  vorname: "Jonas",
  nachname: "Schulz",
  sicherheit: 0.9,
  verankert: true,
  fundstelle: null,
  ...teil,
});

describe("Die weiteren Personen aus dem Vorschlag", () => {
  it("alle ausser der ersten, mit ihrer Stelle im Vorschlag als Schluessel", () => {
    const liste = [person({ rolle: "hauptmieter", vorname: "Maria" }), person(), person({ vorname: null, nachname: "Weber" })];
    expect(weiterePersonen(liste)).toEqual([
      { schluessel: "mieter.2", vorname: "Jonas", nachname: "Schulz", rolle: "mitmieter" },
      { schluessel: "mieter.3", vorname: "", nachname: "Weber", rolle: "mitmieter" },
    ]);
  });
  it("keine ohne Liste oder mit nur einem Mieter", () => {
    expect(weiterePersonen(undefined)).toEqual([]);
    expect(weiterePersonen([person({ rolle: "hauptmieter" })])).toEqual([]);
  });
});

describe("Was vor dem Uebernehmen fehlt", () => {
  it("ein fehlender Vor- oder Nachname, mit der Nummer der Person", () => {
    expect(personenmaengel([
      { schluessel: "mieter.2", vorname: "Jonas", nachname: "Schulz", rolle: "mitmieter" },
      { schluessel: "mieter.3", vorname: " ", nachname: "Weber", rolle: "mitmieter" },
    ])).toEqual([
      "Vor- oder Nachname von Person 3 fehlt — bitte unter „Weitere Personen im Vertrag“ eintragen oder die Person entfernen.",
    ]);
  });
});

describe("Die Liste fuer die Uebernahme", () => {
  const haupt = { vorname: "Maria", nachname: "Schulz", iban: "DE89", email: null, telefon: null };
  it("ohne weitere Personen keine Liste: dann gilt `hauptmieter`", () => {
    expect(mieterliste(haupt, [])).toBeUndefined();
  });
  it("sonst der Hauptmieter zuerst, mit Kontodaten, und die weiteren getrimmt", () => {
    expect(mieterliste(haupt, [{ schluessel: "neu.1", vorname: " Jonas ", nachname: "Schulz", rolle: "hauptmieter" }])).toEqual([
      { ...haupt, rolle: "hauptmieter" },
      { vorname: "Jonas", nachname: "Schulz", rolle: "hauptmieter" },
    ]);
  });
});

describe("An der Quelle", () => {
  const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  const fenster = readFileSync(new URL("../mieter-ausgezogen.tsx", import.meta.url), "utf8");
  it("die Uebernahme schickt den Auszug mit der Antwort Ja", () => {
    expect(pruef).toContain("...(auszug ? { auszug, auszug_noch_offen: true } : {})");
  });
  it("das Nein legt ab, mit dem Auszug", () => {
    expect(fenster).toContain("...(nochOffen === false ? { auszug_noch_offen: false } : {})");
    expect(fenster).toContain('f.code === "auszug_frage"');
  });
  it("beim Ablegen mit Auszug gehen Objekt und Einheit nur mit, wenn vorhandene gewaehlt sind", () => {
    expect(pruef).toContain('objekt_id: hausWahl === "vorhanden" && haus ? objektId : null');
  });
});
