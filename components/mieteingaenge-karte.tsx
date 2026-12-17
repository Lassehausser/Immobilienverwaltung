"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useFenster } from "./fenster";
import { Liste } from "./feld";
import { IconHaken, IconKreuz } from "./icons";
import { Iconknopf, Textknopf } from "./knopf";
import { Statusmarke } from "./status";
import { anzahl, betragEur } from "@/app/anbindung/format";

/* ===========================================================================
   Seit dem 2026-11-04, ADR 0458 (Lasse, 2026-11-03 und 2026-11-04).

   Das Fenster „Mieteingänge“: je Mietverhältnis und Monat, ob die Miete
   bezahlt ist. Es gehoert zum Tagesgeschaeft und nicht zu den Finanzen
   (Lasse): es oeffnet ueber der Zentrale aus der Kachel, mit allen Objekten,
   und ueber der Objektseite nur fuer dieses Objekt.

   Oben zwei Listen wie auf der Seite Dokumente: die Zeit, zuerst „Alle
   offenen Monate“, und die Objekte, zuerst „Alle Objekte“. Einen Schalter
   oder Segment-Umschalter dafuer gibt es im Designsystem nicht. Gegliedert
   wird Monat, darin Objekt, darin Mieter: alle Objekte im Oktober, dann alle
   im September.

   Beide Wege in einer Liste, ohne Einstellung: was das Bankkonto zeigt, steht
   als „überwiesen“ da, ohne Knopf. Alles andere bestaetigt der Vermieter mit
   dem Knopf „bezahlt“. Ein Klick gilt sofort, ein zweiter nimmt ihn zurueck;
   ein „Übernehmen“ gibt es nicht (Lasse, 2026-11-03).

   Welche Monate „offen“ sind, steht beim Oeffnen fest: ein Monat, dessen
   letzte Miete gerade bezahlt wurde, springt nicht unter der Hand weg.

   Seit #1539 angebunden (ADR 0466): die Zeilen kommen vom Server
   (`mieteingaengeLesen`), ein Klick geht sofort an ihn
   (`mieteingaengeSetzen`). Was faellig und was bezahlt ist, sagt der Server;
   hier wird nur gezaehlt.
   =========================================================================== */

export type Mieteingangszeile = {
  mietverhaeltnisId: string;
  /** Der Monat, JJJJ-MM. */
  monat: string;
  objektId: string;
  objekt: string;
  einheit: string;
  /** Null, wenn kein Mieter eingetragen ist. */
  mieter: string | null;
  /** Kaltmiete und Vorauszahlung des Monats, vom Server; null ohne Kaltmiete. */
  sollCent: number | null;
  /** Laut Bankkonto überwiesen: der Tag, „TT.MM.“; sonst null. */
  bankAm: string | null;
  /** Von Hand als bezahlt bestätigt. */
  vonHand: boolean;
  /** Ob die Miete des Monats schon fällig ist, vom Server (ADR 0466, Punkt 1). */
  faellig: boolean;
  /** Ob bezahlt, vom Server. */
  bezahlt: boolean;
};

/** Die Zeilen des Servers, wie das Fenster sie liest. Nur umbenannt: der Tag
    der Ueberweisung als „TT.MM.“ aus JJJJ-MM-TT, gerechnet wird nichts. */
export function alsKartenzeilen(zeilen: readonly import("@/lib/vertrag").Mieteingangszeile[]): Mieteingangszeile[] {
  return zeilen.map((z) => ({
    mietverhaeltnisId: z.mietverhaeltnis_id,
    monat: z.monat,
    objektId: z.objekt_id,
    objekt: z.objekt,
    einheit: z.einheit,
    mieter: z.mieter,
    sollCent: z.soll_cent,
    bankAm: z.bank_am ? `${z.bank_am.slice(8, 10)}.${z.bank_am.slice(5, 7)}.` : null,
    vonHand: z.von_hand,
    faellig: z.faellig,
    bezahlt: z.bezahlt,
  }));
}

const MONATSNAME = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" });
const monatsname = (m: string) => MONATSNAME.format(new Date(`${m}-15T12:00:00`));
const bezahlt = (z: Mieteingangszeile) => z.bezahlt;
const OFFEN = "offen";

export function MieteingaengeKarte({
  zeilen,
  vorauswahl = "",
  fehler = null,
  laeuft = false,
  onBezahlt,
  onSchliessen,
}: {
  /** Ein Klick, den der Server abgelehnt hat. */
  fehler?: string | null;
  /** Solange ein Klick gespeichert wird, nimmt das Fenster keinen weiteren an:
      er ginge mit dem alten Stand hinaus (Pruefung #1539 auf localhost:3000,
      gut zwei Sekunden je Klick). */
  laeuft?: boolean;
  zeilen: Mieteingangszeile[];
  /** Von der Objektseite: nur dieses Objekt. */
  vorauswahl?: string;
  /** Sofort, je Mietverhältnis und Monat. */
  onBezahlt: (liste: { mietverhaeltnisId: string; monat: string }[], bezahlt: boolean) => void;
  onSchliessen: () => void;
}) {
  const { ref, titelId } = useFenster({ onEscape: onSchliessen });
  const [objekt, setObjekt] = useState(vorauswahl);
  const [zeit, setZeit] = useState(OFFEN);
  const monate = [...new Set(zeilen.map((z) => z.monat))].sort().reverse();
  /* Beim Oeffnen festgehalten, siehe oben. Nur faellige Monate: das Fenster
     zeigt den Zeitraum bis zu seinem Ende, damit eine Miete im Voraus
     bestaetigt werden kann; der Dezember ist im November nicht offen
     (ADR 0466, #1539). */
  const [offeneMonate] = useState(() => new Set(zeilen.filter((z) => z.faellig && !bezahlt(z)).map((z) => z.monat)));

  const objekte = [...new Map(zeilen.map((z) => [z.objektId, z.objekt])).entries()];
  const gezeigteMonate = monate.filter((m) => (zeit === OFFEN ? offeneMonate.has(m) : m === zeit));
  const imFilter = (z: Mieteingangszeile) => objekt === "" || z.objektId === objekt;

  return createPortal(
    <div
      ref={ref}
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onSchliessen(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        tabIndex={-1}
        className="outline-none flex w-[760px] max-w-full max-h-full flex-col bg-[var(--glas-schwebend)] border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] shadow-[var(--shadow-schwebend)]"
      >
        {/* Ueberschrift und beide Listen in einer Zeile, das Kreuz rechts
            (Lasse, 2026-11-03); wird es schmal, rutschen die Listen in die
            naechste Zeile. */}
        <div className="flex flex-wrap items-center gap-a3 px-a5 py-a3">
          <h2 id={titelId} className="mr-a5 text-h3">Mieteingänge</h2>
          <div className="order-last flex basis-full gap-a3 tablet:order-none tablet:basis-auto">
            <Liste
              beschriftung="Zeit"
              beschriftungVersteckt
              className="min-w-0 flex-1 tablet:w-[15rem] tablet:flex-none"
              value={zeit}
              onChange={(e) => setZeit(e.target.value)}
              moeglichkeiten={[{ wert: OFFEN, text: "Alle offenen Monate" }, ...monate.map((m) => ({ wert: m, text: monatsname(m) }))]}
            />
            <Liste
              beschriftung="Objekt"
              beschriftungVersteckt
              className="min-w-0 flex-1 tablet:w-[13rem] tablet:flex-none"
              value={objekt}
              onChange={(e) => setObjekt(e.target.value)}
              moeglichkeiten={[{ wert: "", text: "Alle Objekte" }, ...objekte.map(([id, name]) => ({ wert: id, text: name }))]}
            />
          </div>
          <Iconknopf beschriftung="Schließen" onClick={onSchliessen} className="-mr-a2 ml-auto">
            <IconKreuz groesse={20} />
          </Iconknopf>
          {fehler ? <p role="alert" className="basis-full text-klein text-red">{fehler}</p> : null}
        </div>

        {/* Ein Raster fuer die ganze Liste: Kopf, Monate, Objekte und Zeilen
            reichen es als Untergitter durch. Die Spalten Gesamtmiete und
            Bezahlt sind so breit wie ihr breitester Eintrag, damit die Zahl
            nah am Knopf steht (Lasse, 2026-11-04); vorher hatten beide eine
            feste Breite, und rechtsbuendig blieb dazwischen eine Luecke. */}
        <div className={"min-h-0 flex-1 content-start overflow-y-auto border-t border-beige-32 px-a5 pb-a5 " + SPALTEN}>
          {/* Die Koepfe der drei Spalten, beim Rollen oben. */}
          <div className={UNTER + " sticky top-0 z-20 h-[36px] border-b border-beige-32 bg-[var(--glas-schwebend)] text-klein text-text/60 backdrop-blur-md"}>
            <span className="flex items-center pl-a3">Mieter</span>
            <span className={ZELLE + " justify-end"}>Gesamtmiete</span>
            <span className={ZELLE + " justify-end"}>Bezahlt</span>
          </div>
          {gezeigteMonate.length === 0 ? (
            <p className="col-span-full pt-a5 text-fliess text-text/70">Alle Mieten bis {monatsname(monate.find((m) => zeilen.some((z) => z.monat === m && z.faellig)) ?? monate[0] ?? "")} sind bezahlt.</p>
          ) : null}
          {gezeigteMonate.map((m) => {
            const imMonat = zeilen.filter((z) => z.monat === m && imFilter(z));
            const vonHand = imMonat.filter((z) => z.bankAm === null);
            const alle = vonHand.length > 0 && vonHand.every((z) => z.vonHand);
            const gruppen = objekte
              .map(([id, name]) => ({ id, name, zeilen: imMonat.filter((z) => z.objektId === id) }))
              .filter((g) => g.zeilen.length > 0);
            /* Die Streifen zaehlen durch den ganzen Monat und fangen beim
               naechsten Objekt nicht neu an (Lasse, 2026-11-03). */
            let nr = 0;
            return (
              <section key={m} aria-label={monatsname(m)} className={UNTER}>
                {/* Der Monat als Band ueber seinen Objekten, mit der Zahl
                    und „Alle bezahlt“ rechts, wie vorher ueber der Liste.
                    Er bleibt unter dem Kopf stehen. */}
                <div className="col-span-full sticky top-[36px] z-10 -mx-a5 mt-a4 flex flex-wrap items-baseline justify-between gap-a3 bg-[var(--glas-schwebend)] px-a5 py-a2 backdrop-blur-md">
                  <h3 className="text-h2 font-semibold">{monatsname(m)}</h3>
                  <span className="flex items-baseline gap-a4 pr-a3 text-klein text-text/60">
                    <span><span className="zahlen font-semibold text-text">{anzahl(imMonat.filter(bezahlt).length)} von {anzahl(imMonat.length)}</span> bezahlt</span>
                    {vonHand.length > 0 ? (
                      <Textknopf
                        kompakt
                        disabled={laeuft}
                        className="text-klein"
                        onClick={() => onBezahlt(vonHand.map((z) => ({ mietverhaeltnisId: z.mietverhaeltnisId, monat: m })), !alle)}
                      >
                        {alle ? "Alle zurücksetzen" : "Alle bezahlt"}
                      </Textknopf>
                    ) : null}
                  </span>
                </div>
                {gruppen.map((g) => (
                  <section key={g.id} aria-label={g.name} className={UNTER}>
                    {/* Das Objekt gliedert den Monat; nur, wenn mehrere da
                        stehen. */}
                    {objekt === "" ? <h4 className="col-span-full pt-a3 pb-a1 text-h3 font-semibold">{g.name}</h4> : null}
                    <ul className={UNTER}>
                      {g.zeilen.map((z) => (
                        <li key={`${z.mietverhaeltnisId}-${m}`} className={UNTER + " rounded-[12px]" + (nr++ % 2 === 1 ? " bg-beige-08" : "")}>
                          <span className="min-w-0 pl-a3 py-a2">
                            <span className="block font-semibold break-words">{z.mieter ?? "Ohne Namen"}</span>
                            <span className="block text-klein text-text/60">{z.einheit}</span>
                          </span>
                          <span className={ZELLE + " justify-end zahlen whitespace-nowrap py-a2"}>{z.sollCent === null ? "–" : betragEur(z.sollCent)}</span>
                          {/* Rechtsbuendig: rechts war viel Platz frei
                              (Lasse, 2026-11-04). Kopf, „Alle bezahlt“ und die
                              Knoepfe enden auf einer Linie. */}
                          <span className={ZELLE + " justify-end py-a2"}>
                            {z.bankAm ? (
                              <Statusmarke art="erfolg">überwiesen {z.bankAm}</Statusmarke>
                            ) : (
                              /* Ein Knopf, der gruen wird, statt eines
                                 Kaestchens; der Klick gilt sofort. */
                              <button
                                type="button"
                                aria-pressed={z.vonHand}
                                disabled={laeuft}
                                aria-busy={laeuft}
                                onClick={() => onBezahlt([{ mietverhaeltnisId: z.mietverhaeltnisId, monat: m }], !z.vonHand)}
                                className={
                                  "inline-flex h-[36px] items-center gap-a1 rounded-full border px-a3 text-klein font-semibold cursor-pointer uebergang-bedien disabled:cursor-wait " +
                                  (z.vonHand ? "border-green bg-green text-grund hover:opacity-90" : "border-beige text-text/70 hover:border-text hover:text-text")
                                }
                              >
                                {z.vonHand ? <IconHaken groesse={14} /> : <span aria-hidden="true" className="size-[12px] rounded-full border border-current" />}
                                bezahlt
                              </button>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </section>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* Name, Gesamtmiete, Zahlung: ein Raster fuer die ganze Liste, jede Ebene
   darunter reicht es mit UNTER durch. */
const SPALTEN = "grid grid-cols-[minmax(0,1fr)_auto_auto]";
const UNTER = "col-span-full grid grid-cols-subgrid";

/* Die Zellen neben dem Namen. Getrennt wird mit Streifen, nicht mit Linien
   (Lasse, 2026-11-03): gelesen wird die Zeile, wer, wie viel, bezahlt. */
const ZELLE = "flex items-center gap-a2 px-a3";
