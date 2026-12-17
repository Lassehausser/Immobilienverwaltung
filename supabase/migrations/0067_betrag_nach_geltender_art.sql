-- =============================================================================
-- Ob ein bestaetigter Beleg einen Betrag braucht, entscheidet die geltende Art.
-- ADR 0234, Punkt 2; Nachtrag zu Migration 0066.
--
-- Migration 0047 laesst einen gepruefften Beleg ohne Bruttobetrag zu, wenn
-- seine Art keine Kosten traegt -- und fragt dafuer `dokumentart`, die
-- gelesene Art. Seit 0066 kann der Vermieter eine andere Art bestaetigen, und
-- die gilt (`geltende_art`). Die gelesene bleibt stehen, denn an ihr wird
-- gemessen.
--
-- **Ohne diese Migration scheitert genau der Fall aus Issue #431.** Ein
-- Mietvertrag, den die Einordnung gar nicht eingeordnet hat (`dokumentart`
-- null) oder als Rechnung gelesen hat, wird als Mietvertrag bestaetigt, mit
-- dem Vertragsbogen neu gelesen und uebernommen. Die Uebernahme setzt
-- `vom_nutzer_geprueft`, ein Mietvertrag hat keinen Rechnungsbetrag, und die
-- Bedingung aus 0047 verlangte ihn trotzdem: null ist dort "unbekannt, also
-- streng", `rechnung` ist "traegt Kosten". Aufgefallen beim Nachbau der
-- Entscheidung von Lasse vom 2026-09-30, dass die bestaetigte Art auch ueber
-- `kostenbeleg` ohne Rueckfall entscheidet.
--
-- Die Bedingung bleibt dieselbe, nur an der geltenden Art: bestaetigt vor
-- gelesen. Geschrieben als `coalesce` und nicht ueber die generierte Spalte,
-- damit sie nicht davon abhaengt, in welcher Reihenfolge Postgres generierte
-- Spalten und Pruefregeln auswertet; das Ergebnis ist dasselbe. Eine
-- unbekannte Art bleibt streng, wie in 0047.
--
-- Keine neue Tabelle, keine neue Zugriffsregel, keine neue Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an 0047 oder 0066.
-- =============================================================================

alter table beleg drop constraint beleg_geprueft_hat_bruttobetrag;

alter table beleg add constraint beleg_geprueft_hat_bruttobetrag
  check (
    not vom_nutzer_geprueft
    or bruttobetrag_cent is not null
    or (
      coalesce(bestaetigte_art, dokumentart) is not null
      and coalesce(bestaetigte_art, dokumentart) not in (
        'rechnung',
        'abschlagsrechnung',
        'gebuehrenbescheid',
        'versicherungsbeitrag',
        'mahnung',
        'messdienstabrechnung'
      )
    )
  );

comment on constraint beleg_geprueft_hat_bruttobetrag on beleg is
  'Ein bestaetigter Beleg, der Kosten traegt, nennt seinen Bruttobetrag. '
  'Entschieden an der geltenden Art (bestaetigt vor gelesen, ADR 0234). '
  'Ist sie unbekannt, wird der Betrag verlangt. Die sechs Arten sind die mit '
  'kategorie traegt_kosten in lib/beleg/feldverzeichnis.ts. Siehe Migration '
  '0013, 0047 und 0067.';
