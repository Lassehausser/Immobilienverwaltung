"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/app/anbindung";
import { klickspurGesendet, klickspurMerken, paketeZiehen } from "@/app/anbindung/klickspur";

/* ===========================================================================
   Die Klickspur (ADR 0441, #1428): haelt fest, was ein Konto im System tut,
   und schickt es alle paar Sekunden an den Server. Zeigt nichts.

   Festgehalten wird nach ADR 0441, Punkt 1: Seitenaufrufe, Klicks mit
   Beschriftung und Art, die Maus hoechstens zehnmal je Sekunde, Scrollen,
   Betreten und Verlassen eines Feldes, jedes getippte und geloeschte Zeichen,
   Auswahlen, was ein Formular abschickt, Zurueck, Fehler im Browser und die
   Fenstergroesse. Die Wartezeit auf den Server merkt sich die Anbindung
   (app/anbindung/http.ts).

   **Nie aus einem Passwortfeld** (Punkt 3): jedes Ereignis an einem solchen
   Feld traegt `feldtyp: "password"` und kein Zeichen, auch wenn es gerade
   sichtbar geschaltet ist (`istPasswortfeld`, #1548); der Puffer nimmt es
   ihm zur Sicherheit noch einmal ab (app/anbindung/klickspur.ts).

   **Nie blockieren.** Scheitert ein Paket, wird es einmal wiederholt und dann
   verworfen, ohne Meldung. Beim Verlassen der Seite geht nur ein kleines
   Paket mit `keepalive` hinaus; `sendBeacon` kann die Anmeldung nicht
   mitschicken.

   Kein Hinweis im System: Lasse sagt es den Testern muendlich (Punkt 6).
   =========================================================================== */

const ALLE_MS = 4000;
/* `keepalive` erlaubt hoechstens 64 KiB je Anfrage; etwas Luft bleibt. */
const BEIM_SCHLIESSEN_BYTES = 60 * 1024;
const MAUS_MS = 100;
const SCROLL_MS = 250;
const WERT_HOECHSTENS = 500;
const BESCHRIFTUNG_HOECHSTENS = 120;

const BEDIENBAR = "button, a, input, select, textarea, label, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=radio], [role=option], [role=menuitem]";

type Feld = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const kurz = (s: string | null | undefined, n = BESCHRIFTUNG_HOECHSTENS) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/* Art des Elements: die Rolle, sonst der Name des Tags, bei Feldern mit Typ. */
export function artVon(el: Element): string {
  const rolle = el.getAttribute("role");
  if (rolle) return rolle;
  const tag = el.tagName.toLowerCase();
  if (tag === "input") return `input:${(el as HTMLInputElement).type || "text"}`;
  return tag;
}

/* Was auf dem Element steht: aria-label, sonst bei Feldern die Beschriftung
   oder der Name, sonst der sichtbare Text. Nie der Inhalt eines Feldes. */
export function beschriftungVon(el: Element): string {
  const aria = el.getAttribute("aria-label");
  if (aria) return kurz(aria);
  if (istFeld(el)) {
    const label = el.labels?.[0]?.textContent;
    return kurz(label || el.getAttribute("placeholder") || el.name || el.id);
  }
  return kurz(el.textContent);
}

function istFeld(el: Element | null): el is Feld {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

/* Ein Passwortfeld bleibt eines, auch wenn „Passwort anzeigen“ es zum
   Textfeld macht (#1548): der Baustein Feld setzt `data-passwort`, der
   Browser kennt es an `autocomplete`. Am Typ allein ging sonst jedes Zeichen
   in die Spur. */
export function istPasswortfeld(el: Element): boolean {
  if (!(el instanceof HTMLInputElement)) return false;
  return el.type === "password" || el.dataset.passwort === "ja" || /password/i.test(el.autocomplete);
}

function feldAngaben(el: Feld): Record<string, unknown> {
  const feldtyp = istPasswortfeld(el) ? "password" : el instanceof HTMLInputElement ? el.type || "text" : el.tagName.toLowerCase();
  return { feld: beschriftungVon(el), feldtyp };
}

function ziel(e: Event): Element | null {
  const t = e.target;
  if (!(t instanceof Element)) return null;
  return t.closest(BEDIENBAR) ?? t;
}

async function senden(beimSchliessen: boolean) {
  const pakete = paketeZiehen(beimSchliessen ? BEIM_SCHLIESSEN_BYTES : undefined);
  /* Beim Schliessen nur das erste: mehrere keepalive-Anfragen teilen sich
     die 64 KiB. Bei einem Paket alle vier Sekunden reicht eines. */
  for (const p of beimSchliessen ? pakete.slice(0, 1) : pakete) {
    try {
      await api().klickspurSenden(p, { beimSchliessen });
      klickspurGesendet(p);
    } catch {
      if (beimSchliessen) continue;
      await api().klickspurSenden(p).then(() => klickspurGesendet(p), () => {});
    }
  }
}

export function Klickspur() {
  const pfad = usePathname();

  useEffect(() => {
    klickspurMerken("seite", { pfad });
  }, [pfad]);

  useEffect(() => {
    let mausZuletzt = 0;
    let scrollZuletzt = 0;
    let scrollY = window.scrollY;
    let fensterZeit: ReturnType<typeof setTimeout> | undefined;

    const fenster = () => klickspurMerken("fenster", { breite: window.innerWidth, hoehe: window.innerHeight });
    fenster();

    const klick = (e: MouseEvent) => {
      const el = ziel(e);
      if (!el) return;
      klickspurMerken("klick", { beschriftung: beschriftungVon(el), element: artVon(el), x: e.clientX, y: e.clientY });
    };
    const maus = (e: MouseEvent) => {
      const jetzt = Date.now();
      if (jetzt - mausZuletzt < MAUS_MS) return;
      mausZuletzt = jetzt;
      const el = ziel(e);
      klickspurMerken("maus", { x: e.clientX, y: e.clientY, element: el ? artVon(el) : null, beschriftung: el ? beschriftungVon(el) : null });
    };
    const scrollen = () => {
      const jetzt = Date.now();
      const dauer = jetzt - scrollZuletzt;
      if (dauer < SCROLL_MS) return;
      const y = window.scrollY;
      klickspurMerken("scrollen", { y, tempo: scrollZuletzt === 0 ? 0 : Math.round(((y - scrollY) / dauer) * 1000) });
      scrollZuletzt = jetzt;
      scrollY = y;
    };
    const betreten = (e: FocusEvent) => {
      if (istFeld(e.target as Element)) klickspurMerken("feld_betreten", feldAngaben(e.target as Feld));
    };
    const verlassen = (e: FocusEvent) => {
      const el = e.target as Element;
      if (!istFeld(el)) return;
      const passwort = istPasswortfeld(el);
      klickspurMerken("feld_verlassen", passwort ? feldAngaben(el) : { ...feldAngaben(el), wert: kurz(el.value, WERT_HOECHSTENS) });
    };
    const eingabe = (e: Event) => {
      const el = e.target as Element;
      if (!istFeld(el) || el instanceof HTMLSelectElement) return;
      const art = e instanceof InputEvent ? e.inputType : "";
      if (art.startsWith("delete")) klickspurMerken("geloescht", { ...feldAngaben(el), wie: art });
      else klickspurMerken("zeichen", { ...feldAngaben(el), zeichen: e instanceof InputEvent ? e.data : null });
    };
    const gewaehlt = (e: Event) => {
      const el = e.target as Element;
      if (el instanceof HTMLSelectElement) klickspurMerken("gewaehlt", { ...feldAngaben(el), wert: kurz(el.selectedOptions[0]?.textContent ?? el.value, WERT_HOECHSTENS) });
      else if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) klickspurMerken("gewaehlt", { ...feldAngaben(el), wert: el.checked });
    };
    const abgeschickt = (e: SubmitEvent) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const felder: Record<string, string> = {};
      for (const el of Array.from(form.elements)) {
        if (!istFeld(el) || istPasswortfeld(el) || (el instanceof HTMLInputElement && el.type === "file")) continue;
        felder[beschriftungVon(el) || el.name] = kurz(el.value, WERT_HOECHSTENS);
      }
      klickspurMerken("abgeschickt", { formular: beschriftungVon(form), felder });
    };
    const zurueck = () => klickspurMerken("zurueck", { pfad: window.location.pathname });
    const fehler = (e: ErrorEvent) => klickspurMerken("fehler", { meldung: kurz(e.message, WERT_HOECHSTENS), quelle: e.filename, zeile: e.lineno });
    const abgelehnt = (e: PromiseRejectionEvent) =>
      klickspurMerken("fehler", { meldung: kurz(e.reason instanceof Error ? e.reason.message : String(e.reason), WERT_HOECHSTENS) });
    const groesse = () => {
      clearTimeout(fensterZeit);
      fensterZeit = setTimeout(fenster, 500);
    };
    const weg = () => void senden(true);
    const sichtbar = () => {
      if (document.visibilityState === "hidden") void senden(true);
    };

    /* In der Einfangphase, damit ein Element, das das Ereignis anhaelt, es
       trotzdem nicht verschluckt. Abgefangen wird nichts. */
    document.addEventListener("click", klick, true);
    document.addEventListener("mousemove", maus, { capture: true, passive: true });
    window.addEventListener("scroll", scrollen, { capture: true, passive: true });
    document.addEventListener("focusin", betreten, true);
    document.addEventListener("focusout", verlassen, true);
    document.addEventListener("input", eingabe, true);
    document.addEventListener("change", gewaehlt, true);
    document.addEventListener("submit", abgeschickt, true);
    window.addEventListener("popstate", zurueck);
    window.addEventListener("error", fehler);
    window.addEventListener("unhandledrejection", abgelehnt);
    window.addEventListener("resize", groesse);
    window.addEventListener("pagehide", weg);
    document.addEventListener("visibilitychange", sichtbar);
    const takt = setInterval(() => void senden(false), ALLE_MS);

    return () => {
      document.removeEventListener("click", klick, true);
      document.removeEventListener("mousemove", maus, true);
      window.removeEventListener("scroll", scrollen, true);
      document.removeEventListener("focusin", betreten, true);
      document.removeEventListener("focusout", verlassen, true);
      document.removeEventListener("input", eingabe, true);
      document.removeEventListener("change", gewaehlt, true);
      document.removeEventListener("submit", abgeschickt, true);
      window.removeEventListener("popstate", zurueck);
      window.removeEventListener("error", fehler);
      window.removeEventListener("unhandledrejection", abgelehnt);
      window.removeEventListener("resize", groesse);
      window.removeEventListener("pagehide", weg);
      document.removeEventListener("visibilitychange", sichtbar);
      clearInterval(takt);
      clearTimeout(fensterZeit);
    };
  }, []);

  return null;
}
