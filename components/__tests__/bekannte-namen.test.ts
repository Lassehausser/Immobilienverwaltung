import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { namenWert, nachDemAendern, ROLLENWAHL, zurueckgeholtSatz, zurueckholenSatz } from "../bekannte-namen";
import type { BekannterName } from "@/lib/vertrag";

/* ===========================================================================
   Einstellungen > Bekannte Namen (#918, #945; ADR 0389, 0394).

   Geprueft wird, was die Seite aus der Serverantwort macht: welcher Satz
   kommt, wann das Fenster zum Zurueckholen aufgeht, und dass „Im Archiv
   lassen“ nichts schickt.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const NAME: BekannterName = {
  id: "n1",
  name: "Muster Immobilien GmbH",
  rolle: "hausverwaltung",
  erstellt_am: "2026-10-20T10:00:00Z",
  geaendert_am: "2026-10-20T10:00:00Z",
};

const archiviert = (beleg_id: string) => ({
  ok: true as const, beleg_id, im_archiv: true as const, war_uebernommen: false, praxis_weggefallen: 0, schon_im_archiv: false,
});

describe("Die Wahl der Rolle", () => {
  it("bietet alle fuenf Rollen an, jede einmal", () => {
    expect(ROLLENWAHL.map((r) => r.wert)).toEqual(["bin_ich", "vertrete_ich", "hausverwaltung", "frueherer_eigentuemer", "fremd"]);
  });
});

describe("Nach dem Aendern der Rolle", () => {
  it("sagt bei einer eigenen Rolle nur, dass gespeichert ist", () => {
    expect(nachDemAendern({ ok: true, name: NAME })).toEqual({ satz: "Gespeichert.", zurueckholen: 0 });
  });

  it("nennt bei „jemand anderes“ die Abrechnungen, die ins Archiv gegangen sind", () => {
    const fremd = { ...NAME, rolle: "fremd" as const };
    expect(nachDemAendern({ ok: true, name: fremd, abrechnungen_archiviert: [] }).satz).toBe("Dokumente mit diesem Namen liegen jetzt im Archiv.");
    expect(nachDemAendern({ ok: true, name: fremd, abrechnungen_archiviert: [archiviert("a")] as never }).satz)
      .toBe("Dokumente mit diesem Namen liegen jetzt im Archiv, darunter eine Abrechnung.");
    expect(nachDemAendern({ ok: true, name: fremd, abrechnungen_archiviert: [archiviert("a"), archiviert("b")] as never }).satz)
      .toBe("Dokumente mit diesem Namen liegen jetzt im Archiv, darunter 2 Abrechnungen.");
  });

  it("fragt nach dem Zurueckholen nur, wenn welche im Archiv liegen", () => {
    expect(nachDemAendern({ ok: true, name: NAME, im_archiv_wegen_absender: 0 }).zurueckholen).toBe(0);
    expect(nachDemAendern({ ok: true, name: NAME, im_archiv_wegen_absender: 23 })).toEqual({ satz: null, zurueckholen: 23 });
  });

  it("nennt im Fenster die Zahl vom Server", () => {
    expect(zurueckholenSatz(23)).toBe("Im Archiv liegen 23 Abrechnungen dieses Absenders. Zurückholen, damit sie wieder berücksichtigt werden?");
    expect(zurueckholenSatz(1)).toContain("liegt eine Abrechnung");
    expect(zurueckgeholtSatz(3)).toBe("3 Abrechnungen sind zurück.");
  });
});

describe("Die Seite", () => {
  const q = lies("../../app/(anwendung)/einstellungen/bekannte-namen/page.tsx");

  it("holt nur mit „Zurückholen“ zurueck; „Im Archiv lassen“ schliesst nur", () => {
    expect(q).toContain('zurueckText="Im Archiv lassen"');
    expect(q).toContain("onZurueck={() => setZurueck(null)}");
    expect(q.match(/bekannterNameZurueckholen\(/g)).toHaveLength(1);
  });

  it("fragt vor dem Entfernen, mit dem Fokus auf „Zurück“", () => {
    expect(q).toMatch(/jaText="Entfernen"\s+fokusAufZurueck/);
  });

  it("steht in der Uebersicht der Einstellungen", () => {
    expect(lies("../../app/(anwendung)/einstellungen/page.tsx")).toContain('href: "/einstellungen/bekannte-namen"');
  });
});

describe("Der Wert in der Uebersicht", () => {
  it("zaehlt die Namen", () => {
    expect(namenWert(null)).toBeNull();
    expect(namenWert([])).toBe("Keine");
    expect(namenWert([NAME])).toBe("Ein Name");
    expect(namenWert([NAME, { ...NAME, id: "n2" }])).toBe("2 Namen");
  });
});
