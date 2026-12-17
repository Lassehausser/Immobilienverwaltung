import type { Anteilsvorbelegung, Schluesselvorlage } from "@/lib/vertrag";
import { betrag, datum } from "@/app/anbindung/format";

/* ===========================================================================
   Die Anteile einer Direktzuordnung an mehrere Einheiten in der
   Rechnungsmaske (ADR 0357, Issue #864, Server #1095).

   Je Einheit eine ganze Zahl ab 0, ohne Einheit: die Zahl der Geraete oder
   der Betrag einer frueheren Abrechnung. Verteilt wird am Server, im
   Verhaeltnis; die Maske rechnet nichts und zeigt keinen Betrag je Einheit.
   Vorbelegt still aus `Schluesselvorlage.anteile`, mit der Herkunft als
   Satz, ohne eigene Bestaetigung (ADR 0357, Punkt 2; ADR 0306). Hier steht
   nur Umfuellen und Lesen der Eingabe.
   =========================================================================== */

/**
 * Vorbelegte Anteile verwerfen, wenn Kostenart oder Objekt wechseln (Pruefung
 * von rechnungsmaske-server, Runde 7). Sie gehoeren zu derselben Kostenart
 * desselben Objekts (ADR 0357, Punkt 2); danach belegt `mitAnteilsvorlage`
 * neu vor. Vorbelegt und unveraendert heisst: `anteileHerkunft` ist gesetzt.
 * Jede Aenderung von Hand setzt sie auf null, und solche Anteile bleiben,
 * ebenso geladene aus einem Entwurf oder einer gespeicherten Rechnung (ohne
 * Herkunft).
 */
export function ohneVorbelegteAnteile(p: { anteileHerkunft?: Anteilsvorbelegung | null }): { anteile?: undefined; anteileHerkunft?: null } {
  return p.anteileHerkunft ? { anteile: undefined, anteileHerkunft: null } : {};
}

/** Was eine Zeile der Maske fuer die Vorbelegung der Anteile traegt. */
type Anteilszeile = {
  kostenart_code: string;
  umlageschluessel: string;
  einheit_id: string;
  anteile?: Record<string, string>;
  anteileHerkunft?: Anteilsvorbelegung | null;
};

/**
 * Die Anteile still vorbelegen (ADR 0357, Punkt 2): wird eine Zeile zur
 * Direktzuordnung ohne Einheit und hat sie noch keine Anteile, kommen sie aus
 * `Schluesselvorlage.anteile`, wenn das Objekt sie fuer diese Kostenart kennt.
 * Sonst bleibt `teil`, wie es ist. Nur Umfuellen. Bis Runde 7 der Pruefung
 * in components/rechnungsmaske.tsx; hier, damit es sich am Verhalten pruefen
 * laesst.
 */
export function mitAnteilsvorlage<P extends Anteilszeile>(
  praxis: { vorlagen?: Pick<Schluesselvorlage, "kostenart_code" | "anteile">[] } | null,
  p: P,
  teil: Partial<P>,
): Partial<P> {
  const neu = { ...p, ...teil };
  if (neu.umlageschluessel !== "direktzuordnung" || neu.einheit_id !== "" || neu.anteile !== undefined) return teil;
  const v = praxis?.vorlagen?.find((x) => x.kostenart_code === neu.kostenart_code)?.anteile ?? null;
  return v ? { ...teil, anteile: anteileAusVorlage(v), anteileHerkunft: v } : teil;
}

/** Die Anteile einer Vorbelegung als Text je Einheit, fuer die Felder. */
export function anteileAusVorlage(v: Pick<Anteilsvorbelegung, "anteile">): Record<string, string> {
  return Object.fromEntries(v.anteile.map((a) => [a.einheit_id, String(a.anteil)]));
}

/** Gespeicherte Anteile (Liste oder Abbildung) als Text je Einheit; undefined, wenn keine da sind. */
export function anteileAlsText(
  a: Array<{ einheit_id: string; anteil: number | null }> | Record<string, number> | undefined | null,
): Record<string, string> | undefined {
  if (!a) return undefined;
  const paare: [string, number | null][] = Array.isArray(a) ? a.map((x) => [x.einheit_id, x.anteil]) : Object.entries(a);
  if (paare.length === 0) return undefined;
  return Object.fromEntries(paare.map(([id, n]) => [id, n == null ? "" : String(n)]));
}

const GANZ = /^\d+$/;

/**
 * Die Einheiten, die ein Anteilsfeld haben: die des gewaehlten Objekts, ohne
 * Garagen (Pruefung, Runde 3, Befund 1). Nur sie gehen mit. Ein Anteil an
 * einer Einheit ohne Feld waere unsichtbar, und der Server lehnt einen
 * Anteil an einer Garage ab (`anteil_an_garage`).
 */
export function anteilsEinheiten(einheiten: { id: string; nutzungsart: string }[]): ReadonlySet<string> {
  return new Set(einheiten.filter((e) => e.nutzungsart !== "garage").map((e) => e.id));
}

const nurAngezeigte = (texte: Record<string, string>, angezeigt?: ReadonlySet<string>) =>
  Object.entries(texte).filter(([id]) => !angezeigt || angezeigt.has(id));

/**
 * Die ausgefuellten Anteile fuer das Bestaetigen. Ein leeres Feld geht nicht
 * mit: die Einheit traegt nichts. `falsch` nennt, was keine ganze Zahl ab 0
 * ist; dann wird nicht geschickt.
 */
export function anteileFuerEingabe(
  texte: Record<string, string>,
  angezeigt?: ReadonlySet<string>,
): { anteile: Record<string, number>; falsch: string[] } {
  const anteile: Record<string, number> = {};
  const falsch: string[] = [];
  for (const [id, roh] of nurAngezeigte(texte, angezeigt)) {
    const t = roh.trim();
    if (t === "") continue;
    if (GANZ.test(t)) anteile[id] = Number(t);
    else falsch.push(t);
  }
  return { anteile, falsch };
}

/** Dieselben Anteile fuer den Entwurf: jede Einheit mit Feld, ein leeres oder falsches als null. */
export function anteileFuerEntwurf(
  texte: Record<string, string>,
  angezeigt?: ReadonlySet<string>,
): { einheit_id: string; anteil: number | null }[] {
  return nurAngezeigte(texte, angezeigt).map(([einheit_id, roh]) => {
    const t = roh.trim();
    return { einheit_id, anteil: GANZ.test(t) ? Number(t) : null };
  });
}

/* --- Saetze (Platzhalter nach ADR 0334) ----------------------------------- */

export const ANTEILE_TEXT = {
  mehrere: "Mehrere Einheiten, nach Anteilen",
  ueberschrift: "Anteile je Einheit",
  ohneVorlage: "Eine Zahl je Einheit, etwa die Zahl der Geräte. Verteilt wird im Verhältnis; eine Einheit ohne Anteil trägt nichts.",
} as const;

/** Woher die vorbelegten Anteile stammen, in einem Satz mit dem Zusatz, dass sie sich aendern lassen. */
export function anteilHerkunftSatz(v: Anteilsvorbelegung): string {
  if (v.herkunft === "hand") return "Anteile wie bei einer früheren Rechnung dieser Kostenart. Sie können sie ändern.";
  const zeitraum = v.zeitraum_von && v.zeitraum_bis ? ` ${datum(v.zeitraum_von)}–${datum(v.zeitraum_bis)}` : "";
  /* Aus der Abrechnung sind die Anteile die Betraege je Wohnung in Cent
     (`anteileAusAlterAbrechnung`): „1390“ verstand niemand, gemeint sind
     13,90 € (Lasse, #1192, Notiz 32). Nur geschrieben, nicht gerechnet. */
  const betraege = v.anteile.filter((a) => a.anteil > 0).map((a) => `${betrag(a.anteil)} €`).join(" / ");
  return `${betraege ? `${betraege} aus` : "Anteile wie in"} Ihrer Abrechnung${zeitraum}${v.noch_nicht_geprueft ? ", noch nicht geprüft" : ""}. Sie können sie ändern.`;
}
