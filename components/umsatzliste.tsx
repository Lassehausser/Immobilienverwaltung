"use client";

import { useZielAmHandy } from "./handy";
import Link from "next/link";
import { useId, useState } from "react";
import { Infoknopf } from "./feld";
import { IconPfeilRechts } from "./icons";

/* ===========================================================================
   Bausteine der Revolut-Richtung (Entwurf 2026-09-29).

   Heldenkarte  die eine grosse Zahl einer Seite, auf dem Verlauf
   Umsatzliste  eine weisse Karte mit Zeilen wie Kontoumsaetze
   Umsatzzeile  rundes Zeichen links, Name und Satz in der Mitte, Betrag rechts

   Hier wird nichts gerechnet. Betraege kommen fertig formatiert herein; das
   Vorzeichen "+" oder "−" vor einem Betrag ist Beschriftung.
   =========================================================================== */

/* "3.620,00" in Euro und Cent zerlegen, damit die Cent kleiner stehen
   koennen. Reine Textarbeit am fertig formatierten Betrag. */
function teile(betrag: string): [string, string] {
  const i = betrag.lastIndexOf(",");
  return i < 0 ? [betrag, ""] : [betrag.slice(0, i), betrag.slice(i)];
}

export function Heldenkarte({
  beschriftung,
  betrag,
  waehrung = "EUR",
  unterzeile,
  kennwerte,
}: {
  beschriftung: string;
  /* Fertig formatiert, etwa "3.620,00" oder "-1.240,00". */
  betrag: string;
  waehrung?: string;
  unterzeile?: string;
  kennwerte?: { beschriftung: string; wert: string }[];
}) {
  const [euro, cent] = teile(betrag);
  return (
    <section
      className="glas-held relative overflow-hidden rounded-[28px] px-a4 py-a5 tablet:px-a5 tablet:py-a6 text-white"
    >
      <p className="text-fliess font-medium text-white/85">{beschriftung}</p>
      <p className="mt-a2 zahlen font-semibold leading-none tracking-[-0.02em]">
        <span className="text-[44px] tablet:text-[56px]">{euro}</span>
        <span className="text-[24px] tablet:text-[30px] text-white/85">{cent}</span>
        <span className="ml-a2 text-[18px] tablet:text-[22px] font-medium text-white/85">{waehrung}</span>
      </p>
      {unterzeile ? <p className="mt-a2 text-klein text-white/80">{unterzeile}</p> : null}
      {kennwerte && kennwerte.length > 0 ? (
        <dl className="mt-a5 grid grid-cols-1 gap-a2 desktop:grid-cols-3">
          {/* Auf dem Handy eine Zeile je Wert, Name links, Betrag rechts: in
              zwei Spalten brach "12.000,00 EUR" um, und der dritte Wert stand
              allein darunter (Durchgang 2026-09-30). */}
          {kennwerte.map((k) => (
            <div key={k.beschriftung} className="flex items-baseline justify-between gap-a3 rounded-[16px] bg-white/15 px-a3 py-a2 desktop:block">
              <dt className="text-klein text-white/80">{k.beschriftung}</dt>
              <dd className="mt-[2px] zahlen font-semibold">{k.wert}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

export function Umsatzliste({
  titel,
  aktion,
  buendig = false,
  className = "",
  children,
}: {
  titel?: string;
  aktion?: React.ReactNode;
  /* Buendig mit dem Rest der Seite (seit dem 2026-10-06, im
     Abrechnungsablauf): die Ueberschrift ohne Einzug auf der Kante der
     Spalte, und die Zeilen 24px vom Rand wie in jedem Hinweis und jeder
     Karte. Ohne die Angabe bleibt es beim Einzug von 4px und 16px, den Start
     und Finanzen durchgehend tragen. Rueckmeldung des Projektinhabers:
     "nicht alle Schriften, Kästen etc. auf einer Höhe". */
  buendig?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    /* Als Spalte gebaut, damit zwei Listen nebeneinander gleich hoch sind.
       min-w-0: im Raster waere die Liste sonst so breit wie ihr laengster
       Satz, das Abschneiden griffe nie, und auf dem Handy ragte die ganze
       Seite hinaus (Finanzen, 529px bei 375px Fenster, 2026-09-30). */
    <section className={`flex min-w-0 flex-col ${className}`}>
      {titel ? (
        <div className={`mb-a2 flex items-baseline justify-between gap-a3 ${buendig ? "" : "px-a1"}`}>
          {/* Grundlinie statt Mitte: Überschrift und Verweis haben
              verschiedene Größen und stünden mittig versetzt. */}
          <h2 className="text-h3">{titel}</h2>
          {aktion}
        </div>
      ) : null}
      {/* Eine deutliche Linie zwischen den Zeilen, ueber die ganze Breite der
          Karte: der Abstand nach innen sitzt an den Zeilen (Lasse, 2026-11-05). */}
      <ul className={`glas flex-1 [&>*+*]:border-t [&>*+*]:border-text/20 rounded-[var(--radius-behaelter)] py-a2 ${buendig ? "*:px-a3" : "*:px-a2"}`}>{children}</ul>
    </section>
  );
}

/* "gut" und "hinweis" faerben die Zahl ohne Vorzeichen: gruen, was gut
   steht, gelb, wo etwas zu tun ist (Projektinhaber, 2026-09-30: "Zahlen
   sollten Farben haben"). */
export type Zeilenart = "plus" | "minus" | "neutral" | "summe" | "fehler" | "gut" | "hinweis";

const betragFarbe: Record<Zeilenart, string> = {
  plus: "text-green",
  /* Plus grün, minus rot, überall gleich (Projektinhaber, 2026-09-30). */
  minus: "text-red",
  neutral: "text-text",
  summe: "text-text",
  fehler: "text-red",
  gut: "text-green",
  hinweis: "text-taupe",
};

/* Die Kreise der Zeichen, seit dem 2026-09-30 kraeftig gefuellt mit einem
   weissen Zeichen darin (Vorlage des Projektinhabers: Banking-Apps). Die
   Farbe traegt die Bedeutung: Marineblau heisst "nichts zu tun", gruen
   erledigt, gelb zu pruefen, rot falsch. "voll", "blau" und "grau" sind
   deshalb dasselbe. Exportiert, damit jeder Kreis in der Anwendung dieselben
   Flaechen nimmt. */
export const zeichenFlaeche: Record<"voll" | "blau" | "gruen" | "rot" | "gelb" | "grau", string> = {
  voll: "bg-knopf text-knopf-text",
  blau: "bg-knopf text-knopf-text",
  grau: "bg-knopf text-knopf-text",
  gruen: "bg-green text-white",
  gelb: "bg-taupe text-white",
  rot: "bg-red text-white",
};

export function Umsatzzeile({
  zeichen,
  zeichenText,
  ton = "grau",
  titel,
  unterzeile,
  unterzeileArt = "neutral",
  betrag,
  art = "neutral",
  href: verweis,
  aktion,
  anker,
  umbrechen = false,
  info,
  fett = false,
}: {
  /* Ein Symbol oder zwei Buchstaben. */
  zeichen: React.ReactNode;
  /* Was das Zeichen bedeutet, wenn es etwas bedeutet - etwa der Stand einer
     Abrechnung. Als Hinweis beim Ueberfahren und fuer Vorlesegeraete; das
     Zeichen selbst ist aria-hidden. Seit dem 2026-10-05, als in der
     Abrechnungsliste die Statusmarke rechts wegfiel. */
  zeichenText?: string;
  ton?: keyof typeof zeichenFlaeche;
  titel: string;
  unterzeile?: string;
  unterzeileArt?: "neutral" | "pruefen" | "fehler";
  betrag?: string;
  art?: Zeilenart;
  href?: string;
  aktion?: React.ReactNode;
  /* Anker fuer den Rundgang (components/tour/anker.ts). */
  anker?: string;
  /* Fuer Zeilen, deren Name die Sache selbst ist und auf dem Handy nicht zu
     "Lindenhofg..." werden darf: Name und Satz brechen um, und `aktion`
     rutscht unter den Text, eingerueckt auf dessen Kante (40px Zeichen +
     a3). Ab Desktop-Breite bleibt alles in einer Zeile. */
  umbrechen?: boolean;
  /* Ein Satz, wie die Zahl zustande kommt - hinter dem ⓘ neben dem Namen
     (ADR 0135). Seit dem 2026-09-30 wieder da: mit den Kacheln der Finanzen
     waren die Erklaersaetze verschwunden. */
  info?: string;
  /* Eine Summenzeile, die trotzdem ihr Vorzeichen und ihre Farbe trägt. */
  fett?: boolean;
}) {
  /* Auf dem Handy bricht jeder Text um statt abgeschnitten zu werden: bei
     375px blieben sonst von "Cashflow vor Steuern" nur "Cashflow…" und vom
     Objektnamen die Hälfte (Durchgang 2026-09-30). Ab Desktop-Breite wird
     wie bisher gekürzt, dort reicht der Platz. */
  /* Am Handy fuehrt eine Zeile nicht auf eine gesperrte Seite (#1519). */
  const href = useZielAmHandy()(verweis);
  const zeile = umbrechen ? "break-words" : "break-words desktop:truncate";
  const vorzeichen = art === "plus" ? "+" : art === "minus" ? "−" : "";
  const summe = art === "summe" || fett;
  /* Was hereinkommt, trägt einen grünen Kreis, gleich auf welcher Seite:
     so sieht die Kaltmiete auf dem Start aus wie in den Finanzen. Rote
     Kreise bleiben „zu prüfen" und werden nicht aus dem Vorzeichen gesetzt. */
  const flaeche = art === "plus" ? zeichenFlaeche.gruen : zeichenFlaeche[ton];
  const inhalt = (
    <>
      <span
        aria-hidden="true"
        title={zeichenText}
        className={`grid size-[40px] shrink-0 place-items-center rounded-full text-klein font-semibold ${flaeche}`}
      >
        {zeichen}
      </span>
      {zeichenText ? <span className="sr-only">{zeichenText}: </span> : null}
      <span className="min-w-0 flex-1">
        {/* Auf dem Handy steht das ⓘ im Textfluss hinter dem letzten Wort;
            als eigene Spalte schwebte es bei umbrochenem Namen neben der
            ersten Zeile. Ab Desktop eine Zeile, der Name wird gekürzt. */}
        <span className="block desktop:flex desktop:min-w-0 desktop:items-center desktop:gap-a1">
          <span className={`desktop:min-w-0 ${zeile} ${summe ? "font-semibold" : "font-medium"}`}>{titel}</span>
          {/* Ueber dem Verweis der Zeile, damit ein Klick aufs ⓘ nicht die
              naechste Seite oeffnet. Offen hebt sich die Huelle ueber alle
              Zeilen: mit `z-[1]` allein lag das ⓘ der naechsten Zeile ueber
              dem Erklaertext und schien durch (Nico 2026-10-01). */}
          {/* Ab Desktop ein eigener Flex-Block: als inline-block stand das ⓘ auf
              der Grundlinie und sass gut 2 px ueber der Mitte des Namens
              (Nico, 2026-11-05). */}
          {info ? <span className="relative z-[1] has-[[aria-expanded=true]]:z-[var(--ebene-schwebend)] ml-a1 inline-block align-[-3px] desktop:ml-0 desktop:flex desktop:shrink-0"><Zeileninfo titel={titel} text={info} /></span> : null}
        </span>
        {/* Am Handy steht der Betrag unter dem Namen statt daneben: ein
            langer Name hatte sonst nur die halbe Breite und machte die Zeile
            sechs Zeilen hoch (Lasse, 2026-11-05). */}
        {betrag !== undefined ? (
          <span className={`hidden handy:block zahlen ${summe ? "text-h3 font-semibold" : "font-medium"} ${betragFarbe[art]}`}>
            {vorzeichen ? <span aria-hidden="true">{vorzeichen}</span> : null}
            {vorzeichen === "−" ? <span className="sr-only">minus </span> : null}
            {betrag}
          </span>
        ) : null}
        {unterzeile ? (
          <span
            className={
              `block ${zeile} text-klein ` +
              (unterzeileArt === "pruefen" ? "text-taupe" : unterzeileArt === "fehler" ? "text-red" : "text-text/55")
            }
          >
            {unterzeile}
          </span>
        ) : null}
      </span>
      {betrag !== undefined ? (
        <span className={`shrink-0 text-right zahlen handy:hidden ${summe ? "text-h3 font-semibold" : "font-medium"} ${betragFarbe[art]}`}>
          {vorzeichen ? <span aria-hidden="true">{vorzeichen}</span> : null}
          {vorzeichen === "−" ? <span className="sr-only">minus </span> : null}
          {betrag}
        </span>
      ) : null}
      {aktion ? (
        /* Auf dem Handy immer unter dem Text: daneben brach "Eingegangen"
           neben "Bank verbinden" mitten im Wort (Durchgang 2026-09-30). */
        <span className="order-last basis-full pl-[56px] desktop:order-none desktop:basis-auto desktop:shrink-0 desktop:pl-0">
          {aktion}
        </span>
      ) : null}
      {href ? <IconPfeilRechts groesse={16} className="shrink-0 text-text/40" /> : null}
    </>
  );
  const klasse =
    "flex items-center gap-a3 rounded-[16px] px-a2 py-[10px] min-h-[60px]"
    + (umbrechen || aktion ? " flex-wrap gap-y-a2 desktop:flex-nowrap" : "");
  return (
    <li data-tour={anker}>
      {href && info ? (
        /* Mit ⓘ liegt der Verweis unsichtbar ueber der ganzen Zeile statt um
           sie herum: ein Knopf in einem Verweis ist nicht erlaubt, und ein
           Klick aufs ⓘ oeffnete sonst die naechste Seite. */
        <div className={`relative ${klasse} uebergang-bedien hover:bg-beige-08 active:bg-beige-16`}>
          {inhalt}
          <Link href={href} aria-label={titel} className="absolute inset-0 rounded-[16px]" />
        </div>
      ) : href ? (
        <Link href={href} className={`${klasse} uebergang-bedien hover:bg-beige-08 active:bg-beige-16`}>
          {inhalt}
        </Link>
      ) : (
        <div className={klasse}>{inhalt}</div>
      )}
    </li>
  );
}

/* Ein Leerzustand mit einer Handlung, im Stil einer Karte. */
export function Hinweiskarte({
  zeichen,
  titel,
  text,
  aktion,
  className = "",
}: {
  zeichen: React.ReactNode;
  titel: string;
  text: string;
  aktion: React.ReactNode;
  className?: string;
}) {
  return (
    /* Der Knopf rutscht unter den Text, sobald Zeichen und Text keine 18rem
       mehr haben - in einer halben Spalte (Finanzen, Rendite) stand der Satz
       sonst in fünf kurzen Zeilen neben ihm (Durchgang 2026-09-30). */
    <section className={`glas rounded-[var(--radius-behaelter)] px-a4 py-a4 flex flex-wrap items-center gap-a3 ${className}`}>
      <div className="flex min-w-[min(100%,18rem)] flex-1 items-center gap-a3">
        <span aria-hidden="true" className={`grid size-[48px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.voll}`}>
          {zeichen}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-h3">{titel}</h2>
          <p className="mt-a1 text-klein text-text/60">{text}</p>
        </div>
      </div>
      <div className="ml-auto shrink-0">{aktion}</div>
    </section>
  );
}

/* Das ⓘ einer Zeile mit seinem eigenen Zustand. */
export function Zeileninfo({ titel, text }: { titel: string; text: string }) {
  const [offen, setOffen] = useState(false);
  const ziel = `${useId()}-info`;
  return (
    <Infoknopf
      offen={offen}
      onUmschalten={() => setOffen((o) => !o)}
      ziel={ziel}
      beschriftung={`Was bedeutet ${titel}?`}
      text={text}
    />
  );
}
