import Link from "next/link";
import { IconHaken } from "./icons";

/* Fortschrittsanzeige ueber die Schritte eines gefuehrten Laufs.

   Zuerst fuer die fuenf Einrichtungsschritte gebaut; seit dem 2026-09-03 ein
   allgemeiner Baustein, der auch die vier Schritte des Abrechnungslaufs
   traegt. Die Schritte kommen von aussen; SCHRITTE unten sind die der
   Einrichtung und bleiben hier, damit seitenrahmen.tsx nichts merkt.

   Linien, Ziffern und Beschriftungen stehen in Navy.

   Vorher trugen die kommenden Schritte Beige-Braun als Textfarbe. Das
   verletzte die Kontrast-Regel des Designsystems: Beige-Braun liegt bei
   2,4:1 und ist ausdruecklich "nie Text, nur Rahmen und Flaechen".

   Navy statt einer neutralen Graustufe ist eine bewusste Setzung des
   Projektinhabers vom 2026-09-02. Sie weicht von "hoechstens ein
   Navy-Element pro Ansicht" ab; die Begruendung steht im Designsystem.

   Erledigte Schritte tragen den Haken in Erfolgsgruen, der aktuelle einen
   Ring in Textfarbe. Die drei Zustaende unterscheiden sich also nicht nur
   ueber die Farbe, sondern auch ueber die Form.

   Klickbar sind genau die abgeschlossenen Schritte - fuer "zurueck an die
   gewaehlte Stelle". Der aktuelle und alle kommenden sind es nicht: ueber die
   Leiste wird nicht vorgesprungen, ein Ablauf hat eine Reihenfolge. Das gilt
   in beiden Flows gleich; `verlinktBis` gibt es seit dem 2026-09-07 nicht
   mehr, weil sich die Klickbarkeit aus der Position ergibt.

   Navigiert wird ueber echte Verweise und nicht ueber einen Rueckruf: ein
   Link laesst sich mit der Tastatur erreichen, in einem neuen Tab oeffnen und
   vom Vorlesegeraet als Ziel ansagen. */

export type Schritt<T extends string> = {
  schluessel: T;
  text: string;
  pfad: string;
};

/* Reihenfolge seit dem 2026-09-07: das Profil steht VOR dem Upload.
   Entscheidung des Projektinhabers. Wer gerade ein Konto angelegt hat, gibt
   zuerst seinen Namen an - das ist die kleinere Huerde und der Upload setzt
   ohnehin voraus, dass man weiss, wem die Unterlagen gehoeren. */
export const SCHRITTE = [
  /* Wieder "Konto" seit dem 2026-09-14, Entscheidung des Projektinhabers.
     Vom 2026-09-13 bis dahin stand hier "Zugang", weil eine Vermieterin im
     Nutzertest das Wort als Bankkonto gelesen hatte. Die Sorge beantwortet
     jetzt der Aufklapper auf der Kontoseite; das Wort selbst ist das, das
     jeder von anderen Diensten kennt. */
  { schluessel: "konto", text: "Konto", pfad: "/einrichtung/konto" },
  { schluessel: "profil", text: "Profil", pfad: "/einrichtung/profil" },
  /* Der Upload hatte bis zum 2026-09-20 einen eigenen Punkt zwischen Profil
     und Objekt. Er ist keiner mehr: was dort geschieht, ist der Weg zum Haus,
     nicht ein Ziel daneben. Wer die Frage am Anfang mit Nein beantwortet,
     legt das Haus von Hand an - derselbe Weg wie vorher, nur ohne einen
     Punkt in der Leiste, der einen zweiten Abschnitt verspricht.
     Entscheidung des Projektinhabers: "sonst haben wir einen Extra Schritt
     der eigentlich unnoetig ist". Die Seiten unter /einrichtung/upload/
     bleiben, sie melden sich nur als "objekt". → ADR 0139 */
  { schluessel: "objekt", text: "Objekt", pfad: "/einrichtung/objekt" },
  { schluessel: "mietverhaeltnisse", text: "Mieter", pfad: "/einrichtung/mietverhaeltnisse" },
  { schluessel: "abschluss", text: "Abschluss", pfad: "/einrichtung/abschluss" },
] as const;

export type Schrittschluessel = (typeof SCHRITTE)[number]["schluessel"];

export function Fortschritt<T extends string>({
  schritte,
  aktuell,
  fertig = false,
  beschriftung = "Fortschritt",
  onWahl,
  alleWaehlbar = false,
  offen = [],
}: {
  schritte: readonly Schritt<T>[];
  aktuell: T;
  /* Die Einrichtung ist durch: auch der aktuelle Schritt traegt den Haken.
     Gesetzt wird das nur vom Abschluss, und erst dann, wenn der Erfolg
     feststeht - der Haken ist dort die erste Zeile der Belohnung.
     → ADR 0169 */
  fertig?: boolean;
  beschriftung?: string;
  /* Statt eines Verweises: ein erledigter Schritt ruft dies auf. Fuer Ablaeufe
     auf einer Seite, deren Schritte keine eigene Adresse haben - seit dem
     2026-10-13 die Bewertung vor dem Kauf (ADR 0349). `pfad` bleibt dann
     ungenutzt. */
  onWahl?: (schluessel: T) => void;
  /* Mit `onWahl`: auch die kommenden Schritte sind Knoepfe, nicht nur die
     erledigten. Fuer das Aendern von Angaben, die schon einmal vollstaendig
     waren - dort muss niemand der Reihe nach durch (Nico,
     2026-10-13). Das Aussehen der Kreise bleibt. */
  alleWaehlbar?: boolean;
  /* Schritte, die schon hinter einem liegen, in denen aber noch etwas
     fehlt: kein Haken, die Zahl wie bei einem kommenden, und doch ein
     Verweis zurueck. Seit dem 2026-11-05 im Abrechnungslauf, wo „Weiter“
     nie sperrt: der Haken an „Prüfen“ sagte „erledigt“, waehrend dort drei
     Angaben fehlten (Nico). */
  offen?: readonly T[];
}) {
  const index = schritte.findIndex((s) => s.schluessel === aktuell);

  return (
    <nav aria-label={beschriftung} className="w-full">
      <ol className="flex items-start justify-between">
        {schritte.map((schritt, i) => {
          /* Frei waehlbar heisst: keine Reihenfolge, also auch kein Haken. Jeder
             Kreis sieht aus wie der aktuelle, damit man sieht, dass er sich
             anklicken laesst; den aktuellen Schritt traegt die unterstrichene
             Beschriftung (Nico, 2026-10-13). */
          const frei = alleWaehlbar && Boolean(onWahl);
          const vorbei = !frei && (i < index || fertig);
          const nochOffen = vorbei && offen.includes(schritt.schluessel);
          const erledigt = vorbei && !nochOffen;
          const ist = i === index && !fertig;

          const inhalt = (
            <>
              <span
                className={
                  "relative z-10 grid place-items-center size-[32px] rounded-full " +
                  "text-klein zahlen uebergang-bedien " +
                  (frei
                    ? "bg-[var(--glas-navy-12)] border-2 border-navy text-text font-medium"
                    : erledigt
                    ? "bg-green border-[1.5px] border-green text-grund"
                    : nochOffen
                    ? "bg-[var(--glas-zart)] border border-beige-32 text-text"
                    : ist
                      ? "bg-[var(--glas-navy-12)] border-2 border-navy text-text font-medium"
                      : "bg-[var(--glas-zart)] border border-beige-32 text-text/60")
                }
              >
                {erledigt ? <IconHaken groesse={16} /> : i + 1}
              </span>

              <span
                className={
                  "mt-a2 text-klein text-center uebergang-bedien " +
                  (frei
                    ? ist
                      ? "text-text font-semibold underline decoration-2 underline-offset-4"
                      : "text-text font-medium underline-offset-4 group-hover:underline"
                    : erledigt || nochOffen
                    ? "text-text/70 font-normal group-hover:text-text underline-offset-4 group-hover:underline"
                    : ist
                      ? "text-text font-medium"
                      : "text-text/60 font-normal")
                }
              >
                {schritt.text}
              </span>
            </>
          );

          return (
            <li key={schritt.schluessel} className="flex-1 flex flex-col items-center relative">
              {/* Verbindungslinie zum vorherigen Schritt: durchgezogen, 1px,
                  ueber die ganze Breite dieselbe Farbe - sie wechselt NICHT
                  mit dem Zustand der Nachbarn. Der Zustand steht in den
                  Kreisen, die Linie verbindet nur. Sie endet an der
                  Kreiskante; 16px sind der Radius. */}
              {i > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-[16px] left-[calc(-50%+16px)] right-[calc(50%+16px)] border-t border-beige"
                />
              ) : null}

              {vorbei || (alleWaehlbar && onWahl && !ist) ? (
                onWahl ? (
                  <button
                    type="button"
                    onClick={() => onWahl(schritt.schluessel)}
                    className={
                      "group flex flex-col items-center rounded-[var(--radius-bedien)] cursor-pointer " +
                      "focus:outline-none focus:ring-[3px] focus:ring-navy/32"
                    }
                  >
                    {inhalt}
                  </button>
                ) : (
                <Link
                  href={schritt.pfad}
                  className={
                    "group flex flex-col items-center rounded-[var(--radius-bedien)] " +
                    "focus:outline-none focus:ring-[3px] focus:ring-navy/32"
                  }
                >
                  {inhalt}
                </Link>
                )
              ) : (
                <div className="flex flex-col items-center" aria-current={ist ? "step" : undefined}>
                  {inhalt}
                </div>
              )}

              {ist ? <span className="sr-only">(aktueller Schritt)</span> : null}
              {nochOffen ? <span className="sr-only">(noch nicht erledigt)</span> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
