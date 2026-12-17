import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ersterSatz } from "../blattpruefer";

/* ===========================================================================
   Der Pruefbildschirm mit weniger Text (Rueckmeldung vom 2026-10-02).

   Drei Dinge, die leicht zurueckkommen: die Zeile "Seite 1 von 8, 9 Stellen"
   ueber dem Blatt, der ganze Satz "Diese Angabe wird gelesen, aber noch nicht
   uebernommen." unter jeder solchen Angabe, und ein Befund, der ueber drei
   Zeilen laeuft, bevor man "Mehr" will.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Ein Befund zeigt zuerst seinen ersten Satz", () => {
  it("trennt den Vermieter-Befund nach dem ersten Satz", () => {
    /* Wortlaut aus lib/server/vertragsvorschlag.ts. */
    const text =
      "Dieser Vertrag nennt als Vermieter „Erika Mustermann GBR“, Ihr Profil „Nico Weber“. " +
      "Das kann ein früherer Eigentümer sein. Wohnt der Mieter noch dort? " +
      "Ist er ausgezogen, nutzen Sie ‚Mieter ausgezogen‘.";
    const [erster, rest] = ersterSatz(text);
    expect(erster).toBe("Dieser Vertrag nennt als Vermieter „Erika Mustermann GBR“, Ihr Profil „Nico Weber“.");
    expect(rest).toBe("Das kann ein früherer Eigentümer sein. Wohnt der Mieter noch dort? Ist er ausgezogen, nutzen Sie ‚Mieter ausgezogen‘.");
  });

  it("laesst einen einzelnen Satz ganz stehen, ohne Mehr", () => {
    const text = "Die Beträge in diesem Schreiben stehen in Mark und werden nicht als Euro gelesen.";
    expect(ersterSatz(text)).toEqual([text, null]);
  });

  it("schneidet nicht nach einer Abkuerzung am Anfang", () => {
    const [erster] = ersterSatz("Z. B. steht hier eine längere Erklärung zum Befund. Und danach der Rest.");
    expect(erster).toBe("Z. B. steht hier eine längere Erklärung zum Befund.");
  });
});

describe("Ueber dem Blatt steht keine Seitenzaehlung mehr", () => {
  const q = lies("../blattpruefer.tsx");
  it("nennt weder 'Seite x von y' noch die Zahl der Stellen", () => {
    expect(q).not.toMatch(/Seite \{aktuelle\.nummer\} von/);
    expect(q).not.toContain("hierStellen");
  });
});

describe("Was nicht uebernommen wird, traegt keine Marke und kein Bestätigen", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("zeigt eine Angabe ohne Feld als Text, mit Hinweis hinter dem Info-Knopf", () => {
    expect(q).toContain(") : !g.z.eingabe ? (");
    expect(q).toContain('info={[g.z.info, hinweistext].filter(Boolean).join(" ") || undefined}');
    expect(q).not.toContain("NICHT_UEBERNOMMEN");
  });
});

describe("Klar gelesene Angaben stehen als Text mit Haken und Stift", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("zeigt sie nur als Text, solange sie sicher, ohne Hinweis und unveraendert sind", () => {
    expect(q).toContain('g.zustand === "klar" &&');
    expect(q).toContain("befunde.length === 0 &&");
    expect(q).toContain("!bearbeitet.has(g.schluessel) &&");
    expect(q).toContain("(!g.z.eingabe || unveraendert(g))");
  });
  it("macht erst der Stift daraus ein Feld", () => {
    expect(lies("../klarzeile.tsx")).toContain("<IconStift groesse={18} />");
    expect(q).toContain("return () => bearbeiten(g.schluessel);");
  });
  it("gilt auch fuer die freiwilligen Angaben: beide Listen nutzen denselben Zeilenaufbau", () => {
    expect(q.match(/\{zelle\(g, /g)?.length).toBe(2);
  });
});

describe("Eine Angabe mit Hinweis ist nie gruen umrandet", () => {
  it("prueft den Hinweis vor der Lesesicherheit", () => {
    const q = lies("../pruefbildschirm.tsx");
    /* Seit #937 (Runde 3) steht die Regel in `zeilenton`; `tonFuer` sammelt
       nur ein. */
    const ton = q.slice(q.indexOf("export function zeilenton"), q.indexOf("export function zeilenton") + 2400);
    expect(ton.indexOf('if (e.befunde > 0) return "pruefen";')).toBeLessThan(ton.indexOf('return "erfolg";'));
    expect(q).toContain("befunde: befundeDer(g).length,");
  });
});

describe("Die Summenprobe ist wieder da, seit #590 erledigt ist", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("filtert vertrag_gesamtmiete nicht mehr heraus und zeigt sie nicht als eigene Frage", () => {
    expect(q).not.toContain('b.art !== "vertrag_gesamtmiete"');
    expect(q).not.toContain("Passen die Beträge zur Gesamtmiete?");
  });
});

describe("Die Lesemarke sagt nichts doppelt (2026-10-02)", () => {
  const m = lies("../blattpruefer.tsx");
  const q = lies("../pruefbildschirm.tsx");
  it("hat kein 'Nicht sicher gelesen.' neben 'prüfen'", () => {
    expect(m).not.toContain('>Nicht sicher gelesen.</span>');
  });
  it("hat keinen Knopf 'Seite N' mehr; die Zeile fuehrt beim Zeigen und beim Fokus zur Stelle", () => {
    expect(m).not.toContain("Seite {fundstelle.seite}");
    expect(q).not.toContain("Seite {fundstelle.seite}");
    expect(q).toContain("onFocus={() => onWaehle(g.fundstelle ? g.schluessel : null)}");
    expect(lies("../vertragsmieter.tsx")).toContain("onFocus={() => onWaehle(m?.fundstelle ? p.schluessel : null)}");
    expect(lies("../feldabgleich.tsx")).toContain("onFocus={() => zeige(z)}");
  });
});

/* Bis zum 2026-10-12 stand die Zahl der Mieter als Satz unter "Personen bei
   Einzug". Mit dem Feld ist er weggefallen (ADR 0338, Issue #915). */
describe("Mieter laut Vertrag", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("hat keine eigene Zeile und keinen Satz mehr", () => {
    expect(q).not.toContain('{ beschriftung: "Mieter laut Vertrag"');
    expect(q).not.toContain("Der Vertrag nennt {mieterAnzahl");
  });
});

describe("Bestätigt wird beim Uebernehmen, nicht an jeder Zeile (2026-10-04)", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("hat keinen Knopf 'Bestätigen' an der Zeile mehr", () => {
    expect(q).not.toContain("<Bestaetigenknopf");
  });
  /* Seit ADR 0477 (#1606) fragt das Uebernehmen nicht mehr nach; `zuPruefen`
     zaehlt weiter fuer den Kasten ueber dem Knopf. */
  it("uebernimmt ohne Rueckfrage, auch wenn eine Angabe mit Wert noch nicht klar ist", () => {
    /* Seit #744 zaehlt nur unsicher Gelesenes nicht mit. */
    expect(q).toContain("const zuPruefen = () => sichtbareZeilen.filter((g) => g.z.eingabe && anzeigewert(g) !== null && !istKlar(g, befundeDer(g)) && !nurUnsicher(g)).length;");
    expect(q).not.toContain("zuPruefen() > 0) {");
    expect(q).toContain("async function uebernehmen() {");
  });
  it("sagt es, wenn alles klar gelesen ist", () => {
    expect(q).toContain('titel="Klar gelesen"');
    /* Die zugeklappte Karte sagt seit ADR 0333 nicht mehr "klar gelesen",
       sondern "Wir haben alles Notwendige sicher gelesen" (#934). */
    expect(q).not.toContain('<Statusmarke art="erfolg" className="shrink-0">klar gelesen</Statusmarke>');
    expect(q).toContain("<Erfolgszeile satz={stillUebernommen ? SATZ_SICHER_GELESEN : SATZ_WIRD_UEBERNOMMEN} />");
  });
  it("zeigt die fertige Zeile mit ihrem aktuellen Wert, ohne die Menge `geprueft`", () => {
    expect(q).toContain("vermieterAbgleich.gelesen : anzeigewert(g)}");
    expect(q).not.toContain("geprueft.has(");
    expect(q).not.toContain("setGeprueft");
  });
  it("macht sie mit dem Stift wieder auf", () => {
    expect(q).toContain("setBearbeitet((s) => new Set(s).add(schluessel));");
  });
  it("fuehrt die Zeile ohne Feld nur noch einmal, in klarzeile.tsx", () => {
    expect(q).not.toMatch(/^function Lesezeile\(/m);
    expect(q).toContain('import { Grundsatz, Infohinweis, Klarzeile, Lesezeile } from "./klarzeile";');
    expect(lies("../klarzeile.tsx")).not.toContain("export function Bestaetigenknopf");
  });
});

describe("Die weiteren Personen folgen denselben Regeln", () => {
  const v = lies("../vertragsmieter.tsx");
  it("faerbt die Felder nach dem Lesen und nicht immer gruen", () => {
    expect(v.match(/ton=\{ton\}/g)?.length).toBe(3);
    expect(v).toContain('zustand === "schwach" || zustand === "ohne_aussage" ? "pruefen" as const');
  });
  it("zeigt eine klare Person als fertige Zeile, ohne Knopf 'Bestätigen'", () => {
    expect(v).toContain("<Klarzeile");
    expect(v).not.toContain("<Bestaetigenknopf");
  });
});

describe("Am Fuss der Karte steht keine Sammelliste mehr", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("zeigt 'Was Sie kurz prüfen sollten' nicht", () => {
    expect(q).not.toContain("<Befundliste");
  });
  it("haengt den Hinweis zur Postleitzahl an die Anschrift", () => {
    expect(q).toContain('befundfelder: ["objekt_strasse", "objekt_hausnummer", "objekt_plz", "objekt_ort"], eingabe: "anschrift"');
  });
});

describe("Hinweise stehen hinter dem Info-Knopf, nicht als Satz unter der Zeile", () => {
  const q = lies("../pruefbildschirm.tsx");
  const m = lies("../blattpruefer.tsx");
  /* Seit #1375 wie in der Rechnungsmaske: der Grund als Satz unter dem
     Feld, „prüfen“ als Pille darin (Wahl Nico am 2026-10-30). */
  it("setzt den Text des Hinweises als Satz unter das Feld", () => {
    /* Seit #1650 je Grund ein kurzer Satz, ohne „Mehr“. */
    expect(q).toContain("text={kurztext}");
    expect(q).toMatch(/text=\{kurztext\}\s*ganz/);
    expect(q).not.toContain("<Infohinweis beschriftung={`Warum ${g.z.beschriftung} prüfen?`}");
    expect(q).not.toContain("<Befundzeile");
  });
  it("zeigt bei jedem Hinweis mindestens 'prüfen'", () => {
    expect(m).toContain('befunde.length > 0 ? marke("schwach", im) : marke(zustand, im)');
  });
  it("erklaert die sonstige Miete hinter dem Info-Knopf", () => {
    expect(q).toContain('{ beschriftung: "Sonstige Miete", info: "Ein weiterer monatlicher Teil der Miete');
  });
});

describe("Haken bei der Beschriftung, Stift allein rechts", () => {
  const k = lies("../klarzeile.tsx");
  it("setzt den Haken in die Zeile der Beschriftung", () => {
    const beschriftung = k.slice(k.indexOf('<p className="mb-a2 flex items-center gap-a2'), k.indexOf("</p>", k.indexOf('<p className="mb-a2 flex items-center gap-a2')));
    /* Seit der Nachpruefung Runde 3 ueber den Baustein `Klarhaken`. */
    expect(beschriftung).toContain("<Klarhaken bestaetigt={bestaetigt} />");
  });
});

describe("Kein Satz ueber fehlende Fundstellen", () => {
  it("zeigt 'Zu dieser Angabe gibt es keine Fundstelle.' nirgends mehr", () => {
    expect(lies("../blattpruefer.tsx")).not.toContain('<span className="text-klein text-text/60">Zu dieser Angabe gibt es keine Fundstelle.</span>');
  });
});

describe("Marken nebeneinanderliegender Angaben stehen auf einer Linie", () => {
  const q = lies("../pruefbildschirm.tsx");
  /* Die Markenzeile unten ist seit #1375 entfallen: „prüfen“ steht im Feld. */
  it("stellt die Zelle als Spalte", () => {
    expect(q.match(/"flex flex-col py-a3 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien "/g)?.length).toBe(2);
    expect(q).not.toContain('<div className="mt-auto flex flex-wrap items-center justify-between gap-a2 pt-a2">');
  });
});

describe("Die Zuordnung ohne Erklaersaetze", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("sagt nicht mehr, dass kein Objekt passt oder wann Heizung gefragt wird", () => {
    expect(q).not.toContain('"Keines Ihrer Objekte trägt die Anschrift aus dem Vertrag."');
    expect(q).not.toContain('"Sie haben noch kein Objekt angelegt. Es wird neu erstellt."');
    expect(q).not.toMatch(/<p className="text-klein text-text\/60">\s*Das Objekt entsteht mit der Anschrift von oben/);
  });
});

describe("Entfernen steht oben rechts bei der Person", () => {
  it("steht in der Kopfzeile mit 'Person N' und nicht mehr neben der Marke", () => {
    const v = lies("../vertragsmieter.tsx");
    const kopf = v.indexOf('<p className="text-klein font-medium text-text">Person {i + 2}</p>');
    const knopf = v.indexOf("aria-label={`Person ${i + 2} entfernen`}");
    /* Seit #1375 steht unter den Feldern keine Marke mehr: „prüfen“ ist die
       Pille im Feld. */
    const felder = v.indexOf("<PilleImFeld.Provider value={true}>");
    expect(kopf).toBeGreaterThan(0);
    expect(knopf).toBeGreaterThan(kopf);
    expect(knopf).toBeLessThan(felder);
    expect(v).not.toContain("<Lesemarke");
  });
});

describe("Nach der Uebernahme steht nirgends mehr 'prüfen'", () => {
  it("zeigt die Liste nach der Uebernahme ohne Marken und Hinweise, ausser ohne Pruefbildschirm uebernommen", () => {
    const q = lies("../pruefbildschirm.tsx");
    const m = lies("../blattpruefer.tsx");
    expect(q).toContain("bestaetigt={!ungeprueft}");
    expect(m).toContain("{bestaetigt ? null : (");
    expect(m).toContain("{bestaetigt && wert !== null ? (");
  });
});

describe("'prüfen' steht nur, wo sich etwas aendern laesst (2026-10-02)", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("fuehrt Stift und fertige Zeile ueber dieselbe Stelle", () => {
    /* Seit #937 auch die Nutzung bei einer vorhandenen Einheit. Seit dem
       2026-10-28 (Nico) gilt die Anschrift erst als folgenlos, wenn das
       Objekt gewaehlt ist, und traegt trotzdem immer einen Stift. */
    expect(q).toContain('return (g.z.eingabe === "anschrift" && hausWahl === "vorhanden" && haus !== null)');
    expect(q).toContain("if (ohneFeld(g)) return !bearbeitet.has(g.schluessel);");
    expect(q).toContain('if (ohneFeld(g) && g.z.eingabe !== "anschrift") return undefined;');
    // Keine zweite, eigene Bedingung fuer "kein Stift" neben ohneFeld.
    const stift = q.slice(q.indexOf("function stiftFuer"), q.indexOf("function stiftFuer") + 400);
    expect(stift).not.toContain('hausWahl === "vorhanden"');
  });
  it("zeigt bei einem vorhandenen Objekt dessen Anschrift", () => {
    expect(q).toContain("if (ohneFeld(g) && haus) {");
  });
});

/* Seit ADR 0333 nur noch ausserhalb der Einrichtung; dort gilt die
   Lesesicherheit (components/__tests__/vertragskarte-ruhig.test.ts). */
describe("Die Vorauszahlung Betriebskosten wird immer bestaetigt (2026-10-02)", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("wird nie von selbst fertig und zeigt bis zum Uebernehmen 'prüfen' mit der Frage darunter (ADR 0274)", () => {
    expect(q).toContain('g.z.felder.includes("vorauszahlung_betriebskosten_cent");');
    expect(q).toContain("if (mussBestaetigtWerden(g)) return false;");
    /* Seit #744 auch, wo der Server das Feld offen nennt. */
    /* Seit #1375 als Pille im Feld: `zeilenton` gibt „prüfen“, solange
       bestaetigt werden muss; die Frage steht als Grund darunter. */
    expect(q).toContain('if (e.mussBestaetigt && !e.leer) return "pruefen";');
    expect(q).toContain("...(fragtGemeinsam ? [GEMEINSAM_FRAGE] : []),");
    expect(q).toContain("Stehen Betriebs- und Heizkosten im Vertrag in einem Betrag?");
  });
});

describe("Nach der Uebernahme: gespeicherte Angaben, mit Stift zum Berichtigen (2026-10-02)", () => {
  const q = lies("../pruefbildschirm.tsx");
  const k = lies("../aenderungskarte.tsx");
  it("findet das Mietverhaeltnis ueber die beleg_id und zeigt dessen Werte", () => {
    expect(q).toContain(".find((t) => t.mv.beleg_id === belegId);");
    expect(q).toContain('titel={uebernommeneDa ? "Übernommene Angaben" : "Gelesene Angaben"}');
  });
  it("oeffnet zum Berichtigen die Aenderungskarte am passenden Block", () => {
    expect(q).toContain("<Aenderungskarten");
    expect(q).toContain('{ art: "mietverhaeltnis", objektId: o.id, einheitId: e.id, mietverhaeltnisId: mv.id, nummer }');
  });
  it("laesst in der Aenderungskarte auch Lage, Zimmer, Kaltmiete und Kaution aendern, die Kaltmiete nur mit einer Stufe", () => {
    expect(k).toContain('{ schluessel: "bezeichnung", beschriftung: EINHEIT_BESCHRIFTUNG, pflicht: true, platzhalter: EINHEIT_BEISPIEL }');
    expect(k).toContain('{ schluessel: "zimmer", beschriftung: "Zimmer", inputMode: "numeric" }');
    expect(k).toContain("const kmEine = form.kaltmieten.length <= 1;");
    expect(k).toContain('{ schluessel: "kaution", beschriftung: "Kaution", inputMode: "decimal" as const, einheit: "€" }');
  });
});
