"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Karte, Hinweis } from "@/components/schale";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { IconPfeilRechts } from "@/components/icons";
import { Ladefehler } from "@/components/anmeldeweg";
import {
  Ablageflaeche,
  FehlendeDateien,
  Leseprobleme,
  station,
  useUpload,
  useStationAbschicken,
  useUploadVerlassen,
} from "@/components/upload";
import { api, type Objekt } from "@/app/anbindung";
import { useProfilstand, ZuerstProfildaten } from "../profilpflicht";

/* Stufe 3 von fuenf: die letzte Betriebskostenabrechnung.

   **Eine Ablageflaeche fuer alle Haeuser.** Bis zum 2026-09-24 war es eine je
   Haus, mit der Begruendung, die Abrechnung gehoere zu genau einem Haus. Das
   stimmt fuer die Ablage und nicht fuers Hochladen: ein Beleg darf ohne Haus
   abgelegt werden (er geht in den Eingang), der Server schlaegt das Haus aus
   der Anschrift auf dem Blatt vor (ADR 0065, kein Modell, bei Zweifel kein
   Vorschlag), und der Pruefschritt kann es waehlen. Bei fuenf Haeusern sortierte
   der Vermieter bis dahin fuenf Dateien von Hand in fuenf Kaesten - genau die
   Arbeit, die ADR 0065 abnehmen soll. → ADR 0204

   Aus dem Blatt kommt die Umlagepraxis des Hauses - welche Kostenart nach
   welchem Schluessel verteilt wird -, gegen die der Schritt "Pruefen" spaeter
   die Vollstaendigkeit haelt (ADR 0097, 0098).

   Seit dem 2026-09-15 wird das Blatt gelesen: als Dokumentart
   "eigene_abrechnung" mit eigenem Fragebogen (ADR 0098). Nach dem Abschicken
   geht es deshalb in den Pruefschritt "Uebernehmen" - wie beim Vertrag. Wer
   nichts abgelegt hat, ueberspringt ihn und verlaesst damit den Upload: seit
   ADR 0198 steht dahinter kein Schritt mehr, den er noch haette. */
/* Bis zum 2026-10-09 stand hier der Baustein `Zuordnungen`: unter der
   Flaeche je Blatt das erkannte Haus oder "Objekt wird im nächsten Schritt
   gewählt" (ADR 0204). Vor dem Lesen stand bei jedem Blatt dasselbe, im Lauf
   vom 2026-10-08 vierundzwanzigmal. Das Haus wird im Pruefschritt
   vorgeschlagen und bestaetigt (ADR 0332, Issue #922, Notiz 36). */

export default function AbrechnungHochladen() {
  const router = useRouter();
  const { belege, stand, fehler, laden } = useUpload();
  const { laeuft, knopftext, probleme, abschicken } = useStationAbschicken();
  const verlassen = useUploadVerlassen();
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  /* Wie viele Dateien nicht hochgeladen sind, und ob schon nachgefragt
     wurde (Issue #459). */
  const [fehlend, setFehlend] = useState(0);
  const [nachgefragt, setNachgefragt] = useState(false);
  /* Ohne Profil scheitert jeder Upload am Server (Nachpruefung vom
     2026-10-15, `../profilpflicht.tsx`). */
  const profil = useProfilstand();

  useEffect(() => {
    api().objekteLaden().then(setObjekte).catch(() => setObjekte([]));
  }, []);

  /* Die Blaetter kommen aus der Belegliste und nicht aus `stand.abrechnungen`.
     Der Stand fuehrt sie als `Record<objekt_id, Kennung[]>` und laesst jedes
     Blatt ohne Haus fallen (`standAusBelegen`) - seit ADR 0204 ist das der
     Normalfall. Dieselbe Quelle wie im Pruefschritt. */
  const blaetter = (belege ?? []).filter((b) => station(b) === "betriebskostenabrechnung");

  /* Eine Station fuer alle Haeuser, abgeschickt als Ganzes (ADR 0080). */
  async function weiter(trotzdem = false) {
    if (fehlend > 0 && !trotzdem) {
      setNachgefragt(true);
      return;
    }
    const alle = blaetter;
    if (!(await abschicken("betriebskostenabrechnung", alle.map((d) => d.id)))) return;
    if (alle.length === 0) {
      await verlassen();
      return;
    }
    router.push("/einrichtung/upload/abrechnung/pruefen");
  }

  return (
    <Seitenrahmen
      aktuell="objekt"
      titel="Alte Betriebskostenabrechnung"
      info={
        "Aus einer alten Abrechnung liest die Software, welche Kostenart nach welchem "
        + "Verteilerschlüssel verteilt wurde, und schlägt es für die nächste vor. "
        + "Bestätigen müssen Sie es selbst. Ohne Abrechnung geht es auch: dann wählen "
        + "Sie die Verteilerschlüssel später aus."
      }
    >
      <Ladefehler text={fehler} onErneut={laden} />

      {/* Die Flaeche bleibt stehen, auch waehrend gelesen wird: seit ADR 0168
          haelt das Lesen niemanden mehr auf. */}
      {profil === "fehlt" ? (
        <ZuerstProfildaten />
      ) : objekte === null ? (
        <p className="text-klein text-text/60">Objekte werden geladen …</p>
      ) : objekte.length === 0 ? (
        <Hinweis art="pruefen" titel="Noch kein Objekt angelegt">
          Ohne Objekt lässt sich keine Abrechnung zuordnen. Gehen Sie einen Schritt
          zurück und legen Sie es an.
        </Hinweis>
      ) : (
        <Karte>
          {/* Ohne `objektId`: die Datei geht in den Eingang, und welches Haus
              gemeint ist, liest der Server vom Blatt. → ADR 0204, ADR 0065 */}
          <Ablageflaeche
            art="betriebskostenabrechnung"
            beschriftung="Abrechnungen hierher ziehen oder auswählen"
            hilfe={
              objekte.length === 1
                ? undefined
                : "Mehrere Dateien auf einmal sind möglich. Welche zu welchem Objekt gehört, wird aus der Anschrift auf der Abrechnung erkannt."
            }
            dateien={blaetter}
            onGeaendert={laden}
            onNichtHochgeladen={setFehlend}
          />
        </Karte>
      )}
      <Leseprobleme probleme={probleme} />

      {nachgefragt && fehlend > 0 ? <FehlendeDateien anzahl={fehlend} onTrotzdem={() => weiter(true)} /> : null}

      <Fusszeile>
        <Verweisknopf href="/einrichtung/upload/objekte" art="still">
          Zurück
        </Verweisknopf>
        <Knopf art="primaer" onClick={() => weiter()} disabled={laeuft || stand === null}>
          {knopftext ?? "Weiter"}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
