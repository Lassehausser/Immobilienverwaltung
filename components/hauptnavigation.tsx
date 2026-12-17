"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { abmelden, api } from "@/app/anbindung";
import {
  IconKreuz,
  IconLeiste,
  IconMenue,
  IconPerson,
  IconPfeilLinks,
  IconPlus,
  IconSprechblase,
  VollDatei,
  VollDokument,
  VollFinanzen,
  VollFrage,
  VollHaus,
  VollTacho,
  VollZahnrad,
} from "./icons";
import { Iconknopf } from "./knopf";
import { feedbackOeffnen } from "./feedback";
import { tasteGehoertAnderem } from "./taste-unter-fenster";
import { Wortmarke } from "./wortmarke";
import { useRundgangLaeuft } from "./tour/laeuft";
import { ANKER } from "./tour/anker";
import {
  HOECHSTENS,
  MINDESTENS,
  VORGABE,
  geltendeLeistenbreite,
  ladeLeistenbreite,
  setzeLeistenbreite,
} from "@/app/leistenbreite";

/* ===========================================================================
   SideNav, nach den Spezimen vom 2026-09-03.

   Acht Punkte: Start, Objekte, Belege, Dokumente, Abrechnungen, Finanzen,
   Einstellungen, Hilfe. Bis zum 2026-09-09 waren es vier, mit dem Vermerk,
   dass ein fuenfter zuerst das Designsystem aendert. Genau so ist es
   gelaufen, viermal: Der Projektinhaber hat "Hilfe" entschieden, das
   Designsystem nennt den Punkt seither, und danach erst stand er hier.
   "Start" ist am 2026-09-10 denselben Weg gegangen, "Finanzen" am
   2026-09-15 (ADR 0109), "Dokumente" am 2026-09-20 (ADR 0141). Ein neunter
   geht ihn auch.

   "Dokumente" steht hinter den Belegen: beide sind Unterlagen, aber die
   Belege sind die Rechnungen mit ihrer Erfassung, die Dokumente sind alles,
   was je abgelegt wurde - Mietvertraege, Abrechnungen, Rechnungen - unter
   dem Namen, den der Server aus dem Gelesenen bildet (ADR 0113).

   "Finanzen" steht nach den Abrechnungen: er wertet aus, was die Punkte
   davor erfasst haben, und gehoert vor die Einstellungen, weil er Arbeit ist
   und nicht Verwaltung der Anwendung.

   "Start" steht zuerst, weil die Anwendung dort aufgeht (ADR 0082). "Hilfe"
   steht bewusst zuletzt und traegt keinen Zaehler: er ist kein Teil der
   Arbeit, sondern der Ausweg daraus.

   Oben die Wortmarke Tectum, das Wort unter der Dachlinie (ADR 0366,
   components/wortmarke.tsx), darunter der Anzeigename des Vermieters in
   Kleintext.

   Zustaende, aus der Zustandstabelle:
     Hover    Flaeche Beige 8 %
     Fokus    2px Navy-Outline, 2px Abstand (global ueber :focus-visible)
     Active   Flaeche Beige 16 %
     aktiv    3px Strich links in Schwarz, Flaeche Beige 8 %, Schnitt 500

   Kein Navy: Navy bleibt dem primaeren Button vorbehalten. Der Strich links
   ist das Muster der Statuszeilen in Tabellen, hier ohne Icon. Der Strich
   sitzt auch bei den anderen Punkten - transparent - damit nichts springt,
   wenn er wandert.

   Unterhalb von --breakpoint-tablet steht die Leiste nicht mehr fest links,
   seit dem 2026-09-23. Vorher stand sie auf jeder Breite dort, und bei 375px
   blieben neben ihr 91px, nach dem Innenabstand von zweimal 48px nichts -
   die Seiten liefen seitlich aus dem Fenster und die Ueberschriften brachen
   Buchstabe fuer Buchstabe um. Jetzt steht oben eine Kopfzeile mit
   Wortmarke und Menueknopf, und die Leiste faehrt auf Druck von links
   herein, als dieselbe Scheibe wie auf dem Desktop. Ab Tablet-Breite
   aendert sich nichts.
   → ADR 0153, Folgen vom 2026-09-23; designsystem.md, Abschnitt Layout

   Seit dem 2026-11-02 gilt das bis --breakpoint-desktop (1024px), nicht
   nur bis Tablet (#1448). Im halben Fenster (708px) nahm die feste Leiste
   260px, der Seite blieben 328, und "Objekte" brach in "Ob-jekte" um. Die
   Klassen hier heissen deshalb `desktop:` und `max-desktop:`; die Regeln
   fuer die eingeklappte Leiste in globals.css und der linke Rand in
   anwendungsrahmen.tsx und leseleiste.tsx folgen derselben Grenze.
   =========================================================================== */

/* Jedes Zeichen steht immer gefuellt, gewaehlt oder nicht (Nico
   2026-10-01: "das Icon soll einheitlich sein"). Bis dahin trug jeder Punkt
   einen Umriss und, wenn gewaehlt, die gefuellte Form - die beiden lasen sich
   wie zwei verschiedene Zeichen. Den gewaehlten Punkt zeigt allein die
   helle Flaeche dahinter. */
const PUNKTE = [
  { href: "/start", text: "Zentrale", Icon: VollTacho },
  { href: "/objekte", text: "Objekte", Icon: VollHaus },
  /* Belege und Dokumente sind seit dem 2026-09-30 eine Seite: Dokumente mit
     einem Schalter "Rechnungen" (Entscheidung des Projektinhabers). /belege
     leitet dorthin weiter. */
  { href: "/dokumente", text: "Dokumente", Icon: VollDatei },
  { href: "/abrechnungen", text: "Abrechnungen", Icon: VollDokument, handy: false },
  { href: "/finanzen", text: "Finanzen", Icon: VollFinanzen, handy: false },
  { href: "/einstellungen", text: "Einstellungen", Icon: VollZahnrad, handy: false },
  { href: "/hilfe", text: "Hilfe", Icon: VollFrage, handy: false },
] as const;

/* Am Handy steht statt Menue eine Leiste unten (ADR 0468): die drei
   Bereiche, die es dort gibt, das Hochladen als Hauptaktion in der Mitte und
   Feedback, alles in Daumenreichweite. Drei gleichrangige Ziele hinter einem Menueknopf waren
   ein Tipp zu viel. Zu den Dokumenten zaehlen auch die Rechnungen
   (/belege), ausser dem Hochladen selbst. */
const HANDYPUNKTE = [
  { href: "/start", text: "Zentrale", Icon: VollTacho },
  { href: "/objekte", text: "Objekte", Icon: VollHaus },
  { href: "/dokumente", text: "Dokumente", Icon: VollDatei },
] as const;
const HOCHLADEN = "/belege/neu";

/* Jeder Punkt der Kapsel gleich: Zeichen ueber dem Wort, der aktive in einer
   hellen, runden Flaeche. 10 px: mit 11 px stiess „Dokumente“, fett, an den
   runden Rand dieser Flaeche (Lasse, 2026-11-06). */
function handypunktKlasse(aktiv: boolean): string {
  return (
    "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-full " +
    "text-[10px] leading-tight uebergang-bedien active:bg-[var(--glas-navy-12)] " +
    (aktiv ? "glas-aktiv text-text font-semibold" : "text-text/80")
  );
}

function aktivAmHandy(href: string, pfad: string): boolean {
  if (pfad === HOCHLADEN) return false;
  if (href === "/dokumente" && (pfad === "/belege" || pfad.startsWith("/belege/"))) return true;
  return pfad === href || pfad.startsWith(`${href}/`);
}

const SCHLUESSEL_EINGEKLAPPT = "hausverwaltung.leiste-zu";

/* Der gemerkte Zustand, und er wird zugleich an <html> gesetzt. Ohne
   Speicher (privates Fenster, gesperrt) bleibt die Leiste offen. */
function ladeEingeklappt(): boolean {
  let zu = false;
  try {
    zu = window.localStorage.getItem(SCHLUESSEL_EINGEKLAPPT) === "ja";
  } catch {
    zu = false;
  }
  return setzeEingeklappt(zu, false);
}

function setzeEingeklappt(zu: boolean, merken = true): boolean {
  if (zu) document.documentElement.dataset.leiste = "zu";
  else delete document.documentElement.dataset.leiste;
  if (merken) {
    try {
      window.localStorage.setItem(SCHLUESSEL_EINGEKLAPPT, zu ? "ja" : "nein");
    } catch {
      /* Ohne Speicher gilt der Zustand nur bis zum Neuladen. */
    }
  }
  return zu;
}

export function Hauptnavigation() {
  const pfad = usePathname();
  const [pruefbedarf, setPruefbedarf] = useState<number>(0);
  const rundgangLaeuft = useRundgangLaeuft();
  /* Nur fuer die Anzeige am Griff. Die Breite selbst steht in der
     CSS-Variablen und nicht hier: sie bestimmt auch den linken Rand des
     Inhalts, und zwei Quellen fuer eine Zahl gehen auseinander. */
  const [breite, setBreite] = useState<number>(VORGABE);
  const zieht = useRef(false);
  /* Nur unterhalb der Desktop-Breite von Bedeutung: dort ist die Leiste
     zugeklappt, bis jemand den Menueknopf drueckt. Darueber zeigt sie sich
     unabhaengig von diesem Wert. */
  const [offen, setOffen] = useState(false);
  /* Ab Desktop-Breite: ist die Leiste eingeklappt? Gemerkt im Browserspeicher,
     damit der Zustand den Seitenwechsel uebersteht; die Darstellung haengt an
     `data-leiste` auf <html> (globals.css). Issue #426 */
  const [zu, setZu] = useState(false);
  const menueknopf = useRef<HTMLButtonElement>(null);
  const schliessknopf = useRef<HTMLButtonElement>(null);
  /* Am Handy: das kleine Menue hinter dem Account-Zeichen oben rechts. */
  const [konto, setKonto] = useState(false);
  const kontoknopf = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!konto) return;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || tasteGehoertAnderem(e)) return;
      setKonto(false);
      kontoknopf.current?.focus();
    };
    document.addEventListener("keydown", beiTaste);
    return () => document.removeEventListener("keydown", beiTaste);
  }, [konto]);

  /* Mit vollem Neuladen und nicht ueber den Router: der Zustand der
     Anwendung (Name, Zaehler, geladene Listen) soll mit der Sitzung gehen und
     nicht im Speicher der Seite bleiben. */
  async function abmeldenUndWeg() {
    await abmelden();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/anmeldung");
  }

  /* Offen heisst: der Fokus steht im Menue, und Escape schliesst es wieder
     und gibt den Fokus an den Knopf zurueck, der es geoeffnet hat. Ohne das
     laege der Fokus nach dem Oeffnen weiter unter der Abdunklung.

     Der Fokus geht auf "Menü schließen" und nicht auf den ersten Punkt: ein
     Fokusrahmen um "Start" las sich wie eine zweite Auswahl neben dem
     aktiven Punkt. Ein Tabulatorschritt weiter steht er auf "Start". */
  useEffect(() => {
    if (!offen) return;
    schliessknopf.current?.focus();
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      /* Liegt ein Fenster darueber, etwa die Anmeldung nach gefallener
         Sitzung, gilt Escape ihm und nicht dem Menue. Seit dem 2026-10-14. */
      if (tasteGehoertAnderem(e)) return;
      setOffen(false);
      menueknopf.current?.focus();
    };
    document.addEventListener("keydown", beiTaste);
    return () => document.removeEventListener("keydown", beiTaste);
  }, [offen]);

  /* Eingeklappt oder nicht: beim ersten Zeichnen aus dem Speicher, danach mit
     dem Knopf und mit Strg/Cmd + B. Das Kuerzel und nicht Cmd + S wie im
     Vorbild aus dem Issue: Cmd + S ist in einem Formular "Speichern", und
     wer das drueckt, soll nicht die Leiste verschwinden sehen. Strg/Cmd + B
     blendet in vielen Programmen die Seitenleiste ein und aus. */
  useEffect(() => {
    void Promise.resolve().then(() => setZu(ladeEingeklappt()));
    const beiTaste = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "b") return;
      if (!window.matchMedia("(width >= 1024px)").matches) return;
      e.preventDefault();
      setZu((z) => setzeEingeklappt(!z));
    };
    document.addEventListener("keydown", beiTaste);
    return () => document.removeEventListener("keydown", beiTaste);
  }, []);

  /* Die gemerkte Breite gilt ab dem ersten Zeichnen im Browser. Auf dem Server
     steht die Vorgabe aus globals.css; ein kurzes Springen bei abweichender
     Breite ist der Preis dafuer, dass der Wert im Browserspeicher liegt. */
  useEffect(() => {
    let aktiv = true;
    /* Ueber ein Versprechen und nicht im Rumpf: ein direkter setState im
       Effekt-Rumpf ist ein Lint-Fehler. Dieselbe Auskunft steht in
       components/upload.tsx und components/tour/rundgang.tsx. */
    void Promise.resolve().then(() => {
      const wert = setzeLeistenbreite(ladeLeistenbreite());
      if (aktiv) setBreite(wert);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Gezogen wird ueber Zeigerereignisse am Dokument und nicht am Griff: wer
     schnell zieht, verlaesst den drei Pixel schmalen Griff, und ein Zuhoerer
     am Griff verloere die Bewegung. `setPointerCapture` waere die Alternative
     und braeuchte dieselbe Menge Code. */
  useEffect(() => {
    const beiBewegung = (e: PointerEvent) => {
      if (!zieht.current) return;
      e.preventDefault();
      setBreite(setzeLeistenbreite(e.clientX));
    };
    const beiEnde = () => {
      if (!zieht.current) return;
      zieht.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.addEventListener("pointermove", beiBewegung);
    document.addEventListener("pointerup", beiEnde);
    document.addEventListener("pointercancel", beiEnde);
    return () => {
      document.removeEventListener("pointermove", beiBewegung);
      document.removeEventListener("pointerup", beiEnde);
      document.removeEventListener("pointercancel", beiEnde);
      beiEnde();
    };
  }, []);

  /* Mit der Tastatur in Schritten von 16px, mit Pos1 und Ende an die Grenzen.
     Ohne das waere die Leiste nur mit der Maus verstellbar - ein Bedienelement,
     das die Tastatur nicht erreicht, ist im Designsystem keines. */
  function beiTaste(e: React.KeyboardEvent) {
    const schritt = e.shiftKey ? 48 : 16;
    const jetzt = geltendeLeistenbreite();
    if (e.key === "ArrowLeft") setBreite(setzeLeistenbreite(jetzt - schritt));
    else if (e.key === "ArrowRight") setBreite(setzeLeistenbreite(jetzt + schritt));
    else if (e.key === "Home") setBreite(setzeLeistenbreite(MINDESTENS));
    else if (e.key === "End") setBreite(setzeLeistenbreite(HOECHSTENS));
    else return;
    e.preventDefault();
  }

  /* Seit dem 2026-11-02 kein Anzeigename mehr in der Leiste (ADR 0454). Ein Account hat
     heute genau einen Absender; das Unternehmen steht erst dort, wenn es
     mehrere gibt (Lasse, Notiz 5; #660). */
  useEffect(() => {
    let aktiv = true;
    /* Der Zaehler neben Belege: Belege mit offenen Punkten. Einmal
       beim Laden; die Belege-Seite zeigt denselben Wert im Hinweis. */
    api()
      .belegePruefbedarf()
      .then((p) => {
        if (aktiv) setPruefbedarf(p.anzahl);
      })
      .catch(() => {
        if (aktiv) setPruefbedarf(0);
      });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Ein Punkt der Leiste unten am Handy (ADR 0468). */
  function handypunkt({ href, text, Icon }: (typeof HANDYPUNKTE)[number]) {
    const aktiv = aktivAmHandy(href, pfad);
    return (
      <Link
        key={href}
        href={href}
        aria-current={aktiv ? "page" : undefined}
        className={handypunktKlasse(aktiv)}
      >
        <span className="relative">
          <Icon groesse={22} />
          {href === "/dokumente" && pruefbedarf > 0 ? (
            <span className="absolute -top-[7px] -right-[12px] inline-flex min-w-[18px] items-center justify-center rounded-full bg-red px-[4px] text-[11px] font-semibold text-white zahlen">
              {pruefbedarf}
              <span className="sr-only"> Rechnungen zu prüfen</span>
            </span>
          ) : null}
        </span>
        {text}
      </Link>
    );
  }

  return (
    <>
      {/* Die Kopfzeile auf dem Handy. Sie ist eine Scheibe wie die Leiste und
          steht auf der Kante des Inhalts (a3, 16px), nicht auf der Luft der
          Leiste: auf dem Handy gibt es keine Leiste daneben, an der sie sich
          ausrichten muesste, wohl aber die Ueberschrift darunter. Sie steht
          still, wenn die Seite scrollt - der feste Rahmen bewegt sich nicht. */}
      <div
        className={
          /* An der oberen Kante statt mit der Luft der Leiste darueber: in
             dem Spalt schaute der Inhalt beim Scrollen hervor (Durchgang
             2026-09-30). */
          "desktop:hidden sticky top-0 z-[calc(var(--ebene-leiste)-1)] " +
          "flex items-center justify-between gap-a2 " +
          "pl-a3 pr-a1 py-a1 " +
          "handy:pl-[max(var(--spacing-a3),env(safe-area-inset-left))] handy:pr-[max(var(--spacing-a3),env(safe-area-inset-right))] " +
          "bg-[var(--glas-leiste)] border-b border-[var(--leiste-rand)] " +
          /* Am Handy ohne eigenen Grund: das Logo steht auf der Seite, das
             Account-Zeichen in einem runden Kreis (Nico, 2026-11-06). Sie
             scrollt mit der Seite weg: ohne Grund lag das Logo sonst ueber
             dem Text darunter, und die Leiste unten fuehrt ueberallhin
             (Lasse, 2026-11-06). */
          "handy:static handy:pt-[max(env(safe-area-inset-top),var(--spacing-a2))] " +
          "handy:bg-transparent handy:border-b-0 handy:backdrop-blur-none handy:backdrop-saturate-100 " +
          /* Der Weichzeichner bleibt hier, anders als an den Karten: unter
             der Kopfzeile laeuft der Inhalt durch, und ohne ihn stand er
             lesbar darunter (Durchgang 2026-09-30). */
          "backdrop-blur-2xl backdrop-saturate-150"
        }
      >
        <Wortmarke />
        <Iconknopf
          ref={menueknopf}
          beschriftung="Menü öffnen"
          aria-expanded={offen}
          aria-controls="hauptnavigation"
          onClick={() => setOffen(true)}
          className="handy:hidden"
        >
          <IconMenue />
        </Iconknopf>
        {/* Am Handy statt des Menues: Abmelden hinter dem Account-Zeichen.
            Die Bereiche, das Hochladen und Feedback stehen in der Leiste
            unten. */}
        <span className="relative hidden handy:block">
          <Iconknopf
            ref={kontoknopf}
            beschriftung="Account"
            aria-expanded={konto}
            aria-controls="kontomenue"
            onClick={() => setKonto((k) => !k)}
            className={
              "rounded-full border border-[var(--glas-kante)] bg-[var(--glas-leiste)] " +
              "shadow-[0_4px_12px_rgba(0,0,0,0.14)] backdrop-blur-2xl backdrop-saturate-150"
            }
          >
            <IconPerson />
          </Iconknopf>
          {konto ? (
            <>
              <span aria-hidden="true" className="fixed inset-0 z-[var(--ebene-leiste)]" onClick={() => setKonto(false)} />
              <span
                id="kontomenue"
                className={
                  "absolute right-a1 top-full z-[var(--ebene-leiste)] mt-a1 flex w-[220px] flex-col p-a1 " +
                  "rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] " +
                  "shadow-[var(--shadow-schwebend)] backdrop-blur-2xl"
                }
              >
                <button
                  type="button"
                  onClick={abmeldenUndWeg}
                  className="flex min-h-[var(--groesse-klick)] items-center gap-a2 rounded-full px-a3 text-left text-fliess text-text/70 active:bg-[var(--glas-navy-20)]"
                >
                  <IconPfeilLinks className="shrink-0" groesse={20} />
                  Abmelden
                </button>
              </span>
            </>
          ) : null}
        </span>
      </div>

      {/* Die Leiste unten am Handy (ADR 0468). Feststehend, mit dem sicheren
          Bereich des Geraets darunter; ihre Hoehe steht in
          `--handyleiste-hoehe` (globals.css), damit Inhalt, Leseleiste und
          Hinweise ueber ihr enden. */}
      <nav
        aria-label="Navigation"
        className={
          /* Eine schwebende Kapsel mit Abstand zu den Raendern; der aktive
             Punkt steht in einer hellen Flaeche (Nico, 2026-11-06). */
          "hidden handy:flex fixed z-[calc(var(--ebene-leiste)-1)] " +
          "left-[calc(12px+env(safe-area-inset-left))] right-[calc(12px+env(safe-area-inset-right))] " +
          "bottom-[max(env(safe-area-inset-bottom),10px)] h-[62px] items-stretch gap-[2px] p-[4px] " +
          "rounded-full border border-[var(--glas-kante)] bg-[var(--glas-leiste)] " +
          "shadow-[0_8px_24px_rgba(0,0,0,0.18)] backdrop-blur-2xl backdrop-saturate-150"
        }
      >
        {/* Hochladen in der Mitte, Feedback rechts (Lasse, 2026-11-05). */}
        {handypunkt(HANDYPUNKTE[0])}
        {handypunkt(HANDYPUNKTE[1])}
        <Link
          href={HOCHLADEN}
          aria-current={pfad === HOCHLADEN ? "page" : undefined}
          className={handypunktKlasse(pfad === HOCHLADEN)}
        >
          <IconPlus groesse={22} />
          Hochladen
        </Link>
        {handypunkt(HANDYPUNKTE[2])}
        <button
          type="button"
          onClick={feedbackOeffnen}
          className={"cursor-pointer " + handypunktKlasse(false)}
        >
          <IconSprechblase groesse={22} />
          Feedback
        </button>
      </nav>

      {/* Die Abdunklung hinter dem offenen Menue. Ein Druck daneben schliesst
          es. Kein Knopf fuer Vorlesegeraete: fuer sie gibt es den Knopf
          "Menü schließen" in der Leiste und die Escape-Taste. */}
      {offen ? (
        <div
          aria-hidden="true"
          onClick={() => setOffen(false)}
          className="desktop:hidden fixed inset-0 z-[calc(var(--ebene-leiste)-1)]"
          style={{ background: "var(--color-abdunklung)" }}
        />
      ) : null}

      {/* Eingeklappt steht oben links der Knopf, der die Leiste wieder holt.
          Er steht auf der Luft, in der sonst die Leiste steht, und der Inhalt
          rueckt bis an ihn heran (`--leiste-belegt`). */}
      {zu ? (
        <Iconknopf
          beschriftung="Seitenleiste einblenden"
          title="Seitenleiste einblenden (Strg/Cmd + B)"
          className={
            "max-desktop:hidden fixed top-[var(--leiste-luft)] left-[var(--leiste-luft)] z-[var(--ebene-leiste)] " +
            "rounded-[var(--radius-bedien)] border border-[var(--glas-kante)] bg-[var(--glas-leiste)] " +
            "shadow-[var(--shadow-glas)]"
          }
          onClick={() => setZu(setzeEingeklappt(false))}
        >
          <IconLeiste />
        </Iconknopf>
      ) : null}

      <nav
        id="hauptnavigation"
        aria-label="Hauptnavigation"
        className={
          "fixed w-[var(--breite-navigation)] z-[var(--ebene-leiste)] " +
          /* Auf dem Handy nie breiter als das Fenster abzueglich der Luft: die
             gemerkte Breite kann bis HOECHSTENS (420px) reichen, und die ist
             fuer den Desktop gezogen worden. Zugeklappt liegt die Leiste links
             ausserhalb des Fensters und ist unsichtbar, damit die Tabulatortaste
             sie nicht erreicht. Die Bewegung dauert --uebergang: es ist die
             Antwort auf einen Druck.

             Die Sichtbarkeit laeuft nur beim Schliessen mit, damit die
             Leiste sichtbar bleibt, bis sie hinausgefahren ist. Beim Oeffnen
             springt sie sofort um: liefe sie auch dort mit, waere die Leiste
             im ersten Augenblick noch unsichtbar, und der Fokus fiele nicht
             auf "Menü schließen". */
          "max-desktop:w-[min(var(--breite-navigation),calc(100vw-2*var(--leiste-luft)))] " +
          "max-desktop:duration-[var(--uebergang)] max-desktop:ease-[var(--kurve)] " +
          "motion-reduce:transition-none " +
          (offen
            ? "max-desktop:transition-transform "
            : "max-desktop:transition-[translate,visibility] max-desktop:invisible " +
              "max-desktop:-translate-x-[calc(100%+2*var(--leiste-luft))] ") +
          /* Auch die Leiste ist eine Scheibe, sonst steht eine undurchsichtige
             Spalte neben lauter Glas. `glas-leiste` ist dichter als eine Karte
             und traegt ihren Rahmen nur rechts - sie steht an der Fensterkante
             und hat dort keine Ecke zu zeigen.

             Der Weichzeichner ist staerker als an der Karte (2xl statt xl):
             hinter der Leiste laeuft der Inhalt der Seite durch, und der soll
             als Farbe ankommen, nicht als lesbare Schrift. */
          "flex flex-col glas-leiste backdrop-blur-2xl backdrop-saturate-150"
        }
      >
        {/* Der Griff zum Verstellen der Breite. Entscheidung des Projektinhabers
            vom 2026-09-10, samt der Bedingung: schmaler als MINDESTENS nicht,
            damit die Woerter nie umbrechen.

            Er liegt auf der Kante und ragt zwei Pixel nach aussen, damit man ihn
            trifft, ohne die Leiste zu treffen. Sichtbar wird er erst beim Zeigen
            oder beim Fokus - eine Leiste, die dauerhaft einen Streifen traegt,
            waere lauter als das, was sie leistet.

            `role="separator"` mit `aria-valuenow` ist die Rolle, die ein
            Vorlesegeraet als verstellbare Trennung ansagt. Der Fokusrahmen kommt
            aus der globalen Regel fuer :focus-visible. */}
        {/* Seit dem 2026-11-04 ist die Breite fest (ADR 0459, app/leistenbreite.ts),
            ohne Spanne gibt es nichts zu ziehen. */}
        {HOECHSTENS > MINDESTENS ? (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Breite der Navigationsleiste"
          aria-valuemin={MINDESTENS}
          aria-valuemax={HOECHSTENS}
          aria-valuenow={breite}
          tabIndex={0}
          onKeyDown={beiTaste}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            zieht.current = true;
            document.body.style.cursor = "col-resize";
            document.body.style.userSelect = "none";
          }}
          onDoubleClick={() => setBreite(setzeLeistenbreite(VORGABE))}
          title="Ziehen zum Verstellen, Doppelklick setzt zurück"
          className={
            /* Auf dem Handy nicht: dort wird nicht gezogen, und die Breite
               folgt dem Fenster. */
            "max-desktop:hidden " +
            "absolute inset-y-0 -right-[2px] w-[5px] z-10 cursor-col-resize " +
            "before:absolute before:inset-y-0 before:left-[2px] before:w-[1px] " +
            "before:bg-transparent hover:before:bg-beige focus-visible:before:bg-beige " +
            "before:uebergang-bedien"
          }
        />
        ) : null}

        {/* Die Wortmarke bleibt ein Schriftzug und kein Verweis. Sie war es am
            2026-09-10 kurz, als der Start noch keinen eigenen Punkt hatte; mit
            dem Punkt darunter waere sie ein zweiter Weg zum selben Ziel - und
            beide zugleich als "hier sind Sie" zu markieren hiesse, die aktive
            Stelle zweimal anzuzeigen. */}
        {/* Die Wortmarke steht jetzt in einem eigenen Feld mit Trennlinie
            darunter: auf Glas verschwimmt der Uebergang von Kopf zu Liste,
            wenn ihn nur ein Abstand traegt. Die Linie ist dieselbe Haarlinie
            wie an den Karten. */}
        <div className="flex items-start justify-between gap-a2 px-a3 pt-a5 pb-a3 max-desktop:pr-a1 max-desktop:pt-a3">
          <div>
            {/* Bis zum 2026-10-14 lief die Wortmarke mit den Ueberschriften
                mit: "Nebenkosten", gemischt statt Versalien, eng statt
                gesperrt, weil eine Marke in Versalien neben Ueberschriften
                wie ein Rest ausgesehen haette. Mit der Dachlinie ist sie ein
                Zeichen und keine Ueberschrift mehr (ADR 0366). */}
            <Wortmarke className="max-desktop:mt-a2" />
          </div>
          {/* Einklappen ab Desktop-Breite (Issue #426, #1448). Auf dem Handy gibt es
              dafuer das Menue. */}
          <Iconknopf
            beschriftung="Seitenleiste ausblenden"
            title="Seitenleiste ausblenden (Strg/Cmd + B)"
            className="max-desktop:hidden -mr-a2"
            onClick={() => setZu(setzeEingeklappt(true))}
          >
            <IconLeiste />
          </Iconknopf>
          {/* Schliessen auf dem Handy und am Tablet. Ab Desktop-Breite gibt es nichts zu
              schliessen. */}
          <Iconknopf
            ref={schliessknopf}
            beschriftung="Menü schließen"
            className="desktop:hidden"
            onClick={() => {
              setOffen(false);
              menueknopf.current?.focus();
            }}
          >
            <IconKreuz />
          </Iconknopf>
        </div>

        {/* Die Punkte sind von der Kante eingerueckt, damit ihre runden Ecken
            ueberhaupt sichtbar werden: ein Band, das bis an die Leistenkante
            laeuft, hat links keine Ecke zum Runden. Der Einzug ist a2 (8px) auf
            beiden Seiten. → ADR 0108, Entscheidung des Projektinhabers vom
            2026-09-15. */}
        <ul className="flex flex-col gap-a1 px-a2 pt-a3">
          {PUNKTE.map(({ href, text, Icon, ...p }) => {
            const aktiv = pfad === href || pfad.startsWith(`${href}/`);

            return (
              /* Am Handy nur, was es dort gibt (#1519, components/handy.tsx). */
              <li key={href} className={"handy" in p && p.handy === false ? "nicht-am-handy" : undefined}>
                <Link
                  href={href}
                  /* Auf dem Handy schliesst die Wahl das Menue. Auch beim
                     Druck auf die Seite, auf der man schon steht - sonst
                     bliebe das Menue offen und nichts geschaehe. */
                  onClick={() => setOffen(false)}
                  aria-current={aktiv ? "page" : undefined}
                  className={
                    "flex items-center gap-a2 min-h-[var(--groesse-klick)] " +
                    "rounded-full " +
                    /* 16px vom Rand der Leiste bis zum Icon, damit es auf
                       derselben Linie steht wie die Wortmarke darueber. Davon
                       geht der Einzug der Liste (8px) ab, es bleiben 8px
                       Innenabstand. Die Rechnung steht als calc da und nicht als
                       fertige Zahl, damit sie mitwandert, wenn jemand den Einzug
                       aendert.

                       Bis zum 2026-09-19 gingen hier zusaetzlich 3px fuer den
                       Strich links ab. Der ist entfallen; der aktive Punkt
                       traegt jetzt Flaeche und Schriftschnitt. → ADR 0131 */
                    "pl-[calc(var(--spacing-a3)-var(--spacing-a2))] pr-a2 " +
                    /* Nie umbrechen. MINDESTENS ist so gewaehlt, dass das
                       laengste Wort passt; diese Zeile ist der Riegel dahinter,
                       falls jemand die Grenze spaeter senkt. */
                    "whitespace-nowrap text-fliess uebergang-bedien " +
                    /* Beige verschwindet auf Glas: es ist selbst fast
                       durchsichtig, und auf einer durchscheinenden Flaeche
                       bleibt davon nichts uebrig. Zeigen und Druecken tragen
                       deshalb Navy in zwei Stufen - dieselbe Farbe, die auch
                       der primaere Knopf und der Fokusrahmen tragen. */
                    "hover:bg-[var(--glas-navy-12)] hover:text-text " +
                    "active:bg-[var(--glas-navy-20)] " +
                    (aktiv
                      ? "glas-aktiv text-text font-semibold"
                      : "text-text/70 font-normal")
                  }
                >
                  <Icon className="shrink-0" />
                  {text}
                  {href === "/dokumente" && pruefbedarf > 0 ? (
                    <span data-tour={ANKER.belegeZaehler} className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-08 px-a1 text-klein font-medium text-red zahlen">
                      {pruefbedarf}
                      <span className="sr-only"> Rechnungen zu prüfen</span>
                    </span>
                  ) : null}
                  {/* Schritt 6 des Rundgangs erklaert genau diesen Zaehler. Steht
                      dort nichts, zeigt der Rundgang eine Beispielzahl - sonst
                      erklaert er eine leere Stelle. Entscheidung des
                      Projektinhabers vom 2026-09-10, Begruendung in
                      tour/laeuft.ts. Sie steht nur waehrend des Rundgangs und
                      nur, wenn es keine echte Zahl gibt.

                      Ohne sichtbaren Zusatz "(Beispiel)", Entscheidung vom
                      2026-09-10: Der Rundgang kreist die Zahl ein und der Text
                      daneben erklaert sie, damit steht sie erkennbar im
                      Lehrbetrieb. Der Zusatz machte aus der erklaerten Zahl ein
                      zweiteiliges Gebilde und lenkte von ihr ab. Fuer
                      Vorlesegeraete bleibt der Hinweis erhalten: sie sagen den
                      Rahmen nicht mit an. */}
                  {href === "/dokumente" && pruefbedarf === 0 && rundgangLaeuft ? (
                    <span data-tour={ANKER.belegeZaehler} className="ml-auto text-klein text-text/60 zahlen">
                      3
                      <span className="sr-only"> Rechnungen zu prüfen, Beispielwert für die Tour</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Abmelden, unten in der Leiste und leiser als die Punkte darueber:
            es ist ein Ausgang, kein Ziel. Seit dem 2026-10-05 - bis dahin gab
            es in der Anwendung keinen Weg hinaus (Gesamtpruefung). Danach die
            Anmeldung mit vollem Neuladen, damit kein Zustand der Sitzung im
            Speicher der Seite stehen bleibt. Seit dem 2026-10-19 endet
            dabei auch die Sitzung am Server (Issue #699). */}
        <div className="mt-auto px-a2 pb-a4 pt-a3">
          <button
            type="button"
            onClick={async () => {
              await abmelden();
              /* Mit vollem Neuladen und nicht ueber den Router: der Zustand
                 der Anwendung (Name, Zaehler, geladene Listen) soll mit der
                 Sitzung gehen und nicht im Speicher der Seite bleiben. */
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.assign("/anmeldung");
            }}
            className={
              "flex w-full items-center gap-a2 min-h-[var(--groesse-klick)] rounded-full cursor-pointer " +
              "pl-[calc(var(--spacing-a3)-var(--spacing-a2))] pr-a2 whitespace-nowrap " +
              "text-klein text-text/60 uebergang-bedien " +
              "hover:bg-[var(--glas-navy-12)] hover:text-text active:bg-[var(--glas-navy-20)] " +
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            }
          >
            <IconPfeilLinks className="shrink-0" groesse={20} />
            Abmelden
          </button>
        </div>
      </nav>
    </>
  );
}
