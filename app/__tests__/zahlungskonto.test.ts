import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { httpClient } from "../anbindung/http";

/* ===========================================================================
   Issue #549 (ADR 0243): das Konto fuer Zahlungen der Mieter, im Profil und
   je Objekt. Geprueft am Verhalten: was `fetch` bekommt.
   =========================================================================== */

type Anfrage = { adresse: string; methode: string; rumpf: unknown };
function mitServer(antwort: unknown) {
  const gesehen: Anfrage[] = [];
  vi.stubGlobal("fetch", vi.fn(async (adresse: string, init?: RequestInit) => {
    gesehen.push({ adresse, methode: init?.method ?? "GET", rumpf: init?.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify(antwort), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
  return gesehen;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Das Konto setzen", () => {
  it("im Profil: PUT mit dem Konto, Antwort ist das gespeicherte", async () => {
    const gesehen = mitServer({ ok: true, zahlungskonto: { iban: "DE89370400440532013000", kontoinhaber: null } });
    const k = await httpClient().profilZahlungskontoSetzen({ iban: "DE89 3704 0044 0532 0130 00", kontoinhaber: null });
    expect(gesehen[0].methode).toBe("PUT");
    expect(gesehen[0].adresse).toContain("/api/profil/zahlungskonto");
    expect(gesehen[0].rumpf).toEqual({ iban: "DE89 3704 0044 0532 0130 00", kontoinhaber: null });
    expect(k?.iban).toBe("DE89370400440532013000");
  });
  it("am Objekt: null entfernt das eigene, dann gilt das aus dem Profil", async () => {
    const gesehen = mitServer({ ok: true, zahlungskonto: null });
    const k = await httpClient().objektZahlungskontoSetzen("o1", null);
    expect(gesehen[0].adresse).toContain("/api/objekte/o1/zahlungskonto");
    expect(gesehen[0].rumpf).toBeNull();
    expect(k).toBeNull();
  });
});

describe("An der Quelle", () => {
  const liste = readFileSync(new URL("../(anwendung)/einstellungen/page.tsx", import.meta.url), "utf8");
  it("die Einstellungen fuehren eine eigene Zeile, getrennt von den Bankverbindungen", () => {
    expect(liste).toContain('href: "/einstellungen/zahlungskonto", titel: "Konto für Zahlungen"');
    expect(liste).toContain('href: "/einstellungen/bankverbindungen", titel: "Bankverbindungen"');
  });
});
