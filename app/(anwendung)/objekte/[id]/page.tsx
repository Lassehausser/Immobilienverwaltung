"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { rueckzielAus } from "@/app/rueckziel";
import { Seitenkopf } from "@/components/seitenkopf";
import { Karte, Hinweis } from "@/components/schale";
import { Maengelliste } from "@/components/maengelliste";
import { Info, Kontrollkaestchen, Pflichthinweis } from "@/components/feld";
import { Knopf, Textverweis, Textknopf, Verweisknopf } from "@/components/knopf";
import { IconDreieck, IconPfeilLinks, IconPlus, VollBeleg, VollDokument } from "@/components/icons";
import {
  ObjektFormular,
  ausObjekt,
  neuesObjektForm,
  neueEinheitForm,
  alsObjektaenderung,
  fehlendeAdresse,
  gleicheAnschrift,
  dubletteOffen,
  objektfehlerVomServer,
  objektstelle,
  type ObjektForm,
  type EinheitForm,
} from "@/components/objektformular";
import { api, ApiFehler, belegOffen, type Abrechnung, type Beleg, type Objekt, type Objektaenderung, type OffenePunkteJeObjekt } from "@/app/anbindung";
import { Ablageflaeche, schonErledigt, stapelSatz } from "@/components/upload";
import { Zustimmungsfragen } from "@/components/zustimmung";
import { MietanpassungFormular, erfolgstext, laeuftNoch } from "@/components/miete-anpassen";
import { praxisjahrSuchen } from "@/components/umlagepraxis";
import { ObjektAusUnterlagen } from "@/components/objekt-aus-unterlagen";
import { objektWarnungen } from "@/components/objekt-punkte";
import { OBJEKT_NEU_FUER } from "@/components/objekt-fall";
import { abrechnungsjahr, anzahl, betrag, datum } from "@/app/anbindung/format";
import { objektTitel } from "@/app/texte/objektwahl";
import { VerbrauchsanteilVorschlag } from "@/components/verbrauchsanteil-vorschlag";
import { ObjektBlock } from "@/components/objekt-uebersicht";
import { Stiftknopf } from "@/components/uebersicht";
import { ZahlungskontoAbschnitt } from "@/components/zahlungskonto";
import { ObjektKopf, OffenePunkte, EinheitZeile, aktuellesMv, type OffenerPunkt } from "@/components/objekt-ansicht";
import { flaechenherkunftNachAendern } from "@/app/anbindung/flaechenherkunft";
import { abrechnungsziel } from "@/app/abrechnungsziel";
import { Umsatzliste, Umsatzzeile } from "@/components/umsatzliste";
import { fehlendeEinheitspflicht, einheitspflichtFehler, einrichtungspflichtFehler, prinzipFehlt } from "@/components/objektformular";
import { satzZu } from "@/lib/meldungen";
import { KEINE_MEHR, KEINE_MEHR_INFO, RECHNUNGEN_PRUEFEN, UNTER_DER_ABLAGE } from "@/app/texte/objekt-anlegen";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Stammdaten eines Objekts: anlegen (id "neu") oder nachtraeglich aendern.
   Das schliesst das Loch, dass die Einrichtung beim Speichern alles ersetzt.

   Das Formular ist der Baustein ObjektFormular; die Mietverhaeltnisse haben
   ihre eigene Seite darunter, weil sie an der Wohnung haengen, nicht am
   Formular. Wohnungen behalten beim Speichern ihre Kennung und damit ihre
   Mietverhaeltnisse.

   Entfernen in zwei Schritten - kein Dialog-Baustein vorhanden, und ein
   Browser-Dialog passt nicht ins Designsystem.
   =========================================================================== */

/* Der Stand, wie er nach dem Speichern aussehen wird - für die sofortige
   Anzeige, bis der Server geantwortet hat. Mietverhältnisse bleiben, wie sie
   sind; eine neue Einheit trägt eine vorläufige Kennung und keine. */
function vorschau(alt: Objekt, a: Objektaenderung): Objekt {
  const { einheiten, ...kopf } = a;
  return {
    ...alt,
    ...kopf,
    einheiten: einheiten.map((e, i) => {
      const vorher = e.id ? alt.einheiten.find((x) => x.id === e.id) : undefined;
      const { id: _id, mietverhaeltnisse: _mv, ...rest } = e;
      void _id;
      void _mv;
      return {
        ...rest,
        /* Die Herkunft der Flaeche wie am Server: sie bleibt, solange die
           Zahl gleich bleibt (Nachpruefung, Runde 3). */
        ...flaechenherkunftNachAendern(rest.wohnflaeche_m2 ?? null, vorher),
        /* Fehlt der Anteil (offene Eigentuemergemeinschaft), bleibt der alte. */
        miteigentumsanteil: rest.miteigentumsanteil === undefined ? vorher?.miteigentumsanteil ?? null : rest.miteigentumsanteil,
        id: vorher?.id ?? `vorlaeufig-${i}`,
        objekt_id: alt.id,
        mietverhaeltnisse: vorher?.mietverhaeltnisse ?? [],
      };
    }),
  };
}


export default function ObjektSeite() {
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const neu = id === "neu";
  const router = useRouter();
  /* Wohin es nach einem Umweg zurueckgeht (ADR 0373, #1041), oder null. */
  const rueckziel = rueckzielAus(useSearchParams());
  /* Aus "… anlegen" an einem Dokument, das zu keinem Objekt passt (Issue
     #794): die gelesene Anschrift nur als Ueberschrift, ins Formular wird
     nichts uebernommen (Lasse, 2026-10-07). Einmal gelesen, dann geloescht,
     damit ein spaeteres "Objekt anlegen" sie nicht mehr traegt. */
  const [fuer] = useState<string | null>(() => {
    if (!neu || typeof window === "undefined") return null;
    try { return window.sessionStorage.getItem(OBJEKT_NEU_FUER); } catch { return null; }
  });
  useEffect(() => {
    try { window.sessionStorage.removeItem(OBJEKT_NEU_FUER); } catch { /* nichts zu tun */ }
  }, []);
  /* Beim Anlegen steht die Wahl vor dem Formular: Unterlagen hochladen oder
     selbst eintragen. Beim Aendern nicht - dort ist das Haus schon da.
     Muster wie bei der neuen Rechnung. */
  const [zeigeWahl, setZeigeWahl] = useState(neu);
  const [hochgeladen, setHochgeladen] = useState<Beleg[]>([]);
  /* Wie viele Dateien noch hochgehen (components/upload.tsx, `onInArbeit`). */
  const [laufend, setLaufend] = useState(0);
  /* Was aus dem Stapel geworden ist (ADR 0425, Drittens): neu, schon da
     und noch zu pruefen, schon uebernommen. Je Kennung, damit dieselbe
     Datei zweimal im Stapel nicht doppelt zaehlt. */
  const [stapel, setStapel] = useState<Record<string, "neu" | "schon_da" | "uebernommen">>({});
  /* Die Dateien, die nach "Weiter" gelesen werden (Issues #331, #333). Null:
     noch nicht weiter, oder der Vermieter traegt selbst ein. */
  const [liest, setLiest] = useState<string[] | null>(null);
  /* „Es kommen keine Dokumente mehr“ (#1647, Punkt 10; Notiz 2). Ist der
     Haken gesetzt und die letzte Datei oben, geht es ohne Klick weiter,
     genau wie mit dem Knopf darunter. Die Seite weiss selbst, wann
     ihre Schlange leer ist (`laufend` 0 heisst: auch `onHochgeladen` ist
     durch, components/upload.tsx); die Vormerkung des Servers
     (`sobald_hochgeladen`, ADR 0489) braucht es dafuer nicht. */
  const [keineMehr, setKeineMehr] = useState(false);
  /* Im Zeichnen statt in einem Effekt (React: Zustand aus Zustand
     nachziehen); `liest === null` sorgt dafuer, dass es einmal geschieht. */
  if (keineMehr && laufend === 0 && hochgeladen.length > 0 && liest === null) {
    setLiest(hochgeladen.map((b) => b.id));
  }
  /* Nach dem Neuladen der offene Stapel vom Server (ADR 0481, Folgen vom
     2026-11-09): dort weitermachen, wo der Vermieter aufgehoert hat, statt
     wieder die leere Ablageflaeche zu zeigen. Bis die Antwort da ist, steht
     die Ablageflaeche nicht da, damit sie nicht kurz aufblitzt. */
  const [wiederaufnahme, setWiederaufnahme] = useState(false);
  const [stapelGefragt, setStapelGefragt] = useState(!neu);
  /* Wie viele Dokumente beim Laden noch zugeordnet wurden (ADR 0481, Folgen). */
  const [nachgeordnet, setNachgeordnet] = useState({ zugeordnet: 0, uebernommen: 0 });
  /* Wie viele Dokumente mit Kosten im Konto noch zu pruefen sind: dann steht
     ueber der Ablageflaeche der Weg in die Sammelpruefung (#1610, Punkt 4;
     Lasse: „Eigentlich will ich auf Dokumente bulk prüfen“). Ob ein Dokument
     Kosten traegt, sagt der Server (`kostenbeleg`). */
  const [offeneRechnungen, setOffeneRechnungen] = useState(0);
  useEffect(() => {
    if (!neu) return;
    let aktiv = true;
    api().stapelOffen()
      .then(async (st) => {
        if (!aktiv) return;
        if (st.wiederaufnehmen) {
          setLiest((l) => l ?? st.beleg_ids);
          setWiederaufnahme(true);
          return;
        }
        /* Alles entschieden: die uebrigen Dokumente mit Kosten noch einmal
           zuordnen lassen, etwa nach einer geaenderten Regel. Der Server
           entscheidet, ob und wohin. */
        if (st.nachzuordnen.length > 0) {
          const r = await api().stapelZuordnen(st.nachzuordnen).catch(() => null);
          if (aktiv && r) setNachgeordnet({ zugeordnet: r.zugeordnet.length, uebernommen: r.uebernommen.length });
        }
        const alle = await api().belegeAuflisten().catch(() => null);
        if (aktiv && alle) {
          setOffeneRechnungen(alle.filter((b) => b.kostenbeleg && !b.vom_nutzer_geprueft && !b.automatisch_uebernommen_am).length);
        }
      })
      .catch(() => { /* Dann die leere Ablageflaeche wie bisher. */ })
      .finally(() => { if (aktiv) setStapelGefragt(true); });
    return () => {
      aktiv = false;
    };
  }, [neu]);

  const [bestand, setBestand] = useState<Objekt | null>(null);
  /* Das Konto aus dem Profil, das gilt, solange das Objekt kein eigenes hat
     (ADR 0243). undefined: noch nicht geladen. */
  const [profilKonto, setProfilKonto] = useState<import("@/app/anbindung").Zahlungskonto | null | undefined>(undefined);
  useEffect(() => {
    let aktiv = true;
    api().profilLaden()
      .then((p) => { if (aktiv) setProfilKonto(p?.zahlungskonto ?? null); })
      .catch(() => { if (aktiv) setProfilKonto(null); });
    return () => {
      aktiv = false;
    };
  }, []);
  const [objekt, setObjekt] = useState<ObjektForm | null>(neu ? neuesObjektForm("neu") : null);
  const [einheiten, setEinheiten] = useState<EinheitForm[]>(neu ? [neueEinheitForm("einheit-1")] : []);
  const [offeneEinheiten, setOffeneEinheiten] = useState<Set<string>>(() => new Set(neu ? ["einheit-1"] : []));
  const [fehler, setFehler] = useState<ApiFehler | string | null>(null);
  /* Die Maengel des Servers am Feld (ADR 0334, #983), mit den Schluesseln der
     Einheiten in der Reihenfolge, in der sie geschickt wurden. */
  const [amFeld, setAmFeld] = useState<{ gesendet: string[]; saetze: Record<string, string> } | null>(null);
  /* Nach einer solchen Absage der Cursor ins erste rote Feld. */
  const zumRoten = useRef(false);
  useEffect(() => {
    if (!zumRoten.current) return;
    zumRoten.current = false;
    const feld = document.querySelector<HTMLElement>('[aria-invalid="true"]');
    feld?.scrollIntoView({ block: "center", behavior: "smooth" });
    feld?.focus({ preventScroll: true });
  });
  /** Merkt sich die Maengel einer Absage am Feld; true, wenn es welche gab. */
  function maengelAmFeld(e: unknown, gesendet: string[]): boolean {
    const saetze = objektfehlerVomServer(e, gesendet);
    if (Object.keys(saetze).length === 0) return false;
    setAmFeld({ gesendet, saetze });
    setOffeneEinheiten((menge) => new Set([...menge, ...gesendet.filter((s) => Object.keys(saetze).some((k) => k.startsWith(`${s}.`)))]));
    zumRoten.current = true;
    return true;
  }
  const [laeuft, setLaeuft] = useState(false);
  const [loeschenBestaetigen, setLoeschenBestaetigen] = useState(false);
  /* Die uebrigen Haeuser, nur zum Vergleich der Anschrift (ADR 0147). Ohne
     sie wuesste diese Seite nicht, dass an derselben Anschrift schon eines
     steht - und genau hier entsteht ein neues Haus von Hand. */
  const [andere, setAndere] = useState<ObjektForm[]>([]);
  /* Nach "Miete anpassen" (Issue #288) neu geladen, damit die Zustimmungsfrage
     darunter erscheint. Nur der Bestand und nicht das Formular: was im
     Formular schon getippt ist, bleibt stehen. */
  const [anpassungen, setAnpassungen] = useState(0);
  /* Welcher Block der Übersicht gerade als Formular offen ist. Null: keiner,
     alles steht als Übersicht. Beim Anlegen gibt es keine Übersicht - dort ist
     das ganze Formular offen. → ADR 0220 */
  const [bearbeitung, setBearbeitung] = useState<null | { art: "objekt" } | { art: "einheit"; schluessel: string }>(null);
  /* Ob „Entfernen" an der geöffneten Einheit auf die Bestätigung wartet. */
  const [einheitEntfernen, setEinheitEntfernen] = useState(false);
  /* Die Frage des Servers vor dem Entfernen einer Einheit mit
     Mietverhaeltnis (ADR 0493, #1554): der Satz mit den Mietern und die
     Schluessel, die mit dem Ja unveraendert zurueckgehen. */
  /* Alle drei tragen die Einheit (`fuer`), fuer die sie gelten: oeffnet der
     Vermieter waehrend des Sendens einen anderen Block, steht die Antwort
     nicht an der falschen Karte (Pruefung zu #1554). */
  const [entfernenFrage, setEntfernenFrage] = useState<{ fuer: string; meldung: string; schluessel: string[] } | null>(null);
  /* Eine Absage beim Entfernen, an der Einheit gezeigt (#1554). */
  const [entfernenFehler, setEntfernenFehler] = useState<{ fuer: string; fehler: ApiFehler | string } | null>(null);
  const [entfernenLaeuft, setEntfernenLaeuft] = useState<string | null>(null);
  /* Erst nach einem Druck auf Speichern wird rot markiert. */
  const [blockVersucht, setBlockVersucht] = useState(false);
  /* "Miete anpassen" an der Zeile einer Einheit (Issue #288): welches
     Mietverhaeltnis gerade offen ist, und der Satz nach dem Eintragen. */
  const [anpassung, setAnpassung] = useState<string | null>(null);
  const [anpassungErfolg, setAnpassungErfolg] = useState<string | null>(null);
  /* Fuer die Uebersicht: die Kaltmiete je Monat vom Server (Finanzen), die
     Rechnungen und die Abrechnungen dieses Hauses. Fehlt eine Antwort,
     bleibt der Teil leer - die Stammdaten stehen trotzdem. */
  const [monatsmiete, setMonatsmiete] = useState<number | undefined>(undefined);
  const [hausbelege, setHausbelege] = useState<Beleg[]>([]);
  const [hausabrechnungen, setHausabrechnungen] = useState<Abrechnung[]>([]);
  /* Ob die Umlagepraxis-Seite etwas zeigen wuerde. Erst dann steht der Weg
     dorthin im Kopf (Wunsch des Projektinhabers vom 2026-09-30). */
  const [mitPraxis, setMitPraxis] = useState(false);
  /* Was die Abrechnung dieses Hauses anhaelt, vom Server (ADR 0273). */
  const [hausoffene, setHausoffene] = useState<OffenePunkteJeObjekt[]>([]);
  function bestandNeuLaden() {
    api().objekteLaden().then((os) => {
      const o = os.find((x) => x.id === id);
      if (o) setBestand(o);
      setAnpassungen((n) => n + 1);
    }).catch(() => undefined);
  }

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (!aktiv) return;
        setAndere(os.filter((x) => x.id !== id).map((x) => ausObjekt(x).objekt));
        if (neu) return;
        const o = os.find((x) => x.id === id);
        if (!o) {
          setFehler(satzZu("gibt_es_nicht_mehr", { gegenstand: "objekt" }));
          return;
        }
        const f = ausObjekt(o);
        setBestand(o);
        setObjekt(f.objekt);
        setEinheiten(f.einheiten);
        /* `?einheit=<id>` oeffnet diese Einheit zum Bearbeiten, etwa vom
           Hindernis "Miteigentumsanteil fehlt" aus (Issue #796, Notiz 35):
           bis dahin stand dort nur "Zum Objekt", und das Feld musste der
           Vermieter selbst suchen. */
        const ziel = new URLSearchParams(window.location.search).get("einheit");
        const form = ziel ? f.einheiten.find((e) => e.id === ziel) : undefined;
        if (form) {
          setBearbeitung({ art: "einheit", schluessel: form.schluessel });
          requestAnimationFrame(() => document.getElementById("einheiten-titel")?.scrollIntoView({ block: "start" }));
        }
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e : "Das Objekt konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id, neu]);

  /* Kommt der Vermieter in diesen Tab zurueck und ist kein Block offen, wird
     der Bestand neu geladen. Gespeichert wird je Block der ganze Bestand
     (`aufBestandZurueck`); ein Stand von vor dem stillen Eintragen der
     Wohnflaechen beim Oeffnen der Abrechnung schickte die alte leere Flaeche,
     und der Server hielte sie fuer bewusst geleert (ADR 0356, Punkt 2;
     Lasse in #1029). Ein offener Block bleibt, wie er ist. */
  useEffect(() => {
    if (neu || bearbeitung !== null) return;
    let aktiv = true;
    const sichtbar = () => {
      if (document.visibilityState !== "visible") return;
      api().objekteLaden().then((os) => {
        const o = os.find((x) => x.id === id);
        if (!aktiv || !o) return;
        const f = ausObjekt(o);
        setBestand(o);
        setObjekt(f.objekt);
        setEinheiten(f.einheiten);
      }).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", sichtbar);
    return () => {
      aktiv = false;
      document.removeEventListener("visibilitychange", sichtbar);
    };
  }, [id, neu, bearbeitung]);

  useEffect(() => {
    if (neu) return;
    let aktiv = true;
    api().finanzenLaden(new Date().getFullYear())
      .then((f) => {
        const x = f.objekte.find((y) => y.objekt_id === id);
        if (aktiv && x) setMonatsmiete(x.kennzahlen.monatsmieteAktuellCent);
      })
      .catch(() => undefined);
    api().belegeAuflisten()
      .then((bs) => { if (aktiv) setHausbelege(bs.filter((b) => b.objekt_id === id && b.kostenbeleg)); })
      .catch(() => undefined);
    api().abrechnungenAuflisten()
      .then((as) => { if (aktiv) setHausabrechnungen(as.filter((a) => a.objekt_id === id)); })
      .catch(() => undefined);
    api().offenePunkteLesen()
      .then((op) => { if (aktiv) setHausoffene(op.filter((p) => p.objekt_id === id)); })
      .catch(() => undefined);
    praxisjahrSuchen(id, (o, j) => api().umlagepraxisVorschlag(o, j))
      .then((t) => { if (aktiv) setMitPraxis(t !== null); })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, [id, neu]);

  function einheitUmschalten(schluessel: string) {
    setOffeneEinheiten((menge) => {
      const m = new Set(menge);
      if (m.has(schluessel)) m.delete(schluessel);
      else m.add(schluessel);
      return m;
    });
  }

  /* Der Name des Hauses, das schon an dieser Anschrift steht. Null ist der
     Normalfall. → ADR 0147 */
  const dublette = objekt ? gleicheAnschrift(objekt, andere) : null;
  const bereit =
    !laeuft
    && !!objekt
    && fehlendeAdresse(objekt).length === 0
    /* Das Abrechnungsprinzip ohne Vorwahl, gewaehlt vor dem Speichern
       (#1044) - beim Anlegen. Ein gespeichertes Haus darf „noch offen“
       bleiben (ADR 0353, `prinzipFehlt`). */
    && !prinzipFehlt(objekt)
    /* Eine unbestaetigte Dublette haelt den Knopf auf. Die Warnung selbst
       steht oben am Anschriftenblock. */
    && !dubletteOffen(objekt, andere);

  async function speichern() {
    if (!objekt) return;
    setFehler(null);
    setAmFeld(null);
    setLaeuft(true);
    try {
      await api().objektSpeichern(neu ? null : id, alsObjektaenderung(objekt, einheiten));
      /* Kam der Vermieter ueber einen Umweg (etwa „… anlegen“ an einem
         Dokument), geht es nach dem Anlegen dorthin zurueck (ADR 0373,
         #1041); sonst wie bisher in die Liste der Objekte. */
      router.push(rueckziel ?? "/objekte");
    } catch (e: unknown) {
      maengelAmFeld(e, einheiten.map((x) => x.schluessel));
      setFehler(e instanceof ApiFehler ? e : "Das Objekt konnte nicht gespeichert werden.");
      setLaeuft(false);
    }
  }

  async function loeschen() {
    setLaeuft(true);
    try {
      await api().objektLoeschen(id);
      router.push("/objekte");
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e : "Das Objekt konnte nicht entfernt werden.");
      setLaeuft(false);
    }
  }

  /* --- Speichern je Block (ADR 0220) --------------------------------------
     `objektSpeichern` nimmt Objekt und Einheiten zusammen. Geschickt wird
     deshalb der Bestand, darin nur der geöffnete Block ersetzt: das Objekt
     aus dem Formular, oder eine Einheit - ersetzt, neu angehängt oder
     weggelassen. Wohnungen behalten dabei ihre Kennung und ihre
     Mietverhältnisse. */
  function aufBestandZurueck(o: Objekt) {
    const f = ausObjekt(o);
    setBestand(o);
    setObjekt(f.objekt);
    setEinheiten(f.einheiten);
  }

  function blockAbbrechen() {
    if (bestand) aufBestandZurueck(bestand);
    setBearbeitung(null);
    setEinheitEntfernen(false);
    setEntfernenFrage(null);
    setEntfernenFehler(null);
    setBlockVersucht(false);
    setFehler(null);
    setAmFeld(null);
  }

  function einheitBearbeiten(schluessel: string) {
    /* Eine gerade angelegte Einheit, die der Server noch nicht bestätigt
       hat, trägt eine vorläufige Kennung. Sie wird erst bearbeitbar, wenn die
       echte da ist - sonst entstünde sie beim nächsten Speichern doppelt. */
    if (einheiten.find((e) => e.schluessel === schluessel)?.id?.startsWith("vorlaeufig-")) return;
    if (bestand) aufBestandZurueck(bestand);
    setBearbeitung({ art: "einheit", schluessel });
    setEinheitEntfernen(false);
    setEntfernenFrage(null);
    setEntfernenFehler(null);
    setBlockVersucht(false);
  }

  function einheitHinzu() {
    if (bestand) aufBestandZurueck(bestand);
    const hinzu = neueEinheitForm();
    setEinheiten((es) => [...es, hinzu]);
    setBearbeitung({ art: "einheit", schluessel: hinzu.schluessel });
    setEinheitEntfernen(false);
    setEntfernenFrage(null);
    setEntfernenFehler(null);
    setBlockVersucht(false);
  }

  /* **Gespeichert wird im Hintergrund** (2026-09-30, Wunsch des
     Projektinhabers: nirgends Wartezeit durch Speichern). Der Block klappt
     sofort zu und zeigt die neuen Werte; der Aufruf an den Server läuft
     danach, in einer Kette, einer nach dem anderen.

     Jeder Aufruf setzt seine eine Änderung erst im Moment des Speicherns auf
     den frisch geladenen Stand - nicht auf den, der beim Druck auf
     „Speichern" auf dem Bildschirm stand. `objektSpeichern` ersetzt Objekt
     und Einheiten zusammen; zwei Blöcke kurz nacheinander würden sich sonst
     gegenseitig zurückschreiben. Scheitert ein Aufruf, lädt die Seite den
     echten Stand und öffnet den Block wieder mit der Eingabe. */
  const kette = useRef<Promise<void>>(Promise.resolve());

  function blockSpeichern(entfernen = false) {
    if (!bestand || !objekt || !bearbeitung) return;
    let aenderung: { art: "objekt"; form: ObjektForm } | { art: "einheit"; form: EinheitForm; entfernen: boolean };
    if (bearbeitung.art === "objekt") {
      setBlockVersucht(true);
      if (!bereit) return;
      aenderung = { art: "objekt", form: objekt };
    } else {
      const form = einheiten.find((e) => e.schluessel === bearbeitung.schluessel);
      if (!form) return;
      if (!entfernen) {
        setBlockVersucht(true);
        if (fehlendeEinheitspflicht(form).length > 0) return;
      }
      aenderung = { art: "einheit", form, entfernen };
    }

    /* Eine Änderung auf einen Stand setzen - erst auf den des Bildschirms
       (für die sofortige Anzeige), später auf den frisch geladenen. */
    /* Die Einheiten, die mit der Aenderung gehen, in ihrer Reihenfolge: an
       ihr haengt, welche Einheit „Einheit 2“ des Servers ist (#983). */
    const einheitenFuer = (basis: EinheitForm[]): EinheitForm[] => {
      if (aenderung.art === "objekt") return basis;
      const f = aenderung.form;
      if (aenderung.entfernen) return basis.filter((e) => !(f.id && e.id === f.id));
      const stelle = basis.findIndex((e) => f.id && e.id === f.id);
      return stelle >= 0 ? basis.map((e, i) => (i === stelle ? f : e)) : [...basis, f];
    };
    const anwenden = (basisObjekt: Objekt) => {
      const basis = ausObjekt(basisObjekt);
      return alsObjektaenderung(aenderung.art === "objekt" ? aenderung.form : basis.objekt, einheitenFuer(basis.einheiten));
    };

    /* Sofort: die Übersicht mit den neuen Werten. */
    aufBestandZurueck(vorschau(bestand, anwenden(bestand)));
    setBearbeitung(null);
    setEinheitEntfernen(false);
    setEntfernenFrage(null);
    setEntfernenFehler(null);
    setBlockVersucht(false);
    setFehler(null);
    setAmFeld(null);

    /* Danach, im Hintergrund. */
    kette.current = kette.current.then(async () => {
      let gesendet: string[] = [];
      try {
        const frisch = (await api().objekteLaden()).find((x) => x.id === id);
        if (!frisch) throw new Error("Dieses Objekt gibt es nicht mehr.");
        gesendet = einheitenFuer(ausObjekt(frisch).einheiten).map((x) => x.schluessel);
        await api().objektSpeichern(id, anwenden(frisch));
        const nachher = (await api().objekteLaden()).find((x) => x.id === id);
        if (nachher) aufBestandZurueck(nachher);
      } catch (e: unknown) {
        const echt = (await api().objekteLaden().catch(() => [])).find((x) => x.id === id);
        if (echt) aufBestandZurueck(echt);
        /* Den Block mit der Eingabe wieder öffnen. */
        if (aenderung.art === "objekt") {
          setObjekt(aenderung.form);
          setBearbeitung({ art: "objekt" });
        } else if (!aenderung.entfernen) {
          const f = aenderung.form;
          setEinheiten((es) => (es.some((x) => x.id && x.id === f.id) ? es.map((x) => (x.id === f.id ? f : x)) : [...es, f]));
          setBearbeitung({ art: "einheit", schluessel: f.schluessel });
        }
        maengelAmFeld(e, gesendet);
        setFehler(e instanceof ApiFehler ? e : "Die Angaben konnten nicht gespeichert werden.");
      }
    });
  }

  /* Eine Einheit entfernen (ADR 0493, #1554). Nicht im Hintergrund wie
     `blockSpeichern`: die Einheit bleibt sichtbar, bis der Server zustimmt.
     Hat sie Mietverhaeltnisse, antwortet er ohne Bestaetigung mit der Frage
     `einheit_entfernen_frage`; nach dem Ja geht dieselbe Aenderung mit
     `entfernen_bestaetigt` noch einmal. Kommt die Frage dann wieder, hat sich
     etwas geaendert, und sie steht neu da, nie still erneut bestaetigt. */
  function einheitEntfernenSenden(form: EinheitForm, bestaetigt?: string[]) {
    const fuer = form.schluessel;
    setEntfernenLaeuft(fuer);
    setEntfernenFehler((f) => (f?.fuer === fuer ? null : f));
    kette.current = kette.current.then(async () => {
      try {
        const frisch = (await api().objekteLaden()).find((x) => x.id === id);
        if (!frisch) throw new Error("Dieses Objekt gibt es nicht mehr.");
        const basis = ausObjekt(frisch);
        await api().objektSpeichern(id, {
          ...alsObjektaenderung(basis.objekt, basis.einheiten.filter((e) => !(form.id && e.id === form.id))),
          ...(bestaetigt ? { entfernen_bestaetigt: bestaetigt } : {}),
        });
        const nachher = (await api().objekteLaden()).find((x) => x.id === id);
        /* Nur die entfernte Einheit geht; ist inzwischen ein anderer Block
           offen, bleiben seine Eingaben. */
        if (nachher) setBestand(nachher);
        setEinheiten((es) => es.filter((x) => x.schluessel !== fuer));
        setBearbeitung((b) => (b?.art === "einheit" && b.schluessel === fuer ? null : b));
        setEntfernenFrage((f) => (f?.fuer === fuer ? null : f));
      } catch (e: unknown) {
        if (e instanceof ApiFehler && e.code === "einheit_entfernen_frage") {
          const mv = (e.daten as { mietverhaeltnisse?: { schluessel?: unknown }[] } | undefined)?.mietverhaeltnisse ?? [];
          setEntfernenFrage({ fuer, meldung: e.message, schluessel: mv.flatMap((m) => (typeof m.schluessel === "string" ? [m.schluessel] : [])) });
        } else {
          setEntfernenFrage((f) => (f?.fuer === fuer ? null : f));
          setEntfernenFehler({ fuer, fehler: e instanceof ApiFehler ? e : "Die Einheit ließ sich nicht entfernen." });
        }
      } finally {
        setEntfernenLaeuft((x) => (x === fuer ? null : x));
      }
    });
  }

  /* Speichern und Abbrechen unter einem geöffneten Block. Eine Funktion und
     kein Baustein: als Baustein in der Seite entstünde er bei jedem Zeichnen
     neu, und der Fokus auf dem Knopf ginge verloren. */
  function blockknoepfe(links?: React.ReactNode) {
    return (
      <div className="mt-a4 pt-a4 border-t border-beige-32 flex flex-wrap items-center justify-end gap-a4">
        {/* Wege, die zur Einheit gehoeren, aber nicht in ihr Formular: der
            Mieter und die Miete. Links, damit sie nicht wie ein zweites
            Speichern aussehen. */}
        {links ? <div className="mr-auto flex flex-wrap items-center gap-a4">{links}</div> : null}
        <Textknopf onClick={blockAbbrechen} disabled={laeuft} className="font-medium">Abbrechen</Textknopf>
        <Knopf art="primaer" onClick={() => blockSpeichern()} disabled={laeuft}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      </div>
    );
  }

  const anschrift = bestand ? [bestand.strasse, bestand.hausnummer].filter(Boolean).join(" ") + (bestand.plz || bestand.ort ? `, ${bestand.plz} ${bestand.ort}`.trimEnd() : "") : "";
  /* Was die naechste Abrechnung dieses Hauses anhaelt, dieselbe Liste wie
     das Warndreieck auf der Zentrale (ADR 0454, Punkt 5). Bis zum 2026-11-03
     standen hier auch die Heizung, ein doppelter Einheitenname und eine
     Einheit ohne Mietverhaeltnis, je mit einer Karte zum Ergaenzen; sie
     halten keine Abrechnung an. Jeder Punkt fuehrt in die Abrechnung, die
     ihn in Schritt 1 als Hindernis mit Weg zeigt. */
  const offenePunkte: OffenerPunkt[] = bestand
    ? objektWarnungen(bestand, hausoffene, hausbelege).map((w) => ({
      schluessel: w.text,
      text: w.text,
      aktion: w.rechnungen ? "Prüfen" : "Ansehen",
      href: w.rechnungen || w.jahr === null
        ? "/dokumente?art=rechnung"
        : `/abrechnungen/${encodeURIComponent(`${id}:${w.jahr}`)}`,
    }))
    : [];
  const letzteRechnungen = [...hausbelege]
    .sort((a, b) => (b.rechnungsdatum ?? b.erstellt_am).localeCompare(a.rechnungsdatum ?? a.erstellt_am))
    .slice(0, 4);
  /* Wohnungen, die im Formular entfernt wurden, verlieren beim Speichern
     ihre Mietverhaeltnisse - das soll der Nutzer vorher wissen. */
  const entfernteMitMv = bestand
    ? bestand.einheiten.filter((e) => e.mietverhaeltnisse.length > 0 && !einheiten.some((f) => f.id === e.id)).length
    : 0;

  return (
    /* „Objekt anlegen“ in der Mitte des Inhaltsbereichs, wie die Rechnungsmaske
       (#1785, Notiz 2): in einem breiten Fenster stand die Spalte am linken
       Rand, rechts blieb ein Drittel leer. */
    <div className={neu ? "mx-auto w-full max-w-[760px]" : undefined}>
      <Textverweis href="/objekte" className="inline-flex items-center gap-a2 text-klein handy:min-h-[var(--groesse-klick)]">
        <IconPfeilLinks groesse={16} />
        Zu den Objekten
      </Textverweis>
      {neu || !bestand ? (
        <Seitenkopf
          titel={neu ? (fuer ? `${fuer} anlegen` : "Objekt anlegen") : "Objekt"}
          unterzeile={neu && fuer ? "Ein Dokument passt zu keinem Ihrer Objekte. Steht dieses Objekt, wird es ihm von selbst zugeordnet." : undefined}
        />
      ) : (
        <ObjektKopf
          objekt={bestand}
          titel={objektTitel(bestand)}
          anschrift={anschrift}
          monatsmieteCent={monatsmiete}
          offenePunkte={offenePunkte.length}
          mitUmlagepraxis={mitPraxis}
        />
      )}

      <Maengelliste fehler={fehler} stelle={amFeld ? (t) => objektstelle(t, amFeld.gesendet) : undefined} className="mt-a5" />

      {liest !== null ? (
        <ObjektAusUnterlagen
          belegIds={liest}
          wiederaufnehmen={wiederaufnahme}
          onNeuHochladen={() => {
            /* Der Haken gilt fuer einen Stapel; sonst finge das Lesen
               sofort wieder an. */
            setKeineMehr(false);
            setLiest(null);
            setWiederaufnahme(false);
            setZeigeWahl(true);
          }}
          onSelbstEintragen={() => {
            setKeineMehr(false);
            setLiest(null);
            setZeigeWahl(false);
          }}
        />
      ) : null}

      {/* Platzhalter fuer Nico: Wortlaut und Ort. */}
      {(nachgeordnet.zugeordnet > 0 || nachgeordnet.uebernommen > 0) && liest === null ? (
        <Hinweis
          art="erfolg"
          titel={nachgeordnet.zugeordnet > 0
            ? nachgeordnet.zugeordnet === 1 ? "Eine Rechnung ihrem Objekt zugeordnet" : `${anzahl(nachgeordnet.zugeordnet)} Rechnungen ihrem Objekt zugeordnet`
            : nachgeordnet.uebernommen === 1 ? "Eine Rechnung übernommen" : `${anzahl(nachgeordnet.uebernommen)} Rechnungen übernommen`}
          className="mt-a5 max-w-[760px]"
        >
          {nachgeordnet.uebernommen > 0
            ? `Klar gelesen und übernommen: ${anzahl(nachgeordnet.uebernommen)}. Die übrigen liegen zum Prüfen unter „Dokumente“.`
            : "Sie liegen zum Prüfen unter „Dokumente“."}
        </Hinweis>
      ) : null}

      {zeigeWahl && liest === null && stapelGefragt ? (
        <div className="max-w-[760px]">
          {offeneRechnungen > 0 ? (
            <Hinweis
              art="pruefen"
              titel={offeneRechnungen === 1 ? "Eine Rechnung zu prüfen" : `${anzahl(offeneRechnungen)} Rechnungen zu prüfen`}
              className="mt-a5"
            >
              <Verweisknopf href="/belege/pruefen?von=objekt-neu&alle=1" art="primaer">{RECHNUNGEN_PRUEFEN}</Verweisknopf>
            </Hinweis>
          ) : null}
          <Karte className="mt-a5">
            <div className="flex flex-col items-stretch gap-a4 py-a5 text-center">
              <Ablageflaeche
                art="stammdaten"
                beschriftung="Unterlagen hierher ziehen oder auswählen"
                hilfe="Mehrere Dateien auf einmal sind möglich."
                dateien={hochgeladen}
                onGeaendert={() => {}}
                onInArbeit={setLaufend}
                onHochgeladen={async (angenommen, _datei, schonDa) => {
                  /* Lag die Datei schon vor, ist die Kopie entfernt und
                     `beleg_id` das vorhandene Exemplar (ADR 0425). Ein
                     geprueftes geht nicht noch einmal in die Pruefung; die
                     Ablageflaeche zeigt es mit seinem Satz. */
                  if (schonDa && schonErledigt(schonDa.vorhanden)) {
                    setHochgeladen((d) => d.filter((x) => x.id !== angenommen.beleg_id));
                    setStapel((s) => ({ ...s, [angenommen.beleg_id]: "uebernommen" }));
                    return;
                  }
                  /* Die Antwort auf das Ablegen traegt nur noch die Kennung
                     (ADR 0079); die Zeile dazu holt die Liste. */
                  const alle = await api().belegeAuflisten();
                  const zeile = alle.find((x) => x.id === angenommen.beleg_id);
                  if (zeile) setHochgeladen((d) => (d.some((x) => x.id === zeile.id) ? d : [...d, zeile]));
                  setStapel((s) => ({ ...s, [angenommen.beleg_id]: schonDa ? "schon_da" : "neu" }));
                }}
              />

              {stapelSatz(stapel) ? (
                <p className="text-klein text-text/70" aria-live="polite">{stapelSatz(stapel)}</p>
              ) : null}

              {/* Bis zum 2026-09-18 stand hier die Frage "Welche Unterlagen
                  kann ich hochladen?" mit einer nummerierten Liste dahinter.
                  Die Frage war erfunden, und die Liste sagte in vier Punkten,
                  was ein Satz sagt. Rueckmeldung des Projektinhabers. */}
              {/* Nur, was gelesen wird (#1588): Teilungserklärung und
                  Energieausweis kennt das System nicht als Dokumentart. */}
              <p className="text-klein text-text/70">{UNTER_DER_ABLAGE}</p>

              <div className="flex items-center justify-center gap-a2">
                <Kontrollkaestchen
                  beschriftung={KEINE_MEHR}
                  checked={keineMehr}
                  onChange={(e) => setKeineMehr(e.target.checked)}
                />
                <Info beschriftung={`Was „${KEINE_MEHR}“ bewirkt`} text={KEINE_MEHR_INFO} />
              </div>

              {/* Ein Knopf, nicht zwei: beide fuehrten an dieselbe Stelle.
                  Sein Text sagt, was gerade gilt - wer nichts hochgeladen hat,
                  traegt selbst ein; wer etwas hochgeladen hat, geht weiter.

                  Solange nichts liegt, ein Textknopf in Textfarbe, gleich wie
                  bei der neuen Rechnung: der Weg an der Ablageflaeche vorbei
                  ist der zweite Weg und soll nicht lauter sein als sie. Liegt
                  etwas, ist "Weiter" die einzige Handlung der Seite und traegt
                  den Hauptknopf - dieselbe Regel wie die Fusszeile der
                  Uploadseiten in der Einrichtung. Bis zum 2026-09-23 blieb er
                  auch dann ein Textknopf am Rand (Issue #332). */}
              {laufend > 0 ? (
                /* Erst lesen, wenn alles oben ist (Nico, 2026-10-28). Bis
                   dahin erschien der Knopf mit der ersten fertigen Datei:
                   gelesen wurden zwei, vierzehn kamen danach und blieben
                   ungelesen liegen. */
                <Knopf art="primaer" disabled className="self-center">
                  {/* Ohne Gesamtzahl: eine fertige Datei steht einen Augenblick
                      schon in `hochgeladen` und noch in `laufend`. */}
                  {laufend === 1 ? "Noch 1 Datei wird hochgeladen" : `Noch ${anzahl(laufend)} Dateien werden hochgeladen`}
                </Knopf>
              ) : hochgeladen.length > 0 ? (
                /* Weiter heisst seit dem 2026-09-24: lesen lassen. Vorher
                   stand danach ein leeres Formular, und die Unterlagen
                   blieben ungelesen (Issue #333). */
                <Knopf art="primaer" onClick={() => setLiest(hochgeladen.map((b) => b.id))} className="self-center">
                  Unterlagen lesen lassen
                </Knopf>
              ) : (
                <Textknopf onClick={() => setZeigeWahl(false)} className="self-center text-text">
                  Ich trage die Angaben selbst ein
                </Textknopf>
              )}
            </div>
          </Karte>
        </div>
      ) : null}

      {objekt && !zeigeWahl ? (
        <div className={neu || !bestand ? "max-w-[760px]" : ""}>
          {neu || !bestand ? (
          <>
          <Karte className="mt-a5">
            <Pflichthinweis className="mb-a4" />
            <ObjektFormular
              objekt={objekt}
              einheiten={einheiten}
              offeneEinheiten={offeneEinheiten}
              dublette={dublette}
              serverFehler={amFeld?.saetze}
              onObjekt={(teil) => setObjekt((o) => (o ? { ...o, ...teil } : o))}
              onEinheit={(s, teil) => setEinheiten((es) => es.map((e) => (e.schluessel === s ? { ...e, ...teil } : e)))}
              onEinheitHinzu={() => {
                const hinzu = neueEinheitForm();
                setEinheiten((es) => [...es, hinzu]);
                setOffeneEinheiten((m) => new Set(m).add(hinzu.schluessel));
              }}
              onEinheitWeg={(s) => setEinheiten((es) => es.filter((e) => e.schluessel !== s))}
              onEinheitUmschalten={einheitUmschalten}
            />
          </Karte>

          {entfernteMitMv > 0 ? (
            <Hinweis art="pruefen" titel={`${anzahl(entfernteMitMv)} ${entfernteMitMv === 1 ? "Einheit" : "Einheiten"} mit Mietverhältnissen entfernt`} className="mt-a4">
              Beim Speichern gehen auch ihre Mietverhältnisse verloren.
            </Hinweis>
          ) : null}
          </>
          ) : (
          <>
            {/* --- Die Übersicht (ADR 0220) --------------------------------- */}
            <OffenePunkte punkte={offenePunkte} />

            {/* Einheiten als Liste, eine Zeile je Einheit - von der ersten an.
                Die geöffnete Einheit steht als Formular unter der Liste. */}
            <section className="mt-a6" aria-labelledby="einheiten-titel">
              <h2 id="einheiten-titel" className="mb-a2 px-a1 text-h3">Einheiten</h2>
              {/* Eine deutliche Linie zwischen den Zeilen, ueber die ganze Breite
                  der Karte: der Abstand nach innen sitzt an den Zeilen, nicht an
                  der Liste (Lasse, 2026-11-05). */}
              <ul className="glas [&>*+*]:border-t [&>*+*]:border-text/20 rounded-[var(--radius-behaelter)] py-a2 *:px-a2">
                {einheiten.map((form, i) => {
                  const e = bestand.einheiten.find((x) => x.id === form.id);
                  return e ? (
                    <EinheitZeile key={form.schluessel} einheit={e} nummer={i + 1}
                      href={`/objekte/${encodeURIComponent(id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}`}
                      bearbeiten={() => { setAnpassung(null); einheitBearbeiten(form.schluessel); }}
                      mieteAnpassen={(() => {
                        const mv = aktuellesMv(e);
                        return mv && laeuftNoch(mv)
                          ? () => { blockAbbrechen(); setAnpassungErfolg(null); setAnpassung(mv.id); }
                          : undefined;
                      })()} />
                  ) : null;
                })}
                {bearbeitung === null ? (
                  /* Am Handy wird nur gelesen (#1519). */
                  <li className="nicht-am-handy">
                    <button
                      type="button"
                      onClick={einheitHinzu}
                      className={
                        "flex w-full items-center gap-a3 rounded-[16px] px-a2 py-[10px] min-h-[60px] text-left "
                        + "text-text/70 cursor-pointer uebergang-bedien hover:bg-beige-08 hover:text-text active:bg-beige-16"
                      }
                    >
                      <span aria-hidden="true" className="grid size-[40px] shrink-0 place-items-center rounded-full border border-dashed border-beige">
                        <IconPlus groesse={20} />
                      </span>
                      {einheiten.length === 0 ? "Einheit hinzufügen" : "Weitere Einheit hinzufügen"}
                    </button>
                  </li>
                ) : null}
              </ul>
              {anpassungErfolg ? (
                <Hinweis art="erfolg" titel="Anpassung eingetragen" className="mt-a3">{anpassungErfolg}</Hinweis>
              ) : null}
              {(() => {
                /* Das Formular "Miete anpassen" unter der Liste, fuer die
                   Einheit, an deren Zeile es geoeffnet wurde. */
                const ziel = anpassung
                  ? bestand.einheiten.flatMap((e, i) => e.mietverhaeltnisse
                      .filter((m) => m.id === anpassung)
                      .map((m) => ({ mv: m, einheitId: e.id, einheit: einheitName(e.bezeichnung, i + 1) })))[0]
                  : undefined;
                if (!ziel) return null;
                const name = [ziel.mv.hauptmieter.vorname, ziel.mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ") || "Mietverhältnis";
                return (
                  <Karte className="mt-a3">
                    <h3>Miete anpassen: {name}, {ziel.einheit}</h3>
                    <MietanpassungFormular
                      objektId={bestand.id}
                      mv={ziel.mv}
                      korrekturHref={`/objekte/${encodeURIComponent(id)}/mietverhaeltnisse?einheit=${encodeURIComponent(ziel.einheitId)}&mv=${encodeURIComponent(ziel.mv.id)}`}
                      onAbbrechen={() => setAnpassung(null)}
                      onFertig={(anlass) => {
                        setAnpassung(null);
                        setAnpassungErfolg(erfolgstext(name, anlass));
                        bestandNeuLaden();
                      }}
                    />
                  </Karte>
                );
              })()}
              <div className="grid gap-a3">
                {einheiten.map((form) => {
                  const e = bestand.einheiten.find((x) => x.id === form.id);
                  const offen = bearbeitung?.art === "einheit" && bearbeitung.schluessel === form.schluessel;
                  if (!offen) return null;
                  const mvZahl = e?.mietverhaeltnisse.length ?? 0;
                  const frage = entfernenFrage?.fuer === form.schluessel ? entfernenFrage : null;
                  const absage = entfernenFehler?.fuer === form.schluessel ? entfernenFehler.fehler : null;
                  const sendet = entfernenLaeuft === form.schluessel;
                  return (
                    <div key={form.schluessel} data-einheitskarte={form.schluessel} className="mt-a3 min-w-0">
                    <Karte>
                      <ObjektFormular
                        teil="einheit"
                        objekt={objekt}
                        einheiten={[form]}
                        offeneEinheiten={offeneEinheiten}
                        einheitFehler={blockVersucht ? { [form.schluessel]: einheitspflichtFehler(form) } : undefined}
                        serverFehler={amFeld?.saetze}
                        onObjekt={() => {}}
                        onEinheit={(s, teil) => setEinheiten((es) => es.map((x) => (x.schluessel === s ? { ...x, ...teil } : x)))}
                        onEinheitHinzu={() => {}}
                        /* Eine neue Einheit verschwindet einfach; eine
                           bestehende erst nach der Bestätigung darunter. */
                        onEinheitWeg={() => {
                          if (!e) return blockAbbrechen();
                          setEinheitEntfernen(true);
                          /* Mit Mietverhaeltnis fragt zuerst der Server; die
                             Frage nennt die Mieter (#1554). Geschrieben wird
                             dabei nichts. */
                          if (mvZahl > 0) einheitEntfernenSenden(form);
                        }}
                        onEinheitUmschalten={() => {}}
                      />
                      {einheitEntfernen && absage ? (
                        /* Die Absage an der Einheit, nicht oben auf der Seite
                           (#1554): was daran haengt, sperrt weiter. */
                        <div className="mt-a4 pt-a4 border-t border-beige-32">
                          <Maengelliste fehler={absage} />
                          <div className="mt-a3 flex justify-end">
                            <Textknopf onClick={() => { setEinheitEntfernen(false); setEntfernenFehler(null); }} className="font-medium">Schließen</Textknopf>
                          </div>
                        </div>
                      ) : einheitEntfernen ? (
                        <div className="mt-a4 pt-a4 border-t border-beige-32 flex flex-wrap items-center justify-end gap-a4">
                          {frage || mvZahl === 0 ? (
                            <span className="mr-auto inline-flex items-start gap-a2 text-klein text-red">
                              <IconDreieck groesse={16} className="mt-[2px] shrink-0" />
                              {frage ? frage.meldung : "Die Einheit wird entfernt."}
                            </span>
                          ) : null}
                          <Textknopf onClick={() => { setEinheitEntfernen(false); setEntfernenFrage(null); }} disabled={sendet} className="font-medium">Doch nicht</Textknopf>
                          <Knopf
                            art="sekundaer"
                            onClick={() => einheitEntfernenSenden(form, frage?.schluessel)}
                            disabled={sendet || (mvZahl > 0 && !frage)}
                          >
                            {sendet ? (frage || mvZahl === 0 ? "Wird entfernt …" : "Wird geprüft …") : frage ? "Entfernen bestätigen" : "Wirklich entfernen"}
                          </Knopf>
                        </div>
                      ) : (
                        /* Mieter und Miete sind nicht Teil der Einheit: das
                           Mietverhaeltnis hat seine eigene Seite, und die Miete
                           aendert sich ab einem Stichtag statt ueberschrieben
                           zu werden - sonst gaelte sie rueckwirkend fuers ganze
                           Jahr. Beide Wege stehen deshalb hier als Verweis
                           (Wunsch des Projektinhabers vom 2026-09-30: im
                           Formular gesucht und nicht gefunden). */
                        blockknoepfe(e && e.wird_vermietet ? (() => {
                          const mv = aktuellesMv(e);
                          return (
                            <>
                              <Textverweis
                                href={`/objekte/${encodeURIComponent(id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}${mv ? `&mv=${encodeURIComponent(mv.id)}` : ""}`}
                                className="text-klein"
                              >
                                {mv ? "Mieter bearbeiten" : "Mieter eintragen"}
                              </Textverweis>
                              {mv && laeuftNoch(mv) ? (
                                <Textknopf
                                  className="text-klein"
                                  onClick={() => { blockAbbrechen(); setAnpassungErfolg(null); setAnpassung(mv.id); }}
                                >
                                  Miete anpassen
                                </Textknopf>
                              ) : null}
                            </>
                          );
                        })() : undefined)
                      )}
                    </Karte>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Was an diesem Haus zuletzt geschah: Rechnungen und Abrechnungen,
                je eine Liste wie Kontoumsätze. */}
            <div className="mt-a6 grid gap-a5 desktop:grid-cols-2">
              <Umsatzliste
                titel="Letzte Rechnungen"
                /* Seit #1774 immer ein Weg zur neuen Rechnung, mit dem Objekt
                   vorbelegt, beim Hochladen wie beim Selbst-Eingeben. */
                aktion={
                  <span className="flex items-center gap-a3">
                    {letzteRechnungen.length > 0 ? (
                      <Textverweis href={`/belege/neu?objekt=${encodeURIComponent(id)}`} rueckziel="hier" className="inline-flex items-center text-klein handy:min-h-[var(--groesse-klick)] handy:px-a2">Hinzufügen</Textverweis>
                    ) : null}
                    <Textverweis href={`/dokumente?art=rechnung&objekt=${encodeURIComponent(id)}`} className="inline-flex items-center text-klein handy:min-h-[var(--groesse-klick)] handy:px-a2">Alle</Textverweis>
                  </span>
                }
              >
                {letzteRechnungen.length === 0 ? (
                  /* Ein Einstieg statt einer Auskunft (#1036, Notiz 3, Ablauf
                     E4): bis zum 2026-10-13 tat der Klick auf diese Zeile
                     nichts. Das Haus geht mit. PLATZHALTER fuer den Satz. */
                  <Umsatzzeile
                    zeichen={<VollBeleg groesse={20} />}
                    titel="Noch keine Rechnung"
                    unterzeile="Rechnungen dieses Objekts erscheinen hier."
                    aktion={<Verweisknopf href={`/belege/neu?objekt=${encodeURIComponent(id)}`} rueckziel="hier" art="sekundaer" groesse="klein">Rechnung hochladen</Verweisknopf>}
                  />
                ) : letzteRechnungen.map((b) => (
                  <Umsatzzeile
                    key={b.id}
                    zeichen={<VollBeleg groesse={20} />}
                    ton={belegOffen(b).length > 0 ? "rot" : "grau"}
                    titel={b.lieferant.trim() || b.name}
                    unterzeile={belegOffen(b).length > 0 ? "zu prüfen" : datum(b.rechnungsdatum ?? b.erstellt_am)}
                    unterzeileArt={belegOffen(b).length > 0 ? "pruefen" : "neutral"}
                    betrag={b.bruttobetrag_cent == null ? undefined : betrag(b.bruttobetrag_cent)}
                    art="minus"
                    href={`/belege/${encodeURIComponent(b.id)}`}
                  />
                ))}
              </Umsatzliste>
              <Umsatzliste
                titel="Abrechnungen"
                /* Ein Knopf zu den laufenden und alten Abrechnungen dieses
                   Objekts (Lasse, #1199, Notiz 22). Bis zum 2026-10-21 „Alle“
                   zu allen Abrechnungen des Kontos. */
                aktion={<Verweisknopf href={`/abrechnungen?objekt=${encodeURIComponent(id)}`} rueckziel="hier" art="sekundaer" groesse="klein" className="nicht-am-handy">Abrechnungen</Verweisknopf>}
              >
                {hausabrechnungen.length === 0 ? (
                  <Umsatzzeile zeichen={<VollDokument groesse={20} />} titel="Noch keine Abrechnung" unterzeile="Sie entsteht mit dem ersten Abrechnungsjahr." />
                ) : [...hausabrechnungen]
                  .sort((a, b) => b.zeitraum_von.localeCompare(a.zeitraum_von))
                  .map((a) => (
                    <Umsatzzeile
                      key={a.id}
                      zeichen={<VollDokument groesse={20} />}
                      /* Abgeschlossen nach ADR 0283 (#643), nicht nach
                         `status`: der bleibt "entwurf". */
                      ton={a.abgeschlossen ? "gruen" : "blau"}
                      titel={`Abrechnung ${abrechnungsjahr(a)}`}
                      unterzeile={`${datum(a.zeitraum_von)} bis ${datum(a.zeitraum_bis)}, ${a.abgeschlossen ? "abgeschlossen" : a.status === "entwurf" ? "Entwurf" : a.status === "geprueft" ? "geprüft" : a.status}`}
                      href={abrechnungsziel(a)}
                    />
                  ))}
              </Umsatzliste>
            </div>

            {/* Die Stammdaten des Hauses als eigener Block mit Stift. */}
            <section id="stammdaten" className="mt-a6 scroll-mt-a5" aria-labelledby="stammdaten-titel">
              {/* Der Stift ist 44px hoch; er ragt nach oben und unten ueber
                  die Zeile, damit der Abstand zur Karte derselbe bleibt wie
                  bei den anderen Abschnitten. */}
              <div className="mb-a2 flex h-[28px] items-center justify-between gap-a3 px-a1">
                <h2 id="stammdaten-titel" className="text-h3">Angaben zum Objekt</h2>
                {bearbeitung?.art === "objekt" ? null : (
                  <span className="contents nicht-am-handy"><Stiftknopf was="Angaben zum Objekt" onClick={() => { blockAbbrechen(); setBearbeitung({ art: "objekt" }); }} /></span>
                )}
              </div>
              <Karte>
                {bearbeitung?.art === "objekt" ? (
                  <>
                    <Pflichthinweis className="mb-a4" />
                    <ObjektFormular
                      teil="objekt"
                      objekt={objekt}
                      einheiten={einheiten}
                      offeneEinheiten={offeneEinheiten}
                      dublette={dublette}
                      pflichtFehler={blockVersucht ? einrichtungspflichtFehler(objekt) : undefined}
                      serverFehler={amFeld?.saetze}
                      onObjekt={(teil) => setObjekt((o) => (o ? { ...o, ...teil } : o))}
                      onEinheit={() => {}}
                      onEinheitHinzu={() => {}}
                      onEinheitWeg={() => {}}
                      onEinheitUmschalten={() => {}}
                    />
                    {blockknoepfe()}
                  </>
                ) : (
                  <ObjektBlock objekt={bestand} />
                )}
              </Karte>
              {/* Der Verbrauchsanteil aus den Abrechnungen, wenn er abweicht
                  (ADR 0241, Issue #354). Nach dem Uebernehmen Bestand und
                  Formular neu, damit ein altes Formular ihn nicht
                  zuruecksetzt. */}
              {bearbeitung?.art !== "objekt" ? (
                <div className="nicht-am-handy">
                  <VerbrauchsanteilVorschlag
                    objekt={bestand}
                    onUebernommen={async () => {
                      const o = (await api().objekteLaden()).find((x) => x.id === id);
                      if (!o) return;
                      setBestand(o);
                      setObjekt(ausObjekt(o).objekt);
                    }}
                  />
                </div>
              ) : null}
            </section>
          </>
          )}

          {/* Das Konto fuer Zahlungen der Mieter, wenn es fuer dieses Objekt
              ein anderes ist als das aus dem Profil (ADR 0243, Issue #549). */}
          {!neu && bestand && profilKonto !== undefined ? (
            <div className="mt-a6 nicht-am-handy">
              <ZahlungskontoAbschnitt
                konto={bestand.zahlungskonto ?? null}
                ersatz={profilKonto}
                ersatzSatz={profilKonto
                  ? "Kein eigenes Konto. Es gilt das Konto aus Ihrem Profil:"
                  : "Weder hier noch in Ihrem Profil ist ein Konto eingetragen. Ohne Konto entsteht keine Abrechnung zum Versenden."}
                onSpeichern={async (k) => {
                  const neu = await api().objektZahlungskontoSetzen(bestand.id, k);
                  setBestand((b) => (b ? { ...b, zahlungskonto: neu } : b));
                  return neu;
                }}
              />
            </div>
          ) : null}

          {/* Der offene Punkt aus ADR 0119: "Hat der Mieter zugestimmt?", nach
              einer Mieterhoehung. "Miete anpassen" selbst steht seit dem
              2026-09-30 an der Zeile der Einheit, nicht mehr als eigene Liste
              hier (Wunsch des Projektinhabers). */}
          {!neu && bestand ? (
            <section className="mt-a6 nicht-am-handy">
              <Zustimmungsfragen key={anpassungen} objekt={bestand} />
            </section>
          ) : null}

          {/* Die Umlagepraxis (ADR 0107) und die Mietverhältnisse erreicht man
              über die Schnellaktionen im Kopf. */}

          {/* Die Rueckfrage steht in einer eigenen Zeile ueber den Knoepfen
              und nicht neben ihnen. Bis zum 2026-09-20 stand sie in derselben
              Reihe: Warnsatz und zwei Knoepfe nahmen die ganze Breite, die
              Reihe brach um, "Abbrechen" und "Objekt speichern" rutschten
              linksbuendig in eine zweite Zeile, und die Beschriftungen
              quetschten sich auf zwei Zeilen. Rueckmeldung des
              Projektinhabers. Eine eigene Zeile bricht nicht, egal wie breit
              das Fenster ist; der Satz wandert unter die Knoepfe statt sie
              auseinanderzuschieben. */}
          {!neu && loeschenBestaetigen ? (
            <div className="mt-a5 flex flex-wrap items-center justify-between gap-x-a3 gap-y-a2">
              <span className="inline-flex min-w-0 items-start gap-a2 text-klein text-red">
                <IconDreieck groesse={16} className="mt-[2px] shrink-0" />
                <span>Das Objekt geht mit Einheiten, Mietverhältnissen und Rechnungen.</span>
              </span>
              <span className="flex flex-wrap items-center gap-a3">
                <Knopf art="sekundaer" onClick={loeschen} disabled={laeuft}>Wirklich entfernen</Knopf>
                <Knopf art="still" onClick={() => setLoeschenBestaetigen(false)}>Doch nicht</Knopf>
              </span>
            </div>
          ) : null}

          {/* a6 statt a4: Seit die Umlagepraxis darueber keine Karte mehr
              traegt, stossen zwei Knopfreihen aufeinander. Mit dem kleineren
              Abstand lasen sie sich als ein Block, und "Umlagepraxis
              bestaetigen" sah aus, als gehoerte es zum Speichern. */}
          {/* Am Handy wird nur gelesen (#1519): kein Speichern, kein Entfernen. */}
          <div className="mt-a6 flex flex-wrap items-center justify-between gap-a3 nicht-am-handy">
            <div className="flex items-center gap-a3">
              {!neu && !loeschenBestaetigen ? (
                /* Ein Textknopf ohne Innenabstand: seine Schrift steht auf
                   derselben linken Kante wie die Karten darüber. Der stille
                   Knopf rückte sie um seinen Innenabstand nach rechts. */
                <Textknopf onClick={() => setLoeschenBestaetigen(true)} disabled={laeuft} className="text-text font-semibold">Objekt entfernen</Textknopf>
              ) : null}
            </div>
            {/* Nur beim Anlegen: in der Übersicht speichert jeder Block für
                sich (ADR 0220). */}
            {neu ? (
              <div className="flex flex-wrap items-center gap-a4">
                <Textverweis href="/objekte" className="font-medium">Abbrechen</Textverweis>
                <Knopf art="primaer" onClick={speichern} disabled={!bereit}>
                  {laeuft ? "Wird gespeichert …" : "Objekt anlegen"}
                </Knopf>
              </div>
            ) : null}
          </div>
        </div>
      ) : !fehler && !zeigeWahl ? (
        <p className="mt-a5 text-klein text-text/60">Objekt wird geladen …</p>
      ) : null}
    </div>
  );
}
