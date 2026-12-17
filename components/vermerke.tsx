import { mietsachenName } from "@/app/texte/mietsachen";
import { centAus } from "@/app/anbindung/format";
import { Textknopf } from "./knopf";

/* ===========================================================================
   Was ohne eigenen Betrag zur Einheit gehoert (ADR 0339, Issue #909).

   Seit #986 legt der Server nur noch an, was eigenes Geld kostet, als Sache
   am Mietverhaeltnis. Ein Keller ohne Preis, ein Stellplatz in der Miete
   oder eine Einbaukueche ist ein Vermerk an der Einheit: ohne Betragsfeld,
   in keiner Sollmiete. Die Uebernahme schreibt ihn selbst; loeschen laesst
   er sich noch nicht.

   Zwei Arten nebeneinander, wie Lasse es fuer die Anzeige beschreibt: oben
   die Sachen mit Betrag, darunter diese Liste. PLATZHALTER fuer die Saetze:
   Wortlaut offen, Meldungsdurchsicht.
   =========================================================================== */

export type Vermerkzeile = { art_code: string; bezeichnung: string | null; anzahl: number | null; nummer: string | null };

/* „Keller Nr. 3“, „Stellplatz (2)“, „Einbauküche“. Nur Schreibweise. */
export function vermerktext(v: Vermerkzeile): string {
  const art = mietsachenName(v.art_code);
  const lage = v.bezeichnung?.trim() ?? "";
  const name = lage && lage.toLowerCase() !== art.toLowerCase() ? `${art}, ${lage}` : art;
  return [name, v.anzahl !== null && v.anzahl > 1 ? `(${v.anzahl})` : null, v.nummer ? `Nr. ${v.nummer}` : null]
    .filter(Boolean)
    .join(" ");
}

export const VERMERKE_SATZ = "Gehört zur Einheit, ohne eigenen Betrag";

/* Unter dem leeren Betragsfeld einer mitvermieteten Sache, im
   Pruefbildschirm und im Schritt Mieter, solange das Feld leer ist: ohne
   Betrag ueber 0 macht der Server daraus einen Vermerk (lib/server/
   stammdaten.ts, `schreibeMietsachen`; ADR 0339). Entschieden von Nico am
   2026-10-15 (Nachpruefung #909). */
export const OHNE_BETRAG_SATZ = "Ohne Betrag wird es als ‚gehört zur Einheit‘ vermerkt.";

/* Die Aussage zum Vermerk im Info-Text „Mitvermietet“, eine Quelle fuer den
   Schritt Mieter und den Pruefbildschirm (Nico, 2026-10-15). Ohne Ort und
   ohne Handlung (Pruefrunde 1): im Schritt Mieter stehen die Vermerke oben an
   der Einheit und es wird gespeichert, im Pruefbildschirm stehen sie unter
   den Sachen und es wird uebernommen. */
export const VERMERK_INFO = "Was ohne eigenen Betrag dazugehört, wird an der Einheit vermerkt, auch eine Zeile ohne Betrag.";

/* Ob eine Sache ohne Betrag ist, so wie der Server sie liest: kein Betrag
   ueber 0 (`schreibeMietsachen` in lib/server/stammdaten.ts, ADR 0339). Leer,
   0,00 und Unlesbares zaehlen gleich. Eine Regel fuer den Pruefbildschirm und
   den Schritt Mieter. */
export function ohneBetrag(betraege: readonly string[]): boolean {
  return betraege.every((t) => !((centAus(t) ?? 0) > 0));
}

export function Vermerkliste({ vermerke, className = "", onBetrag, betragMoeglich }: {
  vermerke: readonly Vermerkzeile[];
  className?: string;
  /* Im Schritt Mieter: „+ Betrag“ hinter jedem Vermerk legt die Sache als
     Zeile unter „Mitvermietet“ an. Mit Betrag gespeichert, verbraucht der
     Server den Vermerk (#1370). */
  onBetrag?: (v: Vermerkzeile) => void;
  /* Ohne Wirkung am Server kein Knopf, etwa wenn dieselbe Sache schon da ist. */
  betragMoeglich?: (v: Vermerkzeile) => boolean;
}) {
  if (vermerke.length === 0) return null;
  /* In einer Zeile, getrennt durch „·“ (Nico, 2026-10-24: platzsparend).
     Der Punkt trennt die Vermerke, das Komma Art und Bezeichnung desselben
     (`vermerktext`); so liest sich „Einbauküche, Küche“ nicht wie zwei Sachen
     (#1241, Notiz 4; bis dahin je Vermerk eine Zeile mit Punkt). */
  return (
    <p className={`text-klein text-text/60 ${className}`}>
      {VERMERKE_SATZ}:{" "}
      {vermerke.map((v, i) => (
        <span key={i}>
          {i > 0 ? " · " : null}
          <span className="text-text">{vermerktext(v)}</span>
          {onBetrag && (betragMoeglich?.(v) ?? true) ? (
            <>
              {" "}
              <Textknopf className="text-klein" onClick={() => onBetrag(v)}>+ Betrag</Textknopf>
            </>
          ) : null}
        </span>
      ))}
    </p>
  );
}
