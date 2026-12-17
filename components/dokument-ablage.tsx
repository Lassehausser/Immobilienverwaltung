"use client";

import { useRef, useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { useLesevorgang } from "./lesevorgang";
import { Hinweis } from "./schale";
import { VollDokument } from "./icons";
import { ohneKopie, schonErledigt } from "./upload";
import { ABLAGE_SATZ } from "@/app/texte/objekt-anlegen";

/* ===========================================================================
   Dokumente direkt auf der Seite "Dokumente" ablegen (Nico 2026-10-16, wie
   im Film der Ankunft): zieht der Vermieter eine Datei ueber die Tabelle,
   wird genau sie zur Ablage - sie tritt unscharf zurueck, darueber eine
   Scheibe mit blauem, gestricheltem Rand in ihrer Groesse. Schalter und
   Suche darueber bleiben stehen (Nico: nur der Bereich der Tabelle). Laesst er los, geht jede Datei
   denselben Weg wie ueber "Dokument hochladen" (components/upload.tsx,
   `Ablageflaeche`): `belegHochladen` ohne Art, hoechstens drei zugleich,
   dann liest der Lesevorgang (`lies`), und die Leseleiste unten sagt, was
   laeuft. Danach laedt die Liste neu; die neuen Zeilen stehen oben mit
   "wird gelesen".

   Pruefungen von Typ und Groesse macht der Server, wie bei der Ablageflaeche;
   seine Absage steht je Datei ueber der Liste.
   =========================================================================== */

const GLEICHZEITIG = 3;

export function DokumentAblage({
  objektId,
  onHochgeladen,
  className = "",
  children,
}: {
  className?: string;
  /* Ist oben ein Objekt gewaehlt, haengen die Dokumente gleich daran. */
  objektId?: string;
  onHochgeladen: () => void;
  children: React.ReactNode;
}) {
  const { lies } = useLesevorgang();
  const [ueber, setUeber] = useState(false);
  /* dragenter und dragleave feuern auch beim Wechsel zwischen Kindern; erst
     bei null ist die Datei wirklich draussen. */
  const tiefe = useRef(0);
  const [laden, setLaden] = useState<{ fertig: number; gesamt: number } | null>(null);
  const [absagen, setAbsagen] = useState<string[]>([]);
  /* Wie viele der abgelegten Dateien schon vorlagen (ADR 0425): die Kopien
     sind entfernt, die Liste zeigt das vorhandene Dokument. */
  const [schonDa, setSchonDa] = useState(0);

  const mitDatei = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  async function ablegen(liste: File[]) {
    if (liste.length === 0) return;
    setAbsagen([]);
    setSchonDa(0);
    let naechste = 0;
    let fertig = 0;
    setLaden({ fertig: 0, gesamt: liste.length });
    const arbeiter = async () => {
      while (naechste < liste.length) {
        const datei = liste[naechste++];
        try {
          const ohne = await ohneKopie(await api().belegHochladen(datei, undefined, objektId));
          if (ohne.schonDa) setSchonDa((n) => n + 1);
          /* Ein schon geprueftes Exemplar wird nicht noch einmal gelesen. */
          if (!(ohne.schonDa && schonErledigt(ohne.schonDa.vorhanden))) {
            lies([ohne.angenommen.beleg_id], { pdf: datei.name.toLowerCase().endsWith(".pdf"), name: datei.name });
          }
        } catch (e) {
          const grund = e instanceof ApiFehler ? e.message : "Die Datei konnte nicht hochgeladen werden.";
          setAbsagen((a) => [...a, `${datei.name}: ${grund}`]);
        } finally {
          fertig += 1;
          setLaden({ fertig, gesamt: liste.length });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(GLEICHZEITIG, liste.length) }, arbeiter));
    setLaden(null);
    onHochgeladen();
  }

  const offen = ueber || laden !== null;

  return (
    <div
      className={className}
      onDragEnter={(e) => {
        if (!mitDatei(e)) return;
        e.preventDefault();
        tiefe.current += 1;
        setUeber(true);
      }}
      onDragOver={(e) => {
        if (!mitDatei(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!mitDatei(e)) return;
        tiefe.current = Math.max(0, tiefe.current - 1);
        if (tiefe.current === 0) setUeber(false);
      }}
      onDrop={(e) => {
        if (!mitDatei(e)) return;
        e.preventDefault();
        tiefe.current = 0;
        setUeber(false);
        void ablegen(Array.from(e.dataTransfer.files));
      }}
    >
      {absagen.length > 0 ? (
        <Hinweis art="fehler" titel={absagen.length === 1 ? "Eine Datei nicht hochgeladen" : `${absagen.length} Dateien nicht hochgeladen`} className="mb-a4">
          {absagen.map((satz) => (
            <p key={satz}>{satz}</p>
          ))}
        </Hinweis>
      ) : null}

      {schonDa > 0 ? (
        <p className="mb-a4 text-klein text-text/70" role="status">
          {schonDa === 1
            ? "Eine Datei lag schon vor. Die Kopie ist wieder entfernt, in der Liste steht das vorhandene Dokument."
            : `${schonDa} Dateien lagen schon vor. Die Kopien sind wieder entfernt, in der Liste stehen die vorhandenen Dokumente.`}
        </p>
      ) : null}

      {/* Die Ablage deckt genau die Liste, nicht den Hinweis darueber. */}
      <div className="relative" style={{ minHeight: offen ? 240 : undefined }}>
      {/* Die Liste tritt zurueck, solange abgelegt wird. */}
      <div
        className="transition-[filter,opacity,scale] duration-300 ease-[var(--kurve)]"
        style={{ filter: offen ? "blur(6px)" : "none", opacity: offen ? 0.45 : 1, scale: offen ? "0.985" : "1" }}
      >
        {children}
      </div>

      {/* Die Ablage: dieselbe Gestalt wie die Ablageflaeche, wenn eine Datei
          darueber haengt - blauer Rand, blaue Toenung, Zeichen in Navy. */}
      <div
        aria-hidden={!offen}
        className="pointer-events-none absolute inset-0 grid place-items-center rounded-[var(--radius-behaelter)] border-2 border-dashed border-navy bg-[var(--color-navy-08)] p-a5 text-center backdrop-blur-sm transition-[opacity,scale] duration-300 ease-[var(--kurve)]"
        style={{ opacity: offen ? 1 : 0, scale: offen ? "1" : "0.97" }}
      >
        <div>
          <span className="mx-auto grid size-[56px] place-items-center rounded-full bg-navy text-grund">
            <VollDokument groesse={26} />
          </span>
          <p className="mt-a3 text-[20px] font-semibold" role={laden ? "status" : undefined}>
            {laden ? `Wird hochgeladen — ${laden.fertig} von ${laden.gesamt}` : "Dokumente hier ablegen"}
          </p>
          <p className="mx-auto mt-a1 max-w-[30rem] text-klein text-text/70">
            {ABLAGE_SATZ}
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
