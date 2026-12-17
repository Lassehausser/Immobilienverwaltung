"use client";

import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { Infoknopf, PilleImFeld, PillenArt, RAHMEN, RahmenRot, rahmenton } from "./feld";
import { Pruefpille } from "./status";
import { IconKreuz } from "./icons";
import { ANGEBOTEN, kostenart, suchwoerter } from "@/lib/katalog";

/* ===========================================================================
   Die Kostenart waehlen: tippen statt scrollen (Issue #448).

   37 Eintraege in einer Klappliste sind zu viele - die Grenze liegt bei etwa
   15 (NN/G) oder 10 (Baymard). Hier wird getippt, und die Liste darunter
   verkleinert sich. Der Treffer zaehlt ueberall im Namen und in den Woertern
   der Wortliste (`suchwoerter` aus lib/katalog.ts): "versicherung" findet alle
   Versicherungen, "hausmeister" findet "Hauswart, Hausmeister".

   Festgelegt von Lasse am 2026-09-28, im Issue:
   - Kandidaten stehen abgetrennt oben, NICHT vorausgewaehlt, darunter der
     ganze Katalog. Ohne Kandidaten steht oben nichts (ADR 0214).
   - Schon vergebene Kostenarten bleiben waehlbar und an ihrem Platz; der
     Hinweis darauf steht am Aufrufer, unter dem Feld.
   Selbst gebaut und nicht mit shadcn/cmdk: eine neue Abhaengigkeit braucht
   eine Freigabe (Regel 7), und dieses Feld braucht wenig. Entscheidung des
   Projektinhabers vom 2026-09-28.

   Bedienung: Pfeiltasten waehlen in der Liste, Enter nimmt, Escape schliesst.
   Ein Klick oder Enter nimmt den Eintrag und schliesst die Liste, auch bei
   Mehrfachwahl (Issue #940, Festlegung des Projektinhabers vom 2026-10-09).
   Eine weitere Kostenart waehlt, wer die Liste noch einmal oeffnet. Bis dahin
   blieb die Liste bei Mehrfachwahl offen, das Feld zeigte die leere Suche,
   und wer die gelungene Wahl fuer gescheitert hielt, nahm sie mit dem
   naechsten Klick wieder heraus oder traf den Nachbarn.

   Mehrfach (Issue #442): die gewaehlten stehen im Feld, je Kostenart eine
   eigene Zeile, darunter die Suche, solange die Liste offen ist. Eine Zeile
   je Kostenart und kein Trennzeichen: Katalognamen tragen selbst Kommas
   („Entwässerung, Schmutzwasser“), und mit „, “ verbunden sahen zwei
   Kostenarten aus wie drei (#940). Die Zeilen stehen auch bei offener Liste
   da, sodass nichts unbemerkt dazukommt. In der offenen Liste sind die
   gewaehlten markiert; ein Klick darauf schliesst nur die Liste und nimmt
   nichts heraus. Herausgenommen wird mit dem Kreuz an der Zeile im Feld, das
   erst beim Darueberfahren oder mit dem Fokus erscheint (bei Geraeten ohne
   Zeiger immer), oder mit der Ruecktaste im leeren Suchfeld (die letzte).
   Bis zum 2026-10-13 nahm der Klick in der Liste sie heraus - wer nachsehen
   wollte, ob sie gewaehlt ist, verlor sie. Entscheidung des
   Projektinhabers vom 2026-10-13 (#940, Nachpruefung): Kreuz nur beim
   Darueberfahren, damit das Bild ruhig bleibt (siehe unten, 2026-10-03).

   Bis zum 2026-10-03 standen sie als Marken mit Kreuz ueber, dann unter dem
   Feld. In einer Liste von zehn Kostenarten stand so unter jedem Feld noch
   ein Kaertchen - Rueckmeldung des Projektinhabers: "das macht das Bild
   kaputt und verwirrt". Was gewaehlt ist, ist der Wert des Feldes und steht
   deshalb darin, wie bei jeder Auswahl: als Zeilen im Rahmen des Feldes,
   ohne Kreuz und ohne eigene Karte.

   Die Rolle ist `combobox` mit `listbox`, nach dem Muster der WAI-ARIA-
   Praktiken. Die aktive Option steht in `aria-activedescendant`, der Fokus
   bleibt im Feld.
   =========================================================================== */

type Eintrag = { code: string; bezeichnung: string };

/* Klein und ohne Umlautunterschiede: "Muell" findet "Müllbeseitigung". */
function norm(s: string): string {
  return s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
}

/** Wo im Namen getroffen wurde, fuer die Hervorhebung, als Stellen im Original. Null: der Treffer kam aus der Wortliste und steht nicht im Namen. */
export function stelle(bezeichnung: string, suche: string): [number, number] | null {
  const gesucht = norm(suche);
  if (!gesucht) return null;
  /* Die Normalform ist laenger als das Original, sobald ein Umlaut darin
     steht (ae statt ä). Deshalb wird Zeichen fuer Zeichen mitgeschrieben,
     aus welcher Stelle des Originals jedes Zeichen der Normalform stammt. */
  let normal = "";
  const herkunft: number[] = [];
  for (let k = 0; k < bezeichnung.length; k += 1) {
    const teil = norm(bezeichnung[k]);
    normal += teil;
    for (let n = 0; n < teil.length; n += 1) herkunft.push(k);
  }
  const i = normal.indexOf(gesucht);
  if (i < 0) return null;
  return [herkunft[i], herkunft[i + gesucht.length - 1] + 1];
}

export type Wahlzustand = { offen: boolean; aktiv: number; suche: string };

/** Was eine Taste im Feld bewirkt, ohne React: der neue Zustand, ob ein Eintrag genommen oder die letzte Marke entfernt wird, und ob der Browser die Taste nicht selbst behandeln soll. */
export function nachTaste(
  z: Wahlzustand,
  taste: string,
  treffer: number,
  mitMarken: boolean,
): { zustand: Wahlzustand; nimm: number | null; letzteWeg: boolean; abfangen: boolean } {
  const bleibt = { zustand: z, nimm: null, letzteWeg: false, abfangen: false };
  if (taste === "ArrowDown") {
    /* Bei geschlossener Liste nur oeffnen: sonst springt der erste Pfeil
       gleich auf den zweiten Eintrag (Punkt 5 in #452). */
    if (!z.offen) return { ...bleibt, zustand: { ...z, offen: true, aktiv: 0 }, abfangen: true };
    return { ...bleibt, zustand: { ...z, aktiv: Math.min(z.aktiv + 1, Math.max(treffer - 1, 0)) }, abfangen: true };
  }
  if (taste === "ArrowUp") return { ...bleibt, zustand: { ...z, aktiv: Math.max(z.aktiv - 1, 0) }, abfangen: true };
  if (taste === "Enter") {
    if (!z.offen || treffer === 0) return bleibt;
    return { ...bleibt, nimm: Math.min(z.aktiv, treffer - 1), abfangen: true };
  }
  /* Escape leert auch die Suche: getippt und nicht gewaehlt ist keine Wahl,
     wie beim Verlassen (#940). */
  if (taste === "Escape") return z.offen ? { ...bleibt, zustand: { ...z, offen: false, suche: "" }, abfangen: true } : bleibt;
  /* Nur bei offener Liste: bei geschlossener sieht man die Suche nicht, und
     eine Ruecktaste dort naehme eine Kostenart heraus, ohne dass man wuesste,
     wo man tippt (#940, N1 der Durchsicht). */
  if (taste === "Backspace" && mitMarken && z.offen && z.suche === "") return { ...bleibt, letzteWeg: true };
  return bleibt;
}

/** Der Zustand nach dem Verlassen des Felds. Getippt und nicht gewaehlt ist keine Wahl: der Rest bliebe sonst stehen und saehe aus wie eine, und die Position fiele beim Speichern still weg. Bewusst nicht der einzige Treffer, das waere ein geratener Vorschlag (#448, Befund 1 in #452). */
export function nachVerlassen(z: Wahlzustand): Wahlzustand {
  return { ...z, offen: false, aktiv: 0, suche: "" };
}

/** Die Namen der gewaehlten Kostenarten, einer je Eintrag. Nie zu einem Text verbunden: Katalognamen tragen selbst Kommas, und zwei Namen saehen sonst aus wie drei (#940). */
export function gewaehlteNamen(codes: string[]): string[] {
  return codes.map((c) => kostenart(c)?.bezeichnung ?? c);
}

/** Was die Wahl eines Eintrags bewirkt: die neuen Codes und der Zustand danach. Die Liste schliesst immer, auch bei Mehrfachwahl, und die Suche ist leer (#940). Ein schon gewaehlter Eintrag bleibt gewaehlt: herausgenommen wird nur am Kreuz im Feld (`ohne`). */
export function nachWahl(werte: string[], code: string, mehrfach: boolean): { werte: string[]; zustand: Wahlzustand } {
  const neu = !mehrfach ? [code] : werte.includes(code) ? werte : [...werte, code];
  return { werte: neu, zustand: { offen: false, aktiv: 0, suche: "" } };
}

/** Die Codes ohne den einen, den das Kreuz an seiner Zeile herausnimmt. */
export function ohne(werte: string[], code: string): string[] {
  return werte.filter((x) => x !== code);
}

/** Die Beschreibung fuer Bildschirmleser: Anzahl und jede Kostenart einzeln, getrennt durch Semikolon, das in keinem Katalognamen steht. Eine Liste als Beschreibung liest sich sonst als ein Text (#940). */
export function beschreibungText(codes: string[]): string {
  if (codes.length === 0) return "";
  const namen = gewaehlteNamen(codes);
  return `${codes.length} ${codes.length === 1 ? "Kostenart" : "Kostenarten"} gewählt: ${namen.join("; ")}`;
}

/** Was eine Aenderung der Wahl ansagt: die hinzugekommenen als „gewählt“, die herausgenommenen als „entfernt“. Leer, wenn sich nichts geaendert hat. */
export function ansageNach(vorher: string[], nachher: string[]): string {
  const dazu = nachher.filter((c) => !vorher.includes(c));
  const weg = vorher.filter((c) => !nachher.includes(c));
  return [...gewaehlteNamen(dazu).map((n) => `${n} gewählt`), ...gewaehlteNamen(weg).map((n) => `${n} entfernt`)].join(". ");
}

export type Stand = Wahlzustand & { werte: string[] };

/** Was im Feld geschieht, als Ereignis ohne React: oeffnen (Fokus oder Klick ins Feld), tippen, waehlen (Maus in der Liste), entfernen (Kreuz an einer Zeile im Feld), verlassen (Fokus geht), taste. */
export type Ereignis =
  | { art: "oeffnen" }
  | { art: "tippen"; text: string }
  | { art: "waehlen"; code: string }
  | { art: "entfernen"; code: string }
  | { art: "verlassen" }
  | { art: "taste"; taste: string; reihe: string[]; wiederholt?: boolean };

/** Der Stand nach einem Ereignis. Gewaehlt wird nur aus der offenen Liste: ist sie zu, gibt es nichts zu treffen, und ein Ereignis, das danach noch ankommt, waehlt nichts mit (#940). */
export function schritt(s: Stand, e: Ereignis, mehrfach: boolean): Stand {
  switch (e.art) {
    case "oeffnen":
      return s.offen ? s : { ...s, offen: true, aktiv: 0 };
    case "tippen":
      return { ...s, suche: e.text, offen: true, aktiv: 0 };
    case "waehlen": {
      if (!s.offen) return s;
      const n = nachWahl(s.werte, e.code, mehrfach);
      return { ...n.zustand, werte: n.werte };
    }
    /* Das Kreuz steht im Feld, nicht in der Liste: es wirkt auch bei
       geschlossener Liste und schliesst sie, falls sie offen war. */
    case "entfernen":
      return { offen: false, aktiv: 0, suche: "", werte: ohne(s.werte, e.code) };
    case "verlassen":
      return { ...nachVerlassen(s), werte: s.werte };
    case "taste": {
      const f = nachTaste(s, e.taste, e.reihe.length, mehrfach && s.werte.length > 0);
      if (f.nimm !== null) return schritt(s, { art: "waehlen", code: e.reihe[f.nimm] }, mehrfach);
      /* Eine gehaltene Ruecktaste loescht die Suche, nimmt aber keine
         Kostenart heraus: nur ein einzelner Druck tut das (#940, B2 der
         zweiten Durchsicht). */
      if (f.letzteWeg) return e.wiederholt ? s : { ...s, werte: s.werte.slice(0, -1) };
      return { ...f.zustand, werte: s.werte };
    }
  }
}

/* Wie `norm`, dazu ohne Leerraum, Bindestrich und Satzzeichen:
   "Wohngebäude-Versicherung" und "Wohngebäudeversicherung" sind dasselbe
   (#1603). */
function dicht(s: string): string {
  return norm(s).replace(/[^a-z0-9]+/g, "");
}

/* Ab dieser Laenge zaehlt ein Wort der Wortliste auch, wenn es in der Suche
   steckt ("Wohngebäudeversicherung Folgebeitrag"). Kuerzere stehen zu oft
   zufaellig in einem laengeren Wort. */
const MINDESTLAENGE_IN_DER_SUCHE = 6;

/** Trifft die Suche diese Kostenart, im Namen oder ueber ein Wort der Wortliste? In beide Richtungen: die Suche steht im Wort, oder das Wort steht in der Suche (#1603). */
export function trifft(e: Eintrag, suche: string): boolean {
  const s = norm(suche.trim());
  if (!s) return true;
  if (norm(e.bezeichnung).includes(s)) return true;
  const d = dicht(s);
  if (!d) return false;
  return suchwoerter(e.code).some((w) => {
    const wort = dicht(w);
    return norm(w).includes(s) || wort.includes(d) || (wort.length >= MINDESTLAENGE_IN_DER_SUCHE && d.includes(wort));
  });
}

/** Kostenartnamen ausserhalb des Feldes, etwa in der bestaetigten Zeile der Pruefseite. Eine Kostenart steht in einer Zeile wie bisher, der Verteilerschluessel mit „ · “ dahinter. Mehrere stehen wie im Feld je auf eigener Zeile mit einer Linie dazwischen, als Liste fuer Bildschirmleser, und der Schluessel in einer eigenen Zeile darunter: „Schlüssel: …“ (Wortlaut des Projektinhabers vom 2026-10-10). Hinter der letzten saehe er aus, als gaelte er nur fuer sie; er gilt fuer die ganze Zeile (ADR 0293). Entscheidung des Projektinhabers vom 2026-10-10 (#940, B3). */
export function Katalognamen({ namen, schluessel = null }: { namen: string[]; schluessel?: string | null }) {
  if (namen.length <= 1) {
    return (
      <>
        {namen[0]}
        {schluessel ? <span className="text-text/70"> · {schluessel}</span> : null}
      </>
    );
  }
  return (
    <>
      <span role="list" aria-label={`${namen.length} Kostenarten`} className="block divide-y divide-beige-32">
        {namen.map((n, k) => (
          <span key={k} role="listitem" className="block py-a1 first:pt-0">
            {n}
          </span>
        ))}
      </span>
      {schluessel ? <span className="block pt-a1 text-text/70">Schlüssel: {schluessel}</span> : null}
    </>
  );
}

type Eigenschaften = {
  beschriftung: string;
  /* Die gewaehlten Codes. Einfach: hoechstens einer. */
  werte: string[];
  onAendern: (codes: string[]) => void;
  mehrfach?: boolean;
  /* Oben abgetrennt, nicht vorausgewaehlt. */
  kandidaten?: string[];
  info?: string;
  /* Ein Satz unter dem Feld, der nichts aufhaelt - etwa, dass die Kostenart
     schon an einer anderen Zeile steht. */
  hinweis?: string | null;
  ton?: "erfolg" | "pruefen";
  pflicht?: boolean;
};

/** Der Stand, den die Ansicht zeigt, und die Wege, ihn zu aendern. Getrennt von der Ansicht, damit ein Test das Bild bei offener Liste rendern kann. */
type Ansichtsstand = {
  zustand: Wahlzustand;
  fokus: boolean;
  ansage: string;
  geh: (e: Ereignis) => void;
  zeige: (index: number) => void;
  setFokus: (f: boolean) => void;
};

export function Kostenartwahl(p: Eigenschaften) {
  const [zustand, setZustand] = useState<Wahlzustand>({ offen: false, aktiv: 0, suche: "" });
  const [fokus, setFokus] = useState(false);
  const [ansage, setAnsage] = useState("");
  const mehrfach = p.mehrfach ?? false;

  /* Jedes Ereignis laeuft durch `schritt`, damit die Tests dieselbe Folge
     pruefen, die hier geschieht. Die Codes gehoeren dem Aufrufer. */
  function geh(e: Ereignis) {
    const neu = schritt({ ...zustand, werte: p.werte }, e, mehrfach);
    if (neu.werte !== p.werte) {
      p.onAendern(neu.werte);
      setAnsage(ansageNach(p.werte, neu.werte));
    }
    setZustand({ offen: neu.offen, aktiv: neu.aktiv, suche: neu.suche });
  }

  return (
    <KostenartwahlAnsicht
      {...p}
      zustand={zustand}
      fokus={fokus}
      ansage={ansage}
      geh={geh}
      zeige={(aktiv) => setZustand((z) => ({ ...z, aktiv }))}
      setFokus={setFokus}
    />
  );
}

export function KostenartwahlAnsicht({
  beschriftung,
  werte,
  mehrfach = false,
  kandidaten = [],
  info,
  hinweis,
  ton,
  pflicht,
  zustand,
  fokus,
  ansage,
  geh,
  zeige,
  setFokus,
}: Eigenschaften & Ansichtsstand) {
  const id = useId();
  const listeId = `${id}-liste`;
  const infoId = `${id}-info`;
  const gewaehltId = `${id}-gewaehlt`;
  const { offen, aktiv, suche } = zustand;
  const [infoOffen, setInfoOffen] = useState(false);
  const feld = useRef<HTMLInputElement>(null);

  const oben: Eintrag[] = useMemo(
    () => kandidaten.map((c) => kostenart(c)).filter((k) => k !== undefined).map((k) => ({ code: k.code, bezeichnung: k.bezeichnung })),
    [kandidaten],
  );
  const alle: Eintrag[] = useMemo(() => ANGEBOTEN.map((k) => ({ code: k.code, bezeichnung: k.bezeichnung })), []);

  /* Die sichtbare Liste in der Reihenfolge, in der die Pfeiltasten laufen:
     erst die Kandidaten, dann der Katalog in fester Reihenfolge. Ein
     Kandidat steht unten nicht noch einmal. */
  const gefiltertOben = oben.filter((e) => trifft(e, suche));
  const gefiltertAlle = alle.filter((e) => !kandidaten.includes(e.code) && trifft(e, suche));
  const reihe = [...gefiltertOben, ...gefiltertAlle];

  const einfachGewaehlt = !mehrfach && werte[0] ? kostenart(werte[0])?.bezeichnung ?? werte[0] : null;
  const namen = mehrfach ? gewaehlteNamen(werte) : [];

  function beiTaste(e: React.KeyboardEvent<HTMLInputElement>) {
    if (nachTaste({ offen, aktiv, suche }, e.key, reihe.length, mehrfach && werte.length > 0).abfangen) e.preventDefault();
    geh({ art: "taste", taste: e.key, reihe: reihe.map((r) => r.code), wiederholt: e.repeat });
  }

  /* Die Liste zeigt etwa acht Eintraege. Ohne Mitlaufen verschwaende die
     Markierung nach dem achten Pfeil, und Enter naehme einen Eintrag, den
     man nicht sieht (Punkt 4 in #452). */
  const aktiverCode = offen ? reihe[aktiv]?.code : undefined;
  useEffect(() => {
    if (aktiverCode) document.getElementById(`${id}-o-${aktiverCode}`)?.scrollIntoView({ block: "nearest" });
  }, [aktiverCode, id]);

  /* Ein schwerer Befund macht den Rahmen rot, wie im Feld (#1375). */
  const rahmenRot = useContext(RahmenRot) && ton === "pruefen";
  const rahmen = rahmenton({ ampel: false, fehler: rahmenRot, ton, gueltig: werte.length > 0, nurLesen: false });
  /* Dieselben Rahmen wie jedes andere Feld; neutral ist hier beige. */
  const rahmenKlasse = RAHMEN[rahmen] || "border-beige";
  /* „prüfen“ als Pille rechts im Rahmen, wie im Feld (ADR 0409). */
  const pilleAn = useContext(PilleImFeld) && ton === "pruefen";
  const pillenArt = useContext(PillenArt);

  function zeile(e: Eintrag, index: number) {
    const gewaehlt = werte.includes(e.code);
    const ist = index === aktiv;
    const s = stelle(e.bezeichnung, suche.trim());
    return (
      <li
        key={e.code}
        id={`${id}-o-${e.code}`}
        role="option"
        aria-selected={gewaehlt}
        onMouseDown={(ev) => {
          /* Vor dem Verlust des Fokus, sonst schliesst die Liste, bevor der
             Klick ankommt. */
          ev.preventDefault();
          geh({ art: "waehlen", code: e.code });
        }}
        onMouseEnter={() => zeige(index)}
        className={
          "flex items-baseline justify-between gap-a2 px-a3 py-a2 cursor-pointer text-fliess " +
          (ist ? "bg-[var(--glas-navy-12)] " : "") +
          (gewaehlt ? "font-medium" : "")
        }
      >
        {/* min-w-0, sonst schrumpft der Name im Flex nicht und ein langes
            Wort wie „Warmwasserkosten“ laeuft rechts aus der Liste. */}
        <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">
          {s ? (
            <>
              {e.bezeichnung.slice(0, s[0])}
              <mark className="bg-transparent text-navy font-semibold">{e.bezeichnung.slice(s[0], s[1])}</mark>
              {e.bezeichnung.slice(s[1])}
            </>
          ) : e.bezeichnung}
        </span>
        {/* Ohne Kreuz: ein Klick hier nimmt nichts heraus, das tut das Kreuz
            an der Zeile im Feld. */}
        {gewaehlt ? <span className="shrink-0 text-klein text-text/60">gewählt</span> : null}
      </li>
    );
  }

  return (
    <div className="relative">
      <div className="mb-a2 flex items-center gap-a2 min-h-[20px]">
        <label htmlFor={id} className="text-klein font-medium text-text">
          {beschriftung}
          {pflicht ? <span aria-hidden="true"> *</span> : null}
        </label>
        {info ? (
          <Infoknopf
            offen={infoOffen}
            onUmschalten={() => setInfoOffen((o) => !o)}
            ziel={infoId}
            beschriftung={`Wozu dient ${beschriftung.replace(/\?\s*$/, "")}?`}
            text={info}
          />
        ) : null}
      </div>

      {/* Der Rahmen gehoert dem Feld: darin stehen bei Mehrfachwahl die
          gewaehlten Kostenarten, je eine Zeile, und darunter die Suche. Ein
          Druck in den Rahmen oeffnet die Liste, auch wenn der Fokus schon im
          Feld steht (nach einer Wahl bleibt er dort, die Liste ist aber zu). */}
      <div
        onMouseDown={(ev) => {
          if (ev.target !== feld.current) ev.preventDefault();
          feld.current?.focus();
          geh({ art: "oeffnen" });
        }}
        className={
          (pilleAn ? (pillenArt === "pruefen" ? "relative pr-[4.5rem] " : "relative pr-[7.5rem] ") : "") +
          "w-full min-h-[var(--groesse-klick)] bg-[var(--glas-zart)] text-text text-fliess cursor-text " +
          `border ${rahmenKlasse} rounded-[var(--radius-bedien)] uebergang-bedien ` +
          "hover:border-text focus-within:border-navy focus-within:ring-[3px] focus-within:ring-navy/32"
        }
      >
        {/* Auf der Höhe der ersten Zeile, auch wenn darunter weitere stehen. */}
        {pilleAn ? <Pruefpille art={pillenArt} className="absolute right-a3 top-[calc((var(--groesse-klick)-1.25rem)/2)]" /> : null}
        {namen.length > 0 ? (
          /* Eine Linie zwischen zwei Kostenarten, keine innerhalb: ein langer
             Name wie „Messdienst: Ablesung, Berechnung, Aufteilung“ bricht um und
             saehe sonst aus wie zwei. */
          <ul className="px-a3 divide-y divide-beige-32">
            {namen.map((n, k) => (
              <li key={werte[k]} className="group flex items-start justify-between gap-a2 py-a2">
                <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{n}</span>
                {/* Das Kreuz erscheint erst beim Darueberfahren oder mit dem
                    Fokus, auf Geraeten ohne Zeiger immer: im Ruhezustand steht
                    nur der Name (Rueckmeldung des Projektinhabers vom
                    2026-10-03, Entscheidung vom 2026-10-13). */}
                <button
                  type="button"
                  aria-label={`${n} entfernen`}
                  onMouseDown={(ev) => {
                    /* Nicht den Rahmen erreichen: der oeffnet die Liste. */
                    ev.preventDefault();
                    ev.stopPropagation();
                  }}
                  onClick={() => geh({ art: "entfernen", code: werte[k] })}
                  className={
                    "shrink-0 inline-flex items-center justify-center size-[28px] -my-[2px] -mr-a1 rounded-[var(--radius-bedien)] text-text/60 " +
                    "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 " +
                    "hover:text-text hover:bg-beige-08 focus-visible:outline-2 focus-visible:outline-navy uebergang-bedien"
                  }
                >
                  <IconKreuz groesse={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <input
          ref={feld}
          id={id}
          role="combobox"
          aria-expanded={offen}
          aria-controls={listeId}
          aria-autocomplete="list"
          aria-required={pflicht || undefined}
          aria-describedby={namen.length > 0 ? gewaehltId : undefined}
          aria-activedescendant={offen && reihe[aktiv] ? `${id}-o-${reihe[aktiv].code}` : undefined}
          autoComplete="off"
          /* Einfach: geschlossen steht im Feld, was gewaehlt ist; offen ist es
             das Suchfeld. Mehrfach ist es immer das Suchfeld, das Gewaehlte
             steht in den Zeilen darueber. */
          value={offen || mehrfach ? suche : einfachGewaehlt ?? suche}
          placeholder={mehrfach ? (werte.length > 0 ? "weitere Kostenart suchen" : "Kostenart suchen") : einfachGewaehlt ?? "Kostenart suchen"}
          onChange={(e) => geh({ art: "tippen", text: e.target.value })}
          onFocus={() => {
            setFokus(true);
            geh({ art: "oeffnen" });
          }}
          onBlur={() => {
            setFokus(false);
            geh({ art: "verlassen" });
          }}
          onKeyDown={beiTaste}
          className={
            /* Mehrfach und geschlossen mit Gewaehltem bleibt die Suche
               erreichbar, nimmt aber keinen Platz: sonst stuende unter jeder
               Zeile ein leeres Feld. Steht der Fokus darin, etwa nach einer
               Wahl, bleibt sie sichtbar: nie tippt man in ein Feld, das man
               nicht sieht (#940, N1 der Durchsicht). */
            (mehrfach && namen.length > 0 && !offen && !fokus
              ? "sr-only"
              : "block w-full min-h-[var(--groesse-klick)] px-a3 py-a2 bg-transparent text-text text-fliess border-0 rounded-[var(--radius-bedien)] placeholder:text-text/55 focus:outline-none" +
                (namen.length > 0 ? " border-t border-t-beige-32 rounded-t-none" : ""))
          }
        />
      </div>
      {/* Fuer Bildschirmleser: die Wahl einzeln mit Anzahl, und jede
          Aenderung als Ansage (#940, M2 der Durchsicht). */}
      {namen.length > 0 ? <span id={gewaehltId} className="sr-only">{beschreibungText(werte)}</span> : null}
      <p role="status" aria-live="polite" className="sr-only">{ansage}</p>

      {offen ? (
        <div
          className={
            "absolute left-0 right-0 z-[var(--ebene-schwebend)] mt-a1 max-h-[18rem] overflow-y-auto " +
            "rounded-[var(--radius-bedien)] border border-beige bg-[var(--glas-schwebend)] shadow-[var(--shadow-glas)]"
          }
        >
          <ul id={listeId} role="listbox" aria-label={beschriftung} aria-multiselectable={mehrfach || undefined}>
            {gefiltertOben.length > 0 ? (
              <>
                <li role="presentation" className="px-a3 pt-a2 pb-a1 text-klein text-text/60">Vorschläge zu dieser Zeile</li>
                {gefiltertOben.map((e, i) => zeile(e, i))}
                <li role="presentation" className="mx-a3 my-a1 border-t border-beige-32" />
              </>
            ) : null}
            {gefiltertAlle.map((e, i) => zeile(e, gefiltertOben.length + i))}
          </ul>
          {reihe.length === 0 ? (
            <p className="px-a3 py-a2 text-klein text-text/60">Keine Kostenart passt zu „{suche.trim()}“.</p>
          ) : null}
        </div>
      ) : null}

      {hinweis ? <p className="mt-a2 text-klein text-taupe">{hinweis}</p> : null}
    </div>
  );
}
