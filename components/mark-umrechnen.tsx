"use client";

import { betrag, betragEur, centAus } from "@/app/anbindung/format";
import { Textknopf } from "./knopf";

/* ===========================================================================
   Ein Betrag aus einem Vertrag in Mark (ADR 0343, Issue #907).

   Der Server liest den Betrag nicht als Euro; das Feld bleibt leer, und er
   schickt die Umrechnung zum amtlichen Kurs als Vorschlag (`rechnerisch`)
   neben dem, was auf dem Blatt stand (`aus_dm_pfennig`). Hier steht am Feld
   „Vertrag in DM“ und ein Knopf, der die Umrechnung eintraegt. **Am Knopf
   immer die Mark-Zahl**: steht der Vorschlag in einer verrutschten Zeile,
   sieht der Vermieter nur so, dass er nicht zum Feld gehoert (Lasse in #907,
   gemessen an Haus D). Eingetragen wird nur mit dem Klick, nie von selbst
   (ADR 0084). Die Oberflaeche rechnet nicht um; beide Zahlen kommen vom
   Server.

   **„Vertrag in DM“ steht auch ohne Vorschlag, wo ein Betrag ist**
   (Nachpruefung #907; wo genau, sagt `zeigtMarkhinweis`): der
   Server schickt keinen, wenn das Zeichen nicht an der Zahl steht oder eine
   Probe den Betrag verwirft (lib/server/vertragsvorschlag.ts, ADR 0343
   Punkt 2). Der Hinweis haengt dann am Vertrag (`felder.waehrung`), nicht am
   Vorschlag; nur der Knopf braucht ihn. ADR 0343, Folgen: „Der Hinweis zur
   Mark haengt an den Betragsfeldern“.

   PLATZHALTER fuer die Saetze: Wortlaut offen, Meldungsdurchsicht.
   =========================================================================== */

export type Markvorschlag = { pfennig: number; cent: number };

/* Der Vorschlag aus einem Feld oder einer Sache, oder null. */
export function markvorschlag(f: { rechnerisch?: number | null; aus_dm_pfennig?: number | null } | null | undefined): Markvorschlag | null {
  if (!f || f.aus_dm_pfennig == null || f.rechnerisch == null) return null;
  return { pfennig: f.aus_dm_pfennig, cent: f.rechnerisch };
}

/* Der Text, der nach dem Klick im Feld steht: Euro mit Komma, wie getippt. */
export function alsEingabe(cent: number): string {
  return betrag(cent);
}

/* Steht der Vertrag in Mark? Dasselbe Feld wie der Kasten oben auf der
   Pruefseite und `vertragOhneBlick`. */
export function vertragInMark(felder: { waehrung?: { wert?: unknown } | null } | null | undefined): boolean {
  return felder?.waehrung?.wert === "DM";
}

/* Die Betragsfelder, an denen der Hinweis „Vertrag in DM“ steht (ADR 0343,
   Punkt 1). Die Kaution hat ihren eigenen Satz, die Sachen ihre Liste. */
export const MARKFELDER = ["kaltmiete_cent", "vorauszahlung_betriebskosten_cent", "vorauszahlung_heizkosten_cent"] as const;

type Markquelle = { rechnerisch?: number | null; aus_dm_pfennig?: number | null };

/* Wo „Vertrag in DM“ steht (Entscheidung von Nico vom 2026-10-15, #907):
   nur dort, wo ein Betrag ist. An der Kaltmiete immer, wie der Hinweis des
   Servers (`markbefund`, lib/beleg/pruefung.ts). Sonst an einem Feld mit
   Umrechnungsvorschlag oder gelesenem Betrag - ein Wert oder eine Stelle auf
   dem Blatt -, ebenso an einer Sache. **Nur, was gelesen ist** (Nico am
   2026-10-15, Pruefrunde 2): ein selbst getippter Betrag, auch „0,00“, macht
   keinen Hinweis. Ein leeres Feld, zu dem nichts auf dem Blatt steht (keine
   Heizkostenvorauszahlung), und eine Sache ohne Betrag, die zum Vermerk wird
   und nichts Gelesenes hat, bekommen keinen. Rein. */
export type Markort =
  | { art: "feld"; name: string; feld: (Markquelle & { wert?: unknown; fundstelle?: unknown }) | null | undefined }
  | { art: "sache"; mark: Markvorschlag | null | undefined; fundstelle?: unknown; gelesen_cent?: number | null };
export function zeigtMarkhinweis(inMark: boolean, ort: Markort): boolean {
  if (!inMark) return false;
  if (ort.art === "sache") return Boolean(ort.mark) || (ort.gelesen_cent ?? null) !== null || (ort.fundstelle ?? null) !== null;
  if (!(MARKFELDER as readonly string[]).includes(ort.name)) return false;
  if (ort.name === "kaltmiete_cent") return true;
  const f = ort.feld;
  if (!f) return false;
  return markvorschlag(f) !== null || f.aus_dm_pfennig != null
    || (f.wert !== null && f.wert !== undefined && f.wert !== "") || (f.fundstelle ?? null) !== null;
}

/* Der Satz im Kasten oben auf der Pruefseite. „An jedem Betrag steht die
   Umrechnung“ stimmte nur, wenn der Server sie schickt; ohne Vorschlag bleibt
   der erste Satz allein. PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */
/* Seit dem 2026-10-27 sagt der Satz, was geschehen ist und was zu tun ist
   (Nico: „Ich will, dass man besser versteht, dass wir automatisch
   umgerechnet haben und der User dann entweder unseren Betrag nimmt oder
   seinen eigenen Wert einträgt“). Vorher: „Mietbeträge in Mark werden nicht
   als Euro übernommen. Wo am Betrag die Umrechnung zum amtlichen Kurs steht,
   trägt ein Klick sie ein.“ Der Satz ist ein Sprung zum Feld (`markziel`). */
export function markkastentext(v: { felder: Readonly<Record<string, Markquelle | undefined>>; mietsachen?: readonly Markquelle[] | null }): string {
  const mitVorschlag = MARKFELDER.some((n) => markvorschlag(v.felder[n]) !== null)
    || (v.mietsachen ?? []).some((m) => markvorschlag(m) !== null);
  return mitVorschlag
    ? "Wir haben die Mietbeträge zum amtlichen Kurs in Euro umgerechnet. Übernehmen Sie die Umrechnung am Betrag oder tragen Sie Ihren eigenen Betrag ein."
    : "Mietbeträge in Mark werden nicht als Euro übernommen. Tragen Sie die Beträge in Euro ein.";
}

/* Wohin der Satz im Kasten springt: zum ersten Betragsfeld mit Umrechnung,
   sonst zur Kaltmiete, an der der Hinweis immer steht (`zeigtMarkhinweis`).
   Rein. */
export function markziel(felder: Readonly<Record<string, Markquelle | undefined>>): (typeof MARKFELDER)[number] {
  return MARKFELDER.find((n) => markvorschlag(felder[n]) !== null) ?? "kaltmiete_cent";
}

export function MarkUmrechnen({
  vorschlag,
  inMark = false,
  eingetragen,
  onUebernehmen,
}: {
  vorschlag: Markvorschlag | null | undefined;
  /* Der Vertrag steht in Mark: dann steht der Hinweis auch ohne Vorschlag. */
  inMark?: boolean;
  /* Was gerade im Feld steht. */
  eingetragen: string;
  onUebernehmen: (text: string) => void;
}) {
  if (!vorschlag && !inMark) return null;
  const text = vorschlag ? alsEingabe(vorschlag.cent) : "";
  return (
    <div className="mt-a2 flex flex-col items-start gap-a1">
      <p className="text-klein text-taupe">Vertrag in DM</p>
      {vorschlag && centAus(eingetragen) !== vorschlag.cent ? (
        <Textknopf className="text-klein" onClick={() => onUebernehmen(text)}>
          {betrag(vorschlag.pfennig)} DM → {betragEur(vorschlag.cent)} übernehmen
        </Textknopf>
      ) : null}
    </div>
  );
}
