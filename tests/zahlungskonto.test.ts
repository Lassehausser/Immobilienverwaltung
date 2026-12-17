// Das Zahlungskonto auf den Dokumenten an den Mieter. ADR 0243, Migration 0071.
//
// Ohne Datenbank: die Pruefung der IBAN, die Pruefung der Eingabe und die
// Regel, welches Konto fuer ein Haus gilt. Die beiden Schreibwege sind
// Durchreichen an `update` und haengen an Zugriffsregeln, die es seit 0001
// gibt; die neuen Spalten haelt ausserdem die Bedingung in Migration 0071.
//
// Die IBANs sind die bekannten Beispiele aus Lehrbuechern und Bankunterlagen,
// keine echten Konten (ADR 0018).

import { describe, expect, it } from 'vitest';
import { ibanInGruppen, ibanMangel, normalisiereIban } from '@/lib/iban';
import { geltendesZahlungskonto, pruefeZahlungskonto } from '@/lib/server/zahlungskonto';

const GUELTIG = 'DE89370400440532013000';

describe('ibanMangel', () => {
  it('nimmt eine gueltige IBAN, auch mit Leerzeichen und klein geschrieben', () => {
    expect(ibanMangel(GUELTIG)).toBeNull();
    expect(ibanMangel('de89 3704 0044 0532 0130 00')).toBeNull();
    expect(ibanMangel('DE02120300000000202051')).toBeNull();
  });

  it('nimmt eine auslaendische IBAN mit anderer Laenge', () => {
    expect(ibanMangel('AT611904300234573201')).toBeNull();
    expect(ibanMangel('GB29NWBK60161331926819')).toBeNull();
  });

  it('weist eine vertippte Ziffer an der Pruefziffer ab', () => {
    expect(ibanMangel('DE89370400440532013001')).toMatch(/Prüfziffer/);
  });

  it('weist zwei vertauschte Ziffern ab', () => {
    expect(ibanMangel('DE89370400440532010300')).toMatch(/Prüfziffer/);
  });

  it('nennt die Laenge, wenn eine deutsche IBAN zu kurz ist', () => {
    expect(ibanMangel('DE8937040044053201300')).toBe('Eine deutsche IBAN hat 22 Zeichen, diese hat 21.');
  });

  it('weist leere Eingabe und fremde Form ab', () => {
    expect(ibanMangel('   ')).toBe('Die IBAN fehlt.');
    expect(ibanMangel('1234567890')).toMatch(/nicht die Form/);
    expect(ibanMangel('DE89-3704-0044')).toMatch(/nicht die Form/);
  });
});

describe('Schreibweise', () => {
  it('speichert ohne Leerzeichen und gross', () => {
    expect(normalisiereIban(' de89 3704 0044 0532 0130 00 ')).toBe(GUELTIG);
  });

  it('zeigt in Vierergruppen', () => {
    expect(ibanInGruppen(GUELTIG)).toBe('DE89 3704 0044 0532 0130 00');
  });
});

describe('pruefeZahlungskonto', () => {
  it('bringt die Eingabe in die Form der Spalten', () => {
    expect(pruefeZahlungskonto({ iban: 'de89 3704 0044 0532 0130 00', kontoinhaber: '  Muster GbR ' }))
      .toEqual({ ok: true, wert: { iban: GUELTIG, kontoinhaber: 'Muster GbR' } });
  });

  it('macht aus einem leeren Kontoinhaber keinen', () => {
    expect(pruefeZahlungskonto({ iban: GUELTIG, kontoinhaber: '  ' }))
      .toEqual({ ok: true, wert: { iban: GUELTIG, kontoinhaber: null } });
    expect(pruefeZahlungskonto({ iban: GUELTIG }))
      .toEqual({ ok: true, wert: { iban: GUELTIG, kontoinhaber: null } });
  });

  it('nimmt null als Entfernen', () => {
    expect(pruefeZahlungskonto(null)).toEqual({ ok: true, wert: null });
  });

  it('nennt den Mangel der IBAN am Feld', () => {
    const ergebnis = pruefeZahlungskonto({ iban: 'DE89370400440532013001', kontoinhaber: null });
    expect(ergebnis).toMatchObject({ ok: false, code: 'angaben_unvollstaendig', feld: 'iban' });
  });

  it('weist einen Rumpf ab, der kein Zahlungskonto ist', () => {
    expect(pruefeZahlungskonto('DE89370400440532013000')).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(pruefeZahlungskonto(undefined)).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(pruefeZahlungskonto({ kontoinhaber: 'X' })).toMatchObject({ ok: false, feld: 'iban' });
    expect(pruefeZahlungskonto({ iban: GUELTIG, kontoinhaber: 7 })).toMatchObject({ ok: false, feld: 'kontoinhaber' });
  });
});

describe('geltendesZahlungskonto', () => {
  const profilKonto = { iban: GUELTIG, kontoinhaber: null };
  const hausKonto = { iban: 'DE02120300000000202051', kontoinhaber: 'Haus Nord GbR' };

  it('nimmt das Konto des Hauses vor dem des Profils', () => {
    expect(geltendesZahlungskonto(
      { anzeigename: 'Muster GbR', zahlungskonto: profilKonto },
      { zahlungskonto: hausKonto },
    )).toEqual({ ...hausKonto, herkunft: 'objekt', inhaber_gedruckt: 'Haus Nord GbR' });
  });

  it('faellt auf das Profil zurueck, und der Inhaber ist dann der Absender', () => {
    expect(geltendesZahlungskonto(
      { anzeigename: 'Muster GbR', zahlungskonto: profilKonto },
      { zahlungskonto: null },
    )).toEqual({ ...profilKonto, herkunft: 'profil', inhaber_gedruckt: 'Muster GbR' });
  });

  it('druckt auch beim Konto des Hauses den Absender, wenn kein Inhaber genannt ist', () => {
    expect(geltendesZahlungskonto(
      { anzeigename: 'Muster GbR', zahlungskonto: null },
      { zahlungskonto: { iban: GUELTIG, kontoinhaber: null } },
    )?.inhaber_gedruckt).toBe('Muster GbR');
  });

  it('gibt keines, wenn weder Haus noch Profil eines haben', () => {
    expect(geltendesZahlungskonto({ anzeigename: 'Muster GbR', zahlungskonto: null }, null)).toBeNull();
  });
});
