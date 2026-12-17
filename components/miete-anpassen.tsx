"use client";

import { useState } from "react";
import { Hinweis } from "./schale";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { Feld, Liste } from "./feld";
import { api, ApiFehler, ANLASS_TEXT, type Anpassungsanlass, type Objekt } from "@/app/anbindung";
import { betragEur, centAus } from "@/app/anbindung/format";
import { heuteOrtszeit } from "@/app/tagesgruss";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   "Miete anpassen" am Mietverhaeltnis (Issue #288, Serverhaelfte #209).

   Die Anpassung ohne Schreiben: Anlass, Stichtag und die neuen Betraege. Der
   Server haelt sie als Mietanpassung fest und setzt die Stufen ab dem
   Stichtag. Die Zustimmung des Mieters gilt seit ADR 0407 als erteilt; bis
   dahin stand danach die Frage "Hat der Mieter zugestimmt?" am Haus (ADR 0119).

   Der alte Weg bleibt: "Erhoehung ab einem Stichtag" in der Mietermaske traegt
   eine Stufe ohne Anlass ein und ist fuer das Nachtragen einer Mietgeschichte
   da. Entscheidung des Projektinhabers vom 2026-09-24.

   Das Schreiben an den Mieter entsteht hier nicht - Vorlage, Entwurf und
   Versand sind ein eigener Bereich (ADR 0111). Die Oberflaeche rechnet
   nichts: die bisherigen Betraege liest der Server am Stichtag selbst.
   =========================================================================== */

type Mv = Objekt["einheiten"][number]["mietverhaeltnisse"][number];

const ANLAESSE = Object.keys(ANLASS_TEXT) as Anpassungsanlass[];

const heute = () => heuteOrtszeit();

/* Laufend heisst: ohne Ende, oder das Ende liegt nicht vor heute. */
export function laeuftNoch(mv: Mv): boolean {
  return mv.ende === null || mv.ende >= heute();
}

/* Der Satz nach einer eingetragenen Anpassung, an einer Stelle fuer beide
   Zugaenge (Liste hier und Zeile der Einheit auf der Objektseite). Ohne den
   Satz zur Zustimmung: sie gilt als erteilt (ADR 0407). */
export function erfolgstext(name: string, anlass: Anpassungsanlass): string {
  return anlass === "mieterhoehung"
    ? `Für ${name} gilt die neue Miete ab dem Stichtag.`
    : `Für ${name} gelten die neuen Beträge ab dem Stichtag.`;
}

/* Das Formular allein, fuer die Zeile der Einheit auf der Objektseite. */
export { Formular as MietanpassungFormular };

function Formular({
  objektId,
  mv,
  onFertig,
  onAbbrechen,
  korrekturHref,
}: {
  objektId: string;
  mv: Mv;
  onFertig: (anlass: Anpassungsanlass) => void;
  onAbbrechen: () => void;
  /* Der Weg zum Mietverhaeltnis, wo die Kaltmiete ueberschrieben wird. Eine
     falsch eingetragene Miete ist keine Anpassung: als Anpassung stuende der
     falsche Betrag weiter fuer die Zeit vor dem Stichtag in Abrechnung und
     Finanzen. Die Korrektur gilt ab Vertragsbeginn (Frage des
     Projektinhabers vom 2026-09-30). */
  korrekturHref?: string;
}) {
  const [anlass, setAnlass] = useState<Anpassungsanlass | "">("");
  const [giltAb, setGiltAb] = useState("");
  const [kaltmiete, setKaltmiete] = useState("");
  const [betriebskosten, setBetriebskosten] = useState("");
  const [heizkosten, setHeizkosten] = useState("");
  const [versucht, setVersucht] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  /* Leer heisst: dieser Betrag bleibt. Eine Eingabe, die keine Zahl ist,
     ist ein Fehler und kein "bleibt". */
  const betrag = (text: string): number | null | "falsch" => {
    if (text.trim() === "") return null;
    const cent = centAus(text);
    return cent === null ? "falsch" : cent;
  };
  const km = betrag(kaltmiete);
  const bk = betrag(betriebskosten);
  const hk = betrag(heizkosten);
  const keinBetrag = km === null && bk === null && hk === null;

  const fehlerAnlass = versucht && anlass === "" ? "Wählen Sie den Anlass." : undefined;
  const fehlerDatum = versucht && giltAb === "" ? "Ab wann gelten die neuen Beträge?" : undefined;
  const fehlerKm = km === "falsch" ? "Das ist kein Betrag." : versucht && keinBetrag ? "Mindestens ein neuer Betrag." : undefined;
  const fehlerBk = bk === "falsch" ? "Das ist kein Betrag." : undefined;
  const fehlerHk = hk === "falsch" ? "Das ist kein Betrag." : undefined;

  async function eintragen() {
    setVersucht(true);
    if (anlass === "" || giltAb === "" || keinBetrag || km === "falsch" || bk === "falsch" || hk === "falsch") return;
    setLaeuft(true);
    setFehler(null);
    try {
      await api().anpassungEintragen(objektId, {
        mietverhaeltnis_id: mv.id,
        anlass,
        gilt_ab: giltAb,
        kaltmiete_neu_cent: km,
        vorauszahlung_betriebskosten_neu_cent: bk,
        vorauszahlung_heizkosten_neu_cent: hk,
      });
      onFertig(anlass);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Anpassung konnte nicht eingetragen werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a3 border-t border-beige-16 pt-a3">
      <div className="grid gap-a3 tablet:grid-cols-2">
        <Liste
          beschriftung="Anlass"
          pflicht
          moeglichkeiten={[{ wert: "", text: "Anlass wählen" }, ...ANLAESSE.map((a) => ({ wert: a, text: ANLASS_TEXT[a] }))]}
          value={anlass}
          fehler={fehlerAnlass}
          info="Der Anlass entscheidet, ob der Mieter zustimmen muss. Bei einer Erhöhung auf die ortsübliche Vergleichsmiete fragt die Software danach."
          onChange={(e) => setAnlass(e.target.value as Anpassungsanlass | "")}
        />
        <Feld
          beschriftung="Gilt ab"
          pflicht
          type="date"
          value={giltAb}
          placeholder={heute()}
          fehler={fehlerDatum}
          onChange={(e) => setGiltAb(e.target.value)}
        />
      </div>
      {korrekturHref ? (
        <p className="mt-a2 text-klein text-text/60">
          Die Miete war von Anfang an falsch eingetragen? Dann korrigieren Sie sie{" "}
          <Textverweis href={korrekturHref} className="text-klein">im Mietverhältnis</Textverweis>.
        </p>
      ) : null}
      <div className="mt-a3 grid gap-a3 tablet:grid-cols-3">
        <Feld
          beschriftung="Neue Kaltmiete"
          inputMode="decimal"
          einheit="EUR"
          placeholder="bleibt"
          value={kaltmiete}
          fehler={fehlerKm}
          hilfe={mv.kaltmiete_cent ? `Heute ${betragEur(mv.kaltmiete_cent)}` : undefined}
          onChange={(e) => setKaltmiete(e.target.value)}
        />
        <Feld
          beschriftung="Neue Betriebskosten"
          inputMode="decimal"
          einheit="EUR"
          placeholder="bleibt"
          value={betriebskosten}
          fehler={fehlerBk}
          onChange={(e) => setBetriebskosten(e.target.value)}
        />
        <Feld
          beschriftung="Neue Heizkosten"
          inputMode="decimal"
          einheit="EUR"
          placeholder="bleibt"
          value={heizkosten}
          fehler={fehlerHk}
          onChange={(e) => setHeizkosten(e.target.value)}
        />
      </div>
      <p className="mt-a2 text-klein text-text/60">
        Beträge je Monat. Leer heißt: der Betrag bleibt, wie er ist.
      </p>
      {fehler ? (
        <Hinweis art="fehler" titel="Nicht eingetragen" className="mt-a3">{fehler}</Hinweis>
      ) : null}
      {/* Wie unter jedem Formular der Objektseite (blockknoepfe): rechts,
          Abbrechen vor dem Hauptknopf. Bis zum 2026-09-30 stand hier ein
          grauer Nebenknopf links - Rückmeldung des Projektinhabers. */}
      <div className="mt-a4 pt-a4 border-t border-beige-32 flex flex-wrap items-center justify-end gap-a4">
        <Textknopf onClick={onAbbrechen} disabled={laeuft} className="font-medium">Abbrechen</Textknopf>
        <Knopf art="primaer" onClick={eintragen} disabled={laeuft}>
          {laeuft ? "Wird eingetragen …" : "Anpassung eintragen"}
        </Knopf>
      </div>
    </div>
  );
}

/**
 * Die laufenden Mietverhaeltnisse eines Hauses, je mit "Miete anpassen".
 *
 * Laufend heisst: ohne Ende, oder das Ende liegt nicht vor heute. Ein
 * beendetes Mietverhaeltnis anzupassen, waere eine Frage ohne Anlass.
 */
export function MieteAnpassen({ objekt, onEingetragen }: { objekt: Objekt; onEingetragen: () => void }) {
  const [offen, setOffen] = useState<string | null>(null);
  const [erfolg, setErfolg] = useState<string | null>(null);

  const laufende = objekt.einheiten.flatMap((e, i) => e.mietverhaeltnisse
    .filter(laeuftNoch)
    .map((mv) => ({ mv, einheitId: e.id, einheit: einheitName(e.bezeichnung, i + 1) })));
  if (laufende.length === 0) return null;

  return (
    <div className="mt-a4">
      {erfolg ? (
        <Hinweis art="erfolg" titel="Anpassung eingetragen" className="mb-a3">{erfolg}</Hinweis>
      ) : null}
      <ul className="flex flex-col gap-a3">
        {laufende.map(({ mv, einheitId, einheit }) => {
          const name = [mv.hauptmieter.vorname, mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ") || "Mietverhältnis";
          return (
            <li key={mv.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-a3">
                <span>
                  {name}<span className="text-text/60">, {einheit}</span>
                </span>
                {offen === mv.id ? null : (
                  <Textknopf onClick={() => { setOffen(mv.id); setErfolg(null); }}>Miete anpassen</Textknopf>
                )}
              </div>
              {offen === mv.id ? (
                <Formular
                  objektId={objekt.id}
                  mv={mv}
                  korrekturHref={`/objekte/${encodeURIComponent(objekt.id)}/mietverhaeltnisse?einheit=${encodeURIComponent(einheitId)}&mv=${encodeURIComponent(mv.id)}`}
                  onAbbrechen={() => setOffen(null)}
                  onFertig={(anlass) => {
                    setOffen(null);
                    setErfolg(erfolgstext(name, anlass));
                    onEingetragen();
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
