import { api, type Beleg } from "@/app/anbindung";
import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";

/* ===========================================================================
   Ein Exemplar auf der Duplikat-Seite entfernen (ADR 0367), derselbe Ablauf
   wie in den Hinweisen: entfernen, aus der Lesung nehmen, „‹Name› entfernt –
   Zurückholen“ (ADR 0330).

   **Nach dem Zurueckholen laedt die Seite neu** (`zurueckgeholt`, wie
   components/dokument-dateien.tsx). Ohne den Rueckruf stand nach
   „Zurückholen“ weiter „kein Duplikat mehr bekannt“, obwohl das Exemplar
   wieder da war (Pruefrunde 1, Befund 2).
   =========================================================================== */
export async function exemplarEntfernen(
  b: Pick<Beleg, "id" | "name">,
  nachher: {
    /* Gleich nach dem Entfernen, mit der Kennung des entfernten. */
    entfernt: (id: string) => void;
    /* Nach „Zurückholen“ im Hinweis unten links. */
    zurueckgeholt: () => void | Promise<void>;
  },
): Promise<void> {
  const r = await api().belegEntfernen(b.id);
  entferntMelden(b.id);
  meldeEntfernt(b.name, r.wiederherstellen, nachher.zurueckgeholt);
  nachher.entfernt(b.id);
}
