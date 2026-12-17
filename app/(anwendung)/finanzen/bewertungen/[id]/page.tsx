"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Karte, Hinweis } from "@/components/schale";
import { Textknopf, Textverweis, Verweisknopf } from "@/components/knopf";
import { IconPfeilLinks, VollBeleg, VollEuro, VollFinanzen, VollHaus, VollKalender, VollVerlauf } from "@/components/icons";
import { Heldenkarte, Umsatzliste, Umsatzzeile } from "@/components/umsatzliste";
import { Anteilsbalken, Jahressaeulen, Vermoegensverlauf } from "@/components/diagramme";
import { Datentabelle, type Spalte } from "@/components/datentabelle";
import { EntfernenRueckfrage } from "@/components/entfernen-rueckfrage";
import { api, ApiFehler, type Kaufbewertung, type Kaufbewertungsjahr } from "@/app/anbindung";
import { betrag, betragEur, datum, faktor, monatJahr, monatKurz, prozent } from "@/app/anbindung/format";

/* ===========================================================================
   Die Bewertung eines Objekts vor dem Kauf, als Uebersicht (ADR 0349).

   Aufgebaut wie die Finanzen eines Objekts: oben die eine Zahl auf dem
   Verlauf - hier, was nach Bank und Steuer je Monat bleibt -, darunter der
   Weg dorthin als Liste, dann was das Objekt kostet und woher das Geld
   kommt, die Kennzahlen, und die Vorschau ueber die Jahre als Grafik und
   Tabelle.

   Die Seite rechnet nichts. Jede Zahl kommt fertig von der Datenquelle;
   Vorzeichen und Farbe folgen dem Wert, den sie bekommt.
   =========================================================================== */

const ERKLAERUNG = {
  brutto: "Kaltmiete im Jahr geteilt durch den Kaufpreis ohne Förderung. Die grobe Kennzahl aus jedem Exposé.",
  netto: "Kaltmiete abzüglich der Kosten, die Sie selbst tragen, geteilt durch die Gesamtinvestition ohne Förderung.",
  faktor: "Kaufpreis geteilt durch die Kaltmiete im Jahr: nach so vielen Jahren hätte die Miete den Kaufpreis eingebracht.",
  ekRendite: "Tilgung, Cashflow nach Steuern und Wertsteigerung des ersten Jahres, geteilt durch Ihr Eigenkapital. So viel wächst Ihr Vermögen im Verhältnis zu dem, was Sie eingesetzt haben.",
  ekOhneWert: "Dasselbe ohne Wertsteigerung: nur Tilgung und Cashflow nach Steuern.",
  zinsbindung: "Bis dahin ist der Sollzins fest. Für den Betrag, der dann noch offen ist, vereinbaren Sie mit der Bank einen neuen Zins. Steigt er, wird das Darlehen teurer. Deshalb rechnet die Bewertung mit dem Anschlusszins, den Sie angenommen haben.",
  rateDanach: "Die Rate nach der Zinsbindung, gerechnet mit Ihrem angenommenen Anschlusszins. Sie sinkt nie unter die bisherige Rate: Steigt der Zins stark, steigt sie, sonst zahlen Sie gleich weiter und sind früher fertig.",
  verkaufssteuer: "Liegen mehr als zehn Jahre zwischen Kauf und Verkauf, ist der Gewinn steuerfrei. Sonst gilt Ihr Grenzsteuersatz auf Verkaufspreis abzüglich Verkaufskosten und Anschaffungskosten, vermindert um die Abschreibung. Nicht rechtlich geprüft.",
  zinsfuss: "Mit welchem Zins Ihr Eigenkapital über die ganze Zeit gearbeitet hat, Cashflows und Verkaufserlös zusammen. Damit lassen sich Objekte und andere Anlagen vergleichen, etwa ein Tagesgeld.",
  steuer: "Kaltmiete abzüglich Mietausfall, Verwaltung, Instandhaltung, Kontoführung, Zinsen und Abschreibung, mal Ihrem Grenzsteuersatz. Die Rücklage mindert die Steuer nicht, solange sie nicht ausgegeben ist. Ein negativer Betrag ist eine Erstattung.",
};

/* Ein Ergebnis mit Vorzeichen: der Betrag traegt sein Minus selbst, die
   Zeile nur die Farbe. "plus" und "minus" setzten ein zweites Zeichen davor. */
const nachVorzeichen = (cent: number): "gut" | "fehler" => (cent >= 0 ? "gut" : "fehler");

export default function KaufbewertungAnsicht() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [k, setK] = useState<Kaufbewertung | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [alleJahre, setAlleJahre] = useState(false);
  const [rueckfrage, setRueckfrage] = useState(false);
  const [entfernt, setEntfernt] = useState(false);

  useEffect(() => {
    let lebt = true;
    api()
      .kaufbewertungLaden(id)
      .then((x) => { if (lebt) setK(x); })
      .catch((e: unknown) => { if (lebt) setFehler(e instanceof ApiFehler ? e.message : "Die Bewertung konnte nicht geladen werden."); });
    return () => { lebt = false; };
  }, [id]);

  async function entfernen() {
    setEntfernt(true);
    try {
      await api().kaufbewertungEntfernen(id);
      router.push("/finanzen");
    } catch (e) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Bewertung konnte nicht entfernt werden.");
      setEntfernt(false);
    }
  }

  const r = k?.ergebnis;
  const erstes = r?.jahre[0];

  const spalten: Spalte<Kaufbewertungsjahr>[] = [
    { schluessel: "jahr", kopf: "Jahr", nowrap: true, zelle: (z) => (z.monate < 12 ? `${z.jahr} ab ${monatKurz(`${z.jahr}-${String(z.ersterMonat).padStart(2, "0")}`)}.` : z.jahr) },
    { schluessel: "miete", kopf: "Kaltmiete", rechts: true, nowrap: true, zelle: (z) => betrag(z.kaltmieteCent) },
    { schluessel: "kosten", kopf: "Kosten", rechts: true, nowrap: true, zelle: (z) => betrag(z.bewirtschaftungCent) },
    { schluessel: "zins", kopf: "Zinsen", rechts: true, nowrap: true, zelle: (z) => betrag(z.zinsCent) },
    { schluessel: "tilgung", kopf: "Tilgung", rechts: true, nowrap: true, zelle: (z) => betrag(z.tilgungCent) },
    { schluessel: "steuer", kopf: "Steuer (− Erstattung)", rechts: true, nowrap: true, zelle: (z) => betrag(z.steuerCent) },
    {
      schluessel: "cashflow", kopf: "Cashflow nach Steuern", rechts: true, nowrap: true,
      zelle: (z) => <span className={z.cashflowNachSteuernCent < 0 ? "text-red" : "text-green"}>{betrag(z.cashflowNachSteuernCent)}</span>,
    },
    { schluessel: "rest", kopf: "Restschuld", rechts: true, nowrap: true, zelle: (z) => betrag(z.restschuldCent) },
    { schluessel: "vermoegen", kopf: "Vermögen", rechts: true, nowrap: true, zelle: (z) => betrag(z.nettovermoegenCent) },
  ];

  return (
    <>
      <Textverweis href="/finanzen" className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zurück zu Finanzen
      </Textverweis>

      <div className="mt-a3">
        <Seitenkopf
          titel={k?.bezeichnung ?? "Bewertung vor dem Kauf"}
          unterzeile={k ? `${k.eingaben.objektart === "wohnung" ? "Eigentumswohnung" : "Ganzes Objekt"}, Kauf am ${datum(k.eingaben.kaufdatum)}${erstes ? `, gerechnet ab ${monatJahr(`${erstes.jahr}-${String(erstes.ersterMonat).padStart(2, "0")}-01`)}` : ""}` : undefined}
          aktion={k ? <Verweisknopf href={`/finanzen/bewertungen/${encodeURIComponent(id)}/aendern`}>Angaben ändern</Verweisknopf> : undefined}
        />
      </div>

      {fehler ? <Hinweis art="fehler" titel="Bewertung nicht geladen" className="mt-a5">{fehler}</Hinweis> : null}
      {!k && !fehler ? <p role="status" className="mt-a5 text-klein text-text/60">Die Bewertung wird gerechnet …</p> : null}

      {/* Gespeichert, aber nicht zu rechnen (Durchsicht von Lasse an #1051):
          die Seite bleibt erreichbar, mit dem Weg zum Aendern und Entfernen. */}
      {k && !r ? (
        <Hinweis
          art="pruefen"
          titel="Mit diesen Angaben lässt sich nicht rechnen"
          className="mt-a5"
          aktion={<Verweisknopf href={`/finanzen/bewertungen/${encodeURIComponent(id)}/aendern`}>Angaben ändern</Verweisknopf>}
        >
          Eine Angabe fehlt oder passt nicht, oder die Beträge werden über die Jahre zu groß. Prüfen Sie Kaufpreis und Steigerungen.
        </Hinweis>
      ) : null}

      {k && r && erstes ? (
        <>
          <div className="mt-a4">
            <Heldenkarte
              beschriftung="Cashflow nach Steuern je Monat"
              betrag={betrag(r.monat.cashflowNachSteuernCent)}
              unterzeile={
                r.monat.cashflowNachSteuernCent >= 0
                  ? `Im ersten vollen Jahr ${r.erstesVollesJahr} bleibt das nach Bank und Steuer übrig.`
                  : `Im ersten vollen Jahr ${r.erstesVollesJahr} zahlen Sie das je Monat zu.`
              }
              kennwerte={[
                { beschriftung: "Gesamtinvestition", wert: betragEur(r.investition.gesamtCent) },
                { beschriftung: "Darlehen", wert: betragEur(r.finanzierung.darlehenCent) },
                { beschriftung: "Rate je Monat", wert: betragEur(r.finanzierung.rateMonatCent) },
              ]}
            />
          </div>

          <Hinweis art="pruefen" titel="Eine Schätzung aus Ihren Annahmen" className="mt-a4">
            Steuer und Abschreibung sind steuerlich nicht geprüft, die Grunderwerbsteuer der Länder nicht rechtlich.
            Miete, Kosten und Wert entwickeln sich in der Vorschau gleichmäßig.
          </Hinweis>

          <div className="mt-a6 grid gap-a5 min-[1280px]:grid-cols-2">
            <Umsatzliste titel="Von der Kaltmiete zum Cashflow, je Monat">
              <Umsatzzeile umbrechen zeichen={<VollHaus groesse={20} />} ton="gruen" titel="Kaltmiete"
                info="Die Kaltmiete aller Einheiten, Zimmer und Stellplätze zusammen." betrag={betrag(r.monat.kaltmieteCent)} art="plus" />
              <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Kosten, die Sie tragen"
                info={k.eingaben.objektart === "wohnung" ? "Darin: Hausgeld ohne umlagefähigen Teil, Instandhaltung, Kontoführung und Mietausfall." : "Darin: Verwaltung, Instandhaltung, Rücklage, Kontoführung und Mietausfall."} betrag={betrag(r.monat.bewirtschaftungCent)} art="minus" />
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Zinsen" info="Was Sie der Bank an Zinsen zahlen."
                betrag={betrag(r.monat.zinsCent)} art="minus" />
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Tilgung" info="Was Sie der Bank zurückzahlen. Das baut die Schulden ab."
                betrag={betrag(r.monat.tilgungCent)} art="minus" />
              <li aria-hidden="true" className="mx-a2 my-a1 border-t border-beige-32" />
              <Umsatzzeile umbrechen zeichen={<VollVerlauf groesse={20} />} ton="blau" titel="Cashflow vor Steuern"
                betrag={betrag(r.monat.cashflowVorSteuernCent)} art={nachVorzeichen(r.monat.cashflowVorSteuernCent)} fett />
              <Umsatzzeile umbrechen zeichen={<VollFinanzen groesse={20} />} titel={r.monat.erstattung ? "Steuererstattung" : "Steuer"}
                info={ERKLAERUNG.steuer} unterzeile="geschätzt, nicht geprüft" unterzeileArt="pruefen"
                betrag={betrag(r.monat.steuerBetragCent)} art={r.monat.erstattung ? "plus" : "minus"} />
              <li aria-hidden="true" className="mx-a2 my-a1 border-t border-beige-32" />
              <Umsatzzeile umbrechen zeichen={<VollVerlauf groesse={20} />} ton={r.monat.cashflowNachSteuernCent >= 0 ? "gruen" : "rot"}
                titel="Cashflow nach Steuern" betrag={betrag(r.monat.cashflowNachSteuernCent)}
                art={nachVorzeichen(r.monat.cashflowNachSteuernCent)} fett />
            </Umsatzliste>

            <Umsatzliste titel="Kennzahlen im ersten Jahr">
              <Umsatzzeile umbrechen zeichen="%" titel="Bruttomietrendite" info={ERKLAERUNG.brutto}
                betrag={prozent(r.kennzahlen.bruttomietrenditeHundertstel)} art="neutral" />
              <Umsatzzeile umbrechen zeichen="%" titel="Nettomietrendite" info={ERKLAERUNG.netto}
                betrag={prozent(r.kennzahlen.nettomietrenditeHundertstel)} art="neutral" />
              <Umsatzzeile umbrechen zeichen="×" titel="Kaufpreisfaktor" info={ERKLAERUNG.faktor}
                betrag={faktor(r.kennzahlen.kaufpreisfaktorZehntel)} art="neutral" />
              <Umsatzzeile umbrechen zeichen="%" titel="Eigenkapitalrendite" info={ERKLAERUNG.ekRendite}
                unterzeile="mit Wertsteigerung" betrag={prozent(r.kennzahlen.eigenkapitalrenditeHundertstel)}
                art={(r.kennzahlen.eigenkapitalrenditeHundertstel ?? 0) >= 0 ? "gut" : "fehler"} />
              <Umsatzzeile umbrechen zeichen="%" titel="Eigenkapitalrendite" info={ERKLAERUNG.ekOhneWert}
                unterzeile="ohne Wertsteigerung" betrag={prozent(r.kennzahlen.eigenkapitalrenditeOhneWertHundertstel)}
                art={(r.kennzahlen.eigenkapitalrenditeOhneWertHundertstel ?? 0) >= 0 ? "neutral" : "fehler"} />
              <Umsatzzeile umbrechen zeichen="m²" titel="Kaufpreis je m²" info="Der Kaufpreis je Quadratmeter, ohne die Stellplätze."
                betrag={r.investition.kaufpreisJeQmCent === null ? "—" : betrag(r.investition.kaufpreisJeQmCent)} art="neutral" />
            </Umsatzliste>
          </div>

          <div className="mt-a6 grid gap-a5 min-[1280px]:grid-cols-2">
            <Umsatzliste titel="Was das Objekt kostet">
              <Umsatzzeile umbrechen zeichen={<VollHaus groesse={20} />} titel="Kaufpreis" betrag={betrag(r.investition.kaufpreisCent)} art="neutral" />
              <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Grunderwerbsteuer"
                unterzeile={`${prozent(k.eingaben.grunderwerbsteuerHundertstel)} vom Kaufpreis`}
                betrag={betrag(r.investition.nebenkosten.grunderwerbsteuerCent)} art="neutral" />
              <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Notar"
                betrag={betrag(r.investition.nebenkosten.notarCent)} art="neutral" />
              <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Grundbuch"
                betrag={betrag(r.investition.nebenkosten.grundbuchCent)} art="neutral" />
              {r.investition.nebenkosten.maklerCent > 0 ? (
                <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Makler" betrag={betrag(r.investition.nebenkosten.maklerCent)} art="neutral" />
              ) : null}
              {r.investition.nebenkosten.renovierungCent > 0 ? (
                <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Renovierung und Sonstiges" betrag={betrag(r.investition.nebenkosten.renovierungCent)} art="neutral" />
              ) : null}
              <li aria-hidden="true" className="mx-a2 my-a1 border-t border-beige-32" />
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} ton="blau" titel="Gesamtinvestition"
                betrag={betrag(r.investition.gesamtCent)} art="summe" fett />
              <li className="px-a2 pt-a3 pb-a2">
                <Anteilsbalken
                  beschriftung="Woraus sich die Gesamtinvestition zusammensetzt"
                  teile={[
                    { name: "Kaufpreis", cent: r.investition.kaufpreisCent, ton: "text" },
                    { name: "Erwerbsnebenkosten", cent: r.investition.nebenkosten.summeCent, ton: "beige" },
                  ]}
                />
              </li>
            </Umsatzliste>

            <Umsatzliste titel="Woher das Geld kommt">
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Eigenkapital" betrag={betrag(r.finanzierung.eigenkapitalCent)} art="neutral" />
              {r.finanzierung.foerderungCent > 0 ? (
                <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Zuschuss oder Förderung" betrag={betrag(r.finanzierung.foerderungCent)} art="neutral" />
              ) : null}
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Darlehen"
                unterzeile={`${prozent(k.eingaben.zinsHundertstel)} Zins, ${prozent(k.eingaben.tilgungHundertstel)} Tilgung`}
                betrag={betrag(r.finanzierung.darlehenCent)} art="neutral" />
              {r.finanzierung.zinsbindungEnde ? (
                <>
                  <Umsatzzeile umbrechen zeichen={<VollKalender groesse={20} />} titel="Zinsbindung endet"
                    info={ERKLAERUNG.zinsbindung}
                    unterzeile={`dann noch offen: ${betragEur(r.finanzierung.restschuldZinsbindungCent)}`}
                    betrag={monatJahr(`${r.finanzierung.zinsbindungEnde}-01`)} art="neutral" />
                  <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Rate danach"
                    info={ERKLAERUNG.rateDanach}
                    unterzeile={`mit ${prozent(k.eingaben.anschlusszinsHundertstel)} Anschlusszins, angenommen`}
                    betrag={betrag(r.finanzierung.anschlussRateMonatCent)}
                    art="neutral" />
                </>
              ) : null}
              <Umsatzzeile umbrechen zeichen={<VollKalender groesse={20} />} titel="Abbezahlt"
                unterzeile={r.finanzierung.volltilgung ? "letzte Rate" : r.finanzierung.darlehenCent > 0 ? "nicht binnen 50 Jahren" : "kein Darlehen"}
                betrag={r.finanzierung.volltilgung ? monatJahr(`${r.finanzierung.volltilgung}-01`) : "—"} art="neutral" />
              <li className="px-a2 pt-a3 pb-a2">
                <Anteilsbalken
                  beschriftung="Woher das Geld für die Gesamtinvestition kommt"
                  teile={[
                    { name: "Eigenkapital", cent: r.finanzierung.eigenkapitalCent, ton: "gruen" },
                    { name: "Förderung", cent: r.finanzierung.foerderungCent, ton: "blass" },
                    { name: "Darlehen", cent: r.finanzierung.darlehenCent, ton: "beige" },
                  ]}
                />
              </li>
            </Umsatzliste>
          </div>

          <Karte className="mt-a6">
            <h2 className="text-h3">Cashflow nach Steuern, Jahr für Jahr</h2>
            <p className="mt-a2 text-klein text-text/70 lesetext">
              {r.gewinnschwelle.cashflowPositivAb === null
                ? "In keinem der 50 Jahre bleibt nach Bank und Steuer etwas übrig."
                : r.gewinnschwelle.cashflowPositivAb === erstes.jahr
                  ? "Schon im ersten Jahr bleibt nach Bank und Steuer etwas übrig."
                  : `Ab ${r.gewinnschwelle.cashflowPositivAb} bleibt nach Bank und Steuer etwas übrig. Bis dahin zahlen Sie zusammen ${betragEur(r.gewinnschwelle.zuzahlungCent)} zu.`}
            </p>
            <div className="mt-a4">
              <Jahressaeulen
                beschriftung="Cashflow nach Steuern je Jahr"
                legende="Cashflow nach Steuern je Jahr, in EUR"
                werte={r.jahre.map((z) => ({ jahr: z.jahr, cent: z.cashflowNachSteuernCent }))}
              />
            </div>
          </Karte>

          <Karte className="mt-a5">
            <h2 className="text-h3">Was Ihnen gehört</h2>
            <p className="mt-a2 text-klein text-text/70 lesetext">
              Wert des Objekts abzüglich Restschuld. Nach zehn vollen Jahren {betragEur(r.jahre.find((z) => z.jahr === r.erstesVollesJahr + 9)?.nettovermoegenCent)},
              nach dreißig {betragEur(r.jahre.find((z) => z.jahr === r.erstesVollesJahr + 29)?.nettovermoegenCent)}.
            </p>
            <div className="mt-a4">
              <Vermoegensverlauf
                beschriftung="Wert, Restschuld und Vermögen je Jahr"
                punkte={r.jahre.map((z) => ({ jahr: z.jahr, wertCent: z.wertCent, restschuldCent: z.restschuldCent, nettovermoegenCent: z.nettovermoegenCent }))}
              />
            </div>
          </Karte>

          <Umsatzliste titel="Gewinnschwelle" className="mt-a6">
            <Umsatzzeile umbrechen zeichen={<VollVerlauf groesse={20} />} titel="Cashflow erstmals positiv"
              betrag={r.gewinnschwelle.cashflowPositivAb ? String(r.gewinnschwelle.cashflowPositivAb) : "nicht absehbar"}
              art={r.gewinnschwelle.cashflowPositivAb ? "gut" : "hinweis"} />
            <Umsatzzeile umbrechen zeichen={<VollVerlauf groesse={20} />} titel="Summe der Cashflows erstmals positiv"
              betrag={r.gewinnschwelle.kumuliertPositivAb ? String(r.gewinnschwelle.kumuliertPositivAb) : "nicht absehbar"}
              art={r.gewinnschwelle.kumuliertPositivAb ? "gut" : "hinweis"} />
            <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Eigenkapital zurück" info="Das Jahr, in dem der Cashflow Ihr Eigenkapital zurückgebracht hat, ohne Verkauf."
              betrag={r.gewinnschwelle.eigenkapitalZurueckAb ? String(r.gewinnschwelle.eigenkapitalZurueckAb) : "nicht binnen 50 Jahren"}
              art={r.gewinnschwelle.eigenkapitalZurueckAb ? "gut" : "hinweis"} />
          </Umsatzliste>

          {r.verkauf ? (
            <Umsatzliste titel={`Verkauf Ende ${r.verkauf.jahr}, nach ${r.verkauf.haltedauerJahre} Jahren`} className="mt-a6">
              <Umsatzzeile umbrechen zeichen={<VollHaus groesse={20} />} ton="gruen" titel="Verkaufspreis"
                unterzeile={`mit ${prozent(k.eingaben.wertsteigerungHundertstel)} Wertsteigerung im Jahr`}
                betrag={betrag(r.verkauf.verkaufspreisCent)} art="plus" />
              <Umsatzzeile umbrechen zeichen={<VollBeleg groesse={20} />} titel="Verkaufskosten"
                betrag={betrag(r.verkauf.verkaufskostenCent)} art="minus" />
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Restschuld ablösen"
                unterzeile={r.verkauf.vorZinsbindungsende ? "vor Ende der Zinsbindung, Vorfälligkeitsentschädigung nicht eingerechnet" : "an die Bank"}
                unterzeileArt={r.verkauf.vorZinsbindungsende ? "pruefen" : "neutral"}
                betrag={betrag(r.verkauf.restschuldCent)} art="minus" />
              <Umsatzzeile umbrechen zeichen={<VollFinanzen groesse={20} />} titel="Steuer auf den Gewinn"
                info={ERKLAERUNG.verkaufssteuer}
                unterzeile={r.verkauf.steuerfrei ? "steuerfrei nach mehr als zehn Jahren, nicht geprüft" : "geschätzt, nicht geprüft"}
                unterzeileArt="pruefen"
                betrag={betrag(r.verkauf.steuerCent)} art={r.verkauf.steuerCent > 0 ? "minus" : "neutral"} />
              <li aria-hidden="true" className="mx-a2 my-a1 border-t border-beige-32" />
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} ton="blau" titel="Erlös aus dem Verkauf"
                betrag={betrag(r.verkauf.erloesCent)} art={nachVorzeichen(r.verkauf.erloesCent)} fett />
              <Umsatzzeile umbrechen zeichen={<VollVerlauf groesse={20} />} titel="Cashflows bis dahin"
                info="Die Cashflows nach Steuern bis zum Verkauf, zusammen." betrag={betrag(r.verkauf.cashflowsCent)} art={nachVorzeichen(r.verkauf.cashflowsCent)} />
              <Umsatzzeile umbrechen zeichen={<VollEuro groesse={20} />} titel="Eingesetztes Eigenkapital"
                betrag={betrag(r.finanzierung.eigenkapitalCent)} art="minus" />
              <li aria-hidden="true" className="mx-a2 my-a1 border-t border-beige-32" />
              <Umsatzzeile umbrechen zeichen={<VollVerlauf groesse={20} />} ton={r.verkauf.gesamtgewinnCent >= 0 ? "gruen" : "rot"}
                titel="Gewinn über die ganze Zeit" betrag={betrag(r.verkauf.gesamtgewinnCent)}
                art={nachVorzeichen(r.verkauf.gesamtgewinnCent)} fett />
              <Umsatzzeile umbrechen zeichen="%" titel="Rendite pro Jahr auf das Eigenkapital" info={`Der interne Zinsfuß über die ganze Haltedauer. ${ERKLAERUNG.zinsfuss}`}
                betrag={prozent(r.verkauf.renditeHundertstel)}
                art={(r.verkauf.renditeHundertstel ?? 0) >= 0 ? "gut" : "fehler"} />
            </Umsatzliste>
          ) : null}

          <section className="mt-a6">
            <div className="mb-a2 flex items-baseline justify-between gap-a3 px-a1">
              <h2 className="text-h3">Vorschau je Jahr</h2>
              <Textknopf onClick={() => setAlleJahre((a) => !a)}>
                {alleJahre ? "Nur die ersten zehn Jahre" : "Alle 50 Jahre zeigen"}
              </Textknopf>
            </div>
            <Datentabelle
              beschriftung="Vorschau je Jahr"
              spalten={spalten}
              zeilen={alleJahre ? r.jahre : r.jahre.slice(0, 10)}
              schluessel={(z) => String(z.jahr)}
              leer="Keine Jahre."
            />
          </section>
        </>
      ) : null}

      {/* Entfernen auch ohne Ergebnis: eine Bewertung, die nicht zu rechnen
          ist, soll nicht stehen bleiben muessen. */}
      {k ? (
        <div className="mt-a6 flex min-h-[44px] items-center">
          {rueckfrage ? (
            <EntfernenRueckfrage
              name="Diese Bewertung"
              gespeichert={false}
              laeuft={entfernt}
              onEntfernen={entfernen}
              onDochNicht={() => setRueckfrage(false)}
            />
          ) : (
            <Textknopf onClick={() => setRueckfrage(true)} className="text-red">Bewertung entfernen</Textknopf>
          )}
        </div>
      ) : null}
    </>
  );
}
