"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { rueckzielAus } from "@/app/rueckziel";
import { zeichenFlaeche } from "./umsatzliste";
import { Seitenkopf } from "./seitenkopf";
import { Textverweis } from "./knopf";
import { IconPfeilLinks, IconPfeilRechts } from "./icons";

/* ===========================================================================
   Die Einstellungen als Liste von Bereichen (ADR 0134).

   Zwei Bausteine: die Liste auf der Uebersicht und der Rahmen jeder
   Bereichsseite. Das Muster ist das der Einstellungen von Apple: Gruppen
   mit einer kleinen Ueberschrift, darin eine Zeile je Bereich - links ein
   Zeichen, dann der Name, rechts in Grau, was gerade gilt, und ein Pfeil.
   Eine Zeile, eine Hoehe, kein zweiter Satz: die Uebersicht soll man in
   einer Sekunde ueberblicken. Jeder Bereich ist eine Seite mit einem Weg
   zurueck.

   Bis zum 2026-09-19, spaeter, stand der Stand als zweite Zeile unter dem
   Titel, und die Zeilen hatten kein Zeichen. Dem Projektinhaber war das zu
   unruhig - "messy" - und er nannte die Einstellungen von Apple als Mass.

   Ein neuer Bereich ist eine neue Zeile hier und eine neue Seite unter
   app/(anwendung)/einstellungen/. Er wird nicht als Karte auf die Uebersicht
   gesetzt - das war der Zustand, den ADR 0134 beendet.
   =========================================================================== */

type Zeichen = (p: { groesse?: number; className?: string }) => React.ReactNode;

export type Bereichszeile = {
  href: string;
  titel: string;
  Icon: Zeichen;
  /* Was dort gerade eingestellt ist - kurz, ein oder zwei Woerter, weil es
     rechts in der Zeile steht. Solange die Antwort aussteht: null. */
  wert: string | null;
};

export type Bereichsgruppe = {
  /* Die kleine Ueberschrift ueber der Gruppe. */
  titel: string;
  zeilen: Bereichszeile[];
};

/* Die Zeile ist als Ganzes der Verweis. Der Wert steht in Kleintext bei
   60 Prozent - die Form der Unterzeile im Seitenkopf, keine Erklaerung. */
function Zeile({ z }: { z: Bereichszeile }) {
  return (
    <li>
      <Link
        href={z.href}
        className={
          "flex items-center gap-a3 min-h-[52px] px-a3 py-a2 no-underline text-text "
          + "uebergang-bedien hover:bg-beige-08 "
          + "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-navy/32 focus-visible:relative"
        }
      >
        <span
          aria-hidden="true"
          className={`flex size-8 shrink-0 items-center justify-center rounded-full ${zeichenFlaeche.voll}`}
        >
          <z.Icon groesse={16} />
        </span>
        {/* Name und Wert auf einer Grundlinie; mittig stand der kleinere
            Wert neben dem Namen höher (Durchgang 2026-09-30). */}
        <span className="flex min-w-0 flex-1 items-baseline gap-a3">
          <span className="min-w-0 flex-1 text-fliess">{z.titel}</span>
          {z.wert ? <span className="max-w-[45%] truncate text-klein text-text/60">{z.wert}</span> : null}
        </span>
        <IconPfeilRechts groesse={16} className="shrink-0 text-text/40" />
      </Link>
    </li>
  );
}

export function Bereichsliste({ gruppen, className = "" }: { gruppen: Bereichsgruppe[]; className?: string }) {
  return (
    <div className={`flex flex-col gap-a5 ${className}`}>
      {gruppen.map((g) => (
        <section key={g.titel}>
          {/* Die Gruppenueberschrift in Kleintext und Versalien, wie die
              Beschriftungen ueber Feldern - klein, weil sie ordnet und nicht
              spricht. Auf der Kante der Karte, wie jede Ueberschrift ueber
              ihrer Karte (Designsystem, "Layout"). */}
          <h2 className="mb-a2 px-a1 text-h3">{g.titel}</h2>
          {/* Die Karte ohne Innenabstand, weil die Zeilen bis an den Rand
              gehen sollen: Hover und Trennlinie laufen ueber die ganze
              Breite. Deshalb nicht `Karte` mit ueberschriebenem Abstand -
              zwei p-Klassen streiten, und die Reihenfolge im Stylesheet
              entscheidet, nicht die im Markup. Dieselben drei Klassen wie
              dort, nur ohne den Abstand. */}
          <div className="glas relative overflow-hidden rounded-[var(--radius-behaelter)]">
            <ul className="divide-y divide-beige-32">
              {g.zeilen.map((z) => (
                <Zeile key={z.href} z={z} />
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}

/* Der Rahmen einer Bereichsseite: der Weg zurueck, der Kopf mit dem Namen des
   Bereichs, darunter der Inhalt in der Breite eines Formulars. Dasselbe
   Muster wie die Unterseiten eines Objekts (Mietverhaeltnisse, Umlagepraxis). */
export function Bereichsseite({
  titel,
  unterzeile,
  children,
}: {
  titel: string;
  unterzeile?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* In Suspense, weil der Verweis die Adresse liest; bis dahin steht er. */}
      <Suspense fallback={<ZuDenEinstellungenVerweis />}>
        <ZuDenEinstellungen />
      </Suspense>
      <Seitenkopf titel={titel} unterzeile={unterzeile} />
      <div className="mt-a5 max-w-[680px]">{children}</div>
    </>
  );
}

/* Der feste Weg zurueck in die Einstellungen, nur ohne Rueckziel: kam der
   Vermieter ueber einen Umweg (etwa „Bank verbinden“ aus den Finanzen), steht
   oben schon der Knopf dorthin zurueck (ADR 0373, #1041), und zwei Wege
   zurueck nebeneinander waeren einer zu viel. */
function ZuDenEinstellungen() {
  if (rueckzielAus(useSearchParams()) !== null) return null;
  return <ZuDenEinstellungenVerweis />;
}

function ZuDenEinstellungenVerweis() {
  return (
    <Textverweis href="/einstellungen" className="inline-flex items-center gap-a2 text-klein">
      <IconPfeilLinks groesse={16} />
      Zu den Einstellungen
    </Textverweis>
  );
}
