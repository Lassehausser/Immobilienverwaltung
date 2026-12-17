-- =============================================================================
-- Ein Dokument traegt einen Namen von Hand. ADR 0277, Issue #651.
--
-- Bis hierher hiess ein Dokument nach der Regel aus ADR 0113 und ADR 0150:
-- gebildet aus dem Gelesenen, bei jeder Abfrage neu, nie gespeichert. Im
-- Testlauf vom 2026-10-04 hiessen so fuenfzehn Dokumente "Hausgeldabrechnung
-- 1" bis "Rechnung 1", weil ohne zugeordnetes Haus weder Jahr noch Absender
-- noch Anschrift im Namen stehen, und der Vermieter erkannte seine eigenen
-- Dateien nicht wieder. Festlegung von Lasse am 2026-10-04: immer von Hand
-- umbenennbar, ein Name von Hand gilt ueberall, leer setzt auf die Regel
-- zurueck.
--
-- **Gespeichert wird nur der Name von Hand.** Der Name nach der Regel bleibt,
-- was ADR 0113 entschieden hat: abgeleitet und nicht gemerkt. Die Spalte ist
-- leer, solange der Vermieter nichts eingetragen hat, und ein leerer Name
-- heisst "nach der Regel".
--
-- **Am Kopf.** Der Name gehoert dem Dokument, und ein Dokument ist sein Kopf
-- (ADR 0088). Wird ein anderes Blatt Kopf, wandert die Spalte nicht mit; die
-- Liste nimmt dann den ersten Namen von Hand in Seitenreihenfolge
-- (lib/server/belege.ts). So geht beim Umhaengen und Zusammenfuegen kein
-- Name verloren, und es gibt keine Stelle mehr, die ihn nachziehen muesste.
--
-- `original_dateiname` bleibt daneben, was der Vermieter hochgeladen hat.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest nach Regel 6, wie bei Migration 0079. Die Zugriffsregel
-- `beleg_eigene` (Migration 0059) gilt je Zeile und deckt die Spalte, und der
-- Ausloeser aus Migration 0084 haelt den alten Namen im Verlauf fest, sobald
-- er ueberschrieben oder geleert wird.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column name_von_hand text;

-- Kein leerer und kein nur aus Leerraum bestehender Name: leer heisst null,
-- und null heisst "nach der Regel". Begrenzt, weil der Name in jeder Liste
-- steht; der Server nimmt hoechstens 120 Zeichen an, die Grenze hier ist die
-- Rueckfallsicherung.
alter table beleg
  add constraint beleg_name_von_hand_nicht_leer
    check (name_von_hand is null or (btrim(name_von_hand) <> '' and char_length(name_von_hand) <= 240));

comment on column beleg.name_von_hand is
  'Der Name, den der Vermieter dem Dokument von Hand gegeben hat. Null heisst: '
  'der Name nach der Regel aus ADR 0113/0150 gilt. Steht am Kopf. ADR 0277.';
