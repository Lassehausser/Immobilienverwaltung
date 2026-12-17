"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Hinweis, Ueberschrift } from "@/components/schale";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { AbrechnungAnMieter, abrechnungFertig } from "@/components/abrechnung-an-mieter";
import {
  api,
  ApiFehler,
  type Abrechnung,
  type Ausgangsliste,
  type Rechenbefund,
} from "@/app/anbindung";
import { datum } from "@/app/anbindung/format";
import { zeichenFlaeche } from "@/components/umsatzliste";
import { VollHaken } from "@/components/icons";
import { ABRECHNUNGEN_FREIGEGEBEN } from "@/app/texte/pruefenseite";
import type { Zahlungskontovorschlag } from "@/lib/vertrag";
import { Bankkontowahl } from "@/components/bankkontowahl";

/* ===========================================================================
   Schritt 4 "Abschluss" des Abrechnungslaufs, Iteration 5.

   Nach Abschnitt 4 des Boards: Dokumente exportieren, selbst versenden und
   Zugang sichern; bei Bedarf den Schritt waehlen, in dem berichtigt wird,
   und danach beim Mieter eine berichtigte Abrechnung erstellen (ADR 0282).
   Kein Storno-Dokument.

   Die Vorschau je Mietverhaeltnis folgt der Liste "Was das Dokument je
   Einheit enthaelt" vom Board, in genau dieser Reihenfolge:
     1 Vermieter und Mieter mit Anschrift
     2 Einheit, Abrechnungszeitraum, Nutzungszeitraum
     3 Gesamtkosten je Kostenart
     4 Verteilerschluessel, genannt und erlaeutert
     5 Anteil dieser Einheit
     6 Abzug der Vorauszahlungen
     7 Ergebnis: Zahlungsaufforderung oder Guthaben
     8 Hinweis auf die Belegeinsicht

   Der Export ist gesperrt, bis jedes Ergebnis freigegeben ist (Regel 8) -
   und danach noch, weil der PDF-Export mit der Anbindung kommt. Beides
   steht am Knopf. Was fehlt, ist markiert und nicht erfunden: Mieternamen
   (Stufe B), Bankverbindung und Zahlungsziel im Dokument.

   Seit dem 2026-09-11 dazu die Einnahmen (ADR 0077, 0093): am Ende der
   Abrechnung sieht der Vermieter je Mietverhaeltnis, was im Zeitraum an
   Miete und Vorauszahlungen zu erwarten war, und hakt ab, dass es so
   eingegangen ist. Die Zahl steht vor dem Haken, sonst waere er eine
   Bestaetigungsabfrage. Was tatsaechlich eingegangen ist, weiss die Software
   ohne Bankanbindung nicht; die Angabe des Vermieters ist die Quelle.

   Seit dem 2026-09-30 im Stil der ersten Schritte (Wunsch des
   Projektinhabers: "viel cleaner"). Oben eine Karte mit dem Stand und dem
   Export, darunter je Mietverhältnis eine Zeile; das Dokument klappt unter
   ihr auf, statt immer in voller Länge dazustehen. Die Einnahmen als Liste
   mit der Summe unten und einem Knopf statt des Häkchens. Die Korrektur
   ganz unten, eine Zeile. Inhalt und Reihenfolge des Dokuments (1 bis 8)
   sind unverändert.

   Seit dem 2026-10-01 kommt die Abrechnung an den Mieter als PDF vom Server
   (ADR 0246, Issue #559): je Mietverhältnis erzeugen, ansehen, freigeben,
   herunterladen, Versand eintragen - in `components/abrechnung-an-mieter.tsx`.
   Die Vorschau am Bildschirm und der gesperrte Export sind entfallen. Die
   Freigabe am PDF hakt auf dem Server auch das Ergebnis im Schritt
   "Bestätigen" ab; die Karte oben zählt deshalb die Fassungen.
   =========================================================================== */

/* Bis zum 2026-11-05 standen unter den Abrechnungen noch „Einnahmen im
   Zeitraum“ mit dem Haken, dass sie eingegangen sind (ADR 0077, ADR 0093),
   und „Etwas berichtigen?“, ein Wegweiser in einen frueheren Schritt
   (ADR 0282). Beides ist weg (Nico): die Einnahmen gehen in die Abrechnung an
   die Mieter nicht ein, und zurueck in einen Schritt fuehrt die Leiste oben
   schon. Wie berichtigt wird, sagt der Info-Knopf der Ueberschrift. */

/* Bis zum 2026-10-15 stand hier der Kasten „Vor der Freigabe nachsehen“
   (laufender Zeitraum, Frist, Kostenarten ohne Rechnung). Er faellt ganz weg
   (Lasse, #1040, Punkt 2; ADR 0369): der Abschluss zeigt nur, was sich dort
   loesen laesst. Der laufende Zeitraum fragt bei der Freigabe nach (#964),
   der 45-Tage-Hinweis steht im Schritt Pruefen, der Hinweis zur Frist kommt
   erst nach der Rechtspruefung in #1065 zurueck. */

/* Die eine Frage nach dem Bankkonto, ueber der Liste (Nico, 2026-11-05),
   seit #1568 als Auswahl in `components/bankkontowahl.tsx`: das gelesene,
   das aus den Profildaten oder ein anderes, mit einem Knopf. */

export default function Abschluss() {
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const [abrechnung, setAbrechnung] = useState<Abrechnung | null>(null);
  const [befund, setBefund] = useState<Rechenbefund | null>(null);
  const [liste, setListe] = useState<Ausgangsliste | null>(null);
  /* Ob der Abrechnungszeitraum noch laeuft, vom Server (`zeitraum_beendet`
     der Pruefung): dann fragt die Freigabe nach (Issue #964). Ohne Antwort
     keine Rueckfrage, der Abschluss bleibt bedienbar. */
  const [zeitraumLaeuft, setZeitraumLaeuft] = useState(false);
  /* Fehlt das Bankkonto, das aus der eigenen Abrechnung gelesene, aus
     derselben Pruefung (ADR 0369, Punkt 4). Einmal ueber der Liste gefragt,
     nicht rot an jeder Zeile und nicht je Mieter: die Mieter eines Hauses
     zahlen alle auf dasselbe Bankkonto (Nico, 2026-11-05). */
  const [kontovorschlag, setKontovorschlag] = useState<Zahlungskontovorschlag | null>(null);
  useEffect(() => {
    let aktiv = true;
    api().abrechnungPruefungLaden(id)
      .then((x) => {
        if (!aktiv) return;
        setZeitraumLaeuft(!x.zeitraum_beendet);
        /* Ohne Bankkonto fuer die Profildaten (`kein_zahlungskonto`), oder
           fuer das Objekt, wenn dessen Mieter laut alter Abrechnung auf ein
           anderes zahlen als das aus den Profildaten (#1568). */
        const v = x.zahlungskonto_vorschlag ?? null;
        setKontovorschlag(v && (v.ziel === "objekt" || (x.ausgangsmaengel ?? []).some((m) => m.art === "kein_zahlungskonto")) ? v : null);
      })
      .catch(() => {});
    return () => { aktiv = false; };
  }, [id]);
  /* Fuer „Per E-Mail“ (#1349): je Mietverhaeltnis der Hauptmieter mit
     Adresse und die Einheit, dazu der Name des Vermieters fuer den Gruss.
     Faellt das Laden aus, fehlt nur dieser Weg im Menue. */
  const [empfaenger, setEmpfaenger] = useState<Map<string, { name: string; email: string | null; einheit: string }>>(new Map());
  const [absender, setAbsender] = useState<string | null>(null);
  useEffect(() => {
    let aktiv = true;
    const objektId = id.split(":")[0] ?? "";
    api().objekteLaden()
      .then((os) => {
        if (!aktiv) return;
        const o = os.find((x) => x.id === objektId);
        const m = new Map<string, { name: string; email: string | null; einheit: string }>();
        for (const e of o?.einheiten ?? []) {
          for (const mv of e.mietverhaeltnisse) {
            m.set(mv.id, {
              name: `${mv.hauptmieter.vorname} ${mv.hauptmieter.nachname}`.trim(),
              email: mv.hauptmieter.email?.trim() || null,
              einheit: e.bezeichnung.trim(),
            });
          }
        }
        setEmpfaenger(m);
      })
      .catch(() => {});
    api().profilLaden()
      .then((p) => { if (aktiv && p) setAbsender(`${p.vorname} ${p.nachname}`.trim() || p.anzeigename.trim() || null); })
      .catch(() => {});
    return () => { aktiv = false; };
  }, [id]);
  const [listenfehler, setListenfehler] = useState<string | null>(null);
  /* Zaehler fuer „Alle neu erzeugen“ (#1194): jede Zeile reagiert auf ein Steigen. */
  const [alleErzeugen, setAlleErzeugen] = useState(0);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Zaehlt die Ladeversuche; "Wiederholen" laedt neu (Gesamtpruefung vom
     2026-10-19: bis dahin half nur, die Seite neu zu laden). */
  const [ladeversuch, setLadeversuch] = useState(0);

  useEffect(() => {
    let aktiv = true;
    Promise.all([api().abrechnungLaden(id), api().abrechnungRechnen(id)])
      .then(([a, r]) => {
        if (!aktiv) return;
        setAbrechnung(a);
        setBefund(r);
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Der Abschluss konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id, ladeversuch]);

  /* Die Fassungen laden für sich: fehlt die Liste, bleibt der Rest der Seite.
     Danach auch die Abrechnung, denn ob sie abgeschlossen ist, sagt der
     Server an ihr (ADR 0283) und nicht die Liste. */
  /* Laden mehrere Zeilen zugleich neu (#1194, „Alle neu erzeugen“), gilt nur
     die zuletzt gestartete Antwort: sonst ueberschriebe eine fruehere, die
     spaeter ankommt, die neuere Liste (Pruefung zu #1194). */
  const ladung = useRef(0);
  async function fassungenLaden() {
    const diese = ++ladung.current;
    try {
      const l = await api().abrechnungsfassungenLaden(id);
      if (diese !== ladung.current) return;
      setListe(l);
      setListenfehler(null);
    } catch (e: unknown) {
      if (diese !== ladung.current) return;
      setListenfehler(e instanceof ApiFehler ? e.message : "Die Abrechnungen an die Mieter konnten nicht geladen werden.");
    }
    try {
      const a = await api().abrechnungLaden(id);
      if (diese === ladung.current) setAbrechnung(a);
    } catch {
      /* Der Stand oben bleibt, wie er war; die Liste darunter ist aktuell. */
    }
  }

  useEffect(() => {
    let aktiv = true;
    api()
      .abrechnungsfassungenLaden(id)
      .then((l) => {
        if (aktiv) setListe(l);
      })
      .catch((e: unknown) => {
        if (aktiv) setListenfehler(e instanceof ApiFehler ? e.message : "Die Abrechnungen an die Mieter konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id]);

  async function neuRechnen() {
    /* Scheitert das, stehen noch die alten Zahlen da; das sagt der Satz
       (Nico, 2026-11-10). Bis dahin blieb es still. */
    const neu = await api().abrechnungRechnen(id).catch(() => null);
    if (neu) {
      setBefund(neu);
      setFehler(null);
    } else setFehler("Die neuen Zahlen ließen sich nicht laden. Was hier steht, ist der vorige Stand.");
  }

  if (fehler && !befund) {
    return (
      <Hinweis
        art="fehler"
        titel="Abschluss nicht geladen"
        aktion={
          <Knopf art="sekundaer" groesse="klein" onClick={() => { setFehler(null); setLadeversuch((n) => n + 1); }}>
            Wiederholen
          </Knopf>
        }
      >
        {fehler}
      </Hinweis>
    );
  }
  if (!befund || !abrechnung) return <p className="text-klein text-text/60">Abschluss wird geladen …</p>;

  const ergebnisse = befund.ok ? befund.abrechnung.jeMietverhaeltnis : [];
  const reihen = new Map((liste?.reihen ?? []).map((r) => [r.mietverhaeltnis_id, r]));
  /* Wie viele Zeilen noch keine fertige Abrechnung haben, nach derselben
     Regel wie die Zeile (`abrechnungFertig`). Nur gezaehlt. */
  const offeneZeilen = ergebnisse.filter((m) => !abrechnungFertig(reihen.get(m.mietverhaeltnisId) ?? null)).length;
  /* Abgeschlossen sagt der Server (ADR 0283, #643): jeder Mieter hat eine
     freigegebene Fassung, keiner eine in Arbeit. Der Versand zaehlt nicht -
     er liegt beim Vermieter. Bis zum 2026-10-05 zaehlte die Seite selbst und
     hing den gruenen Haken an den Versand. */
  const abgeschlossen = befund.ok && abrechnung.abgeschlossen;

  return (
    <>

      {fehler ? (
        <Hinweis art="fehler" titel="Nicht ausgeführt" className="mt-a4">
          {fehler}
        </Hinweis>
      ) : null}

      {!befund.ok ? (
        <Hinweis art="fehler" titel="So kann noch nicht gerechnet werden" className="mt-a4">
          <ul className="list-disc pl-a4">
            {befund.gruende.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <p className="mt-a2">
            Was fehlt, beheben Sie im Schritt „Prüfen“.{" "}
            <Verweisknopf href={`/abrechnungen/${encodeURIComponent(id)}/pruefen`} art="still" groesse="klein">Zum Schritt Prüfen</Verweisknopf>
          </p>
        </Hinweis>
      ) : null}

      {/* Laesst sich gerade nicht rechnen, bleiben die schon freigegebenen und
          versendeten Fassungen trotzdem erreichbar. Bis zum 2026-10-04
          verschwanden sie mit dem Ergebnis - etwa nachdem eine neue Rechnung
          ungeprueft dazukam - und mit ihnen der Weg zu den verschickten PDFs. */}
      {!befund.ok && liste ? <GeltendeFassungen liste={liste} /> : null}

      {/* Bleibt offen stehen: eine Aussage über die Zahlen daneben, keine
          Erklärung. Siehe designsystem.md, "Was sichtbar bleibt". */}
      {befund.ok && befund.beispiel ? (
        <Hinweis art="neutral" titel="Beispielrechnung" className="mt-a4">
          Die Abrechnungen zeigen die Zahlen des Referenzfalls aus dem Backend, nicht Ihre. Die Form
          ist die, in der Ihre Abrechnung später erscheint.
        </Hinweis>
      ) : null}

      {/* --- Abrechnungen an die Mieter (ADR 0246) --------------------------- */}
      {befund.ok ? (
        <section>
          {/* Eine Ueberschrift fuer die Seite und die Liste, seit dem
              2026-11-05 (Nico): bis dahin standen „Bereit zum Versand?“, ein
              Kasten „0 von 3 freigegeben, 0 verschickt“ und darunter
              „Abrechnungen an die Mieter“ untereinander. Den Stand zeigt jede
              Zeile selbst. Solange noch nicht jede Abrechnung erstellt ist,
              heisst sie „Abrechnungen an die Mieter“, danach „Bereit zum
              Versand?“; ist jede freigegeben (ADR 0283), steht dort die Erfolgsmeldung. „Alle neu erstellen“ steht rechts daneben statt in
              einer eigenen Zeile darunter, die den Abstand zur Liste
              aufriss. */}
          {/* Ist jede freigegeben, steht statt der Ueberschrift die
              Erfolgsmeldung, wie am Ende der Fragen zu den Kosten (Nico,
              2026-11-10, Variante A); der Weg hinaus steht unten. */}
          {abgeschlossen ? (
            <div className="mb-a3 flex items-center gap-a3 rounded-[16px] bg-green-08 px-a3 py-a3">
              <span aria-hidden="true" className={`grid size-[32px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.gruen}`}>
                <VollHaken groesse={18} />
              </span>
              <p className="text-fliess font-medium text-text">{ABRECHNUNGEN_FREIGEGEBEN}</p>
            </div>
          ) : (
          <div className="mb-a3 flex flex-wrap items-center justify-between gap-a3">
            <Ueberschrift
              titel={liste && offeneZeilen === 0 ? "Bereit zum Versand?" : "Abrechnungen an die Mieter"}
              info={
                "Eine Abrechnung je Mietverhältnis, als PDF. Was Sie freigeben, geht so an den Mieter. "
                + "Verschickt wird von Ihnen, nicht von der Software. Der Zugang beim Mieter muss sich später "
                + "beweisen lassen; eine E-Mail reicht dafür im Streit oft nicht, ein "
                + "Einwurf-Einschreiben schon eher. Ändert sich etwas, gehen Sie oben in den Schritt, "
                + "in dem Sie es berichtigen, und erstellen danach hier eine berichtigte Abrechnung; "
                + "die vorige bleibt im Bestand und gilt, bis die berichtigte freigegeben ist."
              }
            />
            {/* Alle Abrechnungen an die Mieter auf einmal neu (#1194, Lasse:
                „ja ich will ihn“). Jede Zeile erzeugt wie mit ihrem Knopf.
                Nur, wo mindestens zwei Abrechnungen noch nicht fertig sind;
                fertige ueberspringt der Knopf (Lasse, 2026-10-19). */}
            {liste && offeneZeilen >= 2 && befund.stand && !kontovorschlag ? (
              <Knopf art="sekundaer" groesse="klein" onClick={() => setAlleErzeugen((n) => n + 1)}>
                Alle neu erstellen
              </Knopf>
            ) : null}
          </div>
          )}
          {listenfehler ? (
            <Hinweis
              art="fehler"
              titel="Nicht geladen"
              className="mb-a3"
              aktion={
                <Knopf art="sekundaer" groesse="klein" onClick={() => { void fassungenLaden(); }}>
                  Wiederholen
                </Knopf>
              }
            >
              {listenfehler}
            </Hinweis>
          ) : null}
          {kontovorschlag && liste ? <Bankkontowahl vorschlag={kontovorschlag} objektId={id.split(":")[0] ?? ""} onGespeichert={() => setKontovorschlag(null)} className="mb-a3" /> : null}
          {liste ? (
            <>
            <ul className="glas rounded-[var(--radius-behaelter)] px-a3 py-a2">
              {ergebnisse.map((m) => (
                <AbrechnungAnMieter
                  key={m.mietverhaeltnisId}
                  m={m}
                  reihe={reihen.get(m.mietverhaeltnisId) ?? null}
                  stand={befund.stand}
                  onGeaendert={fassungenLaden}
                  onStandGeaendert={neuRechnen}
                  zeitraumLaeuft={zeitraumLaeuft}
                  alleErzeugen={alleErzeugen}
                  empfaenger={empfaenger.get(m.mietverhaeltnisId) ?? null}
                  absender={absender}
                  zeitraum={befund.ok ? befund.abrechnung.zeitraum : null}
                  kontoOffen={kontovorschlag !== null}
                  berichtigung={abrechnung ? { abrechnungId: id, objektId: abrechnung.objekt_id, positionen: abrechnung.positionen } : null}
                />
              ))}
            </ul>
            </>
          ) : listenfehler ? null : (
            <p className="text-klein text-text/60">Abrechnungen werden geladen …</p>
          )}
        </section>
      ) : null}

    </>
  );
}

/* Die freigegebenen und versendeten Fassungen, wenn gerade nicht gerechnet
   werden kann: nur ansehen und herunterladen. Seit dem 2026-10-04. */
function GeltendeFassungen({ liste }: { liste: Ausgangsliste }) {
  const [fehler, setFehler] = useState<string | null>(null);
  const fassungen = liste.reihen.flatMap((r) => r.fassungen.filter((f) => f.zustand === "geprueft" || f.zustand === "versendet"));
  if (fassungen.length === 0) return null;
  async function herunterladen(fassungId: string) {
    setFehler(null);
    try {
      const d = await api().ausgangsfassungLaden(fassungId);
      const url = URL.createObjectURL(d.datei);
      const a = document.createElement("a");
      a.href = url;
      a.download = d.dateiname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Datei konnte nicht geladen werden.");
    }
  }
  return (
    <section className="mt-a5">
      <Ueberschrift titel="Bereits freigegeben" />
      {fehler ? <Hinweis art="fehler" className="mb-a3">{fehler}</Hinweis> : null}
      <ul className="glas mt-a2 rounded-[var(--radius-behaelter)] px-a4 py-a2">
        {fassungen.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-a3 py-a2">
            <span className="text-klein">
              Fassung {f.fassung ?? "–"}, {f.zustand === "versendet" ? `versendet am ${datum(f.versendet_am)}` : `freigegeben am ${datum(f.freigegeben_am)}`}
            </span>
            <Knopf art="sekundaer" groesse="klein" onClick={() => void herunterladen(f.id)}>Herunterladen</Knopf>
          </li>
        ))}
      </ul>
    </section>
  );
}
