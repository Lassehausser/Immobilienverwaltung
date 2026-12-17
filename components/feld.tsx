"use client";

import { createContext, useContext, useId, useState, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IconAufwaerts, IconAuge, IconAugeZu, IconDreieck, IconHaken, IconInfo } from "./icons";
import { Pruefpille, Statusmarke, type Pillenart } from "./status";
import { imOberstenFenster } from "./fenster";

/* ===========================================================================
   Input / Select / Checkbox.

   Zustaende nach der Tabelle des Designsystems:
     Eingabefeld  Hover  Rahmen Schwarz
                  Fokus  Rahmen Navy + 3px Fokus-Ring

   Pflichtfelder tragen ein Sternchen hinter der Beschriftung und
   aria-required. Pflicht heisst: ohne dieses Feld ist Speichern oder Weiter
   gesperrt. Was erst spaeter gebraucht wird (die Abrechnung nennt es als
   Hindernis), bekommt kein Sternchen. Die Legende "* Pflichtfeld" steht
   einmal je Formular, siehe Pflichthinweis unten. Kein natives required:
   die Browser-Sprechblase gehoert nicht zum Designsystem.

   Zahlen laufen rechtsbuendig mit Tabellenziffern, die Einheit steht
   dahinter im Feld. Fehlertexte sagen, was gilt, nicht was der Nutzer
   falsch gemacht hat - und tragen immer ein Icon, weil Warnung und Fehler
   farbtonmaessig nah beieinanderliegen.
   =========================================================================== */

/* Auch fuer das Textfeld des Feedbacks (components/feedback.tsx). */
export const feldStil =
  /* Eingabefelder sind Scheiben wie alles andere. `bg-grund` -
     undurchsichtiges Weiss - machte aus jedem Feld einen Aufkleber auf der
     Karte darunter. Der Weichzeichner ist klein: ein Feld ist flach, und
     viel Weichzeichner auf wenig Tiefe zeigt nur Matsch. */
  "w-full min-h-[var(--groesse-klick)] px-a3 py-a2 bg-[var(--glas-zart)] text-text text-fliess " +
  "border border-beige rounded-[var(--radius-bedien)] " +
  "placeholder:text-text/55 " +
  "uebergang-bedien " +
  "hover:border-text " +
  "focus:border-navy focus:outline-none focus:ring-[3px] focus:ring-navy/32 " +
  "disabled:bg-beige-08 disabled:text-text/40 disabled:cursor-not-allowed " +
  "disabled:hover:border-beige " +
  /* Nur lesen: der Wert kommt von woanders (Objekt, Gesetz) und wird hier
     gezeigt, nicht geaendert. Flaeche Beige 8 %, kein Hover, aber lesbar -
     im Unterschied zu deaktiviert. */
  "read-only:bg-beige-08 read-only:hover:border-beige read-only:cursor-default";

type FeldEigenschaften = React.InputHTMLAttributes<HTMLInputElement> & {
  beschriftung: string;
  hilfe?: string;
  fehler?: string;
  einheit?: string;
  /* Die Bedingung unter dem Feld ist erfuellt: der Hilfetext wird gruen und
     bekommt einen Haken. Eine Rueckmeldung, keine Meldung - sie erscheint nur,
     wo ohnehin eine Regel als Hilfetext steht, und nie ohne `hilfe`.

     Wunsch des Projektinhabers vom 2026-09-22: "als Belohnung mit einem
     kleinen Haken, dass das Passwort jetzt richtig ist". Gruen ist im
     Designsystem die Erfolgsfarbe; der Haken steht daneben, damit die Aussage
     nicht allein an der Farbe haengt. */
  erfuellt?: boolean;
  pflicht?: boolean;
  /* Erklaerung hinter einem Info-Knopf neben der Beschriftung. Fuer Felder,
     deren Zweck sich nicht aus dem Namen ergibt. */
  info?: string;
  /* Eine Marke unter dem Feld, mit demselben Ton am Rahmen. Heute traegt sie
     die Herkunft der Angabe (ADR 0202): aus dem Vertrag gelesen, oder
     anzusehen.

     **Sie stand bis zum 2026-09-24 rechts in der Beschriftungszeile**, und das
     war falsch. Die Beschriftungen sind verschieden lang; mit einer Marke
     daneben brechen sie verschieden um, und dann sitzen zwei Felder
     nebeneinander auf verschiedenen Hoehen. In drei Spalten schob die Marke
     die Nachbarbeschriftung sogar unter sich. Rueckmeldung des Projektinhabers
     am Bildschirm: "es stehen verschiedene sachen uebereinander das darf
     wirklich NIE passieren".

     Unter dem Feld kann nichts kollidieren: die Zeile gehoert ihr allein, und
     die Beschriftungszeile ist wieder ueberall gleich hoch.

     Art und Text statt eines fertigen Knotens, damit der Rahmen denselben Ton
     bekommt - ein Feld mit einer Marke darunter und einem beigen Rahmen sieht
     aus, als gehoere die Marke zum naechsten. */
  marke?: { art: "erfolg" | "pruefen"; text: string };
  /* Der Ton am Rahmen ohne Satz darunter. Fuer Stellen, die ihre eigene Marke
     schon neben dem Feld haben - der Pruefbildschirm fuehrt dort zur Stelle auf
     dem Blatt, und eine zweite Marke darunter waere dieselbe Auskunft doppelt.
     → ADR 0208 */
  ton?: "erfolg" | "pruefen";
  /* Ob die Eingabe passt. Nur fuer Felder mit einer Formregel - E-Mail,
     Passwort, ein Betrag, der sich lesen lassen muss. Fehlt die Angabe, gilt
     "nicht leer". Ein Feld mit Formregel, das sie nicht setzt, wird gruen beim
     Tippen und rot nach "Weiter", und genau das schliesst ADR 0208 aus. */
  gueltig?: boolean;
  /* Ein Minus vorn ist erlaubt: nur fuer den Betrag einer Rechnungsposition,
     die ein Rabatt sein kann (ADR 0402, #1092). Sonst filtert `decimal` das
     Minus heraus. Die Tastatur ist dann die volle, weil die Zahlentastatur
     auf dem iPhone kein Minus hat. */
  mitVorzeichen?: boolean;
};

/**
 * Was ein Zahlenfeld von einer Eingabe stehen laesst. `numeric` nur Ziffern,
 * `decimal` dazu Komma und Punkt; mit `mitVorzeichen` bleibt ein Minus am
 * Anfang stehen, als „-“. Exportiert fuer den Test.
 */
export function zahlenfeldEingabe(wert: string, inputMode: string | undefined, mitVorzeichen = false): string {
  if (inputMode === "numeric") return wert.replace(/[^0-9]/g, "");
  if (inputMode !== "decimal") return wert;
  const minus = mitVorzeichen && /^\s*[-−–]/.test(wert);
  return (minus ? "-" : "") + wert.replace(/[^0-9.,]/g, "");
}

/* --- Die Ampel am Rahmen ------------------------------------------------------
   → ADR 0208

   In der Einrichtung und im Abrechnungslauf ist der Rahmen eines Feldes eine
   Ampel: rot passt nicht, taupe zu pruefen, gruen passt. Ausserhalb bleibt er
   rot oder neutral. Wer ihn einschaltet, sind die Rahmen der beiden Ablaeufe
   (`Seitenrahmen`, der Rahmen des Abrechnungslaufs); die Felder selbst wissen
   nicht, wo sie stehen.

   Ein Kontext und kein Modulspeicher: die Frage ist, wo im Baum ein Feld
   steht, und dafuer ist er da. */
const AmpelKontext = createContext(false);

/* „prüfen“ als Pille rechts im Feld statt als Marke darunter. Nur wo ein
   Bildschirm es einschaltet: jeder Prüfbildschirm eines gelesenen Dokuments
   (Lasse, #1198 und #1375, ADR 0409). Alle anderen Felder bleiben, wie sie
   sind. */
export const PilleImFeld = createContext(false);
/* Welche Pille: „prüfen“ oder „nicht gefunden“. Setzt der Bildschirm je
   Angabe, nach ihrem Lesezustand. */
export const PillenArt = createContext<Pillenart>("pruefen");
/* Ein schwerer Befund an der Angabe: der Rahmen rot statt gelb, die Pille
   bleibt „prüfen“, der Grund steht darunter (#1375, Wahl Nico am
   2026-10-30). Setzt der Bildschirm je Angabe. */
export const RahmenRot = createContext(false);

export function Ampel({ children }: { children: React.ReactNode }) {
  return <AmpelKontext.Provider value={true}>{children}</AmpelKontext.Provider>;
}

/* Die eine Regel fuer beide Bausteine, damit Feld und Liste nie verschieden
   entscheiden.

   Rot vor Taupe vor Gruen. **Gruen erst, wenn es stimmt:** `gueltig` sagt der
   Aufrufer, wenn das Feld eine Formregel hat; sonst gilt "nicht leer". Nur
   lesen bleibt neutral - ein gruener Rahmen hiesse dort "richtig eingetragen"
   ueber etwas, das niemand eingetragen hat.

   Ohne die Ampel bleibt Gruen fuer den Ton reserviert, den ein gelesener Wert
   mitbringt (ADR 0202): der gilt ueberall, wo er gesetzt ist. */
export function rahmenton({
  ampel, fehler, ton, gueltig, nurLesen,
}: {
  ampel: boolean;
  fehler: boolean;
  ton?: "erfolg" | "pruefen";
  gueltig: boolean;
  nurLesen: boolean;
}): "rot" | "taupe" | "gruen" | "neutral" {
  if (fehler) return "rot";
  if (ton === "pruefen") return "taupe";
  if (ton === "erfolg") return "gruen";
  if (ampel && gueltig && !nurLesen) return "gruen";
  return "neutral";
}

export const RAHMEN: Record<ReturnType<typeof rahmenton>, string> = {
  rot: "border-red hover:border-red",
  taupe: "border-taupe hover:border-taupe",
  gruen: "border-green hover:border-green",
  neutral: "",
};

/* Das Sternchen ist fuer Vorlesehilfen unsichtbar; die tragen aria-required. */
function Stern({ pflicht }: { pflicht?: boolean }) {
  return pflicht ? <span aria-hidden="true"> *</span> : null;
}

/* Die Legende zum Sternchen, einmal je Formular, oberhalb des ersten Feldes. */
export function Pflichthinweis({ className = "" }: { className?: string }) {
  return <p className={`text-klein text-text/60 ${className}`}>* Pflichtfeld</p>;
}

/* --- Info-Knopf -------------------------------------------------------------

   Erklaert ein Feld, dessen Zweck sich nicht aus der Beschriftung ergibt.
   Ein Knopf, kein blosser Hover-Tooltip: auf einem Tastfeld gibt es kein
   Hover, und mit der Tastatur waere der Text sonst nicht erreichbar.

   Seit dem 2026-09-19 oeffnet er sich ZUSAETZLICH beim Schweben der Maus
   (Wunsch des Projektinhabers) - und schliesst sich beim Weggehen wieder,
   aber nur dann, wenn das Schweben ihn geoeffnet hat. Wer klickt, heftet den
   Text an: er bleibt stehen, bis er wieder geschlossen wird, denn eine
   Erklaerung, die beim Weggehen der Maus verschwindet, kann man nicht in
   Ruhe lesen. Ein Klick auf einen durch Schweben geoeffneten Text schliesst
   ihn nicht, sondern heftet ihn an - sonst wuerde der erste Klick genau das
   Gegenteil dessen tun, was der Nutzer will.

   Eine kurze Wartezeit vor dem Oeffnen, damit eine Maus, die nur ueber den
   Knopf hinwegfaehrt, nicht bei jedem Zeilenwechsel einen Text aufreisst.

   Seit ADR 0135 rendert der Knopf den Text selbst, als schwebende Ebene
   neben sich: er verschiebt nichts mehr. Bis dahin klappte der Text unter
   dem Feld auf, und alles darunter rutschte mit - bei jedem Schweben. */
const SCHWEBE_WARTEZEIT_MS = 150;

/* Genau ein Erklaertext ist offen. Zwei schwebende laegen uebereinander;
   deshalb sagt ein Knopf, der aufgeht, es allen anderen. Ein Ereignis am
   Fenster statt eines gemeinsamen Zustands: die Knoepfe kennen sich nicht. */
const SCHLIESST_ANDERE = "hausverwaltung:infotext";

/* Escape bei offenem Erklaertext. Seit dem 2026-10-14: in einem Fenster
   (components/fenster.ts) schloss ein Escape den Text UND das Fenster, denn
   beide hoerten am document. Jetzt gilt es im Fenster nur dem Text, das
   naechste Escape dem Fenster. Dafuer hoert der Text in der Capture-Phase
   (vor dem Fenster, das spaeter, aber in der Bubble-Phase angemeldet ist) und
   meldet die Taste mit `preventDefault()` als behandelt; das Fenster laesst
   behandelte Tasten liegen. Das nur, wenn der Text im OBERSTEN Fenster
   liegt: steht er unter einem Fenster (oder in Fenster A unter Fenster B),
   schliesst dasselbe Escape wie bisher auch das Fenster darueber, statt
   unsichtbar verbraucht zu werden. Ohne Fenster bleibt die Taste
   unbehandelt, und alles andere, etwa der Rundgang, sieht sie wie bisher. */
export function escapeAmErklaertext(
  e: { key: string; preventDefault(): void },
  schliessen: () => void,
  imOberstenFenster: boolean,
): void {
  if (e.key !== "Escape") return;
  schliessen();
  if (imOberstenFenster) e.preventDefault();
}

/* Was ein Klick auf den Info-Knopf tut: offen durch Schweben heftet ihn an,
   offen durch Klick schliesst ihn, zu oeffnet ihn. Rein, fuer den Test; den
   Zeitgeber des Schwebens loescht `klick` vorher immer. */
export function klickWirkung(offen: boolean, durchSchweben: boolean): "anheften" | "schliessen" | "oeffnen" {
  if (offen) return durchSchweben ? "anheften" : "schliessen";
  return "oeffnen";
}

export function Infoknopf({
  offen,
  onUmschalten,
  ziel,
  beschriftung,
  text,
}: {
  offen: boolean;
  onUmschalten: () => void;
  /* Die Kennung des Textes, den dieser Knopf auf- und zuklappt. */
  ziel: string;
  beschriftung: string;
  /* Der Erklaertext. Der Knopf zeigt ihn selbst, schwebend (ADR 0135). */
  text: string;
}) {
  /* Ob der aktuelle Zustand "offen" vom Schweben stammt (dann schliesst
     Weggehen) oder vom Klick (dann bleibt er). Kein State: es soll nichts
     neu zeichnen, nur die naechste Entscheidung beeinflussen. */
  const durchSchweben = useRef(false);
  const zeitgeber = useRef<ReturnType<typeof setTimeout> | null>(null);
  const huelle = useRef<HTMLSpanElement>(null);
  /* Der Text selbst: er haengt seit der Nachpruefung zu #1064 nicht mehr in
     der Huelle, sondern am Rand der Seite (`Infotext`). */
  const textRef = useRef<HTMLSpanElement>(null);
  /* Der Text beginnt unter dem Knopf, links buendig - ausser der Knopf steht
     in der rechten Haelfte des Fensters, dann endet er am Knopf. Entschieden
     beim Oeffnen, nicht beim Zeichnen. */
  const [nachLinks, setNachLinks] = useState(false);

  useEffect(() => () => { if (zeitgeber.current) clearTimeout(zeitgeber.current); }, []);

  /* Solange der Text offen ist: Escape schliesst, ein Klick daneben schliesst,
     ein anderer Knopf, der aufgeht, schliesst. Nur der eine Effekt, nur
     solange er gebraucht wird. */
  useEffect(() => {
    if (!offen) return;
    const schliessen = () => { durchSchweben.current = false; onUmschalten(); };
    const taste = (e: KeyboardEvent) => escapeAmErklaertext(e, schliessen, imOberstenFenster(huelle.current));
    const daneben = (e: MouseEvent) => {
      const t = e.target as Node;
      if (huelle.current && !huelle.current.contains(t) && !textRef.current?.contains(t)) schliessen();
    };
    const anderer = (e: Event) => { if ((e as CustomEvent).detail !== ziel) schliessen(); };
    document.addEventListener("keydown", taste, true);
    document.addEventListener("mousedown", daneben);
    window.addEventListener(SCHLIESST_ANDERE, anderer);
    return () => {
      document.removeEventListener("keydown", taste, true);
      document.removeEventListener("mousedown", daneben);
      window.removeEventListener(SCHLIESST_ANDERE, anderer);
    };
  }, [offen, onUmschalten, ziel]);

  function oeffnen() {
    const r = huelle.current?.getBoundingClientRect();
    setNachLinks(!!r && r.left > window.innerWidth / 2);
    window.dispatchEvent(new CustomEvent(SCHLIESST_ANDERE, { detail: ziel }));
    onUmschalten();
  }
  function hinein() {
    if (offen) return;
    zeitgeber.current = setTimeout(() => {
      zeitgeber.current = null;
      durchSchweben.current = true;
      oeffnen();
    }, SCHWEBE_WARTEZEIT_MS);
  }
  function hinaus() {
    if (zeitgeber.current) { clearTimeout(zeitgeber.current); zeitgeber.current = null; }
    if (offen && durchSchweben.current) {
      durchSchweben.current = false;
      onUmschalten();
    }
  }
  function wegGescrollt() {
    durchSchweben.current = false;
    onUmschalten();
  }
  function klick() {
    /* Erst den Zeitgeber aus `hinein` loeschen: auf einem Tastfeld kommen
       Hineinfahren und Klick fast zugleich, der Klick oeffnete, und 150 ms
       spaeter schaltete der Zeitgeber den Text wieder zu (Nachpruefung,
       Runde 4). */
    if (zeitgeber.current) { clearTimeout(zeitgeber.current); zeitgeber.current = null; }
    const was = klickWirkung(offen, durchSchweben.current);
    durchSchweben.current = false;
    if (was === "schliessen") onUmschalten();
    else if (was === "oeffnen") oeffnen();
  }

  return (
    /* Die Huelle ist der Bezugspunkt fuer den schwebenden Text und faengt das
       Schweben ueber dem Text selbst mit: wer vom Knopf in den Text faehrt,
       um ihn zu lesen, schliesst ihn damit nicht. */
    /* Die Huelle hebt sich mit an, solange der Text offen ist: so liegt er
       auch ueber Geschwistern INNERHALB desselben Blockes - eine Zeile
       darunter, eine Karte daneben. Ueber fremde Bloecke hinweg sorgt dafuer
       der Auftritt in globals.css, der seit dem 2026-09-20 keine bleibende
       Stapelebene mehr hinterlaesst. */
    <span
      ref={huelle}
      className={"relative inline-grid" + (offen ? " z-[var(--ebene-schwebend)]" : "")}
      onMouseEnter={hinein}
      onMouseLeave={hinaus}
    >
      <button
        type="button"
        aria-expanded={offen}
        aria-controls={ziel}
        aria-label={beschriftung}
        onClick={klick}
        className={
          "inline-grid place-items-center size-[20px] shrink-0 align-middle " +
          "rounded-[var(--radius-bedien)] text-text/60 " +
          "uebergang-bedien hover:text-text hover:bg-beige-08 " +
          "focus:outline-none focus:ring-[3px] focus:ring-navy/32 cursor-pointer"
        }
      >
        <IconInfo groesse={16} />
      </button>
      {offen ? <Infotext id={ziel} text={text} nachLinks={nachLinks} anker={huelle} textRef={textRef} onWeg={wegGescrollt} /> : null}
    </span>
  );
}

/* --- Passwort zeigen --------------------------------------------------------

   Steht IM Feld, rechts, an derselben Stelle wie die Einheit bei einem
   Zahlenfeld. Beides zugleich gibt es nicht: eine Einheit macht das Feld zum
   Zahlenfeld, und ein Passwort ist keine Zahl.

   Warum ueberhaupt: Das Konto verlangt mindestens zehn Zeichen, und es gibt
   kein zweites Feld zum Wiederholen. Wer sich vertippt, merkt es erst bei der
   naechsten Anmeldung. Im Nutzertest am 2026-09-13 war das der erste Punkt auf
   der Liste.

   `aria-pressed` und nicht `aria-expanded`: Der Knopf klappt nichts auf, er
   schaltet einen Zustand um. Die Beschriftung nennt die Handlung, nicht den
   Zustand - eine Vorlesehilfe sagt "Passwort anzeigen, nicht gedrueckt". */
function Sichtknopf({
  sichtbar,
  onUmschalten,
}: {
  sichtbar: boolean;
  onUmschalten: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={sichtbar}
      aria-label="Passwort anzeigen"
      onClick={onUmschalten}
      /* Die Klickflaeche ist die volle Feldhoehe, damit sie die 44px aus
         --groesse-klick erreicht, ohne das Feld hoeher zu machen. */
      className={
        "absolute right-a2 inline-grid place-items-center " +
        "size-[var(--groesse-klick)] shrink-0 " +
        "rounded-[var(--radius-bedien)] text-text/60 " +
        "uebergang-bedien hover:text-text " +
        "focus:outline-none focus:ring-[3px] focus:ring-navy/32 cursor-pointer"
      }
    >
      {sichtbar ? <IconAugeZu groesse={20} /> : <IconAuge groesse={20} />}
    </button>
  );
}

/* Der Erklaertext: eine schwebende Ebene unter dem Knopf (ADR 0135). Er
   verschiebt nichts - bis zum 2026-09-19 stand er als getoente Flaeche unter
   dem Feld, und alles darunter rutschte beim Oeffnen mit.

   Die Form der schwebenden Ebenen aus dem Designsystem: Grund, Haarlinie,
   Behaelter-Radius, der eine erlaubte Schatten. Hoechstens 20rem breit und
   nie breiter als das Fenster abzueglich der Raender; `nachLinks` richtet
   ihn am rechten Rand des Knopfes aus, wenn links mehr Platz ist. Kein
   `lesetext`: 20rem sind schmaler als die Lesebreite, und der Text steht in
   Kleintext. Nicht anklickbar im Sinne eines Dialogs - ein Absatz, auf den
   das Feld per aria-describedby zeigt.

   Ein `span` mit `block` und kein `p`, seit dem 2026-10-06: der Knopf steht
   oft in einer Zeile, die selbst ein Absatz ist (Kostenzeile, `Lesezeile`),
   und ein `p` in einem `p` meldet React als Hydrierungsfehler (Testlauf
   2026-10-05, Befund B1 an #729). Ein `span` ist ueberall erlaubt.

   `whitespace-pre-line` seit dem 2026-10-14 (#1064): ein Zeilenumbruch im
   Text wird einer, eine Leerzeile trennt Absaetze. Ein laengerer Text wie
   die Erklaerung des Abrechnungsprinzips liest sich sonst als ein Block.
   Texte ohne Zeilenumbruch sehen aus wie vorher. */
export type Infolage = { left: number; top: number; maxHoehe: number; breite: number };
export type Rechteck = { left: number; right: number; top: number; bottom: number };

/* Wo der Text steht, in Pixeln des Fensters (Nachpruefung zu #1064). Bis
   dahin hing er absolut an der Huelle: bei 375 px ragte er links aus dem
   Bild (−24 px im Objektformular), und in der Aenderungskarte schnitt deren
   eigenes Scrollen ihn rechts und unten ab. Jetzt eingepasst in `bereich`
   (der Bildschirm; nur wo ein Dialog den Text mit einem Weichzeichner oder
   einer Verschiebung in seinen Rahmen zwingt, dessen sichtbarer Teil):
   waagrecht zwischen
   die Raender, unter den Knopf, oder darueber, wenn dort mehr Platz ist und
   unten nicht alles passt; was dann noch nicht passt, scrollt im Text
   selbst. Rein, fuer den Test. */
export function infotextLage(
  knopf: Rechteck,
  text: { breite: number; hoehe: number },
  bereich: Rechteck,
  nachLinks: boolean,
  rand: number,
  abstand: number,
): Infolage {
  const breite = infotextBreite(text.breite, bereich, rand);
  const wunsch = nachLinks ? knopf.right - breite : knopf.left;
  const left = Math.max(bereich.left + rand, Math.min(wunsch, bereich.right - rand - breite));
  const unten = bereich.bottom - rand - (knopf.bottom + abstand);
  const oben = knopf.top - abstand - rand - bereich.top;
  const nachOben = text.hoehe > unten && oben > unten;
  const maxHoehe = Math.max(0, nachOben ? oben : unten);
  const top = nachOben ? knopf.top - abstand - Math.min(text.hoehe, maxHoehe) : knopf.bottom + abstand;
  return { left, top, maxHoehe, breite };
}

/* Die Breite, die der Text bekommt: seine eigene, hoechstens der Bereich
   ohne die Raender. `Infotext` setzt sie als `maxWidth` und misst die Hoehe
   danach; bis zur Nachpruefung Runde 3 war sie nur eingeplant, und bei 375 px
   ragte der Text in einem 327 px breiten Fenster 17 px hinaus. */
export function infotextBreite(eigene: number, bereich: Rechteck, rand: number): number {
  return Math.min(eigene, Math.max(0, bereich.right - bereich.left - 2 * rand));
}

/* Ob der Knopf noch zu sehen ist: er beruehrt jeden Bereich, durch den man
   ihn sieht (das Fenster, sein naechstes scrollendes Elternelement). Ist er
   hinausgescrollt, schliesst der Text, statt frei ueber Kopfzeile oder
   Kartenkopf zu stehen (Nachpruefung, Runde 2). Rein, fuer den Test. */
export function knopfImBild(knopf: Rechteck, bereiche: readonly Rechteck[]): boolean {
  return bereiche.every((b) => knopf.bottom > b.top && knopf.top < b.bottom && knopf.right > b.left && knopf.left < b.right);
}

function schnitt(a: Rechteck, b: Rechteck): Rechteck {
  return { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) };
}

/* Das naechste Elternelement, das selbst scrollt, oder null. */
function scrollender(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p).overflowY;
    if ((s === "auto" || s === "scroll" || s === "hidden") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/* Das Element, an dem `position: fixed` sich ausrichtet, wenn nicht am
   Bildschirm: der naechste Vorfahr mit Verschiebung, Filter oder
   Weichzeichner. Er schneidet den Text auch ab. Null, wenn es keinen gibt. */
function bezugsrahmen(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
    const s = getComputedStyle(p);
    const bf = (s as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter;
    if (s.transform !== "none" || s.filter !== "none" || (s.backdropFilter && s.backdropFilter !== "none") || (bf && bf !== "none")
      || s.perspective !== "none" || /paint|layout|strict|content/.test(s.contain) || /transform|filter/.test(s.willChange)) return p;
  }
  return null;
}

/* Wohin der Text gehaengt wird: in einem offenen Fenster (components/
   fenster.ts) an das Element mit `aria-modal` selbst, damit Vorlesehilfen
   ihn sehen (sie blenden aus, was ausserhalb liegt); sonst an den <body>.
   Er steht `fixed` und darf den ganzen Bildschirm nutzen; macht ein
   Weichzeichner das Fenster zu seinem Bezugsrahmen, wird er in dessen
   sichtbaren Teil eingepasst, und `Infotext` rechnet dessen Lage heraus. */
function schwebeziel(anker: HTMLElement | null): HTMLElement {
  return anker?.closest<HTMLElement>('[aria-modal="true"]') ?? document.body;
}

function Infotext({ id, text, nachLinks, anker, textRef, onWeg }: {
  id: string;
  text: string;
  nachLinks: boolean;
  anker: React.RefObject<HTMLSpanElement | null>;
  textRef: React.RefObject<HTMLSpanElement | null>;
  /* Der Knopf ist aus dem Bild gescrollt. */
  onWeg: () => void;
}) {
  const [lage, setLage] = useState<Infolage | null>(null);
  const ziel = schwebeziel(anker.current);
  /* Als Ref: der Rueckruf ist bei jedem Zeichnen des Knopfes neu, und das
     Messen soll deshalb nicht neu anmelden. */
  const wegRef = useRef(onWeg);
  useEffect(() => { wegRef.current = onWeg; });
  /* Vor dem Zeigen gemessen und danach bei jedem Scrollen und jeder neuen
     Fenstergroesse: der Text steht fest im Bild, der Knopf wandert mit. */
  useLayoutEffect(() => {
    let weg = false;
    const messen = () => {
      const k = anker.current?.getBoundingClientRect();
      const t = textRef.current;
      if (!k || !t || weg) return;
      const fenster: Rechteck = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const scroller = scrollender(anker.current);
      if (!knopfImBild(k, scroller ? [fenster, scroller.getBoundingClientRect()] : [fenster])) {
        weg = true;
        wegRef.current();
        return;
      }
      const rahmen = bezugsrahmen(t);
      const bereich = rahmen ? schnitt(fenster, rahmen.getBoundingClientRect()) : fenster;
      const wurzel = getComputedStyle(document.documentElement);
      const rand = parseFloat(wurzel.getPropertyValue("--spacing-a4")) || 24;
      const abstand = parseFloat(wurzel.getPropertyValue("--spacing-a1")) || 4;
      /* Erst die eigene Breite (ohne die zuletzt gesetzte), dann die Breite
         setzen, dann die Hoehe bei dieser Breite messen. */
      t.style.maxWidth = "";
      const eigene = t.offsetWidth;
      t.style.maxWidth = `${infotextBreite(eigene, bereich, rand)}px`;
      const l = infotextLage(k, { breite: eigene, hoehe: t.scrollHeight }, bereich, nachLinks, rand, abstand);
      /* Wo `left: 0; top: 0` heute liegt: am Fenster, oder am Dialog, wenn
         dessen Weichzeichner ihn zum Bezugsrahmen macht. */
      const r = t.getBoundingClientRect();
      const nullX = r.left - (parseFloat(t.style.left) || 0);
      const nullY = r.top - (parseFloat(t.style.top) || 0);
      setLage({ left: l.left - nullX, top: l.top - nullY, maxHoehe: l.maxHoehe, breite: l.breite });
    };
    messen();
    window.addEventListener("scroll", messen, true);
    window.addEventListener("resize", messen);
    return () => {
      window.removeEventListener("scroll", messen, true);
      window.removeEventListener("resize", messen);
    };
  }, [anker, textRef, nachLinks, text, ziel]);
  return createPortal(
    <span
      id={id}
      ref={textRef}
      style={lage ? { left: lage.left, top: lage.top, maxHeight: lage.maxHoehe, maxWidth: lage.breite } : { left: 0, top: 0, visibility: "hidden" }}
      className={
        "block fixed overflow-y-auto z-[var(--ebene-schwebend)] " +
        "w-max max-w-[min(20rem,calc(100vw-2*var(--spacing-a4)))] " +
        /* `--glas-schwebend` und nicht `--glas-zart`: diese Ebene legt sich
           UEBER Text und muss ihn verdecken. Mit der zarten Stufe stand sie
           am 2026-09-21 zu drei Prozent gefuellt da, und der Seiteninhalt
           schien durch - lesbar war weder das eine noch das andere. */
        "px-a3 py-a2 bg-[var(--glas-schwebend)] border border-beige-32 rounded-[var(--radius-behaelter)] " +
        "shadow-[var(--shadow-schwebend)] text-klein font-normal text-text normal-case tracking-normal text-left whitespace-pre-line " +
        "einblenden"
      }
    >
      {text}
    </span>,
    ziel,
  );
}

export function Feld({
  beschriftung,
  hilfe,
  fehler,
  einheit,
  erfuellt,
  pflicht,
  info,
  marke,
  ton,
  gueltig,
  mitVorzeichen = false,
  className = "",
  ...rest
}: FeldEigenschaften) {
  const ampel = useContext(AmpelKontext);
  /* Zahlenfelder nehmen keine Buchstaben an.

     Bewusst NICHT type="number": das erwartet den Punkt als Dezimaltrennzeichen
     und wuerde "72,50" verwerfen, dazu bringt es Pfeilchen mit, die bei einer
     Wohnflaeche keinen Sinn ergeben. Stattdessen wird die Eingabe gefiltert:
     `numeric` laesst nur Ziffern durch, `decimal` zusaetzlich Komma und Punkt,
     weil deutsche Betraege beides fuehren ("1.240,00"). Wer einen Buchstaben
     tippt, sieht ihn gar nicht erst erscheinen. */
  const gefiltert = rest.inputMode === "numeric" || rest.inputMode === "decimal";

  const beiEingabe: React.ChangeEventHandler<HTMLInputElement> | undefined = gefiltert
    ? (e) => {
        const sauber = zahlenfeldEingabe(e.target.value, rest.inputMode, mitVorzeichen);
        if (sauber !== e.target.value) e.target.value = sauber;
        rest.onChange?.(e);
      }
    : rest.onChange;

  const id = useId();
  const hilfeId = `${id}-hilfe`;
  const fehlerId = `${id}-fehler`;
  const infoId = `${id}-info`;
  const [infoOffen, setInfoOffen] = useState(false);
  /* Feld mit Einheit heisst Zahlenfeld: rechtsbuendig, Tabellenziffern,
     Einheit dahinter. */
  const istZahl = Boolean(einheit);

  /* Ein Passwortfeld bekommt den Sichtknopf von selbst - beide Stellen im
     Produkt (Konto anlegen, Anmeldung) gehen durch diesen Baustein, und so
     kann keine von beiden ihn vergessen. */
  const istPasswort = rest.type === "password";
  const [sichtbar, setSichtbar] = useState(false);
  /* Der Typ liegt beim Baustein, nicht beim Aufrufer: `rest.type` bleibt
     "password", und was der Browser sieht, entscheidet diese Zeile. */
  const typ = istPasswort && sichtbar ? "text" : rest.type;

  /* Der Rahmen ist die Ampel aus ADR 0208. Der Fehler gewinnt: was zu
     berichtigen ist, geht vor dem, woher es kam. */
  const rahmenRot = useContext(RahmenRot);
  const randton = RAHMEN[rahmenton({
    ampel,
    fehler: Boolean(fehler) || (rahmenRot && (marke?.art ?? ton) === "pruefen"),
    ton: marke?.art ?? ton,
    /* `defaultValue` mit: ein Feld, das erst beim Verlassen speichert, fuehrt
       seinen Wert nicht als `value`, und ohne ihn waere es nie gruen. */
    gueltig: gueltig ?? String(rest.value ?? rest.defaultValue ?? "").trim() !== "",
    /* Nur `readOnly`, nicht `disabled`: gesperrt wird ein Feld auch fuer die
       Sekunde, in der gespeichert wird, und dann flackerte gruen weg und
       wieder her. Nur lesen ist eine Eigenschaft, gesperrt ein Augenblick. */
    nurLesen: Boolean(rest.readOnly),
  })];

  const pilleAn = useContext(PilleImFeld) && (marke?.art ?? ton) === "pruefen";
  const pillenArt = useContext(PillenArt);
  /* Neben der Einheit, vor dem Kalenderzeichen eines Datums, sonst am Rand.
     Der Wert macht ihr Platz; „nicht gefunden“ braucht 3 rem mehr. */
  const pilleRechts = einheit ? "right-[3.25rem]" : rest.type === "date" ? "right-[2.5rem]" : "right-a3";
  /* Nur in einem Feld ab 15 rem Breite (Container `feld`): in einem
     schmaleren deckte die Pille den Wert zu („1560,0“, Kaution in der halben
     Spalte, Nachpruefung 2026-10-30). Dort steht sie neben der Beschriftung. */
  const pillePlatz = pillenArt === "pruefen"
    ? (einheit ? "@min-[15rem]/feld:pr-[7.25rem]!" : rest.type === "date" ? "@min-[15rem]/feld:pr-[6.25rem]!" : "@min-[15rem]/feld:pr-[5rem]!")
    : (einheit ? "@min-[15rem]/feld:pr-[10.25rem]!" : rest.type === "date" ? "@min-[15rem]/feld:pr-[9.25rem]!" : "@min-[15rem]/feld:pr-[8rem]!");

  return (
    /* Container nur, wo eine Pille steht: `container-type` laesst ein Feld
       ohne eigene Breite in einer Flex-Zeile sonst auf null schrumpfen
       (Pruefung; etwa die Rueckfragen mit „Von“ und „Bis“). */
    <div className={`${pilleAn ? "@container/feld " : ""}${className}`}>
      {/* Die Zeile ist immer 20px hoch, ob ein Info-Knopf drinsteht oder nicht:
          sonst saessen zwei Felder nebeneinander auf verschiedenen Hoehen, weil
          der Knopf hoeher ist als die Schrift allein. */}
      <div data-feldkopf className="mb-a2 flex items-center gap-a2 min-h-[20px]">
        <label htmlFor={id} className="text-klein font-medium text-text">
          {beschriftung}
          <Stern pflicht={pflicht} />
        </label>
        {info ? (
          <Infoknopf
            offen={infoOffen}
            onUmschalten={() => setInfoOffen((o) => !o)}
            ziel={infoId}
            beschriftung={`Wozu dient ${beschriftung.replace(/\?\s*$/, "")}?`}
            text={info}
          />
        ) : null}
      </div>

      <div className="relative flex items-center">
        <input
          id={id}
          aria-required={pflicht || undefined}
          aria-invalid={fehler ? true : undefined}
          aria-describedby={
            [info && infoOffen ? infoId : null, hilfe ? hilfeId : null, fehler ? fehlerId : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={`${feldStil} ${istZahl ? "pr-a7 text-right zahlen" : ""} ${
            istPasswort ? "pr-a7" : ""
          } ${pilleAn ? pillePlatz : ""} ${randton}`}
          {...rest}
          inputMode={mitVorzeichen ? "text" : rest.inputMode}
          type={typ}
          /* Bleibt beim Umschalten auf sichtbar stehen: daran erkennt die
             Klickspur ein Passwortfeld auch als Textfeld (#1548). */
          data-passwort={istPasswort ? "ja" : undefined}
          onChange={beiEingabe}
        />
        {pilleAn ? <span className={`absolute ${pilleRechts} hidden items-center @min-[15rem]/feld:flex`}><Pruefpille art={pillenArt} /></span> : null}
        {einheit ? (
          <span className="absolute right-a3 text-klein text-text/60 pointer-events-none">
            {einheit}
          </span>
        ) : null}
        {/* Kein pointer-events-none wie bei der Einheit daneben: dieser hier
            soll angeklickt werden. */}
        {istPasswort ? (
          <Sichtknopf sichtbar={sichtbar} onUmschalten={() => setSichtbar((s) => !s)} />
        ) : null}
      </div>
      {/* Im schmalen Feld unter dem Feld, nicht neben der Beschriftung: dort
          brach die Beschriftung um, und das Feld stand tiefer als sein
          Nachbar (Testlauf 2026-11-02, Notizen 5 bis 7). In einer Huelle:
          die Pille traegt selbst `inline-flex`, und „hidden“ an ihr verloere
          je nach Reihenfolge der Regeln. */}
      {pilleAn ? <span className="mt-a2 flex @min-[15rem]/feld:hidden"><Pruefpille art={pillenArt} /></span> : null}

      {hilfe && !fehler ? (
        <p
          id={hilfeId}
          className={
            "mt-a2 flex items-start gap-a2 text-klein "
            + (erfuellt ? "text-green" : "text-text/60")
          }
        >
          {erfuellt ? <IconHaken groesse={16} className="mt-[1px] shrink-0" /> : null}
          <span>{hilfe}</span>
        </p>
      ) : null}

      {fehler ? (
        <p
          id={fehlerId}
          className="mt-a2 flex items-start gap-a2 text-klein text-red"
        >
          <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
          <span>{fehler}</span>
        </p>
      ) : null}

      {/* Unter allem, auch unter dem Fehler: der sagt, was zu tun ist, die
          Marke nur, woher der Wert kam. */}
      {/* „klar gelesen" steht nicht mehr darunter, seit dem 2026-10-01: der
          grüne Rahmen sagt es schon, und unter jedem zweiten Feld dieselbe
          grüne Marke war Rauschen (Nico). Was zu prüfen ist, behält seine
          Marke - dort ist eine Handlung gefragt. */}
      {marke && marke.art !== "erfolg" && !pilleAn ? (
        <p className="mt-a2">
          <Statusmarke art={marke.art}>{marke.text}</Statusmarke>
        </p>
      ) : null}
    </div>
  );
}

type ListeEigenschaften = React.SelectHTMLAttributes<HTMLSelectElement> & {
  beschriftung: string;
  hilfe?: string;
  /* Wie beim Feld: der Satz unter der Liste, rot, und er verdraengt `hilfe`. */
  fehler?: string;
  /* Mit `gruppe` stehen aufeinanderfolgende Eintraege derselben Gruppe unter
     einer Ueberschrift (`optgroup`), etwa "Fahrzeug" ueber Garage und
     Stellplatz. Ohne `gruppe` bleibt es eine flache Liste. */
  moeglichkeiten: { wert: string; text: string; gruppe?: string }[];
  /* In Tabellenzellen traegt der Spaltenkopf die Beschriftung; das Label
     bleibt fuer Vorlesehilfen da, aber unsichtbar. */
  beschriftungVersteckt?: boolean;
  pflicht?: boolean;
  /* Wie beim Feld: Erklaerung hinter einem Info-Knopf neben der Beschriftung. */
  info?: string;
  /* Wie beim Feld. Eine Auswahl hat keine Formregel: gewaehlt ist gueltig. */
  ton?: "erfolg" | "pruefen";
  /* Statt des Textes der Wahl ein eigener Knoten im geschlossenen Feld,
     etwa die Marke eines Verteilerschluessels (ADR 0410). Die Liste beim
     Aufklappen bleibt die des Browsers. */
  anzeige?: React.ReactNode;
};

/* Aufeinanderfolgende Eintraege derselben Gruppe zusammengefasst, in der
   Reihenfolge, in der sie kommen. Nicht sortiert: die Reihenfolge gibt der
   Aufrufer vor. */
function gruppiert<T extends { gruppe?: string }>(liste: readonly T[]): { gruppe?: string; eintraege: T[] }[] {
  const aus: { gruppe?: string; eintraege: T[] }[] = [];
  for (const m of liste) {
    const letzte = aus[aus.length - 1];
    if (letzte && letzte.gruppe === m.gruppe) letzte.eintraege.push(m);
    else aus.push({ gruppe: m.gruppe, eintraege: [m] });
  }
  return aus;
}

export function Liste({
  beschriftung,
  hilfe,
  fehler,
  moeglichkeiten,
  beschriftungVersteckt = false,
  pflicht,
  info,
  ton,
  anzeige,
  className = "",
  ...rest
}: ListeEigenschaften) {
  const ampel = useContext(AmpelKontext);
  const id = useId();
  const infoId = `${id}-info`;
  const fehlerId = `${id}-fehler`;
  const [infoOffen, setInfoOffen] = useState(false);
  const pilleAn = useContext(PilleImFeld) && ton === "pruefen";
  const pillenArt = useContext(PillenArt);
  const rahmenRot = useContext(RahmenRot) && ton === "pruefen";
  return (
    <div className={className}>
      {/* Dieselbe 20px-Zeile wie beim Feld, damit eine Liste neben einem Feld
          auf derselben Hoehe beginnt. */}
      <div data-feldkopf={beschriftungVersteckt ? undefined : ""} className={beschriftungVersteckt ? "" : "mb-a2 flex items-center gap-a2 min-h-[20px]"}>
        <label
          htmlFor={id}
          className={
            beschriftungVersteckt
              ? "sr-only"
              : "text-klein font-medium text-text"
          }
        >
          {beschriftung}
          <Stern pflicht={pflicht} />
        </label>
        {info && !beschriftungVersteckt ? (
          <Infoknopf
            offen={infoOffen}
            onUmschalten={() => setInfoOffen((o) => !o)}
            ziel={infoId}
            beschriftung={`Wozu dient ${beschriftung.replace(/\?\s*$/, "")}?`}
            text={info}
          />
        ) : null}
      </div>
      {/* Der Pfeil ist ein eigenes Zeichen statt des Pfeils des Browsers: der
          stand je nach Browser an einer anderen Stelle und klebte am Rand. */}
      <div className="relative">
      <select
        id={id}
        aria-required={pflicht || undefined}
        aria-invalid={fehler ? true : undefined}
        aria-describedby={fehler ? fehlerId : info && infoOffen ? infoId : undefined}
        className={`${feldStil} appearance-none ${pilleAn ? (pillenArt === "pruefen" ? "pr-[6.5rem]" : "pr-[9.5rem]") : "pr-[44px]"} cursor-pointer ${anzeige ? "text-transparent [&>option]:text-text [&>optgroup]:text-text " : ""}${RAHMEN[rahmenton({
          ampel,
          fehler: Boolean(fehler) || rahmenRot,
          ton,
          gueltig: String(rest.value ?? rest.defaultValue ?? "").trim() !== "",
          nurLesen: false,
        })]}`}
        {...rest}
      >
        {gruppiert(moeglichkeiten).map((g, i) =>
          g.gruppe === undefined ? (
            g.eintraege.map((m) => (
              <option key={m.wert} value={m.wert}>
                {m.text}
              </option>
            ))
          ) : (
            <optgroup key={`${g.gruppe}-${i}`} label={g.gruppe}>
              {g.eintraege.map((m) => (
                <option key={m.wert} value={m.wert}>
                  {m.text}
                </option>
              ))}
            </optgroup>
          ),
        )}
      </select>
      {pilleAn ? <Pruefpille art={pillenArt} className="absolute right-[2.75rem] top-1/2 -translate-y-1/2" /> : null}
      {anzeige ? (
        <span className={`pointer-events-none absolute inset-y-0 left-a3 ${pilleAn ? (pillenArt === "pruefen" ? "right-[6.5rem]" : "right-[9.5rem]") : "right-[44px]"} flex items-center overflow-hidden`}>{anzeige}</span>
      ) : null}
      <IconAufwaerts
        groesse={16}
        className="pointer-events-none absolute right-a3 top-1/2 -translate-y-1/2 rotate-180 text-text/60"
      />
      </div>
      {/* Der Fehler hat Vorrang vor der Hilfszeile: beide zugleich waeren
          zwei Saetze an derselben Stelle. Wie am Feld. */}
      {fehler ? (
        <p id={fehlerId} className="mt-a2 text-klein text-red">{fehler}</p>
      ) : hilfe ? (
        <p className="mt-a2 text-klein text-text/60">{hilfe}</p>
      ) : null}
    </div>
  );
}

/* --- Infozeile --------------------------------------------------------------

   Eine Kurzueberschrift innerhalb eines Formulars mit Info-Knopf daneben -
   fuer Gruppen von Feldern, die eine Erklaerung brauchen, aber keinen ganzen
   Abschnitt mit H3 bilden ("Miete laut Vertrag", "Personen"). Bis zum
   2026-09-14 stand die Erklaerung als grauer Absatz dauerhaft unter der
   Ueberschrift; seither steht sie hinter dem Knopf, wie ueberall sonst. */
export function Infozeile({
  titel,
  info,
  className = "",
}: {
  titel: string;
  info: string;
  className?: string;
}) {
  const id = useId();
  const infoId = `${id}-info`;
  const [offen, setOffen] = useState(false);
  return (
    <div className={className}>
      <div className="flex items-center gap-a2 min-h-[20px]">
        <p className="text-klein font-medium">{titel}</p>
        <Infoknopf
          offen={offen}
          onUmschalten={() => setOffen((o) => !o)}
          ziel={infoId}
          beschriftung={`Was bedeutet ${titel}?`}
          text={info}
        />
      </div>
    </div>
  );
}

/* Ein Infoknopf ohne Ueberschrift, neben einer Frage, Zeile oder Zahl.
   Im Ablauf steht Erklaertext nicht als grauer Satz darunter, sondern
   hier (ADR 0474). */
export function Info({ beschriftung, text }: { beschriftung: string; text: string }) {
  const ziel = useId();
  const [offen, setOffen] = useState(false);
  return <Infoknopf offen={offen} onUmschalten={() => setOffen((o) => !o)} ziel={ziel} beschriftung={beschriftung} text={text} />;
}

/* Kontrollkaestchen.

   Das Eingabefeld liegt IM Label, damit die ganze Zeile die Klickflaeche ist
   und die geforderten 44px auch wirklich erreicht werden - vorher war nur
   der Text selbst klickbar und die Zeile blieb darunter.

   Der Haken ist ein Icon aus dem einen Set und keine Hintergrundgrafik.
   Kleinere Icongroessen sind ausdruecklich nur innerhalb von
   Kontrollkaestchen und Tags erlaubt. */
export function Kontrollkaestchen({
  beschriftung,
  pflicht,
  className = "",
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & {
  beschriftung: React.ReactNode;
  pflicht?: boolean;
}) {
  return (
    <label
      className={
        "flex items-start gap-a2 min-h-[var(--groesse-klick)] py-a2 " +
        `cursor-pointer select-none ${className}`
      }
    >
      <span className="relative mt-[3px] inline-grid size-[18px] shrink-0 place-items-center">
        <input
          type="checkbox"
          aria-required={pflicht || undefined}
          className={
            "peer size-[18px] appearance-none bg-grund " +
            /* Kein Radius, und das ist Absicht: Das Kaestchen bleibt eckig.
               Es ist 18px gross; schon der Bedien-Radius von 8px machte
               daraus optisch einen Kreis, und ein Kaestchen, das wie ein
               Radiopunkt aussieht, nimmt dem Nutzer die Unterscheidung
               "eines davon" gegen "beliebig viele". Entscheidung des
               Projektinhabers vom 2026-09-15. → ADR 0108 */
            "border border-beige " +
            "uebergang-bedien " +
            "hover:border-text " +
            "checked:bg-navy checked:border-navy cursor-pointer " +
            "disabled:cursor-not-allowed disabled:pointer-events-none " +
            "disabled:bg-beige-08 disabled:border-beige-32"
          }
          {...rest}
        />
        <IconHaken
          groesse={14}
          className="pointer-events-none absolute text-grund opacity-0 uebergang-bedien peer-checked:opacity-100"
        />
      </span>
      <span className="text-fliess leading-[1.5]">
        {beschriftung}
        <Stern pflicht={pflicht} />
      </span>
    </label>
  );
}
