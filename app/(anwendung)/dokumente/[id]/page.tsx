"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { gueltigesRueckziel, mitRueckziel } from "@/app/rueckziel";
import { Rueckknopf } from "@/components/rueckknopf";
import { useParams, useRouter } from "next/navigation";
import { useNachSpeichern } from "@/app/nach-speichern";
import { Seitenkopf } from "@/components/seitenkopf";
import { Karte, Hinweis } from "@/components/schale";
import { Textknopf, Textverweis, Verweisknopf } from "@/components/knopf";
import { DokumentEntfernen } from "@/components/dokument-entfernen";
import { Dateiname, Umbenennen } from "@/components/dokumentname";
import { IconPfeilLinks, IconRunter } from "@/components/icons";
import { Blattansicht, useBlatt } from "@/components/blattpruefer";
import { Paketpruefung } from "@/components/paketpruefung";
import { Feldabgleichansicht } from "@/components/feldabgleich";
import { api, ApiFehler, DOKUMENTART_TEXT, geltendeArt, type Abrechnungsvorschlag, type Beleg, type Vorauszahlungsaenderung, type Mietverhaeltnis, type Objekt, type Strassenmehrheit, type Vertragsvorschlag, UPLOADART_TEXT } from "@/app/anbindung";
import { DOKUMENTGRUPPE } from "@/lib/vertrag";
import { Vertragspruefung } from "@/components/pruefbildschirm";
import { ErhoehungenNachUebernahme } from "@/components/vertragsanpassungen";
import { ArtAendern, ArtWahl } from "@/components/artwahl";
import { AblageBeimMietverhaeltnis } from "@/components/ablage-mietverhaeltnis";
import { Abrechnungspruefung } from "@/components/abrechnungspruefung";
import { Anpassungspruefung } from "@/components/anpassungspruefung";import { VorauszahlungsaenderungAbschnitt } from "@/components/vorauszahlungsaenderung";
import { datum } from "@/app/anbindung/format";
import { DokumenteVerbinden, nachreichbar } from "@/components/dokumente-verbinden";
import { NachtragKarte } from "@/components/nachtrag";
import { FehlendeSeiteZeile, SeiteNachreichen } from "@/components/fehlende-seite";
import type { Rahmen } from "@/components/blattpruefer";
import { DateienDesDokuments } from "@/components/dokument-dateien";
import { mitteilen } from "@/components/mitteilung";
import { useHandy } from "@/components/handy";
import { Statusmarke } from "@/components/status";
import { dokumentstand } from "@/components/dokumentstand";
import { ObjektWaehlen } from "@/components/objekt-waehlen";

/* ===========================================================================
   Ein einzelnes Dokument: das Blatt, so wie es abgelegt wurde, unter seinem
   Namen (ADR 0113). Die Ansicht ist dieselbe wie auf den Pruefbildschirmen
   der Einrichtung (components/blattpruefer.tsx), nur ohne Rahmen: hier wird
   nichts geprueft und nichts uebernommen, hier wird nachgesehen.

   Eine Rechnung fuehrt von hier zu ihrer Erfassung unter "Belege"; alles
   andere hat keinen zweiten Ort. → ADR 0141

   Seit Issue #440 steht bei einem geprueften Dokument neben dem Blatt, was
   daraus gelesen und was uebernommen wurde, Feld fuer Feld und mit dem, was
   der Vermieter berichtigt oder ergaenzt hat - der Feldabgleich, den der
   Server bei jeder Uebernahme festhaelt (ADR 0173). Dazu der Weg dorthin, wo
   die Werte heute leben. Was danach am Mietverhaeltnis geaendert wurde, zeigt
   die Seite nicht: dafuer muesste sie selbst vergleichen, und ob sie das soll,
   ist im Issue offen.

   **Seit dem 2026-10-07 wird hier auch uebernommen**, fuer jede Art, die
   vor der Abrechnung uebernommen sein muss (Rueckmeldung Nico: aus „nicht
   übernommen“ kam man hierher und konnte nichts tun). Jede Art mit dem
   Baustein, den sie in der Einrichtung hat, damit die Seiten gleich
   aussehen:
   - Mietvertrag: die Karte `Vertragspruefung`, wie unter „Mietverträge
     prüfen“.
   - Eigene Abrechnung: die Karte `Abrechnungspruefung` (seit #656).
   - Eine Art mit Kosten, die unter „Betriebskostenabrechnung“ hochgeladen
     wurde (etwa eine Hausgeldabrechnung): erst die Art bestaetigen
     (`ArtWahl`, ADR 0234). Bis dahin ist sie kein Kostenbeleg
     (`artUngeklaert` in lib/server/belege.ts). Danach geht es zur Rechnung.
   - Mieterhoehungsschreiben: die Karte `Anpassungspruefung`, wie auf der
     Seite der Rechnung (ADR 0119). Seit dem 2026-10-19: Start und
     Wochenrueckblick fuehren ein offenes Schreiben hierher, und bis dahin
     gab es hier nichts zu tun als Entfernen und Zusammenfuegen (Lasse).
   - Alles ohne Wirkung (Gruppe „sonstiges“): eine Zeile, dass hier nichts
     zu uebernehmen ist.
   =========================================================================== */
/* Der Name aus dem Hauptmieter: `bezeichnung` fuehrt der Server nicht
   (lib/server/stammdaten.ts). */
function mieterName(mv: Mietverhaeltnis): string {
  const p = mv.mieter?.[0] ?? mv.hauptmieter;
  return `${p?.vorname ?? ""} ${p?.nachname ?? ""}`.trim() || "ohne Namen";
}

/* Die Adresse aendert sich auf dieser Seite nicht von selbst. */
const keineAenderung = () => () => {};

export default function Dokument() {
  const { id } = useParams<{ id: string }>();
  /* Kam der Vermieter mit Rueckziel, etwa aus „Rechnungen prüfen“ (ADR 0504,
     Punkt 4 und 7), fuehren „Zurück“ unten und das Ziel nach dem Entfernen
     dorthin statt zur Dokumentliste. Gelesen wie in der Sammelpruefung, ohne
     `useSearchParams`, das ohne Suspense den Build anhaelt. Unten steht dann
     derselbe Knopf wie oben (`Rueckknopf`), nach einer Aenderung fuehrt
     `nachSpeichern` dorthin. */
  const rueck = gueltigesRueckziel(useSyncExternalStore(
    keineAenderung,
    () => new URLSearchParams(window.location.search).get("rueckziel"),
    () => null,
  ));
  const zurueckZu = rueck ?? "/dokumente";
  const router = useRouter();
  const nachSpeichern = useNachSpeichern();
  const handy = useHandy();
  const [beleg, setBeleg] = useState<Beleg | null>(null);
  const [objekt, setObjekt] = useState<Objekt | null>(null);
  /* Das Mietverhaeltnis, das aus diesem Vertrag uebernommen wurde, mit
     seinem Objekt. Gefunden ueber `beleg_id` am Mietverhaeltnis (Issue #387);
     ein frueherer Vertrag oder ein von Hand angelegtes hat keines. */
  const [entstanden, setEntstanden] = useState<{ objekt: Objekt; mv: Mietverhaeltnis } | null>(null);
  /* Ob der Feldabgleich steht und damit sein eigenes Blatt mit Rahmen zeigt.
     Dann faellt das schlichte Blatt weg, sonst stuende es doppelt da. */
  const [abgleichZeigtBlatt, setAbgleichZeigtBlatt] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [seite, setSeite] = useState(1);
  /* Ohne Datei gibt es kein Blatt zu holen (ADR 0383, #1153). */
  const { blatt, blattfehler, neuLaden } = useBlatt(id, beleg !== null && beleg.ohne_datei !== true);
  /* Zaehlt hoch, wenn sich das Dokument geaendert hat (von Hand verbunden,
     #682): dann wird es neu geladen. */
  const [stand, setStand] = useState(0);
  /* Zusammenfuegen, Dateien und Entfernen hinter „Weitere“ (Testlauf
     2026-11-02, Notiz 4: „Unten … stehen zu viele Sachen das ist
     erdrückend“). */
  const [weitere, setWeitere] = useState(false);
  /* Der Nachtrag einer nachgereichten Seite (ADR 0435, #1379): seine Rahmen
     auf dem Blatt, und welche Zeile gerade gewaehlt ist. */
  const [nachtragRahmen, setNachtragRahmen] = useState<Rahmen[]>([]);
  const [nachtragAktiv, setNachtragAktiv] = useState<string | null>(null);
  const [nachtragSatz, setNachtragSatz] = useState<string | null>(null);
  /* Nach dem Nachreichen (ADR 0446, #1464): „Seite 4 ist angehängt.“ an der
     Stelle des Hinweises, und was gegen die Stelle spricht. Hier gehalten,
     weil die Seite danach neu laedt. */
  const [nachgereicht, setNachgereicht] = useState<{ satz: string; hinweise: string[] } | null>(null);
  /* **Eine eigene Abrechnung hat hier ihre Karte** (ADR 0279, Punkt 5, Issue
     #656). Eine Abrechnung, die ueber "Dokument hochladen" kommt, ist kein
     Kostenbeleg und fuehrt aus der Liste hierher; bis zum 2026-10-07 stand
     dann nur das Blatt da, ohne Uebernahme und ohne das, was gelesen ist. */
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  /* Die Haeuser beim Laden der Seite, fuer die Uebernahme (#1395). */
  const [bekannteObjekte, setBekannteObjekte] = useState<{ id: string; liste: string[] } | null>(null);
  const [abrechnung, setAbrechnung] = useState<{ vorschlag: Abrechnungsvorschlag | null; fehler: string | null } | null>(null);
  const eigeneAbrechnung = beleg !== null && geltendeArt(beleg) === "eigene_abrechnung" && !beleg.vom_nutzer_geprueft && !beleg.abrechnung_im_archiv;
  /* Im Archiv, weil sie zu keinem Objekt gehoert (ADR 0391, #942): keine
     Karte zum Uebernehmen, sondern der Satz und „Zurückholen“. */
  const abrechnungImArchiv = beleg !== null && geltendeArt(beleg) === "eigene_abrechnung" && beleg.abrechnung_im_archiv === true;
  const [archivFehler, setArchivFehler] = useState<string | null>(null);
  /* Ein Mietvertrag, aus dem noch kein Mietverhaeltnis entstanden ist, oder
     einer, der ohne Pruefbildschirm uebernommen und noch nicht bestaetigt ist
     (ADR 0206) - die Karte zeigt beides. Ein frueherer Vertrag nicht. */
  const vertragOffen = beleg !== null && geltendeArt(beleg) === "mietvertrag" && !beleg.vom_nutzer_geprueft && !beleg.frueherer_vertrag;
  /* Ein Mieterhoehungsschreiben, das weder angewendet noch archiviert ist. */
  const anpassungOffen = beleg !== null && geltendeArt(beleg) === "mietanpassung" && !beleg.vom_nutzer_geprueft;
  const gruppe = beleg ? DOKUMENTGRUPPE[geltendeArt(beleg) ?? "sonstiges"] : null;
  /* Gelesen als Art mit Kosten, hochgeladen unter „Betriebskostenabrechnung“
     und die Art nicht bestaetigt: so ist es kein Kostenbeleg, bis der
     Vermieter die Art bestaetigt (`artUngeklaert`). Nur dieser Fall - eine
     Rechnung ueber 0,00 EUR ist aus einem anderen Grund keiner (ADR 0260)
     und hat nichts zu bestaetigen. */
  const artOffen = beleg !== null && !beleg.kostenbeleg && !beleg.vom_nutzer_geprueft && gruppe === "rechnung"
    && beleg.erklaerte_art === "betriebskostenabrechnung" && !beleg.bestaetigte_art;
  /* Ein Dokument ohne Wirkung: Notiz, Angebot, Kontoauszug und so fort.
     Nicht ein unlesbares - das sagt sein Stand -, und nicht ein Paket des
     Messdienstes, das unten seine eigene Pruefung hat. */
  const nurAbgelegt = beleg !== null && !beleg.kostenbeleg && !beleg.paket && !beleg.lesefehler
    && gruppe === "sonstiges" && geltendeArt(beleg) !== null && geltendeArt(beleg) !== "unlesbar";
  /* Die Art laesst sich auf der Seite aendern (ADR 0480, Punkt 4): nicht an
     einem offenen Vertrag (seine Karte hat die Wahl), nicht, wo der Kasten
     zur Art schon steht, nicht nach einer Uebernahme. */
  /* Seit ADR 0483 tragen eigene Abrechnung und Mietanpassung „Art ändern“
     in ihrem Pruefbildschirm; hier steht es nur noch fuer die anderen. Die
     Mietanpassung steht erst mit den Objekten da; bis dahin, oder wenn sie
     nicht laden, bleibt es hier. */
  const artAenderbar = beleg !== null && !vertragOffen && !artOffen && !eigeneAbrechnung && !(anpassungOffen && objekte) && !beleg.vom_nutzer_geprueft && !beleg.frueherer_vertrag
    && !beleg.lesefehler && geltendeArt(beleg) !== null && beleg.status !== "abgelegt";
  const [vertrag, setVertrag] = useState<{ vorschlag: Vertragsvorschlag | null; fehler: string | null; mehrheit: Strassenmehrheit | null } | null>(null);
  useEffect(() => {
    if (!vertragOffen) return;
    let aktiv = true;
    Promise.all([
      api().vertragsvorschlag(id).then((v) => ({ vorschlag: v, fehler: null }))
        .catch((f: unknown) => ({ vorschlag: null, fehler: f instanceof ApiFehler ? f.message : "Der Vorschlag konnte nicht geladen werden." })),
      /* Der Vorschlag der Mehrheit fuer die Strasse (ADR 0235), wie in der
         Einrichtung. Kommt er nicht, fehlt nur der Vorschlag am Feld. */
      api().vertragsordnung().then((o) => o.mehrheit.find((m) => m.beleg_id === id) ?? null).catch(() => null),
    ]).then(([v, mehrheit]) => { if (aktiv) setVertrag({ ...v, mehrheit }); });
    return () => { aktiv = false; };
  }, [id, vertragOffen, stand]);
  /* Ein übernommener Vertrag hat keine Karte mehr. Nimmt eine seiner
     übernommenen Erhöhungen noch eine Antwort des Mieters an, steht sie
     hier (Issue #472, Nico 2026-10-10: „Dokumentseite des Vertrags“). */
  const vertragGeprueft = beleg !== null && geltendeArt(beleg) === "mietvertrag" && beleg.vom_nutzer_geprueft;
  const [erhoehungen, setErhoehungen] = useState<Vertragsvorschlag["mietanpassungen"]>([]);
  useEffect(() => {
    if (!vertragGeprueft) return;
    let aktiv = true;
    api().vertragsvorschlag(id)
      .then((v) => { if (aktiv) setErhoehungen(v.mietanpassungen ?? []); })
      .catch(() => undefined);
    return () => { aktiv = false; };
  }, [id, vertragGeprueft, stand]);
  useEffect(() => {
    if (!eigeneAbrechnung) return;
    let aktiv = true;
    api().abrechnungsvorschlag(id)
      .then((v) => { if (aktiv) setAbrechnung({ vorschlag: v, fehler: null }); })
      .catch((f: unknown) => {
        if (aktiv) setAbrechnung({ vorschlag: null, fehler: f instanceof ApiFehler ? f.message : "Der Vorschlag konnte nicht geladen werden." });
      });
    return () => { aktiv = false; };
  }, [id, eigeneAbrechnung, stand]);
  /* Eine gepruefte eigene Abrechnung hat keine Karte mehr. Spricht sie eine
     neue Vorauszahlung aus, die noch offen ist, steht sie trotzdem hier: die
     Aufgabe auf der Zentrale fuehrt hierher (ADR 0325, #865). */
  const abrechnungGeprueft = beleg !== null && geltendeArt(beleg) === "eigene_abrechnung" && beleg.vom_nutzer_geprueft;
  const [aenderung, setAenderung] = useState<Vorauszahlungsaenderung | null>(null);
  useEffect(() => {
    if (!abrechnungGeprueft) return;
    let aktiv = true;
    api().vorauszahlungsaenderungenLesen()
      .then((alle) => { if (aktiv) setAenderung(alle.find((v) => v.beleg_id === id) ?? null); })
      .catch(() => undefined);
    return () => { aktiv = false; };
  }, [id, abrechnungGeprueft, stand]);

  /* **Entfernen** seit dem 2026-10-04, seit dem 2026-10-05 als Baustein
     `DokumentEntfernen`, gleich mit der Rechnungsseite und auch fuer einen
     uebernommenen Mietvertrag - sein Mietverhaeltnis bleibt (Migration 0038). */

  useEffect(() => {
    let aktiv = true;
    Promise.all([api().belegeAuflisten(), api().objekteLaden()])
      .then(([belege, objekte]) => {
        if (!aktiv) return;
        const b = belege.find((x) => x.id === id) ?? null;
        if (!b) {
          setFehler("Dieses Dokument gibt es nicht mehr.");
          return;
        }
        setBeleg(b);
        setObjekte(objekte);
        /* Nur beim ersten Laden dieses Dokuments (#1395), nicht nach jeder
           Aenderung. Ein anderes Dokument beginnt neu. */
        setBekannteObjekte((x) => (x?.id === id ? x : { id, liste: objekte.map((o) => o.id) }));
        setObjekt(objekte.find((o) => o.id === b.objekt_id) ?? null);
        for (const o of objekte) {
          const mv = o.einheiten.flatMap((e) => e.mietverhaeltnisse).find((m) => m.beleg_id === b.id);
          if (mv) {
            setEntstanden({ objekt: o, mv });
            break;
          }
        }
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Das Dokument konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id, stand]);

  /* Wo die Werte dieses Dokuments heute leben: das Mietverhaeltnis eines
     Vertrags, die Umlagepraxis einer eigenen Abrechnung, die Rechnung. */
  const ziel: { satz: string; verweis: string; href: string } | null =
    entstanden
      ? {
          satz: `Daraus entstanden: das Mietverhältnis von ${mieterName(entstanden.mv)}${entstanden.mv.beginn ? ` ab dem ${datum(entstanden.mv.beginn)}` : ""} in ${entstanden.objekt.bezeichnung}. Was dort heute steht, gilt.`,
          verweis: "Zum Mietverhältnis",
          href: `/objekte/${encodeURIComponent(entstanden.objekt.id)}/mietverhaeltnisse`,
        }
      : beleg && geltendeArt(beleg) === "eigene_abrechnung" && objekt
        ? {
            satz: `Die Kostenarten und Schlüssel stehen in der Umlagepraxis von ${objekt.bezeichnung}.`,
            verweis: "Zur Umlagepraxis",
            href: `/objekte/${encodeURIComponent(objekt.id)}/umlagepraxis`,
          }
        : beleg?.kostenbeleg
          ? { satz: "Die Angaben dieser Rechnung ändern Sie an der Rechnung.", verweis: "Zur Rechnung", href: `/belege/${encodeURIComponent(beleg.id)}` }
          : null;

  const unterzeile = beleg
    ? [
        /* Die geltende Art, wie in der Liste (Nachpruefung #1609). */
        geltendeArt(beleg) ? DOKUMENTART_TEXT[geltendeArt(beleg)!] : "noch nicht gelesen",
        /* Ohne Objekt sagt es der Kopf (ADR 0504, Punkt 6; #1721). */
        objekt?.bezeichnung ?? (beleg.objekt_id ? null : "ohne Objekt"),
        `abgelegt am ${datum(beleg.erstellt_am)}`,
      ]
        .filter((t): t is string => t !== null)
        .join(", ")
    : undefined;

  /* Nach Entfernen, Aufteilen oder Zusammenfuegen auf einer Pruefkarte: gibt
     es das Dokument noch, neu laden; sonst zur Liste. Vorher blieb die Seite
     nach dem Entfernen stehen, mit "Wird entfernt …" und "Dieses Dokument
     gibt es nicht mehr", und sah aus wie gescheitert (Rueckmeldung von Nico
     vom 2026-10-08). */
  /* Uebernommen: oben rechts gemeldet, wie nach dem Speichern einer
     Rechnung (ADR 0388), mit dem Weg zu den naechsten offenen (Testlauf
     2026-11-02, Notiz 2: „kommt keine Belohnungs/Erfolgsnachricht“). */
  function uebernommen(satz: string) {
    /* Kam der Vermieter aus einem Ablauf, geht es dorthin zurueck
       (ADR 0473); gemeldet wird trotzdem. */
    if (nachSpeichern()) {
      mitteilen(satz);
      return;
    }
    mitteilen(satz, { text: "Weitere offene Dokumente", href: "/dokumente?stand=offen" });
    setStand((x) => x + 1);
  }

  async function nachAenderung() {
    const belege = await api().belegeAuflisten().catch(() => null);
    if (belege && !belege.some((b) => b.id === id)) {
      nachSpeichern("/dokumente");
      return;
    }
    setStand((x) => x + 1);
    neuLaden();
  }

  /* Die Pruefkarte eines Vertrags oder einer eigenen Abrechnung hatte
     Zusammenfuegen und Entfernen oben in ihrer Kopfzeile (#656). Seit dem
     2026-10-08 stehen beide auf dieser Seite unten in der Zeile mit "Zurueck",
     wie bei jedem anderen Dokument (Rueckmeldung von Nico: "normalerweise ist
     das entfernen unten"); die Karte laesst sie mit `imSeitenkopf` weg. In der
     Einrichtung bleiben sie oben in der Karte. */
  const karte = eigeneAbrechnung || vertragOffen || anpassungOffen;
  /* Das Blatt steht allein: dann mit Werkzeugspalte (ADR 0504, Punkt 5). */
  const spalte = beleg !== null && !beleg.ohne_datei && !abgleichZeigtBlatt && !karte;
  /* Vor der Uebernahme: dann hatte die Karte die Knoepfe. */
  const karteOffen = karte && beleg?.uebernahme !== "ungeprueft";
  const entfernen = beleg ? <DokumentEntfernen beleg={beleg} nach={zurueckZu} /> : null;
  /* Nachreichen geht nur mit einer Datei; nachgereicht wird neu geladen,
     das Blatt eingeschlossen. */
  const wennNachgereicht = (satz: string, hinweise: string[]) => {
    setNachgereicht({ satz, hinweise });
    void nachAenderung();
  };
  const nachreichen = beleg && !beleg.ohne_datei ? <SeiteNachreichen belegId={beleg.id} onNachgereicht={wennNachgereicht} /> : null;
  const nachtragKarte = beleg && nachreichbar(beleg) ? (
    <>
    {nachtragSatz ? <Hinweis art="erfolg" className="mb-a4">{nachtragSatz}</Hinweis> : null}
    <NachtragKarte
      key={stand}
      belegId={beleg.id}
      aktiv={nachtragAktiv}
      onAktiv={setNachtragAktiv}
      onRahmen={setNachtragRahmen}
      onErledigt={(satz) => {
        setNachtragSatz(satz);
        setStand((x) => x + 1);
      }}
      className="mb-a4"
    />
    </>
  ) : null;

  /* Was hinter „Weitere“ steht. Zwei Dokumente, die zusammengehoeren, von
     Hand verbinden (#682, ADR 0302), nur vor dem Pruefen; bei einer offenen
     Pruefkarte mit mehreren Dateien statt dessen das Fenster je Datei, das
     vorher oben in der Karte stand. Vor der Uebernahme eines Vertrags steht
     „Seite nachreichen“ am Hinweis „Seiten“ im Pruefbildschirm. */
  const weitereKnoepfe = beleg ? [
    karteOffen && beleg.seiten?.length ? (
      <DateienDesDokuments key="dateien" beleg={beleg} onGeaendert={nachAenderung} />
    ) : (!beleg.vom_nutzer_geprueft && (!karte || karteOffen)) || nachreichbar(beleg) ? (
      <DokumenteVerbinden key="verbinden" beleg={beleg} onGeaendert={nachAenderung} />
    ) : null,
    abgleichZeigtBlatt || vertragOffen || !nachreichen ? null : <span key="nachreichen" className="contents">{nachreichen}</span>,
    abgleichZeigtBlatt || !entfernen ? null : <span key="entfernen" className="contents">{entfernen}</span>,
  ].filter((k) => k !== null) : [];

  /* **Am Handy eine eigene Leseansicht** (ADR 0468, Lasse 2026-11-05). Dort
     wird nachgesehen, nicht geprueft oder geaendert: kein Umbenennen, keine
     Pruefkarte, kein „Weitere“. Die Eckdaten stehen als Liste mit Linien
     dazwischen, statt zwei grauer Zeilen untereinander, und kein Kasten liegt
     in einem anderen. Darunter das Dokument selbst. */
  if (handy) {
    const marke = beleg ? dokumentstand(beleg) : null;
    const zeilen: [string, React.ReactNode][] = beleg
      ? [
          ["Art", geltendeArt(beleg) ? DOKUMENTART_TEXT[geltendeArt(beleg)!] : "noch nicht gelesen"],
          ...(objekt ? [["Objekt", objekt.bezeichnung] as [string, React.ReactNode]] : []),
          ["Abgelegt am", <span key="d" className="zahlen">{datum(beleg.erstellt_am)}</span>],
          ...(marke ? [["Stand", <Statusmarke key="s" art={marke.art}>{marke.text}</Statusmarke>] as [string, React.ReactNode]] : []),
          ...(beleg.original_dateiname ? [["Datei", <span key="f" className="[overflow-wrap:anywhere]">{beleg.original_dateiname}</span>] as [string, React.ReactNode]] : []),
        ]
      : [];
    return (
      <>
        <Seitenkopf titel={beleg?.name ?? "Dokument"} />
        {fehler ? (
          <Hinweis art="fehler" titel="Dokument nicht geladen" className="mt-a5">
            {fehler}
          </Hinweis>
        ) : null}
        {beleg === null && !fehler ? <p className="mt-a5 text-klein text-text/60">Dokument wird geladen …</p> : null}
        {zeilen.length > 0 ? (
          <dl className="glas mt-a4 rounded-[var(--radius-behaelter)] px-a4 py-a1">
            {zeilen.map(([was, wert]) => (
              <div key={was} className="border-b border-beige-32 py-a3 last:border-b-0">
                <dt className="text-klein text-text/60">{was}</dt>
                <dd className="mt-[2px] break-words">{wert}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {beleg?.kostenbeleg ? (
          <Verweisknopf href={`/belege/${encodeURIComponent(beleg.id)}`} art="sekundaer" className="mt-a4 w-full">
            Als Rechnung öffnen
          </Verweisknopf>
        ) : null}
        {beleg?.ohne_datei ? (
          <p className="mt-a4 text-klein text-text/70">Ohne Datei. Diese Rechnung ist von Hand eingegeben.</p>
        ) : beleg ? (
          <div className="mt-a5">
            <Blattansicht
              ansicht={blatt}
              fehler={blattfehler}
              rahmen={[]}
              aktiv={null}
              onAktiv={() => undefined}
              seite={seite}
              onSeite={setSeite}
              dokument="des Dokuments"
              liest={beleg.liest_gerade === true}
              onNeuLaden={neuLaden}
            />
          </div>
        ) : null}
        <Verweisknopf href="/dokumente" art="still" className="mt-a5">
          <IconPfeilLinks groesse={20} />
          Zurück zu den Dokumenten
        </Verweisknopf>
      </>
    );
  }

  return (
    <>
      <Seitenkopf
        titel={beleg?.name ?? "Dokument"}
        unterzeile={unterzeile}
        aktion={
          beleg?.kostenbeleg ? (
            <Verweisknopf href={`/belege/${encodeURIComponent(beleg.id)}`} art="sekundaer">
              Als Rechnung öffnen
            </Verweisknopf>
          ) : undefined
        }
      />

      {/* Der Dateiname klein unter dem Namen, und umbenennen (ADR 0277,
          #651). Der neue Name gilt sofort, auch im Kopf. */}
      {beleg ? (
        <div className="mt-a2 flex flex-wrap items-center gap-x-a2">
          <Dateiname beleg={beleg} name={beleg.name} />
          <Umbenennen
            beleg={beleg}
            name={beleg.name}
            onUmbenannt={(r) => setBeleg((b) => (b ? { ...b, name: r.name, name_von_hand: r.name_von_hand, name_nach_regel: r.name_nach_regel } : b))}
          />
        </div>
      ) : null}

      {/* Eine fehlende Seite (ADR 0446, #1464): eine ruhige Zeile ueber den
          Angaben, kein Kasten (Entwurf von Nico, 2026-10-30). Vor der
          Uebernahme eines Vertrags nennt sie sein Pruefbildschirm. */}
      {beleg && !beleg.ohne_datei && (!vertragOffen || nachgereicht) ? (
        <FehlendeSeiteZeile
          key={`${beleg.id}-${stand}`}
          belegId={beleg.id}
          satz={nachgereicht?.satz ?? null}
          hinweise={nachgereicht?.hinweise}
          onNachgereicht={wennNachgereicht}
          className="mt-a4"
        />
      ) : null}

      {fehler ? (
        <Hinweis art="fehler" titel="Dokument nicht geladen" className="mt-a5">
          {fehler}
        </Hinweis>
      ) : null}

      {beleg === null && !fehler ? <p className="mt-a5 text-klein text-text/60">Dokument wird geladen …</p> : null}

      {/* Wohin die Werte gegangen sind (Issue #440). Seit ADR 0306 eine
          Zeile mit Verweis statt eines eigenen Kastens: ueber den Angaben
          steht hoechstens ein Kasten. Der Stift an jeder Angabe fuehrt
          dorthin, wo sie heute gilt. */}
      {/* Bei der Rechnung steht der Weg schon oben im Kopf ("Als Rechnung
          öffnen"); ein Satz darunter sagte dasselbe noch einmal. */}
      {beleg?.vom_nutzer_geprueft && ziel && !beleg.kostenbeleg ? (
        <p className="mt-a4 text-klein text-text/70">
          {ziel.satz}{" "}
          {/* Mit Rueckweg auf dieses Dokument (ADR 0373, #1041). */}
          <Textverweis href={ziel.href} rueckziel="hier">{ziel.verweis}</Textverweis>
        </p>
      ) : null}

      {/* Gelesen und uebernommen, Feld fuer Feld (Issue #440, ADR 0173). Nur
          bei einem geprueften Dokument: vorher ist nichts uebernommen, und der
          Baustein zeigt ohne Zeilen ohnehin nichts. */}
      {abrechnungGeprueft && aenderung ? (
        <Karte className="mt-a5">
          <VorauszahlungsaenderungAbschnitt aenderung={aenderung} objekte={objekte} className="border-t-0 pt-0" />
        </Karte>
      ) : null}

      {beleg?.vom_nutzer_geprueft ? (
        <Feldabgleichansicht
          belegId={beleg.id}
          dokument="des Dokuments"
          im={geltendeArt(beleg) === "mietvertrag" ? "im Mietvertrag" : "im Dokument"}
          onGeladen={setAbgleichZeigtBlatt}
          onBearbeiten={ziel ? () => router.push(mitRueckziel(ziel.href, `/dokumente/${encodeURIComponent(id)}`)) : undefined}
          /* Entfernen am Ende der Angaben (2026-10-07); unten nur, solange
             die Angaben nicht stehen. Die Rechnungsseite traegt den Knopf
             seit dem 2026-10-13 oben unter dem Kopf (#1037); diese Seite
             ist dabei nicht mitgezogen. */
          fuss={<>{nachtragKarte}<div className="flex flex-wrap items-start gap-x-a5">{nachreichen}{entfernen}</div></>}
          zusatzRahmen={nachtragRahmen}
          zusatzAktiv={nachtragAktiv}
        />
      ) : null}

      {vertragGeprueft && erhoehungen && erhoehungen.length > 0 ? <ErhoehungenNachUebernahme anpassungen={erhoehungen} /> : null}

      {/* Die Karte bringt ihr eigenes Blatt mit, dann steht das schlichte
          nicht noch einmal da. */}
      {beleg && abrechnungImArchiv ? (
        /* PLATZHALTER: Wortlaut der Meldungsdurchsicht. */
        <Hinweis art="neutral" titel="Liegt im Archiv" className="mt-a5" aktion={
          <Textknopf kompakt onClick={() => {
            setArchivFehler(null);
            api().zurueckholen(beleg.id)
              .then(() => setStand((x) => x + 1))
              .catch((f: unknown) => setArchivFehler(f instanceof ApiFehler ? f.message : "Die Abrechnung ließ sich nicht zurückholen."));
          }}>Zurückholen</Textknopf>
        }>
          Die Abrechnung gehört zu keinem Ihrer Objekte und ist nicht übernommen.
          {archivFehler ? <span className="mt-a1 block text-red">{archivFehler}</span> : null}
        </Hinweis>
      ) : null}

      {beleg && eigeneAbrechnung ? (
        <div className="mt-a5">
          <Abrechnungspruefung
            beleg={beleg}
            vorschlag={abrechnung?.vorschlag ?? null}
            fehler={abrechnung?.fehler ?? null}
            objekte={objekte}
            onObjekteGeaendert={setObjekte}
            onUebernommen={() => uebernommen("Übernommen. Die Angaben der Abrechnung stehen am Objekt.")}
            /* Auch nach Aufteilen oder Zusammenfuegen, nicht nur nach dem
               Entfernen: neu laden, und erst wenn es weg ist, zur Liste. */
            onEntfernt={nachAenderung}
            /* Im Archiv bleibt das Dokument erreichbar: hier neu laden (#942). */
            onArchiviert={() => setStand((x) => x + 1)}
            onArtGeaendert={() => setStand((x) => x + 1)}
            imSeitenkopf
          />
        </div>
      ) : null}

      {beleg && vertragOffen ? (
        <div className="mt-a5">
          <Vertragspruefung
            beleg={beleg}
            vorschlag={vertrag?.vorschlag ?? null}
            fehler={vertrag?.fehler ?? null}
            objekte={objekte}
            bekannteObjekte={bekannteObjekte?.id === id ? bekannteObjekte.liste : null}
            mehrheit={vertrag?.mehrheit ?? null}
            imSeitenkopf
            onUebernommen={() => uebernommen("Übernommen. Das Mietverhältnis ist angelegt.")}
            /* Als frueherer Vertrag abgelegt (ADR 0213): neu laden, die Seite
               zeigt ihn dann als abgelegt. */
            onAbgelegt={() => setStand((x) => x + 1)}
            onEntfernt={nachAenderung}
            onBestaetigt={() => setStand((x) => x + 1)}
            onArtGeaendert={() => setStand((x) => x + 1)}
            onBestandNeu={async () => setObjekte(await api().objekteLaden())}
            onVorschlagNeu={async () => {
              const v = await api().vertragsvorschlag(id).catch(() => null);
              if (v) setVertrag((alt) => ({ vorschlag: v, fehler: null, mehrheit: alt?.mehrheit ?? null }));
            }}
          />
        </div>
      ) : null}

      {beleg && anpassungOffen && objekte ? (
        <div className="mt-a5">
          <Anpassungspruefung beleg={beleg} objekte={objekte} onAngewendet={() => { if (!nachSpeichern()) setStand((x) => x + 1); }} />        </div>
      ) : null}

      {beleg && artOffen ? (
        /* Ein Kasten, wie der gleiche Fall auf der Karte der eigenen
           Abrechnung („Ist das wirklich Ihre Abrechnung?“). Bestaetigt mit
           Kosten, geht es gleich zur Rechnung: dort wird sie geprueft. */
        <Hinweis art="pruefen" titel="Stimmt die Art dieses Dokuments?" className="mt-a5">
          Hochgeladen unter „{UPLOADART_TEXT.betriebskostenabrechnung}“, also bei den Abrechnungen, die Sie selbst
          verschickt haben. Bestätigen Sie die Art: danach wird das Dokument wie eine Rechnung geprüft und zählt zu den Kosten.
          <ArtWahl
            beleg={beleg}
            erwartet={geltendeArt(beleg)!}
            knopftext={`Ja, als ${DOKUMENTART_TEXT[geltendeArt(beleg)!]} bestätigen`}
            onGeaendert={async () => {
              const neu = (await api().belegeAuflisten()).find((x) => x.id === id);
              if (neu?.kostenbeleg) router.push(`/belege/${encodeURIComponent(id)}`);
              else setStand((x) => x + 1);
            }}
          />
        </Hinweis>
      ) : null}

      {nurAbgelegt ? (
        <p className="mt-a4 text-klein text-text/70">Abgelegt zum Nachsehen. Aus diesem Dokument wird nichts übernommen.</p>
      ) : null}
      {/* Beim Mietverhaeltnis ablegen (ADR 0480, Punkt 6; #1609, Notiz 13). */}
      {beleg && nurAbgelegt && objekte && !spalte ? (
        <AblageBeimMietverhaeltnis beleg={beleg} objekte={objekte} onGeaendert={() => setStand((x) => x + 1)} className="mt-a3" />
      ) : null}
      {/* Die Art jedes Dokuments laesst sich aendern, solange nichts
          uebernommen ist (ADR 0480, Punkt 4; #1609, Befund B5). Der Vertrag
          hat die Wahl in seiner Karte, Abrechnung und Anpassung in ihrem
          Pruefbildschirm (ADR 0483). Nur ablegen ist „Sonstiges“ in der
          Wahl (Punkt 5). */}
      {beleg && artAenderbar && !spalte ? (
        <ArtAendern beleg={beleg} onGeaendert={() => setStand((x) => x + 1)} className="mt-a3" />
      ) : null}

      {/* Eine nachgereichte Seite an diesem uebernommenen Vertrag: was sie
          ergaenzt, mit „prüfen“, uebernommen mit „Übernehmen“ (ADR 0435).
          Steht der Abgleich, sitzt sie in seiner rechten Spalte neben dem
          Blatt, sonst hier. */}
      {nachtragKarte && !abgleichZeigtBlatt ? <div className="mt-a5">{nachtragKarte}</div> : null}

      {beleg?.ohne_datei ? (
        /* Statt des Blattes (ADR 0383, #1153): nie „wird gelesen“. */
        <p className="mt-a4 text-klein text-text/70">Ohne Datei. Diese Rechnung ist von Hand eingegeben.</p>
      ) : beleg && spalte ? (
        /* Das Blatt links, rechts die Werkzeugspalte mit allen Handlungen
           untereinander, statt „Weitere“ (ADR 0504, Punkt 5; #1721). Am
           schmalen Bildschirm steht die Spalte unter dem Blatt. */
        <div className="mt-a5 grid gap-a5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <Karte>
          <Blattansicht
            ansicht={blatt}
            fehler={blattfehler}
            rahmen={nachtragRahmen}
            aktiv={nachtragAktiv}
            onAktiv={setNachtragAktiv}
            seite={seite}
            onSeite={setSeite}
            dokument="des Dokuments"
            /* Solange gelesen wird: der Balken ueber dem Blatt (Nico 2026-10-16). */
            liest={beleg.liest_gerade === true}
            onNeuLaden={neuLaden}
          />
        </Karte>
        <aside aria-label="Werkzeuge" className="flex flex-col gap-a4">
          {!beleg.objekt_id && !beleg.vom_nutzer_geprueft && objekte ? (
            <ObjektWaehlen beleg={beleg} objekte={objekte} onZugeordnet={() => {
              mitteilen("Zugeordnet.");
              setStand((x) => x + 1);
            }} />
          ) : null}
          {nurAbgelegt && objekte ? (
            <AblageBeimMietverhaeltnis beleg={beleg} objekte={objekte} onGeaendert={() => setStand((x) => x + 1)} />
          ) : null}
          {artAenderbar ? <ArtAendern beleg={beleg} onGeaendert={() => setStand((x) => x + 1)} /> : null}
          {weitereKnoepfe.length > 0 ? (
            <div className="flex flex-col items-start gap-a3 border-t border-beige-32 pt-a4">{weitereKnoepfe}</div>
          ) : null}
        </aside>
        </div>
      ) : null}

      {/* Das Abrechnungspaket eines Messdienstes hat hier seinen
          Pruefbildschirm: was der Kern gelesen und geprueft hat, und die
          Rueckfrage zur Heizungsart (Issue #267, ADR 0179). Fuer jedes andere
          Dokument bleibt es beim Nachsehen. */}
      {beleg?.paket ? (
        <Paketpruefung beleg={beleg} paket={beleg.paket} objekt={objekt} onObjektGespeichert={setObjekt} />
      ) : null}

      {/* Links „Zurück“, rechts „Weitere“; aufgeklappt stehen Zusammenfuegen,
          Dateien, Nachreichen und Entfernen in einer eigenen Zeile darunter
          (Testlauf 2026-11-02, Notiz 4). Die Rueckfrage zum Entfernen bricht
          dort wie bisher ueber die ganze Breite um. */}
      <div className="mt-a5 flex flex-wrap items-center gap-a3">
        {/* Mit Rueckziel dorthin, sonst zur Liste (ADR 0504, Punkt 7). */}
        {rueck ? (
          <Suspense fallback={null}><Rueckknopf className="mr-auto" /></Suspense>
        ) : (
          <Verweisknopf href="/dokumente" art="still" className="mr-auto">
            <IconPfeilLinks groesse={20} />
            Zurück zu den Dokumenten
          </Verweisknopf>
        )}
        {/* Steht die Werkzeugspalte, sind die Knoepfe dort. */}
        {weitereKnoepfe.length > 0 && !spalte ? (
          <>
            <Textknopf onClick={() => setWeitere((w) => !w)} aria-expanded={weitere} className="text-klein">
              Weitere
              <IconRunter groesse={16} className={`ml-a1 uebergang-bedien ${weitere ? "rotate-180" : ""}`} />
            </Textknopf>
            {weitere ? <div className="flex basis-full flex-wrap items-center justify-end gap-a3">{weitereKnoepfe}</div> : null}
          </>
        ) : null}
      </div>
    </>
  );
}
