"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler, type Einheit, type Flaechenvorschlag } from "@/app/anbindung";
import { flaecheText } from "@/app/texte/wohnflaeche";
import { datum } from "@/app/anbindung/format";
import { Knopf } from "./knopf";
import { Feld, Info } from "./feld";
import { listenantworten } from "./flaechen-und-anteile";
import { standUeberholt } from "./flaechenvorschlaege";
import { useVorWeiter } from "./vor-weiter";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die fehlende Wohnflaeche als eine Frage (ADR 0374), seit dem 2026-11-05:
   „Wie groß sind die Einheiten?“, je Einheit ein Feld, ein Speichern.

   Nennt die eigene Abrechnung eine Flaeche, steht sie schon im Feld, und
   daneben klein in Klammern, woher sie kommt (Nico, am selben Tag; zuerst
   stand sie neben dem leeren Feld mit „Übernehmen“). Bestaetigt ist sie
   erst mit „Speichern“. Bleibt die Zahl unveraendert, geht sie als
   Uebernahme aus der Abrechnung an den Server (`wohnflaecheUebernehmen`),
   damit die Herkunft „aus Ihrer Abrechnung“ an der Einheit bleibt; eine
   geaenderte gilt als von Hand eingetragen. Bis dahin
   standen Vorschlag, Warnmarke „prüfen“, „Übernehmen“, „Abrechnung
   ansehen“, die Felder, „Speichern“ und „Zum Objekt“ zugleich da, und Nico
   fand die Seite „viel zu unübersichtlich“.

   Im Lauf gibt es kein eigenes „Speichern“: gespeichert wird mit „Weiter“
   (`useVorWeiter`). Nur im Durchgang und ausserhalb des Laufs steht der
   Knopf; im Durchgang speichert „Weiter“ trotzdem mit. Leer bleibt leer, und ohne Eingabe haelt nichts „Weiter“ auf.

   Je Einheit steht seit dem 2026-11-05 der Name des Hauptmieters, nicht die
   Lage im Haus (Nico): das aktuelle Mietverhaeltnis, sonst das juengste.
   Steht die Einheit leer, bleibt es bei der Lage. Die Namen stehen in einer
   festen Spalte, damit die Felder untereinander stehen.
   =========================================================================== */

/* Der Hauptmieter der Einheit, sonst ihre Lage. Exportiert fuer den Test. */
export function mieterOderLage(e: Pick<Einheit, "bezeichnung" | "mietverhaeltnisse">): string {
  const mv = e.mietverhaeltnisse.find((m) => m.aktuell) ?? e.mietverhaeltnisse[0];
  const name = mv ? [mv.hauptmieter.vorname, mv.hauptmieter.nachname].map((x) => x.trim()).filter(Boolean).join(" ") || (mv.bezeichnung ?? "").trim() : "";
  return name || (e.bezeichnung ?? "").trim();
}

export function Flaechenfrage({
  objektId,
  einheiten,
  vorschlaege,
  mitKnopf = false,
  onErledigt,
}: {
  objektId: string;
  einheiten: string[];
  vorschlaege: Flaechenvorschlag[];
  /* Ein eigenes „Speichern“ auch im Lauf, etwa im Durchgang. */
  mitKnopf?: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const [namen, setNamen] = useState<Map<string, string>>(new Map());
  const vorschlagZu = (id: string) => vorschlaege.find((v) => v.einheit_id === id && v.beleg_id) ?? null;
  const vorbelegt = einheiten.map((id) => {
    const v = vorschlagZu(id);
    return v ? flaecheText(v.hundertstel) : "";
  });
  const [werte, setWerte] = useState<string[]>(() => vorbelegt);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    api().objekteLaden()
      .then((os) => {
        const o = os.find((x) => x.id === objektId);
        if (aktiv && o) setNamen(new Map(o.einheiten.map((e, i) => [e.id, einheitName(mieterOderLage(e), i + 1)])));
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, [objektId]);

  const name = (id: string, i: number) => namen.get(id) ?? einheitName("", i + 1);

  async function erledigt() {
    try {
      await onErledigt();
    } catch {
      setFehler("Gespeichert, aber die Prüfung ließ sich danach nicht neu laden. Laden Sie die Seite neu.");
    }
  }

  async function speichern(): Promise<boolean> {
    /* Unveraendert vorbelegte Felder gehen als Uebernahme, die uebrigen als
       Liste. Leere bleiben, wie sie sind. */
    const uebernahmen = einheiten.flatMap((id, i) => {
      const v = vorschlagZu(id);
      return v && vorbelegt[i] !== "" && (werte[i] ?? "").trim() === vorbelegt[i] ? [v] : [];
    });
    const vonHand = werte.map((w, i) => (uebernahmen.some((v) => v.einheit_id === einheiten[i]) ? "" : w));
    const liste = vonHand.some((w) => w.trim() !== "") ? listenantworten("wohnflaeche", einheiten, vonHand, name) : null;
    if (liste && "fehler" in liste) {
      setFehler(liste.fehler);
      return false;
    }
    /* Nichts eingetragen: nichts zu speichern, und kein Grund, „Weiter“
       aufzuhalten. */
    if (!liste && uebernahmen.length === 0) return true;
    setLaeuft(true);
    setFehler(null);
    try {
      for (const v of uebernahmen) {
        try {
          await api().wohnflaecheUebernehmen(v.einheit_id, v.beleg_id!);
        } catch (f: unknown) {
          /* Ueberholt: die Einheit hat inzwischen eine Flaeche. Kein Fehler,
             wie bei `Flaechenvorschlaege`. */
          if (!standUeberholt(f)) throw f;
        }
      }
      if (liste) await api().flaechenUndAnteileSetzen(objektId, { antworten: liste.antworten });
      await erledigt();
      return true;
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Wohnflächen konnten nicht gespeichert werden.");
      return false;
    } finally {
      setLaeuft(false);
    }
  }
  const imLauf = useVorWeiter(speichern, true);

  if (einheiten.length === 0) return null;
  return (
    <div>
      <p>{einheiten.length === 1 ? `Wie groß ist ${name(einheiten[0], 0)}?` : "Wie groß sind die Einheiten?"}</p>
      <ul className="mt-a2 flex flex-col gap-a2">
        {einheiten.map((id, i) => {
          const v = vorschlagZu(id);
          return (
            <li key={id} className="flex flex-wrap items-center gap-x-a3 gap-y-a1">
              <span className="w-[180px] shrink-0 font-medium">{name(id, i)}</span>
              <div className="w-[140px]">
                <Feld
                  beschriftung={`Wohnfläche ${name(id, i)}`}
                  className="[&_[data-feldkopf]]:sr-only"
                  einheit="m²"
                  inputMode="decimal"
                  value={werte[i] ?? ""}
                  disabled={laeuft}
                  onChange={(e) => {
                    const neu = e.target.value;
                    setWerte((alt) => alt.map((x, k) => (k === i ? neu : x)));
                    setFehler(null);
                  }}
                  onKeyDown={(e) => { if (e.key === "Enter") void speichern(); }}
                />
              </div>
              {v ? <Info beschriftung={`Woher stammt die Fläche für ${name(id, i)}?`} text={`Aus Ihrer Abrechnung ${datum(v.zeitraum_von)} – ${datum(v.zeitraum_bis)}.`} /> : null}
            </li>
          );
        })}
      </ul>
      {imLauf && !mitKnopf ? null : (
        <Knopf art="sekundaer" groesse="klein" className="mt-a3 px-a3 text-klein" disabled={laeuft || werte.every((w) => w.trim() === "")} onClick={() => void speichern()}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      )}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
