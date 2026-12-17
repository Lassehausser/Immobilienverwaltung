import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HANDY, amHandyErlaubt, SATZ_GESPERRT, SATZ_EINRICHTUNG, SATZ_OHNE_OBJEKT } from "../handy";

/* #1519: am Handy nur Anmelden, Stand ansehen, Dokumente ansehen und
   Rechnungen hochladen. Wortlaut von Nico, 2026-11-03. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Welche Seiten es am Handy gibt", () => {
  it.each([
    "/start", "/objekte", "/objekte/abc", "/dokumente", "/dokumente/abc",
    "/belege", "/belege/neu", "/belege/pruefen", "/belege/abc", "/start/",
  ])("%s ja", (p) => expect(amHandyErlaubt(p)).toBe(true));

  it.each([
    "/abrechnungen", "/abrechnungen/x/pruefen", "/finanzen", "/finanzen/bewertungen/neu",
    "/einstellungen", "/einstellungen/konto", "/hilfe", "/objekte/neu", "/objekte/abc/mietverhaeltnisse",
    "/objekte/abc/umlagepraxis", "/objekte/abc/verbrauchsmengen/2025", "/dokumente/abc/duplikat",
    /* Mietvertraege prueft man am Computer (#1578). */
    "/dokumente/vertraege",
  ])("%s nein", (p) => expect(amHandyErlaubt(p)).toBe(false));
});

describe("Woran das Handy erkannt wird", () => {
  it("Touch und die kuerzere Seite unter 600 px, gleich in CSS und Skript", () => {
    expect(HANDY).toBe("(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 599px)");
    expect(lies("../../app/globals.css")).toContain(`@media ${HANDY} {`);
  });
});

describe("Wortlaut", () => {
  it("nennt Computer oder Tablet", () => {
    expect(SATZ_GESPERRT).toBe("Diese Seite gibt es am Computer oder Tablet.");
    expect(SATZ_EINRICHTUNG).toBe("Ihr Account steht. Die Einrichtung geht am Computer oder Tablet weiter.");
    expect(SATZ_OHNE_OBJEKT).toBe("Legen Sie Ihr Objekt am Computer oder Tablet an. Danach lassen sich Dokumente hier zuordnen.");
  });
});

describe("Eingehaengt", () => {
  it("die Sperre steht um die Anwendung und um die Einrichtung", () => {
    expect(lies("../../app/(anwendung)/layout.tsx")).toContain("<Handysperre>{children}</Handysperre>");
    expect(lies("../../app/einrichtung/layout.tsx")).toContain("<Einrichtungssperre>{children}</Einrichtungssperre>");
  });
  it("die Leiste zeigt am Handy weder Abrechnungen, Finanzen, Einstellungen noch Hilfe", () => {
    const leiste = lies("../hauptnavigation.tsx");
    for (const h of ["/abrechnungen", "/finanzen", "/einstellungen", "/hilfe"]) {
      expect(leiste).toMatch(new RegExp(`href: "${h}"[^}]*handy: false`));
    }
  });
  it("auf der Zentrale bleibt nur „Rechnung hinzufügen“", () => {
    const z = lies("../start-uebersicht.tsx");
    expect(z).toContain('className="nicht-am-handy flex-[1_0_auto] whitespace-nowrap">Abrechnung erstellen');
    expect(z).toContain('className="nicht-am-handy flex-[1_0_auto] whitespace-nowrap">Objekt anlegen');
  });
  it("Objekte werden am Handy nur gelesen", () => {
    const zeile = lies("../objekt-ansicht.tsx");
    expect(zeile).toContain('<span className="contents nicht-am-handy"><Stiftknopf was={name} onClick={bearbeiten} /></span>');
    expect(zeile).toContain('className="am-handy-nur-lesen group flex');
    const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(seite).toContain('<span className="contents nicht-am-handy"><Stiftknopf was="Angaben zum Objekt"');
    expect(seite).toContain('<li className="nicht-am-handy">');
    expect(seite).toContain('<div className="mt-a6 nicht-am-handy">\n              <ZahlungskontoAbschnitt');
    expect(seite).toContain('<section className="mt-a6 nicht-am-handy">\n              <Zustimmungsfragen');
  });
  it("die Sperre der Einrichtung hat einen Weg hinaus", () => {
    const h = lies("../handy.tsx");
    expect(h).toContain("await abmelden();");
    expect(h).toContain('window.location.assign("/anmeldung");');
  });
  it("Dokumente werden am Handy nicht entfernt", () => {
    expect(lies("../dokument-entfernen.tsx")).toContain("if (handy) return null;");
  });
  it("der Rundgang laeuft am Handy auch im Querformat nicht", () => {
    expect(lies("../tour/rundgang.tsx")).toContain("return window.innerWidth >= MINDESTBREITE && !window.matchMedia(HANDY).matches;");
  });
});

describe("Keine Verweise auf die Sperre", () => {
  it("Umsatzzeilen, offene Punkte und To-dos fragen das Ziel am Handy", () => {
    expect(lies("../umsatzliste.tsx")).toContain("const href = useZielAmHandy()(verweis);");
    const ansicht = lies("../objekt-ansicht.tsx");
    expect(ansicht).toContain("{p.href && !ziel(p.href) ? (");
    const z = lies("../start-uebersicht.tsx");
    expect(z).toContain("{a.href && !ziel(a.href) ? <div className={RUHIG}>{inhalt}</div>");
    expect(z).toContain("{ziel(t.href) ? (");
  });
  it("die Frage nach dem Ziel ignoriert Suchteil und Anker", () => {
    expect(lies("../handy.tsx")).toContain("!amHandyErlaubt(href.split(/[?#]/)[0])");
    expect(amHandyErlaubt("/dokumente?art=rechnung&objekt=x".split(/[?#]/)[0])).toBe(true);
    expect(amHandyErlaubt("/abrechnungen/x:2025".split(/[?#]/)[0])).toBe(false);
  });
});
