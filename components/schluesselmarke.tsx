import { IconEuro, IconGebaeude, IconPerson, IconTacho } from "./icons";
import { UMLAGESCHLUESSEL_TEXT, type Umlageschluessel } from "@/app/anbindung/typen";

/* ===========================================================================
   Verteilerschluessel mit dem Zeichen ihrer Art (ADR 0462, ersetzt 0410).

   Fuenf Arten, nach der Frage, woran der Anteil einer Wohnung haengt. Das
   Zeichen gehoert der Art, nicht dem Schluessel. Es steht gedaempft grau
   vor dem Namen, ohne Flaeche, Rand oder eigene Farbe: bis zum 2026-11-05
   trug jede Art eine farbige Pille, und eine lange Kostenliste wurde davon
   unruhig (Nico).
   =========================================================================== */

export type Schluesselwahl = Umlageschluessel | "nicht_umlagefaehig";
export type Schluesselart = "groesse" | "personen" | "verbrauch" | "wohnung" | "vermieter";

export const ART_DES_SCHLUESSELS: Record<Schluesselwahl, Schluesselart> = {
  wohnflaeche: "groesse",
  miteigentumsanteile: "groesse",
  personen: "personen",
  verbrauch: "verbrauch",
  externe_abrechnung: "verbrauch",
  einheiten: "wohnung",
  direktzuordnung: "wohnung",
  nicht_umlagefaehig: "vermieter",
};

/* Die Ueberschriften der Gruppen in der Auswahl. PLATZHALTER: Wortlaut der
   Meldungsdurchsicht (ADR 0334). */
export const ARTNAME: Record<Schluesselart, string> = {
  groesse: "Nach Größe",
  personen: "Nach Personen",
  verbrauch: "Nach Verbrauch",
  wohnung: "Je Einheit",
  vermieter: "Trägt der Vermieter",
};

const REIHENFOLGE: Schluesselart[] = ["groesse", "personen", "verbrauch", "wohnung", "vermieter"];

export function schluesseltext(s: Schluesselwahl): string {
  return s === "nicht_umlagefaehig" ? "Nicht umlagefähig, trägt der Vermieter" : UMLAGESCHLUESSEL_TEXT[s];
}

/* Grundriss: im Satz der Zeichen gibt es ihn nicht, er ist hier gezeichnet,
   im Strich der anderen (20er Raster, 1,5 Linie). */
function IconGrundriss({ groesse = 16, className }: { groesse?: number; className?: string }) {
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="3" y="3" width="14" height="14" rx="1.5" />
      <path d="M3 10h7V3M10 10v7" />
    </svg>
  );
}

function Zeichen({ art }: { art: Schluesselart }) {
  const p = { groesse: 14, className: "shrink-0" };
  if (art === "groesse") return <IconGrundriss {...p} />;
  if (art === "personen") return <IconPerson {...p} />;
  if (art === "verbrauch") return <IconTacho {...p} />;
  if (art === "wohnung") return <IconGebaeude {...p} />;
  return <IconEuro {...p} />;
}

export function Schluesselmarke({
  schluessel,
  text,
  imFeld = false,
  className = "",
}: {
  schluessel: Schluesselwahl;
  /* In einer Auswahl so gross wie deren Text: bis zum 2026-11-06 stand der
     gewaehlte Schluessel kleiner als „Schlüssel wählen“ daneben (Nico). */
  imFeld?: boolean;
  /* Ohne Angabe der Name des Schluessels. */
  text?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex max-w-full items-center gap-a1 whitespace-nowrap ${imFeld ? "text-fliess" : "text-klein"} text-text ${className}`}>
      <span className="text-text/55"><Zeichen art={ART_DES_SCHLUESSELS[schluessel]} /></span>
      <span className="truncate">{text ?? schluesseltext(schluessel)}</span>
    </span>
  );
}

/* Die Auswahl, nach Art gruppiert. Steht ein Schluessel aus dem Vorjahr
   fest, steht er zuerst, mit dem Jahr dazu. `ohne` laesst Schluessel weg,
   die an dieser Stelle nicht waehlbar sind. */
export function schluesselauswahl({
  leer = "Schlüssel wählen",
  vorjahr = null,
  ohne = [],
}: {
  leer?: string;
  vorjahr?: { schluessel: Schluesselwahl; jahr: number | null } | null;
  ohne?: readonly Schluesselwahl[];
} = {}): { wert: string; text: string; gruppe?: string }[] {
  const alle = (Object.keys(ART_DES_SCHLUESSELS) as Schluesselwahl[]).filter((s) => !ohne.includes(s));
  const oben = vorjahr && alle.includes(vorjahr.schluessel)
    ? [{ wert: vorjahr.schluessel, text: schluesseltext(vorjahr.schluessel), gruppe: vorjahr.jahr ? `Wie ${vorjahr.jahr}` : "Wie bisher" }]
    : [];
  return [
    { wert: "", text: leer },
    ...oben,
    ...REIHENFOLGE.flatMap((art) =>
      alle.filter((s) => ART_DES_SCHLUESSELS[s] === art).map((s) => ({ wert: s, text: schluesseltext(s), gruppe: ARTNAME[art] })),
    ),
  ];
}

/* Die Marke fuer den Wert einer Auswahl, oder nichts, solange nichts
   gewaehlt ist. Fuer `anzeige` an der Liste, dort in deren Schriftgroesse;
   `imFeld = false` fuer die Marke im Fliesstext. */
export function markeFuer(wert: string | null | undefined, imFeld = true): React.ReactNode | undefined {
  return wert && wert in ART_DES_SCHLUESSELS ? <Schluesselmarke schluessel={wert as Schluesselwahl} imFeld={imFeld} /> : undefined;
}
