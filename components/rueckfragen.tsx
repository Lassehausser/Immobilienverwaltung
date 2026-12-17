"use client";

import { GANZES_HAUS_KNOPF } from "@/app/texte/ganzes-haus";
import { useEffect, useRef, useState } from "react";
import { mitteilen } from "./mitteilung";
import { api, ApiFehler, type Rueckfrage, type Rueckfragebeantwortet, type Rueckfragestand, type Wohnungswahl } from "@/app/anbindung";
import { Hinweis } from "./schale";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";
import { Feld, Liste } from "./feld";
import { betragEur, centAus, datum } from "@/app/anbindung/format";

/* ===========================================================================
   Gezielte Rueckfragen statt der ganzen Pruefseite. ADR 0297, Issue #744.

   Lasse am 2026-10-06: "Kann man bei so einem Punkt nicht gezielt nachfragen,
   ohne die ganze Pruefseite oeffnen zu muessen?" Sind an einem gelesenen
   Mietvertrag oder einer eigenen Abrechnung hoechstens drei Punkte offen,
   fragt der Server sie einzeln (`weg: 'fragen'`), und die Karte zeigt nur
   diese Fragen. Nach der letzten Antwort uebernimmt bei der Abrechnung der
   Server, beim Vertrag die Seite (`vertragOhneBlick`).

   Welche Fragen es gibt, welche Antworten zulaessig sind und was eine Antwort
   bewirkt, entscheidet der Server. Hier steht nur die Wortwahl der Knoepfe -
   die liegt laut `Rueckfrage` in lib/vertrag.ts bei der Oberflaeche - und das
   Umschreiben einer Eingabe in die Form der Antwort (`Wertform`).
   =========================================================================== */

/* Die Anschriftsmerkmale einer Abweichung, wie sie am Objekt heissen. */
const MERKMAL: Record<string, string> = { strasse: "Straße", hausnummer: "Hausnummer", plz: "Postleitzahl", ort: "Ort" };

/* Die Eingabe einer Antwort "anders" in der Form, die der Server verlangt,
   oder null, wenn sie noch nicht passt. Beim Ergebnis traegt ein Guthaben ein
   Minus (`Wertform` in lib/vertrag.ts). */
/* Ob die Frage zwei Betraege zur Wahl nennt (ADR 0427, #1239). */
export function zweiBetraege(f: Pick<Rueckfrage, "art" | "betraege">): boolean {
  return f.art === "rueckfrage_wert" && (f.betraege?.length ?? 0) > 1;
}

export function antwortwert(frage: Pick<Rueckfrage, "form" | "feld">, e: { text: string; bis: string; guthaben: boolean }): string | null {
  switch (frage.form) {
    case "datum":
      return /^\d{4}-\d{2}-\d{2}$/.test(e.text) ? e.text : null;
    case "zeitraum":
      return /^\d{4}-\d{2}-\d{2}$/.test(e.text) && /^\d{4}-\d{2}-\d{2}$/.test(e.bis) ? `${e.text}/${e.bis}` : null;
    case "cent": {
      /* Dieselbe Schreibweise wie in den Masken (`centAus`). */
      const cent = centAus(e.text);
      if (cent === null) return null;
      return frage.feld === "saldo" && e.guthaben && cent !== 0 ? `-${cent}` : String(cent);
    }
    default:
      return e.text.trim() || null;
  }
}

/* Eine Antwort absenden. Liefert die Antwort des Servers, oder null, wenn
   eine neuere Antwort auf dieselbe Frage sie ueberholt hat, bevor sie losging. */
type Senden = (f: Rueckfrage, antwort: string | null, wert: string | null) => Promise<Rueckfragebeantwortet | null>;

/* Die Reihe der Antworten einer Karte (ADR 0419, #1318, #1367).

   - Die Antwort steht sofort an der Frage (`lokal`), bevor der Server sie hat.
   - Je Frage geht eine Antwort nach der anderen: die naechste erst, wenn die
     vorige gespeichert ist. Kommt waehrenddessen eine neuere, ersetzt sie die
     wartende, die dann gar nicht erst geschickt wird. So gilt immer der
     letzte Klick (Lasse am 2026-10-28, Weg 1).
   - Antworten auf verschiedene Fragen gehen gleichzeitig.
   - Jede schickt `ohne_stand: true`; `onBeantwortet` laeuft erst, wenn keine
     Antwort der Karte mehr unterwegs ist. Ohne `ohneStand` und beim
     frueheren Vertrag gilt das alles nicht: dort wie bisher (`senden`).
   - Scheitert eine, steht die Frage wieder offen, mit der Meldung. */
function useAntwortreihe(
  belegId: string,
  stand: Rueckfragestand,
  onBeantwortet: (r: Rueckfragebeantwortet) => void | Promise<void>,
  ohneStand: boolean,
) {
  const [lokal, setLokal] = useState<Record<string, Rueckfrage["antwort"]>>({});
  const [fehlerJe, setFehlerJe] = useState<Record<string, string>>({});
  type Wartend = { antwort: string | null; wert: string | null; fertig: (r: Rueckfragebeantwortet | null) => void; fehler: (e: unknown) => void };
  const reihe = useRef(new Map<string, { laeuft: boolean; wartend: Wartend | null }>());
  const unterwegs = useRef(0);
  const zuletzt = useRef<Rueckfragebeantwortet | null>(null);
  const beantwortet = useRef(onBeantwortet);
  beantwortet.current = onBeantwortet;

  /* Ein neuer Stand vom Server kennt die gespeicherten Antworten selbst:
     eine lokale Antwort faellt erst weg, wenn er dieselbe nennt (oder die
     Frage nicht mehr stellt) und nichts mehr unterwegs ist. Sonst stuende
     eine beantwortete Frage kurz wieder offen, wenn die Seite zwischendurch
     einen aelteren Stand zeigt (Pruefung zu #1318, Befund 3). */
  useEffect(() => {
    setLokal((alt) => Object.fromEntries(Object.entries(alt).filter(([k, a]) => {
      if (reihe.current.get(k)?.laeuft) return true;
      const da = stand.rueckfragen.find((f) => f.schluessel === k);
      if (!da) return false;
      return !(da.antwort?.antwort === a?.antwort && (da.antwort?.wert ?? null) === (a?.wert ?? null));
    })));
  }, [stand]);

  async function abarbeiten(f: Rueckfrage, erste: Wartend) {
    const eintrag = reihe.current.get(f.schluessel)!;
    let jetzt: Wartend | null = erste;
    while (jetzt) {
      const diese: Wartend = jetzt;
      eintrag.wartend = null;
      try {
        const r = await api().rueckfrageBeantworten(belegId, {
          schluessel: f.schluessel,
          antwort: diese.antwort,
          wert: diese.wert,
          /* Nicht beim frueheren Vertrag: dort folgt die Ablage. */
          ohne_stand: true,
        });
        zuletzt.current = r;
        diese.fertig(r);
      } catch (e) {
        /* Eine neuere wartet: sie gilt, die Absage dieser ist ueberholt. */
        if (!eintrag.wartend) {
          setLokal((alt) => {
            const { [f.schluessel]: _weg, ...rest } = alt;
            void _weg;
            return rest;
          });
          setFehlerJe((alt) => ({ ...alt, [f.schluessel]: e instanceof ApiFehler ? e.message : "Die Antwort konnte nicht gespeichert werden." }));
        }
        diese.fehler(e);
      }
      jetzt = eintrag.wartend;
    }
    eintrag.laeuft = false;
  }

  const senden: Senden = (f, antwort, wert) => {
    /* Ohne `ohneStand`, und beim frueheren Vertrag, wie bisher: absenden,
       danach `onBeantwortet` mit dieser Antwort, Fehler an der Frage. Die
       Abrechnungspruefung bleibt so unveraendert, und die Ablage des
       frueheren Vertrags geht nicht im Stand einer anderen Antwort unter
       (Pruefung zu #1318, Befunde 1 und 2). */
    if (!ohneStand || f.art === "rueckfrage_frueher") {
      return api().rueckfrageBeantworten(belegId, { schluessel: f.schluessel, antwort, wert }).then(async (r) => {
        await beantwortet.current(r);
        return r;
      });
    }
    setLokal((alt) => ({ ...alt, [f.schluessel]: antwort === null ? null : { antwort, wert, am: new Date().toISOString() } as Rueckfrage["antwort"] }));
    setFehlerJe(({ [f.schluessel]: _weg, ...rest }) => { void _weg; return rest; });
    return new Promise((fertig, fehler) => {
      const neu: Wartend = { antwort, wert, fertig, fehler };
      let eintrag = reihe.current.get(f.schluessel);
      if (!eintrag) {
        eintrag = { laeuft: false, wartend: null };
        reihe.current.set(f.schluessel, eintrag);
      }
      if (eintrag.laeuft) {
        /* Die wartende ist ueberholt und geht nicht mehr los. */
        eintrag.wartend?.fertig(null);
        eintrag.wartend = neu;
        return;
      }
      eintrag.laeuft = true;
      unterwegs.current += 1;
      void abarbeiten(f, neu).finally(async () => {
        unterwegs.current -= 1;
        const r = zuletzt.current;
        if (r && unterwegs.current === 0) {
          zuletzt.current = null;
          /* Den Stand holt die Seite selbst und faengt ihre Fehler ab; was
             hier noch scheitert, soll nicht unbehandelt durchschlagen. */
          try {
            await beantwortet.current(r);
          } catch {
            /* nichts: die Antworten sind gespeichert */
          }
          /* Der neue Stand ist da (die Seite wartet auf ihn): was nicht mehr
             unterwegs ist, nennt er selbst, auch wenn der Server den Wert in
             anderer Schreibweise fuehrt (Pruefung zu #1318, Runde 2). */
          setLokal((alt) => Object.fromEntries(Object.entries(alt).filter(([k]) => reihe.current.get(k)?.laeuft)));
        }
      });
    });
  };

  return { lokal, fehlerJe, senden };
}

export function Rueckfragen({
  belegId,
  stand,
  onBeantwortet,
  onAllesPruefen,
  onBerichtigt,
  onLetzteAntwort,
  onLetzteFehlgeschlagen,
  onAntwortFehler,
  meldung = null,
  name = "Dokument",
  aktiv = null,
  stelle,
  onWaehle,
  ohneStand = false,
}: {
  belegId: string;
  stand: Rueckfragestand;
  /* Antworten nur speichern, ohne den Stand danach (ADR 0419, #1318): die
     Karte zeigt die Antwort sofort, schickt Antworten auf dieselbe Frage
     nacheinander (#1367) und meldet `onBeantwortet` erst, wenn keine mehr
     unterwegs ist; dann holt die Seite den Stand einmal. Nur beim Mietvertrag;
     bei der eigenen Abrechnung folgt auf die Antwort mehr als das Speichern. */
  ohneStand?: boolean;
  /* Die Stelle im Dokument zur Frage (#935, Notiz 8a): `stelle` bildet das
     Feld der Frage (`Rueckfrage.feld`) auf den Schluessel eines Rahmens ab,
     oder null, wenn das Blatt dafuer keinen hat. Faehrt man ueber die ganze
     Frage - nicht nur ueber das Wort -, waehlt `onWaehle` diesen Rahmen,
     wie an jeder Zeile der Pruefseite. `aktiv`: der gerade gewaehlte. Ohne
     `stelle` bleibt die Frage ohne Verbindung zum Blatt. */
  aktiv?: string | null;
  stelle?: (feld: string) => string | null;
  onWaehle?: (schluessel: string | null) => void;
  /* Nach jeder gespeicherten Antwort, mit dem neuen Stand. Die Seite holt
     danach Vorschlag oder Liste neu. */
  onBeantwortet: (r: Rueckfragebeantwortet) => void | Promise<void>;
  /* "Alle Angaben prüfen": die ganze Pruefseite. */
  onAllesPruefen: () => void;
  /* Nach "Am Objekt berichtigen": die Frage stellt sich danach von selbst
     nicht mehr, die Seite holt den Stand neu. */
  onBerichtigt?: () => void | Promise<void>;
  /* Gleich vor dem Abschicken der letzten offenen Antwort, ohne auf den
     Server zu warten: die Vertragskarte klappt dann sofort zu (ADR 0333,
     Punkt 3; #934, Notiz 8b). Nicht bei "keines davon" und nicht beim
     Entfernen der Kopie: beides fuehrt nicht zur Uebernahme. */
  onLetzteAntwort?: () => void;
  /* Die letzte Antwort liess sich nicht speichern: die Karte geht wieder auf
     und zeigt `meldung`. */
  onLetzteFehlgeschlagen?: (meldung: string) => void;
  /* Jede Antwort, die der Server ablehnt, mit seinem Kennwort - etwa
     `zustand_unmoeglich`, wenn sich die Frage nicht mehr stellt. */
  onAntwortFehler?: (code: string) => void;
  meldung?: string | null;
  /* Der Name des Dokuments, fuer den Hinweis „‹Name› entfernt –
     Zurückholen“ nach „Nein, diese Kopie entfernen“ (ADR 0330). */
  name?: string;
}) {
  const { lokal, fehlerJe, senden } = useAntwortreihe(belegId, stand, onBeantwortet, ohneStand);
  const fragen = stand.rueckfragen.map((f) => (f.schluessel in lokal ? { ...f, antwort: lokal[f.schluessel]! } : f));
  const offen = fragen.filter((f) => f.antwort === null);
  const beantwortet = fragen.filter((f) => f.antwort !== null);
  const zuStelle = (feld: string) => (stelle && onWaehle ? stelle(feld) : null);
  /* Darueberfahren und Fokus (auch auf einem Knopf darin) waehlen die Stelle. */
  const amBlatt = (feld: string) => {
    const s = zuStelle(feld);
    return !onWaehle ? {} : { onMouseEnter: () => onWaehle(s), onFocus: () => onWaehle(s) };
  };
  return (
    <div>
      {/* Gruen und „Sicher gelesen“ statt eines Warnkastens „Eine kurze
          Frage“ (#922, Notizen 24 und 43; Nico am 2026-10-12): gemeldet wird,
          was erledigt ist, das Lesen. Die Frage darunter traegt ihre Knoepfe
          selbst. Zu ADR 0307 siehe dort, Folgen vom 2026-10-12. */}
      <Hinweis art="erfolg" titel="Sicher gelesen" className="mb-a4">
        Nur {offen.length === 1 ? "diese Angabe braucht" : "diese Angaben brauchen"} Ihre Antwort.
      </Hinweis>
      {meldung ? <p className="mb-a3 text-klein text-red" role="alert">{meldung}</p> : null}
      <ol className="flex flex-col gap-a4" onMouseLeave={onWaehle ? () => onWaehle(null) : undefined}>
        {offen.map((f) => (
          <li key={f.schluessel} {...amBlatt(f.feld)}>
            <Frage
              belegId={belegId}
              frage={f}
              senden={senden}
              vorherigerFehler={fehlerJe[f.schluessel] ?? null}
              onBeantwortet={onBeantwortet}
              onBerichtigt={onBerichtigt}
              letzte={offen.length === 1}
              onLetzteAntwort={onLetzteAntwort}
              onLetzteFehlgeschlagen={onLetzteFehlgeschlagen}
              onAntwortFehler={onAntwortFehler}
              name={name}
              amBlatt={zuStelle(f.feld) === null ? "ohne" : aktiv === zuStelle(f.feld) ? "gewaehlt" : "da"}
            />
          </li>
        ))}
      </ol>
      {beantwortet.length > 0 ? (
        <ul className="mt-a4 flex flex-col gap-a2 text-klein text-text/70" onMouseLeave={onWaehle ? () => onWaehle(null) : undefined}>
          {beantwortet.map((f) => (
            <li
              key={f.schluessel}
              {...amBlatt(f.feld)}
              className={
                "-mx-a2 rounded-[var(--radius-behaelter)] px-a2 uebergang-bedien " +
                (zuStelle(f.feld) === null ? "" : aktiv === zuStelle(f.feld) ? "bg-navy-08" : "hover:bg-beige-08")
              }
            >
              <Beantwortet frage={f} senden={senden} />
            </li>
          ))}
        </ul>
      ) : null}
      <Textknopf onClick={onAllesPruefen} className="mt-a4 text-klein">
        Alle Angaben prüfen
      </Textknopf>
    </div>
  );
}

/* Ob eine Antwort die Karte sofort zuklappt (ADR 0333, Punkt 3): nur die
   letzte offene, und nicht, wo schon feststeht, dass es weitergeht:
   "keines davon" fuehrt auf die Pruefseite, ein neues Objekt bringt die
   Frage nach der Eigentuemergemeinschaft (lib/rueckfragen.ts, `hausfrage`
   und die Folgefrage `rueckfrage_weg`). Nico am 2026-10-10: ist eine
   Folgefrage absehbar, gar nicht zuklappen. Exportiert fuer den Test. */
export function letzteAntwortKlapptZu(letzte: boolean, art: Rueckfrage["art"], antwort: string): boolean {
  if (!letzte) return false;
  /* „keines“ zum Ende oder zu einer Person (ADR 0345, #939) fuehrt zur
     Uebernahme wie jede andere Wertantwort; nur beim Objekt fuehrt es auf
     die Pruefseite. */
  if (art === "rueckfrage_haus") return antwort !== "keines" && antwort !== "neu";
  /* Der fruehere Vertrag (#913, #1150) fuehrt nie zur Uebernahme: Ja legt
     ihn am Server ab (die Seite faltet ihn wie nach jeder Ablage), Nein
     oeffnet die Pruefseite. */
  if (art === "rueckfrage_frueher") return false;
  return true;
}

/* Der Knopf fuer „keines“ an einer Wertfrage (ADR 0345, #939): beim Ende
   „unbefristet“, bei einer weiteren Person „gehoert nicht dazu“. Wortlaut
   Nico; der Server nennt ihn offen. Exportiert fuer den Test. */
export function keinesText(feld: string): string {
  return feld === "ende" ? "Kein Ende, unbefristet" : "Gehört nicht dazu";
}

/* Eine Einheit zur Wahl bei der Frage nach derselben Einheit (ADR 0351):
   ihr Name aus dem Bestand und der Mieter des juengsten Vertrags mit
   Beginn, damit der Vermieter sie wiedererkennt. Nur Schreibweise; was
   dasteht, schickt der Server. Exportiert fuer den Test. */
export function wohnungstext(w: Wohnungswahl): string {
  const name = w.name.trim() || "Einheit ohne Bezeichnung";
  if (w.mieter === null) return name;
  return `${name}, ${w.mieter}${w.beginn !== null ? ` (ab ${datum(w.beginn)})` : ""}`;
}

/* Die Antwort in Worten, fuer die Zeile unter den offenen Fragen. */
function antworttext(f: Rueckfrage): string {
  const a = f.antwort;
  if (!a) return "";
  if (f.art === "rueckfrage_haus") {
    if (a.antwort === "dieses") return f.auswahl.find((o) => o.objekt_id === a.wert)?.name ?? "ein vorhandenes Objekt";
    return a.antwort === "neu" ? "ein neues Objekt" : "keines davon";
  }
  if (f.art === "rueckfrage_weg") return a.antwort === "ja" ? "ja" : "nein";
  if (f.art === "rueckfrage_erhoehung") return a.antwort === "ja" ? "gehört dazu" : "gehört nicht dazu";
  if (f.art === "rueckfrage_doppel") return a.antwort === "ja" ? "trotzdem übernehmen" : "nicht übernehmen";
  if (f.art === "rueckfrage_wohnung") {
    if (a.antwort === "ja") return "dieselbe Einheit";
    if (a.antwort === "neu") return "eine neue Einheit";
    const w = (f.wohnungen ?? []).find((x) => x.einheit_id === a.wert);
    return w ? wohnungstext(w) : "eine andere Einheit";
  }
  if (a.antwort === "keines") return f.feld === "ende" ? "kein Ende, unbefristet" : "gehört nicht dazu";
  if (a.antwort === "stimmt" || a.wert === null) return "stimmt";
  return `richtig ist ${wertText(f, a.wert)}`;
}

/* Ein Wert in der Form der Antwort, so geschrieben, wie ihn der Vermieter
   liest. Nur Schreibweise. */
function wertText(f: Pick<Rueckfrage, "form" | "feld">, wert: string): string {
  if (f.form === "datum") return datum(wert);
  if (f.form === "zeitraum") {
    const [von, bis] = wert.split("/");
    return `${datum(von)} – ${datum(bis)}`;
  }
  if (f.form === "cent") {
    const cent = Number(wert);
    if (f.feld === "saldo") return cent < 0 ? `ein Guthaben von ${betragEur(-cent)}` : `eine Nachzahlung von ${betragEur(cent)}`;
    return betragEur(cent);
  }
  return `„${wert}“`;
}

function Beantwortet({ frage, senden }: { frage: Rueckfrage; senden: Senden }) {
  /* „Ändern“ nimmt die Antwort zurueck, ueber dieselbe Reihe wie jede
     Antwort (#1367): die Frage steht sofort wieder offen. */
  function zuruecknehmen() {
    void senden(frage, null, null).catch(() => {});
  }
  return (
    <span>
      {frage.satz} <span className="text-text">Ihre Antwort: {antworttext(frage)}.</span>{" "}
      <Textknopf onClick={zuruecknehmen} className="text-klein">Ändern</Textknopf>
    </span>
  );
}

function Frage({
  belegId,
  frage: f,
  senden,
  vorherigerFehler = null,
  onBeantwortet,
  onBerichtigt,
  letzte = false,
  onLetzteAntwort,
  onLetzteFehlgeschlagen,
  onAntwortFehler,
  name = "Dokument",
  amBlatt = "ohne",
}: {
  belegId: string;
  frage: Rueckfrage;
  senden: Senden;
  /* Die Absage einer Antwort, nach der die Frage wieder offen steht. */
  vorherigerFehler?: string | null;
  onBeantwortet: (r: Rueckfragebeantwortet) => void | Promise<void>;
  onBerichtigt?: () => void | Promise<void>;
  letzte?: boolean;
  onLetzteAntwort?: () => void;
  onLetzteFehlgeschlagen?: (meldung: string) => void;
  onAntwortFehler?: (code: string) => void;
  name?: string;
  /* Ob die Frage eine Stelle auf dem Blatt hat und ob sie gerade leuchtet:
     dieselben Toenungen wie an einer Zeile der Pruefseite. */
  amBlatt?: "ohne" | "da" | "gewaehlt";
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(vorherigerFehler);
  /* "Nein, richtig ist ..." beim Wert, "Ein anderes Objekt" beim Objekt. */
  /* Ohne „stimmt“ (nichts gelesen) steht das Eingabefeld gleich offen, auch
     wenn daneben „keines“ angeboten wird (ADR 0345, Ende ohne Datum). */
  /* Mit einem Vorschlag zur Postleitzahl zuerst „Ja“, nicht das Feld (#911). */
  /* Mit zwei Betraegen zur Wahl zuerst die beiden Knoepfe (#1239). */
  const [anders, setAnders] = useState(f.art === "rueckfrage_wert" && f.antworten.includes("anders") && !f.antworten.includes("stimmt") && !f.vorschlag && !zweiBetraege(f));
  const [text, setText] = useState("");
  const [bis, setBis] = useState("");
  const [guthaben, setGuthaben] = useState(f.gelesen?.startsWith("-") ?? false);
  const [objektId, setObjektId] = useState("");
  /* Die gewaehlte Einheit nach „Andere Einheit“ (ADR 0351). */
  const [einheitWahl, setEinheitWahl] = useState("");

  async function antworte(antwort: string, wert: string | null = null) {
    setLaeuft(true);
    setFehler(null);
    const sofortZu = letzteAntwortKlapptZu(letzte, f.art, antwort) && onLetzteAntwort !== undefined;
    if (sofortZu) onLetzteAntwort();
    try {
      const r = await senden(f, antwort, wert);
      /* „Keines“ zum Objekt einer eigenen Abrechnung legt sie ins Archiv
         (ADR 0391, #942). PLATZHALTER. */
      if (r?.abrechnung_archiviert) mitteilen("Die Abrechnung liegt im Archiv. Sie gehört zu keinem Ihrer Objekte.");
    } catch (e) {
      const meldung = e instanceof ApiFehler ? e.message : "Die Antwort konnte nicht gespeichert werden.";
      setFehler(meldung);
      if (sofortZu) onLetzteFehlgeschlagen?.(meldung);
      if (e instanceof ApiFehler) onAntwortFehler?.(e.code);
    } finally {
      setLaeuft(false);
    }
  }

  /* "Nein" zur selben Datei (#752): die Antwort, dann die Kopie entfernen,
     ueber denselben Weg wie "Diese Kopie entfernen". Danach laedt die Seite
     neu, und die Karte ist weg. */
  async function kopieEntfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().rueckfrageBeantworten(belegId, { schluessel: f.schluessel, antwort: "nein", wert: null });
      const entfernt = await api().belegEntfernen(belegId);
      entferntMelden(belegId);
      meldeEntfernt(name, entfernt.wiederherstellen);
      await onBeantwortet(r);
    } catch (e) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Kopie konnte nicht entfernt werden.");
    } finally {
      setLaeuft(false);
    }
  }

  async function berichtigen(objekt: string) {
    setLaeuft(true);
    setFehler(null);
    try {
      /* Nur ueber den schmalen Weg aus #729, nie ueber das ganze Objekt. */
      await api().objektAnschriftBerichtigen(objekt, belegId);
      await onBerichtigt?.();
    } catch (e) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Anschrift konnte nicht berichtigt werden.");
    } finally {
      setLaeuft(false);
    }
  }

  const eingabe = antwortwert(f, { text, bis, guthaben });
  /* Postleitzahl aus einem anderen Vertrag derselben Anschrift, und die
     Seite, die der Vordruck offen laesst (ADR 0390, #911). Die Frage nennt
     dann den Vorschlag bzw. die Lage selbst; mit Nico am 2026-10-23 so knapp
     abgestimmt. */
  const plzVorschlag = f.art === "rueckfrage_wert" && f.feld === "objekt_plz" ? f.vorschlag ?? null : null;
  const seiten = f.art === "rueckfrage_wert" && f.feld === "einheit_bezeichnung" && f.seiten?.length ? f.seiten : null;
  const lageOhneSeite = (f.gelesen ?? "").trim();
  const satz = plzVorschlag ? `Postleitzahl des Objekts: ${plzVorschlag.wert}?`
    : seiten ? `${lageOhneSeite ? `${lageOhneSeite} – w` : "W"}elche Seite?`
      : f.satz;

  return (
    <div className={`rounded-[var(--radius-behaelter)] border border-beige p-a4 uebergang-bedien ${amBlatt === "gewaehlt" ? "bg-navy-08" : amBlatt === "da" ? "hover:bg-beige-08" : ""}`}>
      <p className="text-text">{satz}</p>
      {/* Warum gefragt wird, klein unter der Frage (Issue #922, Notiz 44;
          Wortlaut Nico 2026-10-10): nur, wenn keine Liste der Abweichungen
          dasteht. Die sagt sonst dasselbe mit den Werten. */}
      {f.begruendung && f.abweichungen.length === 0 ? (
        <p className="mt-a1 text-klein text-text/70">{f.begruendung}</p>
      ) : null}
      {f.abweichungen.length > 0 ? (
        <ul className="mt-a2 text-klein text-text/70">
          {f.abweichungen.map((a) => (
            <li key={a.feld}>
              {MERKMAL[a.feld] ?? a.feld}: im Dokument „{a.gelesen}“, am Objekt „{a.bestand}“
            </li>
          ))}
        </ul>
      ) : null}

      {f.art === "rueckfrage_haus" && f.dasselbe_objekt && f.kandidat ? (
        /* „Ist das dasselbe Objekt wie …?“ (ADR 0390, #936): Ja/Nein statt
           einer Liste mit einem Eintrag. „Ja“ ist `dieses` mit dem Kandidaten,
           „Nein“ legt das Objekt neu an (`neu`). Bis zum 2026-10-23 stand
           hier die Liste, und der Knopf hiess „Neues Objekt anlegen“. */
        <div className="mt-a3 flex flex-wrap items-center gap-a2">
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("dieses", f.kandidat!.objekt_id)}>Ja</Knopf>
          {f.antworten.includes("neu") ? (
            <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("neu")}>Nein, ein anderes Objekt</Knopf>
          ) : null}
        </div>
      ) : f.art === "rueckfrage_haus" ? (
        <div className="mt-a3 flex flex-col gap-a3">
          <div className="flex flex-wrap gap-a2">
            {f.kandidat && f.antworten.includes("dieses") ? (
              <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("dieses", f.kandidat!.objekt_id)}>
                Ja, {f.kandidat.name}
              </Knopf>
            ) : null}
            {f.antworten.includes("dieses") && f.auswahl.length > (f.kandidat ? 1 : 0) ? (
              <Knopf groesse="klein" disabled={laeuft} onClick={() => setAnders(true)}>
                {f.kandidat ? "Nein, ein anderes Objekt" : "Objekt wählen"}
              </Knopf>
            ) : null}
            {f.antworten.includes("neu") ? (
              <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("neu")}>Neues Objekt anlegen</Knopf>
            ) : null}
            {f.antworten.includes("keines") ? (
              <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("keines")}>Keines davon</Knopf>
            ) : null}
          </div>
          {anders ? (
            <div className="flex flex-wrap items-end gap-a2">
              <Liste
                beschriftung="Objekt"
                value={objektId}
                onChange={(e) => setObjektId(e.target.value)}
                moeglichkeiten={[
                  { wert: "", text: "Objekt wählen" },
                  ...f.auswahl.filter((o) => o.objekt_id !== f.kandidat?.objekt_id).map((o) => ({ wert: o.objekt_id, text: o.name })),
                ]}
              />
              <Knopf groesse="klein" disabled={laeuft || objektId === ""} onClick={() => antworte("dieses", objektId)}>
                Dieses Objekt
              </Knopf>
            </div>
          ) : null}
          {f.berichtigen && f.kandidat ? (
            <Textknopf onClick={() => berichtigen(f.kandidat!.objekt_id)} disabled={laeuft} className="self-start text-klein">
              Anschrift an {f.kandidat.name} berichtigen
            </Textknopf>
          ) : null}
        </div>
      ) : f.art === "rueckfrage_erhoehung" ? (
        /* Gehoert das Schreiben zu diesem Vertrag (#752, ADR 0297)? Ja nimmt
           es als bestaetigte Erhoehung mit, nein laesst es ohne Zuordnung. */
        <div className="mt-a3 flex flex-wrap items-center gap-a2">
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ja")}>Ja, gehört dazu</Knopf>
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("nein")}>Nein</Knopf>
          {f.dokument_id ? (
            <Textverweis href={`/dokumente/${encodeURIComponent(f.dokument_id)}`} className="text-klein">Schreiben ansehen</Textverweis>
          ) : null}
        </div>
      ) : f.art === "rueckfrage_doppel" ? (
        /* Dieselbe Datei liegt schon im Konto (#752): trotzdem uebernehmen,
           oder diese Kopie entfernen. */
        <div className="mt-a3 flex flex-wrap items-center gap-a2">
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ja")}>Ja, trotzdem übernehmen</Knopf>
          <Knopf groesse="klein" disabled={laeuft} onClick={kopieEntfernen}>Nein, diese Kopie entfernen</Knopf>
          {f.dokument_id ? (
            <Textverweis href={`/dokumente/${encodeURIComponent(f.dokument_id)}`} className="text-klein">Das andere Dokument ansehen</Textverweis>
          ) : null}
        </div>
      ) : f.art === "rueckfrage_wohnung" ? (
        /* Dieselbe Einheit wie die des anderen Vertrags (ADR 0351, #912)?
           „Ja“, „Andere Einheit“ und „Neue Einheit“. Die zweite oeffnet die
           Auswahl mit den uebrigen Einheiten; die dritte antwortet sofort
           (#1241, Punkt 2; Nico am 2026-10-28). Bis dahin stand „Neue
           Einheit“ in der Auswahl und brauchte zwei Schritte. Welcher
           Vertrag der fruehere ist, sagt der Server. */
        <div className="mt-a3 flex flex-col gap-a3">
          <div className="flex flex-wrap gap-a2">
            <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ja")}>Ja</Knopf>
            {!anders ? (
              <Knopf groesse="klein" disabled={laeuft} onClick={() => setAnders(true)}>Andere Einheit</Knopf>
            ) : null}
            <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("neu")}>Neue Einheit</Knopf>
          </div>
          {anders ? (
            <div className="flex flex-wrap items-end gap-a2">
              <Liste
                beschriftung="Einheit"
                value={einheitWahl}
                onChange={(e) => setEinheitWahl(e.target.value)}
                moeglichkeiten={[
                  { wert: "", text: "Einheit wählen" },
                  ...(f.wohnungen ?? []).map((w) => ({ wert: w.einheit_id, text: wohnungstext(w) })),
                ]}
              />
              {/* Der Bestaetigungsknopf der Auswahl, nach dem Muster der
                  Objektfrage an derselben Stelle („Dieses Objekt“ neben
                  der Liste): er nennt, was gewaehlt wird, und steht nur
                  hier, nicht neben „Ja“ in der Zeile darueber. */}
              <Knopf
                groesse="klein"
                disabled={laeuft || einheitWahl === ""}
                onClick={() => antworte("andere", einheitWahl)}
              >
                Diese Einheit
              </Knopf>
            </div>
          ) : null}
        </div>
      ) : zweiBetraege(f) && !anders ? (
        /* Zwei Betraege an einer Stelle (ADR 0427, #1239): je Betrag ein
           Knopf, der Klick speichert ihn als Antwort `anders`. Von selbst
           gilt keiner. „Anderer Betrag“ oeffnet das Feld. Nico am
           2026-10-28, Entwurf A. */
        <div className="mt-a3 flex flex-wrap items-center gap-a2">
          {f.betraege!.map((cent) => (
            <Knopf key={cent} groesse="klein" disabled={laeuft} onClick={() => antworte("anders", String(cent))}>{betragEur(cent)}</Knopf>
          ))}
          <Textknopf className="text-klein" disabled={laeuft} onClick={() => setAnders(true)}>Anderer Betrag</Textknopf>
        </div>
      ) : plzVorschlag && !anders ? (
        /* „Ja“ schickt die Zahl als Antwort `anders`; still eingetragen wird
           sie nie. „Andere“ oeffnet das Feld wie „Nein, richtig ist …“. */
        <div className="mt-a3 flex flex-wrap items-center gap-a2">
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("anders", plzVorschlag.wert)}>Ja</Knopf>
          {f.antworten.includes("anders") ? (
            <Textknopf className="text-klein" disabled={laeuft} onClick={() => setAnders(true)}>Andere</Textknopf>
          ) : null}
          <span className="text-klein text-text/70">
            · aus einem anderen Vertrag,{" "}
            <Textverweis href={`/dokumente/${encodeURIComponent(plzVorschlag.beleg_id)}`} className="text-klein">ansehen</Textverweis>
          </span>
        </div>
      ) : seiten ? (
        /* Je Seite ein Knopf: die Lage samt Seite als Antwort `anders`;
           „keine“ ist `stimmt`, die Lage ohne Seite. */
        <div className="mt-a3 flex flex-wrap items-center gap-a2">
          {seiten.map((seite) => (
            <Knopf key={seite} groesse="klein" disabled={laeuft} onClick={() => antworte("anders", `${lageOhneSeite} ${seite}`.trim())}>{seite}</Knopf>
          ))}
          {f.antworten.includes("stimmt") ? (
            <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("stimmt")}>keine</Knopf>
          ) : null}
          {f.antworten.includes("ganzes_haus") ? (
            <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ganzes_haus")}>{GANZES_HAUS_KNOPF}</Knopf>
          ) : null}
        </div>
      ) : f.art === "rueckfrage_frueher" ? (
        /* Ist das ein frueherer Vertrag dieser Einheit (#913, #1150)? Ja legt
           ihn am Server ab, endgueltig; zurueckholen geht im Archiv. Nein
           oeffnet die Pruefseite. Bis zum 2026-10-24 stand hier kein Knopf,
           und der Vertrag blieb an der Frage haengen. */
        <div className="mt-a3 flex flex-wrap gap-a2">
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ja")}>Ja, früherer Vertrag</Knopf>
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("nein")}>Nein</Knopf>
        </div>
      ) : f.art === "rueckfrage_weg" ? (
        <div className="mt-a3 flex flex-wrap gap-a2">
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ja")}>Ja</Knopf>
          <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("nein")}>Nein</Knopf>
        </div>
      ) : (
        <div className="mt-a3 flex flex-col gap-a3">
          {f.antworten.includes("stimmt") || f.antworten.includes("keines") || f.antworten.includes("ganzes_haus") ? (
            <div className="flex flex-wrap gap-a2">
              {f.antworten.includes("stimmt") ? (
                <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("stimmt")}>Stimmt</Knopf>
              ) : null}
              {!anders && f.antworten.includes("anders") ? (
                <Knopf groesse="klein" disabled={laeuft} onClick={() => setAnders(true)}>Nein, richtig ist …</Knopf>
              ) : null}
              {/* Das ganze Haus statt einer Lage darin (ADR 0507, #1717). */}
              {f.antworten.includes("ganzes_haus") ? (
                <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("ganzes_haus")}>{GANZES_HAUS_KNOPF}</Knopf>
              ) : null}
              {/* Kein Ende, oder die Person gehoert nicht dazu (ADR 0345, #939). */}
              {f.antworten.includes("keines") ? (
                <Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("keines")}>{keinesText(f.feld)}</Knopf>
              ) : null}
            </div>
          ) : null}
          {anders ? (
            <div className="flex flex-wrap items-end gap-a2">
              {f.form === "datum" || f.form === "zeitraum" ? (
                <Feld beschriftung={f.form === "zeitraum" ? "Von" : "Richtig ist"} type="date" value={text} onChange={(e) => setText(e.target.value)} />
              ) : (
                <Feld
                  beschriftung="Richtig ist"
                  /* Eine weitere Person (ADR 0345): der ganze Name in einem Feld. */
                  placeholder={/^mieter\.\d+$/.test(f.feld) ? "Vorname Nachname" : undefined}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  {...(f.form === "cent" ? { inputMode: "decimal" as const, einheit: "EUR" } : {})}
                />
              )}
              {f.form === "zeitraum" ? (
                <Feld beschriftung="Bis" type="date" value={bis} onChange={(e) => setBis(e.target.value)} />
              ) : null}
              {f.form === "cent" && f.feld === "saldo" ? (
                <Liste
                  beschriftung="Art"
                  value={guthaben ? "guthaben" : "nachzahlung"}
                  onChange={(e) => setGuthaben(e.target.value === "guthaben")}
                  moeglichkeiten={[{ wert: "nachzahlung", text: "Nachzahlung" }, { wert: "guthaben", text: "Guthaben" }]}
                />
              ) : null}
              <Knopf groesse="klein" disabled={laeuft || eingabe === null} onClick={() => antworte("anders", eingabe)}>
                Speichern
              </Knopf>
            </div>
          ) : null}
        </div>
      )}
      {fehler ? <p className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
