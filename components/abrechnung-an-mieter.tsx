"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  api,
  ApiFehler,
  VERSANDWEGE,
  type Abrechnungsposition,
  type Ausgangsentwurf,
  type Ausgangsfassung,
  type Ausgangsreihe,
  type ErgebnisMietverhaeltnis,
  type Handlungsstand,
  type Versandweg,
} from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { Feld, Liste } from "./feld";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { Rueckfrage } from "./rueckfrage";
import { Statusmarke } from "./status";
import { IconAuge, IconAugeZu, IconBrief, IconHerunterladen, IconTeilen, VollDokument, VollHaken } from "./icons";
import { Sendemenue } from "./sendemenue";
import { AbrechnungBerichtigen } from "./abrechnung-berichtigen";
import { mailBetreff, mailText, mailtoAdresse } from "@/app/texte/abrechnung-per-mail";
import { zeichenFlaeche } from "./umsatzliste";

/* ===========================================================================
   Die Abrechnung an einen Mieter als PDF (ADR 0246, Issue #559).

   Je Mietverhaeltnis eine Zeile, in der Reihenfolge des Issues:
     1 Erzeugen - aus den Zahlen, die die Seite zeigt (ADR 0231). Fehlt
       etwas, nennt der Server alle Maengel auf einmal.
     2 Ansehen - das PDF so, wie es abgelegt ist, eingebettet.
     3 Freigeben - erst nach dem Ansehen, mit der Pruefsumme genau der Datei,
       die am Bildschirm stand (Regel 8). Gibt der Server sie frei, hat er
       auch das Ergebnis im Schritt "Bestaetigen" abgehakt.
     4 Herunterladen - erst nach der Freigabe, mit dem Namen vom Server.
     5 Versand eintragen - Tag und Weg. Verschickt wird vom Vermieter.
   Dazu die Hinweise des Servers (Frist), die nichts sperren, und die eine
   Nachfrage, ob eine freigegebene Fassung schon verschickt ist.

   Korrigiert wird, indem neu erzeugt und freigegeben wird; die vorige
   Fassung ist dann abgeloest. Abgeloeste stehen klein darunter, zum Ansehen.

   Die Pruefsumme rechnet hier niemand nach, um etwas zu entscheiden: sie ist
   der Fingerabdruck der Datei, die gezeigt wurde, und der Server vergleicht
   ihn mit der abgelegten. Das ist keine Zahl der Abrechnung.

   Im Produkt heisst das erzeugte PDF "Abrechnung" und seine Stufen
   "Fassung"; "Dokument" meint das hochgeladene (ADR 0145, ADR 0246).
   =========================================================================== */

const VERSANDWEG_WAHL: Record<Versandweg, string> = {
  post: "Post",
  email: "E-Mail",
  persoenlich: "Persönlich übergeben",
};

/* Heute als JJJJ-MM-TT, nach der Uhr des Geraets: der Vorschlag fuer den
   Versandtag. Der Server prueft, dass er nicht in der Zukunft liegt. */
const heute = () => new Date().toLocaleDateString("sv-SE");

/* Der Fingerabdruck der gezeigten Datei, wie der Server ihn bildet (SHA-256,
   klein in Hex). */
async function pruefsummeVon(datei: Blob): Promise<string> {
  const roh = await crypto.subtle.digest("SHA-256", await datei.arrayBuffer());
  return [...new Uint8Array(roh)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

type Ansicht = { fassungId: string; url: string; dateiname: string; pruefsumme: string };

/** Ob die Abrechnung an diesen Mieter fertig ist: eine geltende Fassung und
 *  kein Entwurf daneben. Eine Regel fuer die Zeile und „Alle neu erstellen“,
 *  das fertige ueberspringt (Lasse, 2026-10-19). */
export function abrechnungFertig(reihe: Pick<Ausgangsreihe, "entwurf" | "fassungen"> | null): boolean {
  return reihe !== null && reihe.entwurf === null && reihe.fassungen.some((f) => f.zustand !== "ersetzt");
}

/* Die Zeile eines Mietverhaeltnisses. `reihe` ist null, solange es weder
   Entwurf noch Fassung gibt. */
/* Die Maengel beim Erzeugen, je mit ihrer Art (ADR 0316): vom Server in
   `daten.maengel_mit_art`, sonst am Satz erkannt wie bis zum 2026-10-07.
   `nicht_druckbar` hat keinen Weg; der Satz nennt die Zeichen. */
export type Mangelart = "profil_fehlt" | "kein_zahlungskonto" | "kein_mieter" | "anschrift_nach_auszug" | "nicht_druckbar" | null;
export function maengelMitArt(fehler: unknown, maengel: readonly string[]): { art: Mangelart; satz: string }[] {
  const vomServer = fehler instanceof ApiFehler
    ? (fehler.daten as { maengel_mit_art?: { art: string; satz: string }[] } | undefined)?.maengel_mit_art
    : undefined;
  const bekannt = (a: string): Mangelart =>
    a === "profil_fehlt" || a === "kein_zahlungskonto" || a === "kein_mieter" || a === "anschrift_nach_auszug" || a === "nicht_druckbar" ? a : null;
  if (vomServer && vomServer.length > 0) return vomServer.map((m) => ({ art: bekannt(m.art), satz: m.satz }));
  return maengel.map((satz) => ({
    satz,
    art: satz.includes("Konto für Zahlungen") ? "kein_zahlungskonto"
      : satz.includes("Ihr Profil fehlt") ? "profil_fehlt"
        : satz.includes("kein Mieter mit Namen") ? "kein_mieter"
          : satz.includes("Anschrift nach dem Auszug") ? "anschrift_nach_auszug"
            : null,
  }));
}

export function AbrechnungAnMieter({
  m,
  reihe,
  stand,
  onGeaendert,
  onStandGeaendert,
  zeitraumLaeuft = false,
  alleErzeugen = 0,
  empfaenger = null,
  absender = null,
  zeitraum = null,
  kontoOffen = false,
  berichtigung = null,
}: {
  m: ErgebnisMietverhaeltnis;
  reihe: Ausgangsreihe | null;
  /* Der Abdruck der Zahlen auf der Seite; ohne ihn wird nichts erzeugt. */
  stand: Handlungsstand | null;
  /* Etwas ist erzeugt, freigegeben oder eingetragen: die Liste neu lesen. */
  onGeaendert: () => Promise<void>;
  /* Die Zahlen haben sich geaendert: die Seite rechnet neu. */
  onStandGeaendert: () => Promise<void>;
  /* Der Abrechnungszeitraum laeuft noch (`zeitraum_beendet` falsch): vor der
     Freigabe eine Rueckfrage (Issue #964). */
  zeitraumLaeuft?: boolean;
  /* „Alle neu erzeugen“ auf der Seite (#1194): steigt die Zahl, erzeugt
     diese Zeile neu, wie mit ihrem eigenen Knopf. Die Zeilen laufen
     gleichzeitig; den Zusammenstoss loest der Server. */
  alleErzeugen?: number;
  /* Fuer „Per E-Mail“ (#1349): der Hauptmieter mit Adresse, die Einheit,
     der Name des Vermieters fuer den Gruss und der Abrechnungszeitraum. Ohne
     Adresse steht der Weg nicht im Menue. */
  empfaenger?: { name: string; email: string | null; einheit: string } | null;
  absender?: string | null;
  zeitraum?: { von: string; bis: string } | null;
  /* Ueber der Liste steht die Frage nach dem Bankkonto (ADR 0369, Punkt 4;
     Nico, 2026-11-05: einmal je Bankkonto, nicht je Mieter). Bis sie
     beantwortet ist, wartet „Abrechnung erstellen“, und der Mangel steht
     nicht noch einmal rot an der Zeile. */
  kontoOffen?: boolean;
  /* Fuer „Berichtigen“ (Nico, 2026-11-05): woran eine Angabe gespeichert
     wird. Ohne sie steht der Weg nicht da. */
  berichtigung?: { abrechnungId: string; objektId: string | null; positionen: Abrechnungsposition[] } | null;
}) {
  /* Das Objekt aus der Kennung der Abrechnung (`objekt:jahr`), fuer den Weg
     zu den Mietverhaeltnissen. */
  const { id: abrechnungRoh } = useParams<{ id?: string }>();
  const objektId = abrechnungRoh ? decodeURIComponent(abrechnungRoh).split(":")[0] ?? null : null;
  const [laeuft, setLaeuft] = useState<string | null>(null);
  /* Die frueheren Fassungen eingeklappt (#1170). */
  const [fruehereOffen, setFruehereOffen] = useState(false);
  const [berichtigen, setBerichtigen] = useState(false);
  const [fehler, setFehler] = useState<ApiFehler | string | null>(null);
  const [hinweise, setHinweise] = useState<string[]>([]);
  /* Wie viele ohne Klick uebernommene Rechnungen die Freigabe als geprueft
     vermerkt hat; nur beim ersten freigegebenen PDF ueber null (#793, #965). */
  const [rechnungenGeprueft, setRechnungenGeprueft] = useState(0);
  const [offenOb, setOffenOb] = useState<Ausgangsentwurf["offen_ob_versendet"]>(null);
  const [ansicht, setAnsicht] = useState<Ansicht | null>(null);
  const [anschriftOffen, setAnschriftOffen] = useState(false);
  const [anschrift, setAnschrift] = useState({ strasse: "", ort: "" });
  /* Der Ausweg "an die bisherige Anschrift" (ADR 0316, #797): erst ein
     kurzer Hinweis, dann gespeichert. `ohneEnde`: gespeichert, obwohl das
     Mietverhaeltnis kein Ende hat; dann eine Warnung, keine Absage. */
  const [bisherigeFragt, setBisherigeFragt] = useState(false);
  const [ohneEnde, setOhneEnde] = useState(false);
  /* Nach dem Erzeugen eine Pille „Neu erstellt“, bis zur Freigabe (#1194). */
  const [neuErstellt, setNeuErstellt] = useState(false);
  /* Das PDF der eben erzeugten Fassung, im Hintergrund geholt (#1194). */
  const vorgeladen = useRef<{ fassungId: string; datei: Blob; dateiname: string; pruefsumme: string } | null>(null);
  /* Der Versand, fuer welche Fassung er gerade eingetragen wird: die
     geltende, oder die aus der Nachfrage. */
  const [versand, setVersand] = useState<{ fassungId: string; tag: string; weg: Versandweg | ""; danachErzeugen: boolean } | null>(null);

  /* Die Datei liegt als Blob-Adresse im Speicher des Browsers; sie wird
     freigegeben, sobald sie nicht mehr gezeigt wird. */
  useEffect(() => {
    if (!ansicht) return;
    return () => URL.revokeObjectURL(ansicht.url);
  }, [ansicht]);

  const entwurf = reihe?.entwurf ?? null;
  const geltend = reihe?.fassungen.find((f) => f.zustand !== "ersetzt") ?? null;
  const abgeloest = reihe?.fassungen.filter((f) => f.zustand === "ersetzt") ?? [];
  const maengel = fehler instanceof ApiFehler ? (fehler.maengel ?? []) : [];
  /* Ist das Bankkonto oben gefragt, steht der Mangel nicht noch einmal rot
     an der Zeile. */
  const mangelliste = maengelMitArt(fehler, maengel).filter((e) => !(kontoOffen && e.art === "kein_zahlungskonto"));

  async function tue<T>(was: string, schritt: () => Promise<T>): Promise<T | undefined> {
    setLaeuft(was);
    setFehler(null);
    try {
      return await schritt();
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f : "Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.");
      /* Gesetzt ist nichts. Neu rechnen und neu lesen; der Vermieter
         entscheidet danach noch einmal (ADR 0231). Nie von selbst wiederholen. */
      if (f instanceof ApiFehler && f.code === "stand_geaendert") {
        setAnsicht(null);
        await onStandGeaendert();
        await onGeaendert();
      }
      return undefined;
    } finally {
      setLaeuft(null);
    }
  }

  async function erzeugen() {
    if (!stand) return;
    const e = await tue("erzeugen", () => api().abrechnungsdokumentErzeugen(m.mietverhaeltnisId, stand));
    if (!e) return;
    setAnsicht(null);
    setHinweise(e.hinweise);
    setOffenOb(e.offen_ob_versendet);
    setNeuErstellt(true);
    /* Das PDF gleich im Hintergrund holen (#1194): „Ansehen“ zeigt es dann
       ohne Warten. Scheitert es, laedt „Ansehen“ wie bisher selbst. */
    vorgeladen.current = null;
    const id = e.fassung.id;
    void (async () => {
      try {
        const geladen = await api().ausgangsfassungLaden(id);
        vorgeladen.current = { fassungId: id, ...geladen, pruefsumme: await pruefsummeVon(geladen.datei) };
      } catch {
        /* still: „Ansehen“ laedt selbst */
      }
    })();
    await onGeaendert();
  }

  /* Von der Seite angestossen (#1194). Ueber eine Referenz, damit nur ein
     neuer Auftrag ausloest und nicht jede neue Fassung von `erzeugen`. */
  const erzeugenRef = useRef(erzeugen);
  const laeuftRef = useRef(laeuft);
  const fertigRef = useRef(false);
  useEffect(() => { erzeugenRef.current = erzeugen; laeuftRef.current = laeuft; fertigRef.current = fertig; });
  const letzterAuftrag = useRef(alleErzeugen);
  useEffect(() => {
    if (alleErzeugen === letzterAuftrag.current) return;
    letzterAuftrag.current = alleErzeugen;
    /* Laeuft in dieser Zeile schon etwas, erzeugt sie nicht ein zweites Mal. */
    if (laeuftRef.current !== null) return;
    /* Eine fertige Abrechnung bleibt, wie sie ist (Lasse, 2026-10-19): eine
       Berichtigung ist eine Handlung je Mieter ueber den eigenen Knopf. */
    if (fertigRef.current) return;
    void erzeugenRef.current();
  }, [alleErzeugen]);

  async function ansehen(f: Ausgangsfassung) {
    setBerichtigen(false);
    if (ansicht?.fassungId === f.id) {
      setAnsicht(null);
      return;
    }
    const d = await tue(`ansehen:${f.id}`, async () => {
      const schon = vorgeladen.current;
      /* Nur, wenn es noch dieselbe Datei ist: beim Neuerstellen bleibt die
         Kennung des Entwurfs gleich (Durchsicht vom 2026-10-19). */
      if (schon && schon.fassungId === f.id && schon.pruefsumme === f.pruefsumme) return schon;
      const geladen = await api().ausgangsfassungLaden(f.id);
      return { ...geladen, pruefsumme: await pruefsummeVon(geladen.datei) };
    });
    if (!d) return;
    setAnsicht({ fassungId: f.id, url: URL.createObjectURL(d.datei), dateiname: d.dateiname, pruefsumme: d.pruefsumme });
  }

  /* Vorzeitig exportieren (Issue #964, Lasse 2026-10-10: „mit einem Popup
     warnen, wenn man auf Exportieren drückt“). Erzeugen und ansehen geht
     ohne Frage; erst die Freigabe macht das Dokument an den Mieter, und die
     will er bei laufendem Zeitraum ausdruecklich. Der Server sperrt nichts. */
  const [vorzeitigFragt, setVorzeitigFragt] = useState(false);
  function freigebenGefragt() {
    if (zeitraumLaeuft) setVorzeitigFragt(true);
    else void freigeben();
  }

  async function freigeben() {
    setVorzeitigFragt(false);
    if (!entwurf || ansicht?.fassungId !== entwurf.id) return;
    const pruefsumme = ansicht.pruefsumme;
    const a = await tue("freigeben", () => api().ausgangsfassungFreigeben(entwurf.id, pruefsumme));
    if (!a) return;
    setAnsicht(null);
    setNeuErstellt(false);
    setHinweise(a.hinweise);
    setRechnungenGeprueft(a.rechnungen_geprueft?.length ?? 0);
    await onStandGeaendert();
    await onGeaendert();
  }

  async function herunterladen(f: Ausgangsfassung) {
    const d = await tue(`laden:${f.id}`, () => api().ausgangsfassungLaden(f.id));
    if (!d) return;
    speichereDatei(d);
  }

  function speichereDatei(d: { datei: Blob; dateiname: string }) {
    const url = URL.createObjectURL(d.datei);
    const a = document.createElement("a");
    a.href = url;
    a.download = d.dateiname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* Per E-Mail (#1349): wo das Geraet Dateien teilen kann (Mac, Handy), mit
     dem PDF angehaengt; der Empfaenger steht dann im Text, „Teilen“ kennt
     keinen. Sonst das Mailprogramm mit Empfaenger, Betreff und Text, und das
     PDF zum Anhaengen heruntergeladen: ein Link kann keinen Anhang mitgeben.
     Kein Abruflink, keine Bitte um Bestaetigung (Lasse, 2026-10-24). Den
     Versand traegt der Vermieter danach selbst ein. */
  /* Das PDF fuer „Per E-Mail“, geholt beim Oeffnen des Menues: „Teilen“ geht
     in Safari nur direkt aus dem Klick, nicht nach dem Warten auf den Server
     (Pruefung, Runde 1). Liegt es noch nicht da, wird es geholt, und dann
     bleibt meist nur der Weg ueber das Mailprogramm. */
  const fuerMail = useRef<{ fassungId: string; datei: Blob; dateiname: string } | null>(null);
  /* Ob das Geraet ein PDF teilen kann; erst im Browser bekannt. */
  /* Ob das Geraet ein PDF teilen kann; gefragt beim Oeffnen des Menues,
     weil es erst im Browser bekannt ist. */
  const [kannTeilen, setKannTeilen] = useState(false);
  function teilenPruefen() {
    try {
      setKannTeilen(typeof navigator.canShare === "function"
        && navigator.canShare({ files: [new File([""], "abrechnung.pdf", { type: "application/pdf" })] }));
    } catch {
      setKannTeilen(false);
    }
  }
  function mailPdfVorholen(f: Ausgangsfassung) {
    if (fuerMail.current?.fassungId === f.id) return;
    api().ausgangsfassungLaden(f.id)
      .then((d) => { fuerMail.current = { fassungId: f.id, datei: d.datei, dateiname: d.dateiname }; })
      .catch(() => {});
  }

  async function perMail(f: Ausgangsfassung) {
    if (!empfaenger?.email || !zeitraum) return;
    const da = fuerMail.current?.fassungId === f.id ? fuerMail.current : null;
    const d = da ?? await tue(`laden:${f.id}`, () => api().ausgangsfassungLaden(f.id));
    if (!d) return;
    const betreff = mailBetreff(zeitraum, empfaenger.einheit);
    const text = mailText({ mieter: empfaenger.name, zeitraum, absender });
    const datei = new File([d.datei], d.dateiname, { type: d.datei.type || "application/pdf" });
    if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [datei] })) {
      try {
        await navigator.share({ files: [datei], title: betreff, text: `An: ${empfaenger.email}\n\n${text}` });
        return;
      } catch (e) {
        /* Abgebrochen: nichts weiter. Sonst (etwa ohne Klick zu spaet) wie
           ohne „Teilen“. */
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    speichereDatei(d);
    const a = document.createElement("a");
    a.href = mailtoAdresse(empfaenger.email, betreff, text);
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* Teilen ueber das Geraet (Nico, 2026-11-05): WhatsApp, Nachrichten,
     AirDrop. Ein Link nach WhatsApp nimmt keine Datei mit; mit dem PDF geht
     es nur ueber das Teilen-Fenster. Ohne es ist der Eintrag gesperrt. */
  async function teilen(f: Ausgangsfassung) {
    const da = fuerMail.current?.fassungId === f.id ? fuerMail.current : null;
    const d = da ?? await tue(`laden:${f.id}`, () => api().ausgangsfassungLaden(f.id));
    if (!d) return;
    const datei = new File([d.datei], d.dateiname, { type: d.datei.type || "application/pdf" });
    try {
      await navigator.share({ files: [datei], title: d.dateiname });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setFehler("Das Teilen-Fenster ließ sich nicht öffnen. Laden Sie das PDF herunter und schicken Sie es von dort.");
    }
  }

  async function versandEintragen() {
    if (!versand || !versand.tag) return;
    const { fassungId, tag, weg, danachErzeugen } = versand;
    /* Der Weg ist freiwillig, das Datum Pflicht (#1571, ADR 0494). Die leere
       Wahl geht als null an den Server; "" lehnt er als ungeformt ab. */
    const f = await tue("versand", () => api().ausgangsfassungVersendet(fassungId, { versendet_am: tag, versandweg: weg || null }));
    if (!f) return;
    setVersand(null);
    setOffenOb(null);
    await onGeaendert();
    /* Nach der Nachfrage: neu erzeugen, damit der Satz "ersetzt unsere
       Abrechnung vom ..." auf die neue Fassung kommt. */
    if (danachErzeugen) await erzeugen();
  }

  async function anBisherigeAnschrift() {
    const r = await tue("anschrift", () => api().anschriftNachAuszugWohnung(m.mietverhaeltnisId, true));
    if (r === undefined) return;
    setOhneEnde(r.ohne_ende);
    setBisherigeFragt(false);
    setAnschriftOffen(false);
    await erzeugen();
  }

  async function anschriftSpeichern() {
    const text = [anschrift.strasse.trim(), anschrift.ort.trim()].filter(Boolean).join("\n");
    const gespeichert = await tue("anschrift", () => api().anschriftNachAuszugSetzen(m.mietverhaeltnisId, text || null));
    if (gespeichert === undefined) return;
    setAnschriftOffen(false);
    await erzeugen();
  }

  const nachzahlung = m.ergebnisCent > 0;
  const fertig = abrechnungFertig(reihe);
  /* Keine Fassung nur mit ihrer Nummer (#1170): „Fassung 2“ sagte nicht,
     welche gemeint ist. Benannt wird mit dem Tag der Freigabe. */
  const freigegebenAm = (f: Ausgangsfassung) => datum((f.freigegeben_am ?? f.erstellt_am).slice(0, 10));
  /* Unter dem Titel steht nur noch „noch nicht erstellt“ (Nico, 2026-11-05:
     „die Unterschrift Freigeben am... kann alles weg“, danach auch „Entwurf
     vom …, nicht freigegeben“). Ob fertig, sagt das Zeichen links: gruener
     Haken, wenn freigegeben, sonst ein Dokument; was zu tun ist, sagt der
     Knopf. Das Dokument ist gelb, solange nichts erstellt ist, und
     dunkelblau, sobald ein Entwurf da ist (Nico, 2026-11-10: „nach dem
     erstellen sind die icons immernoch gelb“). */
  const zustandText = !entwurf && !geltend ? "noch nicht erstellt" : null;
  /* Ist eine alte Fassung offen, steht das ueber ihr (#1170). */
  const alteOffen = ansicht ? abgeloest.find((f) => f.id === ansicht.fassungId) ?? null : null;

  return (
    <li>
      {vorzeitigFragt ? (
        <Rueckfrage
          titel="Das Abrechnungsjahr läuft noch"
          satz="Wenn Sie die Abrechnung jetzt erstellen, sind womöglich noch nicht alle Kosten enthalten. Sind Sie sicher, dass Sie die Abrechnung vorzeitig exportieren möchten?"
          jaText="Ja, Abrechnung exportieren"
          zurueckText="Nein, warten"
          fokusAufZurueck
          onJa={() => void freigeben()}
          onZurueck={() => setVorzeitigFragt(false)}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-x-a3 gap-y-a2 rounded-[16px] px-a2 py-[10px] min-h-[64px] desktop:flex-nowrap">
        <span
          aria-hidden="true"
          className={"grid size-[40px] shrink-0 place-items-center rounded-full " + (fertig ? zeichenFlaeche.gruen : entwurf ? zeichenFlaeche.blau : zeichenFlaeche.gelb)}
        >
          {fertig ? <VollHaken groesse={20} /> : <VollDokument groesse={20} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium">
            Abrechnung für {m.bezeichnung}
            {/* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */}
            {neuErstellt && entwurf ? <Statusmarke art="erfolg" className="ml-a2 align-middle">Neu erstellt</Statusmarke> : null}
          </span>
          {zustandText ? <span className="block text-klein text-taupe">{zustandText}</span> : null}
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-klein text-text/55">{nachzahlung ? "Nachzahlung" : "Guthaben"}</span>
          <span className="block zahlen font-semibold">{betragEur(Math.abs(m.ergebnisCent))}</span>
        </span>
      </div>

      <div className="mb-a2 ml-[64px] mr-a2 flex flex-col gap-a3">
        {/* --- Was als Naechstes zu tun ist --------------------------------- */}
        <div className="flex flex-wrap items-center gap-a3">
          {entwurf ? (
            <>
              {/* Nach dem Erstellen nur „Ansehen“; Freigeben und Neu erstellen
                  stehen am Dokument selbst, unter dem PDF (Nico,
                  2026-11-05: „da sollte nur ansehen stehen und dann im
                  dokument kann man prüfen und freigeben oder neu
                  erstellen“). */}
              <Knopf art={ansicht?.fassungId === entwurf.id ? "still" : offenOb || versand ? "sekundaer" : "primaer"} groesse="klein" onClick={() => ansehen(entwurf)} disabled={laeuft !== null}>
                <IconAuge groesse={16} />
                {laeuft === `ansehen:${entwurf.id}` ? "Wird geladen …" : ansicht?.fassungId === entwurf.id ? "Ausblenden" : "Ansehen"}
              </Knopf>
              {/* Die freigegebene bleibt sichtbar, bis der Entwurf freigegeben
                  ist (ADR 0243); bis zum 2026-11-05 stand sie nur im Text, und
                  sie schien nach „Berichtigte Abrechnung erstellen“
                  verschwunden (Nico). */}
              {geltend ? (
                /* Der Satz selbst oeffnet sie, ohne „· Ansehen“ dahinter (Nico,
                   2026-11-05: weniger Text ist besser). */
                <Textknopf onClick={() => ansehen(geltend)} disabled={laeuft !== null} aria-expanded={ansicht?.fassungId === geltend.id} kompakt className="text-klein">
                  Es gilt die Abrechnung vom {freigegebenAm(geltend)}
                </Textknopf>
              ) : null}
            </>
          ) : geltend ? (
            <>
              {/* „Ansehen“ als Knopf mit Wort, gleich hoch wie „Senden“
                  daneben (Nico, 2026-11-05: Auge allein und Senden sahen
                  „komisch“ aus). Die Wege nach draussen hinter „Senden“
                  (#1349, Fassung B). */}
              <Knopf art="sekundaer" groesse="klein" onClick={() => ansehen(geltend)} disabled={laeuft !== null}>
                {ansicht?.fassungId === geltend.id ? <IconAugeZu groesse={16} /> : <IconAuge groesse={16} />}
                {laeuft === `ansehen:${geltend.id}` ? "Wird geladen …" : ansicht?.fassungId === geltend.id ? "Ausblenden" : "Ansehen"}
              </Knopf>
              <Sendemenue
                text={laeuft === `laden:${geltend.id}` ? "Wird geladen …" : "Senden"}
                /* Nicht gesperrt, solange nur das PDF geladen wird: ein
                   gesperrter Knopf verliert den Fokus, und wer mit der
                   Tastatur arbeitet, stuende danach am Seitenanfang
                   (Pruefung, Runde 1). Ein zweiter Klick waehrenddessen holt
                   dasselbe PDF noch einmal, mehr nicht. */
                disabled={laeuft !== null && laeuft !== `laden:${geltend.id}`}
                onOeffnen={() => { teilenPruefen(); mailPdfVorholen(geltend); }}
                eintraege={[
                  {
                    text: "Per E-Mail",
                    zeichen: <IconBrief groesse={16} />,
                    gesperrt: !empfaenger?.email ? "Die E-Mail-Adresse des Mieters fehlt." : !zeitraum ? "Der Zeitraum der Abrechnung fehlt." : undefined,
                    onWaehlen: () => void perMail(geltend),
                  },
                  {
                    text: "Teilen",
                    zeichen: <IconTeilen groesse={16} />,
                    gesperrt: kannTeilen ? undefined : "Dieser Browser kann keine Dateien teilen. Laden Sie das PDF herunter und schicken Sie es von dort.",
                    onWaehlen: () => void teilen(geltend),
                  },
                  { text: "Als PDF herunterladen", zeichen: <IconHerunterladen groesse={16} />, onWaehlen: () => void herunterladen(geltend) },
                  ...(geltend.zustand === "geprueft" && versand?.fassungId !== geltend.id
                    ? [{ text: "Versand eintragen", getrennt: true, onWaehlen: () => setVersand({ fassungId: geltend.id, tag: heute(), weg: "", danachErzeugen: false }) }]
                    : []),
                ]}
              />
              {/* Seit dem 2026-11-05 nur Ansehen und Senden (Nico: „so viele
                  buttons und text“). Ohne E-Mail-Adresse ist „Per E-Mail“ im
                  Menue gesperrt und sagt beim Drueberfahren warum, statt
                  eines Satzes hier; „Berichtigte Abrechnung erstellen“ steht
                  unter dem geoeffneten PDF. */}
            </>
          ) : (
            <Knopf
              art="primaer"
              groesse="klein"
              onClick={erzeugen}
              disabled={laeuft !== null || !stand || kontoOffen}
              title={kontoOffen ? "Erst das Bankkonto oben bestätigen" : undefined}
            >
              {laeuft === "erzeugen" ? "Wird erstellt …" : "Abrechnung erstellen"}
            </Knopf>
          )}
        </div>

        {/* --- Das PDF, eingebettet ----------------------------------------- */}
        {/* Beim Entwurf ohne die Leiste des PDF-Betrachters und ohne neuen
            Tab: beide bieten Herunterladen und Drucken an, und das gehoert
            nach der Freigabe (Issue #559, Punkt 4). Verhindern laesst es sich
            von hier aus nicht ganz; `#toolbar=0` beachten nicht alle
            Browser. */}
        {ansicht && berichtigen && berichtigung && (ansicht.fassungId === entwurf?.id || ansicht.fassungId === geltend?.id) ? (
          <AbrechnungBerichtigen
            abrechnungId={berichtigung.abrechnungId}
            objektId={berichtigung.objektId}
            positionen={berichtigung.positionen}
            m={m}
            pdfUrl={ansicht.url}
            absender={absender}
            /* Wortlaut von Lasse fuer die freigegebene (#642, ADR 0282). */
            erstellenText={laeuft === "erzeugen" ? "Wird erstellt …" : entwurf ? "Neu erstellen" : "Berichtigte Abrechnung erstellen"}
            erstellenGesperrt={laeuft !== null || !stand}
            onErstellen={() => { setBerichtigen(false); void erzeugen(); }}
            onGeaendert={async () => { await onStandGeaendert(); await onGeaendert(); }}
            onSchliessen={() => setBerichtigen(false)}
          />
        ) : ansicht ? (
          <div className="flex flex-col gap-a2">
            {alteOffen ? (
              <Hinweis art="pruefen" titel="Abgelöst, gilt nicht mehr">
                Erstellt am {datum(alteOffen.erstellt_am.slice(0, 10))}. Es gilt {geltend ? `die Fassung vom ${freigegebenAm(geltend)}` : "eine neuere Fassung"}.
              </Hinweis>
            ) : null}
            <iframe
              src={ansicht.fassungId === entwurf?.id ? `${ansicht.url}#toolbar=0` : ansicht.url}
              title={`Abrechnung für ${m.bezeichnung}`}
              className="h-[70vh] w-full rounded-[12px] border border-beige-32 bg-grund"
            />
            {entwurf && ansicht.fassungId === entwurf.id ? (
              <div className="flex flex-wrap items-center gap-a3">
                <Knopf
                  /* Solange die Frage zum Versand offen ist oder der Versand
                     eingetragen wird, traegt dort der Hauptknopf; ein zweiter
                     zugleich waere ein Fehler (ADR 0449, Pruefung). */
                  art={offenOb || versand ? "sekundaer" : "primaer"}
                  groesse="klein"
                  onClick={freigebenGefragt}
                  /* Erst die Frage zum Versand beantworten (Nico am 2026-10-30):
                     sonst naennte die freigegebene Fassung eine schon
                     zugestellte nicht als ersetzt. */
                  disabled={laeuft !== null || Boolean(offenOb) || Boolean(versand)}
                  title={offenOb || versand ? "Erst die Frage zum Versand beantworten" : undefined}
                >
                  {laeuft === "freigeben" ? "Wird freigegeben …" : "Freigeben"}
                </Knopf>
                {/* Statt „Neu erstellen“, das aus denselben Angaben dasselbe PDF
                    machte (Nico, 2026-11-05). */}
                {berichtigung ? (
                  <span className="text-klein text-text/60">
                    Etwas falsch?{" "}
                    <Textknopf onClick={() => setBerichtigen(true)} disabled={laeuft !== null} kompakt className="text-klein">
                      Berichtigen
                    </Textknopf>
                  </span>
                ) : null}
              </div>
            ) : null}
            {/* Unter einer freigegebenen oder alten Fassung: links Berichtigen,
                rechts die frueheren Fassungen (Nico, 2026-11-05; bis dahin
                stand „Frühere Fassungen“ unter der Zeile). Berichtigen am
                Dokument selbst, wie Freigeben am Entwurf; Wortlaut von Lasse
                (#642, ADR 0282). */}
            {ansicht.fassungId !== entwurf?.id ? (
              <div className="flex flex-col gap-a1 text-klein">
                <div className="flex flex-wrap items-center justify-between gap-x-a3 gap-y-a1">
                  {!entwurf && geltend && ansicht.fassungId === geltend.id && berichtigung ? (
                    <span className="text-text/60">
                      Etwas falsch?{" "}
                      <Textknopf onClick={() => setBerichtigen(true)} disabled={laeuft !== null} kompakt className="text-klein">
                        Berichtigen
                      </Textknopf>
                    </span>
                  ) : <span />}
                  {abgeloest.length > 0 ? (
                    <Textknopf onClick={() => setFruehereOffen((x) => !x)} aria-expanded={fruehereOffen} kompakt className="text-klein">
                      {fruehereOffen ? "▾" : "▸"} Frühere Fassungen ({abgeloest.length})
                    </Textknopf>
                  ) : null}
                </div>
                {abgeloest.length > 0 && fruehereOffen ? (
                  <ul className="flex flex-col gap-a1 self-end border-l border-beige-32 pl-a3 text-text/60">
                    {abgeloest.map((f) => (
                      <li key={f.id} className="flex flex-wrap items-center gap-x-a3">
                        <span>
                          Erstellt am {datum(f.erstellt_am.slice(0, 10))}
                          {f.freigegeben_am ? `, freigegeben am ${datum(f.freigegeben_am.slice(0, 10))}` : ""}
                          {f.versendet_am ? `, verschickt am ${datum(f.versendet_am)}` : ""}
                        </span>
                        <Textknopf onClick={() => ansehen(f)} disabled={laeuft !== null} kompakt className="text-klein">
                          {ansicht.fassungId === f.id ? "Ausblenden" : "Alte Fassung ansehen"}
                        </Textknopf>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {ansicht.fassungId !== entwurf?.id ? (
              <a href={ansicht.url} target="_blank" rel="noreferrer" className="self-start text-klein text-navy hover:underline">
                In neuem Tab öffnen
              </a>
            ) : null}
          </div>
        ) : null}

        {/* --- Versand ------------------------------------------------------- */}
        {versand ? (
          <div className="grid gap-a3 rounded-[16px] bg-beige-08 px-a3 py-a3 tablet:grid-cols-[1fr_1fr_auto] tablet:items-end">
            <Feld
              beschriftung="Verschickt am"
              type="date"
              pflicht
              max={heute()}
              value={versand.tag}
              onChange={(e) => setVersand({ ...versand, tag: e.target.value })}
            />
            <Liste
              beschriftung="Wie"
              moeglichkeiten={[{ wert: "", text: "Weg wählen" }, ...VERSANDWEGE.map((w) => ({ wert: w, text: VERSANDWEG_WAHL[w] }))]}
              value={versand.weg}
              onChange={(e) => setVersand({ ...versand, weg: e.target.value as Versandweg | "" })}
            />
            <div className="flex gap-a2">
              <Knopf art="still" groesse="klein" onClick={() => setVersand(null)} disabled={laeuft !== null}>
                Abbrechen
              </Knopf>
              <Knopf art="primaer" groesse="klein" onClick={versandEintragen} disabled={laeuft !== null || !versand.tag}>
                {laeuft === "versand" ? "Wird eingetragen …" : "Eintragen"}
              </Knopf>
            </div>
          </div>
        ) : null}

        {/* --- Nachfrage: ist die vorige Fassung schon beim Mieter? ----------- */}
        {offenOb && !versand ? (
          <Hinweis
            art="pruefen"
            titel={`Die Abrechnung vom ${datum(offenOb.datum || null)} ist freigegeben, ihr Versand aber nicht eingetragen – haben Sie sie schon verschickt?`}
          >
            {/* Ein Satz, der sagt, wovon die Rede ist, ohne „Fassung N“
                (#1194, Notiz 27 und Sollwert 6; #1170). Bis zum 2026-11-02
                stand hier die Frage allein und darunter „War sie schon beim
                Mieter, nennt die neue Abrechnung sie als ersetzt.“ */}
            {/* Nach der Knopfregel (ADR 0449, #1169): „Nein“ ist die
                haeufigere Antwort und der Hauptknopf, links (Lasse, Notiz
                36). Versand eintragen ist eine bewusste Entscheidung: die
                Frage steht fest an ihrer Stelle und rueckt nicht an die Maus. */}
            <div className="mt-a2 flex flex-wrap gap-a3">
              <Knopf art="primaer" groesse="klein" onClick={() => setOffenOb(null)}>
                Nein
              </Knopf>
              <Knopf
                art="sekundaer"
                groesse="klein"
                onClick={() => setVersand({ fassungId: offenOb.fassung_id, tag: heute(), weg: "", danachErzeugen: true })}
              >
                Ja, Versand eintragen
              </Knopf>
            </div>
          </Hinweis>
        ) : null}

        {/* --- Was fehlt ------------------------------------------------------ */}
        {fehler && (maengel.length === 0 || mangelliste.length > 0) ? (
          <Hinweis art="fehler" titel={maengel.length > 0 ? "So lässt sich die Abrechnung noch nicht erstellen" : undefined}>
            {maengel.length > 0 ? (
              <>
                {/* Ein Weg je Mangel, direkt unter seinem Satz (Issue #796,
                    Notiz 36; ADR 0307). Seit ADR 0316 traegt jeder Mangel
                    eine Kennung vom Server (`maengel_mit_art`); ohne sie
                    (Nachbau, aelterer Stand) wird die Art wie bisher am
                    Satz erkannt. Bis zum 2026-10-06 standen unter jedem
                    Mangel alle vier Verweise. */}
                <ul className="flex flex-col gap-a2">
                  {mangelliste.map((e, i) => (
                    <li key={i} className="flex flex-col gap-a1">
                      <span>{e.satz}</span>
                      {e.art === "kein_zahlungskonto" ? (
                        <Textverweis rueckziel="hier" href="/einstellungen/zahlungskonto" className="self-start text-klein">
                          Konto für Zahlungen eintragen
                        </Textverweis>
                      ) : e.art === "profil_fehlt" ? (
                        <Textverweis rueckziel="hier" href="/einstellungen/konto" className="self-start text-klein">
                          Ihr Profil ergänzen
                        </Textverweis>
                      ) : e.art === "kein_mieter" && objektId ? (
                        <Textverweis rueckziel="hier" href={`/objekte/${encodeURIComponent(objektId)}/mietverhaeltnisse`} className="self-start text-klein">
                          Mieter eintragen
                        </Textverweis>
                      ) : e.art === "anschrift_nach_auszug" && !anschriftOffen ? (
                        /* Nur, wenn der Server den Auszug als Mangel nennt
                           (Issue #797): Ende vor dem Tag des Dokuments. */
                        <Textknopf onClick={() => setAnschriftOffen(true)} kompakt className="self-start text-klein">
                          Anschrift nach dem Auszug eintragen
                        </Textknopf>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : typeof fehler === "string" ? (
              fehler
            ) : (
              fehler.message
            )}
          </Hinweis>
        ) : null}

        {anschriftOffen ? (
          <div className="grid gap-a3 rounded-[16px] bg-beige-08 px-a3 py-a3 tablet:grid-cols-2">
            <p className="text-klein text-text/70 tablet:col-span-2">
              Wohin soll die Abrechnung an {m.bezeichnung} gehen, nachdem die Mieter ausgezogen sind? Die
              Anschrift gilt für alle Mieter dieses Mietverhältnisses.
            </p>
            <Feld
              beschriftung="Straße und Hausnummer"
              pflicht
              autoComplete="off"
              value={anschrift.strasse}
              onChange={(e) => setAnschrift({ ...anschrift, strasse: e.target.value })}
            />
            <Feld
              beschriftung="PLZ und Ort"
              pflicht
              autoComplete="off"
              value={anschrift.ort}
              onChange={(e) => setAnschrift({ ...anschrift, ort: e.target.value })}
            />
            {/* Der Ausweg, wenn die neue Anschrift unbekannt ist (ADR 0316,
                Punkt 3). Erst der Hinweis, dann gespeichert. */}
            {bisherigeFragt ? (
              <div className="einblenden flex flex-wrap items-center gap-a2 tablet:col-span-2" role="alert">
                <span className="text-klein text-taupe">
                  Sind die Mieter ausgezogen, erreicht sie die Abrechnung an der bisherigen Anschrift womöglich nicht.
                </span>
                <Knopf art="sekundaer" groesse="klein" onClick={anBisherigeAnschrift} disabled={laeuft !== null}>
                  {laeuft === "anschrift" ? "Wird gespeichert …" : "Trotzdem dorthin"}
                </Knopf>
                <Knopf art="still" groesse="klein" onClick={() => setBisherigeFragt(false)} disabled={laeuft !== null}>
                  Doch nicht
                </Knopf>
              </div>
            ) : null}
            <div className="flex flex-wrap justify-end gap-a2 tablet:col-span-2">
              <Knopf art="still" groesse="klein" onClick={() => setAnschriftOffen(false)} disabled={laeuft !== null}>
                Abbrechen
              </Knopf>
              {!bisherigeFragt ? (
                <Knopf art="sekundaer" groesse="klein" onClick={() => setBisherigeFragt(true)} disabled={laeuft !== null}>
                  An die bisherige Anschrift
                </Knopf>
              ) : null}
              <Knopf
                art="primaer"
                groesse="klein"
                onClick={anschriftSpeichern}
                disabled={laeuft !== null || !anschrift.strasse.trim() || !anschrift.ort.trim()}
              >
                {laeuft === "anschrift" ? "Wird gespeichert …" : "Speichern und erstellen"}
              </Knopf>
            </div>
          </div>
        ) : null}

        {/* Gespeichert, aber ohne Ende im Mietverhaeltnis (ADR 0316, Folgen):
            zur Kenntnis, es wirkt erst mit einem Ende. */}
        {ohneEnde ? (
          <Hinweis art="neutral">
            Gespeichert. Das Mietverhältnis hat kein Ende; die Wahl gilt erst, wenn eines eingetragen ist.
          </Hinweis>
        ) : null}

        {/* Zur Kenntnis (ADR 0307, Stufe 4): was die Freigabe mit erledigt hat. */}
        {rechnungenGeprueft > 0 ? (
          <Hinweis art="erfolg">
            {rechnungenGeprueft === 1
              ? "Eine klar gelesene Rechnung gilt damit als geprüft."
              : `${rechnungenGeprueft} klar gelesene Rechnungen gelten damit als geprüft.`}
          </Hinweis>
        ) : null}

        {/* --- Hinweise des Servers: sperren nichts --------------------------- */}
        {hinweise.map((h) => (
          <Hinweis key={h} art="pruefen">
            {h}
          </Hinweis>
        ))}

      </div>
    </li>
  );
}
