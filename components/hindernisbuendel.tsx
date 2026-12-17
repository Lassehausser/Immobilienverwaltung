"use client";

import { useState } from "react";
import {
  api,
  ApiFehler,
  kostenart,
  UMLAGESCHLUESSEL_TEXT,
  type Hindernisbuendel,
  type Pruefmietverhaeltnis,
  type Umlageschluessel,
  type Zahlungsmonatsantworten,
} from "@/app/anbindung";
import type { Serverhindernis, Zahlungsmonat } from "@/lib/vertrag";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import { betragEur, centAus, datum } from "@/app/anbindung/format";
import {
  RECHNUNGEN_UNGEPRUEFT_SATZ,
  VORAUSZAHLUNGEN_SATZ,
  ZAHLUNGSMONATE_SATZ,
  katalogvorschlagText,
  keinBetragSatz,
  schluesselSatz,
  vorschlagPille,
} from "@/app/texte/hindernisbuendel";
import { Feld, Info, Liste } from "./feld";
import { Knopf, Textverweis } from "./knopf";
import { IconHaken } from "./icons";
import { ordneMaengel } from "./maengel-am-feld";
import { ZAHLUNGSFRAGE_TEXT, monatText } from "./zahlungsfrage";
import { schluesselauswahl } from "./schluesselmarke";

/* ===========================================================================
   Dieselbe Frage der Abrechnung einmal (ADR 0374, Issue #976).

   Der Server schickt die Hindernisse wie bisher je Rechnung, je Kostenzeile
   und je Mietverhaeltnis (`befunde`) und daneben je Art eine Frage mit der
   Liste der Faelle (`gebuendelt`). Steht ein Buendel da, tritt es an die
   Stelle seiner Einzelpunkte, dort, wo der erste von ihnen stand. Jede Liste
   hat ein Speichern; der Server schreibt alle Antworten oder keine.

   Gebuendelt wird, was der Server buendelt: der Monat der Zahlung, der
   Schluessel je Kostenart und die fehlende Vorauszahlung. Dazu ordnet die
   Seite selbst mehrere ungepruefte Rechnungen unter einen Punkt mit dem Weg
   in die Sammelpruefung (ADR 0374, Tabelle). Gerechnet wird nichts: die
   Punkte werden nur zusammengestellt.
   =========================================================================== */

/** Ein Punkt der Liste: ein Einzelhindernis, ein Buendel des Servers, oder mehrere ungepruefte Rechnungen. */
export type Punkt =
  | { art: "einzeln"; index: number }
  | { art: "buendel"; buendel: Hindernisbuendel }
  | { art: "ungeprueft"; belege: { beleg: string; lieferant: string | null }[] }
  /* Mehrere fehlende Personenzahlen als eine Frage (ADR 0374), seit dem
     2026-11-05: „Wohnen bei … mehr Personen als die Mieter aus dem
     Vertrag?“ mit einer Antwort fuer alle (Nico). */
  | { art: "personen"; indizes: number[] };

/** Der Schluessel eines Buendels, der beim Neuladen derselbe bleibt. */
export function buendelSchluessel(b: Hindernisbuendel): string {
  return b.art === "schluessel_je_kostenart" ? `buendel:${b.art}:${b.kostenart_code}` : `buendel:${b.art}`;
}

/** Welches Buendel ein Einzelhindernis abdeckt, oder null. */
function buendelZu(h: Serverhindernis, gebuendelt: readonly Hindernisbuendel[]): Hindernisbuendel | null {
  switch (h.art) {
    case "zahlungsangabe_fehlt":
      return gebuendelt.find((b) => b.art === "zahlungsmonate_fehlen") ?? null;
    case "keine_vorauszahlung":
      return gebuendelt.find((b) => b.art === "vorauszahlungen_fehlen") ?? null;
    case "kein_schluessel":
      return gebuendelt.find((b) => b.art === "schluessel_je_kostenart" && b.kostenart_code === h.kostenart_code) ?? null;
    default:
      return null;
  }
}

/**
 * Die Punkte in der Reihenfolge der Befunde. Ein Buendel steht an der Stelle
 * seines ersten Einzelhindernisses, seine uebrigen entfallen. Mehrere
 * ungepruefte Rechnungen stehen als ein Punkt an der Stelle der ersten.
 */
export function ordnePunkte(befunde: readonly Serverhindernis[], gebuendelt: readonly Hindernisbuendel[] = []): Punkt[] {
  const punkte: Punkt[] = [];
  const gezeigt = new Set<Hindernisbuendel>();
  const ungeprueft = befunde.filter((h): h is Extract<Serverhindernis, { art: "beleg_ungeprueft" }> => h.art === "beleg_ungeprueft");
  let ungeprueftGezeigt = false;
  const personen = befunde.flatMap((h, i) => (h.art === "keine_personenzahl" ? [i] : []));
  befunde.forEach((h, index) => {
    if (h.art === "keine_personenzahl" && personen.length >= 2) {
      if (index === personen[0]) punkte.push({ art: "personen", indizes: personen });
      return;
    }
    const b = buendelZu(h, gebuendelt);
    if (b) {
      if (!gezeigt.has(b)) {
        gezeigt.add(b);
        punkte.push({ art: "buendel", buendel: b });
      }
      return;
    }
    if (h.art === "beleg_ungeprueft" && ungeprueft.length >= 2) {
      if (!ungeprueftGezeigt) {
        ungeprueftGezeigt = true;
        const belege: { beleg: string; lieferant: string | null }[] = [];
        for (const u of ungeprueft) if (!belege.some((x) => x.beleg === u.beleg)) belege.push({ beleg: u.beleg, lieferant: u.lieferant });
        punkte.push({ art: "ungeprueft", belege });
      }
      return;
    }
    punkte.push({ art: "einzeln", index });
  });
  return punkte;
}

/** Der Satz ueber einem Buendel. */
export function buendelSatz(b: Hindernisbuendel): string {
  switch (b.art) {
    case "zahlungsmonate_fehlen":
      return ZAHLUNGSMONATE_SATZ;
    case "vorauszahlungen_fehlen":
      return VORAUSZAHLUNGEN_SATZ;
    case "schluessel_je_kostenart":
      return schluesselSatz(kostenart(b.kostenart_code)?.bezeichnung ?? b.kostenart_code, b.belege.length);
  }
}

/* Die Antwort N (ab 1, wie der Server zaehlt) an die Zeile, die sie geschickt
   hat; sonst bleibt der Satz unter dem Speichern. */
function maengelJeZeile(f: unknown, gesendet: readonly string[]): { amFeld: Record<string, string[]>; uebrig: string[] } {
  const maengel = maengelMitFeld(f);
  if (maengel.length === 0) {
    return { amFeld: {}, uebrig: [f instanceof ApiFehler ? f.message : "Das ließ sich nicht speichern."] };
  }
  /* Ein Mangel an den Heizkosten gehoert an deren Feld (`<id>:hk`). */
  return ordneMaengel(maengel, (t) => {
    if (t[0] !== "antworten" || typeof t[1] !== "number") return null;
    const zeile = gesendet[t[1] - 1];
    if (zeile === undefined) return null;
    return t[2] === "heizkosten_cent" ? `${zeile}:hk` : zeile;
  });
}

function Fehlerliste({ saetze }: { saetze: string[] }) {
  if (saetze.length === 0) return null;
  return (
    <div role="alert" className="mt-a2 text-klein text-red">
      {saetze.map((s, i) => <p key={i}>{s}</p>)}
    </div>
  );
}

export function Buendelweg({
  buendel,
  abrechnungId,
  mietverhaeltnisse,
  onErledigt,
}: {
  buendel: Hindernisbuendel;
  /* `objekt:jahr`. */
  abrechnungId: string;
  mietverhaeltnisse: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung">[];
  onErledigt: () => void | Promise<void>;
}) {
  const [objektId = "", jahr = ""] = abrechnungId.split(":");
  switch (buendel.art) {
    case "zahlungsmonate_fehlen":
      return <Zahlungsmonatsliste b={buendel} objektId={objektId} onErledigt={onErledigt} />;
    case "schluessel_je_kostenart":
      return <Schluesselgruppe buendel={[buendel]} objektId={objektId} jahr={jahr} onErledigt={onErledigt} />;
    case "vorauszahlungen_fehlen":
      return <Vorauszahlungsliste b={buendel} objektId={objektId} jahr={jahr} mietverhaeltnisse={mietverhaeltnisse} onErledigt={onErledigt} />;
  }
}

/* --- Monat der Zahlung ---------------------------------------------------- */

function Zahlungsmonatsliste({
  b,
  objektId,
  onErledigt,
}: {
  b: Extract<Hindernisbuendel, { art: "zahlungsmonate_fehlen" }>;
  objektId: string;
  onErledigt: () => void | Promise<void>;
}) {
  return (
    <Zahlungsmonatsfragen
      zeilen={b.belege.map((r) => ({ beleg: r.beleg, lieferant: r.lieferant, betrag_cent: r.betrag_cent, monate: b.monate }))}
      objektId={objektId}
      onErledigt={onErledigt}
    />
  );
}

/** Eine Rechnung in der Frage nach dem Monat der Zahlung. */
export type Zahlungsmonatszeile = {
  beleg: string;
  lieferant: string | null;
  betrag_cent: number | null;
  /* Das Datum der Rechnung, wo es zur Frage gehoert („Wann bezahlt?“). */
  rechnungsdatum?: string | null;
  /* Die Monate zur Wahl, vom Server; leer, wo er sie nicht kennt. */
  monate: readonly Zahlungsmonat[];
  /* Warum gefragt wird, im Infoknopf an der Zeile (ADR 0474). */
  info?: string;
};

/* Je Rechnung eine Zeile mit der Monatswahl, im Grenzmonat dazu der Tag,
   gespeichert in einer Anfrage (`zahlungsmonateSetzen`). Fuer das Buendel
   `zahlungsmonate_fehlen` (dort fuer alle Rechnungen dieselben Monate) und
   seit dem 2026-11-09 fuer die Fragen „Wann bezahlt?“ im Schritt „Kosten“,
   je Rechnung mit ihren eigenen Monaten. Mit `mitVerweis` ist der Name der
   Verweis zur Rechnung (Nico, 2026-11-09). */
export function Zahlungsmonatsfragen({
  zeilen,
  objektId,
  mitVerweis = false,
  onErledigt,
}: {
  zeilen: readonly Zahlungsmonatszeile[];
  objektId: string;
  mitVerweis?: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const [monat, setMonat] = useState<Record<string, string>>({});
  const [tag, setTag] = useState<Record<string, string>>({});
  const [laeuft, setLaeuft] = useState(false);
  const [maengel, setMaengel] = useState<{ amFeld: Record<string, string[]>; uebrig: string[] }>({ amFeld: {}, uebrig: [] });
  const grenz = (r: Zahlungsmonatszeile, m: string) => r.monate.find((x) => x.monat === m)?.grenzmonat ?? false;

  /* Gesendet wird, was beantwortet ist: ein Monat, im Grenzmonat der Tag. */
  const antworten = zeilen.flatMap((r): Zahlungsmonatsantworten["antworten"] => {
    const m = monat[r.beleg] ?? "";
    if (m === "") return [];
    /* Der Monat geht mit: nur dann prueft der Server, ob der Tag in ihm
       liegt (wie die Rechnungsmaske, Pruefung zu #976). */
    if (grenz(r, m)) return tag[r.beleg] ? [{ beleg_id: r.beleg, bezahlt_im_monat: m, zahlungsdatum: tag[r.beleg] }] : [];
    return [{ beleg_id: r.beleg, bezahlt_im_monat: m }];
  });

  async function speichern() {
    setLaeuft(true);
    setMaengel({ amFeld: {}, uebrig: [] });
    try {
      await api().zahlungsmonateSetzen(objektId, { antworten });
      await onErledigt();
    } catch (f: unknown) {
      setMaengel(maengelJeZeile(f, antworten.map((a) => a.beleg_id)));
    } finally {
      setLaeuft(false);
    }
  }

  /* Ohne Monate zur Wahl (der Server laesst sie weg, wo er sie nicht kennt)
     bleibt der Weg zur Rechnung. */
  if (zeilen.every((r) => r.monate.length === 0)) {
    return (
      <p className="mt-a2 flex flex-wrap gap-x-a3 text-klein">
        {zeilen.map((r) => (
          <Textverweis key={r.beleg} rueckziel="hier" href={`/belege/${encodeURIComponent(r.beleg)}`}>
            {r.lieferant ? `Rechnung von ${r.lieferant} öffnen` : "Rechnung öffnen"}
          </Textverweis>
        ))}
      </p>
    );
  }

  return (
    <div className="mt-a2">
      <ul className="flex flex-col gap-a3">
        {zeilen.map((r) => {
          const m = monat[r.beleg] ?? "";
          const satz = maengel.amFeld[r.beleg]?.join(" ");
          const name = r.lieferant || "Rechnung ohne Absender";
          const auswahl = [{ wert: "", text: "nicht angegeben" }, ...r.monate.map((x) => ({ wert: x.monat, text: monatText(x.monat) }))];
          return (
            <li key={r.beleg} className="flex flex-wrap items-end gap-x-a3 gap-y-a2">
              <p className="flex min-w-[12rem] flex-1 flex-wrap items-center gap-x-a1 text-klein">
                {mitVerweis || r.monate.length === 0 ? (
                  <Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(r.beleg)}`} className="font-medium">{name}</Textverweis>
                ) : (
                  <span className="font-medium">{name}</span>
                )}
                {r.rechnungsdatum ? <span className="zahlen text-text/70"> · {datum(r.rechnungsdatum)}</span> : null}
                {r.betrag_cent !== null ? <span className="zahlen text-text/70"> · {betragEur(r.betrag_cent)}</span> : null}
                {r.info ? <Info beschriftung={`Warum diese Frage zu ${name}?`} text={r.info} /> : null}
              </p>
              {r.monate.length === 0 ? null : (
                <Liste
                  beschriftung={`Bezahlt im Monat, ${name}`}
                  beschriftungVersteckt
                  moeglichkeiten={auswahl}
                  value={m}
                  disabled={laeuft}
                  fehler={satz}
                  onChange={(e) => setMonat((x) => ({ ...x, [r.beleg]: e.target.value }))}
                  className="w-[14rem] max-w-full"
                />
              )}
              {m !== "" && grenz(r, m) ? (
                <div className="basis-full">
                  <div className="w-[14rem] max-w-full">
                    <Feld
                      beschriftung="Tag der Zahlung"
                      info={ZAHLUNGSFRAGE_TEXT.grenzmonat}
                      type="date"
                      value={tag[r.beleg] ?? ""}
                      disabled={laeuft}
                      onChange={(e) => setTag((x) => ({ ...x, [r.beleg]: e.target.value }))}
                    />
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-a3">
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft || antworten.length === 0} onClick={() => void speichern()}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      </div>
      <Fehlerliste saetze={maengel.uebrig} />
    </div>
  );
}

/* --- Verteilerschluessel je Kostenart ------------------------------------- */

/* Ohne Direktzuordnung: sie braucht die Einheit, und die waehlt man an der
   Rechnung. Der Weg dorthin steht unter der Frage. */
/* Nach Art gruppiert (ADR 0410, #1199). */
const SCHLUESSEL_WAHL = schluesselauswahl({ ohne: ["direktzuordnung"] });

/* Je Rechnung eine Gruppe, je Kostenart eine Zeile (Testlauf Abrechnung vom
   2026-11-04, Fassung 1): bis dahin stand je Kostenart der Satz „… hat noch
   keinen Verteilerschlüssel“ und darunter „Rechnung von … öffnen“, dreimal
   dieselbe Rechnung untereinander, und man sah nicht, welche gemeint war.
   Dann stand die Rechnung einmal als Kopf, seit dem 2026-11-09 klein unter
   jeder Kostenart (Nico). Zusammengestellt wird nur:
   gleiche Rechnungen in eine Gruppe, gerechnet wird nichts. */

/** Woran eine Gruppe erkannt wird: die Rechnungen des Buendels, sortiert. */
export function rechnungsgruppe(b: Extract<Hindernisbuendel, { art: "schluessel_je_kostenart" }>): string {
  return b.belege.map((r) => r.beleg).sort().join("|");
}

export function Schluesselgruppe({
  buendel,
  objektId,
  jahr,
  gewaehlt,
  onGewaehlt,
  onErledigt,
}: {
  buendel: Extract<Hindernisbuendel, { art: "schluessel_je_kostenart" }>[];
  objektId: string;
  jahr: string;
  /* Was in dieser Sitzung schon gewaehlt wurde, je Kostenart. */
  gewaehlt?: Record<string, string>;
  onGewaehlt?: (b: Extract<Hindernisbuendel, { art: "schluessel_je_kostenart" }>, wert: string) => void;
  onErledigt: () => void | Promise<void>;
}) {
  /* Eine Zeile je Kostenart, seit dem 2026-11-09 (Nico: „jetzt steht hier
     alles doppelt“). Vorher stand ueber den Zeilen ein Kopf je Rechnung mit
     dem Absender, „Eine Kostenart ohne Verteilerschlüssel“ und „Rechnung
     öffnen“; meist fehlte nur eine Kostenart, und Kopf und Zeile sagten
     dasselbe. Absender und Verweis stehen jetzt klein unter der Kostenart. */
  return (
    <ul className="flex flex-col">
      {buendel.map((b) => (
        <Schluesselzeile key={b.kostenart_code} b={b} objektId={objektId} jahr={jahr} gewaehlt={gewaehlt?.[b.kostenart_code]} onGewaehlt={onGewaehlt} onErledigt={onErledigt} />
      ))}
    </ul>
  );
}

function Schluesselzeile({
  b,
  objektId,
  jahr,
  gewaehlt,
  onGewaehlt,
  onErledigt,
}: {
  b: Extract<Hindernisbuendel, { art: "schluessel_je_kostenart" }>;
  objektId: string;
  jahr: string;
  gewaehlt?: string;
  onGewaehlt?: (b: Extract<Hindernisbuendel, { art: "schluessel_je_kostenart" }>, wert: string) => void;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string[]>([]);

  async function setze(wert: string) {
    if (wert === "") return;
    setLaeuft(true);
    setFehler([]);
    try {
      await api().schluesselJeKostenartSetzen(objektId, jahr, wert === "nicht_umlagefaehig"
        ? { kostenart_code: b.kostenart_code, umlagefaehig: false }
        : { kostenart_code: b.kostenart_code, umlageschluessel: wert as Umlageschluessel });
      onGewaehlt?.(b, wert);
      await onErledigt();
    } catch (f: unknown) {
      const m = maengelMitFeld(f);
      setFehler(m.length > 0 ? m.map((x) => x.satz) : [f instanceof ApiFehler ? f.message : "Das ließ sich nicht speichern."]);
    } finally {
      setLaeuft(false);
    }
  }

  const name = kostenart(b.kostenart_code)?.bezeichnung ?? b.kostenart_code;
  /* Bei einer Rueckfrage schickt der Server kein Angebot (ADR 0368, Punkt 3). */
  const vorschlag = b.rueckfrage || gewaehlt ? null : b.katalog_vorschlag;
  const vorschlagName = vorschlag === null || vorschlag === "nicht_umlagefaehig" ? null : UMLAGESCHLUESSEL_TEXT[vorschlag];
  return (
    <li className="grid grid-cols-1 items-center gap-x-a4 gap-y-a1 border-t border-beige-32 py-a2 first:border-t-0 first:pt-0 tablet:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="min-w-0">
        {gewaehlt ? (
          <span className="mr-a1 inline-flex align-[-2px] text-green" aria-label="gewählt">
            <IconHaken groesse={16} />
          </span>
        ) : null}
        <span className="font-semibold">{name}</span>
        {/* Der Vorschlag als Pille, nie vorbelegt (ADR 0368, Punkt 3): ein
            Klick uebernimmt und speichert ihn. Der lange Satz steht im
            Tooltip. Bis zum 2026-11-04 stand er als fetter Verweis neben
            der Auswahl (Nico: „das muss anders designed sein“). */}
        {vorschlag ? (
          <button
            type="button"
            disabled={laeuft}
            onClick={() => void setze(vorschlag)}
            title={katalogvorschlagText(vorschlagName)}
            className={
              "ml-a2 inline-flex items-center rounded-full border border-dashed border-beige-64 px-a2 py-[1px] align-[1px] "
              + "text-klein text-text/70 cursor-pointer uebergang-bedien hover:border-navy hover:text-navy "
              + "disabled:cursor-not-allowed disabled:opacity-60"
            }
          >
            {vorschlagPille(vorschlagName)}
          </button>
        ) : null}
        <p className="text-klein text-text/60">
          {b.belege.map((r, i) => (
            <span key={r.beleg}>
              {i > 0 ? ", " : null}
              {/* Der Name ist der Verweis (Nico, 2026-11-09). */}
              <Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(r.beleg)}`}>{r.lieferant ?? "Rechnung"}</Textverweis>
            </span>
          ))}
        </p>
      </div>
      <Liste
        beschriftung={`Verteilerschlüssel für ${name}`}
        beschriftungVersteckt
        moeglichkeiten={SCHLUESSEL_WAHL}
        value={gewaehlt ?? ""}
        disabled={laeuft}
        onChange={(e) => void setze(e.target.value)}
        className="w-full"
      />
      {fehler.length > 0 ? <div className="tablet:col-span-2"><Fehlerliste saetze={fehler} /></div> : null}
    </li>
  );
}

/* --- Fehlende Vorauszahlungen --------------------------------------------- */

function Vorauszahlungsliste({
  b,
  objektId,
  jahr,
  mietverhaeltnisse,
  onErledigt,
}: {
  b: Extract<Hindernisbuendel, { art: "vorauszahlungen_fehlen" }>;
  objektId: string;
  jahr: string;
  mietverhaeltnisse: Pick<Pruefmietverhaeltnis, "id" | "einheit_bezeichnung" | "bezeichnung">[];
  onErledigt: () => void | Promise<void>;
}) {
  const [bk, setBk] = useState<Record<string, string>>({});
  const [hk, setHk] = useState<Record<string, string>>({});
  const [lesefehler, setLesefehler] = useState<Record<string, string>>({});
  const [laeuft, setLaeuft] = useState(false);
  const [maengel, setMaengel] = useState<{ amFeld: Record<string, string[]>; uebrig: string[] }>({ amFeld: {}, uebrig: [] });
  const beantwortet = b.mietverhaeltnisse.filter((id) => (bk[id] ?? "").trim() !== "");

  async function speichern() {
    /* Erst lesen, was getippt ist: ein unlesbarer Betrag geht nicht als 0 hinaus. */
    const falsch: Record<string, string> = {};
    const antworten = beantwortet.flatMap((id) => {
      const b1 = centAus(bk[id] ?? "");
      const h1 = (hk[id] ?? "").trim() === "" ? null : centAus(hk[id] ?? "");
      if (b1 === null) falsch[`${id}:bk`] = keinBetragSatz(bk[id] ?? "");
      if ((hk[id] ?? "").trim() !== "" && h1 === null) falsch[`${id}:hk`] = keinBetragSatz(hk[id] ?? "");
      return b1 === null || ((hk[id] ?? "").trim() !== "" && h1 === null) ? [] : [{ mietverhaeltnis_id: id, betriebskosten_cent: b1, heizkosten_cent: h1 }];
    });
    setLesefehler(falsch);
    if (Object.keys(falsch).length > 0) return;
    setLaeuft(true);
    setMaengel({ amFeld: {}, uebrig: [] });
    try {
      await api().vorauszahlungenEintragen(objektId, jahr, { antworten });
      await onErledigt();
    } catch (f: unknown) {
      setMaengel(maengelJeZeile(f, antworten.map((a) => a.mietverhaeltnis_id)));
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a2">
      <ul className="flex flex-col gap-a3">
        {b.mietverhaeltnisse.map((id) => {
          const mv = mietverhaeltnisse.find((m) => m.id === id);
          const name = mv ? `${mv.einheit_bezeichnung}, ${mv.bezeichnung}` : "Mietverhältnis";
          const satz = maengel.amFeld[id]?.join(" ");
          return (
            <li key={id}>
              <p className="text-klein font-medium">{name}</p>
              <div className="mt-a1 flex flex-wrap gap-a3">
                <div className="w-[12rem] max-w-full">
                  <Feld
                    beschriftung="Betriebskosten je Monat"
                    inputMode="decimal"
                    einheit="EUR"
                    value={bk[id] ?? ""}
                    disabled={laeuft}
                    fehler={lesefehler[`${id}:bk`] ?? satz}
                    onChange={(e) => setBk((x) => ({ ...x, [id]: e.target.value }))}
                  />
                </div>
                <div className="w-[12rem] max-w-full">
                  <Feld
                    beschriftung="Heizkosten je Monat"
                    inputMode="decimal"
                    einheit="EUR"
                    value={hk[id] ?? ""}
                    disabled={laeuft}
                    fehler={lesefehler[`${id}:hk`] ?? maengel.amFeld[`${id}:hk`]?.join(" ")}
                    onChange={(e) => setHk((x) => ({ ...x, [id]: e.target.value }))}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-a3">
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft || beantwortet.length === 0} onClick={() => void speichern()}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      </div>
      <Fehlerliste saetze={maengel.uebrig} />
    </div>
  );
}

/* --- Mehrere ungepruefte Rechnungen --------------------------------------- */

export function UngepruefteRechnungen({ belege }: { belege: { beleg: string; lieferant: string | null }[] }) {
  return (
    <div className="mt-a2">
      <ul className="text-klein text-text/70">
        {belege.map((r) => <li key={r.beleg}>{r.lieferant || "Rechnung ohne Absender"}</li>)}
      </ul>
      <Textverweis rueckziel="hier" href="/belege/pruefen" className="mt-a1 inline-block text-klein">
        Rechnungen prüfen
      </Textverweis>
    </div>
  );
}

export { RECHNUNGEN_UNGEPRUEFT_SATZ };
