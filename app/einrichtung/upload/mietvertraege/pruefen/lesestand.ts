import type { Beleg } from "@/app/anbindung";

/* Wie weit ein Blatt gelesen ist, als Schluessel: aendert er sich, lohnt
   ein neuer Versuch, den Vorschlag zu holen (Issue #944, Punkt 3). Nicht in
   page.tsx: eine Seite darf nur ihre eigenen Exporte haben. */
export function lesestandVon(b: Pick<Beleg, "status" | "dokumentart" | "lesefehler" | "naechster_versuch">): string {
  return [b.status, b.dokumentart ?? "", b.lesefehler ?? "", b.naechster_versuch ?? ""].join("|");
}
