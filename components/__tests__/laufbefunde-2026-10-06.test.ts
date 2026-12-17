import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Befunde aus dem Lauf vom 2026-10-06, Oberflaechenteil: #792 (Blatt springt,
   Profil dauernd), #799 (vier Texte und Layouts), #797 (Anschrift nach dem
   Auszug nur bei Auszug), #793 (nach dem Entfernen in der Sammelpruefung
   bleiben).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("#792", () => {
  it("die Blattansicht faehrt nur bei einer neuen Seite, nicht wenn kein Rahmen mehr aktiv ist", () => {
    const b = lies("../blattpruefer.tsx");
    expect(b).not.toContain("gemeldet.current === seite");
    expect(b).toContain("if (zuletztAngefahren.current === seite) return;");
    expect(b).toContain("zuletztAngefahren.current = seite;");
  });
  it("das Profil haengt am Dokument, nicht am jedes Mal neuen Vorschlag", () => {
    const p = lies("../pruefbildschirm.tsx");
    /* Seit ADR 0389 (#910) laedt die Karte das Profil gar nicht mehr: ob
       gefragt wird, sagt der Server (`vermieter_abgleich`). */
    expect(p).not.toContain("setProfilnamen");
  });
});

describe("#799", () => {
  const m = lies("../rechnungsmaske.tsx");
  it("kein Foto-Satz, kein Freiwillig, der Grund am grauen Betrag", () => {
    expect(m).not.toContain("Ein Foto vom Handy reicht.");
    expect(m).not.toContain('beschriftung="Genaues Zahlungsdatum"');
    expect(m).toContain('"Ergibt sich aus den Beträgen je Einheit."');
  });
  it("die Kostenarten nach dem Speichern als Liste mit Spalten, der Zeitraum einmal", () => {
    expect(m).toContain('<th className="py-a2 pr-a3 font-medium">Kostenart</th>');
    expect(m).toContain("const einZeitraum = zeitraeume.size === 1");
  });
});

describe("#797", () => {
  it("der Knopf zur Anschrift nach dem Auszug nur beim Mangel dazu", () => {
    const a = lies("../abrechnung-an-mieter.tsx");
    /* Seit #796 an der Kennung vom Server, der Satz bleibt Rueckfall. */
    expect(a).toContain('e.art === "anschrift_nach_auszug" && !anschriftOffen ? (');
    expect(a).toContain('satz.includes("Anschrift nach dem Auszug") ? "anschrift_nach_auszug"');
  });
});

describe("#793", () => {
  it("die Sammelpruefung bleibt nach dem Entfernen und oeffnet die naechste", () => {
    expect(lies("../../app/(anwendung)/belege/pruefen/page.tsx")).toContain("onEntfernt={entfernt}");
    expect(lies("../dokument-entfernen.tsx")).toContain("if (onEntfernt) onEntfernt();");
  });
  it("die Dokumentenliste fuehrt zurueck in die Sammelpruefung", () => {
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain("href={`/belege/pruefen?von=dokumente&");
  });
});
