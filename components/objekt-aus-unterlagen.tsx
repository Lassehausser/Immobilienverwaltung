"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Karte, Hinweis } from "./schale";
import { Knopf, Verweisknopf, Textknopf } from "./knopf";
import { ZurAbrechnung } from "./zur-abrechnung";
import { Vertragspruefung, vertragOhneBlick, wohnungsantwort } from "./pruefbildschirm";
import { restzeitSatz, SATZ_ZUSAMMENFUEGEN } from "./warteseite";
import { warteBisGelesen } from "./lese-warten";
import { satzZu } from "@/lib/meldungen";
import { Ablageflaeche, useStationAbschicken } from "./upload";
import {
  api,
  ApiFehler,
  DOKUMENTART_TEXT,
  type Beleg,
  type Objekt,
  type Abgelegt,
  type Uebernommen,
  type Vertragsvorschlag,
  type Rueckfragestand,
  type StapelZugeordnet,
  geltendeArt,
  amServer,
} from "@/app/anbindung";
import { anzahl } from "@/app/anbindung/format";
import {
  ABRECHNUNG_LESEN, ABRECHNUNG_PRUEFEN, ABRECHNUNG_SATZ, ABRECHNUNG_TITEL, ABRECHNUNG_UEBERSPRINGEN, RECHNUNGEN_PRUEFEN,
  ENTFERNEN, NICHT_GELESEN_EINS, NOCH_EINMAL_LESEN, nichtGelesenViele,
} from "@/app/texte/objekt-anlegen";
import { GRUND_NICHT_GELADEN, GRUND_NOCH_BLICK, GRUND_OHNE_BLICK } from "@/app/texte/nach-antwort";
import { neueAnfragen } from "@/app/einrichtung/upload/mietvertraege/pruefen/anfragen";

/* ===========================================================================
   "Objekt anlegen" aus Unterlagen, in der Anwendung (Issues #331 und #333).

   Ein Kasten fuer alle Dokumentarten, wie auf der Seite davor, und danach
   wird gelesen. Welches Dokument vorliegt, entscheidet die Erkennung, nicht
   eine Station: die Stufe `stammdaten` grenzt ausdruecklich nichts ein
   (lib/beleg/weiche.ts). Entscheidung des Projektinhabers vom 2026-09-24,
   in derselben Richtung wie ADR 0204 fuer die Abrechnungen.

   Bis zum 2026-09-24 las diese Seite gar nichts: die Dateien wurden abgelegt,
   und danach stand ein leeres Formular da (Issue #333).

   Der Ablauf, knapp:
   1. Die Station `stammdaten` abschicken - gelesen wird nur, was zugesagt
      ist (ADR 0080) - und jedes Dokument der Reihe nach lesen lassen. Die
      Seite wartet darauf, anders als die Einrichtung, in der kein Knopf auf
      das Lesen wartet (ADR 0168): hier gibt es keinen naechsten Schritt, an
      dem weitergearbeitet werden koennte, und der Pruefbildschirm braucht
      das Ergebnis.
   2. Jeder gelesene Mietvertrag kommt auf den Pruefbildschirm der
      Einrichtung (`Vertragspruefung`). Die Uebernahme legt Haus, Einheit und
      Mietverhaeltnis an, genau wie dort.
   3. Alle anderen Dokumente liegen unter "Dokumente" und werden hier nur
      genannt. Aus ihnen entsteht kein Haus.
   4. Ist jeder Mietvertrag uebernommen, abgelegt oder entfernt, ordnet der
      Server die Rechnungen des Stapels ihrem Objekt zu (ADR 0481, #1585).
      Die Seite sagt nach jeder Entscheidung nur „jetzt“; ob es so weit ist
      und wohin eine Rechnung gehoert, entscheidet der Server.
   5. Danach, ueberspringbar, die letzte Betriebskostenabrechnung (#1610,
      ADR 0478): eine eigene Ablageflaeche der Station
      `betriebskostenabrechnung`, gelesen und geprueft wie in der
      Einrichtung, mit Rueckziel hierher. Und, solange Rechnungen des
      Stapels zu pruefen sind, „Rechnungen prüfen“ in die Sammelpruefung.
   Ohne Mietvertrag bleibt der Weg ins Formular.

   **Nach dem Neuladen geht es hier weiter** (ADR 0481, Folgen vom
   2026-11-09). Bis dahin hielt nur diese Seite die Kennungen des Stapels;
   nach dem Neuladen stand wieder die leere Ablageflaeche da, und die
   Rechnungen wurden nie zugeordnet. Jetzt leitet der Server den offenen
   Stapel her (`stapelOffen`), die Seite davor zeigt ihn mit `wiederaufnehmen`,
   und hier wird gewartet, bis der Server fertig gelesen hat; danach gelten
   seine Kennungen.

   **Gegen den Server wird gewartet, nicht gelesen.** Seit #819 liest der
   Server eine abgeschickte Station selbst, mehrere Blaetter zugleich
   (ADR 0310, 0311). Bis zum 2026-11-09 las diese Seite trotzdem jedes
   Dokument noch einmal der Reihe nach an; bei 126 Fotos waren das rund
   zwanzig Minuten. Im Nachbau liest niemand im Hintergrund, dort bleibt die
   Schleife.
   =========================================================================== */

/* Wie oft gefragt wird, ob der Server fertig gelesen hat. Wie die Leseleiste. */
const WARTEN_MS = 2500;
/* So viele Fragen hintereinander ohne Antwort sind ein Ausfall: rund zehn
   Sekunden. */
const HOECHSTENS_FEHLER = 4;
const AUSFALL_SATZ = satzZu("lesedienst_ausgefallen", {});

type Vorschlag = { vorschlag: Vertragsvorschlag | null; fehler: string | null };

export function ObjektAusUnterlagen({
  belegIds,
  onSelbstEintragen,
  ohneLesen = false,
  wiederaufnehmen = false,
  onNeuHochladen,
}: {
  belegIds: string[];
  /* Zurueck ins leere Formular - ohne Mietvertrag, oder wenn der Vermieter
     lieber selbst eintraegt. Fehlt sie, gibt es diesen Weg nicht. */
  onSelbstEintragen?: () => void;
  /* Schon gelesene Vertraege, die noch zu pruefen sind (Seite „Mietverträge
     prüfen“, Nico 2026-10-28): nichts abschicken, nichts lesen, gleich die
     Pruefung. */
  ohneLesen?: boolean;
  /* Der offene Stapel nach dem Neuladen: warten, bis der Server fertig
     gelesen hat, und dann die Kennungen von ihm. */
  wiederaufnehmen?: boolean;
  /* Weg zur leeren Ablageflaeche, wenn ein offener Stapel wieder dasteht. */
  onNeuHochladen?: () => void;
}) {
  const [gelesen, setGelesen] = useState(0);
  const [lesen, setLesen] = useState(!ohneLesen);
  const [probleme, setProbleme] = useState<string[]>([]);
  /* Was der Server aus diesem Stapel nicht lesen konnte, mit Namen
     (`nicht_lesbar_dokumente` der Station `stammdaten`; #1647, Punkt 11).
     Bis hierher erschien ein aufgegebenes Blatt nirgends (B1). */
  const [ungelesen, setUngelesen] = useState<{ beleg_id: string; name: string | null }[]>([]);
  /* Der Satz, wenn der Server nicht antwortet (Nico, 2026-11-10). Dann steht
     er mit „Wiederholen“ da, statt einer Warteanzeige ohne Ende oder eines
     „Kein Mietvertrag“, das nur eine leere Antwort meint. `versuch` startet
     das Abschicken und Lesen noch einmal. */
  const [ausfall, setAusfall] = useState<string | null>(null);
  const [versuch, setVersuch] = useState(0);
  const [belege, setBelege] = useState<Beleg[] | null>(null);
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [vorschlaege, setVorschlaege] = useState<Record<string, Vorschlag>>({});
  const [uebernommen, setUebernommen] = useState<Record<string, Uebernommen>>({});
  /* Rechnungen, die der Server dem erkannten Objekt zugeordnet hat: Beleg -> Objekt. */
  const [zugeordnet, setZugeordnet] = useState<Record<string, string>>({});
  /* Die Zahlen je Objekt vom Server (ADR 0485, Punkt 6; #1652). Null, bis
     der erste Aufruf nach den Vertraegen geantwortet hat. */
  const [jeObjekt, setJeObjekt] = useState<NonNullable<StapelZugeordnet["je_objekt"]> | null>(null);
  /* Nur die Antwort des juengsten Aufrufs zaehlt: eine aeltere kommt sonst
     spaet und ueberschreibt die neueren Zahlen. */
  const zuordnungLauf = useRef(0);
  /* Was danach ohne Karte uebernommen wurde (ADR 0315, Folgen von ADR 0481). */
  const [uebernommenOhneKarte, setUebernommenOhneKarte] = useState<string[]>([]);
  /* Die Kennungen des Stapels: die abgelegten, oder nach dem Neuladen die
     des Servers, sobald er fertig gelesen hat (Koepfe nach dem
     Zusammenfuegen). */
  const [ids, setIds] = useState<string[]>(belegIds);
  /* Der Schritt „Letzte Betriebskostenabrechnung“: die abgelegten Blaetter,
     wie viele noch hochgeladen werden, und ob er uebersprungen ist. */
  const router = useRouter();
  const [abrechnungen, setAbrechnungen] = useState<Beleg[]>([]);
  const [abrechnungLaeuft, setAbrechnungLaeuft] = useState(0);
  const [abrechnungWeg, setAbrechnungWeg] = useState(false);
  const { abschicken: abrechnungAbschicken, laeuft: abrechnungSchickt } = useStationAbschicken();

  /* Abschicken und lesen, einmal. Der Schluessel ist die Liste der
     Kennungen: legt der Vermieter danach nichts mehr ab, laeuft das hier
     genau einmal.

     **Einmal heisst einmal** (Issue #1586). Im Entwicklungsmodus fuehrt
     React jeden Effekt zweimal aus. Bis zum 2026-11-09 schickten beide
     Durchlaeufe die Station ab, der zweite scheiterte mit „Diesen Eintrag
     gibt es schon“, und die Seite zeigte „Kein Mietvertrag“, waehrend der
     erste ungesehen weiterlas. Jetzt laeuft je Satz von Dateien nur der erste
     Durchlauf; er schreibt in die Seite, solange sie steht und er der
     juengste ist. */
  const lauf = useRef<{ schluessel: string; nummer: number } | null>(null);
  const sichtbar = useRef(false);
  useEffect(() => {
    sichtbar.current = true;
    return () => {
      sichtbar.current = false;
    };
  }, []);

  useEffect(() => {
    const schluessel = `${belegIds.join(",")}#${versuch}`;
    if (lauf.current?.schluessel === schluessel) return;
    const nummer = (lauf.current?.nummer ?? 0) + 1;
    lauf.current = { schluessel, nummer };
    const aktiv = () => sichtbar.current && lauf.current?.nummer === nummer;
    void (async () => {
      if (ohneLesen) {
        const geladen = await Promise.all([api().belegeAuflisten(), api().objekteLaden()]).catch(() => null);
        if (!aktiv()) return;
        if (geladen === null) {
          setAusfall(AUSFALL_SATZ);
          return;
        }
        const [alle, os] = geladen;
        setBelege(alle.filter((b) => belegIds.includes(b.id)));
        setObjekte(os);
        return;
      }
      /* Auch nach dem Neuladen: jedes Abschicken stoesst das Lesen am Server
         wieder an (app/api/einrichtung/upload/abschluss), etwa wenn er
         zwischendurch neu gestartet wurde. Gelesenes liest er nicht noch
         einmal. */
      try {
        await api().uploadStufeAbschliessen("stammdaten");
      } catch (f) {
        if (aktiv()) {
          setAusfall(f instanceof ApiFehler && f.code !== "serverfehler" ? f.message : AUSFALL_SATZ);
          setLesen(false);
        }
        return;
      }
      let stapel = belegIds;
      if (amServer("stapelOffen")) {
        /* Der Server liest; gefragt wird, bis er fertig ist, oder bis er
           mehrmals hintereinander nicht antwortet (`warteBisGelesen`). */
        const w = await warteBisGelesen(() => api().stapelOffen(), { wartenMs: WARTEN_MS, hoechstensFehler: HOECHSTENS_FEHLER, aktiv });
        if (w.stand === "abgebrochen") return;
        if (w.stand === "ausfall") {
          setAusfall(AUSFALL_SATZ);
          setLesen(false);
          return;
        }
        if (wiederaufnehmen) stapel = w.antwort.beleg_ids;
      } else {
        for (const id of belegIds) {
          try {
            await api().belegAuslesen(id);
          } catch (f) {
            if (aktiv()) setProbleme((p) => [...p, f instanceof ApiFehler ? f.message : "Eine Datei konnte nicht gelesen werden."]);
          }
          if (aktiv()) setGelesen((n) => n + 1);
        }
      }
      /* Scheitert das Laden, ist das ein Ausfall und kein leerer Stapel: bis
         zum 2026-11-10 stand dann „Kein Mietvertrag unter den Unterlagen“. */
      const geladen = await Promise.all([api().belegeAuflisten(), api().objekteLaden()]).catch(() => null);
      const lesestand = amServer("stapelOffen")
        ? await api().uploadLesestand().catch(() => { /* Ohne Lesestand bleibt nur der Hinweis weg; das ist kein Ausfall. */ return null; })
        : null;
      if (!aktiv()) return;
      if (geladen === null) {
        setAusfall(AUSFALL_SATZ);
        setLesen(false);
        return;
      }
      const [alle, os] = geladen;
      const nichtLesbar = lesestand?.stationen.find((x) => x.stufe === "stammdaten")?.nicht_lesbar_dokumente ?? [];
      setUngelesen(nichtLesbar.filter((u) => stapel.includes(u.beleg_id)).map((u) => ({ beleg_id: u.beleg_id, name: u.name })));
      setIds(stapel);
      setBelege(alle.filter((b) => stapel.includes(b.id)));
      setObjekte(os);
      setLesen(false);
      /* Ein Stapel ohne Mietvertrag ist gleich so weit (ADR 0481, Punkt 1). */
      void rechnungenZuordnen(stapel);
    })();
    // Einmal je Satz von Dateien; belegIds als Zeichenkette, damit ein neues
    // Feld mit denselben Kennungen nicht noch einmal liest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belegIds.join(","), versuch]);

  const vertraege = (belege ?? []).filter((b) => geltendeArt(b) === "mietvertrag");
  const andere = (belege ?? []).filter((b) => geltendeArt(b) !== "mietvertrag");

  /* Je gelesenem Mietvertrag der Vorschlag vom Server, wie auf der
     Pruefseite der Einrichtung. */
  useEffect(() => {
    let aktiv = true;
    for (const b of vertraege) {
      if (vorschlaege[b.id] !== undefined) continue;
      api()
        .vertragsvorschlag(b.id)
        .then((v) => {
          if (aktiv) setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: v, fehler: null } }));
        })
        .catch((f: unknown) => {
          if (aktiv) setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: null, fehler: f instanceof ApiFehler ? f.message : "Der Vorschlag konnte nicht geladen werden." } }));
        });
    }
    return () => {
      aktiv = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belege]);

  async function neuLaden() {
    const alle = await api().belegeAuflisten().catch(() => null);
    if (alle) setBelege(alle.filter((b) => ids.includes(b.id)));
  }

  /* Nach jeder Entscheidung ueber einen Vertrag, und einmal nach dem Lesen.
     Solange ein Vertrag offen ist, tut der Server nichts. Scheitert es,
     bleiben die Rechnungen mit der Frage in der Liste wie bisher. */
  async function rechnungenZuordnen(stapel: string[] = ids) {
    const lauf = ++zuordnungLauf.current;
    const r = await api().stapelZuordnen(stapel).catch(() => null);
    if (lauf === zuordnungLauf.current && r?.entschieden && r.je_objekt) setJeObjekt(r.je_objekt);
    if (!r || (r.zugeordnet.length === 0 && r.uebernommen.length === 0 && (r.weitere_zugeordnet ?? []).length === 0)) return;
    setZugeordnet((m) => ({ ...m, ...Object.fromEntries(r.zugeordnet.map((z) => [z.beleg_id, z.objekt_id])) }));
    setUebernommenOhneKarte((u) => [...new Set([...u, ...r.uebernommen])]);
    await neuLaden();
  }

  async function nachEntscheidung() {
    await neuLaden();
    await rechnungenZuordnen();
  }

  /* Wie auf der Pruefseite der Einrichtung: nach einer Uebernahme die
     Vorschlaege der uebrigen offenen Vertraege neu, damit ein Vertrag
     derselben Wohnung sie wiederfindet (ADR 0213, Issue #432). */
  function vorschlaegeNeuHolen(ausser: string) {
    for (const b of vertraege) {
      if (b.id === ausser || b.vom_nutzer_geprueft || b.frueherer_vertrag) continue;
      api()
        .vertragsvorschlag(b.id)
        .then((v) => setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: v, fehler: null } })))
        .catch(() => { /* Der alte Vorschlag bleibt stehen. */ });
    }
  }

  function nachUebernahme(u: Uebernommen) {
    setUebernommen((m) => ({ ...m, [u.beleg_id]: u }));
    setObjekte((os) => [...(os ?? []).filter((o) => o.id !== u.objekt.id), u.objekt]);
    vorschlaegeNeuHolen(u.beleg_id);
    void nachEntscheidung();
  }

  function nachAblage(a: Abgelegt) {
    vorschlaegeNeuHolen(a.beleg_id);
    void nachEntscheidung();
  }

  /* ---------------------------------------------------------------------
     Nach einer Antwort (ADR 0502, #1716): den Vorschlag neu holen, nach der
     letzten Antwort zuklappen und selbst anlegen, wie die Einrichtung (ADR
     0333, Punkt 3; app/einrichtung/upload/mietvertraege/pruefen/page.tsx).
     Anders als dort nur nach einer eigenen Antwort: ein Vertrag ohne Frage
     zeigt weiter die Zusammenfassung mit „Anlegen“ (ADR 0417, Punkt 1).
     --------------------------------------------------------------------- */
  /* Nur die Antwort auf die zuletzt gestartete Anfrage je Vertrag gilt. */
  const anfragen = useRef(neueAnfragen());
  /* Nach der letzten Antwort zu; als Ref fuer Rueckrufe, die spaeter kommen. */
  const [nachAntwort, setNachAntwort] = useState<ReadonlySet<string>>(() => new Set());
  const nachAntwortJetzt = useRef(new Set<string>());
  const [abgelehnt, setAbgelehnt] = useState<ReadonlySet<string>>(() => new Set());
  const [grund, setGrund] = useState<Record<string, string>>({});
  const [zugegangenAm, setZugegangenAm] = useState<Record<string, number>>({});
  /* Karten, die der Vermieter ansieht oder bearbeitet (ADR 0333, Punkt 1). */
  const festgehalten = useRef(new Set<string>());
  /* Je Antwort hoechstens ein Versuch, und einer nach dem anderen. */
  const versucht = useRef(new Set<string>());
  const laeuftAnlegen = useRef(false);
  const [durchlauf, setDurchlauf] = useState(0);
  const objekteJetzt = useRef<Objekt[] | null>(null);
  useEffect(() => {
    objekteJetzt.current = objekte;
  }, [objekte]);
  const mitId = (m: ReadonlySet<string>, id: string) => (m.has(id) ? m : new Set(m).add(id));
  const ohneId = (m: ReadonlySet<string>, id: string) => {
    if (!m.has(id)) return m;
    const n = new Set(m);
    n.delete(id);
    return n;
  };
  const erledigt = (b: Beleg) => b.vom_nutzer_geprueft || b.frueherer_vertrag || uebernommen[b.id] !== undefined;

  function zuNachAntwort(id: string) {
    nachAntwortJetzt.current.add(id);
    versucht.current.delete(id);
    setNachAntwort((m) => mitId(m, id));
    setAbgelehnt((m) => ohneId(m, id));
    setGrund((g) => {
      const n = { ...g };
      delete n[id];
      return n;
    });
    setZugegangenAm((z) => ({ ...z, [id]: Date.now() }));
  }
  function wiederAuf(id: string, text: string) {
    nachAntwortJetzt.current.delete(id);
    setNachAntwort((m) => ohneId(m, id));
    setGrund((g) => ({ ...g, [id]: text }));
  }

  /* Nach jeder Antwort: der Stand aus der Antwort sofort, dann der ganze
     Vorschlag. Vorher holte die Seite nichts neu, und die beantwortete Frage
     stand unveraendert da (#1716). */
  async function vorschlagNeu(belegId: string, stand?: Rueckfragestand | null) {
    if (stand && stand.weg !== "ohne_pruefseite") {
      setVorschlaege((s) => {
        const alt = s[belegId]?.vorschlag;
        return alt ? { ...s, [belegId]: { vorschlag: { ...alt, rueckfragen: stand }, fehler: null } } : s;
      });
    }
    const nummer = anfragen.current.starte(belegId);
    try {
      const v = await api().vertragsvorschlag(belegId);
      if (!anfragen.current.gilt(belegId, nummer)) return;
      setVorschlaege((s) => ({ ...s, [belegId]: { vorschlag: v, fehler: null } }));
      if (nachAntwortJetzt.current.has(belegId)) {
        if (v.rueckfragen?.weg !== "ohne_pruefseite") wiederAuf(belegId, GRUND_NOCH_BLICK);
        else if (objekteJetzt.current && vertragOhneBlick(v, objekteJetzt.current) === null) wiederAuf(belegId, GRUND_OHNE_BLICK);
      }
    } catch {
      if (anfragen.current.gilt(belegId, nummer) && nachAntwortJetzt.current.has(belegId)) wiederAuf(belegId, GRUND_NICHT_GELADEN);
    }
  }

  /* Anlegen nach der letzten Antwort, sobald der neue Vorschlag „ohne
     Prüfseite“ sagt. Lehnt der Server ab, geht die Karte mit Grund auf. */
  useEffect(() => {
    if (!objekte || laeuftAnlegen.current) return;
    for (const b of vertraege) {
      if (!nachAntwortJetzt.current.has(b.id) || erledigt(b) || versucht.current.has(b.id) || festgehalten.current.has(b.id)) continue;
      const v = vorschlaege[b.id]?.vorschlag;
      const eingabe = v ? vertragOhneBlick(v, objekte) : null;
      if (!eingabe) continue;
      versucht.current.add(b.id);
      laeuftAnlegen.current = true;
      api()
        .vertragUebernehmen(b.id, eingabe)
        .then((u) => nachUebernahme(u))
        .catch(async (f: unknown) => {
          /* Ja auf die Frage nach derselben Einheit, und der Vertrag ist der
             aeltere (ADR 0351): ablegen wie in der Einrichtung. */
          if (f instanceof ApiFehler && f.code === "frueherer_vertrag" && v?.rueckfragen
            && (wohnungsantwort(v.rueckfragen) === "ja" || wohnungsantwort(v.rueckfragen) === "andere")) {
            try {
              const a = await api().vertragFrueherAblegen(b.id, {
                objekt_id: eingabe.objekt_id ?? null, einheit_id: eingabe.einheit_id ?? null, beginn: eingabe.mietverhaeltnis.beginn || null,
              });
              nachAblage(a);
              return;
            } catch (g: unknown) {
              f = g;
            }
          }
          setAbgelehnt((m) => mitId(m, b.id));
          wiederAuf(b.id, f instanceof ApiFehler ? f.message : GRUND_OHNE_BLICK);
        })
        .finally(() => {
          laeuftAnlegen.current = false;
          setDurchlauf((n) => n + 1);
        });
      return;
    }
    // Je Stand einmal pruefen, nicht bei jedem eigenen setState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vorschlaege, objekte, belege, nachAntwort, durchlauf]);

  /* Klar gelesen, aber die Seite kann nicht selbst anlegen. */
  const unmoeglich = (b: Beleg) => {
    const v = vorschlaege[b.id]?.vorschlag;
    return objekte !== null && !erledigt(b) && v?.rueckfragen?.weg === "ohne_pruefseite" && vertragOhneBlick(v, objekte) === null;
  };
  /* Was die Karte zum Anlegen nach der Antwort wissen muss. Ohne eigene
     Antwort gilt sie als „kann nicht selbst“: dann die Zusammenfassung mit
     „Anlegen“ (ADR 0417, Punkt 1), nie die still zugeklappte Karte. */
  const ohneBlickFuer = (b: Beleg) => ({
    nachAntwort: nachAntwort.has(b.id) && !unmoeglich(b),
    abgelehnt: abgelehnt.has(b.id),
    unmoeglich: !nachAntwort.has(b.id) || unmoeglich(b),
    grund: grund[b.id] ?? null,
    onLetzteAntwort: () => zuNachAntwort(b.id),
    onAntwortZurueck: (text: string) => {
      if (nachAntwortJetzt.current.has(b.id)) wiederAuf(b.id, text);
    },
    onFestgehalten: (fest: boolean) => {
      if (fest) festgehalten.current.add(b.id);
      else festgehalten.current.delete(b.id);
    },
  });

  if (ausfall !== null) {
    return (
      <Karte className="mt-a5 max-w-[760px]">
        <p role="alert">{ausfall}</p>
        <div className="mt-a3">
          <Knopf art="primaer" onClick={() => { setAusfall(null); setLesen(!ohneLesen); setGelesen(0); setProbleme([]); setVersuch((v) => v + 1); }}>Wiederholen</Knopf>
        </div>
      </Karte>
    );
  }

  if (lesen) {
    /* „N von M gelesen“ mit laufendem Balken statt „Gesucht wird“ (ADR 0503,
       #1715). Gegen den Server kommen beide Zahlen aus dem Lesestand; der
       Weg ohne Server zaehlt selbst, wie bisher. */
    return (
      <Karte className="mt-a5 max-w-[760px]">
        <Lesezaehler ohneServer={amServer("stapelOffen") ? null : { gelesen, insgesamt: belegIds.length }} />
        {wiederaufnehmen && onNeuHochladen ? (
          <div className="mt-a3">
            <Textknopf onClick={onNeuHochladen} className="text-text">Neue Dokumente hochladen</Textknopf>
          </div>
        ) : null}
      </Karte>
    );
  }

  const angelegt = Object.values(uebernommen);
  const objektname = (id: string) => (objekte ?? []).find((o) => o.id === id)?.bezeichnung ?? null;
  const zugeordneteRechnungen = (belege ?? []).filter((b) => zugeordnet[b.id] !== undefined);
  const haeuser = [...new Map(angelegt.map((u) => [u.objekt.id, u.objekt])).values()];
  /* Jeder Vertrag des Stapels entschieden: uebernommen, als frueherer
     abgelegt (entfernte stehen nicht mehr in der Liste). */
  const alleEntschieden = vertraege.every((b) => b.vom_nutzer_geprueft || b.frueherer_vertrag || uebernommen[b.id] !== undefined);
  /* Was aus dem Stapel noch zu pruefen ist. Ob ein Dokument Kosten traegt,
     sagt der Server (`kostenbeleg`). */
  const offeneRechnungen = andere.filter((b) => b.kostenbeleg && !b.vom_nutzer_geprueft
    && !b.automatisch_uebernommen_am && !uebernommenOhneKarte.includes(b.id));
  /* Nach dem Anlegen ein ruhiger Kasten statt dreier Listen (#1652, Entwurf
     mit Nico am 2026-11-12): je Objekt nur „N zu prüfen“, ein Knopf. Die
     eigene Abrechnung zuerst, wenn eine zu pruefen ist (Notiz 14). */
  const zuPruefen = (id: string) => jeObjekt?.find((z) => z.objekt_id === id)?.zu_pruefen ?? 0;
  const ersteAbrechnung = (jeObjekt ?? []).flatMap((z) => z.abrechnungen_zu_pruefen)[0] ?? null;
  /* Erst die Abrechnung des Vorjahres, dann die Rechnungen (#1744, ADR 0525;
     Entwurf mit Nico am 2026-11-18): ist sie gelesen, uebernimmt der Server
     passende Rechnungen ohne Klick, und „N zu prüfen“ sinkt. Solange die
     Karte steht, fehlt deshalb der Weg in „Rechnungen prüfen“. Er kommt nach
     „Überspringen“ oder, wenn die Abrechnung geprueft ist, beim Rueckweg:
     dann laedt die Seite den Stapel und `je_objekt` neu vom Server. */
  const abrechnungKarte = haeuser.length > 0 && alleEntschieden && !abrechnungWeg && ersteAbrechnung === null;
  /* Die Objekte im Kasten: die eben angelegten, nach dem Neuladen oder dem
     Rueckweg die aus `je_objekt` (dann ist `uebernommen` leer). */
  const imKasten = haeuser.length > 0
    ? haeuser
    : (jeObjekt ?? []).flatMap((z) => (objekte ?? []).filter((o) => o.id === z.objekt_id));

  const rechnungenPruefenFilter = imKasten.length === 1
    ? `&objekt=${encodeURIComponent(imKasten[0]!.id)}`
    : imKasten.length > 1 ? "" : "&alle=1";
  /* Nichts mehr zu pruefen: der Weg zur Abrechnung des Objekts (#1783,
     Punkt 5). Bei mehreren Objekten steht er je Objekt auf dessen Seite. */
  const fertigGeprueft = imKasten.length === 1 && alleEntschieden && !abrechnungKarte && ersteAbrechnung === null
    && offeneRechnungen.length === 0 && zuPruefen(imKasten[0]!.id) === 0;

  async function abrechnungLesen() {
    if (!(await abrechnungAbschicken("betriebskostenabrechnung", abrechnungen.map((b) => b.id)))) return;
    router.push("/einrichtung/upload/abrechnung/pruefen?rueckziel=/objekte/neu");
  }

  /* Ein Dokument aus `ungelesen` ist erledigt: noch einmal gelesen oder
     entfernt. Die Liste des Stapels kommt danach neu vom Server, damit ein
     nun gelesener Mietvertrag in der Pruefung steht. */
  async function ungelesenErledigt(id: string, alle: Beleg[] | null, gelesen: boolean) {
    setUngelesen((u) => u.filter((x) => x.beleg_id !== id));
    if (alle) setBelege(alle.filter((b) => ids.includes(b.id)));
    /* Eine nun gelesene Rechnung gehoert ihrem Objekt zugeordnet wie der
       Rest des Stapels (ADR 0481). */
    if (gelesen) void rechnungenZuordnen(ids);
  }

  return (
    <>
      {ungelesen.length > 0 ? (
        <Ungelesene liste={ungelesen} onErledigt={(id, alle, gelesen) => void ungelesenErledigt(id, alle, gelesen)} />
      ) : null}

      {probleme.length > 0 ? (
        <Hinweis art="pruefen" titel={probleme.length === 1 ? "Ein Dokument ließ sich nicht lesen" : `${anzahl(probleme.length)} Dokumente ließen sich nicht lesen`} className="mt-a5 max-w-[760px]">
          <ul className="list-disc pl-a4">
            {probleme.map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </Hinweis>
      ) : null}

      {vertraege.length === 0 ? (
        <Hinweis art="pruefen" titel="Kein Mietvertrag unter den Unterlagen" className="mt-a5 max-w-[760px]">
          Aus den Unterlagen entsteht nur mit einem Mietvertrag ein Objekt. Tragen Sie
          die Angaben selbst ein; die Unterlagen liegen unter „Dokumente“.
          <div className="mt-a3">
            {onSelbstEintragen ? <Knopf art="primaer" onClick={onSelbstEintragen}>Angaben selbst eintragen</Knopf> : null}
          </div>
        </Hinweis>
      ) : (
        vertraege.map((b) => (
          <Vertragspruefung
            key={b.id}
            beleg={b}
            vorschlag={vorschlaege[b.id]?.vorschlag ?? null}
            fehler={vorschlaege[b.id]?.fehler ?? null}
            objekte={objekte}
            uebernommen={uebernommen[b.id] ?? null}
            onUebernommen={nachUebernahme}
            onAbgelegt={nachAblage}
            onEntfernt={nachEntscheidung}
            onVorschlagNeu={(stand) => vorschlagNeu(b.id, stand)}
            ohneBlick={ohneBlickFuer(b)}
            zugegangenAm={zugegangenAm[b.id] ?? null}
          />
        ))
      )}

      {andere.length > 0 && imKasten.length === 0 ? (
        <Karte className="mt-a5 max-w-[760px]">
          <h3>Weitere Unterlagen</h3>
          <ul className="mt-a2 flex flex-col gap-a1">
            {andere.map((b) => (
              <li key={b.id} className="text-klein">
                {b.name || b.original_dateiname || "Datei ohne Namen"}
                <span className="text-text/60">
                  {", "}
                  {b.dokumentart ? `gelesen als ${DOKUMENTART_TEXT[b.dokumentart]}` : "noch nicht eingeordnet"}
                  {zugeordnet[b.id] !== undefined && objektname(zugeordnet[b.id]) ? `, zugeordnet zu ${objektname(zugeordnet[b.id])}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-a2 text-klein text-text/60">
            Sie liegen unter „Dokumente“. Ein Objekt entsteht aus ihnen nicht.
          </p>
        </Karte>
      ) : null}

      {/* Was der Server zugeordnet hat (ADR 0481, Punkt 6). Platzhalter fuer
          Nico: Wortlaut und Ort auf der Seite. */}
      {zugeordneteRechnungen.length > 0 && imKasten.length === 0 ? (
        <Hinweis
          art="erfolg"
          titel={zugeordneteRechnungen.length === 1 ? "Rechnung zugeordnet" : `${anzahl(zugeordneteRechnungen.length)} Rechnungen zugeordnet`}
          className="mt-a5 max-w-[760px]"
        >
          <ul className="list-disc pl-a4">
            {zugeordneteRechnungen.map((b) => (
              <li key={b.id}>
                {b.name || b.original_dateiname || "Datei ohne Namen"}: {objektname(zugeordnet[b.id]) ?? "Objekt"}
              </li>
            ))}
          </ul>
          <p className="mt-a2">
            {uebernommenOhneKarte.length > 0
              ? `Klar gelesen und übernommen: ${anzahl(uebernommenOhneKarte.length)}. Die übrigen liegen zum Prüfen unter „Dokumente“.`
              : `${zugeordneteRechnungen.length === 1 ? "Sie liegt" : "Sie liegen"} zum Prüfen unter „Dokumente“. Das Objekt ändern Sie in der Rechnung.`}
          </p>
        </Hinweis>
      ) : null}

      {imKasten.length > 0 ? (
        <div className="mt-a5 max-w-[760px]">
          <Hinweis art="erfolg" titel={imKasten.length === 1 ? "Objekt angelegt" : `${anzahl(imKasten.length)} Objekte angelegt`} />
          <Karte className="mt-a3 py-0">
            <ul>
              {imKasten.map((o) => (
                <li key={o.id} className="border-b border-beige-32 last:border-b-0">
                  <Link
                    href={`/objekte/${encodeURIComponent(o.id)}`}
                    className="flex items-center justify-between gap-a3 py-a3 hover:text-text"
                  >
                    <span>{o.bezeichnung}</span>
                    <span className="flex items-center gap-a1 text-klein text-text/60">
                      {zuPruefen(o.id) > 0 ? <span className="zahlen">{anzahl(zuPruefen(o.id))} zu prüfen</span> : null}
                      <span aria-hidden="true">›</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Karte>
          {fertigGeprueft ? (
            <div className="mt-a4">
              <ZurAbrechnung objektId={imKasten[0]!.id} rueckziel="/objekte/neu" />
            </div>
          ) : null}
          {ersteAbrechnung !== null ? (
            <div className="mt-a4">
              <Verweisknopf href={`/dokumente/${encodeURIComponent(ersteAbrechnung)}`} rueckziel="hier" art="primaer">
                {ABRECHNUNG_PRUEFEN}
              </Verweisknopf>
            </div>
          ) : null}
        </div>
      ) : vertraege.length > 0 && onSelbstEintragen ? (
        <div className="mt-a4">
          <Textknopf onClick={onSelbstEintragen} className="text-text">Ich trage die Angaben lieber selbst ein</Textknopf>
        </div>
      ) : null}

      {/* Der eigene Schritt nach den Vertraegen (#1610, Punkt 1; Lasse,
          Frage 24). Ueberspringen laesst ihn fallen; mit Datei geht es in die
          Pruefung der Einrichtung und von dort mit dem Rueckknopf zurueck. */}
      {abrechnungKarte ? (
        <Karte className="mt-a5 max-w-[760px]">
          <h3>{ABRECHNUNG_TITEL}</h3>
          <p className="mt-a2 text-klein text-text/70">{ABRECHNUNG_SATZ}</p>
          <div className="mt-a3 flex flex-col items-stretch gap-a3">
            <Ablageflaeche
              art="betriebskostenabrechnung"
              beschriftung="Abrechnung hierher ziehen oder auswählen"
              dateien={abrechnungen}
              onGeaendert={() => {}}
              onInArbeit={setAbrechnungLaeuft}
              onHochgeladen={async (angenommen) => {
                const alle = await api().belegeAuflisten().catch(() => [] as Beleg[]);
                const zeile = alle.find((x) => x.id === angenommen.beleg_id);
                if (zeile) setAbrechnungen((d) => (d.some((x) => x.id === zeile.id) ? d : [...d, zeile]));
              }}
            />
            <div className="flex flex-wrap items-center gap-a3">
              {abrechnungen.length > 0 ? (
                <Knopf art="primaer" onClick={() => void abrechnungLesen()} disabled={abrechnungLaeuft > 0 || abrechnungSchickt}>
                  {ABRECHNUNG_LESEN}
                </Knopf>
              ) : null}
              <Textknopf onClick={() => { setAbrechnungWeg(true); void rechnungenZuordnen(); }} className="text-text" disabled={abrechnungSchickt}>
                {ABRECHNUNG_UEBERSPRINGEN}
              </Textknopf>
            </div>
          </div>
        </Karte>
      ) : null}

      {/* Der Weg in die Sammelpruefung (#1610, Punkt 4; Lasse: „Eigentlich
          will ich auf Dokumente bulk prüfen“). Erst, wenn jeder Vertrag
          entschieden ist: vorher ordnet der Server nichts zu. Seit #1744
          (Teil 2) erst nach der Karte zur letzten Abrechnung: ist sie
          gelesen, uebernimmt der Server Rechnungen ohne Klick. Seit #1783
          (Punkt 1, Lasse am 2026-11-16) nur das neue Objekt; bei mehreren
          fragt die Pruefseite, welche. */}
      {alleEntschieden && offeneRechnungen.length > 0 && !abrechnungKarte && (ersteAbrechnung === null || imKasten.length === 0) ? (
        <div className="mt-a4 max-w-[760px]">
          <Verweisknopf href={`/belege/pruefen?von=objekt-neu${rechnungenPruefenFilter}`} art="primaer">
            {RECHNUNGEN_PRUEFEN} ({anzahl(offeneRechnungen.length)})
          </Verweisknopf>
        </div>
      ) : null}

      {/* Nach dem Neuladen steht der offene Stapel da; wer etwas Neues
          hochladen will, kommt hier an die leere Ablageflaeche. */}
      {wiederaufnehmen && onNeuHochladen ? (
        <div className="mt-a4">
          <Textknopf onClick={onNeuHochladen} className="text-text">Neue Dokumente hochladen</Textknopf>
        </div>
      ) : null}
    </>
  );
}

/* Der Zaehler beim Lesen (ADR 0503, #1715): „N von M gelesen“, darunter ein
   Balken, so weit gefuellt, wie gelesen ist, mit dem laufenden Streifen
   (`.leiste-abtaster`), und darunter die Restzeit oder, beim Zusammenfuegen,
   der Satz dazu. Der Lesestand der Station `stammdaten` wird alle paar
   Sekunden neu gefragt (ADR 0326, #1647 Punkt 9). Gerechnet wird hier
   nichts: die Breite sagt `calc()` aus den beiden Zahlen. Ohne Server zaehlt
   die Seite selbst (`ohneServer`); ohne Lesestand bleibt die Zeile darunter
   weg. Der Streifen laeuft, bis die Pruefung erscheint, also auch nach dem
   letzten Blatt. */
const LESESTAND_MS = 2500;

function Lesezaehler({ ohneServer }: { ohneServer: { gelesen: number; insgesamt: number } | null }) {
  const [station, setStation] = useState<{ gelesen: number; insgesamt: number; satz: string } | null>(null);
  useEffect(() => {
    let aktiv = true;
    let uhr: ReturnType<typeof setTimeout> | null = null;
    const frage = () => {
      api().uploadLesestand()
        .then((ls) => {
          if (!aktiv) return;
          const s = ls.stationen.find((x) => x.stufe === "stammdaten");
          if (s) {
            setStation({
              gelesen: s.gelesen,
              insgesamt: s.insgesamt,
              satz: s.zustand === "zusammenfuegen" ? SATZ_ZUSAMMENFUEGEN : restzeitSatz(s.restzeit),
            });
          }
        })
        .catch(() => { /* dann ohne Lesestand */ })
        .finally(() => { if (aktiv) uhr = setTimeout(frage, LESESTAND_MS); });
    };
    frage();
    return () => { aktiv = false; if (uhr) clearTimeout(uhr); };
  }, []);
  const zahlen = ohneServer ?? (station && station.insgesamt > 0 ? station : null);
  return (
    <>
      <p aria-live="polite">
        {zahlen ? (
          <><span className="font-medium zahlen">{anzahl(zahlen.gelesen)} von {anzahl(zahlen.insgesamt)}</span> gelesen</>
        ) : "Die Dokumente werden gelesen."}
      </p>
      <div
        role="progressbar"
        aria-label="Gelesene Dokumente"
        aria-valuemin={0}
        aria-valuemax={zahlen?.insgesamt}
        aria-valuenow={zahlen?.gelesen}
        className="relative mt-a2 h-[6px] overflow-hidden rounded-full bg-beige-16"
      >
        <div
          className={`relative h-full overflow-hidden rounded-full uebergang-bedien ${zahlen ? "bg-navy" : ""}`}
          style={{ width: zahlen ? `calc(${zahlen.gelesen} / ${zahlen.insgesamt} * 100%)` : "100%" }}
        >
          <span className="leiste-abtaster absolute inset-y-0 left-0 w-1/4" aria-hidden="true" />
        </div>
      </div>
      {station ? <p className="mt-a2 text-klein text-text/60" aria-live="off">{station.satz}</p> : null}
    </>
  );
}

/* Die nicht gelesenen Dokumente des Stapels, je mit Namen und zwei Wegen
   (#1647, Punkt 11): noch einmal lesen (`belegAuslesen`) oder entfernen
   (`belegEntfernen`). Gerechnet wird nichts; die Liste kommt vom Server. */
function Ungelesene({
  liste,
  onErledigt,
}: {
  liste: { beleg_id: string; name: string | null }[];
  onErledigt: (id: string, alle: Beleg[] | null, gelesen: boolean) => void;
}) {
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<Record<string, string>>({});

  async function tun(id: string, was: "lesen" | "entfernen") {
    setLaeuft(id);
    setFehler((f) => { const n = { ...f }; delete n[id]; return n; });
    try {
      if (was === "lesen") await api().belegAuslesen(id);
      else await api().belegEntfernen(id);
      const alle = await api().belegeAuflisten().catch(() => { /* Dann bleibt die Liste, wie sie war. */ return null; });
      /* Ein erfolgreicher Aufruf heisst nicht, dass gelesen ist: ein Blatt
         kann wieder scheitern. Dann bleibt es stehen, mit Satz (wie die
         Warteseite, components/warteseite.tsx). */
      const zeile = alle?.find((b) => b.id === id);
      /* Gelesen ist nur, was nicht mehr abgelegt ist und keinen Lesefehler
         traegt; `abgelegt` heisst auch: der Server versucht es spaeter noch
         einmal (`naechster_versuch`). Ohne Liste ist es unbekannt. */
      const gelesen = !!zeile && !zeile.lesefehler && zeile.status !== "nicht_lesbar" && zeile.status !== "abgelegt";
      if (was === "lesen" && !gelesen) {
        const satz = alle === null ? "Der Stand des Dokuments konnte nicht geladen werden." : "Das Dokument ließ sich wieder nicht lesen.";
        setFehler((alt) => ({ ...alt, [id]: satz }));
        return;
      }
      onErledigt(id, alle, was === "lesen");
    } catch (f) {
      setFehler((alt) => ({ ...alt, [id]: f instanceof ApiFehler ? f.message : was === "lesen" ? "Das Dokument konnte nicht gelesen werden." : "Das Dokument konnte nicht entfernt werden." }));
    } finally {
      setLaeuft(null);
    }
  }

  return (
    <Hinweis
      art="pruefen"
      titel={liste.length === 1 ? NICHT_GELESEN_EINS : nichtGelesenViele(anzahl(liste.length))}
      className="mt-a5 max-w-[760px]"
    >
      <ul className="flex flex-col gap-a2">
        {liste.map((u) => (
          <li key={u.beleg_id}>
            <div className="flex flex-wrap items-center justify-between gap-a3">
              <span className="min-w-0 break-words">{u.name ?? "Dokument ohne Namen"}</span>
              <span className="flex items-center gap-a3">
                <Textknopf onClick={() => void tun(u.beleg_id, "lesen")} disabled={laeuft !== null}>
                  {NOCH_EINMAL_LESEN}
                </Textknopf>
                <Textknopf onClick={() => void tun(u.beleg_id, "entfernen")} disabled={laeuft !== null} className="text-text">
                  {ENTFERNEN}
                </Textknopf>
              </span>
            </div>
            {fehler[u.beleg_id] ? <p role="alert" className="mt-a1 text-klein text-red">{fehler[u.beleg_id]}</p> : null}
          </li>
        ))}
      </ul>
    </Hinweis>
  );
}
