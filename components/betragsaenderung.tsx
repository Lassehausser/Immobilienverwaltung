"use client";

import { Feld, Kontrollkaestchen } from "./feld";
import type { Betragsangabe, Betragsfrage, Uebernahmeeingabe, UeberschreibbarerBetrag } from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";
import { betragsfragen, betragsspanne, eingegebeneBetraege } from "@/lib/betragsherkunft";

/* ===========================================================================
   Ein selbst eingetragener Betrag (ADR 0275, Issue #654).

   Traegt der Vermieter beim Uebernehmen eines Vertrags eine andere Kaltmiete
   oder Vorauszahlung ein, als gelesen wurde, gilt das als Berichtigung eines
   Lesefehlers, ab Vertragsbeginn. Es gibt keine Rueckfrage mehr.

   Bis zum 2026-10-05 fragte der Server mit `betrag_frage`, bevor er etwas
   anlegte: "falsch gelesen, oder seitdem erhoeht?" (ADR 0236, #567). Seit
   ADR 0275 nicht mehr. An die Stelle tritt ein Haekchen unter dem Feld:
   "Betrag hat sich seit Vertragsbeginn geaendert". Nur dann fragt die Seite
   nach dem Datum, mit "Weiß ich nicht" daneben. Der gelesene Betrag gilt dann
   ab Beginn, der eingetragene ab diesem Tag.

   Welcher Betrag ersetzt ist, entscheidet dieselbe Regel wie am Server
   (`betragsfragen` in lib/betragsherkunft.ts): gelesen, anders eingetragen,
   und kein mitbestaetigtes Schreiben aendert ihn. Auswahl, keine Rechnung.
   =========================================================================== */

/* Was am Bildschirm gewaehlt ist, je Betrag. Getrennt von der Angabe, weil
   `geaendert_ab: null` am Server "weiss ich nicht" heisst: ein gesetztes
   Haekchen ohne Tag ist noch keine Angabe. */
export type Betragsaenderung = { geaendert: boolean; tag: string; unbekannt: boolean };
export type Betragsaenderungen = Partial<Record<UeberschreibbarerBetrag, Betragsaenderung>>;

const NAME: Record<UeberschreibbarerBetrag, string> = {
  kaltmiete_cent: "Kaltmiete",
  vorauszahlung_betriebskosten_cent: "Betriebskostenvorauszahlung",
  vorauszahlung_heizkosten_cent: "Heizkostenvorauszahlung",
};

/* Heute als JJJJ-MM-TT, im Ortskalender. Nur fuer die Grenzen des
   Datumsfelds; der Server prueft die Spanne selbst. */
function heuteTag(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* Die ersetzten Betraege dieser Eingabe, mit der Spanne fuer den Tag.
   `gelesen` sind die Betraege der Lesung, je Feld, oder null. */
export function ersetzteBetraege(
  eingabe: Uebernahmeeingabe,
  gelesen: Record<UeberschreibbarerBetrag, number | null>,
  heute: string = heuteTag(),
): Betragsfrage[] {
  const mv = eingabe.mietverhaeltnis;
  if (!mv.beginn) return [];
  return betragsfragen(gelesen, eingegebeneBetraege(mv), eingabe.mietanpassungen ?? [], betragsspanne(mv.beginn, mv.ende || null, heute));
}

/* Die Wahl als Angabe, oder null: ohne Haekchen (dann ein Lesefehler) und
   solange das Haekchen ohne Tag und ohne "Weiß ich nicht" steht. */
export function alsAngabe(w: Betragsaenderung | undefined): Betragsangabe | null {
  if (!w?.geaendert) return null;
  if (w.unbekannt) return { geaendert_ab: null };
  return w.tag ? { geaendert_ab: w.tag } : null;
}

/* Die Angaben, die mitgehen: nur zu Betraegen, die jetzt ersetzt sind, und
   nur vollstaendige. Null, wenn keine. */
export function mitzuschickendeAngaben(
  ersetzt: readonly Betragsfrage[],
  wahlen: Betragsaenderungen,
): Partial<Record<UeberschreibbarerBetrag, Betragsangabe>> | null {
  const aus: Partial<Record<UeberschreibbarerBetrag, Betragsangabe>> = {};
  for (const f of ersetzt) {
    const a = alsAngabe(wahlen[f.feld]);
    if (a) aus[f.feld] = a;
  }
  return Object.keys(aus).length > 0 ? aus : null;
}

/* Was vor dem Senden fehlt: ein gesetztes Haekchen ohne Tag. */
export function betragsmaengel(ersetzt: readonly Betragsfrage[], wahlen: Betragsaenderungen): string[] {
  return ersetzt
    .filter((f) => wahlen[f.feld]?.geaendert && alsAngabe(wahlen[f.feld]) === null)
    .map((f) => `${NAME[f.feld]}: bitte eintragen, ab wann der neue Betrag gilt, oder „Weiß ich nicht“ wählen.`);
}

/* Das Haekchen unter einem ersetzten Betrag, und darunter Tag und "Weiß ich
   nicht". */
export function BetragGeaendert({
  frage,
  wahl,
  versucht,
  onWahl,
}: {
  frage: Betragsfrage;
  wahl: Betragsaenderung | undefined;
  /* Nach einem Druck auf "Uebernehmen" zeigt ein offenes Datum seinen Satz. */
  versucht: boolean;
  onWahl: (w: Betragsaenderung) => void;
}) {
  const w = wahl ?? { geaendert: false, tag: "", unbekannt: false };
  const gelesen = betragEur(frage.gelesen_cent);
  const eingetragen = betragEur(frage.eingegeben_cent);
  /* Beginnt der Vertrag heute oder spaeter, kann sich seitdem nichts
     geaendert haben; dann gibt es nur die Berichtigung. */
  if (frage.fruehestens > frage.spaetestens) return null;
  const offen = versucht && w.geaendert && alsAngabe(w) === null;
  return (
    <div className="mt-a2">
      <Kontrollkaestchen
        beschriftung="Betrag hat sich seit Vertragsbeginn geändert"
        checked={w.geaendert}
        onChange={(e) => onWahl({ ...w, geaendert: e.target.checked })}
      />
      {!w.geaendert ? (
        <p className="mt-a1 text-klein text-text/60">
          Gelesen war <span className="zahlen">{gelesen}</span>. Ohne Häkchen gilt <span className="zahlen">{eingetragen}</span> als
          richtig gelesen, ab Mietbeginn.
        </p>
      ) : (
        <div className="mt-a2 flex max-w-[20rem] flex-col">
          <Feld
            beschriftung="Geändert ab"
            type="date"
            min={frage.fruehestens}
            max={frage.spaetestens}
            disabled={w.unbekannt}
            value={w.unbekannt ? "" : w.tag}
            onChange={(e) => onWahl({ ...w, tag: e.target.value })}
            fehler={offen ? "Bitte einen Tag eintragen oder „Weiß ich nicht“ wählen." : undefined}
            hilfe={`Zwischen dem ${datum(frage.fruehestens)} und dem ${datum(frage.spaetestens)}. Bis dahin gilt ${gelesen}.`}
          />
          <Kontrollkaestchen
            beschriftung="Weiß ich nicht"
            checked={w.unbekannt}
            onChange={(e) => onWahl({ ...w, unbekannt: e.target.checked })}
          />
          {w.unbekannt ? (
            <p className="mt-a1 text-klein text-text/60">
              Dann gilt {eingetragen} vorerst ab dem {datum(frage.spaetestens)}. Die Abrechnung fragt später nach dem Tag,
              wenn er für sie zählt.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
