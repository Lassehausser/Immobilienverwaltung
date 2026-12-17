import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

/* ===========================================================================
   Aus der Einrichtung führt ein Weg zurück zur Anmeldung. → ADR 0199

   Die Lücke, die das hier verhindert, ist zweimal am 2026-09-24 aufgetreten:
   die Sitzung fiel, der `Sitzungsdialog` griff nicht (kein Token), und am
   Bildschirm stand „Melden Sie sich erneut an" — ohne einen Verweis dorthin.

   Sie ist leicht wiederherzustellen, ohne dass es jemandem auffällt: ein
   Baustein aus dem Rahmen genommen, eine Seite, die ihren eigenen Rahmen
   baut, eine Zeile in der Anbindung, die den Zustand nicht mehr setzt. Diese
   drei Stellen prüft der Test.

   Geprüft wird an den Quelldateien und nicht am gerenderten Bildschirm: der
   Weg hängt an einem Modulspeicher, den nur ein echter Netzfehler füllt, und
   die Seiten tragen alle "use client".
   =========================================================================== */

function lies(pfad: string): string {
  return readFileSync(new URL(pfad, import.meta.url), "utf8");
}

describe("Der Weg zurueck zur Anmeldung", () => {
  it("haengt im Rahmen der Einrichtung und nicht an einer Seite", () => {
    const rahmen = lies("../seitenrahmen.tsx");
    expect(rahmen).toContain("<Anmeldeweg />");
    expect(rahmen).toContain('from "./anmeldeweg"');
  });

  it("fuehrt zur Anmeldeseite", () => {
    expect(lies("../anmeldeweg.tsx")).toContain('href="/anmeldung"');
  });

  it("wird gesetzt, wenn der Sitzungsfehler bis zum Werfen durchfaellt", () => {
    /* Nicht schon beim 401: davor stehen die stille Erneuerung und der
       Dialog, und beide koennen die Frage noch klaeren. Erst wo geworfen
       wird, steht der Vermieter wirklich ohne Sitzung da. */
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain('if (f?.code === "nicht_angemeldet" && token !== null) meldeSitzungGefallen();');
    /* Ohne Token war keine Sitzung da: ein Erstbesucher sah sonst
       "abgelaufen" (Gesamtpruefung 2026-10-19). */
    expect(http).toContain('if (f?.code === "nicht_angemeldet" && pflege.gefallenMelden && token !== null) meldeSitzungGefallen();');
    expect(http).toContain("if (antwort.ok && !ohneSitzung) meldeSitzungSteht();");
  });

  it("verschwindet wieder, sobald eine Anmeldung steht", () => {
    /* `anmelden` laeuft `ohneSitzung`, die Stelle oben greift dort nicht.
       Ohne diesen eigenen Aufruf bliebe der Hinweis nach der Anmeldung
       stehen, bis zufaellig etwas anderes durchgeht.

       Gemessen am Ort und nicht am Funktionsnamen: wo die Sitzung
       geschrieben wird, steht sie, und beide Stellen (Anmelden und
       Erneuern) sollen es melden. */
    const http = lies("../../app/anbindung/http.ts");
    const stellen = [...http.matchAll(/sitzungSchreiben\(s\);/g)];
    expect(stellen.length).toBeGreaterThan(0);
    for (const s of stellen) {
      expect(http.slice(s.index, s.index + 400)).toContain("meldeSitzungSteht();");
    }
  });

  it("laesst keine Seite den Kontext von oberhalb des Rahmens lesen", () => {
    /* Der Fallstrick vom 2026-09-24, und er ist still: eine Seite, die
       `<Seitenrahmen>` selbst zurueckgibt, steht im Baum **ueber** dem
       Anbieter, den der Rahmen aufspannt. `useSitzungSchweigt()` liefert ihr
       darum immer false, und der Satz ueber die gefallene Sitzung stand
       doppelt da — einmal mit Weg, einmal ohne. Die Abschluss-Seite ist genau
       so aufgelaufen; sie nimmt jetzt `useSitzungGefallen()`.

       Geprueft wird die Regel und nicht der eine Fall: wer den Rahmen baut,
       fragt nicht seinen Kontext. */
    const wurzel = new URL("../../app/einrichtung/", import.meta.url);
    const seiten: string[] = [];
    const geh = (ordner: URL) => {
      for (const e of readdirSync(ordner, { withFileTypes: true })) {
        if (e.isDirectory()) geh(new URL(`${e.name}/`, ordner));
        else if (e.name === "page.tsx") seiten.push(new URL(e.name, ordner).pathname);
      }
    };
    geh(wurzel);

    for (const pfad of seiten) {
      const quelle = readFileSync(pfad, "utf8");
      if (!quelle.includes("<Seitenrahmen")) continue;
      /* Der Aufruf, nicht die Erwaehnung: die Abschluss-Seite nennt den
         Haken in ihrer Begruendung, warum sie ihn gerade nicht nimmt. */
      expect(quelle, pfad).not.toContain("useSitzungSchweigt()");
    }
  });

  it("erreicht jeden Schritt der Einrichtung", () => {
    /* Der Rahmen traegt den Weg, also muss jede Seite durch den Rahmen gehen.
       Eine Seite, die sich ihr eigenes `<main>` baut, faellt aus der Regel —
       und zwar still. Geprueft wird die Ebene der Schritte, nicht jede Datei
       darunter: die Teilseiten des Uploads sind eigene Schritte und stehen
       deshalb mit in der Liste. */
    const wurzel = new URL("../../app/einrichtung/", import.meta.url);
    const seiten: string[] = [];
    const geh = (ordner: URL) => {
      for (const e of readdirSync(ordner, { withFileTypes: true })) {
        if (e.isDirectory()) geh(new URL(`${e.name}/`, ordner));
        else if (e.name === "page.tsx") seiten.push(new URL(e.name, ordner).pathname);
      }
    };
    geh(wurzel);

    /* Einige Seiten zeigen bewusst keinen Rahmen, und keine von ihnen kann in
       die Luecke laufen: „später" ist ein Abschied aus dem Ablauf. Die Seite
       „fertig" gibt es seit der Gesamtpruefung 2026-10-19 nicht mehr. Die
       Weiterleitung unter dem entfallenen Schritt „Rechnungen" (ADR 0198) ist
       mit Issue #381 weggefallen. */
    const ohneRahmen = [
      "/spaeter/",
      /* Die Ankunft ist seit dem 2026-10-01 ein Willkommensbildschirm im
         Vollbild (components/willkommen.tsx). Sie haengt nicht am Server:
         der Vorname ist eine Zugabe, ohne ihn steht „Willkommen.", und
         beide Knoepfe fuehren auf den Start, der die Anmeldung selbst
         regelt. */
      "/angekommen/",
      /* Und eine dritte, die nur umleitet: die alte Upload-Frage (ADR 0139). */
      "/upload/page.tsx",
    ];

    expect(seiten.length).toBeGreaterThan(5);
    for (const pfad of seiten) {
      if (ohneRahmen.some((o) => pfad.includes(o))) continue;
      expect(readFileSync(pfad, "utf8"), pfad).toContain("<Seitenrahmen");
    }
  });
});
