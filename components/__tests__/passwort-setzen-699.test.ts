import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mockClient } from "@/app/anbindung/mock";
import { sitzungspflege } from "@/app/anbindung/http";
import { tokenAusFragment } from "../../app/passwort-setzen/fragment";
import { feedbackHier } from "../feedback";
import { SITZUNG, mockFenster } from "./mock-bestand";

/* ===========================================================================
   #699, ADR 0452: die Seite „Passwort setzen“ hinter dem Link aus
   `scripts/lege-person-an.mjs --link`, und der Hinweis auf der Anmeldeseite.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seite = lies("../../app/passwort-setzen/page.tsx");
const http = lies("../../app/anbindung/http.ts");

afterEach(() => vi.unstubAllGlobals());

describe("Das Fragment des Links", () => {
  it("liefert das Token, bei einem Fehler von Supabase keines", () => {
    expect(tokenAusFragment("#access_token=abc&refresh_token=r&type=recovery")).toBe("abc");
    expect(tokenAusFragment("#error=access_denied&error_code=otp_expired&error_description=x")).toBeNull();
    expect(tokenAusFragment("")).toBeNull();
    expect(tokenAusFragment("#type=recovery")).toBeNull();
  });

  it("wird sofort aus der Adresszeile genommen und nie als Sitzung abgelegt", () => {
    const effekt = seite.slice(seite.indexOf("useEffect(() => {"), seite.indexOf("async function absenden"));
    expect(effekt).toContain("window.history.replaceState(null, \"\", window.location.pathname + window.location.search);");
    expect(seite).not.toMatch(/localStorage|sessionStorage|tokenSchreiben/);
  });
});

describe("Der Aufruf (ADR 0452)", () => {
  it("geht mit dem Token aus dem Link, ohne Erneuerung und ohne gefallene Sitzung bei 401", () => {
    expect(http).toContain("pfad(ZUGANG.passwortSetzen)");
    expect(http).toContain("if (optionen.linkToken) kopf.Authorization = `Bearer ${optionen.linkToken}`;");
    expect(sitzungspflege({ ohneSitzung: true, linkToken: "t" })).toEqual({ vorherErneuern: false, nach401Erneuern: false, gefallenMelden: false });
    const aufruf = http.slice(http.indexOf("async passwortSetzen("), http.indexOf("return angenommen(s);", http.indexOf("async passwortSetzen(")));
    expect(aufruf).toContain("ohneSitzung: true,");
    expect(aufruf).toContain("linkToken,");
    expect(lies("../../app/anbindung/index.ts")).toContain('"passwortSetzen",');
  });

  it("bei 401 sagt die Seite, dass der Link nicht mehr gilt", () => {
    expect(seite).toContain('f.code === "nicht_angemeldet"');
    expect(seite).toContain('setStand("ungueltig");');
  });

  it("der Nachbau meldet an, verlangt aber ein Token und zehn Zeichen", async () => {
    vi.stubGlobal("window", mockFenster({ sitzung: SITZUNG, objekte: [], belege: [] }).fenster);
    await expect(mockClient().passwortSetzen("", "langespasswort")).rejects.toMatchObject({ code: "nicht_angemeldet" });
    await expect(mockClient().passwortSetzen("t", "kurz")).rejects.toMatchObject({ code: "passwort_ungueltig", feld: "passwort" });
    await expect(mockClient().passwortSetzen("t", "langespasswort")).resolves.toMatchObject({ email: SITZUNG.email });
  });
});

describe("Drumherum", () => {
  it("die Anmeldeseite sagt, an wen man sich bei vergessenem Passwort wendet", () => {
    expect(lies("../../app/anmeldung/page.tsx")).toContain("{PASSWORT_VERGESSEN}");
  });
  it("kein Feedback-Knopf auf der Seite ohne Konto", () => {
    expect(feedbackHier("/passwort-setzen")).toBe(false);
  });
});
