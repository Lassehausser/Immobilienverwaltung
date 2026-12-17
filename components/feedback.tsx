"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { api, ApiFehler } from "@/app/anbindung";
import type { Feedbackelement } from "@/lib/vertrag";
import { FEEDBACK_GRENZEN } from "@/lib/vertrag";
import { Iconknopf, Knopf } from "./knopf";
import { IconKreuz } from "./icons";
import { feldStil } from "./feld";
import { Hinweis } from "./schale";
import { mitteilen } from "./mitteilung";
import { letztesKlickpaket } from "@/app/anbindung/klickspur";
import { HANDY } from "./handy";

/* ===========================================================================
   Der Feedback-Knopf (ADR 0442, #1429), unten rechts auf jeder Seite mit
   Anmeldung.

   Zwei Wege nach dem Knopf (Punkt 1):
   - **Etwas auf der Seite zeigen.** Das Element unter der Maus bekommt einen
     Rahmen: Knopf, Feld, Karte, Abschnitt, nicht jedes Wort. Ein Klick waehlt
     es, **ohne es auszuloesen**, und das Textfeld oeffnet sich daneben. Auf
     Tablet und Handy waehlt das Antippen, ebenso ohne Wirkung.
   - **Allgemein.** Das Textfeld sofort, ohne Element.
   Escape bricht jederzeit ab.

   Den Klick beim Waehlen faengt die Einfangphase am Dokument ab, bevor ein
   Knopf ihn sieht (Lasse an #1429: ein „Freigeben“, das als Wahl gemeint
   war, darf nichts freigeben). Ebenso `mousedown` und `pointerdown`, damit
   kein Feld den Fokus bekommt und nichts beim Druecken startet.

   Gespeichert wird am Server (POST /api/feedback): Text, Seite, Element mit
   Beschriftung, Art und Lage, Fenstergroesse, Uhrzeit des Geraets. Nicht
   ueber den Mock: im Browser erreichte es niemanden. Kein Bildschirmfoto in
   der ersten Fassung (Punkt 2).

   Dazu der Verweis auf das letzte angekommene Paket der Klickspur
   (`klickspur`, #1428): daran sehen wir, was davor geschah.

   Wortlaut: PLATZHALTER von Nico (2026-10-30); Ueberschrift und Bestaetigung
   gibt Lasse vor (#1429).
   =========================================================================== */

/* Was sich waehlen laesst: Bedienelemente, Karten, Abschnitte. */
const WAEHLBAR =
  "button, a, input, select, textarea, label, summary, [role=button], [role=link], [role=tab], [role=dialog], [role=alert], .glas, section, article, form, li, tr, h1, h2, h3, h4, p";

/* Seiten ohne Anmeldung: dort gibt es kein Konto, dem das Feedback gehoert. */
const OHNE = ["/anmeldung", "/passwort-setzen", "/einrichtung/konto", "/agb", "/datenschutz", "/vorschau"];
export function feedbackHier(pfad: string | null): boolean {
  if (!pfad || pfad === "/") return false;
  return !OHNE.some((o) => pfad === o || pfad.startsWith(`${o}/`));
}

/* Am Handy gibt es den schwebenden Knopf nicht, dort steht unten die Leiste.
   Feedback ist dann ihr fuenfter Punkt (hauptnavigation.tsx, ADR 0468). */
const OEFFNEN = "feedback:oeffnen";
export function feedbackOeffnen(): void {
  window.dispatchEvent(new Event(OEFFNEN));
}

type Lage = Feedbackelement["lage"];
/* `bestaetigen`: die getippte Stelle steht im Rahmen, und erst ein „Ja“
   fuehrt zum Schreiben. Wer sich vertippt hat, waehlt neu (Lasse,
   2026-11-05, ADR 0469). */
type Modus = "zu" | "wahl" | "zeigen" | "bestaetigen" | "schreiben";

const kurz = (s: string | null | undefined, n: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/* Art des Elements, in Woertern, die sich lesen lassen. */
export function artDes(el: Element): string {
  const rolle = el.getAttribute("role");
  if (rolle) return rolle;
  if (el.classList.contains("glas")) return "karte";
  const tag = el.tagName.toLowerCase();
  if (tag === "input") return `feld:${(el as HTMLInputElement).type || "text"}`;
  if (tag === "select" || tag === "textarea") return "feld";
  if (tag === "a") return "verweis";
  if (tag === "button") return "knopf";
  return tag;
}

function beschriftungDes(el: Element): string | null {
  const aria = el.getAttribute("aria-label");
  if (aria) return kurz(aria, FEEDBACK_GRENZEN.zeichenInBeschriftung);
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    /* Nie den Inhalt eines Feldes, nur woran man es erkennt. */
    return kurz(el.labels?.[0]?.textContent || el.getAttribute("placeholder") || el.name, FEEDBACK_GRENZEN.zeichenInBeschriftung) || null;
  }
  return kurz(sichtbarerText(el), FEEDBACK_GRENZEN.zeichenInBeschriftung) || null;
}

/* Der Text, wie er dasteht: `innerText` trennt, was untereinander oder
   nebeneinander in eigenen Kaesten steht, `textContent` klebt es zusammen
   („Einheit2 Punkte offen2 Punkte offen“). Jede Zeile einmal, mit „ · “
   dazwischen. */
function sichtbarerText(el: Element): string {
  const roh = el instanceof HTMLElement ? el.innerText : el.textContent ?? "";
  const zeilen = roh.split("\n").map((z) => z.replace(/\s+/g, " ").trim()).filter(Boolean);
  return [...new Set(zeilen)].join(" · ");
}

const lageVon = (el: Element): Lage => {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left), y: Math.round(r.top), breite: Math.round(r.width), hoehe: Math.round(r.height) };
};

function waehlbar(ziel: EventTarget | null): Element | null {
  if (!(ziel instanceof Element) || ziel.closest("[data-feedback]")) return null;
  return ziel.closest(WAEHLBAR);
}

const PANEL_BREITE = 360;
const PANEL_HOEHE = 280;

/* Wo das Textfeld steht: unter dem Element, sonst darueber, immer im
   Fenster. Ohne Element unten rechts ueber dem Knopf. */
function panelOrt(lage: Lage | null): React.CSSProperties {
  /* Am Handy oben unter der Kopfzeile, ueber die ganze Breite: unten geht
     die Tastatur auf (ADR 0469). */
  if (window.matchMedia(HANDY).matches) return { left: 16, right: 16, top: 64 };
  if (!lage) return { right: 16, bottom: 72 };
  const breite = Math.min(PANEL_BREITE, window.innerWidth - 32);
  const left = Math.max(16, Math.min(lage.x, window.innerWidth - breite - 16));
  const unten = lage.y + lage.hoehe + 8;
  const top = unten + PANEL_HOEHE < window.innerHeight ? unten : Math.max(16, lage.y - PANEL_HOEHE - 8);
  return { left, top, width: breite };
}

export function Feedback() {
  const pfad = usePathname();
  const [modus, setModus] = useState<Modus>("zu");
  const [rahmen, setRahmen] = useState<Lage | null>(null);
  const [element, setElement] = useState<Feedbackelement | null>(null);
  const [text, setText] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const feld = useRef<HTMLTextAreaElement>(null);

  function schliessen() {
    setModus("zu");
    setRahmen(null);
    setElement(null);
    setText("");
    setFehler(null);
  }

  /* Escape bricht jederzeit ab. */
  useEffect(() => {
    if (modus === "zu") return;
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !laeuft) schliessen();
    };
    document.addEventListener("keydown", taste);
    return () => document.removeEventListener("keydown", taste);
  }, [modus, laeuft]);

  useEffect(() => {
    const oeffnen = () => setModus("wahl");
    window.addEventListener(OEFFNEN, oeffnen);
    return () => window.removeEventListener(OEFFNEN, oeffnen);
  }, []);

  /* Waehlen: Rahmen unter der Maus, Klick faengt ab und waehlt. Auch in der
     Rueckfrage: ein Tipp auf eine andere Stelle waehlt diese, statt die
     Rueckfrage zu schliessen (Lasse, 2026-11-05). Der Rahmen folgt dort der
     Maus nicht mehr, er bleibt an der gewaehlten Stelle. */
  useEffect(() => {
    if (modus !== "zeigen" && modus !== "bestaetigen") return;
    const ueber = (e: PointerEvent) => {
      if (modus !== "zeigen") return;
      const el = waehlbar(e.target);
      setRahmen(el ? lageVon(el) : null);
    };
    const anhalten = (e: Event) => {
      if (!waehlbar(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const klick = (e: MouseEvent) => {
      const el = waehlbar(e.target);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const lage = lageVon(el);
      setElement({ beschriftung: beschriftungDes(el), art: artDes(el), lage });
      setRahmen(lage);
      setModus("bestaetigen");
    };
    document.addEventListener("pointermove", ueber, true);
    /* Beim Antippen gibt es kein Ueberfahren: der Rahmen kommt mit dem Druck. */
    document.addEventListener("pointerdown", ueber, true);
    document.addEventListener("pointerdown", anhalten, true);
    document.addEventListener("mousedown", anhalten, true);
    document.addEventListener("click", klick, true);
    return () => {
      document.removeEventListener("pointermove", ueber, true);
      document.removeEventListener("pointerdown", ueber, true);
      document.removeEventListener("pointerdown", anhalten, true);
      document.removeEventListener("mousedown", anhalten, true);
      document.removeEventListener("click", klick, true);
    };
  }, [modus]);

  useEffect(() => {
    if (modus === "schreiben") feld.current?.focus();
  }, [modus]);

  async function senden() {
    if (text.trim() === "") return;
    setLaeuft(true);
    setFehler(null);
    try {
      await api().feedbackSenden({
        text: text.trim(),
        seite: window.location.pathname,
        element,
        fenster: { breite: window.innerWidth, hoehe: window.innerHeight },
        klickspur: letztesKlickpaket(),
        geraet_zeit: Date.now(),
      });
      schliessen();
      mitteilen("Danke, angekommen.");
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Das Feedback wurde nicht gesendet.");
    } finally {
      setLaeuft(false);
    }
  }

  if (!feedbackHier(pfad)) return null;

  return (
    <div data-feedback>
      {/* Der Rahmen um das Element unter der Maus, und nach der Wahl um das
          gewaehlte. Klicks gehen durch ihn hindurch. Nach der Wahl dunkelt
          sein Schatten alles andere ab, damit die Stelle heraussticht
          (ADR 0469). */}
      {rahmen && (modus === "zeigen" || modus === "bestaetigen" || modus === "schreiben") ? (
        <div
          aria-hidden
          className={
            "pointer-events-none fixed z-[var(--ebene-rundgang)] rounded-[var(--radius-bedien)] border-2 border-navy bg-navy/8 uebergang-bedien" +
            (modus === "zeigen" ? "" : " shadow-[0_0_0_200vmax_var(--color-abdunklung)]")
          }
          style={{ left: rahmen.x - 3, top: rahmen.y - 3, width: rahmen.breite + 6, height: rahmen.hoehe + 6 }}
        />
      ) : null}

      {/* Hinter der Wahl und dem Schreiben ist die Seite abgedunkelt, und ein
          Tipp daneben schliesst, auch am Handy ohne Escape (Lasse,
          2026-11-05). Beim Schreiben nur, solange noch nichts dasteht. Mit
          gewaehlter Stelle dunkelt der Rahmen ab, diese Flaeche faengt dann
          nur den Tipp. In der Rueckfrage gibt es sie nicht: dort waehlt ein
          Tipp auf die Seite eine andere Stelle. */}
      {modus === "wahl" || modus === "schreiben" ? (
        <div
          aria-hidden
          className="fixed inset-0 z-[var(--ebene-rundgang)]"
          style={{ background: rahmen && modus !== "wahl" ? "transparent" : "var(--color-abdunklung)" }}
          onClick={() => {
            if (!laeuft && text.trim() === "") schliessen();
          }}
        />
      ) : null}

      {modus === "zeigen" ? (
        <div
          role="status"
          className={
            "fixed inset-x-0 top-0 z-[var(--ebene-rundgang)] flex flex-wrap items-center justify-center gap-a3 bg-[var(--glas-schwebend)] px-a4 py-a2 backdrop-blur-2xl border-b border-[var(--glas-kante)] text-klein " +
            /* Am Handy unten ueber der Leiste, in Reichweite des Daumens. */
            "handy:top-auto handy:bottom-[var(--handyleiste-hoehe)] handy:border-t handy:border-b-0 handy:flex-nowrap handy:justify-between handy:py-a1"
          }
        >
          <span className="handy:hidden">Klicken Sie auf das, was Sie meinen. Esc bricht ab.</span>
          <span className="hidden handy:inline">Tippen Sie auf das, was Sie meinen.</span>
          <Knopf art="still" groesse="klein" onClick={schliessen}>Abbrechen</Knopf>
        </div>
      ) : null}

      {modus === "wahl" ? (
        <div
          role="dialog"
          aria-label="Feedback"
          className="fixed bottom-[72px] handy:bottom-[var(--unten-frei)] right-a4 handy:left-a4 z-[var(--ebene-rundgang)] flex w-[320px] max-w-[calc(100vw-32px)] handy:w-auto handy:max-w-none flex-col gap-a2 rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] p-a4 handy:p-a3 shadow-[var(--shadow-schwebend)] backdrop-blur-2xl"
        >
          <div className="flex items-center gap-a2">
            <p className="min-w-0 flex-1 text-klein font-medium">Feedback</p>
            <Iconknopf beschriftung="Schließen" onClick={schliessen} className="-my-a2 -mr-a2">
              <IconKreuz groesse={20} />
            </Iconknopf>
          </div>
          <Knopf art="sekundaer" className="whitespace-nowrap" onClick={() => setModus("zeigen")}>Etwas auf der Seite zeigen</Knopf>
          <Knopf art="sekundaer" onClick={() => setModus("schreiben")}>Allgemein</Knopf>
        </div>
      ) : null}

      {modus === "bestaetigen" ? (
        <div
          role="dialog"
          aria-label="Stelle bestätigen"
          className="fixed z-[var(--ebene-rundgang)] flex w-[360px] max-w-[calc(100vw-32px)] handy:w-auto handy:max-w-none flex-col gap-a3 rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] p-a4 handy:p-a3 shadow-[var(--shadow-schwebend)] backdrop-blur-2xl"
          style={panelOrt(element?.lage ?? null)}
        >
          <div className="flex items-center gap-a2">
            <p className="min-w-0 flex-1 text-klein font-medium">Meinen Sie diese Stelle?</p>
            <Iconknopf beschriftung="Schließen" onClick={schliessen} className="-my-a2 -mr-a2">
              <IconKreuz groesse={20} />
            </Iconknopf>
          </div>
          <div className="flex flex-wrap justify-end gap-a2">
            <Knopf
              art="sekundaer"
              onClick={() => {
                setElement(null);
                setRahmen(null);
                setModus("zeigen");
              }}
            >
              Andere Stelle
            </Knopf>
            <Knopf art="primaer" onClick={() => setModus("schreiben")}>Ja</Knopf>
          </div>
        </div>
      ) : null}

      {modus === "schreiben" ? (
        <div
          role="dialog"
          aria-label="Feedback schreiben"
          className="fixed z-[var(--ebene-rundgang)] flex w-[360px] max-w-[calc(100vw-32px)] handy:w-auto handy:max-w-none flex-col gap-a3 handy:gap-a2 rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] p-a4 handy:p-a3 shadow-[var(--shadow-schwebend)] backdrop-blur-2xl"
          style={panelOrt(element?.lage ?? null)}
        >
          {/* Geschlossen wird mit dem Kreuz oben rechts statt mit „Abbrechen“
              neben „Senden“ (Lasse, 2026-11-04). Escape bleibt.
              Das gewaehlte Element wird hier nicht genannt: der Rahmen zeigt
              es, solange das Fenster offen ist, und die Zeile dazu war meist
              abgeschnitten (Lasse, 2026-11-04). Die Beschriftung geht
              trotzdem mit, fuer den, der das Feedback spaeter ohne den
              Bildschirm liest (`scripts/feedback.mjs`). */}
          <div className="flex items-center gap-a2">
            <label htmlFor="feedback-text" className="min-w-0 flex-1 text-klein font-medium text-text">Was ist Ihnen aufgefallen?</label>
            <Iconknopf beschriftung="Schließen" onClick={schliessen} disabled={laeuft} className="-my-a2 -mr-a2">
              <IconKreuz groesse={20} />
            </Iconknopf>
          </div>
          <textarea
            id="feedback-text"
            ref={feld}
            rows={4}
            maxLength={FEEDBACK_GRENZEN.zeichenImText}
            value={text}
            onChange={(e) => setText(e.target.value)}
            /* Am Handy flacher: das Fenster nahm rund ein Drittel des
               Bildschirms (Lasse, 2026-11-05). */
            className={`${feldStil} resize-y handy:h-[76px] handy:resize-none`}
          />
          {fehler ? <Hinweis art="fehler">{fehler}</Hinweis> : null}
          <div className="flex justify-end">
            <Knopf art="primaer" onClick={() => void senden()} disabled={laeuft || text.trim() === ""}>
              {laeuft ? "Wird gesendet …" : "Senden"}
            </Knopf>
          </div>
        </div>
      ) : null}

      {/* Auf einer deckenden, schwebenden Unterlage (Nico, 2026-10-30): der
          Nebenknopf ist im Hellen nur zu 8 % gefuellt, und beim Scrollen schien
          der Text darunter durch. Die Unterlage ist dieselbe Flaeche wie bei
          Mitteilungen und Fenstern; der Knopf darauf bleibt, wie er ist. */}
      <div className="fixed bottom-a4 right-a4 z-[var(--ebene-schwebend)] handy:hidden rounded-full border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)]">
        <Knopf
          art="sekundaer"
          groesse="klein"
          aria-expanded={modus !== "zu"}
          onClick={() => (modus === "zu" ? setModus("wahl") : schliessen())}
        >
          Feedback
        </Knopf>
      </div>
    </div>
  );
}
