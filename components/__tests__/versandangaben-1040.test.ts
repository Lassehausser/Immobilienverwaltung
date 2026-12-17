import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* #1040, ADR 0369, Punkte 3 und 4: was dem Versand fehlt, schon in Schritt 1,
   und das Konto aus der alten Abrechnung nur auf Klick. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Versandangaben in Schritt 1", () => {
  const b = lies("../versandangaben.tsx");
  const seite = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
  it("steht in Schritt 1 mit den Mängeln und dem Vorschlag vom Server", () => {
    expect(seite).toContain("maengel={p.ausgangsmaengel ?? []}");
    expect(seite).toContain("vorschlag={p.zahlungskonto_vorschlag ?? null}");
  });
  it("ohne Mängel und ohne Vorschlag fuer das Objekt nichts; gespeichert wird nur auf Klick", () => {
    expect(b).toContain("if (maengel.length === 0 && !kontoAbweichung && !fuerObjekt) return null;");
    expect(b).toContain('m.art === "kein_zahlungskonto" && vorschlag && !fuerObjekt');
    expect(b).not.toContain("profilZahlungskontoSetzen");
    expect(b.match(/<Bankkontowahl /g)).toHaveLength(2);
  });
});

describe("Name des Abrechnungsjahrs vom Server (ADR 0369, Punkt 5)", () => {
  it("nimmt jahr_bezeichnung, im Nachbau das Beginnjahr", async () => {
    const { abrechnungsjahr } = await import("@/app/anbindung/format");
    expect(abrechnungsjahr({ jahr_bezeichnung: "2024/2025", zeitraum_von: "2024-08-01" })).toBe("2024/2025");
    expect(abrechnungsjahr({ zeitraum_von: "2024-08-01" })).toBe("2024");
  });
});
