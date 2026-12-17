"use client";

import { useEffect, useState } from "react";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Hinweis } from "@/components/schale";
import { Knopf, Textknopf, Textverweis, Verweisknopf } from "@/components/knopf";
import { IconPfeilRechts } from "@/components/icons";
import { Umgelegt, station, useUpload, useUploadVerlassen } from "@/components/upload";
import { Abrechnungspruefung, type BekannteSchluessel, type Praxisbestaetigung } from "@/components/abrechnungspruefung";
import { useFokusVorgabe } from "@/components/blattpruefer";
import { Ladefehler } from "@/components/anmeldeweg";
import { Leseergebnis, Warteseite, useWartestand } from "@/components/warteseite";
import { usePruefseiteVerlassen } from "@/components/pruefseite-verlassen";
import { useNachSpeichern } from "@/app/nach-speichern";
import { api, ApiFehler, geltendeArt, type Abrechnungsvorschlag, type AbrechnungUebernommen, type Beleg, type Objekt } from "@/app/anbindung";
import { auffaelligkeitText } from "@/app/texte/auffaelligkeiten";
import { probenText, probeIstAuskunft } from "@/app/texte/proben";

/* Pruefen, was aus den eigenen Abrechnungen gelesen wurde (ADR 0098), und
   damit die Umlagepraxis des Hauses bestaetigen (ADR 0293).

   Wie beim Vertrag: je Blatt eine Karte mit dem Blatt links und den gelesenen
   Werten rechts, darunter das Uebernehmen. Je Kostenart stehen Katalogeintrag
   und Verteilerschluessel. Das Uebernehmen bestaetigt die Schluessel als
   Praxis des Hauses fuer das Jahr des Blattes; einen Umlage-Bildschirm danach
   gibt es seit dem 2026-10-05 nicht mehr. Was erst ueber alle Blaetter eines
   Hauses feststeht - Rechenproben, Widersprueche, Abweichung vom Vorjahr -,
   steht danach als Hinweis hier. Wer nicht uebernimmt, geht weiter; kein
   Dokument ist Pflicht. */
/* Erst lesen, dann prüfen (ADR 0326, #904): solange an der Station gelesen
   oder zusammengefügt wird, steht die Warteseite, auch beim direkten Aufruf
   der Adresse. Ist sie bereit, erscheint die Prüfseite von selbst. */
export default function AbrechnungenPruefen() {
  const w = useWartestand("betriebskostenabrechnung");
  if (w.stand === "bereit") return <AbrechnungenPruefseite ergebnis={w.station} />;
  return (
    <Seitenrahmen aktuell="objekt" titel="Aus den Abrechnungen gelesen" breit>
      {w.stand === "warten" ? (
        <Warteseite station={w.station} erledigt={w.erledigt} titel="Ihre Abrechnungen werden gelesen" dokumente={w.dokumente} />
      ) : (
        <p className="text-klein text-text/60">Wird geladen …</p>
      )}
    </Seitenrahmen>
  );
}

function AbrechnungenPruefseite({ ergebnis }: { ergebnis?: Parameters<typeof Leseergebnis>[0]["station"] }) {
  /* Das Dokument faengt vergroessert an, wie bei den Vertraegen (#920). */
  useFokusVorgabe(true);
  const { belege, fehler, laden } = useUpload();
  /* Ins Archiv gelegte Abrechnungen (ADR 0391, #942) warten auf nichts: sie
     stehen nicht unter „Ohne Objekt“ und zaehlen nicht in „Weiter“, sondern
     klein darunter mit „Zurückholen“. */
  const inStation = (belege ?? []).filter((b) => station(b) === "betriebskostenabrechnung");
  const blaetter = inStation.filter((b) => !b.abrechnung_im_archiv);
  const imArchiv = inStation.filter((b) => b.abrechnung_im_archiv);
  /* Scheitert das Zurueckholen, steht der Satz an der Zeile (ADR 0334; die
     rote Mitteilung ist nur fuer Hintergrund, ADR 0404). */
  const [zurueckFehler, setZurueckFehler] = useState<Record<string, string>>({});
  async function zurueckholen(id: string) {
    setZurueckFehler((z) => { const n = { ...z }; delete n[id]; return n; });
    try {
      await api().zurueckholen(id);
      await laden();
    } catch (f) {
      setZurueckFehler((z) => ({ ...z, [id]: f instanceof ApiFehler ? f.message : "Die Abrechnung ließ sich nicht zurückholen." }));
    }
  }
  const [vorschlaege, setVorschlaege] = useState<Record<string, { vorschlag: Abrechnungsvorschlag | null; fehler: string | null }>>({});
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [uebernommen, setUebernommen] = useState<AbrechnungUebernommen[]>([]);

  /* Je gelesener eigener Abrechnung ein Vorschlag vom Server. Fuer Blaetter,
     die keine sind, fragt die Seite gar nicht erst - der Kopf der Karte sagt
     dann, was los ist. */
  useEffect(() => {
    let aktiv = true;
    const zuHolen = blaetter.filter((b) => geltendeArt(b) === "eigene_abrechnung" && vorschlaege[b.id] === undefined);
    if (zuHolen.length === 0) return;
    for (const b of zuHolen) {
      api()
        .abrechnungsvorschlag(b.id)
        .then((v) => {
          if (aktiv) setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: v, fehler: null } }));
        })
        .catch((f: unknown) => {
          if (!aktiv) return;
          const text = f instanceof ApiFehler ? f.message : "Der Vorschlag konnte nicht geladen werden.";
          setVorschlaege((s) => ({ ...s, [b.id]: { vorschlag: null, fehler: text } }));
        });
    }
    return () => {
      aktiv = false;
    };
    // vorschlaege absichtlich nicht als Abhaengigkeit: der Effekt soll je
    // Beleg genau einmal holen, nicht bei jedem eigenen setState erneut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belege]);

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (aktiv) setObjekte(os);
      })
      .catch(() => {
        if (aktiv) setObjekte([]);
      });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Die bestaetigte Praxis je Haus, fuer die naechste Karte desselben Hauses
     (ADR 0293): sie legt vor, wo die Lesung keinen Schluessel kennt, und zeigt,
     wo sie widerspricht. Geholt fuer jedes Haus, das ein Blatt hat. */
  const [bekannt, setBekannt] = useState<Record<string, BekannteSchluessel>>({});
  const praxisHolen = (objektId: string) =>
    api()
      .umlagepraxisStand(objektId)
      .then((stand) => {
        const je: Record<string, { schluessel: string; jahr: number }> = {};
        for (const z of stand.zeilen) je[z.kostenartCode] = { schluessel: z.schluessel, jahr: z.giltAbJahr };
        return je;
      })
      .catch(() => null);
  async function praxisLaden(objektId: string) {
    const je = await praxisHolen(objektId);
    if (je) setBekannt((b) => ({ ...b, [objektId]: je }));
  }
  const hausIds = [...new Set(blaetter.map((b) => b.objekt_id).filter((id): id is string => Boolean(id)))].join(",");
  useEffect(() => {
    let aktiv = true;
    for (const id of hausIds.split(",").filter(Boolean)) {
      void praxisHolen(id).then((je) => {
        if (aktiv && je) setBekannt((b) => ({ ...b, [id]: je }));
      });
    }
    return () => {
      aktiv = false;
    };
  }, [hausIds]);

  /* Was nach dem Uebernehmen ueber das ganze Haus zu sagen ist, je Haus: die
     Zeilen, die nicht in die Praxis gingen, und die Hinweise des Kerns aus dem
     Praxisvorschlag. Ein Hinweis sperrt nichts (ADR 0293). */
  const [hinweise, setHinweise] = useState<Record<string, string[]>>({});
  async function praxisHinweise(p: Praxisbestaetigung) {
    const saetze = [...p.ausgelassen];
    if (p.praxisFehler) saetze.push(`Die Verteilerschlüssel sind nicht bestätigt: ${p.praxisFehler}`);
    const v = await api().umlagepraxisVorschlag(p.objektId, p.jahr).catch(() => null);
    if (v) {
      const blattname = (id: string) => (belege ?? []).find((b) => b.id === id)?.name ?? "eine Abrechnung";
      for (const probe of v.proben.filter((x) => !probeIstAuskunft(x))) saetze.push(probenText(probe, blattname));
      for (const z of v.zeilen) {
        for (const a of z.auffaelligkeiten) {
          /* Neu ist im ersten Jahr jede Kostenart; das ist kein Befund. */
          if (a.art === "neue_kostenart") continue;
          saetze.push(`${z.kostenartText}: ${auffaelligkeitText(a, blattname)}`);
        }
      }
    }
    setHinweise((h) => ({ ...h, [p.objektId]: [...new Set(saetze)] }));
  }

  /* Nach einer Uebernahme traegt der Beleg "geprueft" - neu holen statt
     nachbauen. */
  async function nachUebernahme(u: AbrechnungUebernommen, p: Praxisbestaetigung) {
    setUebernommen((liste) => [...liste, u]);
    await Promise.all([laden(), praxisLaden(p.objektId), praxisHinweise(p)]);
  }

  /* Nach dem Bestaetigen einer Art (ADR 0234, Issue #431): Vorschlag neu. */
  async function nachArt(belegId: string) {
    setVorschlaege((s) => {
      const neu = { ...s };
      delete neu[belegId];
      return neu;
    });
    await laden();
  }

  /* Nach der Rolle eines Absenders (ADR 0389, #918): sie gilt fuer alle
     Abrechnungen dieses Absenders, deshalb alle Vorschlaege neu, nicht nur
     den einen. */
  async function nachAbsender() {
    setVorschlaege({});
    await laden();
  }

  const eintrag = (b: Beleg) => vorschlaege[b.id] ?? { vorschlag: null, fehler: null };

  /* **Keine Abrechnung geht still verloren.** Seit dem 2026-10-04: liegt
     eine gelesene Abrechnung noch offen, fragt "Weiter" einmal nach. Vorher
     fuehrte der Knopf ohne Wort zur Umlagepraxis, und eine hochgeladene, nicht
     uebernommene Abrechnung floss nicht ein - ohne dass es jemand merkte.
     Eine Sperre ist es nicht: keine Abrechnung ist Pflicht (ADR 0098). */
  /* Eine abgeloeste Abrechnung (ADR 0271) muss nicht geprueft werden und
     zaehlt hier nicht als offen. */
  const offen = blaetter.filter(
    (b) => geltendeArt(b) === "eigene_abrechnung" && !b.vom_nutzer_geprueft && b.uebernahme !== "ungeprueft"
      && eintrag(b).vorschlag !== null && !eintrag(b).vorschlag?.abgeloest_durch_jahr,
  );
  /* Wer die Pruefseite verlaesst, solange eine Abrechnung nicht uebernommen
     ist, wird fuer Testlaeufe vermerkt, je offene Abrechnung einmal (Issue
     #617). Die Warteseite davor ist kein Verlassen: sie ist eine andere
     Funktion (`AbrechnungenPruefen`). Haelt nichts auf. Seit dem
     2026-10-15 auch beim Schliessen des Reiters (components/
     pruefseite-verlassen.ts). */
  usePruefseiteVerlassen("/einrichtung/upload/abrechnung/pruefen", offen.map((b) => b.id));

  /* **Und keine geht weiter, bevor sie gelesen ist** (ADR 0279, Punkt 6,
     Issue #656). Im Testlauf vom 04.10. dauerte das Lesen 55 s; der
     Vermieter ging nach 20 s weiter, und die Abrechnung wurde nie gezeigt.
     Ein Blatt, das noch nicht gelesen ist und nicht gescheitert, haelt
     "Weiter" einmal an. Auch das ist keine Sperre: gelesen wird am Server
     weiter, und die Leiste meldet es. */
  const wirdGelesen = blaetter.filter((b) => b.status === "abgelegt" && !b.lesefehler);
  const [fragtWeiter, setFragtWeiter] = useState(false);
  /* Weiter zum naechsten Schritt der Einrichtung, nicht mehr zur Umlage
     (ADR 0293). Dieselbe Weiche wie bisher am Ende der Umlage. */
  const verlassen = useUploadVerlassen();
  const [geht, setGeht] = useState(false);
  const zurueck = useNachSpeichern();
  async function weiter(trotzdem = false) {
    if (!trotzdem && (offen.length > 0 || wirdGelesen.length > 0) && !fragtWeiter) {
      setFragtWeiter(true);
      return;
    }
    setGeht(true);
    /* Aus „Objekt anlegen“ gekommen (Rueckziel, ADR 0478): dorthin zurueck,
       nicht in den naechsten Schritt der Einrichtung. */
    if (zurueck()) return;
    await verlassen();
  }
  /* Die Karten je Haus gruppiert, in der Reihenfolge der Haeuser; Blaetter
     ohne Haus zuletzt. In jeder Gruppe die neueste Abrechnung zuerst, nach
     dem Ende des Abrechnungszeitraums, wie der Server es liest (ADR 0271,
     Issue #633): sie ist die Grundlage der Umlagepraxis. Ohne gelesenen
     Zeitraum ans Ende, in der Reihenfolge des Hochladens. */
  const ende = (b: Beleg) => eintrag(b).vorschlag?.zeitraum_bis ?? "";
  /* Abgeloeste ans Ende der Gruppe, zugeklappt (Issue #918, Notiz 38;
     Lasse, Frage L). Darunter wie bisher die neueste zuerst. */
  const abgeloest = (b: Beleg) => (eintrag(b).vorschlag?.abgeloest_durch_jahr ? 1 : 0);
  const neuesteZuerst = (liste: Beleg[]) => [...liste].sort((a, b) => abgeloest(a) - abgeloest(b) || ende(b).localeCompare(ende(a)));
  const haeuser = objekte ?? [];
  /* Unter dem uebernommenen Haus, sonst unter dem, zu dem die Anschrift
     sicher passt (#918, Notiz 39; ADR 0391). „Ohne Objekt“ nur, wenn
     keines erkannt ist. Zugeordnet ist damit nichts. */
  const hausDes = (b: Beleg) => b.objekt_id ?? b.erkanntes_objekt_id ?? null;
  const gruppen = [
    ...haeuser.map((o) => ({ titel: `${o.strasse} ${o.hausnummer}`.trim() || o.bezeichnung, blaetter: neuesteZuerst(blaetter.filter((b) => hausDes(b) === o.id)) })),
    { titel: "Ohne Objekt", blaetter: neuesteZuerst(blaetter.filter((b) => !haeuser.some((o) => o.id === hausDes(b)))) },
  ].filter((g) => g.blaetter.length > 0);

  return (
    <Seitenrahmen
      aktuell="objekt"
      titel="Aus den Abrechnungen gelesen"
      breit
    >
      <Ladefehler text={fehler} onErneut={laden} />

      {/* Was nicht lesbar war, einmal oben (#1321). Eine eigene Abrechnung
          laesst sich nicht von Hand anlegen: hier ohne „Eintragen“. */}
      <Leseergebnis station={ergebnis} art="Abrechnungen" belege={belege} />

      <Umgelegt belege={belege} aus="betriebskostenabrechnung" />

      {uebernommen.length > 0 ? (
        <Hinweis art="erfolg" titel={uebernommen.length === 1 ? "Eine Abrechnung übernommen" : `${uebernommen.length} Abrechnungen übernommen`} className="mb-a4">
          {uebernommen.map((u) => (
            <span key={u.eigene_abrechnung_id} className="block">
              {u.positionen} {u.positionen === 1 ? "Kostenart" : "Kostenarten"} gespeichert.
            </span>
          ))}
        </Hinweis>
      ) : null}

      {Object.entries(hinweise).filter(([, saetze]) => saetze.length > 0).map(([objektId, saetze]) => {
        const o = (objekte ?? []).find((x) => x.id === objektId);
        const titel = o ? `${o.strasse} ${o.hausnummer}`.trim() || o.bezeichnung : "Objekt";
        return (
          <Hinweis key={objektId} art="pruefen" titel={`${titel}: bitte nachsehen`} className="mb-a4">
            <ul className="list-disc pl-a4">
              {saetze.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
            <p className="mt-a2">
              Die übrigen Verteilerschlüssel sind bestätigt. Ändern können Sie sie unter{" "}
              <Textverweis href={`/objekte/${encodeURIComponent(objektId)}/umlagepraxis`}>Objekt → Umlagepraxis</Textverweis>.
            </p>
          </Hinweis>
        );
      })}

      {belege === null ? (
        <p className="text-klein text-text/60">Abrechnungen werden geladen …</p>
      ) : blaetter.length === 0 && !fehler ? (
        /* Eine alte Abrechnung ist freiwillig: zur Kenntnis (ADR 0307, Stufe 3).
           Nicht bei einem Ladefehler: dann ist die Liste leer, weil sie nicht
           kam (Pruefung von #983). */
        <Hinweis art="neutral" titel="Keine Abrechnung hochgeladen">
          Im Schritt „Abrechnung“ liegt keine Datei. Sie können zurückgehen und
          eine ablegen, oder ohne Abrechnung weitergehen.
        </Hinweis>
      ) : (
        /* Ueberschriften und Karten in EINER Liste, je mit eigenem
           Schluessel. Wandert eine Karte nach der Uebernahme in die Gruppe
           ihres Objekts, behaelt React sie, statt sie neu anzulegen - sonst
           stuenden dort wieder die gelesenen Werte statt der eben
           berichtigten (2026-10-03). */
        <div>
          {gruppen.flatMap((g) => [
            <h2 key={`gruppe-${g.titel}`} className="mb-a3 mt-a5 first:mt-0">{g.titel}</h2>,
            /* `data-dokument`: „Öffnen“ nach dem Zurückholen springt hierher
               statt in einen neuen Tab (components/entfernt-hinweise.tsx). */
            ...g.blaetter.map((b) => (
              <div key={b.id} data-dokument={b.id} tabIndex={-1} className="scroll-mt-a4">
              <Abrechnungspruefung
                beleg={b}
                vorschlag={eintrag(b).vorschlag}
                fehler={eintrag(b).fehler}
                objekte={objekte}
                onObjekteGeaendert={setObjekte}
                onUebernommen={nachUebernahme}
                bekannt={b.objekt_id ? bekannt[b.objekt_id] : undefined}
                onEntfernt={laden}
                onArtGeaendert={() => nachArt(b.id)}
                onAbsenderBeantwortet={nachAbsender}
              />
              </div>
            )),
          ])}
        </div>
      )}

      {imArchiv.length > 0 ? (
        /* PLATZHALTER: Wortlaut der Meldungsdurchsicht. */
        <div className="mt-a5">
          <h2 className="mb-a2">Im Archiv, gehört zu keinem Objekt</h2>
          <ul className="flex flex-col gap-a1">
            {imArchiv.map((b) => (
              <li key={b.id} className="flex flex-wrap items-baseline justify-between gap-x-a3 text-klein">
                <span className="min-w-0 [overflow-wrap:anywhere]">{b.name}</span>
                <Textknopf kompakt className="text-klein" onClick={() => void zurueckholen(b.id)}>Zurückholen</Textknopf>
                {zurueckFehler[b.id] ? <span className="w-full text-red">{zurueckFehler[b.id]}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {fragtWeiter && wirdGelesen.length > 0 ? (
        <Hinweis
          art="pruefen"
          titel={wirdGelesen.length === 1 ? "Eine Abrechnung wird noch gelesen" : `${wirdGelesen.length} Abrechnungen werden noch gelesen`}
          className="mt-a5"
        >
          Warten Sie einen Moment, dann steht sie hier. Gehen Sie jetzt weiter, finden Sie sie später unter Dokumente.
          <div className="mt-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => void weiter(true)} disabled={geht}>
              Trotzdem weiter
            </Knopf>
          </div>
        </Hinweis>
      ) : null}

      {fragtWeiter && offen.length > 0 && wirdGelesen.length === 0 ? (
        <Hinweis
          art="pruefen"
          titel={offen.length === 1 ? "Eine Abrechnung ist noch nicht übernommen" : `${offen.length} Abrechnungen sind noch nicht übernommen`}
          className="mt-a5"
        >
          Was nicht übernommen ist, fließt nicht in die Umlagepraxis ein. Übernehmen Sie
          oben mit „Abrechnung übernehmen“, oder gehen Sie trotzdem weiter.
          <div className="mt-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => void weiter(true)} disabled={geht}>
              Trotzdem weiter
            </Knopf>
          </div>
        </Hinweis>
      ) : null}

      <Fusszeile>
        <Verweisknopf href="/einrichtung/upload/abrechnung" art="still">
          Zurück
        </Verweisknopf>
        <Knopf art="primaer" onClick={() => void weiter()} disabled={geht}>
          {geht ? "Wird abgeschickt \u2026" : "Weiter"}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
