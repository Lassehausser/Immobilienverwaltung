"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { mitRueckziel } from "@/app/rueckziel";
import { usePathname, useRouter } from "next/navigation";
import { Knopf } from "@/components/knopf";
import { api } from "@/app/anbindung";
import { erstellbareGemeldet, gemeldeteErstellbare, heuteOrtszeit, oeffnen, wocheGezeigt } from "@/app/tagesgruss";
import { hatAnlass, rueckblickBilden, type Rueckblick, type Rueckblickzeile } from "@/components/rueckblick";
import { useFenster } from "./fenster";
import { ladeTourstand } from "@/app/tour";
import { rundgangMoeglich } from "@/components/tour/rundgang";

/* ===========================================================================
   Wochenrueckblick (Nico 2026-10-01), der Datei- und Komponentenname ist
   vom Tagesgruss geblieben.

   Ein Vollbild im Look des Willkommens (components/willkommen.tsx), kuerzer
   und ohne Klang. Er kommt beim ersten Oeffnen einer Woche, **nur mit
   Anlass** (#1043): Fristen, was die Abrechnung anhaelt, was auf eine
   Entscheidung wartet (components/rueckblick.ts). Ein Abschnitt ohne Inhalt
   entfaellt. Ohne Anlass kommt nichts, und die Woche bleibt offen: kommt am
   Dienstag eine Frist dazu, kommt dann der Rueckblick. Bis zum 2026-10-15
   zeigte er die eigenen Uploads und Dauerzustaende wie „Alle 10 Einheiten
   sind vermietet".

   Den Tagesgruss mit dem, was seit dem letzten Besuch dazukam, gibt
   es seit dem 2026-11-05 nicht mehr (Lasse, ADR 0471): was er zaehlte,
   waren fast immer die eigenen Uploads vom Vortag.

   Die Saetze sind feste Vorlagen mit den Daten, kein Sprachmodell
   (AGENTS.md, Regel 3; ADR 0036). Gezaehlt und verglichen wird, summiert
   nicht (die Oberflaeche rechnet nie); Termine aus components/termine.ts,
   derselben Regel wie „Demnächst" auf dem Start.

     0,3 s   der Vorhang hebt sich in 1,2 s
     0,9 s   der Gruss steigt auf, ab 1,1 s schreibt ihn das Farbband
     2,6 s   das Datum
     3,2 s   die Ausgabe, Abschnitt fuer Abschnitt, je Eintrag 0,18 s
     danach  „Zur Übersicht" - leitet auf den Start ueber

   Nicht beim Rundgang (`?rundgang=start`) und nicht, wenn heute schon das
   Willkommen kam. Zum Ansehen: `?tagesgruss=woche` (zeigt ihn mit Anlass,
   auch wenn die Woche schon ihren hatte).
   =========================================================================== */

const HOECHSTENS = 5;
const AUSGABE_AB = 3200;
const TAKT = 180;

function gruss(stunde: number): string {
  if (stunde < 11) return "Guten Morgen";
  if (stunde < 18) return "Guten Tag";
  return "Guten Abend";
}

/* „Montag, 19. Oktober“ (Lasse, 2026-10-19). Bis dahin „Ihre Woche ab
   19. Oktober“, und das war immer der heutige Tag, auch an einem Mittwoch. */
const WOCHENTAG_UND_TAG = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" });

export function Tagesgruss() {
  const router = useRouter();
  const pfad = usePathname();
  const [geht, setGeht] = useState(false);
  const [name, setName] = useState("");
  /* Die Abschnitte des Wochenrueckblicks, erst wenn alles geladen ist und es
     einen Anlass gibt. Vorher ist nichts offen. */
  const [rueckblick, setRueckblick] = useState<Rueckblick | null>(null);
  const ueberschrift = useRef<HTMLHeadingElement>(null);
  /* Schon geschlossen: eine spaete Antwort oeffnet nichts mehr und stempelt
     die Woche nicht (Pruefung zu #1043). */
  const geschlossen = useRef(false);

  /* Einmal je Laden der Anwendung, nicht bei jedem Seitenwechsel: der Rahmen
     bleibt beim Wechsel stehen. Als Layout-Effekt, damit die Seite dahinter
     schon vor dem ersten Bild verschwindet (`data-tagesgruss` an <html>,
     Regel in globals.css). */
  useLayoutEffect(() => {
    const suche = window.location.search;
    if (suche.includes("rundgang=start")) return;
    /* Laeuft ein gespeicherter Rundgang, setzt er beim Laden fort
       (components/tour/rundgang.tsx), und der Gruss bleibt zu: beide sind
       Fenster ueber der Seite, und ein Escape schloesse beide. Seit dem
       2026-10-14. Der Gruss bleibt dabei faellig, `oeffnen()` laeuft erst
       danach. Die Abfrage ist ein Versprechen, loest aber ohne Warten auf:
       der Rest laeuft noch vor dem ersten Bild. */
    void ladeTourstand().then((tour) => {
      if (tour?.zustand === "laeuft" && rundgangMoeglich()) return;
      /* Schreibt den Besuch fort; `art` ist "woche", solange diese Woche
         noch keinen Rueckblick hatte, sonst null. */
      const { art: faellig, seit: s } = oeffnen();
      /* Zum Ansehen und Abnehmen, ohne den Browserspeicher zu leeren. Der
         Zusatz wird sofort aus der Adresse genommen. */
      const erzwungen = suche.includes("tagesgruss=woche");
      if (erzwungen) window.history.replaceState(null, "", window.location.pathname);
      if (faellig !== "woche" && !erzwungen) return;

      /* Still nachsehen und nur mit Anlass zeigen: die Seite bleibt sichtbar,
         bis feststeht, dass es etwas zu sagen gibt. */
      api()
        .profilLaden()
        .then((p) => setName(p?.vorname?.trim() || p?.anzeigename?.trim() || ""))
        .catch(() => { /* ohne Namen */ });
      const jetzt = new Date();
      /* Seit dem 2026-10-20 nur, was der Rueckblick noch zeigt: Fristen,
         Vertragsenden, Zinsbindungen und wartende Mietvertraege. */
      Promise.all([
        api().objekteLaden(),
        api().abrechnungenAuflisten(),
        api().offeneZustimmungen(),
        api().finanzenLaden(jetzt.getFullYear()).catch(() => null),
        api().belegeAuflisten(),
        api().offeneRueckfragen(),
      ])
        .then(([objekte, abrechnungen, zustimmungen, finanzen, alleBelege, rueckfragen]) => {
          const r = rueckblickBilden(
            { objekte, abrechnungen, zustimmungen, finanzen, dokumente: alleBelege, rueckfragen: rueckfragen.dokumente },
            heuteOrtszeit(jetzt),
            /* Der letzte Besuch vor diesem: wer seit dem Ablauf einer Frist
               nicht da war, sieht sie auch nach dem Monat noch. */
            s ? heuteOrtszeit(new Date(s)) : null,
            gemeldeteErstellbare(),
          );
          if (!hatAnlass(r)) return;
          if (geschlossen.current) return;
          document.documentElement.dataset.tagesgruss = "an";
          setRueckblick(r);
          /* Erst jetzt ist die Woche verbraucht (#1043, Punkt 5). */
          if (!erzwungen) {
            wocheGezeigt();
            /* „Kann erstellt werden“ kommt einmal (ADR 0406, Punkt 2). */
            erstellbareGemeldet(r.erstellbar.map((z) => z.id));
          }
        })
        /* Das Laden scheitert: kein Rueckblick, und es wird nichts behauptet
           (ADR 0247, Folgen; #1043, Punkt 6). Die Woche bleibt offen, das
           naechste Oeffnen fragt noch einmal. */
        .catch(() => { /* nichts zeigen */ });
    });
  }, []);

  useEffect(() => {
    if (rueckblick) ueberschrift.current?.focus();
  }, [rueckblick]);

  /* Ueberleiten auf den Start: die Seite dahinter ist die ganze Zeit da,
     nur unsichtbar. Beim Schliessen blendet der Gruss aus und die Anwendung
     im selben Zug ein, auf dem Start. Wer einen Eintrag anklickt, landet
     stattdessen dort. */
  function schliessen(ziel: string | null = "/start") {
    geschlossen.current = true;
    /* Ein Eintrag fuehrt mit Rueckweg zur Zentrale (ADR 0373, #1041). */
    if (ziel && ziel !== pfad) router.push(ziel === "/start" ? ziel : mitRueckziel(ziel, "/start"));
    setGeht(true);
    document.documentElement.dataset.tagesgruss = "geht";
    window.setTimeout(() => {
      delete document.documentElement.dataset.tagesgruss;
      setRueckblick(null);
    }, 700);
  }

  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts).
     Seit dem 2026-10-14: vorher hoerte Escape nur am Gruss selbst, und ein
     Klick auf eine leere Stelle nahm ihm den Fokus. */
  const { ref, titelId } = useFenster({ offen: rueckblick !== null, onEscape: geht ? null : () => schliessen() });

  if (!rueckblick) return null;

  const jetzt = new Date();

  /* Die Verzoegerungen der Eintraege laufen ueber alle Abschnitte weiter. */
  let n = 0;
  const naechster = () => `${AUSGABE_AB + 400 + n++ * TAKT}ms`;

  /* PLATZHALTER fuer die Ueberschriften: Wortlaut Nico, 2026-10-15. Seit dem
     2026-10-20 zwei Abschnitte (components/rueckblick.ts). */
  const abschnitte: { titel: string; zeilen: Rueckblickzeile[] }[] = [
    { titel: "Fristen", zeilen: rueckblick.fristen },
    { titel: "Abrechnungen", zeilen: rueckblick.erstellbar },
    { titel: "Mietverträge", zeilen: rueckblick.mietvertraege },
  ].filter((a) => a.zeilen.length > 0);
  /* Titel, darunter klein, worum es geht, rechts ein Knopf in eigener Spalte,
     in die der Text nicht hineinlaeuft (Lasse, 2026-10-19). Die ganze Zeile
     bleibt anklickbar; der Knopf zeigt, dass sie es ist. */
  /* Der Abstand an der Zeile haelt die runde Flaeche beim Ueberfahren von
     den Linien darueber und darunter fern (Lasse, 2026-10-20). */
  const zeile = (t: Rueckblickzeile) => (
    <li key={t.schluessel} className="tagesgruss-eintrag border-t border-beige-32 py-[6px]" style={{ animationDelay: naechster() }}>
      <Link
        href={t.href === "/start" ? t.href : mitRueckziel(t.href, "/start")}
        onClick={() => schliessen(t.href === "/start" ? "/start" : null)}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-a3 rounded-[12px] px-a2 py-a2 uebergang-bedien hover:bg-beige-08"
      >
        {/* Mit Leerzeichen dazwischen: Vorlesehilfen lasen sonst beides als
            ein Wort (#1043, Punkt 7). */}
        <span className="min-w-0">
          <span className="block font-medium">{t.titel}</span>
          {t.text ? <span className="mt-[2px] block text-klein text-text/60">{t.text}</span> : null}
        </span>{" "}
        <span className="shrink-0 whitespace-nowrap rounded-full border border-beige-32 px-a2 py-[4px] text-klein font-semibold text-navy uebergang-bedien group-hover:border-navy/40 group-hover:bg-white/60">
          Öffnen
        </span>
      </Link>
    </li>
  );
  const abschnittListen = abschnitte.map((a, i) => (
    <div key={a.titel}>
      <h2 className={(i === 0 ? "" : "mt-a5 ") + "text-klein font-medium text-text/60"}>{a.titel}</h2>
      <ul className="mt-a2">{a.zeilen.slice(0, HOECHSTENS).map(zeile)}</ul>
    </div>
  ));
  const knopfAb = naechster();

  return (
    <div
      role="dialog"
      aria-modal="true"
      ref={ref}
      aria-labelledby={titelId}
      className={"tagesgruss fixed inset-0 z-50 overflow-y-auto " + (geht ? "tagesgruss-geht" : "")}
    >
      {/* Kein eigener Schein: der der Anwendung liegt schon dahinter, und die
          Seite darueber ist ausgeblendet. Ein zweiter Schein, ein
          verwischtes Leuchten und Text mit Farbverlauf und Unschaerfe
          uebereinander haben in Chrome Kanten und einen unsichtbaren Gruss
          gemalt (Nico 2026-10-01, Screenshot). */}
      <div aria-hidden="true" className="tagesgruss-vorhang pointer-events-none fixed inset-0 bg-black" />

      <div className="relative mx-auto flex min-h-full max-w-[36rem] flex-col justify-center px-a4 py-a6 text-center">
        <h1
          id={titelId}
          ref={ueberschrift}
          tabIndex={-1}
          className="tagesgruss-gruss text-[36px] tablet:text-[48px] font-semibold leading-[1.05] tracking-[-0.02em] outline-none"
        >
          {/* Kein zweiter Punkt, wenn der Name schon mit einem endet, etwa mit
              einer Abkuerzung (Testlauf vom 2026-10-09: "… Büro- u.."). */}
          {name ? `${gruss(jetzt.getHours())}, ${name}${name.endsWith(".") ? "" : "."}` : `${gruss(jetzt.getHours())}.`}
        </h1>
        <p className="tagesgruss-datum mt-a2 text-fliess text-text/60">{WOCHENTAG_UND_TAG.format(jetzt)}</p>

        <section className="tagesgruss-ausgabe glas mt-a6 rounded-[var(--radius-behaelter)] p-a4 text-left" aria-live="polite">
          {abschnittListen}
        </section>

        <div className="tagesgruss-eintrag mt-a5 flex justify-center" style={{ animationDelay: knopfAb }}>
          <Knopf art="primaer" onClick={() => schliessen()}>
            Zur Übersicht
          </Knopf>
        </div>
      </div>
    </div>
  );
}
