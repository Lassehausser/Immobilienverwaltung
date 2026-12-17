"use client";

import { useState } from "react";
import { Karte, Hinweis, Ueberschrift } from "@/components/schale";
import { Knopf } from "@/components/knopf";
import { api, amServer, ApiFehler } from "@/app/anbindung";

/* Einstellungen > Konto: alle Dokumente und Angaben als eine ZIP-Datei
   (Issue #1348). Was darin liegt, entscheidet der Server
   (lib/server/export.ts); hier steht nur der Knopf. Im Nachbau gibt es keine
   Ablage und kein ZIP, dort fehlt der Abschnitt. */
export function DatenHerunterladen() {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!amServer("datenHerunterladen")) return null;

  async function herunterladen() {
    setFehler(null);
    setLaeuft(true);
    try {
      const d = await api().datenHerunterladen();
      const url = URL.createObjectURL(d.datei);
      const a = document.createElement("a");
      a.href = url;
      a.download = d.dateiname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Ihre Daten ließen sich nicht herunterladen.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <section className="mt-a5">
      <Ueberschrift titel="Ihre Daten" rang={3} />
      <Karte className="mt-a3">
        <p className="text-klein">
          Alle Dokumente, so wie Sie sie hochgeladen haben, je Objekt und Jahr in einem Ordner. Dazu Ihre
          Angaben zu Objekten, Einheiten, Mietern, Darlehen und Rechnungen. Alles in einer ZIP-Datei.
        </p>
        {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}
        <div className="mt-a4 flex justify-end">
          <Knopf art="sekundaer" onClick={() => void herunterladen()} disabled={laeuft}>
            {laeuft ? "Wird zusammengestellt …" : "Daten herunterladen"}
          </Knopf>
        </div>
      </Karte>
    </section>
  );
}
