import Link from "next/link";
import { Karte } from "./schale";
import { IconHaken, IconPfeilRechts } from "./icons";

/* ===========================================================================
   Die Bausteine der fuenf Formregeln. → ADR 0211, Designsystem „Formregeln"

   Hauptkarte, Striche, Marke, Schrittfolge, Verweiszeile. Jede Seite baut
   ihre Aufgabe aus diesen Teilen, damit sie auf jeder Seite gleich aussieht
   und an derselben Stelle steht. Entstanden aus der neu gestalteten
   Startseite vom 2026-09-24.
   =========================================================================== */

export type Stand = "erledigt" | "jetzt" | "offen";

/* --- Striche ---------------------------------------------------------------
   Ein Strich je Schritt: Gruen erledigt, Textfarbe aktuell, Beige-32 offen.
   Kein Navy - dieselbe Regel wie beim Schrittindikator. Die Striche sind
   `aria-hidden`; die Zahl steht daneben im Text und traegt die Auskunft.

   `fest` gibt jedem Strich 14px statt die Breite aufzuteilen - fuer eine
   Zeile, in der die Striche neben Text stehen und nicht die Karte fuellen. */
export function Striche({
  staende,
  fest = false,
  className = "",
}: {
  staende: Stand[];
  fest?: boolean;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={`flex ${fest ? "gap-[3px]" : "gap-[4px]"} ${className}`}>
      {staende.map((s, i) => (
        <span
          key={i}
          className={
            `h-[4px] rounded-full ${fest ? "w-[14px]" : "flex-1"} ` +
            (s === "erledigt" ? "bg-green" : s === "jetzt" ? "bg-text" : "bg-beige-32")
          }
        />
      ))}
    </span>
  );
}

/* Stand eines Schritts an Stelle `i`, wenn `erledigt` Schritte hinter einem
   liegen und der naechste der aktuelle ist. Fuer Ablaeufe, die strikt der
   Reihe nach gehen (Abrechnungslauf, Einrichtung). */
export function standNachReihe(i: number, aktuell: number): Stand {
  return i < aktuell ? "erledigt" : i === aktuell ? "jetzt" : "offen";
}

/* --- Marke -----------------------------------------------------------------
   Die Form traegt den Stand, nicht die Farbe allein: Haken im Kreis, voller
   Punkt im Ring, leerer Ring. Freiwillig ist der Ring gestrichelt. */
export function Marke({ stand, freiwillig = false }: { stand: Stand; freiwillig?: boolean }) {
  if (stand === "erledigt") {
    return (
      <span className="grid size-[20px] shrink-0 place-items-center rounded-full bg-green-08 text-green">
        <IconHaken groesse={14} />
      </span>
    );
  }
  if (stand === "jetzt") {
    return (
      <span className="grid size-[20px] shrink-0 place-items-center rounded-full border-2 border-text">
        <span className="size-[8px] rounded-full bg-text" />
      </span>
    );
  }
  return (
    <span
      className={
        "block size-[20px] shrink-0 rounded-full border " +
        (freiwillig ? "border-dashed border-text/40" : "border-text/30")
      }
    />
  );
}

/* --- Schrittfolge ----------------------------------------------------------
   Eine Liste von Schritten, deren Reihenfolge Absicht ist. Die senkrechte
   Linie verbindet die Marken und macht aus der Liste einen Weg; am letzten
   Schritt faellt sie weg. */
export function Schrittfolge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <ol className={className}>{children}</ol>;
}

export function Schritt({
  stand,
  freiwillig = false,
  titel,
  zusatz,
  aktion,
  children,
}: {
  stand: Stand;
  freiwillig?: boolean;
  titel: React.ReactNode;
  /** Kleintext neben dem Titel: „als Nächstes", „freiwillig". */
  zusatz?: React.ReactNode;
  /** Rechts, bzw. auf Mobile unter dem Text. Meist ein Textverweis. */
  aktion?: React.ReactNode;
  /** Der Satz darunter. */
  children?: React.ReactNode;
}) {
  return (
    <li className="group/schritt relative grid grid-cols-[20px_1fr] gap-x-a3 pb-a4 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute left-[9.5px] top-[26px] bottom-[4px] w-px bg-beige-32 group-last/schritt:hidden"
      />
      <span className="pt-[2px]">
        <Marke stand={stand} freiwillig={freiwillig} />
      </span>
      <div className="min-w-0 flex flex-col gap-a1 tablet:flex-row tablet:items-start tablet:justify-between tablet:gap-a4">
        <div className="min-w-0">
          <p
            className={
              "flex flex-wrap items-center gap-x-a2 text-fliess font-medium " +
              (stand === "erledigt" ? "text-text/60" : "")
            }
          >
            {titel}
            {zusatz ? <span className="text-klein font-normal text-text/60">{zusatz}</span> : null}
          </p>
          {children ? <div className="mt-a1 text-klein lesetext text-text/60">{children}</div> : null}
        </div>
        {aktion ? <div className="shrink-0 self-start">{aktion}</div> : null}
      </div>
    </li>
  );
}

/* --- Verweiszeile ----------------------------------------------------------
   Die ganze Zeile ist der Link. Zeigen toent sie im Bedienakzent, Druecken
   zieht sie auf 99 % zusammen, rechts steht ein Pfeil - oder ein Verb mit
   Pfeil, wenn die Zeile eine Handlung und kein Ort ist („Fortsetzen"). */
export function Verweiszeile({
  href,
  titel,
  unterzeile,
  verb,
  rechts,
  children,
}: {
  href: string;
  titel: React.ReactNode;
  unterzeile?: React.ReactNode;
  /** Statt des blossen Pfeils: ein Verb in Navy mit Pfeil. */
  verb?: string;
  /** Vor dem Pfeil, etwa eine Statusmarke oder ein Betrag. */
  rechts?: React.ReactNode;
  /** Unter der Unterzeile, etwa Striche. */
  children?: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className={
          "flex items-center justify-between gap-a4 rounded-[var(--radius-bedien)] px-a3 py-a3 " +
          "uebergang-bedien hover:bg-[var(--glas-navy-12)] active:scale-[0.99]"
        }
      >
        <div className="min-w-0">
          <p className="text-fliess font-medium">{titel}</p>
          {unterzeile ? <p className="mt-a1 text-klein text-text/60">{unterzeile}</p> : null}
          {children ? <div className="mt-a2">{children}</div> : null}
        </div>
        <span className="flex shrink-0 items-center gap-a3">
          {rechts}
          {verb ? (
            <span className="flex items-center gap-a1 text-klein font-medium text-navy">
              {verb}
              <IconPfeilRechts groesse={16} />
            </span>
          ) : (
            <IconPfeilRechts groesse={16} className="text-text/40" />
          )}
        </span>
      </Link>
    </li>
  );
}

/* Die Karte um eine Liste von Verweiszeilen. Weniger Innenabstand als eine
   gewoehnliche Karte, weil die Zeilen ihre eigene Flaeche mitbringen - die
   Toenung beim Zeigen soll bis nah an die Kante reichen. */
export function Verweisliste({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Karte className={`!p-a2 ${className}`}>
      <ul>{children}</ul>
    </Karte>
  );
}

/* --- Hauptkarte ------------------------------------------------------------
   Oben auf der Seite: was jetzt dran ist, warum, und genau ein primaerer
   Knopf. `kopf` traegt, was ueber der Aufgabe steht - meist Name und Stand
   des Ablaufs mit Strichen. Keine Kennzahlen, keine Summen (ADR 0082). */
export function Hauptkarte({
  kopf,
  marke = "Als Nächstes",
  titel,
  aktion,
  className = "",
  children,
}: {
  kopf?: React.ReactNode;
  /** Kleintext über dem Titel. `null` lässt ihn weg. */
  marke?: string | null;
  titel: React.ReactNode;
  aktion?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Karte className={className}>
      {kopf ? <div className="mb-a5">{kopf}</div> : null}
      {marke ? <p className="text-klein text-text/60">{marke}</p> : null}
      <h2 className={marke ? "mt-a1" : ""}>{titel}</h2>
      {children ? <div className="mt-a2 lesetext text-text/75">{children}</div> : null}
      {aktion ? <div className="mt-a4 flex flex-wrap items-center gap-a3">{aktion}</div> : null}
    </Karte>
  );
}

/* Der Kopf einer Hauptkarte fuer einen Ablauf: Name links, Stand rechts,
   darunter die Striche. */
export function Ablaufkopf({
  name,
  stand,
  staende,
}: {
  name: React.ReactNode;
  stand: React.ReactNode;
  staende: Stand[];
}) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-a3 text-klein text-text/60">
        <span>{name}</span>
        <span className="zahlen">{stand}</span>
      </div>
      <Striche staende={staende} className="mt-a2" />
    </>
  );
}
