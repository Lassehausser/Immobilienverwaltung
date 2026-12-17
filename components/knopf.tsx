"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { mitRueckziel } from "@/app/rueckziel";

/* ===========================================================================
   Button / IconButton.

   Zustaende sind Teil der Fertig-Definition: jedes interaktive Element hat
   Hover, Fokus und Active im Code, bevor es fertig ist. Die Werte stammen
   aus der Zustandstabelle des Designsystems:

     Button primaer    Hover Navy 10 % heller (#2C3550)
                       Fokus 2px Navy-Outline, 2px Abstand
                       Active Navy 10 % dunkler + Skalierung 98 %
     Button sekundaer  Hover Flaeche Beige 8 %, Rahmen Schwarz
                       Active Flaeche Beige 16 % + 98 %
     Deaktiviert       kein Hover, kein Zeigefinger

   Der ruhende Rahmen des sekundaeren Buttons ist Beige-Braun: die Tabelle
   nennt "Rahmen Schwarz" unter Hover, also als Aenderung gegenueber dem
   Ruhezustand, und Raender sind laut System Haarlinien in Beige-Braun.

   Navy ist reiner Akzent: hoechstens EIN Navy-Element je Ansicht, und das
   ist der primaere Button. Zweimal `art="primaer"` auf einer Seite ist ein
   Fehler, kein Geschmacksfrage.
   =========================================================================== */

type Art = "primaer" | "sekundaer" | "still";
type Groesse = "klein" | "standard" | "gross";

const hoehe: Record<Groesse, string> = {
  klein: "min-h-[var(--hoehe-klein)]",
  standard: "min-h-[var(--hoehe-standard)]",
  gross: "min-h-[var(--hoehe-gross)]",
};

const gemeinsam =
  "inline-flex items-center justify-center gap-a2 " +
  "rounded-full text-fliess font-semibold select-none " +
  "uebergang-bedien";

const nachArt: Record<Art, string> = {
  /* Der primaere Knopf bleibt deckend - er ist der eine Punkt der Seite,
     der nicht schwebt, sondern liegt. Neu ist der Hof beim Zeigen: auf
     Glas braucht das Gegenstueck zum Glas eine eigene Antwort, und ein
     Farbwechsel allein geht zwischen lauter durchscheinenden Flaechen
     unter. */
  primaer:
    "bg-knopf text-knopf-text border border-knopf " +
    "hover:bg-knopf-hover hover:border-knopf-hover " +
    "active:bg-knopf-aktiv active:border-knopf-aktiv active:scale-[0.98] " +
    "disabled:bg-beige-16 disabled:text-text/40 disabled:border-transparent",
  /* Der sekundaere Knopf ist selbst eine Scheibe. Vorher stand er auf
     `bg-grund` - undurchsichtiges Weiss - und war damit der einzige Fleck
     auf der Seite, durch den nichts hindurchging. Auf einer Glaskarte fiel
     das auf wie ein Aufkleber.

     Der Weichzeichner ist klein (`md`): der Knopf ist klein, und ein
     starker Weichzeichner auf wenig Flaeche zeigt nur Matsch. */
  sekundaer:
    "bg-nebenknopf text-nebenknopf-text border border-transparent " +
    "hover:bg-nebenknopf-hover " +
    "active:bg-nebenknopf-hover active:scale-[0.98] " +
    "disabled:bg-transparent disabled:text-text/40 disabled:border-beige-32",
  still:
    "bg-transparent text-text border border-transparent " +
    "hover:bg-[var(--glas-navy-12)] " +
    "active:bg-[var(--glas-navy-20)] active:scale-[0.98] " +
    "disabled:text-text/40",
};

/* Der seitliche Innenabstand je Art. Bis zum 2026-10-06 stand `px-a4` im
   gemeinsamen Teil, und in der fertigen Stilvorlage steht `px-a4` hinter
   `px-a2` und `px-a3`: es setzte sich gegen jeden kleineren Wert durch. Der
   stille Knopf hatte deshalb 24px statt 8px, und ein `px-a3` von aussen
   wirkte nie. Jetzt traegt jede Art ihren eigenen, und wer selbst einen
   seitlichen Abstand mitgibt, bekommt keinen zweiten dazu. */
const abstand: Record<Art, string> = {
  primaer: "px-a4",
  sekundaer: "px-a4",
  still: "px-a2",
};
export function seitlich(art: Art, className: string): string {
  return /(^|\s)!?p[xlr]-/.test(className) ? "" : abstand[art];
}

/* Deaktiviert heisst wirklich deaktiviert: kein Hover, kein Zeigefinger,
   keine Skalierung. */
const gesperrt =
  "disabled:cursor-not-allowed disabled:pointer-events-none " +
  "disabled:active:scale-100";

type KnopfEigenschaften = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  art?: Art;
  groesse?: Groesse;
};

export function Knopf({
  art = "sekundaer",
  groesse = "standard",
  className = "",
  ...rest
}: KnopfEigenschaften) {
  return (
    <button
      className={`${gemeinsam} ${hoehe[groesse]} ${nachArt[art]} ${seitlich(art, className)} ${gesperrt} not-disabled:cursor-pointer ${className}`}
      {...rest}
    />
  );
}

export function Verweisknopf({
  href,
  art = "sekundaer",
  groesse = "standard",
  className = "",
  rueckziel,
  neuerTab = false,
  children,
}: {
  href: string;
  art?: Art;
  groesse?: Groesse;
  className?: string;
  /* Nach dem Umweg zurueck hierher (ADR 0373, #1041): `"hier"` fuer die
     Seite, auf der der Verweis steht, sonst ein Pfad (app/rueckziel.ts). */
  rueckziel?: "hier" | string;
  /* Wie am Textverweis: zum Ansehen, die Seite bleibt stehen (#1605). */
  neuerTab?: boolean;
  children: React.ReactNode;
}) {
  const pfad = usePathname();
  return (
    <Link
      href={rueckziel ? mitRueckziel(href, rueckziel === "hier" ? pfad : rueckziel) : href}
      {...(neuerTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${gemeinsam} ${hoehe[groesse]} ${nachArt[art]} ${seitlich(art, className)} cursor-pointer ${className}`}
    >
      {children}
    </Link>
  );
}

/* IconButton. Quadratisch, mindestens 44x44 - auch auf Mobile. Das Icon
   selbst bleibt bei 20px; die Flaeche darum ist die Klickflaeche. */
export function Iconknopf({
  beschriftung,
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  beschriftung: string;
  /* Fuer den Menueknopf der Hauptnavigation: er bekommt den Fokus zurueck,
     wenn das Menue schliesst. Seit React 19 ist `ref` eine gewoehnliche
     Eigenschaft und geht mit `rest` an den Knopf. */
  ref?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button
      type="button"
      aria-label={beschriftung}
      className={
        "grid place-items-center size-[var(--groesse-klick)] shrink-0 " +
        "rounded-[var(--radius-bedien)] border border-transparent text-text " +
        "uebergang-bedien " +
        "hover:bg-beige-08 hover:border-text " +
        "active:bg-beige-16 active:scale-[0.98] " +
        "not-disabled:cursor-pointer disabled:cursor-not-allowed " +
        "disabled:pointer-events-none disabled:text-text/40 " +
        className
      }
      {...rest}
    >
      {children}
    </button>
  );
}

/* Ob ein Verweis von hier aus die Einrichtung verlaesst: die Seite liegt
   unter /einrichtung, das Ziel nicht (Issue #906). Rein, fuer den Test.

   Seit dem 2026-11-09 ebenso „Objekt anlegen“ (/objekte/neu, ADR 0481): dort
   steht derselbe Pruefbildschirm. Lasse folgte aus der Vermieter-Frage dem
   Verweis auf den Vertrag und fand die Frage danach nicht wieder. */
export function verlaesstEinrichtung(pfad: string | null, href: string): boolean {
  if (!href.startsWith("/")) return false;
  const p = pfad ?? "";
  if (p === "/objekte/neu") return !href.startsWith("/objekte/neu");
  return p.startsWith("/einrichtung") && !href.startsWith("/einrichtung");
}

/* Link. Die Unterstreichung erscheint erst beim Hover.

   In der Einrichtung oeffnet ein Verweis auf eine Seite der Anwendung einen
   neuen Tab (Issue #906, Lasses Lauf vom 2026-10-08, Notiz 35): die
   Dokumentseite und die Objektseite liegen im Rahmen der Anwendung, und von
   dort gab es keinen Weg zurueck in die Einrichtung. So bleibt sie offen, wo
   der Vermieter war. Knoepfe, die bewusst weiterfuehren (`Verweisknopf`),
   betrifft das nicht, und ebenso ein Textverweis mit `weiterfuehrend`
   (ADR 0327, Punkt 3: „Knöpfe, die die Einrichtung bewusst verlassen“). */
export function Textverweis({
  href,
  className = "",
  onClick,
  weiterfuehrend = false,
  neuerTab = false,
  rueckziel,
  children,
}: {
  href: string;
  className?: string;
  /* Wie am Verweisknopf (ADR 0373, #1041). */
  rueckziel?: "hier" | string;
  /* Liegt der Verweis IM Label eines Kontrollkaestchens, muss er den Klick
     anhalten - sonst schaltet ein Klick auf "AGB" das Kaestchen um. */
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  /* Verlaesst die Einrichtung mit Absicht, im selben Tab: „Bereits
     registriert? Anmelden“ fuehrt nicht zum Ansehen hinaus, sondern an
     ihr vorbei. */
  weiterfuehrend?: boolean;
  /* Ein Verweis zum Ansehen, der die Seite stehen laesst (ADR 0373, Punkt 3;
     seit ADR 0477 in der Sammelpruefung). */
  neuerTab?: boolean;
  children: React.ReactNode;
}) {
  const pfad = usePathname();
  const hinaus = !weiterfuehrend && verlaesstEinrichtung(pfad, href);
  return (
    <Link
      href={rueckziel ? mitRueckziel(href, rueckziel === "hier" ? pfad : rueckziel) : href}
      onClick={onClick}
      {...(hinaus || neuerTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={
        "text-navy underline-offset-4 no-underline hover:underline cursor-pointer " +
        `uebergang-bedien ${className}`
      }
    >
      {children}
    </Link>
  );
}

export function Textknopf({
  className = "",
  kompakt = false,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /* Ohne die Mindesthoehe einer Klickflaeche, etwa im Fliesstext oder in der
     Titelzeile eines Kastens. Als Eigenschaft und nicht als Klasse
     `min-h-0`: im uebersetzten Stylesheet stand `.min-h-0` vor der Regel mit
     44 px und verlor, die Zeile wurde 44 px hoch, und das Warndreieck des
     Kastens sass zu hoch (#1319, Notiz 16). */
  kompakt?: boolean;
}) {
  return (
    <button
      type="button"
      className={
        `${kompakt ? "" : "min-h-[var(--groesse-klick)] "}text-navy underline-offset-4 no-underline ` +
        "hover:underline not-disabled:cursor-pointer " +
        "disabled:cursor-not-allowed disabled:pointer-events-none disabled:text-text/40 " +
        `uebergang-bedien ${className}`
      }
      {...rest}
    />
  );
}
