"use client";

import { useZielAmHandy } from "./handy";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { mitRueckziel } from "@/app/rueckziel";
import { zeichenFlaeche } from "./umsatzliste";
import type { Einheit, Objekt } from "@/app/anbindung";
import { anzahl, betragEur } from "@/app/anbindung/format";
import { IconPfeilRechts, VollBeleg, VollDreieck, VollHaus, VollPerson, VollSchluessel, VollVerlauf, VollZuordnung } from "./icons";
import { Stiftknopf } from "./uebersicht";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Infoknopf } from "./feld";
import { Klarhaken } from "./klarzeile";
import { flaechenherkunftText } from "@/app/texte/wohnflaeche";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die Objektseite in der Revolut-Richtung (Entwurf 2026-09-29).

   ObjektKopf     der Kopf im Marineblau-Verlauf: Name, Anschrift, Stand,
                  zwei Kennzahlen und die Schnellaktionen des Hauses
   OffenePunkte   was an diesem Haus fehlt, je Punkt mit dem Weg dorthin
   EinheitZeile   eine Einheit als Zeile: Mieter, Miete, Flaeche, Stift

   Rechnet nichts: Mieten und Flaechen stehen, wie der Server sie liefert.
   Gezaehlt wird nur, wie viele Einheiten vermietet sind.
   =========================================================================== */

const komma = (n: number) => n.toFixed(2).replace(".", ",");

/* Das heute laufende Mietverhaeltnis einer Einheit, wie der Server es
   markiert (`aktuell`, ADR 0213). Ein beendetes zaehlt nicht, auch wenn es
   das juengste begonnene ist: `aktuell` und `beendet` sind unabhaengig
   (ADR 0223, Folgen 2026-09-29). Bis zum 2026-10-19 zaehlte es, und eine
   Wohnung nach dem Auszug stand mit altem Mieter und alter Miete als
   vermietet da. */
export function aktuellesMv(e: Einheit) {
  return e.mietverhaeltnisse.find((m) => m.aktuell && !m.beendet) ?? null;
}

/* Am Handy liegt eine Kachel nicht als eigene Flaeche in der Karte. */
const FLACH_AM_HANDY = "handy:rounded-none handy:bg-transparent handy:px-0 handy:py-0";

export function ObjektKopf({
  objekt: o,
  titel,
  anschrift,
  monatsmieteCent,
  offenePunkte,
  mitUmlagepraxis,
}: {
  objekt: Objekt;
  titel: string;
  anschrift: string;
  /* Vom Server (Finanzen, ADR 0109). Undefined: noch nicht geladen. */
  monatsmieteCent: number | undefined;
  offenePunkte: number;
  /* Nur wenn die Umlagepraxis-Seite etwas zu zeigen hat. */
  mitUmlagepraxis: boolean;
}) {
  const vermietbar = o.einheiten.filter((e) => e.wird_vermietet);
  const belegt = vermietbar.filter((e) => aktuellesMv(e) !== null);
  const id = encodeURIComponent(o.id);

  const aktionen = [
    { href: `/dokumente?art=rechnung&objekt=${id}`, text: "Alle Rechnungen", Icon: VollBeleg, handy: true },
    /* Finanzen und Umlagepraxis gibt es am Handy nicht (#1519). */
    { href: `/finanzen/${id}`, text: "Finanzen", Icon: VollVerlauf, handy: false },
    ...(mitUmlagepraxis ? [{ href: `/objekte/${id}/umlagepraxis`, text: "Umlagepraxis", Icon: VollZuordnung, handy: false }] : []),
  ];

  return (
    <section
      className="glas-held mt-a4 overflow-hidden rounded-[28px] px-a4 py-a5 text-white tablet:px-a5"
    >
      {/* Auf dem Handy steht die Marke unter dem Namen: daneben liess sie
          ihm rund 120px, und "Lindenhofgasse 30" zerfiel in Silben. */}
      <div className="flex flex-col items-start gap-a3 tablet:flex-row tablet:justify-between">
        <div className="flex min-w-0 items-center gap-a3">
          <span aria-hidden="true" className="grid size-[48px] shrink-0 place-items-center rounded-full bg-white/15">
            <VollHaus groesse={24} />
          </span>
          <div className="min-w-0">
            <h1 className="text-h2 font-semibold leading-tight break-words hyphens-auto">{titel}</h1>
            {/* Steht Strasse und Nummer schon im Titel, nur noch Postleitzahl und
                Ort: sonst stand die Anschrift bis zu dreimal in der Karte
                (Lasse, 2026-11-05). */}
            {anschrift && anschrift !== titel ? (
              <p className="mt-[2px] text-klein text-white/75">
                {titel.toLowerCase().includes(`${o.strasse} ${o.hausnummer}`.trim().toLowerCase()) ? `${o.plz} ${o.ort}`.trim() : anschrift}
              </p>
            ) : null}
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-a2 rounded-full bg-white/15 px-a3 py-[5px] text-klein font-medium">
          {/* Die hellen Statustoene der dunklen Palette: auf dem Marineblau
              sind die dunklen nicht zu sehen. */}
          <span aria-hidden="true" className={"size-[8px] rounded-full " + (offenePunkte > 0 ? "bg-[#e0a65c]" : "bg-[#4fd39a]")} />
          {offenePunkte > 0 ? `${anzahl(offenePunkte)} ${offenePunkte === 1 ? "Punkt" : "Punkte"} offen` : "vollständig"}
        </span>
      </div>

      {/* Am Handy ohne eigene Flaechen und nebeneinander: zwei Kacheln in
          der Karte nahmen zweimal Innenabstand (Lasse, 2026-11-05, ADR 0468). */}
      <dl className="mt-a5 grid grid-cols-1 gap-a2 tablet:grid-cols-2 handy:grid-cols-2 handy:gap-a3">
        <div className={"rounded-[16px] bg-white/12 px-a3 py-a2 " + FLACH_AM_HANDY}>
          <dt className="text-klein text-white/75">Kaltmiete je Monat</dt>
          <dd className="zahlen text-h3 font-semibold whitespace-nowrap">{monatsmieteCent === undefined ? "–" : betragEur(monatsmieteCent)}</dd>
        </div>
        <div className={"rounded-[16px] bg-white/12 px-a3 py-a2 " + FLACH_AM_HANDY}>
          <dt className="text-klein text-white/75">Vermietet</dt>
          <dd className="zahlen text-h3 font-semibold">
            {vermietbar.length === 0 ? "keine Einheit" : `${anzahl(belegt.length)} von ${anzahl(vermietbar.length)}`}
          </dd>
        </div>
      </dl>

      {/* Schnellaktionen wie in einer Banking-App: runde Zeichen mit kurzer
          Beschriftung darunter. */}
      {/* Am Handy bleibt von den Aktionen nur „Alle Rechnungen“, und die
          stand allein mit viel Leerraum da. Denselben Weg gibt es unter
          „Letzte Rechnungen“ mit „Alle“ (ADR 0468). */}
      <nav aria-label="Aktionen zu diesem Objekt" className={"mt-a5 grid gap-a2 handy:hidden " + (aktionen.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {aktionen.map(({ href, text, Icon, handy }) => (
          <Link
            key={href}
            href={href}
            className={(handy ? "" : "nicht-am-handy ") + "group flex flex-col items-center gap-a2 rounded-[16px] py-a2 text-center uebergang-bedien hover:bg-white/10 focus-visible:outline-white"}
          >
            <span aria-hidden="true" className="grid size-[44px] place-items-center rounded-full bg-white/15 uebergang-bedien group-hover:bg-white/25">
              <Icon groesse={20} />
            </span>
            <span className="text-klein font-medium leading-tight">{text}</span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

export type OffenerPunkt = {
  schluessel: string;
  text: string;
  /* Entweder ein Weg auf eine andere Seite oder eine Handlung auf dieser. */
  href?: string;
  onClick?: () => void;
  aktion: string;
};

export function OffenePunkte({ punkte, titel = "Offene Punkte" }: { punkte: OffenerPunkt[]; titel?: string }) {
  /* Ein offener Punkt fuehrt auf eine andere Seite und von dort mit
     „Zurück zum Objekt“ hierher (ADR 0373, #1041). */
  const hier = usePathname();
  /* Am Handy fuehrt ein Punkt nicht auf eine gesperrte Seite (#1519). */
  const ziel = useZielAmHandy();
  if (punkte.length === 0) return null;
  return (
    <section className="mt-a6" aria-labelledby="offene-punkte">
      <h2 id="offene-punkte" className="mb-a2 px-a1 text-h3">{titel}</h2>
      {/* Eine deutliche Linie zwischen den Punkten, ueber die ganze Breite der
          Karte (Lasse, 2026-11-05). */}
      <ul className="glas [&>*+*]:border-t [&>*+*]:border-text/20 rounded-[var(--radius-behaelter)] py-a2 *:px-a2">
        {punkte.map((p) => {
          const inhalt = (
            <>
              <span aria-hidden="true" className={`grid size-[36px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.gelb}`}>
                <VollDreieck groesse={18} />
              </span>
              {/* Satz und Handlung auf einer Grundlinie: mittig gesetzt stand
                  die kleinere Handlung neben dem 16px-Satz sichtbar höher. */}
              <span className="flex min-w-0 flex-1 items-baseline gap-a3">
                <span className="min-w-0 flex-1">{p.text}</span>
                {p.href && !ziel(p.href) ? null : (
                  <span className="inline-flex shrink-0 items-center gap-a1 self-center text-klein font-semibold text-text/70 group-hover:text-text">
                    {p.aktion}
                    <IconPfeilRechts groesse={16} />
                  </span>
                )}
              </span>
            </>
          );
          const klasse = "group flex w-full items-center gap-a3 rounded-[16px] px-a2 py-[10px] min-h-[56px] text-left uebergang-bedien hover:bg-beige-08 active:bg-beige-16 cursor-pointer";
          return (
            <li key={p.schluessel}>
              {p.href && !ziel(p.href) ? (
                <div className="flex w-full items-center gap-a3 rounded-[16px] px-a2 py-[10px] min-h-[56px]">{inhalt}</div>
              ) : p.href ? (
                <Link href={mitRueckziel(p.href, hier)} className={klasse}>{inhalt}</Link>
              ) : (
                <button type="button" onClick={p.onClick} className={klasse}>{inhalt}</button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* Der Satz hinter dem Info-Knopf an einer Flaeche aus der eigenen
   Abrechnung: derselbe wie die Herkunftszeile im Formular. „Abrechnung“
   und nicht „Betriebskostenabrechnung“: so heisst die hochgeladene eigene
   Abrechnung nach ADR 0145. PLATZHALTER, Wortlaut Nico. Null, wenn die
   Flaeche nicht aus einer Abrechnung stammt. */
export function flaechenherkunftInfo(e: Pick<Einheit, "wohnflaeche_herkunft" | "wohnflaeche_aus" | "wohnflaeche_uebernahme">): string | null {
  const text = flaechenherkunftText(e);
  if (!text) return null;
  /* Klar gelesen oder von Ihnen uebernommen (#1150). Ohne Angabe (aeltere
     Flaechen) wie bisher nur die Herkunft. PLATZHALTER. */
  const wie = e.wohnflaeche_uebernahme ? (e.wohnflaeche_uebernahme.still ? ", klar gelesen" : ", von Ihnen übernommen") : "";
  return `Wohnfläche ${text}${wie}.`;
}

/* Der Info-Knopf zur Herkunft der Flaeche. Er steht im DOM NEBEN dem
   Verweis der Zeile im <li> und nicht darin: ein Knopf in einem Verweis ist
   ungueltig, er waere Teil des Namens der Zeile, und ein Klick oder
   Mittelklick darauf oeffnete die Einheit (Nachpruefung, Runde 3). Zu sehen
   ist er dagegen direkt hinter Flaeche und Haken (Runde 4: hinter der
   Kaltmiete las er sich als Erklaerung zur Miete): er liegt absolut ueber
   einem freien Platz in der Flaechenspalte, den `platz` traegt, wie das
   Muster `danach` in components/datentabelle.tsx einen Verweis hinter den
   Verweis der Zeile setzt. Gemessen beim Zeichnen und bei jeder neuen
   Groesse der Zeile. */
function FlaechenInfo({ info, platz, zeile }: {
  info: string;
  platz: React.RefObject<HTMLSpanElement | null>;
  zeile: React.RefObject<HTMLLIElement | null>;
}) {
  const [offen, setOffen] = useState(false);
  const [lage, setLage] = useState<{ left: number; top: number } | null>(null);
  const ziel = useId();
  useLayoutEffect(() => {
    const messen = () => {
      const p = platz.current?.getBoundingClientRect();
      const z = zeile.current?.getBoundingClientRect();
      /* Unter Desktop-Breite ist die Spalte ausgeblendet, der Platz hat
         keine Groesse: dann steht auch der Knopf nicht. */
      setLage(p && z && p.width > 0 ? { left: p.left - z.left, top: p.top - z.top } : null);
    };
    messen();
    const beobachter = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(messen);
    if (zeile.current) beobachter?.observe(zeile.current);
    window.addEventListener("resize", messen);
    return () => { beobachter?.disconnect(); window.removeEventListener("resize", messen); };
  }, [platz, zeile]);
  return (
    <span className={lage ? "absolute" : "hidden"} style={lage ?? undefined}>
      <Infoknopf offen={offen} onUmschalten={() => setOffen((o) => !o)} ziel={ziel} beschriftung="Woher stammt die Wohnfläche?" text={info} />
    </span>
  );
}

/* Eine Einheit als Zeile: Name, Mieter, Flaeche, Kaltmiete, Stift. Seit dem
   2026-09-30 von der ersten Einheit an; die Kacheln davor sind entfallen
   (Wunsch des Projektinhabers). */
export function EinheitZeile({
  einheit: e,
  nummer,
  href,
  bearbeiten,
  mieteAnpassen,
}: {
  einheit: Einheit;
  nummer: number;
  /* Wohin ein Druck auf die Zeile fuehrt: die Mietverhaeltnisse genau
     dieser Einheit. Die Knoepfe rechts liegen daneben, nicht darin. */
  href: string;
  bearbeiten: () => void;
  /* Nur bei einem laufenden Mietverhaeltnis: oeffnet "Miete anpassen"
     (Issue #288) fuer diese Einheit. */
  mieteAnpassen?: () => void;
}) {
  const name = einheitName(e.bezeichnung, nummer);
  const herkunft = e.wohnflaeche_m2 != null ? flaechenherkunftInfo(e) : null;
  const mv = aktuellesMv(e);
  const mieter = mv ? `${mv.hauptmieter.vorname} ${mv.hauptmieter.nachname}`.trim() : "";
  const zeile = useRef<HTMLLIElement>(null);
  const platz = useRef<HTMLSpanElement>(null);
  return (
    <li ref={zeile} className="relative flex items-center gap-a2 rounded-[16px] min-h-[60px]">
      {/* Am Handy nur zu lesen: die Zeile fuehrt zu den Mietverhaeltnissen,
          und die aendert man dort nicht (#1519). */}
      <Link
        href={href}
        className="am-handy-nur-lesen group flex min-w-0 flex-1 items-center gap-a3 rounded-[16px] px-a2 py-[10px] uebergang-bedien hover:bg-beige-08 active:bg-beige-16"
      >
      <span
        aria-hidden="true"
        className={`grid size-[40px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.voll}`}
      >
        {/* Vermietet: die Person darin; frei: der Schluessel, der noch zu
            vergeben ist. */}
        {mv ? <VollPerson groesse={20} /> : <VollSchluessel groesse={20} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{name}</span>
        <span className="block truncate text-klein text-text/60">
          {!e.wird_vermietet
            ? "nicht vermietet"
            : mv
              ? mieter || "Mieter ohne Namen"
              : e.mietverhaeltnisse.length > 0 ? "leer, kein laufendes Mietverhältnis" : "leer, kein Mietverhältnis"}
        </span>
      </span>
      <span className="hidden shrink-0 text-right desktop:block">
        {/* Ohne Flaeche ein Strich, keine Mahnung (ADR 0318, Punkt 5, #786):
            gefragt wird sie erst, wenn die Abrechnung nach Flaeche verteilt.
            Bis zum 2026-10-08 stand hier taupe "Fläche fehlt". */}
        <span className="flex items-center justify-end gap-a1 zahlen text-klein text-text/60">
          {e.wohnflaeche_m2 != null ? `${komma(e.wohnflaeche_m2)} m²` : "–"}
          {/* Sicher gelesen aus der eigenen Abrechnung (ADR 0356, Punkt 2):
              der Haken wie an jedem sicher gelesenen Wert (Statusart
              `erfolg`, components/status.tsx). Entscheidung von Nico, #1029. */}
          {/* Haken und Info-Knopf haben in jeder Zeile ihren Platz, auch
              leer: so fluchten Flaechen und Kaltmieten untereinander. Der
              Knopf selbst liegt ausserhalb des Verweises (`FlaechenInfo`). */}
          <span className="inline-grid w-[16px] shrink-0">{herkunft ? <Klarhaken bestaetigt={e.wohnflaeche_uebernahme?.still === false} /> : null}</span>
          <span ref={platz} aria-hidden="true" className="inline-block size-[20px] shrink-0" />
        </span>
      </span>
      {/* Ohne Stufe fehlt die Kaltmiete, sie ist nicht 0 (ADR 0318, Punkt 6). */}
      <span className="shrink-0 text-right zahlen font-medium desktop:w-[7.5rem]">
        {mv ? ((mv.kaltmieten ?? []).length === 0 && !mv.kaltmiete_cent ? "fehlt" : betragEur(mv.kaltmiete_cent)) : "–"}</span>
      {/* Kein Pfeil mehr: er stand zwischen Betrag und „Miete anpassen",
          mitten in der Zeile statt an ihrem Rand (Durchgang 2026-09-30). Dass
          die Zeile anklickbar ist, zeigt ihre Fläche beim Überfahren. */}
      </Link>
      {herkunft ? <FlaechenInfo info={herkunft} platz={platz} zeile={zeile} /> : null}
      {/* Der Platz für „Miete anpassen" bleibt auch ohne laufenden Vertrag
          frei, damit Betrag und Stift in allen Zeilen untereinander stehen. */}
      {mieteAnpassen ? (
        <button
          type="button"
          onClick={mieteAnpassen}
          aria-label={`Miete anpassen, ${name}`}
          className={
            /* Auf dem Handy nicht: dort liess die Zeile dem Namen der
               Einheit keinen Platz ("Top 7" wurde abgeschnitten). Der Weg
               steht im Formular der Einheit. */
            "hidden desktop:inline-flex items-center shrink-0 min-h-[var(--groesse-klick)] rounded-full px-a3 text-klein font-semibold text-text/70 "
            + "cursor-pointer uebergang-bedien hover:bg-beige-08 hover:text-text active:bg-beige-16"
          }
        >
          Miete anpassen
        </button>
      ) : (
        <span aria-hidden="true" className="hidden w-[7.75rem] shrink-0 desktop:block" />
      )}
      <span className="contents nicht-am-handy"><Stiftknopf was={name} onClick={bearbeiten} /></span>
    </li>
  );
}
