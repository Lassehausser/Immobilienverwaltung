"use client";

import { ANKER } from "@/components/tour/anker";
import { useEffect, useRef, useState } from "react";
import { Seitenkopf } from "@/components/seitenkopf";
import { Jahresauswahl } from "@/components/jahresauswahl";
import { Karte, Hinweis } from "@/components/schale";
import { Monatsbalken, Restschuldverlauf } from "@/components/diagramme";
import { istlage } from "@/components/finanzkacheln";
import { mietgruppeVon } from "@/components/miete-bestaetigen";
import { FinanzenAnsicht, Weiterewerte } from "@/components/finanzen-ansicht";
import { VollHaus } from "@/components/icons";
import { Umsatzliste, Umsatzzeile } from "@/components/umsatzliste";
import { api, ApiFehler, type Finanzuebersicht, type Kaufbewertungseintrag } from "@/app/anbindung";
import { anzahl, betrag, betragEur, datum, prozent } from "@/app/anbindung/format";
import { Datentabelle, type Spalte } from "@/components/datentabelle";
import { Hinweiskarte } from "@/components/umsatzliste";
import { Knopf, Verweisknopf, Textverweis } from "@/components/knopf";
import { Liste } from "@/components/feld";
import { useRouter } from "next/navigation";
import { darlehenNeuHref } from "@/components/darlehen-weg";
import { VollEuro } from "@/components/icons";

/* ===========================================================================
   Finanzen - der Bestand in Zahlen (ADR 0109).

   Was hereinkommt, was der Vermieter traegt, was die Bank bekommt, was uebrig
   bleibt: ueber alle Haeuser als Summe, darunter je Haus eine Zeile, und von
   dort der Weg zum einzelnen Haus mit seiner Finanzierung.

   Anders als die Startseite ist das hier ein Armaturenbrett, und zwar mit
   Absicht: ADR 0082 verbietet Kacheln und Summen auf /start, weil dort
   Aufgaben stehen. Hier stehen Ergebnisse. Die Seite rechnet nichts - jede
   Zahl, jedes Vorzeichen und jede Rendite kommt von der Datenquelle, die
   Seite waehlt nur aus und beschriftet.

   Das Jahr ist das Jahr, in dem das Wirtschaftsjahr beginnt, wie bei den
   Abrechnungen. Ein Haus mit Wirtschaftsjahr ab August steht im Jahr 2025
   mit August 2025 bis Juli 2026.
   =========================================================================== */

export default function Finanzen() {
  const router = useRouter();
  const [jahr, setJahr] = useState<number>(() => new Date().getFullYear());
  /* Das gewaehlte Jahr fuer die Antwort auf das Bestaetigen der Miete: kommt
     sie, nachdem der Reiter gewechselt hat, wird sie verworfen (Lasses
     Durchsicht zu #1244). */
  const jahrJetzt = useRef(jahr);
  useEffect(() => { jahrJetzt.current = jahr; }, [jahr]);
  const [daten, setDaten] = useState<Finanzuebersicht | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Geladen wird, solange die Antwort nicht zum gewaehlten Jahr passt. Kein
     eigener Merker: ein setState im Effekt-Rumpf ist ein Lint-Fehler, und
     die Antwort traegt ihr Jahr ohnehin. */
  const laedt = fehler === null && (daten === null || daten.jahr !== jahr);
  /* Zahlen eines anderen Jahres stehen nur, solange das gewaehlte laedt -
     blass und gesperrt. Scheitert das Laden, stehen sie gar nicht: sonst
     staenden die alten Zahlen unter dem neuen Jahr (Gesamtpruefung vom
     2026-10-19). */
  const zeigen = daten !== null && (fehler === null || daten.jahr === jahr);
  /* Zaehlt die Ladeversuche; "Wiederholen" laedt neu. */
  const [ladeversuch, setLadeversuch] = useState(0);
  /* Der Fehler gehoert zum Jahr, in dem er kam: ein Wechsel nimmt ihn mit. */
  const wechseln = (j: number) => { setFehler(null); setJahr(j); };
  const nochmal = () => { setFehler(null); setLadeversuch((n) => n + 1); };
  /* Die Bewertungen vor dem Kauf (ADR 0349). Unabhaengig vom Jahr und von
     den Objekten: ein Kaufkandidat ist noch keines. Null, solange geladen
     wird oder das Laden scheiterte - dann steht der Abschnitt ohne Liste. */
  const [bewertungen, setBewertungen] = useState<Kaufbewertungseintrag[] | null>(null);
  /* Scheitert das Laden, steht das da - und nicht die Einladung zur ersten
     Bewertung, als gaebe es keine (Durchsicht vom 2026-10-13). */
  const [bewertungenFehler, setBewertungenFehler] = useState<string | null>(null);
  useEffect(() => {
    let aktiv = true;
    api()
      .kaufbewertungenLaden()
      .then((l) => { if (aktiv) setBewertungen(l); })
      .catch((e: unknown) => {
        if (aktiv) setBewertungenFehler(e instanceof ApiFehler ? e.message : "Die Bewertungen konnten nicht geladen werden.");
      });
    return () => { aktiv = false; };
  }, []);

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
  }, [jahr, ladeversuch]);

  const jahre = daten?.jahre ?? [jahr];
  const objekte = daten?.objekte ?? [];
  const ohneKaufpreis = objekte.filter((o) => o.kennzahlen.kaufpreisCent === null);

  const unterzeile = daten
    ? objekte.length === 1
      ? `Wirtschaftsjahr ${jahr}, ${objekte[0].bezeichnung}`
      : `Wirtschaftsjahr ${jahr}, ${anzahl(objekte.length)} Objekte`
    : undefined;


  /* Alle Darlehen, je Objekt in der Reihenfolge der Objekte. Nur
     zusammengestellt, nicht gerechnet. */
  const darlehen = objekte.flatMap((o) =>
    o.darlehen.map((d) => ({ ...d, objektId: o.objekt_id, objekt: o.bezeichnung })),
  );
  type Darlehenszeile = (typeof darlehen)[number];
  const darlehenSpalten: Spalte<Darlehenszeile>[] = [
    { schluessel: "objekt", kopf: "Objekt", nowrap: true, zelle: (d) => d.objekt },
    { schluessel: "name", kopf: "Darlehen", nowrap: true, zelle: (d) => d.bezeichnung },
    { schluessel: "zins", kopf: "Sollzins", rechts: true, nowrap: true, zelle: (d) => prozent(d.zinsHundertstel) },
    { schluessel: "rate", kopf: "Rate je Monat", rechts: true, nowrap: true, zelle: (d) => betrag(d.rateMonatCent) },
    { schluessel: "zinsjahr", kopf: "Zins im Jahr", rechts: true, nowrap: true, zelle: (d) => betrag(d.zinsCent) },
    { schluessel: "tilgung", kopf: "Tilgung im Jahr", rechts: true, nowrap: true, zelle: (d) => betrag(d.tilgungCent) },
    { schluessel: "rest", kopf: "Restschuld am Ende", rechts: true, nowrap: true, zelle: (d) => betrag(d.restschuldEndeCent) },
    { schluessel: "bindung", kopf: "Zinsbindung bis", nowrap: true, zelle: (d) => (d.zinsbindungBis ? datum(d.zinsbindungBis) : "—") },
    {
      schluessel: "oeffnen",
      kopf: "",
      nowrap: true,
      zelle: (d) => (
        <Textverweis href={`/finanzen/${encodeURIComponent(d.objektId)}#finanzierung`} className="text-klein">
          Ändern
        </Textverweis>
      ),
    },
  ];

  return (
    <>
      <div data-tour={ANKER.finanzenKopf}>
        <Seitenkopf
          titel="Finanzen"
          unterzeile={unterzeile}
          aktion={<Verweisknopf href="/finanzen/bewertungen/neu">Objekt vor dem Kauf bewerten</Verweisknopf>}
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

      {daten ? (
        <Jahresauswahl className="mt-a5" jahre={jahre} jahr={jahr} onWechsel={wechseln} />
      ) : null}

      {laedt && !daten ? (
        <p role="status" className="mt-a5 text-klein text-text/60">Finanzen werden geladen …</p>
      ) : null}

      {zeigen && objekte.length === 0 ? (
        <Karte className="mt-a5">
          <h3>Noch kein Objekt angelegt</h3>
          <p className="mt-a2 text-text/70 lesetext">
            Legen Sie zuerst ein Objekt an.
          </p>
        </Karte>
      ) : null}

      {daten && zeigen && objekte.length > 0 ? (
        <div className={laedt ? "opacity-60 uebergang-bedien" : "uebergang-bedien"} aria-busy={laedt} inert={laedt}>
          {/* Das Jahr der Zahlen, nicht des Reiters: "Vollständig gezahlt"
              geht an das Jahr, das zu sehen ist. */}
          <FinanzenAnsicht
            k={daten.gesamt}
            jahr={daten.jahr}
            /* Je Jahr neu: eine eingeschaltete Annahme gilt nicht fuer ein
               anderes Jahr (#1234). */
            key={daten.jahr}
            annahme={daten.gesamt_unter_annahme ?? null}
            kaufpreisFehlt={ohneKaufpreis.map((o) => ({
              href: `/finanzen/${encodeURIComponent(o.objekt_id)}#finanzierung`,
              bezeichnung: o.bezeichnung,
            }))}
            /* Bei einem Objekt direkt zu seiner Finanzierung, bei mehreren zur
               Liste "Je Objekt" - welches Objekt, entscheidet der Vermieter. */
            /* Alle Mietverhaeltnisse ohne Kaltmiete; der Knopf fuehrt zu den
               Mietverhaeltnissen des ersten Objekts, dem eine fehlt (ADR
               0318, #744). */
            kaltmieteFehlt={(() => {
              const mit = daten.objekte.filter((o) => (o.kaltmiete_fehlt ?? []).length > 0);
              return mit.length > 0
                ? { liste: mit.flatMap((o) => o.kaltmiete_fehlt ?? []), href: `/objekte/${encodeURIComponent(mit[0].objekt_id)}/mietverhaeltnisse` }
                : undefined;
            })()}
            /* Ein Objekt: gleich in sein offenes Formular. Mehrere: zur Frage
               „Für welches Objekt?“ unter „Ihre Darlehen“ (components/darlehen-weg.ts). */
            darlehenHref={
              daten.objekte.length === 1
                ? darlehenNeuHref(daten.objekte[0].objekt_id)
                : "#darlehen"
            }
            /* Miete noch nicht bestaetigt und ungepruefte Vertraege, je Haus
               (ADR 0398, 0399; #702). Die Antwort ersetzt den Stand. */
            mieteOffen={daten.objekte.map((o) => mietgruppeVon(o, daten.jahr))}
            vertraegeUngeprueft={daten.objekte.flatMap((o) => o.vertrag_unbestaetigt ?? [])}
            onMiete={(d) => { if (d.jahr === jahrJetzt.current) setDaten(d); }}
          />

          {/* Das Monatsdiagramm nur mit Zahlungen je Monat: ohne sie zeigte es
              jeden Monat denselben Soll-Balken und sagte nichts (Rückmeldung
              des Projektinhabers vom 2026-09-30 zur Startseite). */}
          {istlage(daten.gesamt) === "monatlich" ? (
          <section className="mt-a6">
            <h2 className="mb-a2 px-a1 text-h3">Einnahmen je Monat</h2>
            <Karte>
              <Monatsbalken
                monate={daten.monate}
                ist={istlage(daten.gesamt)}
                beschriftung={`Soll und eingegangene Einnahmen je Monat, Wirtschaftsjahr ${jahr}`}
              />
            </Karte>
          </section>
          ) : null}

          {/* Sprungziel von "Darlehen erfassen" bei mehreren Objekten. */}
          <div id="je-objekt" className="scroll-mt-a6">
          <Umsatzliste titel="Je Objekt" className="mt-a6">
            {objekte.map((o) => (
              <Umsatzzeile
                key={o.objekt_id}
                /* Ein Haus statt eines Kuerzels aus Strasse und Hausnummer
                   ("B5"), seit dem 2026-10-05: hier geht es um das Objekt. */
                zeichen={<VollHaus groesse={20} />}
                ton="blau"
                titel={o.bezeichnung}
                /* Fehlt eine Kaltmiete, steht nicht "0,00 EUR" (ADR 0318,
                   Punkt 6, #744). */
                unterzeile={(o.kaltmiete_fehlt ?? []).length > 0 ? "Kaltmiete fehlt" : `Kaltmiete ${betragEur(o.kennzahlen.sollKaltmieteCent)}`}
                betrag={betrag(o.kennzahlen.cashflowCent)}
                art={o.kennzahlen.cashflowCent < 0 ? "fehler" : "neutral"}
                href={`/finanzen/${encodeURIComponent(o.objekt_id)}`}
              />
            ))}
          </Umsatzliste>
          </div>

          {/* --- Ihre Darlehen: alle Darlehen aller Objekte an einer Stelle
              (Projektinhaber, 2026-10-01: "wo kann ich mein Darlehen
              anschauen"). Bis dahin standen sie nur auf der Seite des
              einzelnen Objekts. Jede Zahl vom Server, je Darlehen; eine
              Summe ueber alle steht unter "Weitere Kennzahlen"
              (Darlehenssumme) und wird hier nicht gebildet. --- */}
          <section id="darlehen" className="mt-a6 scroll-mt-a6">
            <h2 className="mb-a2 px-a1 text-h3">Ihre Darlehen</h2>
            {darlehen.length > 0 ? (
              <Karte>
                <Datentabelle
                  beschriftung={`Darlehen aller Objekte, Wirtschaftsjahr ${jahr}`}
                  spalten={darlehenSpalten}
                  zeilen={darlehen}
                  schluessel={(d) => d.id}
                  strich={(d) => (d.laeuft ? "neutral" : "pruefen")}
                  leer="Kein Darlehen."
                />
                <p className="mt-a2 text-klein text-text/60">
                  Beträge in EUR, für das Wirtschaftsjahr {jahr}. Zins und Tilgung sind aus Restschuld, Rate und Sollzins gerechnet.
                </p>
              </Karte>
            ) : (
              <Hinweiskarte
                zeichen={<VollEuro groesse={22} />}
                titel="Noch kein Darlehen erfasst"
                text="Tragen Sie Darlehen je Objekt unter Finanzierung ein. Dann stehen hier Zins, Rate, Tilgung und Restschuld."
                aktion={
                  objekte.length === 1 ? (
                    <Verweisknopf href={darlehenNeuHref(objekte[0].objekt_id)} art="primaer">
                      Darlehen erfassen
                    </Verweisknopf>
                  ) : (
                    /* Bei mehreren Objekten fragt „Darlehen erfassen“ zuerst, für
                       welches; die Wahl führt in dessen offenes Formular. Bis zum
                       2026-10-24 sprang der Knopf nur zur Liste „Je Objekt“. */
                    <Liste
                      beschriftung="Darlehen erfassen für"
                      beschriftungVersteckt
                      value=""
                      onChange={(e) => { if (e.target.value) router.push(darlehenNeuHref(e.target.value)); }}
                      moeglichkeiten={[
                        { wert: "", text: "Darlehen erfassen für …" },
                        ...[...objekte].sort((x, y) => x.bezeichnung.localeCompare(y.bezeichnung, "de")).map((o) => ({ wert: o.objekt_id, text: o.bezeichnung })),
                      ]}
                    />
                  )
                }
              />
            )}
          </section>

          <Weiterewerte k={daten.gesamt} className="mt-a6" />

          {daten.gesamt.darlehenssummeCent > 0 ? (
            <section className="mt-a6">
              <h2 className="mb-a2 px-a1 text-h3">Restschuld über die Jahre</h2>
              <Karte>
                <Restschuldverlauf
                  punkte={daten.restschuldverlauf}
                  beschriftung="Restschuld aller Darlehen am Jahresende"
                />
              </Karte>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* --- Vor dem Kauf bewerten (ADR 0349). Steht auch ohne Objekt: wer
          noch keines hat, ist genau der, der eines bewerten will. --- */}
      <section id="bewertungen" className="mt-a6 scroll-mt-a6">
        {bewertungenFehler ? (
          <Hinweis art="fehler" titel="Bewertungen vor dem Kauf nicht geladen">
            {bewertungenFehler}
          </Hinweis>
        ) : bewertungen === null ? null : bewertungen.length > 0 ? (
          <Umsatzliste
            titel="Bewertungen vor dem Kauf"
            aktion={<Textverweis href="/finanzen/bewertungen/neu" className="text-klein">Neue Bewertung</Textverweis>}
          >
            {bewertungen.map((b) => (
              <Umsatzzeile
                key={b.id}
                zeichen={<VollHaus groesse={20} />}
                titel={b.bezeichnung}
                unterzeile={
                  b.cashflow_nach_steuern_monat_cent === null
                    ? "Angaben prüfen, so lässt sich nicht rechnen"
                    : `Gesamtinvestition ${betragEur(b.gesamt_cent)}, Bruttomietrendite ${prozent(b.bruttomietrendite_hundertstel)}`
                }
                unterzeileArt={b.cashflow_nach_steuern_monat_cent === null ? "pruefen" : "neutral"}
                betrag={b.cashflow_nach_steuern_monat_cent === null ? undefined : betrag(b.cashflow_nach_steuern_monat_cent)}
                art={(b.cashflow_nach_steuern_monat_cent ?? 0) < 0 ? "fehler" : "gut"}
                href={`/finanzen/bewertungen/${encodeURIComponent(b.id)}`}
                umbrechen
              />
            ))}
          </Umsatzliste>
        ) : (
          <Hinweiskarte
            zeichen={<VollHaus groesse={22} />}
            titel="Möchten Sie ein Objekt vor dem Kauf bewerten?"
            text="Aus Kaufpreis, Kaltmiete, Kosten und Finanzierung rechnet die Bewertung, was je Monat übrig bleibt, wann sich das Objekt trägt und wie Ihr Vermögen wächst."
            aktion={<Verweisknopf href="/finanzen/bewertungen/neu">Bewertung beginnen</Verweisknopf>}
          />
        )}
      </section>
    </>
  );
}
