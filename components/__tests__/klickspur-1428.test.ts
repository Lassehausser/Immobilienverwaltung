import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { KLICKSPUR_GRENZEN } from "@/lib/vertrag";

/* ===========================================================================
   #1428, ADR 0441: die Klickspur im Browser. Der Kern sammelt, nimmt
   Passwortfeldern jedes Zeichen und schnuert Pakete innerhalb der Grenzen.
   =========================================================================== */

const speicher = new Map<string, string>();
vi.stubGlobal("window", {
  sessionStorage: {
    getItem: (k: string) => speicher.get(k) ?? null,
    setItem: (k: string, v: string) => void speicher.set(k, v),
  },
});

const { klickspurMerken, klickspurPuffer, klickspurSitzung, klickspurZuruecksetzen, paketeZiehen } = await import("@/app/anbindung/klickspur");

beforeEach(() => {
  speicher.clear();
  klickspurZuruecksetzen();
});

describe("Klickspur, Kern (#1428)", () => {
  it("merkt Zeitpunkt und Art", () => {
    klickspurMerken("klick", { beschriftung: "Weiter" });
    const [e] = klickspurPuffer();
    expect(e.art).toBe("klick");
    expect(e.beschriftung).toBe("Weiter");
    expect(typeof e.t).toBe("number");
  });

  it("nimmt einem Passwortfeld jedes Zeichen, den Wert und den Text", () => {
    klickspurMerken("zeichen", { feldtyp: "password", zeichen: "g", wert: "geheim", text: "geheim", feld: "Passwort" });
    const [e] = klickspurPuffer();
    expect(e).not.toHaveProperty("zeichen");
    expect(e).not.toHaveProperty("wert");
    expect(e).not.toHaveProperty("text");
    expect(e.feld).toBe("Passwort");
  });

  it("nimmt einem sichtbar geschalteten Passwortfeld jedes Zeichen, erkannt an der Beschriftung (#1548)", () => {
    klickspurMerken("zeichen", { feldtyp: "text", zeichen: "g", feld: "Neues Passwort" });
    klickspurMerken("feld_verlassen", { feldtyp: "text", wert: "geheim1234", feld: "Passwort" });
    klickspurMerken("abgeschickt", { formular: "Anmelden", felder: { "E-Mail-Adresse": "a@b.de", Passwort: "geheim1234" } });
    const [zeichen, verlassen, abgeschickt] = klickspurPuffer();
    expect(zeichen).toMatchObject({ feldtyp: "password", feld: "Neues Passwort" });
    expect(zeichen).not.toHaveProperty("zeichen");
    expect(verlassen).not.toHaveProperty("wert");
    expect(abgeschickt.felder).toEqual({ "E-Mail-Adresse": "a@b.de" });
    expect(JSON.stringify(klickspurPuffer())).not.toContain("geheim");
  });

  it("eine Sitzung je Reiter, laufende Nummern ohne Lücke", () => {
    const s = klickspurSitzung();
    expect(s).toMatch(/^[0-9a-f-]{36}$/);
    expect(klickspurSitzung()).toBe(s);
    klickspurMerken("seite", { pfad: "/" });
    const [a] = paketeZiehen();
    klickspurMerken("seite", { pfad: "/objekte" });
    const [b] = paketeZiehen();
    expect([a.sitzung, a.folge, b.folge]).toEqual([s, 0, 1]);
    expect(paketeZiehen()).toEqual([]);
  });

  it("teilt nach Grösse und nach Anzahl", () => {
    for (let i = 0; i < 50; i++) klickspurMerken("maus", { x: i, y: i, beschriftung: "x".repeat(100) });
    const klein = paketeZiehen(2000);
    expect(klein.length).toBeGreaterThan(1);
    for (const p of klein) expect(new TextEncoder().encode(JSON.stringify(p)).length).toBeLessThanOrEqual(2000);
    expect(klein.flatMap((p) => p.ereignisse)).toHaveLength(50);

    for (let i = 0; i < KLICKSPUR_GRENZEN.ereignisseJePaket + 10; i++) klickspurMerken("maus", { x: i });
    const viele = paketeZiehen();
    expect(viele.map((p) => p.ereignisse.length)).toEqual([KLICKSPUR_GRENZEN.ereignisseJePaket, 10]);
  });
});

describe("Klickspur, Einbindung (#1428)", () => {
  const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("hängt im Wurzel-Layout", () => {
    expect(lies("../../app/layout.tsx")).toContain("<Klickspur />");
  });
  it("trägt die Sitzung an jeder Anfrage und merkt die Wartezeit, nicht für sich selbst", () => {
    const h = lies("../../app/anbindung/http.ts");
    expect(h).toContain('kopf["x-klickspur-sitzung"] = klickspurSitzung();');
    expect(h).toContain("const spur = !pfad.startsWith(ZUGANG.klickspurSenden.muster);");
  });
  it("sendet ohne Anmeldung nichts und beim Schliessen mit keepalive, nicht mit sendBeacon", () => {
    const h = lies("../../app/anbindung/http.ts");
    const m = h.slice(h.indexOf("async klickspurSenden("));
    expect(m.slice(0, 600)).toContain("if (tokenLesen() === null) return { ok: true, angenommen: 0 };");
    expect(m.slice(0, 900)).toContain("keepalive: optionen?.beimSchliessen === true");
    expect(lies("../klickspur.tsx")).not.toContain("sendBeacon(");
  });
  it("liest den Wert eines Passwortfelds nicht und schickt es nicht ab", () => {
    const k = lies("../klickspur.tsx");
    expect(k).toContain('passwort ? feldAngaben(el) : { ...feldAngaben(el), wert: kurz(el.value, WERT_HOECHSTENS) }');
    expect(k).toContain('if (!istFeld(el) || istPasswortfeld(el) || (el instanceof HTMLInputElement && el.type === "file")) continue;');
  });
  it("erkennt ein Passwortfeld auch, wenn „Passwort anzeigen“ es zum Textfeld macht (#1548)", () => {
    const k = lies("../klickspur.tsx");
    expect(k).toContain('return el.type === "password" || el.dataset.passwort === "ja" || /password/i.test(el.autocomplete);');
    expect(k).toContain('const feldtyp = istPasswortfeld(el) ? "password"');
    expect(k).toContain("const passwort = istPasswortfeld(el);");
    expect(lies("../feld.tsx")).toContain('data-passwort={istPasswort ? "ja" : undefined}');
  });
  it("geht in der Stellung gemischt an den Server", () => {
    expect(lies("../../app/anbindung/index.ts")).toContain('"klickspurSenden",');
  });
});

describe("Klickspur, Verweis für das Feedback (#1429)", () => {
  it("merkt das letzte angekommene Paket, je Sitzung das mit der höchsten Folge", async () => {
    const { klickspurGesendet, letztesKlickpaket } = await import("@/app/anbindung/klickspur");
    expect(letztesKlickpaket()).toBeNull();
    klickspurGesendet({ sitzung: "s", folge: 2 });
    klickspurGesendet({ sitzung: "s", folge: 1 });
    expect(letztesKlickpaket()).toEqual({ sitzung: "s", folge: 2 });
  });
  it("das Feedback schickt den Verweis mit", () => {
    expect(readFileSync(new URL("../feedback.tsx", import.meta.url), "utf8")).toContain("klickspur: letztesKlickpaket(),");
  });
});
