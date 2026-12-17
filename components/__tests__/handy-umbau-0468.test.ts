import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HANDY, satzGesperrt, SATZ_GESPERRT, SATZ_EINRICHTUNG_FERTIG } from "../handy";

/* ADR 0468: die Handyfassung nach der Durchsicht vom 2026-11-05. Leiste
   unten, Sperre mit Namen, zwei Wege zum Hochladen, Dokumente als Zeilen und
   eigene Leseansicht, kein Kasten im Kasten, Schrift und Kontrast. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const css = lies("../../app/globals.css");

describe("Variante `handy:`", () => {
  it("dieselbe Abfrage wie HANDY", () => {
    expect(css).toContain(`@custom-variant handy {\n  @media ${HANDY} {\n    @slot;`);
  });
});

describe("Kopfzeile am Handy", () => {
  const nav = lies("../hauptnavigation.tsx");
  it("ohne eigenen Grund, das Account-Zeichen im runden Kreis (Nico, 2026-11-06)", () => {
    expect(nav).toContain("handy:bg-transparent handy:border-b-0 handy:backdrop-blur-none");
    expect(nav).toMatch(/beschriftung="Account"[\s\S]{0,200}rounded-full border border-\[var\(--glas-kante\)\]/);
  });
  it("scrollt mit der Seite weg, sonst laege das Logo ueber dem Text (Lasse, 2026-11-06)", () => {
    expect(nav).toContain('"handy:static handy:pt-[max(env(safe-area-inset-top),var(--spacing-a2))] "');
  });
});

describe("„Gelesen, zu prüfen“ am Handy (Lasse, 2026-11-06)", () => {
  const q = lies("../offene-rechnungen.tsx");
  it("„Prüfen“ steht rechts, in jeder Zeile an derselben Stelle, und ist flacher", () => {
    expect(q).toContain('<div className="flex shrink-0 items-center justify-between gap-a3 tablet:justify-start">');
    expect(q).toContain('const ZEILENKNOPF = "handy:min-h-[36px]";');
    expect(q.match(/className=\{ZEILENKNOPF\}/g)?.length).toBe(2);
  });
});

describe("Am Handy wird nichts von Hand erfasst (#1519)", () => {
  it("„Ich gebe die Rechnung selbst ein“ steht nur am Computer und Tablet", () => {
    expect(lies("../rechnungsmaske.tsx")).toMatch(/className="nicht-am-handy self-center text-text">\s*Ich gebe die Rechnung selbst ein/);
  });
});

describe("Leiste unten", () => {
  const nav = lies("../hauptnavigation.tsx");
  it("nur am Handy, statt des Menueknopfs", () => {
    expect(nav).toContain('"hidden handy:flex fixed z-[calc(var(--ebene-leiste)-1)] ');
    // Eine schwebende Kapsel mit Abstand zu den Raendern (Nico, 2026-11-06).
    expect(nav).toContain("bottom-[max(env(safe-area-inset-bottom),10px)] h-[62px]");
    expect(nav).toContain("rounded-full border border-[var(--glas-kante)] bg-[var(--glas-leiste)]");
    expect(nav).toMatch(/beschriftung="Menü öffnen"[\s\S]{0,200}className="handy:hidden"/);
  });
  it("Zentrale, Objekte, Hochladen in der Mitte, Dokumente, Feedback", () => {
    const a = nav.indexOf("{handypunkt(HANDYPUNKTE[0])}");
    const b = nav.indexOf("{handypunkt(HANDYPUNKTE[1])}");
    const c = nav.indexOf("href={HOCHLADEN}");
    const d = nav.indexOf("{handypunkt(HANDYPUNKTE[2])}");
    const e = nav.indexOf("onClick={feedbackOeffnen}");
    expect([a, b, c, d, e].every((i) => i > 0)).toBe(true);
    expect(a < b && b < c && c < d && d < e).toBe(true);
  });
  it("Inhalt, Leseleiste und Hinweise enden ueber ihr", () => {
    expect(css).toContain("--handyleiste-hoehe: calc(62px + max(env(safe-area-inset-bottom), 10px) + 4px);");
    expect(lies("../anwendungsrahmen.tsx")).toContain("pb-[var(--unten-frei)]");
    expect(lies("../leseleiste.tsx")).toContain("handy:bottom-[var(--handyleiste-hoehe)]");
    expect(lies("../entfernt-hinweise.tsx")).toContain("handy:bottom-[var(--handyleiste-hoehe)]");
  });
  it("der schwebende Feedback-Knopf faellt am Handy weg", () => {
    expect(lies("../feedback.tsx")).toContain("z-[var(--ebene-schwebend)] handy:hidden");
  });
  it("die Home-Leiste zaehlt: viewportFit cover", () => {
    expect(lies("../../app/layout.tsx")).toContain('viewportFit: "cover"');
  });
});

describe("Die Sperre nennt, was gesperrt ist", () => {
  it.each([
    ["/abrechnungen", "Abrechnungen erstellen Sie am Computer oder Tablet."],
    ["/abrechnungen/x/pruefen", "Abrechnungen erstellen Sie am Computer oder Tablet."],
    ["/finanzen/bewertungen/neu", "Die Finanzen sehen Sie am Computer oder Tablet."],
    ["/einstellungen/konto", "Die Einstellungen ändern Sie am Computer oder Tablet."],
    ["/hilfe", "Die Hilfe lesen Sie am Computer oder Tablet."],
    ["/objekte/neu", "Objekte legen Sie am Computer oder Tablet an."],
    ["/objekte/abc/umlagepraxis", "Das Objekt ändern Sie am Computer oder Tablet."],
    ["/dokumente/abc/duplikat", "Das Dokument ändern Sie am Computer oder Tablet."],
    ["/irgendwas", SATZ_GESPERRT],
  ])("%s", (pfad, satz) => expect(satzGesperrt(pfad)).toBe(satz));

  it("mit einem Weg zur Zentrale, auch fuer Eingerichtete in der Einrichtung", () => {
    const h = lies("../handy.tsx");
    expect(h).toContain('<Verweisknopf href="/start" className="mt-a4">');
    expect(SATZ_EINRICHTUNG_FERTIG).toBe("Die Einrichtung ändern Sie am Computer oder Tablet.");
  });

  it("blitzt nicht auf: die Sperre steht vor der Seite und verdeckt sie per CSS", () => {
    expect(lies("../handy.tsx")).toContain('<div className="handysperre hidden handy:block">');
    expect(css).toContain(".handysperre ~ * {");
  });
});

describe("Hochladen am Handy", () => {
  const u = lies("../upload.tsx");
  it("zwei Knoepfe statt der Flaeche zum Ziehen", () => {
    expect(u).toContain('"handy:hidden w-full flex flex-col items-center');
    expect(u).toContain("Kamera\n");
    expect(u).toContain("Foto oder Datei wählen");
    expect(u).toContain('capture="environment"');
  });
});

describe("Dokumente am Handy", () => {
  const liste = lies("../../app/(anwendung)/dokumente/page.tsx");
  const ansicht = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
  it("Zeilen mit vollem Namen statt Tabelle", () => {
    expect(liste).toContain('className="glas hidden handy:block');
    expect(liste).toContain('className="line-clamp-2 break-words font-medium"');
    expect(liste).toContain('<div className="handy:hidden">');
  });
  it("eigene Leseansicht ohne Umbenennen, Pruefkarte und „Weitere“", () => {
    const handy = ansicht.slice(ansicht.indexOf("if (handy) {"), ansicht.indexOf("  return (\n    <>\n      <Seitenkopf\n        titel={beleg?.name"));
    expect(handy.length).toBeGreaterThan(100);
    for (const weg of ["Umbenennen", "Weitere", "DokumentEntfernen", "Abrechnungspruefung", "Vertragspruefung"]) {
      expect(handy).not.toContain(weg);
    }
    expect(handy).toContain("<Blattansicht");
  });
});

describe("Kein Kasten im Kasten", () => {
  it("die Karte gibt am Handy Flaeche und Abstand ab", () => {
    expect(css).toContain(".flach-am-handy {");
    expect(lies("../rechnungsmaske.tsx")).toContain('<Karte className="flach-am-handy">');
    expect(lies("../start-uebersicht.tsx")).toContain("glas flach-am-handy @container");
  });
  it("Kacheln auf der Zentrale und im Objektkopf ohne eigene Flaeche", () => {
    expect(lies("../start-uebersicht.tsx")).toContain('const FLACH_AM_HANDY = "handy:rounded-none handy:border-0 handy:bg-transparent handy:px-a2 handy:py-a3";');
    expect(lies("../objekt-ansicht.tsx")).toContain('"rounded-[16px] bg-white/12 px-a3 py-a2 " + FLACH_AM_HANDY');
  });
});

describe("Lesbarkeit", () => {
  it("Seitenueberschrift unter 600 px 28 statt 36 px", () => {
    expect(css).toMatch(/@media \(max-width: 599px\) \{\s*:root \{\s*--text-h1: 1\.75rem;/);
  });
  it("grauer Kleintext am Handy 70 % statt 60 %", () => {
    expect(css).toContain("color: color-mix(in oklab, var(--color-text) 70%, transparent);");
  });
  it("Strassennamen auf der Zentrale: die Kaltmiete steht unter Tablet-Breite unter dem Namen", () => {
    const z = lies("../start-uebersicht.tsx");
    expect(z).toContain('<span className="block zahlen font-semibold whitespace-nowrap tablet:hidden">{betragEur(miete)}</span>');
    expect(z).toContain('<span className="hidden shrink-0 text-right tablet:block">');
  });
  it("kleine Knoepfe am Finger 44 px", () => {
    expect(css).toContain("--hoehe-klein: 44px;");
    expect(lies("../tabs.tsx")).toContain("handy:min-h-[var(--groesse-klick)]");
  });
});

describe("Neue Seite beginnt oben (Lasse, 2026-11-05; Nico in #1576)", () => {
  const n = lies("../nach-oben.tsx");
  it("merkt beim Zurueck den Zielpfad, nicht nur, dass zurueck ging", () => {
    expect(n).toContain("zurueckZu.current = window.location.pathname;");
    expect(n).toContain("const zurueck = zurueckZu.current !== null && gleicherPfad(zurueckZu.current, pfad);");
  });
  it("vergisst ihn beim naechsten Wechsel des Pfads, auch wenn es kein Zurueck war", () => {
    expect(n.indexOf("zurueckZu.current = null;")).toBeLessThan(n.indexOf("if (zurueck) return;"));
  });
});

describe("Kleinigkeiten nach dem Blick vom 2026-11-06 (Lasse)", () => {
  it("die Woerter der Leiste unten 10 px, damit „Dokumente“ in die helle Flaeche passt", () => {
    expect(lies("../hauptnavigation.tsx")).toContain('"text-[10px] leading-tight uebergang-bedien active:bg-[var(--glas-navy-12)] " +');
  });
  it("der Pfeil der Dokumentzeile sitzt mittig, nicht auf der Hoehe des Namens", () => {
    const d = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(d).toContain('className="flex items-center gap-a3 rounded-[12px] px-a2 py-a3 active:bg-beige-16"');
    expect(d).toContain('<IconPfeilRechts groesse={16} className="shrink-0 text-text/40" />');
  });
  it("die Pillen stehen am Handy so nah unter „Rechnung hinzufügen“ wie der Knopf unter der Unterzeile", () => {
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain('<div className="mt-a5 handy:mt-a2 flex flex-wrap items-center gap-a2">');
  });
});

describe("„Rechnung erfassen“ flacher (Lasse, 2026-11-06)", () => {
  it("die Ablageflaeche dort flach, die Karte ohne zweiten Innenabstand", () => {
    const m = lies("../rechnungsmaske.tsx");
    expect(m).toContain('<div className="flex flex-col items-stretch gap-a3 text-center">');
    expect(m).toMatch(/<Ablageflaeche\s+\/\*[^*]*\*\/\s+beschriftung=\{<AmHandyAnders sonst="Rechnung fotografieren oder Datei auswählen" amHandy="Dokument fotografieren oder Datei auswählen" \/>\}\s+flach/);
    expect(lies("../upload.tsx")).toContain('(flach ? "py-a4 " : "py-a7 ") +');
  });
});
