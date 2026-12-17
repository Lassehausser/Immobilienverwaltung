"use client";

import { kaltmieteFehltText } from "@/app/texte/kaltmiete-fehlt";
import { useState } from "react";
import { amServer, type FehlendeKaltmiete, type Finanzuebersicht, type UnbestaetigterVertrag, type UnterAnnahme } from "@/app/anbindung";
import { monatText } from "./zahlungsfrage";
import { Textknopf } from "./knopf";
import { MieteBestaetigen, VertraegeUngeprueft, type Mietgruppe } from "./miete-bestaetigen";
import { Heldenkarte, Hinweiskarte, Umsatzliste, Umsatzzeile, Zeileninfo } from "./umsatzliste";
import { ERKLAERUNG } from "./finanzkacheln";
import { Verweisknopf } from "./knopf";
import { Hinweis } from "./schale";
import { AusgabenKarte } from "./ausgaben-karte";
import { VollBeleg, VollEuro, VollHaus, VollVerlauf } from "./icons";
import type { Finanzkennzahlen } from "@/app/anbindung";
import { kaltmieteAmBeschriftung } from "@/app/texte/kaltmiete-am";
import { anzahl, betrag, betragEur, faktor, prozent } from "@/app/anbindung/format";

/* ===========================================================================
   Finanzen in der Revolut-Richtung (Entwurf 2026-09-29).

   Oben die eine Zahl, auf die es ankommt - der Cashflow vor Steuern - gross
   auf dem Verlauf. Darunter die Rechnung dorthin als Liste wie Kontoumsaetze:
   was hereinkommt mit "+", was abgeht mit "−". Die Rendite erscheint erst,
   wenn sie berechenbar ist; vorher steht an ihrer Stelle eine Karte mit der
   Handlung, die sie berechenbar macht.

   Die Ansicht rechnet nichts: jede Zeile ist ein Feld vom Server.
   =========================================================================== */

export type Kaufpreisluecke = { href: string; bezeichnung: string };

export function FinanzenAnsicht({
  k: bestaetigt,
  annahme = null,
  jahr,
  kaufpreisFehlt,
  darlehenHref,
  kaltmieteFehlt,
  mieteOffen = [],
  vertraegeUngeprueft = [],
  onMiete,
}: {
  k: Finanzkennzahlen;
  jahr: number;
  kaufpreisFehlt: readonly Kaufpreisluecke[];
  /* Mietverhaeltnisse ohne Kaltmiete (ADR 0318, Punkt 6, #744), und wohin
     der Knopf zum Eintragen fuehrt. Solange eine fehlt, rechnet der Server
     keine Rendite; die Karte sagt warum, statt "—" ohne Grund. */
  kaltmieteFehlt?: { liste: readonly FehlendeKaltmiete[]; href: string };
  /* Wohin "Darlehen erfassen" fuehrt, solange keines erfasst ist: zum
     Abschnitt Finanzierung des Objekts. Fehlt es, steht kein Knopf. */
  darlehenHref?: string;
  /* Miete noch nicht bestaetigt, je Haus (ADR 0399, #702), und was nach dem
     Bestaetigen mit der Antwort geschieht. Ohne `onMiete` keine Zeile. */
  mieteOffen?: readonly Mietgruppe[];
  vertraegeUngeprueft?: readonly UnbestaetigterVertrag[];
  onMiete?: (d: Finanzuebersicht) => void;
  /* Dieselben Kennzahlen unter der Annahme „seit der letzten Bestaetigung
     alles bezahlt“, vom Server (#1234, ADR 0399, Folgen). Null: kein
     Unterschied, dann gibt es keinen Schalter. */
  annahme?: UnterAnnahme | null;
}) {
  /* Die Annahme nur auf Wunsch und nur fuer diesen Besuch: die Wahl wird
     nicht gemerkt, der bestaetigte Stand ist immer der Anfang (#1234). Keine
     Zahl wird hier gerechnet; mit Annahme gelten die Kennzahlen des Servers
     unter `annahme`. Die Monatsbalken der Seite bleiben die bestaetigten. */
  const [annahmeAn, setAnnahmeAn] = useState(false);
  const k = annahmeAn && annahme ? annahme.kennzahlen : bestaetigt;
  const annahmeSeit = annahme ? monatText(annahme.angenommenAb.slice(0, 7)) : null;
  /* Eingegangenes minus Soll der begonnenen Monate, vom Server (#1178,
     Punkt 1; ADR 0393). Bis zum 2026-10-19 rechnete die Seite selbst
     `istCent - sollGesamtCent`, gegen das Soll des ganzen Jahres. */
  const differenz = k.abweichungVomSollCent ?? null;
  const kaltmieteText = kaltmieteFehlt ? kaltmieteFehltText(kaltmieteFehlt.liste) : null;

  return (
    <>
      {/* Solange Kostenzeilen keinen Verteilerschluessel haben, zaehlen sie
          weder zu den Vermieterkosten noch zum Leerstandsanteil, und alles,
          was daraus folgt, ist vorlaeufig (ADR 0254, #605 Punkt 4). Die Zahl
          kommt vom Server. */}
      {k.kostenNochNichtVerteiltZeilen > 0 ? (
        <Hinweis art="pruefen" titel="Kennzahlen vorläufig" className="mt-a4">
          {k.kostenNochNichtVerteiltZeilen === 1
            ? "Eine Kostenzeile hat noch keinen Verteilerschlüssel."
            : `${anzahl(k.kostenNochNichtVerteiltZeilen)} Kostenzeilen haben noch keinen Verteilerschlüssel.`}{" "}
          Vermieterkosten, Nettomietertrag, Cashflow und Renditen sind vorläufig, bis die Abrechnung sie verteilt.
        </Hinweis>
      ) : null}
      {/* Der Schalter nur, wenn die Annahme etwas aendert. Eingeschaltet ein
          Kasten, damit die Zahlen nie fuer den bestaetigten Stand gehalten
          werden. PLATZHALTER fuer den Wortlaut. */}
      {annahme && annahmeSeit ? (
        <div className="mt-a4 flex flex-wrap items-center gap-a3">
          <Textknopf aria-pressed={annahmeAn} onClick={() => setAnnahmeAn((x) => !x)} className="text-klein">
            {annahmeAn ? "Nur bestätigte Zahlungen zeigen" : `Annehmen: alles bezahlt seit ${annahmeSeit}`}
          </Textknopf>
        </div>
      ) : null}
      {annahmeAn && annahmeSeit ? (
        <Hinweis art="pruefen" titel={`Annahme: alles bezahlt seit ${annahmeSeit}`} className="mt-a3">
          Nicht bestätigt. Eingegangen, Soll bis heute und Abweichung nehmen an, dass seitdem jede Miete gezahlt wurde.
        </Hinweis>
      ) : null}
      <div className="mt-a4">
        <Heldenkarte
          beschriftung="Cashflow vor Steuern"
          betrag={betrag(k.cashflowCent)}
          unterzeile={
            k.tilgungCent > 0
              ? `Wirtschaftsjahr ${jahr}. Mit Tilgung bauen Sie ${betragEur(k.vermoegenszuwachsCent)} Vermögen auf.`
              : `Wirtschaftsjahr ${jahr}`
          }
          kennwerte={[
            { beschriftung: "Kaltmiete", wert: betragEur(k.sollKaltmieteCent) },
            { beschriftung: "Nettomietertrag", wert: betragEur(k.nettoMietertragCent) },
            { beschriftung: "Leerstand", wert: prozent(k.leerstandsquoteHundertstel) },
          ]}
        />
      </div>

      {/* Rechnung und Nebeninformationen nebeneinander, gleich hoch. */}
      <div className="mt-a6 grid gap-a5 desktop:grid-cols-2">
      <Umsatzliste titel="Von der Miete zum Cashflow">
        <Umsatzzeile
          zeichen={<VollHaus groesse={20} />}
          ton="gruen"
          titel="Kaltmiete"
          /* „Soll laut Vertrag“ steht seit dem 2026-11-05 im Info-Knopf
             (Nico); unter der Zeile bleibt nur, was fehlt. */
          info={`Das Soll laut Vertrag. ${ERKLAERUNG.kaltmiete}`}
          unterzeile={k.mieteBekannt ? undefined : "unvollständig, Mietstufe fehlt"}
          unterzeileArt="pruefen"
          betrag={betrag(k.sollKaltmieteCent)}
          art="plus"
        />
        <Umsatzzeile
          zeichen={<VollBeleg groesse={20} />}
          titel="Vermieterkosten"
          info={ERKLAERUNG.vermieterkosten}
          unterzeile={`von ${betragEur(k.kostenGesamtCent)} Betriebskosten`}
          betrag={betrag(k.vermieterkostenCent)}
          art="minus"
        />
        {k.kapitaldienstCent > 0 ? (
          <>
            <Umsatzzeile
              zeichen={<VollEuro groesse={20} />}
              titel="Zinsen"
          info={ERKLAERUNG.kapitaldienst}
              betrag={betrag(k.zinsCent)}
              art="minus"
            />
            <Umsatzzeile
              zeichen={<VollEuro groesse={20} />}
              titel="Tilgung"
          info={`Der Teil der Rate, der die Schulden abbaut. ${ERKLAERUNG.kapitaldienst}`}
              betrag={betrag(k.tilgungCent)}
              art="minus"
            />
          </>
        ) : (
          <Umsatzzeile
            zeichen={<VollEuro groesse={20} />}
            titel="Kapitaldienst"
          info={ERKLAERUNG.kapitaldienst}
            /* Der Weg zum Darlehen stand nur ganz unten auf der Seite des
               Objekts und war nicht zu finden (Projektinhaber, 2026-10-01).
               Die ganze Zeile fuehrt dorthin. Ein Knopf daneben drueckte in
               der halben Breite "Kapitaldienst" auf zwei Zeilen. */
            unterzeile={darlehenHref ? "kein Darlehen erfasst, hier eintragen" : "kein Darlehen erfasst"}
            href={darlehenHref}
            betrag={betrag(0)}
            art="neutral"
          />
        )}
        <li aria-hidden="true" className="mx-a2 my-a1 border-t border-beige-32" />
        <Umsatzzeile
          zeichen={<VollVerlauf groesse={20} />}
          ton="blau"
          titel="Cashflow vor Steuern"
          info={ERKLAERUNG.cashflow}
          unterzeile={`Wirtschaftsjahr ${jahr}`}
          betrag={betrag(k.cashflowCent)}
          art={k.cashflowCent < 0 ? "fehler" : k.cashflowCent > 0 ? "plus" : "neutral"}
          fett
        />
      </Umsatzliste>

      <Umsatzliste titel="Außerdem">
        <Umsatzzeile
          zeichen={<VollEuro groesse={20} />}
          titel="Vorauszahlungen"
          info={ERKLAERUNG.vorauszahlung}
          betrag={betrag(k.sollVorauszahlungCent)}
        />
        <Umsatzzeile
          zeichen="%"
          titel="Leerstand"
          info={ERKLAERUNG.leerstand}
          unterzeile={`${anzahl(k.leerstandstage)} von ${anzahl(k.einheitentage)} Einheitentagen`}
          betrag={prozent(k.leerstandsquoteHundertstel)}
        />
        {differenz !== null ? (
          <Umsatzzeile
            zeichen={<VollEuro groesse={20} />}
            ton={differenz < 0 ? "rot" : "gruen"}
            titel="Eingegangen"
          info={ERKLAERUNG.eingegangen}
            unterzeile={
              (differenz === 0
                ? "wie erwartet"
                : differenz < 0
                  ? `${betragEur(-differenz)} unter Soll`
                  : `${betragEur(differenz)} über Soll`)
              + (k.sollBisHeuteCent != null ? `, Soll bis heute ${betragEur(k.sollBisHeuteCent)}` : "")
            }
            unterzeileArt={differenz < 0 ? "fehler" : "neutral"}
            betrag={betrag(k.istCent)}
          />
        ) : (
          <Umsatzzeile
            zeichen={<VollEuro groesse={20} />}
            ton="blau"
            titel="Eingegangen"
          info={ERKLAERUNG.eingegangen}
            unterzeile="Zahlungen sind noch nicht erfasst"
            /* Nur mit Anbindung am Server, wie auf der Startseite. */
            aktion={amServer("bankverbindungenAuflisten") ? (
              <Verweisknopf href="/einstellungen/bankverbindungen" rueckziel="hier" groesse="klein" className="px-a3 text-klein">
                Bank verbinden
              </Verweisknopf>
            ) : undefined}
          />
        )}
        {/* Kaltmiete ohne bestaetigte Miete: daneben genannt, nicht vom Soll
            abgezogen und nicht rot (#702, ADR 0399). */}
        {(k.kaltmieteNichtErfasstCent ?? 0) > 0 ? (
          <Umsatzzeile
            zeichen={<VollHaus groesse={20} />}
            titel="Kaltmiete nicht erfasst"
            unterzeile="Miete noch nicht bestätigt"
            betrag={betrag(k.kaltmieteNichtErfasstCent)}
            art="neutral"
          />
        ) : null}
      </Umsatzliste>
      </div>

      {/* Die Frage „Miete ‹Jahr› noch nicht bestätigt“ entfaellt, seit das
          Fenster „Mieteingänge“ angebunden ist (ADR 0458, Punkt 1; #1539):
          bestaetigt wird je Monat aus der Kachel der Zentrale. Solange der
          Server die Monate noch nicht liefert, bleibt sie. */}
      {onMiete && !amServer("mieteingaengeLesen") ? <MieteBestaetigen gruppen={mieteOffen} jahr={jahr} onAntwort={onMiete} /> : null}
      <VertraegeUngeprueft liste={vertraegeUngeprueft} />

      {/* Ausgaben und Rendite nebeneinander. Die Rendite steht erst, wenn
          sie berechenbar ist; sonst an ihrer Stelle der Weg zum Kaufpreis. */}
      <div className="mt-a6 grid gap-a5 desktop:grid-cols-2">
        <section aria-labelledby="ausgaben-titel" className="flex min-w-0 flex-col">
          <h2 id="ausgaben-titel" className="mb-a2 px-a1 text-h3">Ausgaben {jahr}</h2>
          <AusgabenKarte k={k} className="flex-1" />
        </section>

      {k.kaufpreisCent !== null ? (
        <Umsatzliste titel="Rendite">
          <Umsatzzeile
            zeichen="%"
            ton="blau"
            titel="Bruttomietrendite"
          info={ERKLAERUNG.bruttomietrendite}
            unterzeile={`Kaufpreis ${betragEur(k.kaufpreisCent)}`}
            betrag={prozent(k.bruttomietrenditeHundertstel)}
          />
          <Umsatzzeile
            zeichen="%"
            ton="blau"
            titel="Nettomietrendite"
          info={ERKLAERUNG.nettomietrendite}
            unterzeile={`Erwerbsnebenkosten ${betragEur(k.nebenkostenCent ?? 0)}`}
            betrag={prozent(k.nettomietrenditeHundertstel)}
          />
          <Umsatzzeile
            zeichen="%"
            ton="blau"
            titel="Eigenkapitalrendite"
          info={ERKLAERUNG.eigenkapitalrendite}
            unterzeile={
              k.tilgungCent > 0
                ? `mit Tilgung ${prozent(k.gesamtrenditeHundertstel)}`
                : k.eigenkapitalCent === null
                  ? undefined
                  : `Eigenkapital ${betragEur(k.eigenkapitalCent)}`
            }
            betrag={prozent(k.eigenkapitalrenditeHundertstel)}
          />
          <Umsatzzeile
            zeichen="×"
            ton="blau"
            titel="Kaufpreisfaktor"
          info={ERKLAERUNG.kaufpreisfaktor}
            betrag={faktor(k.kaufpreisfaktorZehntel)}
          />
        </Umsatzliste>
      ) : null}

      {kaufpreisFehlt.length > 0 || kaltmieteText ? (
        <section aria-label="Rendite" className="flex min-w-0 flex-col gap-a3">
          <h2 className="px-a1 text-h3">Rendite</h2>
        {kaltmieteText && kaltmieteFehlt ? (
          <Hinweiskarte
            zeichen="€"
            titel={kaltmieteText.titel}
            text={kaltmieteText.satz}
            aktion={
              <Verweisknopf href={kaltmieteFehlt.href} rueckziel="hier" art="primaer">
                Kaltmiete eintragen
              </Verweisknopf>
            }
          />
        ) : null}
        {kaufpreisFehlt.length > 0 ? (
        <Hinweiskarte
          className="flex-1"
          zeichen="%"
          titel={k.kaufpreisCent !== null ? "Rendite unvollständig" : "Rendite noch nicht berechenbar"}
          text={
            kaufpreisFehlt.length === 1
              ? `Für ${kaufpreisFehlt[0].bezeichnung} ist kein Kaufpreis erfasst. Mit Kaufpreis erscheinen hier Brutto-, Netto- und Eigenkapitalrendite.`
              : `Für ${anzahl(kaufpreisFehlt.length)} Objekte ist kein Kaufpreis erfasst. Mit Kaufpreis erscheinen hier Brutto-, Netto- und Eigenkapitalrendite.`
          }
          aktion={
            <Verweisknopf href={kaufpreisFehlt[0].href} art="primaer">
              Kaufpreis erfassen
            </Verweisknopf>
          }
        />
        ) : null}
        </section>
      ) : null}
      </div>
    </>
  );
}

/* Die weiteren Werte als Liste. Was nicht berechenbar ist, steht nicht da. */
export function Weiterewerte({ k, className = "" }: { k: Finanzkennzahlen; className?: string }) {
  const alle: { titel: string; wert: string | null; info?: string }[] = [
    { titel: "Kaltmiete je m² und Monat", wert: k.mieteJeQmMonatCent === null ? null : betragEur(k.mieteJeQmMonatCent), info: ERKLAERUNG.mieteJeQm },
    { titel: kaltmieteAmBeschriftung(k.monatsmieteAm), wert: betragEur(k.monatsmieteAktuellCent) },
    { titel: "Kostenquote", wert: k.kostenquoteHundertstel === null ? null : prozent(k.kostenquoteHundertstel) },
    { titel: "Eigenkapital", wert: k.eigenkapitalCent === null ? null : betragEur(k.eigenkapitalCent) },
    { titel: "Darlehenssumme", wert: k.darlehenssummeCent > 0 ? betragEur(k.darlehenssummeCent) : null },
    { titel: "Restschuld am Ende", wert: k.darlehenssummeCent > 0 ? betragEur(k.restschuldEndeCent) : null },
    { titel: "Beleihung", wert: k.beleihungHundertstel === null ? null : prozent(k.beleihungHundertstel), info: ERKLAERUNG.beleihung },
    { titel: "Schuldendienstdeckung", wert: k.schuldendienstdeckungHundertstel === null ? null : prozent(k.schuldendienstdeckungHundertstel), info: ERKLAERUNG.deckung },
  ];
  const zeilen = alle.filter((z): z is { titel: string; wert: string; info?: string } => z.wert !== null);

  return (
    <Umsatzliste titel="Weitere Kennzahlen" className={className}>
      {zeilen.map((z) => (
        <li key={z.titel} className="flex items-center justify-between gap-a3 px-a2 py-[10px] min-h-[48px]">
          <span className="inline-flex items-center gap-a1 text-text/70">
            {z.titel}
            {z.info ? <Zeileninfo titel={z.titel} text={z.info} /> : null}
          </span>
          <span className="zahlen font-medium">{z.wert}</span>
        </li>
      ))}
    </Umsatzliste>
  );
}
