import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { amServer, nurImNachbau } from "@/app/anbindung";

/* ===========================================================================
   #705, ADR 0453 Punkt 3: im Betrieb zeigt die Oberflaeche nichts, was an
   einem Aufruf ohne Route haengt.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

afterEach(() => vi.unstubAllEnvs());

describe("Die Weiche", () => {
  it("sagt in der Stellung http nur fuer Angebundenes ja", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODUS", "http");
    expect(amServer("belegeAuflisten")).toBe(true);
    expect(amServer("bankverbindungenAuflisten")).toBe(false);
    expect(amServer("uploadStandLaden")).toBe(false);
  });

  it("nennt, was es nur im Nachbau gibt - im reinen Nachbau nichts", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODUS", "http");
    expect(nurImNachbau("kontoAnlegen")).toBe(true);
    expect(nurImNachbau("anmelden")).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_API_MODUS", "gemischt");
    expect(nurImNachbau("kontoAnlegen")).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_API_MODUS", "mock");
    expect(nurImNachbau("kontoAnlegen")).toBe(false);
  });
});

describe("Hochladen in der Einrichtung", () => {
  it("fragt den Stand nur, wenn es ihn am Server gibt", () => {
    expect(lies("../upload.tsx")).toContain('amServer("uploadStandLaden") ? api().uploadStandLaden() : Promise.resolve(OHNE_STAND),');
  });
  it("vermerkt die Wahl nur, wenn es den Vermerk am Server gibt", () => {
    const seite = lies("../../app/einrichtung/upload/mietvertraege/page.tsx");
    expect(seite).toContain('if (amServer("uploadOptInSetzen")) await api().uploadOptInSetzen(false);');
    expect(seite).toContain('if (amServer("uploadOptInSetzen")) await api().uploadOptInSetzen(true);');
  });
});

describe("Einstellungen", () => {
  const uebersicht = lies("../../app/(anwendung)/einstellungen/page.tsx");
  it("zeigt Bankverbindungen und Zuordnung nur mit Route", () => {
    expect(uebersicht).toContain('...(amServer("bankverbindungenAuflisten")');
    expect(uebersicht).toContain('...(amServer("einstellungenLaden")');
  });
  it.each(["bankverbindungen", "zuordnung"])("die Seite %s leitet ohne Route in die Einstellungen", (s) => {
    const seite = lies(`../../app/(anwendung)/einstellungen/${s}/page.tsx`);
    expect(seite).toContain('if (!gebaut) router.replace("/einstellungen");');
    expect(seite).toContain("if (!gebaut) return null;");
  });
});

describe("Konto erstellen", () => {
  it("steht nicht auf der Anmeldeseite, wenn es kein Konto anlegen kann", () => {
    expect(lies("../../app/anmeldung/page.tsx")).toContain('{nurImNachbau("kontoAnlegen") ? null : (');
  });
  it("die Weiche schickt dann auf „Anmelden“", () => {
    expect(lies("../../app/page.tsx")).toContain('angemeldeteEmail() || warAngemeldet() || nurImNachbau("kontoAnlegen") ? "/anmeldung" : "/einrichtung/konto"');
  });
  it("die Seite selbst zeigt dann kein Formular und leitet weiter", () => {
    const seite = lies("../../app/einrichtung/konto/page.tsx");
    expect(seite).toContain('if (aktiv && nurImNachbau("kontoAnlegen")) router.replace("/anmeldung");');
    expect(seite).toContain('if (nurImNachbau("kontoAnlegen")) return null;');
  });
});
