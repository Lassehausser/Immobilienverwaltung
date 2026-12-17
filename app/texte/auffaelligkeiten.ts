// Die Saetze zu den Auffaelligkeiten einer Praxiszeile (ADR 0097).
//
// Der Kern (lib/umlagepraxis.ts) sagt, WARUM eine Zeile hinsehen verlangt -
// acht Arten, als Befund mit Feldern, ohne deutschen Satz. Was der Vermieter
// liest, steht hier und gehoert der Oberflaeche (ADR 0049). Der Typ kommt
// direkt aus dem Kern: lib/umlagepraxis.ts liegt unter lib/ und darf
// importiert werden. Eine neue Art ohne Satz ist damit ein Uebersetzerfehler.
//
// Zwei Toene, und der Unterschied ist Absicht:
// - `schluessel_gewechselt` ist eine FRAGE, keine Beanstandung. Ob ein Wechsel
//   zu beanstanden ist, bleibt rechtlich ungeprueft (ADR 0097, Offene Punkte);
//   eine Frage behauptet nichts. Die Antwort wird als Begruendung festgehalten.
// - `beanstandet` nennt eine scharfe Regel aus lib/umlagepruefung.ts. Heute
//   steht dort jede Regel auf "ungeprueft" und schlaegt nie an; der Satz muss
//   trotzdem da sein, weil das Scharfschalten dort eine Ein-Wort-Aenderung
//   ist und die Oberflaeche dann nicht stumm bleiben darf.

import type { Auffaelligkeit } from "@/lib/umlagepraxis";
import type { Beanstandung } from "@/lib/umlagepruefung";
import { UMLAGESCHLUESSEL_TEXT, UMLAGESCHLUESSEL_ERLAEUTERUNG, type Positionsschluessel } from "@/app/anbindung";

/* Der Schluessel im Satz: "Wohnfläche", "nicht umlagefähig". */
function schluesselText(s: Positionsschluessel): string {
  return s === "nicht_umlagefaehig" ? "nicht umlagefähig" : UMLAGESCHLUESSEL_TEXT[s];
}

/* Die fuenf Regeln, gegen die eine Kostenart verstossen kann - als Satz, der
   die Regel nennt, nicht das Urteil. */
const REGELN: Record<Beanstandung["art"], string> = {
  nicht_umlagefaehig_verteilt: "Diese Kostenart gilt nach dem Katalog als nicht umlagefähig, wurde aber verteilt.",
  schluessel_gewechselt: "Der Schlüssel hat gegenüber dem Vorjahr gewechselt.",
  /* Zweiter Satz seit Issue #174: die Spanne gilt je Kostentopf, und genau
     diese Verwechslung ist im Testdurchlauf vom 2026-09-18 aufgekommen. Die
     Regel schweigt heute, weil ihre Grundlage `ungeprueft` ist - der Satz muss
     trotzdem stimmen, wenn sie scharf geschaltet wird. */
  verbrauchsanteil_ausser_spanne: "Der Verbrauchsanteil liegt außerhalb der Spanne von 50 bis 70 Prozent. "
    + "Die Spanne gilt für Heizung und Warmwasser getrennt.",
  umlage_ohne_vereinbarung: "Diese Kostenart wurde umgelegt, ohne dass der Vertrag es vereinbart.",
  frist_abgelaufen: "Die Abrechnung ist nach Ablauf der Frist erstellt worden.",
};

type Texte = {
  [K in Auffaelligkeit["art"]]: (a: Extract<Auffaelligkeit, { art: K }>, blatt: (id: string) => string) => string;
};

const TEXTE: Texte = {
  beanstandet: (a) =>
    (REGELN as Record<string, string | undefined>)[a.regel] ?? `Eine Prüfregel schlägt an: ${a.regel}.`,
  schluessel_gewechselt: (a) =>
    `Bisher galt „${schluesselText(a.bisher)}“, seit ${a.bisherAbJahr}. Warum hat sich der Schlüssel geändert?`,
  blaetter_uneins: (a, blatt) =>
    `Die Abrechnungen sind sich nicht einig: ${a.abweichendeBlaetter.length === 1 ? "eine Abrechnung weicht" : `${a.abweichendeBlaetter.length} Abrechnungen weichen`} von ${a.von} ab (${a.abweichendeBlaetter.map(blatt).join(", ")}). Vorbelegt ist die Mehrheit.`,
  ohne_mehrheit: (a) =>
    `Die Abrechnungen nennen verschiedene Schlüssel ohne Mehrheit (${a.werte.map((w) => schluesselText(w as Positionsschluessel)).join(", ")}). Nichts ist vorbelegt. Wählen Sie selbst.`,
  keine_zuordnung: (a) =>
    a.kostenart && a.schluessel
      ? "Weder die Kostenart noch der Schlüssel ließen sich zuordnen. Nichts ist vorbelegt. Wählen Sie selbst."
      : a.kostenart
        ? "Die Kostenart ließ sich keinem Katalogeintrag zuordnen. Wählen Sie selbst."
        : "Der Schlüssel ließ sich nicht deuten. Nichts ist vorbelegt. Wählen Sie selbst.",
  neue_kostenart: () =>
    "Diese Kostenart trat bisher nicht auf. Sehen Sie einmal hin, danach gilt sie wie die übrigen.",
  geteilter_schluessel_ohne_darstellung: (a) =>
    `Die Abrechnung verteilt geteilt: ${a.grundanteilHundertstel / 100} % Grundanteil, der Rest nach Verbrauch. Für einen geteilten Schlüssel gibt es hier noch keine Darstellung. Vorbelegt ist die Verteilung des Restes.`,
  externe_abrechnung_ohne_betraege: (a) =>
    `Der Schlüssel wäre „${schluesselText("externe_abrechnung")}“ (${UMLAGESCHLUESSEL_ERLAEUTERUNG.externe_abrechnung}), aber nur ${a.aufBlaettern} von ${a.vonBlaettern} Abrechnungen nennen einen Betrag je Einheit. Ohne alle Beträge lässt sich nichts übernehmen. Wählen Sie einen anderen Schlüssel, dann wird automatisch verteilt.`,
};

/** Der Satz zu einer Auffaelligkeit. `blatt` macht aus der Belegkennung den Dateinamen. */
export function auffaelligkeitText(a: Auffaelligkeit, blatt: (id: string) => string): string {
  const text = TEXTE[a.art] as (x: Auffaelligkeit, blatt: (id: string) => string) => string;
  return text(a, blatt);
}
