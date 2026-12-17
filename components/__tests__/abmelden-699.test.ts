import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

/* #699: Abmelden raeumt sofort im Browser auf und beendet danach die
   Sitzung am Server; die Weiche erkennt Rueckkehrer ohne Adresse. */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

/* Ein Speicher wie im Browser, fuer den Lauf ohne Browser. */
function speicher(anfang: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(anfang));
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
  };
}

describe("Abmelden wirklich ausgefuehrt (Durchsicht vom 2026-10-19)", () => {
  let lokal: Storage;
  let sitzung: Storage;
  const alt = { window: (globalThis as { window?: unknown }).window, fetch: globalThis.fetch };
  beforeEach(() => {
    vi.resetModules();
    lokal = speicher({
      "hausverwaltung.token": "t-1",
      "hausverwaltung.erneuerung": "e-1",
      "hausverwaltung.token_laeuft_ab": "123",
      "hausverwaltung.email": "a@b.de",
      "hausverwaltung.laufschritt.o1:2025": "kosten",
      // Seit #1275: welche Abrechnungen der Rueckblick schon gemeldet hat.
      "hausverwaltung.erstellbar.v1": JSON.stringify(["o1:2025"]),
    });
    sitzung = speicher({ "hausverwaltung.objekt-neu-fuer": "Hauptstr. 1", "fremd": "bleibt" });
    (globalThis as { window?: unknown }).window = { localStorage: lokal, sessionStorage: sitzung };
  });
  afterEach(() => {
    (globalThis as { window?: unknown }).window = alt.window;
    globalThis.fetch = alt.fetch;
  });

  it("scheitert der Server, ist trotzdem alles weg, und der Ruf trug Token und Schein", async () => {
    const ruf = vi.fn(async () => { throw new Error("Netz weg"); });
    globalThis.fetch = ruf as unknown as typeof fetch;
    const { abmelden } = await import("@/app/anbindung");
    await abmelden();
    for (const k of ["hausverwaltung.token", "hausverwaltung.erneuerung", "hausverwaltung.token_laeuft_ab", "hausverwaltung.email", "hausverwaltung.laufschritt.o1:2025", "hausverwaltung.erstellbar.v1"]) {
      expect(lokal.getItem(k)).toBeNull();
    }
    expect(lokal.getItem("hausverwaltung.war_angemeldet")).toBe("ja");
    expect(sitzung.getItem("hausverwaltung.objekt-neu-fuer")).toBeNull();
    expect(sitzung.getItem("fremd")).toBe("bleibt");
    expect(ruf).toHaveBeenCalledTimes(1);
    const [, init] = ruf.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer t-1");
    expect(init.body).toBe(JSON.stringify({ erneuerung: "e-1" }));
  });

  it("aufgeraeumt ist schon, bevor der Server antwortet; ein zweiter Klick ruft ihn nicht noch einmal", async () => {
    let loslassen: () => void = () => {};
    const ruf = vi.fn(() => new Promise<Response>((r) => { loslassen = () => r(new Response("{}", { status: 503 })); }));
    globalThis.fetch = ruf as unknown as typeof fetch;
    const { abmelden } = await import("@/app/anbindung");
    const erster = abmelden();
    const zweiter = abmelden();
    await Promise.resolve();
    expect(lokal.getItem("hausverwaltung.token")).toBeNull();
    loslassen();
    await Promise.all([erster, zweiter]);
    expect(ruf).toHaveBeenCalledTimes(1);
  });
});

describe("Abmelden im Quelltext (#699)", () => {
  it("am Server ueber ZUGANG.abmelden, nicht ueber ruf, mit Zeitgrenze", () => {
    const h = lies("../../app/anbindung/http.ts");
    expect(h).toContain("await fetch(`${basis()}${pfad(ZUGANG.abmelden)}`, {");
    expect(h).toContain("const frist = setTimeout(() => abbruch.abort(), 5000);");
  });
  it("die Weiche schickt Rueckkehrer auch ohne Adresse auf „Anmelden“", () => {
    expect(lies("../../app/page.tsx")).toContain('angemeldeteEmail() || warAngemeldet() || nurImNachbau("kontoAnlegen") ? "/anmeldung" : "/einrichtung/konto"');
  });
});
