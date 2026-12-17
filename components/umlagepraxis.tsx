"use client";

import { useState } from "react";
import { Karte, Abschnitt, Hinweis } from "./schale";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { Feld, Liste, Kontrollkaestchen, PilleImFeld, PillenArt } from "./feld";
import { Kostenartwahl } from "./kostenartwahl";
import { SCHLUESSELAUSWAHL } from "./abrechnungspruefung";
import { markeFuer } from "./schluesselmarke";
import { auffaelligkeitText } from "@/app/texte/auffaelligkeiten";
import { probenText, probeIstAuskunft } from "@/app/texte/proben";
import {
  api,
  ApiFehler,
  UMLAGESCHLUESSEL_TEXT,
  kostenart,
  type AbrechnungBerichtigt,
  type Beleg,
  type Herkunft,
  type Objekt,
  type Positionsschluessel,
  type Praxisvorschlag,
  type PraxisUebernommen,
  type PraxiszeileEingang,
  type Vorlage,
} from "@/app/anbindung";
import { anzahl } from "@/app/anbindung/format";
import { gezeigteBlaetter, UebernommeneAbrechnungen } from "./blatteckdaten";
import { einheitName, einheitWahltext } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die Umlagepraxis eines Hauses bestaetigen (ADR 0097, 0099, 0107).

   Eine Zeile je Kostenart aus allen uebernommenen Blaettern des Hauses fuer
   ein Jahr. Was der Kern vorbelegt (`Vorlage.schluessel`), steht im Feld -
   und daneben seine Herkunft mit einem Weg zu den Blaettern; ohne diese
   Anzeige gilt die Vorbelegung nicht (ADR 0097). Der Katalogwert steht als
   Hinweis mit einem Knopf, nie im Feld. Wo der Kern eine Auffaelligkeit
   meldet (`hakenFaellig`), steht „prüfen“ als Pille im Feld des Schluessels
   (#1375; bis dahin als Marke neben der Kostenart); bestaetigt wird mit dem
   Uebernehmen. Bis zum 2026-10-23 stand dort ein Haken „Geprüft — der
   Schlüssel stimmt so“, den der Server nie sah (Regel 9, #1177 Punkt 6,
   Lasse am 2026-10-16). Die Begruendung ist Pflicht und leer: ein vorbelegter Pflichttext
   wird nicht gelesen (ADR 0021). Fuer die unauffaelligen Zeilen gibt es einen
   Sammelknopf - eine Handlung, kein Text, der schon dasteht.

   Die Oberflaeche rechnet nichts: das Zusammenfassen der Blaetter, die
   Proben und die Vorlage kommen vom Server (ADR 0045).
   =========================================================================== */

/* Eine Zeile im Formular: die Wahl des Vermieters, vorbelegt aus der Vorlage. */
type Praxisform = {
  /* Eine oder mehrere: eine Sammelzeile traegt mehrere Kostenarten mit einem
     Schluessel (ADR 0215, Issue #442). */
  kostenartCodes: string[];
  schluessel: string;
  begruendung: string;
  /* Geaendert gegenueber der Vorlage: dann ist die Herkunft "vermieter". */
  herkunft: Herkunft | null;
  weglassen: boolean;
  /* Nur bei "direktzuordnung": die Einheit, die die Kosten allein traegt.
     Leer heisst: noch keine gewaehlt. Der Server lehnt eine Direktzuordnung
     ohne sie ab und eine Einheit an jedem anderen Schluessel ebenso (ADR 0280,
     Punkt 6; Migration 0088). Seit dem 2026-10-05, Testlauf Notiz 7 an #657:
     vorher schickte die Seite sie nie, und jede Direktzuordnung scheiterte. */
  einheitId: string;
};

function ausVorlage(v: Vorlage): Praxisform {
  return {
    kostenartCodes: [...v.kostenartCodes],
    schluessel: v.schluessel ?? "",
    begruendung: "",
    herkunft: null,
    weglassen: false,
    einheitId: v.einheitId ?? "",
  };
}

/* Wie die Objektseite eine Einheit nennt: die Bezeichnung, sonst die Nummer. */
function einheitImObjekt(objekt: Objekt, id: string): string {
  const i = objekt.einheiten.findIndex((e) => e.id === id);
  if (i < 0) return "eine Einheit, die es in diesem Objekt nicht mehr gibt";
  return einheitName(objekt.einheiten[i].bezeichnung, i + 1);
}

/* Exportiert seit dem 2026-09-22: die Rechnungsseite nennt dieselbe Herkunft
   neben dem vorbelegten Schluessel (ADR 0146, 0176). Ein Wort je Sache. */
export const HERKUNFT_TEXT: Record<Herkunft, string> = {
  eigene_abrechnung: "aus Ihrer Abrechnung",
  vorjahr: "aus dem Vorjahr",
  katalog: "aus dem Katalog übernommen",
  vermieter: "von Ihnen gewählt",
};

const UNVERAENDERT = "unverändert übernommen";

export function Praxisbestaetigung({
  objekt,
  jahr,
  vorschlag,
  blaetter,
  onBestaetigt,
  objekte,
  onBerichtigt,
}: {
  objekt: Objekt;
  jahr: number;
  vorschlag: Praxisvorschlag;
  /* Die uebernommenen Blaetter des Hauses, fuer Dateinamen und den Weg zurueck. */
  blaetter: Beleg[];
  onBestaetigt?: (p: PraxisUebernommen) => void;
  /* Fuer "Berichtigen" an einer uebernommenen Abrechnung (#529, #570): alle
     Haeuser und was nach dem Speichern geschieht. */
  objekte?: readonly Objekt[];
  onBerichtigt?: (r: AbrechnungBerichtigt, satz: string) => void;
}) {
  /* Eine vorgeschlagene Einheit, die das Objekt nicht (mehr) hat, stuende im
     Zustand, waehrend die Liste "Bitte wählen" zeigt - gewaehlt aussehen und
     nicht gewaehlt sein ist der Fehler aus #729. Deshalb dann leer. */
  const [formular, setFormular] = useState<Praxisform[]>(() => vorschlag.zeilen.map((v) => {
    const f = ausVorlage(v);
    return objekt.einheiten.some((e) => e.id === f.einheitId) ? f : { ...f, einheitId: "" };
  }));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [maengel, setMaengel] = useState<string[]>([]);
  const [bestaetigt, setBestaetigt] = useState<PraxisUebernommen | null>(null);

  const blattname = (id: string) => blaetter.find((b) => b.id === id)?.name ?? "eine Abrechnung";

  function aendere(i: number, teil: Partial<Praxisform>) {
    setFormular((f) => f.map((z, j) => (j === i ? { ...z, ...teil } : z)));
    setBestaetigt(null);
  }

  /* Schluessel gewaehlt: weicht er von der Vorlage ab, ist es die Wahl des
     Vermieters, und die Begruendung faengt neu an - was fuer den alten
     Schluessel galt, gilt nicht fuer den neuen. */
  function schluesselWaehlen(i: number, wert: string, herkunft: Herkunft | null) {
    const v = vorschlag.zeilen[i];
    const wieVorlage = wert === (v.schluessel ?? "");
    /* Zurueck auf die Vorlage heisst auch zurueck auf ihre Einheit. Eine neu
       gewaehlte Direktzuordnung faengt ohne Einheit an: still eine
       vorzubelegen waere eine Zuordnung, die niemand gesehen hat (ADR 0065). */
    aendere(i, {
      schluessel: wert,
      herkunft: wieVorlage ? null : (herkunft ?? "vermieter"),
      begruendung: "",
      einheitId: wieVorlage ? (v.einheitId ?? "") : "",
    });
  }

  /* Eine andere Einheit als die der Vorlage ist die Wahl des Vermieters, wie
     ein anderer Schluessel, und braucht ihre eigene Begruendung. */
  function einheitWaehlen(i: number, wert: string) {
    const v = vorschlag.zeilen[i];
    const wieVorlage = formular[i].schluessel === (v.schluessel ?? "") && wert === (v.einheitId ?? "");
    aendere(i, { einheitId: wert, herkunft: wieVorlage ? null : "vermieter", begruendung: "" });
  }

  /* Unauffaellig heisst: vorbelegt und nichts geaendert. Auch eine Zeile mit
     „prüfen“ zaehlt dazu: im ersten Jahr ist jede Kostenart "neu", und ohne
     sie kaeme der Sammelknopf dort nie zum Zug - der Vermieter tippte
     zwanzigmal denselben Satz. Bis zum 2026-10-23 erst nach dem Haken, den es
     seit #1177 nicht mehr gibt; die Marke bleibt stehen. */
  /* Ein gewechselter Schluessel ist nie "unveraendert": seit dem 2026-10-04
     ausgenommen. Vorher trug der Sammelknopf nach dem Haken auch dort
     "unverändert übernommen" ein, und genau das stimmte nicht. */
  const unauffaellig = (v: Vorlage, f: Praxisform) =>
    v.schluessel !== null && f.herkunft === null && !f.weglassen
    && !v.auffaelligkeiten.some((a) => a.art === "schluessel_gewechselt");

  function unveraendertEintragen() {
    setFormular((f) => f.map((z, i) => (unauffaellig(vorschlag.zeilen[i], z) && z.begruendung.trim() === "" ? { ...z, begruendung: UNVERAENDERT } : z)));
  }

  /* Was noch fehlt, bevor bestaetigt werden kann - sichtbar, bevor der Server
     dieselben Maengel auf einmal nennt. */
  const offen: string[] = [];
  const genommen = formular.filter((f) => !f.weglassen);
  if (genommen.length === 0) offen.push("Es ist keine einzige Kostenart zum Bestätigen übrig.");
  formular.forEach((f, i) => {
    if (f.weglassen) return;
    const v = vorschlag.zeilen[i];
    if (f.kostenartCodes.length === 0) offen.push(`${v.kostenartText}: bitte den Katalogeintrag wählen.`);
    if (!f.schluessel) offen.push(`${v.kostenartText}: bitte den Schlüssel wählen.`);
    if (f.schluessel === "direktzuordnung" && !f.einheitId) {
      offen.push(objekt.einheiten.length === 0
        ? `${v.kostenartText}: eine Direktzuordnung braucht eine Einheit, und dieses Objekt hat noch keine.`
        : `${v.kostenartText}: bitte die Einheit wählen, die diese Kosten allein trägt.`);
    }
    if (f.begruendung.trim() === "") offen.push(`${v.kostenartText}: eine Begründung fehlt.`);
  });
  /* Dieselbe Kostenart aus zwei Zeilen mit verschiedenem Schluessel oder
     Grundanteil weist der Server ab, und seine Absage zaehlt nach der
     geschickten Zeile, nicht nach der am Bildschirm (Befund 2 in #452,
     Serverhaelfte in #454). Deshalb hier, mit den Zeilen beim Namen. Mit
     gleichem Schluessel ist es gewollt (ADR 0215). */
  const gesehen = new Map<string, number>();
  formular.forEach((f, i) => {
    if (f.weglassen || !f.schluessel) return;
    for (const code of f.kostenartCodes) {
      const j = gesehen.get(code);
      if (j === undefined) {
        gesehen.set(code, i);
        continue;
      }
      const a = formular[j];
      if (a.schluessel === f.schluessel && vorschlag.zeilen[j].grundanteilHundertstel === vorschlag.zeilen[i].grundanteilHundertstel) continue;
      offen.push(
        `${kostenart(code)?.bezeichnung ?? code} steht in „${vorschlag.zeilen[j].kostenartText}“ und in „${vorschlag.zeilen[i].kostenartText}“ mit verschiedenem Schlüssel oder Grundanteil. Eine Kostenart wird nach einem Schlüssel verteilt: gleichen Sie den Schlüssel an, oder übernehmen Sie eine der beiden Zeilen nicht.`,
      );
    }
  });
  const bereit = !laeuft && offen.length === 0;
  const unauffaelligOhneText = formular.filter((f, i) => unauffaellig(vorschlag.zeilen[i], f) && f.begruendung.trim() === "").length;

  function eingabe(): PraxiszeileEingang[] {
    /* Je Kostenart der Zeile eine Zeile, alle mit Schluessel und Grundanteil
       der Zeile (ADR 0215). Dieselbe Kostenart aus zwei Zeilen mit demselben
       Schluessel darf zweimal kommen; der Server schreibt sie einmal. */
    return formular.flatMap((f, i) => {
      if (f.weglassen) return [];
      const v = vorschlag.zeilen[i];
      return f.kostenartCodes.map((code) => ({
        kostenart_code: code,
        schluessel: f.schluessel as Positionsschluessel,
        grundanteil_hundertstel: v.grundanteilHundertstel,
        herkunft: f.herkunft ?? v.herkunft ?? "eigene_abrechnung",
        /* Die Vorlage nennt nicht, aus welchem Blatt eine Zeile stammt (Issue
           #115); genommen wird das erste uebernommene Blatt des Hauses. */
        quelle_beleg_id: blaetter[0]?.id ?? null,
        begruendung: f.begruendung.trim(),
        /* Nur an der Direktzuordnung, sonst ausdruecklich leer: der Server
           lehnt beides ab, die fehlende und die ueberzaehlige Einheit. */
        einheit_id: f.schluessel === "direktzuordnung" ? f.einheitId : null,
      }));
    });
  }

  async function bestaetigen() {
    setFehler(null);
    setMaengel([]);
    setLaeuft(true);
    try {
      /* Mit den Blaettern, die oben standen: die Bestaetigung gilt auch fuer
         ihre Werte, und der Server bestaetigt nur, was hier genannt ist
         (ADR 0216, Issue #476). */
      const p = await api().umlagepraxisBestaetigen(objekt.id, jahr, {
        zeilen: eingabe(),
        gesehene_blaetter: gezeigteBlaetter(vorschlag.eckdaten),
      });
      setBestaetigt(p);
      onBestaetigt?.(p);
    } catch (f) {
      if (f instanceof ApiFehler) {
        setFehler(f.message);
        setMaengel(f.maengel ?? []);
      } else {
        setFehler("Unerwarteter Fehler.");
      }
    } finally {
      setLaeuft(false);
    }
  }

  const proben = vorschlag.proben.filter((p) => !probeIstAuskunft(p));
  const auskuenfte = vorschlag.proben.filter(probeIstAuskunft);

  return (
    /* „prüfen“ als Pille im Feld, wie in der Rechnungsmaske (#1375). */
    <PilleImFeld.Provider value={true}>
    <Karte className="mb-a4">
      <div className="flex flex-wrap items-baseline justify-between gap-a3">
        <h3>{`${objekt.strasse} ${objekt.hausnummer}`.trim() || objekt.bezeichnung}</h3>
        <span className="shrink-0 text-klein text-text/60 zahlen">
          Abrechnungsjahr {jahr}, {anzahl(vorschlag.blaetter)} {vorschlag.blaetter === 1 ? "Abrechnung" : "Abrechnungen"}
        </span>
      </div>

      {bestaetigt ? (
        <Hinweis art="erfolg" titel={`Praxis für ${bestaetigt.jahr} bestätigt`} className="mt-a3">
          {anzahl(bestaetigt.zeilen)} {bestaetigt.zeilen === 1 ? "Kostenart" : "Kostenarten"} gespeichert. Beim nächsten
          Abrechnungslauf wird damit verglichen. Bestätigen Sie später erneut, wird der Eintrag berichtigt und nicht doppelt angelegt.
        </Hinweis>
      ) : null}

      {fehler ? (
        <Hinweis art="fehler" titel={maengel.length ? "Es fehlt noch etwas" : "Nicht bestätigt"} className="mt-a3">
          {maengel.length ? (
            <ul className="list-disc pl-a4">
              {maengel.map((m, i) => <li key={i}>{m}</li>)}
            </ul>
          ) : fehler}
        </Hinweis>
      ) : null}

      <UebernommeneAbrechnungen
        eckdaten={vorschlag.eckdaten ?? []}
        objekt={objekt}
        blaetter={blaetter}
        bestaetigt={bestaetigt?.bestaetigte_blaetter ?? []}
        objekte={objekte}
        onBerichtigt={onBerichtigt}
      />

      {proben.length > 0 ? (
        <Hinweis art="pruefen" titel="Die Rechenproben gehen nicht auf" className="mt-a3">
          <ul className="list-disc pl-a4">
            {proben.map((p, i) => <li key={i}>{probenText(p, blattname)}</li>)}
          </ul>
        </Hinweis>
      ) : null}
      {auskuenfte.length > 0 ? (
        <Hinweis art="neutral" titel="Zur Kenntnis" className="mt-a3">
          <ul className="list-disc pl-a4">
            {auskuenfte.map((p, i) => <li key={i}>{probenText(p, blattname)}</li>)}
          </ul>
        </Hinweis>
      ) : null}

      <Abschnitt
        titel="Verteilerschlüssel je Kostenart"
        info="Für jede Kostenart der Schlüssel, nach dem Ihr Objekt abrechnet. Vorbelegt ist, was in Ihren übernommenen Abrechnungen stand, die Herkunft sehen Sie daneben. „prüfen“ steht nur dort, wo die Abrechnungen etwas Auffälliges zeigen. Was Sie bestätigen, gilt ab diesem Jahr und wird künftig bei jeder Rechnung vorgeschlagen. Jede Änderung braucht eine Begründung."
        className="mt-a5"
      >
        {unauffaelligOhneText > 0 ? (
          <p className="mb-a3 text-klein">
            <Textknopf onClick={unveraendertEintragen} className="text-text">
              Für {anzahl(unauffaelligOhneText)} unauffällige {unauffaelligOhneText === 1 ? "Zeile" : "Zeilen"} „{UNVERAENDERT}“ eintragen
            </Textknopf>
          </p>
        ) : null}

        <ul className="divide-y divide-beige-32 border-y border-beige-32">
          {vorschlag.zeilen.map((v, i) => {
            const f = formular[i];
            const katalogname = f.kostenartCodes.map((c) => kostenart(c)?.bezeichnung ?? c).join(", ");
            const gewechselt = v.auffaelligkeiten.find((a) => a.art === "schluessel_gewechselt");
            const herkunft = f.herkunft ?? v.herkunft;
            return (
              <li key={`${v.kostenartCodes.join("+") || v.kostenartText}-${i}`} className={`py-a3 ${f.weglassen ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-a3">
                  <span className="font-medium">
                    {v.kostenartText}
                    {katalogname && katalogname !== v.kostenartText ? (
                      <span className="ml-a2 text-klein font-normal text-text/60">{katalogname}</span>
                    ) : null}
                  </span>
                  {/* „prüfen“ steht als Pille im Feld des Schlüssels, wie in
                      der Rechnungsmaske (#1375). Nach dem Bestaetigen gibt es
                      kein Feld mehr und nichts zu pruefen. */}
                </div>

                {v.auffaelligkeiten.length > 0 ? (
                  <ul className="mt-a2 flex flex-col gap-a1 text-klein text-taupe">
                    {v.auffaelligkeiten.map((a, j) => <li key={j}>{auffaelligkeitText(a, blattname)}</li>)}
                  </ul>
                ) : null}

                {!bestaetigt && !f.weglassen ? (
                  <>
                    <div className="mt-a3 grid gap-a3 tablet:grid-cols-2">
                      {/* **Immer, nicht nur bei leerer Liste.** Seit dem
                          2026-10-04: eine klar gelesene, aber falsch zugeordnete
                          Kostenart liess sich hier nicht aendern, und nach der
                          Uebernahme ist die Abrechnungspruefung gesperrt - sie
                          ging so unberichtigt in die Praxis ein. Leer ist die
                          Liste, nicht der einzelne Code: bei einer Sammelzeile
                          ist `kostenartCode` null, obwohl zwei Kostenarten
                          gewaehlt sind (ADR 0215). */}
                      <Kostenartwahl
                        beschriftung="Kostenart im Katalog"
                        pflicht
                        mehrfach
                        werte={f.kostenartCodes}
                        onAendern={(codes) => aendere(i, { kostenartCodes: codes })}
                        info={v.kostenartCodes.length === 0
                          ? "Der Text aus der Abrechnung ließ sich keinem Katalogeintrag zuordnen. Welche Kostenart gemeint ist, wissen nur Sie."
                          : "Zugeordnet beim Lesen der Abrechnung. Stimmt die Zuordnung nicht, wählen Sie hier den richtigen Eintrag."}
                      />
                      <PillenArt.Provider value={!v.hakenFaellig && v.schluessel === null ? "nicht_gefunden" : "pruefen"}>
                        <Liste
                          beschriftung="Verteilerschlüssel"
                          pflicht
                          moeglichkeiten={SCHLUESSELAUSWAHL}
                          value={f.schluessel}
                          /* Auffaellig: „prüfen“ bis zum Bestaetigen, wie die
                             Marke vorher. Nichts vorbelegt und noch leer: „nicht
                             gefunden“ (#1375, Pruefung). */
                          ton={v.hakenFaellig || (v.schluessel === null && f.schluessel === "") ? "pruefen" : undefined}
                          anzeige={markeFuer(f.schluessel)}
                          onChange={(e) => schluesselWaehlen(i, e.target.value, null)}
                          hilfe={
                            f.schluessel && herkunft
                              ? `${HERKUNFT_TEXT[herkunft]}${herkunft === "eigene_abrechnung" ? ` ${jahr}` : ""}`
                              : undefined
                          }
                        />
                      </PillenArt.Provider>
                    </div>

                    {/* Die Einheit einer Direktzuordnung: sichtbar, auch wenn
                        sie aus der Abrechnung vorbelegt ist - eine Zuordnung,
                        die niemand sieht, gilt nicht (ADR 0065, 0097). */}
                    {f.schluessel === "direktzuordnung" ? (
                      <div className="mt-a3 tablet:w-1/2">
                        <Liste
                          beschriftung="Einheit, die diese Kosten allein trägt"
                          pflicht
                          moeglichkeiten={[
                            { wert: "", text: objekt.einheiten.length ? "Einheit wählen" : "Dieses Objekt hat noch keine Einheit" },
                            ...objekt.einheiten.map((e, j) => ({ wert: e.id, text: einheitWahltext(e, j + 1) })),
                          ]}
                          value={f.einheitId}
                          disabled={objekt.einheiten.length === 0}
                          onChange={(e) => einheitWaehlen(i, e.target.value)}
                          hilfe={f.einheitId && f.einheitId === v.einheitId && f.herkunft === null ? `aus Ihrer Abrechnung ${jahr}` : undefined}
                        />
                      </div>
                    ) : null}

                    {/* Herkunft und Weg zum Beleg: die Bedingung aus ADR 0097. Das
                        Datum ist das Abrechnungsjahr - mehr gibt der Server nicht
                        her (Issue #115). */}
                    {v.schluessel !== null && f.herkunft === null ? (
                      <p className="mt-a2 text-klein text-text/60">
                        Vorbelegt aus {anzahl(vorschlag.blaetter)} {vorschlag.blaetter === 1 ? "Abrechnung" : "Abrechnungen"} des Jahres {jahr}.{" "}
                        <Textverweis href="/einrichtung/upload/abrechnung/pruefen" className="text-klein">Abrechnungen ansehen</Textverweis>
                      </p>
                    ) : null}

                    {/* Der Katalog ist ein Hinweis und wird nie vorbelegt (ADR 0021,
                        0097): ein Knopf, kein Vorschlag im Feld. */}
                    {v.katalogHinweis !== null && v.katalogHinweis !== f.schluessel ? (
                      <p className="mt-a2 text-klein text-text/60">
                        Im Katalog ist dafür „{v.katalogHinweis === "nicht_umlagefaehig" ? "nicht umlagefähig" : UMLAGESCHLUESSEL_TEXT[v.katalogHinweis]}“ üblich.{" "}
                        <Textknopf onClick={() => schluesselWaehlen(i, v.katalogHinweis!, "katalog")} kompakt className="text-klein">
                          Katalogwert übernehmen
                        </Textknopf>
                      </p>
                    ) : null}

                    <div className="mt-a3">
                      <Feld
                        beschriftung="Begründung"
                        pflicht
                        placeholder={gewechselt ? "Warum hat sich der Schlüssel geändert?" : f.herkunft === "vermieter" ? "Warum dieser Schlüssel?" : UNVERAENDERT}
                        value={f.begruendung}
                        onChange={(e) => aendere(i, { begruendung: e.target.value })}
                      />
                    </div>

                    <div className="mt-a1 flex flex-wrap items-center gap-x-a5">
                      {/* An jeder Zeile, nicht nur ohne Kostenart (2026-10-04):
                          zwei Zeilen derselben Kostenart mit verschiedenem
                          Grundanteil liessen sich sonst nie bestaetigen - den
                          Grundanteil aendert hier niemand, und keine der beiden
                          liess sich weglassen. */}
                      <Kontrollkaestchen
                        beschriftung="Diese Kostenart nicht übernehmen"
                        checked={f.weglassen}
                        onChange={(e) => aendere(i, { weglassen: e.target.checked })}
                      />
                    </div>
                  </>
                ) : f.weglassen ? (
                  <p className="mt-a2 text-klein text-text/60">
                    Nicht übernommen.{" "}
                    <Textknopf onClick={() => aendere(i, { weglassen: false })} kompakt className="text-klein">Doch übernehmen</Textknopf>
                  </p>
                ) : (
                  <p className="mt-a2 text-klein text-text/60">
                    {markeFuer(f.schluessel, false) ?? f.schluessel}
                    {f.schluessel === "direktzuordnung" && f.einheitId ? ` (${einheitImObjekt(objekt, f.einheitId)})` : ""}: {f.begruendung}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        {!bestaetigt ? (
          <>
            {offen.length > 0 ? (
              <ul className="mt-a4 list-disc pl-a4 text-klein text-taupe">
                {offen.slice(0, 6).map((s, i) => <li key={i}>{s}</li>)}
                {offen.length > 6 ? <li>… und {anzahl(offen.length - 6)} weitere.</li> : null}
              </ul>
            ) : null}
            {/* Was der Knopf mit bestaetigt (ADR 0216, Punkt 4). */}
            {(vorschlag.eckdaten ?? []).length > 0 ? (
              <p className="mt-a4 text-klein text-text/60">
                Mit der Bestätigung gelten auch die Werte der übernommenen{" "}
                {(vorschlag.eckdaten ?? []).length === 1 ? "Abrechnung" : "Abrechnungen"} oben als von Ihnen geprüft.
              </p>
            ) : null}
            <div className="mt-a4 flex justify-end">
              <Knopf art="primaer" onClick={bestaetigen} disabled={!bereit}>
                {laeuft ? "Wird bestätigt …" : `Praxis für ${jahr} bestätigen`}
              </Knopf>
            </div>
          </>
        ) : (
          <div className="mt-a4 flex justify-end">
            <Knopf art="sekundaer" onClick={() => setBestaetigt(null)}>Erneut ändern</Knopf>
          </div>
        )}
      </Abschnitt>
    </Karte>
    </PilleImFeld.Provider>
  );
}

/* Das juengste Jahr mit uebernommenen Blaettern, gesucht ueber die letzten
   vier Jahre (Issue #115: ein Zugang, der das Jahr mitliefert, fehlt noch).
   An einer Stelle fuer die Umlagepraxis-Seite und die Objektseite: die
   Objektseite zeigt den Weg dorthin nur, wenn die Seite dann etwas zeigt. */
export const PRAXIS_JAHRE_ZURUECK = 4;

export async function praxisjahrSuchen(
  objektId: string,
  vorschlag: (objektId: string, jahr: number) => Promise<Praxisvorschlag>,
): Promise<{ jahr: number; vorschlag: Praxisvorschlag } | null> {
  const heute = new Date().getFullYear();
  for (let jahr = heute; jahr > heute - PRAXIS_JAHRE_ZURUECK; jahr--) {
    const v = await vorschlag(objektId, jahr);
    if (v.blaetter > 0) return { jahr, vorschlag: v };
  }
  return null;
}
