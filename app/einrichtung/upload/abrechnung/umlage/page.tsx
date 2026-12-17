"use client";

import { useEffect, useState } from "react";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Hinweis } from "@/components/schale";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { IconPfeilRechts } from "@/components/icons";
import { station, useUpload, useUploadVerlassen } from "@/components/upload";
import { Praxisbestaetigung } from "@/components/umlagepraxis";
import { Ladefehler } from "@/components/anmeldeweg";
import { api, ApiFehler, type Objekt, type Praxisvorschlag } from "@/app/anbindung";

/* **Auffangseite seit dem 2026-10-05 (ADR 0293).** Die Einrichtung fuehrt
   nicht mehr hierher: die Verteilerschluessel werden auf dem Pruefbildschirm
   der Abrechnung geprueft und mit "Abrechnung übernehmen" als Praxis
   bestaetigt. Hierher schickt nur noch der Server (`naechsterSchritt` in
   lib/server/profil.ts), wenn zu einer uebernommenen Abrechnung keine Praxis
   bestaetigt ist - etwa weil das Bestaetigen beim Uebernehmen scheiterte.
   Was folgt, beschreibt die Seite, wie sie bis dahin war; sie tut weiter
   genau das.

   Die letzte Stufe des gefuehrten Uploads: die Umlagepraxis je Haus
   bestaetigen (ADR 0097, 0099, 0107).

   Sie war bis zum 2026-09-24 die siebte von acht; danach kamen "Rechnungen"
   und "Bestaetigen". Beide sind seit ADR 0198 weg, und von hier geht es
   direkt zu den Mietern - oder, wenn kein Haus vollstaendig ist, noch einmal
   ueber die Objektmaske. Die Weiche und das Abschliessen der entfallenen
   Station stehen in `useUploadVerlassen`.

   Je Haus eine Karte mit dem Vorschlag des Servers aus den uebernommenen
   Blaettern. Das Jahr ist das des Zeitraumendes der Blaetter - so gruppiert
   der Server. Welches Jahr das ist, sagt die Belegliste nicht (ein Beleg
   traegt keinen Zeitraum); die Seite fragt deshalb die letzten vier Jahre ab
   und nimmt das erste mit Blaettern. Ein Zugang, der das Jahr mitliefert,
   ist als Wunsch gestellt (Issue #115). Ohne uebernommenes Blatt sagt die
   Karte das; kein Dokument ist Pflicht, weiter geht es immer. */
/* Seit dem 2026-10-04 zehn statt vier Jahre. Der Server verlangt die Praxis
   fuer das Jahr der neuesten uebernommenen Abrechnung, gleich wie alt sie
   ist (lib/server/profil.ts, `praxisBestaetigt`). Mit vier Jahren fand diese
   Seite eine Abrechnung bis 2022 nicht, sagte "noch keine Abrechnung
   uebernommen", und die Praxis liess sich nie bestaetigen. Zehn Abfragen
   kostet nur ein Haus ohne Abrechnung; die eigentliche Loesung bleibt
   Issue #115. */
const JAHRE_ZURUECK = 10;

type Stand = { objekt: Objekt; jahr: number; vorschlag: Praxisvorschlag } | { objekt: Objekt; jahr: null; vorschlag: null };

export default function UmlagepraxisBestaetigen() {
  const { belege, fehler, laden } = useUpload();
  const verlassen = useUploadVerlassen();
  const [geht, setGeht] = useState(false);

  async function weiter() {
    setGeht(true);
    await verlassen();
  }
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [staende, setStaende] = useState<Record<string, Stand>>({});
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  /* Zaehlt die Versuche: "Wiederholen" laedt Objekte und Praxis neu. */
  const [versuch, setVersuch] = useState(0);
  /* Nach dem Berichtigen einer uebernommenen Abrechnung (#529, #570): der
     Satz dazu, und alles neu - ein anderes Haus oder Jahr verschiebt das
     Blatt zwischen den Karten. */
  const [berichtigt, setBerichtigt] = useState<string | null>(null);
  function nachBerichtigung(satz: string) {
    setBerichtigt(satz);
    setStaende({});
    setObjekte(null);
    setVersuch((n) => n + 1);
    void laden();
  }

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (aktiv) setObjekte(os);
      })
      /* Nicht mehr als leere Liste: dann stand "Noch kein Objekt angelegt" da,
         obwohl nur das Laden gescheitert war (2026-10-04). */
      .catch((f: unknown) => {
        if (!aktiv) return;
        setObjekte([]);
        setLadefehler(f instanceof ApiFehler ? f.message : "Die Objekte konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [versuch]);

  /* Je Haus die letzten Jahre abfragen, bis eines Blaetter hat. */
  useEffect(() => {
    if (!objekte) return;
    let aktiv = true;
    const heute = new Date().getFullYear();
    (async () => {
      for (const o of objekte) {
        let gefunden: Stand = { objekt: o, jahr: null, vorschlag: null };
        try {
          for (let jahr = heute; jahr > heute - JAHRE_ZURUECK; jahr--) {
            const v = await api().umlagepraxisVorschlag(o.id, jahr);
            if (v.blaetter > 0) {
              gefunden = { objekt: o, jahr, vorschlag: v };
              break;
            }
          }
        } catch (f: unknown) {
          if (aktiv) setLadefehler(f instanceof ApiFehler ? f.message : "Die Umlagepraxis konnte nicht geladen werden.");
        }
        if (!aktiv) return;
        setStaende((s) => ({ ...s, [o.id]: gefunden }));
      }
    })();
    return () => {
      aktiv = false;
    };
  }, [objekte]);

  /* Auch die ohne Pruefbildschirm uebernommenen (ADR 0216): sie stehen in
     der Karte mit ihren Werten und werden dort bestaetigt, und ohne sie
     fehlte ihnen der Name. */
  const uebernommene = (objektId: string) =>
    (belege ?? []).filter((b) => station(b) === "betriebskostenabrechnung" && (b.vom_nutzer_geprueft || b.uebernahme === "ungeprueft") && b.objekt_id === objektId);

  return (
    <Seitenrahmen
      aktuell="objekt"
      titel="Umlagepraxis bestätigen"
    >
      <Ladefehler text={fehler} onErneut={laden} />
      {berichtigt ? (
        <Hinweis art="erfolg" titel="Berichtigt" className="mb-a4">{berichtigt}</Hinweis>
      ) : null}
      {ladefehler ? (
        <Hinweis art="fehler" titel="Umlagepraxis nicht geladen" className="mb-a4">
          {ladefehler}
          <div className="mt-a3">
            <Knopf
              art="sekundaer"
              groesse="klein"
              onClick={() => {
                setLadefehler(null);
                setStaende({});
                setObjekte(null);
                setVersuch((n) => n + 1);
              }}
            >
              Wiederholen
            </Knopf>
          </div>
        </Hinweis>
      ) : null}

      {objekte === null || belege === null ? (
        <p className="text-klein text-text/60">Objekte werden geladen …</p>
      ) : objekte.length === 0 && !ladefehler ? (
        /* Hier ist nichts zu pruefen, nur nichts da (ADR 0307, Stufe 3). */
        <Hinweis art="neutral" titel="Noch kein Objekt angelegt">
          Ohne Objekt gibt es keine Praxis zu bestätigen.
        </Hinweis>
      ) : (
        objekte.map((o) => {
          const s = staende[o.id];
          if (!s) {
            return (
              <p key={o.id} className="mb-a4 text-klein text-text/60">
                {`${o.strasse} ${o.hausnummer}`.trim() || o.bezeichnung}: Praxis wird geladen …
              </p>
            );
          }
          if (s.jahr === null) {
            return (
              <Hinweis key={o.id} art="neutral" titel={`${o.strasse} ${o.hausnummer}`.trim() || o.bezeichnung} className="mb-a4">
                Für dieses Objekt ist noch keine Abrechnung übernommen. Die Praxis
                entsteht erst aus übernommenen Abrechnungen — im Schritt
                „Übernehmen“, oder später, wenn eine Abrechnung vorliegt.
              </Hinweis>
            );
          }
          return (
            <Praxisbestaetigung
              key={`${o.id}-${s.jahr}`}
              objekt={o}
              jahr={s.jahr}
              vorschlag={s.vorschlag}
              blaetter={uebernommene(o.id)}
              objekte={objekte}
              onBerichtigt={(_, satz) => nachBerichtigung(satz)}
            />
          );
        })
      )}

      <Fusszeile>
        <Verweisknopf href="/einrichtung/upload/abrechnung/pruefen" art="still">
          Zurück
        </Verweisknopf>
        <Knopf art="primaer" onClick={weiter} disabled={geht}>
          {/* Nur "Weiter": der Weg fuehrt zu den Objekten, den Mietern oder
              zum Abschluss, je nachdem, was noch fehlt (2026-10-04). */}
          {geht ? "Wird abgeschickt \u2026" : "Weiter"}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
