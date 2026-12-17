"use client";

import type { Anpassungsfeld } from "@/app/anbindung";
import { betragEur, centAus, datum } from "@/app/anbindung/format";
import { Feld, PilleImFeld, PillenArt, RahmenRot } from "./feld";
import { Grundsatz, Klarzeile } from "./klarzeile";
import { Textknopf } from "./knopf";
import type { Rahmen } from "./blattpruefer";

/* ===========================================================================
   Eine Angabe eines Anpassungsschreibens nach Regel 9 (ADR 0306, Punkt 1, 2
   und 5; Issue #1177, Punkt 2): klar gelesen und unveraendert als Zeile mit
   Haken und Stift, unsicher als Feld mit „prüfen“, nicht genannt als Satz.
   Ob eine Angabe klar ist, sagt der Server (`felder[…].klar`); hier wird
   nichts gemessen und nichts gerechnet. Fuer die Pruefung auf der Belegseite
   und fuer die Schreiben unter dem Vertrag.

   Bis zum 2026-10-23 stand jede Angabe als Feld, auf der Belegseite dazu ein
   zweites Mal als Liste, und das Blatt hatte keine Rahmen.
   =========================================================================== */

/* Zusatz hinter einer Erhoehung, die nicht auf dem Blatt steht, sondern vom
   Server aus alter und neuer Kaltmiete gerechnet ist (ADR 0437, #1422). An
   der Pruefseite des Schreibens und an der Liste unter dem Vertrag. */
export const ERHOEHUNG_GERECHNET = "gerechnet aus alter und neuer Kaltmiete";

export type Angabeart = "datum" | "betrag";

/* Die Angaben, die angewendet werden: Schluessel im Formular, Schluessel der
   Lesung (`felder`), Beschriftung. */
export const ANGABEN = [
  { form: "gilt_ab", lesung: "gilt_ab", beschriftung: "Gilt ab", art: "datum" },
  { form: "kaltmiete_cent", lesung: "kaltmiete_neu", beschriftung: "Kaltmiete je Monat", art: "betrag" },
  { form: "vorauszahlung_betriebskosten_cent", lesung: "vorauszahlung_betriebskosten_neu", beschriftung: "Vorauszahlung Betriebskosten", art: "betrag" },
  { form: "vorauszahlung_heizkosten_cent", lesung: "vorauszahlung_heizkosten_neu", beschriftung: "Vorauszahlung Heizkosten", art: "betrag" },
] as const;

/* Wie die Angabe gerade dasteht. Rein, fuer den Test. */
export function angabezustand(
  feld: Anpassungsfeld | undefined,
  text: string,
  geladen: string,
): "klar" | "pruefen" | "ohne" | "nicht_genannt" {
  const gleich = text.trim() === geladen.trim();
  if (gleich && geladen.trim() === "") return "nicht_genannt";
  if (!gleich || !feld) return "ohne";
  return feld.klar ? "klar" : "pruefen";
}

/* Die Rahmen auf dem Blatt, je Angabe mit Fundstelle. */
export function anpassungsrahmen(felder: Record<string, Anpassungsfeld> | undefined): Rahmen[] {
  if (!felder) return [];
  return ANGABEN.flatMap((a) => {
    const f = felder[a.lesung];
    return f?.fundstelle ? [{ schluessel: a.lesung, beschriftung: a.beschriftung, seite: f.fundstelle.seite, kasten: f.fundstelle.kasten, zustand: f.zustand }] : [];
  });
}

const anzeige = (art: Angabeart, text: string): string => {
  if (art === "datum") return text ? datum(text) : text;
  const c = centAus(text);
  return c === null ? text : betragEur(c);
};

export function Anpassungsangabe({
  beschriftung,
  art,
  text,
  geladen,
  feld,
  offen,
  onOeffnen,
  onText,
  pflicht = false,
  bisherCent = null,
  hilfe,
  fehler,
  onAktiv,
  aktiv = false,
}: {
  beschriftung: string;
  art: Angabeart;
  text: string;
  /* Der Wert, wie er aus dem Schreiben geladen wurde: nur unveraendert gilt
     der Lesezustand. */
  geladen: string;
  feld: Anpassungsfeld | undefined;
  /* Mit dem Stift geoeffnet, oder „Eintragen“ an einer nicht genannten. */
  offen: boolean;
  onOeffnen: () => void;
  onText: (t: string) => void;
  pflicht?: boolean;
  /* Der bisherige Betrag laut Schreiben, klein hinter dem neuen. */
  bisherCent?: number | null;
  hilfe?: string;
  /* Die Absage des Servers an diesem Feld; dann steht es immer als Feld. */
  fehler?: string;
  /* Fuer den Rahmen auf dem Blatt. */
  onAktiv?: (an: boolean) => void;
  aktiv?: boolean;
}) {
  const z = angabezustand(feld, text, geladen);
  const bisher = bisherCent !== null ? `bisher ${betragEur(bisherCent)}` : null;
  const griffe = onAktiv
    ? { onMouseEnter: () => onAktiv(true), onMouseLeave: () => onAktiv(false), onFocus: () => onAktiv(true), onBlur: () => onAktiv(false) }
    : {};
  const rand = "py-a2 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien " + (aktiv ? "bg-navy-08" : "");

  if (!offen && !fehler && z === "klar") {
    return (
      <div {...griffe} className={rand}>
        <Klarzeile beschriftung={beschriftung} wert={`${anzeige(art, text)}${bisher ? ` (${bisher})` : ""}`} bestaetigt={false} onBearbeiten={onOeffnen} />
      </div>
    );
  }
  if (!offen && !fehler && z === "nicht_genannt" && !pflicht) {
    return (
      <div {...griffe} className={rand}>
        <p className="text-klein text-text/70">
          {beschriftung}: nicht genannt{" "}
          <Textknopf className="text-klein" onClick={onOeffnen}>Eintragen</Textknopf>
        </p>
      </div>
    );
  }
  const grund = feld?.befunde.map((b) => b.text).join(" ") ?? "";
  return (
    <div {...griffe} className={rand}>
      {/* „prüfen“ als Pille im Feld, wie in der Rechnungsmaske (#1375);
          darunter nur noch der Grund. Ein schwerer Befund macht den Rahmen
          rot. */}
      <PilleImFeld.Provider value={true}>
        <PillenArt.Provider value={feld?.zustand === "nicht_gefunden" || text.trim() === "" ? "nicht_gefunden" : "pruefen"}>
          <RahmenRot.Provider value={feld?.befunde.some((b) => b.gewicht === "schwer") ?? false}>
            <Feld
              beschriftung={beschriftung}
              type={art === "datum" ? "date" : undefined}
              inputMode={art === "betrag" ? "decimal" : undefined}
              einheit={art === "betrag" ? "€" : undefined}
              pflicht={pflicht}
              value={text}
              /* Eine leere Pflichtangabe traegt „nicht gefunden“, wie in
                 der Rechnungsmaske (Pruefung zu #1375). */
              ton={z === "pruefen" || (pflicht && text.trim() === "" && !fehler) ? "pruefen" : undefined}
              fehler={fehler}
              hilfe={hilfe ?? (art === "betrag" && bisher ? `${bisher[0].toUpperCase()}${bisher.slice(1)} laut Schreiben` : undefined)}
              onChange={(e) => onText(e.target.value)}
            />
          </RahmenRot.Provider>
        </PillenArt.Provider>
      </PilleImFeld.Provider>
      {z === "pruefen" && grund ? <Grundsatz text={grund} schwer={feld?.befunde.some((b) => b.gewicht === "schwer") ?? false} /> : null}
    </div>
  );
}
