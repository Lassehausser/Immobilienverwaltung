"use client";

import Link from "next/link";
import type { Abrechnung, Objekt, OffenePunkteJeObjekt } from "@/app/anbindung";
import type { Serverhindernis } from "@/lib/vertrag";
import { abrechnungsjahr, anzahl, betragEur, datum } from "@/app/anbindung/format";
import { objektTitel } from "@/app/texte/objektwahl";
import { ALLES_GEPRUEFT, NICHTS_FEHLT, NICHTS_OFFEN, ZU_TUN, jahrLaeuft, weitere } from "@/app/texte/objektkarte";
import { IconBeleg, IconDreieck, IconEuro, IconHaken, IconKalender, IconPerson, IconPfeilRechts } from "@/components/icons";

/* ===========================================================================
   Die Karte je Haus in der Objektliste (#1168, Entwurf mit Nico am
   2026-10-30, Mischung aus J5 und J6).

   Ist fuer das faellige Abrechnungsjahr etwas offen: oben im Marineblau
   Name, Ort und die Kaltmiete je Monat, darunter „Zu tun“ als kurze Zeilen
   je Art mit der Zahl der Faelle, unten die Frist. Ist nichts offen, steht
   dort statt der Zeilen eine ruhige Zeile „Alles geprueft“.

   Seit dem 2026-11-05 steht die Kaltmiete immer im Kopf (Lasse): bis dahin
   wanderte sie bei „Alles geprueft“ nach unten, und der Haken stand gross
   im Kopf, lauter als jeder offene Punkt.

   Was offen ist, kommt vom Server (`offenePunkteLesen`, ADR 0273), dieselbe
   Pruefung wie die Abrechnung. Die Karte zaehlt keine Belege mehr selbst;
   sie stellt die Punkte nur nach Art zusammen. Die Frist kommt von der
   Abrechnung (`frist_ende`, Issue #491). Gerechnet wird nichts.
   =========================================================================== */

/** Hoechstens so viele Zeilen unter „Zu tun“; der Rest als „und N weitere“. */
const ZEILEN = 3;

const BELEGARTEN: ReadonlySet<Serverhindernis["art"]> = new Set([
  "beleg_ungeprueft", "keine_rechnung", "rechnung_fehlt", "externe_ohne_betraege", "verbrauch_ohne_mengen",
]);
const GELDARTEN: ReadonlySet<Serverhindernis["art"]> = new Set([
  "keine_vorauszahlung", "vorauszahlung_geleistet_offen", "vorauszahlung_stichtag_offen", "bisheriger_betrag_offen", "zahlungsangabe_fehlt",
]);
const PERSONENARTEN: ReadonlySet<Serverhindernis["art"]> = new Set([
  "kein_mietverhaeltnis", "mietverhaeltnis_ungeprueft", "auszug_vorlaeufig", "keine_personenzahl", "personenzahl_bestaetigen",
]);

/* Wodurch zwei Punkte derselbe Fall sind: ein Beleg oder ein
   Mietverhaeltnis zaehlt einmal, auch wenn der Server ihn je Zeile nennt. */
function fall(h: Serverhindernis): string {
  if ("mietverhaeltnis" in h && typeof h.mietverhaeltnis === "string") return `mv:${h.mietverhaeltnis}`;
  if ("beleg" in h && typeof h.beleg === "string") return `beleg:${h.beleg}`;
  return JSON.stringify(h);
}

/* Ob ein Punkt Faelle hat, die sich zaehlen lassen: ein Beleg oder ein
   Mietverhaeltnis. „Noch keine geprüfte Rechnung“ ist ein Punkt fuer das
   ganze Haus; eine „1“ daneben zaehlte nichts (Nachpruefung 2026-10-30). */
function zaehlbar(h: Serverhindernis): boolean {
  return ("mietverhaeltnis" in h && typeof h.mietverhaeltnis === "string") || ("beleg" in h && typeof h.beleg === "string");
}

/** Die Zeilen unter „Zu tun“: je Text eine, in der Reihenfolge des Servers.
    `faelle` ist null, wo es nichts zu zaehlen gibt. */
export function zuTun(hindernisse: readonly Serverhindernis[]): { text: string; art: Serverhindernis["art"]; faelle: number | null }[] {
  const zeilen = new Map<string, { art: Serverhindernis["art"]; faelle: Set<string>; zaehlbar: boolean }>();
  for (const h of hindernisse) {
    const text = ZU_TUN[h.art];
    const z = zeilen.get(text) ?? { art: h.art, faelle: new Set<string>(), zaehlbar: zaehlbar(h) };
    z.faelle.add(fall(h));
    z.zaehlbar = z.zaehlbar || zaehlbar(h);
    zeilen.set(text, z);
  }
  return [...zeilen].map(([text, z]) => ({ text, art: z.art, faelle: z.zaehlbar ? z.faelle.size : null }));
}

function Zeichen({ art }: { art: Serverhindernis["art"] }) {
  const Icon = BELEGARTEN.has(art) ? IconBeleg : GELDARTEN.has(art) ? IconEuro : PERSONENARTEN.has(art) ? IconPerson : IconDreieck;
  return (
    <span aria-hidden="true" className="grid size-[32px] shrink-0 place-items-center rounded-full bg-red-08 text-red">
      <Icon groesse={16} />
    </span>
  );
}

export function Objektkarte({
  objekt,
  kaltmieteCent,
  punkte,
  abrechnung,
  anker,
}: {
  objekt: Objekt;
  /** Kaltmiete je Monat vom Server; `undefined`, solange sie fehlt. */
  kaltmieteCent: number | undefined;
  /** Die offenen Punkte des faelligen Jahres; `undefined`, wenn der Server nichts geschickt hat. */
  punkte: OffenePunkteJeObjekt | undefined;
  /** Die Abrechnung zum Zeitraum von `punkte`, fuer Name und Frist. */
  abrechnung: Abrechnung | undefined;
  anker?: string;
}) {
  const zeilen = punkte ? zuTun(punkte.hindernisse) : [];
  const allesGeprueft = punkte !== undefined && zeilen.length === 0;
  const jahrName = abrechnung ? abrechnungsjahr(abrechnung) : punkte ? String(punkte.jahr) : null;
  const frist = abrechnung?.frist_ende ? `bis ${datum(abrechnung.frist_ende)}` : null;
  const miete = kaltmieteCent === undefined ? "–" : betragEur(kaltmieteCent);
  const ort = `${objekt.plz} ${objekt.ort}`.trim() || "Ort fehlt";

  return (
    <li data-tour={anker}>
      <Link
        href={`/objekte/${encodeURIComponent(objekt.id)}`}
        className="objektkarte glas glas-hebt group flex h-full flex-col overflow-hidden rounded-[var(--radius-behaelter)] uebergang-bedien"
      >
        <div className="glas-held-kopf px-a4 pb-a4 pt-a3 text-white">
          <div className="flex items-start justify-between gap-a2">
            <div className="min-w-0">
              <h3 className="min-w-0 text-h3 line-clamp-2 hyphens-auto break-words">{objektTitel(objekt)}</h3>
              <p className="mt-[2px] text-klein text-white/65">{ort}</p>
            </div>
            <IconPfeilRechts
              groesse={20}
              className="mt-[2px] shrink-0 text-white/60 uebergang-bedien group-hover:translate-x-[2px] group-hover:text-white"
            />
          </div>
          <p className="mt-a4 text-klein text-white/65">Kaltmiete je Monat</p>
          <p className="zahlen mt-[2px] text-h2 font-semibold leading-tight">{miete}</p>
        </div>

            {/* Im laufenden Jahr laesst der Server die Punkte an Belegen
                weg, die Rechnungen kommen erst noch (`nurOffene`). Dann
                heisst es „Nichts offen“, nicht „Alles geprueft“
                (Pruefung zu #1168). */}
            {allesGeprueft ? (
              <div className="flex items-center gap-a3 px-a4 py-a3">
                <span aria-hidden="true" className="grid size-[32px] shrink-0 place-items-center rounded-full bg-green-08 text-green">
                  <IconHaken groesse={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block">{punkte?.laufend ? NICHTS_OFFEN : ALLES_GEPRUEFT}</span>
                  <span className="block text-klein text-text/60">
                    {punkte?.laufend ? jahrLaeuft(datum(punkte.zeitraum.bis)) : NICHTS_FEHLT}
                  </span>
                </span>
              </div>
            ) : null}
            {zeilen.length > 0 ? (
              <ul className="px-a4 pt-a2">
                {zeilen.slice(0, ZEILEN).map((z, i) => (
                  <li key={z.text} className={`flex items-center gap-a3 py-a2 ${i > 0 ? "border-t border-beige-16" : ""}`}>
                    <Zeichen art={z.art} />
                    <span className="min-w-0 flex-1 truncate" title={z.text}>{z.text}</span>
                    {z.faelle !== null ? (
                      <span className="zahlen grid h-[22px] min-w-[22px] place-items-center rounded-full bg-red-08 px-a2 text-klein font-medium text-red">
                        {anzahl(z.faelle)}
                      </span>
                    ) : null}
                  </li>
                ))}
                {zeilen.length > ZEILEN ? (
                  <li className="border-t border-beige-16 py-a2 text-klein text-text/60">
                    {weitere(zeilen.slice(ZEILEN).length)}
                  </li>
                ) : null}
              </ul>
            ) : null}
            {jahrName ? (
              <p className="mt-auto flex items-center justify-between gap-a2 border-t border-beige-16 px-a4 py-a3 text-klein">
                <span className="flex items-center gap-a2 text-text/60">
                  <IconKalender groesse={16} />
                  {`Abrechnung ${jahrName}`}
                </span>
                {frist ? <span className={`zahlen font-medium ${abrechnung?.frist_abgelaufen ? "text-red" : ""}`}>{frist}</span> : null}
              </p>
            ) : null}
      </Link>
    </li>
  );
}
