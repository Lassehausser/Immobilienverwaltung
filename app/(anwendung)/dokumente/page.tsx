"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { Liste, Kontrollkaestchen } from "@/components/feld";
import { Datentabelle, type Spalte } from "@/components/datentabelle";
import { Statusmarke } from "@/components/status";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { Hinweiskarte } from "@/components/umsatzliste";
import { leerSatz, istGefiltert } from "@/components/dokumente-leer-satz";
import { Archivliste } from "@/components/archivliste";
import { useNachZurueckholen } from "@/components/entfernt-hinweise";
import { useLeseTakt } from "@/components/lese-takt";
import { ObjektZurueck, warnungZumZuruecklegen, zeigtObjektZurueck } from "@/components/objekt-zurueck";
import { doppelmarkeText } from "@/components/doppelmarke";
import { duplikatSeite } from "@/components/duplikat";
import { HAKEN_GESPERRT_SATZ, hakenGesetzt, zahlungZumHaken } from "@/components/bezahlt-haken";
import { IconHaken, IconPfeilRechts, IconPlus, VollDokument } from "@/components/icons";
import {
  api,
  ApiFehler,
  BESTAETIGBARE_ARTEN,
  DOKUMENTART_TEXT,
  geltendeArt,
  kostenart,
  belegOffen,
  type Archiveinstufung,
  type Archiveintrag,
  type Beleg,
  type Dokumentart,
  type Objekt,
} from "@/app/anbindung";
import { dokumentstand, rechnungsstand, vertragZuPruefen, zuPruefen } from "@/components/dokumentstand";
import { fassungensaetze } from "@/app/texte/freigegebene-fassungen";
import { anzahl, betrag, betragEur, datum } from "@/app/anbindung/format";
import { objektWahltext } from "@/app/texte/objektwahl";
import { NochEinmalLesen } from "@/components/noch-einmal-lesen";
import { DokumentAblage } from "@/components/dokument-ablage";
import { artAenderbar, objektAenderbar, ZellenWahl } from "@/components/zelle-aendern";
import { ANKER } from "@/components/tour/anker";
import { useRundgangLaeuft } from "@/components/tour/laeuft";
import { RechnungOderDokument } from "@/components/handy";
import { ABLAGE_SATZ } from "@/app/texte/objekt-anlegen";

/* ===========================================================================
   Dokumente: alles, was abgelegt ist - und seit dem 2026-09-30 auch die
   Rechnungen, die bis dahin eine eigene Seite "Belege" hatten.

   Entscheidung des Projektinhabers vom 2026-09-30: Belege und Dokumente sind
   eine Seite, gefiltert wird oben. Beim Oeffnen stehen alle Dokumente da;
   `?art=rechnung` (etwa von "Alle Rechnungen" auf der Objektseite, oder
   /belege, das hierher weiterleitet) oeffnet gleich die Rechnungen.
   Bis dahin → ADR 0141: das Archiv neben der Rechnungsliste.

   Zwei Tabellen, je nach Schalter:
     Rechnungen   wie die fruehere Belege-Seite: Absender, Kostenarten, Stand
                  ("3 offen"), der Haken "bezahlt" (ADR 0070) und der Betrag
     sonst        das Archiv: abgelegt am, Name aus dem Gelesenen (ADR 0113),
                  Art, Objekt, Stand

   Ist noch keine Rechnung da, steht waehrend der Tour eine Beispielzeile in
   der Tabelle (Entscheidung vom 2026-09-10, tour/laeuft.ts). Seit dem
   2026-10-01 in der Ansicht "Alle", die man auch ohne Tour sieht; bis dahin
   schaltete die Tour auf "Rechnungen" um und sperrte die anderen Schalter, und
   wer sie hinter sich hatte, fand die erklaerten Spalten nicht wieder
   (ADR 0248).
   =========================================================================== */

/* "nicht-uebernommen" ist keine Art, sondern ein Stand: was vor der
   Abrechnung noch zu uebernehmen ist. Seit dem 2026-10-07 ein Schalter in der
   Reihe, daneben "zu prüfen" als Weg in die Sammelpruefung; bis dahin waren
   es zwei Saetze ueber der Liste (Wunsch von Nico, ADR 0307 Stufe 2: oben nur
   die Zahl). */
/* "zu-pruefen" ebenso, seit dem 2026-10-28 ein Filter wie die anderen:
   die offenen Rechnungen, darueber „Alle prüfen“ (Nico: „Ich will, dass
   wenn man auf zu prüfen klickt, die Liste automatisch nach den Dokumenten
   gefiltert ist. Dann kann man sich aussuchen, ob man alle macht oder nur
   eins.“). Bis dahin fuehrte die Zahl gleich in die Sammelpruefung (#793). */
/* Seit #1197 (Entwurf B, Nico am 2026-10-30) zwei Achsen statt einer Reihe:
   der Stand als Pille („Alle“, „Offen“), die Art als Auswahl rechts neben dem
   Objekt. „Offen“ fasst „zu prüfen“ und „nicht übernommen“ zusammen; beide
   alten Adressen (`?art=zu-pruefen`, `?art=nicht-uebernommen`) gelten weiter. */
type Schalter = "alle" | "rechnung" | Dokumentart | "ohne" | "archiv";
type Stand = "alle" | "offen";

const BEISPIEL_ID = "beispiel-rundgang";
const BEISPIEL_HINWEIS = "Beispiel, verschwindet nach der Tour";

/* Die Beispielzeile fuer die Tour. Sie traegt das Wort "Beispiel" in der
   Zeile selbst und wird nie gespeichert. Betrag als Cent-Ganzzahl (Regel 1).
   Ohne Objekt und ohne Kostenart, damit ihr Stand "offen" zeigt: den erklaert
   Schritt 7. */
const BEISPIELBELEG: Beleg = {
  id: BEISPIEL_ID,
  objekt_id: null,
  lieferant: "Stadtwerke",
  rechnungsnummer: "2026-0431",
  rechnungsdatum: "2026-03-01",
  zahlungsdatum: null,
  bruttobetrag_cent: 14280,
  notiz: null,
  vom_nutzer_geprueft: false,
  erstellt_am: "2026-03-01",
  name: "Rechnung 1",
  paket: null,
  original_dateiname: null,
  groesse_bytes: null,
  medientyp: null,
  status: "abgelegt",
  ocr_konfidenz: null,
  erklaerte_art: null,
  kostenbeleg: true,
  dokumentart: null,
  lesefehler: null,
  positionen: [],
};

/* `rechnungsstand`, `dokumentstand` und `vorDerAbrechnungZuPruefen` stehen
   seit dem 2026-10-14 in components/dokumentstand.ts (auch fuer die
   Duplikat-Seite). */

/* Eine Rechnung, an der noch etwas offen ist; dieselbe Zahl wie "3 offen"
   in ihrer Zeile. */
function rechnungOffen(b: Beleg): boolean {
  return b.kostenbeleg && belegOffen(b).length > 0;
}

/* Ein Duplikat an der Zeile (#1037, Notiz 26); wann und mit welchem Wort,
   sagt components/doppelmarke.ts (ADR 0365, Punkt 1). Die Marke ist der
   Verweis auf die Duplikat-Seite (ADR 0367, Punkt 1). Sie steht deshalb
   hinter dem Link der Zeile (`danach` an der Spalte), nicht darin. */
function Doppelmarke({ b }: { b: Beleg }) {
  const text = doppelmarkeText(b);
  return text ? (
    /* In derselben Zeile wie der Name (#1197), rechtsbuendig am Ende der
       Spalte (`danachRechts`, Nico 2026-10-30): alle Marken auf einer Hoehe. */
    <span className="inline-block shrink-0 align-middle">
      <Link
        href={duplikatSeite(b.id)}
        className="inline-block rounded-full no-underline hover:underline underline-offset-4 uebergang-bedien"
      >
        <Statusmarke art="pruefen">{text}</Statusmarke>
      </Link>
    </span>
  ) : null;
}

/* Gehoert ein Dokument unter die gewaehlte Art? */
function passtZu(b: Beleg, s: Schalter): boolean {
  if (s === "alle") return true;
  return schalterVon(b) === s;
}

/* Offen: eine Rechnung mit offenem Punkt, oder ein Dokument, das vor der
   Abrechnung noch zu uebernehmen ist (#1197, bis dahin zwei Schalter). */
function istOffen(b: Beleg): boolean {
  return rechnungOffen(b) || zuPruefen(b);
}

/* Die geltende Art, nicht die gelesene: nach „Art ändern“ steht die Wahl des
   Vermieters da (Nachpruefung #1609, 2026-11-11; bis dahin blieb hier
   „Mietvertrag“ stehen, auch nach dem Neuladen). */
function artText(b: Beleg): string {
  if (b.kostenbeleg) return "Rechnung";
  const art = geltendeArt(b);
  return art ? DOKUMENTART_TEXT[art] : "noch nicht gelesen";
}

/* Welcher Schalter ein Dokument traegt. Rechnungen gehen nach `kostenbeleg`,
   nicht nach der gelesenen Art: so fuehrt der Server sie (ADR 0078). */
function schalterVon(b: Beleg): Schalter {
  if (b.kostenbeleg) return "rechnung";
  return geltendeArt(b) ?? "ohne";
}

/* Die Adresse beim ersten Zeichnen lesen. Die Filter stehen erst nach dem
   Laden da, also nie im vorgerenderten Bild - ohne Suspense, die beim
   direkten Aufruf die Seite leer liess (2026-09-30, Belege). */
function ausAdresse(name: string): string {
  return typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get(name) ?? "");
}

/* „Alle … prüfen“: am Handy so hoch wie die Pillen darueber (36 px), mit
   Kleintext, damit beide nebeneinander passen (Lasse, 2026-11-05). */
const PRUEFKNOPF = "text-klein handy:min-h-[36px] handy:px-a2 handy:text-center handy:leading-tight";

const SCHALTERFORM =
  "inline-flex min-h-[36px] items-center gap-a2 rounded-full px-a3 text-klein font-semibold uebergang-bedien cursor-pointer "
  + "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50 ";

/* Eine Pille des Stands. Gewaehlt: helle oder dunkle Flaeche je nach
   Darstellung (`schalter-an`) und ein Haken vor dem Wort, damit der Stand
   auch ohne Farbe zu lesen ist. Nicht gewaehlt: grau wie ein Nebenknopf.
   `stand`: „offen“ traegt die Zahl vorn, und nur die Zahl in Taupe. Bis zum
   2026-11-09 hatte „offen“ Rand und Schrift in Taupe und wirkte dadurch
   gewaehlt, auch wenn „Alle“ galt; im Dunkeln sahen beide Staende gleich aus
   (#1610, Notiz 21). */
function Schalterknopf({ an, onClick, text, n, stand = false }: { an: boolean; onClick: () => void; text: string; n: number; stand?: boolean }) {
  const zahl = (
    <span className={"zahlen " + (stand ? (an ? "" : "text-taupe") : "font-medium " + (an ? "opacity-80" : "text-text/60"))}>{anzahl(n)}</span>
  );
  return (
    <button
      type="button"
      aria-pressed={an}
      onClick={onClick}
      className={
        /* Am Handy teilen sich die Pillen die Breite (Lasse, 2026-11-05). */
        SCHALTERFORM + "handy:flex-1 handy:justify-center "
        + (an ? "bg-schalter-an text-schalter-an-text" : "bg-nebenknopf text-nebenknopf-text hover:bg-nebenknopf-hover")
      }
    >
      {an ? <IconHaken groesse={14} /> : null}
      {stand ? <>{zahl} {text}</> : <>{text}{zahl}</>}
    </button>
  );
}

export default function Dokumente() {
  const rundgangLaeuft = useRundgangLaeuft();
  const [belege, setBelege] = useState<Beleg[] | null>(null);
  const [objekte, setObjekte] = useState<Objekt[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Getrennt von `fehler`: der traegt den Titel "Nicht gespeichert" und
     gehoert zum Speichern. Bis zum 2026-10-19 stand ein Ladefehler darunter,
     ohne Weg zu einem neuen Versuch (Gesamtpruefung). */
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  /* Saetze zu freigegebenen Fassungen nach einer Zahlungsangabe (ADR 0287). */
  const [fassungshinweis, setFassungshinweis] = useState<string[]>([]);
  /* Die Suche ist seit #1197 weg (Nico am 2026-10-30): Art und Objekt
     reichen. */
  const suche = "";
  const [objektFilter, setObjektFilter] = useState(() => ausAdresse("objekt"));
  const [gewaehlt, setGewaehlt] = useState<Schalter>(() => {
    const a = ausAdresse("art");
    if (a === "zu-pruefen") return "rechnung";
    if (a === "nicht-uebernommen") return "alle";
    return (a as Schalter) || "alle";
  });
  const [stand, setStand] = useState<Stand>(() => {
    const a = ausAdresse("art");
    return ausAdresse("stand") === "offen" || a === "zu-pruefen" || a === "nicht-uebernommen" ? "offen" : "alle";
  });
  const kette = useRef<Promise<void>>(Promise.resolve());
  /* Das Archiv (ADR 0227, Issue #495): was die Software oder der Vermieter
     dorthin gebracht hat. Scheitert das Laden, gibt es den Schalter nicht;
     die Liste steht trotzdem. */
  const [archiv, setArchiv] = useState<Archiveintrag[]>([]);
  const [zurueckgeholt, setZurueckgeholt] = useState<string | null>(null);
  const [runde, setRunde] = useState(0);
  /* Welche Zelle gerade geaendert wird, „art:‹id›“ oder „objekt:‹id›“, und
     die Rueckfrage, wenn eine eigene Abrechnung zu einer Rechnung werden soll
     (`sperrfach_verlassen`, wie in components/artwahl.tsx). */
  const [aendert, setAendert] = useState<string | null>(null);
  const [artFrage, setArtFrage] = useState<{ b: Beleg; art: Dokumentart; satz: string } | null>(null);
  /* Nach „Zurückholen“ unten links die Liste neu, auch wenn von der
     Dokumentseite entfernt und dann hierher gesprungen wurde (#921). */
  useNachZurueckholen(() => setRunde((n) => n + 1));


  useEffect(() => {
    let aktiv = true;
    Promise.all([
      api().belegeAuflisten(),
      api().objekteLaden(),
      api().schreibenEinstufen().catch((): Archiveinstufung[] => []),
    ])
      .then(([b, o, einstufungen]) => {
        if (!aktiv) return;
        setLadefehler(null);
        /* Neueste zuerst - wer gerade etwas abgelegt hat, sucht es oben. */
        setBelege([...b].sort((x, y) => (x.erstellt_am < y.erstellt_am ? 1 : -1)));
        setObjekte(o);
        setArchiv(einstufungen.filter((e): e is Archiveintrag => e.archiv));
      })
      .catch((e: unknown) => {
        if (aktiv) setLadefehler(e instanceof ApiFehler ? e.message : "Die Dokumente konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [runde]);

  /* Nach „Zurück zu ‹Objekt›“ (ADR 0352): die Liste neu, und erst danach ist
     der Klick fertig. Sonst waere der Knopf frei, bevor die neue Liste da ist. */
  /* Solange der Server ein Dokument noch liest (`liest_gerade`, #1035),
     fragt die Liste im Takt des Lesevorgangs nach, wie „Gelesen, zu prüfen“.
     Sonst bliebe „wird gelesen“ stehen, bis jemand neu laedt. */
  const { runde: leseRunde, rundeFertig } = useLeseTakt((belege ?? []).some((b) => b.liest_gerade === true), belege !== null);
  useEffect(() => {
    if (leseRunde === 0) return;
    let aktiv = true;
    api().belegeAuflisten()
      .then((b) => { if (aktiv) setBelege([...b].sort((x, y) => (x.erstellt_am < y.erstellt_am ? 1 : -1))); })
      .catch(() => {})
      .finally(() => { if (aktiv) rundeFertig(); });
    return () => { aktiv = false; };
  }, [leseRunde, rundeFertig]);

  async function nachZurueck() {
    const b = await api().belegeAuflisten();
    setBelege([...b].sort((x, y) => (x.erstellt_am < y.erstellt_am ? 1 : -1)));
  }

  /* Art und Objekt aus der Zelle (components/zelle-aendern.tsx). Danach die
     Liste neu: mit der Art aendern sich Stand, Name und Schalter, und der
     Server liest das Dokument womoeglich neu. */
  async function artWaehlen(b: Beleg, art: Dokumentart, sperrfachGesehen = false) {
    setAendert(`art:${b.id}`);
    setFehler(null);
    setArtFrage(null);
    try {
      const a = await api().artBestaetigen(b.id, art, sperrfachGesehen);
      if (a.lesen === "gescheitert" && a.lesefehler) setFehler(a.lesefehler);
      await nachZurueck();
    } catch (e: unknown) {
      if (e instanceof ApiFehler && e.code === "sperrfach_verlassen") setArtFrage({ b, art, satz: e.message });
      else setFehler(e instanceof ApiFehler ? e.message : "Die Art konnte nicht gespeichert werden.");
    } finally {
      setAendert(null);
    }
  }

  async function objektWaehlen(b: Beleg, objektId: string) {
    setAendert(`objekt:${b.id}`);
    setFehler(null);
    try {
      await api().belegZuordnen(b.id, objektId, false);
      await nachZurueck();
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Das Objekt konnte nicht gespeichert werden.");
    } finally {
      setAendert(null);
    }
  }

  /* Der Schalter steht in der Adresse, damit Neuladen ihn behaelt. Ersetzt,
     nicht angehaengt: ein Klick ist kein neuer Schritt im Verlauf. */
  function waehle(s: Schalter, st: Stand = stand) {
    setGewaehlt(s);
    setStand(st);
    const u = new URL(window.location.href);
    if (s === "alle") u.searchParams.delete("art");
    else u.searchParams.set("art", s);
    if (st === "alle") u.searchParams.delete("stand");
    else u.searchParams.set("stand", st);
    window.history.replaceState(null, "", u.toString());
  }

  const objektName = (id: string | null) => objekte.find((o) => o.id === id)?.bezeichnung ?? null;
  /* Ohne Objekt sagt die Zelle, wozu das Dokument passt, nach dem Server
     (Issue #794, #872), statt nur einen Strich. Was wie zu tun ist, steht in
     der Sammelpruefung. */
  const objektZelle = (b: Beleg): React.ReactNode => {
    const name = objektName(b.objekt_id);
    if (name) return name;
    switch (b.objekt_fall) {
      case "sicher": return objektName(b.vorschlag_objekt?.objekt_id ?? null) ?? "—";
      case "nicht_sicher": return <span className="text-taupe">nicht sicher</span>;
      case "mehrere": return <span className="text-taupe">mehrere möglich</span>;
      case "keines": return <span className="text-taupe">passt zu keinem</span>;
      default: return "—";
    }
  };

  /* Den Haken "bezahlt" setzen heisst seit ADR 0253: "bezahlt im
     Abrechnungsjahr" mit dem Jahr, das der Server dafuer vorbelegt
     (`abflussjahr`), ueber die eigene Route `…/zahlung`. Bis zum 2026-10-04
     schrieb er den heutigen Tag als Zahlungsdatum ueber das Bestaetigen - und
     an einer ungeprueften Rechnung haette das seit ADR 0255 nur einen Entwurf
     angelegt. Abhaken leert Monat, Jahr und Datum. Sofort sichtbar, im Hintergrund
     gespeichert; scheitert es, faellt nur diese
     Zeile zurueck und die Meldung steht oben. */
  function bezahltSetzen(b: Beleg, bezahlt: boolean) {
    const vorher = b;
    const zahlung = zahlungZumHaken(b, bezahlt);
    const neu: Beleg = {
      ...b,
      bezahlt_im_jahr: zahlung.bezahlt_im_jahr ?? null,
      bezahlt_im_monat: bezahlt ? b.bezahlt_im_monat ?? null : null,
      zahlungsdatum: bezahlt ? b.zahlungsdatum : null,
    };
    setFehler(null);
    setBelege((alle) => (alle ?? []).map((x) => (x.id === b.id ? neu : x)));
    kette.current = kette.current.then(async () => {
      try {
        const gesetzt = await api().belegZahlungSetzen(neu.id, zahlung);
        /* Faellt die Rechnung damit aus einer freigegebenen Abrechnung heraus
           oder in eine hinein: ein Hinweis, keine Sperre (ADR 0287, #674). */
        setFassungshinweis(fassungensaetze(gesetzt.freigegebene_fassungen ?? [], "zahlung"));
        setBelege((alle) => (alle ?? []).map((x) => (x.id === gesetzt.beleg_id
          ? {
            ...x, zahlungsdatum: gesetzt.zahlungsdatum, bezahlt_im_jahr: gesetzt.bezahlt_im_jahr, abflussjahr: gesetzt.abflussjahr,
            /* Seit ADR 0355; eine Antwort von davor traegt das Feld nicht. */
            bezahlt_im_monat: gesetzt.bezahlt_im_monat !== undefined ? gesetzt.bezahlt_im_monat : x.bezahlt_im_monat,
          }
          : x)));
      } catch (e: unknown) {
        setBelege((alle) => (alle ?? []).map((x) => (x.id === vorher.id ? vorher : x)));
        setFehler(e instanceof ApiFehler ? e.message : "Der Zahlungsstand konnte nicht gespeichert werden.");
      }
    });
  }

  const alle = useMemo(() => belege ?? [], [belege]);
  const rechnungen = useMemo(() => alle.filter((b) => b.kostenbeleg), [alle]);
  const zeigeBeispiel = rundgangLaeuft && rechnungen.length === 0;

  /* Die Schalter: Alle, Rechnungen, dann jede Art, die im Bestand vorkommt.
     Eine Liste mit Arten, von denen die meisten nichts filtern, ist keine Hilfe. */
  const schalterListe = useMemo(() => {
    const zahl = new Map<Schalter, number>();
    for (const b of alle) zahl.set(schalterVon(b), (zahl.get(schalterVon(b)) ?? 0) + 1);
    const arten = [...zahl.keys()]
      .filter((s): s is Dokumentart | "ohne" => s !== "rechnung")
      .sort((a, b) => (a === "ohne" ? 1 : b === "ohne" ? -1 : DOKUMENTART_TEXT[a].localeCompare(DOKUMENTART_TEXT[b], "de")));
    return [
      { wert: "alle" as Schalter, text: "Alle", n: alle.length },
      { wert: "rechnung" as Schalter, text: "Rechnungen", n: rechnungen.length },
      ...arten.map((a) => ({ wert: a as Schalter, text: a === "ohne" ? "Noch nicht gelesen" : DOKUMENTART_TEXT[a], n: zahl.get(a) ?? 0 })),
      /* Nur, wenn etwas darin liegt (Issue #495). */
      ...(archiv.length > 0 ? [{ wert: "archiv" as Schalter, text: "Archiv", n: archiv.length }] : []),
    ];
  }, [alle, rechnungen, archiv]);
  /* Eine Art aus der Adresse, die es im Bestand nicht gibt (etwa `archiv`
     bei leerem Archiv), gilt als „Alle Arten“; sonst stuende die Auswahl
     leer da (Pruefung zu #1197). */
  const schalter: Schalter = belege !== null && !schalterListe.some((x) => x.wert === gewaehlt) ? "alle" : gewaehlt;

  /* Die Zahlen an „Alle“ und „offen“ zaehlen nur, was Art und Objekt
     zeigen (Testlauf 2026-11-02, Notiz 3): mit „Rechnungen“ stand an
     „offen“ sonst die Zahl aller offenen Dokumente. */
  const imFilter = useMemo(
    () => alle.filter((b) => passtZu(b, schalter) && (!objektFilter || b.objekt_id === objektFilter)),
    [alle, schalter, objektFilter],
  );
  const offen = imFilter.filter(istOffen).length;
  /* Offene oben, darunter der Rest, je in der Reihenfolge der Ablage
     (Notiz 1: „Oben sollten immer die stehen die Geprüft werden sollen“). */
  const gezeigt = useMemo(() => {
    const liste = stand === "offen" ? imFilter.filter(istOffen) : imFilter;
    return [...liste.filter(istOffen), ...liste.filter((b) => !istOffen(b))];
  }, [imFilter, stand]);
  const rechnungenOffen = gezeigt.some(rechnungOffen);
  const vertraegeOffen = gezeigt.some(vertragZuPruefen);

  /* Am Handy nur Name und Stand; alle uebrigen Spalten tragen `breit` und
     kommen erst ab Tablet dazu. Vorher war die Tabelle bei 390px rund 934px
     breit und liess sich seitlich wischen, ohne dass etwas darauf hinwies
     (Gesamtpruefung 2026-10-19, von Nico freigegeben). */
  const rechnungsspalten: readonly Spalte<Beleg>[] = [
    { schluessel: "datum", kopf: "Datum", nowrap: true, breit: true, zelle: (b) => <span className="zahlen">{datum(b.rechnungsdatum ?? b.erstellt_am)}</span> },
    {
      schluessel: "lieferant",
      kopf: "Rechnung von",
      /* Name, Nummer und Duplikat in einer Zeile; ohne `nowrap` brach ein
         langer Name samt Marke um (localhost:3000, 2026-10-30). Am Handy
         darf die Marke umbrechen, sonst scrollte die Tabelle seitlich. */
      nowrap: "tablet",
      zelle: (b) => (
        <span>
          {/* Ohne Absender steht der gebildete Name (ADR 0113). */}
          <span className="inline-block max-w-[12rem] truncate align-middle tablet:max-w-[22rem]" title={b.lieferant.trim() || b.name}>{b.lieferant.trim() || <span className="text-text/60">{b.name}</span>}</span>
          {/* Die Nummer in derselben Zeile (#1197). */}
          {b.rechnungsnummer ? <span className="ml-a2 text-klein text-text/60 zahlen">Nr. {b.rechnungsnummer}</span> : null}
          {b.id === BEISPIEL_ID ? <span className="block text-klein text-text/60">{BEISPIEL_HINWEIS}</span> : null}
        </span>
      ),
      danach: (b) => <Doppelmarke b={b} />,
      danachRechts: true,
    },
    { schluessel: "objekt", kopf: "Objekt", nowrap: true, breit: true, zelle: objektZelle },
    {
      schluessel: "kostenarten",
      kopf: "Kostenarten",
      breit: true,
      /* Eine Zeile (#1197): viele Kostenarten enden mit „…“. */
      zelle: (b) => {
        const t = b.positionen.length === 0
          ? "—"
          : [...new Set(b.positionen.map((p) => kostenart(p.kostenart_code)?.bezeichnung ?? p.kostenart_code))].join(", ");
        return <span className="inline-block max-w-[16rem] truncate align-middle" title={t}>{t}</span>;
      },
    },
    {
      schluessel: "status", kopf: "Status", nowrap: true,
      zelle: (b) => { const s = rechnungsstand(b); return <Statusmarke art={s.art}>{s.text}</Statusmarke>; },
      /* „Wiederholen“ an einer nicht lesbaren Rechnung auch hier, nicht nur an
         der Rechnung (#1035, Ablauf A7). Hinter dem Link der Zeile. */
      danach: (b) => (b.lesefehler ? <NochEinmalLesen belegId={b.id} onGelesen={nachZurueck} /> : null),
    },
    {
      schluessel: "bezahlt",
      kopf: "Bezahlt",
      nowrap: true,
      breit: true,
      /* Nur der Haken, nicht das Datum (ADR 0070, Folgen). Die Beschriftung
         steht fuer Vorlesegeraete: der Spaltenkopf wird beim Vorlesen einer
         Zeile nicht wiederholt. */
      /* Das Kaestchen behaelt seine Klickflaeche von 44 px, ragt aber in den
         Innenabstand der dichten Zeile, statt sie hoeher zu machen (#1197). */
      zelle: (b) => <span className="-my-a2 block">{
        b.id === BEISPIEL_ID ? (
          <Kontrollkaestchen beschriftung={<span className="sr-only">Bezahlt, Beispielzeile</span>} checked={false} disabled onChange={() => {}} />
        ) : b.bruttobetrag_cent === 0 ? (
          /* Bei 0,00 € gibt es nichts zu bezahlen (Issue #582). */
          "—"
        ) : (
          /* Angehakt, wenn Datum, Monat oder Jahr gesetzt ist (ADR 0355,
             `hakenGesetzt`). Ohne vorbelegtes Jahr gibt es nichts anzuhaken:
             dann fragt die Seite der Rechnung danach, und der Haken hier ist
             gesperrt. */
          <Kontrollkaestchen
            beschriftung={<span className="sr-only">Bezahlt: {b.lieferant.trim() || "Rechnung ohne Absender"}</span>}
            checked={hakenGesetzt(b)}
            disabled={!hakenGesetzt(b) && (b.abflussjahr ?? null) === null}
            title={(b.abflussjahr ?? null) === null && !hakenGesetzt(b) ? HAKEN_GESPERRT_SATZ : undefined}
            onChange={(e) => bezahltSetzen(b, e.target.checked)}
          />
        )}</span>,
    },
    { schluessel: "betrag", kopf: "Betrag", rechts: true, nowrap: true, breit: true, zelle: (b) => betrag(b.bruttobetrag_cent) },
  ];

  const bezahltSpalte = rechnungsspalten.find((s) => s.schluessel === "bezahlt")!;
  const archivIds = new Set(archiv.map((e) => e.beleg_id));
  const dokumentspalten: readonly Spalte<Beleg>[] = [
    { schluessel: "datum", kopf: "Abgelegt", nowrap: true, breit: true, zelle: (b) => <span className="zahlen">{datum(b.erstellt_am)}</span> },
    /* Bei einer Rechnung mit eingetragenem Absender steht dieser da: der
       gebildete Name ist ohne Gelesenes nur "Dokument – Anschrift". */
    {
      schluessel: "name",
      kopf: "Dokument",
      nowrap: "tablet",
      zelle: (b) => (
        <span>
          {/* Eine Zeile: ein langer Name endet mit „…“ statt umzubrechen
              (#1197); ganz steht er im Titel. */}
          <span className="inline-block max-w-[12rem] truncate align-middle font-medium tablet:max-w-[26rem]" title={b.kostenbeleg && b.lieferant.trim() ? b.lieferant : b.name}>{b.kostenbeleg && b.lieferant.trim() ? b.lieferant : b.name}</span>
          {b.id === BEISPIEL_ID ? <span className="block text-klein text-text/60">{BEISPIEL_HINWEIS}</span> : null}
        </span>
      ),
      danach: (b) => <Doppelmarke b={b} />,
      danachRechts: true,
    },
    {
      schluessel: "art", kopf: "Art", nowrap: true, breit: true,
      zelle: (b) => (b.id !== BEISPIEL_ID && artAenderbar(b) ? (
        <ZellenWahl
          inhalt={artText(b)}
          beschriftung={`Art von ${b.name} ändern`}
          wert={geltendeArt(b) ?? ""}
          moeglichkeiten={BESTAETIGBARE_ARTEN.map((a) => ({ wert: a, text: DOKUMENTART_TEXT[a] }))}
          laeuft={aendert === `art:${b.id}`}
          onWahl={(a) => artWaehlen(b, a as Dokumentart)}
        />
      ) : artText(b)),
    },
    {
      schluessel: "objekt", kopf: "Objekt", nowrap: true, breit: true,
      zelle: (b) => (b.id !== BEISPIEL_ID && objektAenderbar(b) && objekte.length > 0 ? (
        <ZellenWahl
          inhalt={objektZelle(b)}
          beschriftung={`Objekt von ${b.name} ändern`}
          wert={b.objekt_id ?? ""}
          moeglichkeiten={objekte.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))}
          laeuft={aendert === `objekt:${b.id}`}
          onWahl={(id) => objektWaehlen(b, id)}
        />
      ) : objektZelle(b)),
    },
    {
      schluessel: "stand", kopf: "Stand", nowrap: true, marke: ANKER.belegeSpalteStand,
      /* Ein Schreiben im Archiv steht als solches da, nicht als "gelesen"
         (ADR 0227, Punkt 9, Issue #495); den Satz dazu zeigt der Schalter
         "Archiv". Der fruehere Vertrag behaelt seinen eigenen Stand. */
      zelle: (b) => {
        const s = !b.frueherer_vertrag && archivIds.has(b.id) ? { art: "neutral" as const, text: "im Archiv" } : dokumentstand(b);
        return <Statusmarke art={s.art}>{s.text}</Statusmarke>;
      },
    },
    /* Der Bezahlt-Haken auch unter "Alle" (Issue #582), derselbe wie bei den
       Rechnungen. Nur an Kosten; ein Vertrag oder ein Bescheid ohne Betrag
       wird nicht bezahlt. */
    {
      ...bezahltSpalte,
      zelle: (b) => (b.kostenbeleg ? bezahltSpalte.zelle(b) : "—"),
    },
  ];

  const leer = belege !== null && alle.length === 0 && !zeigeBeispiel;
  /* Derselbe Satz wie in der leeren Tabelle, fuer die Zeilen am Handy. */
  const leerHier = schalter === "rechnung"
    ? leerSatz("rechnung", istGefiltert({ suche, objektFilter, schalter: stand === "offen" ? "offen" : schalter }, "rechnung") || stand === "offen")
    : leerSatz("dokument", istGefiltert({ suche, objektFilter, schalter: stand === "offen" ? "offen" : schalter }, "dokument"));

  return (
    <>
      <div data-tour={ANKER.belegeKopf}>
        <Seitenkopf
          titel="Dokumente"
          unterzeile={
            belege === null
              ? undefined
              : `${anzahl(alle.length)} ${alle.length === 1 ? "Dokument" : "Dokumente"}, davon ${anzahl(rechnungen.length)} ${rechnungen.length === 1 ? "Rechnung" : "Rechnungen"}`
          }
          /* Die Erfassung liest jedes Dokument und legt es unter seiner Art
             ab (ADR 0113). Ohne Dokument traegt die Karte denselben Knopf. */
          aktion={
            leer ? undefined : (
              /* Am Handy ueber die ganze Breite (Lasse, 2026-11-05). */
              <Verweisknopf href="/belege/neu" art="primaer" className="handy:w-full">
                <IconPlus />
                <RechnungOderDokument />
              </Verweisknopf>
            )
          }
        />
      </div>

      {fassungshinweis.length > 0 ? (
        <Hinweis art="neutral" titel="Freigegebene Abrechnung bleibt, wie sie ist" className="mt-a5">
          {fassungshinweis.map((satz, i) => <p key={i} className={i > 0 ? "mt-a2" : undefined}>{satz}</p>)}
        </Hinweis>
      ) : null}
      {ladefehler ? (
        <Hinweis art="fehler" titel="Ihre Dokumente ließen sich nicht laden" className="mt-a5">
          {ladefehler}
          <div className="mt-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => setRunde((n) => n + 1)}>
              Wiederholen
            </Knopf>
          </div>
        </Hinweis>
      ) : null}
      {artFrage ? (
        <Hinweis art="pruefen" titel="Wirklich als Dokument mit Kosten?" className="mt-a5">
          <p>{artFrage.satz}</p>
          <div className="mt-a2 flex flex-wrap gap-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => artWaehlen(artFrage.b, artFrage.art, true)} disabled={aendert !== null}>
              Trotzdem als {DOKUMENTART_TEXT[artFrage.art]} ablegen
            </Knopf>
            <Knopf art="still" groesse="klein" onClick={() => setArtFrage(null)}>Abbrechen</Knopf>
          </div>
        </Hinweis>
      ) : null}
      {fehler ? (
        <Hinweis art="fehler" titel="Nicht gespeichert" className="mt-a5">
          {fehler}
        </Hinweis>
      ) : null}

      {/* Nach dem Lesen an ein anderes Objekt gehaengt (ADR 0352, #1036): je
          Dokument ein Hinweis mit dem Weg zurueck, ueber der Liste. Danach
          laedt die Liste neu. */}
      {alle.filter(zeigtObjektZurueck).map((b) => (
        <ObjektZurueck
          key={`umgehaengt-${b.id}`}
          beleg={b}
          objekte={objekte}
          /* Dasselbe Wort im Titel und in den Saetzen danach: Rechnung bei
             einer Rechnung, sonst Dokument. */
          wort={b.kostenbeleg ? `Die Rechnung „${b.lieferant.trim() || b.name}“` : `Das Dokument „${b.name}“`}
          gegenstand={b.kostenbeleg ? "rechnung" : "dokument"}
          /* Ohne Karte uebernommen: die Kostenzeilen gehen beim Zuruecklegen
             weg, also vorher die Frage. Eingaben gibt es in der Liste keine. */
          warnung={warnungZumZuruecklegen({ ungespeichert: false, uebernahme: b.uebernahme })}
          onZurueck={nachZurueck}
          className="mt-a5"
        />
      ))}

      {belege === null && !ladefehler ? <p className="mt-a5 text-klein text-text/60">Dokumente werden geladen …</p> : null}

      {leer ? (
        <DokumentAblage className="mt-a5" objektId={objektFilter || undefined} onHochgeladen={() => setRunde((n) => n + 1)}>
        <Hinweiskarte
          zeichen={<VollDokument groesse={22} />}
          titel="Noch kein Dokument abgelegt"
          text={ABLAGE_SATZ}
          aktion={
            <Verweisknopf href="/belege/neu" art="primaer">
              <RechnungOderDokument />
            </Verweisknopf>
          }
        />
        </DokumentAblage>
      ) : null}

      {belege !== null && !leer ? (
        <>
          {/* Eine Zeile (#1197, Entwurf B): links der Stand als Pille,
              rechts Art und Objekt als Auswahl. Bis zum 2026-10-30 stand
              jede Art als eigene Pille, dazu „zu prüfen“ und „nicht
              übernommen“, und darunter Suche und Objekt in eigener Zeile.
              Am Handy so nah unter „Rechnung hinzufügen“ wie der Knopf unter
              der Unterzeile, 16 statt 40 px (Lasse, 2026-11-06). */}
          <div className="mt-a5 handy:mt-a2 flex flex-wrap items-center gap-a2">
            {/* Das Archiv kennt keinen Stand: dort keine Pillen (Pruefung zu
                #1197). */}
            <div role="group" aria-label="Stand" className={`flex flex-wrap gap-a2 handy:w-full handy:flex-nowrap ${schalter === "archiv" ? "invisible" : ""}`}>
              <Schalterknopf an={stand === "alle"} onClick={() => waehle(schalter, "alle")} text="Alle" n={imFilter.length} />
              {offen > 0 || stand === "offen" ? (
                <Schalterknopf an={stand === "offen"} onClick={() => waehle(schalter, "offen")} text="offen" n={offen} stand />
              ) : null}
            </div>
            <div className="flex w-full gap-a2 tablet:ml-auto tablet:w-auto">
              <Liste
                beschriftung="Art"
                beschriftungVersteckt
                className="min-w-0 flex-1 tablet:w-[12rem] tablet:flex-none"
                value={schalter}
                onChange={(e) => waehle(e.target.value as Schalter)}
                moeglichkeiten={schalterListe.map((x) => ({ wert: x.wert, text: x.wert === "alle" ? "Alle Arten" : `${x.text} (${anzahl(x.n)})` }))}
              />
              <Liste
                beschriftung="Objekt"
                beschriftungVersteckt
                className="min-w-0 flex-1 tablet:w-[12rem] tablet:flex-none"
                value={objektFilter}
                onChange={(e) => setObjektFilter(e.target.value)}
                moeglichkeiten={[{ wert: "", text: "Alle Objekte" }, ...objekte.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))]}
              />
            </div>
          </div>

          {/* Die Marke fuer den Rahmen im Schritt "Ihre Dokumente". */}
          <div data-tour={ANKER.belegeTabelle}>
          {zurueckgeholt ? (
            <Hinweis art="erfolg" titel="Zurückgeholt" className="mt-a4">{zurueckgeholt}</Hinweis>
          ) : null}
          {schalter === "archiv" ? (
            <Archivliste
              eintraege={archiv}
              belege={alle}
              onZurueckgeholt={(satz) => {
                setZurueckgeholt(satz);
                setRunde((n) => n + 1);
              }}
            />
          ) : (
          /* Eine Datei ueber die Tabelle ziehen: die Tabelle wird zur Ablage,
             Schalter und Suche bleiben stehen (components/dokument-ablage.tsx,
             Nico 2026-10-16). Danach laedt die Liste neu. */
          <DokumentAblage className="mt-a4" objektId={objektFilter || undefined} onHochgeladen={() => setRunde((n) => n + 1)}>
          {/* Gefiltert auf „zu prüfen“: wer alle nacheinander will, beginnt
              hier ohne die Frage nach den Objekten; das gewaehlte Objekt
              gilt (belege/pruefen, `vorgegeben`). Eine einzelne oeffnet die
              Zeile. */}
          {/* Gefiltert auf „nicht übernommen“: alle Mietvertraege auf einer
              Seite (/dokumente/vertraege). Nur, wenn darunter einer ist;
              „nicht übernommen“ zaehlt auch die Gruppe Rechnung ohne
              Kostenbeleg. */}
          {/* Gefiltert auf „offen“: der Weg in die Sammelpruefung, wo es
              etwas dafuer gibt. Rechnungen nach belege/pruefen (das
              gewaehlte Objekt gilt, `vorgegeben`), Mietvertraege nach
              /dokumente/vertraege. Mit Abstand zur Tabelle darunter (Nico,
              2026-10-28). */}
          {stand === "offen" && (rechnungenOffen || vertraegeOffen) ? (
            /* Klein und beide als Nebenknopf: der primaere Knopf der Seite ist
               „Rechnung hinzufügen“, und zwei grosse Knoepfe standen am Handy
               wie eine eigene Seite da (Lasse, 2026-11-05). Am Handy
               nebeneinander ueber die Breite. */
            <div className="mt-a4 mb-a4 flex flex-wrap justify-end gap-a2 handy:grid handy:grid-cols-2">
              {vertraegeOffen ? (
                /* Am Handy nicht: Mietverträge prüft man am Computer (#1578). */
                <Verweisknopf href="/dokumente/vertraege" art="sekundaer" groesse="klein" className={"nicht-am-handy " + PRUEFKNOPF}>
                  Alle Mietverträge prüfen
                </Verweisknopf>
              ) : null}
              {rechnungenOffen ? (
                <Verweisknopf
                  href={`/belege/pruefen?von=dokumente&${objektFilter ? `objekt=${encodeURIComponent(objektFilter)}` : "alle=1"}`}
                  art="sekundaer"
                  groesse="klein"
                  className={PRUEFKNOPF}
                >
                  Alle Rechnungen prüfen
                </Verweisknopf>
              ) : null}
            </div>
          ) : null}
          {/* Am Handy Zeilen statt Tabelle (ADR 0468). Die Tabelle zeigte dort
              nur Name und Stand, der Name endete mit „…“, und zwoelf Zeilen
              lauteten gleich „Betriebskostenabrechnung –…“. Jetzt steht der
              Name ganz, hoechstens in zwei Zeilen, darunter Art, Objekt und
              Datum, dann der Stand. Eine Liste in einer Karte, keine Kaesten
              darin. Per CSS umgeschaltet, damit beim ersten Zeichnen keine
              Tabelle aufblitzt. */}
          <ul aria-label={schalter === "rechnung" ? "Rechnungen" : "Dokumente"} className="glas hidden handy:block rounded-[var(--radius-behaelter)] px-a2 py-a1">
            {gezeigt.length === 0 ? (
              <li className="px-a2 py-a3 text-text/70">{leerHier}</li>
            ) : gezeigt.map((b) => {
              const s = schalter === "rechnung"
                ? rechnungsstand(b)
                : !b.frueherer_vertrag && archivIds.has(b.id) ? { art: "neutral" as const, text: "im Archiv" } : dokumentstand(b);
              const objekt = objektZelle(b);
              return (
                <li key={b.id} className="border-b border-beige-32 last:border-b-0">
                  <Link
                    href={b.kostenbeleg ? `/belege/${encodeURIComponent(b.id)}` : `/dokumente/${encodeURIComponent(b.id)}`}
                    className="flex items-center gap-a3 rounded-[12px] px-a2 py-a3 active:bg-beige-16"
                  >
                    {/* Der Pfeil sitzt mittig in der Zeile, nicht auf der Hoehe
                        des Namens (Lasse, 2026-11-06). */}
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 break-words font-medium">{b.kostenbeleg && b.lieferant.trim() ? b.lieferant : b.name}</span>
                      <span className="mt-[2px] block text-klein text-text/60">
                        {artText(b)}
                        {objekt !== "—" ? <> · {objekt}</> : null}
                        {" · "}
                        <span className="zahlen whitespace-nowrap">{datum(b.kostenbeleg ? (b.rechnungsdatum ?? b.erstellt_am) : b.erstellt_am)}</span>
                      </span>
                      <span className="mt-a2 flex flex-wrap items-center gap-a2">
                        <Statusmarke art={s.art}>{s.text}</Statusmarke>
                        {b.kostenbeleg && b.bruttobetrag_cent !== null ? <span className="zahlen whitespace-nowrap text-klein font-semibold">{betragEur(b.bruttobetrag_cent)}</span> : null}
                      </span>
                    </span>
                    <IconPfeilRechts groesse={16} className="shrink-0 text-text/40" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="handy:hidden">
          {schalter === "rechnung" ? (
            <Datentabelle
              beschriftung="Rechnungen"
              dicht
              spalten={rechnungsspalten}
              zeilen={zeigeBeispiel ? [BEISPIELBELEG, ...gezeigt] : gezeigt}
              schluessel={(b) => b.id}
              strich={(b) => rechnungsstand(b).art}
              ziel={(b) => (b.id === BEISPIEL_ID ? null : `/belege/${encodeURIComponent(b.id)}`)}
              zielSpalte="lieferant"
              leer={leerSatz("rechnung", istGefiltert({ suche, objektFilter, schalter: stand === "offen" ? "offen" : schalter }, "rechnung") || stand === "offen")}
            />
          ) : (
            <Datentabelle
              beschriftung="Dokumente"
              dicht
              spalten={dokumentspalten}
              zeilen={zeigeBeispiel ? [BEISPIELBELEG, ...gezeigt] : gezeigt}
              schluessel={(b) => b.id}
              strich={(b) => dokumentstand(b).art}
              /* Eine Rechnung oeffnet ihre Erfassung, alles andere die Ansicht.
                 Die ganze Zeile fuehrt dorthin; die Spalte "Oeffnen"/"Ansehen"
                 ist seit dem 2026-10-05 weg. */
              ziel={(b) => (b.id === BEISPIEL_ID ? null : b.kostenbeleg ? `/belege/${encodeURIComponent(b.id)}` : `/dokumente/${encodeURIComponent(b.id)}`)}
              zielSpalte="name"
              leer={leerSatz("dokument", istGefiltert({ suche, objektFilter, schalter: stand === "offen" ? "offen" : schalter }, "dokument"))}
            />
          )}
          </div>
          </DokumentAblage>
          )}
          </div>
        </>
      ) : null}
    </>
  );
}
