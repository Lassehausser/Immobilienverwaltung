"use client";

import { HANDY } from "@/components/handy";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Knopf } from "@/components/knopf";
import { IconPfeilLinks, IconPfeilRechts, IconKreuz } from "@/components/icons";
import { api } from "@/app/anbindung";
import { ladeTourstand, speichereTourstand } from "@/app/tour";
import { fensterOffen } from "@/components/fenster";
import { setzeRundgangLaeuft } from "./laeuft";
import { geltendeLeistenbreite } from "@/app/leistenbreite";
import { ANKER, anker } from "./anker";
import { SCHRITTE, type Datenlage } from "./schritte";
import { platziere, warteAufZiel, type Platzierung, type Rechteck } from "./position";

/* ===========================================================================
   Die gefuehrte Tour.

   Haengt einmal im Anwendungsrahmen und ueberlebt damit den Wechsel zwischen
   den Seiten der Anwendung: das Layout einer Routengruppe wird bei der
   Navigation nicht neu montiert.

   **Sie bietet sich nicht mehr von selbst an**, seit dem 2026-10-01
   (ADR 0248). Bis dahin fragte sie auf Start und Objekte, sobald der Browser
   sich nichts gemerkt hatte - also in jedem neuen Browser und nach jedem
   Leeren der Browserdaten, auch bei jemandem, der die Software seit Monaten
   nutzt. Heute beginnt sie nur auf zwei Wegen: mit "Kurze Tour" auf dem
   Willkommensbildschirm, den es genau einmal gibt, unmittelbar nach dem
   Abschluss der Einrichtung, und von Hand auf der Hilfeseite.

   **Die Abdunklung ist ein Pfad mit Loch, kein Loch-Schatten.** Ein
   `box-shadow: 0 0 0 9999px` waere weniger Code, missbraucht aber einen
   Schatten als Flaechenfueller - und das Designsystem reserviert Schatten fuer
   schwebende Ebenen. Bis zum 2026-10-01 waren es vier Baender; deren Loch war
   eckig, siehe `Abdunklung` unten.

   **Gescrollt wird hart, nicht weich.** Eine weiche Bewegung ueber eine lange
   Seite endet ohne verlaessliches Signal - `getBoundingClientRect()` laese
   dann einen falschen Wert.

   **Waehrend der Tour ist die Seite gesperrt.** Damit kann das Loch nicht vom
   Ziel weglaufen, und es braucht keinen Scroll-Zuhoerer.

   **Die Bewegung** (Projektinhaber, 2026-10-01: "damit es nicht langweilig
   wird"), alles in globals.css unter "Tour" und alles nur einmal je Schritt,
   keine Dauerbewegung:
     - die Karte kommt aus der Richtung, in die man geht: vorwaerts von
       rechts, zurueck von links
     - das Licht um das Ziel blendet auf, und von seinem Rand loest sich
       einmal ein Lichtring
     - ein Fortschrittsbalken in der Karte waechst mit jedem Schritt
   =========================================================================== */

type Zustand = "aus" | "laeuft";

/* Unterhalb dieser Breite laeuft die Tour nicht. Die feste Navigationsleiste
   ist 260px breit, die Karte 360px - das passt auf einem Telefon nicht
   nebeneinander. Ausgefuehrt, weil die Hilfeseite denselben Wert nennen muss:
   Sie ist der einzige Ort, an dem sich das Ausbleiben erklaeren laesst. */
export const MINDESTBREITE = 600;

/* Der Rundgang braucht MINDESTBREITE und kein Handy: am Handy im Querformat
   ist das Fenster breiter, die Seiten des Rundgangs gibt es dort aber nicht
   (#1519, components/handy.tsx). */
export function rundgangMoeglich(): boolean {
  return window.innerWidth >= MINDESTBREITE && !window.matchMedia(HANDY).matches;
}

/* Der Zusatz, mit dem der Willkommensbildschirm die Tour bestellt. */
const WILLKOMMEN_TOUR = /[?&]rundgang=start(&|$)/;

/* Luft um das Ziel und Mindestgroesse des Lochs, damit ein flacher Bereich
   nicht zu einem Strich zusammenfaellt. */
const LUFT = 8;
/* Mehr Luft um grosse Ziele - einen Bereich, eine Tabelle, die ganze Seite.
   Mit 8px lag der Rahmen dort auf den Kanten der Karten darin
   (Projektinhaber, 2026-10-01: "mach den Rahmen etwas breiter"). Kleine Ziele
   behalten die 8px, sonst wird aus dem Kreis um eine Zahl ein Teller. */
const LUFT_GROSS = 20;
const MINDESTLOCH = 44;

/* Bis zu dieser Kantenlaenge gilt ein Ziel als klein und wird umkreist statt
   umrahmt: eine Zahl, ein Icon, eine Statusmarke fallen darunter, eine Karte
   oder eine Tabellenzeile nicht. */
const KLEINES_ZIEL = 96;

/** Ob fuer diesen Schritt der gefuellte Text gilt. Ohne Datenlage: ja - lieber
    nichts ueber fehlende Daten behaupten als das Falsche. */
function gefuelltFuer(schritt: (typeof SCHRITTE)[number], lage: Datenlage | null, zielLeer: boolean): boolean {
  if (schritt.leerOhneZiel && zielLeer) return false;
  return !schritt?.leerWenn || !lage || !schritt.leerWenn(lage);
}

/* Die Datenlage einmal je Tour. Waehrend der Tour ist die Seite gesperrt, es
   kann sich nichts aendern. Scheitert das Laden, gilt `null`: dann steht der
   gefuellte Text, die vorsichtigere Haelfte. */
async function ladeLage(): Promise<Datenlage | null> {
  try {
    const [o, b, a] = await Promise.all([
      api().objekteLaden(),
      api().belegeAuflisten(),
      api().abrechnungenAuflisten(),
    ]);
    return { objekte: o.length, belege: b.filter((x) => x.kostenbeleg).length, abrechnungen: a.length };
  } catch {
    return null;
  }
}

export function Rundgang() {
  const pfad = usePathname();
  const router = useRouter();
  const [zustand, setZustand] = useState<Zustand>("aus");
  const [index, setIndex] = useState(0);
  /* Vorwaerts 1, zurueck -1: daraus die Richtung, aus der die Karte kommt. */
  const [richtung, setRichtung] = useState<1 | -1>(1);
  const [lage, setLage] = useState<Datenlage | null>(null);
  const [loch, setLoch] = useState<Rechteck | null>(null);
  /* Bei Schritten mit `ganzeSeite`: das Loch ist die ganze Seite, und das
     eigentliche Ziel bekommt darin einen eigenen Rahmen (`ziel`). Die Karte
     steht neben `platzZiel` - dem Ziel selbst oder einer eigenen Marke. */
  const [ziel, setZiel] = useState<Rechteck | null>(null);
  const [platzZiel, setPlatzZiel] = useState<Rechteck | null>(null);
  /* Der Punkt der Leiste, zu dem die Seite des Schritts gehoert. Er bleibt
     waehrend jedes Schritts hell, damit man sieht, in welchem Bereich man
     sich gerade bewegt (Projektinhaber, 2026-10-01). */
  const [navLoch, setNavLoch] = useState<Rechteck | null>(null);
  /* Das Ziel meldet sich leer (`data-tour-leer`): es zeigt ein Beispiel. */
  const [zielLeer, setZielLeer] = useState(false);
  /* Solange das Ziel des Schritts gesucht wird, steht nur die Abdunklung.
     Die Karte kommt erst, wenn klar ist, wohin sie gehoert - sonst traete sie
     in der Mitte auf und spraenge dann neben ihr Ziel. */
  const [suchend, setSuchend] = useState(false);
  const [platz, setPlatz] = useState<Platzierung | null>(null);
  /* Der schwarze Vorhang beim Start vom Willkommensbildschirm:
       zu    schwarz, die Tour laedt und sucht ihr erstes Ziel
       auf   hebt sich, die Tour tritt darunter auf
       weg   gehoben, es gilt die gewohnte Bewegung */
  const [vorhang, setVorhang] = useState<"zu" | "auf" | "weg">("weg");
  /* Der Auftakt vor dem ersten Schritt: "Bereit fuer die Tour?" steht gross
     ueber der Seite und blendet von selbst aus, danach beginnt die Tour mit
     der Zentrale. Kein eigener Schritt mit Karte - eine kleine Karte mitten
     auf der Seite wirkte wie ein versehentlich aufgegangener Hinweis
     (Projektinhaber, 2026-10-01, Variante C von dreien). Nur wenn die Tour
     von vorn beginnt, nicht beim Fortsetzen. */
  /* "steht": der Satz ist zu lesen, darunter ist noch nichts vom ersten
     Schritt. "geht": der Satz vergeht, und der erste Schritt baut sich auf.
     Ueber einen Zeitgeber und nicht ueber Verzoegerungen in CSS: eine
     Fassung mit 9 s Verzoegerung an Rahmen und Karte zeigte den Rahmen in
     Chrome schon waehrend des Satzes. */
  const [auftakt, setAuftakt] = useState<false | "steht" | "geht">(false);
  /* Der erste Schritt nach dem Auftakt baut sich langsamer und spaeter auf:
     waehrend der Satz vergeht, entstehen darunter Abdunklung, Rahmen und
     Karte. Gilt, bis der Vermieter weitergeht. */
  const [nachAuftakt, setNachAuftakt] = useState(false);
  /* Der Wechsel auf eine andere Seite: der Bildschirm wird schwarz, waehrend
     die neue Seite laedt und auftritt, und wird wieder hell, wenn das Ziel
     ruhig steht - wie beim Willkommensbildschirm. Erst stand hier ein
     Schleier in der Grundfarbe; Schwarz sah dem Projektinhaber sauberer aus
     (2026-10-01). Vorher sah man die neue Seite sich aufbauen, das Loch
     verschwand und sprang an seinen Platz (Projektinhaber, 2026-10-01: von
     den Objekten zu den Dokumenten "etwas buggy und nicht so smooth"). Der
     Merker im Ref, weil der Such-Effekt ihn liest, ohne an ihm zu haengen. */
  const [wechsel, setWechsel] = useState<false | "an" | "geht">(false);
  const wechselRef = useRef(false);

  const karteRef = useRef<HTMLDivElement>(null);
  /* Vom Willkommensbildschirm gestartet. Der Layout-Effekt unten entfernt den
     Zusatz aus der Adresse, bevor der Effekt zum Fortsetzen laeuft - ohne
     diesen Merker saehe der keinen Zusatz, faende einen alten Stand und
     setzte dort fort statt beim ersten Schritt (am 2026-10-01 so geschehen). */
  const vomWillkommen = useRef(false);
  const vorherFokus = useRef<HTMLElement | null>(null);

  const schritt = SCHRITTE[index];
  const letzter = index === SCHRITTE.length - 1;

  /* Belegtabelle und Navigationsleiste zeigen waehrend der Tour ein
     gekennzeichnetes Beispiel, wenn bei ihnen noch nichts steht. Sie erfahren
     es hierueber; die Begruendung steht in ./laeuft.ts.

     Das Aufraeumen beim Verlassen ist nicht Kosmetik: ohne es bliebe der
     Schalter auf "laeuft" stehen, wenn die Tour aus dem Baum genommen wird,
     und die Beispiele stuenden dauerhaft in der Oberflaeche. */
  useEffect(() => {
    setzeRundgangLaeuft(zustand === "laeuft");
    return () => setzeRundgangLaeuft(false);
  }, [zustand]);

  /* --- Starten ----------------------------------------------------------
     `ab` ist der Schritt, an dem die Tour beginnt: der erste, oder der
     gemerkte, wenn die Hilfeseite fortsetzt oder die Seite neu geladen wurde. */
  const starten = useCallback(async (ab: number) => {
    vorherFokus.current = document.activeElement as HTMLElement | null;
    setLage(await ladeLage());
    setRichtung(1);
    setIndex(ab);
    setAuftakt(ab === 0 ? "steht" : false);
    setNachAuftakt(ab === 0);
    setZustand("laeuft");
    /* Laeuft sie, wacht `zustand` - der Merker darf ein spaeteres Fortsetzen
       ueber die Hilfeseite nicht sperren. */
    vomWillkommen.current = false;
    void speichereTourstand("laeuft", SCHRITTE[ab].schluessel);
  }, []);

  /* Gemerkt "laeuft": weitermachen, wo die Tour war. So kommt die Hilfeseite
     herein - sie merkt den Schritt und wechselt die Seite -, und so ueberlebt
     die Tour ein Neuladen. Gefragt wird bei jedem Seitenwechsel, weil die
     Hilfeseite den Stand erst unmittelbar davor schreibt. */
  useEffect(() => {
    if (zustand === "laeuft") return;
    let aktiv = true;
    if (!rundgangMoeglich()) return;
    if (WILLKOMMEN_TOUR.test(window.location.search) || vomWillkommen.current) return;
    ladeTourstand().then((stand) => {
      if (!aktiv || stand?.zustand !== "laeuft") return;
      const wo = SCHRITTE.findIndex((s) => s.schluessel === stand.schritt);
      void starten(wo >= 0 ? wo : 0);
    });
    return () => {
      aktiv = false;
    };
  }, [pfad, zustand, starten]);

  /* Start auf Zuruf des Willkommensbildschirms (app/einrichtung/angekommen):
     `/start?rundgang=start`. Gelesen aus `window.location` und nicht mit
     `useSearchParams`, das im Rahmen eine Suspense-Grenze verlangte. Der
     Zusatz wird sofort entfernt, damit ein Neuladen die Tour nicht noch
     einmal von vorn beginnt - dafuer sorgt dann der gespeicherte Stand. */
  /* Ein Layout-Effekt, damit der Vorhang vor dem ersten Bild steht: der
     Willkommensbildschirm ist ins Schwarz gegangen, und der Start darf nicht
     fuer einen Moment hell dazwischen aufblitzen. */
  useLayoutEffect(() => {
    if (!WILLKOMMEN_TOUR.test(window.location.search)) return;
    window.history.replaceState(null, "", pfad);
    if (!rundgangMoeglich()) return;
    vomWillkommen.current = true;
    /* Ausnahmsweise direkt und nicht ueber ein Versprechen wie sonst in
       dieser Datei: nur so steht der Vorhang im selben Bild wie der Start. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVorhang("zu");
    void starten(0);
  }, [pfad, starten]);

  /* Der Satz steht 8,8 s, bei reduzierter Bewegung gar nicht. */
  useEffect(() => {
    if (auftakt !== "steht") return;
    const reduziert = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const zeit = window.setTimeout(() => setAuftakt("geht"), reduziert ? 0 : 8800);
    return () => window.clearTimeout(zeit);
  }, [auftakt]);

  /* Der Vorhang hebt sich, sobald die erste Karte steht. Nicht frueher: sonst
     saehe man die Tour noch suchen. */
  useEffect(() => {
    if (vorhang !== "zu" || zustand !== "laeuft") return;
    /* Im Auftakt gibt es noch keine Karte, auf die zu warten waere. */
    if (auftakt !== "steht" && (suchend || !platz)) return;
    void Promise.resolve().then(() => setVorhang("auf"));
  }, [vorhang, zustand, suchend, platz, auftakt]);

  /* --- Beenden ----------------------------------------------------------- */
  const beenden = useCallback(
    (wie: "unterbrochen" | "fertig") => {
      void speichereTourstand(wie, SCHRITTE[index]?.schluessel ?? "");
      setZustand("aus");
      setLoch(null);
      setPlatz(null);
      vorherFokus.current?.focus();
    },
    [index],
  );

  /* --- Gehen ------------------------------------------------------------- */
  const gehe = useCallback(
    (wohin: number) => {
      if (wohin < 0) return;
      if (wohin >= SCHRITTE.length) {
        beenden("fertig");
        return;
      }
      setAuftakt(false);
      setNachAuftakt(false);
      setRichtung(wohin > index ? 1 : -1);
      setIndex(wohin);
      void speichereTourstand("laeuft", SCHRITTE[wohin].schluessel);
    },
    [index, beenden],
  );

  /* --- Ziel suchen und vermessen ----------------------------------------- */
  const vermessen = useCallback(
    (element: Element | null) => {
      if (!element) {
        setLoch(null);
        setZiel(null);
        setPlatzZiel(null);
        return;
      }
      /* Im Rahmen der ganzen Seite liegt das Ziel eng: mit der grossen Luft
         ragte sein Rahmen ueber den der Seite hinaus. */
      const z = umrahmt(element, schritt?.ganzeSeite);
      if (!schritt?.ganzeSeite) {
        setLoch(z);
        setZiel(null);
        setPlatzZiel(null);
        return;
      }
      const seite = document.querySelector(anker(ANKER.seite));
      const platz = schritt.platzAnker ? document.querySelector(anker(schritt.platzAnker)) : null;
      setLoch(seite ? umrahmt(seite) : z);
      /* Ist das Ziel die Seite selbst, gibt es keinen zweiten Rahmen. */
      setZiel(element === seite ? null : z);
      setPlatzZiel(platz ? umrahmt(platz) : z);
    },
    [schritt],
  );

  useEffect(() => {
    if (zustand !== "laeuft" || !schritt) return;
    let aktiv = true;
    /* Steht der Schritt auf einer anderen Seite, wird zuerst dorthin
       gewechselt. Der Effekt laeuft danach erneut, weil `pfad` in den
       Abhaengigkeiten steht - und findet dann sein Ziel. */
    if (schritt.seite !== pfad) {
      wechselRef.current = true;
      void Promise.resolve().then(() => {
        if (!aktiv) return;
        setSuchend(true);
        setWechsel("an");
      });
      router.push(schritt.seite);
      return () => {
        aktiv = false;
      };
    }
    const selektor = schritt.selektor ?? (schritt.anker ? anker(schritt.anker) : null);

    /* Das Loch des vorigen Schritts wird sofort geloescht, bevor das neue Ziel
       gesucht wird - sonst zeigt der Rahmen waehrend der Suche noch auf die
       alte Stelle.

       Ueber ein Versprechen und nicht im Rumpf: ein direkter setState im
       Effekt-Rumpf ist ein Lint-Fehler. Dieselbe Auskunft in upload.tsx. */
    const suche = Promise.resolve().then(() => {
      if (aktiv) {
        setLoch(null);
        setSuchend(true);
      }
      /* Immer dieselbe Frist: sie muss den Seitenwechsel ueberdauern, die
         Zielseite laedt ihre Daten erst. */
      return selektor ? warteAufZiel(selektor) : null;
    });
    suche.then(async (element) => {
      if (!aktiv) return;
      const leer = element?.hasAttribute("data-tour-leer") ?? false;
      setZielLeer(leer);
      /* Nach einem Seitenwechsel erst aufdecken, wenn die Seite steht: ihr
         Auftritt ist durch, und zwei Bilder lang hat sich nichts mehr
         verschoben. Bis dahin bleibt der Schleier. */
      if (wechselRef.current && element) {
        await ruhigeSeite();
        if (!aktiv) return;
      }
      setSuchend(false);
      if (wechselRef.current) {
        wechselRef.current = false;
        setWechsel("geht");
      }
      if (!element) {
        if (selektor && process.env.NODE_ENV !== "production") {
          console.warn(`Tour: Ziel "${selektor}" nicht gefunden, Schritt laeuft ohne.`);
        }
        setLoch(null);
        return;
      }
      /* Mittig, ausser das Ziel ist hoeher als das Fenster - die ganze Seite
         im ersten Schritt. Mittig hiesse dort: in die Mitte der Seite
         gescrollt, und ihr Anfang laege oben ausserhalb. */
      const hoch = element.getBoundingClientRect().height > window.innerHeight - LUFT_GROSS * 4;
      if (schritt.ganzeSeite) {
        /* Die ganze Seite von oben: Kopf und Ziel sollen zusammen zu sehen
           sein, und die Karte steht neben dem Kopf. */
        window.scrollTo({ top: 0, behavior: "instant" });
      } else if (hoch) {
        /* Mit Platz fuer den Rahmen darueber: `block: "start"` setzte die
           Oberkante des Ziels an den Fensterrand, und der Rahmen lag halb
           ausserhalb. */
        window.scrollBy({ top: element.getBoundingClientRect().top - LUFT_GROSS * 2, behavior: "instant" });
      } else {
        element.scrollIntoView({ block: "center", behavior: "auto" });
      }
      /* Zweimal gemessen, und das mit Absicht: sofort, damit das Loch auch
         dann steht, wenn `requestAnimationFrame` nicht feuert (verdeckter
         Reiter), danach noch einmal, weil der harte Sprung die Lage veraendert
         haben kann. */
      vermessen(element);
      requestAnimationFrame(() => {
        if (aktiv && selektor) vermessen(document.querySelector(selektor));
      });

      /* Und ein drittes Mal, wenn der Auftritt der Seite durch ist (ADR 0110):
         die Messungen oben fallen mitten in die Bewegung und messen das Ziel
         um bis zu acht Pixel zu tief. Gewartet wird auf die Animationen selbst
         und nicht auf eine Frist. */
      const auftritte = document
        .getAnimations()
        .filter((a): a is CSSAnimation => "animationName" in a && (a as CSSAnimation).animationName === "auftritt");
      if (auftritte.length > 0) {
        void Promise.allSettled(auftritte.map((a) => a.finished)).then(() => {
          if (aktiv && selektor) vermessen(document.querySelector(selektor));
        });
      }
    });
    return () => {
      aktiv = false;
    };
  }, [zustand, schritt, vermessen, pfad, router]);

  /* --- Den Punkt der Leiste vermessen -----------------------------------
     Nach dem Ziel, damit er dieselbe Lage der Seite sieht. Er entfaellt,
     wenn er ohnehin im Loch liegt - beim Schritt zur Leiste selbst; zwei
     Loecher uebereinander fuellten sich gegenseitig. */
  useEffect(() => {
    if (zustand !== "laeuft" || !schritt || suchend) return;
    let aktiv = true;
    void Promise.resolve().then(() => {
      if (!aktiv) return;
      const punkt = document.querySelector(`nav[aria-label="Hauptnavigation"] a[href="${schritt.seite}"]`);
      const r = punkt?.getBoundingClientRect();
      if (!r || r.width === 0) {
        setNavLoch(null);
        return;
      }
      const rand = 4;
      const n = { links: r.left - rand, oben: r.top - rand, breite: r.width + rand * 2, hoehe: r.height + rand * 2 };
      const drin = loch
        && n.links >= loch.links && n.oben >= loch.oben
        && n.links + n.breite <= loch.links + loch.breite
        && n.oben + n.hoehe <= loch.oben + loch.hoehe;
      setNavLoch(drin ? null : n);
    });
    return () => {
      aktiv = false;
    };
  }, [zustand, schritt, suchend, loch]);

  /* --- Karte platzieren, in zwei Durchgaengen ----------------------------
     Erst unsichtbar rendern, Hoehe lesen, dann setzen. Beides vor dem
     Zeichnen, deshalb springt nichts. */
  useLayoutEffect(() => {
    if (zustand === "aus" || suchend || !karteRef.current) return;
    const k = karteRef.current.getBoundingClientRect();
    const fenster = { breite: window.innerWidth, hoehe: window.innerHeight };
    /* Die Leiste ist verstellbar, deshalb wird ihre Breite gelesen. */
    const navBreite = geltendeLeistenbreite();
    setPlatz(
      loch
        ? platziere(platzZiel ?? loch, { breite: k.width, hoehe: k.height }, fenster, navBreite)
        : {
            links: (fenster.breite - k.width) / 2,
            oben: (fenster.hoehe - k.height) / 2,
            seite: "mittig",
          },
    );
    /* `auftakt` gehoert dazu: waehrend des Auftakts gibt es keine Karte zum
       Messen, und danach aendert sich sonst nichts, was neu messen liesse. */
  }, [zustand, loch, platzZiel, index, suchend, zielLeer, auftakt]);

  /* --- Seite sperren, Fokus fangen, Tasten ------------------------------- */
  useEffect(() => {
    if (zustand === "aus") return;
    const vorher = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = vorher;
    };
  }, [zustand]);

  /* Der Fokus wandert erst, wenn die Karte steht: ein unsichtbares Element
     nimmt keinen Fokus an. */
  useEffect(() => {
    if (zustand === "aus" || !platz || suchend || auftakt) return;
    karteRef.current?.focus();
  }, [zustand, index, platz, suchend, auftakt]);

  useEffect(() => {
    if (zustand === "aus") return;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        /* Liegt ein Fenster darueber (components/fenster.ts), gilt Escape
           ihm und nicht dem Rundgang. Seit dem 2026-10-14. */
        if (e.defaultPrevented || fensterOffen()) return;
        e.preventDefault();
        /* Escape unterbricht, es bricht nicht ab: Der Schritt bleibt gemerkt,
           die Hilfeseite bietet das Fortsetzen an. */
        beenden("unterbrochen");
        return;
      }
      /* Liegt ein Fenster darueber, gehoeren ihm alle Tasten: Pfeile bewegen
         dort den Cursor, Tab bleibt in seinem Rahmen (components/fenster.ts). */
      if (fensterOffen()) return;
      /* Mit den Pfeiltasten durch die Tour - aber nicht, solange die Suche
         laeuft: sonst ueberspringt ein festgehaltener Pfeil Seiten, die noch
         gar nicht da waren. */
      if (e.key === "ArrowRight" && !suchend) {
        e.preventDefault();
        gehe(index + 1);
        return;
      }
      if (e.key === "ArrowLeft" && !suchend) {
        e.preventDefault();
        gehe(index - 1);
        return;
      }
      if (e.key !== "Tab" || !karteRef.current) return;
      const bedienbar = karteRef.current.querySelectorAll<HTMLElement>("button, [href]");
      if (bedienbar.length === 0) return;
      const erstes = bedienbar[0];
      const letztes = bedienbar[bedienbar.length - 1];
      if (e.shiftKey && document.activeElement === erstes) {
        e.preventDefault();
        letztes.focus();
      } else if (!e.shiftKey && document.activeElement === letztes) {
        e.preventDefault();
        erstes.focus();
      }
    };
    document.addEventListener("keydown", beiTaste);
    return () => document.removeEventListener("keydown", beiTaste);
  }, [zustand, beenden, gehe, index, suchend]);

  /* --- Fenstergroesse ---------------------------------------------------- */
  useEffect(() => {
    if (zustand !== "laeuft" || !schritt) return;
    const selektor = schritt.selektor ?? (schritt.anker ? anker(schritt.anker) : null);
    let angefordert = 0;
    const neu = () => {
      cancelAnimationFrame(angefordert);
      angefordert = requestAnimationFrame(() => {
        if (!rundgangMoeglich()) {
          /* Unterbrechen und nicht abbrechen: Wer das Fenster schmaler zieht,
             hat die Tour nicht weggeklickt. */
          beenden("unterbrochen");
          return;
        }
        const ziel = selektor ? document.querySelector(selektor) : null;
        if (ziel) vermessen(ziel);
      });
    };
    window.addEventListener("resize", neu);
    /* Auch wenn die Seite selbst waechst: die Finanzen zeigen erst "werden
       geladen" und bauen dann ihre Karten auf. Das Licht um die ganze Seite
       war sonst nur so hoch wie die Ladezeile (Projektinhaber, 2026-10-01). */
    const beobachter = new ResizeObserver(neu);
    const seite = document.querySelector(anker(ANKER.seite));
    if (seite) beobachter.observe(seite);
    const ziel = selektor ? document.querySelector(selektor) : null;
    if (ziel && ziel !== seite) beobachter.observe(ziel);
    return () => {
      cancelAnimationFrame(angefordert);
      window.removeEventListener("resize", neu);
      beobachter.disconnect();
    };
  }, [zustand, schritt, vermessen, beenden, pfad, suchend]);

  if (zustand === "aus") {
    /* Die Tour laedt noch ihre Datenlage, der Vorhang steht schon. */
    return vorhang === "zu" ? (
      <div aria-hidden="true" className="fixed inset-0 bg-black" style={{ zIndex: "var(--ebene-rundgang)" }} />
    ) : null;
  }

  const text = gefuelltFuer(schritt, lage, zielLeer) ? schritt.gefuellt : schritt.leer;
  const radiusFuer = (q: Rechteck) =>
    Math.max(q.breite, q.hoehe) <= KLEINES_ZIEL ? Math.min(q.breite, q.hoehe) / 2 : behaelterRadius();
  /* Woran Rahmen und Lichtring stehen: am eigenen Ziel, sonst am Loch. */
  const zeiger = ziel ?? loch;
  const zeigerRadius = zeiger ? radiusFuer(zeiger) : 0;
  const rund = loch && Math.max(loch.breite, loch.hoehe) <= KLEINES_ZIEL;
  /* Der Radius als Zahl und nicht als `var(--radius-behaelter)`: die
     Abdunklung braucht ihn fuer ihren Pfad, und Rahmen und Loch muessen
     denselben haben. */
  const lochRadius = loch ? (rund ? Math.min(loch.breite, loch.hoehe) / 2 : behaelterRadius()) : 0;
  const loecher: { r: Rechteck; radius: number }[] = [
    ...(loch ? [{ r: loch, radius: lochRadius }] : []),
    ...(navLoch ? [{ r: navLoch, radius: navLoch.hoehe / 2 }] : []),
  ];

  return (
    <div
      style={{
        zIndex: "var(--ebene-rundgang)",
        ["--tour-verzug" as string]: nachAuftakt ? "400ms" : vorhang === "weg" ? "0ms" : "1100ms",
      }}
      className={"fixed inset-0" + (nachAuftakt ? " tour-nach-auftakt" : "")}
      data-tour-ebene
    >
      {/* Die Abdunklung mit einem Loch in der Form des Rahmens. Ohne Ziel
          eine Flaeche ueber allem. Je Schritt neu gesetzt (`key`), damit das
          Licht bei jedem Schritt aufblendet und nicht nur beim ersten. */}
      {auftakt === "steht" ? null : loecher.length > 0 ? (
        <div key={`licht-${index}`} className={"tour-licht absolute inset-0" + (nachAuftakt ? " tour-auftakt-licht" : "")}>
          <Abdunklung loecher={loecher} />
          {/* Der Punkt der Leiste: ein leiser Rahmen, ohne Lichtring - er
              zeigt, wo man ist, nicht, worum es geht. */}
          {navLoch ? (
            <div
              aria-hidden="true"
              className="tour-rahmen pointer-events-none absolute border border-beige"
              style={{ left: navLoch.links, top: navLoch.oben, width: navLoch.breite, height: navLoch.hoehe, borderRadius: navLoch.hoehe / 2 }}
            />
          ) : null}
        </div>
      ) : (
        <div className={"absolute inset-0" + (nachAuftakt ? " tour-auftakt-licht" : "")} style={{ background: "var(--color-abdunklung)" }} />
      )}
      {loch && zeiger && auftakt !== "steht" ? (
        <div key={`ziel-${index}`} className="tour-licht absolute inset-0 pointer-events-none">
          {/* Bei der ganzen Seite ein leiser Rahmen um sie, dazu unten der
              Rahmen um das eigentliche Ziel (Projektinhaber, 2026-10-01:
              "die ganze Seite umrahmen und noch einen extra Rahmen um die
              Karte"). */}
          {ziel ? (
            <div
              aria-hidden="true"
              className="tour-rahmen pointer-events-none absolute border border-beige"
              style={{ left: loch.links, top: loch.oben, width: loch.breite, height: loch.hoehe, borderRadius: lochRadius }}
            />
          ) : null}
          {/* Der Rahmen um das Ziel. Bei einem kleinen Ziel wird er zum Kreis
              (Projektinhaber, 2026-09-10: "einzelne Sachen umkreisen"). */}
          <div
            aria-hidden="true"
            className={"tour-rahmen pointer-events-none absolute " + (ziel ? "border-2 border-navy" : "border border-beige")}
            style={{ left: zeiger.links, top: zeiger.oben, width: zeiger.breite, height: zeiger.hoehe, borderRadius: zeigerRadius }}
          />
          {/* Der Lichtring: loest sich einmal vom Rahmen und vergeht. */}
          <div
            aria-hidden="true"
            className="tour-ring pointer-events-none absolute border-2 border-navy"
            style={{ left: zeiger.links, top: zeiger.oben, width: zeiger.breite, height: zeiger.hoehe, borderRadius: zeigerRadius }}
          />
        </div>
      ) : null}

      {wechsel ? (
        <div
          aria-hidden="true"
          className={"absolute inset-0 bg-black " + (wechsel === "geht" ? "tour-wechsel-geht" : "tour-wechsel-an")}
          onAnimationEnd={(e) => {
            if (e.animationName === "tour-auftakt-gehen") setWechsel(false);
          }}
        />
      ) : null}

      {suchend || auftakt === "steht" ? null : (
        <div
          key={`karte-${index}`}
          ref={karteRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rundgang-titel"
          aria-describedby="rundgang-text"
          tabIndex={-1}
          className={
            "tour-karte absolute w-[var(--breite-tourkarte)] max-w-[calc(100vw-32px)] overflow-hidden "
            + "bg-grund border border-beige-32 rounded-[var(--radius-behaelter)] "
            + "p-a4 shadow-[var(--shadow-schwebend)] focus:outline-none"
          }
          style={{
            left: platz?.links ?? 0,
            top: platz?.oben ?? 0,
            visibility: platz ? "visible" : "hidden",
            ["--tour-richtung" as string]: richtung,
          }}
        >
          {/* Der Fortschritt als Balken an der Oberkante, ohne Zahl: die
              Schrittzahl ist seit dem 2026-09-10 gestrichen ("vierzehn
              angekuendigte Schritte erdruecken"). Der Balken sagt dasselbe
              leiser - wie weit, nicht wie viele. Gestaucht, nicht verbreitert
              (Designsystem, "Bewegung"). Er waechst vom vorigen Stand aus:
              die Startbreite steht als Variable, das Ziel als Transformation. */}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-beige-16">
            <div
              className="tour-fortschritt h-full origin-left bg-navy"
              style={{
                transform: `scaleX(${(index + 1) / SCHRITTE.length})`,
                ["--tour-fortschritt-von" as string]: (index + 1 - richtung) / SCHRITTE.length,
              }}
            />
          </div>

          {/* **Der Aufbau der Karte**, Entscheidung des Projektinhabers vom
              2026-09-10 aus vier vorgelegten Entwuerfen: oben rechts das Kreuz,
              unten der Pfeil zurueck und der Weiter-Knopf auf einer Zeile.

              **Das Kreuz unterbricht, es bricht nicht ab.** Der Schritt bleibt
              gemerkt, die Hilfeseite bietet das Fortsetzen an. Auf dem letzten
              Schritt steht es nicht: dort ist "Fertig" der Ausgang. */}
          <div className="-mt-a2 -mr-a2 mb-[-4px] flex min-h-[var(--groesse-klick)] items-center justify-between gap-a3">
            {/* Wo man ist, statt wie viele noch kommen. */}
            <span className="tour-inhalt text-klein font-semibold text-text/60">{schritt.bereich}</span>
            {letzter ? null : (
              <button
                type="button"
                aria-label="Tour unterbrechen"
                onClick={() => beenden("unterbrochen")}
                className={
                  "grid place-items-center size-[var(--groesse-klick)] shrink-0 "
                  + "cursor-pointer rounded-[var(--radius-bedien)] text-text/60 "
                  + "uebergang-bedien hover:bg-beige-08 hover:text-text"
                }
              >
                <IconKreuz groesse={20} />
              </button>
            )}
          </div>
          <h2
            id="rundgang-titel"
            className="tour-inhalt mt-a1 text-h3 font-[var(--font-ueberschrift)]"
          >
            {schritt.titel}
          </h2>
          <p id="rundgang-text" className="tour-inhalt tour-inhalt-2 mt-a3 text-fliess text-text/70 lesetext">{text}</p>

          {/* Eine Zeile: zurueck links, weiter rechts. Der leere Platzhalter auf
              dem ersten Schritt haelt den Weiter-Knopf rechts. Auf dem letzten
              Schritt heisst er "Fertig" und traegt keinen Pfeil. */}
          <div className="mt-a4 -mb-a1 flex items-center justify-between gap-a3">
            {index > 0 ? (
              <button
                type="button"
                aria-label="Einen Schritt zurück"
                onClick={() => gehe(index - 1)}
                className={
                  "-ml-a2 grid place-items-center size-[var(--groesse-klick)] shrink-0 "
                  + "cursor-pointer rounded-[var(--radius-bedien)] text-text/60 "
                  + "uebergang-bedien hover:bg-beige-08 hover:text-text"
                }
              >
                <IconPfeilLinks groesse={20} />
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
            <Knopf art="primaer" onClick={() => gehe(index + 1)}>
              {letzter ? (
                "Fertig"
              ) : (
                <>
                  Weiter
                  <IconPfeilRechts groesse={20} />
                </>
              )}
            </Knopf>
          </div>
        </div>
      )}

      {auftakt ? (
        /* Der Auftakt: "Bereit fuer die Tour?" ueber der Zentrale. Die Seite
           bleibt dahinter zu sehen, unter einem Schleier in der Grundfarbe -
           hell im Hellen, dunkel im Dunkeln, damit der Satz in beiden gleich
           gut steht (Projektinhaber, 2026-10-01: "im Hintergrund schon das
           Dashboard", "in hell und dunkel gleich gut").

           Kein eigener Schein und kein Weichzeichner: eine fruehere Fassung
           mit beidem malte in Dia im Hellmodus harte Kanten und keinen Satz -
           dieselbe Lehre wie beim Tagesgruss (globals.css).

           Er steht gut acht Sekunden. Waehrend er vergeht, baut sich darunter
           der erste Schritt auf (`tour-nach-auftakt`). Bei reduzierter
           Bewegung endet er sofort. */
        <div
          role="status"
          className={"tour-auftakt absolute inset-0 flex flex-col items-center justify-center px-a4 text-center" + (auftakt === "geht" ? " tour-auftakt-geht" : "")}
          /* In der Mitte fast deckend, damit der Satz nicht auf der Schrift der
             Seite steht - mit 82 % ueberall war die Zeile darunter im Hellmodus
             schwer zu lesen (Projektinhaber, 2026-10-01). Zum Rand hin bleibt
             die Zentrale erkennbar. */
          style={{
            background:
              "radial-gradient(ellipse 55% 40% at 50% 50%, color-mix(in srgb, var(--color-grund) 97%, transparent) 0%, color-mix(in srgb, var(--color-grund) 94%, transparent) 55%, color-mix(in srgb, var(--color-grund) 84%, transparent) 100%)",
          }}
          onAnimationEnd={(e) => {
            if (e.animationName === "tour-auftakt-gehen") setAuftakt(false);
          }}
        >
          <p className="tour-auftakt-satz text-[40px] tablet:text-[56px] font-semibold leading-[1.05] tracking-[-0.02em]">
            Bereit für die Tour?
          </p>
          <p className="tour-auftakt-zeile mt-a3 max-w-[34rem] text-fliess text-text/85">
            Wir zeigen Ihnen jetzt in zwei Minuten, wie die Software funktioniert und wo Sie
            was finden.
          </p>
        </div>
      ) : null}

      {vorhang === "weg" ? null : (
        <div
          aria-hidden="true"
          className={"pointer-events-none absolute inset-0 bg-black" + (vorhang === "auf" ? " tour-vorhang" : "")}
          onAnimationEnd={() => setVorhang("weg")}
        />
      )}
    </div>
  );
}

/* Das Rechteck um ein Element, mit Luft und Mindestgroesse. Um die Mitte des
   Ziels herum, nicht von seiner linken oberen Ecke aus: bei einem schmalen
   Ziel waechst das Loch sonst nur nach rechts und unten (2026-09-10). */
function umrahmt(element: Element, eng = false): Rechteck {
  const r = element.getBoundingClientRect();
  const luft = eng || Math.max(r.width, r.height) + LUFT * 2 <= KLEINES_ZIEL ? LUFT : LUFT_GROSS;
  const breite = Math.max(r.width + luft * 2, MINDESTLOCH);
  const hoehe = Math.max(r.height + luft * 2, MINDESTLOCH);
  return { links: r.left + r.width / 2 - breite / 2, oben: r.top + r.height / 2 - hoehe / 2, breite, hoehe };
}

/* Wartet, bis die Seite nach einem Wechsel ruhig steht: ihre Auftritte sind
   durch, dann noch zwei Bilder. Hoechstens 1,5 s, damit ein haengender
   Auftritt die Tour nicht festhaelt. */
async function ruhigeSeite(): Promise<void> {
  const auftritte = document
    .getAnimations()
    .filter((a): a is CSSAnimation => "animationName" in a && (a as CSSAnimation).animationName === "auftritt");
  const frist = new Promise<void>((fertig) => window.setTimeout(fertig, 1500));
  await Promise.race([Promise.allSettled(auftritte.map((a) => a.finished)), frist]);
  await new Promise<void>((fertig) => requestAnimationFrame(() => requestAnimationFrame(() => fertig())));
}

/* Der Radius der Behaelter aus dem Designsystem, als Zahl. Faellt auf 24
   zurueck, wenn er sich nicht lesen laesst. */
function behaelterRadius(): number {
  const roh = getComputedStyle(document.documentElement).getPropertyValue("--radius-behaelter");
  const wert = parseFloat(roh);
  return Number.isFinite(wert) ? wert : 24;
}

/* Die Abdunklung: eine Flaeche ueber dem ganzen Fenster mit einem
   ausgeschnittenen, gerundeten Loch um das Ziel.

   **Bis zum 2026-10-01 waren das vier Baender**, oben, unten, links und
   rechts. Ihr Loch war eckig, der Rahmen darin rund - an den vier Ecken blieb
   zwischen Rahmen und Abdunklung ein heller Zwickel stehen (Projektinhaber:
   "schau dir die Ecken an ... mach nur den Kreis ohne Ecken"). Ein Pfad mit
   `evenodd` schneidet das Loch in genau der Form des Rahmens aus, ohne einen
   Schatten als Flaechenfueller zu missbrauchen. */
function Abdunklung({ loecher }: { loecher: { r: Rechteck; radius: number }[] }) {
  const pfade = loecher.map(({ r: { links: x, oben: y, breite: b, hoehe: h }, radius }) => {
    const r = Math.min(radius, b / 2, h / 2);
    return `M${x + r},${y} H${x + b - r} A${r},${r} 0 0 1 ${x + b},${y + r} `
      + `V${y + h - r} A${r},${r} 0 0 1 ${x + b - r},${y + h} `
      + `H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} `
      + `V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`;
  });
  return (
    <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
      <path
        fillRule="evenodd"
        d={`M-10000,-10000 H20000 V20000 H-10000 Z ${pfade.join(" ")}`}
        style={{ fill: "var(--color-abdunklung)" }}
      />
    </svg>
  );
}
