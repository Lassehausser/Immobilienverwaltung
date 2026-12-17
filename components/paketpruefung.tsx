"use client";

import { useState } from "react";
import { Karte, Abschnitt, Hinweis } from "./schale";
import { Kennwerte } from "./kennwerte";
import { Datentabelle, type Spalte } from "./datentabelle";
import { Statusmarke } from "./status";
import { Knopf, Verweisknopf } from "./knopf";
import { Befundzeile } from "./blattpruefer";
import { HEIZUNGSARTEN, ausObjekt, alsObjektaenderung } from "./objektformular";
import { api, ApiFehler, type Beleg, type GeprueftesPaket, type Objekt, type Paketprobe } from "@/app/anbindung";
import { anzahl, betragEur, datum } from "@/app/anbindung/format";

/* ===========================================================================
   Der Pruefbildschirm fuer das Abrechnungspaket eines Messdienstes.

   Auf diesem Dokument stehen rund die Haelfte der umlagefaehigen Jahreskosten
   (docs/fachwissen/belegarten.md). Bis zum 2026-09-22 wurde es gelesen,
   geprueft - und nicht gezeigt (Issue #267). Hier steht, was der Kern daraus
   gemacht hat: der Kopf, je Kostenart die Probe (ergeben die Betraege je
   Einheit die genannten Gesamtkosten?), die Befunde, und der Vorschlag fuer
   die Heizungsart aus dem Brennstoff (ADR 0149).

   Zwei Dinge, die hier nicht passieren: Der Vorschlag wird nie still
   uebernommen - er ist eine Rueckfrage, bestaetigen oder verwerfen (Regel 8,
   ADR 0089). Und widerspricht er einer eingetragenen Heizungsart, ist das ein
   Befund und keine stille Berichtigung (ADR 0074, ADR 0179).
   =========================================================================== */

const heizungsartText = (h: string): string => HEIZUNGSARTEN.find((x) => x.wert === h)?.text ?? h;

/* Die Spalten der Proben. Auf einem Einzelblatt (Issue #586) steht eine
   Einheit, und die Probe "Einzelbetraege gegen Gesamtkosten" kann nicht
   aufgehen; dort sagt die Spalte das statt "geht nicht auf". */
const spaltenFuer = (einzelblatt: boolean): readonly Spalte<Paketprobe>[] =>
  einzelblatt
    ? spalten.map((s) => (s.schluessel === "probe"
      ? { ...s, zelle: () => <Statusmarke art="neutral">Abrechnung einer Einheit</Statusmarke> }
      : s))
    : spalten;

const spalten: readonly Spalte<Paketprobe>[] = [
  { schluessel: "kostenart", kopf: "Kostenart", zelle: (p) => p.kostenart },
  { schluessel: "summe", kopf: "Summe je Einheit", rechts: true, nowrap: true, zelle: (p) => betragEur(p.summeCent) },
  {
    schluessel: "gesamt",
    kopf: "Gesamt laut Dokument",
    rechts: true,
    nowrap: true,
    zelle: (p) => (p.gesamtCent === null ? "—" : betragEur(p.gesamtCent)),
  },
  {
    schluessel: "probe",
    kopf: "Probe",
    nowrap: true,
    zelle: (p) =>
      p.gesamtCent === null ? (
        <Statusmarke art="neutral">kein Gesamtbetrag genannt</Statusmarke>
      ) : p.stimmt ? (
        <Statusmarke art="erfolg">geht auf</Statusmarke>
      ) : (
        <Statusmarke art="pruefen">geht nicht auf</Statusmarke>
      ),
  },
];

export function Paketpruefung({
  beleg,
  paket,
  objekt,
  onObjektGespeichert,
}: {
  beleg: Beleg;
  paket: GeprueftesPaket;
  /* Das Objekt, dem das Dokument zugeordnet ist; null im Eingang. */
  objekt: Objekt | null;
  onObjektGespeichert: (o: Objekt) => void;
}) {
  /* Verworfen gilt fuer diese Sitzung: gespeichert wird ein Nein nicht, die
     Heizungsart bleibt am Objekt offen und wird dort als offener Punkt
     gemeldet (ADR 0149). */
  const [verworfen, setVerworfen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const vorschlag = paket.heizungsartVorschlag;
  const einzelblatt = paket.einzelblatt === true;
  /* Auf einem Einzelblatt zaehlt keine Probe als "geht nicht auf" (#586,
     Lasse in #602): sonst stuende dort "vermutlich fehlt eine Einheit" an
     einem Blatt, das nur eine Einheit nennen soll. */
  const nichtAufgehend = einzelblatt ? 0 : paket.proben.filter((p) => p.gesamtCent !== null && !p.stimmt).length;
  const co2Vermieter = paket.co2Anteil?.vermieterCent ?? null;

  async function uebernehmen() {
    if (!objekt || !vorschlag) return;
    setLaeuft(true);
    setFehler(null);
    try {
      /* Dasselbe Speichern wie im Objektformular: das ganze Objekt mit seinen
         Einheiten, nur die Heizungsart anders. Ein eigener Zugang fuer ein
         Feld waere ein zweiter Schreibweg fuer dieselbe Zeile. */
      const { objekt: form, einheiten } = ausObjekt(objekt);
      const neu = await api().objektSpeichern(objekt.id, alsObjektaenderung({ ...form, heizungsart: vorschlag.heizungsart }, einheiten));
      onObjektGespeichert(neu);
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Heizungsart konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <Karte className="mt-a5">
      {!paket.istMessdienstabrechnung ? (
        <Hinweis art="pruefen" titel="Ist das wirklich eine Messdienstabrechnung?" className="mb-a4">
          Das Dokument wurde als Abrechnungspaket eines Messdienstes gelesen, sieht dem Kern aber
          nicht danach aus. Was unten steht, kann deshalb unvollständig sein.
        </Hinweis>
      ) : null}

      <Abschnitt
        titel="Aus dem Abrechnungspaket gelesen"
        info="Der Messdienst rechnet Heizung und Warmwasser ab und nennt je Kostenart die Gesamtkosten und den Betrag je Einheit. Die Probe prüft, ob beides zusammenpasst. Geht sie nicht auf, fehlt meist eine Einheit auf dem Dokument."
      >
        <Kennwerte
          zeilen={[
            { beschriftung: "Messdienst", wert: paket.lieferant ?? "—" },
            { beschriftung: "Objekt laut Dokument", wert: paket.liegenschaft ?? "—" },
            { beschriftung: "Zeitraum", wert: paket.von || paket.bis ? `${datum(paket.von)} – ${datum(paket.bis)}` : "—" },
            { beschriftung: "Einheiten auf dem Dokument", wert: anzahl(paket.einheiten) },
            { beschriftung: "Kostenarten", wert: anzahl(paket.kostenarten) },
            ...(paket.brennstoffArt ? [{ beschriftung: "Brennstoff laut Dokument", wert: paket.brennstoffArt }] : []),
            ...(einzelblatt ? [{ beschriftung: "Art des Dokuments", wert: "Abrechnung einer einzelnen Einheit" }] : []),
            /* Nur gelesen, nirgends abgezogen: ob und wie der Anteil des
               Vermieters in die Abrechnung eingeht, ist offen (#576). */
            ...(co2Vermieter !== null ? [{ beschriftung: "CO2-Kostenanteil des Vermieters laut Dokument", wert: betragEur(co2Vermieter) }] : []),
          ]}
        />
        {co2Vermieter !== null ? (
          <p className="mt-a2 text-klein text-text/60">
            Der CO2-Kostenanteil wird angezeigt, aber noch nicht von den Kosten abgezogen.
          </p>
        ) : null}

        <Datentabelle
          className="mt-a4"
          beschriftung="Proben je Kostenart"
          spalten={spaltenFuer(einzelblatt)}
          zeilen={paket.proben}
          schluessel={(p) => p.kostenart}
          leer="Keine Kostenart gelesen."
        />
        {nichtAufgehend > 0 ? (
          <p className="mt-a2 text-klein text-text/60">
            {nichtAufgehend === 1 ? "Eine Probe geht" : `${anzahl(nichtAufgehend)} Proben gehen`} nicht auf. Der
            häufigste Grund ist eine ausgelassene Einheit — vergleichen Sie die Einheiten auf dem Dokument mit
            Ihren.
          </p>
        ) : null}

        {paket.befunde.length > 0 ? (
          <div className="mt-a4 flex flex-col gap-a2">
            {paket.befunde.map((b, i) => (
              <Befundzeile key={`${b.feld}-${i}`} b={b} />
            ))}
          </div>
        ) : null}
      </Abschnitt>

      {/* --- Die Heizungsart (ADR 0149) ----------------------------------------- */}
      <Abschnitt titel="Heizungsart" className="mt-a5">
        {fehler ? (
          <Hinweis art="fehler" titel="Nicht gespeichert" className="mb-a3">
            {fehler}
          </Hinweis>
        ) : null}

        {!vorschlag ? (
          <p className="text-klein text-text/60">
            {paket.brennstoffArt
              ? `Aus dem Brennstoff „${paket.brennstoffArt}“ folgt keine Heizungsart — das Wort ist unbekannt oder deutet auf zweierlei. Die Heizungsart tragen Sie am Objekt ein.`
              : "Das Dokument nennt keinen Brennstoff. Die Heizungsart tragen Sie am Objekt ein."}
          </p>
        ) : !objekt ? (
          <Hinweis art="neutral" titel="Erst dem Objekt zuordnen">
            Auf dem Dokument steht „{vorschlag.fundstelle}“, das deutet auf „{heizungsartText(vorschlag.heizungsart)}“.
            Übernehmen lässt sich das, sobald das Dokument einem Objekt zugeordnet ist.
          </Hinweis>
        ) : objekt.heizungsart === null ? (
          verworfen ? (
            <p className="text-klein text-text/60">
              Nicht übernommen. Die Heizungsart bleibt am Objekt offen; eintragen können Sie sie dort jederzeit.
            </p>
          ) : (
            <Hinweis
              art="pruefen"
              titel="Heizungsart aus dem Dokument übernehmen?"
              aktion={
                <span className="flex flex-wrap gap-a2">
                  <Knopf art="primaer" groesse="klein" disabled={laeuft} onClick={uebernehmen}>
                    Übernehmen
                  </Knopf>
                  <Knopf art="still" groesse="klein" disabled={laeuft} onClick={() => setVerworfen(true)}>
                    Nicht übernehmen
                  </Knopf>
                </span>
              }
            >
              Auf dem Dokument steht „{vorschlag.fundstelle}“. Soll die Heizungsart von{" "}
              {objekt.bezeichnung} auf „{heizungsartText(vorschlag.heizungsart)}“ gesetzt werden? Eingetragen
              wird nur, was Sie hier bestätigen.
            </Hinweis>
          )
        ) : objekt.heizungsart === vorschlag.heizungsart ? (
          <Statusmarke art="erfolg">Heizungsart am Objekt passt zum Dokument: {heizungsartText(objekt.heizungsart)}</Statusmarke>
        ) : (
          /* Ein Befund, keine Berichtigung: dasselbe Muster wie bei der
             erklaerten Uploadstufe (ADR 0074). Welches stimmt, entscheidet der
             Vermieter am Objekt. */
          <Hinweis
            art="pruefen"
            titel="Das Dokument nennt eine andere Heizungsart"
            aktion={
              <Verweisknopf href={`/objekte/${encodeURIComponent(objekt.id)}`} art="sekundaer">
                Zum Objekt
              </Verweisknopf>
            }
          >
            Auf dem Dokument steht „{vorschlag.fundstelle}“, das deutet auf „{heizungsartText(vorschlag.heizungsart)}“.
            Am Objekt ist „{heizungsartText(objekt.heizungsart)}“ eingetragen. Prüfen Sie, welches stimmt — geändert
            wird hier nichts.
          </Hinweis>
        )}
      </Abschnitt>

      <p className="mt-a4 text-klein text-text/60">
        {beleg.name}. Konfidenz des Lesens {Math.round(paket.konfidenz * 100)} von 100 Punkten.
      </p>
    </Karte>
  );
}
