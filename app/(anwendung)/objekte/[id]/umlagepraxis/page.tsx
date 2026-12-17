"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useNachSpeichern } from "@/app/nach-speichern";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { Textverweis } from "@/components/knopf";
import { IconPfeilLinks } from "@/components/icons";
import { Praxisbestaetigung, praxisjahrSuchen } from "@/components/umlagepraxis";
import { station } from "@/components/upload";
import { api, ApiFehler, type Beleg, type Objekt, type Praxisvorschlag } from "@/app/anbindung";
import { satzZu } from "@/lib/meldungen";

/* ===========================================================================
   Die Umlagepraxis eines Hauses in der Anwendung (ADR 0132): nach welchem
   Schluessel jede Kostenart verteilt wird, aus den uebernommenen Blaettern
   und vom Vermieter bestaetigt. Bis zum 2026-09-19 fuehrte die Objektseite
   dafuer in die Einrichtung, Teilschritt 7 von 8 - mit Teilschrittzeile und
   "Weiter zu den Rechnungen".

   Dieselbe Karte wie dort (`Praxisbestaetigung`), hier fuer ein Haus. Das
   Jahr ist das des Zeitraumendes der Blaetter - so gruppiert der Server.
   Welches Jahr das ist, sagt die Belegliste nicht (ein Beleg traegt keinen
   Zeitraum); die Seite fragt deshalb die letzten vier Jahre ab und nimmt das
   erste mit Blaettern. Ein Zugang, der das Jahr mitliefert, ist als Wunsch
   gestellt (Issue #115). Ohne uebernommenes Blatt sagt die Seite das.
   =========================================================================== */

type Stand = { jahr: number; vorschlag: Praxisvorschlag } | { jahr: null; vorschlag: null };

export default function ObjektUmlagepraxis() {
  const nachSpeichern = useNachSpeichern();
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const [objekt, setObjekt] = useState<Objekt | null>(null);
  const [belege, setBelege] = useState<Beleg[]>([]);
  const [stand, setStand] = useState<Stand | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Alle Haeuser, fuer "Berichtigen" mit Wechsel des Hauses (#570). */
  const [objekte, setObjekte] = useState<Objekt[]>([]);
  /* Nach dem Berichtigen (#529): der Satz dazu, und alles neu geladen. */
  const [berichtigt, setBerichtigt] = useState<string | null>(null);
  const [runde, setRunde] = useState(0);

  useEffect(() => {
    let aktiv = true;
    Promise.all([api().objekteLaden(), api().belegeAuflisten()])
      .then(([os, bs]) => {
        if (!aktiv) return;
        setObjekte(os);
        const o = os.find((x) => x.id === id);
        if (!o) {
          setFehler(satzZu("gibt_es_nicht_mehr", { gegenstand: "objekt" }));
          return;
        }
        setObjekt(o);
        setBelege(bs);
      })
      .catch((f: unknown) => {
        if (aktiv) setFehler(f instanceof ApiFehler ? f.message : "Das Objekt konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id, runde]);

  /* Die letzten Jahre abfragen, bis eines Blaetter hat. */
  useEffect(() => {
    if (!objekt) return;
    let aktiv = true;
    (async () => {
      let gefunden: Stand = { jahr: null, vorschlag: null };
      try {
        const treffer = await praxisjahrSuchen(objekt.id, (o, j) => api().umlagepraxisVorschlag(o, j));
        if (treffer) gefunden = treffer;
      } catch (f: unknown) {
        if (aktiv) setFehler(f instanceof ApiFehler ? f.message : "Die Umlagepraxis konnte nicht geladen werden.");
      }
      if (aktiv) setStand(gefunden);
    })();
    return () => {
      aktiv = false;
    };
  }, [objekt]);

  /* `station` und nicht `erklaerte_art`: eine eigene Abrechnung zaehlt fuer
     die Umlagepraxis, gleich in welcher Ablage sie lag (ADR 0137). */
  const uebernommene = belege.filter(
    (b) => station(b) === "betriebskostenabrechnung" && (b.vom_nutzer_geprueft || b.uebernahme === "ungeprueft") && b.objekt_id === id,
  );

  const zurueck = `/objekte/${encodeURIComponent(id)}`;
  return (
    <>
      <Textverweis href={zurueck} className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zum Objekt
      </Textverweis>
      <Seitenkopf titel="Umlagepraxis" unterzeile={objekt?.bezeichnung || undefined} />

      <div className="mt-a5 max-w-[760px]">
        {fehler ? (
          <Hinweis art="fehler" titel="Umlagepraxis nicht geladen" className="mb-a4">
            {fehler}
          </Hinweis>
        ) : null}

        {berichtigt ? (
          <Hinweis art="erfolg" titel="Berichtigt" className="mb-a4">{berichtigt}</Hinweis>
        ) : null}

        {!fehler && (objekt === null || stand === null) ? (
          <p className="text-klein text-text/60">Praxis wird geladen …</p>
        ) : null}

        {objekt && stand && stand.jahr === null ? (
          <Hinweis art="neutral" titel="Noch keine Abrechnung übernommen">
            Die Praxis entsteht aus Ihren übernommenen eigenen Abrechnungen.
            Für dieses Objekt ist noch keine übernommen. Sobald eine Abrechnung
            vorliegt, legen Sie sie unter „Belege“ ab.
          </Hinweis>
        ) : null}

        {objekt && stand && stand.jahr !== null ? (
          <Praxisbestaetigung
            key={`${objekt.id}-${stand.jahr}`}
            objekt={objekt}
            jahr={stand.jahr}
            vorschlag={stand.vorschlag}
            blaetter={uebernommene}
            objekte={objekte}
            /* Bestaetigt: zurueck in den Ablauf, wenn man aus ihm kam (ADR 0473). */
            onBestaetigt={() => { nachSpeichern(); }}
            onBerichtigt={(_, satz) => {
              setBerichtigt(satz);
              setStand(null);
              setObjekt(null);
              setRunde((n) => n + 1);
            }}
          />
        ) : null}
      </div>
    </>
  );
}
