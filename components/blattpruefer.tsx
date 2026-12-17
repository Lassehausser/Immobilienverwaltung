"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Abschnitt, Hinweis } from "./schale";
import { Statusmarke, type Statusart } from "./status";
import { Iconknopf, Knopf, Textknopf } from "./knopf";
import { IconAusdehnen, IconDreieck, IconDrehen, IconEinziehen, IconHaken, IconKreuz, IconMinus, IconPfeilLinks, IconPfeilRechts, IconPlus } from "./icons";
import {
  api,
  ApiFehler,
  type Befund,
  type Blattansicht as Blattdaten,
  type Fundstelle,
  type Kastenanteil,
} from "@/app/anbindung";
import { betragEur, datum, flaeche } from "@/app/anbindung/format";
import { mitEinemStillenVersuch } from "./still-neu-versuchen";
import { DREHEN, ORIGINALGROESSE } from "@/app/texte/abgeschnitten";

/* ===========================================================================
   Der Blattpruefer: was jeder Pruefbildschirm braucht, unabhaengig davon,
   welches Dokument gelesen wurde.

   Bis zum 2026-09-15 stand alles hier in components/pruefbildschirm.tsx, dem
   Pruefbildschirm des Mietvertrags (ADR 0091, 0092, 0094). Mit der eigenen
   Betriebskostenabrechnung (ADR 0098) kam ein zweites Dokument, das dieselben
   Dinge braucht: das Blatt mit Rahmen, die Werteliste mit Lesezustand und
   Fundstelle, die Befunde, das Nachladen der signierten URLs. Das ist hier -
   was Vertrag oder Abrechnung ausmacht (welche Zeilen, was beim Uebernehmen
   entsteht), bleibt in der jeweiligen Datei. Reiner Umzug, kein neues
   Verhalten: der Vertrag sieht aus wie vorher.

   Die Werte kommen fertig vom Server: Betraege in Cent, Flaechen in
   Hundertstel, Daten als JJJJ-MM-TT. Die Rahmen kommen in Prozent der Seite
   (ADR 0092): `left: 12%` ist eine Zuweisung, keine Rechnung. Hier wird
   formatiert und eingeordnet, nie gerechnet (ADR 0045).
   =========================================================================== */

/* Gesetzt, nicht gemessen - und seit dem 2026-09-18 nicht mehr hier zuhause.

   Ab welcher Wortsicherheit ein Feld als klar gilt, lassen ADR 0037, 0042 und
   0083 ausdruecklich offen - "an Sollwerten, die es noch nicht gibt". Solange
   nur diese Ansicht die Zahl brauchte, stand sie hier. Seit die Benennung der
   Dokumente auf dem Server entscheidet, ob ein gelesenes Feld sicher genug fuer
   einen Namen ist, brauchen beide Seiten dieselbe - und dann gehoert sie in den
   Vertrag. Sie steht weiterhin genau einmal, nur woanders; hier wird sie nur
   weitergereicht, damit kein Aufruf umgeschrieben werden muss. → ADR 0113

   Wer sie misst, aendert die Zeile in lib/vertrag.ts und hakt den offenen
   Punkt in ADR 0091 ab. */
import { SCHWELLE_KLAR } from "@/lib/vertrag";
export { SCHWELLE_KLAR };

/* Vier Zustaende, nicht drei: "nicht gelesen" ist etwas anderes als "gelesen,
   aber ohne Aussage zur Sicherheit". Der Fall aus ADR 0084 - eine
   handschriftliche Kaltmiete mit 0,989 Wortsicherheit, die das Modell viermal
   nicht las - sieht in beiden Faellen gleich aus (Wert null), und genau das
   soll der Vermieter nicht als Fehler des Blatts lesen. */
export type Lesezustand = "klar" | "schwach" | "nicht_gefunden" | "ohne_aussage";

/* Der Zustand aus einer vollstaendigen Messung: Wert, eigene Sicherheit,
   Verankerung und Fundstelle.

   Das ist die Regel des Mietvertrags-Pruefbildschirms, aus ihm herausgeloest,
   damit sie an zwei Stellen gilt und nur an einer steht. Die zweite ist die
   Lesegueteprue fung am Bestand: dort kommen dieselben vier Groessen aus dem
   Feldabgleich (ADR 0173) statt aus dem Vorschlag. → ADR 0202

   Die Reihenfolge der Zeilen ist die Regel:
   - ohne Wert nichts gelesen;
   - ohne Sicherheitszahl entscheidet allein die Verankerung - wiedergefunden
     heisst `klar`, nicht wiedergefunden `ohne_aussage`. Letzteres ist die
     schwaechste Beleglage von allen, auch wenn der Name harmlos klingt;
   - ohne Verankerung `schwach`, gleich wie hoch die Zahl ist;
   - sonst das Minimum aus Feld- und Blocksicherheit gegen die Schwelle. Das
     Minimum, nie der Durchschnitt: ein sauber gelesener Betrag in einer
     verlesenen Zeile wird mitgetippt (ADR 0092). */
export function zustandAusMessung(
  wert: unknown,
  sicherheit: number | null,
  verankert: boolean,
  fundstelle: Fundstelle | null,
): Lesezustand {
  if (wert === null || wert === undefined || wert === "") return "nicht_gefunden";
  if (sicherheit === null) return verankert ? "klar" : "ohne_aussage";
  if (!verankert) return "schwach";
  const massgeblich = fundstelle?.sicherheit ?? sicherheit;
  return Math.min(sicherheit, massgeblich) >= SCHWELLE_KLAR ? "klar" : "schwach";
}

/* Der Zustand aus Wert und Fundstelle allein - fuer Dokumente, deren Felder
   keine eigene Sicherheit tragen (die Abrechnung liefert nur die des
   Blockes). Das Minimum ueber den Block, nie der Durchschnitt (ADR 0092). */
export function zustandAus(wert: unknown, fundstelle: Fundstelle | null): Lesezustand {
  if (wert === null || wert === undefined || wert === "") return "nicht_gefunden";
  if (!fundstelle) return "ohne_aussage";
  if (fundstelle.sicherheit === null) return "klar";
  return fundstelle.sicherheit >= SCHWELLE_KLAR ? "klar" : "schwach";
}

/* Die Marke je Zustand. Rot bleibt dem Fehler vorbehalten - Unsicherheit ist
   Taupe mit Dreieck, wie das Designsystem es fuer "pruefen" festlegt. Ein
   schwerer Befund am Feld macht daraus das Kreuz. */
export const MARKE: Record<Lesezustand, { art: Statusart; text: string }> = {
  klar: { art: "erfolg", text: "klar gelesen" },
  schwach: { art: "pruefen", text: "prüfen" },
  nicht_gefunden: { art: "neutral", text: "nicht gefunden" },
  /* Bis zum 2026-09-24 neutral mit „gelesen". Das war die schwaechste
     Beleglage von allen - weder Sicherheitszahl noch Fundstelle -, und der
     Rahmen des Feldes stand schon auf Taupe. Unter dem Feld stand trotzdem
     keine Aufforderung. Rueckmeldung des Projektinhabers: unter JEDEM Feld,
     das nicht sicher gelesen ist, soll „prüfen" stehen. */
  ohne_aussage: { art: "pruefen", text: "prüfen" },
};

/* Die Marke je Zustand, fuer einen Bildschirm mit Dokument daneben.

   Bis zum 2026-09-24 hiess es "nachsehen". Der Projektinhaber will ueberall
   dasselbe Wort fuer dieselbe Handlung: "prüfen", wie an der Marke der
   Erfassungsmaske (herkunftsmarke.tsx).

   Bis zum 2026-09-19 stand dort "am Blatt nachsehen". "Blatt" ist das Wort
   dieses Bildschirms fuer die eingescannte Seite - der Vermieter hat aber
   einen Mietvertrag hochgeladen und sucht die Stelle dort. Rueckmeldung des
   Projektinhabers. Der ganze Satzteil wird uebergeben und nicht nur das
   Hauptwort, weil das Geschlecht den Artikel mitbringt. */
export function marke(zustand: Lesezustand, im: string): { art: Statusart; text: string } {
  /* Nur „prüfen", ohne das Dokument beim Namen. „im Mietvertrag prüfen"
     war dem Projektinhaber zu lang (2026-09-24); welches Dokument gemeint
     ist, steht ohnehin daneben. `im` bleibt im Aufruf, damit die Stellen,
     die es uebergeben, nicht angefasst werden muessen. */
  void im;
  return zustand === "schwach" || zustand === "ohne_aussage" ? MARKE.schwach : MARKE[zustand];
}

export const RANG: Record<Lesezustand, number> = { nicht_gefunden: 0, schwach: 1, ohne_aussage: 2, klar: 3 };

export type Form = "text" | "betrag" | "flaeche" | "datum" | "zahl" | "nutzungsart" | "personen" | "janein";

const NUTZUNGSART_TEXT: Record<string, string> = { wohnen: "Wohnen", gewerbe: "Gewerbe" };

export function formatiert(form: Form, wert: string | number): string {
  switch (form) {
    case "betrag": return betragEur(typeof wert === "number" ? wert : Number(wert));
    case "flaeche": return flaeche((typeof wert === "number" ? wert : Number(wert)) / 100);
    /* Personen in Hundertsteln wie im Schema: 200 sind 2 Personen. */
    case "personen": return ((typeof wert === "number" ? wert : Number(wert)) / 100).toLocaleString("de-DE", { maximumFractionDigits: 2 });
    case "datum": return datum(String(wert));
    case "nutzungsart": return NUTZUNGSART_TEXT[String(wert)] ?? String(wert);
    /* Zentralheizung und Warmwasser (ADR 0487, #1651). */
    case "janein": return wert === "nein" ? "Nein" : wert === "ja" ? "Ja" : String(wert);
    default: return String(wert);
  }
}

/* Ein Befund: Zeichen in der Statusfarbe, Text in Textfarbe.

   Bis zum 2026-09-20 lief auch der Text in Rot. An einer Angabe mit zwei
   schweren Befunden standen damit drei rote Bloecke untereinander - die Marke
   und zwei Absaetze -, und ein Vertrag in DM erzeugt sie an jeder Zeile mit
   einem Betrag. Der Bildschirm war eine rote Flaeche, in der nichts mehr
   hervorstach. Rueckmeldung des Projektinhabers.

   Die Farbe traegt jetzt das Zeichen, und das genuegt: rot mit Kreuz ist
   schwer, taupe mit Dreieck ist leicht. Der Satz daneben ist Text und wird
   gelesen, nicht erkannt. Das Designsystem verlangt ohnehin, dass sich die
   Gewichte nicht allein ueber die Farbe unterscheiden - das leistet das
   Zeichen.

   **Zuerst nur der erste Satz.** Seit dem 2026-10-02. Ein Befund wie der zum
   Vermieter lief ueber drei Zeilen - wer den Vertrag zum ersten Mal sieht,
   steht vor einer Wand aus Text, an jeder Zeile eine. Rueckmeldung des
   Projektinhabers: "zu viel Text, das ist fuer den User overwhelming". Der
   erste Satz sagt, was auffaellt; "Mehr" zeigt, was daraus folgt. Der Text
   selbst kommt unveraendert vom Server, hier wird nur getrennt, wo ein Satz
   endet. */
export function ersterSatz(text: string): [string, string | null] {
  /* Satzende: Punkt, Frage- oder Ausrufezeichen, dann Leerraum, dann ein
     Grossbuchstabe oder ein oeffnendes Anfuehrungszeichen. Ein kurzes Stueck
     davor ("z. B.") gilt nicht als Satz. */
  const ende = /[.!?]["“”]?\s+(?=[A-ZÄÖÜ„])/g;
  for (const t of text.matchAll(ende)) {
    const bis = t.index + t[0].length;
    if (bis < 25) continue;
    const rest = text.slice(bis).trim();
    return rest ? [text.slice(0, bis).trim(), rest] : [text, null];
  }
  return [text, null];
}

export function Befundzeile({ b }: { b: Befund }) {
  const [offen, setOffen] = useState(false);
  const Icon = b.gewicht === "schwer" ? IconKreuz : IconDreieck;
  const [erster, rest] = ersterSatz(b.text);
  /* Der Satz in gedaempfter Textfarbe seit dem 2026-10-02: in voller Farbe
     stand er unter einem Feld schwerer da als das Feld selbst. Das Zeichen
     traegt Farbe und Gewicht. */
  return (
    <p className="flex items-start gap-a2 text-klein text-text/70">
      <Icon
        groesse={16}
        className={`mt-[1px] shrink-0 ${b.gewicht === "schwer" ? "text-red" : "text-taupe"}`}
      />
      <span>
        {rest && !offen ? erster : b.text}
        {rest ? (
          <>
            {" "}
            {/* Wie "Seite 1" in der Lesemarke und nicht als Textknopf: der
                traegt die Mindesthoehe einer Klickflaeche und risse die Zeile
                mitten im Satz auf. */}
            <button
              type="button"
              onClick={() => setOffen(!offen)}
              aria-expanded={offen}
              className="text-klein text-navy underline-offset-4 hover:underline cursor-pointer"
            >
              {offen ? "Weniger" : "Mehr"}
            </button>
          </>
        ) : null}
      </span>
    </p>
  );
}

/* ---------------------------------------------------------------------------
   Das Blatt mit Rahmen.

   Ein Rahmen je Zeile, die eine Fundstelle hat, auf der Seite, auf der sie
   steht. Zeile und Rahmen zeigen aufeinander: wer ueber die Zeile faehrt,
   sieht den Rahmen aufleuchten; wer den Rahmen klickt, sieht die Zeile. Was
   keinen Rahmen hat, sagt das in der Zeile ("keine Stelle zu zeigen") - nie
   den naechstbesten Kasten (ADR 0092).

   **Jede Seite ist ein Bild, und alle stehen untereinander in einem Behaelter,
   der uns gehoert.** Seit ADR 0187. Bis dahin steckte ein PDF in einem
   `iframe` mit dem eingebauten Betrachter des Browsers - und der scrollte in
   sich, waehrend die Rahmen auf dem Kasten darum liegenblieben. Nach zwanzig
   Radumdrehungen zeigte der Kasten Seite 4, die Kopfzeile sagte weiter
   "Seite 1", und die Rahmen standen quer ueber fremdem Text. Issue #214.

   Daraus folgt der ganze Aufbau hier: ein Rahmen liegt **in** seiner Seite und
   nicht auf dem Behaelter, und was sich bewegt, bewegt beide zugleich. Der
   Sprung zu einer Fundstelle scrollt den Behaelter, statt eine Seite gegen
   eine andere zu tauschen. Und es gibt keinen Sonderfall mehr fuer PDF: der
   Server liefert je Seite ein Bild, und dieser Baustein kennt nur noch Bilder.
   --------------------------------------------------------------------------- */
export type Rahmen = { schluessel: string; beschriftung: string; seite: number; kasten: Kastenanteil; zustand: Lesezustand };

/* ---------------------------------------------------------------------------
   Zoom und Fokusansicht (Issue #425).

   Am MacBook war das Blatt in seiner Spalte zu klein, um Betraege und
   Kleingedrucktes gegen die Werte daneben zu halten - und wer das Original
   nicht lesen kann, prueft nicht, sondern nickt ab.

   **Zoom** vergroessert den Inhalt des Behaelters, nicht den Behaelter: die
   Seiten werden breiter als er, und er scrollt in beide Richtungen. Die
   Rahmen liegen in Prozent ihrer Seite und wandern deshalb von selbst mit.
   Bis 250 Prozent: der Server liefert 2400 Bildpunkte an der laengeren
   Kante (`LAENGSTE_KANTE` in lib/server/anzeige.ts), auf A4 rund 200 dpi,
   und darueber wird es unscharf.

   **Fokusansicht** gibt dem Blatt die Flaeche: die Seitenleiste faehrt
   hinaus, die Begrenzung der Seitenbreite faellt, und das Blatt bekommt zwei
   Drittel statt gut der Haelfte. Ein Attribut an <html>, wie die Leiste in
   #426; die Regeln stehen in app/globals.css. Es gilt nur, solange ein Blatt
   auf der Seite steht - sonst stuende eine Seite ohne Blatt ohne Leiste da.
   --------------------------------------------------------------------------- */
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 2.5;
const ZOOM_STUFEN = [1, 1.25, 1.5, 2, 2.5];

/* Die naechste Stufe in einer Richtung. Nach einem Pinch steht der Zoom
   zwischen den Stufen; der Knopf geht dann zur naechsten, nicht um eine
   feste Spanne weiter. */
export function naechsteStufe(jetzt: number, richtung: 1 | -1): number {
  if (richtung === 1) return ZOOM_STUFEN.find((z) => z > jetzt + 0.001) ?? ZOOM_MAX;
  return [...ZOOM_STUFEN].reverse().find((z) => z < jetzt - 0.001) ?? ZOOM_MIN;
}

export function begrenzt(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

/* Wohin der Behaelter scrollt, damit der Punkt unter dem Zeiger beim Zoomen
   stehen bleibt. `zeiger` ist die Stelle im sichtbaren Ausschnitt, `scroll`
   der bisherige Versatz. Ohne das zoomt alles zur linken oberen Ecke, und
   die Stelle, auf die man gezeigt hat, rutscht aus dem Bild. */
export function versatzNachZoom(scroll: number, zeiger: number, alt: number, neu: number): number {
  return Math.max(0, (scroll + zeiger) * (neu / alt) - zeiger);
}

/* ---------------------------------------------------------------------------
   Die Lupe (ADR 0252, Issue #585).

   Faehrt man ueber eine erkannte Stelle oder klickt sie an, steht sie
   herausgeloest und vergroessert daneben. Ausgeschnitten wird aus dem
   Seitenbild, das ohnehin geladen ist: ein zweites <img> mit derselben
   Adresse, so gross gezeichnet und so verschoben, dass genau die Stelle im
   Fenster der Lupe liegt. Kein Abruf, keine Angabe vom Server.

   Alles in Prozent der Seite, wie die Rahmen selbst: die Lupe wandert mit dem
   Zoom und mit der Spaltenbreite, ohne neu gemessen zu werden. Das ist
   Anordnung, kein Rechnen mit Werten des Vermieters (ADR 0045).
   --------------------------------------------------------------------------- */

/* Luft um die Stelle, in Prozent der Seitenbreite und -hoehe: der Kasten vom
   Server liegt eng um die Zeichen, und ohne Rand klebt die Lupe an den
   Buchstaben. */
const LUPE_LUFT_X = 1.5;
const LUPE_LUFT_Y = 0.8;
/* Hoechstens vierfach: das Seitenbild hat 2400 Bildpunkte an der laengeren
   Kante (siehe Zoom oben), darueber wird es unscharf. Mindestens anderthalb,
   sonst ist es keine Lupe. */
const LUPE_FAKTOR_MAX = 4;
const LUPE_FAKTOR_MIN = 1.5;
/* Wie breit die Lupe hoechstens ist, in Prozent der Seite. */
const LUPE_BREITE_MAX = 96;
/* Wie breit sie anstrebt, wenn die Stelle klein ist. */
const LUPE_BREITE_ZIEL = 60;

export type Lupenausschnitt = {
  /* Der Ausschnitt auf der Seite, in Prozent von Breite und Hoehe. */
  x: number;
  y: number;
  w: number;
  h: number;
  /* Die Lupe selbst: Breite und linke Kante in Prozent der Seitenbreite. */
  breite: number;
  links: number;
  /* Unter der Stelle, wenn darunter Platz ist, sonst darueber. */
  unten: boolean;
  /* Das Seitenverhaeltnis des Fensters, als CSS-Wert "Breite / Hoehe". */
  verhaeltnis: string;
};

/** Wo die Lupe zu einem Kasten steht und was sie zeigt. `seitenverhaeltnis`
 *  ist Hoehe durch Breite der Seite. */
export function lupenausschnitt(kasten: Kastenanteil, seitenverhaeltnis: number): Lupenausschnitt {
  const x = Math.max(0, kasten.links - LUPE_LUFT_X);
  const y = Math.max(0, kasten.oben - LUPE_LUFT_Y);
  const w = Math.min(100 - x, kasten.breite + 2 * LUPE_LUFT_X);
  const h = Math.min(100 - y, kasten.hoehe + 2 * LUPE_LUFT_Y);
  const faktor = Math.min(LUPE_FAKTOR_MAX, Math.max(LUPE_FAKTOR_MIN, LUPE_BREITE_ZIEL / w));
  const breite = Math.min(LUPE_BREITE_MAX, w * faktor);
  const mitte = x + w / 2;
  const links = Math.min(100 - breite - 2, Math.max(2, mitte - breite / 2));
  return {
    x,
    y,
    w,
    h,
    breite,
    links: Math.max(0, links),
    unten: y + h < 65,
    verhaeltnis: `${w} / ${h * seitenverhaeltnis}`,
  };
}

/** Die Namen aller Felder, die auf genau dieser Stelle liegen, der gezeigte
 *  zuerst. Brutto, Netto und Zahlbetrag stehen oft auf derselben Zeile, und
 *  dann liegen drei Rahmen uebereinander (Issue #585). */
export function namenAnDerStelle(gezeigt: Rahmen, alle: Rahmen[]): string[] {
  const gleich = (a: Kastenanteil, b: Kastenanteil) =>
    a.links === b.links && a.oben === b.oben && a.breite === b.breite && a.hoehe === b.hoehe;
  const andere = alle.filter((r) => r.schluessel !== gezeigt.schluessel && r.seite === gezeigt.seite && gleich(r.kasten, gezeigt.kasten));
  return [gezeigt.beschriftung, ...andere.map((r) => r.beschriftung)];
}

function Lupe({ url, ausschnitt: a, namen }: { url: string; ausschnitt: Lupenausschnitt; namen: string[] }) {
  return (
    <div
      aria-hidden="true"
      className="einblenden pointer-events-none absolute z-20 overflow-hidden rounded-[var(--radius-behaelter)] border border-beige-32 bg-grund shadow-[var(--shadow-glas-hover)]"
      style={{
        left: `${a.links}%`,
        width: `${a.breite}%`,
        ...(a.unten ? { top: `${a.y + a.h + 1}%` } : { bottom: `${100 - a.y + 1}%` }),
      }}
    >
      <p className="px-a2 py-a1 text-klein text-text/60 truncate">
        {namen[0]}
        {namen.length > 1 ? <span>, auch: {namen.slice(1).join(", ")}</span> : null}
      </p>
      <div className="relative overflow-hidden border-t border-beige-32" style={{ aspectRatio: a.verhaeltnis }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- dasselbe signierte Seitenbild wie darunter, nur vergroessert */}
        <img
          src={url}
          alt=""
          draggable={false}
          className="absolute max-w-none select-none object-fill"
          style={{
            width: `${(100 / a.w) * 100}%`,
            height: `${(100 / a.h) * 100}%`,
            left: `${(-a.x / a.w) * 100}%`,
            top: `${(-a.y / a.h) * 100}%`,
          }}
        />
      </div>
    </div>
  );
}

const FOKUS_SCHLUESSEL = "hausverwaltung.fokus";
const fokusHoerer = new Set<() => void>();
/* Die eigene Wahl: an, aus, oder keine (null). Undefined: noch nicht gelesen. */
let fokusGewuenscht: boolean | null | undefined = undefined;
let blaetterDa = 0;
/* Wie viele Seiten gerade „vergroessert“ als Vorgabe wollen (`useFokusVorgabe`). */
let vorgabeDa = 0;

function fokusLesen(): boolean {
  if (fokusGewuenscht === undefined) {
    try {
      const w = window.localStorage.getItem(FOKUS_SCHLUESSEL);
      fokusGewuenscht = w === "an" ? true : w === "aus" ? false : null;
    } catch {
      fokusGewuenscht = null;
    }
  }
  /* Eine eigene Wahl gilt immer; ohne sie die Vorgabe der Seite (#920). */
  return fokusGewuenscht ?? vorgabeDa > 0;
}

function fokusAnwenden() {
  const an = fokusLesen() && blaetterDa > 0;
  if (an) document.documentElement.dataset.fokus = "an";
  else delete document.documentElement.dataset.fokus;
}

function fokusSetzen(an: boolean) {
  fokusGewuenscht = an;
  try {
    window.localStorage.setItem(FOKUS_SCHLUESSEL, an ? "an" : "aus");
  } catch {
    /* Ohne Speicher gilt es bis zum Neuladen. */
  }
  fokusAnwenden();
  fokusHoerer.forEach((h) => h());
}

/* Eine Seite, auf der das Dokument vergroessert anfaengt, solange der
   Vermieter nicht selbst gewaehlt hat (#920, Wahl Nico am 2026-10-12: die
   Pruefseiten der Einrichtung). Hat er einmal „Normale Ansicht“ gedrueckt,
   gilt das, hier wie ueberall. */
export function useFokusVorgabe(an: boolean) {
  useEffect(() => {
    if (!an) return;
    vorgabeDa += 1;
    fokusAnwenden();
    fokusHoerer.forEach((h) => h());
    return () => {
      vorgabeDa -= 1;
      fokusAnwenden();
      fokusHoerer.forEach((h) => h());
    };
  }, [an]);
}

/* Ob die Fokusansicht an ist, und der Schalter dazu. Jedes Blatt meldet sich
   an und ab; stehen mehrere auf einer Seite (die Karten der Einrichtung),
   bleibt sie an, bis das letzte geht. Der Wunsch bleibt im Browserspeicher
   und gilt beim naechsten Blatt wieder. */
export function useFokus(): [boolean, (an: boolean) => void] {
  useEffect(() => {
    blaetterDa += 1;
    fokusAnwenden();
    return () => {
      blaetterDa -= 1;
      fokusAnwenden();
    };
  }, []);
  const an = useSyncExternalStore(
    (h) => {
      fokusHoerer.add(h);
      return () => fokusHoerer.delete(h);
    },
    fokusLesen,
    () => false,
  );
  return [an, fokusSetzen];
}

export function Blattansicht({
  ansicht,
  fehler,
  rahmen,
  aktiv,
  onAktiv,
  seite,
  onSeite,
  /* Wie das Dokument im Alt-Text heisst: "des Vertrags", "der Abrechnung". */
  dokument = "des Vertrags",
  onNeuLaden,
  lupe = true,
  liest = false,
  hoehe = "max-h-[70dvh]",
  maxHoehe,
  onDrehen,
  dreht = false,
}: {
  ansicht: Blattdaten | null;
  fehler: string | null;
  rahmen: Rahmen[];
  aktiv: string | null;
  onAktiv: (schluessel: string | null) => void;
  seite: number;
  onSeite: (n: number) => void;
  dokument?: string;
  /* Holt das Blatt neu (`neuLaden` aus `useBlatt`). Ohne sie versucht
     "Erneut laden" nur dieselben Adressen noch einmal. */
  onNeuLaden?: () => void;
  /* Die Lupe auf der gezeigten Stelle (ADR 0252). Dazu gilt: ein Rahmen ist
     nur aktiv, solange der Zeiger darauf liegt, es sei denn, er wurde
     angeklickt. Ohne die Lupe bleibt der zuletzt beruehrte Rahmen stehen.

     **Seit dem 2026-10-27 an, wo nichts anderes gesagt ist** (Nico: „Ich
     will, dass das bei jedem Wert, bei jeder Abfrage, in jedem
     Prüfbildschirm in der gesamten Anwendung ist. Egal wo.“). Vorher hatten
     sie nur Rechnung und Mietvertrag; Abrechnung, Mieterhöhung,
     Anpassungen am Vertrag und der Feldabgleich zeigten nur den Rahmen. */
  lupe?: boolean;
  /* Solange der Server das Dokument liest: ein blauer Balken faehrt ueber
     jede Seite auf und ab, wie auf der Webseite (`.blatt-abtaster` in
     globals.css). Gilt ueberall, wo ein Blatt waehrend des Lesens zu sehen
     ist, in der Anwendung wie in der Einrichtung (Nico 2026-10-16): jeder
     Aufrufer, der den Stand des Dokuments kennt, setzt es aus
     `liest_gerade`. Ohne diesen Stand (Eckdaten, Feldabgleich, Anpassungen
     eines Vertrags) wird dort ohnehin erst nach dem Lesen gezeigt. */
  liest?: boolean;
  /* Die hoechste Hoehe des Blattes als Klasse. Die Pruefkarten am Handy
     nehmen weniger, damit Blatt und Frage zusammen ins Bild passen (ADR 0470). */
  hoehe?: string;
  /* Die hoechste Hoehe in Pixeln, gemessen vom Aufrufer; geht vor `hoehe`.
     Die Pruefkarten am Handy geben dem Blatt genau den Platz zwischen Kopf
     und Frage, hoechstens eine Seite (ADR 0470). */
  maxHoehe?: number;
  /* Der Knopf „Drehen“ in der Leiste (ADR 0490, Punkt 5; #1648): der
     Aufrufer dreht die gezeigte Seite am Server um 90 Grad weiter und holt
     das Blatt neu. Ohne ihn kein Knopf. `dreht`: es laeuft schon eine. */
  onDrehen?: (seite: Blattdaten["seiten"][number]) => void;
  dreht?: boolean;
}) {
  /* Der angeklickte Rahmen, wenn es einen gibt. Nur mit Lupe: dann laesst ein
     Klick die Stelle stehen, waehrend der Zeiger weiterzieht. Wird `aktiv`
     von aussen geleert (der Zeiger verlaesst ein Feld der Maske), gilt auch
     das Anheften nicht mehr. */
  const angeheftet = useRef<string | null>(null);
  useEffect(() => {
    if (aktiv === null) angeheftet.current = null;
  }, [aktiv]);
  /* Die Adressen der Bilder, die der Browser nicht zeichnen konnte.

     Seit ADR 0187 liefert der Server jede Seite als WebP, und das zeigt jeder
     Browser. Der Fall bleibt trotzdem stehen: ein Blatt, dessen Umwandlung
     scheitert, wird weiterhin im Original genannt, und dann kann es ein HEIC
     sein, das Chrome nicht anzeigt. Bis zum 2026-09-20 stand dann nur das
     kaputte Bildzeichen da und die Rahmen schwebten ueber nichts.
     Rueckmeldung des Projektinhabers. Je Adresse gemerkt, damit ein neuer
     Versuch moeglich bleibt. */
  const [nichtDarstellbar, setNichtDarstellbar] = useState<Set<string>>(new Set());
  /* Die Merkliste leert sich sonst nie: ein einmal gescheitertes Bild blieb
     bis zum naechsten Abruf der Adressen "nicht darstellbar" (Issue #472,
     Punkt 6). Der Zaehler baut die Bilder neu auf, damit der Browser es
     wirklich noch einmal versucht. */
  const [ladeversuch, setLadeversuch] = useState(0);
  function erneutLaden() {
    setNichtDarstellbar(new Set());
    setLadeversuch((v) => v + 1);
    onNeuLaden?.();
  }
  /* Ein neu geholtes Blatt bringt neue Adressen: was vorher nicht lud, gilt
     nicht mehr (Issue #472, Lauf vom 2026-10-06, Notiz 2). Bis dahin blieb
     die Merkliste stehen, und nur das Neuladen der ganzen Seite half. Beim
     Zeichnen verglichen statt in einem Effekt, damit kein Bild einmal mit
     der alten Liste erscheint. */
  const [ansichtVorher, setAnsichtVorher] = useState(ansicht);
  if (ansichtVorher !== ansicht) {
    setAnsichtVorher(ansicht);
    setNichtDarstellbar(new Set());
    setLadeversuch((v) => v + 1);
  }
  /* Je Seite einmal still nachholen, bevor "Die Seite ließ sich nicht
     laden" erscheint (Issue #472, Notiz 2): ein Bild, das einmal nicht kam,
     war im Lauf beim zweiten Versuch da. Die Seitennummer und nicht die
     Adresse, weil das Nachholen neue Adressen bringt. */
  const stillNachgeholt = useRef<Set<number>>(new Set());
  function bildFehler(nummer: number, url: string) {
    if (onNeuLaden && !stillNachgeholt.current.has(nummer)) {
      stillNachgeholt.current.add(nummer);
      onNeuLaden();
      return;
    }
    setNichtDarstellbar((alt) => new Set(alt).add(url));
  }
  const behaelter = useRef<HTMLDivElement | null>(null);
  const [fokus, setFokus] = useFokus();
  const [zoom, setZoomWert] = useState(1);
  /* Der Zoom auch als Ref: Rad und Geste lesen ihn in einem Hoerer, der
     nicht bei jedem Schritt neu angehaengt wird. */
  const zoomRef = useRef(1);
  /* Wohin nach dem naechsten Zeichnen gescrollt wird, damit der Punkt unter
     dem Zeiger stehen bleibt. Erst nach dem Zeichnen, weil der Inhalt vorher
     noch die alte Breite hat. */
  const anker = useRef<{ left: number; top: number } | null>(null);
  /* Zoomen um einen Punkt im sichtbaren Ausschnitt; ohne Punkt um die Mitte. */
  function zoome(neuRoh: number, zeiger?: { x: number; y: number }) {
    const kasten = behaelter.current;
    const alt = zoomRef.current;
    const neu = begrenzt(neuRoh);
    if (!kasten || Math.abs(neu - alt) < 0.001) return;
    const k = kasten.getBoundingClientRect();
    const x = zeiger ? zeiger.x - k.left : k.width / 2;
    const y = zeiger ? zeiger.y - k.top : k.height / 2;
    anker.current = {
      left: versatzNachZoom(kasten.scrollLeft, x, alt, neu),
      top: versatzNachZoom(kasten.scrollTop, y, alt, neu),
    };
    zoomRef.current = neu;
    setZoomWert(neu);
  }
  useLayoutEffect(() => {
    const kasten = behaelter.current;
    if (!kasten || !anker.current) return;
    kasten.scrollLeft = anker.current.left;
    kasten.scrollTop = anker.current.top;
    anker.current = null;
  }, [zoom]);

  /* Pinch auf dem Trackpad. Chrome und Firefox melden ihn als Rad mit
     gedrueckter Strg-Taste, Safari als eigene Geste. Beides wird hier
     abgefangen, sonst vergroessert der Browser die ganze Seite statt des
     Blattes. Nicht passiv, weil `preventDefault` sonst nichts tut. */
  useEffect(() => {
    const kasten = behaelter.current;
    if (!kasten) return;
    const rad = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoome(zoomRef.current * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY });
    };
    let gestenStart = 1;
    type Geste = Event & { scale: number; clientX: number; clientY: number };
    const gesteBeginnt = (e: Event) => {
      e.preventDefault();
      gestenStart = zoomRef.current;
    };
    const gesteLaeuft = (e: Event) => {
      e.preventDefault();
      const g = e as Geste;
      zoome(gestenStart * g.scale, { x: g.clientX, y: g.clientY });
    };
    kasten.addEventListener("wheel", rad, { passive: false });
    kasten.addEventListener("gesturestart", gesteBeginnt);
    kasten.addEventListener("gesturechange", gesteLaeuft);
    return () => {
      kasten.removeEventListener("wheel", rad);
      kasten.removeEventListener("gesturestart", gesteBeginnt);
      kasten.removeEventListener("gesturechange", gesteLaeuft);
    };
    // Neu angehaengt wird, wenn der Behaelter neu ist; `zoome` liest Refs.
  }, [ansicht]);

  /* Den Ausschnitt mit der Maus verschieben, wenn hineingezoomt ist. Auf
     einem Rahmen nicht: der ist ein Knopf und will geklickt werden. */
  const ziehen = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  function ziehenBeginnt(e: React.PointerEvent<HTMLDivElement>) {
    if (zoomRef.current <= 1 || e.button !== 0 || e.pointerType !== "mouse") return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    const kasten = e.currentTarget;
    ziehen.current = { x: e.clientX, y: e.clientY, left: kasten.scrollLeft, top: kasten.scrollTop };
    kasten.setPointerCapture(e.pointerId);
  }
  function ziehenLaeuft(e: React.PointerEvent<HTMLDivElement>) {
    const z = ziehen.current;
    if (!z) return;
    e.currentTarget.scrollLeft = z.left - (e.clientX - z.x);
    e.currentTarget.scrollTop = z.top - (e.clientY - z.y);
  }
  function ziehenEndet(e: React.PointerEvent<HTMLDivElement>) {
    if (!ziehen.current) return;
    ziehen.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  }
  /* Wie hoch der Behaelter sein darf, in Bildpunkten. Gemessen und nicht
     gerechnet - siehe den Kommentar am Behaelter. Null heisst: noch nicht
     gemessen, dann gilt der Rueckfall aus der Klasse. */
  const [hoechstens, setHoechstens] = useState<number | null>(null);
  const seitenfelder = useRef(new Map<number, HTMLDivElement>());
  /* Zu welcher Seite der Effekt unten zuletzt gefahren ist. Gefahren wird
     nur, wenn sich `seite` seitdem geaendert hat - also durch Blaettern -, nie
     nur deshalb, weil kein Rahmen mehr aktiv ist. Bis zum 2026-10-06 stand
     hier `gemeldet`, das seit dem Ausbau des Beobachters (c9f2246c) niemand
     mehr setzte: jedes Verlassen eines Rahmens fuhr dann zum Anfang von
     Seite 1, mitten im Abgleich der Betraege auf Seite 2 (Issue #792). */
  const zuletztAngefahren = useRef<number | null>(null);
  /* Die aktuelle Seite auch als Ref. Der Beobachter unten wird absichtlich
     nicht bei jedem Seitenwechsel neu aufgebaut - er laese sonst `seite` aus
     dem Aufbau, bei dem er entstanden ist, und vergliche gegen einen Wert von
     vor dem letzten Scrollen. */
  const jetzigeSeite = useRef(seite);
  useEffect(() => { jetzigeSeite.current = seite; }, [seite]);
  /* Der Rahmen, zu dem zuletzt gefahren wurde. Ohne das zieht die Ansicht den
     Vermieter zurueck: er klickt eine Fundstelle an, scrollt von dort aus
     weiter, der Beobachter meldet die neue Seite - und weil der Effekt auch
     darauf laeuft, faende er den alten Rahmen ausserhalb des Bildes und fuehre
     dorthin zurueck. Am 2026-09-23 so gemessen. */
  const zuletztGezeigt = useRef<string | null>(null);
  /* Ob die aktive Stelle vom Blatt selbst kam (Maus ueber oder auf einem
     Rahmen). Dann faehrt der Ausschnitt nicht: vergroessert lag sonst nach
     jeder Fahrt ein anderer Rahmen unter dem Zeiger, und das Blatt fuhr
     davon (#1324, Notiz 18). Gefahren wird nur, wenn eine Zeile neben dem
     Blatt die Stelle waehlt. Gesetzt nur, wenn sich die Stelle wirklich
     aendert; sonst liefe der Effekt nicht und die Marke bliebe stehen
     (Pruefung zu #1324, Befund 2). */
  const vomBlatt = useRef(false);

  /* Wie hoch der Behaelter sein darf.

     **Gemessen, nicht gerechnet** - und zwar an der Stelle, an der er *im
     geklebten Zustand* sitzt, nicht an der, an der er gerade steht.

     Bis zum 2026-09-23 stand hier erst `70vh` und dann eine Rechnung aus der
     Sichthoehe. Beide waren Schaetzungen darueber, was oberhalb des Blattes
     steht, und die Komponente weiss das nicht: sie haengt in vier
     Bildschirmen, jeder mit eigener Kopfzeile. Rueckmeldung des
     Projektinhabers, zweimal - erst zu kurz, dann immer noch zu kurz.

     Die naheliegende Messung ist falsch. Beim ersten Aufbau ist die Seite
     ungescrollt, der Kasten steht tief unten, und der Behaelter bekaeme fast
     nichts. Gemessen wurde so ein Fall mit 320 statt 688 Bildpunkten.

     Also fragt der Behaelter den Kasten, an dem er haengt: findet er ueber
     sich einen mit `position: sticky`, rechnet er mit dessen `top` - das ist
     die Stelle, an der beide landen, sobald der Vermieter scrollt. Bis dahin
     ragt er unten hinaus, und die Seite scrollt; danach passt es genau.
     Findet er keinen - auf dem Handy klebt nichts -, bleibt es beim Rueckfall
     aus der Klasse.

     Die Untergrenze ist kein Geschmack: darunter passt keine halbe Seite mehr
     ins Bild, und dann ist ein scrollender Kasten schlechter als keiner. */
  useEffect(() => {
    const kasten = behaelter.current;
    if (!kasten) return;
    const LUFT_UNTEN = 24;
    const MINDESTENS = 320;
    let letzte = 0;

    const kleber = (): HTMLElement | null => {
      let el = kasten.parentElement;
      while (el) {
        if (getComputedStyle(el).position === "sticky") return el;
        el = el.parentElement;
      }
      return null;
    };

    const messen = () => {
      const klebt = kleber();
      if (klebt === null) return;
      /* Der Abstand zwischen dem Kopf des klebenden Kastens und dem Behaelter
         darin - die Kopfzeile ueber dem Blatt. Der bleibt gleich, egal wo
         beide stehen. */
      const eigenerVersatz = kasten.getBoundingClientRect().top - klebt.getBoundingClientRect().top;
      const obenGeklebt = (parseFloat(getComputedStyle(klebt).top) || 0) + eigenerVersatz;
      const platz = Math.max(MINDESTENS, Math.round(window.innerHeight - obenGeklebt - LUFT_UNTEN));
      /* Nur bei einem spuerbaren Unterschied neu setzen, sonst zappelt die
         Hoehe um einzelne Bildpunkte. */
      if (Math.abs(platz - letzte) < 8) return;
      letzte = platz;
      setHoechstens(platz);
    };

    messen();
    window.addEventListener("resize", messen);
    return () => window.removeEventListener("resize", messen);
  }, [ansicht]);

  /* Wohin der Behaelter faehrt, wenn von aussen auf etwas gezeigt wird.

     **Ein Effekt fuer beide Ziele, und nicht zwei.** Getrennt geschrieben
     kaempfen sie: ein Klick in der Werteliste setzt Seite und Rahmen zugleich,
     beide Effekte laufen, und der zweite scrollt in die Bewegung des ersten
     hinein. Am 2026-09-23 so gemessen - die Seite stand danach 189 Bildpunkte
     unter dem Rand, ohne dass irgendetwas daran falsch aussah.

     Der aktive Rahmen hat Vorrang, weil er das genauere Ziel ist: wer auf
     "Seite 2" klickt, will nicht den Anfang von Seite 2, sondern die Stelle.
     Ist kein Rahmen aktiv, faehrt der Behaelter an den Anfang der Seite.

     Sanft, weil der Sprung sonst wie ein Bildwechsel wirkt und der Vermieter
     nicht sieht, wohin er gekommen ist. */
  useEffect(() => {
    const kasten = behaelter.current;
    if (!kasten) return;
    const k = kasten.getBoundingClientRect();
    /* Gemessen und nicht ueber `offsetTop` gerechnet: `offsetTop` zaehlt ab dem
       naechsten positionierten Vorfahren, und das ist hier nicht der Behaelter,
       sondern der klebende Kasten darum. Der Sprung landete damit je nach
       Seitenlage um ein paar hundert Bildpunkte zu kurz. */
    const fahre = (nach: number, links = kasten.scrollLeft) => kasten.scrollTo({ top: nach, left: links, behavior: "smooth" });

    /* Nur ein **frisch** gewaehlter Rahmen fuehrt. Ist es derselbe wie beim
       letzten Lauf, kommt der Effekt von einem Seitenwechsel, und dann bleibt
       die Bewegung dem Vermieter ueberlassen. */
    const rahmenIstNeu = aktiv !== zuletztGezeigt.current;
    zuletztGezeigt.current = aktiv;
    const ausDemBlatt = vomBlatt.current;
    vomBlatt.current = false;

    if (aktiv !== null && rahmenIstNeu && !ausDemBlatt) {
      const rahmenfeld = kasten.querySelector<HTMLElement>(`[data-rahmen="${CSS.escape(aktiv)}"]`);
      if (rahmenfeld) {
        const r = rahmenfeld.getBoundingClientRect();
        /* Liegt er schon im Bild, bleibt alles stehen: wer mit der Maus ueber
           die Zeilen faehrt, soll nicht bei jeder Zeile eine Bewegung
           ausloesen. */
        if (r.top >= k.top && r.bottom <= k.bottom && r.left >= k.left && r.right <= k.right) return;
        /* Mittig, und selbst gerechnet statt ueber `scrollIntoView`: das
           scrollt auch die Seite darum, und dann springt der ganze Bildschirm.
           Nicht ueber den Anfang hinaus und nicht ueber das Ende. */
        const mitte = kasten.scrollTop + (r.top - k.top) - (k.height - r.height) / 2;
        /* Seit dem Zoom (Issue #425) auch waagerecht: ein Rahmen am rechten
           Rand einer vergroesserten Seite liegt sonst ausserhalb des Bildes. */
        const mitteX = kasten.scrollLeft + (r.left - k.left) - (k.width - r.width) / 2;
        fahre(
          Math.max(0, Math.min(mitte, kasten.scrollHeight - k.height)),
          Math.max(0, Math.min(mitteX, kasten.scrollWidth - k.width)),
        );
        return;
      }
    }

    if (zuletztAngefahren.current === seite) return;
    const seitenfeld = seitenfelder.current.get(seite);
    if (!seitenfeld) return;
    zuletztAngefahren.current = seite;
    fahre(kasten.scrollTop + (seitenfeld.getBoundingClientRect().top - k.top));
  }, [seite, aktiv]);

  if (fehler) {
    return (
      /* Mit Knopf seit Issue #944: der Abruf hat es schon einmal still
         wiederholt (useBlatt), und erst wenn auch das scheitert, steht der
         Kasten da. Bis dahin blieb nur, die ganze Seite neu zu laden. */
      <Hinweis
        art="fehler"
        titel="Die Seite ist nicht zu holen"
        aktion={
          onNeuLaden ? (
            <Knopf groesse="klein" onClick={erneutLaden}>
              Erneut laden
            </Knopf>
          ) : undefined
        }
      >
        {fehler}
      </Hinweis>
    );
  }
  if (!ansicht) {
    return <p className="text-klein text-text/60">Die Seite wird geladen …</p>;
  }
  const seiten = ansicht.seiten;
  if (seiten.length === 0) {
    return (
      <Hinweis art="neutral" titel="Keine Seite">
        Zu diesem Dokument liegt keine Datei vor.
      </Hinweis>
    );
  }
  const aktuelle = seiten.find((s) => s.nummer === seite) ?? seiten[0];
  const stelle = seiten.findIndex((s) => s.nummer === aktuelle.nummer);
  /* Die Stelle in der Lupe: die aktive, gleich ob ueber den Rahmen oder ueber
     ein Feld der Maske gewaehlt. */
  const gezeigt = lupe ? (rahmen.find((r) => r.schluessel === aktiv) ?? null) : null;

  /* Eine Leiste ueber dem Blatt: links die Groesse, in der Mitte die
     Fokusansicht, rechts das Blaettern. Seit dem 2026-10-02. Vorher standen
     hier zwei Zeilen, die obere mit "Seite 1 von 8, 9 Stellen" - eine
     Auskunft, die beim Pruefen niemand braucht, denn die Seite steht an jeder
     Angabe ("Seite 1") und das Blatt zeigt sie. Die zwei Zeilen standen
     ausserdem schief neben dem Kasten in der Spalte rechts. Rueckmeldung des
     Projektinhabers.

     Ein Raster mit zwei gleich breiten Aussenspalten und der Mitte dazwischen,
     kein `justify-between`: so steht die Fokusansicht in der Mitte des
     Blattes, auch wenn links "Originalgröße" dazukommt.

     Seit dem 2026-10-28 bleibt alles in der Karte (Testlauf Abrechnung,
     Notiz 7: „Dokument vergrößern“ stand auf zwei Zeilen, der rechte Pfeil
     ragte ueber den Rand). Die Leiste misst ihre eigene Breite
     (`@container`), nicht die des Fensters: das Blatt teilt sich die Breite
     mit den Angaben. Ist sie schmal, steht der Knopf in der Mitte nur als
     Zeichen, mit seinem Satz als Name; einzeilig ist er immer. Die
     Aussenspalten duerfen schrumpfen (`minmax(0,1fr)`), und reicht auch das
     nicht, bricht die Leiste um statt hinauszuragen. Unter 20 rem steht die
     Groesse in Prozent nur noch fuer das Vorlesegeraet da. */
  return (
    <div>
      <div className="@container">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-a2">
        <span className="flex flex-wrap items-center gap-a1 justify-self-start">
          <Iconknopf beschriftung="Verkleinern" disabled={zoom <= ZOOM_MIN + 0.001} onClick={() => zoome(naechsteStufe(zoom, -1))}>
            <IconMinus groesse={20} />
          </Iconknopf>
          {/* Unter 20 rem Leistenbreite nur noch vorgelesen: sonst braeche die
              Gruppe auf zwei Zeilen (gemessen bei 1024 px Fensterbreite,
              Leiste 254 px). */}
          <span className="min-w-[3.5rem] text-center text-klein text-text/60 zahlen @max-[20rem]:sr-only" aria-live="polite">
            {Math.round(zoom * 100)} %
          </span>
          <Iconknopf beschriftung="Vergrößern" disabled={zoom >= ZOOM_MAX - 0.001} onClick={() => zoome(naechsteStufe(zoom, 1))}>
            <IconPlus groesse={20} />
          </Iconknopf>
          {zoom > ZOOM_MIN + 0.001 ? (
            <Textknopf onClick={() => zoome(ZOOM_MIN)} className="ml-a2 text-klein whitespace-nowrap">{ORIGINALGROESSE}</Textknopf>
          ) : null}
        </span>
        {/* Nur ab Desktop-Breite: darunter stehen Blatt und Werte ohnehin
            untereinander, und das Blatt hat schon die ganze Breite. Die
            Spalte bleibt dann leer.

            Seit ADR 0252 ein Knopf mit dem Satz, den der Vermieter selbst
            sagen wuerde. Bis zum 2026-10-02 stand hier der Textknopf
            "Fokusansicht", und niemand erkannte ihn als Hilfe gegen ein zu
            kleines Dokument (Issue #585, Notiz 4). Die Huelle traegt das
            Ausblenden, weil der Knopf selbst `inline-flex` setzt. Unter
            34 rem Leistenbreite nur das Zeichen; der Satz bleibt sein Name
            (`aria-label`) und erscheint beim Drueberfahren (`title`). */}
        <span className="hidden desktop:inline-flex justify-self-center">
          <Knopf
            art="sekundaer"
            groesse="klein"
            onClick={() => setFokus(!fokus)}
            aria-pressed={fokus}
            aria-label={fokus ? "Normale Ansicht" : "Dokument vergrößern"}
            title={fokus ? "Normale Ansicht" : "Dokument vergrößern"}
            className="whitespace-nowrap @max-[34rem]:px-a2"
          >
            {fokus ? <IconEinziehen groesse={16} /> : <IconAusdehnen groesse={16} />}
            <span aria-hidden="true" className="@max-[34rem]:sr-only">{fokus ? "Normale Ansicht" : "Dokument vergrößern"}</span>
          </Knopf>
        </span>
        <span className="col-start-3 flex shrink-0 items-center gap-a1 justify-self-end">
          {/* Wie „Rechts drehen“ bei Apple (Nico, 2026-11-12). */}
          {onDrehen ? (
            <Iconknopf beschriftung={DREHEN} disabled={dreht} onClick={() => onDrehen(aktuelle)}>
              <IconDrehen groesse={20} />
            </Iconknopf>
          ) : null}
          {seiten.length > 1 ? (
            <>
              <Iconknopf beschriftung="Vorige Seite" disabled={stelle <= 0} onClick={() => onSeite(seiten[stelle - 1].nummer)}>
                <IconPfeilLinks groesse={20} />
              </Iconknopf>
              <Iconknopf beschriftung="Nächste Seite" disabled={stelle >= seiten.length - 1} onClick={() => onSeite(seiten[stelle + 1].nummer)}>
                <IconPfeilRechts groesse={20} />
              </Iconknopf>
            </>
          ) : null}
        </span>
      </div>
      </div>

      {/* Der Behaelter scrollt, die Seiten stehen darin untereinander.

          **Seine Hoehe ist der Bildschirm, nicht eine geratene Zahl.** Bis zum
          2026-09-23 stand hier `70vh`, und das liess unten Platz liegen, den
          das Layout hergab - Rueckmeldung des Projektinhabers. Gerechnet wird
          jetzt aus dem, was der klebende Kasten vorgibt: die Sichthoehe minus
          seinem Abstand oben und unten (je `a4`) und minus der Kopfzeile
          darueber samt ihrem Abstand. `dvh` und nicht `vh`, weil auf dem Handy
          die Leisten des Browsers ein- und ausfahren und `vh` die Hoehe dann
          zu gross annimmt.

          Der Rahmen um das Blatt traegt den Radius des Behaelters. Die
          Fundstellen-Rahmen darin bleiben bei 2px: sie umreissen eine Stelle
          auf einem Dokument und sind kein Bedienelement. → ADR 0108 */}
      <div
        ref={behaelter}
        className={
          `mt-a2 ${hoehe} w-full overflow-auto overscroll-contain rounded-[var(--radius-behaelter)] border border-beige-32 bg-beige-08 ` +
          (zoom > ZOOM_MIN + 0.001 ? "cursor-grab active:cursor-grabbing" : "")
        }
        onPointerDown={ziehenBeginnt}
        onPointerMove={ziehenLaeuft}
        onPointerUp={ziehenEndet}
        onPointerCancel={ziehenEndet}
        /* Die Klasse traegt den Rueckfall fuer den ersten Aufbau und fuer den
           Fall, dass kein JavaScript laeuft. Sobald gemessen ist, gilt die
           Messung. */
        style={maxHoehe ? { maxHeight: `${maxHoehe}px` } : hoechstens === null ? undefined : { maxHeight: `${hoechstens}px` }}
      >
        {/* Die Seiten stehen in einem Kasten, der mit dem Zoom breiter wird
            als der Behaelter. Ihre Hoehe folgt aus dem Seitenverhaeltnis. */}
        <div style={{ width: `${zoom * 100}%` }}>
        {seiten.map((s) => {
          const bildFehlt = s.url !== null && nichtDarstellbar.has(s.url);
          const istHeic = /hei[cf]/i.test(s.medientyp ?? "");
          const hier = rahmen.filter((r) => r.seite === s.nummer);
          /* Das Seitenverhaeltnis kommt vom Server (angezeigte Masse nach dem
             Aufrichten). Fehlt es, A4 - die Rahmen liegen dann nur ungefaehr. */
          const verhaeltnis = s.breite && s.hoehe ? `${s.breite} / ${s.hoehe}` : "595 / 842";
          return (
            <div
              key={s.nummer}
              data-seite={s.nummer}
              ref={(el) => {
                if (el) seitenfelder.current.set(s.nummer, el);
                else seitenfelder.current.delete(s.nummer);
              }}
              /* Der Trenner sitzt oben und nicht unten: so hat die letzte
                 Seite keinen Strich unter sich, den nichts abschliesst. */
              className="relative w-full border-beige-32 not-first:border-t"
              style={{ aspectRatio: verhaeltnis }}
            >
              {s.url === null ? (
                <div className="absolute inset-0 grid place-items-center p-a4 text-center text-klein text-text/60">
                  <p className="lesetext">
                    Diese Seite war nicht zu holen.{" "}
                    <Textknopf onClick={erneutLaden} className="text-klein">Erneut laden</Textknopf>
                  </p>
                </div>
              ) : bildFehlt ? (
                /* Kein Hinweis-Kasten: das ist der Zustand des Kastens, in dem
                   sonst das Blatt steht, und er sagt, was gilt und was zu tun
                   ist.

                   Seit Issue #472 (Punkt 6) behauptet der Satz kein
                   Formatproblem mehr, wo keines sein muss: am 29.09. stand
                   "Dieses Bild kann der Browser nicht anzeigen" ueber einem
                   gueltigen Bild, das nur einmal nicht geladen hatte. Nur ein
                   HEIC ist sicher ein Formatproblem. "Erneut laden" holt
                   frische Adressen; die Datei selbst geht in einem neuen Tab
                   auf, damit die Seite mit dem Stand stehen bleibt. */
                <div className="absolute inset-0 grid place-items-center p-a4 text-center text-klein text-text/60">
                  <p className="lesetext">
                    {istHeic
                      ? "Dieses Foto ist im HEIC-Format des iPhones, und dieser Browser kann es nicht anzeigen. Safari zeigt es; die gelesenen Angaben daneben stimmen trotzdem. "
                      : "Die Seite ließ sich nicht laden. "}
                    {istHeic ? null : (
                      <>
                        <Textknopf onClick={erneutLaden} className="text-klein">Erneut laden</Textknopf>
                        {", "}
                      </>
                    )}
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-navy underline-offset-4 hover:underline">
                      {istHeic ? "Foto öffnen" : "Datei öffnen"}
                    </a>
                  </p>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- eine signierte URL auf einen privaten Bucket, kein Bild, das Next optimieren soll
                <img
                  key={`${s.url}-${ladeversuch}`}
                  src={s.url}
                  alt={`Seite ${s.nummer} ${dokument}`}
                  className="absolute inset-0 size-full object-fill select-none"
                  draggable={false}
                  /* Nur die Seite, die gerade ansteht, wird sofort geholt. Ein
                     neunseitiger Vertrag sind sonst neun Bilder auf einmal,
                     von denen acht niemand ansieht. */
                  loading={s.nummer === 1 ? "eager" : "lazy"}
                  onError={() => bildFehler(s.nummer, s.url!)}
                />
              )}

              {liest && !bildFehlt && s.url !== null ? (
                /* Eine eigene Huelle schneidet den Balken an der Seite ab; die
                   Seite selbst darf nicht abschneiden, sonst fehlte den Rahmen
                   um Fundstellen am Rand ihr Abstand. */
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
                  <span className="blatt-abtaster absolute inset-x-0" />
                </span>
              ) : null}

              {!bildFehlt && s.url !== null
                ? hier.map((r) => {
                    const ist = r.schluessel === aktiv;
                    return (
                      <button
                        key={r.schluessel}
                        data-rahmen={r.schluessel}
                        type="button"
                        aria-label={`${r.beschriftung}, Seite ${r.seite}`}
                        aria-pressed={ist}
                        onClick={() => {
                          if (!lupe) {
                            vomBlatt.current = (ist ? null : r.schluessel) !== aktiv;
                            onAktiv(ist ? null : r.schluessel);
                            return;
                          }
                          /* Mit Lupe: ein Klick heftet an, ein zweiter loest. */
                          const loesen = angeheftet.current === r.schluessel;
                          angeheftet.current = loesen ? null : r.schluessel;
                          vomBlatt.current = (loesen ? null : r.schluessel) !== aktiv;
                          onAktiv(loesen ? null : r.schluessel);
                        }}
                        onMouseEnter={() => { vomBlatt.current = r.schluessel !== aktiv; onAktiv(r.schluessel); }}
                        /* Zieht der Zeiger weg, geht die Lupe mit, zurueck
                           auf die angeheftete Stelle oder auf keine. */
                        onMouseLeave={lupe ? () => { vomBlatt.current = angeheftet.current !== aktiv; onAktiv(angeheftet.current); } : undefined}
                        /* Der Rahmen liegt AUSSEN um den Kasten, mit Luft,
                           und die Flaeche innen bleibt durchsichtig. Bis zum
                           2026-09-28 lag ein `border-2` genau auf dem Kasten
                           und eine Toenung darin: bei niedrigen Zeilen deckte
                           der Rahmen oben und unten die Buchstaben ab, und
                           gerade Datum und Rechnungsnummer waren nicht mehr zu
                           lesen (Issue #428). `outline` nimmt keinen Platz im
                           Kasten ein; die Lage vom Server bleibt, wie sie ist. */
                        className={
                          "absolute cursor-pointer rounded-[3px] outline-2 outline-offset-[3px] uebergang-bedien " +
                          (ist
                            ? "outline-[3px] outline-navy z-10"
                            : r.zustand === "schwach"
                              ? "outline-taupe hover:outline-[3px]"
                              : "outline-beige hover:outline-text/50")
                        }
                        style={{
                          left: `${r.kasten.links}%`,
                          top: `${r.kasten.oben}%`,
                          width: `${r.kasten.breite}%`,
                          height: `${r.kasten.hoehe}%`,
                        }}
                      />
                    );
                  })
                : null}

              {gezeigt && gezeigt.seite === s.nummer && !bildFehlt && s.url !== null ? (
                <Lupe
                  key={gezeigt.schluessel}
                  url={s.url}
                  ausschnitt={lupenausschnitt(gezeigt.kasten, s.breite && s.hoehe ? s.hoehe / s.breite : 842 / 595)}
                  namen={namenAnDerStelle(gezeigt, rahmen)}
                />
              ) : null}
            </div>
          );
        })}
        </div>
      </div>

      {/* Bis zum 2026-09-18 stand hier ein Aufklapper "Warum sitzen die Rahmen
          nicht genau?", danach bis zum 2026-09-23 der Satz "In einer PDF-Datei
          liegen die Rahmen nur ungefaehr." Beides erklaerte eine Eigenschaft
          der eigenen Verarbeitung, aus der fuer den Vermieter nichts folgt:
          er hat sein Dokument und soll pruefen, was gelesen wurde. Ersatzlos
          weg, Issue #351 - und seit ADR 0187 waere der Satz ohnehin falsch:
          die Rahmen liegen jetzt genau, weil jede Seite ein Bild ist. */}
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Das Blatt laden.

   Kommt, sobald es einen Vorschlag gibt (`bereit`) - vorher gibt es nichts,
   woran ein Rahmen haengen koennte. Die signierten URLs laufen nach fuenfzehn
   Minuten ab; dann wird neu geholt, damit ein Vermieter, der lange prueft,
   nicht vor einem leeren Kasten sitzt. Die Route ist fuer jedes Dokument
   dieselbe (`vertragsblatt`, /api/belege/[id]/blatt).
   --------------------------------------------------------------------------- */
/* Abrufe, die gerade laufen, je Dokument. Zwei gleichzeitige Abrufe
   desselben Blatts koennen am Server dieselben Anzeigefassungen zweimal
   zeichnen und sich dabei ueberschreiben (Issue #472, Lauf vom 2026-10-06):
   im Entwicklungsmodus laeuft jeder Effekt zweimal, und eine Pruefseite, die
   zweimal aufgebaut wird, fragt zweimal. Wer waehrend eines Abrufs fragt,
   bekommt dessen Antwort. */
const laufendeAbrufe = new Map<string, Promise<Blattdaten>>();

function blattHolen(belegId: string): Promise<Blattdaten> {
  const laeuft = laufendeAbrufe.get(belegId);
  if (laeuft) return laeuft;
  const abruf = api().vertragsblatt(belegId).finally(() => laufendeAbrufe.delete(belegId));
  laufendeAbrufe.set(belegId, abruf);
  return abruf;
}

export function useBlatt(belegId: string, bereit: boolean): { blatt: Blattdaten | null; blattfehler: string | null; neuLaden: () => void } {
  const [blatt, setBlatt] = useState<Blattdaten | null>(null);
  const [blattfehler, setBlattfehler] = useState<string | null>(null);
  /* Ein Zaehler fuer "Erneut laden" (Issue #472, Punkt 6): er holt frische
     signierte Adressen, statt auf den Zeitgeber zu warten, der erst nach
     rund vierzehn Minuten laeuft. */
  const [versuch, setVersuch] = useState(0);

  useEffect(() => {
    if (!bereit) return;
    let aktivEffekt = true;
    let zeitgeber: ReturnType<typeof setTimeout> | null = null;
    /* Das Warten vor dem stillen zweiten Versuch (Issue #944). Wird die
       Seite abgebaut oder wechselt der Beleg, waehrend der erste Abruf noch
       laeuft oder gewartet wird, geht der zweite nicht mehr hinaus: vor und
       nach dem Warten fragt `mitEinemStillenVersuch` nach `aktivEffekt`. Der
       Zeitgeber allein reicht dafuer nicht - scheitert der erste Abruf erst
       nach dem Aufraeumen, setzt `warten` einen neuen, den niemand mehr
       wegraeumt (Durchsicht vom 2026-10-10). */
    const warten = (ms: number) =>
      new Promise<void>((weiter) => {
        zeitgeber = setTimeout(weiter, ms);
      });
    const holen = () => {
      mitEinemStillenVersuch(() => blattHolen(belegId), warten, () => !aktivEffekt)
        .then((a) => {
          if (!aktivEffekt) return;
          setBlatt(a);
          setBlattfehler(null);
          const rest = new Date(a.gueltig_bis).getTime() - Date.now() - 30_000;
          if (rest > 0) zeitgeber = setTimeout(holen, rest);
        })
        .catch((f: unknown) => {
          if (!aktivEffekt) return;
          setBlattfehler(f instanceof ApiFehler ? f.message : "Die Seite konnte nicht geladen werden.");
        });
    };
    holen();
    return () => {
      aktivEffekt = false;
      if (zeitgeber) clearTimeout(zeitgeber);
    };
  }, [belegId, bereit, versuch]);

  /* Der alte Fehler geht beim Neuladen weg (Issue #944): sonst stuende er
     unveraendert da, waehrend der neue Abruf laeuft, und der Knopf saehe aus,
     als tue er nichts. Ohne Blatt steht dann "Die Seite wird geladen …". */
  return {
    blatt,
    blattfehler,
    neuLaden: () => {
      setBlattfehler(null);
      setVersuch((v) => v + 1);
    },
  };
}

/* ---------------------------------------------------------------------------
   Die Werteliste rechts neben dem Blatt.

   Je Zeile Beschriftung, Wert, Marke des Lesezustands, Wortsicherheit bei
   "schwach", Grund bei "nicht gefunden", der Knopf zur Seite der Fundstelle
   und die Befunde, die an dieser Zeile haengen.
   --------------------------------------------------------------------------- */
export type Wertezeile = {
  schluessel: string;
  beschriftung: string;
  wert: string | null;
  zustand: Lesezustand;
  sicherheit: number | null;
  fehlt: string | null;
  fundstelle: Fundstelle | null;
  befunde: Befund[];
};

/* Was unter einer Zeile ueber das Lesen steht: die Marke und der Grund bei
   "nicht gefunden". Wortsicherheit und Verweis auf die Seite standen hier bis
   zum 2026-10-02 auch. Eigener Baustein seit dem 2026-09-18, weil die Zeile jetzt in
   zwei Fassungen vorkommt (ADR 0117): als reine Anzeige in der `Werteliste`
   und mit Eingabe im Pruefbildschirm des Vertrags. Was sie ueber das Lesen
   sagt, ist in beiden dasselbe und steht deshalb nur einmal. */
export function Lesemarke({
  zustand,
  fehlt,
  befunde,
  /* Wie das Dokument im Satz heisst: "im Mietvertrag", "in der Abrechnung". */
  im,
  /* Ein kurzer grauer Zusatz am Ende der Zeile, etwa "noch nicht
     übernommen". Seit dem 2026-10-02 statt eines eigenen Satzes darunter. */
  vermerk,
}: {
  zustand: Lesezustand;
  fehlt: string | null;
  befunde: Befund[];
  im: string;
  vermerk?: { kurz: string; lang: string };
}) {
  const schwer = befunde.some((b) => b.gewicht === "schwer");
  /* "Befund" hiess das bis zum 2026-09-22 und klang nach Arztpraxis. Die
     Marke sagt jetzt, was zu tun ist, nicht wie der Zustand heisst.
     Rueckmeldung des Projektinhabers. */
  /* Ein leichter Hinweis an einer sicher gelesenen Angabe zeigt "prüfen"
     und nicht nichts (2026-10-02): der Rahmen ist dann gelb (pruefbildschirm,
     `tonFuer`), und gelb steht nie ohne Marke. */
  /* Ein schwerer Befund sagt dasselbe Wort, nur rot: bis zum 2026-10-15
     stand hier "bitte kurz prüfen", eine zweite Fassung der Marke und gegen
     ADR 0334, Punkt 4 (kein "Bitte"). Die Farbe unterscheidet den schweren
     Fall. Nachpruefung des Projektinhabers vom 2026-10-15. */
  const diese = schwer
    ? { art: "fehler" as Statusart, text: "prüfen" }
    : befunde.length > 0 ? marke("schwach", im) : marke(zustand, im);
  /* Mittig statt auf der Grundlinie: die Marke ist ein inline-flex mit dem
     Icon als erstem Kind, und dessen Unterkante gilt dem Browser als
     Grundlinie - der Text der Marke stand damit sichtbar hoeher als "Seite 2"
     oder "keine Stelle zu zeigen" daneben. Rueckmeldung des Projektinhabers
     vom 2026-09-19. */
  return (
    <div className="flex flex-wrap items-center gap-x-a3 gap-y-a1">
      {/* Klar Gelesenes ohne Marke (2026-10-01): der grüne Rahmen des Feldes
          sagt es schon. Die Stelle auf dem Blatt bleibt daneben. */}
      {diese.art === "erfolg" ? null : <Statusmarke art={diese.art}>{diese.text}</Statusmarke>}
      {/* Kurz gehalten, seit die Zeilen zu zweit nebeneinander stehen: die
          Marke daneben sagt schon, wo nachzusehen ist, und ein Satz, der das
          wiederholt, bricht in der halben Spalte ueber drei Zeilen um.
          Rueckmeldung des Projektinhabers vom 2026-09-19.

          Steht ein Befund an dieser Angabe, entfaellt der allgemeine Satz
          ganz. Er sagt weniger und widersprach dem Befund sogar: "Diese Angabe
          ist im Vertrag nicht genannt." ueber "Die Kaltmiete steht da, ist
          aber nicht als Betrag zu lesen: 700,00 DM." - beides an derselben
          Zeile, am 2026-09-20 so gesehen. Der Befund ist die genauere
          Auskunft und bleibt allein stehen. */}
      {befunde.length > 0 ? null : (
        <>
          {/* "Nicht sicher gelesen." stand bis zum 2026-10-02 neben
              "prüfen" und sagte dasselbe ein zweites Mal. Rueckmeldung des
              Projektinhabers: eins reicht. */}
          {zustand === "nicht_gefunden" && fehlt ? (
            <span className="text-klein text-text/60">Benötigt für: {fehlt}.</span>
          ) : null}
        </>
      )}
      {/* "Seite 2" als Knopf stand hier bis zum 2026-10-02. Die Zeile fuehrt
          ohnehin zur Stelle, sobald der Zeiger darauf liegt oder das Feld den
          Fokus hat - der Knopf sagte dasselbe noch einmal. Rueckmeldung des
          Projektinhabers. Wer die Lesemarke zeigt, sorgt fuer beides
          (onMouseEnter und onFocus an der Zeile).

          Ebenso weg seit demselben Tag: "Zu dieser Angabe gibt es keine
          Fundstelle." - ein Satz ueber unser Lesen, mit dem der Vermieter
          nichts anfangen kann. */}
      {vermerk ? (
        <span className="text-klein text-text/60" title={vermerk.lang}>
          {vermerk.kurz}
        </span>
      ) : null}
    </div>
  );
}

export function Werteliste({
  zeilen,
  aktiv,
  onWaehle,
  /* Wie das Dokument im Satz heisst: "im Mietvertrag", "in der Abrechnung". */
  im,
  /* Vom Vermieter geprueft und uebernommen: dann ist an keiner Zeile mehr
     etwas zu pruefen. Statt Marke und Hinweis ein gruener Haken neben der
     Beschriftung, wie an den fertigen Zeilen beim Pruefen. Seit dem
     2026-10-02, Rueckmeldung des Projektinhabers: nach "Bestätigen" und
     "Übernehmen" stand hier wieder "prüfen" - das darf nicht doppelt sein. */
  bestaetigt = false,
}: {
  zeilen: Wertezeile[];
  aktiv: string | null;
  onWaehle: (schluessel: string | null) => void;
  im: string;
  bestaetigt?: boolean;
}) {
  return (
    <ul className="divide-y divide-beige-32 border-y border-beige-32" onMouseLeave={() => onWaehle(null)}>
      {zeilen.map(({ schluessel, beschriftung, wert, zustand, fehlt, fundstelle, befunde }) => {
        const ist = aktiv === schluessel;
        return (
          <li
            key={schluessel}
            className={`py-a3 px-a2 -mx-a2 uebergang-bedien ${ist ? "bg-navy-08" : fundstelle ? "hover:bg-beige-08" : ""}`}
            onMouseEnter={() => onWaehle(fundstelle ? schluessel : null)}
            onFocus={() => onWaehle(fundstelle ? schluessel : null)}
          >
            <div className="flex items-baseline justify-between gap-a3">
              <span className="inline-flex items-center gap-a2 text-klein text-text/60">
                {beschriftung}
                {/* Kein Haken an einem Gedankenstrich: was nicht gelesen
                    wurde, steht hier leer, auch wenn der Vermieter es beim
                    Uebernehmen eingetragen hat - diese Liste zeigt das
                    Gelesene. */}
                {bestaetigt && wert !== null ? (
                  <span className="text-green">
                    <IconHaken groesse={16} />
                    <span className="sr-only">bestätigt</span>
                  </span>
                ) : null}
              </span>
              <span className="text-right zahlen">{wert ?? "—"}</span>
            </div>
            {bestaetigt ? null : (
              <>
                <div className="mt-a1">
                  <Lesemarke
                    zustand={zustand}
                    fehlt={fehlt}
                    befunde={befunde}
                    im={im}
                  />
                </div>
                {befunde.map((b, i) => (
                  <div key={i} className="mt-a2">
                    <Befundzeile b={b} />
                  </div>
                ))}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* Alle Befunde der Gegenrechnung, schwere zuerst.

   Die Punktzahl der Gegenrechnung stand hier bis zum 2026-09-18 daneben. Sie
   ist weg, und mit ihr der Parameter: der Vermieter entscheidet an den
   Befunden, nicht an einer Zahl ohne Handlungsanweisung. */
export function Befundliste({ befunde }: { befunde: Befund[] }) {
  return (
    <>
      <Abschnitt titel="Was Sie kurz prüfen sollten" className="mt-a4">
        {befunde.length === 0 ? (
          <Statusmarke art="erfolg">keine Auffälligkeiten</Statusmarke>
        ) : (
          <div className="flex flex-col gap-a2">
            {[...befunde]
              .sort((a, b) => (a.gewicht === b.gewicht ? 0 : a.gewicht === "schwer" ? -1 : 1))
              .map((b, i) => <Befundzeile key={i} b={b} />)}
          </div>
        )}
      </Abschnitt>

      {/* Die Zahl zur Gegenrechnung stand bis zum 2026-09-18 hinter der Frage
          "Was bedeutet die Zahl zur Gegenrechnung?". Sie ist ganz weg, nicht
          umgehaengt: der Vermieter entscheidet an den Befunden und an den
          Werten neben dem Blatt, und eine Punktzahl ohne Handlungsanweisung
          hat ihm in diesem Zusammenhang nichts gesagt. Rueckmeldung des
          Projektinhabers, "die Infobloecke passen inhaltlich nicht in diesen
          Kontext". */}
    </>
  );
}
