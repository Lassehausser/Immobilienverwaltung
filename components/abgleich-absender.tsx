"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiFehler } from "@/app/anbindung";
import { anzahl } from "@/app/anbindung/format";
import type { Namensabgleich, Namensrolle } from "@/lib/vertrag";
import { Hinweis } from "./schale";
import { useFenster } from "./fenster";
import { Knopf, Textverweis } from "./knopf";
import { Radio, Radiogruppe } from "./auswahl";

/* ===========================================================================
   Die Abrechnung nennt einen anderen Absender als das Profil.

   Seit dem 2026-10-02 ein Fenster in der Mitte statt eines Kastens ueber der
   Karte, nach ADR 0251: ein Widerspruch zu dem, was der Vermieter selbst
   angegeben hat, ist eine Frage an ihn. Gegenstueck zum Fenster beim Vermieter
   des Mietvertrags (components/abgleich-vermieter.tsx).

   Seit dem 2026-10-30 dieselben fuenf Rollen wie beim Vertrag (ADR 0389,
   #918; Lasse, Frage 33), und die Antwort gilt je Absender fuer alle
   Abrechnungen, nicht mehr je Dokument. „Jemand anderes“ legt diese und alle
   offenen Abrechnungen desselben Absenders ins Archiv; das tut der Server.
   Kein Fenster aendert die Profildaten (ADR 0389, Lasse, Frage 15): das
   Profilformular, das bis dahin unter „Das bin ich oder meine Gesellschaft“
   stand, ist weg, und „Jemand schreibt fuer mich“ heisst jetzt „Meine
   Hausverwaltung“ (Lasse fand den alten Satz nichtssagend).

   Dazu, wie bisher, der Messdienst: dann ist es keine eigene Abrechnung,
   sondern eine Rechnung, und die Art wird bestaetigt (ADR 0234).
   =========================================================================== */

/* Die fuenf Rollen, mit Woertern fuer die Abrechnung (Nico, 2026-10-30). Die
   Reihenfolge ist die des Vertrags. */
export const ABSENDERROLLEN: { wert: Namensrolle; titel: string; hilfe: string }[] = [
  { wert: "bin_ich", titel: "Das bin ich oder meine Gesellschaft", hilfe: "Nur anders geschrieben. Ihr Profil bleibt, wie es ist." },
  { wert: "vertrete_ich", titel: "Ich vertrete den Vermieter", hilfe: "Sie handeln für ihn, etwa als Bevollmächtigter." },
  { wert: "hausverwaltung", titel: "Meine Hausverwaltung", hilfe: "Sie rechnet für Sie ab." },
  { wert: "frueherer_eigentuemer", titel: "Ein früherer Eigentümer", hilfe: "Die Abrechnung stammt aus der Zeit vor Ihnen." },
  { wert: "fremd", titel: "Jemand anderes, nicht meine Abrechnung", hilfe: "Diese und alle offenen Abrechnungen dieses Absenders gehen ins Archiv." },
];

export type Absenderantwort = Namensrolle | "messdienst";

/* Was nach „Jemand anderes“ unten eingeblendet wird: wie viele Abrechnungen
   jetzt im Archiv liegen, gezaehlt vom Server. */
export function archiviertSatz(n: number): string {
  if (n <= 1) return "Die Abrechnung liegt jetzt im Archiv.";
  return `${anzahl(n)} Abrechnungen dieses Absenders liegen jetzt im Archiv.`;
}

export function AbgleichAbsender({
  belegId,
  absender,
  abgleich,
  befundSchluessel,
  onSchliessen,
  onBeantwortet,
  onArtGeaendert,
}: {
  belegId: string;
  absender: string;
  /* Was der Server verglichen hat: Profilname und eine Vorbelegung aus der
     Liste bekannter Namen (ADR 0389). Null bei einer aelteren Lesung. */
  abgleich: Namensabgleich | null;
  /* Der Schluessel des Hinweises `abrechnung_anderer_absender`, an dem die
     Antwort geht. Fehlt er (aeltere Lesung), haelt nur die Karte sie. */
  befundSchluessel?: string | null;
  /* „Später“: das Fenster geht, sonst nichts. */
  onSchliessen: () => void;
  /* Nach einer gespeicherten Rolle. Sie gilt fuer alle Abrechnungen dieses
     Absenders; die Seite holt deshalb alle Vorschlaege neu. `archiviert`:
     wie viele nach „Jemand anderes“ im Archiv liegen. */
  onBeantwortet: (rolle: Namensrolle, archiviert: number) => void | Promise<void>;
  /* Nach „Der Messdienst“: die Art ist bestaetigt, die Seite laedt neu. */
  onArtGeaendert: () => void | Promise<void>;
}) {
  const [antwort, setAntwort] = useState<Absenderantwort | "">(abgleich?.vorbelegung?.rolle ?? "");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ onEscape: laeuft ? null : onSchliessen });

  async function weiter() {
    if (antwort === "") return;
    setLaeuft(true);
    setFehler(null);
    try {
      if (antwort === "messdienst") {
        await api().artBestaetigen(belegId, "messdienstabrechnung", false);
        await onArtGeaendert();
        return;
      }
      let archiviert = 0;
      if (befundSchluessel) {
        const r = await api().hinweisBeantworten(belegId, { schluessel: befundSchluessel, antwort });
        archiviert = r.abrechnungen_archiviert?.length ?? 0;
      }
      await onBeantwortet(antwort, archiviert);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort wurde nicht gespeichert.");
      setLaeuft(false);
    }
  }

  return createPortal(
    /* Ueber ein Portal am <body>, wie die anderen Fenster: die Karte hat einen
       Weichzeichner und waere sonst der Rahmen fuer `fixed`. */
    <div
      ref={ref}
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        /* Ohne Feld mit autoFocus nimmt die Karte selbst den Fokus
           (components/fenster.ts); ohne Ring, sie ist kein Bedienelement. */
        tabIndex={-1}
        className="outline-none w-[560px] max-w-full max-h-full overflow-y-auto bg-[var(--glas-schwebend)] backdrop-blur-2xl backdrop-saturate-150 border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)]"
      >
        <h2 id={titelId} className="text-h3">Uns ist etwas aufgefallen</h2>
        <p className="mt-a2 text-fliess text-text/70">
          In der Abrechnung steht als Absender <strong className="text-text">{absender}</strong>
          {abgleich?.profilname ? (
            <>
              , in Ihrem Profil steht <strong className="text-text">{abgleich.profilname}</strong>
            </>
          ) : null}
          .
        </p>
        {abgleich?.vorbelegung ? (
          <p className="mt-a2 text-klein text-text/60">
            Ähnlich wie „{abgleich.vorbelegung.name}“, den Sie schon kennen. Die Wahl dazu ist vorbelegt.
          </p>
        ) : null}

        <Radiogruppe beschriftung="Wer hat die Abrechnung geschickt?" rahmen spalten={1} className="mt-a5">
          {ABSENDERROLLEN.map((r) => (
            <Radio key={r.wert} name={titelId} wert={r.wert} gewaehlt={antwort} titel={r.titel} hilfe={r.hilfe} rahmen onWaehlen={setAntwort} />
          ))}
          <Radio
            name={titelId}
            wert="messdienst"
            gewaehlt={antwort}
            titel="Der Messdienst"
            hilfe="Dann ist es eine Messdienstabrechnung und gehört zu den Rechnungen."
            rahmen
            onWaehlen={setAntwort}
          />
        </Radiogruppe>

        <p className="mt-a3 text-klein text-text/60">
          Ihre Antwort gilt für alle Abrechnungen dieses Absenders. Stimmen Ihre Profildaten nicht?{" "}
          <Textverweis href="/einstellungen/konto" className="text-klein">Profildaten öffnen</Textverweis>
        </p>

        {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}

        <div className="mt-a5 flex flex-wrap justify-end gap-a3">
          <Knopf art="still" onClick={onSchliessen} disabled={laeuft}>Später</Knopf>
          <Knopf art="primaer" onClick={() => void weiter()} disabled={laeuft || antwort === ""}>
            {laeuft ? "Wird gespeichert …"
              : antwort === "messdienst" ? "Als Messdienstabrechnung einordnen"
                : antwort === "fremd" ? "Ins Archiv legen"
                  : "Weiter prüfen"}
          </Knopf>
        </div>
      </div>
    </div>,
    document.body,
  );
}
