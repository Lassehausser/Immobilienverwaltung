import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* ===========================================================================
   Gesamtpruefung vom 2026-10-19: `sendeDatei` (das Hochladen mit Balken)
   behandelte ein 401 anders als `rufEinzeln`. Es erneuerte nicht und
   meldete die gefallene Sitzung nicht. Jetzt wird wie dort erneuert, die Datei
   geht einmal neu hinauf, und gemeldet wird nur, wenn ein Token mitging.
   =========================================================================== */

type Antwort = { status: number; koerper: unknown };

/** Ein XMLHttpRequest, das der Reihe nach die vorgegebenen Antworten gibt. */
function falschesXhr(antworten: Antwort[], gesendet: { token: string | null }[]) {
  return class {
    status = 0;
    responseText = "";
    upload = { addEventListener: () => {} };
    private hoerer: Record<string, () => void> = {};
    private kopf: Record<string, string> = {};
    open() {}
    setRequestHeader(name: string, wert: string) {
      this.kopf[name] = wert;
    }
    addEventListener(art: string, h: () => void) {
      this.hoerer[art] = h;
    }
    send() {
      const a = antworten.shift();
      if (!a) throw new Error("keine Antwort mehr vorgesehen");
      gesendet.push({ token: this.kopf.Authorization ?? null });
      this.status = a.status;
      this.responseText = JSON.stringify(a.koerper);
      queueMicrotask(() => this.hoerer.load?.());
    }
  };
}

function speicher(start: Record<string, string>) {
  const m = new Map(Object.entries(start));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

const NICHT_ANGEMELDET: Antwort = { status: 401, koerper: { code: "nicht_angemeldet", meldung: "Bitte melden Sie sich an." } };
const ANGENOMMEN: Antwort = { status: 201, koerper: { beleg_id: "b1", erklaerte_art: null } };

async function frisch(o: { token: string | null; schein?: string; antworten: Antwort[]; erneuerung?: "geht" | "geht nicht" }) {
  vi.resetModules();
  const gesendet: { token: string | null }[] = [];
  const start: Record<string, string> = {};
  if (o.token) start["hausverwaltung.token"] = o.token;
  if (o.schein) start["hausverwaltung.erneuerung"] = o.schein;
  vi.stubGlobal("window", { localStorage: speicher(start) });
  vi.stubGlobal("XMLHttpRequest", falschesXhr(o.antworten, gesendet));
  const fetch = vi.fn(async () =>
    o.erneuerung === "geht"
      ? new Response(JSON.stringify({ token: "neu", erneuerung: "schein2", laeuft_ab: null }), { status: 200 })
      : new Response(JSON.stringify({ code: "nicht_angemeldet" }), { status: 401 }),
  );
  vi.stubGlobal("fetch", fetch);
  const sitzung = await import("@/app/anbindung/sitzung");
  const { httpClient } = await import("@/app/anbindung/http");
  const datei = new File(["x"], "rechnung.pdf", { type: "application/pdf" });
  return { gesendet, fetch, sitzung, hochladen: () => httpClient().belegHochladen(datei) };
}

describe("Hochladen nach einem 401", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("erneuert und schickt die Datei einmal neu, mit dem neuen Token", async () => {
    const t = await frisch({ token: "alt", schein: "schein1", erneuerung: "geht", antworten: [NICHT_ANGEMELDET, ANGENOMMEN] });
    await expect(t.hochladen()).resolves.toEqual({ beleg_id: "b1", erklaerte_art: null });
    expect(t.gesendet).toEqual([{ token: "Bearer alt" }, { token: "Bearer neu" }]);
    expect(t.fetch).toHaveBeenCalledTimes(1);
    expect(t.sitzung.sitzungGefallen()).toBe(false);
  });

  it("geht die Erneuerung nicht, faellt die Sitzung und wird gemeldet", async () => {
    const t = await frisch({ token: "alt", schein: "schein1", erneuerung: "geht nicht", antworten: [NICHT_ANGEMELDET] });
    await expect(t.hochladen()).rejects.toMatchObject({ code: "nicht_angemeldet" });
    expect(t.gesendet).toHaveLength(1);
    expect(t.sitzung.sitzungGefallen()).toBe(true);
  });

  it("auch der zweite Versuch scheitert: einmal neu, nicht im Kreis, und gemeldet", async () => {
    const t = await frisch({ token: "alt", schein: "schein1", erneuerung: "geht", antworten: [NICHT_ANGEMELDET, NICHT_ANGEMELDET] });
    await expect(t.hochladen()).rejects.toMatchObject({ code: "nicht_angemeldet" });
    expect(t.gesendet).toHaveLength(2);
    expect(t.sitzung.sitzungGefallen()).toBe(true);
  });

  it("ohne Token: keine Erneuerung, keine Meldung einer gefallenen Sitzung", async () => {
    const t = await frisch({ token: null, antworten: [NICHT_ANGEMELDET] });
    await expect(t.hochladen()).rejects.toMatchObject({ code: "nicht_angemeldet" });
    expect(t.gesendet).toEqual([{ token: null }]);
    expect(t.fetch).not.toHaveBeenCalled();
    expect(t.sitzung.sitzungGefallen()).toBe(false);
  });
});
