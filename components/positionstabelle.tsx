"use client";

import { useId, useState } from "react";
import { Info, Liste, Infoknopf } from "./feld";
import { VollBeleg } from "./icons";
import { zeichenFlaeche } from "./umsatzliste";
import {
  UMLAGESCHLUESSEL_TEXT,
  kostenart,
  type Abrechnung,
  type Abrechnungsposition,
  type Umlageschluessel,
} from "@/app/anbindung";
import { betrag, betragEur } from "@/app/anbindung/format";
import { markeFuer, schluesselauswahl } from "./schluesselmarke";

/* ===========================================================================
   Positionstabelle einer Abrechnung, nach dem Spezimen: Kostenart,
   Verteilerschluessel als Auswahl, der Stand "umlagefaehig" als Marke, Betrag
   rechts. Darunter die Summe der umlagefaehigen Positionen in Schwarz, gross,
   fett, EUR nachgestellt.

   Ein Baustein, weil die Tabelle an zwei Stellen steht: auf der
   Abrechnungsseite und im Schritt "Kosten" des Laufs. Hier wird nichts
   gerechnet: auch die Summe kommt vom Server (`umlagefaehig_gesamt_cent`,
   Issue #511). Bis zum 2026-10-05 addierte die Tabelle sie selbst, und das
   ging schief: eine Heizzeile des Hausgelds, die der Messdienst deckt, hat
   einen Schluessel und zaehlt trotzdem nicht (ADR 0259). Im Testfall stand
   2.273,25 EUR da, umgelegt wurden 1.519,75 EUR.

   Bis zum 2026-09-22 stand neben der Auswahl ein Kontrollkaestchen
   "umlagefaehig". Wer es wieder anhakte, bekam vom Server eine Absage: eine
   Position ohne Schluessel gibt es nicht (`kostenposition.umlageschluessel`
   ist not null), und das Kaestchen schickte keinen. Jetzt ist "nicht
   umlagefaehig" ein Eintrag derselben Auswahl, wie auf der Rechnungsseite -
   ein Weg zurueck heisst, einen Schluessel zu waehlen. → Issue #110, ADR 0176

   Der schwarze Strich links markiert, was in die Summe eingeht - eine
   Hervorhebung, kein Status.
   =========================================================================== */

/* Erste Wahl ist "bitte waehlen": der Schluessel wird hier nie vorbelegt -
   vorbelegt wird auf der Rechnung, aus der bestaetigten Praxis (ADR 0146).
   Eine Vorbelegung aus dem Katalog saehe aus wie eine getroffene Entscheidung
   und wuerde nicht mehr geprueft (lib/modell.ts:132 im Backend). Seit
   ADR 0254 steht bei einer Zeile ohne Schluessel die Vorlage als Knopf
   darunter, eingetragen wird sie erst bei Klick. */
const SCHLUESSEL = schluesselauswahl();

export type Positionsaenderung = {
  umlageschluessel?: Umlageschluessel | null;
  umlagefaehig?: boolean;
};

export function Positionstabelle({
  abrechnung,
  laeuft,
  onAendern,
  nurZeilen = false,
  ohneKarte = false,
  className = "",
}: {
  abrechnung: Abrechnung;
  laeuft: boolean;
  /* `ids`: bei einer Gruppe (#1196) alle ihre Zeilen, sonst fehlt es. */
  onAendern: (position: Abrechnungsposition, aenderung: Positionsaenderung, ids?: string[]) => void;
  /* Nur die Zeilen, ohne Summe darunter: fuer einen Ausschnitt am
     Hindernis im Schritt "Pruefen", wo die Summe des Ganzen nicht hingehoert
     (components/hinderniswege.tsx). */
  nurZeilen?: boolean;
  /* Ohne eigene Glaskarte: wo die Liste in einer Karte aufklappt (Schritt
     „Kosten“, Nico 2026-11-10: kein Abstand zwischen Zeile und Inhalt). */
  ohneKarte?: boolean;
  className?: string;
}) {
  const ohneSchluessel = abrechnung.positionen.filter((p) => p.umlageschluessel === null).length;
  /* Zeilen, die im Brief eine sind, stehen als eine (#1196): an der Stelle
     der ersten, mit der Summe vom Server, die uebrigen entfallen. Im
     Ausschnitt am Hindernis nicht: dort stehen nur einzelne Zeilen, und die
     erste einer Gruppe fehlte vielleicht. */
  const sichtbar = nurZeilen ? abrechnung.positionen : abrechnung.positionen.filter((p) => !p.gruppe || p.gruppe.erste === p.id);
  const lieferantenDer = (p: Abrechnungsposition) => p.gruppe
    ? [...new Set(abrechnung.positionen.filter((x) => p.gruppe!.ids.includes(x.id)).map((x) => x.lieferant || "ohne Absender"))].join(", ")
    : p.lieferant || "ohne Absender";
  const summeInfoId = `${useId()}-summe`;
  const [summeOffen, setSummeOffen] = useState(false);

  /* Seit dem 2026-09-30 eine Liste statt einer Tabelle (Rueckmeldung des
     Projektinhabers: "sowas geht gar nicht"): je Kostenart eine Zeile mit
     Punkt, Name und Absender, der Auswahl und dem Betrag. Die Marke
     "umlagefaehig" ist entfallen - das sagen die Auswahl daneben und die
     Farbe des Punkts: blau geht in die Summe, grau traegt der Vermieter, gelb
     hat noch keinen Schluessel. Auf dem Handy rutscht die Auswahl unter den
     Namen. */
  return (
    <div className={className}>
      {/* Im Ausschnitt am Hindernis steht die Liste in einem Kasten, auf dem
          Handy bleibt dort kaum Breite: ohne Symbol und mit weniger Rand. */}
      <ul className={ohneKarte ? "" : `glas rounded-[var(--radius-behaelter)] py-a2 ${nurZeilen ? "px-a1 desktop:px-a3" : "px-a3"}`}>
        {abrechnung.positionen.length === 0 ? (
          <li className="px-a2 py-a3 text-klein text-text/60">
            Noch keine Positionen. Geprüfte Rechnungen dieses Objekts aus dem Zeitraum erscheinen hier.
          </li>
        ) : null}
        {sichtbar.map((p) => {
          const gruppe = nurZeilen ? null : p.gruppe ?? null;
          /* Eine Wahl gilt fuer alle Zeilen der Gruppe. */
          const aendere = (a: Positionsaenderung) => onAendern(p, a, gruppe ? gruppe.ids : undefined);
          /* Gelb: noch kein Schluessel. Sonst der gefuellte Kreis; was der
             Vermieter traegt, erkennt man am grauen Betrag rechts. */
          const ton = p.umlageschluessel === null ? zeichenFlaeche.gelb : zeichenFlaeche.voll;
          return (
            <li
              key={p.id}
              className="flex flex-wrap items-center gap-x-a3 gap-y-a2 rounded-[16px] px-a2 py-[10px] min-h-[64px] desktop:flex-nowrap"
            >
              <span aria-hidden="true" className={`${nurZeilen ? "hidden desktop:grid" : "grid"} size-[40px] shrink-0 place-items-center rounded-full ${ton}`}>
                <VollBeleg groesse={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-a1 break-words font-medium">
                  {p.kostenart}
                  {/* Der Pruefhinweis der Kostenart (ADR 0288, Issue #670):
                      sperrt nichts und verlangt nichts. Wortlaut von Lasse.
                      Seit dem 2026-11-09 als Infoknopf am Namen. */}
                  {p.pruefhinweis ? <Pruefhinweis hinweis={p.pruefhinweis} /> : null}
                </span>
                <span className="block break-words text-klein text-text/55">
                  {lieferantenDer(p)}
                  {/* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */}
                  {gruppe ? ` · ${gruppe.ids.length} Positionen zusammen` : null}
                </span>
                {/* Am 2026-10-16 stand hier kurz an einer ohne
                    Karte uebernommenen Rechnung „klar gelesen“ mit Stift, und
                    unter der Liste ein Satz, dass sie ungesehen sei (#1183).
                    ADR 0384, Punkt 3: Ungesehenes wird weder gesperrt noch
                    markiert, die Rechnung steht wie jede andere. */}
                {/* Bis zum 2026-10-15 stand hier orange „Aus Ihrer alten
                    Abrechnung übernommen, bitte durchsehen“. Der Schluessel
                    gilt seit ADR 0368 mit der Uebernahme der Rechnung als
                    durchgesehen (#1040). */}
                {/* Ohne Schluessel: was vorbelegt waere oder der Katalog
                    anbietet, als Knopf. Nichts wird von selbst eingetragen
                    (Lasses Entscheidung 2 in #581). */}
                {p.umlageschluessel === null && !laeuft ? (() => {
                  /* Ohne `vorlage` (Nachbau, aelterer Server) der Katalogwert,
                     wie auf der Rechnungsseite. */
                  const vorschlag = p.vorlage
                    ? (p.vorlage.vorbelegung?.schluessel ?? p.vorlage.katalog_vorschlag ?? null)
                    : (kostenart(p.kostenart_code)?.standardSchluessel ?? null);
                  if (!vorschlag || vorschlag === "direktzuordnung") return null;
                  const wort = vorschlag === "nicht_umlagefaehig" ? "nicht umlagefähig" : UMLAGESCHLUESSEL_TEXT[vorschlag];
                  const woher = p.vorlage?.vorbelegung ? "Aus Ihrer Abrechnung" : "Unser Vorschlag";
                  return (
                    <button
                      type="button"
                      onClick={() => (vorschlag === "nicht_umlagefaehig" ? aendere({ umlagefaehig: false }) : aendere({ umlageschluessel: vorschlag }))}
                      className="mt-a1 cursor-pointer text-left text-klein font-semibold text-navy underline-offset-4 hover:underline"
                    >
                      {woher}: {wort}
                    </button>
                  );
                })() : null}
              </span>
              <span className={`order-last basis-full ${nurZeilen ? "pl-0" : "pl-[56px]"} desktop:order-none desktop:basis-auto desktop:shrink-0 desktop:pl-0`}>
                <Liste
                  beschriftung={`Verteilerschlüssel für ${p.kostenart}`}
                  beschriftungVersteckt
                  moeglichkeiten={SCHLUESSEL}
                  value={p.umlagefaehig || p.umlageschluessel === null ? (p.umlageschluessel ?? "") : "nicht_umlagefaehig"}
                  anzeige={markeFuer(p.umlagefaehig || p.umlageschluessel === null ? p.umlageschluessel : "nicht_umlagefaehig")}
                  disabled={laeuft}
                  onChange={(e) => {
                    const wert = e.target.value;
                    if (wert === "") return;
                    /* "Nicht umlagefaehig" ist ein Schluessel, kein Haekchen: der
                       Server setzt ihn ueber `umlagefaehig: false` (ADR 0146). */
                    if (wert === "nicht_umlagefaehig") aendere({ umlagefaehig: false });
                    else aendere({ umlageschluessel: wert as Umlageschluessel });
                  }}
                  className={nurZeilen ? "desktop:w-[300px]" : "desktop:w-[360px]"}
                />
              </span>
              <span className={"shrink-0 text-right zahlen font-medium desktop:w-[6.5rem] " + (p.umlagefaehig ? "" : "text-text/60")}>
                {/* Die Summe der Gruppe vom Server, im Kern addiert (Regel 3). */}
                {betrag(gruppe ? gruppe.summe_cent : p.betrag_cent)}
              </span>
            </li>
          );
        })}
        {abrechnung.positionen.length > 0 && !nurZeilen ? (
          <li className="mx-a2 mt-a1 flex items-baseline justify-between gap-a4 border-t border-beige-32 pt-a3 pb-a1">
            {/* Bis zum 2026-09-15 stand die Erklaerung in `title` eines Icons,
                dem Hover-Tooltip, den das Designsystem ausschliesst. Jetzt der
                Info-Knopf wie ueberall (ADR 0135). */}
            <span className="inline-flex items-center gap-a2 font-semibold">
              Umlagefähig gesamt
              <Infoknopf
                offen={summeOffen}
                onUmschalten={() => setSummeOffen((o) => !o)}
                ziel={summeInfoId}
                beschriftung="Woraus entsteht diese Summe?"
                text="Was auf die Mieter umgelegt wird, vor dem Vorwegabzug. Positionen ohne Verteilerschlüssel zählen nicht, ebenso eine Heizzeile des Hausgelds, die eine Messdienstabrechnung schon deckt. Die Summe und die Verteilung auf die Mieter rechnet die Software."
              />
            </span>
            <span className="zahlen text-h3 font-semibold">{betragEur(abrechnung.umlagefaehig_gesamt_cent)}</span>
          </li>
        ) : null}
        {/* Nur bei einem Haus mit Gewerbe, und nur, wenn etwas abgezogen
            wird (Festlegung Lasse, 2026-10-02). Beide Zahlen vom Server; die
            Differenz rechnet hier niemand. */}
        {abrechnung.positionen.length > 0 && abrechnung.vorwegabzug_gesamt_cent > 0 && !nurZeilen ? (
          <li className="mx-a2 flex items-baseline justify-between gap-a4 pb-a1">
            <span>davon Vorwegabzug für Gewerbe</span>
            <span className="zahlen">{betragEur(abrechnung.vorwegabzug_gesamt_cent)}</span>
          </li>
        ) : null}
      </ul>

      {ohneSchluessel > 0 && !nurZeilen ? (
        <p className="mt-a2 text-klein text-taupe">
          {ohneSchluessel === 1 ? "Eine Position hat" : `${ohneSchluessel} Positionen haben`} noch keinen
          Schlüssel und {ohneSchluessel === 1 ? "zählt" : "zählen"} nicht zur Summe.
        </p>
      ) : null}
    </div>
  );
}

/* Der Pruefhinweis der Kostenart als Infoknopf an der Zeile (seit dem
   2026-11-09, ADR 0474). Bis dahin stand „Sind alle Anteile dieser
   Kostenposition umlagefähig?“ orange unter der Kostenart und las sich als
   offene Frage; beantwortet ist sie aber schon an der Rechnung (ADR 0317,
   Punkt 3), und bei den uebrigen Kostenarten ist es ein Fachhinweis.
   `geprueft` ist immer falsch: Fachwissen, nicht anwaltlich geprueft
   (ADR 0034). Das steht seit #1725 nicht mehr dabei; der Pruefstand wird in
   der Karte gefuehrt, „Rechtlich ungeprueft“. Exportiert fuer den Test. */
export function Pruefhinweis({ hinweis }: { hinweis: NonNullable<Abrechnungsposition["pruefhinweis"]> }) {
  return (
    <Info
      beschriftung="Sind alle Anteile dieser Kostenposition umlagefähig?"
      text={`${hinweis.text}${hinweis.rechtsgrundlage ? ` (${hinweis.rechtsgrundlage})` : ""}`}
    />
  );
}
