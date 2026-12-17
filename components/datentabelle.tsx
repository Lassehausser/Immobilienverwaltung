"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Statusart } from "./status";

/* Strich links: die vier Statusfarben, oder "markiert" in Schwarz fuer eine
   Hervorhebung, die kein Status ist (umlagefaehige Positionen). */
export type Strichart = Statusart | "markiert";

/* ===========================================================================
   DataTable, nach den Spezimen.

   Kopfzeile in Kleintext bei 60 %, Zeilen mit Haarlinie darunter. Betraege
   rechtsbuendig mit Tabellenziffern. Jede Zeile kann links einen 3px-Strich
   in der Statusfarbe tragen - nie eine vollflaechig eingefaerbte Zeile; das
   Icon dazu sitzt in der Statuszelle (Statusmarke).

   Zustaende: Hover Flaeche Beige 8 %.

   Mit `ziel` ist die ganze Zeile der Weg zum Eintrag (seit dem 2026-10-05,
   Wunsch von Nico: "egal wo hin der Reihe"). Ein Klick irgendwo in der Zeile
   oeffnet ihn, ausser auf einem eigenen Bedienelement darin - der Haken
   "Bezahlt" bleibt ein Haken. Fuer Tastatur und Vorlesegeraete traegt die
   Spalte `zielSpalte` einen echten Link; eine Zeile mit `onClick` allein waere
   fuer sie unerreichbar. Die Spalte "Oeffnen"/"Ansehen" am Ende entfaellt
   damit.

   Spalten mit `nowrap` brechen nie um (Datum, Status, Betrag, Namen). Wird
   der Rahmen schmaler als die Tabelle, scrollt sie in ihrem eigenen Rahmen -
   die Seite selbst nie. Das ist eine Zwischenloesung: auf Mobile werden
   Tabellen laut System zu gestapelten Karten, und das ist nicht gebaut, weil
   die Web-App zuerst fuer den Desktop entsteht.
   =========================================================================== */

export type Spalte<T> = {
  schluessel: string;
  kopf: string;
  rechts?: boolean;
  /* "tablet": erst ab Tablet ohne Umbruch. Am Handy darf die Zelle
     umbrechen, sonst scrollt die schmale Tabelle seitlich (#1197). */
  nowrap?: boolean | "tablet";
  /* Marke fuer den Rundgang, gesetzt am Spaltenkopf. Sie sitzt dort und nicht
     an den Zellen, weil der Kopf immer da ist - auch bei leerer Tabelle - und
     weil ein Schritt eine Spalte erklaert und nicht einen einzelnen Wert. */
  marke?: string;
  zelle: (zeile: T) => React.ReactNode;
  /* Steht in der Zelle hinter dem Inhalt, in der Spalte `zielSpalte` hinter
     dem Link der Zeile statt darin: fuer einen eigenen Verweis, der sonst
     ein Link im Link waere (die Marke zur Duplikat-Seite, ADR 0367). Ein
     Klick darauf oeffnet ihn und nicht die Zeile. */
  danach?: (zeile: T) => React.ReactNode;
  /* `danach` rechtsbuendig am Ende der Zelle statt direkt hinter dem Inhalt:
     so stehen die Marken aller Zeilen untereinander, gleich wie lang der Name
     ist (Nico, 2026-10-30, die Marke „Duplikat“). Am Handy bricht sie unter
     den Inhalt um, statt die Tabelle zu verbreitern. */
  danachRechts?: true;
  /* Erst ab Tablet (600px, `--breakpoint-tablet`) sichtbar; am Handy fallen
     Kopf und Zellen dieser Spalte gemeinsam weg. Fuer Tabellen, die schmal
     nur das Noetigste zeigen sollen, statt unbemerkt seitlich zu scrollen
     (Gesamtpruefung 2026-10-19, /dokumente). */
  breit?: true;
};

/* Klasse fuer Kopf und Zelle einer Spalte mit `breit`. */
const NUR_AB_TABLET = "hidden tablet:table-cell ";

const strichNachArt: Record<Strichart, string> = {
  erfolg: "border-l-green",
  pruefen: "border-l-taupe",
  fehler: "border-l-red",
  neutral: "border-l-transparent",
  markiert: "border-l-text",
};

export function Datentabelle<T>({
  beschriftung,
  spalten,
  zeilen,
  schluessel,
  strich,
  leer,
  ziel,
  zielSpalte,
  dicht = false,
  className = "",
}: {
  beschriftung: string;
  spalten: readonly Spalte<T>[];
  zeilen: readonly T[];
  schluessel: (zeile: T) => string;
  strich?: (zeile: T) => Strichart;
  leer: string;
  /** Wohin die Zeile fuehrt; null: nirgends (etwa eine Beispielzeile). */
  ziel?: (zeile: T) => string | null;
  /** Die Spalte, deren Inhalt als Link gesetzt wird. */
  zielSpalte?: string;
  /** Eine Zeile je Eintrag, halb so hoch (#1197, Dokumentliste): weniger
      Innenabstand und kleine Schrift. Nur, wo eine Seite es einschaltet. */
  dicht?: boolean;
  className?: string;
}) {
  const router = useRouter();
  /* Der Statusstrich sitzt auf der ersten Zelle. Faellt die erste Spalte am
     Handy weg, traegt ihn dort die erste Spalte, die bleibt. */
  const ersteSchmal = spalten.findIndex((s) => !s.breit);
  const strichKlasse = (i: number, farbe: string): string => {
    if (i === 0 && ersteSchmal === 0) return `border-l-[3px] ${farbe} `;
    if (i === 0) return `tablet:border-l-[3px] ${farbe} `;
    if (i === ersteSchmal) return `border-l-[3px] tablet:border-l-0 ${farbe} `;
    return "";
  };
  /* Die Tabelle steht jetzt auf einer eigenen Scheibe. Vorher lag sie nackt
     auf dem Grund - zwischen lauter Glaskarten war sie damit der einzige
     Inhalt ohne Traeger, und die Haarlinien ihrer Zeilen liefen ins Nichts.

     `overflow-x-auto` bleibt: breite Tabellen scrollen waagerecht. Die
     Rundung schneidet den Inhalt dabei mit, weil ein Element mit `overflow`
     ungleich `visible` seine Ecken selbst beschneidet. */
  return (
    <div
      className={`glas relative min-w-0 overflow-x-auto rounded-[var(--radius-behaelter)] ${className}`}
    >
    <table className="w-full border-collapse">
      <caption className="sr-only">{beschriftung}</caption>
      <thead>
        <tr className="glas-zart border-b border-beige-32">
          {spalten.map((s) => (
            <th
              key={s.schluessel}
              scope="col"
              className={
                "px-a3 py-a2 text-klein font-normal text-text/60 " +
                (s.breit ? NUR_AB_TABLET : "") +
                (s.rechts ? "text-right" : "text-left")
              }
            >
              {/* Die Marke der Tour am Wort, nicht an der Zelle: um die ganze
                  Zelle lag der Rahmen viel zu weit (Projektinhaber,
                  2026-10-01, Spalte "Stand"). */}
              {s.marke ? <span data-tour={s.marke}>{s.kopf}</span> : s.kopf}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {zeilen.length === 0 ? (
          <tr>
            <td
              colSpan={spalten.length}
              className="px-a3 py-a4 text-klein text-text/60"
            >
              {leer}
            </td>
          </tr>
        ) : (
          zeilen.map((z) => {
            const art = strich ? strich(z) : "neutral";
            const pfad = ziel ? ziel(z) : null;
            return (
              <tr
                key={schluessel(z)}
                className={
                  "border-b border-beige-32 uebergang-bedien hover:bg-[var(--glas-navy-12)]"
                  + (pfad ? " cursor-pointer" : "")
                }
                onClick={
                  pfad
                    ? (e) => {
                        /* Ein eigenes Bedienelement in der Zeile handelt selbst. */
                        if ((e.target as HTMLElement).closest("a, button, input, label, select, textarea")) return;
                        router.push(pfad);
                      }
                    : undefined
                }
              >
                {spalten.map((s, i) => (
                  <td
                    key={s.schluessel}
                    className={
                      (dicht ? "px-a3 py-a2 text-klein align-middle " : "px-a3 py-a3 align-middle ") +
                      (s.rechts ? "text-right zahlen " : "") +
                      (s.nowrap === "tablet" ? "tablet:whitespace-nowrap " : s.nowrap ? "whitespace-nowrap " : "") +
                      (s.breit ? NUR_AB_TABLET : "") +
                      /* Der Statusstrich sitzt auf der ersten Zelle; bei
                         neutralen Zeilen transparent, damit nichts springt. */
                      strichKlasse(i, strichNachArt[art])
                    }
                  >
                    {s.danachRechts ? (
                      /* Umbrechen nur am Handy: ab Tablet blieb sonst bei langen
                         Namen die Marke links unter dem Namen stehen, statt
                         rechts mit den anderen (localhost:3000, 2026-10-30). */
                      <div className="flex flex-wrap items-center justify-between gap-x-a3 gap-y-a1 tablet:flex-nowrap">
                        {pfad && s.schluessel === zielSpalte ? (
                          <Link href={pfad} className="min-w-0 text-inherit no-underline">
                            {s.zelle(z)}
                          </Link>
                        ) : (
                          <span className="min-w-0">{s.zelle(z)}</span>
                        )}
                        {s.danach ? s.danach(z) : null}
                      </div>
                    ) : (
                      <>
                        {pfad && s.schluessel === zielSpalte ? (
                          <Link href={pfad} className="text-inherit no-underline">
                            {s.zelle(z)}
                          </Link>
                        ) : (
                          s.zelle(z)
                        )}
                        {s.danach ? s.danach(z) : null}
                      </>
                    )}
                  </td>
                ))}
              </tr>
            );
          })
        )}
      </tbody>
    </table>
    </div>
  );
}
