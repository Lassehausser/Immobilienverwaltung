import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { angehaengtSatz } from "../fehlende-seite";

/* #1464, ADR 0446 (Server mit #1470): eine fehlende Seite am Dokument
   nachreichen. Entwurf von Nico am 2026-10-30: kein gelber Kasten, sondern
   eine ruhige Zeile ueber den Angaben, und danach an derselben Stelle nur
   „Seite 4 ist angehängt.“ */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Seite nachreichen", () => {
  it("der Satz nennt die Stelle des neuen Blattes in der Reihe des Servers", () => {
    expect(angehaengtSatz({ blaetter: ["k", "a", "b", "neu"], beleg_id: "neu" })).toBe("Seite 4 ist angehängt.");
    expect(angehaengtSatz({ blaetter: ["k"], beleg_id: "fremd" })).toBe("Die Seite ist angehängt.");
  });

  it("die Zeile ist kein Kasten, und weggeklickt merkt es sich der Server", () => {
    const q = lies("../fehlende-seite.tsx");
    expect(q).not.toContain("<Hinweis");
    expect(q).toContain("api().belegFehlendeSeiteWegklicken(belegId, weg.schluessel)");
    expect(q).toContain('aria-label="Hinweis wegklicken"');
    /* Sagt der Server `nachzulesen`, wird am Kopf gelesen, wie nach dem Zusammenfuegen. */
    expect(q).toContain("if (r.nachzulesen) {");
    expect(q).toContain("api().belegAuslesen(r.kopf_id)");
  });

  it("die Anbindung ruft die fünf Wege des Servers", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain("sendeDatei<SeiteNachgereicht>(pfad(ZUGANG.belegNachreichen, { id }), formular)");
    expect(http).toContain("pfad(ZUGANG.belegFehlendeSeite, { id })");
    expect(http).toContain('pfad(ZUGANG.belegFehlendeSeiteWegklicken, { id }), { methode: "POST", koerper: { schluessel } }');
    expect(http).toContain("pfad(ZUGANG.belegRechnungsnachtrag, { id })");
    expect(http).toContain('pfad(ZUGANG.belegRechnungsnachtragErledigen, { id }), { methode: "POST" }');
  });

  it("Dokumentseite: die Zeile über den Angaben, der Knopf neben „entfernen“", () => {
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(d).toContain("<FehlendeSeiteZeile");
    /* Vor der Uebernahme eines Vertrags nennt sein Pruefbildschirm die Luecke. */
    expect(d).toContain("(!vertragOffen || nachgereicht)");
    /* Seit dem 2026-11-02 hinter „Weitere“ (Testlauf, Notiz 4). */
    expect(d).toContain('abgleichZeigtBlatt || vertragOffen || !nachreichen ? null : <span key="nachreichen" className="contents">{nachreichen}</span>');
  });

  it("Prüfbildschirm: „Seite nachreichen“ am Hinweis „Seiten“", () => {
    const p = lies("../pruefbildschirm.tsx");
    expect(p).toContain('{b.feld === "seiten" ? nachreichen : null}');
    expect(p).toContain("nachreichen={<SeiteNachreichen belegId={beleg.id}");
  });

  it("Rechnung: Neues steht mit „prüfen“ im Formular, gespeichert wird mit „Speichern“", () => {
    const m = lies("../rechnungsmaske.tsx");
    expect(m).toContain('if (nachtragNeu.has(k) && !angefasst.has(k)) return "schwach";');
    expect(m).toContain("api().belegRechnungsnachtragErledigen(n.kopf_id)");
    expect(m).toContain("<SeiteNachreichen belegId={beleg.id} onNachgereicht={wennNachgereicht} />");
    /* Regel 9: kein eigenes Haekchen, bestaetigt wird mit „Speichern“. */
    expect(m.slice(m.indexOf("function nachtragAnsehen"), m.indexOf("async function nachtragLiegenLassen"))).not.toContain("Kontrollkaestchen");
  });
});
