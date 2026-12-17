"use client";

import { useState } from "react";
import { api, ApiFehler, type Flaechenabweichungsantworten, type Flaechenabweichungseinheit } from "@/app/anbindung";
import { kennungVon } from "@/app/anbindung/meldung";
import { flaecheText, flaechenabweichungZeile } from "@/app/texte/wohnflaeche";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { Feld } from "./feld";
import { Radio, Radiogruppe } from "./auswahl";
import { zahl } from "./objektformular";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die abweichende Wohnflaeche in Schritt 1 der Abrechnung (ADR 0385,
   Issue #1163). Bis zum 2026-10-23 stand sie als offener Punkt auf der
   Objektseite, und wer seine Zahl behalten wollte, wurde ihn nicht los.

   Je Einheit beide Zahlen und drei Antworten: die Zahl der Abrechnung
   uebernehmen, die eingetragene behalten, oder eine andere eintippen. Bei
   einer Einheit zwei Knoepfe, ein Klick (ADR 0385, Punkt 2); bei mehreren
   eine Liste mit einem Speichern, ganz oder gar nicht (ADR 0374). Mit Nico
   am 2026-10-23 so abgestimmt, ohne „Alle …“.

   Die Zahl bei „uebernehmen“ nimmt der Server selbst, die Anfrage nennt nur
   die Abrechnung. Ist die Seite veraltet (`wohnflaeche_abweichung_entfallen`),
   wird die Pruefung neu geladen statt rot gemeldet, wie bei den
   Flaechenvorschlaegen.
   =========================================================================== */

export type Flaechenwahl = "" | "uebernehmen" | "behalten" | "eigene";
export type Flaechenzeile = { wahl: Flaechenwahl; zahl: string };

/* Die Anfrage aus den Zeilen. Rein, fuer den Test. Die eigene Zahl wird nur
   gelesen, wie im Objektformular (`zahl`), nicht gerechnet. */
export function flaechenantworten(
  einheiten: readonly Flaechenabweichungseinheit[],
  zeilen: readonly Flaechenzeile[],
): { antworten: Flaechenabweichungsantworten["antworten"] } | { fehler: string } {
  const antworten: Flaechenabweichungsantworten["antworten"] = [];
  for (const [i, e] of einheiten.entries()) {
    const z = zeilen[i];
    const name = einheitName(e.bezeichnung, i + 1);
    if (!z || z.wahl === "") return { fehler: `Bei ${name} fehlt die Antwort.` };
    if (!e.beleg_id) return { fehler: `Bei ${name} fehlt die Abrechnung.` };
    if (z.wahl === "eigene") {
      const m2 = zahl(z.zahl);
      if (m2 === null || m2 <= 0) return { fehler: `Bei ${name} fehlt die Wohnfläche.` };
      antworten.push({ einheit_id: e.einheit_id, beleg_id: e.beleg_id, antwort: "eigene", wohnflaeche_m2: m2 });
    } else antworten.push({ einheit_id: e.einheit_id, beleg_id: e.beleg_id, antwort: z.wahl });
  }
  return { antworten };
}

export function Flaechenabweichungen({
  objektId,
  einheiten,
  onErledigt,
}: {
  objektId: string;
  einheiten: Flaechenabweichungseinheit[];
  onErledigt: () => void | Promise<void>;
}) {
  const [zeilen, setZeilen] = useState<Flaechenzeile[]>(() => einheiten.map(() => ({ wahl: "", zahl: "" })));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const eine = einheiten.length === 1;

  function aendere(i: number, teil: Partial<Flaechenzeile>) {
    setZeilen((alt) => alt.map((z, k) => (k === i ? { ...z, ...teil } : z)));
    setFehler(null);
  }

  async function senden(z: readonly Flaechenzeile[]) {
    const r = flaechenantworten(einheiten, z);
    if ("fehler" in r) {
      setFehler(r.fehler);
      return;
    }
    setLaeuft(true);
    setFehler(null);
    try {
      await api().flaechenabweichungenBeantworten(objektId, { antworten: r.antworten });
      await onErledigt();
    } catch (f: unknown) {
      if (kennungVon(f) === "wohnflaeche_abweichung_entfallen") {
        try {
          await onErledigt();
        } catch {
          setFehler("Die Abrechnung ließ sich nicht neu laden.");
        }
      } else setFehler(f instanceof ApiFehler ? f.message : "Die Wohnfläche konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  const ansehen = (e: Flaechenabweichungseinheit) => e.beleg_id ? (
    <>
      {" · "}
      <Textverweis rueckziel="hier" href={`/dokumente/${encodeURIComponent(e.beleg_id)}`} className="text-klein">ansehen</Textverweis>
    </>
  ) : null;

  if (einheiten.length === 0) return null;

  if (eine) {
    const e = einheiten[0] as Flaechenabweichungseinheit;
    const z = zeilen[0] ?? { wahl: "", zahl: "" };
    return (
      <div className="mt-a1">
        <p className="font-medium">{e.bezeichnung.trim() || "Einheit 1"}</p>
        <p className="text-klein text-text/70 zahlen">{flaechenabweichungZeile(e)}{ansehen(e)}</p>
        <div className="mt-a2 flex flex-wrap items-center gap-a2">
          <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void senden([{ wahl: "uebernehmen", zahl: "" }])}>
            {flaecheText(e.abrechnung_hundertstel)} m² übernehmen
          </Knopf>
          <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void senden([{ wahl: "behalten", zahl: "" }])}>
            {flaecheText(e.eingetragen_hundertstel)} m² behalten
          </Knopf>
          {z.wahl === "eigene" ? null : (
            <Textknopf className="text-klein" disabled={laeuft} onClick={() => aendere(0, { wahl: "eigene" })}>Andere Zahl</Textknopf>
          )}
        </div>
        {z.wahl === "eigene" ? (
          <div className="mt-a2 flex flex-wrap items-end gap-a2">
            <div className="w-[140px]">
              <Feld beschriftung="Wohnfläche" einheit="m²" inputMode="decimal" value={z.zahl} disabled={laeuft}
                onChange={(ev) => aendere(0, { zahl: ev.target.value })}
                onKeyDown={(ev) => { if (ev.key === "Enter") void senden(zeilen); }} />
            </div>
            <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void senden(zeilen)}>
              {laeuft ? "Wird gespeichert …" : "Speichern"}
            </Knopf>
          </div>
        ) : null}
        {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
      </div>
    );
  }

  return (
    <div className="mt-a1">
      <ul className="flex flex-col divide-y divide-beige-32">
        {einheiten.map((e, i) => {
          const z = zeilen[i] ?? { wahl: "", zahl: "" };
          return (
            <li key={e.einheit_id} className="py-a2 first:pt-0">
              <Radiogruppe beschriftung={einheitName(e.bezeichnung, i + 1)}>
                <p className="mb-a1 text-klein text-text/70 zahlen">{flaechenabweichungZeile(e)}{ansehen(e)}</p>
                <div className="flex flex-wrap items-center gap-x-a4">
                  <Radio name={`flaeche-${e.einheit_id}`} wert="uebernehmen" gewaehlt={z.wahl} titel={`${flaecheText(e.abrechnung_hundertstel)} übernehmen`} onWaehlen={(w) => aendere(i, { wahl: w })} />
                  <Radio name={`flaeche-${e.einheit_id}`} wert="behalten" gewaehlt={z.wahl} titel={`${flaecheText(e.eingetragen_hundertstel)} behalten`} onWaehlen={(w) => aendere(i, { wahl: w })} />
                  <Radio name={`flaeche-${e.einheit_id}`} wert="eigene" gewaehlt={z.wahl} titel="Andere Zahl" onWaehlen={(w) => aendere(i, { wahl: w })} />
                  {z.wahl === "eigene" ? (
                    <div className="w-[140px]">
                      <Feld beschriftung="Wohnfläche" einheit="m²" inputMode="decimal" value={z.zahl} disabled={laeuft}
                        onChange={(ev) => aendere(i, { zahl: ev.target.value })} />
                    </div>
                  ) : null}
                </div>
              </Radiogruppe>
            </li>
          );
        })}
      </ul>
      <div className="mt-a2">
        <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void senden(zeilen)}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
