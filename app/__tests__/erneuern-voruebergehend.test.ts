import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Ist der Anmeldedienst beim Erneuern nur gerade nicht zu erreichen (503,
   auch bei 429 am Dienst), darf die naechste Anfrage es wieder versuchen.
   Bis zum 2026-10-21 sperrte jeder Fehlschlag jede weitere Erneuerung bis
   zum Neuladen, und der Vermieter stand ohne Sitzung da (Befund M2 der
   Sicherheitspruefung vom 2026-10-20). Geprueft am Verhalten: gezaehlt wird,
   wie oft die Erneuerung wirklich gerufen wird. */

function speicher(): Storage {
  const werte = new Map<string, string>();
  return {
    get length() { return werte.size; },
    key: (i: number) => [...werte.keys()][i] ?? null,
    getItem: (k: string) => werte.get(k) ?? null,
    setItem: (k: string, v: string) => { werte.set(k, v); },
    removeItem: (k: string) => { werte.delete(k); },
    clear: () => werte.clear(),
  };
}

function antwort(status: number, inhalt: unknown): Response {
  return new Response(JSON.stringify(inhalt), { status, headers: { "Content-Type": "application/json" } });
}

let erneuerungen = 0;

/* Je Fall frisch geladen: http.ts merkt sich eine gescheiterte Erneuerung im
   Modul, und der eine Fall soll den anderen nicht vorbelasten. */
async function frischerClient() {
  vi.resetModules();
  return (await import("../anbindung/http")).httpClient();
}

beforeEach(() => {
  erneuerungen = 0;
  const lokal = speicher();
  lokal.setItem("hausverwaltung.token", "alt");
  lokal.setItem("hausverwaltung.erneuerung", "schein");
  vi.stubGlobal("window", {
    localStorage: lokal,
    sessionStorage: speicher(),
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Erneuern, wenn der Anmeldedienst nicht erreichbar ist", () => {
  it("versucht es bei der naechsten Anfrage wieder", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (String(url).includes("/api/anmeldung/erneuern")) {
        erneuerungen += 1;
        return antwort(503, { code: "anmeldedienst_nicht_erreichbar", meldung: "Die Anmeldung war gerade nicht zu erreichen." });
      }
      return antwort(401, { code: "nicht_angemeldet", meldung: "Bitte anmelden." });
    }));

    const api = await frischerClient();
    await api.profilLaden().catch(() => {});
    await api.profilLaden().catch(() => {});

    expect(erneuerungen).toBe(2);
  });

  it("gibt nach einem abgelehnten Schein auf", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (String(url).includes("/api/anmeldung/erneuern")) {
        erneuerungen += 1;
        return antwort(401, { code: "erneuerung_abgelehnt", meldung: "Neu anmelden." });
      }
      return antwort(401, { code: "nicht_angemeldet", meldung: "Bitte anmelden." });
    }));

    const api = await frischerClient();
    await api.profilLaden().catch(() => {});
    await api.profilLaden().catch(() => {});

    expect(erneuerungen).toBe(1);
  });
});
