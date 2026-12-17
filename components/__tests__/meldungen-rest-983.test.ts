import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { hinweisartVon, stufeVon, wiederholbar } from "@/app/anbindung/meldung";
import { OHNE_ZUORDNUNG_GRUND } from "@/app/einrichtung/upload/mietvertraege/pruefen/ordnung";
import { satzZu } from "@/lib/meldungen";

/* ===========================================================================
   Issue #983, Rest, und #904, Notiz 4.

   „Wiederholen“ faellt nur bei `voruebergehend === false` weg (Nicos Regel
   vom 2026-10-12, von Lasse angenommen). Die Farbe einer Absage folgt der
   Stufe ihrer Kennung (ADR 0334, Punkt 2; ADR 0307). Der Nachbau baut die
   Absagen, die der Server schon mit Kennung schickt, aus dem Katalog.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const serverfehler = (voruebergehend: unknown) =>
  new ApiFehler("serverfehler", "Beim Server ist etwas schiefgegangen, nicht bei Ihren Angaben.", undefined, undefined, { code: "serverfehler", voruebergehend });

describe("Wiederholen", () => {
  it("fällt nur weg, wenn der Server sagt, dass ein neuer Versuch nicht hilft", () => {
    expect(wiederholbar(serverfehler(false))).toBe(false);
  });
  it("bleibt bei true, null und ohne das Feld", () => {
    expect(wiederholbar(serverfehler(true))).toBe(true);
    expect(wiederholbar(serverfehler(null))).toBe(true);
    expect(wiederholbar(new ApiFehler("serverfehler", "x"))).toBe(true);
  });
  it("bleibt ohne Antwort und bei einem 504 ohne Rumpf", () => {
    expect(wiederholbar(new ApiFehler("netz_nicht_erreichbar", "Der Server ist gerade nicht erreichbar."))).toBe(true);
    expect(wiederholbar(new ApiFehler("http_504", "x", undefined, undefined, null))).toBe(true);
    expect(wiederholbar(new Error("kaputt"))).toBe(true);
  });

  /* Ohne anderen Weg bleibt „Wiederholen“ immer (ADR 0334, Punkt 5): dort
     sperrt der Ladefehler „Weiter“, oder „Weiter“ uebersprange die Aufgabe
     der Seite. */
  it.each([
    "../../app/einrichtung/upload/mietvertraege/page.tsx",
    "../../app/einrichtung/upload/abrechnung/page.tsx",
  ])("%s behält „Wiederholen“, weil „Weiter“ ohne Stand gesperrt ist", (pfad) => {
    const q = lies(pfad);
    expect(q).toContain("<Ladefehler text={fehler} onErneut={laden} />");
    expect(q).toContain("disabled={laeuft || stand === null}");
  });
  it.each([
    "../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx",
    "../../app/einrichtung/upload/abrechnung/pruefen/page.tsx",
    "../../app/einrichtung/upload/abrechnung/umlage/page.tsx",
  ])("%s behält „Wiederholen“, weil „Weiter“ die Aufgabe überspränge", (pfad) => {
    const q = lies(pfad);
    expect(q).toContain("<Ladefehler text={fehler} onErneut={laden} />");
    expect(q).not.toMatch(/[wW]iederholbar|erneut\}/);
  });
  it("niemand bekommt mehr `erneut` aus dem Upload", () => {
    expect(lies("../upload.tsx")).not.toMatch(/erneut:|[wW]iederholbar/);
  });
  it.each([
    "../../app/einrichtung/abschluss/page.tsx",
    "../../app/einrichtung/objekt/page.tsx",
    "../../app/einrichtung/upload/objekte/page.tsx",
    "../mietverhaeltnisse-erfassung.tsx",
  ])("%s behält „Wiederholen“ ohne Bedingung", (pfad) => {
    const q = lies(pfad);
    expect(q).toContain("Wiederholen");
    expect(q).not.toMatch(/[wW]iederholbar/);
  });

  it("die Prüfseiten sagen bei einem Ladefehler nicht, es liege nichts da", () => {
    expect(lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx")).toContain(") : vertraege.length === 0 && !fehler ? (");
    expect(lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx")).toContain(") : blaetter.length === 0 && !fehler ? (");
  });
  it("das Nachladen im Takt räumt einen überholten Ladefehler weg", () => {
    expect(lies("../upload.tsx")).toMatch(/if \(takt === 0\) return;[\s\S]{0,200}setStand\(s\);[\s\S]{0,250}setFehler\(null\);/);
  });

  it("die Startseite behält den Knopf und lässt bei `false` nur „gerade“ weg", () => {
    const q = lies("../../app/page.tsx");
    expect(q).not.toContain("{gescheitert.wiederholbar ? (");
    expect(q).toContain('? "Der Stand Ihrer Einrichtung ließ sich gerade nicht laden."');
    expect(q).toContain(': "Der Stand Ihrer Einrichtung ließ sich nicht laden."');
    expect(q).not.toContain(">Es ist nichts verloren gegangen.");
    expect(q).not.toContain("Bitte versuchen Sie es gleich noch einmal.</p>");
  });
});

describe("Die Stufe nach der Kennung", () => {
  const mitKennung = (kennung: string) =>
    new ApiFehler("bereits_bestaetigt", "x", undefined, undefined, { code: "bereits_bestaetigt", kennung, werte: {} });

  it("liest die Stufe aus dem Katalog", () => {
    expect(stufeVon(mitKennung("schreiben_schon_angewendet"))).toBe("zur_kenntnis");
    expect(stufeVon(mitKennung("angabe_fehlt"))).toBe("haelt_an");
  });
  it("nichts ohne Kennung oder mit einer unbekannten", () => {
    expect(stufeVon(new ApiFehler("x", "y"))).toBeNull();
    expect(stufeVon(mitKennung("gibt_es_nicht"))).toBeNull();
    expect(stufeVon(mitKennung("toString"))).toBeNull();
  });
  it("zur Kenntnis neutral, was anhält rot, sonst die Art der Stelle", () => {
    expect(hinweisartVon(mitKennung("schreiben_ohne_anpassung_erledigt"))).toBe("neutral");
    expect(hinweisartVon(mitKennung("gibt_es_nicht_mehr"))).toBe("neutral");
    expect(hinweisartVon(mitKennung("noch_nicht_uebernommen"))).toBe("fehler");
    expect(hinweisartVon(new ApiFehler("x", "y"))).toBe("fehler");
    expect(hinweisartVon(new Error("z"), "neutral")).toBe("neutral");
  });
  it("die Prüfung des Schreibens setzt die Art danach", () => {
    const q = lies("../anpassungspruefung.tsx");
    expect(q).toContain("<Hinweis art={fehlerart} className=\"mb-a4\">");
    /* Laden des Vorschlags, Anwenden, Archivieren. */
    expect(q.match(/setFehlerart\(hinweisartVon\(f\)\)/g)).toHaveLength(3);
  });
  it("auch der Ladefehler des Vorschlags setzt die Art, nicht nur das Anwenden", () => {
    const q = lies("../anpassungspruefung.tsx");
    expect(q).toMatch(/setFehlerart\(hinweisartVon\(f\)\);\s+setFehler\(f instanceof ApiFehler \? f\.message : "Der Vorschlag konnte nicht geladen werden\."\);/);
  });
});

describe("Der Nachbau folgt dem Katalog", () => {
  const mock = lies("../../app/anbindung/mock.ts");
  it("baut seine Absagen mit satzZu", () => {
    expect(mock).toContain("const meldung = satzZu(kennung, werte);");
  });
  it("kein eigener Satz mehr für ein Dokument oder Objekt, das es nicht gibt", () => {
    expect(mock).not.toContain('"Zu diesem Beleg gibt es nichts."');
    expect(mock).not.toContain('ApiFehler("objekt_nicht_gefunden", "Dieses Objekt gibt es nicht.")');
    expect(mock).not.toContain('ApiFehler("beleg_nicht_gefunden", "Dieses Dokument gibt es nicht.")');
  });
  it("beim Verbinden ohne Kennung, wie am Server", () => {
    expect(mock).toContain('if (!kopf || !zweiter) throw new ApiFehler("beleg_nicht_gefunden", "Zu einem der beiden Dokumente gibt es nichts.");');
  });
  it("beim Berichtigen getrennt: Dokument fehlt, oder nur die Übernahme", () => {
    expect(mock).toContain('if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });');
    expect(mock).toContain('if (!bisher) throw absage("zustand_unmoeglich", "noch_nicht_uebernommen", { gegenstand: "abrechnung" });');
    expect(mock).toContain('absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" })');
  });
  it("das Schreiben unterscheidet wie der Server", () => {
    expect(mock).toContain('absage("bereits_bestaetigt", "schreiben_schon_angewendet", {})');
    expect(mock).toContain('absage("bereits_bestaetigt", "schreiben_ohne_anpassung_erledigt", {})');
    expect(mock).not.toContain("oder es ist geprüft ohne Stufe erledigt.");
  });
  it("die Frage und die Abrechnung", () => {
    expect(mock).toContain('absage("zustand_unmoeglich", "frage_erledigt", {})');
    expect(mock).toContain('absage("zustand_unmoeglich", "noch_nicht_uebernommen", { gegenstand: "abrechnung" })');
    expect(satzZu("noch_nicht_uebernommen", { gegenstand: "abrechnung" })).toBe("Diese Abrechnung ist noch nicht übernommen.");
  });
});

describe("Prüfseite der Mietverträge (#904, Notiz 4)", () => {
  it("ein unlesbares Dokument ohne Platzhalter", () => {
    expect(OHNE_ZUORDNUNG_GRUND.nicht_lesbar).toBe("Dieses Dokument ließ sich nicht lesen.");
    expect(lies("../../app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts")).not.toContain("PLATZHALTER");
  });
  it("„noch nicht gelesen“ bleibt, solange der Server es schickt", () => {
    expect(OHNE_ZUORDNUNG_GRUND.nicht_gelesen).toBe("Noch nicht gelesen.");
  });
});

describe("Knopfregeln in der Arbeitsweise", () => {
  it("stehen dort, mit der Regel zu `voruebergehend`", () => {
    const a = lies("../../docs/oberflaeche/ARBEITSWEISE.md");
    expect(a).toContain("**Knöpfe an Meldungen**");
    expect(a).toContain("**„Wiederholen\" fällt nur weg, wenn der Server `voruebergehend: false`");
    expect(a).toContain("**Ausnahme: eine Seite, die nicht geladen hat und keinen anderen Weg");
    expect(a).toContain("**Ein „Weiter“, das die Aufgabe der\n  Seite überspringt, zählt auch nicht**");
    expect(a).toContain("**Heute gilt das erst an einer Stelle**, der Prüfung eines Schreibens");
  });
});
