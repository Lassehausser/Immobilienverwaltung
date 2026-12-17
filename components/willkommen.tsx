"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { speichereTourstand } from "@/app/tour";
import { heuteGegruesst } from "@/app/tagesgruss";
import { api } from "@/app/anbindung";
import { spieleFilm, type Filmklang, type Klangereignis } from "@/app/filmklang";
import { klangAn, speichereKlang } from "@/app/willkommensklang";
import { TourFilm } from "@/components/tour-film";
import { Dunkelgrund } from "@/components/dunkelgrund";
import { Knopf } from "@/components/knopf";
import { merkeAufblende } from "@/components/aufblende";

/* ===========================================================================
   Die Ankunft nach der Einrichtung (Nico 2026-10-16).

   Nach "Angaben bestaetigen" ist es kurz schwarz; der Vorhang hebt sich wie
   beim Willkommensbildschirm vorher, und auf dem Grund der Anwendung tippt
   sich "Hallo, Vorname." in der Textfarbe, nur mit dem Klang der Tasten.
   Ist er fertig, laeuft das Farbband des Scheins darueber (`.ankunft-band`,
   wie `.willkommen-gruss`). Er loescht sich wieder, und an derselben Stelle
   tippt sich "Bereit für eine Tour?", ebenfalls mit dem Band. Darunter zwei
   Knoepfe (der Satz ueber die eigenen Objekte darunter ist am 2026-10-16
   entfallen, Nico):

     "Tour ansehen"         der Film aus components/tour-film.tsx, sechs
                            erklaerte Kapitel, danach die Zentrale
     "Direkt zur Zentrale"  sofort in die Anwendung

   Die geschriebene Tour startet von hier nicht mehr; sie bleibt unter Hilfe.
   Bei reduzierter Bewegung steht die Frage sofort da, ohne Tippen.

   Kein Merker fuer "schon gesehen": die Seite erreicht man nur unmittelbar
   nach dem Abschluss der Einrichtung, und der fuehrt nicht zweimal hierher.
   =========================================================================== */

const FRAGE = "Bereit für eine Tour?";
/* Wie lange die letzte Szene verblasst, bevor die echte Zentrale kommt. */
const AUSKLANG_MS = 1000;
/* Rueckfallsicherung (Nico, 2026-10-27: nach "Direkt zur Zentrale" blieb der
   Bildschirm schwarz). Der Wechsel ueber den Router kam im Server an, die
   Zentrale aber nie im Browser. Steht nach dieser Zeit noch diese Seite da,
   laedt der Browser die Zentrale selbst. Kommt der Wechsel, verschwindet die
   Seite und mit ihr die Uhr. */
export const RUECKFALL_MS = 4000;

/* Gleichbleibender Zufall: jedes Mal dasselbe Tippen. */
function streuung(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

type Schritt = { zeit: number; text: string; taste: "zeichen" | "leer" | "loeschen" };

/* Das ganze Schreiben als Zeitplan: tippen, stehen lassen, loeschen, die
   Frage tippen. Bild und Ton lesen dieselben Zeiten. */
function schreibplan(gruss: string): { schritte: Schritt[]; ende: number; grussFertig: number } {
  const schritte: Schritt[] = [];
  /* Erst wenn der Vorhang sich gehoben hat (0,8 s + 1,8 s, globals.css). */
  let t = 1900;
  for (let i = 1; i <= gruss.length; i++) {
    const zeichen = gruss[i - 1];
    t += (zeichen === " " ? 130 : 85) * (0.6 + 0.8 * streuung(i));
    schritte.push({ zeit: Math.round(t), text: gruss.slice(0, i), taste: zeichen === " " ? "leer" : "zeichen" });
  }
  const grussFertig = Math.round(t) + 120;
  t += 1700;
  for (let i = gruss.length - 1; i >= 0; i--) {
    t += 42;
    schritte.push({ zeit: Math.round(t), text: gruss.slice(0, i), taste: "loeschen" });
  }
  t += 380;
  for (let i = 1; i <= FRAGE.length; i++) {
    const zeichen = FRAGE[i - 1];
    t += (zeichen === " " ? 120 : 75) * (0.6 + 0.8 * streuung(i + 40));
    schritte.push({ zeit: Math.round(t), text: FRAGE.slice(0, i), taste: zeichen === " " ? "leer" : "zeichen" });
  }
  return { schritte, ende: Math.round(t), grussFertig };
}

export function Willkommen() {
  const router = useRouter();
  const [name, setName] = useState("");
  /* Das Schreiben beginnt, sobald der Vorname da ist - oder nach 1,2 s ohne
     ihn. Bis dahin ist der Bildschirm schwarz. */
  const [bereit, setBereit] = useState(false);
  const [phase, setPhase] = useState<"frage" | "film">("frage");
  const [endet, setEndet] = useState(false);
  const [schwarz, setSchwarz] = useState(false);
  const rueckfall = useRef<number | null>(null);
  const weg = useRef(false);
  useEffect(() => {
    weg.current = false;
    return () => {
      weg.current = true;
      if (rueckfall.current !== null) window.clearTimeout(rueckfall.current);
    };
  }, []);

  function zurZentrale() {
    if (weg.current) return;
    router.push("/start");
    /* Absichtlich am Router vorbei: der ist es, der haengen geblieben ist. */
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    rueckfall.current = window.setTimeout(() => window.location.assign("/start"), RUECKFALL_MS);
  }

  useEffect(() => {
    const spaetestens = window.setTimeout(() => setBereit(true), 1200);
    api()
      .profilLaden()
      .then((p) => setName(p?.vorname?.trim() || p?.anzeigename?.trim() || ""))
      .catch(() => { /* ohne Namen, der Gruss steht trotzdem */ })
      .finally(() => setBereit(true));
    /* Heute gruesst der Tagesgruss nicht noch einmal (app/tagesgruss.ts). */
    heuteGegruesst();
    /* Die geschriebene Tour bietet sich auf dem Start nicht an; wer sie
       sehen will, findet sie unter Hilfe (ADR 0248, Punkt 3). */
    void speichereTourstand("abgebrochen", "");
    return () => window.clearTimeout(spaetestens);
  }, []);

  /* Nach der Tour: die Buehne verblasst, der Bildschirm geht ins Schwarz,
     und die Zentrale blendet aus dem Schwarz auf (components/aufblende.tsx). */
  function inDieZentrale() {
    setEndet(true);
    setSchwarz(true);
    window.setTimeout(() => {
      merkeAufblende();
      zurZentrale();
    }, AUSKLANG_MS);
  }

  /* Der Gruss; ohne Namen schlicht "Hallo." */
  const gruss = name ? `Hallo, ${name}${name.endsWith(".") ? "" : "."}` : "Hallo.";
  function inDieZentraleOhneFilm() {
    setEndet(true);
    window.setTimeout(zurZentrale, 600);
  }

  if (!bereit) return <div className="fixed inset-0 z-50 bg-black" />;
  if (phase === "film")
    return (
      <>
        <TourFilm name={name} endet={endet} ohneVorhang onEnde={inDieZentrale} />
        {schwarz ? <div aria-hidden="true" className="willkommen-abgang pointer-events-none fixed inset-0 z-[60] bg-black" /> : null}
      </>
    );
  return <Frage gruss={gruss} onTour={() => setPhase("film")} onZentrale={inDieZentraleOhneFilm} endet={endet} />;
}

/* Der schwarze Bildschirm mit dem Schreiben und der Frage. */
function Frage({
  gruss,
  onTour,
  onZentrale,
  endet,
}: {
  gruss: string;
  onTour: () => void;
  onZentrale: () => void;
  endet: boolean;
}) {
  const [text, setText] = useState("");
  const [fertig, setFertig] = useState(false);
  /* Welcher Satz gerade das Farbband traegt: 0 keiner, 1 der Gruss, 2 die Frage. */
  const [band, setBand] = useState(0);
  /* an, aus (vom Vermieter abgeschaltet, gespeichert) oder wartet: der
     Browser gibt den Ton erst nach einer Handlung auf der Seite frei - etwa
     wenn die Seite neu geladen wurde. Dann setzt das Tippen mit dem ersten
     Klick oder Tastendruck dort ein, wo der Text gerade steht. */
  const [ton, setTon] = useState<"an" | "aus" | "wartet">("an");
  const klang = useRef<Filmklang | null>(null);
  const beginn = useRef(0);
  const plan = useRef<Klangereignis[]>([]);

  /* Jeder Start bekommt eine Nummer; nur der juengste darf klingen. Sonst
     spielten zwei Starts kurz nacheinander gegeneinander (Nico 2026-10-16:
     "ich muss zweimal auf Klang an klicken"). */
  const lauf = useRef(0);

  /* Die Tasten ab einem Zeitpunkt: was schon getippt ist, klingt nicht nach. */
  async function tastenAb(seit: number): Promise<boolean> {
    const meiner = ++lauf.current;
    klang.current?.stumm();
    klang.current = null;
    const rest = plan.current.filter((e) => e.zeit >= seit).map((e) => ({ ...e, zeit: e.zeit - seit }));
    if (rest.length === 0) return true;
    const k = await spieleFilm(rest);
    if (meiner !== lauf.current) {
      k?.stumm();
      return false;
    }
    klang.current = k;
    return k !== null;
  }

  function tonUmschalten() {
    if (ton === "an") {
      setTon("aus");
      speichereKlang(false);
      lauf.current += 1;
      klang.current?.stumm();
      klang.current = null;
      return;
    }
    speichereKlang(true);
    setTon("an");
    void tastenAb(performance.now() - beginn.current);
  }

  useEffect(() => {
    let dran = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const u = window.setTimeout(() => {
        setText(FRAGE);
        setFertig(true);
        setBand(2);
      }, 0);
      return () => window.clearTimeout(u);
    }
    const { schritte, ende, grussFertig } = schreibplan(gruss);
    const uhren = schritte.map((s) => window.setTimeout(() => setText(s.text), s.zeit));
    /* Das Band laeuft ueber den fertigen Gruss; beim Loeschen ist er wieder
       schlicht, bei der fertigen Frage laeuft es noch einmal. */
    const loeschenBeginnt = schritte.find((s) => s.taste === "loeschen")?.zeit ?? grussFertig;
    uhren.push(window.setTimeout(() => setBand(1), grussFertig));
    uhren.push(window.setTimeout(() => setBand(0), loeschenBeginnt - 10));
    uhren.push(window.setTimeout(() => setBand(2), ende + 120));
    uhren.push(window.setTimeout(() => setFertig(true), ende + 400));
    /* Nur die Tasten, kein Teppich. Im Ablauf hat der Klick auf "Angaben
       bestaetigen" den Ton freigegeben; sonst wartet er auf den ersten Klick. */
    beginn.current = performance.now();
    plan.current = schritte.map((s) => ({ zeit: s.zeit, art: "tipp", taste: s.taste }));
    let nachholen: ((e: Event) => void) | null = null;
    const weg = () => {
      if (!nachholen) return;
      window.removeEventListener("click", nachholen);
      window.removeEventListener("keydown", nachholen);
      nachholen = null;
    };
    if (!klangAn()) {
      void Promise.resolve().then(() => dran && setTon("aus"));
    } else {
      void tastenAb(0).then((ok) => {
        if (ok || !dran) return;
        setTon("wartet");
        /* Erst ein ganzer Klick oder ein Tastendruck gibt den Ton frei; das
           blosse Druecken reicht in Safari nicht. Den Klang-Knopf laesst das
           Nachholen ihm selbst. */
        nachholen = (e: Event) => {
          if ((e.target as Element | null)?.closest?.("[data-klangknopf]")) return;
          weg();
          void tastenAb(performance.now() - beginn.current).then((gut) => dran && gut && setTon("an"));
        };
        window.addEventListener("click", nachholen);
        window.addEventListener("keydown", nachholen);
      });
    }
    return () => {
      dran = false;
      lauf.current += 1;
      uhren.forEach((u) => window.clearTimeout(u));
      weg();
      klang.current?.stumm();
    };
  }, [gruss]);

  return (
    <div className="willkommen ankunft-frage fixed inset-0 z-50 overflow-hidden" style={{ opacity: endet ? 0 : 1 }}>
      {/* Der Grund der Anwendung, das Leuchten von unten und der schwarze
          Vorhang, der sich hebt - wie beim Willkommensbildschirm vorher. */}
      <Dunkelgrund />
      <div aria-hidden="true" className="willkommen-leuchten pointer-events-none absolute inset-x-0 bottom-0 h-[70vh]" />
      <div aria-hidden="true" className="willkommen-vorhang pointer-events-none absolute inset-0 bg-black" />

      {/* Klang an oder aus, oben rechts - wie im Film. */}
      <button
        type="button"
        onClick={tonUmschalten}
        data-klangknopf
        aria-pressed={ton !== "an"}
        className="absolute top-a4 right-a5 z-10 text-klein text-text/60 transition-colors hover:text-text"
      >
        {ton === "an" ? "Klang aus" : "Klang an"}
      </button>

      <main className="relative grid h-full place-items-center px-a4 text-center">
        <div>
          <h1 aria-label={fertig ? FRAGE : undefined} className="min-h-[1.2em] text-[40px] tablet:text-[56px] font-semibold leading-[1.1] tracking-[-0.02em]">
            <span key={band} className={band ? "ankunft-band" : ""}>
              {text}
            </span>
            {/* Der Cursor bleibt stehen und wird nur unsichtbar: entfiele er,
                wuerde die zentrierte Zeile um seine Breite schmaler und
                ruckte nach rechts, sobald die Knoepfe kommen (Nico). */}
            <span
              aria-hidden="true"
              className={"ml-[3px] inline-block h-[0.9em] w-[3px] translate-y-[0.1em] bg-text " + (fertig ? "opacity-0" : "ankunft-cursor")}
            />
          </h1>
          <div className="ankunft-wahl" style={{ opacity: fertig ? 1 : 0, pointerEvents: fertig ? "auto" : "none" }}>
            <div className="mt-a5 flex flex-col items-center justify-center gap-a2 tablet:flex-row">
              <Knopf art="primaer" onClick={onTour}>
                Tour ansehen
              </Knopf>
              <Knopf art="sekundaer" onClick={onZentrale}>
                Direkt zur Zentrale
              </Knopf>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
