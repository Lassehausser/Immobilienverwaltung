"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Karte } from "@/components/schale";
import { Knopf, Verweisknopf, Textknopf } from "@/components/knopf";
import { IconPfeilRechts } from "@/components/icons";
import { Ladefehler } from "@/components/anmeldeweg";
import { amServer, api } from "@/app/anbindung";
import { useProfilstand, ZuerstProfildaten } from "../profilpflicht";
import {
  Ablageflaeche,
  FehlendeDateien,
  Leseprobleme,
  useUpload,
  useStationAbschicken,
} from "@/components/upload";

/* Die erste Seite des Schritts "Objekt": Mietvertraege.

   Sie stehen zuerst, weil aus ihnen Haus, Wohnung und Mietverhaeltnis
   hervorgehen - also genau das, was die naechsten Schritte brauchen.

   Seit dem 2026-09-20 traegt sie auch die Entscheidung, die vorher auf einer
   eigenen Seite davor stand: was der Upload leistet, und der Ausweg "Nein,
   ich gebe die Daten selbst ein". Die Ablageflaeche ist die andere Haelfte
   der Antwort - sie ist selbst ein Knopf, ein zweiter daneben waere derselbe
   Weg zweimal. Rueckmeldung des Projektinhabers: auf dieser Seite fehlte die
   Auskunft, was hier zu tun ist. → ADR 0139

   "Weiter" schickt die Station ab und laesst die Blaetter lesen, bevor es
   weitergeht (ADR 0079, 0080). Auch "Ohne Vertrag weiter" schickt ab: sonst
   bliebe ein spaeter nachgereichter Vertrag fuer immer ungelesen. */
export default function Mietvertraege() {
  const router = useRouter();
  const { stand, fehler, laden, mit } = useUpload();
  const { laeuft, knopftext, probleme, abschicken } = useStationAbschicken();
  const dateien = mit(stand?.mietvertraege ?? []);
  /* Wie viele Dateien nicht hochgeladen sind, und ob schon nachgefragt
     wurde (Issue #459). */
  const [fehlend, setFehlend] = useState(0);
  const [nachgefragt, setNachgefragt] = useState(false);
  /* Ohne Profil scheitert jeder Upload am Server (Nachpruefung vom
     2026-10-15, `../profilpflicht.tsx`). */
  const profil = useProfilstand();

  /* Solange keine Datei liegt, traegt die Flaeche den navyfarbenen Aufruf und
     die Fusszeile den stillen Ausweg. Sobald eine liegt, dreht es sich um:
     dann ist "Weiter zum Pruefen" die Handlung, und zwei Navy-Knoepfe auf
     einer Seite laesst das Designsystem nicht zu. */
  const leer = dateien.length === 0;

  /* Nach dem Lesen zum Pruefen, nicht zu den Haeusern: der Vermieter soll
     sehen, was gelesen wurde, bevor er es eintraegt (ADR 0002, 0091). Ohne
     Vertrag gibt es nichts zu pruefen - dann direkt weiter. */
  /* Der zweite Weg. Er vermerkt die Wahl und legt danach von Hand an - genau
     das, was die alte Frageseite tat. Faellt das Vermerken aus, geht es
     trotzdem weiter: die Wahl ist Einrichtungsfortschritt, kein Vertrag. */
  async function vonHand() {
    /* Ohne Route am Server (ADR 0453, #705) gar nicht erst gefragt. */
    try {
      if (amServer("uploadOptInSetzen")) await api().uploadOptInSetzen(false);
    } catch {
      /* dann ohne Vermerk */
    }
    router.push("/einrichtung/objekt");
  }

  /* Schon vor dem Abschicken gesperrt: der Vermerk davor dauert auch einen
     Augenblick, und ein zweiter Druck darin schickte sonst zweimal ab
     (Issue #658, B5). */
  const weiterLaeuft = useRef(false);
  async function weiter(trotzdem = false) {
    /* Fehlt eine Datei, erst fragen (Issue #459). */
    if (fehlend > 0 && !trotzdem) {
      setNachgefragt(true);
      return;
    }
    if (weiterLaeuft.current) return;
    weiterLaeuft.current = true;
    /* Wer hier weitergeht, hat den Upload gewaehlt. Vermerkt wird es in dem
       Augenblick, in dem er es tut, und nicht schon beim Ansehen der Seite. */
    try {
      if (amServer("uploadOptInSetzen")) await api().uploadOptInSetzen(true);
    } catch {
      /* dann ohne Vermerk */
    }
    if (await abschicken("mietvertrag", dateien.map((d) => d.id))) {
      router.push(dateien.length === 0 ? "/einrichtung/upload/objekte" : "/einrichtung/upload/mietvertraege/pruefen");
    } else {
      weiterLaeuft.current = false;
    }
  }

  return (
    <Seitenrahmen
      aktuell="objekt"
      titel="Mietverträge"
      info="Aus Ihren Unterlagen entstehen Objekt, Einheiten und Mietverhältnisse, ohne dass Sie etwas abtippen müssen. Jede gelesene Angabe legen wir Ihnen zur Prüfung vor, bevor sie gespeichert wird."
    >
      <Ladefehler text={fehler} onErneut={laden} />

      {/* Die Station bleibt stehen, auch waehrend gelesen wird: seit ADR 0168
          haelt das Lesen niemanden mehr auf, und wer hier bleibt, darf
          weitere Vertraege nachlegen. */}
      {profil === "fehlt" ? (
        <ZuerstProfildaten />
      ) : (
        <Karte>
          <Ablageflaeche
            art="mietvertrag"
            aufforderung={leer ? "Meine Verträge hochladen" : undefined}
            beschriftung={leer ? undefined : "Mietverträge hierher ziehen oder auswählen"}
            /* Wer liest, steht vor dem ersten Hochladen da (seit dem
               2026-10-05, Gesamtpruefung): bis dahin sagte die Oberflaeche
               nirgends, dass Vertraege samt Namen an einen fremden Dienst
               gehen. Bewusst ohne Zusage zum Datenschutz und ohne "in der
               EU": ADR 0036 traegt `geprueft: nein` (ARBEITSWEISE.md,
               Sicherheit). */
            /* Auch Mieterhoehungsschreiben gehoeren hierher (Issue #922,
               Notiz 2): der Server nimmt sie an, die Pruefseite sieht sie vor
               (ADR 0226), aber die Seite sagte es nirgends. */
            hilfe="Mehrere Dateien auf einmal sind möglich, auch Mieterhöhungen. Zum Lesen gehen die Unterlagen an den Dienst Mistral AI."
            dateien={dateien}
            onGeaendert={laden}
            onNichtHochgeladen={setFehlend}
          />
          <Leseprobleme probleme={probleme} />

          {/* Der Ausweg, mittig unter dem Aufruf - beide Wege stehen damit
              untereinander im selben Kasten, wie auf der frueheren
              Frageseite. Als Textknopf und nicht als zweiter grosser Knopf:
              der Upload ist der empfohlene Weg, das Selbsteintragen der
              gleichwertige, aber muehsamere. */}
          <p className="mt-a4 text-center">
            <Textknopf onClick={vonHand} className="text-text text-fliess">
              Nein, ich will lieber selbst eingeben
            </Textknopf>
          </p>
        </Karte>
      )}

      {nachgefragt && fehlend > 0 ? <FehlendeDateien anzahl={fehlend} onTrotzdem={() => weiter(true)} /> : null}

      <Fusszeile>
        {/* Zurueck ins Profil, nicht auf die fruehere Frageseite: die leitet
            jetzt hierher, das waere ein Kreis. */}
        <Verweisknopf href="/einrichtung/profil" art="still">
          Zurück
        </Verweisknopf>
        <Knopf art={leer ? "sekundaer" : "primaer"} onClick={() => weiter()} disabled={laeuft || stand === null}>
          {/* Der Knopf nennt sein Ziel, wie in den anderen Stationen auch.
              "Ohne Vertrag weiter" las sich neben "Nein, ich will lieber
              selbst eingeben" wie derselbe Weg; es sind aber zwei: dieser
              bleibt im Upload und laesst nur die Vertraege aus, jener
              verlaesst ihn ganz. */}
          {knopftext ?? (leer ? "Weiter zu den Objekten" : "Weiter zum Prüfen")}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
