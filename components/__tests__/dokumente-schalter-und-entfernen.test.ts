import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Wunsch von Nico am 2026-10-07, an zwei Bildschirmfotos:

   - Dokumentenliste: die beiden Saetze ueber der Liste ("3 Rechnungen sind
     noch zu prüfen. Was nicht klar gelesen ist, …") sahen aus wie verirrter
     Fliesstext. Seitdem stehen beide Zahlen in der Schalterreihe. "zu prüfen"
     oeffnet gleich die Pruefung der Reihe nach, "nicht übernommen" filtert.
   - Rechnungs- und Dokumentseite: "entfernen" stand unten am Seitenrand und
     gehoerte zu keiner Spalte. Seitdem am Ende der Angaben.

   Die Seiten ziehen React und Next herein; geprueft wird an der Quelle.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Dokumentenliste: die offenen Zahlen in der Schalterreihe", () => {
  const seite = lies("../../app/(anwendung)/dokumente/page.tsx");

  it("keine Saetze mehr ueber der Liste", () => {
    expect(seite).not.toContain("Was nicht klar gelesen ist, geht erst geprüft in die Abrechnung.");
    expect(seite).not.toContain("Bis dahin fehlen der Abrechnung ihre Mieter oder Kosten.");
    expect(seite).not.toContain("Alle der Reihe nach prüfen");
  });

  /* Seit dem 2026-10-28 ein Filter mit „Alle prüfen“ darueber (Nico);
     bis dahin fuehrte die Zahl gleich in die Sammelpruefung (#793). */
  /* Seit #1197 (Entwurf B) fassen „offen“ und die Auswahl der Art die
     beiden Schalter „zu prüfen“ und „nicht übernommen“ zusammen. */
  it("\"offen\" filtert die Liste, darueber „Alle Rechnungen prüfen“", () => {
    expect(seite).toContain('<Schalterknopf an={stand === "offen"} onClick={() => waehle(schalter, "offen")} text="offen" n={offen} stand />');
    expect(seite).toContain("return rechnungOffen(b) || zuPruefen(b);");
    expect(seite).toContain('href={`/belege/pruefen?von=dokumente&${objektFilter ? `objekt=${encodeURIComponent(objektFilter)}` : "alle=1"}`}');
  });

  /* #1610, Notiz 21: „offen“ wirkte durch Rand und Schrift in Taupe
     gewaehlt, im Dunkeln sahen beide Staende gleich aus. */
  it("gewaehlt ist eindeutig: eigene Flaeche und Haken, Taupe nur an der Zahl", () => {
    expect(seite).toContain('(an ? "bg-schalter-an text-schalter-an-text" : "bg-nebenknopf text-nebenknopf-text hover:bg-nebenknopf-hover")');
    expect(seite).toContain("{an ? <IconHaken groesse={14} /> : null}");
    expect(seite).not.toContain("border border-taupe");
    const css = lies("../../app/globals.css");
    const werte = [...css.matchAll(/--color-schalter-an: (#[0-9a-f]+);/g)].map((m) => m[1]);
    const neben = [...css.matchAll(/--color-nebenknopf: ([^;]+);/g)].map((m) => m[1]);
    expect(werte).toHaveLength(2);
    /* Im Dunkeln (zweiter Wert) nicht derselbe Ton wie der Nebenknopf. */
    expect(werte[1]).not.toBe(neben[1]);
  });

  it("der Stand steht in der Adresse, alte Adressen gelten weiter", () => {
    expect(seite).toContain('else u.searchParams.set("stand", st);');
    expect(seite).toContain('if (a === "zu-pruefen") return "rechnung";');
    expect(seite).toContain('if (a === "nicht-uebernommen") return "alle";');
  });
});

describe("Entfernen am Ende der Angaben", () => {
  /* Die Rechnungsseite ist seit dem 2026-10-13 umgezogen: der Knopf steht
     oben unter dem Kopf (#1037). Geprueft in doppel-sichtbar.test.ts. */

  it("Dokumentseite: unter den uebernommenen Angaben, unten nur ohne sie", () => {
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    /* Seit ADR 0435 (#1379) steht der Nachtrag davor, seit #1464
       „Seite nachreichen“ in derselben Zeile. */
    expect(d).toContain('fuss={<>{nachtragKarte}<div className="flex flex-wrap items-start gap-x-a5">{nachreichen}{entfernen}</div></>}');
    /* Seit dem 2026-11-02 hinter „Weitere“ (Testlauf, Notiz 4). */
    expect(d).toContain('abgleichZeigtBlatt || !entfernen ? null : <span key="entfernen" className="contents">{entfernen}</span>');
    expect(lies("../feldabgleich.tsx")).toContain('{fuss ? <div className="mt-a4">{fuss}</div> : null}');
  });
});

describe("Entfernen mit Muelleimer", () => {
  it("der Knopf traegt das Zeichen vor dem Wort", () => {
    expect(lies("../dokument-entfernen.tsx")).toMatch(/<IconMuelleimer groesse=\{14\} className="relative -top-\[0\.5px\]" \/>\n\s*\{was\} entfernen/);
  });

  it("der Knopf bleibt stehen, die Rueckfrage bricht darunter um", () => {
    const e = lies("../dokument-entfernen.tsx");
    /* Seit ADR 0330 steht ohne Rueckfrage nur der Knopf, bei einem Fehler
       der Satz darunter. */
    expect(e).toContain("if (!fragt) {\n    /* Ohne Rueckfrage steht ein Fehler direkt unter dem Knopf. */");
    expect(e.match(/\{knopf\}\n\s*<Hinweis[^>]*basis-full/g)).toHaveLength(2);
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    /* Seit dem 2026-11-02 hinter „Weitere“ (Testlauf, Notiz 4). */
    expect(d).toContain('<div className="flex basis-full flex-wrap items-center justify-end gap-a3">{weitereKnoepfe}</div>');
    expect(d).toContain('art="still" className="mr-auto"');
  });

  it("nach dem Entfernen auf einer Pruefkarte geht es zur Liste", () => {
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(d.match(/onEntfernt=\{nachAenderung\}/g)).toHaveLength(2);
    /* Seit ADR 0504 mit Rueckziel dorthin, sonst zur Liste. */
    expect(d).toContain('if (belege && !belege.some((b) => b.id === id)) {\n      nachSpeichern("/dokumente");');
  });
});

describe("Uebersicht einer geprueften Rechnung mit Luecke", () => {
  const m = lies("../rechnungsmaske.tsx");
  it("die Pflichtangaben aus belegOffen() tragen pflicht", () => {
    for (const k of ["objekt", "lieferant", "bruttobetrag"]) {
      expect(m).toMatch(new RegExp(`\\{ k: "${k}", [^\\n]*pflicht: true \\}`));
    }
    /* Das Datum nur, wenn das Blatt keine Aufstellung ist (#1376, ADR 0429). */
    expect(m).toMatch(/\{ k: "rechnungsdatum", [^\n]*pflicht: !aufstellung \}/);
    expect(m).not.toMatch(/\{ k: "rechnungsnummer", [^\n]*pflicht: true/);
  });
  it("fehlt eine, steht darunter \"prüfen\" wie im Formular", () => {
    expect(m).toContain('{z.pflicht ? (\n                  <div className="pt-a2">\n                    <Lesemarke zustand="schwach"');
  });
});
