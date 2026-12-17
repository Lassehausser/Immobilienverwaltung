"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { mitRueckziel } from "@/app/rueckziel";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis, Karte } from "@/components/schale";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { IconHaken } from "@/components/icons";
import {
  Ablaufkopf,
  Hauptkarte,
  Schritt,
  Schrittfolge,
  Striche,
  Verweisliste,
  Verweiszeile,
  standNachReihe,
} from "@/components/formregeln";
import {
  amServer,
  api,
  ApiFehler,
  belegOffen,
  LAUFSCHRITTE,
  type Abrechnung,
  type Bankverbindung,
  type Beleg,
  type Finanzuebersicht,
  type OffeneZustimmung,
  type OffeneRueckfragen,
  type Vorauszahlungsaenderung,
  type Schreibaufgabe,
  type OffenePunkteJeObjekt,
  type Objekt,
  type Profil,
} from "@/app/anbindung";
import { abrechnungsjahr, anzahl } from "@/app/anbindung/format";
import { Lueckenkarten } from "@/components/lueckenkarten";
import { objekteUndOffeneLaden } from "./frisch-laden";
import { StartUebersicht, aufgabenBilden, rueckfrageAufgabe, type Frist } from "@/components/start-uebersicht";
import type { Luecke } from "@/app/einrichtung/abschluss/vollstaendigkeit";
import { stammdatenLuecken } from "@/components/stammdatenluecken";
import { heuteOrtszeit } from "@/app/tagesgruss";
import { MieteingaengeFenster, useMieteingaenge } from "@/components/mieteingaenge";
import { einheitName } from "@/app/texte/einheitwahl";
import { ZENTRALE_OFFEN_KNOPF, ZENTRALE_OFFEN_SATZ, ZENTRALE_OFFEN_TITEL } from "@/app/texte/objekt-anlegen";

/* ===========================================================================
   Start - die Seite, auf der die Anwendung aufgeht.

   Bis zum 2026-09-10 fuehrte die Weiche in app/page.tsx nach der Einrichtung
   geradewegs auf /objekte. Der Vermieter stand damit vor einer Liste seiner
   Haeuser und musste sich selbst zusammensuchen, was noch fehlt und wo er
   weitermacht. ADR 0076 hat dieselbe Luecke beschrieben und mit dem gefuehrten
   Rundgang beantwortet - der erklaert die Bereiche aber genau einmal.

   Diese Seite beantwortet die andere Frage, und zwar bei jedem Aufruf: was
   fehlt noch, und was ist als Naechstes zu tun. Sie ist damit der Ort, an dem
   spaetere Bereiche zusammenlaufen; heute traegt sie die Einrichtung.
   → ADR 0082

   Drei Regeln, die den Entwurf bestimmen:

   1. **Kein Armaturenbrett.** Keine Kachelreihen, keine Diagramme, keine
      Summen. Was hier steht, ist entweder eine offene Aufgabe oder ein Weg
      zurueck in eine angefangene Arbeit.

   2. **Keine Zahl zum zweiten Mal.** Der Zaehler an "Belege" in der
      Navigation und die Statusmarken auf den Objektkarten bleiben die
      Wahrheit; diese Seite verweist darauf, statt sie zu wiederholen. Die
      einzige eigene Zahl ist der Fortschritt der Einrichtung.

   3. **Jeder offene Punkt hat ein Ziel.** Ein Hinweis ohne Weg dorthin ist
      ein Vorwurf.
   =========================================================================== */

/* Das Bankkonto steht nur auf der Liste, wenn die Angabe vom Server kommt.

   In der Stellung "gemischt" haengt `bankverbindungenAuflisten` noch am Mock,
   und der gibt immer dieselben zwei erfundenen Konten zurueck. Die Zeile stand
   damit bei jedem Vermieter auf "erledigt, 2 Konten verbunden" - auch bei
   einem, der nie eines verbunden hat, und verbinden kann heute niemand:
   ein Anbieter ist nicht angebunden.

   Eine einzige Zeile, die etwas erfindet, nimmt den anderen fuenf den Glauben.
   Deshalb faellt sie weg, bis der Aufruf am Server haengt - und erscheint dann
   von selbst wieder, ohne dass jemand daran denken muss. Entscheidung des
   Projektinhabers vom 2026-09-10. → offener Punkt an ADR 0082 */
const BANK_AM_SERVER = amServer("bankverbindungenAuflisten");

/* Ein Punkt der Einrichtung: erledigt oder offen, und wenn offen, mit genau
   einem Ort, an dem er erledigt wird.

   `freiwillig` trennt, was die Abrechnung braucht, von dem, was sie nur
   bequemer macht. Der Fortschritt zaehlt nur das Erste - sonst stuende die
   Einrichtung dauerhaft bei "5 von 6", weil ein Bankkonto fehlt, das niemand
   verlangt hat. */
type Punkt = {
  schluessel: string;
  titel: string;
  erledigt: boolean;
  /* Was dasteht, solange der Punkt offen ist: was fehlt und wofuer es
     gebraucht wird. Ein Satz, keine Aufforderung im Befehlston. */
  offen: string;
  pfad: string;
  knopf: string;
  freiwillig?: boolean;
};

/* Die Anschrift des Vermieters steht als Absender auf jedem Blatt, das an
   einen Mieter geht (siehe den Abschluss-Schritt). Fehlt sie, steht dort ein
   Gedankenstrich. Nachgetragen wird sie unter "Einstellungen", nicht in der
   Einrichtung: bis zum 2026-09-19 fuehrte der Punkt auf Schritt 2 und setzte
   den Vermieter danach im Upload-Schritt ab (ADR 0132). */
function anschriftVollstaendig(p: Profil | null): boolean {
  const a = p?.rechnungsadresse;
  return Boolean(a && a.strasse.trim() && a.hausnummer.trim() && a.plz.trim() && a.ort.trim());
}

/* Objekte ohne eine einzige Wohnung. Ohne Wohnung gibt es nichts zu
   verteilen. */
function ohneEinheiten(objekte: Objekt[]): Objekt[] {
  return objekte.filter((o) => o.einheiten.length === 0);
}

/* Was die Abrechnung an Mietverhaeltnissen anhaelt, vom Server (ADR 0273,
   Issue #624). Bis zum 2026-10-07 rechnete die Seite beides selbst
   (`ohneMietverhaeltnis`, `ohneStammdaten`) und meldete auch, was keine
   Abrechnung anhaelt: eine Personenzahl, wo nicht nach Personen verteilt
   wird, oder eine einzelne leere Einheit in einem sonst vermieteten Objekt. */
type Hindernis = OffenePunkteJeObjekt["hindernisse"][number];

/* Objekte, in deren faelligem Jahr kein Mietverhaeltnis erfasst ist. */
function ohneMietverhaeltnis(objekte: Objekt[], offene: OffenePunkteJeObjekt[]): Objekt[] {
  return objekte.filter((o) => offene.some((p) => p.objekt_id === o.id && p.hindernisse.some((h) => h.art === "kein_mietverhaeltnis")));
}

/* Mietverhaeltnisse ohne Vorauszahlung oder ohne Personenzahl, mit dem Namen
   ihrer Einheit. Der Name kommt aus dem Bestand, das Fehlen vom Server. */
function ohneStammdaten(objekte: Objekt[], offene: OffenePunkteJeObjekt[]): { objekt: Objekt; einheit: string; fehlt: string }[] {
  const raus: { objekt: Objekt; einheit: string; fehlt: string }[] = [];
  for (const o of objekte) {
    const hindernisse: Hindernis[] = offene.find((p) => p.objekt_id === o.id)?.hindernisse ?? [];
    for (const e of o.einheiten) {
      for (const mv of e.mietverhaeltnisse) {
        const fehlt: string[] = [];
        if (hindernisse.some((h) => h.art === "keine_vorauszahlung" && h.mietverhaeltnis === mv.id)) fehlt.push("Vorauszahlung");
        if (hindernisse.some((h) => h.art === "keine_personenzahl" && h.mietverhaeltnis === mv.id)) fehlt.push("Personenzahl");
        if (fehlt.length > 0) raus.push({ objekt: o, einheit: e.bezeichnung, fehlt: fehlt.join(" und ") });
      }
    }
  }
  return raus;
}

/* Die Aufzaehlung im Fliesstext: "Lindenallee 14a", "Lindenallee 14a und
   Rheinweg 3", "Lindenallee 14a, Rheinweg 3 und zwei weitere". Mehr als drei
   Namen liest niemand mehr; ab da zaehlt die Zahl. */
function nennen(namen: string[]): string {
  if (namen.length === 0) return "";
  if (namen.length === 1) return namen[0];
  if (namen.length === 2) return `${namen[0]} und ${namen[1]}`;
  /* Ab drei Namen nur der erste und die Zahl: der Satz auf der Karte bleibt
     damit kurz, gleich wie viele Einheiten betroffen sind (2026-09-30). */
  return `${namen[0]} und ${anzahl(namen.length - 1)} weiteren`;
}

/* Einheiten ohne jedes Mietverhältnis als Karten „Mietverhältnis anlegen",
   wie auf dem Abschluss (ADR 0207). Nur die angeklickten. */
function mvLuecken(objekte: Objekt[], einheitIds: string[]): Luecke[] {
  return objekte.flatMap((o) =>
    o.einheiten.flatMap((e, ei) =>
      einheitIds.includes(e.id) && e.wird_vermietet && e.mietverhaeltnisse.length === 0
        ? [{
            text: `${o.bezeichnung}, ${einheitName(e.bezeichnung, ei + 1)}: Die Einheit ist vermietet, aber es gibt noch kein Mietverhältnis.`,
            href: `/objekte/${encodeURIComponent(o.id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}`,
            ziel: { art: "mietverhaeltnis" as const, objektId: o.id, einheitId: e.id },
          }]
        : [],
    ),
  );
}

function punkteBilden(
  profil: Profil | null,
  objekte: Objekt[],
  belege: Beleg[],
  banken: Bankverbindung[],
  /* Null: der Server hat nicht geantwortet. Dann fehlen die beiden Punkte,
     die an ihm haengen, statt etwas zu behaupten. */
  offene: OffenePunkteJeObjekt[] | null,
): Punkt[] {
  const punkte: Punkt[] = [];

  /* Reihenfolge ist Absicht: sie folgt dem Weg, den die Einrichtung geht.
     Wer die Liste von oben abarbeitet, baut den Bestand in der Reihenfolge
     auf, in der eines auf dem anderen steht. */

  punkte.push({
    schluessel: "anschrift",
    titel: "Ihre Anschrift",
    erledigt: anschriftVollstaendig(profil),
    offen:
      "Ihre Anschrift fehlt, sie steht als Absender auf der Abrechnung.",
    pfad: "/einstellungen/konto",
    knopf: "Anschrift eintragen",
  });

  const leer = ohneEinheiten(objekte);
  punkte.push({
    schluessel: "objekt",
    titel: "Ein Objekt",
    erledigt: objekte.length > 0,
    offen:
      "Es ist noch kein Objekt angelegt.",
    pfad: "/objekte",
    knopf: "Objekt anlegen",
  });

  /* Die drei folgenden Punkte erscheinen erst, wenn es ein Objekt gibt.
     Vorher waeren sie drei Meldungen ueber dieselbe Ursache. */
  if (objekte.length > 0) {
    punkte.push({
      schluessel: "wohnungen",
      titel: "Die Einheiten",
      erledigt: leer.length === 0,
      offen: `Bei ${nennen(leer.map((o) => o.bezeichnung))} fehlen die Einheiten.`,
      pfad: `/objekte/${leer[0]?.id ?? objekte[0].id}`,
      knopf: "Einheiten erfassen",
    });

    const ohneMv = offene ? ohneMietverhaeltnis(objekte, offene) : [];
    const ersteMv = ohneMv[0];
    if (offene) {
      punkte.push({
        schluessel: "mietverhaeltnisse",
        titel: "Die Mietverhältnisse",
        erledigt: ohneMv.length === 0,
        offen: `Bei ${nennen(ohneMv.map((o) => o.bezeichnung))} ist kein Mietverhältnis erfasst.`,
        pfad: ersteMv
          ? `/objekte/${ersteMv.id}/mietverhaeltnisse`
          : `/objekte/${objekte[0].id}/mietverhaeltnisse`,
        knopf: "Mietverhältnis erfassen",
      });
    }

    /* Vorauszahlung und Personenzahl haengen am Mietverhaeltnis. Solange
       eines fehlt, ist der Punkt nicht offen, sondern noch nicht beurteilbar -
       und ein Punkt, der etwas als fehlend meldet, was es noch gar nicht
       geben kann, ist eine Falschmeldung. Er erscheint deshalb erst, wenn
       jede vermietete Wohnung ihr Mietverhaeltnis hat. */
    if (offene && ohneMv.length === 0) {
      const ohneSt = ohneStammdaten(objekte, offene);
      const ersteSt = ohneSt[0];
      punkte.push({
        schluessel: "stammdaten",
        titel: "Vorauszahlungen und Personenzahlen",
        erledigt: ohneSt.length === 0,
        offen: ersteSt
          ? `Bei ${nennen(ohneSt.map((x) => x.einheit))} ${ersteSt.fehlt.includes(" und ") ? "fehlen" : "fehlt"} die ${ersteSt.fehlt}.`
          : "",
        pfad: ersteSt
          ? `/objekte/${ersteSt.objekt.id}/mietverhaeltnisse`
          : `/objekte/${objekte[0].id}/mietverhaeltnisse`,
        knopf: "Angaben ergänzen",
      });
    }
  }

  /* Belege: zwei verschiedene Zustaende hinter einem Punkt. Keiner erfasst
     ist etwas anderes als erfasst und ungeprueft, und der Satz sagt, welcher
     der beiden vorliegt. Die Zahl selbst steht in der Navigation und auf der
     Belege-Seite; hier steht sie, weil der Satz sonst nichts aussagt. */
  const offeneBelege = belege.filter((b) => belegOffen(b).length > 0);
  punkte.push({
    schluessel: "belege",
    titel: "Die Rechnungen",
    erledigt: belege.length > 0 && offeneBelege.length === 0,
    offen:
      belege.length === 0
        ? "Es ist noch keine Rechnung erfasst."
        : `${anzahl(offeneBelege.length)} ${offeneBelege.length === 1 ? "Rechnung ist" : "Rechnungen sind"} noch unvollständig.`,
    pfad: "/dokumente?art=rechnung",
    knopf: belege.length === 0 ? "Rechnung erfassen" : "Rechnungen prüfen",
    /* Freiwillig seit dem 2026-09-30 (Wunsch des Projektinhabers): wer
       einrichtet, hat oft noch keine Rechnung zur Hand. Die Abrechnung
       braucht sie trotzdem - deshalb steht der Punkt danach unter „Zu tun". */
    freiwillig: true,
  });

  /* Freiwillig, und deshalb zuletzt und ausserhalb des Fortschritts. Ohne
     Bankkonto traegt der Vermieter die eingegangenen Zahlungen selbst ein -
     das ist umstaendlicher, aber kein Mangel. Zur Bedingung siehe oben. */
  if (BANK_AM_SERVER) {
    punkte.push({
      schluessel: "bank",
      titel: "Ein Bankkonto",
      erledigt: banken.length > 0,
      offen:
        "Ohne Bankkonto tragen Sie Zahlungen selbst ein.",
      pfad: "/einstellungen/bankverbindungen",
      knopf: "Bankkonto verbinden",
      freiwillig: true,
    });
  }

  return punkte;
}

export default function Start() {
  const [profil, setProfil] = useState<Profil | null>(null);
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [belege, setBelege] = useState<Beleg[]>([]);
  const [banken, setBanken] = useState<Bankverbindung[]>([]);
  const [abrechnungen, setAbrechnungen] = useState<Abrechnung[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Ob die Karten zum Ergänzen offen sind, und mit welcher sie beginnen. */
  const [kartenAb, setKartenAb] = useState<number | null>(null);
  /* Einheiten, für die gerade die Karte „Mietverhältnis anlegen" offen ist. */
  const [ersteMv, setErsteMv] = useState<string[] | null>(null);
  /* Die Finanzen des laufenden Jahres für die Übersicht; fehlen sie, steht
     die Übersicht ohne Geldzahlen da. */
  const [finanzen, setFinanzen] = useState<Finanzuebersicht | null>(null);
  /* Für die Aufgaben der Übersicht: offene Zustimmungen zu Mieterhöhungen. */
  const [zustimmungen, setZustimmungen] = useState<OffeneZustimmung[]>([]);
  /* Dokumente, die auf eine Antwort warten (ADR 0297, Entscheidung 3, Issue
     #744): ein offener Punkt wie jeder andere. */
  const [rueckfragen, setRueckfragen] = useState<OffeneRueckfragen["dokumente"]>([]);
  /* Neue Vorauszahlungen aus eigenen Abrechnungen (ADR 0325, #865). */
  const [aenderungen, setAenderungen] = useState<Vorauszahlungsaenderung[]>([]);
  /* Mieterhoehungsschreiben, die eine Entscheidung brauchen (ADR 0227, #906). */
  const [schreiben, setSchreiben] = useState<Schreibaufgabe[]>([]);
  /* Was der Abrechnung je Objekt fehlt (ADR 0273). */
  const [offene, setOffene] = useState<OffenePunkteJeObjekt[] | null>(null);
  /* Ob unter „Objekt anlegen“ etwas offen ist (ADR 0504, Punkt 8; #1719):
     es wird noch gelesen, ein Vertrag ist offen, oder Dokumente des Stapels
     warten auf Zuordnung oder Pruefung. Das sagt der Server
     (`stapelOffen`); faellt die Frage aus, steht die Karte nicht da. */
  const [objektAnlegenOffen, setObjektAnlegenOffen] = useState(false);
  useEffect(() => {
    let aktiv = true;
    api().stapelOffen()
      .then((st) => { if (aktiv) setObjektAnlegenOffen(st.wiederaufnehmen || st.liest || st.nachzuordnen.length > 0); })
      .catch(() => { /* ohne Antwort keine Karte */ });
    return () => { aktiv = false; };
  }, []);

  /* Der Weg zurueck, in beiden Ansichten der Zentrale: ueber der Hauptkarte
     der Einrichtung und ueber dem Ueberblick eines eingerichteten Kontos. */
  const objektAnlegenKarte = objektAnlegenOffen ? (
    <Hinweis
      art="pruefen"
      titel={ZENTRALE_OFFEN_TITEL}
      className="mt-a5"
      aktion={<Verweisknopf href="/objekte/neu" art="sekundaer" groesse="klein">{ZENTRALE_OFFEN_KNOPF}</Verweisknopf>}
    >
      {ZENTRALE_OFFEN_SATZ}
    </Hinweis>
  ) : null;

  /* Die Kachel „Mieteingang“ und ihr Fenster (ADR 0458, #1539). */
  const mieteingaenge = useMieteingaenge();
  const [mieteingaengeOffen, setMieteingaengeOffen] = useState(false);

  useEffect(() => {
    let aktiv = true;
    Promise.all([
      api().profilLaden(),
      api().objekteLaden(),
      api().belegeAuflisten(),
      /* Faellt der Punkt weg, braucht die Seite die Antwort nicht. Und wenn
         er bleibt, darf eine fehlende Route nicht die ganze Seite mitnehmen -
         die uebrigen fuenf Punkte stimmen dann ja weiterhin. */
      BANK_AM_SERVER
        ? api().bankverbindungenAuflisten().catch((): Bankverbindung[] => [])
        : Promise.resolve<Bankverbindung[]>([]),
      api().abrechnungenAuflisten(),
      /* Faellt aus wie das Bankkonto: die uebrigen Punkte stimmen weiter. */
      api().offenePunkteLesen().catch(() => null),
    ])
      .then(([p, o, b, k, a, op]) => {
        if (!aktiv) return;
        setProfil(p);
        setObjekte(o);
        /* Der Punkt "Rechnungen" zaehlt Rechnungen, nicht Mietvertraege
           (ADR 0078). */
        setBelege(b.filter((x) => x.kostenbeleg));
        setBanken(k);
        setAbrechnungen(a);
        setOffene(op);
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Der Start konnte nicht geladen werden.");
      });
    api().finanzenLaden(new Date().getFullYear())
      .then((f) => { if (aktiv) setFinanzen(f); })
      .catch(() => undefined);
    api().offeneZustimmungen()
      .then((z) => { if (aktiv) setZustimmungen(z); })
      .catch(() => undefined);
    api().offeneRueckfragen()
      .then((r) => { if (aktiv) setRueckfragen(r.dokumente); })
      .catch(() => undefined);
    api().vorauszahlungsaenderungenLesen()
      .then((v) => { if (aktiv) setAenderungen(v); })
      .catch(() => undefined);
    api().schreibenEinstufen()
      .then((e) => { if (aktiv) setSchreiben(e.filter((x): x is Schreibaufgabe => !x.archiv)); })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);

  /* Die Fristen der fälligen Abrechnungen, aus der Liste (Issue #491). Bis
     zum 2026-09-30 lud die Seite dafür je Zeitraumende eine ganze Prüfung
     nach, und die Fristen erschienen erst danach. Der Server rechnet sie in
     der Liste mit derselben Funktion wie in der Prüfung (`fristZu`). */
  const fristen = useMemo<Record<string, Frist>>(() => {
    const heute = heuteOrtszeit();
    return Object.fromEntries(
      abrechnungen
        .filter((a) => !a.abgeschlossen && a.zeitraum_bis < heute)
        .flatMap((a) => (a.frist_ende !== undefined && a.tage_bis_frist !== undefined
          ? [[a.id, { tage: a.tage_bis_frist, ende: a.frist_ende }]]
          : [])),
    );
  }, [abrechnungen]);

  /* Nach dem Ergaenzen ueber die Karten: Objekte UND offene Punkte, sonst
     bleibt die Seite trotz erledigter Angaben vor der Zentrale stehen
     (ADR 0328, Punkt 5; #943).

     Die offenen Punkte gelten erst, wenn die Karten zu sind. Sonst konnte die
     Seite schon waehrend der Karten in die Uebersicht wechseln, die Karten
     wurden dabei neu aufgebaut, und ein Satz wie "Die Angabe wurde nicht
     uebernommen" ging verloren (Durchsicht vom 2026-10-10). */
  const offeneNachher = useRef<OffenePunkteJeObjekt[] | undefined>(undefined);
  async function neuLaden(): Promise<Objekt[]> {
    const { objekte: frisch, offene: op } = await objekteUndOffeneLaden(api());
    setObjekte(frisch);
    if (op !== undefined) offeneNachher.current = op;
    return frisch;
  }
  function kartenZu() {
    const op = offeneNachher.current;
    offeneNachher.current = undefined;
    if (op !== undefined) setOffene(op);
  }

  const punkte = useMemo(
    () => (objekte === null ? [] : punkteBilden(profil, objekte, belege, banken, offene)),
    [profil, objekte, belege, banken, offene],
  );

  const pflicht = punkte.filter((p) => !p.freiwillig);
  const erledigt = pflicht.filter((p) => p.erledigt).length;
  /* Der naechste Schritt ist der erste offene Pflichtpunkt. Ist keiner mehr
     offen, ist es der erste offene freiwillige - und wenn auch der erledigt
     ist, ist die Einrichtung fertig und die Seite sagt genau das. */
  const naechster = pflicht.find((p) => !p.erledigt) ?? punkte.find((p) => !p.erledigt) ?? null;

  /* Angefangene Laeufe, neueste zuerst. Ein Lauf ohne Schritt ist noch nicht
     begonnen und steht hier nicht - die Seite zeigt Arbeit, die wartet, nicht
     Arbeit, die moeglich waere. */
  const laeufe = abrechnungen
    .filter((a) => a.lauf_schritt !== null)
    .sort((x, y) => y.zeitraum_bis.localeCompare(x.zeitraum_bis));

  if (fehler) {
    return (
      /* Bis zum 2026-09-23 hiess der Titel "Start nicht geladen": der Name der
         Seite und sonst nichts (Issue #348). Jetzt sagt er, was fehlt, und
         der Knopf, was hilft. */
      <Hinweis
        art="fehler"
        titel="Ihre Übersicht ließ sich nicht laden"
        aktion={<Knopf art="still" onClick={() => window.location.reload()}>Neu laden</Knopf>}
      >
        {fehler}
      </Hinweis>
    );
  }

  if (objekte === null) {
    return (
      <p role="status" className="text-klein text-text/60">
        Wird geladen
      </p>
    );
  }

  /* Sind alle Pflichtpunkte erledigt, ist die Einrichtung fertig, und die
     Seite wird zur Übersicht (2026-09-30). Freiwilliges steht dann unter
     „Zu tun", nicht mehr als Schritt. */
  const eingerichtet = pflicht.every((p) => p.erledigt);
  if (eingerichtet) {
    const luecken = stammdatenLuecken(objekte);
    const { aufgaben } = aufgabenBilden({
      objekte,
      belege,
      abrechnungen,
      zustimmungen,
      rueckfragen,
      vorauszahlungsaenderungen: aenderungen,
      schreiben,
      fristen,
      lueckenZahl: luecken.length,
      onLuecken: () => setKartenAb(0),
      onErstesMv: setErsteMv,
    });
    return (
      <>
        {kartenAb !== null && luecken.length > 0 ? (
          <Lueckenkarten
            luecken={luecken}
            objekte={objekte}
            beginnBei={kartenAb}
            neuLaden={async () => {
              const frisch = await neuLaden();
              return stammdatenLuecken(frisch);
            }}
            schliessen={() => { setKartenAb(null); kartenZu(); }}
          />
        ) : null}
        {ersteMv !== null && mvLuecken(objekte, ersteMv).length > 0 ? (
          <Lueckenkarten
            luecken={mvLuecken(objekte, ersteMv)}
            objekte={objekte}
            beginnBei={0}
            neuLaden={async () => {
              const frisch = await neuLaden();
              return mvLuecken(frisch, ersteMv);
            }}
            schliessen={() => { setErsteMv(null); kartenZu(); }}
          />
        ) : null}
        {objektAnlegenKarte}
        <StartUebersicht
          profil={profil}
          objekte={objekte}
          belege={belege}
          abrechnungen={abrechnungen}
          finanzen={finanzen}
          zustimmungen={zustimmungen}
          aufgaben={aufgaben}
          offene={offene}
          mieteingang={mieteingaenge.kachel}
          onMieteingang={() => setMieteingaengeOffen(true)}
        />
        {mieteingaengeOffen && mieteingaenge.stand ? (
          <MieteingaengeFenster stand={mieteingaenge.stand} onStand={mieteingaenge.setStand} onSchliessen={() => setMieteingaengeOffen(false)} />
        ) : null}
      </>
    );
  }

  const jetzt = naechster?.schluessel;
  const wartet = rueckfrageAufgabe(rueckfragen);
  const kopfzeile = (
    <Ablaufkopf
      name="Einrichtung"
      stand={
        erledigt === pflicht.length
          ? "abgeschlossen"
          : `${anzahl(erledigt)} von ${anzahl(pflicht.length)} erledigt`
      }
      staende={pflicht.map((p) => (p.erledigt ? "erledigt" : p.schluessel === jetzt ? "jetzt" : "offen"))}
    />
  );

  return (
    <>
      <Seitenkopf titel="Zentrale" unterzeile={profil?.anzeigename || undefined} />

      {kartenAb !== null && stammdatenLuecken(objekte).length > 0 ? (
        <Lueckenkarten
          luecken={stammdatenLuecken(objekte)}
          objekte={objekte}
          beginnBei={kartenAb}
          neuLaden={async () => {
            const frisch = await neuLaden();
            return stammdatenLuecken(frisch);
          }}
          schliessen={() => { setKartenAb(null); kartenZu(); }}
        />
      ) : null}

      {objektAnlegenKarte}

      {/* --- Hauptkarte (ADR 0211, Regel 1) ---------------------------------
          Eine Sache, ein Knopf. Die Begruendung steht hier und nicht noch
          einmal in der Liste darunter: dort traegt der Punkt nur die Marke
          „als Naechstes". */}
      {naechster ? (
        <Hauptkarte
          className="mt-a5"
          kopf={kopfzeile}
          titel={naechster.titel}
          aktion={
            naechster.schluessel === "stammdaten" && stammdatenLuecken(objekte).length > 0 ? (
              <Knopf art="primaer" onClick={() => setKartenAb(0)}>
                {naechster.knopf}
              </Knopf>
            ) : (
              <Verweisknopf href={naechster.pfad} rueckziel="hier" art="primaer">
                {naechster.knopf}
              </Verweisknopf>
            )
          }
        >
          {naechster.offen}
        </Hauptkarte>
      ) : (
        <Hauptkarte
          className="mt-a5"
          kopf={kopfzeile}
          marke={null}
          titel={
            <span className="flex items-center gap-a3">
              <span className="grid size-[28px] shrink-0 place-items-center rounded-full bg-green-08 text-green">
                <IconHaken groesse={18} />
              </span>
              Alles erfasst
            </span>
          }
        >
          Die Einrichtung ist vollständig. Sie können die Abrechnung starten.
        </Hauptkarte>
      )}

      {/* Dokumente, die auf eine Antwort warten (ADR 0297, Entscheidung 3):
          die Einrichtung laesst weitergehen, der Punkt bleibt stehen. */}
      {wartet ? (
        <Hinweis
          art="pruefen"
          titel={wartet.titel}
          className="mt-a5"
          aktion={<Verweisknopf href={wartet.href ?? "/start"} rueckziel="hier" art="sekundaer" groesse="klein">{wartet.aktion}</Verweisknopf>}
        >
          {wartet.text}
        </Hinweis>
      ) : null}

      {/* --- Angefangene Abrechnungen (Regel 5: Angefangenes vorn) ----------
          Ohne angefangenen Lauf faellt der Abschnitt weg - eine leere
          Ueberschrift ist keine Auskunft. */}
      {laeufe.length > 0 ? (
        <section className="mt-a6">
          <h3>Angefangene Abrechnungen</h3>
          <Verweisliste className="mt-a3">
            {laeufe.map((a) => {
              const nr = LAUFSCHRITTE.findIndex((s) => s.schluessel === a.lauf_schritt);
              const schritt = LAUFSCHRITTE[nr];
              return (
                <Verweiszeile
                  key={a.id}
                  href={`/abrechnungen/${encodeURIComponent(a.id)}/${a.lauf_schritt}`}
                  titel={`Betriebskostenabrechnung ${abrechnungsjahr(a)}`}
                  unterzeile={`${a.objekt_bezeichnung}, Schritt ${anzahl(nr + 1)} von ${anzahl(LAUFSCHRITTE.length)}: ${schritt?.text ?? ""}`}
                  verb="Fortsetzen"
                >
                  <Striche fest staende={LAUFSCHRITTE.map((_, i) => standNachReihe(i, nr))} />
                </Verweiszeile>
              );
            })}
          </Verweisliste>
        </section>
      ) : null}

      {/* --- Der Weg (Regel 4) ----------------------------------------------
          Die Reihenfolge war schon immer Absicht; die Linie zwischen den
          Marken macht sie sichtbar. */}
      <section className="mt-a6">
        <h3>Der Weg zur Abrechnung</h3>
        <Karte className="mt-a3">
          <Schrittfolge>
            {punkte.map((p) => {
              const stand = p.erledigt ? "erledigt" : p.schluessel === jetzt ? "jetzt" : "offen";
              return (
                <Schritt
                  key={p.schluessel}
                  stand={stand}
                  freiwillig={p.freiwillig}
                  titel={p.titel}
                  zusatz={
                    stand === "jetzt" ? "als Nächstes" : p.freiwillig && stand === "offen" ? "freiwillig" : undefined
                  }
                  aktion={
                    stand === "offen" ? (
                      <Link
                        /* Mit Rueckweg zur Zentrale (ADR 0373, #1041). */
                        href={mitRueckziel(p.pfad, "/start")}
                        className="text-klein font-medium text-navy underline-offset-4 no-underline hover:underline uebergang-bedien"
                      >
                        {p.knopf}
                      </Link>
                    ) : undefined
                  }
                  /* Ohne Unterzeile unter dem Titel, seit dem 2026-09-30
                     (Wunsch des Projektinhabers): Haken, Titel und Verweis
                     sagen den Stand; was offen ist, erklaert die Karte oben. */
                />
              );
            })}
          </Schrittfolge>
        </Karte>
      </section>
    </>
  );
}
