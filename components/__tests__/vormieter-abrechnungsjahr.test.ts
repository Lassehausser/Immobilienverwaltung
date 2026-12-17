import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Serverhindernis } from "@/lib/vertrag";
import { Auszugsfrage } from "../hinderniswege";
import { ENDE_VORLAEUFIG, Vorauszahlungshinweis, endeIstVorlaeufig } from "../mietverhaeltnisse-erfassung";
import { abrechnungsjahrHerkunft, abrechnungsjahrWiderspruch } from "@/app/texte/abrechnungsjahr";

/* ===========================================================================
   Issue #913 (ADR 0336) und #919 (ADR 0335): was die Oberflaeche zu Lasses
   Server aus #980 zeigt. Der Vormieter mit vorlaeufigem Ende, die Frage nach
   seinem Auszugstag, das Abrechnungsjahr aus den eigenen Abrechnungen, der
   Vergleich der Vorauszahlung und die Personen der Einheit.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Auszugstag eines Vormieters (#913)", () => {
  const h: Extract<Serverhindernis, { art: "auszug_vorlaeufig" }> = {
    art: "auszug_vorlaeufig", mietverhaeltnis: "mv-1", ende_spaetestens: "2025-06-30", einzug_nachfolger: "2025-07-01",
  };
  const html = renderToStaticMarkup(createElement(Auszugsfrage, {
    h, mv: { id: "mv-1", einheit_bezeichnung: "EG links", bezeichnung: "EG links", beginn: "2019-03-01" }, onErledigt: () => {},
  }));
  it("fragt den Tag zwischen Einzug und vorlaeufigem Ende", () => {
    expect(html).toContain('type="date"');
    expect(html).toContain('min="2019-03-01"');
    expect(html).toContain('max="2025-06-30"');
    /* Seit ADR 0474 im Infoknopf am Feld, nicht als Satz darunter. */
    expect(html).not.toContain("text-klein text-text/60\">Spätestens");
  });
  it("belegt den Einzug des Nachmieters nie vor", () => {
    expect(html).toContain('value=""');
    expect(html).not.toContain('value="2025-07-01"');
    expect(html).not.toContain('value="2025-06-30"');
  });
  it("ueber den eigenen Weg des Servers", () => {
    expect(lies("../hinderniswege.tsx")).toContain("api().auszugNachtragen(h.mietverhaeltnis, { auszug: tag })");
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.auszugNachtragen, { id: mietverhaeltnisId })");
  });
  it("das Ende heisst vorlaeufig, solange es der Tag vom Server ist", () => {
    expect(endeIstVorlaeufig({ ende: "2025-06-30", endeVorlaeufig: "2025-06-30" })).toBe(true);
    expect(endeIstVorlaeufig({ ende: "2025-05-15", endeVorlaeufig: "2025-06-30" })).toBe(false);
    expect(endeIstVorlaeufig({ ende: "2025-06-30" })).toBe(false);
    expect(ENDE_VORLAEUFIG).toContain("Vorläufig");
  });
  it("der Nachbau rechnet mit der Grenze des Hauses", () => {
    const mock = lies("../../app/anbindung/mock.ts");
    expect(mock).toContain('haus.wirtschaftsjahr_herkunft === "abrechnung" || haus.wirtschaftsjahr_herkunft === "hand"');
    expect(mock).toContain("return beginnIn(laufend - 1);");
    expect(mock).not.toContain("const stichtag = () =>");
  });
});

describe("Abrechnungsjahr und Vorauszahlung (#919)", () => {
  it("nennt die Herkunft nur, wenn sie aus den Abrechnungen stammt", () => {
    expect(abrechnungsjahrHerkunft({ wirtschaftsjahr_herkunft: "abrechnung" })).toBe("aus Ihren Abrechnungen");
    expect(abrechnungsjahrHerkunft({ wirtschaftsjahr_herkunft: "hand" })).toBe("");
    expect(abrechnungsjahrHerkunft({})).toBe("");
  });
  it("nennt beide Zeitraeume beim Widerspruch", () => {
    const satz = abrechnungsjahrWiderspruch({ wirtschaftsjahr_widerspruch: [{ von: "2023-01-01", bis: "2023-12-31" }, { von: "2023-07-01", bis: "2024-06-30" }] });
    expect(satz).toContain("01.01.2023 bis 31.12.2023 und 01.07.2023 bis 30.06.2024");
    /* Zwei Saetze, ohne „Bitte“ (ADR 0334, Punkt 4). */
    expect(satz).toBe("Zwei Ihrer Abrechnungen beginnen verschieden: 01.01.2023 bis 31.12.2023 und 01.07.2023 bis 30.06.2024. Tragen Sie den Beginn deshalb selbst ein.");
    expect(abrechnungsjahrWiderspruch({ wirtschaftsjahr_widerspruch: null })).toBeNull();
  });
  it("zeigt am Abschluss und am Objekt die Herkunft", () => {
    expect(lies("../../app/einrichtung/abschluss/page.tsx")).toContain("abrechnungsjahrHerkunft(objekt)");
    expect(lies("../objekt-uebersicht.tsx")).toContain("fehlt={abrechnungsjahrWiderspruch(o)}");
  });
  it("der Vergleich der Vorauszahlung nennt beide Summen und den Weg zur Abrechnung", () => {
    const html = renderToStaticMarkup(createElement(Vorauszahlungshinweis, {
      v: { beleg_id: "b-9", von: "2024-01-01", bis: "2024-12-31", abrechnung_cent: 180000, eingetragen_cent: 150000 },
    }));
    expect(html).toContain("1.800,00 EUR");
    expect(html).toContain("1.500,00 EUR");
    expect(html).toContain('href="/dokumente/b-9"');
    expect(renderToStaticMarkup(createElement(Vorauszahlungshinweis, { v: null }))).toBe("");
  });
  it("steht unter der Vorauszahlung, in beiden Formularen und in der Uebersicht", () => {
    expect(lies("../mietverhaeltnisse-erfassung.tsx").match(/<Vorauszahlungshinweis v=\{m\.vorauszahlungVergleich \?\? null\} \/>/g)?.length).toBe(3);
  });
  it("die Personen der Einheit stehen neben denen des Objekts, aufs Jahr gerechnet", () => {
    const q = lies("../abrechnungspruefung.tsx");
    expect(q).toContain('schluessel: "personen_einheit", beschriftung: "Personen der Einheit", wert: (v) => v.personen_einheit_hundertstel ?? null');
    expect(q).toContain('.filter((z) => z.schluessel !== "personen_einheit" || z.wert(vorschlag) !== null)');
    expect(q).toContain("Aufs Jahr gerechnet");
  });
});
