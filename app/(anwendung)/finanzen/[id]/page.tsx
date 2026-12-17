"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Jahresauswahl } from "@/components/jahresauswahl";
import { Karte, Hinweis } from "@/components/schale";
import { Datentabelle, type Spalte } from "@/components/datentabelle";
import { Knopf, Textverweis } from "@/components/knopf";
import { IconPfeilLinks, VollBeleg } from "@/components/icons";
import { Monatsbalken, Restschuldverlauf } from "@/components/diagramme";
import { istlage } from "@/components/finanzkacheln";
import { mietgruppeVon } from "@/components/miete-bestaetigen";
import { FinanzenAnsicht, Weiterewerte } from "@/components/finanzen-ansicht";
import { Umsatzliste, Umsatzzeile } from "@/components/umsatzliste";
import { Finanzierungsformular } from "@/components/finanzierungsformular";
import { DARLEHEN_NEU } from "@/components/darlehen-weg";
import {
  api,
  ApiFehler,
  type Darlehensstand,
  type Finanzierungseingabe,
  type Finanzuebersicht,
} from "@/app/anbindung";
import { betrag, betragEur, datum, prozent } from "@/app/anbindung/format";

/* ===========================================================================
   Die Finanzen eines Hauses (ADR 0109): dieselben Kacheln wie fuer den
   Bestand, dazu die Kosten nach Art, die Darlehen im Jahr, und unten die
   Finanzierung zum Erfassen und Aendern.

   Geladen wird dieselbe Uebersicht wie auf /finanzen, und das Haus wird
   daraus gewaehlt: ein zweiter Zugang je Haus waere eine Route mehr, die
   auseinanderlaufen kann, fuer fuenf Haeuser.

   Nach dem Speichern der Finanzierung laedt die Seite neu, damit die Kacheln
   die gespeicherten Zahlen zeigen - nicht die getippten.
   =========================================================================== */

export default function ObjektFinanzen() {
  const params = useParams<{ id: string }>();
  /* „Darlehen erfassen“ kommt mit `?darlehen=neu` (components/darlehen-weg.ts):
     dann steht das Formular für ein neues Darlehen offen. */
  const neuesDarlehen = useSearchParams().get("darlehen") === DARLEHEN_NEU;
  const objektId = decodeURIComponent(params.id);

  const [jahr, setJahr] = useState<number>(() => new Date().getFullYear());
  /* Das gewaehlte Jahr fuer die Antwort auf das Bestaetigen der Miete: kommt
     sie, nachdem der Reiter gewechselt hat, wird sie verworfen (Lasses
     Durchsicht zu #1244). */
  const jahrJetzt = useRef(jahr);
  useEffect(() => { jahrJetzt.current = jahr; }, [jahr]);
  const [daten, setDaten] = useState<Finanzuebersicht | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Zaehlt die Speichervorgaenge; ein neuer Wert laedt neu. */
  const [stand, setStand] = useState(0);
  /* Wie auf /finanzen: geladen, solange die Antwort nicht zum Jahr passt. */
  const laedt = fehler === null && (daten === null || daten.jahr !== jahr);
  /* Wie auf /finanzen: Zahlen eines anderen Jahres nur blass und gesperrt,
     solange geladen wird, und nach einem Fehler gar nicht. */
  const zeigen = daten !== null && (fehler === null || daten.jahr === jahr);
  const wechseln = (j: number) => { setFehler(null); setJahr(j); };
  const nochmal = () => { setFehler(null); setStand((s) => s + 1); };

  useEffect(() => {
    let aktiv = true;
    api()
      .finanzenLaden(jahr)
      .then((d) => {
        if (!aktiv) return;
        setDaten(d);
        setFehler(null);
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(e instanceof ApiFehler ? e.message : "Die Finanzen konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [jahr, stand]);

  const objekt = daten?.objekte.find((o) => o.objekt_id === objektId) ?? null;

  /* Mit "#finanzierung" gekommen ("Kaufpreis erfassen", "Darlehen
     erfassen"): dorthin springen, sobald der Abschnitt steht. Der Browser
     tut es nicht von selbst, weil der Abschnitt erst nach dem Laden der
     Daten erscheint. Einmal je Aufruf, nicht nach jedem Speichern. */
  const gesprungen = useRef(false);
  useEffect(() => {
    if (!objekt || gesprungen.current || window.location.hash !== "#finanzierung") return;
    gesprungen.current = true;
    document.getElementById("finanzierung")?.scrollIntoView({ block: "start" });
  }, [objekt]);
  const jahre = daten?.jahre ?? [jahr];

  async function speichern(eingabe: Finanzierungseingabe) {
    await api().finanzierungSpeichern(objektId, eingabe);
    setStand((s) => s + 1);
  }

  const darlehenSpalten: Spalte<Darlehensstand>[] = [
    { schluessel: "name", kopf: "Darlehen", nowrap: true, zelle: (d) => d.bezeichnung },
    { schluessel: "zins", kopf: "Sollzins", rechts: true, nowrap: true, zelle: (d) => prozent(d.zinsHundertstel) },
    { schluessel: "rate", kopf: "Rate je Monat", rechts: true, nowrap: true, zelle: (d) => betrag(d.rateMonatCent) },
    { schluessel: "zinsjahr", kopf: "Zins im Jahr", rechts: true, nowrap: true, zelle: (d) => betrag(d.zinsCent) },
    { schluessel: "tilgung", kopf: "Tilgung im Jahr", rechts: true, nowrap: true, zelle: (d) => betrag(d.tilgungCent) },
    { schluessel: "rest", kopf: "Restschuld am Ende", rechts: true, nowrap: true, zelle: (d) => betrag(d.restschuldEndeCent) },
    { schluessel: "bindung", kopf: "Zinsbindung bis", nowrap: true, zelle: (d) => datum(d.zinsbindungBis) },
  ];

  return (
    <>
      <Textverweis href="/finanzen" className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zurück zu Finanzen
      </Textverweis>

      <div className="mt-a3">
        <Seitenkopf
          titel={objekt?.bezeichnung ?? "Finanzen"}
          unterzeile={objekt ? `Wirtschaftsjahr ${jahr}, vom ${datum(objekt.zeitraum_von)} bis ${datum(objekt.zeitraum_bis)}` : undefined}
        />
      </div>

      {fehler ? (
        <Hinweis
          art="fehler"
          titel="Finanzen nicht geladen"
          className="mt-a5"
          aktion={<Knopf art="sekundaer" groesse="klein" onClick={nochmal}>Wiederholen</Knopf>}
        >
          {fehler}
        </Hinweis>
      ) : null}

      {laedt && !daten ? (
        <p role="status" className="mt-a5 text-klein text-text/60">Finanzen werden geladen …</p>
      ) : null}

      {daten && !objekt ? (
        <Hinweis art="fehler" titel="Objekt nicht gefunden" className="mt-a5">
          Zu dieser Kennung gibt es kein Objekt.
        </Hinweis>
      ) : null}

      {/* Ausserhalb des gesperrten Bereichs: nach einem Fehler fuehrt der
          Reiter zurueck zum vorigen Jahr. */}
      {daten && objekt ? (
        <Jahresauswahl className="mt-a5" jahre={jahre} jahr={jahr} onWechsel={wechseln} />
      ) : null}

      {daten && objekt && zeigen ? (
        <div className={laedt ? "opacity-60 uebergang-bedien" : "uebergang-bedien"} aria-busy={laedt} inert={laedt}>

          {/* Dieselbe Ansicht wie die Übersicht der Finanzen, für ein Objekt:
              Betragskarte, die Rechnung von der Miete zum Cashflow, Ausgaben
              und Rendite (2026-09-30). Fehlt der Kaufpreis, führt der Knopf
              zum Formular unten auf dieser Seite. */}
          <FinanzenAnsicht
            k={objekt.kennzahlen}
            jahr={daten.jahr}
            key={daten.jahr}
            annahme={objekt.unter_annahme ?? null}
            kaufpreisFehlt={objekt.kennzahlen.kaufpreisCent === null ? [{ href: "#finanzierung", bezeichnung: objekt.bezeichnung }] : []}
            darlehenHref={`?darlehen=${DARLEHEN_NEU}#finanzierung`}
            kaltmieteFehlt={(objekt.kaltmiete_fehlt ?? []).length > 0
              ? { liste: objekt.kaltmiete_fehlt ?? [], href: `/objekte/${encodeURIComponent(objekt.objekt_id)}/mietverhaeltnisse` }
              : undefined}
            mieteOffen={[mietgruppeVon(objekt, daten.jahr)]}
            vertraegeUngeprueft={objekt.vertrag_unbestaetigt ?? []}
            onMiete={(d) => { if (d.jahr === jahrJetzt.current) setDaten(d); }}
          />

          {/* Nur mit Zahlungen je Monat: sonst stünde jeden Monat derselbe
              Soll-Balken da. */}
          {istlage(objekt.kennzahlen) === "monatlich" ? (
            <section className="mt-a6">
              <h2 className="mb-a2 px-a1 text-h3">Einnahmen je Monat</h2>
              <Karte>
                <Monatsbalken
                  monate={objekt.monate}
                  ist="monatlich"
                  beschriftung={`Soll und eingegangene Einnahmen je Monat, ${objekt.bezeichnung}, Wirtschaftsjahr ${jahr}`}
                />
              </Karte>
            </section>
          ) : null}

          {/* Saetze des Servers zu diesem Haus, ueber den Kosten, zu denen sie
              gehoeren (Issue #591, ADR 0262): heute einer, eine
              Messdienstabrechnung im Jahr ohne Hausgeld. Leer im Normalfall. */}
          {(objekt.hinweise ?? []).length > 0 ? (
            /* Zur Kenntnis, nichts zu tun (ADR 0307, Stufe 3). */
            <Hinweis art="neutral" titel="Zu den Kosten dieses Objekts" className="mt-a6">
              {(objekt.hinweise ?? []).map((h, i) => <p key={i}>{h}</p>)}
            </Hinweis>
          ) : null}

          {/* Die Betriebskosten je Art als Liste: wer sie trägt, was sie
              kosten. Gezählt werden nur geprüfte Rechnungen. */}
          <Umsatzliste titel="Betriebskosten nach Art" className="mt-a6">
            {objekt.kosten_nach_art.length === 0 ? (
              <Umsatzzeile zeichen={<VollBeleg groesse={20} />} titel="Noch keine geprüfte Rechnung" unterzeile="Die Kosten erscheinen hier, sobald Rechnungen geprüft sind." />
            ) : objekt.kosten_nach_art.map((k) => (
              /* Drei Gruppen seit ADR 0254: `umlagefaehig: null` heisst noch
                 nicht verteilt, nicht "tragen Sie". Der Schluessel bekommt ein
                 eigenes Kuerzel; mit "n:" kollidierte er mit einer echten
                 nicht umlagefaehigen Zeile derselben Art (#605, Punkt 4). */
              <Umsatzzeile
                key={`${k.umlagefaehig === null ? "o" : k.umlagefaehig ? "u" : "n"}:${k.bezeichnung}`}
                zeichen={<VollBeleg groesse={20} />}
                ton={k.umlagefaehig === null ? "gelb" : k.umlagefaehig ? "blau" : "grau"}
                titel={k.bezeichnung}
                unterzeile={k.umlagefaehig === null ? "noch nicht verteilt" : k.umlagefaehig ? "tragen die Mieter" : "tragen Sie"}
                unterzeileArt={k.umlagefaehig === null ? "pruefen" : "neutral"}
                betrag={betrag(k.betragCent)}
                art="minus"
              />
            ))}
          </Umsatzliste>

          <Weiterewerte k={objekt.kennzahlen} className="mt-a6" />

          {objekt.darlehen.length > 0 ? (
            <section className="mt-a6">
              <h3>Darlehen im Jahr</h3>
              <Karte className="mt-a3">
                <Datentabelle
                  beschriftung={`Darlehen, ${objekt.bezeichnung}, Wirtschaftsjahr ${jahr}`}
                  spalten={darlehenSpalten}
                  zeilen={objekt.darlehen}
                  schluessel={(d) => d.id}
                  strich={(d) => (d.laeuft ? "neutral" : "pruefen")}
                  leer="Kein Darlehen."
                />
                <p className="mt-a2 text-klein text-text/60">
                  Beträge in EUR. Zins und Tilgung sind aus Restschuld, Rate und Sollzins gerechnet, Monat für Monat ab dem Stichtag der Restschuld.
                </p>
                <div className="mt-a4">
                  <Restschuldverlauf
                    punkte={objekt.restschuldverlauf}
                    beschriftung={`Restschuld am Jahresende, ${objekt.bezeichnung}`}
                  />
                </div>
              </Karte>
            </section>
          ) : null}

          {/* Die Kennung ist das Sprungziel von "Kaufpreis erfassen" und
              "Darlehen erfassen". Bis zum 2026-10-01 fehlte sie: der Verweis
              "#finanzierung" stand schon da und fuehrte nirgendwohin. */}
          <section id="finanzierung" className="mt-a6 scroll-mt-a6">
            {/* px-a1 wie jede Abschnittsüberschrift über einer Karte. */}
            <h3 className="px-a1">Finanzierung</h3>
            <p className="mt-a1 px-a1 text-klein text-text/60">
              {objekt.finanzierung.anschaffung
                ? `Kaufpreis ${betragEur(objekt.finanzierung.anschaffung.kaufpreis_cent)}, ${objekt.finanzierung.darlehen.length === 1 ? "ein Darlehen" : `${objekt.finanzierung.darlehen.length} Darlehen`}`
                : "Noch nichts erfasst."}
            </p>
            <Karte className="mt-a3">
              {/* Der Schluessel ist das Haus, nicht der Speicherstand: nach dem
                  Speichern bleibt das Formular stehen und zeigt seine
                  Bestaetigung; ein neuer Schluessel je Speichern baute es neu
                  auf und nahm die Bestaetigung mit. Ein anderes Haus ist eine
                  andere Seite und bekommt ein frisches Formular. Ebenso der Sprung
                  „Darlehen erfassen“ (?darlehen=neu): er baut das Formular mit
                  offenem neuem Darlehen auf. */}
              <Finanzierungsformular
                key={`${objektId}:${neuesDarlehen ? "neu" : ""}`}
                anfang={objekt.finanzierung}
                onSpeichern={speichern}
                neuesDarlehen={neuesDarlehen}
              />
            </Karte>
          </section>
        </div>
      ) : null}
    </>
  );
}
