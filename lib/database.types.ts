export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      abrechnung: {
        Row: {
          benutzer_id: string
          einnahmen_bestaetigt_am: string | null
          einnahmen_bestaetigt_soll_cent: number | null
          engine_version: string
          ergebnis_snapshot: Json | null
          ersetzt_id: string | null
          erstellt_am: string
          finalisiert_am: string | null
          frist_ende: string | null
          id: string
          objekt_id: string
          status: Database["public"]["Enums"]["abrechnungsstatus"]
          versandt_am: string | null
          zeitraum_bis: string
          zeitraum_von: string
        }
        Insert: {
          benutzer_id: string
          einnahmen_bestaetigt_am?: string | null
          einnahmen_bestaetigt_soll_cent?: number | null
          engine_version: string
          ergebnis_snapshot?: Json | null
          ersetzt_id?: string | null
          erstellt_am?: string
          finalisiert_am?: string | null
          frist_ende?: string | null
          id?: string
          objekt_id: string
          status?: Database["public"]["Enums"]["abrechnungsstatus"]
          versandt_am?: string | null
          zeitraum_bis: string
          zeitraum_von: string
        }
        Update: {
          benutzer_id?: string
          einnahmen_bestaetigt_am?: string | null
          einnahmen_bestaetigt_soll_cent?: number | null
          engine_version?: string
          ergebnis_snapshot?: Json | null
          ersetzt_id?: string | null
          erstellt_am?: string
          finalisiert_am?: string | null
          frist_ende?: string | null
          id?: string
          objekt_id?: string
          status?: Database["public"]["Enums"]["abrechnungsstatus"]
          versandt_am?: string | null
          zeitraum_bis?: string
          zeitraum_von?: string
        }
        Relationships: [
          {
            foreignKeyName: "abrechnung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abrechnung_ersetzt_id_fkey"
            columns: ["ersetzt_id"]
            isOneToOne: false
            referencedRelation: "abrechnung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abrechnung_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      abrechnung_position: {
        Row: {
          abrechnung_id: string
          anteil_zeitraum_bis: string
          anteil_zeitraum_von: string
          benutzer_id: string
          detail_snapshot: Json | null
          freigegeben_am: string | null
          id: string
          mietverhaeltnis_id: string
          saldo_cent: number
          summe_betriebskosten_cent: number
          summe_heizkosten_cent: number
          vorauszahlungen_cent: number
        }
        Insert: {
          abrechnung_id: string
          anteil_zeitraum_bis: string
          anteil_zeitraum_von: string
          benutzer_id: string
          detail_snapshot?: Json | null
          freigegeben_am?: string | null
          id?: string
          mietverhaeltnis_id: string
          saldo_cent: number
          summe_betriebskosten_cent: number
          summe_heizkosten_cent: number
          vorauszahlungen_cent: number
        }
        Update: {
          abrechnung_id?: string
          anteil_zeitraum_bis?: string
          anteil_zeitraum_von?: string
          benutzer_id?: string
          detail_snapshot?: Json | null
          freigegeben_am?: string | null
          id?: string
          mietverhaeltnis_id?: string
          saldo_cent?: number
          summe_betriebskosten_cent?: number
          summe_heizkosten_cent?: number
          vorauszahlungen_cent?: number
        }
        Relationships: [
          {
            foreignKeyName: "abrechnung_position_abrechnung_id_fkey"
            columns: ["abrechnung_id"]
            isOneToOne: false
            referencedRelation: "abrechnung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abrechnung_position_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abrechnung_position_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      abrechnung_pruefung: {
        Row: {
          art: string
          benutzer_id: string
          bestaetigt_am: string
          id: string
          jahr: number
          objekt_id: string
          schluessel: string
        }
        Insert: {
          art: string
          benutzer_id: string
          bestaetigt_am?: string
          id?: string
          jahr: number
          objekt_id: string
          schluessel: string
        }
        Update: {
          art?: string
          benutzer_id?: string
          bestaetigt_am?: string
          id?: string
          jahr?: number
          objekt_id?: string
          schluessel?: string
        }
        Relationships: [
          {
            foreignKeyName: "abrechnung_pruefung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abrechnung_pruefung_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      anschaffung: {
        Row: {
          benutzer_id: string
          erstellt_am: string
          gekauft_am: string | null
          id: string
          kaufpreis_cent: number
          nebenkosten_cent: number
          objekt_id: string
        }
        Insert: {
          benutzer_id: string
          erstellt_am?: string
          gekauft_am?: string | null
          id?: string
          kaufpreis_cent: number
          nebenkosten_cent?: number
          objekt_id: string
        }
        Update: {
          benutzer_id?: string
          erstellt_am?: string
          gekauft_am?: string | null
          id?: string
          kaufpreis_cent?: number
          nebenkosten_cent?: number
          objekt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anschaffung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anschaffung_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: true
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      ausgangsfassung: {
        Row: {
          abrechnung_id: string | null
          art: string
          benutzer_id: string
          datei_pfad: string
          erstellt_am: string
          fassung: number | null
          freigegeben_am: string | null
          groesse_bytes: number
          id: string
          inhalt: Json
          mietverhaeltnis_id: string
          pruefsumme: string
          versandweg: string | null
          versendet_am: string | null
          vorgaenger_id: string | null
          zeitraum_bis: string
          zeitraum_von: string
          zustand: string
        }
        Insert: {
          abrechnung_id?: string | null
          art: string
          benutzer_id: string
          datei_pfad: string
          erstellt_am?: string
          fassung?: number | null
          freigegeben_am?: string | null
          groesse_bytes: number
          id?: string
          inhalt: Json
          mietverhaeltnis_id: string
          pruefsumme: string
          versandweg?: string | null
          versendet_am?: string | null
          vorgaenger_id?: string | null
          zeitraum_bis: string
          zeitraum_von: string
          zustand?: string
        }
        Update: {
          abrechnung_id?: string | null
          art?: string
          benutzer_id?: string
          datei_pfad?: string
          erstellt_am?: string
          fassung?: number | null
          freigegeben_am?: string | null
          groesse_bytes?: number
          id?: string
          inhalt?: Json
          mietverhaeltnis_id?: string
          pruefsumme?: string
          versandweg?: string | null
          versendet_am?: string | null
          vorgaenger_id?: string | null
          zeitraum_bis?: string
          zeitraum_von?: string
          zustand?: string
        }
        Relationships: [
          {
            foreignKeyName: "ausgangsfassung_abrechnung_id_fkey"
            columns: ["abrechnung_id"]
            isOneToOne: false
            referencedRelation: "abrechnung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausgangsfassung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausgangsfassung_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausgangsfassung_vorgaenger_id_fkey"
            columns: ["vorgaenger_id"]
            isOneToOne: true
            referencedRelation: "ausgangsfassung"
            referencedColumns: ["id"]
          },
        ]
      }
      bankkonto: {
        Row: {
          benutzer_id: string
          bezeichnung: string
          erstellt_am: string
          iban_maskiert: string
          id: string
        }
        Insert: {
          benutzer_id: string
          bezeichnung: string
          erstellt_am?: string
          iban_maskiert: string
          id?: string
        }
        Update: {
          benutzer_id?: string
          bezeichnung?: string
          erstellt_am?: string
          iban_maskiert?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bankkonto_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      bekannter_name: {
        Row: {
          benutzer_id: string
          erstellt_am: string
          geaendert_am: string
          id: string
          name: string
          rolle: string
          schluessel: string
        }
        Insert: {
          benutzer_id: string
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          name: string
          rolle: string
          schluessel: string
        }
        Update: {
          benutzer_id?: string
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          name?: string
          rolle?: string
          schluessel?: string
        }
        Relationships: [
          {
            foreignKeyName: "bekannter_name_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      beleg: {
        Row: {
          anschluss_grund: string | null
          art_bestaetigt_am: string | null
          aufgenommen_am: string | null
          ausrichtung: number | null
          inhaltsdrehung: number[] | null
          inhaltsdrehung_von_hand: boolean
          automatisch_uebernommen_am: string | null
          benutzer_id: string
          bestaetigte_art: string | null
          bezahlt_im_jahr: number | null
          bezahlt_im_monat: string | null
          bruttobetrag_cent: number | null
          datei_pfad: string | null
          datei_sha256: string | null
          dokumentart: string | null
          entwurf: Json | null
          entwurf_geaendert_am: string | null
          erfassungsquelle: Database["public"]["Enums"]["erfassungsquelle"]
          erklaerte_art: string | null
          erstellt_am: string
          frueherer_vertrag: boolean
          frueherer_vertrag_selbst_am: string | null
          geltende_art: string | null
          groesse_bytes: number | null
          hinweis_antworten: Json
          hinweis_antworten_fassung: number
          id: string
          lesen_aufgegeben_am: string | null
          lesen_seit: string | null
          lieferant: string | null
          name_von_hand: string | null
          nettobetrag_cent: number | null
          notiz: string | null
          objekt_id: string | null
          mietverhaeltnis_id: string | null
          objekt_vorbelegt_id: string | null
          ocr_konfidenz: number | null
          original_dateiname: string | null
          rechnungsdatum: string | null
          rechnungsnummer: string | null
          seite: number | null
          seiten_erwartet: number | null
          seitenzahl: number | null
          teil_von: string | null
          ust_satz: number | null
          vom_nutzer_geprueft: boolean
          zahlungsdatum: string | null
          zurueckgeholt_am: string | null
        }
        Insert: {
          anschluss_grund?: string | null
          art_bestaetigt_am?: string | null
          aufgenommen_am?: string | null
          ausrichtung?: number | null
          inhaltsdrehung?: number[] | null
          inhaltsdrehung_von_hand?: boolean
          automatisch_uebernommen_am?: string | null
          benutzer_id: string
          bestaetigte_art?: string | null
          bezahlt_im_jahr?: number | null
          bezahlt_im_monat?: string | null
          bruttobetrag_cent?: number | null
          datei_pfad?: string | null
          datei_sha256?: string | null
          dokumentart?: string | null
          entwurf?: Json | null
          entwurf_geaendert_am?: string | null
          erfassungsquelle?: Database["public"]["Enums"]["erfassungsquelle"]
          erklaerte_art?: string | null
          erstellt_am?: string
          frueherer_vertrag?: boolean
          frueherer_vertrag_selbst_am?: string | null
          geltende_art?: string | null
          groesse_bytes?: number | null
          hinweis_antworten?: Json
          hinweis_antworten_fassung?: number
          id?: string
          lesen_aufgegeben_am?: string | null
          lesen_seit?: string | null
          lieferant?: string | null
          name_von_hand?: string | null
          nettobetrag_cent?: number | null
          notiz?: string | null
          objekt_id?: string | null
          mietverhaeltnis_id?: string | null
          objekt_vorbelegt_id?: string | null
          ocr_konfidenz?: number | null
          original_dateiname?: string | null
          rechnungsdatum?: string | null
          rechnungsnummer?: string | null
          seite?: number | null
          seiten_erwartet?: number | null
          seitenzahl?: number | null
          teil_von?: string | null
          ust_satz?: number | null
          vom_nutzer_geprueft?: boolean
          zahlungsdatum?: string | null
          zurueckgeholt_am?: string | null
        }
        Update: {
          anschluss_grund?: string | null
          art_bestaetigt_am?: string | null
          aufgenommen_am?: string | null
          ausrichtung?: number | null
          inhaltsdrehung?: number[] | null
          inhaltsdrehung_von_hand?: boolean
          automatisch_uebernommen_am?: string | null
          benutzer_id?: string
          bestaetigte_art?: string | null
          bezahlt_im_jahr?: number | null
          bezahlt_im_monat?: string | null
          bruttobetrag_cent?: number | null
          datei_pfad?: string | null
          datei_sha256?: string | null
          dokumentart?: string | null
          entwurf?: Json | null
          entwurf_geaendert_am?: string | null
          erfassungsquelle?: Database["public"]["Enums"]["erfassungsquelle"]
          erklaerte_art?: string | null
          erstellt_am?: string
          frueherer_vertrag?: boolean
          frueherer_vertrag_selbst_am?: string | null
          geltende_art?: string | null
          groesse_bytes?: number | null
          hinweis_antworten?: Json
          hinweis_antworten_fassung?: number
          id?: string
          lesen_aufgegeben_am?: string | null
          lesen_seit?: string | null
          lieferant?: string | null
          name_von_hand?: string | null
          nettobetrag_cent?: number | null
          notiz?: string | null
          objekt_id?: string | null
          mietverhaeltnis_id?: string | null
          objekt_vorbelegt_id?: string | null
          ocr_konfidenz?: number | null
          original_dateiname?: string | null
          rechnungsdatum?: string | null
          rechnungsnummer?: string | null
          seite?: number | null
          seiten_erwartet?: number | null
          seitenzahl?: number | null
          teil_von?: string | null
          ust_satz?: number | null
          vom_nutzer_geprueft?: boolean
          zahlungsdatum?: string | null
          zurueckgeholt_am?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beleg_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beleg_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beleg_teil_von_fkey"
            columns: ["teil_von"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
        ]
      }
      beleg_extraktion: {
        Row: {
          aufrufe: Json | null
          befunde: Json | null
          beleg_id: string
          benutzer_id: string
          einordnung: Json | null
          einordnung_rohantwort: Json | null
          erstellt_am: string
          fassung: Json | null
          fehler: string | null
          gelesen: Json | null
          herkunft: string
          id: string
          konfidenz: number | null
          modell: string | null
          objektvorschlag: Json | null
          rohantwort: Json | null
          verankerung: Json | null
          vorschlag: Json | null
        }
        Insert: {
          aufrufe?: Json | null
          befunde?: Json | null
          beleg_id: string
          benutzer_id: string
          einordnung?: Json | null
          einordnung_rohantwort?: Json | null
          erstellt_am?: string
          fassung?: Json | null
          fehler?: string | null
          gelesen?: Json | null
          herkunft: string
          id?: string
          konfidenz?: number | null
          modell?: string | null
          objektvorschlag?: Json | null
          rohantwort?: Json | null
          verankerung?: Json | null
          vorschlag?: Json | null
        }
        Update: {
          aufrufe?: Json | null
          befunde?: Json | null
          beleg_id?: string
          benutzer_id?: string
          einordnung?: Json | null
          einordnung_rohantwort?: Json | null
          erstellt_am?: string
          fassung?: Json | null
          fehler?: string | null
          gelesen?: Json | null
          herkunft?: string
          id?: string
          konfidenz?: number | null
          modell?: string | null
          objektvorschlag?: Json | null
          rohantwort?: Json | null
          verankerung?: Json | null
          vorschlag?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "beleg_extraktion_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beleg_extraktion_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      darlehen: {
        Row: {
          auszahlung_am: string
          benutzer_id: string
          bezeichnung: string
          darlehenssumme_cent: number
          erstellt_am: string
          id: string
          objekt_id: string
          rate_monat_cent: number
          restschuld_am: string
          restschuld_cent: number
          zins_hundertstel: number
          zinsbindung_bis: string | null
        }
        Insert: {
          auszahlung_am: string
          benutzer_id: string
          bezeichnung: string
          darlehenssumme_cent: number
          erstellt_am?: string
          id?: string
          objekt_id: string
          rate_monat_cent: number
          restschuld_am: string
          restschuld_cent: number
          zins_hundertstel: number
          zinsbindung_bis?: string | null
        }
        Update: {
          auszahlung_am?: string
          benutzer_id?: string
          bezeichnung?: string
          darlehenssumme_cent?: number
          erstellt_am?: string
          id?: string
          objekt_id?: string
          rate_monat_cent?: number
          restschuld_am?: string
          restschuld_cent?: number
          zins_hundertstel?: number
          zinsbindung_bis?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "darlehen_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "darlehen_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      eigene_abrechnung: {
        Row: {
          beleg_id: string
          benutzer_id: string
          bestaetigt_am: string
          bezugsgroesse_einheit_m2: number | null
          einheit_id: string | null
          einheiten_gesamt: number | null
          gesamtflaeche_m2: number | null
          id: string
          miteigentumsanteil_einheit: number | null
          miteigentumsanteile_gesamt: number | null
          nutzung_bis: string | null
          nutzung_von: string | null
          objekt_id: string
          personen_gesamt_hundertstel: number | null
          saldo_cent: number | null
          versandt_am: string | null
          vorauszahlung_cent: number | null
          zeitraum_bis: string
          zeitraum_von: string
        }
        Insert: {
          beleg_id: string
          benutzer_id: string
          bestaetigt_am?: string
          bezugsgroesse_einheit_m2?: number | null
          einheit_id?: string | null
          einheiten_gesamt?: number | null
          gesamtflaeche_m2?: number | null
          id?: string
          miteigentumsanteil_einheit?: number | null
          miteigentumsanteile_gesamt?: number | null
          nutzung_bis?: string | null
          nutzung_von?: string | null
          objekt_id: string
          personen_gesamt_hundertstel?: number | null
          saldo_cent?: number | null
          versandt_am?: string | null
          vorauszahlung_cent?: number | null
          zeitraum_bis: string
          zeitraum_von: string
        }
        Update: {
          beleg_id?: string
          benutzer_id?: string
          bestaetigt_am?: string
          bezugsgroesse_einheit_m2?: number | null
          einheit_id?: string | null
          einheiten_gesamt?: number | null
          gesamtflaeche_m2?: number | null
          id?: string
          miteigentumsanteil_einheit?: number | null
          miteigentumsanteile_gesamt?: number | null
          nutzung_bis?: string | null
          nutzung_von?: string | null
          objekt_id?: string
          personen_gesamt_hundertstel?: number | null
          saldo_cent?: number | null
          versandt_am?: string | null
          vorauszahlung_cent?: number | null
          zeitraum_bis?: string
          zeitraum_von?: string
        }
        Relationships: [
          {
            foreignKeyName: "eigene_abrechnung_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: true
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eigene_abrechnung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eigene_abrechnung_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eigene_abrechnung_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      eigene_abrechnung_position: {
        Row: {
          benutzer_id: string
          betrag_einheit_cent: number | null
          bezugsgroesse_gesamt_text: string | null
          bezugsgroesse_text: string | null
          eigene_abrechnung_id: string
          gesamt_cent: number | null
          grundanteil_hundertstel: number | null
          id: string
          kostenart_id: string | null
          kostenart_text: string
          kostenart_vorschlag_id: string | null
          kostenart_vorschlag_kandidaten: string[] | null
          schluessel: Database["public"]["Enums"]["umlageschluessel"] | null
          schluessel_text: string | null
          von_hand: boolean
        }
        Insert: {
          benutzer_id: string
          betrag_einheit_cent?: number | null
          bezugsgroesse_gesamt_text?: string | null
          bezugsgroesse_text?: string | null
          eigene_abrechnung_id: string
          gesamt_cent?: number | null
          grundanteil_hundertstel?: number | null
          id?: string
          kostenart_id?: string | null
          kostenart_text: string
          kostenart_vorschlag_id?: string | null
          kostenart_vorschlag_kandidaten?: string[] | null
          schluessel?: Database["public"]["Enums"]["umlageschluessel"] | null
          schluessel_text?: string | null
          von_hand?: boolean
        }
        Update: {
          benutzer_id?: string
          betrag_einheit_cent?: number | null
          bezugsgroesse_gesamt_text?: string | null
          bezugsgroesse_text?: string | null
          eigene_abrechnung_id?: string
          gesamt_cent?: number | null
          grundanteil_hundertstel?: number | null
          id?: string
          kostenart_id?: string | null
          kostenart_text?: string
          kostenart_vorschlag_id?: string | null
          kostenart_vorschlag_kandidaten?: string[] | null
          schluessel?: Database["public"]["Enums"]["umlageschluessel"] | null
          schluessel_text?: string | null
          von_hand?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "eigene_abrechnung_position_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eigene_abrechnung_position_eigene_abrechnung_id_fkey"
            columns: ["eigene_abrechnung_id"]
            isOneToOne: false
            referencedRelation: "eigene_abrechnung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eigene_abrechnung_position_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eigene_abrechnung_position_kostenart_vorschlag_id_fkey"
            columns: ["kostenart_vorschlag_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
        ]
      }
      eigene_abrechnung_position_kostenart: {
        Row: {
          benutzer_id: string
          eigene_abrechnung_position_id: string
          kostenart_id: string
        }
        Insert: {
          benutzer_id: string
          eigene_abrechnung_position_id: string
          kostenart_id: string
        }
        Update: {
          benutzer_id?: string
          eigene_abrechnung_position_id?: string
          kostenart_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eapk_benutzer_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eapk_kostenart_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eapk_position_fkey"
            columns: ["eigene_abrechnung_position_id"]
            isOneToOne: false
            referencedRelation: "eigene_abrechnung_position"
            referencedColumns: ["id"]
          },
        ]
      }
      einheit: {
        Row: {
          an_zentralheizung: boolean
          benutzer_id: string
          bezeichnung: string
          erstellt_am: string
          etage: string | null
          hat_feuerstaette: boolean
          id: string
          miteigentumsanteil: number | null
          nutzungsart: Database["public"]["Enums"]["nutzungsart"]
          objekt_id: string
          wird_vermietet: boolean
          warmwasser_zentral: boolean
          wohnflaeche_aus_beleg_id: string | null
          wohnflaeche_bedenken: string[] | null
          wohnflaeche_behalten_abrechnung_m2: number | null
          wohnflaeche_behalten_beleg_id: string | null
          wohnflaeche_behalten_m2: number | null
          wohnflaeche_herkunft: string | null
          wohnflaeche_m2: number | null
          wohnflaeche_still: boolean | null
          wohnungsnummer: string | null
          zimmer: number | null
        }
        Insert: {
          an_zentralheizung?: boolean
          benutzer_id: string
          bezeichnung: string
          erstellt_am?: string
          etage?: string | null
          hat_feuerstaette?: boolean
          id?: string
          miteigentumsanteil?: number | null
          nutzungsart?: Database["public"]["Enums"]["nutzungsart"]
          objekt_id: string
          wird_vermietet?: boolean
          warmwasser_zentral?: boolean
          wohnflaeche_aus_beleg_id?: string | null
          wohnflaeche_bedenken?: string[] | null
          wohnflaeche_behalten_abrechnung_m2?: number | null
          wohnflaeche_behalten_beleg_id?: string | null
          wohnflaeche_behalten_m2?: number | null
          wohnflaeche_herkunft?: string | null
          wohnflaeche_m2?: number | null
          wohnflaeche_still?: boolean | null
          wohnungsnummer?: string | null
          zimmer?: number | null
        }
        Update: {
          an_zentralheizung?: boolean
          benutzer_id?: string
          bezeichnung?: string
          erstellt_am?: string
          etage?: string | null
          hat_feuerstaette?: boolean
          id?: string
          miteigentumsanteil?: number | null
          nutzungsart?: Database["public"]["Enums"]["nutzungsart"]
          objekt_id?: string
          wird_vermietet?: boolean
          warmwasser_zentral?: boolean
          wohnflaeche_aus_beleg_id?: string | null
          wohnflaeche_bedenken?: string[] | null
          wohnflaeche_behalten_abrechnung_m2?: number | null
          wohnflaeche_behalten_beleg_id?: string | null
          wohnflaeche_behalten_m2?: number | null
          wohnflaeche_herkunft?: string | null
          wohnflaeche_m2?: number | null
          wohnflaeche_still?: boolean | null
          wohnungsnummer?: string | null
          zimmer?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "einheit_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_wohnflaeche_aus_beleg_id_fkey"
            columns: ["wohnflaeche_aus_beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_wohnflaeche_behalten_beleg_id_fkey"
            columns: ["wohnflaeche_behalten_beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
        ]
      }
      einheit_messdienstnummer: {
        Row: {
          beleg_id: string | null
          benutzer_id: string
          einheit_id: string
          erstellt_am: string
          firma: string
          firma_schluessel: string | null
          id: string
          nummer: string
          stand_bis: string | null
        }
        Insert: {
          beleg_id?: string | null
          benutzer_id: string
          einheit_id: string
          erstellt_am?: string
          firma: string
          firma_schluessel?: string | null
          id?: string
          nummer: string
          stand_bis?: string | null
        }
        Update: {
          beleg_id?: string | null
          benutzer_id?: string
          einheit_id?: string
          erstellt_am?: string
          firma?: string
          firma_schluessel?: string | null
          id?: string
          nummer?: string
          stand_bis?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "einheit_messdienstnummer_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_messdienstnummer_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_messdienstnummer_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
        ]
      }
      einheit_vermerk: {
        Row: {
          anzahl: number | null
          art_code: string
          beleg_id: string | null
          benutzer_id: string
          bezeichnung: string | null
          einheit_id: string
          erstellt_am: string
          id: string
          nummer: string | null
        }
        Insert: {
          anzahl?: number | null
          art_code: string
          beleg_id?: string | null
          benutzer_id: string
          bezeichnung?: string | null
          einheit_id: string
          erstellt_am?: string
          id?: string
          nummer?: string | null
        }
        Update: {
          anzahl?: number | null
          art_code?: string
          beleg_id?: string | null
          benutzer_id?: string
          bezeichnung?: string | null
          einheit_id?: string
          erstellt_am?: string
          id?: string
          nummer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "einheit_vermerk_art_code_fkey"
            columns: ["art_code"]
            isOneToOne: false
            referencedRelation: "mietsache_art"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "einheit_vermerk_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_vermerk_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einheit_vermerk_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
        ]
      }
      entfernung: {
        Row: {
          abgespalten: string[] | null
          begonnen_am: string
          benutzer_id: string
          entfernt: string[] | null
          fertig_am: string | null
          geloest: string[] | null
          id: string
          kopf: string | null
          wiederhergestellt_am: string | null
        }
        Insert: {
          abgespalten?: string[] | null
          begonnen_am?: string
          benutzer_id: string
          entfernt?: string[] | null
          fertig_am?: string | null
          geloest?: string[] | null
          id?: string
          kopf?: string | null
          wiederhergestellt_am?: string | null
        }
        Update: {
          abgespalten?: string[] | null
          begonnen_am?: string
          benutzer_id?: string
          entfernt?: string[] | null
          fertig_am?: string | null
          geloest?: string[] | null
          id?: string
          kopf?: string | null
          wiederhergestellt_am?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entfernung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          benutzer_id: string
          element: Json | null
          erstellt_am: string
          fenster: Json | null
          geraet_zeit: string | null
          id: string
          klickspur_folge: number | null
          klickspur_sitzung: string | null
          seite: string
          text: string
        }
        Insert: {
          benutzer_id: string
          element?: Json | null
          erstellt_am?: string
          fenster?: Json | null
          geraet_zeit?: string | null
          id?: string
          klickspur_folge?: number | null
          klickspur_sitzung?: string | null
          seite: string
          text: string
        }
        Update: {
          benutzer_id?: string
          element?: Json | null
          erstellt_am?: string
          fenster?: Json | null
          geraet_zeit?: string | null
          id?: string
          klickspur_folge?: number | null
          klickspur_sitzung?: string | null
          seite?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      feldabgleich: {
        Row: {
          angesehen: boolean
          ausgang: string
          beleg_id: string
          benutzer_id: string
          bogen: string
          eingegeben: string | null
          erstellt_am: string
          extraktion_id: string | null
          feld: string
          fundstelle: Json | null
          gelesen: string | null
          id: string
          sicherheit: number | null
          verankert: boolean
          vorgeschlagen: string | null
        }
        Insert: {
          angesehen: boolean
          ausgang: string
          beleg_id: string
          benutzer_id: string
          bogen: string
          eingegeben?: string | null
          erstellt_am?: string
          extraktion_id?: string | null
          feld: string
          fundstelle?: Json | null
          gelesen?: string | null
          id?: string
          sicherheit?: number | null
          verankert?: boolean
          vorgeschlagen?: string | null
        }
        Update: {
          angesehen?: boolean
          ausgang?: string
          beleg_id?: string
          benutzer_id?: string
          bogen?: string
          eingegeben?: string | null
          erstellt_am?: string
          extraktion_id?: string | null
          feld?: string
          fundstelle?: Json | null
          gelesen?: string | null
          id?: string
          sicherheit?: number | null
          verankert?: boolean
          vorgeschlagen?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feldabgleich_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feldabgleich_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feldabgleich_extraktion_id_fkey"
            columns: ["extraktion_id"]
            isOneToOne: false
            referencedRelation: "beleg_extraktion"
            referencedColumns: ["id"]
          },
        ]
      }
      kaltmiete_zeitraum: {
        Row: {
          benutzer_id: string
          betrag_cent: number
          erstellt_am: string
          gueltig_ab: string
          gueltig_ab_fruehestens: string | null
          gueltig_bis: string | null
          gueltigkeit: unknown
          herkunft: string
          herkunft_am: string
          id: string
          mietverhaeltnis_id: string
          sonstige_miete_cent: number
        }
        Insert: {
          benutzer_id: string
          betrag_cent?: number
          erstellt_am?: string
          gueltig_ab: string
          gueltig_ab_fruehestens?: string | null
          gueltig_bis?: string | null
          gueltigkeit?: unknown
          herkunft?: string
          herkunft_am?: string
          id?: string
          mietverhaeltnis_id: string
          sonstige_miete_cent?: number
        }
        Update: {
          benutzer_id?: string
          betrag_cent?: number
          erstellt_am?: string
          gueltig_ab?: string
          gueltig_ab_fruehestens?: string | null
          gueltig_bis?: string | null
          gueltigkeit?: unknown
          herkunft?: string
          herkunft_am?: string
          id?: string
          mietverhaeltnis_id?: string
          sonstige_miete_cent?: number
        }
        Relationships: [
          {
            foreignKeyName: "kaltmiete_zeitraum_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kaltmiete_zeitraum_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      kaufbewertung: {
        Row: {
          benutzer_id: string
          bezeichnung: string
          eingaben: Json
          erstellt_am: string
          geaendert_am: string
          id: string
        }
        Insert: {
          benutzer_id: string
          bezeichnung: string
          eingaben: Json
          erstellt_am?: string
          geaendert_am?: string
          id?: string
        }
        Update: {
          benutzer_id?: string
          bezeichnung?: string
          eingaben?: Json
          erstellt_am?: string
          geaendert_am?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kaufbewertung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      klickspur: {
        Row: {
          art: string
          benutzer_id: string
          empfangen_am: string
          ereignisse: Json
          folge: number
          geraet_beginn: string | null
          geraet_ende: string | null
          id: string
          sitzung: string
        }
        Insert: {
          art: string
          benutzer_id: string
          empfangen_am?: string
          ereignisse: Json
          folge: number
          geraet_beginn?: string | null
          geraet_ende?: string | null
          id?: string
          sitzung: string
        }
        Update: {
          art?: string
          benutzer_id?: string
          empfangen_am?: string
          ereignisse?: Json
          folge?: number
          geraet_beginn?: string | null
          geraet_ende?: string | null
          id?: string
          sitzung?: string
        }
        Relationships: [
          {
            foreignKeyName: "klickspur_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      kontoabdeckung: {
        Row: {
          bankkonto_id: string
          beleg_id: string | null
          benutzer_id: string
          bis: string
          erstellt_am: string
          id: string
          von: string
        }
        Insert: {
          bankkonto_id: string
          beleg_id?: string | null
          benutzer_id: string
          bis: string
          erstellt_am?: string
          id?: string
          von: string
        }
        Update: {
          bankkonto_id?: string
          beleg_id?: string | null
          benutzer_id?: string
          bis?: string
          erstellt_am?: string
          id?: string
          von?: string
        }
        Relationships: [
          {
            foreignKeyName: "kontoabdeckung_bankkonto_id_fkey"
            columns: ["bankkonto_id"]
            isOneToOne: false
            referencedRelation: "bankkonto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kontoabdeckung_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kontoabdeckung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      kontoumsatz: {
        Row: {
          bankkonto_id: string
          beleg_id: string | null
          benutzer_id: string
          betrag_cent: number
          buchungstag: string
          erstellt_am: string
          gegenpartei_iban: string | null
          gegenpartei_name: string | null
          herkunft: Database["public"]["Enums"]["umsatzherkunft"]
          id: string
          quelle_kennung: string
          verwendungszweck: string | null
          waehrung: string
          wertstellung: string | null
        }
        Insert: {
          bankkonto_id: string
          beleg_id?: string | null
          benutzer_id: string
          betrag_cent: number
          buchungstag: string
          erstellt_am?: string
          gegenpartei_iban?: string | null
          gegenpartei_name?: string | null
          herkunft: Database["public"]["Enums"]["umsatzherkunft"]
          id?: string
          quelle_kennung: string
          verwendungszweck?: string | null
          waehrung?: string
          wertstellung?: string | null
        }
        Update: {
          bankkonto_id?: string
          beleg_id?: string | null
          benutzer_id?: string
          betrag_cent?: number
          buchungstag?: string
          erstellt_am?: string
          gegenpartei_iban?: string | null
          gegenpartei_name?: string | null
          herkunft?: Database["public"]["Enums"]["umsatzherkunft"]
          id?: string
          quelle_kennung?: string
          verwendungszweck?: string | null
          waehrung?: string
          wertstellung?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kontoumsatz_bankkonto_id_fkey"
            columns: ["bankkonto_id"]
            isOneToOne: false
            referencedRelation: "bankkonto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kontoumsatz_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kontoumsatz_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      kostenart: {
        Row: {
          benutzer_id: string | null
          betrkv_ziffer: string | null
          bezeichnung: string
          code: string
          id: string
          ist_heizkosten: boolean
          ist_warmwasser: boolean
          klaerungshinweis: string | null
          quelle_ausserhalb_weg: boolean
          rechtsgrundlage: string | null
          standard_schluessel: Database["public"]["Enums"]["umlageschluessel"]
          umlagefaehigkeit: Database["public"]["Enums"]["umlagefaehigkeit"]
        }
        Insert: {
          benutzer_id?: string | null
          betrkv_ziffer?: string | null
          bezeichnung: string
          code: string
          id?: string
          ist_heizkosten?: boolean
          ist_warmwasser?: boolean
          klaerungshinweis?: string | null
          quelle_ausserhalb_weg?: boolean
          rechtsgrundlage?: string | null
          standard_schluessel?: Database["public"]["Enums"]["umlageschluessel"]
          umlagefaehigkeit?: Database["public"]["Enums"]["umlagefaehigkeit"]
        }
        Update: {
          benutzer_id?: string | null
          betrkv_ziffer?: string | null
          bezeichnung?: string
          code?: string
          id?: string
          ist_heizkosten?: boolean
          ist_warmwasser?: boolean
          klaerungshinweis?: string | null
          quelle_ausserhalb_weg?: boolean
          rechtsgrundlage?: string | null
          standard_schluessel?: Database["public"]["Enums"]["umlageschluessel"]
          umlagefaehigkeit?: Database["public"]["Enums"]["umlagefaehigkeit"]
        }
        Relationships: [
          {
            foreignKeyName: "kostenart_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      kostenposition: {
        Row: {
          anteile_bezeichnung: string | null
          beleg_id: string
          benutzer_id: string
          betrag_cent: number
          brennstoffeinheit: string | null
          brennstoffmenge: number | null
          co2_kosten_cent: number | null
          co2_menge_kg: number | null
          doch_umlegen_am: string | null
          einheit_id: string | null
          id: string
          klaerung_antwort: string | null
          kostenart_id: string | null
          leistungszeitraum_bis: string
          leistungszeitraum_von: string
          lohnkosten_cent: number | null
          nicht_umlegen_am: string | null
          objekt_id: string
          ohne_einheiten: string[]
          schluessel_durchgesehen_am: string | null
          schluessel_herkunft: string | null
          umlage_bestaetigt_am: string | null
          umlageschluessel: Database["public"]["Enums"]["umlageschluessel"] | null
        }
        Insert: {
          anteile_bezeichnung?: string | null
          beleg_id: string
          benutzer_id: string
          betrag_cent: number
          brennstoffeinheit?: string | null
          brennstoffmenge?: number | null
          co2_kosten_cent?: number | null
          co2_menge_kg?: number | null
          doch_umlegen_am?: string | null
          einheit_id?: string | null
          id?: string
          klaerung_antwort?: string | null
          kostenart_id?: string | null
          leistungszeitraum_bis: string
          leistungszeitraum_von: string
          lohnkosten_cent?: number | null
          nicht_umlegen_am?: string | null
          objekt_id: string
          ohne_einheiten?: string[]
          schluessel_durchgesehen_am?: string | null
          schluessel_herkunft?: string | null
          umlage_bestaetigt_am?: string | null
          umlageschluessel?: Database["public"]["Enums"]["umlageschluessel"] | null
        }
        Update: {
          anteile_bezeichnung?: string | null
          beleg_id?: string
          benutzer_id?: string
          betrag_cent?: number
          brennstoffeinheit?: string | null
          brennstoffmenge?: number | null
          co2_kosten_cent?: number | null
          co2_menge_kg?: number | null
          doch_umlegen_am?: string | null
          einheit_id?: string | null
          id?: string
          klaerung_antwort?: string | null
          kostenart_id?: string | null
          leistungszeitraum_bis?: string
          leistungszeitraum_von?: string
          lohnkosten_cent?: number | null
          nicht_umlegen_am?: string | null
          objekt_id?: string
          ohne_einheiten?: string[]
          schluessel_durchgesehen_am?: string | null
          schluessel_herkunft?: string | null
          umlage_bestaetigt_am?: string | null
          umlageschluessel?: Database["public"]["Enums"]["umlageschluessel"] | null
        }
        Relationships: [
          {
            foreignKeyName: "kostenposition_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      kostenposition_anteil: {
        Row: {
          anteil: number
          benutzer_id: string
          einheit_id: string
          herkunft: string
          id: string
          kostenposition_id: string
        }
        Insert: {
          anteil: number
          benutzer_id: string
          einheit_id: string
          herkunft?: string
          id?: string
          kostenposition_id: string
        }
        Update: {
          anteil?: number
          benutzer_id?: string
          einheit_id?: string
          herkunft?: string
          id?: string
          kostenposition_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kostenposition_anteil_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_anteil_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_anteil_kostenposition_id_fkey"
            columns: ["kostenposition_id"]
            isOneToOne: false
            referencedRelation: "kostenposition"
            referencedColumns: ["id"]
          },
        ]
      }
      kostenposition_einheit: {
        Row: {
          benutzer_id: string
          betrag_cent: number
          einheit_id: string
          id: string
          kostenposition_id: string
          nutzung_bis: string | null
          nutzung_von: string | null
        }
        Insert: {
          benutzer_id: string
          betrag_cent: number
          einheit_id: string
          id?: string
          kostenposition_id: string
          nutzung_bis?: string | null
          nutzung_von?: string | null
        }
        Update: {
          benutzer_id?: string
          betrag_cent?: number
          einheit_id?: string
          id?: string
          kostenposition_id?: string
          nutzung_bis?: string | null
          nutzung_von?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kostenposition_einheit_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_einheit_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kostenposition_einheit_kostenposition_id_fkey"
            columns: ["kostenposition_id"]
            isOneToOne: false
            referencedRelation: "kostenposition"
            referencedColumns: ["id"]
          },
        ]
      }
      leseverbrauch: {
        Row: {
          aufrufe: number
          benutzer_id: string
          seiten: number
          tag: string
        }
        Insert: {
          aufrufe?: number
          benutzer_id: string
          seiten?: number
          tag: string
        }
        Update: {
          aufrufe?: number
          benutzer_id?: string
          seiten?: number
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "leseverbrauch_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      messdienst_lohnkosten: {
        Row: {
          anteil_cent: number
          art: string
          beleg_id: string
          benutzer_id: string
          bezeichnung: string
          einheit_id: string
          gesamt_cent: number | null
          id: string
          lohnkosten_cent: number | null
          nutzung_bis: string | null
          nutzung_von: string | null
          reihe: number
        }
        Insert: {
          anteil_cent: number
          art: string
          beleg_id: string
          benutzer_id: string
          bezeichnung: string
          einheit_id: string
          gesamt_cent?: number | null
          id?: string
          lohnkosten_cent?: number | null
          nutzung_bis?: string | null
          nutzung_von?: string | null
          reihe: number
        }
        Update: {
          anteil_cent?: number
          art?: string
          beleg_id?: string
          benutzer_id?: string
          bezeichnung?: string
          einheit_id?: string
          gesamt_cent?: number | null
          id?: string
          lohnkosten_cent?: number | null
          nutzung_bis?: string | null
          nutzung_von?: string | null
          reihe?: number
        }
        Relationships: [
          {
            foreignKeyName: "messdienst_lohnkosten_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messdienst_lohnkosten_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messdienst_lohnkosten_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
        ]
      }
      mietanpassung: {
        Row: {
          anlass: string
          ausgang: string
          ausgang_am: string | null
          beleg_id: string | null
          brief: string | null
          benutzer_id: string
          bisheriger_betrag_ab: string | null
          bisheriger_betrag_geklaert_am: string | null
          ersetzt_durch: string | null
          erstellt_am: string
          gilt_ab: string
          id: string
          kaltmiete_alt_cent: number | null
          kaltmiete_neu_cent: number | null
          mietverhaeltnis_id: string
          schreiben_datum: string | null
          vorauszahlung_betriebskosten_alt_cent: number | null
          vorauszahlung_betriebskosten_bisher_cent: number | null
          vorauszahlung_betriebskosten_neu_cent: number | null
          vorauszahlung_heizkosten_alt_cent: number | null
          vorauszahlung_heizkosten_bisher_cent: number | null
          vorauszahlung_heizkosten_neu_cent: number | null
          zustimmung: string
          zustimmung_am: string | null
        }
        Insert: {
          anlass: string
          ausgang?: string
          ausgang_am?: string | null
          beleg_id?: string | null
          brief?: string | null
          benutzer_id: string
          bisheriger_betrag_ab?: string | null
          bisheriger_betrag_geklaert_am?: string | null
          ersetzt_durch?: string | null
          erstellt_am?: string
          gilt_ab: string
          id?: string
          kaltmiete_alt_cent?: number | null
          kaltmiete_neu_cent?: number | null
          mietverhaeltnis_id: string
          schreiben_datum?: string | null
          vorauszahlung_betriebskosten_alt_cent?: number | null
          vorauszahlung_betriebskosten_bisher_cent?: number | null
          vorauszahlung_betriebskosten_neu_cent?: number | null
          vorauszahlung_heizkosten_alt_cent?: number | null
          vorauszahlung_heizkosten_bisher_cent?: number | null
          vorauszahlung_heizkosten_neu_cent?: number | null
          zustimmung?: string
          zustimmung_am?: string | null
        }
        Update: {
          anlass?: string
          ausgang?: string
          ausgang_am?: string | null
          beleg_id?: string | null
          brief?: string | null
          benutzer_id?: string
          bisheriger_betrag_ab?: string | null
          bisheriger_betrag_geklaert_am?: string | null
          ersetzt_durch?: string | null
          erstellt_am?: string
          gilt_ab?: string
          id?: string
          kaltmiete_alt_cent?: number | null
          kaltmiete_neu_cent?: number | null
          mietverhaeltnis_id?: string
          schreiben_datum?: string | null
          vorauszahlung_betriebskosten_alt_cent?: number | null
          vorauszahlung_betriebskosten_bisher_cent?: number | null
          vorauszahlung_betriebskosten_neu_cent?: number | null
          vorauszahlung_heizkosten_alt_cent?: number | null
          vorauszahlung_heizkosten_bisher_cent?: number | null
          vorauszahlung_heizkosten_neu_cent?: number | null
          zustimmung?: string
          zustimmung_am?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mietanpassung_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietanpassung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietanpassung_ersetzt_durch_fkey"
            columns: ["ersetzt_durch"]
            isOneToOne: false
            referencedRelation: "mietanpassung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietanpassung_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      miete_monat: {
        Row: {
          benutzer_id: string
          bezahlt: boolean
          geaendert_am: string
          id: string
          mietverhaeltnis_id: string
          monat: string
        }
        Insert: {
          benutzer_id: string
          bezahlt: boolean
          geaendert_am?: string
          id?: string
          mietverhaeltnis_id: string
          monat: string
        }
        Update: {
          benutzer_id?: string
          bezahlt?: boolean
          geaendert_am?: string
          id?: string
          mietverhaeltnis_id?: string
          monat?: string
        }
        Relationships: [
          {
            foreignKeyName: "miete_monat_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miete_monat_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      mieter: {
        Row: {
          adresse_nach_auszug: string | null
          benutzer_id: string
          email: string | null
          erstellt_am: string
          iban: string | null
          id: string
          nachname: string
          telefon: string | null
          vorname: string
        }
        Insert: {
          adresse_nach_auszug?: string | null
          benutzer_id: string
          email?: string | null
          erstellt_am?: string
          iban?: string | null
          id?: string
          nachname: string
          telefon?: string | null
          vorname: string
        }
        Update: {
          adresse_nach_auszug?: string | null
          benutzer_id?: string
          email?: string | null
          erstellt_am?: string
          iban?: string | null
          id?: string
          nachname?: string
          telefon?: string | null
          vorname?: string
        }
        Relationships: [
          {
            foreignKeyName: "mieter_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      mietsache: {
        Row: {
          art_code: string
          benutzer_id: string
          bezeichnung: string | null
          erstellt_am: string
          id: string
          mietverhaeltnis_id: string
          nummer: string | null
        }
        Insert: {
          art_code: string
          benutzer_id: string
          bezeichnung?: string | null
          erstellt_am?: string
          id?: string
          mietverhaeltnis_id: string
          nummer?: string | null
        }
        Update: {
          art_code?: string
          benutzer_id?: string
          bezeichnung?: string | null
          erstellt_am?: string
          id?: string
          mietverhaeltnis_id?: string
          nummer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mietsache_art_code_fkey"
            columns: ["art_code"]
            isOneToOne: false
            referencedRelation: "mietsache_art"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "mietsache_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietsache_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      mietsache_art: {
        Row: {
          bezeichnung: string
          code: string
          gruppe: string
          sortierung: number
        }
        Insert: {
          bezeichnung: string
          code: string
          gruppe: string
          sortierung: number
        }
        Update: {
          bezeichnung?: string
          code?: string
          gruppe?: string
          sortierung?: number
        }
        Relationships: []
      }
      mietsache_betrag: {
        Row: {
          benutzer_id: string
          betrag_cent: number
          mietsache_id: string
          stufe_id: string
        }
        Insert: {
          benutzer_id: string
          betrag_cent: number
          mietsache_id: string
          stufe_id: string
        }
        Update: {
          benutzer_id?: string
          betrag_cent?: number
          mietsache_id?: string
          stufe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mietsache_betrag_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietsache_betrag_mietsache_id_fkey"
            columns: ["mietsache_id"]
            isOneToOne: false
            referencedRelation: "mietsache"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietsache_betrag_stufe_id_fkey"
            columns: ["stufe_id"]
            isOneToOne: false
            referencedRelation: "kaltmiete_zeitraum"
            referencedColumns: ["id"]
          },
        ]
      }
      mietverhaeltnis: {
        Row: {
          beginn: string
          beleg_id: string | null
          benutzer_id: string
          einheit_id: string
          ende: string | null
          ende_vorlaeufig: boolean
          erstellt_am: string
          gueltigkeit: unknown
          id: string
          kaution_cent: number
          nach_auszug_an_wohnungsanschrift: boolean
          sonstige_miete_bezeichnung: string | null
          umlagevereinbarung: string | null
          verbunden_mit: string | null
          wartung_eigene_therme: string | null
        }
        Insert: {
          beginn: string
          beleg_id?: string | null
          benutzer_id: string
          einheit_id: string
          ende?: string | null
          ende_vorlaeufig?: boolean
          erstellt_am?: string
          gueltigkeit?: unknown
          id?: string
          kaution_cent?: number
          nach_auszug_an_wohnungsanschrift?: boolean
          sonstige_miete_bezeichnung?: string | null
          umlagevereinbarung?: string | null
          verbunden_mit?: string | null
          wartung_eigene_therme?: string | null
        }
        Update: {
          beginn?: string
          beleg_id?: string | null
          benutzer_id?: string
          einheit_id?: string
          ende?: string | null
          ende_vorlaeufig?: boolean
          erstellt_am?: string
          gueltigkeit?: unknown
          id?: string
          kaution_cent?: number
          nach_auszug_an_wohnungsanschrift?: boolean
          sonstige_miete_bezeichnung?: string | null
          umlagevereinbarung?: string | null
          verbunden_mit?: string | null
          wartung_eigene_therme?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mietverhaeltnis_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietverhaeltnis_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietverhaeltnis_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietverhaeltnis_verbunden_mit_fkey"
            columns: ["verbunden_mit"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      mietverhaeltnis_kostenart: {
        Row: {
          beantwortet_am: string | null
          kostenart_id: string
          mietverhaeltnis_id: string
          quelle: string
          umlegen: boolean
          wortlaut: string | null
        }
        Insert: {
          beantwortet_am?: string | null
          kostenart_id: string
          mietverhaeltnis_id: string
          quelle?: string
          umlegen?: boolean
          wortlaut?: string | null
        }
        Update: {
          beantwortet_am?: string | null
          kostenart_id?: string
          mietverhaeltnis_id?: string
          quelle?: string
          umlegen?: boolean
          wortlaut?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mietverhaeltnis_kostenart_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietverhaeltnis_kostenart_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      mietverhaeltnis_mieter: {
        Row: {
          mieter_id: string
          mietverhaeltnis_id: string
          rolle: Database["public"]["Enums"]["mieter_rolle"]
        }
        Insert: {
          mieter_id: string
          mietverhaeltnis_id: string
          rolle?: Database["public"]["Enums"]["mieter_rolle"]
        }
        Update: {
          mieter_id?: string
          mietverhaeltnis_id?: string
          rolle?: Database["public"]["Enums"]["mieter_rolle"]
        }
        Relationships: [
          {
            foreignKeyName: "mietverhaeltnis_mieter_mieter_id_fkey"
            columns: ["mieter_id"]
            isOneToOne: false
            referencedRelation: "mieter"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mietverhaeltnis_mieter_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      objekt: {
        Row: {
          abrechnungsprinzip: Database["public"]["Enums"]["abrechnungsprinzip"] | null
          anschrift_nr: number
          bank_iban: string | null
          bank_kontoinhaber: string | null
          baujahr: number | null
          benutzer_id: string
          bezeichnung: string
          eigentuemergemeinschaft_beantwortet_am: string | null
          erstellt_am: string
          hausnummer: string
          heizungsart: Database["public"]["Enums"]["heizungsart"] | null
          id: string
          ist_weg: boolean | null
          ist_wohngebaeude: boolean
          miteigentumsanteile_gesamt: number | null
          ort: string
          plz: string
          strasse: string
          verbrauchsanteil_heizung: number | null
          verbrauchsanteil_warmwasser: number | null
          warmwasser_verbunden: boolean
          wirtschaftsjahr_beginn_monat: number
          wirtschaftsjahr_beginn_tag: number
          wirtschaftsjahr_herkunft: string
        }
        Insert: {
          abrechnungsprinzip?: Database["public"]["Enums"]["abrechnungsprinzip"] | null
          anschrift_nr?: number
          bank_iban?: string | null
          bank_kontoinhaber?: string | null
          baujahr?: number | null
          benutzer_id: string
          bezeichnung: string
          eigentuemergemeinschaft_beantwortet_am?: string | null
          erstellt_am?: string
          hausnummer: string
          heizungsart?: Database["public"]["Enums"]["heizungsart"] | null
          id?: string
          ist_weg?: boolean | null
          ist_wohngebaeude?: boolean
          miteigentumsanteile_gesamt?: number | null
          ort: string
          plz: string
          strasse: string
          verbrauchsanteil_heizung?: number | null
          verbrauchsanteil_warmwasser?: number | null
          warmwasser_verbunden?: boolean
          wirtschaftsjahr_beginn_monat?: number
          wirtschaftsjahr_beginn_tag?: number
          wirtschaftsjahr_herkunft?: string
        }
        Update: {
          abrechnungsprinzip?: Database["public"]["Enums"]["abrechnungsprinzip"] | null
          anschrift_nr?: number
          bank_iban?: string | null
          bank_kontoinhaber?: string | null
          baujahr?: number | null
          benutzer_id?: string
          bezeichnung?: string
          eigentuemergemeinschaft_beantwortet_am?: string | null
          erstellt_am?: string
          hausnummer?: string
          heizungsart?: Database["public"]["Enums"]["heizungsart"] | null
          id?: string
          ist_weg?: boolean | null
          ist_wohngebaeude?: boolean
          miteigentumsanteile_gesamt?: number | null
          ort?: string
          plz?: string
          strasse?: string
          verbrauchsanteil_heizung?: number | null
          verbrauchsanteil_warmwasser?: number | null
          warmwasser_verbunden?: boolean
          wirtschaftsjahr_beginn_monat?: number
          wirtschaftsjahr_beginn_tag?: number
          wirtschaftsjahr_herkunft?: string
        }
        Relationships: [
          {
            foreignKeyName: "objekt_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      personenzahl_zeitraum: {
        Row: {
          aus_beleg_id: string | null
          benutzer_id: string
          bestaetigt_bis: string | null
          gueltig_ab: string
          gueltig_bis: string | null
          gueltigkeit: unknown
          id: string
          mietverhaeltnis_id: string
          personen_hundertstel: number
        }
        Insert: {
          aus_beleg_id?: string | null
          benutzer_id: string
          bestaetigt_bis?: string | null
          gueltig_ab: string
          gueltig_bis?: string | null
          gueltigkeit?: unknown
          id?: string
          mietverhaeltnis_id: string
          personen_hundertstel: number
        }
        Update: {
          aus_beleg_id?: string | null
          benutzer_id?: string
          bestaetigt_bis?: string | null
          gueltig_ab?: string
          gueltig_bis?: string | null
          gueltigkeit?: unknown
          id?: string
          mietverhaeltnis_id?: string
          personen_hundertstel?: number
        }
        Relationships: [
          {
            foreignKeyName: "personenzahl_zeitraum_aus_beleg_id_fkey"
            columns: ["aus_beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personenzahl_zeitraum_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personenzahl_zeitraum_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      profil: {
        Row: {
          anzeigename: string
          bank_iban: string | null
          bank_kontoinhaber: string | null
          einrichtung_abgeschlossen_am: string | null
          einrichtung_spaeter_am: string | null
          einrichtung_spaeter_seite: string | null
          email_weitere: string | null
          erstellt_am: string
          gesellschaft_form:
            | Database["public"]["Enums"]["gesellschaftsform"]
            | null
          gesellschaft_name: string | null
          gesellschaft_registernummer: string | null
          id: string
          ist_unternehmer: boolean
          nachname: string | null
          rechnung_hausnummer: string | null
          rechnung_ort: string | null
          rechnung_plz: string | null
          rechnung_strasse: string | null
          rechtsform: Database["public"]["Enums"]["rechtsform"]
          telefon: string | null
          vorname: string | null
        }
        Insert: {
          anzeigename: string
          bank_iban?: string | null
          bank_kontoinhaber?: string | null
          einrichtung_abgeschlossen_am?: string | null
          einrichtung_spaeter_am?: string | null
          einrichtung_spaeter_seite?: string | null
          email_weitere?: string | null
          erstellt_am?: string
          gesellschaft_form?:
            | Database["public"]["Enums"]["gesellschaftsform"]
            | null
          gesellschaft_name?: string | null
          gesellschaft_registernummer?: string | null
          id: string
          ist_unternehmer?: boolean
          nachname?: string | null
          rechnung_hausnummer?: string | null
          rechnung_ort?: string | null
          rechnung_plz?: string | null
          rechnung_strasse?: string | null
          rechtsform?: Database["public"]["Enums"]["rechtsform"]
          telefon?: string | null
          vorname?: string | null
        }
        Update: {
          anzeigename?: string
          bank_iban?: string | null
          bank_kontoinhaber?: string | null
          einrichtung_abgeschlossen_am?: string | null
          einrichtung_spaeter_am?: string | null
          einrichtung_spaeter_seite?: string | null
          email_weitere?: string | null
          erstellt_am?: string
          gesellschaft_form?:
            | Database["public"]["Enums"]["gesellschaftsform"]
            | null
          gesellschaft_name?: string | null
          gesellschaft_registernummer?: string | null
          id?: string
          ist_unternehmer?: boolean
          nachname?: string | null
          rechnung_hausnummer?: string | null
          rechnung_ort?: string | null
          rechnung_plz?: string | null
          rechnung_strasse?: string | null
          rechtsform?: Database["public"]["Enums"]["rechtsform"]
          telefon?: string | null
          vorname?: string | null
        }
        Relationships: []
      }
      protokoll: {
        Row: {
          benutzer_id: string
          einzelheiten: Json
          gegenstand: string | null
          gegenstand_id: string | null
          handlung: string
          id: string
          zeitpunkt: string
        }
        Insert: {
          benutzer_id: string
          einzelheiten?: Json
          gegenstand?: string | null
          gegenstand_id?: string | null
          handlung: string
          id?: string
          zeitpunkt?: string
        }
        Update: {
          benutzer_id?: string
          einzelheiten?: Json
          gegenstand?: string | null
          gegenstand_id?: string | null
          handlung?: string
          id?: string
          zeitpunkt?: string
        }
        Relationships: [
          {
            foreignKeyName: "protokoll_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      umlagepraxis: {
        Row: {
          begruendung: string
          benutzer_id: string
          bestaetigt_am: string
          einheit_id: string | null
          gilt_ab_jahr: number
          grundanteil_hundertstel: number | null
          herkunft: string
          id: string
          kostenart_id: string
          objekt_id: string
          quelle_beleg_id: string | null
          schluessel: Database["public"]["Enums"]["umlageschluessel"]
        }
        Insert: {
          begruendung: string
          benutzer_id: string
          bestaetigt_am?: string
          einheit_id?: string | null
          gilt_ab_jahr: number
          grundanteil_hundertstel?: number | null
          herkunft: string
          id?: string
          kostenart_id: string
          objekt_id: string
          quelle_beleg_id?: string | null
          schluessel: Database["public"]["Enums"]["umlageschluessel"]
        }
        Update: {
          begruendung?: string
          benutzer_id?: string
          bestaetigt_am?: string
          einheit_id?: string | null
          gilt_ab_jahr?: number
          grundanteil_hundertstel?: number | null
          herkunft?: string
          id?: string
          kostenart_id?: string
          objekt_id?: string
          quelle_beleg_id?: string | null
          schluessel?: Database["public"]["Enums"]["umlageschluessel"]
        }
        Relationships: [
          {
            foreignKeyName: "umlagepraxis_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_quelle_beleg_id_fkey"
            columns: ["quelle_beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
        ]
      }
      umlagepraxis_anteil: {
        Row: {
          anteil: number
          benutzer_id: string
          einheit_id: string | null
          gemerkt_am: string
          herkunft: string
          id: string
          kostenart_id: string
          objekt_id: string
          quelle_beleg_id: string | null
          zeitraum_bis: string | null
          zeitraum_von: string | null
        }
        Insert: {
          anteil: number
          benutzer_id: string
          einheit_id?: string | null
          gemerkt_am?: string
          herkunft: string
          id?: string
          kostenart_id: string
          objekt_id: string
          quelle_beleg_id?: string | null
          zeitraum_bis?: string | null
          zeitraum_von?: string | null
        }
        Update: {
          anteil?: number
          benutzer_id?: string
          einheit_id?: string | null
          gemerkt_am?: string
          herkunft?: string
          id?: string
          kostenart_id?: string
          objekt_id?: string
          quelle_beleg_id?: string | null
          zeitraum_bis?: string | null
          zeitraum_von?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "umlagepraxis_anteil_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_anteil_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_anteil_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_anteil_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_anteil_quelle_beleg_id_fkey"
            columns: ["quelle_beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
        ]
      }
      umlagepraxis_wegfall: {
        Row: {
          benutzer_id: string
          beleg_id: string | null
          gilt_ab_jahr: number
          grundanteil_hundertstel: number | null
          id: string
          kostenart_id: string
          neues_objekt_id: string | null
          objekt_id: string
          schluessel: Database["public"]["Enums"]["umlageschluessel"]
          weggefallen_am: string
        }
        Insert: {
          benutzer_id: string
          beleg_id?: string | null
          gilt_ab_jahr: number
          grundanteil_hundertstel?: number | null
          id?: string
          kostenart_id: string
          neues_objekt_id?: string | null
          objekt_id: string
          schluessel: Database["public"]["Enums"]["umlageschluessel"]
          weggefallen_am?: string
        }
        Update: {
          benutzer_id?: string
          beleg_id?: string | null
          gilt_ab_jahr?: number
          grundanteil_hundertstel?: number | null
          id?: string
          kostenart_id?: string
          neues_objekt_id?: string | null
          objekt_id?: string
          schluessel?: Database["public"]["Enums"]["umlageschluessel"]
          weggefallen_am?: string
        }
        Relationships: [
          {
            foreignKeyName: "umlagepraxis_wegfall_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_wegfall_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_wegfall_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_wegfall_neues_objekt_id_fkey"
            columns: ["neues_objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "umlagepraxis_wegfall_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      upload_abschluss: {
        Row: {
          abgeschlossen_am: string
          benutzer_id: string
          stufe: string
        }
        Insert: {
          abgeschlossen_am?: string
          benutzer_id: string
          stufe: string
        }
        Update: {
          abgeschlossen_am?: string
          benutzer_id?: string
          stufe?: string
        }
        Relationships: [
          {
            foreignKeyName: "upload_abschluss_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      verbrauchsmenge: {
        Row: {
          benutzer_id: string
          einheit_id: string | null
          eingetragen_am: string
          id: string
          jahr: number
          menge_liter: number
          nutzung_bis: string | null
          nutzung_von: string | null
          objekt_id: string
        }
        Insert: {
          benutzer_id: string
          einheit_id?: string | null
          eingetragen_am?: string
          id?: string
          jahr: number
          menge_liter: number
          nutzung_bis?: string | null
          nutzung_von?: string | null
          objekt_id: string
        }
        Update: {
          benutzer_id?: string
          einheit_id?: string | null
          eingetragen_am?: string
          id?: string
          jahr?: number
          menge_liter?: number
          nutzung_bis?: string | null
          nutzung_von?: string | null
          objekt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verbrauchsmenge_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verbrauchsmenge_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verbrauchsmenge_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      verlauf: {
        Row: {
          am: string
          benutzer_id: string
          id: string
          tabelle: string
          vorgang: string
          vorher: Json
          zeile_id: string | null
        }
        Insert: {
          am?: string
          benutzer_id: string
          id?: string
          tabelle: string
          vorgang: string
          vorher: Json
          zeile_id?: string | null
        }
        Update: {
          am?: string
          benutzer_id?: string
          id?: string
          tabelle?: string
          vorgang?: string
          vorher?: Json
          zeile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verlauf_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      vorauszahlung_zeitraum: {
        Row: {
          benutzer_id: string
          betriebskosten_cent: number
          erstellt_am: string
          gueltig_ab: string
          gueltig_ab_fruehestens: string | null
          gueltig_bis: string | null
          gueltigkeit: unknown
          heizkosten_cent: number
          herkunft: string
          herkunft_am: string
          id: string
          mietverhaeltnis_id: string
        }
        Insert: {
          benutzer_id: string
          betriebskosten_cent?: number
          erstellt_am?: string
          gueltig_ab: string
          gueltig_ab_fruehestens?: string | null
          gueltig_bis?: string | null
          gueltigkeit?: unknown
          heizkosten_cent?: number
          herkunft?: string
          herkunft_am?: string
          id?: string
          mietverhaeltnis_id: string
        }
        Update: {
          benutzer_id?: string
          betriebskosten_cent?: number
          erstellt_am?: string
          gueltig_ab?: string
          gueltig_ab_fruehestens?: string | null
          gueltig_bis?: string | null
          gueltigkeit?: unknown
          heizkosten_cent?: number
          herkunft?: string
          herkunft_am?: string
          id?: string
          mietverhaeltnis_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vorauszahlung_zeitraum_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vorauszahlung_zeitraum_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      vorwegabzug: {
        Row: {
          bemerkung: string | null
          benutzer_id: string
          bestaetigt_am: string
          betrag_cent: number
          einheit_id: string | null
          id: string
          in_pauschalmiete: boolean
          jahr: number
          kostenart_id: string
          objekt_id: string
          quelle: string
        }
        Insert: {
          bemerkung?: string | null
          benutzer_id: string
          bestaetigt_am?: string
          betrag_cent: number
          einheit_id?: string | null
          id?: string
          in_pauschalmiete?: boolean
          jahr: number
          kostenart_id: string
          objekt_id: string
          quelle: string
        }
        Update: {
          bemerkung?: string | null
          benutzer_id?: string
          bestaetigt_am?: string
          betrag_cent?: number
          einheit_id?: string | null
          id?: string
          in_pauschalmiete?: boolean
          jahr?: number
          kostenart_id?: string
          objekt_id?: string
          quelle?: string
        }
        Relationships: [
          {
            foreignKeyName: "vorwegabzug_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vorwegabzug_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vorwegabzug_kostenart_id_fkey"
            columns: ["kostenart_id"]
            isOneToOne: false
            referencedRelation: "kostenart"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vorwegabzug_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      zaehler: {
        Row: {
          art: Database["public"]["Enums"]["zaehlerart"]
          benutzer_id: string
          einheit_id: string | null
          id: string
          ist_hauptzaehler: boolean
          messeinheit: string
          nummer: string | null
          objekt_id: string
        }
        Insert: {
          art: Database["public"]["Enums"]["zaehlerart"]
          benutzer_id: string
          einheit_id?: string | null
          id?: string
          ist_hauptzaehler?: boolean
          messeinheit: string
          nummer?: string | null
          objekt_id: string
        }
        Update: {
          art?: Database["public"]["Enums"]["zaehlerart"]
          benutzer_id?: string
          einheit_id?: string | null
          id?: string
          ist_hauptzaehler?: boolean
          messeinheit?: string
          nummer?: string | null
          objekt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zaehler_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zaehler_einheit_id_fkey"
            columns: ["einheit_id"]
            isOneToOne: false
            referencedRelation: "einheit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zaehler_objekt_id_fkey"
            columns: ["objekt_id"]
            isOneToOne: false
            referencedRelation: "objekt"
            referencedColumns: ["id"]
          },
        ]
      }
      zaehlerstand: {
        Row: {
          art: Database["public"]["Enums"]["ablesungsart"]
          benutzer_id: string
          datum: string
          id: string
          wert: number
          zaehler_id: string
        }
        Insert: {
          art?: Database["public"]["Enums"]["ablesungsart"]
          benutzer_id: string
          datum: string
          id?: string
          wert: number
          zaehler_id: string
        }
        Update: {
          art?: Database["public"]["Enums"]["ablesungsart"]
          benutzer_id?: string
          datum?: string
          id?: string
          wert?: number
          zaehler_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zaehlerstand_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zaehlerstand_zaehler_id_fkey"
            columns: ["zaehler_id"]
            isOneToOne: false
            referencedRelation: "zaehler"
            referencedColumns: ["id"]
          },
        ]
      }
      zahlung: {
        Row: {
          art: Database["public"]["Enums"]["zahlungsart"]
          benutzer_id: string
          betrag_cent: number
          datum: string
          herkunft: Database["public"]["Enums"]["zahlungsherkunft"]
          id: string
          kontoumsatz_id: string | null
          miete_bestaetigt_bis: string | null
          miete_vollstaendig: boolean
          mietverhaeltnis_id: string
          umfang: string
          verwendungszweck: string | null
          vorauszahlung_vollstaendig: boolean
        }
        Insert: {
          art?: Database["public"]["Enums"]["zahlungsart"]
          benutzer_id: string
          betrag_cent: number
          datum: string
          herkunft?: Database["public"]["Enums"]["zahlungsherkunft"]
          id?: string
          kontoumsatz_id?: string | null
          miete_bestaetigt_bis?: string | null
          miete_vollstaendig?: boolean
          mietverhaeltnis_id: string
          umfang?: string
          verwendungszweck?: string | null
          vorauszahlung_vollstaendig?: boolean
        }
        Update: {
          art?: Database["public"]["Enums"]["zahlungsart"]
          benutzer_id?: string
          betrag_cent?: number
          datum?: string
          herkunft?: Database["public"]["Enums"]["zahlungsherkunft"]
          id?: string
          kontoumsatz_id?: string | null
          miete_bestaetigt_bis?: string | null
          miete_vollstaendig?: boolean
          mietverhaeltnis_id?: string
          umfang?: string
          verwendungszweck?: string | null
          vorauszahlung_vollstaendig?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "zahlung_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zahlung_kontoumsatz_id_fkey"
            columns: ["kontoumsatz_id"]
            isOneToOne: false
            referencedRelation: "kontoumsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zahlung_mietverhaeltnis_id_fkey"
            columns: ["mietverhaeltnis_id"]
            isOneToOne: false
            referencedRelation: "mietverhaeltnis"
            referencedColumns: ["id"]
          },
        ]
      }
      zuordnungsabgleich: {
        Row: {
          art: string
          ausgang: string
          beleg_id: string
          benutzer_id: string
          eingegeben: string | null
          endung_gelesen: string | null
          endung_gesetzt: string | null
          erstellt_am: string
          fehler_name: number | null
          gelesen: string | null
          gewaehlt: string | null
          grund: string | null
          id: string
          vorbelegt: boolean | null
          vorgeschlagen: string | null
        }
        Insert: {
          art: string
          ausgang: string
          beleg_id: string
          benutzer_id: string
          eingegeben?: string | null
          endung_gelesen?: string | null
          endung_gesetzt?: string | null
          erstellt_am?: string
          fehler_name?: number | null
          gelesen?: string | null
          gewaehlt?: string | null
          grund?: string | null
          id?: string
          vorbelegt?: boolean | null
          vorgeschlagen?: string | null
        }
        Update: {
          art?: string
          ausgang?: string
          beleg_id?: string
          benutzer_id?: string
          eingegeben?: string | null
          endung_gelesen?: string | null
          endung_gesetzt?: string | null
          erstellt_am?: string
          fehler_name?: number | null
          gelesen?: string | null
          gewaehlt?: string | null
          grund?: string | null
          id?: string
          vorbelegt?: boolean | null
          vorgeschlagen?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zuordnungsabgleich_beleg_id_fkey"
            columns: ["beleg_id"]
            isOneToOne: false
            referencedRelation: "beleg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zuordnungsabgleich_benutzer_id_fkey"
            columns: ["benutzer_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      nimm_bestaetigung_zurueck: {
        Args: { schritte: Json }
        Returns: Json
      }
      speichere_mietverhaeltnisse: {
        Args: { schritte: Json }
        Returns: Json
      }
      zaehle_lesen: {
        Args: { aufrufe: number; seiten: number }
        Returns: Json
      }
    }
    Enums: {
      ablesungsart:
        | "jahresablesung"
        | "zwischenablesung"
        | "schaetzung"
        | "einbau"
        | "ausbau"
      abrechnungsprinzip: "abfluss" | "leistung"
      abrechnungsstatus: "entwurf" | "geprueft" | "versendet" | "ersetzt"
      erfassungsquelle: "manuell" | "ocr" | "import"
      gesellschaftsform:
        | "gbr"
        | "egbr"
        | "erbengemeinschaft"
        | "gmbh"
        | "gmbh_co_kg"
        | "ug"
        | "ag"
        | "weg"
        | "sonstige"
      heizungsart:
        | "zentral_gas"
        | "zentral_oel"
        | "fernwaerme"
        | "waermepumpe"
        | "pellets"
        | "dezentral_etagenheizung"
        | "keine"
      mieter_rolle: "hauptmieter" | "mitmieter"
      nutzungsart: "wohnen" | "gewerbe" | "gemischt" | "garage"
      rechtsform: "privatperson" | "gesellschaft"
      umlagefaehigkeit: "ja" | "nein" | "klaerung_erforderlich"
      umlageschluessel:
        | "wohnflaeche"
        | "personen"
        | "einheiten"
        | "verbrauch"
        | "miteigentumsanteile"
        | "externe_abrechnung"
        | "direktzuordnung"
        | "nicht_umlagefaehig"
      umsatzherkunft: "datei" | "schnittstelle"
      zaehlerart: "waerme" | "warmwasser" | "kaltwasser" | "strom" | "gas"
      zahlungsart:
        | "miete"
        | "nebenkosten"
        | "kaution"
        | "nachzahlung"
        | "guthaben"
        | "sonstige"
        | "vermieter_bestaetigt"
      zahlungsherkunft: "vermieter" | "kontoumsatz"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      ablesungsart: [
        "jahresablesung",
        "zwischenablesung",
        "schaetzung",
        "einbau",
        "ausbau",
      ],
      abrechnungsprinzip: ["abfluss", "leistung"],
      abrechnungsstatus: ["entwurf", "geprueft", "versendet", "ersetzt"],
      erfassungsquelle: ["manuell", "ocr", "import"],
      gesellschaftsform: [
        "gbr",
        "egbr",
        "erbengemeinschaft",
        "gmbh",
        "gmbh_co_kg",
        "ug",
        "ag",
        "weg",
        "sonstige",
      ],
      heizungsart: [
        "zentral_gas",
        "zentral_oel",
        "fernwaerme",
        "waermepumpe",
        "pellets",
        "dezentral_etagenheizung",
        "keine",
      ],
      mieter_rolle: ["hauptmieter", "mitmieter"],
      nutzungsart: ["wohnen", "gewerbe", "gemischt", "garage"],
      rechtsform: ["privatperson", "gesellschaft"],
      umlagefaehigkeit: ["ja", "nein", "klaerung_erforderlich"],
      umlageschluessel: [
        "wohnflaeche",
        "personen",
        "einheiten",
        "verbrauch",
        "miteigentumsanteile",
        "externe_abrechnung",
        "direktzuordnung",
        "nicht_umlagefaehig",
      ],
      umsatzherkunft: ["datei", "schnittstelle"],
      zaehlerart: ["waerme", "warmwasser", "kaltwasser", "strom", "gas"],
      zahlungsart: [
        "miete",
        "nebenkosten",
        "kaution",
        "nachzahlung",
        "guthaben",
        "sonstige",
        "vermieter_bestaetigt",
      ],
      zahlungsherkunft: ["vermieter", "kontoumsatz"],
    },
  },
} as const
