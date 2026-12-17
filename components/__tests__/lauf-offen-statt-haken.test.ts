import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Fortschritt } from "../fortschritt";
import { LAUFSCHRITTE } from "@/app/anbindung";
import { fragenFuerSpaeter, hochgeladenNochPruefen, KOSTENFRAGEN_BEANTWORTET, ohneGepruefteRechnung, vorauszahlungAbweichendSatz } from "@/app/texte/pruefenseite";
import { mieterOderLage } from "../flaechenfrage";

/* ===========================================================================
   Testlauf vom 2026-11-05 (Nico): Im Schritt Bestaetigen stand ein roter
   Kasten „So kann noch nicht gerechnet werden“, und an „Prüfen“ ein gruener
   Haken, obwohl dort drei Angaben fehlten. „Weiter“ sperrt im Lauf nie.

   - Die Leiste traegt keinen Haken an einem Schritt, in dem noch etwas fehlt.
   - Bestaetigen zaehlt die fehlenden Angaben wie Pruefen und fuehrt mit
     „Angaben eintragen“ dorthin, ohne roten Kasten.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const lauf = "../../app/(anwendung)/abrechnungen/[id]/(lauf)/";

describe("Leiste", () => {
  it("ein offener Schritt ist vorbei, aber nicht erledigt", () => {
    const f = lies("../fortschritt.tsx");
    expect(f).toContain("const nochOffen = vorbei && offen.includes(schritt.schluessel);");
    expect(f).toContain("const erledigt = vorbei && !nochOffen;");
  });
  it("zeigt am offenen Schritt die Zahl statt des Hakens, bleibt aber ein Verweis", () => {
    const schritte = LAUFSCHRITTE.map((s) => ({ ...s, pfad: `/abrechnungen/o1%3A2025/${s.schluessel}` }));
    const mit = renderToStaticMarkup(createElement(Fortschritt, { schritte, aktuell: "bestaetigen" as const, offen: ["pruefen"] as const }));
    const ohne = renderToStaticMarkup(createElement(Fortschritt, { schritte, aktuell: "bestaetigen" as const }));
    expect(mit).toContain("(noch nicht erledigt)");
    expect(mit).toContain('href="/abrechnungen/o1%3A2025/pruefen"');
    expect(mit.match(/bg-green/g)?.length).toBe(1);
    expect(ohne.match(/bg-green/g)?.length).toBe(2);
  });
  it("der Lauf meldet Pruefen als offen, solange Hindernisse da sind", () => {
    const l = lies(`${lauf}layout.tsx`);
    expect(l).toContain("setPruefenOffen(p.hindernisse.length > 0)");
    expect(l).toContain('offen={pruefenOffen && aktuell !== "pruefen" ? ["pruefen"] : []}');
  });
});

describe("Bestaetigen ohne roten Kasten", () => {
  const b = lies(`${lauf}bestaetigen/page.tsx`);
  it("kein Fehlerkasten, sondern die Zahl der Angaben und ein Weg zu ihnen", () => {
    expect(b).not.toContain('titel="So kann noch nicht gerechnet werden"');
    expect(b).not.toContain('<Hinweis art="fehler" titel="So kann');
    expect(b).toContain("<Ueberschrift titel={angabenTitel(angaben)} />");
  });
  it("die Fragen stehen gleich hier, eine nach der anderen, und danach wird gerechnet", () => {
    expect(b).toContain("durchgang\n                onErledigt={nachAntwort}");
    expect(b).toContain("if (p.hindernisse.length === 0) setBefund(await api().abrechnungRechnen(id));");
    expect(lies("../hinderniswege.tsx")).toContain("if (durchgang) return <Durchgang zeilen={zeilen} />;");
  });
  it("gezaehlt wie im Schritt Pruefen", () => {
    expect(b).toContain("mitWegen ? ordnePunkte(pruefung.befunde, pruefung.gebuendelt ?? []).length : pruefung.hindernisse.length");
  });
});

describe("Einfache Fragen (2026-11-05, Nico)", () => {
  it("mehrere fehlende Personenzahlen sind ein Punkt", async () => {
    const { ordnePunkte } = await import("../hindernisbuendel");
    const p = (mv: string) => ({ art: "keine_personenzahl" as const, mietverhaeltnis: mv, ab: "2024-08-01", folgende_personen_hundertstel: null });
    expect(ordnePunkte([p("a"), { art: "keine_rechnung" }, p("b")])).toEqual([
      { art: "personen", indizes: [0, 2] },
      { art: "einzeln", index: 1 },
    ]);
    expect(ordnePunkte([p("a")])).toEqual([{ art: "einzeln", index: 0 }]);
  });
  it("fragt mit Vorschlag aus dem Vertrag nur Ja oder Nein", async () => {
    const { Personenfrage } = await import("../hinderniswege");
    const h = (mv: string) => ({ art: "keine_personenzahl" as const, mietverhaeltnis: mv, ab: "2024-08-01", folgende_personen_hundertstel: null, vorschlag: { quelle: "mieter" as const, personen_hundertstel: 200, beleg_id: null, stand: null } });
    const html = renderToStaticMarkup(createElement(Personenfrage, {
      fragen: [h("a"), h("b")],
      mietverhaeltnisse: [{ id: "a", einheit_bezeichnung: "EG links", bezeichnung: "M1" }, { id: "b", einheit_bezeichnung: "OG links", bezeichnung: "M2" }],
      onErledigt: () => {},
    }));
    /* Seit dem 2026-11-05 mit dem Namen der Mieter statt der Lage (Nico). */
    expect(html).toContain("Wohnen bei M1 und M2 ab dem 01.08.2024 mehr Personen als die Mieter aus dem Vertrag?");
    const ohneName = renderToStaticMarkup(createElement(Personenfrage, {
      fragen: [h("a")],
      mietverhaeltnisse: [{ id: "a", einheit_bezeichnung: "EG links", bezeichnung: " " }],
      onErledigt: () => {},
    }));
    expect(ohneName).toContain("Wohnen bei EG links ab dem 01.08.2024");
    /* Nur „Ja“ und „Nein“, Ja links (Nico). */
    expect(html).not.toContain("bei keinem");
    expect(html.indexOf(">Ja<")).toBeGreaterThan(-1);
    expect(html.indexOf(">Ja<")).toBeLessThan(html.indexOf(">Nein<"));
    expect(html).not.toContain("<input");
  });
  it("im Lauf speichert „Weiter“ die Felder, ohne eigenen Knopf", () => {
    const l = lies(`${lauf}layout.tsx`);
    expect(l).toContain("if (!(await vorWeiter.alle())) return;");
    expect(l).toContain("<VorWeiterAnbieter anmeldung={vorWeiter.anmeldung}>");
    /* Auch im Durchgang speichert „Weiter“ mit; der Knopf dort kommt dazu. */
    expect(lies("../flaechenfrage.tsx")).toContain("const imLauf = useVorWeiter(speichern, true);");
    expect(lies("../hinderniswege.tsx")).toContain("const imLauf = useVorWeiter(speichern, offenFelder);");
  });
  it("Pruefen: die Gruppe „Fragen“ nur mit dem, was das Rechnen anhaelt", () => {
    const s = lies(`${lauf}pruefen/page.tsx`);
    expect(s).toContain('<Kopfzeile titel="Fragen" />');
    /* Seit dem 2026-11-09 keine Fragen zu den Kosten mehr unter „Alles da“
       (Nico: „Das bricht das Vertrauen des Users“); ohne anhaltende Frage
       gibt es den Kasten nicht. */
    expect(s).toContain('{p.hindernisse.length > 0 ? (\n      <Hinweis art="neutral" ohneZeichen');
    expect(s).not.toContain("Kostendurchgang");
    expect(s).not.toContain("lueckeSetzen");
  });
  it("Kosten: oben die Fragen mit einem Durchgehen, darunter Kosten und Zahlungen zugeklappt", () => {
    /* Seit dem 2026-11-09 (Nico: „kann man das ruhiger abbilden?“). */
    const s = lies(`${lauf}kosten/page.tsx`);
    const fragen = s.indexOf("<Kostenfragen");
    const kosten = s.indexOf('<Klappzeile titel="Alle Kosten ansehen"');
    const tabelle = s.indexOf("<Positionstabelle");
    const zahlungen = s.indexOf("titel={`Zahlungen ");
    expect(fragen).toBeGreaterThan(-1);
    expect(kosten).toBeGreaterThan(fragen);
    expect(tabelle).toBeGreaterThan(kosten);
    expect(zahlungen).toBeGreaterThan(tabelle);
    expect(s).toContain("offenAmAnfang={offen > 0}");
    expect(s).not.toContain('titel="Kosten nach Art"');
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain("{kostenfragen(reihe.length)}");
    expect(k.match(/>\s*Durchgehen\s*</g)).toHaveLength(1);
    expect(k).toContain('{bestaetigteOffen ? "Zuklappen" : "Ändern"}');
    expect(k).toContain("<Kostendurchgang");
  });
  it("Personen: die bekannte Zahl steht im Feld, die Herkunft im Infoknopf daneben, ohne „Übernehmen“", () => {
    const h = lies("../hinderniswege.tsx");
    const frage = h.slice(h.indexOf("export function Personenfrage"), h.indexOf("export function Personenzahlfrage"));
    expect(frage).toContain('return n === null ? "" : personenzahlText(n);');
    /* Seit ADR 0474 im Infoknopf statt in Klammern. */
    expect(frage).toContain("text={`${h.vorschlag ? vorschlagsherkunft(h.vorschlag) : `ab ${datum(h.ab)} eingetragen`}.`");
    expect(frage).not.toContain("Übernehmen\n");
  });
  it("Flaeche: je Einheit der Hauptmieter, nicht die Lage; leer die Lage", () => {
    const mv = (vorname: string, nachname: string, aktuell: boolean) =>
      ({ hauptmieter: { vorname, nachname }, bezeichnung: "", aktuell }) as never;
    expect(mieterOderLage({ bezeichnung: "EG links", mietverhaeltnisse: [mv("Neu", "Mieterin", false), mv("Anna", "Mieterin", true)] })).toBe("Anna Mieterin");
    expect(mieterOderLage({ bezeichnung: "EG links", mietverhaeltnisse: [mv("Neu", "Mieterin", false)] })).toBe("Neu Mieterin");
    expect(mieterOderLage({ bezeichnung: "EG links", mietverhaeltnisse: [] })).toBe("EG links");
  });
  it("Bestaetigen: keine Zeile zum Stand unter der Liste", () => {
    const s = lies(`${lauf}bestaetigen/page.tsx`);
    expect(s).not.toContain("noch nicht freigegeben. Sie können weitergehen");
    expect(s).not.toContain("bereit für den Abschluss");
  });
  it("Bestaetigen: die Kosten des Objekts ohne Unterzeilen, je mit Info-Knopf", () => {
    const s = lies(`${lauf}bestaetigen/page.tsx`);
    const liste = s.slice(s.indexOf('titel="Kosten des Objekts"'), s.indexOf("</Umsatzliste>"));
    expect(liste).not.toContain("unterzeile=");
    /* Je Zeile ein Info-Knopf. Seit #1563 sind es bis zu sechs Zeilen
       (Leerstand, Rundung, Uebriges dazu), vorher drei. */
    expect(liste.match(/info=/g)?.length).toBe(liste.match(/<Umsatzzeile/g)?.length);
    expect(liste).toContain("Reste beim Runden");
  });
  it("Bestaetigen: „Tragen Sie gesamt“ statt „Beim Vermieter“, Freigeben mittig", () => {
    const s = lies(`${lauf}bestaetigen/page.tsx`);
    expect(s).toContain('titel="Tragen Sie gesamt"');
    expect(s).not.toContain('titel="Beim Vermieter"');
    expect(s).toContain('<span className="order-last flex basis-full items-center pl-[56px]');
  });
  it("das ⓘ einer Zeile steht ab Desktop als Flex-Block, mittig neben dem Namen", () => {
    expect(lies("../umsatzliste.tsx")).toContain("desktop:ml-0 desktop:flex desktop:shrink-0");
  });
  it("Finanzen: erklaerende Unterzeilen stehen im Info-Knopf", () => {
    const f = lies("../finanzen-ansicht.tsx");
    expect(f).not.toContain('unterzeile="an die Bank"');
    expect(f).not.toContain('unterzeile="in Jahreskaltmieten"');
    const w = lies("../../app/(anwendung)/finanzen/bewertungen/[id]/page.tsx");
    expect(w).not.toContain('unterzeile="an die Bank"');
    expect(w).not.toContain('unterzeile="ohne Stellplätze"');
    /* Bleiben: was zwei gleiche Titel unterscheidet und was einen Stand sagt. */
    expect(w).toContain('unterzeile="mit Wertsteigerung"');
    expect(w).toContain('unterzeile="geschätzt, nicht geprüft" unterzeileArt="pruefen"');
  });
  it("Abschluss: eine Ueberschrift ueber der Liste, kein Kasten mit dem Stand", () => {
    const s = lies(`${lauf}abschluss/page.tsx`);
    /* Seit dem 2026-11-10 steht bei einer fertigen statt „Abgeschlossen“
       die Erfolgsmeldung (abschluss-zur-zentrale.test.ts). */
    expect(s).toContain('titel={liste && offeneZeilen === 0 ? "Bereit zum Versand?" : "Abrechnungen an die Mieter"}');
    expect(s).not.toContain("Je Mietverhältnis: erstellen, ansehen, freigeben");
    expect(s.match(/<Ueberschrift\s+titel=\{liste && offeneZeilen/g)).toHaveLength(1);
  });
  it("im letzten Schritt steht unten rechts kein „Letzter Schritt“", () => {
    expect(lies(`${lauf}layout.tsx`)).not.toContain(">Letzter Schritt<");
  });
  it("die Zeilen zu den Kosten, in Ein- und Mehrzahl", () => {
    expect(ohneGepruefteRechnung(1)).toBe("1 Kostenart ohne geprüfte Rechnung");
    expect(ohneGepruefteRechnung(4)).toBe("4 Kostenarten ohne geprüfte Rechnung");
    expect(vorauszahlungAbweichendSatz(1)).toBe("1 Vorauszahlung weicht von Ihrer Abrechnung ab");
  });

  it("Kostendurchgang: zurück zur vorigen Frage, ein Nein wird dabei zurückgenommen", () => {
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain('aria-label="Zurück zur vorigen Frage"');
    expect(k).toContain('e.key === "ArrowLeft") zurueck()');
    expect(k).toMatch(/antworten\[stelle - 1\] === "nein"[^\n]*onGabEsDoch\(vorige\.code\)/);
    expect(k).toContain("onGabEsDoch={(k) => lueckeSetzen(k, false)}");
  });

  it("Kostenfragen: nach dem Durchgang ein Erfolg statt derselben Frage", () => {
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain("durchgegangen ? KOSTENFRAGEN_BEANTWORTET : KEINE_KOSTENFRAGEN");
    /* Seit #1626 haelt der Server „Eingetragene behalten“. */
    expect(k).toContain("onBehalten(karte.mv.id, true);");
    expect(k).toContain('onMerken(karte.code, "hochgeladen")');
    expect(k).toContain("hochgeladenNochPruefen(nochPruefen)");
    expect(KOSTENFRAGEN_BEANTWORTET).toBe("Alle Fragen zu den Kosten beantwortet");
    expect(hochgeladenNochPruefen(1)).toBe("1 hochgeladene Rechnung noch prüfen");
  });

  it("Kostenfragen: hochgeladen hält das Neuladen im Tab aus", () => {
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain("`kostenfragen:${abrechnungId}`");
    expect(k).toContain("sessionStorage.setItem(merkschluessel, JSON.stringify(neu))");
    expect(k).toContain("useState<Merkzettel>(() => merkzettelLesen(merkschluessel))");
  });

  it("Kostenfragen: nach dem Durchgang nur Zurückgelegtes, dann „für später“ mit „Jetzt beantworten“", () => {
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain("reihe.every((k) => spaeterSet.has(kartenschluessel(k)))");
    expect(k).toContain('onSpaeter(kartenschluessel(karte), was === "spaeter")');
    expect(k).toContain("Jetzt beantworten");
    expect(fragenFuerSpaeter(1)).toBe("1 Frage für später");
    expect(fragenFuerSpaeter(2)).toBe("2 Fragen für später");
  });
});
