"use client";

import { useEffect, useId, useState } from "react";
import { useParams } from "next/navigation";
import { absagesatz } from "@/app/texte/serverfehler";
import { fassungensaetze } from "@/app/texte/freigegebene-fassungen";
import { vorauszahlungMitHerkunft } from "@/app/texte/vorauszahlungsherkunft";
import { Hinweis, Ueberschrift } from "@/components/schale";
import { Positionstabelle, type Positionsaenderung } from "@/components/positionstabelle";
import { Doppelbefunde } from "@/components/doppelbefunde";
import { Statusmarke, type Statusart } from "@/components/status";
import { Feld, Info, Kontrollkaestchen, Liste } from "@/components/feld";
import { Knopf, Textknopf } from "@/components/knopf";
import { IconAufwaerts, IconHaken, VollHaken, VollPerson } from "@/components/icons";
import { zeichenFlaeche } from "@/components/umsatzliste";
import { Kostenfragen } from "@/components/kostenfragen";
import { useZahlungszeilen } from "@/components/wann-bezahlt";
import {
  api,
  ApiFehler,
  ABZUGSQUELLEN,
  ABZUGSQUELLE_TEXT,
  kostenart,
  type Abrechnung,
  type Abrechnungsposition,
  type Abzugsquelle,
  type Pruefung,
  type Vorwegabzugsansicht,
  type Vorwegabzugseingabe,
  type Zahlungen,
  type Zahlungsmietverhaeltnis,
} from "@/app/anbindung";
import { anzahl, betrag, betragEur, centAus, datum } from "@/app/anbindung/format";

/* ===========================================================================
   Schritt 2 "Kosten" des Abrechnungslaufs, Iteration 3.

   Oben die Positionstabelle - derselbe Baustein wie auf der
   Abrechnungsseite. Kosten je Kostenart summieren, nicht umlagefaehige
   aussortieren: das ist die Tabelle mit ihrem Haekchen.

   Dazwischen, seit dem 2026-09-22, der Vorwegabzug fuer gewerbliche
   Einheiten (ADR 0148, Issue #158): je Kostenart der Betrag, der auf das
   Gewerbe entfaellt, und woher die Zahl stammt. Seit ADR 0266 (Issue #626)
   je Kostenart und Einheit: die Einheit, die ihn verursacht, traegt ihn, und
   der Rest wird ohne sie verteilt; "in der Pauschalmiete inbegriffen" heisst,
   der Vermieter traegt ihn. Angeboten nur, wenn der
   Server sagt, dass das Objekt Gewerbe hat - oder wenn schon Zeilen stehen.
   Die Software rechnet den Betrag nicht aus und schlaegt ihn nicht vor;
   ob ein Abzug noetig ist, entscheidet der Vermieter.

   Darunter die Zahlungen je Einheit, nach dem Board: "Bankkonto
   angebunden? nein -> eingegangene Zahlungen selbst bestaetigen;
   Zahlungsluecke pruefen, Verzug und Ueberzahlung markiert." Ohne Bank
   traegt der Vermieter Soll (Vorauszahlung laut Vertrag) und Ist
   (eingegangen) ein; das System markiert Rueckstand oder Ueberzahlung.
   Die Differenz kommt aus der Datenquelle, die Seite zeigt sie nur.

   Soll gehoert zu den Stammdaten (vorauszahlung_zeitraum) und wird dort
   vorbelegt, sobald es die Seite gibt. Bis dahin steht es hier.

   Eingaben werden beim Verlassen des Feldes gespeichert; ein Betrag, der
   nicht lesbar ist, wird nicht gespeichert und gesagt.
   =========================================================================== */

const standText: Record<Zahlungsmietverhaeltnis["stand"], { art: Statusart; text: (z: Zahlungsmietverhaeltnis) => string }> = {
  vollstaendig: { art: "erfolg", text: () => "vollständig" },
  rueckstand: { art: "pruefen", text: (z) => `Rückstand ${betragEur(-(z.differenz_cent ?? 0))}` },
  ueberzahlung: { art: "pruefen", text: (z) => `Überzahlung ${betragEur(z.differenz_cent ?? 0)}` },
  offen: { art: "neutral", text: () => "nicht bestätigt" },
};

/* Welche Schluessel einen Vorwegabzug tragen: seit ADR 0288 (Issue #669)
   jeder, der nach einer Groesse verteilt - Wohnflaeche, Miteigentumsanteile,
   Einheiten, Personen, Verbrauch. Keinen tragen der Messdienst, die
   Direktzuordnung und "nicht umlagefaehig". Bis zum 2026-10-06 bot die Seite
   den Abzug nur bei Wohnflaeche und Anteilen an (ADR 0148), waehrend der
   Server ihn schon bei allen anwandte. */
const OHNE_ABZUG: ReadonlyArray<Abrechnungsposition["umlageschluessel"]> = ["externe_abrechnung", "direktzuordnung", "nicht_umlagefaehig"];
const traegtAbzug = (s: Abrechnungsposition["umlageschluessel"]) => s !== null && !OHNE_ABZUG.includes(s);

/* Eine Zeile, wie sie im Formular steht: der Betrag als Text, bis er beim
   Speichern gelesen wird. */
type AbzugForm = {
  schluessel: string;
  kostenart_code: string;
  betrag: string;
  quelle: Abzugsquelle;
  bemerkung: string;
  /* Leer: noch nicht gewaehlt. Bei genau einer Gewerbeeinheit setzt der
     Server sie selbst ein (ADR 0266). */
  einheit_id: string;
  in_pauschalmiete: boolean;
};

let laufendeNummer = 0;
const kennung = () => `abzug-${++laufendeNummer}`;

function ausAnsicht(v: Vorwegabzugsansicht): AbzugForm[] {
  return v.zeilen.map((z) => ({
    schluessel: kennung(),
    kostenart_code: z.kostenart_code,
    betrag: betrag(z.betrag_cent),
    quelle: z.quelle,
    bemerkung: z.bemerkung ?? "",
    einheit_id: z.einheit_id ?? "",
    in_pauschalmiete: z.in_pauschalmiete ?? false,
  }));
}

export default function Kosten() {
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const [abrechnung, setAbrechnung] = useState<Abrechnung | null>(null);
  const [zahlungen, setZahlungen] = useState<Zahlungen | null>(null);
  const [vorweg, setVorweg] = useState<Vorwegabzugsansicht | null>(null);
  const [abzuege, setAbzuege] = useState<AbzugForm[]>([]);
  const [abzugFehler, setAbzugFehler] = useState<string | null>(null);
  const [abzugGespeichert, setAbzugGespeichert] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  /* Die Pruefung des Laufs, nur fuer die Fragen zu den Kosten (seit dem
     2026-11-09 hier statt im Schritt „Prüfen“). Scheitert sie, fehlen nur
     die Fragen; die Seite selbst laedt trotzdem. */
  const [pruefung, setPruefung] = useState<Pruefung | null>(null);
  const zahlungszeilen = useZahlungszeilen(pruefung);

  useEffect(() => {
    let aktiv = true;
    Promise.all([api().abrechnungLaden(id), api().abrechnungZahlungenLaden(id), api().vorwegabzugLaden(id)])
      .then(([a, z, v]) => {
        if (!aktiv) return;
        setAbrechnung(a);
        setZahlungen(z);
        setVorweg(v);
        setAbzuege(ausAnsicht(v));
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(e instanceof ApiFehler ? e.message : "Die Kosten konnten nicht geladen werden.");
      });
    api()
      .abrechnungPruefungLaden(id)
      .then((p) => {
        if (aktiv) setPruefung(p);
      })
      .catch(() => null);
    return () => {
      aktiv = false;
    };
  }, [id]);

  const [fassungshinweis, setFassungshinweis] = useState<string[]>([]);
  async function aendere(position: Abrechnungsposition, aenderung: Positionsaenderung, ids?: string[]) {
    setLaeuft(true);
    setFehler(null);
    try {
      /* Bei einer Gruppe jede ihrer Zeilen, der Reihe nach, ueber denselben
         Weg wie die einzelne (#1196). Scheitert eine, haelt es an; was schon
         gespeichert ist, bleibt, und die Liste zeigt die Zeilen dann wieder
         getrennt. */
      let neu = await api().abrechnungPositionAendern(id, (ids ?? [position.id])[0], aenderung);
      for (const pid of (ids ?? []).slice(1)) neu = await api().abrechnungPositionAendern(id, pid, aenderung);
      setAbrechnung(neu);
      /* Eine freigegebene Fassung mit dem bisherigen Schluessel: ein Hinweis,
         keine Sperre (ADR 0287, Issue #674). */
      setFassungshinweis(aenderung.umlageschluessel !== undefined || aenderung.umlagefaehig !== undefined
        ? fassungensaetze(neu.freigegebene_fassungen ?? [], "schluessel") : []);
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? absagesatz(e) : "Die Änderung konnte nicht gespeichert werden.");
      /* Bei einer Gruppe kann ein Teil schon gespeichert sein: neu laden,
         damit die Liste zeigt, was gilt (Pruefung zu #1196). */
      if (ids && ids.length > 1) api().abrechnungLaden(id).then(setAbrechnung).catch(() => {});
    } finally {
      setLaeuft(false);
    }
  }

  /* "Vollstaendig gezahlt" (ADR 0303, Issue #757): als geleistet gilt der
     vereinbarte Betrag, auch wenn er im Vertrag spaeter berichtigt wird. Der
     Normalfall, deshalb ein Klick statt den Betrag abzutippen. */
  async function setzeVollstaendig(z: Zahlungsmietverhaeltnis) {
    setLaeuft(true);
    setFehler(null);
    try {
      setZahlungen(await api().abrechnungZahlungSetzen(id, z.mietverhaeltnis_id, { vollstaendig: true }));
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? absagesatz(e) : "Die Zahlung konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  async function setzeBetrag(z: Zahlungsmietverhaeltnis, text: string) {
    const neu = text.trim() === "" ? null : centAus(text);
    if (text.trim() !== "" && neu === null) {
      setFehler(`„${text}" ist kein Betrag. Beispiel: 2.760,00`);
      return;
    }
    if (neu === z.ist_cent) return;
    setLaeuft(true);
    setFehler(null);
    try {
      setZahlungen(await api().abrechnungZahlungSetzen(id, z.mietverhaeltnis_id, { ist_cent: neu }));
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? absagesatz(e) : "Der Betrag konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  /* --- Vorwegabzug: Zeilen im Formular ------------------------------------- */
  function abzugSetzen(schluessel: string, aenderung: Partial<AbzugForm>) {
    setAbzugGespeichert(false);
    setAbzuege((alle) => alle.map((z) => (z.schluessel === schluessel ? { ...z, ...aenderung } : z)));
  }

  function abzugHinzu(ersteKostenart: string) {
    setAbzugGespeichert(false);
    setAbzuege((alle) => [...alle, { schluessel: kennung(), kostenart_code: ersteKostenart, betrag: "", quelle: "eigene_rechnung", bemerkung: "", einheit_id: "", in_pauschalmiete: false }]);
  }

  function abzugWeg(schluessel: string) {
    setAbzugGespeichert(false);
    setAbzuege((alle) => alle.filter((z) => z.schluessel !== schluessel));
  }

  async function abzugSpeichern() {
    /* Erst pruefen, dann senden: was der Server abweisen wuerde, steht hier
       vorher in einem Satz. Er prueft dasselbe noch einmal. */
    const zeilen: Vorwegabzugseingabe[] = [];
    const gesehen = new Set<string>();
    const gewerbe = vorweg?.gewerbeeinheiten ?? [];
    for (const z of abzuege) {
      if (!z.kostenart_code) {
        setAbzugFehler("Bitte zu jeder Zeile eine Kostenart wählen.");
        return;
      }
      /* Bei mehreren Gewerbeeinheiten muss jede Zeile ihre nennen; bei einer
         setzt der Server sie ein (ADR 0266). */
      const einheit = z.einheit_id || (gewerbe.length === 1 ? gewerbe[0].id : "");
      if (!einheit && gewerbe.length > 1) {
        setAbzugFehler("Bitte zu jeder Zeile die Einheit wählen, die den Abzug trägt.");
        return;
      }
      /* Eine Zeile je Kostenart und Einheit, nicht mehr je Kostenart. */
      if (gesehen.has(`${z.kostenart_code}|${einheit}`)) {
        setAbzugFehler(`Die Kostenart „${kostenart(z.kostenart_code)?.bezeichnung ?? z.kostenart_code}“ steht für dieselbe Einheit zweimal. Je Kostenart und Einheit gilt ein Vorwegabzug.`);
        return;
      }
      gesehen.add(`${z.kostenart_code}|${einheit}`);
      const cent = centAus(z.betrag);
      if (cent === null || cent <= 0) {
        setAbzugFehler(
          z.betrag.trim() === ""
            ? "Bitte zu jeder Zeile einen Betrag über null eintragen, zum Beispiel 200,00. Eine Zeile, die Sie nicht brauchen, entfernen Sie."
            : `„${z.betrag}“ ist kein Betrag über null. Beispiel: 200,00.`,
        );
        return;
      }
      zeilen.push({
        kostenart_code: z.kostenart_code, betrag_cent: cent, quelle: z.quelle, bemerkung: z.bemerkung.trim() || null,
        ...(z.einheit_id ? { einheit_id: z.einheit_id } : {}),
        in_pauschalmiete: z.in_pauschalmiete,
      });
    }
    setLaeuft(true);
    setAbzugFehler(null);
    try {
      const v = await api().vorwegabzugSchreiben(id, zeilen);
      setVorweg(v);
      setAbzuege(ausAnsicht(v));
      setAbzugGespeichert(true);
    } catch (e: unknown) {
      setAbzugFehler(e instanceof ApiFehler ? absagesatz(e) : "Der Vorwegabzug konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  if (fehler && !abrechnung) {
    return (
      <Hinweis art="fehler" titel="Kosten nicht geladen">
        {fehler}
      </Hinweis>
    );
  }
  if (!abrechnung || !zahlungen || !vorweg) return <p className="text-klein text-text/60">Kosten werden geladen …</p>;

  const vermietet = zahlungen.mietverhaeltnisse;
  const offen = vermietet.filter((z) => z.stand === "offen").length;
  const abweichend = vermietet.filter((z) => z.stand === "rueckstand" || z.stand === "ueberzahlung").length;

  /* Welche Kostenarten einen Vorwegabzug tragen koennen: die der Positionen
     mit Flaechenschluessel. Eine gespeicherte Zeile, deren Kostenart heute
     keinen Flaechenschluessel mehr traegt, bleibt waehlbar - sie wird nicht
     still fallengelassen, sondern steht da, bis der Vermieter sie entfernt. */
  const abzugsfaehig = new Map<string, string>();
  for (const p of abrechnung.positionen) {
    if (p.umlagefaehig && traegtAbzug(p.umlageschluessel)) abzugsfaehig.set(p.kostenart_code, p.kostenart);
  }
  for (const z of abzuege) {
    if (z.kostenart_code && !abzugsfaehig.has(z.kostenart_code)) {
      abzugsfaehig.set(z.kostenart_code, kostenart(z.kostenart_code)?.bezeichnung ?? z.kostenart_code);
    }
  }
  const kostenartWahl = [...abzugsfaehig.entries()].map(([wert, text]) => ({ wert, text }));
  const zeigeVorwegabzug = vorweg.hat_gewerbe || vorweg.zeilen.length > 0;
  const nachFlaeche = abzuege.some((z) => z.quelle === "flaeche");
  const zuletztBestaetigt = vorweg.zeilen.map((z) => z.bestaetigt_am).sort().at(-1) ?? null;
  /* Die Einheiten, die einen Abzug tragen koennen (ADR 0266). Gefragt wird
     nur bei mehr als einer, oder wenn eine Zeile eine Einheit nennt, die es
     nicht mehr gibt. Eine gespeicherte Zeile ohne Einheit haelt die
     Abrechnung an; sie steht hier markiert, damit der Vermieter weiterkommt. */
  const gewerbeeinheiten = vorweg.gewerbeeinheiten ?? [];
  const einheitFragen = (z: AbzugForm) =>
    gewerbeeinheiten.length > 1 || (z.einheit_id !== "" && !gewerbeeinheiten.some((g) => g.id === z.einheit_id));
  const ohneEinheit = vorweg.zeilen.filter((z) => z.einheit_id === null).length;

  return (
    <>
      <Ueberschrift
        titel="Stimmen die Kosten?"
        info={
          "Oben stehen die Fragen, die Geld betreffen. Darunter, zum Aufklappen, die Kosten je Kostenart mit "
          + "ihrem Verteilerschlüssel und je Mietverhältnis, was vereinbart war und was eingegangen ist. "
          + "Umlagefähig ist, was einen Verteilerschlüssel trägt; was nicht umlagefähig ist, tragen Sie."
        }
      />

      {fehler ? (
        <Hinweis art="fehler" titel="Nicht gespeichert" className="mt-a4">
          {fehler}
        </Hinweis>
      ) : null}

      {/* --- Fragen oben, die Kosten darunter zugeklappt ----------------------------
          Seit dem 2026-11-09 (Nico: „kann man das ruhiger und entspannter
          abbilden?“, dann „ja das ist besser“). Im Schritt muss man nichts
          tun, damit gerechnet wird: was anhaelt, fragt „Prüfen“. Was hier
          zaehlt, sind die Fragen, die Geld betreffen; die Tabelle ist eine
          Kontrolle und steht zugeklappt darunter. Vorher stand oben die
          Tabelle mit je einem offenen Auswahlfeld je Kostenart, die Fragen
          dazwischen. */}
      {pruefung ? (
        <Kostenfragen
          abrechnungId={id}
          pruefung={pruefung}
          zahlungen={zahlungszeilen}
          onNeu={setPruefung}
          className="mt-a5"
          /* Zwei Positionen, die dieselbe Rechnung sein koennten (ADR 0178),
             mit ihren eigenen Knoepfen. */
          zusatz={<Doppelbefunde className="mt-a3" abrechnung={abrechnung} laeuft={laeuft} onAendern={aendere} />}
        />
      ) : (
        <Doppelbefunde className="mt-a5" abrechnung={abrechnung} laeuft={laeuft} onAendern={aendere} />
      )}

      {/* Drei Kaesten untereinander, alle im selben Abstand (Nico,
          2026-11-10). */}
      <section className="mt-a3">
        <Klappzeile titel="Alle Kosten ansehen" zusatz={`umlagefähig ${betragEur(abrechnung.umlagefaehig_gesamt_cent)}`}>
          {fassungshinweis.length > 0 ? (
            <Hinweis art="neutral" titel="Freigegebene Abrechnung bleibt, wie sie ist" className="mb-a3">
              {fassungshinweis.map((satz, i) => <p key={i} className={i > 0 ? "mt-a2" : undefined}>{satz}</p>)}
            </Hinweis>
          ) : null}
          <Positionstabelle
            abrechnung={abrechnung}
            laeuft={laeuft}
            onAendern={aendere}
            ohneKarte
          />
        </Klappzeile>

        {/* Bis zum 2026-10-15 stand hier die gesammelte Durchsicht der
            Verteilerschluessel aus der alten Abrechnung (ADR 0254, #581). Sie
            faellt weg (ADR 0368, #1040): wer eine Rechnung uebernimmt, hat
            ihren Schluessel damit durchgesehen. */}
      </section>

      {/* --- Vorwegabzug fuer Gewerbe (ADR 0148) ---------------------------------- */}
      {zeigeVorwegabzug ? (
        <section className="mt-a6">
          <Ueberschrift
            titel="Vorwegabzug für Gewerbe"
            rang={3}
            info={
              "Kosten, die auf eine gewerbliche Einheit entfallen, werden vorweg abgezogen und "
              + "nicht über die Fläche auf alle verteilt. Ein Beispiel ist der Laden, der seinen "
              + "Müll selbst abrechnet. Sie tragen je Kostenart den Betrag ein, sagen, woher die Zahl stammt, "
              + "und bei mehreren gewerblichen Einheiten, welche ihn trägt. Die übrigen Einheiten teilen den "
              + "Rest unter sich. Die Software rechnet den Betrag nicht aus. Ob ein Abzug nötig ist, "
              + "entscheiden Sie; in der Abrechnung wird er ausgewiesen. Möglich ist er nur bei "
              + "Kostenarten, die nach Fläche, Anteilen, Einheiten, Personen oder Verbrauch verteilt "
              + "werden. Gespeichert wird die ganze Liste; eine entfernte Zeile ist nach dem Speichern weg."
            }
          />

          {!vorweg.hat_gewerbe ? (
            <Hinweis art="pruefen" titel="Keine gewerbliche Einheit mehr" className="mt-a3">
              Dieses Objekt führt keine Einheit mit Nutzung „Gewerbe“ oder „Gemischt“ mehr. Die
              eingetragenen Abzüge bleiben, bis Sie sie entfernen.
            </Hinweis>
          ) : null}

          {ohneEinheit > 0 && gewerbeeinheiten.length !== 1 ? (
            <Hinweis art="pruefen" titel={ohneEinheit === 1 ? "Bei einem Abzug fehlt die Einheit" : `Bei ${anzahl(ohneEinheit)} Abzügen fehlt die Einheit`} className="mt-a3">
              Solange nicht feststeht, welche Einheit den Abzug trägt, lässt sich die Abrechnung nicht
              rechnen. Wählen Sie unten die Einheit und speichern Sie.
            </Hinweis>
          ) : null}

          {kostenartWahl.length === 0 ? (
            <p className="mt-a3 text-klein text-text/60">
              Noch keine Kostenart, bei der ein Vorwegabzug möglich ist.
            </p>
          ) : (
            <>
              {abzuege.length === 0 ? (
                <p className="mt-a3 text-klein text-text/60">Noch kein Vorwegabzug eingetragen.</p>
              ) : (
                <ul className="mt-a3 divide-y divide-beige-32 border-y border-beige-32">
                  {abzuege.map((z) => (
                    <li key={z.schluessel} className="py-a3">
                      <div className="grid gap-a3 tablet:grid-cols-2">
                        <Liste
                          beschriftung="Kostenart"
                          pflicht
                          moeglichkeiten={kostenartWahl}
                          value={z.kostenart_code}
                          disabled={laeuft}
                          onChange={(e) => abzugSetzen(z.schluessel, { kostenart_code: e.target.value })}
                        />
                        <Feld
                          beschriftung="Betrag für das Gewerbe"
                          pflicht
                          einheit="EUR"
                          inputMode="decimal"
                          placeholder="z. B. 200,00"
                          value={z.betrag}
                          disabled={laeuft}
                          onChange={(e) => abzugSetzen(z.schluessel, { betrag: e.target.value })}
                          /* Gruen erst, wenn sich die Eingabe als Betrag lesen
                             laesst - dieselbe Pruefung wie beim Speichern.
                             → ADR 0208 */
                          gueltig={centAus(z.betrag) !== null}
                          info="Der Teil der Kosten dieser Kostenart, der auf das Gewerbe entfällt. Er wird vor der Verteilung abgezogen."
                        />
                        <Liste
                          beschriftung="Quelle der Zahl"
                          pflicht
                          moeglichkeiten={ABZUGSQUELLEN.map((q) => ({ wert: q, text: ABZUGSQUELLE_TEXT[q] }))}
                          value={z.quelle}
                          disabled={laeuft}
                          onChange={(e) => abzugSetzen(z.schluessel, { quelle: e.target.value as Abzugsquelle })}
                          info="In dieser Reihenfolge: eine eigene Rechnung des Gewerbes, ein Zwischenzähler, die Angabe eines Dritten wie des Versicherers. Erst wenn nichts davon möglich ist, die Aufteilung nach Fläche."
                        />
                        <Feld
                          beschriftung="Bemerkung (optional)"
                          placeholder="z. B. Rechnung der Stadtwerke vom 12.03."
                          value={z.bemerkung}
                          disabled={laeuft}
                          onChange={(e) => abzugSetzen(z.schluessel, { bemerkung: e.target.value })}
                        />
                        {einheitFragen(z) ? (
                          <Liste
                            beschriftung="Einheit, die den Abzug trägt"
                            pflicht
                            moeglichkeiten={[
                              { wert: "", text: "Einheit wählen" },
                              ...gewerbeeinheiten.map((g) => ({ wert: g.id, text: g.bezeichnung })),
                            ]}
                            value={gewerbeeinheiten.some((g) => g.id === z.einheit_id) ? z.einheit_id : ""}
                            disabled={laeuft}
                            onChange={(e) => abzugSetzen(z.schluessel, { einheit_id: e.target.value })}
                            info="Die Einheit, die die Mehrkosten verursacht. Sie trägt den Abzug, und beim Rest dieser Kostenart zählt sie nicht mit."
                          />
                        ) : null}
                      </div>
                      <div className="mt-a2 flex items-center gap-a2">
                        <Kontrollkaestchen
                          beschriftung="In der Pauschalmiete inbegriffen"
                          checked={z.in_pauschalmiete}
                          disabled={laeuft}
                          onChange={(e) => abzugSetzen(z.schluessel, { in_pauschalmiete: e.target.checked })}
                        />
                        <Info
                          beschriftung="Was heißt in der Pauschalmiete inbegriffen?"
                          text="Dann tragen Sie den Betrag selbst. Beim Rest dieser Kostenart zählt die Einheit trotzdem nicht mit."
                        />
                      </div>
                      <div className="mt-a2 flex justify-end">
                        <Knopf art="still" groesse="klein" disabled={laeuft} onClick={() => abzugWeg(z.schluessel)}>
                          Zeile entfernen
                        </Knopf>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {nachFlaeche ? (
                <Hinweis art="pruefen" titel="Aufteilung nach Fläche ist der letzte Weg" className="mt-a3">
                  Sie gilt nur, wenn eine getrennte Erfassung — eigene Rechnung, Zwischenzähler,
                  Angabe eines Dritten — nicht möglich ist. Ob das so war, wissen nur Sie.
                </Hinweis>
              ) : null}

              {abzugFehler ? (
                <Hinweis art="fehler" titel="Nicht gespeichert" className="mt-a3">
                  {abzugFehler}
                </Hinweis>
              ) : null}

              {/* Hinzufügen legt eine Zeile an und steht links; Speichern
                  schließt ab und steht rechts, wie unter jedem Formular
                  (Rückmeldung des Projektinhabers vom 2026-09-30). */}
              <div className="mt-a3 flex flex-wrap items-center justify-between gap-a3">
                <Knopf art="sekundaer" disabled={laeuft} onClick={() => abzugHinzu(kostenartWahl[0].wert)}>
                  Kostenart mit Vorwegabzug hinzufügen
                </Knopf>
                <div className="flex flex-wrap items-center justify-end gap-a3">
                  {abzugGespeichert ? (
                    <Statusmarke art="erfolg">gespeichert</Statusmarke>
                  ) : zuletztBestaetigt ? (
                    <span className="text-klein text-text/60">Zuletzt gespeichert am {datum(zuletztBestaetigt)}.</span>
                  ) : null}
                  <Knopf art="primaer" disabled={laeuft} onClick={abzugSpeichern}>
                    Vorwegabzug speichern
                  </Knopf>
                </div>
              </div>
            </>
          )}
        </section>
      ) : null}

      {/* --- Zahlungen ----------------------------------------------------------- */}
      <section className="mt-a3">
        {/* Bis zum 2026-09-15 stand hier ein dauerhaft offener Kasten "Kein
            Bankkonto angebunden". Er las sich als Mangel, obwohl die eigene
            Angabe der Normalfall ist und die Abrechnung vollstaendig macht -
            genau das sagt ADR 0070 unter Folgen. Danach stand er hinter der
            erfundenen Frage "Woher kommen diese Zahlen?".

            Seit dem 2026-09-18 sitzt er dort, wo er hingehoert: am Info-Knopf
            der Ueberschrift, die ohnehin dasteht. Der Verweis in die
            Einstellungen faellt dabei weg, weil `info` Fliesstext nimmt; der
            Satz nennt den Ort stattdessen. Auf die Anbindung darf er weiter
            hinweisen (ADR 0070, P3). */}
        <Klappzeile
          titel={`Zahlungen ${vermietet.length === 1 ? "des Mietverhältnisses" : `der ${anzahl(vermietet.length)} Mietverhältnisse`}`}
          zusatz={offen > 0 ? `${anzahl(offen)} offen` : abweichend > 0 ? `${anzahl(abweichend)} ${abweichend === 1 ? "Abweichung" : "Abweichungen"}` : vermietet.length > 0 ? "vollständig" : ""}
          erledigt={vermietet.length > 0 && offen === 0 && abweichend === 0}
          offenAmAnfang={offen > 0}
          info={
            zahlungen.bank_angebunden
              ? "Je Mietverhältnis das Soll aus den Vorauszahlungsstufen und der eingegangene Betrag."
              : "Sie tragen je Mietverhältnis ein, was im Zeitraum eingegangen ist. Das ist "
                + "keine Notlösung, sondern der vorgesehene Weg. Mit einer Bankanbindung ordnet "
                + "das System die Zahlungen später von selbst zu; verbinden lässt sie sich unter "
                + "„Einstellungen“."
          }
        >
        {zahlungen.mietverhaeltnisse.length === 0 ? (
          <Hinweis art="pruefen" titel="Kein Mietverhältnis im Zeitraum">
            Ohne Mietverhältnis gibt es keine Vorauszahlung, die abgezogen werden könnte.
          </Hinweis>
        ) : (
          /* Eine Zeile je Mietverhaeltnis: wer, was vereinbart war, rechts das
             Feld "Eingegangen" (2026-09-30, vorher zwei Felder und eine Marke
             je Mieter). Gespeichert wird beim Verlassen des Feldes. */
          <ul>
            {zahlungen.mietverhaeltnisse.map((z) => {
              const s = standText[z.stand];
              const feldId = `eingegangen-${z.mietverhaeltnis_id}`;
              return (
                <li key={z.mietverhaeltnis_id} className="flex flex-wrap items-center gap-x-a3 gap-y-a2 rounded-[16px] px-a2 py-[10px] min-h-[64px] desktop:flex-nowrap">
                  <span
                    aria-hidden="true"
                    className={
                      "grid size-[40px] shrink-0 place-items-center rounded-full "
                      + (z.stand === "vollstaendig" ? zeichenFlaeche.gruen : z.stand === "offen" ? zeichenFlaeche.voll : zeichenFlaeche.gelb)
                    }
                  >
                    {z.stand === "vollstaendig" ? <VollHaken groesse={20} /> : <VollPerson groesse={20} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{z.einheit_bezeichnung}, {z.bezeichnung}</span>
                    <span className={"block text-klein " + (s.art === "pruefen" ? "text-taupe" : "text-text/55")}>
                      {/* Woher die Zahl stammt (#919, #1150), nicht mehr immer „laut Vertrag“. */}
                      {vorauszahlungMitHerkunft(z.vorauszahlung_herkunft)} {betragEur(z.soll_cent)}
                      {/* Aus den Finanzen: dort ist die ganze Miete des Jahres als
                        vollstaendig gezahlt bestaetigt (ADR 0399, Punkt 5;
                        #702). PLATZHALTER fuer den Wortlaut. */}
                    {z.vorauszahlung_aus_miete ? ", vollständig gezahlt, aus den Finanzen" : z.vollstaendig ? ", vollständig gezahlt" : z.stand === "offen" ? "" : `, ${s.text(z)}`}
                    </span>
                    {!z.vollstaendig && z.quelle === "vermieter" ? (
                      <Textknopf onClick={() => void setzeVollstaendig(z)} disabled={laeuft} className="text-klein">
                        Vollständig gezahlt
                      </Textknopf>
                    ) : null}
                  </span>
                  <span className="order-last basis-full pl-[56px] desktop:order-none desktop:basis-auto desktop:shrink-0 desktop:pl-0">
                    <label htmlFor={feldId} className="sr-only">Eingegangen, {z.einheit_bezeichnung}</label>
                    <span className="relative flex items-center desktop:w-[200px]">
                      <input
                        id={feldId}
                        key={`${z.mietverhaeltnis_id}-${z.ist_cent}`}
                        inputMode="decimal"
                        defaultValue={z.ist_cent == null ? "" : betrag(z.ist_cent)}
                        placeholder="Eingegangen"
                        disabled={laeuft}
                        onBlur={(e) => setzeBetrag(z, e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        className={
                          "w-full min-h-[var(--groesse-klick)] rounded-[var(--radius-bedien)] border bg-[var(--glas-zart)] py-a2 pl-a3 pr-[3.25rem] text-right zahlen "
                          + "placeholder:text-left placeholder:text-text/55 uebergang-bedien focus:outline-none focus:ring-[3px] focus:ring-navy/32 "
                          + (z.ist_cent != null ? "border-green" : "border-beige-32")
                        }
                      />
                      <span aria-hidden="true" className="pointer-events-none absolute right-a3 text-klein text-text/60">EUR</span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {zahlungen.einheiten_ohne_mietverhaeltnis.length > 0 ? (
          <p className="mt-a2 text-klein text-text/60">
            Ohne Mietverhältnis im Zeitraum: {zahlungen.einheiten_ohne_mietverhaeltnis.join(", ")}.
          </p>
        ) : null}
        {/* --- Stand: eine Zeile statt eines Kastens ---------------------------------- */}
        <p className="mt-a3 text-right text-klein text-text/60">
          {offen > 0 ? (
            /* Seit ADR 0303 (Issue #719, #757) zieht die Abrechnung ab, was
               hier eingetragen ist, und haelt an, solange es fehlt
               (`vorauszahlung_geleistet_offen`). Bis dahin stand hier, sie
               rechne mit der vereinbarten Vorauszahlung. */
            `Bei ${anzahl(offen)} ${offen === 1 ? "Mietverhältnis" : "Mietverhältnissen"} fehlt, was gezahlt wurde. Die Abrechnung hält an, bis es eingetragen ist: als Betrag oder mit „Vollständig gezahlt“.`
          ) : abweichend > 0 ? (
            `${anzahl(abweichend)} ${abweichend === 1 ? "Abweichung" : "Abweichungen"} zwischen Vorauszahlung und Eingang. Abgezogen wird, was eingegangen ist.`
          ) : null}
        </p>
        </Klappzeile>
      </section>

    </>
  );
}

/* Eine Zeile zum Aufklappen (2026-11-09): links was darin steht, rechts der
   Stand in einem Wort, dahinter der Pfeil. Fuer die Kosten und die Zahlungen
   unter den Fragen; offen am Anfang nur, wo etwas fehlt. */
function Klappzeile({
  titel,
  zusatz,
  info,
  erledigt = false,
  offenAmAnfang = false,
  children,
}: {
  titel: string;
  zusatz: string;
  info?: string;
  erledigt?: boolean;
  offenAmAnfang?: boolean;
  children: React.ReactNode;
}) {
  const [offen, setOffen] = useState(offenAmAnfang);
  const id = useId();
  return (
    /* Zeile und Inhalt in einer Glaskarte: aufgeklappt waechst die Karte
       nach unten, ohne Abstand dazwischen (Nico, 2026-11-10). */
    <div className="glas rounded-[var(--radius-behaelter)]">
      {/* Die ganze Zeile klappt auf: der Knopf liegt ueber ihr. Der
          Infoknopf steht links am Titel (Nico, 2026-11-09) und liegt darueber,
          damit er nicht mitklappt. */}
      <div className="relative flex min-h-[56px] items-center gap-a2 px-a4 text-fliess text-text">
        <button
          type="button"
          aria-expanded={offen}
          aria-controls={id}
          aria-label={titel}
          onClick={() => setOffen((o) => !o)}
          className="absolute inset-0 cursor-pointer rounded-[var(--radius-behaelter)] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-navy/32"
        />
        <span>{titel}</span>
        {info ? <span className="relative z-10 flex"><Info beschriftung={`Was steht unter ${titel}?`} text={info} /></span> : null}
        <span className="pointer-events-none ml-auto flex shrink-0 items-center gap-a2 text-klein text-text/60 zahlen">
          {erledigt ? <IconHaken groesse={16} className="text-green" /> : null}
          {zusatz}
          <IconAufwaerts groesse={16} className={"uebergang-bedien " + (offen ? "" : "rotate-180")} />
        </span>
      </div>
      {offen ? <div id={id} className="border-t border-beige-16 px-a3 pt-a2 pb-a3">{children}</div> : null}
    </div>
  );
}
