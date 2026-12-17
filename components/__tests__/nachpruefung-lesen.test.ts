import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { bereitAnzeige } from "@/components/leseleiste";
import { antwortGilt, fragtNochNach, lesetakt } from "@/components/lese-takt";
import { ABFRAGE_MS } from "@/components/lesevorgang";
import { verlassensender } from "@/components/pruefseite-verlassen";
import { NACHFRAGEN_HOECHSTENS_MS } from "@/components/lesevorgang";
import { sitzungspflege } from "@/app/anbindung/http";

/* ===========================================================================
   Nachprüfung zu #904, #1036 und #617 (2026-10-15).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const vertraege = { st: "mietvertrag", name: "Mietverträge", href: "/einrichtung/upload/mietvertraege/pruefen" };
const abrechnungen = { st: "betriebskostenabrechnung", name: "Abrechnungen", href: "/einrichtung/upload/abrechnung/pruefen" };

describe("„bereit zum Prüfen“ in der Leiste (#904, ADR 0326 Punkte 5 und 6)", () => {
  it("wie bisher: nichts läuft, nichts gescheitert, die Station in der Überschrift", () => {
    expect(bereitAnzeige([vertraege], false, false)).toEqual({ imTitel: vertraege, zeilen: [] });
  });
  it("Fall A: die Verträge sind bereit, die Abrechnungen laufen noch, der Knopf steht trotzdem", () => {
    expect(bereitAnzeige([vertraege], true, false)).toEqual({ imTitel: null, zeilen: [vertraege] });
  });
  it("Fall B: ein Dokument ist nicht lesbar, die Station ist trotzdem prüfbar", () => {
    expect(bereitAnzeige([vertraege], false, true)).toEqual({ imTitel: null, zeilen: [vertraege] });
  });
  it("zwei bereite Stationen: jede mit eigenem Knopf", () => {
    expect(bereitAnzeige([vertraege, abrechnungen], false, false)).toEqual({ imTitel: vertraege, zeilen: [abrechnungen] });
    expect(bereitAnzeige([vertraege, abrechnungen], true, false).zeilen).toEqual([vertraege, abrechnungen]);
  });
  it("die Leiste zeigt die Zeilen am Rand, und das Kreuz nimmt auch „bereit“ weg", () => {
    const l = lies("../leseleiste.tsx");
    expect(l).toContain("bereitZeilen.map((b) => (");
    expect(l).not.toContain("!laeuft && !mitte && bereitHin.length > 0 && probleme.length === 0");
    const v = lies("../lesevorgang.tsx");
    expect(v).toContain("funde: [], probleme: [], hinweise: [], bereit: [] }");
  });
  it("eine bereite Station bleibt bereit, wenn danach eine andere zu lesen beginnt", () => {
    const v = lies("../lesevorgang.tsx");
    expect(v).toContain("setStand((alt) => ({ ...LEER, stufe, von: schon.size, wiederaufgenommen, bereit: alt.bereit.filter((st) => st !== stufe) }));");
    expect(v).toContain("setStand((alt) => ({ ...LEER, stufe, von: neu.length, bereit: alt.bereit }));");
    expect(v).toContain("gemeldet.current.delete(`bereit:${stufe}`);");
  });
  it("wer die Prüfseite öffnet, bekommt die Meldung dieser Station nicht wieder, auch während anderswo gelesen wird", () => {
    const l = lies("../leseleiste.tsx");
    expect(l).toContain("bereitGesehen(hierBereit);");
    expect(l).toContain("if (!laeuft) quittiere();");
  });
});

describe("Rechnungen (#1036, ADR 0350)", () => {
  it("die Sammelprüfung lädt nach, solange gelesen wird, und sagt das wieder (Nico, 2026-10-15)", () => {
    const q = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    expect(q).toContain('"Eine Rechnung wird noch gelesen und kommt danach dazu."');
    expect(q).not.toContain("PLATZHALTER: Wortlaut offen, Frage");
    expect(q).toContain("const { runde, rundeFertig } = useLeseTakt(nochGelesenDa, belege !== null);");
    expect(q).toContain("}, [takt, laeuft, runde, rundeFertig]);");
    expect(q).toContain(".finally(() => { if (lebt) rundeFertig(); });");
  });
  it("das Nachladen lässt Auswahl und offene Karte stehen und verwirft veraltete Antworten", () => {
    const q = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    expect(q).toContain("if (!lebt || !antwortGilt(stand, lokal.current)) return;");
    expect(q).toContain("setAktiv((alt) => alt ?? aktuelleJetzt.current);");
    /* Jede eigene Aenderung an der Liste zaehlt: Speichern, ein Klick, Entfernen, Zurück, Zuordnen,
       seit ADR 0477 auch das Abschicken. */
    expect(q.match(/lokal\.current \+= 1;/g)?.length).toBe(7);
  });
  it("die Listen fragen nach, solange gelesen wird: nur gegen den Server, sichtbar und begrenzt", () => {
    expect(fragtNochNach(true, true, 0, true)).toBe(true);
    expect(fragtNochNach(false, true, 0, true)).toBe(false);
    expect(fragtNochNach(true, false, 0, true)).toBe(false);
    expect(fragtNochNach(true, true, NACHFRAGEN_HOECHSTENS_MS + 1, true)).toBe(false);
    /* Im versteckten Reiter pausiert es. */
    expect(fragtNochNach(true, true, 0, false)).toBe(false);
    const o = lies("../offene-rechnungen.tsx");
    expect(o).toContain("const { runde, rundeFertig } = useLeseTakt((offen ?? []).some(wirdGelesen), offen !== null);");
    expect(o).toContain("}, [takt, laeuft, runde, rundeFertig]);");
    expect(o).toContain(".finally(() => { if (aktiv) rundeFertig(); });");
    /* Ein Fehler laesst die alte Liste stehen. */
    expect(o).toContain(".catch(() => { if (aktiv) setOffen((alt) => alt ?? []); })");
    expect(lies("../lese-takt.ts")).toContain('document.addEventListener("visibilitychange", wechsel);');
  });
});

describe("Vermerke der Einrichtung (#617)", () => {
  it("die Ankunft vermerkt sich selbst, sie hängt nicht am Seitenrahmen", () => {
    expect(lies("../../app/einrichtung/angekommen/page.tsx"))
      .toContain('api().einrichtungVermerken({ art: "seite_besucht", seite: "/einrichtung/angekommen" }).catch(() => {})');
  });
  it("„Prüfseite verlassen“ auch beim Schließen, und nie doppelt", () => {
    const gesendet: boolean[] = [];
    const s = verlassensender((beimSchliessen) => gesendet.push(beimSchliessen));
    s.beimVerbergen();
    s.beimAbbau();
    expect(gesendet).toEqual([true]);
    /* Zurück aus dem Zwischenspeicher: das nächste Verlassen zählt neu. */
    s.beimZeigen(true);
    s.beimAbbau();
    expect(gesendet).toEqual([true, false]);
    s.beimZeigen(false);
    s.beimVerbergen();
    expect(gesendet).toEqual([true, false]);
  });
  it("beim Wechsel innerhalb der Anwendung wie bisher", () => {
    const gesendet: boolean[] = [];
    verlassensender((b) => gesendet.push(b)).beimAbbau();
    expect(gesendet).toEqual([false]);
  });
  it("die Anfrage überlebt das Schließen: `keepalive`, mit der Anmeldung im Kopf", () => {
    const h = lies("../../app/anbindung/http.ts");
    expect(h).toContain("...(keepalive ? { keepalive: true } : {}),");
    expect(h).toContain("keepalive: optionen?.beimSchliessen === true");
    const p = lies("../pruefseite-verlassen.ts");
    expect(p).toContain('window.addEventListener("pagehide", verbergen);');
    expect(p).toContain("{ beimSchliessen }");
  });
});

describe("Beim Schließen pflegt die Anfrage die Sitzung nicht (Prüfrunde zu #617)", () => {
  it("keepalive: nicht vorher erneuern, nach 401 nichts wiederholen, keine gefallene Sitzung melden", () => {
    expect(sitzungspflege({ keepalive: true })).toEqual({ vorherErneuern: false, nach401Erneuern: false, gefallenMelden: false });
  });
  it("sonst wie bisher", () => {
    expect(sitzungspflege({})).toEqual({ vorherErneuern: true, nach401Erneuern: true, gefallenMelden: true });
    expect(sitzungspflege({ zweiterVersuch: true })).toEqual({ vorherErneuern: true, nach401Erneuern: false, gefallenMelden: true });
    expect(sitzungspflege({ ohneSitzung: true })).toEqual({ vorherErneuern: false, nach401Erneuern: false, gefallenMelden: true });
  });
  it("rufEinzeln liest die Pflege und nicht mehr die Optionen einzeln", () => {
    const h = lies("../../app/anbindung/http.ts");
    expect(h).toContain("if (pflege.vorherErneuern && tokenLesen() !== null && laeuftBaldAb()) await erneuere();");
    expect(h).toContain("if (antwort.status === 401 && pflege.nach401Erneuern && tokenLesen() !== null) {");
    expect(h).toContain('if (f?.code === "nicht_angemeldet" && pflege.gefallenMelden && token !== null) meldeSitzungGefallen();');
  });
});

describe("Darstellung bei schmalen Bildschirmen und auf der Warteseite (UI-Prüfung, 2026-10-15)", () => {
  it("auf der Warteseite eine Zahl: die Leiste zeigt dort nur bereite andere Stationen, nie in der Mitte", () => {
    const w = lies("../warteseite.tsx");
    expect(w).toContain("useEffect(() => warteseiteSteht(), [warteseiteSteht]);");
    const l = lies("../leseleiste.tsx");
    expect(l).toContain("if (aufWarteseite) {");
    expect(l).toContain("if (bereitHin.length === 0) return null;");
    expect(l).toContain("if (!aufWarteseite || !mitte) return;");
    expect(lies("../lesevorgang.tsx")).toContain("aufWarteseite: warteseiten > 0, warteseiteSteht");
  });
  it("das Angebot der Warteseite bricht um, statt den Satz zu quetschen", () => {
    const w = lies("../warteseite.tsx");
    expect(w).toContain('<p className="min-w-0 flex-[1_1_240px] text-klein text-text/70">{angebot.satz}</p>');
    expect(w).toContain('className="ml-auto">{angebot.knopf}</Verweisknopf>');
  });
  it("„Gelesen, zu prüfen“: Marke und Knopf unter dem Namen, erst ab Tablet daneben", () => {
    const q = lies("../offene-rechnungen.tsx");
    expect(q).toContain('className="flex flex-col gap-a2 py-a3 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-a3"');
  });
  it("Hinweis: der Text behält 240 px, die Aktion rutscht sonst darunter und darf selbst umbrechen", () => {
    const s = lies("../schale.tsx");
    expect(s).toContain("flex flex-wrap items-center gap-x-a4 gap-y-a3");
    expect(s).toContain('<div className="flex min-w-0 flex-[1_1_240px] items-start gap-a2">');
    /* Auch eine umbrechende Knopfgruppe steht rechts. */
    expect(s).toContain('<div className="ml-auto flex max-w-full shrink-0 flex-wrap justify-end *:justify-end">{aktion}</div>');
  });
});

describe("Der Lese-Takt nach einer gescheiterten Runde (Prüfrunde 2)", () => {
  /* Eine Uhr zum Weiterdrehen von Hand. */
  const handuhr = () => {
    const wartet: { dann: () => void; ms: number }[] = [];
    return {
      wartet,
      uhr: (dann: () => void, ms: number) => {
        const e = { dann, ms };
        wartet.push(e);
        return () => { const i = wartet.indexOf(e); if (i >= 0) wartet.splice(i, 1); };
      },
      dreh: () => wartet.splice(0).forEach((e) => e.dann()),
    };
  };
  it("nach jeder Runde neu gestellt, auch wenn sie scheiterte", () => {
    const u = handuhr();
    let gefragt = 0;
    const t = lesetakt({ darf: () => true, frage: () => { gefragt += 1; }, uhr: u.uhr });
    t.stelle();
    expect(u.wartet.map((e) => e.ms)).toEqual([ABFRAGE_MS]);
    u.dreh();
    expect(gefragt).toBe(1);
    /* Ohne neue Antwort steht keine Uhr: die Runde muss sich melden. */
    expect(u.wartet).toHaveLength(0);
    /* Die Runde ist gescheitert und meldet sich trotzdem: die naechste Uhr steht. */
    t.stelle();
    u.dreh();
    expect(gefragt).toBe(2);
  });
  it("hoechstens eine Uhr, und keine, wenn nicht gefragt werden darf", () => {
    const u = handuhr();
    let darf = true;
    const t = lesetakt({ darf: () => darf, frage: () => {}, uhr: u.uhr });
    t.stelle();
    t.stelle();
    expect(u.wartet).toHaveLength(1);
    darf = false;
    t.stelle();
    expect(u.wartet).toHaveLength(0);
  });
  it("versteckt keine Uhr, wieder sichtbar sofort eine Frage, beim Verlassen nichts mehr", () => {
    const u = handuhr();
    let gefragt = 0;
    const t = lesetakt({ darf: () => true, frage: () => { gefragt += 1; }, uhr: u.uhr });
    t.stelle();
    t.sichtbarkeit(false);
    expect(u.wartet).toHaveLength(0);
    expect(gefragt).toBe(0);
    t.sichtbarkeit(true);
    expect(gefragt).toBe(1);
    t.stelle();
    t.ende();
    expect(u.wartet).toHaveLength(0);
  });
  it("eine Antwort gilt nur, wenn seit dem Abschicken keine eigene Aenderung dazukam", () => {
    expect(antwortGilt(3, 3)).toBe(true);
    expect(antwortGilt(3, 4)).toBe(false);
  });
});
