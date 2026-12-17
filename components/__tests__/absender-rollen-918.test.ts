import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/* Das Fenster haengt sich per Portal an <body>; zum Zeichnen ohne Browser
   steht es an Ort und Stelle. */
vi.mock("react-dom", async (orig) => ({ ...(await orig<typeof import("react-dom")>()), createPortal: (n: unknown) => n }));
/* Fokus und Escape brauchen einen Browser; hier genuegt eine feste Titel-id. */
vi.mock("../fenster", () => ({ useFenster: () => ({ ref: { current: null }, titelId: "absender" }) }));

vi.stubGlobal("document", { body: null });

const { AbgleichAbsender, ABSENDERROLLEN, archiviertSatz } = await import("../abgleich-absender");

/* ===========================================================================
   #918, Notiz 37 (ADR 0389; Lasse, Frage 33): das Absender-Fenster der
   Abrechnung fragt nach denselben fuenf Rollen wie beim Vertrag, die Antwort
   gilt fuer alle Abrechnungen dieses Absenders, und kein Fenster aendert die
   Profildaten.
   =========================================================================== */

const zeige = (abgleich: unknown = null) =>
  renderToStaticMarkup(
    createElement(AbgleichAbsender, {
      belegId: "b1", absender: "Muster Grundbesitz GbR", abgleich: abgleich as never, befundSchluessel: "abrechnung_anderer_absender|muster",
      onSchliessen: () => {}, onBeantwortet: () => {}, onArtGeaendert: () => {},
    }),
  );

describe("Absender-Fenster mit fünf Rollen (#918)", () => {
  it("bietet die fünf Rollen in der Reihenfolge des Vertrags und den Messdienst", () => {
    expect(ABSENDERROLLEN.map((r) => r.wert)).toEqual(["bin_ich", "vertrete_ich", "hausverwaltung", "frueherer_eigentuemer", "fremd"]);
    const html = zeige();
    for (const r of ABSENDERROLLEN) expect(html).toContain(r.titel);
    expect(html).toContain("Der Messdienst");
    expect(html).toContain("Ihre Antwort gilt für alle Abrechnungen dieses Absenders.");
  });
  it("hat kein Profilformular mehr, nur den Weg zu den Profildaten", () => {
    const html = zeige();
    expect(html).toContain("Profildaten öffnen");
    expect(html).not.toContain("Profil anpassen");
    expect(html).not.toContain("schreibt");
  });
  it("nennt den Profilnamen und eine Vorbelegung vom Server", () => {
    const html = zeige({ profilname: "Anna Muster", vorbelegung: { name_id: "n1", name: "Muster Grundbesitz", rolle: "hausverwaltung" } });
    expect(html).toContain("in Ihrem Profil steht <strong class=\"text-text\">Anna Muster</strong>");
    expect(html).toContain("Ähnlich wie „Muster Grundbesitz“");
  });
  it("sagt nach „Jemand anderes“, was im Archiv liegt", () => {
    expect(archiviertSatz(1)).toBe("Die Abrechnung liegt jetzt im Archiv.");
    expect(archiviertSatz(3)).toBe("3 Abrechnungen dieses Absenders liegen jetzt im Archiv.");
  });
  it("schickt die Rolle selbst und lädt danach alle Vorschläge der Liste neu", () => {
    const f = readFileSync(new URL("../abgleich-absender.tsx", import.meta.url), "utf8");
    expect(f).toContain("await api().hinweisBeantworten(belegId, { schluessel: befundSchluessel, antwort });");
    const seite = readFileSync(new URL("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx", import.meta.url), "utf8");
    expect(seite).toContain("onAbsenderBeantwortet={nachAbsender}");
    expect(seite).toContain("setVorschlaege({});");
  });
});
