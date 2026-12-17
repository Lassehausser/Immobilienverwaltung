import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* ===========================================================================
   #1641 (ADR 0492, Punkte 4 und 11): Der Server misst Lieferant,
   Positionsbetraege und Leistungszeitraum auch ueber eine zweite Stelle auf
   dem Blatt. Was er so klar findet, nennt er in `zweite_quelle`; was trotz
   klarer Fundstelle nicht klar ist (Bildrand, abgeschnittene Seite), in
   `nicht_klar`. Die Maske folgt ihm, gleich was die Fundstelle sagt.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const zustand = maske.slice(maske.indexOf("function serverschluessel("), maske.indexOf("/* Ein Betrag je Einheit des Messdienstes"));

describe("Urteil des Servers in der Rechnungsmaske", () => {
  it("nicht klar geht vor, dann die zweite Quelle, beide vor der Fundstelle", () => {
    const nicht = zustand.indexOf("nichtKlar.has(amServer)) return \"schwach\"");
    const zweite = zustand.indexOf("zweiteQuelle.has(amServer)) return \"klar\"");
    expect(nicht).toBeGreaterThan(0);
    expect(zweite).toBeGreaterThan(nicht);
    expect(zweite).toBeLessThan(zustand.indexOf("const pos = /^position"));
  });

  it("eine Position heisst am Server nach ihrer Nummer in der Vorbelegung", () => {
    expect(zustand).toContain("return `position.${p.nummer}.${teil[2]}`;");
    expect(maske).toContain("positionAusEntwurf(pos, v.zeilen[i], v.zeilen[i]?.stelle ?? i + 1)).map(mitNummer)");
    expect(maske).toContain("const ps = zeilen ? gelesen.map(mitNummer) : gelesen;");
  });

  it("ein geaenderter Betrag und eine Position ohne Nummer haben kein Urteil des Servers", () => {
    expect(zustand).toContain("if (p?.nummer === undefined) return null;");
    expect(zustand).toContain('if (teil[2] === "betrag" && !betragUnveraendert(p)) return null;');
  });

  it("der Zeitraum aus dem Kopf misst an leistungszeitraum", () => {
    expect(maske).toContain('...(zeile?.zeitraum_aus === "kopf" ? { zeitraumAusKopf: true } : {})');
    expect(zustand).toContain('if (teil[2] === "zeitraum" && p?.zeitraumAusKopf) return zustandAus(wert, fundstellen.leistungszeitraum ?? null);');
  });

  it("beide Listen kommen aus jeder Vorbelegung", () => {
    expect(maske.match(/setZweiteQuelle\(new Set\((v|stand\.vorbelegung)\.zweite_quelle \?\? \[\]\)\)/g)?.length).toBe(2);
    expect(maske.match(/setNichtKlar\(new Set\((v|stand\.vorbelegung)\.nicht_klar \?\? \[\]\)\)/g)?.length).toBe(2);
  });
});

describe("Nachbau", () => {
  it("kennt eine Rechnung mit zweiter Quelle, Summe und Kopfzeitraum", () => {
    const quelle = readFileSync(new URL("../../app/anbindung/mock.ts", import.meta.url), "utf8");
    expect(quelle).toContain('zweite_quelle: ["lieferant", "position.1.betrag"]');
    expect(quelle).toContain('nicht_klar: ["position.2.betrag"]');
    expect(quelle).toContain('"zwischensumme.1": stelle("kaltmiete", 0.97)');
    expect(quelle).toContain('summe: 1, zeitraum_aus: "kopf" as const');
  });
});
