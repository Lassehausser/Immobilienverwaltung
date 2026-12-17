import { IconHaken, IconDreieck, IconKreuz, IconMinus } from "./icons";

/* ===========================================================================
   StatusBadge.

   Kleintext mit Schnitt 500 und dem festen Statusicon des Designsystems:
   Erfolg = check, pruefen = triangle-alert, Fehler = x, neutral = minus.
   Die Farbe ist die zweite Unterscheidung, nie die einzige. Warnung und
   Fehler liegen farbtonnah beieinander - deshalb Dreieck gegen Kreuz.

   Statusformulierungen kommen in Kleinschreibung und ohne Warnruf:
   "zugeordnet", "Zuordnung pruefen", "Beleg fehlt", "bereit zum Abschluss".

   Icon 16px: kleiner als die Standardgroesse, weil die Marke auf Kleintext
   (13px) sitzt - im Designsystem unter Ikonografie vermerkt.
   =========================================================================== */

export type Statusart = "erfolg" | "pruefen" | "fehler" | "neutral";

/* Die Marke steht jetzt auf einer getoenten Flaeche statt frei im Text.

   Auf Glas hat farbiger Text zu wenig Halt: er sitzt auf einer Flaeche, die
   selbst schon Farbe von hinten durchlaesst, und verliert damit die Kante,
   die ihn als Marke lesbar macht. Die Toenung ist die Statusfarbe bei 8
   Prozent - dieselbe Stufe, die das Designsystem fuer Hinweisflaechen
   vorsieht, hier nur kleiner.

   Die Textfarbe bleibt unveraendert, und damit bleiben die geprueften
   Kontrastwerte gueltig: 8 Prozent derselben Farbe unter dem Text senken
   ihn rechnerisch kaum - Gruen auf Weiss faellt von 10,4:1 auf rund 9,6:1,
   Rot von 6,4:1 auf rund 6,0:1. Beide weiter ueber 4,5:1. */
const nachArt: Record<Statusart, { farbe: string; Icon: typeof IconHaken }> = {
  erfolg: { farbe: "text-green bg-green-08", Icon: IconHaken },
  pruefen: { farbe: "text-taupe bg-taupe-08", Icon: IconDreieck },
  fehler: { farbe: "text-red bg-red-08", Icon: IconKreuz },
  neutral: { farbe: "text-text/60 bg-beige-08", Icon: IconMinus },
};

export function Statusmarke({
  art,
  className = "",
  children,
}: {
  art: Statusart;
  className?: string;
  children: React.ReactNode;
}) {
  const { farbe, Icon } = nachArt[art];
  return (
    <span
      className={`inline-flex items-center gap-a2 whitespace-nowrap rounded-full px-a2 py-a1 text-klein font-medium ${farbe} ${className}`}
    >
      <Icon groesse={16} className="shrink-0" />
      {children}
    </span>
  );
}

/* Die Marke im Feld, rechtsbündig (Lasse, #1198, ADR 0409): „prüfen“ in
   Taupe, wie bisher unter dem Feld; „nicht gefunden“ grau, für eine
   Pflichtangabe, die das Lesen gar nicht fand (Nico in #1302: die Marke
   unter dem Feld unterschied beides, die Pille soll es auch).

   Kleiner als die Statusmarke und ohne Zeichen: sie sitzt im Feld, dessen
   Rahmen schon dieselbe Farbe hat, und muss neben dem Wert Platz lassen.
   Inter sitzt in einer festen Höhe optisch zu tief; um 0,085 em angehoben
   sind es über und unter den Buchstaben gleich viel bis zum Rand (gemessen
   am 2026-10-21: je 3,7 px, vorher 4,6 und 2,8). */
/* „nicht gelesen“ seit dem 2026-10-28: ein Feld, das die Lesung dieser Art
   gar nicht sucht (Messdienst: Rechnungsnummer und -datum). Grau wie „nicht
   gefunden“, denn auch hier ist nichts zu pruefen, nur einzutragen. */
export type Pillenart = "pruefen" | "nicht_gefunden" | "nicht_gelesen";

const PILLENTEXT: Record<Pillenart, string> = {
  pruefen: "prüfen",
  nicht_gefunden: "nicht gefunden",
  nicht_gelesen: "nicht gelesen",
};

export function Pruefpille({ art = "pruefen", className = "" }: { art?: Pillenart; className?: string }) {
  const ton = art === "pruefen" ? "border-taupe/50 bg-taupe-08 text-taupe" : "border-beige/50 bg-beige-08 text-text/60";
  return (
    <span
      className={
        "pointer-events-none inline-flex h-[1.25rem] items-center whitespace-nowrap rounded-full border " +
        "px-[0.5rem] text-[0.6875rem] font-medium leading-none " +
        `tracking-[0.01em] ${ton} ${className}`
      }
    >
      <span className="relative top-[-0.085em]">{PILLENTEXT[art]}</span>
    </span>
  );
}
