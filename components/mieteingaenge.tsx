"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import type { Mieteingaenge } from "@/lib/vertrag";
import { MieteingaengeKarte, alsKartenzeilen } from "./mieteingaenge-karte";
import type { Mieteingang } from "./start-uebersicht";

/* ===========================================================================
   Die Mieteingaenge, angebunden (#1539, ADR 0458, ADR 0466).

   Laedt den Stand vom Server, gibt der Zentrale den Wert der Kachel und
   oeffnet das Fenster, von der Zentrale mit allen Objekten, von der
   Objektseite mit diesem vorausgewaehlt. Ein Klick geht sofort an den
   Server; seine Antwort ist der neue Stand.
   =========================================================================== */

export function useMieteingaenge(): {
  stand: Mieteingaenge | null;
  kachel: Mieteingang | null;
  setStand: (s: Mieteingaenge) => void;
} {
  const [stand, setStand] = useState<Mieteingaenge | null>(null);
  useEffect(() => {
    let aktiv = true;
    api().mieteingaengeLesen()
      .then((s) => { if (aktiv) setStand(s); })
      .catch(() => { /* ohne Stand keine Kachel */ });
    return () => { aktiv = false; };
  }, []);
  const k = stand?.kachel ?? null;
  const kachel: Mieteingang | null = k
    ? { monat: k.monat, erwartet: k.erwartet, eingegangen: k.eingegangen, ...(k.bestaetigt_am ? { bestaetigtAm: k.bestaetigt_am } : {}) }
    : null;
  return { stand, kachel, setStand };
}

export function MieteingaengeFenster({
  stand,
  vorauswahl,
  onStand,
  onSchliessen,
}: {
  stand: Mieteingaenge;
  /** Von der Objektseite: dieses Objekt. */
  vorauswahl?: string;
  onStand: (s: Mieteingaenge) => void;
  onSchliessen: () => void;
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const setze = useCallback(async (liste: { mietverhaeltnisId: string; monat: string }[], bezahlt: boolean) => {
    setFehler(null);
    setLaeuft(true);
    try {
      onStand(await api().mieteingaengeSetzen({ monate: liste.map((x) => ({ mietverhaeltnis_id: x.mietverhaeltnisId, monat: x.monat })), bezahlt }));
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Der Mieteingang ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  }, [onStand]);
  return (
    <MieteingaengeKarte
      zeilen={alsKartenzeilen(stand.zeilen)}
      vorauswahl={vorauswahl}
      fehler={fehler}
      laeuft={laeuft}
      onBezahlt={(liste, bezahlt) => { void setze(liste, bezahlt); }}
      onSchliessen={onSchliessen}
    />
  );
}
