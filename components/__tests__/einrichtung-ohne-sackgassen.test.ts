import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* Rohe Verweise aus der Einrichtung hinaus, die es mit Absicht gibt. Jeder
   mit Grund; ein Eintrag, der nicht mehr zutrifft, macht den Lauf rot. */
const BEWUSST_HINAUS: string[] = [];

/* ===========================================================================
   Kein Weg durch die Einrichtung endet in einer Sackgasse (2026-10-04).
   Rueckmeldung des Projektinhabers: "Es darf nicht passieren, dass uns Daten
   fehlen oder der User nicht durchkommt." Geprueft an den Quelldateien.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Ein Haus ohne Einheit", () => {
  for (const [name, datei] of [
    ["Objektseite", "../../app/einrichtung/objekt/page.tsx"],
    ["Objekte im Upload", "../../app/einrichtung/upload/objekte/page.tsx"],
  ] as const) {
    it(`${name}: legt eine leere Einheit an und springt hinein, statt still zurueckzuschicken`, () => {
      const q = lies(datei);
      expect(q).toContain("const ohneEinheit = objekte.find((o) => (einheiten[o.schluessel] ?? []).length === 0);");
      expect(q).toContain("braucht mindestens eine Einheit");
    });
  }

  it("Objektseite: bleibt nicht auf \"Wird gespeichert …\" stehen, wenn der Weg zurueckfuehrt", () => {
    const q = lies("../../app/einrichtung/objekt/page.tsx");
    expect(q).toContain('if (ziel === "/einrichtung/objekt") {');
    expect(q).toContain("setLaeuft(false);\n        return;");
  });
});

describe("Ein Aussetzer des Servers", () => {
  it("fuehrt nur ohne Anmeldung zu \"Konto erstellen\", sonst zu \"Wiederholen\"", () => {
    const q = lies("../../app/page.tsx");
    /* Seit #1042 auf „Anmelden“, wenn der Browser eine fruehere Adresse
       kennt; sonst weiter auf „Konto erstellen“. Seit #705 auch dann auf
       „Anmelden“, wenn es am Server kein „Konto erstellen“ gibt. */
    expect(q).toContain('if (f instanceof ApiFehler && f.code === "nicht_angemeldet") {');
    expect(q).toContain('router.replace(angemeldeteEmail() || warAngemeldet() || nurImNachbau("kontoAnlegen") ? "/anmeldung" : "/einrichtung/konto");');
    expect(q).toContain("Wiederholen");
  });

  it("laesst nach einem Ladefehler einen neuen Versuch zu", () => {
    expect(lies("../anmeldeweg.tsx")).toContain("onErneut?: () => void | Promise<void>;");
    for (const datei of [
      "../../app/einrichtung/upload/mietvertraege/page.tsx",
      "../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx",
      "../../app/einrichtung/upload/abrechnung/page.tsx",
      "../../app/einrichtung/upload/abrechnung/pruefen/page.tsx",
      "../../app/einrichtung/upload/abrechnung/umlage/page.tsx",
    ]) {
      expect(lies(datei), datei).toContain("<Ladefehler text={fehler} onErneut={laden} />");
    }
    expect(lies("../mietverhaeltnisse-erfassung.tsx")).toContain("setLadeversuch((n) => n + 1)");
    expect(lies("../../app/einrichtung/abschluss/page.tsx")).toContain("setLadeversuch((n) => n + 1)");
    expect(lies("../upload.tsx")).toMatch(/setStand\(s\);\s+setFehler\(null\);/);
  });
});

describe("Nichts geht still verloren", () => {
  it("fragt bei Weiter nach, wenn ein gelesener Vertrag offen liegt", () => {
    const q = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(q).toContain("if (offeneVertraege.length > 0 && !fragtWeiter) {");
    expect(q).toContain("Trotzdem weiter");
  });

  it("findet in der Umlagepraxis auch aeltere Abrechnungen", () => {
    expect(lies("../../app/einrichtung/upload/abrechnung/umlage/page.tsx")).toContain("const JAHRE_ZURUECK = 10;");
  });
});

describe("Umlagepraxis", () => {
  const q = lies("../umlagepraxis.tsx");
  it("laesst jede Zeile weglassen, auch mit Kostenart", () => {
    expect(q).not.toMatch(/v\.kostenartCodes\.length === 0 \? \(\s*<Kontrollkaestchen/);
    expect(q).toContain('beschriftung="Diese Kostenart nicht übernehmen"');
  });
  it("traegt bei einem gewechselten Schluessel nie \"unverändert\" ein", () => {
    expect(q).toContain('!v.auffaelligkeiten.some((a) => a.art === "schluessel_gewechselt")');
  });
});

describe("Zweite Durchsicht (2026-10-04)", () => {
  it("bietet fuer eine Einheit ohne Mieter \"steht leer oder wird selbst genutzt\" an", () => {
    const karten = lies("../lueckenkarten.tsx");
    expect(karten).toContain("async function speichereLeerstand(z: Lueckenziel)");
    expect(karten).toContain("wird_vermietet: false");
    expect(karten).toContain("Sie steht leer oder wird selbst genutzt");
    const mieter = lies("../mietverhaeltnisse-erfassung.tsx");
    expect(mieter).toContain("async function alsLeerstand(objektId: string, einheitId: string)");
    expect(mieter).toContain("Sie steht leer oder wird selbst genutzt");
  });

  it("haelt ein Ende vor dem Beginn vor dem Absenden an", async () => {
    const { endeVorBeginn } = await import("../mietverhaeltnisse-erfassung");
    expect(endeVorBeginn({ beginn: "2022-01-01", ende: "2021-12-31" })).toBe(true);
    expect(endeVorBeginn({ beginn: "2022-01-01", ende: "2022-01-01" })).toBe(false);
    expect(endeVorBeginn({ beginn: "2022-01-01", ende: "" })).toBe(false);
    expect(endeVorBeginn({ beginn: "", ende: "2021-01-01" })).toBe(false);
    expect(lies("../mietverhaeltnisse-erfassung.tsx")).toContain("if (endeVorBeginn(m)) offen.push(`ende-${m.schluessel}`);");
    expect(lies("../lueckenkarten.tsx")).toContain("Der Beginn liegt nach dem Ende des Mietverhältnisses");
  });

  it("haengt Blaetter waehrend eines Laufs an, statt die Station zu ueberspringen", () => {
    const q = lies("../lesevorgang.tsx");
    expect(q).not.toContain("if (laeuftRef.current) return true;");
    /* Seit #1035 mit dem Kennzeichen, ob das Blatt nebeneinander lesen darf. */
    /* Seit #1035 mit `nachfragen` fuer Belege ohne Station. */
    expect(q).toContain("schlange.current.push({ id, stufe, nebeneinander, name, nachfragen });");
    /* Seit #579 (ADR 0292) steht das Anhaengen in `einreihen`; `starte`
       schickt erst ab und reiht dann ein, auch waehrend eines Laufs. */
    const starte = q.slice(q.indexOf("const starte = useCallback"));
    expect(starte.indexOf("await api().uploadStufeAbschliessen(stufe);")).toBeLessThan(starte.indexOf("einreihen(stufe, belegIds);"));
    expect(starte.indexOf("einreihen(stufe, belegIds);")).toBeGreaterThan(0);
  });

  it("zeigt bei einem Ladefehler der Objekte kein leeres Formular", () => {
    for (const datei of ["../../app/einrichtung/objekt/page.tsx", "../../app/einrichtung/upload/objekte/page.tsx"]) {
      const q = lies(datei);
      expect(q, datei).toContain("Ihre Objekte ließen sich nicht laden");
      expect(q, datei).toContain("if (ladefehler) return;");
    }
  });
});

/* Issue #906 (Lasses Lauf vom 2026-10-08, Notiz 35, "wichtig"): ein Verweis
   aus der Einrichtung auf eine Seite der Anwendung fuehrte in deren Rahmen,
   ohne Weg zurueck. */
describe("Kein Verweis fuehrt aus der Einrichtung hinaus", () => {
  it("die Mitteilung „Ein Schreiben braucht Ihre Entscheidung“ steht nicht mehr in der Vertragspruefung", () => {
    const q = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(q).not.toContain("braucht Ihre Entscheidung");
    expect(q).not.toContain("Jetzt prüfen");
    expect(q).not.toMatch(/href=\{`\/dokumente\//);
  });

  it("ein Textverweis aus der Einrichtung in die Anwendung oeffnet einen neuen Tab", async () => {
    const { verlaesstEinrichtung } = await import("../knopf");
    expect(verlaesstEinrichtung("/einrichtung/upload/mietvertraege/pruefen", "/dokumente/a1")).toBe(true);
    expect(verlaesstEinrichtung("/einrichtung/mietverhaeltnisse", "/objekte/o1/umlagepraxis")).toBe(true);
    expect(verlaesstEinrichtung("/einrichtung/objekt", "/einrichtung/profil")).toBe(false);
    expect(verlaesstEinrichtung("/dokumente", "/dokumente/a1")).toBe(false);
    expect(verlaesstEinrichtung("/einrichtung/konto", "https://example.org")).toBe(false);
    const q = lies("../knopf.tsx");
    /* Seit ADR 0477 dazu `neuerTab` fuer Verweise zum Ansehen (#1605). */
    expect(q).toContain('{...(hinaus || neuerTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}');
  });

  /* Nachpruefung zu #906: „Öffnen“ im Hinweis nach dem Zurueckholen war ein
     rohes <a> und verliess die Einrichtung im selben Tab. Geprueft wird
     deshalb jeder Baustein, den die Einrichtung einbindet, ueber ihre
     Importe: ein Verweis mit festem Ziel ausserhalb von /einrichtung geht
     nur ueber `Textverweis` (neuer Tab) oder einen Knopf, der bewusst
     weiterfuehrt. Ziele aus einer Variablen sieht die Pruefung nicht; das
     sind die Bausteine selbst (components/knopf.tsx). */
  it("kein rohes <a> oder <Link> fuehrt aus einem Baustein der Einrichtung hinaus", () => {
    const wurzel = fileURLToPath(new URL("../../", import.meta.url));
    const alle = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? (n === "__tests__" ? [] : alle(p)) : /\.tsx?$/.test(n) ? [p] : [];
    });
    const aufloesen = (von: string, spec: string): string | null => {
      const basis = spec.startsWith("@/components/") ? join(wurzel, spec.slice(2))
        : spec.startsWith(".") ? resolve(dirname(von), spec) : null;
      if (!basis || !(basis.includes("/components/") || basis.includes("/app/einrichtung/"))) return null;
      return [".tsx", ".ts", "/index.tsx", "/index.ts"].map((e) => basis + e).find((p) => existsSync(p)) ?? null;
    };
    const gesehen = new Set<string>();
    const offen = alle(join(wurzel, "app/einrichtung"));
    while (offen.length > 0) {
      const datei = offen.pop()!;
      if (gesehen.has(datei)) continue;
      gesehen.add(datei);
      for (const m of readFileSync(datei, "utf8").matchAll(/from\s+"([^"]+)"/g)) {
        const ziel = aufloesen(datei, m[1]);
        if (ziel) offen.push(ziel);
      }
    }
    expect(gesehen.has(join(wurzel, "components/entfernt-hinweise.tsx"))).toBe(true);
    const muster = /<(a|Link)\b[^>]*?href=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/g;
    /* Die alte Form aus entfernt-hinweise.tsx muss das Muster finden. */
    expect([..."<a href={`/dokumente/${encodeURIComponent(e.zurueckId)}`} className=\"text-navy\">".matchAll(muster)]).toHaveLength(1);
    const funde: string[] = [];
    for (const datei of [...gesehen].sort()) {
      const q = readFileSync(datei, "utf8");
      for (const m of q.matchAll(muster)) {
        const href = m[2] ?? m[3] ?? m[4];
        if (href.startsWith("/") && !href.startsWith("/einrichtung")) funde.push(`${relative(wurzel, datei)} <${m[1]} ${href}`);
      }
    }
    expect(funde).toEqual(BEWUSST_HINAUS);
  });

  it("„Anmelden“ auf der Kontoseite verlaesst die Einrichtung im selben Tab", () => {
    expect(lies("../../app/einrichtung/konto/page.tsx")).toContain('<Textverweis href="/anmeldung" weiterfuehrend>Anmelden</Textverweis>');
    expect(lies("../knopf.tsx")).toContain("const hinaus = !weiterfuehrend && verlaesstEinrichtung(pfad, href);");
  });

  it("die offenen Schreiben stehen nach der Einrichtung als Aufgabe auf der Zentrale", () => {
    const start = lies("../../app/(anwendung)/start/page.tsx");
    expect(start).toContain("api().schreibenEinstufen()");
    expect(start).toContain("e.filter((x): x is Schreibaufgabe => !x.archiv)");
  });
});
