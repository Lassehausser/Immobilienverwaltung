import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Benachrichtigungen, Benachrichtigungsstapel } from "../benachrichtigungen";
import { Hinderniswege } from "../hinderniswege";
import { Pruefpille } from "../status";
import { Fortschritt } from "../fortschritt";
import { hindernisText } from "@/app/texte/hindernisse";
import { serverhindernisText } from "@/app/texte/serverhindernisse";
import { angabenTitel, ohneGepruefteRechnung, rechnungenPruefenPfad } from "@/app/texte/pruefenseite";
import { rechnungsrahmen } from "@/app/texte/rechnungsstellen";
import { LAUFSCHRITTE } from "@/app/anbindung";

/* ===========================================================================
   Testlauf Abrechnung vom 2026-10-28, Notizen 1 bis 8 (Testfall
   „a-pruefen-und-messdienst“, von Nico bestaetigt): ein Kasten auf der
   Pruefen-Seite, was nicht anhaelt als Benachrichtigung, dieselbe Leiste wie
   die Einrichtung, ehrliche Saetze zu ungeprueften Rechnungen, die Leiste
   ueber dem Dokument in ihrer Karte und die Pruefseite einer
   Messdienstabrechnung. Namen nur erfunden.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seite = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
const layout = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx");
const blatt = lies("../blattpruefer.tsx");
const maske = lies("../rechnungsmaske.tsx");

/* Was ueber den Angaben steht: vom Anfang der Ausgabe bis zu den
   Mietverhaeltnissen. Seit dem 2026-11-04 stehen Zeitraum und Frist als
   Zeile unter der Ueberschrift und die Kosten im selben Kasten (Fassung 1). */
const kopf = seite.slice(seite.indexOf("  return (\n    <>"), seite.indexOf("--- Zur Kenntnis"));

describe("Pruefen-Seite: ein Kasten ueber den Angaben (Notizen 1 und 3)", () => {
  it("ueber den Angaben steht ausser dem Speicherfehler genau ein Kasten", () => {
    const kaesten = kopf.match(/<Hinweis\b[^>]*>/g) ?? [];
    expect(kaesten.filter((k) => !k.includes('titel="Nicht gespeichert"'))).toEqual([
      '<Hinweis art="neutral" ohneZeichen className="mt-a4">',
    ]);
  });

  it("eine Ueberschrift: der Stand, nicht die Frage und der Kasten (2026-11-05)", () => {
    expect(seite).not.toContain('titel="Stimmt die Grundlage?"');
    expect(kopf).toContain("titel={kastenTitel}");
    expect(seite).toContain("const kastenTitel = p.hindernisse.length > 0 ? angabenTitel(punkte) : ALLES_DA;");
  });

  it("keine eigene Karte mehr fuer Zeitraum und Frist und keine fuer die Kosten (2026-11-04)", () => {
    expect(kopf).not.toContain("<Umsatzliste");
    /* Seit dem 2026-11-05 heisst die Gruppe „Fragen“ (Nico). */
    expect(kopf).toContain('<Kopfzeile titel="Fragen" />');
    expect(kopf).not.toContain('<Kopfzeile titel="Kosten"');
    expect(kopf).toContain("Frist für den Versand {datum(p.frist_ende)}");
  });

  it("der Kasten ist ruhig, nicht rot, und heisst nach den fehlenden Angaben", () => {
    expect(seite).not.toContain('titel="So kann noch nicht gerechnet werden"');
    expect(angabenTitel(1)).toBe("Noch 1 Angabe, dann wird gerechnet");
    expect(angabenTitel(2)).toBe("Noch 2 Angaben, dann wird gerechnet");
  });

  it("gezaehlt werden die Punkte der Liste, wie sie dastehen, nicht Betraege", () => {
    expect(seite).toContain("const punkte = mitWegen ? ordnePunkte(p.befunde, p.gebuendelt ?? []).length : p.hindernisse.length;");
  });

  it("was nicht anhaelt, kommt als Benachrichtigung: Versand und Fragen", () => {
    expect(kopf).toContain("<Benachrichtigungen eintraege={benachrichtigungen} />");
    expect(seite).toContain("<Versandangaben\n              ohneKasten");
    expect(seite).toContain("...fragen.map((h) => ({");
    expect(seite).toContain("onErledigt={neuLaden} pille />");
    expect(seite).not.toContain("<Hinweis key={h.art}");
  });

  it("„Zur Kenntnis“ steht unter den Angaben, nicht darueber", () => {
    expect(kopf).not.toContain('titel="Zur Kenntnis"');
    expect(seite.indexOf('titel="Zur Kenntnis"')).toBeGreaterThan(seite.indexOf("--- Zur Kenntnis"));
  });
});

describe("Benachrichtigung oben rechts: verschiebt nichts", () => {
  const eintraege = [
    { schluessel: "versand", satz: "Für den Versand an die Mieter fehlt noch", inhalt: createElement("input", { "aria-label": "Beispielfeld" }) },
    { schluessel: "eigentuemergemeinschaft_offen", satz: "Gehört das Objekt zu einer Eigentümergemeinschaft?", zusatz: "Beispielzeile" },
  ];

  it("liegt fixed ueber der Seite, oben rechts, und faengt zwischen den Karten keine Klicks", () => {
    const html = renderToStaticMarkup(createElement(Benachrichtigungsstapel, { eintraege, onWeg: () => {} }));
    const huelle = /^<section[^>]*class="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(huelle.split(" ")).toEqual(expect.arrayContaining(["fixed", "right-0", "top-0", "pointer-events-none"]));
    /* Keine Hoehe im Fluss: weder Rand noch Abstand an der Huelle selbst. */
    expect(huelle).not.toMatch(/(^|\s)(m[tby]?-|relative|static|sticky)/);
    expect(html).toContain("Gehört das Objekt zu einer Eigentümergemeinschaft?");
    expect(html.match(/aria-label="Benachrichtigung ausblenden"/g)).toHaveLength(2);
  });

  it("unter 600 px rechts mit hoechstens 22 rem, nicht ueber die ganze Breite", () => {
    const html = renderToStaticMarkup(createElement(Benachrichtigungsstapel, { eintraege, onWeg: () => {} }));
    expect(html).toContain("w-[min(22rem,calc(100vw-2*var(--spacing-a4)))] tablet:w-[26rem]");
    expect(html).toMatch(/^<section[^>]*class="[^"]*items-end/);
    expect(html).not.toContain("w-full");
  });

  it("vorgelesen wird nur der Satz, nicht die Karte mit ihren Feldern (ADR 0436)", () => {
    const html = renderToStaticMarkup(createElement(Benachrichtigungsstapel, { eintraege, onWeg: () => {} }));
    const ansagen = [...html.matchAll(/<span role="status"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => m[1]);
    expect(ansagen).toHaveLength(2);
    expect(ansagen.join("")).not.toContain("<input");
    expect(ansagen.join("")).not.toContain("Tectum");
    expect(html).toContain('<span aria-hidden="true" class="text-[0.75rem] text-text/60">Tectum · jetzt</span>');
    expect(html).toContain("<input");
  });

  it("Escape nimmt die Karte nur, wenn der Fokus in ihr oder nirgends liegt (zweite Durchsicht)", () => {
    const quelle = lies("../benachrichtigungen.tsx");
    expect(quelle).toContain("if (!drin && !nirgends) return;");
    expect(quelle).toContain("overflow-x-hidden");
  });

  it("im Stil der Mitteilung der Webseite: Waage auf dunkler Kachel, „Tectum · jetzt“, Einflug mit Ring", () => {
    const html = renderToStaticMarkup(createElement(Benachrichtigungsstapel, { eintraege, onWeg: () => {} }));
    expect(html).toContain("Tectum · jetzt");
    expect(html).toContain("ping-ring relative grid size-[2.4em]");
    expect(html).toContain("bg-knopf text-knopf-text");
    expect(html).toMatch(/class="ping-rein /);
    expect(html).toContain("--versatz:120ms");
    expect(html).toContain('d="M10 3.5v13M5 16.5h10M4 6.5h12M4 6.5l-2 4.5h4zM16 6.5l-2 4.5h4z"');
    const css = lies("../../app/globals.css");
    expect(css).toContain("@keyframes ping-rein");
    expect(css).toContain("animation: ping-rein 460ms cubic-bezier(0.2, 1.3, 0.35, 1)");
    expect(css).toContain("animation: ping-ring 800ms ease-out calc(var(--versatz, 0ms) + 250ms) 2 backwards;");
  });

  it("Escape nimmt die oberste, ausser die Taste gehoert schon einem anderen", () => {
    const quelle = lies("../benachrichtigungen.tsx");
    expect(quelle).toContain('if (e.key !== "Escape") return;');
    expect(quelle).toContain("if (!drin && tasteGehoertAnderem(e)) return;");
    expect(quelle).toContain("onWeg(oberste);");
  });

  it("ohne Eintraege nichts, und auf dem Server nichts (Portal erst im Browser)", () => {
    expect(renderToStaticMarkup(createElement(Benachrichtigungsstapel, { eintraege: [], onWeg: () => {} }))).toBe("");
    expect(renderToStaticMarkup(createElement(Benachrichtigungen, { eintraege }))).toBe("");
  });

  it("haengt am <body> und speichert beim Wegklicken nichts", () => {
    const quelle = lies("../benachrichtigungen.tsx");
    expect(quelle).toContain("createPortal(");
    expect(quelle).toContain("document.body");
    expect(quelle).not.toMatch(/localStorage|sessionStorage|api\(\)/);
  });
});

describe("Fortschrittsleiste wie in der Einrichtung (Notiz 2)", () => {
  it("nimmt den Baustein der Einrichtung, ohne „Schritt x von y“", () => {
    /* Seit dem 2026-11-05 mit `offen` (lauf-offen-statt-haken.test.ts). */
    expect(layout).toContain('<Fortschritt schritte={schritte} aktuell={aktuell} offen={offen} beschriftung="Fortschritt der Abrechnung" />');
    expect(layout).not.toMatch(/Schritt \{/);
    const schritte = LAUFSCHRITTE.map((s) => ({ ...s, pfad: `/abrechnungen/o1%3A2025/${s.schluessel}` }));
    const html = renderToStaticMarkup(createElement(Fortschritt, { schritte, aktuell: "kosten" as const, beschriftung: "Fortschritt der Abrechnung" }));
    expect(html).not.toMatch(/von \d/);
    expect(html).toContain("Prüfen");
    expect(html).toContain('aria-current="step"');
  });

  it("„fertig“ bleibt aus: sonst saehe man nicht, wo man steht", () => {
    expect(layout).not.toContain("fertig={");
    const schritte = LAUFSCHRITTE.map((s) => ({ ...s, pfad: `/abrechnungen/o1%3A2025/${s.schluessel}` }));
    /* Was `fertig` anrichtet, wenn es auf einem frueheren Schritt stuende. */
    const falsch = renderToStaticMarkup(createElement(Fortschritt, { schritte, aktuell: "kosten" as const, fertig: true }));
    expect(falsch).not.toContain('aria-current="step"');
    const richtig = renderToStaticMarkup(createElement(Fortschritt, { schritte, aktuell: "kosten" as const, fertig: false }));
    expect(richtig).toContain('aria-current="step"');
  });
});

describe("Kasten und Fusszeile widersprechen sich nicht", () => {
  it("die Fusszeile nennt keine eigene Summe, sondern die Zahl der Kosten-Karte", () => {
    expect(seite).not.toContain("offeneLuecken.length + p.hindernisse.length");
    /* Seit dem 2026-11-04 ohne die Zeile zum Stand unter den Angaben: sie
       sagte, was die Ueberschrift des Kastens sagt (Nico). */
    expect(seite).not.toContain("Solange oben etwas fehlt, gibt es kein Ergebnis zum Freigeben.");
  });
});

describe("Ehrliche Saetze zu ungeprueften Rechnungen (Notizen 4 und 5)", () => {
  it("keine_rechnung sagt „geprüfte“, in beiden Uebersetzungen", () => {
    expect(hindernisText({ art: "keine_rechnung" })).toBe("Noch keine geprüfte Rechnung in diesem Zeitraum.");
    expect(serverhindernisText({ art: "keine_rechnung" })).toBe("Noch keine geprüfte Rechnung in diesem Zeitraum.");
  });

  it("mit dem Weg „Rechnungen prüfen“ zur Sammelpruefung des Objekts", () => {
    const html = renderToStaticMarkup(createElement(Hinderniswege, {
      abrechnungId: "o1:2025", befunde: [{ art: "keine_rechnung" }], texte: ["Satz"], onErledigt: () => undefined,
    }));
    expect(html).toContain("Rechnungen prüfen");
    expect(html).toContain('href="/belege/pruefen?objekt=o1');
    expect(rechnungenPruefenPfad("o 1")).toBe("/belege/pruefen?objekt=o%201");
  });

  it("die Kosten-Karte sagt „ohne geprüfte Rechnung“, in Ein- und Mehrzahl", () => {
    expect(ohneGepruefteRechnung(1)).toBe("1 Kostenart ohne geprüfte Rechnung");
    expect(ohneGepruefteRechnung(23)).toBe("23 Kostenarten ohne geprüfte Rechnung");
    /* Seit dem 2026-11-05 nicht mehr als eigene Zeile: die Fragen zu den
       Kosten stehen in einer (kostenfragen). */
    expect(seite).not.toContain("titel={ohneGepruefteRechnung(");
    expect(seite).not.toMatch(/Kostenarten"\} ohne Rechnung/);
  });
});

describe("Leiste ueber dem Dokument bleibt in ihrer Karte (Notiz 7)", () => {
  it("misst ihre eigene Breite und laesst die Aussenspalten schrumpfen", () => {
    expect(blatt).toContain('<div className="@container">');
    expect(blatt).toContain("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
  });
  it("„Dokument vergrößern“ einzeilig, bei Platzmangel nur das Zeichen mit Namen", () => {
    expect(blatt).toContain('className="whitespace-nowrap @max-[34rem]:px-a2"');
    expect(blatt).toContain('aria-label={fokus ? "Normale Ansicht" : "Dokument vergrößern"}');
    expect(blatt).toContain('<span aria-hidden="true" className="@max-[34rem]:sr-only">');
  });
});

describe("Pruefseite einer Messdienstabrechnung (Notiz 8)", () => {
  it("ein Feld ohne Stelle leert die Markierung, auch jede Zelle einer Position", () => {
    expect(maske).toContain("if (!rahmen.some((r) => r.schluessel === schluessel)) return leert;");
    expect(maske).toMatch(/const leert = \{\s*onMouseEnter: \(\) => setAktiverRahmen\(null\),\s*onFocus: \(\) => setAktiverRahmen\(null\),/);
    expect(maske).toContain('a.k.startsWith("position.") ? positionsstelle(a.k) : verbunden(a.k)');
  });

  it("die Kostenzeilen des Messdienstes bekommen ihren Rahmen erst ueber den Server", () => {
    /* Bis #1407 sagte der Server nicht, welche Position zu welchem
       `gesamtkosten.N` gehoert, und es gab keinen Rahmen. Seitdem nennt er
       ihn je Zeile (`fundstelle_schluessel`, lib/belegvorbelegung.ts); die
       Position zeigt nur auf diesen, geraten wird nichts
       (messdienst-rahmen-1407.test.ts). */
    const f = { seite: 1, kasten: { x: 0, y: 0, b: 1, h: 1 }, sicherheit: 0.9 } as never;
    const r = rechnungsrahmen({ lieferant: f, "gesamtkosten.1": f, "einheitsbetrag.2": f });
    expect(r.map((x) => x.schluessel)).toEqual(["lieferant", "gesamtkosten.1", "einheitsbetrag.2"]);
  });

  it("Rechnungsdatum: „nicht gelesen“ statt „nicht gefunden“, nur beim Messdienst", () => {
    expect(renderToStaticMarkup(createElement(Pruefpille, { art: "nicht_gelesen" }))).toContain("nicht gelesen");
    expect(maske).toContain('const istMessdienst = beleg ? geltendeArt(beleg) === "messdienstabrechnung" : false;');
    /* Seit dem 2026-10-30 nicht mehr an der Rechnungsnummer (Nico): eine
       Abrechnung fuer Heizung und Wasser traegt meist keine. */
    expect(maske).toContain('if (a.k !== "rechnungsdatum") return false;');
    expect(maske).not.toContain('a.k !== "rechnungsnummer" && a.k !== "rechnungsdatum"');
    expect(maske).toContain('return zustandVon(a.k, a.wert) === "nicht_gefunden";');
    /* Das Feld bleibt ein Feld: es geht nur die Pille, keine Sperre. */
    expect(maske).not.toMatch(/ungelesen[^\n]*(readOnly|disabled)/);
  });
});
