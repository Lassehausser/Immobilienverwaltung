import { aktuellesMv } from "./objekt-ansicht";
import type { Abrechnung, Finanzuebersicht, Objekt, OffeneZustimmung, Stufenherkunft } from "@/app/anbindung";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Was in einem Zeitraum ein Datum hat: Vertragsenden, wirksame
   Mieterhöhungen, Fristen fälliger Abrechnungen, Ende einer Zinsbindung.

   Stand bis zum 2026-10-01 in der Startübersicht; jetzt hier, weil auch der
   Wochenrückblick (components/tagesgruss.tsx) die nächsten Termine nennt.
   Eine Regel an einer Stelle - an zweien wäre sie an einer bald falsch.

   Seit #1343 (erster Schritt der Fristen) dazu: eine künftige Stufe der
   Kaltmiete oder der Vorauszahlung, die schon am Mietverhältnis steht.
   Katalog und Stufen der Fristen sind offen in #1345 (Server) und #1346
   (Anzeige); eine ADR dazu gibt es noch nicht (#1366).

   Es wird nur verglichen, nicht gerechnet: Daten als JJJJ-MM-TT, die Frist
   einer Abrechnung kommt vom Server (`frist_ende`, Issue #491).
   =========================================================================== */

/* `art` fuer den Vorlauf je Art (Lasse, 2026-10-20). */
export type Terminart = "vertragsende" | "mieterhoehung" | "frist" | "zinsbindung" | "vorauszahlung" | "mietstufe";
export type Termin = { tag: string; text: string; href: string; art: Terminart };

/** Vorlauf je Art in Tagen (Lasse, 2026-10-20). Der Wochenrueckblick zeigt
    nur diese Arten, je mit ihrem Vorlauf; was hier fehlt, kommt dort nicht
    (ADR 0406: neue Vorauszahlungen und wirksame Mieterhoehungen absichtlich
    nicht). Bis zum 2026-10-23 in components/rueckblick.ts. */
export const VORLAUF: Partial<Record<Terminart, number>> = {
  vertragsende: 42,
  zinsbindung: 183,
};

/** „Demnächst“ auf dem Start: 90 Tage, und eine Art mit laengerem Vorlauf
    so frueh wie im Wochenrueckblick (#1343; Stufen offen in #1346). Kuerzer als 90 Tage wird
    keine Art: der Start zeigt nie spaeter als bisher. */
export const START_TAGE = 90;
export const startVorlauf = (art: Terminart) => Math.max(START_TAGE, VORLAUF[art] ?? 0);

const TAG_MS = 86_400_000;
/** Ein Datum, kein Geld: JJJJ-MM-TT plus n Tage. */
export const plusTage = (tag: string, n: number) => new Date(Date.parse(`${tag}T00:00:00Z`) + n * TAG_MS).toISOString().slice(0, 10);

/** Die Termine fuer „Demnächst“: je Art mit `startVorlauf`. `heute` als JJJJ-MM-TT. */
export function termineDemnaechst(lage: Omit<Parameters<typeof termineBilden>[0], "von" | "bis">, heute: string): Termin[] {
  const weitester = Math.max(START_TAGE, ...Object.values(VORLAUF));
  return termineBilden({ ...lage, von: heute, bis: plusTage(heute, weitester) })
    .filter((t) => t.tag <= plusTage(heute, startVorlauf(t.art)));
}


/* Eine Stufe mit bekanntem Stichtag nach dem Beginn. Die erste Stufe ist der
   Einzug, keine Aenderung; eine Stufe mit `gueltig_ab_fruehestens` hat keinen
   bekannten Tag (ADR 0236), `gueltig_ab` ist dort nur der spaeteste. */
const istAenderung = (s: { gueltig_ab: string } & Stufenherkunft, beginn: string) =>
  s.gueltig_ab > beginn && !s.gueltig_ab_fruehestens;

/* Woher die neue Kaltmiete stammt, wie der Server es sagt (ADR 0236). */
const kaltmieteHerkunft = (s: Stufenherkunft) =>
  s.herkunft?.art === "vertrag" ? " laut Vertrag" : s.herkunft?.art === "schreiben" ? " laut Mieterhöhung" : "";

export function termineBilden({
  objekte,
  zustimmungen,
  abrechnungen,
  finanzen,
  von,
  bis,
}: {
  objekte: Objekt[];
  zustimmungen: OffeneZustimmung[];
  abrechnungen: Abrechnung[];
  finanzen: Finanzuebersicht | null;
  /* Beide einschließlich, als JJJJ-MM-TT. `von` ist zugleich „heute" für
     die Frage, welche Abrechnung fällig ist. */
  von: string;
  bis: string;
}): Termin[] {
  const drin = (tag: string) => tag >= von && tag <= bis;
  const termine: Termin[] = [];

  for (const o of objekte) {
    o.einheiten.forEach((e, ei) => {
      const mv = aktuellesMv(e);
      if (mv?.ende && drin(mv.ende)) {
        termine.push({ art: "vertragsende", tag: mv.ende, text: `Vertragsende ${einheitName(e.bezeichnung, ei + 1)}, ${o.bezeichnung}`, href: `/objekte/${encodeURIComponent(o.id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}` });
      }
    });
  }
  /* Eine Stufe, die als „Mieterhöhung wirksam“ aus einer offenen Zustimmung
     kommt, steht nicht noch einmal da: gleiches Mietverhaeltnis, gleicher Tag. */
  const ausZustimmung = new Set(zustimmungen.map((z) => `${z.mietverhaeltnis_id}|${z.gilt_ab}`));
  for (const o of objekte) {
    o.einheiten.forEach((e, ei) => {
      const href = `/objekte/${encodeURIComponent(o.id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}`;
      const wo = `${einheitName(e.bezeichnung, ei + 1)}, ${o.bezeichnung}`;
      for (const m of e.mietverhaeltnisse) {
        if (m.beendet) continue;
        const neu = (s: { gueltig_ab: string } & Stufenherkunft) =>
          istAenderung(s, m.beginn) && drin(s.gueltig_ab) && !ausZustimmung.has(`${m.id}|${s.gueltig_ab}`);
        for (const k of m.kaltmieten ?? []) {
          if (neu(k)) termine.push({ art: "mietstufe", tag: k.gueltig_ab, text: `Neue Kaltmiete wirksam${kaltmieteHerkunft(k)}, ${wo}`, href });
        }
        for (const v of m.vorauszahlungen) {
          if (neu(v)) termine.push({ art: "vorauszahlung", tag: v.gueltig_ab, text: `Neue Vorauszahlung wirksam, ${wo}`, href });
        }
      }
    });
  }
  for (const z of zustimmungen) {
    if (drin(z.gilt_ab)) {
      const o = objekte.find((x) => x.einheiten.some((e) => e.mietverhaeltnisse.some((m) => m.id === z.mietverhaeltnis_id)));
      termine.push({ art: "mieterhoehung", tag: z.gilt_ab, text: `Mieterhöhung wirksam${o ? `, ${o.bezeichnung}` : ""}`, href: o ? `/objekte/${encodeURIComponent(o.id)}` : "/objekte" });
    }
  }
  /* Eine Frist je Tag, auch wenn mehrere Abrechnungen am selben Tag enden. */
  const fristTage = new Set<string>();
  for (const a of abrechnungen) {
    /* Abgeschlossen, nicht `status`: der bleibt nach Freigabe und Versand
       auf "entwurf", und eine versandte Abrechnung stand als Frist im
       Rueckblick (#1043, Punkt 4; wie #643, ADR 0283). */
    if (a.abgeschlossen || a.zeitraum_bis >= von) continue;
    if (a.frist_ende !== undefined && a.frist_ende !== null && drin(a.frist_ende)) fristTage.add(a.frist_ende);
  }
  for (const ende of fristTage) termine.push({ art: "frist", tag: ende, text: "Frist Betriebskostenabrechnung", href: "/abrechnungen" });
  for (const fo of finanzen?.objekte ?? []) {
    for (const d of fo.darlehen) {
      if (d.zinsbindungBis && drin(d.zinsbindungBis)) {
        termine.push({ art: "zinsbindung", tag: d.zinsbindungBis, text: `Zinsbindung endet, ${d.bezeichnung}`, href: `/finanzen/${encodeURIComponent(fo.objekt_id)}` });
      }
    }
  }
  return termine.sort((x, y) => x.tag.localeCompare(y.tag));
}
