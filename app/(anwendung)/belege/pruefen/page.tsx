"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api, ApiFehler, belegOffen, type Beleg, type BelegentwurfStand, type BelegGespeichert, type Objekt } from "@/app/anbindung";
import { hausVon, kartenkopf, offeneReihe, wirdGelesen } from "@/components/rechnungsreihe";
import { useLesevorgang } from "@/components/lesevorgang";
import { antwortGilt, useLeseTakt } from "@/components/lese-takt";
import type { Belegvorbelegung } from "@/lib/vertrag";
import { objektWahltext } from "@/app/texte/objektwahl";
import { Seitenkopf } from "@/components/seitenkopf";
import { Karte, Hinweis } from "@/components/schale";
import { Knopf, Textknopf, Textverweis, Verweisknopf } from "@/components/knopf";
import { Kontrollkaestchen } from "@/components/feld";
import { Radio, Radiogruppe } from "@/components/auswahl";
import { Statusmarke } from "@/components/status";
import { IconPfeilLinks } from "@/components/icons";
import { Rechnungsmaske } from "@/components/rechnungsmaske";
import { ZurAbrechnung } from "@/components/zur-abrechnung";
import { fliegeZurMitteilung } from "@/components/flug";
import { useNachSpeichern } from "@/app/nach-speichern";
import { ObjektFall } from "@/components/objekt-fall";
import { useNachZurueckholen } from "@/components/entfernt-hinweise";
import { SauberGelesen, einKlickDenkbar, einKlickMoeglich } from "@/components/sauber-gelesen";
import { useHandy } from "@/components/handy";
import { doppelverdachtText } from "@/app/texte/doppelverdacht";
import { zeilenlueckeText } from "@/app/texte/zeilenluecke";

/* ===========================================================================
   „Alle Rechnungen prüfen“ (bis zum 2026-10-16 „abarbeiten“, #1197): der Sammel-Prüfbildschirm (ADR 0292, Punkte
   3 und 4, Issue #579).

   Zuerst die Auswahl: alle Objekte oder bestimmte. Dann je offene Rechnung
   der Auswahl eine Karte, gruppiert nach Objekt. Die oberste offene ist
   aufgeklappt und traegt die Rechnungsmaske; nach „Übernehmen“ geht die
   naechste auf.

   Seit dem 2026-11-09 (ADR 0477, #1605; Lasse, Fragen 21 und 23):
   - **Erst ohne Objekt, dann Objekt fuer Objekt.** Bei allen Objekten steht
     „Ohne Objekt“ zuerst; bei bestimmten steht der Hinweis darauf ueber den
     Objekten, und wer ihn oeffnet, prueft sie zuerst. Bis dahin standen sie
     am Ende (#579, Entscheidung 1).
   - **Erledigtes oben**, in der Reihenfolge des Uebernehmens, das zuletzt
     uebernommene direkt ueber der offenen Karte. Jede Zeile sagt, ob noch
     gespeichert wird, ob es geklappt hat oder nicht, und klappt die Maske
     auf.
   - **Nicht warten.** „Übernehmen“ oeffnet sofort die naechste Karte; die
     Maske der vorigen speichert im Hintergrund weiter (ADR 0404). Die
     naechste Karte steht schon unsichtbar bereit, sobald die offene geladen
     ist, ausser am Handy. Beleg, Objekte und Entwurf gibt die Seite der
     Maske mit (`vorrat`), statt dass jede Karte sie neu holt.
   - **Ansehen oeffnet einen neuen Tab**, die Reihe bleibt stehen.

   Offen heisst: noch nicht als geprueft gespeichert. Die Liste kommt vom
   Server, wie „Gelesen, zu prüfen“ unter dem Hochladen.

   Seit dem 2026-10-07 (Issue #793, Teil c): ist eine geschlossene Karte
   sauber gelesen (`vorbelegung.unklar` leer, #839), stehen ihre Kostenarten
   darunter, „Alles Wichtige ist klar gelesen“ und „Übernehmen“ (bis zum
   2026-10-16 „Stimmt so, als geprüft speichern“, #1177). Der Klick bestaetigt sie,
   ohne die Maske zu oeffnen (`components/sauber-gelesen.tsx`).

   Seit dem 2026-10-07: offen heisst hier dasselbe wie unter „Dokumente“,
   naemlich `belegOffen()`. Bis dahin zaehlte hier nur, was noch nicht als
   geprueft gespeichert war, dort auch, wem etwa das Objekt oder das Datum
   fehlt. Die Dokumente meldeten „noch zu prüfen“, der Knopf fuehrte hierher,
   und hier stand „Alles abgearbeitet“ (Rueckmeldung Nico).

   Der Rueckweg fuehrt dorthin, woher man kam: `?von=dokumente` setzt die
   Seite „Dokumente“, `?von=objekt-neu` „Objekt anlegen“ (#1605, Knopf dort
   aus #1610), sonst geht es zum Hochladen. Von „Objekt anlegen“ fuehrt
   auch das Uebernehmen der letzten Karte dorthin zurueck, wie ein
   `?rueckziel=` (ADR 0473), das Vorrang hat.
   =========================================================================== */

/* Die Adresse aendert sich auf dieser Seite nicht; es gibt nichts zu abonnieren. */
const keineAenderung = () => () => {};

type Auswahl = { art: "alle" } | { art: "bestimmte"; ids: string[] };

/* Eine uebernommene Rechnung und wie es um ihr Speichern steht. */
type Erledigt = { id: string; stand: "speichert" | "geprueft" | "gescheitert" };

/* Was der Server nach dem Speichern zur Kenntnis gibt (ADR 0307, Stufe 3). */
function nachSpeichernSaetze(g: BelegGespeichert): string[] {
  return [
    ...g.doppelverdacht.map((d) => doppelverdachtText(d, g.beleg.bruttobetrag_cent).satz),
    ...(g.zeilenluecke ? [zeilenlueckeText(g.zeilenluecke).satz] : []),
  ];
}

/* Der Schluessel im Speicher des Tabs fuer „Erledigt“ (ADR 0504, Punkt 3). */
const ERLEDIGT_SPEICHER = "hausverwaltung.rechnungen-pruefen.erledigt.v1";

function erledigtGemerkt(): Erledigt[] {
  if (typeof window === "undefined") return [];
  try {
    const roh: unknown = JSON.parse(window.sessionStorage.getItem(ERLEDIGT_SPEICHER) ?? "[]");
    return Array.isArray(roh) ? roh.filter((x): x is string => typeof x === "string").map((id) => ({ id, stand: "geprueft" as const })) : [];
  } catch {
    return [];
  }
}

export default function RechnungenAbarbeiten() {
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [belege, setBelege] = useState<Beleg[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [wahl, setWahl] = useState<"alle" | "bestimmte">("alle");
  const [gewaehlt, setGewaehlt] = useState<Set<string>>(new Set());
  const [auswahlGesetzt, setAuswahl] = useState<Auswahl | null>(null);
  /* In dieser Sitzung uebernommen, in dieser Reihenfolge: sie stehen oben.
     Seit ADR 0504, Punkt 3 (#1719) im Speicher des Tabs: wer die Seite
     verlaesst oder neu laedt, findet sie wieder. Gelesen beim ersten Zeichnen
     im Browser; die Liste erscheint ohnehin erst mit den Belegen, deshalb
     weicht das Zeichnen am Server nicht ab. Nur die Uebernommenen, was noch
     speicherte, weiss der neue Stand der Belege besser. */
  const [erledigt, setErledigt] = useState<Erledigt[]>(erledigtGemerkt);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(ERLEDIGT_SPEICHER, JSON.stringify(erledigt.filter((e) => e.stand === "geprueft").map((e) => e.id)));
    } catch { /* ohne Speicher bleibt es beim Zustand der Seite */ }
  }, [erledigt]);
  const erledigtIds = erledigt.map((e) => e.id);
  /* Die eben uebernommene Zeile: sie klappt zu und leuchtet kurz gruen
     (#1653, Punkt 1, globals.css `.uebernommen-leuchtet`). Nach 0,7 s ist
     sie nicht mehr frisch; das braucht nur die reduzierte Bewegung, dort
     steht das Gruen ohne Ablauf. */
  const [frisch, setFrisch] = useState<string | null>(null);
  useEffect(() => {
    if (!frisch) return;
    const t = window.setTimeout(() => setFrisch(null), 700);
    return () => window.clearTimeout(t);
  }, [frisch]);
  /* Welche erledigte Zeile ihre Maske zeigt. */
  const [erledigtAuf, setErledigtAuf] = useState<string | null>(null);
  const [aktiv, setAktiv] = useState<string | null>(null);
  /* Welche Masken fertig geladen sind: steht die offene, wird die naechste
     vorbereitet, und erst dann holt die Seite die Vorbelegungen. */
  const [geladeneMasken, setGeladeneMasken] = useState<ReadonlySet<string>>(new Set());
  const handy = useHandy();
  /* Der Entwurf je Rechnung, einmal geholt fuer Vorbelegung und Maske. */
  const staende = useRef(new Map<string, Promise<BelegentwurfStand>>());
  /* Nach dem Uebernehmen der letzten Karte: zurueck in den Ablauf, sobald
     alles gespeichert ist (ADR 0473, Punkt 3). */
  const zurueckFaellig = useRef(false);
  const [ohneObjektAuf, setOhneObjektAuf] = useState(false);
  /* Die Vorbelegung je offener Rechnung, fuer "sauber gelesen". Null: keine
     (ein Entwurf liegt vor, oder die Lesung gab keine her). Fehlt der
     Eintrag, ist sie noch nicht geholt. */
  const [vorbelegungen, setVorbelegungen] = useState<Record<string, Belegvorbelegung | null>>({});
  /* Was nach dem Bestaetigen mit einem Klick zur Kenntnis steht: ein
     Doppelverdacht oder eine Luecke in den Zeilen (ADR 0307, Stufe 3). */
  const [nachKlick, setNachKlick] = useState<Record<string, string[]>>({});
  const nachSpeichern = useNachSpeichern();
  /* Woher man kam, fuer den Rueckweg. Aus der Adresse gelesen statt mit
     `useSearchParams`, das ohne Suspense den Build anhaelt; und nicht in
     einem Effekt gesetzt, das verbietet die Code-Pruefung. Am Server falsch,
     im Browser die Adresse - ohne Abweichung beim Hydrieren. */
  const von = useSyncExternalStore(
    keineAenderung,
    () => new URLSearchParams(window.location.search).get("von") ?? "",
    () => "",
  );
  /* Diese Seite mit ihrer Abfrage, als Rueckziel fuer ein Dokument, an dem
     etwas zu tun ist (ADR 0504, Punkt 4): `rueckziel="hier"` naehme nur den
     Pfad, und `?von=objekt-neu&alle=1` ginge verloren. */
  const hierMitAbfrage = useSyncExternalStore(
    keineAenderung,
    () => window.location.pathname + window.location.search,
    () => "/belege/pruefen",
  );
  const vonDokumenten = von === "dokumente";
  const vonObjektNeu = von === "objekt-neu";

  /* Vorgegeben aus der Liste „zu prüfen“ unter Dokumente (Nico,
     2026-10-28: die Frage „Für welche Objekte?“ ist dort unnoetig, die
     Liste ist schon gefiltert). `?alle=1` heisst alle Objekte, `?objekt=…`
     das eine. Ohne beides fragt die Seite wie bisher. Gelesen wie `von`. */
  const vorgegeben = useSyncExternalStore(
    keineAenderung,
    () => {
      const q = new URLSearchParams(window.location.search);
      return q.get("objekt") ? `objekt:${q.get("objekt")}` : q.get("alle") === "1" ? "alle" : "";
    },
    () => "",
  );
  const auswahl: Auswahl | null = auswahlGesetzt
    ?? (vorgegeben === "alle" ? { art: "alle" } : vorgegeben.startsWith("objekt:") ? { art: "bestimmte", ids: [vorgegeben.slice(7)] } : null);

  useEffect(() => {
    let lebt = true;
    Promise.all([api().objekteLaden(), api().belegeAuflisten()])
      .then(([os, bs]) => {
        if (!lebt) return;
        setObjekte(os);
        setBelege(bs);
      })
      .catch((e: unknown) => { if (lebt) setFehler(e instanceof ApiFehler ? e.message : "Die Rechnungen konnten nicht geladen werden."); });
    return () => { lebt = false; };
  }, []);

  /* **Nachladen, solange noch gelesen wird** (Nico am 2026-10-15, ADR 0350,
     offener Punkt; Nachpruefung zu #1036). Im Takt des Lesevorgangs und, fuer
     das Lesen im Hintergrund, mit `useLeseTakt` wie „Gelesen, zu prüfen“.
     Bis dahin lud die Seite die Liste einmal beim Oeffnen, und eine fertig
     gelesene Rechnung kam erst nach dem Neuladen dazu.

     **Was der Vermieter hier tut, bleibt stehen.** Auswahl, „Erledigt“ und
     Vorbelegungen sind eigener Zustand, nur die Liste wird ersetzt. Die
     offene Karte wird beim ersten Nachladen festgehalten (`setAktiv`), damit
     eine frisch gelesene, aeltere Rechnung sie nicht von oben verdraengt. Und
     eine Antwort, die vor einer eigenen Aenderung losging (Speichern,
     Entfernen, Zuordnen), wird verworfen: sie kennt die Aenderung nicht.
     Wer die Seite verlaesst, beendet das Nachfragen mit ihr. */
  const { takt, laeuft } = useLesevorgang();
  const nochGelesenDa = (belege ?? []).some((b) => b.kostenbeleg && !b.vom_nutzer_geprueft && wirdGelesen(b));
  const { runde, rundeFertig } = useLeseTakt(nochGelesenDa, belege !== null);
  const lokal = useRef(0);
  /* Nach „Zurückholen“ unten links steht die Rechnung wieder in der Reihe
     (#921); der Zähler verwirft ein älteres Nachladen. */
  useNachZurueckholen(async () => { lokal.current += 1; setBelege(await api().belegeAuflisten()); });
  const aktuelleJetzt = useRef<string | null>(null);
  const ersterLauf = useRef(true);
  useEffect(() => {
    if (ersterLauf.current) {
      ersterLauf.current = false;
      return;
    }
    let lebt = true;
    const stand = lokal.current;
    api().belegeAuflisten()
      .then((bs) => {
        if (!lebt || !antwortGilt(stand, lokal.current)) return;
        setAktiv((alt) => alt ?? aktuelleJetzt.current);
        setBelege(bs);
      })
      /* Gescheitert: die Liste bleibt, wie sie ist. */
      .catch(() => {})
      /* Erfolg, Fehler oder verworfen: die naechste Runde wird gestellt
         (Pruefrunde 2; vorher endete das Nachfragen nach einem Fehler). */
      .finally(() => { if (lebt) rundeFertig(); });
    return () => { lebt = false; };
  }, [takt, laeuft, runde, rundeFertig]);

  /* Noch nicht gelesen: nicht in der Reihe, sondern daneben gezaehlt
     (#1036, Notiz 6; Lasse: „Alle abarbeiten“ nimmt nur die fertigen). Bis
     zum 2026-10-13 oeffnete die Reihe auch eine Rechnung, deren Lesung noch
     lief, als leere Maske. */
  const offenAlle = offeneReihe(belege ?? [], erledigtIds);
  const nochGelesen = (belege ?? []).filter((b) => b.kostenbeleg && !b.vom_nutzer_geprueft && !erledigtIds.includes(b.id) && wirdGelesen(b)).length;
  /* Gruppiert und gezaehlt wird nach `hausVon` (components/rechnungsreihe.ts):
     das zugeordnete Haus, sonst das sicher erkannte (#1036, Notiz 13). */
  /* Klar gelesen und vom Server ohne Klick uebernommen (ADR 0315, #845):
     nicht in der Reihe, sondern zugeklappt am Ende. Ansehen geht, noetig ist
     es nicht. Mit dem ersten freigegebenen Abrechnungs-PDF gelten sie als
     geprueft (ADR 0315; seit #965 auch ueber die Freigabe am PDF, #793). */
  const ohneKlick = (belege ?? []).filter((b) => b.kostenbeleg && belegOffen(b).length === 0 && !b.vom_nutzer_geprueft && b.uebernahme === "ungeprueft" && !erledigtIds.includes(b.id));
  const objektIds = auswahl?.art === "bestimmte" ? auswahl.ids : (objekte ?? []).map((o) => o.id);
  const gruppen = (objekte ?? [])
    .filter((o) => objektIds.includes(o.id))
    .map((o) => ({ objekt: o, rechnungen: offenAlle.filter((b) => hausVon(b) === o.id) }))
    .filter((g) => g.rechnungen.length > 0);
  const ohneObjekt = offenAlle.filter((b) => { const h = hausVon(b); return !h || !(objekte ?? []).some((o) => o.id === h); });
  /* Dokumente, die keine Rechnung sind und zu keinem Objekt passen, etwa
     der Wirtschaftsplan eines fremden Hauses (Issue #794, #872). Sie standen
     nie hier und liessen sich nirgends wegraeumen. Sie bekommen keine Karte,
     nur die drei Wege. */
  const fremde = (belege ?? []).filter((b) => !b.kostenbeleg && !b.objekt_id && !b.vom_nutzer_geprueft && b.objekt_fall === "keines");
  /* Die Reihenfolge, in der abgearbeitet wird: erst ohne Objekt (bei
     bestimmten Objekten erst, wenn der Vermieter es will), dann je Objekt
     (ADR 0477, Punkt 2). */
  const mitOhneObjekt = auswahl?.art === "alle" || ohneObjektAuf;
  const reihe = [
    ...(mitOhneObjekt ? ohneObjekt : []),
    ...gruppen.flatMap((g) => g.rechnungen),
  ];
  const aktuelle = aktiv && reihe.some((b) => b.id === aktiv) ? aktiv : reihe[0]?.id ?? null;
  const aktuelleSteht = aktuelle !== null && geladeneMasken.has(aktuelle);
  /* Die naechste Karte, unsichtbar vorbereitet (ADR 0477, Punkt 5). Am Handy
     nicht: die Maske legt dort Leisten ueber die Seite. */
  const iAktuelle = reihe.findIndex((b) => b.id === aktuelle);
  const vorab = auswahl && !handy && aktuelleSteht ? reihe[iAktuelle + 1]?.id ?? null : null;
  /* Fuer das Nachladen oben: welche Karte offen ist, erst wenn die Auswahl steht. */
  useEffect(() => {
    aktuelleJetzt.current = auswahl ? aktuelle : null;
  });
  /* Der Entwurf einer Rechnung, einmal geholt und geteilt zwischen der
     Vorbelegung hier und der Maske (#1605, B-O1). */
  function holeStand(id: string): Promise<BelegentwurfStand> {
    let p = staende.current.get(id);
    if (!p) {
      p = api().belegEntwurfLesen(id);
      staende.current.set(id, p);
    }
    return p;
  }
  /* Fuer die Maske: einmal, danach holt sie selbst frisch. Was die Antwort an
     Vorbelegung traegt, nimmt die Seite mit. */
  function standFuerMaske(id: string): Promise<BelegentwurfStand> {
    const p = holeStand(id);
    staende.current.delete(id);
    p.then((st) => setVorbelegungen((alt) => (id in alt ? alt : { ...alt, [id]: st.entwurf === null ? st.vorbelegung ?? null : null })))
      .catch(() => {});
    return p;
  }
  function vergissStand(id: string) {
    staende.current.delete(id);
    setVorbelegungen((alt) => Object.fromEntries(Object.entries(alt).filter(([k]) => k !== id)));
  }

  /* Die Vorbelegungen fuer den Ein-Klick-Knopf, eine nach der anderen in der
     Reihenfolge der Reihe, und erst, wenn die offene Karte steht (#1605,
     B-O3). Nur fuer Rechnungen, an denen der Knopf nach der Liste ueberhaupt
     stehen kann (`einKlickDenkbar`). Bis zum 2026-11-09 holte die Seite den
     Entwurf aller Rechnungen der Reihe auf einmal, bei 69 Rechnungen 69
     Anfragen, und die erste Karte wartete dahinter. Scheitert ein Abruf,
     gibt es dort keinen Knopf.
     Nicht fuer die ohne Klick uebernommenen (#793, 2026-10-14): der Knopf
     schickte die Lesung, nicht die seither festgelegten Schluessel und
     Antworten, und der Server ersetzte damit die Zeilen der Uebernahme. Die
     Oberflaeche sieht nicht sicher, ob seither etwas festgelegt wurde. */
  const naechsteVorbelegung = auswahl && (aktuelle === null || aktuelleSteht)
    ? reihe.find((b) => b.id !== aktuelle && einKlickDenkbar(b) && !(b.id in vorbelegungen))?.id ?? null
    : null;
  useEffect(() => {
    if (!naechsteVorbelegung) return;
    const id = naechsteVorbelegung;
    holeStand(id)
      .then((st) => (st.entwurf === null ? st.vorbelegung ?? null : null))
      .catch(() => null)
      .then((v) => setVorbelegungen((alt) => ({ ...alt, [id]: v })));
  }, [naechsteVorbelegung]);

  /* Nach dem Uebernehmen der letzten Karte zurueck in den Ablauf, sobald
     alles gespeichert ist und nichts zur Kenntnis steht. */
  const allesGespeichert = erledigt.every((e) => e.stand === "geprueft");
  const zurKenntnis = Object.keys(nachKlick).length;
  useEffect(() => {
    if (!zurueckFaellig.current || reihe.length > 0 || !allesGespeichert) return;
    zurueckFaellig.current = false;
    if (zurKenntnis === 0) nachSpeichern(vonObjektNeu ? "/objekte/neu" : undefined);
  });

  const erledigteBelege = erledigt
    .map((e) => ({ ...e, beleg: (belege ?? []).find((b) => b.id === e.id) }))
    .filter((e): e is Erledigt & { beleg: Beleg } => e.beleg !== undefined);

  /* Mit einem Klick bestaetigt: wie nach dem Speichern in der Maske, und
     was der Server dazu sagt, steht zur Kenntnis unter "Erledigt". */
  function mitEinemKlick(g: BelegGespeichert) {
    const saetze = nachSpeichernSaetze(g);
    if (saetze.length > 0) setNachKlick((alt) => ({ ...alt, [g.beleg.id]: saetze }));
    lokal.current += 1;
    setErledigt((alt) => [...alt.filter((e) => e.id !== g.beleg.id), { id: g.beleg.id, stand: "geprueft" }]);
    setBelege((alt) => (alt ?? []).map((x) => (x.id === g.beleg.id ? g.beleg : x)));
  }

  /* „Übernehmen“ ist abgeschickt (ADR 0477, Punkt 4): die Rechnung steht
     oben mit „wird gespeichert“, und die naechste Karte geht sofort auf. Ihre
     Maske verschwindet und speichert im Hintergrund weiter; die Antwort kommt
     ueber `gespeichert` oder `gescheitert`. */
  function abgeschickt(id: string) {
    /* Bevor die naechste Karte an ihre Stelle tritt (ADR 0505, #1724). */
    fliegeZurMitteilung(document.querySelector(`[data-flug="${CSS.escape(id)}"]`));
    lokal.current += 1;
    setErledigt((alt) => [...alt.filter((e) => e.id !== id), { id, stand: "speichert" }]);
    setErledigtAuf((auf) => (auf === id ? null : auf));
    setNachKlick((alt) => Object.fromEntries(Object.entries(alt).filter(([k]) => k !== id)));
    weiterNach(id);
  }

  /* Von der offenen Karte zur naechsten in der Reihe. Die eben
     uebernommene Zeile leuchtet kurz gruen (#1653, Punkt 1). */
  function weiterNach(id: string) {
    if (id !== aktuelle) return;
    setFrisch(id);
    const naechste = reihe[iAktuelle + 1]?.id ?? null;
    if (!naechste) zurueckFaellig.current = true;
    setAktiv(naechste);
    springeZu.current = id;
  }

  /* `imHintergrund`: die Maske ist schon weg, weil abgeschickt. Sonst hat
     sie gewartet, weil ihr sichtbar eine Pflichtangabe fehlte, und erst
     jetzt geht es weiter. */
  function gespeichert(b: Beleg, imHintergrund?: boolean, aufstellung?: boolean, antwort?: BelegGespeichert) {
    lokal.current += 1;
    setBelege((alt) => (alt ?? []).map((x) => (x.id === b.id ? b : x)));
    /* Noch etwas offen, etwa das Objekt: zurueck in die Reihe. Eine
       Aufstellung ohne Datum ist fertig (#1376, ADR 0429). */
    if (belegOffen(b, { aufstellung }).length > 0) {
      setErledigt((alt) => alt.filter((e) => e.id !== b.id));
      return;
    }
    const saetze = antwort ? nachSpeichernSaetze(antwort) : [];
    if (saetze.length > 0) setNachKlick((alt) => ({ ...alt, [b.id]: saetze }));
    setErledigt((alt) => (alt.some((e) => e.id === b.id)
      ? alt.map((e) => (e.id === b.id ? { ...e, stand: "geprueft" } : e))
      : [...alt, { id: b.id, stand: "geprueft" }]));
    if (!imHintergrund) weiterNach(b.id);
  }

  /* Im Hintergrund abgelehnt oder ohne Antwort (ADR 0404): die Zeile oben
     wird rot. Aufgeklappt zeigt die Maske die Angaben von damals mit dem
     Grund. */
  function gescheitert(id: string) {
    setErledigt((alt) => alt.map((e) => (e.id === id ? { ...e, stand: "gescheitert" } : e)));
  }

  /* Nach dem Uebernehmen: die zuletzt uebernommene Zeile oben in den Blick,
     die offene Karte steht direkt darunter. */
  const springeZu = useRef<string | null>(null);
  useEffect(() => {
    const id = springeZu.current;
    if (!id) return;
    springeZu.current = null;
    document.getElementById(`erledigt-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* Nach "Rechnung entfernen" (Issue #793, Lasses Entscheidung f): hier
     bleiben und die naechste oeffnen, wie nach dem Speichern. */
  function entfernt(id: string) {
    const i = reihe.findIndex((x) => x.id === id);
    setAktiv(reihe[i + 1]?.id ?? null);
    setErledigt((alt) => alt.filter((e) => e.id !== id));
    lokal.current += 1;
    setBelege((alt) => (alt ?? []).filter((x) => x.id !== id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* Nach „Zurück zu ‹Objekt›“ in der Maske (ADR 0352): die Liste neu, Auswahl
     und „Erledigt“ bleiben, und die Karte dieser Rechnung bleibt offen
     (`setAktiv`), auch wenn sie jetzt in der Gruppe eines anderen Objekts
     steht. Liegt sie bei einem Objekt ausserhalb der Auswahl, steht sie
     nicht mehr in der Reihe, und die Reihe oeffnet ihre erste offene. Die
     Vorbelegung dieser Rechnung nannte das andere Objekt: sie faellt weg,
     und die Seite holt sie neu, sobald die Rechnung in der Reihe steht. */
  async function zurueckgelegt(id: string) {
    setAktiv(id);
    vergissStand(id);
    lokal.current += 1;
    setBelege(await api().belegeAuflisten());
  }

  /* Zugeordnet: die Rechnung hat jetzt ein Objekt und steht dort. Ihr
     Entwurf kannte das Objekt noch nicht. */
  function zugeordnet(b: Beleg) {
    vergissStand(b.id);
    lokal.current += 1;
    setBelege((alt) => (alt ?? []).map((x) => (x.id === b.id ? b : x)));
  }

  function zeile(b: Beleg) {
    const auf = b.id === aktuelle;
    const bereit = auf || b.id === vorab;
    return (
      <li key={b.id} id={`karte-${b.id}`} className="py-a3">
        {/* Ohne Umbruch: ein langer Absender bricht im Namen um und schiebt
            den Knopf nicht unter das Datum (#1036, Notiz 7). */}
        <div className="flex items-center justify-between gap-a3">
          <div className="min-w-0 flex-1">
            {/* Lieferant, sonst Kostenart, nie „Rechnung 32“ (#1783). */}
            <p className="font-medium break-words">{kartenkopf(b).titel}</p>
            <p className="mt-a1 text-klein text-text/60 zahlen">{kartenkopf(b).zeile}</p>
          </div>
          <span className="shrink-0">
            {auf ? <Statusmarke art="pruefen">wird geprüft</Statusmarke> : (
              <Textknopf onClick={() => setAktiv(b.id)} className="text-klein">Jetzt prüfen</Textknopf>
            )}
          </span>
        </div>
        {/* Zu welchem Objekt es passt, solange es keines hat (#794). */}
        {!auf && !b.objekt_id && objekte ? (
          <ObjektFall beleg={b} objekte={objekte} onZugeordnet={zugeordnet} onEntfernt={entfernt} />
        ) : null}
        {/* Der Ein-Klick-Knopf fehlt bei einem Doppelverdacht und bei
            derselben Datei im Konto, ausser am ersten Exemplar derselben
            Datei (ADR 0367, Punkt 4; bis Issue #1109 auch neben einem schon
            bestaetigten). Wann, sagt `einKlickMoeglich`. Der Hinweis dazu
            steht in der Maske (Issue #436, #795). Geschlossen steht beim
            Verdacht nur, dass es ihn gibt, ohne Reihenfolge: die kennt die
            Oberflaeche nicht (ADR 0365). */}
        {!auf && b.doppelverdacht ? (
          <p className="mt-a1 text-klein text-text/70">Vermutlich Duplikat eines anderen Dokuments zu diesem Objekt. Beim Prüfen sehen Sie, welches.</p>
        ) : null}
        {!auf && einKlickMoeglich(b, vorbelegungen[b.id]) ? (
          <SauberGelesen belegId={b.id} vorbelegung={vorbelegungen[b.id]!} onGespeichert={mitEinemKlick} />
        ) : null}
        {/* Offen oder vorbereitet, an derselben Stelle: wird die vorbereitete
            die offene, bleibt ihre Maske stehen, statt neu zu laden. */}
        {bereit ? (
          /* `aufklappen` laeuft, sobald die Karte sichtbar wird, auch die
             vorbereitete: ein Element, das aus `hidden` kommt, startet seine
             Animation neu (#1653, Punkt 1). */
          <div className={auf ? "aufklappen" : "hidden"} aria-hidden={auf ? undefined : true} inert={!auf} data-flug={auf ? b.id : undefined}>
            <Karte className="mt-a3">
              <Rechnungsmaske
                key={b.id}
                id={b.id}
                eingebettet
                vorrat={objekte ? { beleg: b, objekte, stand: () => standFuerMaske(b.id) } : undefined}
                onGeladen={() => setGeladeneMasken((alt) => (alt.has(b.id) ? alt : new Set(alt).add(b.id)))}
                onAbgeschickt={() => abgeschickt(b.id)}
                onGescheitert={() => gescheitert(b.id)}
                onGespeichert={gespeichert}
                onEntfernt={entfernt}
                onObjektZurueck={zurueckgelegt}
              />
            </Karte>
          </div>
        ) : null}
      </li>
    );
  }

  /* Der Ausgang der Seite, als Knopf statt Text in Kleinschrift: in der
     Karte steht seit ADR 0504 (Punkt 1 und 2, #1719) kein „Abbrechen“ mehr,
     das aus der Reihe fuehrte. */
  const zurueck = (
    <Verweisknopf href={vonDokumenten ? "/dokumente" : vonObjektNeu ? "/objekte/neu" : "/belege/neu"} art="sekundaer" groesse="klein">
      <IconPfeilLinks groesse={16} />
      {/* PLATZHALTER fuer Nico: Wortlaut „Zu „Objekt anlegen““. */}
      {vonDokumenten ? "Zu den Dokumenten" : vonObjektNeu ? "Zu „Objekt anlegen“" : "Zum Hochladen"}
    </Verweisknopf>
  );

  if (fehler) {
    return (
      <>
        {zurueck}
        <Hinweis art="fehler" titel="Nicht geladen" className="mt-a4">{fehler}</Hinweis>
      </>
    );
  }
  if (!objekte || !belege) return <p className="text-klein text-text/60">Rechnungen werden geladen …</p>;

  /* --- Erst die Auswahl --------------------------------------------------- */
  if (!auswahl) {
    const offenJe = (id: string) => offenAlle.filter((b) => hausVon(b) === id).length;
    /* Seit dem 2026-10-19 (Gesamtpruefung, von Nico freigegeben): ist nichts
       zu pruefen, gibt es weder Auswahl noch Knopf. Der Knopf fuehrte sonst
       zu „Alles abgearbeitet“ ohne je eine Rechnung gezeigt zu haben. Was
       noch gelesen wird, steht weiter dabei. */
    if (offenAlle.length === 0) {
      return (
        <>
          {zurueck}
          <Seitenkopf titel="Alle Rechnungen prüfen" />
          <p className="mt-a5 text-text" data-testid="keine-rechnung-wartet">Keine Rechnung wartet auf Prüfung.</p>
          {nochGelesen > 0 ? (
            <p className="mt-a3 text-klein text-text/60">
              {nochGelesen === 1 ? "Eine Rechnung wird noch gelesen und kommt danach dazu." : `${nochGelesen} Rechnungen werden noch gelesen und kommen danach dazu.`}
            </p>
          ) : null}
        </>
      );
    }
    return (
      <>
        {zurueck}
        <Seitenkopf titel="Alle Rechnungen prüfen" unterzeile={offenAlle.length === 1 ? "Eine Rechnung ist offen." : `${offenAlle.length} Rechnungen sind offen.`} />
        <Karte className="mt-a5 max-w-[640px]">
          <Radiogruppe beschriftung="Für welche Objekte?">
            <Radio name="auswahl" wert="alle" gewaehlt={wahl} titel="Alle Objekte" onWaehlen={() => setWahl("alle")} />
            <Radio name="auswahl" wert="bestimmte" gewaehlt={wahl} titel="Nur bestimmte" onWaehlen={() => setWahl("bestimmte")} />
          </Radiogruppe>
          {wahl === "bestimmte" ? (
            <div className="mt-a3 flex flex-col gap-a2">
              {objekte.map((o) => (
                <Kontrollkaestchen
                  key={o.id}
                  beschriftung={`${objektWahltext(o, objekte)} (${offenJe(o.id)} offen)`}
                  checked={gewaehlt.has(o.id)}
                  onChange={(e) => setGewaehlt((alt) => {
                    const neu = new Set(alt);
                    if (e.target.checked) neu.add(o.id); else neu.delete(o.id);
                    return neu;
                  })}
                />
              ))}
              {/* Ohne erkanntes Haus und noch nicht gelesen: als eigene
                  Zeilen, damit keine Rechnung verschwunden scheint (#1036).
                  PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */}
              {ohneObjekt.length > 0 ? (
                <p className="text-klein text-text/70">Objekt nicht erkannt: {ohneObjekt.length} offen</p>
              ) : null}
            </div>
          ) : null}
          {/* „kommt danach dazu“ stimmt seit dem Nachladen oben wieder. */}
          {nochGelesen > 0 ? (
            <p className="mt-a3 text-klein text-text/60">
              {nochGelesen === 1 ? "Eine Rechnung wird noch gelesen und kommt danach dazu." : `${nochGelesen} Rechnungen werden noch gelesen und kommen danach dazu.`}
            </p>
          ) : null}
          <div className="mt-a4 flex justify-end">
            <Knopf
              art="primaer"
              disabled={wahl === "bestimmte" && gewaehlt.size === 0}
              onClick={() => setAuswahl(wahl === "alle" ? { art: "alle" } : { art: "bestimmte", ids: [...gewaehlt] })}
            >
              Prüfen beginnen
            </Knopf>
          </div>
        </Karte>
      </>
    );
  }

  /* --- Dann die Karten ---------------------------------------------------- */
  const keineMehr = reihe.length === 0 && (auswahl.art === "alle" || ohneObjekt.length === 0 || ohneObjektAuf);
  /* Bei genau einem Objekt, dessen Rechnungen alle geprueft sind: der
     naechste Schritt ist seine Abrechnung (#1783, Punkt 5). */
  const einObjektFertig = auswahl.art === "bestimmte" && auswahl.ids.length === 1 && gruppen.length === 0 && !ohneObjektAuf
    ? auswahl.ids[0]! : null;
  const marke = (e: Erledigt) => (e.stand === "speichert"
    ? <Statusmarke art="neutral">wird gespeichert</Statusmarke>
    : e.stand === "geprueft"
      ? <Statusmarke art="erfolg">geprüft</Statusmarke>
      : <Statusmarke art="fehler">nicht gespeichert</Statusmarke>);
  return (
    <>
      {zurueck}
      <Seitenkopf
        titel="Alle Rechnungen prüfen"
        unterzeile={auswahl.art === "alle" ? "Alle Objekte" : gruppen.map((g) => objektWahltext(g.objekt, objekte)).join(", ") || "Ausgewählte Objekte"}
      />
      <div className="mt-a5 flex flex-col gap-a5">
        {/* Erledigtes oben, das zuerst uebernommene zuoberst (ADR 0477,
            Punkt 3; Lasse, Frage 23). Aufklappen zeigt dieselbe Maske; eine
            Zeile, die noch speichert, wartet darauf. */}
        {erledigteBelege.length > 0 ? (
          <section>
            <h2 className="mb-a2 text-h3">Erledigt</h2>
            <ul className="divide-y divide-beige-32 border-y border-beige-32">
              {erledigteBelege.map((e) => (
                <li key={e.id} id={`erledigt-${e.id}`} className={"scroll-mt-a5 py-a3" + (frisch === e.id ? " uebernommen-leuchtet" : "")}>
                  <div className="flex items-center justify-between gap-a3">
                    <p className="min-w-0 flex-1 font-medium break-words">{e.beleg.lieferant.trim() || e.beleg.name}</p>
                    <span className="flex shrink-0 items-center gap-a3">
                      {marke(e)}
                      {e.stand !== "speichert" ? (
                        <Textknopf onClick={() => setErledigtAuf((auf) => (auf === e.id ? null : e.id))} className="text-klein" aria-expanded={erledigtAuf === e.id}>
                          {erledigtAuf === e.id ? "Zuklappen" : "Ansehen"}
                        </Textknopf>
                      ) : null}
                    </span>
                  </div>
                  {(nachKlick[e.id] ?? []).map((satz, i) => (
                    <p key={i} className="mt-a1 text-klein text-text/70">
                      {satz}{" "}
                      <Textverweis href={`/belege/${encodeURIComponent(e.id)}?tab=neu`} rueckziel={hierMitAbfrage} neuerTab className="text-klein">Rechnung öffnen</Textverweis>
                    </p>
                  ))}
                  {erledigtAuf === e.id && e.stand !== "speichert" ? (
                    <div data-flug={e.id}>
                      <Karte className="mt-a3">
                        <Rechnungsmaske
                          key={`erledigt-${e.id}`}
                          id={e.id}
                          eingebettet
                          onAbgeschickt={() => abgeschickt(e.id)}
                          onGescheitert={() => gescheitert(e.id)}
                          onGespeichert={gespeichert}
                          onEntfernt={entfernt}
                          onObjektZurueck={zurueckgelegt}
                        />
                      </Karte>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {keineMehr ? (
          <Hinweis art="erfolg" titel="Alles abgearbeitet">
            Keine offene Rechnung mehr in dieser Auswahl.
            {einObjektFertig ? (
              <div className="mt-a3"><ZurAbrechnung objektId={einObjektFertig} rueckziel={hierMitAbfrage} /></div>
            ) : null}
          </Hinweis>
        ) : einObjektFertig ? (
          /* Liegen noch Rechnungen ohne Objekt im Konto, steht „Alles
             abgearbeitet“ nicht da; das Objekt ist trotzdem fertig. */
          <div><ZurAbrechnung objektId={einObjektFertig} rueckziel={hierMitAbfrage} /></div>
        ) : null}

        {/* Bei bestimmten Objekten: der Hinweis auf die Rechnungen ohne
            Objekt vor den Objekten, und geoeffnet kommen sie zuerst
            (ADR 0477, Punkt 2; bis dahin unter dem letzten Objekt, #579). */}
        {auswahl.art === "bestimmte" && ohneObjekt.length > 0 && !ohneObjektAuf ? (
          <Hinweis
            art="pruefen"
            titel="Rechnungen ohne Objekt"
            aktion={<Knopf art="sekundaer" groesse="klein" onClick={() => setOhneObjektAuf(true)}>Jetzt prüfen</Knopf>}
          >
            Es gibt Rechnungen, deren Adresse nicht zugeordnet werden konnte – jetzt prüfen?
          </Hinweis>
        ) : null}

        {mitOhneObjekt && ohneObjekt.length > 0 ? (
          <section>
            <h2 className="mb-a2 text-h3">Ohne Objekt</h2>
            <ul className="divide-y divide-beige-32 border-y border-beige-32">
              {ohneObjekt.map(zeile)}
            </ul>
          </section>
        ) : null}

        {gruppen.map((g) => (
          <section key={g.objekt.id}>
            <h2 className="mb-a2 text-h3">{objektWahltext(g.objekt, objekte)}</h2>
            <ul className="divide-y divide-beige-32 border-y border-beige-32">
              {g.rechnungen.map(zeile)}
            </ul>
          </section>
        ))}

        {fremde.length > 0 ? (
          <section>
            <h2 className="mb-a2 text-h3">Weitere Dokumente ohne Objekt</h2>
            <ul className="divide-y divide-beige-32 border-y border-beige-32">
              {fremde.map((b) => (
                <li key={b.id} className="py-a3">
                  <div className="flex items-center justify-between gap-a3">
                    <p className="min-w-0 flex-1 font-medium break-words">{b.name}</p>
                    {/* Ohne Objekt ist hier etwas zu tun: im selben Tab, mit Rueckziel
                        samt Abfrage (ADR 0504, Punkt 4; #1721). */}
                    <span className="shrink-0"><Textverweis href={`/dokumente/${encodeURIComponent(b.id)}`} rueckziel={hierMitAbfrage} className="text-klein">Ansehen</Textverweis></span>
                  </div>
                  <ObjektFall beleg={b} objekte={objekte} onZugeordnet={zugeordnet} onEntfernt={entfernt} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {ohneKlick.length > 0 ? (
          <section>
            <h2 className="mb-a1 text-h3">Ohne Klick übernommen</h2>
            <p className="mb-a2 text-klein text-text/70">
              Klar gelesen. Sie zählen schon in der Abrechnung und gelten als geprüft, sobald Sie die erste Abrechnung an einen Mieter freigeben.
            </p>
            <ul className="divide-y divide-beige-32 border-y border-beige-32">
              {ohneKlick.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-a3 py-a3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{kartenkopf(b).titel}</p>
                    <p className="mt-a1 text-klein text-text/60 zahlen">{kartenkopf(b).zeile}</p>
                  </div>
                  <span className="shrink-0"><Textverweis href={`/belege/${encodeURIComponent(b.id)}?tab=neu`} rueckziel={hierMitAbfrage} neuerTab className="text-klein">Ansehen</Textverweis></span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

      </div>
    </>
  );
}
