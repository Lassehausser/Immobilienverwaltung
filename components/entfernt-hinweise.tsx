"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { api, ApiFehler, type BelegWiederhergestellt, type Wiederherstellbar } from "@/app/anbindung";
import { useLesevorgang, zurueckMelden } from "./lesevorgang";
import { Textknopf, Textverweis } from "./knopf";
import { IconHaken } from "./icons";

/* ===========================================================================
   „‹Name› entfernt – Zurückholen“ (ADR 0330, Issue #921).

   Wer ein Dokument entfernt, bekommt unten links einen Hinweis mit dem Namen
   des Dokuments und einem Knopf, der genau dieses zurückholt. Er steht zehn
   Sekunden; mehrere stehen übereinander und ersetzen einander nicht (Lasses
   Zusatz zu Frage M: wer schnell hintereinander entfernt, muss wissen,
   welcher Knopf welches Dokument zurückholt). An die Stelle der Rückfrage
   tritt dieser Hinweis (ADR 0330, Punkt 6).

   Der Server hält das Zurückholen eine Viertelstunde offen; der Hinweis steht
   nur einige Sekunden. Was zurückkommt und ungelesen ist, wird gelesen wie
   nach dem Aufteilen.

   Auf Modulebene gemeldet, wie `entferntMelden`: jeder Weg zum Entfernen kann
   melden, und die Hinweise überleben den Wechsel der Seite, weil sie im
   Layout stehen.
   =========================================================================== */

const STEHT_MS = 10_000;
const ZURUECK_STEHT_MS = 4_000;

type Eintrag = {
  schluessel: number;
  name: string;
  wiederherstellen: Wiederherstellbar | null;
  /** Lädt die Seite nach, von der entfernt wurde; nach dem Zurückholen. */
  nachher?: () => void | Promise<void>;
  stand: "entfernt" | "holt" | "zurueck" | "fehler";
  fehler?: string;
  /** Die erste wiederhergestellte Datei, für „Öffnen“. */
  zurueckId?: string;
};

const KEINE: Eintrag[] = [];
let eintraege: Eintrag[] = KEINE;
let zaehler = 0;
const hoerer = new Set<() => void>();
const melde = () => hoerer.forEach((h) => h());
const setze = (neu: Eintrag[]) => { eintraege = neu; melde(); };
const aendere = (schluessel: number, teil: Partial<Eintrag>) =>
  setze(eintraege.map((e) => (e.schluessel === schluessel ? { ...e, ...teil } : e)));
const weg = (schluessel: number) => setze(eintraege.filter((e) => e.schluessel !== schluessel));

/* Seiten, die nach jedem Zurückholen neu laden (Nachprüfung zu #921, 4b).
   `nachher` am Eintrag gehört der Seite, von der entfernt wurde; springt sie
   nach dem Entfernen weg, etwa die Dokumentseite zur Liste, ist sie beim
   Zurückholen nicht mehr da. Die Liste, auf der man dann steht, meldet sich
   hier an und lädt selbst neu. */
const nachZurueck = new Set<{ current: () => void | Promise<void> }>();

/** Lädt die Seite nach jedem erfolgreichen Zurückholen neu, solange sie steht. */
export function useNachZurueckholen(neuLaden: () => void | Promise<void>): void {
  const ref = useRef(neuLaden);
  useEffect(() => { ref.current = neuLaden; });
  useEffect(() => {
    nachZurueck.add(ref);
    return () => { nachZurueck.delete(ref); };
  }, []);
}

/** Der Satz bei einer Absage, mit dem Namen des Dokuments (ADR 0334: Gegenstand nennen). */
export function zurueckholFehler(name: string, f: unknown): string {
  return f instanceof ApiFehler ? `„${name}“: ${f.message}` : `„${name}“ ließ sich nicht zurückholen.`;
}

/* Die Karte eines Dokuments auf dieser Seite, wenn es eine gibt: die
   Pruefseiten der Einrichtung tragen sie mit `data-dokument`. Rein bis auf
   die Wurzel, fuer den Test. */
export function karteAufDerSeite(id: string, wurzel: Pick<ParentNode, "querySelector">): HTMLElement | null {
  return wurzel.querySelector<HTMLElement>(`[data-dokument="${id.replace(/["\\]/g, "\\$&")}"]`);
}

/* „Öffnen“ springt zur zurueckgeholten Karte, wenn sie auf dieser Seite
   steht, wie `zurKarte` auf der Pruefseite der Mietvertraege: sanft, bei
   reduzierter Bewegung ein Sprung, danach der Fokus. Sonst geht der Verweis
   wie bisher, aus der Einrichtung in einem neuen Tab (ADR 0327, Punkt 3).
   Entscheidung von Nico, Nachpruefung zu #921 und #906. */
/* Mit gedrueckter Taste oder nicht der linken Maustaste ist es ein
   gewoehnlicher Verweis (neuer Tab, neues Fenster), wie der Nutzer es
   erwartet (Nachpruefung, Runde 2). Rein, fuer den Test. */
export function gewoehnlicherKlick(ev: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">): boolean {
  return ev.button === 0 && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey;
}

function zurKarte(ev: React.MouseEvent<HTMLAnchorElement>, id: string) {
  if (!gewoehnlicherKlick(ev)) return;
  const karte = karteAufDerSeite(id, document);
  if (!karte) return;
  ev.preventDefault();
  const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  karte.scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" });
  karte.focus({ preventScroll: true });
}

/** Meldet ein Entfernen; der Hinweis erscheint unten links. */
export function meldeEntfernt(name: string, wiederherstellen: Wiederherstellbar | null, nachher?: () => void | Promise<void>): void {
  setze([...eintraege, { schluessel: ++zaehler, name: name.trim() || "Dokument", wiederherstellen, nachher, stand: "entfernt" }]);
}

/* Der Satz bricht um, statt abgeschnitten zu werden. Mit `truncate` am
   ganzen Satz verschwand bei einem langen Dateinamen „entfernt.“, bei 375 px
   stand nur „ent…“ da (Nachpruefung zu #921). Danach war nur der Name
   gekuerzt; zwischen „…“ und dem schliessenden Anfuehrungszeichen blieb
   aber der Rest des abgeschnittenen Zeichens als Luecke stehen (Runde 4).
   Ein Dateiname ohne Leerzeichen darf deshalb an jeder Stelle umbrechen. */
export function Satz({ name, rest }: { name: string; rest: string }) {
  return <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{`„${name}“ ${rest}`}</span>;
}

function Hinweis({ e, lies }: { e: Eintrag; lies: (ids: string[]) => void }) {
  /* Zehn Sekunden, nach dem Zurückholen vier; solange es läuft, nicht. */
  useEffect(() => {
    if (e.stand === "holt") return;
    const t = setTimeout(() => weg(e.schluessel), e.stand === "zurueck" ? ZURUECK_STEHT_MS : STEHT_MS);
    return () => clearTimeout(t);
  }, [e.stand, e.schluessel]);

  async function zurueckholen() {
    if (!e.wiederherstellen) return;
    aendere(e.schluessel, { stand: "holt" });
    let r: BelegWiederhergestellt;
    try {
      r = await api().belegWiederherstellen(e.wiederherstellen.kennung);
    } catch (f) {
      aendere(e.schluessel, { stand: "fehler", fehler: zurueckholFehler(e.name, f) });
      return;
    }
    r.wiederhergestellt.forEach(zurueckMelden);
    if (r.neu_zu_lesen.length > 0) lies(r.neu_zu_lesen);
    aendere(e.schluessel, { stand: "zurueck", zurueckId: r.wiederhergestellt[0] });
    /* Neu laden getrennt vom Zurückholen: scheitert es, ist das Dokument
       trotzdem zurück, und der Hinweis sagt das weiter (4d). Bis dahin stand
       dann „ließ sich nicht zurückholen“. */
    await Promise.allSettled([e.nachher, ...[...nachZurueck].map((h) => h.current)]
      .filter((f): f is () => void | Promise<void> => typeof f === "function")
      .map(async (f) => f()));
  }

  return (
    <li
      role="status"
      className="pointer-events-auto flex flex-wrap items-center gap-x-a3 gap-y-a1 rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] px-a4 py-a3 text-klein shadow-[var(--shadow-schwebend)] backdrop-blur-md"
    >
      {e.stand === "zurueck" ? (
        <>
          <IconHaken groesse={14} className="shrink-0 text-green" />
          <Satz name={e.name} rest="ist wieder da." />
          {/* `Textverweis`: aus der Einrichtung in einem neuen Tab, sonst
              stuende man im Rahmen der Anwendung ohne Weg zurueck
              (ADR 0327, Punkt 3, #906). */}
          {e.zurueckId ? (
            <Textverweis href={`/dokumente/${encodeURIComponent(e.zurueckId)}`} onClick={(ev) => zurKarte(ev, e.zurueckId!)}>Öffnen</Textverweis>
          ) : null}
        </>
      ) : e.stand === "fehler" ? (
        <span role="alert" className="min-w-0 flex-1 text-red">{e.fehler}</span>
      ) : (
        <>
          <Satz name={e.name} rest="entfernt." />
          {e.wiederherstellen ? (
            <Textknopf onClick={() => void zurueckholen()} disabled={e.stand === "holt"} className="text-klein font-medium">
              {e.stand === "holt" ? "Wird zurückgeholt …" : "Zurückholen"}
            </Textknopf>
          ) : null}
        </>
      )}
      <Textknopf onClick={() => weg(e.schluessel)} className="text-klein text-text/60" aria-label="Hinweis schließen">
        ×
      </Textknopf>
    </li>
  );
}

/** Die Hinweise, im Layout unter dem Inhalt. */
export function EntferntHinweise() {
  const liste = useSyncExternalStore(
    (h) => { hoerer.add(h); return () => { hoerer.delete(h); }; },
    () => eintraege,
    /* Auf dem Server und beim ersten Zeichnen nichts: gemeldet wird erst im
       Browser. */
    () => KEINE,
  );
  const { lies } = useLesevorgang();
  if (liste.length === 0) return null;
  return (
    <ul
      aria-live="polite"
      className="pointer-events-none fixed bottom-0 handy:bottom-[var(--handyleiste-hoehe)] left-0 z-[var(--ebene-schwebend)] flex w-full max-w-[24rem] flex-col gap-a2 p-a4"
    >
      {liste.map((e) => <Hinweis key={e.schluessel} e={e} lies={lies} />)}
    </ul>
  );
}
