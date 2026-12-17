"use client";

import { useState } from "react";
import { api, ApiFehler, type Archiveintrag, type Beleg, type Dokumentgruppe } from "@/app/anbindung";
import { datum } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { Knopf, Textverweis } from "./knopf";

/* ===========================================================================
   Das Archiv (ADR 0227, Issue #495): Mieterhoehungsschreiben ohne Wirkung
   und fruehere Vertraege, gruppiert nach Dokumentgruppe.

   **Nirgends "abgelegt" fuer das, was die Software tut.** Am Eintrag steht
   der Satz des Servers (`archivsatz`): "Von der Software eingeordnet, nicht
   von Ihnen geprueft: ..." oder "Von Ihnen archiviert." Dazu, was gelesen
   wurde: Anschrift, Empfaenger, Datum. Einem Mieter oder Mietverhaeltnis ist
   nichts zugeordnet, und hier wird auch nichts zugeordnet.

   Jeder Eintrag laesst sich zurueckholen. Danach ordnet die Software ihn nie
   wieder von selbst ein. Beim frueheren Vertrag nennt die Antwort einen
   Hinweis: der Auszug ist beim Uebernehmen wieder anzugeben.
   =========================================================================== */

const GRUPPE: Record<Dokumentgruppe, string> = {
  mietvertrag: "Mietverträge",
  mietschreiben: "Mietschreiben",
  rechnung: "Rechnungen",
  betriebskostenabrechnung: "Betriebskostenabrechnungen",
  sonstiges: "Sonstiges",
};
const REIHENFOLGE: Dokumentgruppe[] = ["mietvertrag", "mietschreiben", "rechnung", "betriebskostenabrechnung", "sonstiges"];

function anschriftText(e: Archiveintrag): string | null {
  const a = e.anschrift;
  const zeile = [[a.strasse, a.hausnummer].filter(Boolean).join(" "), [a.plz, a.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return zeile || null;
}

export function Archivliste({
  eintraege,
  belege,
  onZurueckgeholt,
}: {
  eintraege: readonly Archiveintrag[];
  /* Fuer den Namen des Dokuments. */
  belege: readonly Beleg[];
  /* Nach dem Zurueckholen: die Seite laedt Liste und Archiv neu. */
  onZurueckgeholt: (satz: string) => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  async function zurueckholen(e: Archiveintrag) {
    setLaeuft(e.beleg_id);
    setFehler(null);
    try {
      const r = await api().zurueckholen(e.beleg_id);
      const name = belege.find((b) => b.id === e.beleg_id)?.name ?? "Das Dokument";
      await onZurueckgeholt(
        `${name} ist zurückgeholt und wieder offen. Die Software ordnet es nicht mehr von selbst ein.`
        + (r.hinweis ? ` ${r.hinweis}` : ""),
      );
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Das Dokument konnte nicht zurückgeholt werden.");
    } finally {
      setLaeuft(null);
    }
  }

  if (eintraege.length === 0) {
    return <p className="mt-a4 text-klein text-text/60">Im Archiv liegt nichts.</p>;
  }

  return (
    <div className="mt-a4 flex flex-col gap-a5">
      {fehler ? <Hinweis art="fehler" titel="Nicht zurückgeholt">{fehler}</Hinweis> : null}
      {REIHENFOLGE.filter((g) => eintraege.some((e) => e.dokumentgruppe === g)).map((g) => (
        <section key={g}>
          <h2 className="mb-a2 text-h3">{GRUPPE[g]}</h2>
          <ul className="divide-y divide-beige-32 border-y border-beige-32">
            {eintraege.filter((e) => e.dokumentgruppe === g).map((e) => {
              const beleg = belege.find((b) => b.id === e.beleg_id);
              const anschrift = anschriftText(e);
              return (
                <li key={e.beleg_id} className="flex flex-wrap items-start justify-between gap-a3 py-a3">
                  <div className="min-w-0">
                    <Textverweis href={`/dokumente/${encodeURIComponent(e.beleg_id)}`} className="font-medium">
                      {beleg?.name ?? "Dokument"}
                    </Textverweis>
                    <p className="mt-a1 text-klein">{e.archivsatz}</p>
                    <p className="mt-a1 text-klein text-text/60">
                      {[anschrift, e.empfaenger.length ? e.empfaenger.join(", ") : null, e.datum ? datum(e.datum) : null]
                        .filter(Boolean).join(" · ") || "Nichts weiter gelesen."}
                    </p>
                  </div>
                  <Knopf art="sekundaer" groesse="klein" disabled={laeuft !== null} onClick={() => void zurueckholen(e)}>
                    {laeuft === e.beleg_id ? "Wird zurückgeholt …" : "Zurückholen"}
                  </Knopf>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
