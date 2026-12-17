"use client";

import { useEffect, useRef, useState } from "react";
import { api, type Uploadart } from "@/app/anbindung";
import { useLesevorgang } from "./lesevorgang";
import { station } from "./upload";
import { satzZu } from "@/lib/meldungen";
import { Karte } from "./schale";
import { Textverweis, Verweisknopf } from "./knopf";
import { IconHaken } from "./icons";

/* ===========================================================================
   Die Warteseite vor der Prüfseite einer Station (ADR 0326, Issue #904).

   Die Prüfseite öffnet erst, wenn alle Blätter der Station gelesen und
   zusammengefügt sind (Punkt 1). Bis dahin steht diese Seite: wie viele
   Blätter gelesen sind, ein Balken, der nie rückwärts läuft, die Stufen,
   die Zeitspanne vom Server und der jüngste Fund (Punkt 3). Sie hält nicht
   fest (Punkt 2): Sie sagt, dass das Fenster zu darf, und bietet an, was
   inzwischen geht. Ist die Station bereit, zeigt die Seite von selbst die
   Prüfseite (Punkt 5); wer woanders ist, sieht es in der Leiste.

   Die Sperre gilt auch beim direkten Aufruf der Adresse: der Server sperrt
   die Prüfseite nicht (Lasse, #904).

   **Wann gewartet wird.** Nur, solange an der Station gelesen wird: der
   Lesevorgang läuft, der Server liest oder wiederholt ein Blatt, oder es
   wird zusammengefügt. Eine Station, die nie abgeschickt wurde, liest
   niemand; dort bliebe die Seite sonst für immer stehen. Sie zeigt dann die
   Prüfseite wie bisher.
   =========================================================================== */

const ABFRAGE_MS = 2500;

type Stationsstand = Awaited<ReturnType<ReturnType<typeof api>["uploadLesestand"]>>["stationen"][number];

export type Wartestand =
  | { stand: "laedt" }
  | { stand: "warten"; station: Stationsstand; erledigt: number; dokumente: Wartedokument[] | null }
  /* `station`: der letzte Lesestand, fuer das Ergebnis am Ende (#1321).
     Fehlt, wenn er sich nicht laden liess. */
  | { stand: "bereit"; station?: Stationsstand };

/** Ob gewartet wird: rein, für den Test. */
export function mussWarten(s: Stationsstand | undefined, lesevorgangLaeuft: boolean): boolean {
  if (!s || s.insgesamt === 0 || s.zustand === "bereit") return false;
  if (s.zustand === "zusammenfuegen") return true;
  return lesevorgangLaeuft || s.wird_gelesen + s.gescheitert > 0;
}

/** Wie viele Blätter erledigt sind: gelesen oder endgültig gescheitert. */
export function erledigt(s: Pick<Stationsstand, "insgesamt" | "offen" | "wird_gelesen" | "gescheitert">): number {
  return s.insgesamt - s.offen - s.wird_gelesen - s.gescheitert;
}

/** Der früheste angekündigte nächste Versuch, ein Vergleich zweier Zeitpunkte vom Server. */
export function naechsterVersuch(s: Pick<Stationsstand, "offene_blaetter">): string | null {
  let frueh: string | null = null;
  for (const b of s.offene_blaetter) {
    if (!b.naechster_versuch) continue;
    if (frueh === null || new Date(b.naechster_versuch) < new Date(frueh)) frueh = b.naechster_versuch;
  }
  return frueh;
}

export function restzeitText(r: Stationsstand["restzeit"]): string {
  if (!r) return "Die Dauer wird geschätzt.";
  if (r.von_minuten === r.bis_minuten) return `noch etwa ${r.von_minuten} ${r.von_minuten === 1 ? "Minute" : "Minuten"}`;
  return `noch etwa ${r.von_minuten} bis ${r.bis_minuten} Minuten`;
}

/** Fragt den Lesestand der Station ab, solange gewartet wird. */
export function useWartestand(stufe: Uploadart): Wartestand {
  const { laeuft } = useLesevorgang();
  const [stand, setStand] = useState<Wartestand>({ stand: "laedt" });
  const laeuftRef = useRef(laeuft);
  useEffect(() => { laeuftRef.current = laeuft; }, [laeuft]);
  const fertig = stand.stand === "bereit";
  /* Die Namen der Dokumente, einmal je Wartezeit (Entwurf A). Ohne sie
     bleibt die Liste weg; der Ring reicht dann. */
  const [dokumente, setDokumente] = useState<Wartedokument[] | null>(null);
  const warten = stand.stand === "warten";
  useEffect(() => {
    if (!warten || dokumente !== null) return;
    let aktiv = true;
    api().belegeAuflisten()
      .then((bs) => { if (aktiv) setDokumente(bs.filter((b) => station(b) === stufe).map((b) => ({ id: b.id, name: b.name }))); })
      .catch(() => { /* dann ohne Liste */ });
    return () => { aktiv = false; };
  }, [warten, dokumente, stufe]);

  useEffect(() => {
    if (fertig) return;
    let aktiv = true;
    let uhr: ReturnType<typeof setTimeout> | null = null;
    const frage = () => {
      api().uploadLesestand()
        .then((ls) => {
          if (!aktiv) return;
          const s = ls.stationen.find((x) => x.stufe === stufe);
          if (mussWarten(s, laeuftRef.current) && s) {
            /* Der Balken läuft nie rückwärts (Punkt 3), auch wenn eine
               Abfrage einmal weniger meldet, etwa während ein Blatt neu
               versucht wird. */
            /* Gezaehlt wird, was gelesen ist; ein aufgegebenes Blatt nicht
               (#1321). Ring und Zahl nehmen dieselbe Zahl, und sie sinkt
               nie (Pruefung zu #1321, Befund 1). */
            setStand((alt) => ({ stand: "warten", station: s, erledigt: Math.max(alt.stand === "warten" ? alt.erledigt : 0, Math.min(s.gelesen, s.insgesamt)), dokumente: null }));
            uhr = setTimeout(frage, ABFRAGE_MS);
          } else {
            setStand({ stand: "bereit", station: s });
          }
        })
        /* Ohne Lesestand die Prüfseite wie bisher: lieber prüfen lassen als
           festhalten. */
        .catch(() => { if (aktiv) setStand({ stand: "bereit" }); });
    };
    frage();
    return () => { aktiv = false; if (uhr) clearTimeout(uhr); };
  }, [stufe, fertig]);

  return stand.stand === "warten" ? { ...stand, dokumente } : stand;
}

/** Ein Dokument der Station, wie die Warteseite es nennt. */
export type Wartedokument = { id: string; name: string };
export type Dokumentzeile = Wartedokument & { zustand: "gelesen" | "liest" | "wartet" | "fertig" };

/** Der Zustand jedes Dokuments aus dem Lesestand (Nico, Entwurf A, 2026-10-28):
    gelesen, wird gerade gelesen (auch zwischen zwei Versuchen: einen
    Fehlersatz gibt es erst am Ende, #1321 Notiz 3), wartet, oder fertig ohne
    Ergebnis. Rein, für den Test. */
export function dokumentzeilen(s: Pick<Stationsstand, "offene_blaetter" | "nicht_lesbar">, dokumente: readonly Wartedokument[]): Dokumentzeile[] {
  return dokumente.map((d) => {
    if (s.nicht_lesbar.includes(d.id)) return { ...d, zustand: "fertig" as const };
    const b = s.offene_blaetter.find((x) => x.beleg_id === d.id);
    if (!b) return { ...d, zustand: "gelesen" as const };
    if (b.zustand === "aufgegeben") return { ...d, zustand: "fertig" as const };
    return { ...d, zustand: b.zustand === "ungelesen" ? ("wartet" as const) : ("liest" as const) };
  });
}

/** Was die Liste zeigt: die zuletzt gelesenen zwei, was gerade gelesen wird,
    und was als Nächstes kommt, zusammen höchstens `hoechstens`. Der Rest als
    Zahl. Rein, für den Test. */
export function dokumentauswahl(zeilen: readonly Dokumentzeile[], hoechstens = 5): { zeigen: Dokumentzeile[]; weitere: number } {
  const gelesen = zeilen.filter((z) => z.zustand === "gelesen" || z.zustand === "fertig").slice(-2);
  const liest = zeilen.filter((z) => z.zustand === "liest");
  const wartet = zeilen.filter((z) => z.zustand === "wartet");
  const zeigen = [...gelesen, ...liest, ...wartet].slice(0, hoechstens);
  return { zeigen, weitere: zeilen.length - zeigen.length };
}

const ZUSTANDSTEXT: Record<Dokumentzeile["zustand"], string> = {
  gelesen: "gelesen",
  liest: "wird gelesen",
  wartet: "als Nächstes",
  fertig: "fertig",
};

export function Warteseite({
  station: s,
  erledigt: jetzt,
  titel,
  dokumente,
  angebot,
}: {
  station: Stationsstand;
  /** Gelesene Blätter, nie weniger als zuvor (`useWartestand`). */
  erledigt: number;
  /** Etwa „Ihre Verträge werden gelesen“. */
  titel: string;
  /** Die Dokumente der Station mit Namen; ohne sie bleibt die Liste weg. */
  dokumente?: readonly Wartedokument[] | null;
  /** Was inzwischen geht (Punkt 2), mit dem Hinweis, dass es auch später geht. */
  angebot?: { satz: string; knopf: string; href: string };
}) {
  const { warteseiteSteht } = useLesevorgang();
  /* Solange diese Seite steht, zeigt die Leiste keinen eigenen Zaehler
     (components/leseleiste.tsx): eine Zahl, nicht zwei. */
  useEffect(() => warteseiteSteht(), [warteseiteSteht]);
  const anteil = s.insgesamt > 0 ? Math.min(1, jetzt / s.insgesamt) : 0;
  const gelesen = jetzt;
  const liste = dokumente && dokumente.length > 0 ? dokumentauswahl(dokumentzeilen(s, dokumente)) : null;
  const umfang = 2 * Math.PI * 38;

  return (
    <Karte>
      {/* Entwurf A (Nico, 2026-10-28): ein Ring mit der Zahl, daneben was
          passiert, darunter die eigenen Dokumente, eines nach dem anderen.
          Kein Fehlersatz waehrend des Lesens und kein „Zuletzt gefunden“
          (#1321, Notizen 3 und 4): was nicht klappt, sagt das Ergebnis am
          Ende auf der Pruefseite. */}
      <div className="flex flex-wrap items-center gap-a5">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={s.insgesamt}
          aria-valuenow={gelesen}
          aria-label="Gelesene Dokumente"
          className="relative shrink-0"
        >
          <svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true">
            <circle cx="46" cy="46" r="38" fill="none" strokeWidth="8" className="stroke-beige-16" />
            <circle
              cx="46" cy="46" r="38" fill="none" strokeWidth="8" strokeLinecap="round"
              className="stroke-navy uebergang-bedien"
              strokeDasharray={umfang} strokeDashoffset={umfang * (1 - anteil)}
              transform="rotate(-90 46 46)"
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center leading-none" aria-live="polite">
            <span className="text-h3 font-medium zahlen">{gelesen}</span>
            <span className="mt-a1 text-klein text-text/60">von {s.insgesamt}</span>
          </span>
        </div>
        <div className="min-w-0 flex-[1_1_240px]">
          <h2 className="text-h3">{titel}</h2>
          <p className="mt-a1 text-fliess text-text/70">
            {s.zustand === "zusammenfuegen" ? SATZ_ZUSAMMENFUEGEN : `${restzeitSatz(s.restzeit)}`}
            {" "}Sie können derweil weiterarbeiten, wir sagen Bescheid.
          </p>
        </div>
      </div>

      {liste ? (
        <ul className="mt-a4">
          {liste.zeigen.map((z) => (
            <li key={z.id} className="flex items-center gap-a3 border-t border-beige-16 py-a2 text-fliess">
              <Zustandszeichen zustand={z.zustand} />
              <span className={`min-w-0 flex-1 truncate ${z.zustand === "liest" ? "font-medium" : z.zustand === "wartet" ? "text-text/70" : ""}`}>{z.name}</span>
              <span className={`shrink-0 text-klein ${z.zustand === "liest" ? "text-navy" : "text-text/50"}`}>{ZUSTANDSTEXT[z.zustand]}</span>
            </li>
          ))}
          {liste.weitere > 0 ? (
            <li className="border-t border-beige-16 py-a2 pl-[32px] text-klein text-text/50">und {liste.weitere} weitere</li>
          ) : null}
        </ul>
      ) : null}

      {angebot ? (
        /* Der Satz behaelt mindestens 240 px, sonst rutscht der Knopf
           darunter: bei 375 px brach er nach jedem Wort um, und der Knopf lag
           ueber dem Text (UI-Pruefung zu #904, 2026-10-15). */
        <div className="mt-a5 flex flex-wrap items-center justify-between gap-a3 border-t border-beige-32 pt-a4">
          <p className="min-w-0 flex-[1_1_240px] text-klein text-text/70">{angebot.satz}</p>
          <Verweisknopf href={angebot.href} art="sekundaer" groesse="klein" className="ml-auto">{angebot.knopf}</Verweisknopf>
        </div>
      ) : null}
    </Karte>
  );
}

/* Was nach dem letzten Blatt passiert, hier und unter „Objekt anlegen“
   (ADR 0503). */
export const SATZ_ZUSAMMENFUEGEN = "Seiten, die zusammengehören, werden zusammengefügt.";

/* „Noch etwa 3 bis 5 Minuten.“ als Satz am Anfang der Zeile. Auch für
   „Objekt anlegen“ (#1647, Punkt 9). */
export function restzeitSatz(r: Stationsstand["restzeit"]): string {
  const t = restzeitText(r);
  return t.endsWith(".") ? t : `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
}

function Zustandszeichen({ zustand }: { zustand: Dokumentzeile["zustand"] }) {
  if (zustand === "gelesen") {
    return (
      <span className="flex size-[20px] shrink-0 items-center justify-center rounded-full bg-green-08 text-green" aria-hidden="true">
        <IconHaken groesse={13} />
      </span>
    );
  }
  if (zustand === "liest") {
    return (
      <span className="flex size-[20px] shrink-0 items-center justify-center" aria-hidden="true">
        <span className="size-[9px] rounded-full bg-navy warte-puls" />
      </span>
    );
  }
  if (zustand === "fertig") return <span className="size-[20px] shrink-0 rounded-full bg-beige-16" aria-hidden="true" />;
  return <span className="size-[20px] shrink-0 rounded-full border-[1.5px] border-dashed border-beige-32" aria-hidden="true" />;
}

/* Das Ergebnis am Ende, oben auf der Pruefseite (#1321, Entwurf A; Nico am
   2026-10-28: ohne „Wiederholen“, nur mit „Eintragen“). Nur, wenn etwas
   nicht lesbar war. War der Lesedienst ausgefallen, sagt es Lasses Satz statt
   des Rats; nie der Anbieter oder der Grund. „Wiederholen“ steht weiter an
   der Karte des Dokuments. */
export function Leseergebnis({ station: s, art, eintragenHref, belege }: {
  station: Stationsstand | undefined;
  /* Die Dokumente, wie die Seite sie gerade kennt: was inzwischen gelesen
     oder entfernt ist, faellt aus dem Ergebnis (Pruefung zu #1321, Befund 2).
     Ohne sie gilt der Lesestand vom Oeffnen der Seite. */
  belege?: readonly { id: string; lesefehler?: string | null; status?: string }[] | null;
  /** Mehrzahl fuer den Satz, etwa „Verträge“. */
  art: string;
  /** Wo man die Angaben selbst eintraegt; ohne ihn keine Verweise. */
  eintragenHref?: string;
}) {
  const nicht = (s?.nicht_lesbar_dokumente ?? []).filter((d) => {
    if (!belege) return true;
    const b = belege.find((x) => x.id === d.beleg_id);
    return !!b && (!!b.lesefehler || b.status === "nicht_lesbar");
  });
  if (!s || nicht.length === 0) return null;
  const ausfall = nicht.some((d) => d.ausfall) || (s.ausgefallen?.length ?? 0) > 0;
  const gelesen = Math.min(s.gelesen, s.insgesamt);
  return (
    <Karte className="mb-a5">
      <div className="flex items-start gap-a3">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-green-08 text-green" aria-hidden="true">
          <IconHaken groesse={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-fliess font-medium">{gelesen} {art} sind gelesen</p>
          <p className="mt-a1 text-fliess text-text/70">
            {nicht.length === 1 ? "Eines konnten wir nicht lesen." : `${nicht.length} konnten wir nicht lesen.`}{" "}
            {ausfall ? satzZu("lesedienst_ausgefallen", {}) : "Tragen Sie die Angaben selbst ein."}
          </p>
          <ul className="mt-a3">
            {nicht.map((d) => (
              <li key={d.beleg_id} className="flex items-center gap-a3 border-t border-beige-16 py-a2 text-fliess">
                <span className="flex size-[20px] shrink-0 items-center justify-center rounded-full bg-taupe-08 text-klein font-medium text-taupe" aria-hidden="true">!</span>
                <span className="min-w-0 flex-1 truncate">{d.name ?? "Ohne Namen"}</span>
                {eintragenHref ? <Textverweis href={eintragenHref} rueckziel="hier" className="shrink-0 text-klein">Eintragen</Textverweis> : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Karte>
  );
}
