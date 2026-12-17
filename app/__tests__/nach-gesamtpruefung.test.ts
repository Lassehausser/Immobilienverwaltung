import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Oberflaechen-Teile aus der Gesamtpruefung vom 2026-10-05.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

/* Die Unterschritte im Upload ("Verträge prüfen, 2 von 6") standen vom
   2026-10-05 an kurz unter "Objekt" und sind auf Wunsch des Projektinhabers
   am selben Tag wieder entfallen: unter dem Schritt soll nichts stehen. */
describe("Keine Unterschritte unter der Leiste", () => {
  it("die Fortschrittsleiste kennt keinen Zusatz", () => {
    expect(lies("../../components/fortschritt.tsx")).not.toContain("uploadZusatz");
    expect(lies("../../components/seitenrahmen.tsx")).not.toContain("zusatz=");
  });
});

describe("Abmelden", () => {
  it("vergisst Token, Schein und Ablauf, im Nachbau die Sitzung, und raeumt die Entwuerfe", () => {
    const index = lies("../anbindung/index.ts");
    const anfang = index.indexOf("export function abmelden()"); // seit #699 ohne async, mit Sperre
    const rumpf = index.slice(anfang, index.indexOf("\n}\n", anfang));
    expect(rumpf).toContain("sitzungVergessen();");
    expect(rumpf).toContain("mockSitzungVergessen();");
    expect(rumpf).toContain("loescheAlleEntwuerfe()");
  });

  it("steht in der Navigation", () => {
    expect(lies("../../components/hauptnavigation.tsx")).toContain("await abmelden();");
  });
});

describe("Keine Versprechen fuer Ungebautes", () => {
  it("die Hilfe behauptet nicht, Kontobewegungen zu lesen", () => {
    expect(lies("../(anwendung)/hilfe/page.tsx")).not.toContain("Sie liest Kontobewegungen");
  });

  it("die Bankverbindungen fragen nur, wenn der Server antwortet", () => {
    const seite = lies("../(anwendung)/einstellungen/bankverbindungen/page.tsx");
    expect(seite).toContain('const gebaut = amServer("bankverbindungenAuflisten");');
    expect(seite).toContain("if (!gebaut) return;");
  });

  it("die weitere E-Mail-Adresse verspricht kein Mitlesen", () => {
    expect(lies("../../components/profilformular.tsx")).not.toContain("mitlesen");
  });
});
