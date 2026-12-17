"use client";

import { UMLAGE_EINTRAGEN } from "@/app/texte/umlagevereinbarung";
import { useEffect, useId, useState } from "react";
import { useParams } from "next/navigation";
import { Hinweis, Ueberschrift } from "@/components/schale";
import { Textknopf, Textverweis, Verweisknopf } from "@/components/knopf";
import { api, ApiFehler, kostenart, type Pruefung } from "@/app/anbindung";
import { anzahl, betragEur, datum } from "@/app/anbindung/format";
import { Hinderniswege } from "@/components/hinderniswege";
import { Info } from "@/components/feld";
import { Eigentuemergemeinschaftsfrage } from "@/components/eigentuemergemeinschaft-frage";
import { Flaechenabweichungen } from "@/components/flaechenabweichungen";
import { Versandangaben, versandTitel } from "@/components/versandangaben";
import { Benachrichtigungen, type Benachrichtigung } from "@/components/benachrichtigungen";
import { ordnePunkte } from "@/components/hindernisbuendel";
import { satzZu } from "@/lib/meldungen";
import { ALLES_DA, angabenTitel, nochNichtGeprueft, rechnungenPruefenPfad, ungeprueftTeile } from "@/app/texte/pruefenseite";
import { MessdienstKnopf } from "@/components/messdienst-hinweis";

/* ===========================================================================
   Schritt 1 "Pruefen" des Abrechnungslaufs.

   Seit dem 2026-09-30 in der ruhigen Form (Rueckmeldung des Projektinhabers:
   "viel zu erdrueckend, zu viel Info"): eine Frage als Ueberschrift, drei
   Karten, und offen steht nur, was offen ist.

     Zeitraum und Frist   zwei Zeilen; dass der Zeitraum noch laeuft oder die
                          Frist abgelaufen ist, steht als Unterzeile statt als
                          eigener Kasten
     Kosten               seit dem 2026-11-09 im Schritt „Kosten“
                          (components/kostenfragen.tsx), nicht mehr hier
     Mietverhaeltnisse    eine Zeile je Mietverhaeltnis, zur Uebersicht; das
                          "Stimmt" daneben ist seit dem 2026-10-13 gestrichen
                          (Lasse, #1040, Frage 24)

   Was bleibt, weil es festgelegt ist: jede Aussage ist ein eigener Klick des
   Vermieters (ADR 0066) - es gibt kein "alle bestaetigen". Was das Rechnen
   anhaelt, bleibt ein Kasten ueber den Angaben, seit dem 2026-10-28 der
   einzige und ruhig statt rot ("Noch N Angaben, dann wird gerechnet"); was
   nicht anhaelt, kommt als Benachrichtigung oben rechts.

   Gespeichert wird im Hintergrund, der Reihe nach (Projektinhaber,
   2026-09-30: keine Wartezeit durch Speichern). Scheitert ein Aufruf, faellt
   der Stand auf die Antwort des Servers zurueck, und der Grund steht oben.

   Offene Punkte halten nicht auf: das Board sagt "Warnung", nicht "Sperre".
   =========================================================================== */

export default function Pruefen() {
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const [p, setP] = useState<Pruefung | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  useEffect(() => {
    let aktiv = true;
    /* Zuerst die Wohnflaechen aus den eigenen Abrechnungen still eintragen
       (ADR 0356, Punkt 2): der Lesezugriff der Pruefung schreibt nichts, und
       ohne diesen Aufruf hielte die Abrechnung an einer Flaeche an, die
       gelesen ist (Ablauf D11). Scheitert er, wird trotzdem geladen; das
       Hindernis zeigt dann den Vorschlag. */
    api()
      .wohnflaechenNachziehen(id.split(":")[0] ?? "")
      .catch(() => null)
      .then(() => api().abrechnungPruefungLaden(id))
      .then((x) => {
        if (aktiv) setP(x);
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(e instanceof ApiFehler ? e.message : "Die Prüfung konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id]);

  if (fehler && !p) {
    return (
      <Hinweis art="fehler" titel="Prüfung nicht geladen">
        {fehler}
      </Hinweis>
    );
  }
  if (!p) return <p className="text-klein text-text/60">Prüfung läuft …</p>;

  /* Fragen und Auskuenfte getrennt (#987): eine Frage braucht eine Antwort,
     eine Auskunft nicht. */
  /* Seit #1163 auch die abweichende Wohnflaeche (ADR 0385): eine Frage, je
     Einheit mit Antwort. */
  const istFrage = (h: { art: string }) => h.art === "eigentuemergemeinschaft_offen" || h.art === "wohnflaeche_weicht_ab";
  const fragen = (p.hinweise_abrechnung ?? []).filter(istFrage);
  /* „Wann bezahlt?“ steht seit dem 2026-11-09 als Frage mit Monatswahl im
     Schritt „Kosten“ (components/wann-bezahlt.tsx), nicht mehr hier. */
  const imSchrittKosten = (h: { art: string }) => h.art === "rechnung_in_anderem_jahr" || h.art === "zahlung_nahe_zeitraumende";
  const auskuenfte = (p.hinweise_abrechnung ?? []).filter((h) => !istFrage(h) && !imSchrittKosten(h));
  const objektId = id.split(":")[0] ?? "";
  const neuLaden = async () => setP(await api().abrechnungPruefungLaden(id));

  /* Die Punkte im Kasten, wie sie dastehen: ein Buendel ist einer (ADR 0374).
     Ohne Befunde (Nachbau) je Satz einer. */
  const mitWegen = p.befunde.length === p.hindernisse.length;
  const punkte = mitWegen ? ordnePunkte(p.befunde, p.gebuendelt ?? []).length : p.hindernisse.length;
  /* Die Ueberschrift der Seite: wie viele Angaben das Rechnen noch anhalten,
     sonst dass gerechnet werden kann. */
  const kastenTitel = p.hindernisse.length > 0 ? angabenTitel(punkte) : ALLES_DA;

  /* Was nicht anhaelt, als Benachrichtigung (components/benachrichtigungen.tsx).
     Ob etwas anhaelt, sagt der Server, nicht die Seite: `hindernisse` haelt
     an, `ausgangsmaengel` und `hinweise_abrechnung` nicht (Pruefung in
     app/anbindung/typen.ts; ADR 0369, Punkt 3; ADR 0307, Stufe 3). */
  const benachrichtigungen: Benachrichtigung[] = [
    ...((p.ausgangsmaengel ?? []).length > 0 || p.kontoinhaber_weicht_ab || p.zahlungskonto_vorschlag?.ziel === "objekt"
      ? [{
          schluessel: "versand",
          satz: versandTitel(p.ausgangsmaengel ?? []),
          inhalt: (
            <Versandangaben
              ohneKasten
              maengel={p.ausgangsmaengel ?? []}
              vorschlag={p.zahlungskonto_vorschlag ?? null}
              objektId={objektId}
              kontoAbweichung={p.kontoinhaber_weicht_ab ?? null}
              onErledigt={neuLaden}
            />
          ),
        }]
      : []),
    /* Je Frage eine, die Frage als Ueberschrift und die Antworten als Knoepfe
       (ADR 0334, Punkt 5; #987). */
    ...fragen.map((h) => ({
      schluessel: h.art,
      satz: h.art === "wohnflaeche_weicht_ab" ? satzZu("wohnflaeche_weicht_ab", h.werte) : h.meldung,
      inhalt: h.art === "wohnflaeche_weicht_ab" ? (
        /* Uebernehmen, behalten oder eine eigene Zahl, je Einheit
           (ADR 0385, #1163). */
        <Flaechenabweichungen
          key={h.einheiten.map((e) => `${e.einheit_id}:${e.beleg_id ?? ""}:${e.eingetragen_hundertstel}`).join("|")}
          objektId={objektId}
          einheiten={h.einheiten}
          onErledigt={neuLaden}
        />
      ) : (
        <Eigentuemergemeinschaftsfrage objektId={objektId} belegId={h.beleg_id} onErledigt={neuLaden} pille />
      ),
    })),
  ];

  return (
    <>
      {/* Eine Ueberschrift statt zwei, seit dem 2026-11-05 (Nico, Fassung A):
          bis dahin stand „Stimmt die Grundlage?“ ueber dem Kasten und im
          Kasten „Noch N Angaben, dann wird gerechnet“. Jetzt sagt die
          Ueberschrift den Stand; der Kasten hat keine eigene mehr. Kosten
          ohne Rechnung halten nichts an und aendern sie nicht. */}
      <Ueberschrift
        titel={kastenTitel}
        info="Zeitraum, Frist und Kostenarten hat das System geprüft. Sie bestätigen nur, was abweicht."
      />
      {/* Zeitraum und Frist als eine Zeile statt als eigene Karte (seit dem
          2026-11-04, Fassung 1). Was dazu zu wissen ist, steht hinter dem
          Info-Knopf wie bisher. */}
      <p className="mt-a1 flex flex-wrap items-center gap-x-a2 text-klein text-text/70 zahlen">
        <span>{datum(p.zeitraum_von)} – {datum(p.zeitraum_bis)}</span>
        {p.zeitraum_beendet ? null : (
          <>
            <span className="text-taupe">läuft noch</span>
            <Info beschriftung="Was heißt „läuft noch“?" text="Rechnungen, die bis zum Ende des Zeitraums noch kommen, fehlen in dieser Abrechnung." />
          </>
        )}
        <span aria-hidden="true">·</span>
        <span>Frist für den Versand {datum(p.frist_ende)}</span>
        {p.frist_abgelaufen ? (
          <>
            <span className="text-red">abgelaufen</span>
            <Info
              beschriftung="Was heißt „Frist abgelaufen“?"
              text={"Seit Ablauf der Frist ist eine Nachforderung ausgeschlossen; ein Guthaben schuldet der "
                + "Vermieter weiterhin. Wie eine Abrechnung nach Fristablauf weitergeht, ist noch nicht festgelegt."}
            />
          </>
        ) : (
          <span>noch {anzahl(p.tage_bis_frist)} Tage</span>
        )}
      </p>

      {fehler ? (
        <Hinweis art="fehler" titel="Nicht gespeichert" className="mt-a4">
          {fehler}
        </Hinweis>
      ) : null}


      {/* Was nicht anhaelt, liegt als Benachrichtigung oben rechts ueber der
          Seite und verschiebt nichts (components/benachrichtigungen.tsx):
          was dem Versand fehlt (ADR 0369, #1040) und die Fragen zur
          Abrechnung (ADR 0334, Punkt 5). Bis zum 2026-10-28 je ein Kasten
          ueber den Angaben. Weggeklickt ist sie nur fuer diesen Besuch. */}
      <Benachrichtigungen eintraege={benachrichtigungen} />

      {/* --- Ein Kasten fuer alles Offene ---------------------------------------
          Seit dem 2026-11-04 (Testlauf Abrechnung, Nico: „zu viele
          verschiedene Kästen“, Fassung 1): was das Rechnen anhaelt und die
          Kostenarten ohne geprueften Beleg stehen in EINEM Kasten. Vorher
          waren es drei: der Kasten „Noch N Angaben“, die Karte mit Zeitraum
          und Frist (jetzt die Zeile unter der Ueberschrift) und die Karte
          „Kosten“. Ruhig statt rot: er sagt, was noch fehlt, nicht, dass
          etwas falsch ist. Die Zahl in der Ueberschrift zaehlt nur, was das
          Rechnen anhaelt (`ordnePunkte`, gezaehlt, nicht gerechnet); die
          Kostenarten darunter halten nichts an. Regel in
          components/__tests__/ein-kasten.test.ts. */}
      {p.hindernisse.length > 0 ? (
      <Hinweis art="neutral" ohneZeichen className="mt-a4">
        {/* Seit dem 2026-11-09 nur noch die Fragen, die das Rechnen anhalten.
            Die Fragen zu den Kosten (fehlende Kostenarten, abweichende
            Vorauszahlungen) stehen im Schritt „Kosten“ (components/
            kostenfragen.tsx): hier kamen sie erst unter „Alles da, es kann
            gerechnet werden“ und brachen das Vertrauen (Nico). Ohne
            anhaltende Frage gibt es den Kasten nicht. */}
        <Kopfzeile titel="Fragen" />
        {/* Seit dem 2026-10-04 mit dem Weg zur Behebung je Hindernis
            (components/hinderniswege.tsx). Ohne Befunde - im Nachbau -
            bleibt es bei den Saetzen. */}
        <div className="mt-a2 text-fliess text-text">
          {mitWegen ? (
            <Hinderniswege
              abrechnungId={id}
              befunde={p.befunde}
              texte={p.hindernisse}
              gebuendelt={p.gebuendelt}
              mietverhaeltnisse={p.mietverhaeltnisse}
              zeitraumBis={p.zeitraum_bis}
              onErledigt={async () => setP(await api().abrechnungPruefungLaden(id))}
            />
          ) : (
            <ul className="list-disc pl-a4">
              {p.hindernisse.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      </Hinweis>
      ) : null}

      {/* --- Zur Kenntnis ------------------------------------------------------
          Seit dem 2026-10-28 unter den Angaben statt darueber: ueber ihnen
          steht nur noch, was das Rechnen anhaelt (Testlauf Abrechnung,
          Notizen 1 und 3). Was gerechnet wird, aber nachzusehen ist, und
          Zeilen, die nicht eingehen (ADR 0259). Der Server schickte beides schon; bis zum
          2026-10-04 zeigte es keine Seite, und der Vermieter gab ab, ohne
          etwa von doppelt zaehlenden Heizkosten zu wissen. */}
      {/* Seit dem 2026-11-04 ohne die Karte „Mietverhältnisse“ und ohne die
          Zeile zum Stand darunter (Nico: „Nimm das ganze Ding einfach
          raus“): die Karte war eine Uebersicht ohne Weg, die Zeile sagte, was
          die Ueberschrift des Kastens schon sagt. Ein Mietverhaeltnis fehlt
          weiter als Hindernis (`kein_mietverhaeltnis`); die abweichende
          Vorauszahlung steht im Kasten oben. */}
      {auskuenfte.length + (p.ausgelassen?.length ?? 0) > 0 ? (
        /* Diese Hinweise halten nichts an: zur Kenntnis, jeder mit seinem
           Weg (ADR 0307, Stufe 3). Bis zum 2026-10-06 taupe "Bitte
           nachsehen", wie etwas, das zu pruefen waere. Seit dem 2026-10-12
           „Zur Kenntnis“ statt „Gut zu wissen“, je Punkt durch eine Linie
           getrennt (#987). */
        <Hinweis art="neutral" titel="Zur Kenntnis" className="mt-a6">
          <ul className="flex flex-col divide-y divide-beige-32">
            {auskuenfte.map((h, i) => (
              <li key={`h${i}`} className="py-a2 first:pt-0 last:pb-0">
                {/* Der kurze Satz aus dem Katalog (ADR 0334; Lasse in #987),
                    nicht der lange, den der Server noch schickt. */}
                {h.art === "vorauszahlung_angenommen"
                  ? satzZu("vorauszahlung_angenommen", {})
                  : h.art === "belege_ungeprueft" ? null : h.meldung}{" "}
                {/* Eine alte Abrechnung ist keine Rechnung: sie wird auf ihrer
                    Pruefseite uebernommen (ADR 0304, Issue #720/#757), wie
                    der Verweis aus der Umlagepraxis. */}
                {/* Je Rechnung, die noch zu pruefen ist, ein Verweis (ADR 0315,
                    #845). Gerechnet wird ohne sie; Nico am 2026-10-07: nur
                    der Verweis, keine Wahl je Rechnung. */}
                {/* Im Messdienst (ADR 0376, #1066): im Zweifel diese Zeile
                    waehlen, eine doch umgelegte zuruecknehmen. */}
                {h.art === "im_messdienst_zweifel" || h.art === "im_messdienst_doch_umgelegt" ? (
                  <>
                    <MessdienstKnopf positionId={h.position_id} kennung={h.art} onErledigt={async () => setP(await api().abrechnungPruefungLaden(id))} />{" "}
                  </>
                ) : null}
                {h.art === "belege_ungeprueft" ? (
                  <UngeprueftZeile belege={h.belege} meldung={h.meldung} objektId={objektId} />
                ) : h.art === "verbrauch_nach_tagen" || h.art === "hauptzaehler_abweichung" ? (
                  /* Die Mengen liegen am Objekt, nicht an einer Rechnung
                     (ADR 0289, Issue #710). */
                  <Textverweis rueckziel="hier" href={`/objekte/${encodeURIComponent(id.split(":")[0] ?? "")}/verbrauchsmengen/${encodeURIComponent(id.split(":")[1] ?? "")}`} className="text-klein">Wassermengen ändern</Textverweis>
                ) : h.art === "alte_abrechnung_nicht_uebernommen" ? (
                  /* Mit Rueckweg wie die Wassermengen (ADR 0373, #1041): die
                     Liste in docs/oberflaeche/umwege.md fuehrt diesen und die
                     Rechnungen hier als „rückweg“; bis zum 2026-10-22 fehlte er
                     (Nachpruefung von #1041 an localhost:3000). */
                  <Textverweis rueckziel="hier" href="/einrichtung/upload/abrechnung/pruefen" className="text-klein">Abrechnung übernehmen</Textverweis>
                ) : h.art === "umlagevereinbarung_unbekannt" ? (
                  /* Je Mietverhaeltnis der Weg zum Feld „Umlage laut Vertrag“
                     (ADR 0433, #1394), mit Rueckweg hierher. */
                  <ul className="mt-a1 flex flex-col gap-a1">
                    {h.mietverhaeltnisse.map((mv) => {
                      const m = p.mietverhaeltnisse.find((x) => x.id === mv);
                      return (
                        <li key={mv} className="text-klein">
                          <Textverweis rueckziel="hier" href={`/objekte/${encodeURIComponent(objektId)}/mietverhaeltnisse?mv=${encodeURIComponent(mv)}`} className="text-klein">
                            {m ? `${m.einheit_bezeichnung}, ${m.bezeichnung}` : UMLAGE_EINTRAGEN}
                          </Textverweis>
                        </li>
                      );
                    })}
                  </ul>
                ) : h.beleg_id ? (
                  <Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(h.beleg_id)}`} className="text-klein">Rechnung öffnen</Textverweis>
                ) : null}
              </li>
            ))}
            {(p.ausgelassen ?? []).map((a) => (
              <li key={a.position_id} className="py-a2 first:pt-0 last:pb-0">
                {/* Eine Kostenzeile im Posten der Messdienstabrechnung: der
                    Satz des Servers und der Knopf dazu (ADR 0372, Punkt 7;
                    #1066). Sonst der Satz aus ADR 0259. */}
                {a.grund === "im_messdienst_enthalten" ? (
                  <>
                    {a.satz}{" "}
                    <MessdienstKnopf positionId={a.position_id} kennung="im_messdienst_enthalten" gewaehlt={a.gewaehlt_am !== null} onErledigt={async () => setP(await api().abrechnungPruefungLaden(id))} />{" "}
                  </>
                ) : (
                  <>
                    {kostenart(a.kostenart_code)?.bezeichnung ?? a.kostenart_code} ({betragEur(a.betrag_cent)},{" "}
                    {datum(a.leistungszeitraum_von)} – {datum(a.leistungszeitraum_bis)}) geht nicht in die Abrechnung
                    ein: dieselben Kosten trägt schon die Messdienstabrechnung.{" "}
                  </>
                )}
                <Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(a.beleg_id)}`} className="text-klein">Rechnung öffnen</Textverweis>
              </li>
            ))}
          </ul>
        </Hinweis>
      ) : null}

    </>
  );
}

/* Die Ueberschrift einer Gruppe im Kasten, klein, mit Info-Knopf. */
function Kopfzeile({ titel, info }: { titel: string; info?: string }) {
  return (
    <div className="flex items-center gap-a2">
      <p className="text-fliess font-medium text-text">{titel}</p>
      {info ? <Info beschriftung={`Was bedeutet ${titel}?`} text={info} /> : null}
    </div>
  );
}

/* Die ungeprueften Rechnungen unter „Zur Kenntnis“ als eine Zeile (Nico,
   2026-11-12: „sehr viel Infotext“): wie viele, warum im Infoknopf, ein
   Knopf zur Sammelpruefung des Objekts, die einzelnen erst auf
   „Anzeigen“. Bis dahin stand der lange Satz des Servers und darunter jede
   Rechnung als eigene Zeile. */
function UngeprueftZeile({ belege, meldung, objektId }: {
  belege: import("@/lib/vertrag").ZuPruefenderBeleg[];
  meldung: string;
  objektId: string;
}) {
  const [offen, setOffen] = useState(false);
  const liste = useId();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-a3 gap-y-a2">
        <span>
          {nochNichtGeprueft(belege.length)}{" "}
          <Info beschriftung="Was heißt „noch nicht geprüft“?" text={meldung} />
        </span>
        <Verweisknopf href={rechnungenPruefenPfad(objektId)} rueckziel="hier" groesse="klein">Prüfen</Verweisknopf>
      </div>
      <Textknopf kompakt className="text-klein" aria-expanded={offen} aria-controls={liste} aria-label={offen ? "Rechnungen ausblenden" : "Rechnungen anzeigen"} onClick={() => setOffen((o) => !o)}>
        {offen ? "Ausblenden" : "Anzeigen"}
      </Textknopf>
      {offen ? (
        <ul id={liste} className="mt-a1 flex flex-col gap-a1">
          {belege.map((b) => (
            <li key={b.beleg_id} className="text-klein zahlen">
              {/* Ohne Objekt mit Zusatz (#1406): sie steht im Hinweis
                  jedes Objekts, gehoert aber noch zu keinem. */}
              <Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(b.beleg_id)}`} className="text-klein">{ungeprueftTeile(b).name}</Textverweis>
              {ungeprueftTeile(b).rest ? ` · ${ungeprueftTeile(b).rest}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
