import { belegOffen, type Beleg, type Objekt, type OffenePunkteJeObjekt } from "@/app/anbindung";
import { anzahl } from "@/app/anbindung/format";
import type { Luecke } from "@/app/einrichtung/abschluss/vollstaendigkeit";
import { aktuellesMv } from "./objekt-ansicht";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Was an einem Objekt offen ist, fuer die Objektseite und die Zentrale.

   Bis zum 2026-10-09 zaehlten beide verschieden: die Zentrale ihre Aufgaben
   je Objekt (leere Einheiten, Zustimmungen, Mietverhaeltnisse, die bald
   enden), die Objektseite ihre offenen Punkte. Dasselbe Objekt stand auf der
   einen Seite mit "4 Punkte offen", auf der anderen mit "5" (Testlauf vom
   2026-10-09: die fehlende Heizung zaehlte nur die Objektseite). Jetzt
   zaehlen beide hier, nach der Liste, die die Objektseite zeigt.
   =========================================================================== */

/* Was an diesem Haus fehlt und sich auf einer Karte ergänzen lässt, je Punkt
   eine Lücke (Wunsch des Projektinhabers vom 2026-09-30): ein Klick auf den
   offenen Punkt bringt die eine Frage in die Mitte, wie auf dem Abschluss
   (ADR 0207), statt das ganze Formular zu öffnen. Abgelesen aus dem Bestand,
   nichts gerechnet. Die Reihenfolge ist die der offenen Punkte. */
export function objektLuecken(o: Objekt): Luecke[] {
  const raus: Luecke[] = [];
  const href = `/objekte/${encodeURIComponent(o.id)}`;
  if (!o.heizungsart) {
    raus.push({ text: "Die Heizung ist noch nicht angegeben.", href, ziel: { art: "heizung", objektId: o.id } });
  }
  const namen = new Map<string, number>();
  o.einheiten.forEach((e, i) => {
    const name = einheitName(e.bezeichnung, i + 1);
    const schon = namen.get(name.toLowerCase()) ?? 0;
    namen.set(name.toLowerCase(), schon + 1);
    const ort = { objektId: o.id, einheitId: e.id };
    if (schon === 1) {
      raus.push({ text: `Zwei Einheiten heißen „${name}“.`, href, ziel: { art: "einheitname", ...ort } });
    }
    /* Eine fehlende Wohnflaeche ist hier kein offener Punkt mehr (ADR 0318,
       Punkt 5, #786): die Abrechnung fragt nach ihr, wenn nach Flaeche
       verteilt wird (`keine_wohnflaeche`). Bis zum 2026-10-08 stand hier
       "Bei … fehlt die Wohnfläche." */
    /* Nur eine Einheit, die noch nie ein Mietverhältnis hatte: die Karte legt
       das erste an. Nach einem Auszug gehört der neue Vertrag auf die
       Mieterseite, wo der alte steht. */
    if (e.wird_vermietet && e.mietverhaeltnisse.length === 0) {
      raus.push({ text: `${name} hat kein laufendes Mietverhältnis.`, href, ziel: { art: "mietverhaeltnis", ...ort } });
    }
  });
  return raus;
}

/* Einheiten nach einem Auszug ohne laufendes Mietverhaeltnis: der neue Vertrag
   gehoert neben den alten, nicht auf eine Karte. */
export function nachAuszugOhneMv(o: Objekt): { einheitId: string; name: string }[] {
  return o.einheiten.flatMap((e, i) =>
    e.wird_vermietet && e.mietverhaeltnisse.length > 0 && !aktuellesMv(e)
      ? [{ einheitId: e.id, name: einheitName(e.bezeichnung, i + 1) }]
      : []);
}

/* Wie viele Punkte an diesem Objekt offen sind, so wie die Objektseite sie
   auflistet: Luecken, Einheiten nach einem Auszug, offene Rechnungen. Ein
   Zaehlen von Eintraegen, kein Rechnen mit Werten. */
export function objektPunkteZahl(o: Objekt, belege: Beleg[]): number {
  const rechnungen = belege.filter((b) => b.objekt_id === o.id && b.kostenbeleg && belegOffen(b).length > 0).length;
  return objektLuecken(o).length + nachAuszugOhneMv(o).length + rechnungen;
}

/* ===========================================================================
   Was die naechste Abrechnung eines Objekts anhaelt, als Saetze fuer die
   Zentrale (Warndreieck) und die Objektseite (Offene Punkte). Seit dem
   2026-11-03, ADR 0454 Punkt 5: die offenen Punkte des Servers (ADR 0273)
   und die unvollstaendigen Rechnungen, die der Server dort nicht schon nennt.
   Heizung, doppelter Einheitenname und Leerstand nach Auszug zaehlen nicht
   mehr; sie halten keine Abrechnung an (Lasse, Testlauf 2026-11-02).
   Gleiche Punkte stehen als eine Zeile mit den Einheiten.
   =========================================================================== */

export type Objektwarnung = {
  text: string;
  /* Das Abrechnungsjahr, aus dem der Punkt kommt; bei den Rechnungen null. */
  jahr: number | null;
  rechnungen?: true;
};

export function objektWarnungen(o: Objekt, offene: readonly OffenePunkteJeObjekt[], belege: readonly Beleg[]): Objektwarnung[] {
  const eigene = offene.filter((p) => p.objekt_id === o.id);
  const hindernisse = eigene.flatMap((p) => p.hindernisse.map((h) => ({ h, jahr: p.jahr })));
  const genannt = new Set(hindernisse.flatMap(({ h }) => ("beleg" in h ? [h.beleg] : [])));
  const rechnungen = belege.filter((b) => b.objekt_id === o.id && b.kostenbeleg && belegOffen(b).length > 0 && !genannt.has(b.id)).length;
  /* Dieselbe Einheit einmal, auch bei Vor- und Nachmieter. */
  const gruppen = new Map<string, { einheiten: Set<string>; jahr: number }>();
  const saetze = new Map<string, number>();
  for (const { h, jahr } of hindernisse) {
    const s = hindernisSatz(h, o);
    if (typeof s === "string") { if (!saetze.has(s)) saetze.set(s, jahr); }
    else {
      const g = gruppen.get(s.gruppe) ?? { einheiten: new Set<string>(), jahr };
      g.einheiten.add(s.einheit);
      gruppen.set(s.gruppe, g);
    }
  }
  return [
    ...[...gruppen].map(([gruppe, g]) => ({ text: `${gruppe}: ${nennenAlle([...g.einheiten])}`, jahr: g.jahr })),
    ...[...saetze].map(([text, jahr]) => ({ text, jahr })),
    ...(rechnungen > 0
      ? [{ text: `${anzahl(rechnungen)} ${rechnungen === 1 ? "Rechnung ist" : "Rechnungen sind"} noch unvollständig.`, jahr: null, rechnungen: true as const }]
      : []),
  ];
}

/* ein Satz je offenem Punkt des Servers, fuer das Dreieck. Die Einheit
   kommt aus dem Bestand, das Fehlen vom Server. Was hier keinen eigenen Satz
   hat, zaehlt trotzdem mit. */
type Hindernis = OffenePunkteJeObjekt["hindernisse"][number];
export function hindernisSatz(h: Hindernis, o: Objekt): string | { gruppe: string; einheit: string } {
  const einheit = (mv: string) => o.einheiten.find((e) => e.mietverhaeltnisse.some((m) => m.id === mv))?.bezeichnung.trim() || "eine Einheit";
  const rechnung = (l: string | null) => (l ? `Rechnung ${l}` : "Eine Rechnung");
  switch (h.art) {
    case "keine_wohnung": return "Noch keine Einheit angelegt.";
    case "kein_mietverhaeltnis": return "Im Abrechnungszeitraum ist kein Mietverhältnis erfasst.";
    case "keine_vorauszahlung": return { gruppe: "Vorauszahlung fehlt", einheit: einheit(h.mietverhaeltnis) };
    case "vorauszahlung_geleistet_offen": return { gruppe: "Geleistete Vorauszahlung offen", einheit: einheit(h.mietverhaeltnis) };
    case "keine_personenzahl": return { gruppe: "Personenzahl fehlt", einheit: einheit(h.mietverhaeltnis) };
    case "auszug_vorlaeufig": return { gruppe: "Auszugsdatum vorläufig", einheit: einheit(h.mietverhaeltnis) };
    case "personenzahl_bestaetigen": return "Die Personenzahlen sind zu bestätigen.";
    case "keine_rechnung": return "Im Abrechnungszeitraum ist noch keine Rechnung erfasst.";
    case "beleg_ungeprueft": return `${rechnung(h.lieferant)} ist noch nicht geprüft.`;
    case "zahlungsangabe_fehlt": return `${rechnung(h.lieferant)}: Die Zahlungsangabe fehlt.`;
    case "keine_wohnflaeche": return "Die Wohnfläche fehlt.";
    case "keine_miteigentumsanteile": return "Die Miteigentumsanteile fehlen.";
    default: return "Ein Punkt hält die Abrechnung an.";
  }
}

/* Alle Namen, mit „und“ vor dem letzten. */
function nennenAlle(namen: string[]): string {
  return namen.length <= 1 ? (namen[0] ?? "") : `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}
