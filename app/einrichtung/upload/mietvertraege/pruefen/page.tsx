"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Hinweis } from "@/components/schale";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { IconPfeilRechts } from "@/components/icons";
import { Umgelegt, station, useUpload } from "@/components/upload";
import { haeuserVollstaendig } from "@/components/objektformular";
import { Vertragspruefung, vertragOhneBlick, wohnungsantwort } from "@/components/pruefbildschirm";
import { Ladefehler } from "@/components/anmeldeweg";
import { Leseergebnis, Warteseite, useWartestand } from "@/components/warteseite";
import { usePruefseiteVerlassen } from "@/components/pruefseite-verlassen";
import { api, ApiFehler, geltendeArt, type Abgelegt, type Beleg, type Rueckfragestand, type SchreibenEingeordnet, type Objekt, type Uebernommen, type Vertragsordnung, type Vertragsvorschlag } from "@/app/anbindung";
import { lesestandVon } from "./lesestand";
import { ordnungsgruppen, OHNE_ZUORDNUNG_GRUND } from "./ordnung";
import { inReihenfolge, neueAnfragen } from "./anfragen";
import { abrechnungsangebot } from "./angebot";
import { GRUND_NICHT_GELADEN, GRUND_NOCH_BLICK, GRUND_OHNE_BLICK } from "@/app/texte/nach-antwort";

/* Stufe 2 von fuenf: pruefen, was aus den Mietvertraegen gelesen wurde.

   Der Pflichtschritt aus ADR 0002 und 0072: aus einem Vorschlag wird erst
   dann ein Mietverhaeltnis, wenn der Vermieter ihn gesehen und bestaetigt
   hat. Seit Stufe 2 (ADR 0094) heisst bestaetigen: das Blatt neben den Werten
   ansehen, das Haus waehlen, "Uebernehmen und anlegen" - dann stehen Haus,
   Wohnung und Mietverhaeltnis. Wer nicht uebernimmt, geht weiter und traegt
   in "Objekte" und "Mieter" selbst ein; beides fuehrt zum selben Ergebnis.

   Seit ADR 0198 fuehrt der Weg von hier an der Objektmaske vorbei, sobald
   jedes Haus vollstaendig ist - was dort zu bestaetigen waere, steht dann
   schon auf dieser Seite, und ein zweites Mal dieselbe Anschrift ist kein
   Schritt, sondern eine Wiederholung. Wer nichts uebernommen hat, geht den
   alten Weg: ohne Haus kann die Abrechnung danach nicht beginnen, sie wird je
   Haus abgelegt.

   Seit ADR 0117 traegt jede gelesene Zeile ihr Feld selbst, und die Seite ist
   breit: das Blatt ist der Massstab, gegen den geprueft wird, und war vorher
   die schmalere der beiden Spalten. */
/* Warum eine Karte nach dem Zuklappen wieder aufgeht (ADR 0333): die Saetze
   stehen in app/texte/nach-antwort.ts. */

/* Erst lesen, dann prüfen (ADR 0326, #904): solange an den Verträgen
   gelesen oder zusammengefügt wird, steht die Warteseite, auch beim direkten
   Aufruf der Adresse. Sie hält nicht fest und bietet die Abrechnungen an
   (Punkt 2), aber nur, wenn es schon ein Objekt gibt (`angebot.ts`). Ist die
   Station bereit, erscheint die Prüfseite von selbst. */
export default function VertraegePruefen() {
  const w = useWartestand("mietvertrag");
  const [objekteDa, setObjekteDa] = useState<Objekt[] | null>(null);
  const warten = w.stand === "warten";
  useEffect(() => {
    if (!warten) return;
    let aktiv = true;
    api().objekteLaden().then((o) => { if (aktiv) setObjekteDa(o); }).catch(() => { /* dann kein Angebot */ });
    return () => {
      aktiv = false;
    };
  }, [warten]);
  if (w.stand === "bereit") return <VertraegePruefseite ergebnis={w.station} />;
  return (
    <Seitenrahmen aktuell="objekt" titel="Aus den Verträgen gelesen" breit>
      {w.stand === "warten" ? (
        <Warteseite
          station={w.station}
          erledigt={w.erledigt}
          titel="Ihre Verträge werden gelesen"
          dokumente={w.dokumente}
          angebot={abrechnungsangebot(objekteDa, w.station.zustand === "zusammenfuegen")}
        />
      ) : (
        <p className="text-klein text-text/60">Wird geladen …</p>
      )}
    </Seitenrahmen>
  );
}

function VertraegePruefseite({ ergebnis }: { ergebnis?: Parameters<typeof Leseergebnis>[0]["station"] }) {
  const { belege, fehler, laden } = useUpload();
  /* Reihenfolge: was noch zu pruefen ist, oben; was nicht lesbar oder kein
     Mietvertrag ist, danach; was uebernommen ist, ganz unten. Bis zum
     2026-09-24 stand der erste Vertrag oben, auch wenn er schon erledigt war -
     wer weiterarbeiten wollte, musste an ihm vorbeiscrollen. Rueckmeldung des
     Projektinhabers. Innerhalb einer Gruppe bleibt die Reihenfolge des
     Hochladens. */
  /* Erledigt ist auch ein Vertrag, der als frueherer abgelegt ist: er
     bleibt ungeprueft, die Einrichtung wartet aber nicht auf ihn (ADR 0213). */
  /* Und einer, der ohne Pruefbildschirm uebernommen ist (ADR 0203): er wird
     am Abschluss bestaetigt, hier wartet nichts mehr auf ihn. */
  const erledigt = (b: Beleg) => b.vom_nutzer_geprueft || b.frueherer_vertrag === true || b.uebernahme === "ungeprueft";
  const rang = (b: Beleg) => (erledigt(b) ? 2 : geltendeArt(b) === "mietvertrag" ? 0 : 1);
  const vertraege = (belege ?? [])
    .filter((b) => station(b) === "mietvertrag")
    .map((b, i) => ({ b, i }))
    .sort((x, y) => rang(x.b) - rang(y.b) || x.i - y.i)
    .map(({ b }) => b);
  /* `stand`: wie weit das Blatt gelesen war, als der Vorschlag scheiterte
     (`lesestandVon`). Aendert er sich, holt die Seite ihn neu (#944). */
  const [vorschlaege, setVorschlaege] = useState<Record<string, { vorschlag: Vertragsvorschlag | null; fehler: string | null; stand?: string }>>({});
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  /* Die Haeuser beim Laden der Seite, fuer jede Uebernahme unveraendert
     (#1395, ADR 0416, Punkt 5). Eine Uebernahme setzt sie nicht neu. */
  const [bekannteObjekte, setBekannteObjekte] = useState<string[] | null>(null);
  /* Dasselbe wie `nachAntwort`, fuer Rueckrufe, die nach Sekunden kommen und
     den Zustand ihres Bildes nicht mehr kennen. */
  const nachAntwortJetzt = useRef(new Set<string>());
  /* Nur die Antwort auf die zuletzt gestartete Anfrage je Vertrag gilt
     (`anfragen.ts`, Durchsicht 2, M-B). */
  const anfragen = useRef(neueAnfragen());
  const objekteJetzt = useRef<Objekt[] | null>(null);
  useEffect(() => {
    objekteJetzt.current = objekte;
  }, [objekte]);
  /* Je Beleg die Antwort auf seine Uebernahme in dieser Sitzung - fuer die
     Zusammenfassung der Karte und den Stand am Ende der Seite. */
  const [uebernommen, setUebernommen] = useState<Record<string, Uebernommen>>({});
  const stand_am_ende = useRef<HTMLDivElement>(null);

  /* Die Ordnung nach Haus und Wohnung, der neueste Vertrag zuerst (ADR 0235,
     Issue #522). Der Server ordnet, die Seite zeigt nur an. Nach jeder
     Uebernahme neu holen: ein uebernommener Vertrag steht danach fest in
     seinem Haus. Kommt sie nicht, bleibt die bisherige Reihenfolge. */
  const [ordnung, setOrdnung] = useState<Vertragsordnung | null>(null);
  function ordnungNeuHolen() {
    api().vertragsordnung().then(setOrdnung).catch(() => { /* Die bisherige Reihenfolge bleibt. */ });
  }
  useEffect(() => {
    let aktiv = true;
    api().vertragsordnung().then((o) => { if (aktiv) setOrdnung(o); }).catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);
  async function neuLaden() {
    ordnungNeuHolen();
    await laden();
  }
  /* Nach dem Bestaetigen einer Art (ADR 0234, Issue #431): der Vorschlag
     des Dokuments wird neu geholt - mit der neuen Art gibt es vielleicht
     erst jetzt einen, oder einen aus einer neuen Lesung. */
  async function nachArt(belegId: string) {
    setVorschlaege((s) => {
      const neu = { ...s };
      delete neu[belegId];
      return neu;
    });
    await neuLaden();
  }
  /* Der Vorschlag der Mehrheit fuer die Strasse, je Dokument (ADR 0235,
     Punkt 6). Angeboten am Feld, nie still eingetragen. */
  const mehrheitVon = (b: Beleg) => ordnung?.mehrheit.find((m) => m.beleg_id === b.id) ?? null;

  /* Je gelesenem Mietvertrag ein Vorschlag vom Server. Fuer Blaetter, die
     keine sind (Widerspruch, unlesbar, noch nicht gelesen), fragt die Seite
     gar nicht erst - der Kopf der Karte sagt dann, was los ist. */
  useEffect(() => {
    let aktiv = true;
    /* Auch nach einem Fehler noch einmal, sobald das Blatt weiter gelesen
       ist (Issue #944, Punkt 3): bis zum 2026-10-12 blieb „Vorschlag nicht
       abrufbar“ stehen, auch wenn der Server das Blatt inzwischen fertig
       gelesen hatte. Einmal je Stand, damit ein bleibender Fehler nicht bei
       jedem Abfragen der Liste neu angefragt wird. */
    const zuHolen = vertraege.filter((b) => geltendeArt(b) === "mietvertrag" && (
      vorschlaege[b.id] === undefined
      || (vorschlaege[b.id].fehler !== null && vorschlaege[b.id].stand !== lesestandVon(b))
    ));
    if (zuHolen.length === 0) return;
    /* Die oberen Karten zuerst, der Rest danach in kleinen Gruppen (#1318,
       Punkt 2). `zuHolen` steht schon in der Reihenfolge der Seite. */
    void inReihenfolge(zuHolen, (b) => {
      const nummer = anfragen.current.starte(b.id);
      return api()
        .vertragsvorschlag(b.id)
        .then((v) => {
          if (aktiv && anfragen.current.gilt(b.id, nummer)) setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: v, fehler: null } }));
        })
        .catch((f: unknown) => {
          if (!aktiv || !anfragen.current.gilt(b.id, nummer)) return;
          const text = f instanceof ApiFehler ? f.message : "Der Vorschlag konnte nicht geladen werden.";
          setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: null, fehler: text, stand: lesestandVon(b) } }));
        });
    }, { weiter: () => aktiv });
    return () => {
      aktiv = false;
    };
    // vorschlaege absichtlich nicht als Abhaengigkeit: der Effekt soll je
    // Beleg genau einmal holen, nicht bei jedem eigenen setState erneut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belege]);

  /* Die Haeuser im Bestand, fuer die Wahl beim Uebernehmen. Ohne Bestand
     bleibt es bei "neues Haus". */
  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (!aktiv) return;
        setObjekte(os);
        /* Nur beim ersten Laden (#1395): was die Seite kannte, bevor hier
           etwas uebernommen wurde. */
        setBekannteObjekte((b) => b ?? os.map((o) => o.id));
      })
      .catch(() => {
        if (aktiv) setObjekte([]);
      });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Nach einer Uebernahme: der Beleg traegt jetzt "geprueft" (die Karte
     zeigt es), und das Haus steht im Bestand (die naechste Karte kann es
     waehlen). Beides neu holen statt nachbauen. */
  /* Die Vorschlaege der noch offenen Vertraege neu holen. Sie wurden beim
     Laden der Seite gerechnet, als die Wohnung aus dem eben uebernommenen
     Vertrag noch nicht da war - ein Nachmieter derselben Wohnung faende sie
     sonst nie (ADR 0213, Issue #432). Ersetzt wird an Ort und Stelle, ohne
     die Karten zu leeren: was der Vermieter dort schon eingetragen hat,
     bleibt stehen. */
  /* Eine Karte, die nach der letzten Antwort zu ist, holt ihr eigenes
     `vorschlagNeu`; hier wird sie ausgelassen. */
  /* Ist fertig, wenn alle Antworten da sind: nach einer Rolle im
     Vermieter-Fenster wartet das Fenster darauf (#910). */
  function vorschlaegeNeuHolen(ausser: string): Promise<unknown> {
    const laufend: Promise<unknown>[] = [];
    for (const b of vertraege) {
      if (b.id === ausser || geltendeArt(b) !== "mietvertrag" || erledigt(b) || nachAntwortJetzt.current.has(b.id)) continue;
      const nummer = anfragen.current.starte(b.id);
      laufend.push(api()
        .vertragsvorschlag(b.id)
        .then((v) => {
          if (anfragen.current.gilt(b.id, nummer)) setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: v, fehler: null } }));
        })
        .catch(() => { /* Der alte Vorschlag bleibt stehen. */ }));
    }
    return Promise.allSettled(laufend);
  }

  async function nachUebernahme(u: Uebernommen) {
    setUebernommen((m) => ({ ...m, [u.beleg_id]: u }));
    setGrund((g) => {
      const n = { ...g };
      delete n[u.beleg_id];
      return n;
    });
    setObjekte((os) => {
      const ohne = (os ?? []).filter((o) => o.id !== u.objekt.id);
      return [...ohne, u.objekt];
    });
    /* Zu geht die Karte, sobald die Liste neu da ist (`PLOPP_FENSTER_MS`). */
    setZugegangenAm((z) => ({ ...z, [u.beleg_id]: Date.now() }));
    vorschlaegeNeuHolen(u.beleg_id);
    await neuLaden();
    /* Bis zum 2026-09-30 fuhr die Seite hier zum Stand am Ende der Liste.
       Bei sieben Vertraegen musste Lasse nach jeder Uebernahme wieder nach
       oben (Issue #472, Punkt 1). Jetzt steht sie am Anfang des naechsten
       offenen Vertrags - dort, wo der eben uebernommene stand, bevor er sich
       faltete und ans Ende rutschte. */
    zumNaechsten();
  }

  /* **Ohne Pruefbildschirm** (ADR 0203, Issue #390): ein Vertrag, bei dem
     der Bildschirm nichts zu fragen haette (`vertragOhneBlick`), wird beim
     Oeffnen der Seite von selbst uebernommen - mit `angesehen: false`, und
     bestaetigt wird er am Abschluss. Entscheidung des Projektinhabers vom
     2026-09-30: von selbst, nicht auf Knopfdruck.

     Einer nach dem anderen: jede Uebernahme kann den Vorschlag der uebrigen
     aendern (eine neue Wohnung, ein Nachmieter). Deshalb nach jeder die
     Vorschlaege neu holen und dann erst den naechsten nehmen. Ein Vertrag
     wird hoechstens einmal versucht; lehnt der Server ab, etwa mit
     `nicht_klar_gelesen`, zeigt seine Karte den Pruefbildschirm wie bisher.
     Wird ein anderer Vertrag erst durch eine Uebernahme von Hand
     ueberspringbar - der erste Vertrag eines neuen Objekts -, kommt er mit
     dem neu geholten Vorschlag an die Reihe. */
  const versucht = useRef(new Set<string>());
  const laeuftAutomatisch = useRef(false);
  /* Karten, deren Ansicht der Vermieter ansieht oder bearbeitet hat (ADR
     0333, Punkt 1): sie werden nicht von selbst uebernommen, auch wenn ihr
     Vorschlag inzwischen "ohne Pruefseite" sagt. Ein Ref, weil die Karte es
     meldet und nichts darauf neu zeichnen muss. */
  const festgehalten = useRef(new Set<string>());
  /* Nach der letzten Antwort sofort zu (ADR 0333, Punkt 3). Bleibt nach der
     Uebernahme stehen; faellt weg, wenn die Antwort nicht zur Uebernahme
     fuehrt oder der Server ablehnt. Auf der Seite und nicht in der Karte:
     ruecken die Karten nach der Uebernahme um, bleibt der Satz. */
  const [nachAntwort, setNachAntwort] = useState<ReadonlySet<string>>(() => new Set());
  /* Ohne Blick nicht uebernommen: abgelehnt, oder `vertragOhneBlick` findet
     keinen Weg. Die Karte zeigt dann die Pruefseite. */
  const [abgelehnt, setAbgelehnt] = useState<ReadonlySet<string>>(() => new Set());
  /* Wann eine Karte in dieser Sitzung zuging, fuer den Haken (ADR 0333). */
  const [zugegangenAm, setZugegangenAm] = useState<Record<string, number>>({});
  /* Warum eine Karte nach dem Zuklappen wieder aufging (Durchsicht 1, H1
     und M1). Steht in der Karte; die Seite rollt dorthin zurueck. */
  const [grund, setGrund] = useState<Record<string, string>>({});
  const ohne = (m: ReadonlySet<string>, id: string) => {
    if (!m.has(id)) return m;
    const n = new Set(m);
    n.delete(id);
    return n;
  };
  const mit = (m: ReadonlySet<string>, id: string) => (m.has(id) ? m : new Set(m).add(id));
  /* Ausdruecklich und ohne Bewegung, nicht dem Browser ueberlassen: der
     haelt die Stelle ueber einen Anker im Inhalt, und der fiel mit der
     gefalteten Karte weg. Im Nachbau landete die Seite dann meist ganz oben,
     einmal von vier Versuchen mitten im naechsten Vertrag. Erst nach dem
     Zeichnen, deshalb der Umweg ueber den naechsten Bildaufbau. */
  /* Seit dem 2026-10-10 sanft (ADR 0333, Punkt 3; #934, Notiz 17: "bin
     ich noch auf dem gleichen vertrag oder ist das der nächste"), bei
     reduzierter Bewegung wie bisher ein Sprung. */
  function zumNaechsten() {
    requestAnimationFrame(() => {
      const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.querySelector("[data-offener-vertrag]")?.scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" });
    });
  }

  /* Zurueck zu einer Karte, die wieder aufging (Durchsicht 1, H1): sie soll
     klar sichtbar offen dastehen, nicht oberhalb des Blicks. */
  function zurKarte(id: string) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.querySelector(`[data-vertrag="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" });
    }));
  }
  /* Nach der letzten Antwort zu. Ein frueherer Versuch oder eine Ablehnung
     zaehlt dann nicht mehr: die Antwort hat den Stand geaendert (M1). */
  function zuNachAntwort(id: string) {
    nachAntwortJetzt.current.add(id);
    versucht.current.delete(id);
    setNachAntwort((m) => mit(m, id));
    setAbgelehnt((m) => ohne(m, id));
    setGrund((g) => {
      const n = { ...g };
      delete n[id];
      return n;
    });
    setZugegangenAm((z) => ({ ...z, [id]: Date.now() }));
    /* Erst wenn die Karte zu ist und ihre Markierung verloren hat. */
    requestAnimationFrame(() => zumNaechsten());
  }
  /* Wieder auf, mit Grund. War die Karte nach einer Antwort zu, rollt die
     Seite zu ihr zurueck. */
  function wiederAuf(id: string, text: string, zurueck = false) {
    const warZu = nachAntwortJetzt.current.delete(id);
    setNachAntwort((m) => ohne(m, id));
    setGrund((g) => ({ ...g, [id]: text }));
    if (warZu || zurueck) zurKarte(id);
  }

  /* Zaehlt die fertigen Versuche, damit der Effekt danach den naechsten
     nimmt - auch wenn ein abgelehnter Versuch sonst nichts veraendert. */
  const [durchlauf, setDurchlauf] = useState(0);
  useEffect(() => {
    if (!objekte || laeuftAutomatisch.current) return;
    for (const b of vertraege) {
      if (geltendeArt(b) !== "mietvertrag" || erledigt(b) || versucht.current.has(b.id) || festgehalten.current.has(b.id)) continue;
      const v = vorschlaege[b.id]?.vorschlag;
      const eingabe = v ? vertragOhneBlick(v, objekte) : null;
      if (!eingabe) continue;
      versucht.current.add(b.id);
      laeuftAutomatisch.current = true;
      api()
        .vertragUebernehmen(b.id, eingabe)
        .then(async (u) => {
          setUebernommen((m) => ({ ...m, [u.beleg_id]: u }));
          setObjekte((os) => [...(os ?? []).filter((o) => o.id !== u.objekt.id), u.objekt]);
          vorschlaegeNeuHolen(u.beleg_id);
          await neuLaden();
        })
        .catch(async (f: unknown) => {
          /* Ja auf die Frage nach derselben Einheit, und der Vertrag ist der
             aeltere vor der Grenze (ADR 0351, Frage 29): die Uebernahme sagt
             `frueherer_vertrag`, und der Vertrag wird abgelegt wie auf der
             Pruefseite. Ob er wirklich der fruehere ist, prueft der Server
             beim Ablegen selbst. */
          if (f instanceof ApiFehler && f.code === "frueherer_vertrag" && v?.rueckfragen
            && (wohnungsantwort(v.rueckfragen) === "ja" || wohnungsantwort(v.rueckfragen) === "andere")) {
            try {
              const a = await api().vertragFrueherAblegen(b.id, {
                objekt_id: eingabe.objekt_id ?? null, einheit_id: eingabe.einheit_id ?? null, beginn: eingabe.mietverhaeltnis.beginn || null,
              });
              /* Wie `nachAblage` weiter unten. */
              vorschlaegeNeuHolen(a.beleg_id);
              await neuLaden();
              zumNaechsten();
              return;
            } catch (g: unknown) {
              f = g;
            }
          }
          /* Die Karte geht mit dem Pruefbildschirm auf, auch nach einer
             Antwort, und sagt warum (ADR 0333, Punkt 3). */
          setAbgelehnt((m) => mit(m, b.id));
          /* Auch eine still zugeklappte Karte: sie stand mit „Wird
             übernommen …“ da, die Seite rollt zu ihr (Durchsicht 2, M-A). */
          wiederAuf(b.id, f instanceof ApiFehler ? f.message : GRUND_OHNE_BLICK, true);
        })
        .finally(() => {
          laeuftAutomatisch.current = false;
          setDurchlauf((n) => n + 1);
        });
      return;
    }
    // Wie oben: je Stand einmal pruefen, nicht bei jedem eigenen setState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vorschlaege, objekte, belege, durchlauf]);

  /* Nur den Vorschlag neu, ohne ihn vorher zu leeren: die Karte bleibt
     stehen, und was der Vermieter schon eingetragen hat, bleibt erhalten.
     Fuer die Einmalzahlungs-Frage (ADR 0257), seit dem 2026-10-04. */
  /* Mit dem Stand aus der Antwort einer Rueckfrage wird er sofort
     eingesetzt, bevor der ganze Vorschlag da ist: eine Karte, die nach der
     letzten Antwort wieder aufgeht, zeigt dann gleich den neuen Stand und
     nicht einen Augenblick die schon beantwortete Frage (ADR 0333). Nicht
     bei "ohne Pruefseite": dann uebernimmt die Seite, und das nur mit dem
     ganzen, neu gebauten Vorschlag. */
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
      /* Eine spaeter gestartete Anfrage entscheidet. */
      if (!anfragen.current.gilt(belegId, nummer)) return;
      setVorschlaege((s) => ({ ...s, [belegId]: { vorschlag: v, fehler: null } }));
      /* Zugeklappt nach der letzten Antwort, aber der neue Vorschlag fuehrt
         nicht zur Uebernahme: wieder auf, mit Grund (Durchsicht 1, M1). */
      if (nachAntwortJetzt.current.has(belegId)) {
        if (v.rueckfragen?.weg !== "ohne_pruefseite") wiederAuf(belegId, GRUND_NOCH_BLICK);
        else if (objekteJetzt.current && vertragOhneBlick(v, objekteJetzt.current) === null) wiederAuf(belegId, GRUND_OHNE_BLICK);
      }
    } catch {
      /* Dann bleibt der bisherige Vorschlag; die Antwort ist gespeichert.
         Eine zugeklappte Karte geht auf, statt auf nichts zu warten. */
      if (anfragen.current.gilt(belegId, nummer) && nachAntwortJetzt.current.has(belegId)) wiederAuf(belegId, GRUND_NICHT_GELADEN);
    }
  }

  /* Der Server sagt "ohne Pruefseite", aber hier geht es nicht (etwa ein
     Objekt, das noch nicht im Bestand steht): dann die Pruefseite statt einer
     Karte, die zu bleibt und auf nichts wartet. */
  const unmoeglich = (b: Beleg) => {
    const v = vorschlaege[b.id]?.vorschlag;
    return objekte !== null && !erledigt(b) && v?.rueckfragen?.weg === "ohne_pruefseite" && vertragOhneBlick(v, objekte) === null;
  };
  /* Was die Karte zum Uebernehmen ohne Blick wissen und melden muss. */
  const ohneBlickFuer = (b: Beleg) => ({
    nachAntwort: nachAntwort.has(b.id) && !unmoeglich(b),
    abgelehnt: abgelehnt.has(b.id),
    /* Klar gelesen, aber die Seite kann nicht von selbst uebernehmen: die
       Karte zeigt die Zusammenfassung mit „Anlegen“ (ADR 0417, #1319). Bis
       zum 2026-10-28 die Pruefmaske mit GRUND_OHNE_BLICK. */
    unmoeglich: unmoeglich(b),
    grund: grund[b.id] ?? null,
    onLetzteAntwort: () => zuNachAntwort(b.id),
    /* Nur fuer eine Karte, die nach der letzten Antwort zu ist. Geprueft
       wird hier, nicht in der Karte: deren Rueckruf stammt aus dem Bild vor
       dem Zuklappen (Durchsicht 2, N1). */
    onAntwortZurueck: (text: string) => {
      if (nachAntwortJetzt.current.has(b.id)) wiederAuf(b.id, text);
    },
    onFestgehalten: (fest: boolean) => {
      if (fest) festgehalten.current.add(b.id);
      else festgehalten.current.delete(b.id);
    },
  });
  /* Wartet dieser Vertrag auf den Vermieter? Nicht, wenn er zu ist, weil die
     Seite ihn gerade ohne Blick uebernimmt. Daran haengt die Markierung, zu
     der `zumNaechsten` rollt. */
  const wartetAufNutzer = (b: Beleg) => {
    if (geltendeArt(b) !== "mietvertrag" || erledigt(b) || (nachAntwort.has(b.id) && !unmoeglich(b))) return false;
    return vorschlaege[b.id]?.vorschlag?.rueckfragen?.weg !== "ohne_pruefseite" || abgelehnt.has(b.id) || unmoeglich(b);
  };

  /* Nach dem Ablegen als frueherer Vertrag: die Karte faltet sich, sobald
     die Liste neu da ist. */
  async function nachAblage(a: Abgelegt) {
    vorschlaegeNeuHolen(a.beleg_id);
    await neuLaden();
    zumNaechsten();
  }

  const eintrag = (b: Beleg) => vorschlaege[b.id] ?? { vorschlag: null, fehler: null };

  /* Der Stand am Ende der Seite: was in dieser Sitzung uebernommen wurde,
     und ob alle lesbaren Vertraege durch sind. Steht unten, bei der
     Fusszeile, weil der Vermieter nach dem letzten Knopf dort steht - bis zum
     2026-09-20 stand er oben, wo ihn nach der Uebernahme niemand sah. */
  const lesbare = vertraege.filter((b) => geltendeArt(b) === "mietvertrag");
  /* Erledigt zaehlt auch, was in dieser Sitzung eben uebernommen wurde: bis
     die Liste neu geladen ist, steht der Beleg dort noch als offen, und die
     Seite sagte nach der Uebernahme des einzigen Vertrags "Ein Vertrag
     wartet noch" (#655, 1). */
  const fertig = (b: Beleg) => erledigt(b) || uebernommen[b.id] !== undefined;
  const alleUebernommen = lesbare.length > 0 && lesbare.every(fertig);

  /* Das "Fertig" der Vertragspruefung (ADR 0227, Punkt 11, Issue #495):
     sobald alle Vertraege uebernommen sind, fragt die Seite einmal, was mit
     den Mieterhoehungsschreiben geschieht. Die Software ordnet die ohne
     Wirkung ins Archiv ein; die uebrigen brauchen eine Entscheidung. Es wird
     dabei nichts geschrieben. */
  const [einordnung, setEinordnung] = useState<SchreibenEingeordnet | null>(null);
  useEffect(() => {
    if (!alleUebernommen || einordnung) return;
    let aktiv = true;
    api().schreibenEinordnen()
      .then((e) => { if (aktiv) setEinordnung(e); })
      .catch(() => { /* Dann ohne Meldung; das Archiv steht unter Dokumente. */ });
    return () => { aktiv = false; };
  }, [alleUebernommen, einordnung]);
  const inSitzung = Object.values(uebernommen);
  const haeuser = new Set(inSitzung.map((u) => u.objekt.id)).size;

  /* Solange die Haeuser nicht geladen sind, bleibt der Weg der alte: lieber
     einen Schritt zu viel als ein Sprung ueber eine Maske, die noch etwas
     einzuholen haette. */
  const weiterZurAbrechnung = haeuserVollstaendig(objekte);

  /* **Kein gelesener Vertrag geht still verloren.** Seit dem 2026-10-04, wie
     auf der Pruefseite der Abrechnung: liegt ein gelesener Vertrag noch
     offen, fragt "Weiter" einmal nach. Vorher fuehrte der Knopf ohne Wort
     weiter, und ein nicht uebernommener Vertrag wurde nie ein
     Mietverhaeltnis - auch der Abschluss merkt das nicht, er sieht nur, was
     angelegt ist. Eine Sperre ist es nicht: kein Vertrag ist Pflicht. */
  const router = useRouter();
  const offeneVertraege = lesbare.filter((b) => !erledigt(b) && (vorschlaege[b.id]?.vorschlag ?? null) !== null);
  /* Wer die Pruefseite verlaesst, solange ein gelesener Vertrag nicht
     uebernommen ist, wird fuer Testlaeufe vermerkt, je offenen Vertrag
     einmal (Issue #617), wie bei den Abrechnungen. Die Warteseite davor
     (`VertraegePruefen`) ist kein Verlassen. Haelt nichts auf. Seit dem
     2026-10-15 auch beim Schliessen des Reiters (components/
     pruefseite-verlassen.ts). */
  usePruefseiteVerlassen("/einrichtung/upload/mietvertraege/pruefen", offeneVertraege.filter((b) => !fertig(b)).map((b) => b.id));
  const [fragtWeiter, setFragtWeiter] = useState(false);
  const weiterZiel = weiterZurAbrechnung ? "/einrichtung/upload/abrechnung" : "/einrichtung/upload/objekte";
  function weiter() {
    if (offeneVertraege.length > 0 && !fragtWeiter) {
      setFragtWeiter(true);
      return;
    }
    router.push(weiterZiel);
  }

  return (
    <Seitenrahmen
      aktuell="objekt"
      titel="Aus den Verträgen gelesen"
      breit
    >
      <Ladefehler text={fehler} onErneut={laden} />

      {/* Was nicht lesbar war, einmal oben (#1321). Selbst eingetragen wird
          im Schritt Mieter. */}
      <Leseergebnis station={ergebnis} art="Verträge" eintragenHref="/einrichtung/mietverhaeltnisse" belege={belege} />

      <Umgelegt belege={belege} aus="mietvertrag" />

      {belege === null ? (
        <p className="text-klein text-text/60">Verträge werden geladen …</p>
      ) : vertraege.length === 0 && !fehler ? (
        /* Kein Vertrag ist Pflicht: zur Kenntnis (ADR 0307, Stufe 3). Nicht
           bei einem Ladefehler: dann ist die Liste leer, weil sie nicht
           kam, und der Satz waere falsch (Pruefung von #983). */
        <Hinweis art="neutral" titel="Kein Vertrag hochgeladen">
          Im Schritt „Mietverträge“ liegt keine Datei. Sie können zurückgehen und
          eine ablegen, oder ohne Vertrag weiter.
        </Hinweis>
      ) : (
        /* Nach Haus und Wohnung gruppiert (ADR 0235). Ohne Ordnung vom
           Server eine einzige Gruppe ohne Ueberschrift, wie bisher. */
        /* Eine flache Liste mit der Kennung des Dokuments als Schluessel,
           die Ueberschriften dazwischen (Durchsicht 1, M3). Bis zum
           2026-10-10 je Gruppe ein eigener Abschnitt: legte eine Uebernahme
           ein Objekt oder eine Einheit an, aenderte sich die Gruppe, und die
           Karten darunter wurden neu aufgebaut - Eingaben und das
           Festhalten aus ADR 0333 waren weg. */
        <div>
          {ordnungsgruppen(ordnung, vertraege).flatMap((g, gi) => [
            g.titel ? (
              <div key={`objekt:${gi}:${g.titel}`} className={`mb-a3 ${gi > 0 ? "mt-a5" : ""}`}>
                <h2>{g.titel}</h2>
                {g.unterzeile ? <p className="mt-a1 text-klein text-text/60">{g.unterzeile}</p> : null}
              </div>
            ) : null,
            ...g.wohnungen.flatMap((w, wi) => [
              w.titel ? <h3 key={`einheit:${gi}:${wi}:${w.titel}`} className="mb-a2 text-klein font-medium text-text/70">{w.titel}</h3> : null,
              ...w.belege.map((b) => (
                /* Die Markierung sagt `zumNaechsten`, wo der naechste offene
                   Vertrag anfaengt, `data-vertrag` sagt `zurKarte`, wo diese
                   steht. `scroll-mt` laesst Luft ueber der Karte. */
                <div key={b.id} data-vertrag={b.id} data-dokument={b.id} tabIndex={-1} data-offener-vertrag={wartetAufNutzer(b) ? "" : undefined} className="scroll-mt-a4">
                  {g.ohneZuordnung ? (
                    <p className="mb-a2 text-klein text-text/60">
                      {OHNE_ZUORDNUNG_GRUND[ordnung?.ohne_zuordnung.find((o) => o.beleg_id === b.id)?.grund ?? "nicht_gelesen"]}
                    </p>
                  ) : null}
                  <Vertragspruefung
                    beleg={b}
                    vorschlag={eintrag(b).vorschlag}
                    fehler={eintrag(b).fehler}
                    objekte={objekte}
                    bekannteObjekte={bekannteObjekte}
                    uebernommen={uebernommen[b.id] ?? null}
                    mehrheit={mehrheitVon(b)}
                    onUebernommen={nachUebernahme}
                    onAbgelegt={nachAblage}
                    onEntfernt={neuLaden}
                    onBestaetigt={neuLaden}
                    onArtGeaendert={() => nachArt(b.id)}
                    /* Die Rolle gilt fuer den Namen in allen Vertraegen
                       (#910): alle offenen Vorschlaege neu, auch dieser. */
                    onNamensrolle={async () => { await vorschlaegeNeuHolen(""); await neuLaden(); }}
                    onBestandNeu={async () => setObjekte(await api().objekteLaden())}
                    onVorschlagNeu={(stand) => vorschlagNeu(b.id, stand)}
                    ohneBlick={ohneBlickFuer(b)}
                    zugegangenAm={zugegangenAm[b.id] ?? null}
                    einrichtung
                  />
                </div>
              )),
            ]),
          ])}
        </div>
      )}

      {/* Nach einer Uebernahme steht der Weg zu weiteren Vertraegen im Kasten,
          der die Uebernahme meldet: dort steht der Vermieter, und dort
          entscheidet er, ob noch ein Haus oder eine Einheit kommt. Bis zum
          2026-09-23 hiess dieser Weg nur "Zurueck" in der Fusszeile und sah
          aus wie ein Rueckschritt (Issue #352). Die stille Form, weil der
          Hauptknopf der Ansicht "Weiter zu den Objekten" ist. → ADR 0185 */}
      <div ref={stand_am_ende}>
        {alleUebernommen ? (
          <Hinweis
            art="erfolg"
            titel={lesbare.length === 1 ? "Der Vertrag ist übernommen" : "Alle Verträge sind übernommen"}
            className="mt-a2"
            aktion={<Verweisknopf href="/einrichtung/upload/mietvertraege" art="still">Weitere Mietverträge hochladen</Verweisknopf>}
          >
            {inSitzung.length > 0
              ? `${inSitzung.length === 1 ? "Ein Mietverhältnis" : `${inSitzung.length} Mietverhältnisse`} in ${haeuser === 1 ? "einem Objekt" : `${haeuser} Objekten`} angelegt. `
              : ""}
            {weiterZurAbrechnung
              ? "Damit ist dieser Schritt fertig. Weiter geht es mit der letzten Betriebskostenabrechnung."
              : "Damit ist dieser Schritt fertig. Weiter geht es mit den Objekten: dort sehen Sie den Bestand, wie er jetzt dasteht."}
          </Hinweis>
        ) : null}
        {/* Die Mieterhoehungsschreiben nach dem "Fertig" (Issue #495).
            Nirgends "abgelegt": die Software hat eingeordnet, niemand hat
            geprueft (ADR 0227).

            Hier steht nur noch, was ins Archiv eingeordnet ist, als Text
            ohne Verweis. Die Schreiben, die eine Entscheidung brauchen,
            stehen nach der Einrichtung als Aufgabe auf der Zentrale (Issue
            #906, Lasse am 2026-10-09: "weg 1"). Bis dahin fuehrte "Jetzt
            pruefen" auf die Dokumentseite im Rahmen der Anwendung, und aus der
            Einrichtung gab es keinen Weg zurueck. ADR 0227 Punkt 5 ("Jetzt
            pruefen" und "Spaeter") gilt damit in der Einrichtung nicht. */}
        {alleUebernommen && einordnung && einordnung.eingeordnet.length > 0 ? (
          <Hinweis art="neutral" titel="Mieterhöhungsschreiben" className="mt-a3">
            {einordnung.eingeordnet.length > 0 ? (
              <p>
                {einordnung.eingeordnet.length === 1
                  ? "Ein Schreiben hat keine Wirkung auf die heutige Miete. Die Software hat es ins Archiv eingeordnet, nicht von Ihnen geprüft."
                  : `${einordnung.eingeordnet.length} Schreiben haben keine Wirkung auf die heutige Miete. Die Software hat sie ins Archiv eingeordnet, nicht von Ihnen geprüft.`}
                {einordnung.eingeordnet.length === 1
                  ? " Es steht unter „Dokumente“, Schalter „Archiv“, und lässt sich zurückholen."
                  : " Sie stehen unter „Dokumente“, Schalter „Archiv“, und lassen sich zurückholen."}
              </p>
            ) : null}
          </Hinweis>
        ) : null}
        {!alleUebernommen && inSitzung.length > 0 ? (
          <Hinweis
            art="erfolg"
            titel={inSitzung.length === 1 ? "Ein Vertrag übernommen" : `${inSitzung.length} Verträge übernommen`}
            className="mt-a2"
            aktion={<Verweisknopf href="/einrichtung/upload/mietvertraege" art="still">Weitere Mietverträge hochladen</Verweisknopf>}
          >
            {lesbare.length - lesbare.filter(fertig).length === 1
              ? "Ein Vertrag wartet noch oben auf der Seite."
              : `${lesbare.length - lesbare.filter(fertig).length} Verträge warten noch oben auf der Seite.`}
          </Hinweis>
        ) : null}
      </div>

      {/* Ein blauer Knopf je Bildschirm. Solange oben eine Karte auf
          "Übernehmen und anlegen" wartet, ist das der Hauptknopf; "Weiter"
          steht daneben und ist trotzdem erreichbar - kein Vertrag ist Pflicht.
          Bis zum 2026-09-22 waren beide blau, und wer den oberen grau sah,
          wusste nicht, ob er ohne Übernehmen weitergehen darf. Rückmeldung des
          Projektinhabers. → Designsystem, "ein Primärknopf je Ansicht" */}
      {fragtWeiter && offeneVertraege.length > 0 ? (
        <Hinweis
          art="pruefen"
          titel={offeneVertraege.length === 1 ? "Ein Vertrag ist noch nicht übernommen" : `${offeneVertraege.length} Verträge sind noch nicht übernommen`}
          className="mt-a5"
        >
          Aus einem Vertrag, der nicht übernommen ist, entsteht kein Mietverhältnis. Übernehmen Sie
          oben mit „Übernehmen und anlegen“, oder gehen Sie trotzdem weiter.
          {/* Welche, mit Namen (Durchsicht 1, H1): eine Karte, die nach dem
              Zuklappen wieder aufging, soll hier nicht unbemerkt bleiben. */}
          <span className="mt-a2 block">Nicht übernommen: {offeneVertraege.map((b) => b.name).join(", ")}.</span>
          <div className="mt-a3">
            <Verweisknopf href={weiterZiel} art="sekundaer" groesse="klein">
              Trotzdem weiter
            </Verweisknopf>
          </div>
        </Hinweis>
      ) : null}

      <Fusszeile>
        <Verweisknopf href="/einrichtung/upload/mietvertraege" art="still">
          Zurück
        </Verweisknopf>
        {/* Die Objektmaske steht nur noch im Weg, wenn sie etwas einzuholen
            hat. Steht jedes Haus vollstaendig da, geht es direkt zur
            Abrechnung. → ADR 0198 */}
        <Knopf
          onClick={weiter}
          art={alleUebernommen || lesbare.length === 0 ? "primaer" : "still"}
        >
          {weiterZurAbrechnung ? "Weiter zur Abrechnung" : "Weiter zu den Objekten"}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
