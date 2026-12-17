import { afterEach, describe, expect, it, vi } from "vitest";
import { sitzungAmServerBeenden } from "../anbindung/http";

/* Abmelden beendet die Sitzung am Server auch dann, wenn nur noch der
   Erneuerungsschein im Browser liegt (Befund N4 der Sicherheitspruefung vom
   2026-10-20). Sonst bliebe gerade der Schein gueltig, mit dem sich jeder ein
   neues Token holt. Geprueft am Verhalten: was `fetch` wirklich bekommt. */

afterEach(() => {
  vi.unstubAllGlobals();
});

function abruf() {
  const f = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", f);
  return f;
}

describe("Abmelden am Server", () => {
  it("ruft den Server auch ohne Token, solange der Schein da ist", async () => {
    const f = abruf();
    await sitzungAmServerBeenden({ token: null, erneuerung: "schein" });

    expect(f).toHaveBeenCalledTimes(1);
    const init = f.mock.calls[0][1]!;
    expect(init.headers).not.toHaveProperty("Authorization");
    expect(JSON.parse(String(init.body))).toEqual({ erneuerung: "schein" });
  });

  it("schickt das Token mit, wenn es da ist", async () => {
    const f = abruf();
    await sitzungAmServerBeenden({ token: "tok", erneuerung: "schein" });

    expect(f.mock.calls[0][1]!.headers).toHaveProperty("Authorization", "Bearer tok");
  });

  it("ruft nichts, wenn weder Token noch Schein da sind", async () => {
    const f = abruf();
    await sitzungAmServerBeenden({ token: null, erneuerung: null });

    expect(f).not.toHaveBeenCalled();
  });
});
