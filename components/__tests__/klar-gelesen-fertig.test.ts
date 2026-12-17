import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";

/* ===========================================================================
   Klar gelesen ist fertig, bei jedem Dokument (ADR 0306). Die maschinelle
   Seite der Regel: jeder Bildschirm, der ein gelesenes Dokument zur Pruefung
   zeigt, fuehrt die fertige Zeile mit Haken und Stift, die Marke "prüfen"
   fuer Unklares, die Erfolgsmeldung, wenn alles klar ist, und kein
   Haekchen "Geprüft". Kommt ein Pruefbildschirm dazu, gehoert er in die
   Liste unten.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const PRUEFBILDSCHIRME = {
  Mietvertrag: "../pruefbildschirm.tsx",
  "eigene Abrechnung": "../abrechnungspruefung.tsx",
  Rechnung: "../rechnungsmaske.tsx",
};

/* Was ein gelesenes Blatt zeigt und doch kein Pruefbildschirm ist, mit
   Grund (#1177). Bis zum 2026-10-16 stand nur die Liste darueber, und dass
   ein Bildschirm in ihr steht, pruefte nichts: Mietanpassung und Duplikat
   zeigten ein Blatt und standen nirgends. */
const AUSGENOMMEN: Record<string, string> = {
  "components/blattpruefer.tsx": "der Baustein selbst: Blattansicht, useBlatt, Klarzeile und Lesemarke",
  "app/(anwendung)/dokumente/[id]/page.tsx": "die Seite eines Dokuments; die Angaben zeigt der eingebundene Pruefbildschirm",
  "components/feldabgleich.tsx": "nach der Uebernahme: was gelesen und was uebernommen wurde, nichts mehr zu pruefen",
  "components/blatteckdaten.tsx": "die gespeicherten Werte einer uebernommenen Abrechnung, nicht das Gelesene",
  "components/dokument-dateien.tsx": "die Dateien eines Dokuments, ohne Angaben",
  "components/duplikat-seite.tsx": "die Exemplare eines Duplikats nebeneinander; geprueft wird im Pruefbildschirm des Exemplars",
  /* Seit dem 2026-10-23 mit Haken, „prüfen“ und Rahmen ueber
     `Anpassungsangabe` (#1177, Punkt 2; regel9-anpassung-1177.test.ts).
     Bestaetigt wird mit „Anpassung anwenden“ bzw. mit dem Vertrag, nicht ueber
     eine Rueckfrage; deshalb nicht in der Liste darueber. */
  "components/anpassungspruefung.tsx": "Mietanpassung: Angaben nach Regel 9 ueber Anpassungsangabe, angewendet wird mit eigenem Knopf",
  "components/vertragsanpassungen.tsx": "Mieterhoehungen unter dem Vertrag: Angaben ueber Anpassungsangabe, bestaetigt mit dem Vertrag",
};

/* Jede .tsx-Datei unter components/ und app/, ohne Tests. */
function alleTsx(wurzel: string, rel = ""): string[] {
  const raus: string[] = [];
  for (const name of readdirSync(new URL(wurzel + rel, import.meta.url))) {
    if (name === "__tests__" || name === "node_modules") continue;
    const pfad = `${rel}${name}`;
    if (statSync(new URL(wurzel + pfad, import.meta.url)).isDirectory()) raus.push(...alleTsx(wurzel, `${pfad}/`));
    else if (name.endsWith(".tsx")) raus.push(pfad);
  }
  return raus;
}

describe("Die Liste der Pruefbildschirme ist vollstaendig (#1177)", () => {
  const zeigen = [
    ...alleTsx("../").map((p) => `components/${p}`),
    ...alleTsx("../../app/").map((p) => `app/${p}`),
  ].filter((p) => /<Blattansicht|useBlatt\(/.test(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8")));
  const gelistet = new Set(Object.values(PRUEFBILDSCHIRME).map((p) => p.replace("../", "components/")));
  it("jede Datei mit einem gelesenen Blatt ist Pruefbildschirm oder ausgenommen, mit Grund", () => {
    expect(zeigen.filter((p) => !gelistet.has(p) && !(p in AUSGENOMMEN))).toEqual([]);
  });
  it("keine Ausnahme steht fuer eine Datei, die kein Blatt mehr zeigt", () => {
    expect(Object.keys(AUSGENOMMEN).filter((p) => !zeigen.includes(p))).toEqual([]);
  });
});

describe("Jeder Pruefbildschirm folgt denselben Regeln (ADR 0306)", () => {
  for (const [name, pfad] of Object.entries(PRUEFBILDSCHIRME)) {
    const quelle = lies(pfad);
    it(`${name}: klar Gelesenes steht als fertige Zeile mit Haken und Stift`, () => {
      expect(quelle).toContain("<Klarzeile");
      expect(quelle).toContain("onBearbeiten=");
    });
    /* Seit #1375 als Pille im Feld wie in der Rechnungsmaske (ADR 0409),
       nicht mehr als Marke darunter. */
    it(`${name}: Unklares traegt „prüfen“ als Pille im Feld`, () => {
      expect(quelle).toContain("PilleImFeld.Provider value={true}");
    });
    it(`${name}: ist alles klar, steht die Erfolgsmeldung`, () => {
      /* Seit ADR 0409 (Rechnung) und ADR 0417 (Mietvertrag, #1319) kurz
         „Klar gelesen“. */
      expect(quelle).toMatch(/Alles Wichtige ist klar gelesen|"Klar gelesen"/);
    });
    /* Seit ADR 0477 (#1606) ohne die Rueckfrage aus ADR 0274: das
       Uebernehmen allein bestaetigt, auch das Gelbe. */
    it(`${name}: bestaetigt wird mit dem Uebernehmen, ohne Haekchen und ohne Rueckfrage`, () => {
      expect(quelle).not.toContain("Sind alle Angaben richtig?");
      expect(quelle).not.toContain("setFragt(true)");
      expect(quelle).not.toMatch(/beschriftung="Geprüft/);
    });
  }
});

describe("Die Rechnung (ADR 0306)", () => {
  const SEITE = lies("../rechnungsmaske.tsx");

  it("uebernimmt ohne Rueckfrage, auch wenn noch eine Angabe „prüfen“ traegt (ADR 0477)", () => {
    expect(SEITE).toContain('const zuPruefen = alleAngaben.filter((a) => markiert(a) && a.wert.trim() !== "").length;');
    expect(SEITE).toContain("onClick={() => void speichern(true)}");
    expect(SEITE).not.toContain("<Rueckfrage");
  });

  it("nimmt Betrag und Zeitraum unter der Nummer der Lesung, nicht der Zeile", () => {
    expect(SEITE).toContain("const p = positionen[Number(teil[1]) - 1];"); // seit #1092 mit Rabatt
    /* Seit ADR 0360 dazu der Vorschlag „nicht umlegen“ des Entwurfs. */
    /* Seit ADR 0475 die Nummer der gelesenen Zeile (`stelle`), wenn davor
       eine weggefallen ist oder die Position mehrere zusammenfasst. */
    expect(SEITE).toContain("positionAusEntwurf(p, zeilen?.[i], zeilen ? zeilen[i]?.stelle ?? i + 1 : undefined, nichtUmlegen?.[i])");
  });

  it("hat einen Lesezustand nur fuer Vorbelegtes aus der Lesung", () => {
    expect(SEITE).toContain('const gelesen = herkunft === "lesung";');
    expect(SEITE).toContain("if (!gelesen || angefasst.has(k) || !LESBAR.test(k)) return null;");
  });

  it("zeigt Angaben paarweise nebeneinander", () => {
    // Seit dem 2026-10-22 ab 1024 px enger (Nico): gap-x-a4.
    expect(SEITE).toContain('className="grid items-stretch gap-x-a5 desktop:gap-x-a4 @[26rem]:grid-cols-2"');
  });
});

describe("Die Seite eines Dokuments (ADR 0306)", () => {
  const SEITE = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
  const ABGLEICH = lies("../feldabgleich.tsx");

  it("zeigt das Uebernommene als fertige Zeilen, zweispaltig, wo Platz ist", () => {
    expect(ABGLEICH).toContain("<Klarzeile");
    expect(ABGLEICH).toContain("@[26rem]:grid-cols-2");
  });

  it("fuehrt mit dem Stift dorthin, wo die Werte heute gelten", () => {
    /* Seit #1041 mit Rueckweg auf das Dokument (ADR 0373). */
    expect(SEITE).toContain("onBearbeiten={ziel ? () => router.push(mitRueckziel(ziel.href, `/dokumente/${encodeURIComponent(id)}`)) : undefined}");
  });

  it("hat ueber den Angaben keinen eigenen Kasten fuer \"Daraus entstanden\"", () => {
    expect(SEITE).not.toContain('titel="Daraus entstanden"');
  });
});
