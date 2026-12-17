"use client";

import { useId, useState } from "react";
import { IconInfo, IconHaken, IconDreieck, IconKreuz, IconAufwaerts } from "./icons";
import { Infoknopf } from "./feld";

/* ===========================================================================
   Card / Alert.

   Karten tragen nie Schatten, sondern eine Haarlinie in Beige-Braun 32 %.
   Der Radius kommt aus --radius-behaelter und betraegt seit dem 2026-09-15
   12px; vorher war er 0 (ADR 0108).
   =========================================================================== */

export function Karte({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={
        /* `glas` bringt Flaeche, Rahmen, Weichzeichner und Oberkante mit -
           deshalb stehen `border` und `bg-grund` hier nicht mehr. Ohne
           Unterstuetzung fuer backdrop-filter faellt `glas` per @supports
           auf genau diese Karte zurueck. */
        "glas glas-hebt relative rounded-[var(--radius-behaelter)] " +
        `p-a4 tablet:p-a5 ${className}`
      }
    >
      {children}
    </div>
  );
}

/* Abschnitt innerhalb eines Formulars.

   Die Ueberschrift ist eine echte H3 in Montserrat, gemischt geschrieben.
   Vorher stand hier gesperrter Versalsatz in Inter - das verstoesst gegen
   "kein Title Case, kein VERSAL, kein Sperrsatz in Ueberschriften". */
export function Abschnitt({
  titel,
  hilfe,
  info,
  className = "",
  children,
}: {
  titel: string;
  hilfe?: string;
  /* Erklaerung hinter einem Info-Knopf neben der Ueberschrift - seit dem
     2026-09-14 der Regelfall. `hilfe` (dauerhaft sichtbarer Absatz) bleibt
     fuer Zustandsangaben, die kein Zusatzwissen sind. */
  info?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const infoId = `${id}-info`;
  const [infoOffen, setInfoOffen] = useState(false);
  return (
    <section className={`border-t border-beige-32 pt-a4 ${className}`}>
      <div className="flex items-center gap-a2">
        <h3>{titel}</h3>
        {info ? (
          <Infoknopf
            offen={infoOffen}
            onUmschalten={() => setInfoOffen((o) => !o)}
            ziel={infoId}
            beschriftung={`Was bedeutet ${titel}?`}
            text={info}
          />
        ) : null}
      </div>
      {hilfe ? (
        <p className="mt-a2 mb-a4 text-klein text-text/60 lesetext">{hilfe}</p>
      ) : (
        <div className="h-a4" />
      )}
      {children}
    </section>
  );
}

/* --- Ueberschrift mit Erklaerung --------------------------------------------

   Eine Ueberschrift, deren Erklaerung hinter dem Info-Knopf steht. Dasselbe
   wie `Abschnitt`, ohne dessen Trennlinie und ohne feste Rangstufe: fuer
   Seiten, die ihre Ueberschriften selbst setzen, allen voran die vier
   Schritte des Abrechnungslaufs.

   Warum ueberhaupt ein eigener Baustein: `Abschnitt` bringt eine Linie und
   einen Abstand mit, die im Lauf keine Seite hat. Ohne ihn stuende das Muster
   aus useState, Infoknopf und Infotext ein Dutzend Mal abgeschrieben da, und
   genau so entstehen die Abweichungen, die dann niemand mehr findet.

   `rang` ist die Ebene, nicht die Groesse: 2 fuer die Ueberschrift eines
   Schrittes, 3 fuer einen Abschnitt darin. Die Groesse kommt aus globals.css
   und nicht von hier. */
export function Ueberschrift({
  titel,
  rang = 2,
  info,
  className = "",
}: {
  titel: string;
  rang?: 2 | 3;
  /* Fehlt sie, steht hier nur die Ueberschrift und kein Knopf. */
  info?: string;
  className?: string;
}) {
  const id = useId();
  const infoId = `${id}-info`;
  const [offen, setOffen] = useState(false);
  const Titel = rang === 2 ? "h2" : "h3";
  return (
    <div className={className}>
      <div className="flex items-center gap-a2">
        <Titel>{titel}</Titel>
        {info ? (
          <Infoknopf
            offen={offen}
            onUmschalten={() => setOffen((o) => !o)}
            ziel={infoId}
            beschriftung={`Was bedeutet ${titel}?`}
            text={info}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ===========================================================================
   Alert.

   Icon plus Flaeche in der Statusfarbe bei 8 Prozent - nie vollflaechig
   eingefaerbt, und seit dem 2026-09-19 ohne den 3px-Strich links (ADR 0131).
   Warnung und Fehler liegen farbtonmaessig nah beieinander, deshalb traegt
   jede Art ein eigenes Icon: Dreieck gegen Kreuz. Die Unterscheidung laeuft
   nie allein ueber die Farbe.
   =========================================================================== */

type Hinweisart = "neutral" | "pruefen" | "erfolg" | "fehler";

/* Kein Strich links mehr. Bis zum 2026-09-19 trug jeder Kasten einen
   3px-Balken in der Statusfarbe; der Projektinhaber hat ihn als fremdes
   Gestaltungsmerkmal abgelehnt. Die Unterscheidung haengt damit an zwei
   Traegern statt an dreien - Zeichen und getoente Flaeche -, und das Zeichen
   allein traegt sie schon: Dreieck gegen Kreuz, nie nur die Farbe.
   → ADR 0131 */
const nachArt: Record<
  Hinweisart,
  { flaeche: string; icon: string; Icon: typeof IconInfo }
> = {
  neutral: {
    flaeche: "bg-beige-08",
    icon: "text-beige",
    Icon: IconInfo,
  },
  pruefen: {
    flaeche: "bg-taupe-08",
    icon: "text-taupe",
    Icon: IconDreieck,
  },
  erfolg: {
    flaeche: "bg-green-08",
    icon: "text-green",
    Icon: IconHaken,
  },
  fehler: {
    flaeche: "bg-red-08",
    icon: "text-red",
    Icon: IconKreuz,
  },
};

/* ---------------------------------------------------------------------------
   Aufklapper.

   Eine Frage, die der Nutzer stellt, und die Antwort darunter - eingeklappt,
   bis er sie aufklappt. Fuer Erklaerungen, die zu lang fuer einen Info-Knopf
   sind und zu selten gebraucht, um dauerhaft Platz zu nehmen.

   Ein Knopf mit aria-expanded, kein <details>: das native Element bringt
   eigene Marker und eigenes Verhalten mit, die sich nicht zu den uebrigen
   Aufklappflaechen des Produkts fuegen (Wohnungen im Objektformular).
   --------------------------------------------------------------------------- */
export function Aufklapper({
  frage,
  className = "",
  children,
}: {
  frage: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [offen, setOffen] = useState(false);
  const id = useId();

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={offen}
        aria-controls={id}
        onClick={() => setOffen((o) => !o)}
        className={
          "inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] " +
          "text-klein font-medium text-text cursor-pointer " +
          "rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 " +
          "focus:outline-none focus:ring-[3px] focus:ring-navy/32"
        }
      >
        {/* Vorne das Info-Zeichen wie an den Info-Knoepfen der Felder: es sagt,
            dass hier eine Erklaerung steht. Hinten der Pfeil: er sagt, dass sie
            auf- und zuklappt. Zwei verschiedene Aussagen, zwei Zeichen. */}
        <IconInfo groesse={16} className="shrink-0 text-text/60" />
        {frage}
        <IconAufwaerts
          groesse={16}
          className={"shrink-0 text-text/40 uebergang-bedien " + (offen ? "" : "rotate-180")}
        />
      </button>
      {offen ? (
        <div id={id} className="mt-a2 text-klein lesetext">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function Hinweis({
  art = "neutral",
  titel,
  aktion,
  ohneZeichen = false,
  className = "",
  children,
}: {
  art?: Hinweisart;
  /* Meist ein Satz. Ein Knoten, wo die Ueberschrift ein Wort zum Klicken
     traegt (components/sprung.tsx). */
  titel?: React.ReactNode;
  aktion?: React.ReactNode;
  /* Nur Flaeche und Text, kein Zeichen davor: wo die Felder darunter
     selbst eine Marke tragen (Stand-Kasten der Vertragspruefung, 2026-10-29). */
  ohneZeichen?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const stil = nachArt[art];
  const Icon = stil.Icon;

  return (
    <div
      className={
        `flex flex-wrap items-center gap-x-a4 gap-y-a3 ${stil.flaeche} ` +
        `rounded-[var(--radius-behaelter)] px-a4 py-a3 ${className}`
      }
      role={art === "fehler" ? "alert" : undefined}
    >
      {/* Zeichen und Text bilden eine Gruppe, und die Gruppe sitzt senkrecht
          in der Mitte der Zeile.

          Warum nicht alle drei Teile einzeln zentrieren: der Knopf rechts ist
          44px hoch, eine einzeilige Ueberschrift 22px. Standen beide oben
          ausgerichtet, klebte die Schrift am oberen Rand, waehrend der Knopf
          die Zeile nach unten aufzog - genau der schiefe Eindruck, den der
          Projektinhaber am 2026-09-15 beanstandet hat. Umgekehrt darf das
          Zeichen nicht mitwandern: bei mehrzeiligem Text gehoert es neben die
          erste Zeile, nicht in die Mitte des Absatzes. Deshalb `items-start`
          innerhalb der Gruppe und `items-center` in der Zeile. */}
      {/* Der Text behaelt mindestens 240 px; passt die Aktion daneben nicht
          mehr, rutscht sie darunter, nach rechts (`ml-auto`, „Bündig“ im
          Designsystem). Bis zum 2026-10-15 war die Aktion starr und drueckte
          den Text auf ein Wort je Zeile, und zwei Knoepfe ragten ueber den
          Kartenrand (UI-Pruefung zu #1036). `max-w-full` laesst mehrere
          Knoepfe in der Aktion selbst umbrechen. */}
      <div className="flex min-w-0 flex-[1_1_240px] items-start gap-a2">
        {ohneZeichen ? null : <Icon groesse={20} className={`mt-[2px] shrink-0 ${stil.icon}`} />}
        <div className="min-w-0 flex-1">
          {titel ? (
            <p className="text-fliess font-medium leading-[1.4]">{titel}</p>
          ) : null}
          {children ? (
            <div
              className={`text-klein text-text/75 leading-[1.5] ${titel ? "mt-a1" : ""}`}
            >
              {children}
            </div>
          ) : null}
        </div>
      </div>
      {/* Rechtsbuendig auch als Knopfgruppe (UI-Pruefung, 2026-10-15):
          bricht eine Gruppe um, wird die Aktion so breit wie die Zeile, und
          `ml-auto` allein wirkt dann nicht. `justify-end` richtet sie selbst
          aus, `*:justify-end` die Knoepfe in einer Gruppe darin
          (components/naechste-rechnung.tsx, paketpruefung.tsx,
          abrechnungspruefung.tsx). Neben dem Text ist die Aktion so breit wie
          ihr Inhalt; dort aendert beides nichts. */}
      {aktion ? <div className="ml-auto flex max-w-full shrink-0 flex-wrap justify-end *:justify-end">{aktion}</div> : null}
    </div>
  );
}
