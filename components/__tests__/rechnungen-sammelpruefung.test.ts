import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #579, Schritt 2 nach ADR 0292: die Rechnungsmaske als Baustein und
   der Sammel-Pruefbildschirm "Alle Rechnungen abarbeiten".
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Rechnungsmaske als Baustein", () => {
  it("die Seite ruft nur den Baustein", () => {
    const seite = lies("../../app/(anwendung)/belege/[id]/page.tsx");
    expect(seite).toContain("<Rechnungsmaske id={decodeURIComponent(roh)} />");
  });
  it("meldet das Speichern dem Sammel-Pruefbildschirm", () => {
    const maske = lies("../rechnungsmaske.tsx");
    expect(maske).toContain("onGespeichert?.(gespeichert.beleg, false, aufstellung, gespeichert);");
    expect(maske).toContain("{eingebettet ? null : (");
  });
});

describe("Sammel-Pruefbildschirm", () => {
  const seite = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
  it("fragt zuerst alle oder bestimmte Objekte", () => {
    expect(seite).toContain('titel="Alle Objekte"');
    expect(seite).toContain('titel="Nur bestimmte"');
  });
  /* Seit ADR 0477 (#1605; Lasse, Frage 21) umgekehrt: bis zum 2026-11-09
     standen die Rechnungen ohne Objekt am Ende, bei bestimmten Objekten
     unter dem letzten (#579, Entscheidung 1). */
  it("erst die Rechnungen ohne Objekt, dann Objekt fuer Objekt, mit Lasses Satz", () => {
    expect(seite).toContain("...(mitOhneObjekt ? ohneObjekt : []),\n    ...gruppen.flatMap((g) => g.rechnungen),");
    expect(seite).toContain("Es gibt Rechnungen, deren Adresse nicht zugeordnet werden konnte – jetzt prüfen?");
    expect(seite).not.toContain("gi === gruppen.length - 1");
    const ohne = seite.indexOf('<h2 className="mb-a2 text-h3">Ohne Objekt</h2>');
    const objekt = seite.indexOf("{gruppen.map((g) => (");
    expect(ohne).toBeGreaterThan(0);
    expect(ohne).toBeLessThan(objekt);
  });
  /* Lasse, Frage 23: „alle reihen sich oben nacheinander auf in
     chronologischer reihenfolge das zuletzt bestätigte am nächsten am
     aktuellsten“. */
  it("Erledigtes oben in der Reihenfolge des Uebernehmens, dann die offenen Karten", () => {
    const erledigt = seite.indexOf('<h2 className="mb-a2 text-h3">Erledigt</h2>');
    expect(erledigt).toBeGreaterThan(0);
    expect(erledigt).toBeLessThan(seite.indexOf('<h2 className="mb-a2 text-h3">Ohne Objekt</h2>'));
    expect(seite).toContain('setErledigt((alt) => [...alt.filter((e) => e.id !== id), { id, stand: "speichert" }]);');
  });
  it("Uebernehmen geht sofort zur naechsten, gespeichert wird im Hintergrund (ADR 0477, Punkt 4)", () => {
    expect(seite).toContain("onAbgeschickt={() => abgeschickt(b.id)}");
    expect(seite).toContain("const naechste = reihe[iAktuelle + 1]?.id ?? null;");
    expect(seite).toContain('<Statusmarke art="neutral">wird gespeichert</Statusmarke>');
    expect(seite).toContain('<Statusmarke art="fehler">nicht gespeichert</Statusmarke>');
    const maske = lies("../rechnungsmaske.tsx");
    /* Seit ADR 0505 mit der Mitteilung, die sofort dasteht (#1724). */
    expect(maske).toMatch(/length === 0 && onAbgeschickt\) \{\n\s+laufend = mitteilenLaufend\(uebernommenSatz\(lieferant, bruttoCent\)\);\n\s+onAbgeschickt\(\);\n\s+\}\n      const gespeichert = selbst && !neu\n[^\n]+\n\s+: await api\(\)\.belegSpeichern\(/);
    expect(maske).toContain("onGescheitert?.();");
  });
  it("die naechste Karte ist vorbereitet, an derselben Stelle wie die offene (ADR 0477, Punkt 5)", () => {
    expect(seite).toContain("const vorab = auswahl && !handy && aktuelleSteht ? reihe[iAktuelle + 1]?.id ?? null : null;");
    expect(seite).toContain('<div className={auf ? "aufklappen" : "hidden"}');
  });
  /* B-O1 bis B-O3: keine Belegliste je Karte, Umlagepraxis einmal, kein
     Entwurf aller Rechnungen auf einmal. */
  it("laedt je Karte nichts, was die Seite schon hat", () => {
    const maske = lies("../rechnungsmaske.tsx");
    expect(maske).toContain("v ? v.beleg : api().belegeAuflisten()");
    expect(maske).toContain("if (!objektId || !geladen) return;");
    expect(seite).not.toContain("Promise.all(ids.map((id) => api().belegEntwurfLesen(id)");
    expect(seite).toContain("einKlickDenkbar(b) && !(b.id in vorbelegungen)");
  });
  it("Ansehen oeffnet einen neuen Tab (ADR 0477, Punkt 6)", () => {
    expect(seite).toContain("neuerTab className=\"text-klein\">Ansehen</Textverweis>");
    expect(lies("../knopf.tsx")).toContain("hinaus || neuerTab ?");
  });
  it("der Einstieg steht in der Liste unter dem Hochladen", () => {
    expect(lies("../offene-rechnungen.tsx")).toContain('href="/belege/pruefen"');
  });
});

describe("Sammelpruefung und Dokumente zaehlen gleich (2026-10-07)", () => {
  const seite = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
  it("offen ist belegOffen(), wie unter Dokumente", () => {
    /* Seit #1036 in components/rechnungsreihe.ts. */
    expect(readFileSync(new URL("../rechnungsreihe.ts", import.meta.url), "utf8")).toContain("b.kostenbeleg && belegOffen(b).length > 0");
    /* Seit #861 in rechnungOffen() ausgelagert, dieselbe Regel. */
    const d = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(d).toContain("return b.kostenbeleg && belegOffen(b).length > 0;");
    /* Seit #1197 zaehlt „offen“ auch, was nicht uebernommen ist. */
    /* Seit dem 2026-11-02 dazu alte Abrechnung und Mieterhoehung (Testlauf, Notiz 15). */
    expect(d).toContain("return rechnungOffen(b) || zuPruefen(b);");
  });
  it("von den Dokumenten fuehrt der Rueckweg zu den Dokumenten", () => {
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain("href={`/belege/pruefen?von=dokumente&");
    expect(seite).toContain('vonDokumenten ? "Zu den Dokumenten" : vonObjektNeu ? "Zu „Objekt anlegen“" : "Zum Hochladen"');
  });
  /* #1605: der Knopf „Rechnungen prüfen“ auf /objekte/neu (#1610) fuehrt mit
     `?von=objekt-neu&alle=1` hierher, und nach der letzten Karte zurueck. */
  it("von „Objekt anlegen“ fuehrt der Rueckweg dorthin, auch nach der letzten Karte", () => {
    expect(seite).toContain('const vonObjektNeu = von === "objekt-neu";');
    expect(seite).toContain('nachSpeichern(vonObjektNeu ? "/objekte/neu" : undefined);');
  });
});
