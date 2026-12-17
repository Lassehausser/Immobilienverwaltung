"use client";

import { Children, createContext, Suspense, useContext, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Fortschritt, SCHRITTE, type Schrittschluessel } from "./fortschritt";
import { Anmeldeweg, AnmeldewegVorhanden } from "./anmeldeweg";
import { Hinweis } from "./schale";
import { Textverweis } from "./knopf";
import { Ampel, Infoknopf } from "./feld";
import { Dunkelgrund } from "./dunkelgrund";
import { Wortmarke } from "./wortmarke";
import { Rueckknopf, useRueckknopfZiel } from "./rueckknopf";
import { api } from "@/app/anbindung";

/* Der Ausgang aus der Einrichtung (ADR 0124): der Rahmen sagt der Fusszeile,
   wohin "Spaeter weitermachen" fuehrt, und die Fusszeile stellt den Verweis
   neben "Zurueck". Ueber einen Kontext und nicht ueber eine Eigenschaft, weil
   die Fusszeile auch ausserhalb der Einrichtung steht (Stammdaten,
   Abrechnungslauf) - dort gibt es keinen Rahmen, also keinen Ausgang, also
   keinen Verweis. Null heisst: kein Ausgang auf dieser Seite. */
const AusgangKontext = createContext<string | null>(null);

/* Die Marke fuer den Wiedereinstieg (ADR 0124). Die Startseite setzt sie,
   bevor sie in die Einrichtung zurueckfuehrt; der Rahmen liest sie einmal und
   loescht sie. sessionStorage und nicht die Adresse: ein Parameter bliebe beim
   Neuladen stehen, und die Marke soll genau eine Seite lang gelten. */
export const WIEDEREINSTIEG_MARKE = "hausverwaltung.einrichtung.wiedereinstieg";

/* Die zuletzt gezeigte Seite der Einrichtung (ADR 0124, Folgen). Der Rahmen
   schreibt sie bei jedem Aufbau; "Weitermachen" auf der Seite "Spaeter" fuehrt
   dorthin zurueck - und nicht ueber die Startseite, die nur die Stationen
   kennt (ADR 0112, #169) und beim Pruefen bei "Haeuser" landete. Gleicher
   Speicher wie die Marke: ein Tab, eine Sitzung. */
export const EINRICHTUNG_ZULETZT = "hausverwaltung.einrichtung.zuletzt";

/* Gelesen ueber useSyncExternalStore wie in components/tour/laeuft.ts: auf
   dem Server nie, im Browser aus dem Speicher. Je Pfad genau einmal gelesen
   und gemerkt - so bleibt der Wert stehen, solange diese Seite steht, auch
   nachdem die Marke im Speicher geloescht ist, und die naechste Seite liest
   frisch. Kein setState im Effekt, keine Ref im Aufbau. */
const nieAendern = () => () => {};
let gemerkt: { pfad: string; wert: boolean } | null = null;
function liesMarke(): boolean {
  const pfad = window.location.pathname;
  if (gemerkt?.pfad !== pfad) {
    let wert = false;
    try {
      wert = sessionStorage.getItem(WIEDEREINSTIEG_MARKE) !== null;
    } catch {
      /* Ohne Browserspeicher gibt es keinen Hinweis, sonst nichts. */
    }
    gemerkt = { pfad, wert };
  }
  return gemerkt.wert;
}

/* Gemeinsamer Rahmen aller fuenf Einrichtungsschritte.

   "NEBENKOSTENABRECHNUNG" ist eine Wortmarke, keine Ueberschrift. Seit H1
   ebenfalls in Versalien steht, unterscheiden sie sich nicht mehr ueber die
   Schreibweise, sondern ueber Schrift und Groesse: die Wortmarke bleibt
   Inter in 13px, die Ueberschrift darunter ist Montserrat in 32px. */
export function Seitenrahmen({
  aktuell,
  titel,
  info,
  breit = false,
  fertig = false,
  ueberschriftRef,
  children,
}: {
  aktuell: Schrittschluessel;
  titel: string;
  /* Was frueher als Erklaersatz unter der Ueberschrift stand, steht seit dem
     2026-09-20 hinter einem Info-Knopf daneben - und nur dort, wo es etwas
     sagt, das die Seite nicht schon zeigt (ADR 0144). Auf den meisten Seiten
     gibt es ihn nicht mehr. */
  info?: string;
  /* 680px ist ein Lesemass und fuer Formularspalten richtig. Eine Seite, deren
     Zweck ein Dokument neben Werten ist, braucht mehr: vom Blatt blieben sonst
     knapp 300px, und eine A4-Seite ist darin nicht zu lesen. Die breite Fassung
     nehmen nur die Pruefseiten (ADR 0117); alle uebrigen Schritte behalten ihre
     ruhige Spaltenbreite.

     Seit dem 2026-09-19 sind es 1440 statt 1120px. Seit die gelesenen Angaben
     zu zweit nebeneinander stehen, ist jede Zelle nur noch halb so breit, und
     die Saetze unter dem Feld brachen ueber drei Zeilen um. Beide Spalten
     gewinnen dabei: das Blatt von rund 500 auf 670px, die Werte von 430 auf
     580. Weiter geht nicht sinnvoll - ein uebliches Notebook ist 1512px breit,
     und der Rand der Seite bleibt. Rueckmeldung des Projektinhabers. */
  breit?: boolean;
  /* Die Einrichtung ist durch - die Leiste hakt auch den letzten Schritt ab.
     → ADR 0169 */
  fertig?: boolean;
  /* Damit eine Seite den Fokus auf die Ueberschrift setzen kann, wenn sich
     unter ihr etwas grundlegend geaendert hat. Der Abschluss tut das, sobald
     der Erfolgszustand steht: sonst stuende der Fokus auf einem Knopf, der
     gerade verschwunden ist, und der Vorleser bliebe stumm. */
  ueberschriftRef?: React.Ref<HTMLHeadingElement>;
  children: React.ReactNode;
}) {
  /* Einmal und dann weg: der Hinweis erklaert die Landung, nicht die Seite.
     Die Marke im Speicher faellt gleich nach dem ersten Aufbau, damit die
     naechste Seite sie nicht findet; der gemerkte Wert oben traegt den
     Hinweis, solange diese Seite steht. Nicht im Aufraeumer beim Verlassen:
     den ruft React im Entwicklungsmodus schon beim Aufsetzen einmal. */
  const wiedereinstieg = useSyncExternalStore(nieAendern, liesMarke, () => false);

  /* Fuer den Info-Knopf neben der Ueberschrift, falls die Seite einen hat. */
  const infoId = useId();
  const [infoOffen, setInfoOffen] = useState(false);

  /* Wo wir gerade sind, fuer "Weitermachen" auf der Seite "Spaeter". Bei
     jedem Seitenwechsel neu; ohne Speicher bleibt die Startseite der Weg. */
  const pfad = usePathname();
  /* Einmal je Seite, auch wenn der Effekt im Entwicklungsmodus doppelt laeuft. */
  const vermerkt = useRef<string | null>(null);
  useEffect(() => {
    try {
      if (pfad) sessionStorage.setItem(EINRICHTUNG_ZULETZT, pfad);
    } catch {
      /* dann fuehrt "Weitermachen" ueber die Startseite */
    }
    /* Welche Seite besucht wurde, fuer Testlaeufe (Issue #617). Haelt
       nichts auf: scheitert es, geschieht nichts. */
    if (pfad && vermerkt.current !== pfad) {
      vermerkt.current = pfad;
      void api().einrichtungVermerken({ art: "seite_besucht", seite: pfad }).catch(() => {});
    }
  }, [pfad]);

  useEffect(() => {
    if (!wiedereinstieg) return;
    try {
      sessionStorage.removeItem(WIEDEREINSTIEG_MARKE);
    } catch {
      /* Ohne Browserspeicher gab es auch keinen Hinweis. */
    }
  }, [wiedereinstieg]);

  /* Der Grund der Einrichtung ist Beige-08, die Karten darauf bleiben weiss.
     Bis zum 2026-09-19 waren beide weiss, und zwischen ihnen lag nur die
     Haarlinie: Karte, Seite und Fusszeile lasen sich als eine Flaeche, die
     Bloecke grenzten sich nicht ab. Tiefe entsteht im Designsystem ueber die
     Flaeche, nicht ueber Schatten (designsystem.md, "Schatten: keine") - also
     die Flaeche. Rueckmeldung des Projektinhabers. */
  return (
    <AusgangKontext.Provider value={aktuell !== "konto" ? "/einrichtung/spaeter" : null}>
    <>
    {/* Die Einrichtung stand bis hierhin auf einer getoenten Flaeche
        (`bg-beige-08`) statt auf dem Schimmer der Anwendung. Wer sie
        durchlief und dann ankam, wechselte damit die Welt. Jetzt ist es
        derselbe Raum. */}
    <Dunkelgrund />
    <main className="min-h-dvh px-a4 py-a6 tablet:px-a6 tablet:py-a7">
      <div className={`mx-auto w-full ${breit ? "fokus-breit max-w-[1440px]" : "max-w-[680px]"}`}>
        {/* Die Kopfzeile ist immer genau eine Zeile hoch. Ohne `truncate` und
            `shrink-0` bricht die Wortmarke auf schmalen Geraeten um, die
            Kopfzeile wird zweizeilig, und der Stepper darunter rutscht nach
            unten - auf manchen Seiten frueher als auf anderen, je nachdem wie
            breit die Zeile daneben ausfaellt. Genau so entsteht der Eindruck,
            die Leiste saesse nicht auf allen Seiten gleich. */}
        <header className="flex items-end justify-between gap-a3 pb-a4 border-b border-beige-32 tablet:gap-a4">
          {/* Auf schmalen Geraeten etwas enger gesperrt und mit kleinerem
              Abstand zur Schrittzahl, damit die Wortmarke vollstaendig passt
              und nicht bei 375px abgeschnitten wird. */}
          {/* Die Schrittzahl stand hier bis zum 2026-09-07 rechts daneben.
              Sie sagte dasselbe wie die Leiste darunter; doppelt gefuehrt
              wandert der Blick zweimal. Entscheidung des Projektinhabers. */}
          {/* Seit dem 2026-10-14 die Wortmarke Tectum statt des Schriftzugs
              "Nebenkostenabrechnung", wie in der Navigation (ADR 0366). Sie
              ist schmaler als der alte Schriftzug und passt auch bei 375px
              in eine Zeile; `shrink-0` haelt sie dort. */}
          <Wortmarke className="shrink-0" />
          {/* "Spaeter weitermachen" stand am 2026-09-19 fuer einige Stunden
              hier rechts neben der Wortmarke. Der Projektinhaber fand den
              Platz fremd: ein Ausgang gehoert zu den Wegen aus der Seite, und
              die stehen in der Fusszeile. Seitdem steht er dort neben
              "Zurueck" - siehe Fusszeile unten. Die Kopfzeile traegt wieder
              nur die Wortmarke. */}
        </header>

        {/* Oben eine Stufe enger als unten: 32px statt 48px, auf allen
            Breiten gleich. Die Leiste gehoert optisch zur Kopfzeile darueber
            und soll nicht mittig zwischen Kopf und Ueberschrift haengen.
            Der Abstand nach unten bleibt unveraendert, damit die H1 weiter
            genug Luft hat. Beide Werte stammen aus der Abstands-Skala in
            CLAUDE.md. */}
        <div className="pt-a5 pb-a5 tablet:pb-a6">
          <Fortschritt schritte={SCHRITTE} aktuell={aktuell} fertig={fertig} beschriftung="Fortschritt der Einrichtung" />
        </div>

        {/* Der Auftritt der Einrichtung: Ueberschrift, Erklaertext und der
            Inhalt steigen beim Oeffnen von unten an ihren Platz - dieselbe
            Bewegung wie in der Anwendung.

            Nicht dabei: die Wortmarke und die Fortschrittsleiste darueber.
            Sie sind der feste Rahmen des Ablaufs, so wie die Navigationsleiste
            der feste Rahmen der Anwendung ist, und die bewegt sich auch nicht.
            Wer den Kopf mitsteigen liesse, bekaeme bei jedem "Weiter" eine
            wandernde Leiste statt eines Auftakts.

            Bis zum 2026-09-18 hatte die Einrichtung gar keinen Auftritt.
            → ADR 0116, ersetzt ADR 0110 */}
        {/* `auftritt-langsam` seit dem 2026-09-24: in der Einrichtung steigt
            jede Seite langsamer und von weiter unten auf als in der
            Anwendung. Wunsch des Projektinhabers - die Einrichtung ist ein
            Ablauf, den man einmal geht, und jeder Schritt soll sich als neuer
            Auftakt lesen. Werte in globals.css. */}
        <div className="auftritt auftritt-langsam">
          {/* Nach einem Umweg der Knopf zurueck (ADR 0373, #1041), wie im
              Rahmen der Anwendung: etwa aus der Leseleiste oder von der
              Startseite auf eine Pruefseite der Einrichtung. In Suspense, weil
              er die Adresse liest. */}
          <Suspense fallback={null}>
            <Rueckknopf />
          </Suspense>
          <div className="flex items-center gap-a3">
            {/* Der Fokus kommt hierher nur aus dem Programm (tabIndex -1),
                nie aus der Tastatur. Der Fokusrahmen darum sah auf dem
                Abschluss aus wie ein Fehler im Bild. */}
            <h1 ref={ueberschriftRef} tabIndex={ueberschriftRef ? -1 : undefined} className="focus:outline-none">{titel}</h1>
            {info ? (
              <Infoknopf
                offen={infoOffen}
                onUmschalten={() => setInfoOffen((o) => !o)}
                ziel={infoId}
                beschriftung={`Was ist hier zu tun?`}
                text={info}
              />
            ) : null}
          </div>

          {wiedereinstieg ? (
            <Hinweis art="erfolg" titel="Weiter, wo Sie aufgehört haben" className="mt-a4">
              Ihr Stand ist gespeichert. Es geht an dieser Stelle weiter.
            </Hinweis>
          ) : null}

          {/* Der Weg zurueck zur Anmeldung, wenn der Sitzungsdialog ihn nicht
              schon an Ort und Stelle geklaert hat. Er steht hier und nicht in
              den Fehlerkaesten der Seiten: der Rahmen ist auf jeder Seite,
              ohne dass eine daran denken muss. Zeigt sich von selbst nur dann,
              wenn die Sitzung gefallen ist. → ADR 0199 */}
          <Anmeldeweg />

          {/* Unter dem Weg: wer hier drinsteht, weiss, dass ueber ihm schon
              steht, was mit der Sitzung ist - und schweigt dann. → ADR 0199 */}
          <AnmeldewegVorhanden>
            {/* Die Einrichtung ist einer der beiden Ablaeufe, in denen der
                Rahmen eines Feldes gruen wird, wenn die Eingabe passt.
                → ADR 0208 */}
            <Ampel>
              <div className="mt-a5 tablet:mt-a6">{children}</div>
            </Ampel>
          </AnmeldewegVorhanden>

        </div>
      </div>
    </main>
    </>
    </AusgangKontext.Provider>
  );
}

/* Fusszeile mit Zurueck und Weiter.
   Nach CLAUDE.md traegt je Ansicht nur ein Element die Akzentfarbe - das ist
   hier immer der Weiter-Knopf.

   Das erste Kind ist "Zurueck", alles danach ist "Weiter". Steht die Fusszeile
   im Einrichtungsrahmen, kommt neben "Zurueck" der stille Verweis "Spaeter
   weitermachen" (ADR 0124): links stehen die Wege aus der Seite, rechts der
   eine Weg nach vorn. Bis zum 2026-09-19 stand der Verweis erst unter der
   Fusszeile, dann in der Kopfzeile; beides wirkte fremd - ein Ausgang gehoert
   zu den anderen Wegen. Entscheidung des Projektinhabers vom 2026-09-19.

   Auf schmalen Geraeten stapelt sich alles: "Weiter" oben, darunter "Zurueck",
   darunter der Verweis - mit derselben Einrueckung wie der Text von
   "Zurueck", damit die beiden buendig stehen. */
/* Steht oben der Knopf zurueck nach einem Umweg (ADR 0373), entfaellt das
   "Zurueck" der Fusszeile: zwei Wege zurueck an einer Seite, der eine zum
   vorigen Schritt, der andere dorthin, woher man kam, lassen raten, welcher
   gemeint ist. Entscheidung des Projektinhabers vom 2026-10-16
   (Nachpruefung zu #1041). */
function OhneNebenRueckknopf({ children }: { children: React.ReactNode }) {
  return useRueckknopfZiel() ? null : <>{children}</>;
}

export function Fusszeile({
  children,
  className = "",
  ohneAusgang = false,
}: {
  children: React.ReactNode;
  className?: string;
  /* Kein "Spaeter weitermachen" in dieser Fusszeile. → ADR 0169 */
  ohneAusgang?: boolean;
}) {
  /* Der Abschluss setzt es: dort ist der Weg hinaus der Knopf daneben, und
     "Spaeter weitermachen" boete einen zweiten an - neben einem Bildschirm,
     der gerade sagt, dass es fertig ist. → ADR 0169 */
  const ausgangAusKontext = useContext(AusgangKontext);
  const ausgang = ohneAusgang ? null : ausgangAusKontext;
  const [zurueck, ...weiter] = Children.toArray(children);
  return (
    <div
      className={
        "mt-a5 pt-a4 border-t border-beige-32 " +
        "flex flex-col-reverse gap-a3 tablet:flex-row tablet:items-center " +
        `tablet:justify-between ${className}`
      }
    >
      <div className="flex flex-col items-start gap-a3 tablet:flex-row tablet:items-center tablet:gap-a2">
        <Suspense fallback={zurueck}>
          <OhneNebenRueckknopf>{zurueck}</OhneNebenRueckknopf>
        </Suspense>
        {/* px-a4 wie der stille "Zurueck"-Knopf: dessen Text steht 24px vom
            Rand, und gestapelt sollen beide auf derselben Linie beginnen. */}
        {ausgang ? (
          <Textverweis
            href={ausgang}
            className="inline-flex items-center min-h-[var(--groesse-klick)] px-a4 text-klein text-text/70 whitespace-nowrap"
          >
            Später weitermachen
          </Textverweis>
        ) : null}
      </div>
      {weiter}
    </div>
  );
}
