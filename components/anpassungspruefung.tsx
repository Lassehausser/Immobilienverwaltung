"use client";

import { useEffect, useState } from "react";
import { Karte, Abschnitt, Hinweis } from "./schale";
import { Knopf } from "./knopf";
import { useArtAendern } from "./artwahl";
import { Radio, Radiogruppe } from "./auswahl";
import { Befundzeile, Blattansicht, useBlatt } from "./blattpruefer";
import { ANGABEN, Anpassungsangabe, ERHOEHUNG_GERECHNET, angabezustand, anpassungsrahmen } from "./anpassungsangabe";
import {
  api,
  ApiFehler,
  ANLASS_TEXT,
  type Anpassungsangaben,
  type Anpassungskandidat,
  type Anpassungsvorschlag,
  type Beleg,
  type Objekt,
  type Ohnekandidat,
} from "@/app/anbindung";
import { betrag, betragEur, centAus, datum } from "@/app/anbindung/format";
import { hinweisartVon } from "@/app/anbindung/meldung";
import { KNOPF_AB_BRIEFDATUM } from "@/lib/meldungen";
import { SCHREIBENMERKMAL_TEXT } from "@/app/texte/schreibenmerkmal";

/* ===========================================================================
   Der Bildschirm zu einem gelesenen Anpassungsschreiben (ADR 0119, Issue #155).

   Dieselbe Form wie der Pruefbildschirm des Vertrags (ADR 0117): links das
   Blatt, rechts was gelesen wurde - nur ist hier nichts abzutippen. Das
   Schreiben nennt neue Betraege und einen Stichtag; die eine Entscheidung
   des Vermieters ist, zu welchem Mietverhaeltnis es gehoert. Die Zuordnung
   schlaegt vor und entscheidet nie: vorausgewaehlt ist nur der einzige
   beidseitige Treffer, sonst nichts - vorausgewaehlt heisst in der Praxis
   bestaetigt.

   Die Abweichung je Kandidat ist die Gegenprobe: der auf dem Blatt genannte
   bisherige Betrag gegen den gespeicherten. Steht dort etwas anderes als
   null Euro, stimmt etwas nicht - verlesen, veraltet oder das falsche
   Mietverhaeltnis - und das steht an der Zeile.

   Seit dem 2026-10-23 (#1177, Punkt 2) mit Rahmen auf dem Blatt und nach
   Regel 9: jede Angabe einmal, klar gelesen mit Haken und Stift, unsicher
   mit „prüfen“ (`Anpassungsangabe`). Bis dahin stand sie ohne Fundstelle
   als Liste und darunter ein zweites Mal als Feld.

   Seit ADR 0226 (Issue #469): zugeordnet wird ueber drei Zeichen - Anschrift,
   Empfaenger, Datum -, und der Satz dazu kommt vom Server. Ein Schreiben ohne
   Objekt wird in allen Objekten gesucht, statt abgewiesen zu werden. "Gilt
   ab" und die neuen Betraege lassen sich vor dem Anwenden aendern; fehlt eines
   davon im Schreiben, wird es abgefragt. Einen Knopf "ohne Stufe erledigen"
   gibt es absichtlich nicht (Lasse, Festlegung 16: Schreiben ohne Wirkung
   kommen von selbst ins Archiv, #495).
   =========================================================================== */

function hausZu(objekte: Objekt[], mietverhaeltnisId: string): Objekt | null {
  return objekte.find((o) => o.einheiten.some((e) => e.mietverhaeltnisse.some((mv) => mv.id === mietverhaeltnisId))) ?? null;
}

/* Die drei Betraege als Felder, mit dem Schluessel, unter dem der Server den
   geaenderten Betrag nimmt. */
const BETRAEGE = [
  { feld: "kaltmiete_cent", angabe: "kaltmiete_neu_cent", beschriftung: "Kaltmiete je Monat" },
  { feld: "vorauszahlung_betriebskosten_cent", angabe: "vorauszahlung_betriebskosten_neu_cent", beschriftung: "Vorauszahlung Betriebskosten" },
  { feld: "vorauszahlung_heizkosten_cent", angabe: "vorauszahlung_heizkosten_neu_cent", beschriftung: "Vorauszahlung Heizkosten" },
] as const;

/* Was beim Anwenden mitgeht (ADR 0226, Festlegung 11). Nur, was vom Blatt
   abweicht oder dort fehlt: ein Feld, das nicht mitgeht, heisst am Server
   "der gelesene gilt". Ein geleertes Feld, das einen gelesenen Betrag hatte,
   geht als null mit - dieser Betrag bleibt dann, wie er ist. Die Oberflaeche
   rechnet dabei nichts, sie liest nur die Felder ab. */
export function anwendungsangaben(
  v: Pick<Anpassungsvorschlag, "gilt_ab" | "neu">,
  eingabe: { gilt_ab: string; betraege: Record<string, string> },
): Anpassungsangaben {
  const angaben: Anpassungsangaben = {};
  if (eingabe.gilt_ab !== (v.gilt_ab ?? "")) angaben.gilt_ab = eingabe.gilt_ab || null;
  for (const b of BETRAEGE) {
    const text = (eingabe.betraege[b.feld] ?? "").trim();
    const gelesen = v.neu[b.feld];
    const cent = text === "" ? null : centAus(text);
    if (cent !== gelesen) angaben[b.angabe] = cent;
  }
  return angaben;
}

/* Was die Gegenprobe an einer Zeile sagt. Kein Urteil, nur die zwei Zahlen. */
function gegenprobe(k: Anpassungskandidat, altLautBlatt: number | null): string {
  const g = k.gespeichert.kaltmiete_cent;
  const a = k.abweichung.kaltmiete_cent;
  if (altLautBlatt === null) return "Das Schreiben nennt keinen bisherigen Betrag — kein Vergleich möglich.";
  if (g === null || a === null) return `Laut Schreiben bisher ${betragEur(altLautBlatt)}; zum Stichtag ist hier keine Kaltmiete gespeichert.`;
  if (a === 0) return `Laut Schreiben bisher ${betragEur(altLautBlatt)} — stimmt mit der gespeicherten Kaltmiete überein.`;
  return `Laut Schreiben bisher ${betragEur(altLautBlatt)}, gespeichert ${betragEur(g)} — das weicht um ${betragEur(Math.abs(a))} ab. Verlesen, veraltet oder das falsche Mietverhältnis.`;
}

function Betragszeile({ beschriftung, alt, neu }: { beschriftung: string; alt: number | null; neu: number | null }) {
  if (neu === null && alt === null) return null;
  return (
    <div className="flex items-baseline justify-between gap-a3 py-a2 border-t border-beige-32 first:border-t-0">
      <span className="text-klein text-text/60">{beschriftung}</span>
      <span className="zahlen text-right">
        {alt !== null ? <span className="text-text/60">{betragEur(alt)} → </span> : null}
        {neu !== null ? betragEur(neu) : "—"}
      </span>
    </div>
  );
}

export function Anpassungspruefung({
  beleg,
  objekte,
  onAngewendet,
}: {
  beleg: Beleg;
  objekte: Objekt[];
  onAngewendet: () => Promise<void> | void;
}) {
  const [vorschlag, setVorschlag] = useState<Anpassungsvorschlag | null>(null);
  /* Die Art des Kastens nach der Kennung der Absage (ADR 0334, Punkt 2;
     #983): „schon angewendet“ und „schon erledigt“ sind zur Kenntnis und
     stehen neutral, nicht rot. Ohne Kennung bleibt es rot. */
  const [fehlerart, setFehlerart] = useState<"neutral" | "pruefen" | "erfolg" | "fehler">("fehler");
  const [fehler, setFehler] = useState<string | null>(null);
  const [gewaehlt, setGewaehlt] = useState<string>("");
  /* "Gilt ab" und die neuen Betraege, vorbelegt aus dem Schreiben. Danach
     gehoeren sie dem Vermieter (Festlegung 11). */
  const [giltAb, setGiltAb] = useState("");
  /* „Ab Briefdatum“ gewaehlt (#905): geht mit, solange das Datum das des
     Schreibens ist. Wer danach ein anderes tippt, antwortet mit einem Datum. */
  const [abBriefdatum, setAbBriefdatum] = useState(false);
  const [betraege, setBetraege] = useState<Record<string, string>>({});
  /* Eine Absage des Servers, die an einem Feld haengt (422 am Feld `gilt_ab`). */
  const [feldfehler, setFeldfehler] = useState<{ feld: string; text: string } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [angewendet, setAngewendet] = useState<string | null>(null);
  /* Ohne Mietverhaeltnis archiviert (ADR 0227, Punkt 14, Issue #741). */
  const [abgelegt, setAbgelegt] = useState(false);
  const [seite, setSeite] = useState(1);
  const { blatt, blattfehler, neuLaden } = useBlatt(beleg.id, true);
  /* Mit dem Stift geoeffnete Angaben, und welche gerade ihren Rahmen zeigt. */
  const [offen, setOffen] = useState<ReadonlySet<string>>(new Set());
  const [aktiverRahmen, setAktiverRahmen] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    api()
      .anpassungsvorschlag(beleg.id)
      .then((v) => {
        if (!aktiv) return;
        setVorschlag(v);
        setGewaehlt(v.vorauswahl ?? "");
        setGiltAb(v.gilt_ab ?? "");
        setAbBriefdatum(false);
        setBetraege(Object.fromEntries(BETRAEGE.map((b) => [b.feld, v.neu[b.feld] === null ? "" : betrag(v.neu[b.feld])])));
      })
      .catch((f: unknown) => {
        if (!aktiv) return;
        /* Dieselbe Art wie beim Anwenden: eine Kennung, die zur Kenntnis ist,
           steht auch hier neutral (#983). */
        setFehlerart(hinweisartVon(f));
        setFehler(f instanceof ApiFehler ? f.message : "Der Vorschlag konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [beleg.id]);

  /* Was vor dem Anwenden fehlt: ein Datum, wenn das Schreiben keines nennt,
     und ein Betrag, wenn keiner in Euro gelesen ist. Der Server prueft
     dasselbe noch einmal. */
  const fehltDatum = giltAb.trim() === "";
  const fehltBetrag = BETRAEGE.every((b) => (betraege[b.feld] ?? "").trim() === "");

  /* Von Hand gewaehlt (ADR 0227): kein Kandidat, aber ein Mietverhaeltnis
     aus dem Objekt des Schreibens. Der Server nimmt es nur mit `von_hand`. */
  const handwahl = vorschlag && vorschlag.kandidaten.length === 0 ? vorschlag.von_hand ?? null : null;
  /* Woran es scheitert, mit beiden Werten je Merkmal (Issue #741, #855).
     Der naechstliegende Kandidat wird hervorgehoben, nie vorausgewaehlt
     (ADR 0294, Punkt 3). */
  const ohne = vorschlag && vorschlag.kandidaten.length === 0 ? vorschlag.ohne_kandidat ?? null : null;
  const naechstes = ohne?.mietverhaeltnis.antwort === "nicht_sicher" ? ohne.mietverhaeltnis.kandidat : null;
  const vonHand = handwahl !== null && handwahl.mietverhaeltnisse.some((m) => m.mietverhaeltnis_id === gewaehlt);
  /* Aendern laesst sich, was noch angewendet werden kann, und erst, wenn es
     ein Mietverhaeltnis dafuer gibt; sonst stehen die Angaben nur da. */
  const bearbeitbar = vorschlag !== null && !beleg.vom_nutzer_geprueft && !angewendet && !abgelegt
    && (vorschlag.kandidaten.length > 0 || vonHand);

  async function anwenden() {
    if (!gewaehlt || !vorschlag || fehltDatum || fehltBetrag) return;
    setLaeuft(true);
    setFehler(null);
    setFeldfehler(null);
    try {
      await api().anpassungAnwenden(beleg.id, gewaehlt, {
        ...anwendungsangaben(vorschlag, { gilt_ab: giltAb.trim(), betraege }),
        ...(abBriefdatum && vorschlag.ab_briefdatum && giltAb.trim() === vorschlag.schreiben_datum ? { gilt_ab_briefdatum: true } : {}),
        ...(vonHand ? { von_hand: true } : {}),
      });
      setAngewendet(gewaehlt);
      await onAngewendet();
    } catch (f) {
      /* Die Absagen aus ADR 0226 tragen einen Satz, der sagt, was los ist:
         schon angewendet oder ohne Stufe erledigt (409 `bereits_bestaetigt`),
         kein Betrag oder nichts zu aendern, auch nach einem gescheiterten
         Eintragen (409 `zustand_unmoeglich`). Ein fehlendes oder unpassendes
         "gilt ab" steht am Feld. */
      if (f instanceof ApiFehler && f.code === "rumpf_ungueltig" && f.feld === "gilt_ab") setFeldfehler({ feld: "gilt_ab", text: f.message });
      else {
        setFehlerart(hinweisartVon(f));
        setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
      }
    } finally {
      setLaeuft(false);
    }
  }

  /* Ohne Mietverhaeltnis und ohne Stufe unter dem Objekt archivieren
     (ADR 0227, Punkt 14, Issue #741). Kein allgemeiner Knopf "ohne Stufe
     erledigen" (ADR 0226, Festlegung 16): er steht nur, wenn kein
     Mietverhaeltnis passt. Steht kein Objekt fest, sagt der Server es mit
     einem Satz. */
  async function archivieren() {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().anpassungAnwenden(beleg.id, null, { ohne_stufe: true });
      setAbgelegt(true);
      await onAngewendet();
    } catch (f) {
      setFehlerart(hinweisartVon(f));
      setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
    } finally {
      setLaeuft(false);
    }
  }

  /* „Art ändern“ in der Karte selbst (ADR 0483): ein Preisschreiben des
     Versorgers, als Mietanpassung gelesen, ist hier umzuordnen oder nur
     abzulegen, auf der Seite des Dokuments wie in der Rechnungsmaske. */
  const artAendern = useArtAendern(beleg, onAngewendet, { aktiv: !angewendet && !abgelegt });

  return (
    <Karte className="mt-a5">
      {artAendern.knopf ? (
        <div className="mb-a3 flex flex-wrap justify-end gap-x-a5">{artAendern.knopf}</div>
      ) : null}
      {artAendern.wahl ? <div className="mb-a4">{artAendern.wahl}</div> : null}
      {fehler ? (
        /* Ohne Titel "Mietanpassung": der Satz des Servers sagt, was los ist
           (ADR 0307). */
        <Hinweis art={fehlerart} className="mb-a4">
          {fehler}
        </Hinweis>
      ) : null}

      {abgelegt ? (
        <Hinweis art="erfolg" titel="Archiviert" className="mb-a4">
          Das Schreiben steht unter seinem Objekt im Archiv, als von Ihnen archiviert. Eine Mietstufe ist daraus nicht geworden.
        </Hinweis>
      ) : beleg.vom_nutzer_geprueft || angewendet ? (
        /* „Übernommen“ wie ueberall sonst (AGENTS.md, Regel 9), und ohne die
           Frage nach der Zustimmung: sie gilt als erteilt (ADR 0407; Lasse,
           2026-10-20). */
        <Hinweis art="erfolg" titel="Übernommen" className="mb-a4">
          {giltAb ? <>Die neue Miete gilt ab dem {datum(giltAb)}.</> : <>Aus diesem Schreiben ist eine Mietstufe geworden.</>}
        </Hinweis>
      ) : null}

      {!vorschlag && !fehler ? <p className="text-klein text-text/60">Das Schreiben wird gelesen …</p> : null}

      {vorschlag ? (
        /* Halbe-halbe statt 7:6 wie auf der Pruefseite: diese Karte steht in
           der Anwendung mit ihrer schmalen Inhaltsbreite, nicht auf einer
           breiten Pruefseite. Bei 7:6 blieben den Feldern rechts 200px, und
           "Mieterhoehung auf die ortsuebliche Vergleichsmiete" brach in drei
           Zeilen um. Es gibt hier nichts abzutippen, das Blatt darf enger
           sein. */
        <div className="pruefraster grid gap-a5 tablet:grid-cols-2">
          <div className="tablet:sticky tablet:top-a4 self-start">
            <Blattansicht
              ansicht={blatt}
              fehler={blattfehler}
              rahmen={anpassungsrahmen(vorschlag.felder)}
              aktiv={aktiverRahmen}
              onAktiv={setAktiverRahmen}
              seite={seite}
              onSeite={setSeite}
              dokument="des Schreibens"
              /* Solange gelesen wird: der Balken ueber dem Blatt (Nico 2026-10-16). */
              liest={beleg.liest_gerade === true}
              onNeuLaden={neuLaden}
            />
          </div>

          <div>
            <Abschnitt titel="Was das Schreiben sagt">
              <p className="text-klein text-text/70">
                {vorschlag.anlass ? ANLASS_TEXT[vorschlag.anlass] : "Anlass nicht erkannt"}
                {vorschlag.schreiben_datum ? <>, Schreiben vom <span className="zahlen">{datum(vorschlag.schreiben_datum)}</span></> : null}
                {vorschlag.erhoehung_cent !== null ? <>, Erhöhung um <span className="zahlen">{betragEur(vorschlag.erhoehung_cent)}</span></> : null}
                {/* Steht kein Betrag auf dem Blatt, die Differenz des Servers,
                    als gerechnet kenntlich (ADR 0437, #1422). */}
                {vorschlag.erhoehung_cent === null && vorschlag.erhoehung_gerechnet_cent != null ? (
                  <>, Erhöhung um <span className="zahlen">{betragEur(vorschlag.erhoehung_gerechnet_cent)}</span>, {ERHOEHUNG_GERECHNET}</>
                ) : null}
                .
              </p>
              {bearbeitbar ? (
                /* Jede Angabe einmal, nach Regel 9 (#1177, Punkt 2). Fehlt
                   Datum oder Betrag im Schreiben, ist das Feld leer und
                   Pflicht (ADR 0226, Festlegung 11). */
                <div className="mt-a2">
                  {/* Der Kasten oben wie in der Rechnungsmaske (#1375, ADR
                      0409): ist eine Angabe zu pruefen, die Aufforderung,
                      sonst „Klar gelesen“. Was gerade geaendert wird, zaehlt
                      nicht mehr als gelesen. */}
                  {(() => {
                    const zustaende = ANGABEN.map((a) => {
                      const datumsangabe = a.form === "gilt_ab";
                      const geladen = datumsangabe ? vorschlag.gilt_ab ?? "" : vorschlag.neu[a.form] === null ? "" : betrag(vorschlag.neu[a.form]);
                      const text = datumsangabe ? giltAb : betraege[a.form] ?? "";
                      const pflicht = datumsangabe || (a.lesung === "kaltmiete_neu" && vorschlag.betrag_fehlt);
                      /* Eine leere Pflichtangabe ist offen, auch wenn das
                         Schreiben sie nicht nennt (Pruefung zu #1375). */
                      return pflicht && text.trim() === "" ? "pruefen" : angabezustand(vorschlag.felder?.[a.lesung], text, geladen);
                    });
                    return zustaende.includes("pruefen") || feldfehler !== null ? (
                      <Hinweis art="pruefen" titel="Prüfen Sie die markierten Angaben." className="mb-a3" />
                    ) : zustaende.every((z) => z === "klar" || z === "nicht_genannt") && zustaende.includes("klar") ? (
                      <Hinweis art="erfolg" titel="Klar gelesen" className="mb-a3" />
                    ) : null;
                  })()}
                  {ANGABEN.map((a) => {
                    const datumsangabe = a.form === "gilt_ab";
                    const geladen = datumsangabe ? vorschlag.gilt_ab ?? "" : vorschlag.neu[a.form] === null ? "" : betrag(vorschlag.neu[a.form]);
                    const text = datumsangabe ? giltAb : betraege[a.form] ?? "";
                    return (
                      <div key={a.form}>
                        <Anpassungsangabe
                          beschriftung={a.beschriftung}
                          art={a.art}
                          text={text}
                          geladen={geladen}
                          feld={vorschlag.felder?.[a.lesung]}
                          offen={offen.has(a.form)}
                          onOeffnen={() => setOffen((o) => new Set(o).add(a.form))}
                          onText={(t) => {
                            if (datumsangabe) {
                              setGiltAb(t);
                              setAbBriefdatum(false);
                              setFeldfehler(null);
                            } else setBetraege((x) => ({ ...x, [a.form]: t }));
                          }}
                          pflicht={datumsangabe || (a.lesung === "kaltmiete_neu" && vorschlag.betrag_fehlt)}
                          bisherCent={datumsangabe ? null : vorschlag.alt_laut_blatt[a.form]}
                          hilfe={a.lesung === "kaltmiete_neu" && vorschlag.betrag_fehlt ? "Kein Betrag in Euro gelesen. Bitte eintragen." : undefined}
                          fehler={datumsangabe && feldfehler?.feld === "gilt_ab" ? feldfehler.text : undefined}
                          aktiv={aktiverRahmen === a.lesung}
                          onAktiv={(an) => setAktiverRahmen(an ? a.lesung : null)}
                        />
                        {datumsangabe && vorschlag.gilt_ab === null && vorschlag.frage_satz ? (
                          /* Die Frage des Servers („Seit wann?“, „Ab wann?“),
                             bei „Seit wann?“ mit „Ab Briefdatum“ und dem
                             Datum des Schreibens klein darunter; nie bei
                             „Ab wann?“ (ADR 0392, Punkt 7; #905). */
                          <div className="mt-a1">
                            <p className="text-klein text-text/60">{vorschlag.frage_satz}</p>
                            {vorschlag.ab_briefdatum && vorschlag.frage === "seit_wann" && vorschlag.schreiben_datum ? (
                              <div className="mt-a2">
                                <Knopf groesse="klein" art="sekundaer" onClick={() => {
                                  setGiltAb(vorschlag.schreiben_datum!);
                                  setAbBriefdatum(true);
                                  setFeldfehler(null);
                                }}>
                                  {KNOPF_AB_BRIEFDATUM}
                                </Knopf>
                                <p className="mt-a1 text-klein text-text/60 zahlen">{datum(vorschlag.schreiben_datum)}</p>
                              </div>
                            ) : null}
                          </div>
                        ) : datumsangabe && vorschlag.gilt_ab === null ? (
                          <p className="mt-a1 text-klein text-text/60">Das Schreiben nennt keinen Stichtag.</p>
                        ) : datumsangabe && vorschlag.stichtag_aus_schreiben && vorschlag.stichtag_satz ? (
                          <p className="mt-a1 text-klein text-text/60">{vorschlag.stichtag_satz}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <>
                  <dl className="mt-a2 grid gap-a2 text-fliess">
                    <div className="flex items-baseline justify-between gap-a3">
                      <dt className="text-klein text-text/60">Gilt ab</dt>
                      <dd className="zahlen">{vorschlag.gilt_ab ? datum(vorschlag.gilt_ab) : "nicht genannt"}</dd>
                    </div>
                  </dl>
                  <div className="mt-a3">
                    <Betragszeile beschriftung="Kaltmiete je Monat" alt={vorschlag.alt_laut_blatt.kaltmiete_cent} neu={vorschlag.neu.kaltmiete_cent} />
                    <Betragszeile beschriftung="Vorauszahlung Betriebskosten" alt={vorschlag.alt_laut_blatt.vorauszahlung_betriebskosten_cent} neu={vorschlag.neu.vorauszahlung_betriebskosten_cent} />
                    <Betragszeile beschriftung="Vorauszahlung Heizkosten" alt={vorschlag.alt_laut_blatt.vorauszahlung_heizkosten_cent} neu={vorschlag.neu.vorauszahlung_heizkosten_cent} />
                  </div>
                </>
              )}
              {/* Kein Info-Knopf: der Satz beschreibt die Lage dieses
                  Schreibens, keinen Begriff. Er steht nur, wenn er gilt. */}
              {vorschlag.nur_bestaetigung ? (
                <p className="mt-a3 text-klein text-text/60">
                  Das Schreiben bestätigt die geltende Miete, ohne sie zu erhöhen.
                </p>
              ) : null}
              {vorschlag.befunde.length > 0 ? (
                <div className="mt-a3 flex flex-col gap-a2">
                  {vorschlag.befunde.map((b, i) => <Befundzeile key={i} b={b} />)}
                </div>
              ) : null}
            </Abschnitt>

            {!beleg.vom_nutzer_geprueft && !angewendet && !abgelegt ? (
              <>
                <Abschnitt titel="Zu welchem Mietverhältnis?" className="mt-a4">
                  {vorschlag.kandidaten.length === 0 ? (
                    /* Keine Sackgasse mehr (Issue #741, Lasse am 2026-10-05:
                       "lieber nachfragen als still uebergehen"): die Regel in
                       einem Satz und die beiden Auswege des Servers. Welcher
                       Wert nicht passt, nennt der Satz erst, wenn der Server
                       ihn mitschickt. */
                    <>
                      <KeinMietverhaeltnis ohne={ohne} mitHandwahl={handwahl !== null} />
                      {handwahl ? (
                        <Radiogruppe beschriftung="Von Hand zuordnen" rahmen spalten={1} className="mt-a3">
                          {handwahl.mietverhaeltnisse.map((m) => (
                            <Radio
                              key={m.mietverhaeltnis_id}
                              name={`anpassung-hand-${beleg.id}`}
                              wert={m.mietverhaeltnis_id}
                              gewaehlt={gewaehlt}
                              rahmen
                              onWaehlen={setGewaehlt}
                              titel={`${m.mieter.join(", ") || "Ohne Namen"} — ${m.einheit}`}
                              hilfe={`${m.mietverhaeltnis_id === naechstes ? "Liegt am nächsten. " : ""}${m.beginn ? `Seit ${datum(m.beginn)}` : "Ohne Beginn"}${m.ende ? `, bis ${datum(m.ende)}` : ""}.${
                                m.gespeichert.kaltmiete_cent !== null ? ` Kaltmiete ${betragEur(m.gespeichert.kaltmiete_cent)}.` : ""}`}
                            />
                          ))}
                        </Radiogruppe>
                      ) : null}
                    </>
                  ) : (
                    <Radiogruppe
                      beschriftung="Das Schreiben gehört zu"
                      hilfe={vorschlag.vorauswahl ? "Vorausgewählt, weil Anschrift, Empfänger und Datum nur zu diesem Mietverhältnis passen." : "Nichts ist vorausgewählt. Wählen Sie selbst."}
                      rahmen
                      spalten={1}
                    >
                      {vorschlag.kandidaten.map((k) => {
                        const h = objekte.find((o) => o.id === k.objekt_id) ?? hausZu(objekte, k.mietverhaeltnis_id);
                        return (
                          <Radio
                            key={k.mietverhaeltnis_id}
                            name={`anpassung-${beleg.id}`}
                            wert={k.mietverhaeltnis_id}
                            gewaehlt={gewaehlt}
                            rahmen
                            onWaehlen={setGewaehlt}
                            /* Der Titel bricht nie um (auswahl.tsx); mit dem
                               Objekt darin war er fuer die Spalte neben dem
                               Blatt zu lang und schob die Gruppe ueber den
                               Rand. Das Objekt steht deshalb darunter. */
                            titel={`${k.nachname} — ${k.einheit}`}
                            hilfe={`${h ? `${h.bezeichnung}. ` : ""}${k.satz} ${k.aendert_nichts
                              ? "Die Miete gilt dort schon so. Anwenden ändert nur etwas mit einem anderen Datum oder Betrag."
                              : gegenprobe(k, vorschlag.alt_laut_blatt.kaltmiete_cent)}`}
                          />
                        );
                      })}
                    </Radiogruppe>
                  )}
                </Abschnitt>

                <div className="mt-a4 flex flex-wrap justify-end gap-a2">
                  {/* Steht kein Objekt fest, lehnt der Server das Archivieren ab;
                      warum, sagt `objekt_satz` schon vorher (#855). */}
                  {vorschlag.kandidaten.length === 0 && ohne?.objekt_id === null && ohne.objekt_satz ? (
                    <p className="basis-full text-right text-klein text-text/70">{ohne.objekt_satz}</p>
                  ) : null}
                  {vorschlag.kandidaten.length === 0 ? (
                    <Knopf onClick={archivieren} disabled={laeuft}>
                      Archivieren
                    </Knopf>
                  ) : null}
                  <Knopf art="primaer" onClick={anwenden} disabled={!gewaehlt || laeuft || fehltDatum || fehltBetrag}>
                    {laeuft ? "Wird angewendet …" : "Anpassung anwenden"}
                  </Knopf>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </Karte>
  );
}

/* Datum und Mietende kommen als JJJJ-MM-TT. */
const merkmalWert = (feld: string, w: string) => (feld === "datum" || feld === "ende" ? datum(w) : w);

/* Der Kasten, wenn kein Mietverhaeltnis passt (Issue #741, #855). Schickt der
   Server die Abweichungen mit, stehen nur sie da, je Merkmal beide Werte,
   und darunter der Ausweg. Sein langer Satz sagte dasselbe noch einmal und
   dazu, was am naechsten liegt; das steht schon an der Auswahl darunter
   ("Liegt am nächsten"). Zu lang (Nico, 2026-10-21). Ohne Abweichungen
   (gleich nahe Kandidaten, alter Server) bleibt der Satz. */
export function KeinMietverhaeltnis({ ohne, mitHandwahl }: { ohne: Ohnekandidat | null; mitHandwahl: boolean }) {
  const abweichungen = ohne?.mietverhaeltnis.abweichungen ?? [];
  const ausweg = mitHandwahl
    ? "Wählen Sie das Mietverhältnis selbst, oder archivieren Sie das Schreiben."
    : "Legen Sie das Mietverhältnis zuerst an, oder archivieren Sie das Schreiben.";
  return (
    <Hinweis art="pruefen" titel="Kein passendes Mietverhältnis gefunden">
      {abweichungen.length > 0 ? (
        <>
          <ul className="flex flex-col gap-a1">
            {abweichungen.map((a) => (
              <li key={a.feld}>
                {SCHREIBENMERKMAL_TEXT[a.feld]}: {a.gelesen === "" ? "im Schreiben nicht gelesen" : <>im Schreiben „{merkmalWert(a.feld, a.gelesen)}“</>},{" "}
                {a.bestand === "" ? "nichts eingetragen" : <>eingetragen „{merkmalWert(a.feld, a.bestand)}“</>}
              </li>
            ))}
          </ul>
          <p className="mt-a2">{ausweg}</p>
        </>
      ) : (
        <>
          {ohne ? ohne.mietverhaeltnis.satz : "Ein Schreiben gehört zu einem Mietverhältnis, wenn der Empfänger dort Mieter ist und dazu die Anschrift oder das Datum passt. Das trifft hier auf keines zu."}{" "}
          {ausweg}
        </>
      )}
    </Hinweis>
  );
}
