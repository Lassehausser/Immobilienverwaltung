"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Fusszeile } from "@/components/seitenrahmen";
import { Ampel } from "@/components/feld";
import { Hinweis } from "@/components/schale";
import { Knopf, Verweisknopf, Textverweis } from "@/components/knopf";
import { IconPfeilLinks, IconPfeilRechts } from "@/components/icons";
import { Fortschritt } from "@/components/fortschritt";
import { VorWeiterAnbieter, useVorWeiterListe } from "@/components/vor-weiter";
import { api, ApiFehler, LAUFSCHRITTE, type Abrechnung, type Laufschritt } from "@/app/anbindung";
import { abrechnungsjahr } from "@/app/anbindung/format";

/* ===========================================================================
   Rahmen des gefuehrten Abrechnungslaufs: /abrechnungen/{id}/{schritt}.

   Vier Schritte nach dem Plan vom 2026-09-03: Pruefen, Kosten, Bestaetigen,
   Abschluss. Oben der Kopf mit dem Objekt, darunter die Schrittleiste,
   dann der Schritt selbst, unten Zurueck und Weiter.

   Der am weitesten erreichte Schritt liegt an der Abrechnung
   (lauf_schritt). "Weiter" setzt ihn hoch. Wer einen kommenden Schritt direkt
   aufruft, wird auf den erreichten geleitet - der Lauf hat eine Reihenfolge,
   sonst waere er keiner.

   In der Leiste sind die abgeschlossenen Schritte Verweise; das entscheidet
   die Leiste selbst aus der Position und braucht hier keine Angabe.

   Unter dem Titel steht seit dem 2026-11-05 nur das Objekt, ohne Zahl der
   Einheiten und Stand, wie auf der Seite der Abrechnung (Nico).
   =========================================================================== */

function indexVon(schritt: string): number {
  return LAUFSCHRITTE.findIndex((s) => s.schluessel === schritt);
}

export default function LaufLayout({ children }: { children: React.ReactNode }) {
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const pfad = usePathname();
  const router = useRouter();

  const aktuell = (pfad.split("/").filter(Boolean).pop() ?? "pruefen") as Laufschritt;
  const [abrechnung, setAbrechnung] = useState<Abrechnung | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Getrennt vom Fehler beim Weiterschalten: nur ein Ladefehler bietet
     "Wiederholen" (Gesamtpruefung vom 2026-10-19). */
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  const [ladeversuch, setLadeversuch] = useState(0);
  const [laeuft, setLaeuft] = useState(false);

  const basis = `/abrechnungen/${encodeURIComponent(id)}`;
  const schritte = useMemo(
    () => LAUFSCHRITTE.map((s) => ({ ...s, pfad: `${basis}/${s.schluessel}` })),
    [basis],
  );

  useEffect(() => {
    let aktiv = true;
    api()
      .abrechnungLaden(id)
      .then((a) => {
        if (!aktiv) return;
        setAbrechnung(a);
        setLadefehler(null);
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setLadefehler(e instanceof ApiFehler ? e.message : "Die Abrechnung konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
    /* Auch bei jedem Schrittwechsel neu laden: eine Korrektur im Abschluss
       setzt den erreichten Schritt zurueck, und die Leiste soll das sofort
       zeigen, nicht erst nach dem naechsten Neuladen. */
  }, [id, pfad, ladeversuch]);

  /* Ob im Schritt Pruefen noch etwas das Rechnen anhaelt. Nur gefragt,
     wenn man woanders steht: auf „Prüfen“ selbst traegt der Kreis keinen
     Haken, und die Seite laedt die Pruefung ohnehin. Schlaegt es fehl, bleibt
     es beim Haken wie bisher (seit dem 2026-11-05, Nico). */
  const [pruefenOffen, setPruefenOffen] = useState(false);
  useEffect(() => {
    if (aktuell === "pruefen") return;
    let aktiv = true;
    api()
      .abrechnungPruefungLaden(id)
      .then((p) => {
        if (aktiv) setPruefenOffen(p.hindernisse.length > 0);
      })
      .catch(() => {
        if (aktiv) setPruefenOffen(false);
      });
    return () => {
      aktiv = false;
    };
  }, [id, aktuell]);

  /* Reihenfolge wahren: ein noch nicht erreichter Schritt leitet auf den
     erreichten. Der erste Schritt ist immer erreichbar. */
  const erreicht: Laufschritt = abrechnung?.lauf_schritt ?? "pruefen";
  /* Eine fertige Abrechnung (ADR 0283) oeffnet die Briefe, ohne die vier
     Stufen (#1199, Lasse zu Frage 12). Der erreichte Schritt steht nur im
     Browser (ADR 0066); im Abschluss einer fertigen Abrechnung leitet er
     deshalb nicht zurueck. */
  const fertigImAbschluss = abrechnung?.abgeschlossen === true && aktuell === "abschluss";
  useEffect(() => {
    /* Eine fertige Abrechnung leitet nirgends zurueck: „Kosten ansehen“
       fuehrt in den Schritt „Kosten“, auch wenn dieser Browser den
       erreichten Schritt nicht kennt (seit dem 2026-11-09). */
    if (!abrechnung || abrechnung.abgeschlossen) return;
    if (indexVon(aktuell) > indexVon(erreicht)) {
      router.replace(`${basis}/${erreicht}`);
    }
  }, [abrechnung, aktuell, erreicht, basis, router]);

  const i = indexVon(aktuell);
  const vorher = i > 0 ? schritte[i - 1] : null;
  const naechster = i >= 0 && i < schritte.length - 1 ? schritte[i + 1] : null;

  /* Was die Seite vor dem Weiterschalten speichert: die Felder der Fragen
     im Schritt Pruefen, ohne eigenes „Speichern“ (seit dem 2026-11-05, Nico).
     Lehnt eine ab, bleibt man hier; die Frage sagt selbst, warum. */
  const vorWeiter = useVorWeiterListe();

  async function weiter() {
    if (!naechster) return;
    setLaeuft(true);
    setFehler(null);
    try {
      if (!(await vorWeiter.alle())) return;
      if (indexVon(naechster.schluessel) > indexVon(erreicht)) {
        setAbrechnung(await api().abrechnungLaufSetzen(id, naechster.schluessel));
      }
      router.push(naechster.pfad);
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Der Schritt konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    /* Der Lauf tritt auf wie jede andere Seite - seine eigenen Bloecke
       steigen, nicht er als Ganzes.

       Bis zum 2026-09-18 stand hier `auftritt-aus`: der Lauf war vom Auftritt
       ausgenommen, weil jeder Schritt eine Fortsetzung sei und kein neuer
       Anfang. Der Projektinhaber hat das umgedreht - ueberall dieselbe
       Bewegung ist ihm wichtiger als die Unterscheidung zwischen Seite und
       Schritt. → ADR 0116, ersetzt ADR 0110

       Die Klasse steht hier UND im Layout der Anwendung darueber. Die
       Schachtelungsregel in globals.css sorgt dafuer, dass nur die innere
       Ebene bewegt: sonst stiege der Lauf als ein Block und seine Bloecke
       noch einmal darin. */
    <div className="auftritt">
      {/* Bei einer fertigen Abrechnung der ruhige Weg zur Tabelle der Kosten;
          ohne ihn kaeme man dorthin nur ueber eine neue Fassung (#1199).
          Seit dem 2026-11-09 ist das der Schritt „Kosten“: die eigene Seite
          der Abrechnung gibt es nicht mehr, sie leitet in den Lauf (Nico).
          Sonst fuehrt der Verweis zur Liste der Abrechnungen. */}
      <Textverweis href={fertigImAbschluss ? `${basis}/kosten` : "/abrechnungen"} className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        {fertigImAbschluss ? "Kosten ansehen" : "Alle Abrechnungen"}
      </Textverweis>

      <Seitenkopf
        titel={abrechnung ? `Abrechnung ${abrechnungsjahr(abrechnung)}`.trim() : "Abrechnung"}
        unterzeile={abrechnung?.objekt_bezeichnung}
      />

      {ladefehler ? (
        <Hinweis
          art="fehler"
          titel="Abrechnung nicht geladen"
          className="mt-a5"
          aktion={
            <Knopf art="sekundaer" groesse="klein" onClick={() => { setLadefehler(null); setLadeversuch((n) => n + 1); }}>
              Wiederholen
            </Knopf>
          }
        >
          {ladefehler}
        </Hinweis>
      ) : null}

      {fehler ? (
        /* So breit wie der Ablauf darunter, und mit einer Ueberschrift, die
           sagt, was nicht ging - "Abrechnungslauf" sagte es nicht
           (Rueckmeldung des Projektinhabers vom 2026-09-30). */
        <Hinweis art="fehler" titel="Das ging gerade nicht" className="mt-a5">
          {fehler}
        </Hinweis>
      ) : null}

      {fertigImAbschluss ? null : <Schrittleiste schritte={schritte} aktuell={aktuell} offen={pruefenOffen && aktuell !== "pruefen" ? ["pruefen"] : []} />}

      {/* Der Abrechnungslauf ist der zweite Ablauf, in dem der Rahmen eines
          Feldes gruen wird, wenn die Eingabe passt. → ADR 0208 */}
      <Ampel>
        {/* Volle Breite wie die uebrigen Seiten, seit dem 2026-09-30
            (Projektinhaber: "mache den gesamten Abrechnungsflow breiter").
            Vorher 680px, die Lesebreite der Einrichtung (ADR 0117). */}
        <div className="mt-a6"><VorWeiterAnbieter anmeldung={vorWeiter.anmeldung}>{abrechnung ? children : null}</VorWeiterAnbieter></div>
      </Ampel>

      {abrechnung && !fertigImAbschluss ? (
        <Fusszeile>
          {/* `-ml-a2`: der stille Knopf hat 8px Innenabstand und keine Flaeche;
              ohne Ausgleich stuende "Zurück" rechts der Kante, an der alles
              darueber beginnt (2026-10-06). */}
          <Verweisknopf href={vorher ? vorher.pfad : basis} art="still" className="-ml-a2">
            <IconPfeilLinks />
            Zurück
          </Verweisknopf>
          {naechster ? (
            <Knopf art="primaer" onClick={weiter} disabled={laeuft}>
              {/* Nur „Weiter“: wohin, zeigt die Schrittleiste oben (Nico,
                  2026-11-10: „Weniger Text ist immer besser“). */}
              Weiter
              <IconPfeilRechts />
            </Knopf>
          ) : null /* Im letzten Schritt steht rechts nichts; „Letzter Schritt“ sagte die Leiste oben schon (Nico, 2026-11-05). */}
        </Fusszeile>
      ) : null}
      {/* Ist alles freigegeben, fuehrt der Lauf hinaus: ohne „Zurück“, rechts
          der Weg zur Zentrale (Nico, 2026-11-10: „hier fehlt dann wenn alles
          fertig ist noch ein … Zurück zur Anwendung button“, Variante A). */}
      {abrechnung && fertigImAbschluss ? (
        <Fusszeile ohneAusgang>
          <span />
          <Verweisknopf href="/start" art="primaer">
            Zur Zentrale
            <IconPfeilRechts />
          </Verweisknopf>
        </Fusszeile>
      ) : null}
    </div>
  );
}

/* Die Schritte wie in der Einrichtung: Kreise mit Haken, der Name darunter,
   sonst nichts (Testlauf Abrechnung vom 2026-10-28, Notiz 2; Regel des
   Projektinhabers vom 2026-10-05, kein „Schritt x von y“). Derselbe Baustein
   (`Fortschritt`, components/fortschritt.tsx); erledigte Schritte bleiben
   Verweise, das entscheidet er aus der Position.

   Vom 2026-09-30 bis zum 2026-10-28 standen hier vier schmale Balken mit
   „Schritt 1 von 4“ darueber („viel zu erdrueckend“ hiess es damals ueber
   die Kreise mit Linien; seither tragen beide Leisten dieselbe Form).
   `fertig` von `Fortschritt` bleibt hier aus: es setzte jeden Kreis auf
   erledigt und keinen auf aktuell, und auf einem frueheren Schritt saehe man
   nicht mehr, wo man steht (Durchsicht vom 2026-10-28). Im Abschluss einer
   fertigen Abrechnung steht die Leiste gar nicht (`fertigImAbschluss`). */
function Schrittleiste({
  schritte,
  aktuell,
  offen,
}: {
  schritte: { schluessel: Laufschritt; text: string; pfad: string }[];
  aktuell: Laufschritt;
  /* Hinter einem liegende Schritte, in denen noch etwas fehlt: ohne Haken. */
  offen: readonly Laufschritt[];
}) {
  return (
    <div className="mt-a5">
      <Fortschritt schritte={schritte} aktuell={aktuell} offen={offen} beschriftung="Fortschritt der Abrechnung" />
    </div>
  );
}
