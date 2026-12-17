import { afterEach, describe, expect, it, vi } from "vitest";
import { httpClient } from "../anbindung/http";

/* Gleiche Leseanfragen, die gleichzeitig unterwegs sind, gehen nur einmal
   hinaus (Issue #449, app/anbindung/http.ts). Geprueft am Verhalten und nicht
   an der Quelle: gezaehlt wird, wie oft `fetch` wirklich gerufen wird. */

function antwort(inhalt: unknown): Response {
  return new Response(JSON.stringify(inhalt), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Leseanfragen teilen", () => {
  it("stellt dieselbe Leseanfrage nur einmal, solange sie unterwegs ist", async () => {
    const abruf = vi.fn(async () => antwort({ profil: { anzeigename: "A" } }));
    vi.stubGlobal("fetch", abruf);

    const api = httpClient();
    const [a, b] = await Promise.all([api.profilLaden(), api.profilLaden()]);

    expect(abruf).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it("fragt wieder, sobald die erste Antwort da ist", async () => {
    const abruf = vi.fn(async () => antwort({ profil: null }));
    vi.stubGlobal("fetch", abruf);

    const api = httpClient();
    await api.profilLaden();
    await api.profilLaden();

    expect(abruf).toHaveBeenCalledTimes(2);
  });

  it("gibt einen Fehler an alle weiter, die gewartet haben, und fragt danach neu", async () => {
    const abruf = vi.fn(async () => {
      throw new TypeError("Netz weg");
    });
    vi.stubGlobal("fetch", abruf);

    const api = httpClient();
    const ergebnisse = await Promise.allSettled([api.profilLaden(), api.profilLaden()]);

    expect(abruf).toHaveBeenCalledTimes(1);
    expect(ergebnisse.map((e) => e.status)).toEqual(["rejected", "rejected"]);

    await expect(api.profilLaden()).rejects.toBeTruthy();
    expect(abruf).toHaveBeenCalledTimes(2);
  });

  it("teilt verschiedene Pfade nicht", async () => {
    const abruf = vi.fn(async (adresse: string) =>
      antwort(adresse.includes("profil") ? { profil: null } : { belege: [] }),
    );
    vi.stubGlobal("fetch", abruf);

    const api = httpClient();
    await Promise.all([api.profilLaden(), api.belegeAuflisten().catch(() => null)]);

    expect(abruf).toHaveBeenCalledTimes(2);
  });
});
