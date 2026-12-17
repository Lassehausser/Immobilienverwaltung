"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

/* ===========================================================================
   Was jedes Fenster ueber der Seite braucht, an einer Stelle.

   Bis zum 2026-10-14 hoerte jedes Fenster auf Escape nur am eigenen
   Hintergrund (`onKeyDown` am aeusseren Rahmen). Ein Klick auf den
   Hintergrund nahm dem Fenster den Fokus, und Escape kam danach nie mehr an.
   Umschalt+Tab sprang auf die Knoepfe darunter, so liessen sich mit der
   Tastatur zwei Fenster zugleich oeffnen, und beide trugen dieselbe `id`.
   Nach dem Schliessen stand der Fokus auf der Seite statt am Ausloeser.

   Der Haken loest alle drei:

   - **Escape** hoert am `document`, solange das Fenster offen ist. Liegen
     zwei Fenster uebereinander, schliesst Escape nur das obere.
   - **Der Fokus bleibt im Fenster.** Alles neben dem Fenster bekommt `inert`,
     auf jeder Ebene bis zum <body>. Das ist die Wirkung, die ein natives
     modales <dialog> hat, ohne dessen eigene Darstellung.
   - **Nach dem Schliessen** geht der Fokus zurueck auf das Element, das ihn
     vor dem Oeffnen hatte, sofern es noch auf der Seite steht.
   - **Die Titel-`id`** kommt aus `useId` und ist damit eindeutig.

   Gebunden wird `ref` an den aeussersten Rahmen des Fensters, also an den
   Hintergrund und nicht an die Karte darin: der Hintergrund gehoert zum
   Fenster und darf nicht `inert` werden.
   =========================================================================== */

/** Ein offenes Fenster: sein aeusserer Rahmen und wohin der Fokus nach dem
 *  Schliessen zurueckgeht. */
export type Eintrag = {
  marke: object;
  rahmen: { contains(x: unknown): boolean } | null;
  vorher: unknown;
  ersatz: unknown;
};

/** Die offenen Fenster, das juengste zuletzt. Escape gilt nur dem obersten. */
const stapel: Eintrag[] = [];

/** Ob gerade ein Fenster offen ist. Der Rundgang fragt das, bevor er auf
 *  Escape hoert: sonst schloesse ein Escape beide. */
export function fensterOffen(): boolean {
  return stapel.length > 0;
}

/** Ob `el` im obersten offenen Fenster liegt. Der Erklaertext eines
 *  Infoknopfs fragt das, bevor er Escape fuer sich nimmt: liegt er unter
 *  einem Fenster, gehoert das Escape weiter dem Fenster darueber. */
export function imOberstenFenster(el: unknown, offene: readonly Eintrag[] = stapel): boolean {
  if (!el) return false;
  return offene[offene.length - 1]?.rahmen?.contains(el) ?? false;
}

/** Lag der Ausloeser selbst in einem offenen Fenster (ein Fenster geht direkt
 *  in das naechste ueber, etwa Vermieter-Abgleich → „Mieter ausgezogen“),
 *  verschwindet er mit diesem. Ersatz ist dann, wohin jenes zurueckgekehrt
 *  waere. Ohne solches Fenster: kein Ersatz. */
export function ersatzFuer(ausloeser: unknown, offene: readonly Eintrag[]): unknown {
  if (!ausloeser) return null;
  for (let i = offene.length - 1; i >= 0; i--) {
    const e = offene[i];
    if (e.rahmen?.contains(ausloeser)) return e.ersatz ?? e.vorher;
  }
  return null;
}

/** Wohin der Fokus nach dem Schliessen geht: zum eigenen Ausloeser, sonst
 *  zum Ersatz, jeweils nur, wenn er noch auf der Seite steht. */
export function rueckziel<E extends { isConnected: boolean }>(vorher: E | null, ersatz: E | null): E | null {
  if (vorher?.isConnected) return vorher;
  if (ersatz?.isConnected) return ersatz;
  return null;
}

/** Was `sperreUmgebung` von einem Element braucht. So schmal, damit der Test
 *  ohne Browser einen Baum nachbauen kann. */
export type Knoten = {
  inert?: boolean;
  parentElement: Knoten | null;
  children: ArrayLike<Knoten>;
};

/** Setzt `inert` auf alles neben `rahmen`, auf jeder Ebene bis `grenze`
 *  (dem <body>). Gibt zurueck, was es gesetzt hat; was vorher schon `inert`
 *  war (etwa unter einem zweiten Fenster), bleibt beim Aufheben unberuehrt. */
export function sperreUmgebung<K extends Knoten>(rahmen: K, grenze: Knoten): K[] {
  const gesperrt: K[] = [];
  let ebene: Knoten = rahmen;
  while (ebene !== grenze && ebene.parentElement) {
    for (const nachbar of Array.from(ebene.parentElement.children)) {
      /* Nur Elemente mit `inert`: SVG und Aehnliches hat die Eigenschaft nicht. */
      if (nachbar === ebene || !("inert" in nachbar) || nachbar.inert) continue;
      nachbar.inert = true;
      gesperrt.push(nachbar as K);
    }
    ebene = ebene.parentElement;
  }
  return gesperrt;
}

export function useFenster<T extends HTMLElement = HTMLDivElement>({
  offen = true,
  onEscape,
}: {
  /** Fuer Fenster, deren Baustein auch geschlossen stehen bleibt. */
  offen?: boolean;
  /** `null`, solange Escape nichts tun soll, etwa waehrend gespeichert wird. */
  onEscape: (() => void) | null;
}) {
  const ref = useRef<T>(null);
  const titelId = useId();
  const [marke] = useState(() => ({}));

  /* Der Fokus vor dem Oeffnen wird im Rendern gemerkt und nicht in einem
     Effekt: `autoFocus` im Fenster greift beim Einhaengen, also vor jedem
     Effekt dieses Bausteins, und haette ihn dann schon verschoben. */
  const [warOffen, setWarOffen] = useState(false);
  const [vorher, setVorher] = useState<HTMLElement | null>(null);
  /* Der Ersatz wird ebenfalls im Rendern bestimmt: geht ein Fenster in das
     naechste ueber, raeumt das alte seinen Eintrag im selben Zug ab, bevor
     ein Effekt des neuen laeuft. Im Rendern steht er noch im Stapel. */
  const [ersatz, setErsatz] = useState<HTMLElement | null>(null);
  if (offen !== warOffen) {
    setWarOffen(offen);
    const aktiv = offen && typeof document !== "undefined" ? document.activeElement : null;
    const ausloeser = aktiv instanceof HTMLElement ? aktiv : null;
    setVorher(ausloeser);
    const e = ersatzFuer(ausloeser, stapel);
    setErsatz(e instanceof HTMLElement ? e : null);
  }

  /* `useLayoutEffect`, damit die Seite schon beim ersten Bild des Fensters
     gesperrt ist und nicht erst einen Augenblick danach. */
  useLayoutEffect(() => {
    if (!offen) return;
    const rahmen = ref.current;
    /* Der Rahmen wird bei jeder Frage frisch aus `ref` gelesen, als
       Absicherung: ein kuenftiges Fenster, das sein aeusseres Element
       austauscht, solange es offen ist, zeigte sonst auf ein abgehaengtes
       Element. Heute tauscht keines der zehn Fenster es aus. */
    const eintrag: Eintrag = {
      marke,
      get rahmen() { return ref.current ?? rahmen; },
      vorher,
      ersatz,
    };
    stapel.push(eintrag);
    const gesperrt: HTMLElement[] = rahmen ? sperreUmgebung<HTMLElement>(rahmen, document.body) : [];
    /* Der Fokus muss ins Fenster: der Ausloeser ist jetzt gesperrt, und ohne
       `autoFocus` im Fenster stuende er sonst am <body>, wo Tab wieder vorn
       auf der gesperrten Seite anfaengt. Ein `autoFocus` hat schon gegriffen
       und geht vor. */
    if (rahmen && !rahmen.contains(document.activeElement)) {
      const karte =
        rahmen.matches('[role="dialog"], [role="alertdialog"]')
          ? rahmen
          : rahmen.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]') ?? rahmen;
      if (!karte.hasAttribute("tabindex")) karte.tabIndex = -1;
      karte.focus({ preventScroll: true });
    }
    return () => {
      const i = stapel.indexOf(eintrag);
      if (i >= 0) stapel.splice(i, 1);
      for (const el of gesperrt) el.inert = false;
      /* Einen Takt spaeter und nur, wenn das Fenster dann wirklich zu ist:
         im Entwicklungsmodus baut React jeden Effekt einmal ab und gleich
         wieder auf, und ein sofortiger Ruecksprung zoege den Fokus aus dem
         Fenster auf den Ausloeser, der danach gesperrt wird. Hat inzwischen
         etwas anderes den Fokus genommen, etwa ein folgendes Fenster, bleibt
         er dort. */
      void Promise.resolve().then(() => {
        if (stapel.some((e) => e.marke === marke)) return;
        const jetzt = document.activeElement;
        if (jetzt && jetzt !== document.body) return;
        rueckziel(vorher, ersatz)?.focus();
      });
    };
  }, [offen, marke, vorher, ersatz]);

  useEffect(() => {
    if (!offen || !onEscape) return;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (stapel[stapel.length - 1]?.marke !== marke) return;
      e.preventDefault();
      onEscape();
    };
    document.addEventListener("keydown", beiTaste);
    return () => document.removeEventListener("keydown", beiTaste);
  }, [offen, onEscape, marke]);

  return { ref, titelId };
}
