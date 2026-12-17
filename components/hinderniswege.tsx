"use client";

import { useEffect, useId, useState } from "react";
import { vorauszahlungMitHerkunft } from "@/app/texte/vorauszahlungsherkunft";
import { rechnungenPruefenPfad } from "@/app/texte/pruefenseite";
import { serverhindernisKurz } from "@/app/texte/serverhindernisse";
import { NICHT_UMLEGEN, UMLEGEN, umlageNichtVereinbartSatz } from "@/app/texte/umlagevereinbarung";
import { kostenart } from "@/lib/katalog";
import { api, ApiFehler, type Abrechnung, type Abrechnungsposition, type Personenbestaetigungseingabe, type Personenvorschlag, type Pruefmietverhaeltnis, type Zahlungen } from "@/app/anbindung";
import type { Serverhindernis, Stichtagsantwort } from "@/lib/vertrag";
import { Flaechenfrage } from "./flaechenfrage";
import { useVorWeiter } from "./vor-weiter";
import { FlaechenUndAnteileListe } from "./flaechen-und-anteile";
import { datum, betragEur, centAus, hundertstelAus } from "@/app/anbindung/format";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { IconDreieck } from "./icons";
import { Feld, Info, Infoknopf, Liste } from "./feld";
import { Radio, Radiogruppe } from "./auswahl";
import { Positionstabelle, type Positionsaenderung } from "./positionstabelle";
import { Abrechnungsprinzipfrage } from "./abrechnungsprinzip-frage";
import { Buendelweg, RECHNUNGEN_UNGEPRUEFT_SATZ, Schluesselgruppe, UngepruefteRechnungen, buendelSatz, buendelSchluessel, ordnePunkte, rechnungsgruppe, type Punkt } from "./hindernisbuendel";
import type { Hindernisbuendel } from "@/app/anbindung";

/* ===========================================================================
   Zu jedem Hindernis der Abrechnung der Weg zur Behebung.

   Bis zum 2026-10-04 stand im Schritt "Prüfen" nur eine Liste von Saetzen:
   "bei einer Einheit fehlt die Wohnflaeche" - welche, und wo man sie
   eintraegt, sagte niemand. Zwei Hindernisse hatten gar keinen Ausweg: die
   Durchsicht der Schluessel aus der alten Abrechnung und die Frage nach dem
   Stichtag einer Vorauszahlung. Der Server kannte beide Aufrufe
   (`schluesseldurchsichtBestaetigen`, `vorauszahlungStichtag`), die
   Oberflaeche nicht. Wer sie traf, kam nie zu einem Ergebnis.

   Je Hindernis: der Satz (von `serverhindernisText`) und darunter ein Verweis
   oder eine Handlung. Nach einer Handlung laedt die Seite die Pruefung neu
   (`onErledigt`); was dann noch hindert, steht weiter da.

   **Kein Verweis in den Schritt "Kosten".** Bis zum 2026-10-07 fuehrten drei
   Wege dorthin (der gezahlte Betrag, der Vorwegabzug, die Durchsicht der
   Schluessel). Der Lauf laesst einen noch nicht erreichten Schritt aber
   nicht zu und leitet zurueck (`(lauf)/layout.tsx`) - wer im Schritt
   "Pruefen" stand, landete wieder auf derselben Seite. Alle drei werden
   jetzt hier geklaert, mit den Zahlen und Rechnungen, um die es geht: der
   Satz allein sagt "fuer einen Mieter" und "ein Verteilerschluessel", und
   welcher gemeint ist, muss man sehen koennen (Rueckmeldung Nico).
   =========================================================================== */

/* Was die Wege ausser dem Befund brauchen: Name und Soll des Mieters, den
   Zeitraum, die Zeilen der Kostenarten. Einmal fuer alle Hindernisse
   geladen, und nur, wenn eines es braucht. */
type Umfeld = { zahlungen: Zahlungen | null; abrechnung: Abrechnung | null };

/* Die Knoepfe der Wege in kleiner Schrift, wie der Knopf zum Durchgang
   der Luecken auf derselben Seite: sie stehen unter einem Satz in kleiner
   Schrift und sollen ihn nicht ueberragen (Rueckmeldung Nico, 2026-10-07).
   Die Hoehe bleibt `klein`. */
const KLEIN = "px-a3 text-klein";

/* Ein Schluessel je Punkt, der beim Neuladen derselbe bleibt: die Art und
   die Kennungen, die der Server mitschickt (Mietverhaeltnis, Zeile, Beleg,
   Stufe, Kostenart, Tag). Stehen zwei Punkte mit derselben Kennung da, bekommt
   der zweite eine laufende Nummer, damit kein Schluessel doppelt ist. Nur
   Kennungen aneinandergereiht, gerechnet wird nichts. */
export function hindernisSchluessel(befunde: Serverhindernis[]): string[] {
  const gesehen = new Map<string, number>();
  return befunde.map((h) => {
    const teile: string[] = [h.art];
    if ("mietverhaeltnis" in h) teile.push(h.mietverhaeltnis);
    if ("position" in h) teile.push(h.position);
    if ("beleg" in h) teile.push(h.beleg);
    if ("stufe" in h) teile.push(h.stufe);
    if ("kostenart_code" in h) teile.push(h.kostenart_code);
    if ("ab" in h) teile.push(h.ab);
    const basis = teile.join(":");
    const n = gesehen.get(basis) ?? 0;
    gesehen.set(basis, n + 1);
    return n === 0 ? basis : `${basis}#${n}`;
  });
}

/* Der Name ueber der Frage "vollstaendig gezahlt?" und seit dem 2026-11-05
   auch ueber der fehlenden Personenzahl: Einheit und Mieter aus der
   Pruefung, wie sie der Server schickt. Zwei Saetze „bei einem
   Mietverhältnis fehlt die Personenzahl“ standen sonst gleich untereinander
   (Nico). Null, wenn der Punkt keine solche Frage ist oder das
   Mietverhaeltnis nicht in der Pruefung steht; dann nennt die Zeile unter
   dem Satz den Mieter wie bisher. */
export function mieterKopf(
  h: Serverhindernis,
  mietverhaeltnisse: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung">[],
): string | null {
  /* Seit #1394 auch ueber der nicht vereinbarten Umlage: sie gilt je Mieter. */
  if (h.art !== "vorauszahlung_geleistet_offen" && h.art !== "keine_personenzahl" && h.art !== "umlage_nicht_vereinbart") return null;
  const m = mietverhaeltnisse.find((x) => x.id === h.mietverhaeltnis);
  return m ? `${m.einheit_bezeichnung}, ${m.bezeichnung}` : null;
}

type Schluesselbuendel = Extract<Hindernisbuendel, { art: "schluessel_je_kostenart" }>;

/** Die Schluesselbuendel derselben Rechnungen als eine Gruppe, an der Stelle des ersten. Die Reihenfolge bleibt sonst die des Servers. */
export function gruppiere(punkte: readonly Punkt[]): (Punkt | { art: "gruppe"; schluessel: string; buendel: Schluesselbuendel[] })[] {
  const gruppen = new Map<string, Schluesselbuendel[]>();
  const aus: (Punkt | { art: "gruppe"; schluessel: string; buendel: Schluesselbuendel[] })[] = [];
  for (const p of punkte) {
    if (p.art === "buendel" && p.buendel.art === "schluessel_je_kostenart") {
      const g = rechnungsgruppe(p.buendel);
      const da = gruppen.get(g);
      if (da) {
        da.push(p.buendel);
      } else {
        const neu = [p.buendel];
        gruppen.set(g, neu);
        aus.push({ art: "gruppe", schluessel: g, buendel: neu });
      }
      continue;
    }
    aus.push(p);
  }
  return aus;
}

export function Hinderniswege({
  abrechnungId,
  befunde,
  texte,
  gebuendelt = [],
  mietverhaeltnisse = [],
  zeitraumBis,
  durchgang = false,
  onErledigt,
}: {
  /* `objekt:jahr`. */
  abrechnungId: string;
  befunde: Serverhindernis[];
  /* Die Saetze in derselben Reihenfolge. */
  texte: string[];
  /* Dieselben Hindernisse je Art als eine Frage (ADR 0374, #976). Ohne sie
     (Nachbau) steht jeder Punkt fuer sich. */
  gebuendelt?: Hindernisbuendel[];
  /* Die Mietverhaeltnisse der Pruefung, fuer die Namen in der Liste der
     Personenzahlen (ADR 0338). */
  mietverhaeltnisse?: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung" | "beginn">[];
  /* Das Ende des Zeitraums: eine nachgetragene Personenzahl gilt bis dahin
     als bestaetigt (ADR 0338). */
  zeitraumBis?: string;
  /* Eine Frage nach der anderen statt der ganzen Liste, mit Balken und
     „Später“. Seit dem 2026-11-05 im Schritt Bestaetigen: wer dort ankommt,
     ohne dass gerechnet werden kann, beantwortet die Fragen an Ort und
     Stelle, statt nach „Prüfen“ zurueckzugehen (Nico, Fassung B). */
  durchgang?: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const objektId = abrechnungId.split(":")[0] ?? "";
  const objekt = `/objekte/${encodeURIComponent(objektId)}`;
  const brauchtZahlungen = befunde.some((h) => h.art === "vorauszahlung_geleistet_offen");
  const brauchtAbrechnung = brauchtZahlungen || befunde.some((h) => h.art === "vorwegabzug_ohne_zeile");
  const [umfeld, setUmfeld] = useState<Umfeld>({ zahlungen: null, abrechnung: null });

  /* Neu geladen, sobald die Seite neue Befunde schickt - also nach jeder
     Handlung. Schlaegt es fehl, stehen die Wege trotzdem da, nur ohne Namen
     und Zeilen; der Fehler erscheint beim Speichern. */
  useEffect(() => {
    if (!brauchtAbrechnung) return;
    let aktiv = true;
    Promise.all([
      brauchtZahlungen ? api().abrechnungZahlungenLaden(abrechnungId).catch(() => null) : Promise.resolve(null),
      api().abrechnungLaden(abrechnungId).catch(() => null),
    ]).then(([zahlungen, abrechnung]) => {
      if (aktiv) setUmfeld({ zahlungen, abrechnung });
    });
    return () => {
      aktiv = false;
    };
  }, [abrechnungId, befunde, brauchtAbrechnung, brauchtZahlungen]);

  /* Stehen mehrere Fragen "vollstaendig gezahlt?" an, darueber einmal fuer
     alle (Testlauf vom 2026-10-09: dreizehn gleiche Fragen untereinander,
     Issue #928). Jede wird einzeln beantwortet, wie mit ihrem Knopf. */
  const gezahltOffen = befunde.flatMap((h) => (h.art === "vorauszahlung_geleistet_offen" ? [h.mietverhaeltnis] : []));
  const schluessel = hindernisSchluessel(befunde);

  /* Ein gewaehlter Schluessel bleibt stehen, solange die Seite offen ist,
     mit Haken und der Wahl in der Auswahl (seit dem 2026-11-09, Nico: „kann
     man dann nicht trotzdem anzeigen, welcher Schlüssel gewählt wurde“).
     Der Server schickt die Frage danach nicht mehr; die Zeile steht dann
     unten in der Liste, und die naechste offene rueckt nach. Aendern geht
     dort weiter. */
  const [gewaehlt, setGewaehlt] = useState<{ b: Schluesselbuendel; wert: string }[]>([]);
  const merke = (b: Schluesselbuendel, wert: string) =>
    setGewaehlt((alt) => [...alt.filter((x) => x.b.kostenart_code !== b.kostenart_code), { b, wert }]);
  const wahl = Object.fromEntries(gewaehlt.map((x) => [x.b.kostenart_code, x.wert]));
  const nochOffen = new Set(gebuendelt.flatMap((b) => (b.art === "schluessel_je_kostenart" ? [b.kostenart_code] : [])));
  const erledigt = gewaehlt.filter((x) => !nochOffen.has(x.b.kostenart_code)).map((x) => x.b);
  const jahr = abrechnungId.split(":")[1] ?? "";

  const zeilen = gruppiere(ordnePunkte(befunde, gebuendelt)).map((punkt) => {
        if (punkt.art === "gruppe") {
          return (
            <li key={`gruppe:${punkt.schluessel}`} className="py-a3 first:pt-0 last:pb-0">
              <Schluesselgruppe buendel={punkt.buendel} objektId={objektId} jahr={jahr} gewaehlt={wahl} onGewaehlt={merke} onErledigt={onErledigt} />
            </li>
          );
        }
        if (punkt.art === "personen") {
          const fragen = punkt.indizes.map((k) => befunde[k]).filter((h): h is Extract<Serverhindernis, { art: "keine_personenzahl" }> => h.art === "keine_personenzahl");
          return (
            <li key={`personen:${fragen.map((h) => h.mietverhaeltnis).join("|")}`} className="py-a3 first:pt-0 last:pb-0">
              <Personenfrage fragen={fragen} mietverhaeltnisse={mietverhaeltnisse} zeitraumBis={zeitraumBis} mitKnopf={durchgang} onErledigt={onErledigt} />
            </li>
          );
        }
        if (punkt.art !== "einzeln") {
          return (
            <li key={punkt.art === "buendel" ? buendelSchluessel(punkt.buendel) : "buendel:ungeprueft"} className="py-a3 first:pt-0 last:pb-0">
              <p>{punkt.art === "buendel" ? buendelSatz(punkt.buendel) : RECHNUNGEN_UNGEPRUEFT_SATZ}</p>
              {punkt.art === "buendel" ? (
                <Buendelweg buendel={punkt.buendel} abrechnungId={abrechnungId} mietverhaeltnisse={mietverhaeltnisse} onErledigt={onErledigt} />
              ) : (
                <UngepruefteRechnungen belege={punkt.belege} />
              )}
            </li>
          );
        }
        const i = punkt.index;
        const h = befunde[i];
        /* Die beiden Fragen, die seit dem 2026-11-05 selbst sagen, was sie
           wollen: kein Satz des Servers darueber (Nico). */
        if (h.art === "keine_wohnflaeche") {
          return (
            <li key={schluessel[i]} className="py-a3 first:pt-0 last:pb-0">
              <Flaechenfrage key={h.einheiten.join("|")} objektId={objektId} einheiten={h.einheiten} vorschlaege={h.vorschlaege ?? []} mitKnopf={durchgang} onErledigt={onErledigt} />
            </li>
          );
        }
        if (h.art === "keine_personenzahl") {
          return (
            <li key={schluessel[i]} className="py-a3 first:pt-0 last:pb-0">
              <Personenfrage fragen={[h]} mietverhaeltnisse={mietverhaeltnisse} zeitraumBis={zeitraumBis} mitKnopf={durchgang} onErledigt={onErledigt} />
            </li>
          );
        }
        const kopf = mieterKopf(h, mietverhaeltnisse);
        return (
        <li key={schluessel[i]} className="py-a3 first:pt-0 last:pb-0">
          {/* Je Mieter zuerst der Name, dann die Frage: drei gleiche Saetze
              "Fuer einen Mieter ..." untereinander liessen sich im Lauf nur
              an der Zeile darunter unterscheiden (#1040, D5). */}
          {kopf ? <p className="font-medium">{kopf}</p> : null}
          {(() => {
            const kurz = serverhindernisKurz(h);
            return kurz ? (
              <p className="flex flex-wrap items-center gap-x-a2">
                <span><Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(kurz.beleg)}`}>{kurz.name}</Textverweis>{kurz.satz}</span>
                <Info beschriftung="Was ist zu tun?" text={kurz.info} />
              </p>
            ) : h.art === "umlage_nicht_vereinbart" ? (
              /* Die Kostenarten stehen als Zeilen darunter (#1394). */
              <p>{umlageNichtVereinbartSatz(h.vereinbarung)}</p>
            ) : <p>{texte[i]}</p>;
          })()}
          <div className="mt-a1">
            <Weg h={h} abrechnungId={abrechnungId} objektId={objektId} objekt={objekt} umfeld={umfeld} mietverhaeltnisse={mietverhaeltnisse} zeitraumBis={zeitraumBis} nameOben={kopf !== null} onErledigt={onErledigt} />
          </div>
        </li>
        );
      });

  if (durchgang) return <Durchgang zeilen={zeilen} />;

  return (
    <>
    {gezahltOffen.length >= 2 ? (
      <AlleGezahlt abrechnungId={abrechnungId} mietverhaeltnisse={gezahltOffen} onErledigt={onErledigt} />
    ) : null}
    {/* Jeder Punkt fuer sich, mit Linie dazwischen und seiner Nummer: vier
        Punkte untereinander lasen sich im Lauf wie einer (Issue #796, Notiz
        29). */}
    <ol className="flex flex-col divide-y divide-beige-32">
      {/* Der Schluessel ist der Punkt selbst, nicht sein Platz in der Liste.
          Bis zum 2026-10-13 stand hier der Index: nach "Speichern" fiel eine
          Frage weg, die naechste rueckte auf ihren Platz und erbte deren
          Zustand - das Feld blieb offen, mit dem Betrag des vorigen Mieters
          darin (Issue #1040, Notiz 30). */}
      {/* Ein Buendel steht an der Stelle seines ersten Einzelpunkts, die
          uebrigen entfallen (ADR 0374, #976). Gezaehlt werden die Punkte,
          wie sie dastehen. */}
      {/* Ohne Nummern seit dem 2026-11-04: die Zahl steht in der Ueberschrift
          des Kastens, und die Gruppen je Rechnung tragen ihren Kopf. Die
          Kostenarten ohne Schluessel stehen je Rechnung beisammen, an der
          Stelle der ersten (Testlauf Abrechnung, Fassung 1). */}
      {zeilen}
      {erledigt.length > 0 ? (
        <li key="schluessel:gewaehlt" className="py-a3 first:pt-0 last:pb-0">
          <Schluesselgruppe buendel={erledigt} objektId={objektId} jahr={jahr} gewaehlt={wahl} onGewaehlt={merke} onErledigt={onErledigt} />
        </li>
      ) : null}
    </ol>
    </>
  );
}

/* Der Durchgang: eine Frage, darueber der Balken. Beantwortet wird mit dem
   Weg der Frage selbst; danach laedt die Seite neu, die Frage faellt weg,
   und die naechste rueckt nach. „Später“ stellt die aktuelle hinten an.
   Die Zahl im Balken ist nur gezaehlt, nicht gerechnet: wie viele schon
   weg sind, seit der Durchgang offen ist. */
function Durchgang({ zeilen }: { zeilen: React.ReactElement[] }) {
  const n = zeilen.length;
  const [gesamt, setGesamt] = useState(n);
  if (n > gesamt) setGesamt(n);
  const [stelle, setStelle] = useState(0);
  if (n === 0) return null;
  const hier = stelle % n;
  const erledigt = gesamt - n;
  return (
    <div className="overflow-hidden rounded-[var(--radius-behaelter)]">
      <div key={zeilen[hier].key} className="karte-herein glas rounded-[var(--radius-behaelter)] p-a4 tablet:p-a5">
        <div className="flex items-center gap-a3">
          <div
            className="h-[6px] flex-1 overflow-hidden rounded-full bg-beige-16"
            role="progressbar"
            aria-label="Fortschritt"
            aria-valuemin={0}
            aria-valuemax={gesamt}
            aria-valuenow={erledigt}
          >
            <div className="h-full rounded-full bg-navy uebergang-bedien" style={{ width: `${(erledigt / gesamt) * 100}%` }} />
          </div>
          <span className="shrink-0 text-klein text-text/60 zahlen">
            {erledigt + 1} von {gesamt}
          </span>
        </div>
        <ul className="mt-a4">{zeilen[hier]}</ul>
        {n > 1 ? (
          <div className="mt-a4 text-center">
            <Textknopf className="text-klein" onClick={() => setStelle((s) => s + 1)}>
              Später
            </Textknopf>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* "Alle vollstaendig gezahlt": dieselbe Antwort wie der Knopf an jeder Frage,
   der Reihe nach. Scheitert eine, haelt es an und sagt es; was schon
   gespeichert ist, bleibt. */
function AlleGezahlt({
  abrechnungId,
  mietverhaeltnisse,
  onErledigt,
}: {
  abrechnungId: string;
  mietverhaeltnisse: string[];
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  async function alle() {
    setLaeuft(true);
    setFehler(null);
    try {
      for (const mv of mietverhaeltnisse) {
        await api().abrechnungZahlungSetzen(abrechnungId, mv, { vollstaendig: true });
      }
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Das ließ sich nicht für alle speichern.");
    } finally {
      setLaeuft(false);
      /* Das Neuladen kann selbst scheitern. Der Knopf ruft `void alle()`,
         und ohne Fang bliebe die Ablehnung unbehandelt und ohne Satz. Ein
         Fehler beim Speichern geht vor: er sagt mehr. */
      try {
        await onErledigt();
      } catch {
        setFehler((f) => f ?? "Gespeichert, aber die Prüfung ließ sich danach nicht neu laden. Laden Sie die Seite neu.");
      }
    }
  }
  return (
    <div className="mb-a4 flex flex-wrap items-center gap-a3">
      <Knopf art="sekundaer" groesse="klein" disabled={laeuft} onClick={() => void alle()}>
        {laeuft ? "Wird gespeichert …" : `Für alle ${mietverhaeltnisse.length}: vollständig gezahlt`}
      </Knopf>
      {fehler ? <p role="alert" className="basis-full text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

function Weg({
  h,
  abrechnungId,
  objektId,
  objekt,
  umfeld,
  mietverhaeltnisse,
  zeitraumBis,
  nameOben,
  onErledigt,
}: {
  h: Serverhindernis;
  abrechnungId: string;
  objektId: string;
  objekt: string;
  umfeld: Umfeld;
  mietverhaeltnisse: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung" | "beginn">[];
  zeitraumBis: string | undefined;
  /* Der Mieter steht schon ueber dem Satz (`mieterKopf`). */
  nameOben: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const beleg = (id: string) => `/belege/${encodeURIComponent(id)}`;
  switch (h.art) {
    case "keine_miteigentumsanteile":
      /* Seit #976 ein Feld je Einheit und ein Speichern, im Schritt selbst
         (ADR 0374). Bis dahin ein Verweis in die erste betroffene Einheit
         (Issue #796, Notiz 35); der Weg zum Objekt bleibt daneben. */
      return (
        <>
          <FlaechenUndAnteileListe key={h.einheiten.join("|")} art="miteigentumsanteil" objektId={objektId} einheiten={h.einheiten} onErledigt={onErledigt} />
          <Textverweis rueckziel="hier" href={objekt} className="text-klein">Zum Objekt</Textverweis>
        </>
      );
    case "keine_wohnflaeche":
      /* Steht seit dem 2026-11-05 als eigene Frage (`Flaechenfrage`) und
         kommt hier nicht mehr an. */
      return null;
    case "objekt_fehlt":
    case "keine_wohnung":
      return <Textverweis rueckziel="hier" href={objekt} className="text-klein">Zum Objekt</Textverweis>;
    case "kein_mietverhaeltnis":
    case "keine_vorauszahlung":
      return <Textverweis rueckziel="hier" href={`${objekt}/mietverhaeltnisse`} className="text-klein">Zu den Mietverhältnissen</Textverweis>;
    case "keine_personenzahl":
      return <Personenzahlfrage h={h} mietverhaeltnisse={`${objekt}/mietverhaeltnisse`} zeitraumBis={zeitraumBis} onErledigt={onErledigt} />;
    case "personenzahl_bestaetigen":
      return <Personenzahlliste h={h} objektId={objektId} mietverhaeltnisse={mietverhaeltnisse} onErledigt={onErledigt} />;
    case "auszug_vorlaeufig":
      return <Auszugsfrage h={h} mv={mietverhaeltnisse.find((m) => m.id === h.mietverhaeltnis) ?? null} onErledigt={onErledigt} />;
    case "keine_rechnung":
      /* Zuerst pruefen: gezaehlt werden nur gepruefte Rechnungen, und meist
         liegen sie schon da (Testlauf Abrechnung vom 2026-10-28, Notiz 4).
         Hochladen bleibt daneben, fuer den Fall, dass wirklich keine da ist. */
      return (
        <span className="flex flex-wrap gap-x-a4">
          <Textverweis rueckziel="hier" href={rechnungenPruefenPfad(objektId)} className="text-klein">Rechnungen prüfen</Textverweis>
          <Textverweis rueckziel="hier" href="/belege/neu" className="text-klein">Rechnung hochladen</Textverweis>
        </span>
      );
    case "abrechnungsprinzip_offen":
      /* ADR 0353, Punkt 3: die beiden Prinzipien ohne Vorwahl, gespeichert
         am Haus. */
      return <Abrechnungsprinzipfrage objektId={objektId} onErledigt={onErledigt} />;
    case "beleg_ungeprueft":
    case "zahlungsangabe_fehlt":
    case "kein_schluessel":
    case "externe_ohne_betraege":
      return <Textverweis rueckziel="hier" href={beleg(h.beleg)} className="text-klein">{h.lieferant ? `Rechnung von ${h.lieferant} öffnen` : "Rechnung öffnen"}</Textverweis>;
    case "mietverhaeltnis_ungeprueft":
      return <VertragBestaetigen belegId={h.beleg} onErledigt={onErledigt} />;
    case "schluessel_nicht_durchgesehen":
      /* Entsteht seit ADR 0368 (#1040) nicht mehr: wer eine Rechnung
         uebernimmt, hat ihren Schluessel durchgesehen. Ohne Weg. */
      return null;
    case "vorauszahlung_stichtag_offen":
      return <Stichtagsfrage h={h} abrechnungId={abrechnungId} onErledigt={onErledigt} />;
    case "bisheriger_betrag_offen":
      return <BisherigerBetragFrage key={h.mietanpassung} h={h} abrechnungId={abrechnungId} onErledigt={onErledigt} />;
    case "rechnung_fehlt":
      /* ADR 0296, Issue #748: zwei Auswege - die Rechnung hochladen, oder den
         Beleg selbst als Rechnung einordnen, wenn er die Kosten traegt. Die
         Art wird an der Ansicht des Dokuments geaendert. */
      return (
        <span className="flex flex-wrap gap-x-a4">
          <Textverweis rueckziel="hier" href="/belege/neu" className="text-klein">Rechnung hochladen</Textverweis>
          <Textverweis rueckziel="hier" href={`/dokumente/${encodeURIComponent(h.beleg)}`} className="text-klein">
            {h.belegart === "mahnung" ? "Mahnung öffnen" : "Abschlag öffnen"}
          </Textverweis>
        </span>
      );
    case "vorwegabzug_ohne_zeile":
      /* ADR 0288, Issue #669: den Abzug entfernen, oder die Kostenart nach
         einem tragenden Schluessel verteilen. Beim Messdienst hilft nur das
         Entfernen. Seit dem 2026-10-07 hier statt im Schritt "Kosten". */
      return <VorwegabzugKlaeren h={h} abrechnungId={abrechnungId} abrechnung={umfeld.abrechnung} onErledigt={onErledigt} />;
    case "umlage_nicht_vereinbart":
      return <UmlageVereinbarungKlaeren key={h.kostenart_codes.join("|")} h={h} onErledigt={onErledigt} />;
    case "nicht_umlagefaehig_verteilt":
      return <UmlageKlaeren h={h} abrechnungId={abrechnungId} onErledigt={onErledigt} />;
    case "vorauszahlung_geleistet_offen":
      return <GezahltFrage h={h} abrechnungId={abrechnungId} umfeld={umfeld} nameOben={nameOben} onErledigt={onErledigt} />;
    case "verbrauch_ohne_mengen":
      /* ADR 0289, Issue #710: die Mengen gelten je Objekt und Jahr, fuer
         Wasser und Abwasser zugleich. */
      return (
        <Textverweis rueckziel="hier" href={`${objekt}/verbrauchsmengen/${encodeURIComponent(abrechnungId.split(":")[1] ?? "")}`} className="text-klein">
          Wassermengen eintragen
        </Textverweis>
      );
    case "rechenkern":
      /* Die Wartungsfrage der eigenen Therme (ADR 0487, Punkt 2; #1651):
         zwei Antworten, einmal je Mietverhaeltnis. */
      if (h.kennung === "therme_wartung_frage" && h.mietverhaeltnis_id) {
        return <ThermeWartung mietverhaeltnisId={h.mietverhaeltnis_id} onErledigt={onErledigt} />;
      }
      /* Noch ohne Weg (#983, Punkt 5): der Satz nennt seit #979 Namen statt
         Kennungen und Tage als TT.MM.JJJJ, aber das Hindernis traegt nur
         `meldung` (`Serverhindernis` in lib/vertrag.ts), keine Kennung des
         Mietverhaeltnisses oder der Einheit. Ein Verweis dorthin braucht sie
         vom Server; aus dem Satz wird sie nicht geraten. */
      return null;
  }
}

/* Tragen die Mieter Wartung und Schornsteinfeger ihrer eigenen Therme
   selbst? Die Frage steht im Satz darueber (Katalog `therme_wartung_frage`);
   hier nur die beiden Antworten (ADR 0487, Punkt 2; #1651). */
function ThermeWartung({ mietverhaeltnisId, onErledigt }: { mietverhaeltnisId: string; onErledigt: () => void | Promise<void> }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const antworten = async (antwort: "mieter_selbst" | "vermieter_legt_um") => {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().thermeWartungSetzen(mietverhaeltnisId, antwort);
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-a3">
      <Knopf art="primaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => void antworten("mieter_selbst")}>
        Mieter tragen selbst
      </Knopf>
      <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => void antworten("vermieter_legt_um")}>
        Ich lege sie um
      </Knopf>
      {fehler ? <p role="alert" className="w-full text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Ein ohne Pruefbildschirm uebernommener Vertrag: hier bestaetigen, oder
   erst ansehen. */
function VertragBestaetigen({ belegId, onErledigt }: { belegId: string; onErledigt: () => void | Promise<void> }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-a3">
      <Knopf
        art="sekundaer"
        groesse="klein" className={KLEIN}
        disabled={laeuft}
        onClick={async () => {
          setLaeuft(true);
          setFehler(null);
          try {
            await api().uebernahmeBestaetigen(belegId);
            await onErledigt();
          } catch (f: unknown) {
            setFehler(f instanceof ApiFehler ? f.message : "Die Bestätigung konnte nicht gespeichert werden.");
          } finally {
            setLaeuft(false);
          }
        }}
      >
        {laeuft ? "Wird bestätigt …" : "Vertrag bestätigen"}
      </Knopf>
      <Textverweis href={`/dokumente/${encodeURIComponent(belegId)}`} className="text-klein">Vertrag ansehen</Textverweis>
      {fehler ? <p role="alert" className="w-full text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Ein Ausschnitt der Kostenzeilen, mit derselben Auswahl wie im Schritt
   "Kosten": wer hier einen Schluessel aendert, aendert ihn dort. Ohne
   geladene Abrechnung oder ohne passende Zeile steht nichts da. */
function Zeilenausschnitt({
  abrechnung,
  abrechnungId,
  zeilen,
  onErledigt,
}: {
  abrechnung: Abrechnung | null;
  abrechnungId: string;
  zeilen: (p: Abrechnungsposition) => boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!abrechnung) return null;
  const positionen = abrechnung.positionen.filter(zeilen);
  if (positionen.length === 0) return null;
  async function aendere(p: Abrechnungsposition, aenderung: Positionsaenderung) {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().abrechnungPositionAendern(abrechnungId, p.id, aenderung);
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Änderung konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <div className="mt-a2">
      <Positionstabelle abrechnung={{ ...abrechnung, positionen }} laeuft={laeuft} onAendern={aendere} nurZeilen />
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Ein Vorwegabzug ohne Zeile, die ihn traegt (ADR 0288, Issue #669). Der
   Betrag steht dabei, damit klar ist, welcher Abzug gemeint ist. Gibt es
   Zeilen dieser Kostenart, stehen sie darunter: dort laesst sich ein
   tragender Schluessel waehlen. Sonst bleibt das Entfernen - erst nach
   Rueckfrage, denn der Abzug war eine Angabe des Vermieters.

   Entfernt werden alle Zeilen dieser Kostenart, auch je Einheit: der Server
   schreibt den Vorwegabzug nur im Ganzen (`vorwegabzugSchreiben` ersetzt
   den Stand des Jahres), also gehen die uebrigen Zeilen unveraendert mit. */
function VorwegabzugKlaeren({
  h,
  abrechnungId,
  abrechnung,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "vorwegabzug_ohne_zeile" }>;
  abrechnungId: string;
  abrechnung: Abrechnung | null;
  onErledigt: () => void | Promise<void>;
}) {
  const [fragt, setFragt] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  async function entfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const stand = await api().vorwegabzugLaden(abrechnungId);
      const rest = stand.zeilen
        .filter((z) => z.kostenart_code !== h.kostenart_code)
        .map((z) => ({
          kostenart_code: z.kostenart_code,
          betrag_cent: z.betrag_cent,
          quelle: z.quelle,
          bemerkung: z.bemerkung,
          einheit_id: z.einheit_id ?? null,
          in_pauschalmiete: z.in_pauschalmiete ?? false,
        }));
      await api().vorwegabzugSchreiben(abrechnungId, rest);
      setFragt(false);
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Der Abzug konnte nicht entfernt werden.");
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <div className="mt-a2">
      <p className="text-klein text-text/70">Eingetragener Vorwegabzug: {betragEur(h.betrag_cent)}</p>
      {h.schluessel.length > 0 ? (
        <Zeilenausschnitt abrechnung={abrechnung} abrechnungId={abrechnungId} zeilen={(p) => p.kostenart_code === h.kostenart_code} onErledigt={onErledigt} />
      ) : null}
      <div className="mt-a2 flex flex-wrap items-center gap-a2">
        <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft || fragt} onClick={() => setFragt(true)}>
          Abzug entfernen
        </Knopf>
        {h.schluessel.length === 0 ? <Textverweis rueckziel="hier" href="/belege/neu" className="text-klein">Rechnung hochladen</Textverweis> : null}
      </div>
      {fragt ? (
        <div className="einblenden mt-a2 flex flex-wrap items-center gap-a2" role="alert">
          <span className="text-klein">{`Den Vorwegabzug von ${betragEur(h.betrag_cent)} entfernen?`}</span>
          <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => void entfernen()}>
            {laeuft ? "Wird entfernt …" : "Ja, entfernen"}
          </Knopf>
          <Knopf art="still" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => setFragt(false)}>
            Doch nicht
          </Knopf>
        </div>
      ) : null}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Die Frage nach dem unbekannten Stichtag einer Vorauszahlung (ADR 0236). */
/* Die Personenzahl fehlt ab einem Tag (ADR 0288, Issue #666). Wortlaut von
   Lasse: "Wie viele Personen wohnten hier ab <ab>?", dazu ein Klick, der die
   Zahl danach uebernimmt, wenn es eine gibt. Gespeichert wird ueber den
   eigenen Weg und nie ueber das Mietverhaeltnis: dessen Speichern legt alles
   neu an (ADR 0142). Personen in Hundertsteln wie im Schema - zwei sind 200.
   Danach laedt die Seite neu; eine zweite Luecke steht dann als eigenes
   Hindernis da. Exportiert fuer den Test. */
/* Die fehlende Personenzahl als eine Frage fuer alle Betroffenen (ADR 0374),
   seit dem 2026-11-05 (Nico: „bei Personen reicht eine einfache Frage“).

   Ist fuer jeden eine Zahl bekannt (Vorschlag des Servers oder die naechste
   eingetragene Stufe), fragt sie nur Ja oder Nein, „Ja“ links, „Nein“
   rechts, ohne Zusatz (Nico):
   - stammen alle aus dem Vertrag: „Wohnen bei … mehr Personen als die
     Mieter aus dem Vertrag?“, „Nein“ traegt die bekannten Zahlen ein;
   - sonst: „Wohnen bei … noch so viele Personen wie bisher?“, „Ja“ ebenso.
   Die andere Antwort, oder eine Zahl, die nicht bekannt ist, oeffnet je
   Einheit ein Feld „Personen insgesamt“. Gespeichert wird es im Lauf mit
   „Weiter“ (`useVorWeiter`), im Durchgang mit dem eigenen Knopf. Die
   bekannte Zahl steht seit dem 2026-11-05 schon im Feld, daneben klein in
   Klammern, woher sie kommt, wie bei der Flaeche (Nico; zuerst stand sie
   neben dem leeren Feld mit „Übernehmen“). */
export function Personenfrage({
  fragen,
  mietverhaeltnisse,
  zeitraumBis,
  mitKnopf = false,
  onErledigt,
}: {
  fragen: Extract<Serverhindernis, { art: "keine_personenzahl" }>[];
  mietverhaeltnisse: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung">[];
  zeitraumBis?: string;
  /* Ein eigenes „Speichern“ auch im Lauf, etwa im Durchgang. */
  mitKnopf?: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const bekannt = (h: (typeof fragen)[number]) => h.vorschlag?.personen_hundertstel ?? h.folgende_personen_hundertstel ?? null;
  const [felder, setFelder] = useState(false);
  const [werte, setWerte] = useState<string[]>(() => fragen.map((h) => {
    const n = bekannt(h);
    return n === null ? "" : personenzahlText(n);
  }));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const einheit = (h: (typeof fragen)[number]) => mietverhaeltnisse.find((m) => m.id === h.mietverhaeltnis)?.einheit_bezeichnung ?? "der Einheit";
  const mieter = (h: (typeof fragen)[number]) => mietverhaeltnisse.find((m) => m.id === h.mietverhaeltnis)?.bezeichnung?.trim() || null;
  /* Seit dem 2026-11-05 der Name des Hauptmieters statt der Lage im Haus,
     wie bei der Flaeche (Nico); ohne Namen die Lage. */
  const name = (h: (typeof fragen)[number]) => mieter(h) ?? einheit(h);
  const alleBekannt = fragen.every((h) => bekannt(h) !== null);
  const ausVertrag = fragen.every((h) => h.vorschlag?.quelle === "mieter" || h.vorschlag?.quelle === "vertrag");
  const einAb = fragen.every((h) => h.ab === fragen[0].ab);
  const bei = fragen.length === 1
    ? `bei ${name(fragen[0])}`
    : `bei ${fragen.slice(0, -1).map(name).join(", ")} und ${name(fragen[fragen.length - 1])}`;
  const ab = einAb ? ` ab dem ${datum(fragen[0].ab)}` : "";

  async function eintragen(zahlen: (number | null)[]): Promise<boolean> {
    setLaeuft(true);
    setFehler(null);
    let gut = true;
    try {
      for (const [k, h] of fragen.entries()) {
        const n = zahlen[k];
        if (n === null || n === undefined) continue;
        await api().personenzahlNachtragen(h.mietverhaeltnis, { ab: h.ab, ...(zeitraumBis ? { bis: zeitraumBis } : {}), personen_hundertstel: n });
      }
    } catch (f: unknown) {
      gut = false;
      setFehler(f instanceof ApiFehler ? f.message : "Die Personenzahl konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
      try {
        await onErledigt();
      } catch {
        setFehler((f) => f ?? "Gespeichert, aber die Prüfung ließ sich danach nicht neu laden. Laden Sie die Seite neu.");
      }
    }
    return gut;
  }

  async function speichern(): Promise<boolean> {
    const zahlen = werte.map((w) => (w.trim() === "" ? null : hundertstelAus(w)));
    /* Leer gelassen: nichts zu speichern, „Weiter“ geht trotzdem. */
    if (zahlen.every((z) => z === null)) return true;
    return eintragen(zahlen);
  }

  const offenFelder = felder || !alleBekannt;
  const imLauf = useVorWeiter(speichern, offenFelder);
  return (
    <div>
      <p>
        {!alleBekannt
          ? `Wie viele Personen wohnten ${bei}${ab}?`
          : ausVertrag
            ? `Wohnen ${bei}${ab} mehr Personen als die Mieter aus dem Vertrag?`
            : `Wohnen ${bei}${ab} noch so viele Personen wie bisher?`}
      </p>
      {offenFelder ? (
        <>
          <ul className="mt-a2 flex flex-col gap-a2">
            {fragen.map((h, k) => {
              const n = bekannt(h);
              return (
                <li key={h.mietverhaeltnis} className="flex flex-wrap items-center gap-x-a3 gap-y-a1">
                  <span className="w-[180px] shrink-0 font-medium">{name(h)}{einAb ? "" : `, ab ${datum(h.ab)}`}</span>
                  <div className="w-[140px]">
                    <Feld
                      beschriftung={`Personen insgesamt ${name(h)}`}
                      className="[&_[data-feldkopf]]:sr-only"
                      inputMode="decimal"
                      placeholder="Personen"
                      value={werte[k] ?? ""}
                      disabled={laeuft}
                      onChange={(e) => {
                        const neu = e.target.value;
                        setWerte((alt) => alt.map((x, j) => (j === k ? neu : x)));
                        setFehler(null);
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter") void speichern(); }}
                    />
                  </div>
                  {n !== null ? (
                    <Info
                      beschriftung={`Woher stammt die Zahl für ${name(h)}?`}
                      text={`${h.vorschlag ? vorschlagsherkunft(h.vorschlag) : `ab ${datum(h.ab)} eingetragen`}.`.replace(/^./, (c) => c.toUpperCase())}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
          {imLauf && !mitKnopf ? null : (
            <Knopf art="sekundaer" groesse="klein" className={`mt-a3 ${KLEIN}`} disabled={laeuft || werte.every((w) => w.trim() === "")} onClick={() => void speichern()}>
              {laeuft ? "Wird gespeichert …" : "Speichern"}
            </Knopf>
          )}
        </>
      ) : (
        <div className="mt-a2 flex flex-wrap gap-a2">
          {/* Ja links, Nein rechts, beide gleich, ohne Zusatz (Nico). Welche
              Antwort die Felder oeffnet, haengt an der Frage. */}
          <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => (ausVertrag ? setFelder(true) : void eintragen(fragen.map(bekannt)))}>
            Ja
          </Knopf>
          <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => (ausVertrag ? void eintragen(fragen.map(bekannt)) : setFelder(true))}>
            Nein
          </Knopf>
        </div>
      )}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

export function Personenzahlfrage({
  h,
  mietverhaeltnisse,
  zeitraumBis,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "keine_personenzahl" }>;
  mietverhaeltnisse: string;
  /* Seit ADR 0338 mitgeschickt: sonst fragt die Liste dieselbe Zahl gleich
     danach noch einmal (Lasse in #915). */
  zeitraumBis?: string;
  onErledigt: () => void | Promise<void>;
}) {
  const [zahl, setZahl] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const hundertstel = hundertstelAus(zahl);

  async function speichern(personen: number) {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().personenzahlNachtragen(h.mietverhaeltnis, { ab: h.ab, ...(zeitraumBis ? { bis: zeitraumBis } : {}), personen_hundertstel: personen });
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Personenzahl konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  /* Der Vorschlag des Servers (ADR 0338, Punkt 3; Nachpruefung #915), mit
     seiner Herkunft im Wortlaut der Liste (`personenzahl_bestaetigen`).
     Uebernommen wird nur mit dem Klick, nie von selbst (ADR 0084). */
  const v = h.vorschlag ?? null;
  return (
    <div className="mt-a2">
      {v ? (
        <div className="flex flex-wrap items-center gap-a2">
          {/* Ohne Verweis „ansehen“ zur Quelle (ADR 0373): er waere ein neuer
              Umweg ohne Rueckziel aus dem Ablauf (tests/rueckweg.test.ts).
              Die Herkunft steht im Halbsatz. */}
          <p>{personenText(v.personen_hundertstel)}</p>
          <Info beschriftung="Woher stammt die Zahl?" text={`${vorschlagsherkunft(v)}.`.replace(/^./, (c) => c.toUpperCase())} />
          <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => void speichern(v.personen_hundertstel)}>
            Übernehmen
          </Knopf>
        </div>
      ) : null}
      <div className={`${v ? "mt-a2 " : ""}flex flex-wrap items-end gap-a2`}>
        <div className="max-w-[240px]">
          <Feld
            beschriftung={`Wie viele Personen wohnten hier ab ${datum(h.ab)}?`}
            inputMode="decimal"
            value={zahl}
            onChange={(e) => setZahl(e.target.value)}
          />
        </div>
        <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft || hundertstel === null} onClick={() => hundertstel !== null && speichern(hundertstel)}>
          Speichern
        </Knopf>
        {h.folgende_personen_hundertstel !== null ? (
          <Knopf art="still" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => speichern(h.folgende_personen_hundertstel!)}>
            {`${personenText(h.folgende_personen_hundertstel)} gilt seit ${datum(h.ab)}`}
          </Knopf>
        ) : null}
      </div>
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
      <p className="mt-a2">
        <Textverweis rueckziel="hier" href={mietverhaeltnisse} className="text-klein">Zu den Mietverhältnissen</Textverweis>
      </p>
    </div>
  );
}

/* Personen aus Hundertsteln, nur Schreibweise: 200 -> "2 Personen". */
function personenText(hundertstel: number): string {
  return hundertstel === 100 ? "1 Person" : `${personenzahlText(hundertstel)} Personen`;
}

/* Der Auszugstag eines Vormieters, dessen Ende nur vorlaeufig ist (ADR 0336,
   Punkt 5, Issue #913). Der Einzug des Nachfolgers steht als Hinweis da und
   wird **nie vorbelegt**: dazwischen kann die Einheit leer gestanden haben
   (Lasse in #913). Der Tag liegt zwischen Beginn und vorlaeufigem Ende; das
   prueft der Server, das Feld setzt nur die Grenzen. Exportiert fuer den
   Test. */
export function Auszugsfrage({
  h,
  mv,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "auszug_vorlaeufig" }>;
  /* Name und Beginn aus der Pruefung; fehlt es, steht die Frage ohne. */
  mv: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung" | "beginn"> | null;
  onErledigt: () => void | Promise<void>;
}) {
  const [tag, setTag] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function speichern() {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().auszugNachtragen(h.mietverhaeltnis, { auszug: tag });
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Der Auszugstag konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a2">
      {mv ? (
        <p className="text-klein text-text/70">
          <span className="font-medium text-text">
            {mv.bezeichnung && mv.bezeichnung !== mv.einheit_bezeichnung ? `${mv.einheit_bezeichnung}, ${mv.bezeichnung}` : mv.einheit_bezeichnung}
          </span>
          {" · "}eingezogen am {datum(mv.beginn)}
        </p>
      ) : null}
      <div className="mt-a2 flex flex-wrap items-end gap-a2">
        <div className="w-[200px]">
          <Feld
            beschriftung="Ausgezogen am"
            info={`Spätestens am ${datum(h.ende_spaetestens)}.${h.einzug_nachfolger ? " Zwischen Auszug und Einzug kann die Einheit leer gestanden haben." : ""}`}
            type="date"
            value={tag}
            min={mv?.beginn}
            max={h.ende_spaetestens}
            disabled={laeuft}
            onChange={(e) => setTag(e.target.value)}
          />
        </div>
        <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft || tag === ""} onClick={() => void speichern()}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      </div>
      {/* Den Einzug des Nachmieters nennt schon der Satz darueber
          (`serverhindernisText`). PLATZHALTER: Wortlaut offen,
          Meldungsdurchsicht. */}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Hundertstel als Eingabetext, nur Schreibweise: 258 -> "2,58". */
function personenzahlText(hundertstel: number): string {
  return (hundertstel / 100).toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

/* Woher der Vorschlag kommt, in einem Halbsatz (ADR 0338, Punkt 3).
   PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */
export function vorschlagsherkunft(v: Personenvorschlag): string {
  switch (v.quelle) {
    case "abrechnung":
      return v.stand ? `aus Ihrer Abrechnung bis ${datum(v.stand)}` : "aus Ihrer Abrechnung";
    case "eingetragen":
      return v.stand ? `eingetragen ab ${datum(v.stand)}` : "eingetragen";
    case "vertrag":
      return "laut Mietvertrag";
    case "mieter":
      return "so viele Mieter nennt der Mietvertrag";
  }
}

/* Eine Zeile der Liste, wie der Vermieter sie ausgefuellt hat. */
export type Personenzeile = { zahl: string; ab: string };

/* Die Antwort fuer `personenzahlenBestaetigen` aus den Zeilen. Rein, fuer den
   Test exportiert. Ein leerer Tag heisst `ab: null`: die Zahl gilt fuer den
   ganzen Zeitraum, und bei unveraendertem Vorschlag ist das „stimmt noch“.
   Geprueft wird nur, was sich ohne Server sagen laesst: eine lesbare Zahl
   und ein Tag im Zeitraum. Alles andere sagt der Server (`stufe_danach`,
   `ausserhalb`). */
export function personenantworten(
  h: Extract<Serverhindernis, { art: "personenzahl_bestaetigen" }>,
  zeilen: Personenzeile[],
  name: (mietverhaeltnis: string) => string,
): { antworten: Personenbestaetigungseingabe["antworten"] } | { fehler: string } {
  const antworten: Personenbestaetigungseingabe["antworten"] = [];
  for (const [i, m] of h.mietverhaeltnisse.entries()) {
    const z = zeilen[i] ?? { zahl: "", ab: "" };
    const personen = hundertstelAus(z.zahl);
    if (personen === null) return { fehler: `Bei ${name(m.mietverhaeltnis)} fehlt die Zahl der Personen.` };
    const ab = z.ab.trim() === "" ? null : z.ab;
    if (ab !== null && (ab < h.zeitraum.von || ab > h.zeitraum.bis)) {
      return { fehler: `Bei ${name(m.mietverhaeltnis)} liegt der Tag nicht zwischen ${datum(h.zeitraum.von)} und ${datum(h.zeitraum.bis)}.` };
    }
    antworten.push({ mietverhaeltnis_id: m.mietverhaeltnis, personen_hundertstel: personen, ab });
  }
  return { antworten };
}

/* Stimmt jede Zeile mit ihrem Vorschlag ueberein, ohne Tag? Dann ist der
   Knopf „Alle stimmen noch“, sonst „Speichern“. */
export function alleWieVorgeschlagen(
  h: Extract<Serverhindernis, { art: "personenzahl_bestaetigen" }>,
  zeilen: Personenzeile[],
): boolean {
  return h.mietverhaeltnisse.every((m, i) => {
    const z = zeilen[i];
    return m.vorschlag !== null && z !== undefined && z.ab.trim() === ""
      && hundertstelAus(z.zahl) === m.vorschlag.personen_hundertstel;
  });
}

/* Die Personenzahlen fuer den Zeitraum bestaetigen (ADR 0338, Punkt 3,
   Issue #915). Eine Liste fuer alle Mietverhaeltnisse, je Zeile der
   Vorschlag des Servers schon eingetragen. Unveraendert heisst der Knopf
   „Alle stimmen noch“; wer eine Zahl aendert, nennt den Tag, ab dem sie
   gilt, oder laesst ihn leer, dann gilt sie fuer den ganzen Zeitraum.

   Seit #984 haelt jede abgelaufene Abrechnung nach Personen an diesem
   Hindernis an; ohne diese Liste kam der Vermieter dort nicht weiter.
   Exportiert fuer den Test. */
export function Personenzahlliste({
  h,
  objektId,
  mietverhaeltnisse,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "personenzahl_bestaetigen" }>;
  objektId: string;
  /* Fuer die Namen der Zeilen: die Mietverhaeltnisse der Pruefung. */
  mietverhaeltnisse: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung">[];
  onErledigt: () => void | Promise<void>;
}) {
  const [zeilen, setZeilen] = useState<Personenzeile[]>(() =>
    h.mietverhaeltnisse.map((m) => ({ zahl: m.vorschlag ? personenzahlText(m.vorschlag.personen_hundertstel) : "", ab: "" })),
  );
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const name = (id: string) => {
    const m = mietverhaeltnisse.find((x) => x.id === id);
    if (!m) return "einem Mietverhältnis";
    return m.bezeichnung && m.bezeichnung !== m.einheit_bezeichnung ? `${m.einheit_bezeichnung}, ${m.bezeichnung}` : m.einheit_bezeichnung;
  };
  const unveraendert = alleWieVorgeschlagen(h, zeilen);
  const eine = h.mietverhaeltnisse.length === 1;
  const fragenInfoId = useId();
  const [fragenInfo, setFragenInfo] = useState(false);
  /* Seit dem 2026-11-09 nur die Frage, ohne Untertexte (Nico: „die sind
     erdrueckend und koennen immer in einen Infobutton“). Zeitraum, Herkunft
     der Zahl und die Regel zu „Seit“ stehen hinter dem Infoknopf. */
  const frage = h.mietverhaeltnisse.every((m) => m.vorschlag !== null)
    ? "Wohnen noch so viele Personen wie bisher?"
    : eine ? "Wie viele Personen wohnen heute dort?" : "Wie viele Personen wohnen heute dort, je Einheit?";

  function aendere(i: number, teil: Partial<Personenzeile>) {
    setZeilen((alt) => alt.map((z, k) => (k === i ? { ...z, ...teil } : z)));
  }

  async function speichern() {
    const r = personenantworten(h, zeilen, name);
    if ("fehler" in r) {
      setFehler(r.fehler);
      return;
    }
    setLaeuft(true);
    setFehler(null);
    try {
      await api().personenzahlenBestaetigen(objektId, { von: h.zeitraum.von, bis: h.zeitraum.bis, antworten: r.antworten });
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Personenzahlen konnten nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a2">
      <div className="flex items-center gap-a2">
        <p>{frage}</p>
        <Infoknopf
          offen={fragenInfo}
          onUmschalten={() => setFragenInfo((o) => !o)}
          ziel={`${fragenInfoId}-info`}
          beschriftung="Welcher Zeitraum ist gefragt?"
          text={`Gefragt ist der Zeitraum ${datum(h.zeitraum.von)} bis ${datum(h.zeitraum.bis)}. Hat sich die Zahl darin geändert, tragen Sie unter „Seit“ den Tag ein.`}
        />
      </div>
      <ul className="mt-a2 flex flex-col divide-y divide-beige-32">
        {h.mietverhaeltnisse.map((m, i) => {
          const z = zeilen[i] ?? { zahl: "", ab: "" };
          const geaendert = m.vorschlag === null || hundertstelAus(z.zahl) !== m.vorschlag.personen_hundertstel || z.ab !== "";
          return (
            <li key={m.mietverhaeltnis} className="flex flex-wrap items-end gap-a3 py-a2">
              <div className="min-w-[180px] flex-1">
                <p className="font-medium">{name(m.mietverhaeltnis)}</p>
              </div>
              <div className="w-[120px]">
                <Feld
                  beschriftung="Personen"
                  info={m.vorschlag ? `${personenText(m.vorschlag.personen_hundertstel)}, ${vorschlagsherkunft(m.vorschlag)}.` : undefined}
                  inputMode="decimal"
                  value={z.zahl}
                  disabled={laeuft}
                  onChange={(e) => aendere(i, { zahl: e.target.value })}
                />
              </div>
              {geaendert ? (
                <div className="w-[180px]">
                  <Feld
                    beschriftung="Seit"
                    type="date"
                    value={z.ab}
                    min={h.zeitraum.von}
                    max={h.zeitraum.bis}
                    info="Leer gelassen gilt die Zahl für den ganzen Zeitraum."
                    disabled={laeuft}
                    onChange={(e) => aendere(i, { ab: e.target.value })}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-a2 flex flex-wrap items-center gap-a3">
        <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => void speichern()}>
          {laeuft ? "Wird gespeichert …" : unveraendert ? (eine ? "Stimmt noch" : "Alle stimmen noch") : "Speichern"}
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Eine nie umlagefaehige Kostenart, die trotzdem an die Mieter verteilt
   wird (ADR 0288, Issue #670). Zwei Auswege nach Lasse: die Zeile auf "nicht
   umlagefaehig" stellen, oder ausdruecklich bestaetigen, dass sie verteilt
   wird. Der zweite Knopf steht nur hier, am Hindernis: an einer anderen
   Zeile antwortet der Server mit `zustand_unmoeglich`. Ein spaeterer
   Schluesselwechsel nimmt die Bestaetigung zurueck, das ist gewollt. */
function UmlageKlaeren({
  h,
  abrechnungId,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "nicht_umlagefaehig_verteilt" }>;
  abrechnungId: string;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* **Erst warnen, dann verteilen** (ADR 0316, Lasse am 2026-10-07: "Wenn es
     rechtlich nicht zulaessig ist sollte es moeglich sein aber warnen.").
     Der Server sagt mit `nie_umlagefaehig`, dass die Kostenart nie
     umlagefaehig ist; fehlt das Feld (Nachbau, aelterer Stand), gilt es,
     denn das Hindernis gibt es nur bei einer solchen. Die Rechtsgrundlage
     steht nie als geprueft da: anwaltlich geprueft ist nichts (ADR 0034). */
  const [warnt, setWarnt] = useState(false);
  const warnen = h.nie_umlagefaehig !== false;
  async function tue(handlung: () => Promise<unknown>) {
    setLaeuft(true);
    setFehler(null);
    try {
      await handlung();
      setWarnt(false);
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Das ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <div className="mt-a2">
      <div className="flex flex-wrap items-center gap-a2">
        <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => tue(() => api().abrechnungPositionAendern(abrechnungId, h.position, { umlagefaehig: false }))}>
          {/* Seit dem 2026-11-09 kurz (Nico). Nicht „Umlagefähig“: der
              Satz darueber sagt, dass die Kostenart es nicht ist, und der
              zweite Knopf verteilt nur trotzdem. */}
          Nicht umlegen
        </Knopf>
        <Knopf
          art="still"
          groesse="klein" className={KLEIN}
          disabled={laeuft || warnt}
          onClick={() => (warnen ? setWarnt(true) : tue(() => api().umlageBestaetigen(h.position)))}
        >
          Umlegen
        </Knopf>
        {/* Kein „Rechnung öffnen“ mehr: der Name im Satz darueber ist der
            Verweis (Nico, 2026-11-09). */}
      </div>
      {warnt ? (
        <div className="einblenden mt-a2 flex flex-wrap items-center gap-a2" role="alert">
          <span className="inline-flex items-start gap-a2 text-klein text-taupe">
            <IconDreieck groesse={16} className="mt-[2px] shrink-0" />
            <span>
              Diese Kosten gelten als nicht umlegbar
              {h.rechtsgrundlage ? ` (${h.rechtsgrundlage.text}; rechtlich nicht geprüft)` : ""}. Wirklich auf die Mieter umlegen?
            </span>
          </span>
          <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => tue(() => api().umlageBestaetigen(h.position))}>
            Ja, umlegen
          </Knopf>
          <Knopf art="still" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => setWarnt(false)}>
            Doch nicht
          </Knopf>
        </div>
      ) : null}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Eine Kostenart, die der Mietvertrag nicht vereinbart (ADR 0433, #1394):
   je Kostenart „Nicht umlegen“ oder „Umlegen“. Gespeichert wird jede
   Antwort fuer sich; danach laedt die Pruefung neu, und was beantwortet ist,
   steht nicht mehr da. Der Satz darueber ist die Warnung; Lasse am
   2026-10-28: warnen, „trotzdem umlegen“ moeglich. */
function UmlageVereinbarungKlaeren({
  h,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "umlage_nicht_vereinbart" }>;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  async function antworte(kostenartCode: string, umlegen: boolean) {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().umlageBeantworten(h.mietverhaeltnis, [{ kostenart_code: kostenartCode, umlegen }]);
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort zur Umlage ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <div className="mt-a1">
      <ul className="flex flex-col divide-y divide-beige-32">
        {h.kostenart_codes.map((c) => (
          <li key={c} className="flex flex-wrap items-center justify-between gap-a2 py-a2">
            <span>{kostenart(c)?.bezeichnung ?? c}</span>
            <span className="flex flex-wrap items-center gap-a2">
              <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => antworte(c, false)}>
                {NICHT_UMLEGEN}
              </Knopf>
              <Knopf art="still" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => antworte(c, true)}>
                {UMLEGEN}
              </Knopf>
            </span>
          </li>
        ))}
      </ul>
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Fuer einen Mieter fehlt, was er an Vorauszahlungen gezahlt hat (ADR 0303,
   Issue #757). Lasses Frage: "Wurde die Vorauszahlung vollstaendig
   gezahlt?" - Ja mit einem Klick, sonst der Betrag gleich hier.

   Darueber steht, um wen und um welchen Betrag es geht: Einheit, Mieter und
   die Vorauszahlungen laut Vertrag. Der Satz darueber sagt nur "fuer einen
   Mieter", und "vollstaendig" heisst nichts, solange man nicht sieht,
   wovon. Die Zahl kommt vom Server (`soll_cent`), gerechnet wird hier
   nichts. Gespeichert wird wie im Schritt "Kosten" (`ist_cent`). */
function GezahltFrage({
  h,
  abrechnungId,
  umfeld,
  nameOben,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "vorauszahlung_geleistet_offen" }>;
  abrechnungId: string;
  umfeld: Umfeld;
  nameOben: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [eintragen, setEintragen] = useState(false);
  const [text, setText] = useState("");
  const z = umfeld.zahlungen?.mietverhaeltnisse.find((m) => m.mietverhaeltnis_id === h.mietverhaeltnis) ?? null;
  const a = umfeld.abrechnung;

  async function speichere(aenderung: { vollstaendig: true } | { ist_cent: number }) {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().abrechnungZahlungSetzen(abrechnungId, h.mietverhaeltnis, aenderung);
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Das ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  }

  function betragSpeichern() {
    const cent = centAus(text);
    if (cent === null) {
      setFehler(`„${text}“ ist kein Betrag. Beispiel: 2.760,00`);
      return;
    }
    void speichere({ ist_cent: cent });
  }

  return (
    <div className="mt-a2">
      {z ? (
        <p className="text-klein text-text/70">
          {nameOben ? null : <><span className="font-medium text-text">{z.einheit_bezeichnung}, {z.bezeichnung}</span>{" · "}</>}
          {vorauszahlungMitHerkunft(z.vorauszahlung_herkunft, true)}: <span className="zahlen">{betragEur(z.soll_cent)}</span>
          {a ? ` (${datum(a.zeitraum_von)} bis ${datum(a.zeitraum_bis)})` : ""}
        </p>
      ) : null}
      <div className="mt-a2 flex flex-wrap items-center gap-a2">
        <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => void speichere({ vollstaendig: true })}>
          Ja, vollständig gezahlt
        </Knopf>
        {eintragen ? null : (
          <Textknopf className="text-klein" disabled={laeuft} onClick={() => setEintragen(true)}>
            Nein, Betrag eintragen
          </Textknopf>
        )}
      </div>
      {eintragen ? (
        <div className="einblenden mt-a3">
        <div className="flex flex-wrap items-end gap-a2">
          <div className="w-[200px] max-w-full">
            <Feld
              beschriftung={z ? `Tatsächlich gezahlt von ${z.bezeichnung}` : "Tatsächlich gezahlt"}
              info={a ? `Alle Vorauszahlungen vom ${datum(a.zeitraum_von)} bis ${datum(a.zeitraum_bis)} zusammen.` : "Alle Vorauszahlungen im Abrechnungszeitraum zusammen."}
              inputMode="decimal"
              einheit="EUR"
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && text.trim() !== "") betragSpeichern();
              }}
            />
          </div>
          <Knopf art="sekundaer" groesse="klein" className={KLEIN} disabled={laeuft || text.trim() === ""} onClick={betragSpeichern}>
            {laeuft ? "Wird gespeichert …" : "Speichern"}
          </Knopf>
          <Knopf art="still" groesse="klein" className={KLEIN} disabled={laeuft} onClick={() => { setEintragen(false); setText(""); setFehler(null); }}>
            Abbrechen
          </Knopf>
        </div>
        </div>
      ) : null}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}

/* Ein Schreiben nennt eine andere bisherige Vorauszahlung, als das System
   kennt (ADR 0519, #1718). Die Frage steht als fertiger Satz darueber
   (`h.frage`); hier nur die Antworten: „schon davor“, wenn der Server es
   zulaesst, sonst ein Monat aus seiner Liste. Die Seite rechnet nichts: die
   Monate, ihre Namen und der vorgewaehlte kommen vom Server. */
function BisherigerBetragFrage({
  h,
  abrechnungId,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "bisheriger_betrag_offen" }>;
  abrechnungId: string;
  onErledigt: () => void | Promise<void>;
}) {
  const [antwort, setAntwort] = useState<"davor" | "ab" | "">(h.davor_moeglich ? "" : "ab");
  const [ab, setAb] = useState(h.vorausgewaehlt);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const name = `bisheriger-betrag-${h.mietanpassung}`;
  return (
    <div className="mt-a2">
      {h.davor_moeglich ? (
        <Radiogruppe beschriftung="Ihre Antwort" rahmen spalten={1}>
          <Radio name={name} wert="davor" gewaehlt={antwort} titel={`Ja, schon vor dem ${datum(h.vor_dem)}`} rahmen onWaehlen={setAntwort} />
          <Radio name={name} wert="ab" gewaehlt={antwort} titel="Nein, erst ab einem Monat" rahmen onWaehlen={setAntwort} />
        </Radiogruppe>
      ) : null}
      {antwort === "ab" ? (
        <div className="mt-a3 max-w-[240px]">
          <Liste
            beschriftung="Gilt ab"
            value={ab}
            moeglichkeiten={h.monate.map((m) => ({ wert: m.monat, text: m.name }))}
            onChange={(e) => setAb(e.target.value)}
          />
        </div>
      ) : null}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
      <div className="mt-a3">
        <Knopf
          art="sekundaer"
          groesse="klein" className={KLEIN}
          disabled={laeuft || antwort === "" || (antwort === "ab" && ab === "")}
          onClick={async () => {
            if (antwort === "") return;
            setLaeuft(true);
            setFehler(null);
            try {
              await api().bisherigerBetragBeantworten(abrechnungId, antwort === "ab"
                ? { mietanpassung_id: h.mietanpassung, antwort, ab }
                : { mietanpassung_id: h.mietanpassung, antwort });
              await onErledigt();
            } catch (f: unknown) {
              setFehler(f instanceof ApiFehler ? f.message : "Die Antwort konnte nicht gespeichert werden.");
            } finally {
              setLaeuft(false);
            }
          }}
        >
          {laeuft ? "Wird gespeichert …" : "Antwort speichern"}
        </Knopf>
      </div>
    </div>
  );
}

function Stichtagsfrage({
  h,
  abrechnungId,
  onErledigt,
}: {
  h: Extract<Serverhindernis, { art: "vorauszahlung_stichtag_offen" }>;
  abrechnungId: string;
  onErledigt: () => void | Promise<void>;
}) {
  const [antwort, setAntwort] = useState<Stichtagsantwort["antwort"] | "">("");
  const [ab, setAb] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const neu = [betragEur(h.betriebskosten_cent), h.heizkosten_cent ? `${betragEur(h.heizkosten_cent)} Heizkosten` : null].filter(Boolean).join(" und ");
  const frueher = h.frueher_betriebskosten_cent === null
    ? null
    : [betragEur(h.frueher_betriebskosten_cent), h.frueher_heizkosten_cent ? `${betragEur(h.frueher_heizkosten_cent)} Heizkosten` : null].filter(Boolean).join(" und ");
  const name = `stichtag-${h.stufe}`;
  const TITEL: Record<Stichtagsantwort["antwort"], string> = {
    ganzer_zeitraum: `Sie galt in der ganzen Zeit vom ${datum(h.von)} bis ${datum(h.bis)}`,
    ab: "Sie galt ab einem bestimmten Tag",
    frueher: frueher ? `In dieser Zeit galt noch die frühere (${frueher})` : "In dieser Zeit galt noch die frühere",
  };
  return (
    <div className="mt-a2">
      <Radiogruppe beschriftung={`Seit wann gilt die Vorauszahlung von ${neu}?`} rahmen spalten={1}>
        {h.antworten.map((a) => (
          <Radio key={a} name={name} wert={a} gewaehlt={antwort} titel={TITEL[a]} rahmen onWaehlen={setAntwort} />
        ))}
      </Radiogruppe>
      {antwort === "ab" ? (
        <div className="mt-a3 max-w-[240px]">
          <Feld
            beschriftung="Gilt ab"
            type="date"
            min={h.ab_von}
            max={h.ab_bis}
            value={ab}
            hilfe={`Zwischen ${datum(h.ab_von)} und ${datum(h.ab_bis)}.`}
            onChange={(e) => setAb(e.target.value)}
          />
        </div>
      ) : null}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
      <div className="mt-a3">
        <Knopf
          art="sekundaer"
          groesse="klein" className={KLEIN}
          disabled={laeuft || antwort === "" || (antwort === "ab" && ab === "")}
          onClick={async () => {
            if (antwort === "") return;
            setLaeuft(true);
            setFehler(null);
            try {
              await api().vorauszahlungStichtag(abrechnungId, { stufe_id: h.stufe, antwort, ab: antwort === "ab" ? ab : null });
              await onErledigt();
            } catch (f: unknown) {
              setFehler(f instanceof ApiFehler ? f.message : "Die Antwort konnte nicht gespeichert werden.");
            } finally {
              setLaeuft(false);
            }
          }}
        >
          {laeuft ? "Wird gespeichert …" : "Antwort speichern"}
        </Knopf>
      </div>
    </div>
  );
}
