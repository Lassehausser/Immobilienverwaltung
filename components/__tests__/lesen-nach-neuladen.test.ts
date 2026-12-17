import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #311, ADR 0311: Der Server liest eine abgeschickte Station weiter,
   auch nach dem Neuladen. Die Seite beobachtet sie dann wieder, und wartet
   ein Blatt auf einen weiteren Versuch, nennt die Leiste die Uhrzeit.
   Beide ziehen React herein; geprueft wird an der Quelle.
   =========================================================================== */

const vorgang = readFileSync(new URL("../lesevorgang.tsx", import.meta.url), "utf8");
const leiste = readFileSync(new URL("../leseleiste.tsx", import.meta.url), "utf8");

describe("Lesen nach dem Neuladen", () => {
  it("fragt beim Laden einmal den Lesestand ab, nur gegen den Server", () => {
    expect(vorgang).toContain('if (!amServer("uploadLesestand")) return;');
    expect(vorgang).toContain("beobachte(s.stufe, s.offene_blaetter.map((b) => b.beleg_id), true);");
  });

  it("nimmt nur Stationen auf, an denen der Server liest oder wiederholt", () => {
    expect(vorgang).toContain("if (s.fertig || s.wird_gelesen + s.gescheitert === 0) continue;");
  });

  it("meldet sich nach dem Neuladen nicht noch einmal in der Mitte", () => {
    expect(leiste).toContain("if (laeuft && !wiederaufgenommen) setMitte(true);");
  });
});

describe("Der Satz beim Warten", () => {
  /* Seit dem 2026-10-10 in jedem Zustand: der Server schickt den Zeitpunkt,
     waehrend das Blatt als `wird_gelesen` gefuehrt wird (#944). */
  it("nimmt den fruehesten naechsten Versuch eines wartenden Blatts", () => {
    expect(vorgang).toContain("if (!b.naechster_versuch) continue;");
  });

  it("nennt die Uhrzeit vom Server und rechnet keine Sekunden aus", () => {
    expect(leiste).toContain("Wir versuchen es um ${uhrzeit(naechsterVersuch)} Uhr noch einmal.");
    expect(leiste).not.toContain("Date.now()");
  });
});
