import { describe, expect, it } from 'vitest';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  LocationSchema,
  TimingsSchema,
  getText,
  missingLanguages,
} from '../src/data/schemas';

const validWeekly = {
  mon: [['09:00', '17:00']],
  tue: [['09:00', '17:00']],
  wed: [['09:00', '17:00']],
  thu: [['09:00', '17:00']],
  fri: [['09:00', '17:00']],
  sat: [],
  sun: [],
};

const validLocation = {
  id: 'ADM-OFFICE',
  category: 'admin',
  name: { en: 'Admission Office', kn: 'ಪ್ರವೇಶ ಕಚೇರಿ' },
  altNames: { en: ['Admissions'] },
  whereText: { en: 'Ground floor, Block A' },
  tags: ['admissions'],
  timings: { weekly: validWeekly },
  open24x7: false,
  contacts: [{ label: { en: 'Helpdesk' }, phone: '+91-00000-00000' }],
  documents: [{ label: { en: 'ID Card' } }],
  nearbyIds: ['GATE-MAIN'],
  reviewedBy: { en: 'Admin Dept' },
  updatedAt: '2026-01-15T09:00:00.000Z',
  deleted: false,
};

describe('zod schemas', () => {
  it('accepts valid dataset config and location', () => {
    const cfgRes = DatasetConfigSchema.safeParse({
      id: 'demo-campus',
      name: { en: 'Demo Campus' },
      isDemo: true,
      status: 'active',
      languages: ['en', 'kn'],
      defaultLanguage: 'en',
      timezone: 'Asia/Kolkata',
      supervisor: {
        name: 'Coordinator',
        role: 'Lead',
        email: 'coord@example.invalid',
        phone: '+91-00000-00000',
      },
      qrBaseUrl: 'https://campusguide.example.invalid/c/demo-campus/l/',
    });
    expect(cfgRes.success).toBe(true);

    const locRes = LocationSchema.safeParse(validLocation);
    expect(locRes.success).toBe(true);
  });

  it('rejects bad HH:MM timings or identical open/close times', () => {
    const badFormat = TimingsSchema.safeParse({
      weekly: { ...validWeekly, mon: [['25:00', '17:00']] },
    });
    expect(badFormat.success).toBe(false);

    const sameTime = TimingsSchema.safeParse({
      weekly: { ...validWeekly, mon: [['09:00', '09:00']] },
    });
    expect(sameTime.success).toBe(false);
  });

  it('rejects invalid location id', () => {
    const lowercaseId = LocationSchema.safeParse({
      ...validLocation,
      id: 'adm-office',
    });
    expect(lowercaseId.success).toBe(false);

    const badChars = LocationSchema.safeParse({
      ...validLocation,
      id: 'ADM_OFFICE!',
    });
    expect(badChars.success).toBe(false);
  });

  it('rejects missing English name', () => {
    const missingEn = LocationSchema.safeParse({
      ...validLocation,
      name: { kn: 'ಪ್ರವೇಶ ಕಚೇರಿ' },
    });
    expect(missingEn.success).toBe(false);

    const blankEn = LocationSchema.safeParse({
      ...validLocation,
      name: { en: '   ' },
    });
    expect(blankEn.success).toBe(false);
  });

  it('rejects ambiguity group with fewer than two options', () => {
    const oneOption = AmbiguityGroupSchema.safeParse({
      id: 'AMB-1',
      terms: { en: ['canteen'] },
      options: [{ locationId: 'CANTEEN-MAIN', difference: { en: 'Only one option' } }],
    });
    expect(oneOption.success).toBe(false);
  });
});

describe('getText and missingLanguages', () => {
  it('falls back to English when requested language is absent or blank', () => {
    const label = { en: 'Main Gate', kn: 'ಮುಖ್ಯ ದ್ವಾರ', hi: '   ' };
    expect(getText(label, 'kn')).toBe('ಮುಖ್ಯ ದ್ವಾರ');
    expect(getText(label, 'hi')).toBe('Main Gate');
    expect(getText(label, 'ta')).toBe('Main Gate');
  });

  it('detects missing required languages across all L10n fields in an item', () => {
    const item = {
      id: 'GATE-MAIN',
      name: { en: 'Main Gate', kn: 'ಮುಖ್ಯ ದ್ವಾರ', hi: '' },
      whereText: { en: 'South entrance', kn: 'ದಕ್ಷಿಣ ಪ್ರವೇಶ' },
      contacts: [{ label: { en: 'Security', kn: 'ಭದ್ರತೆ' }, phone: '+91-00000-00000' }],
    };

    expect(missingLanguages(item, ['en', 'kn', 'hi', 'ta'])).toEqual(['hi', 'ta']);
    expect(missingLanguages(item, ['en', 'kn'])).toEqual([]);
  });
});

describe('DatasetConfigSchema qrBaseUrl validation', () => {
  const baseConfig = {
    id: 'demo-campus',
    name: { en: 'Demo Campus' },
    isDemo: true,
    status: 'draft' as const,
    languages: ['en' as const],
    defaultLanguage: 'en' as const,
    timezone: 'Asia/Kolkata',
    supervisor: {
      name: 'Admin',
      role: 'Supervisor',
      email: 'admin@example.invalid',
      phone: '+91 00000 00000',
    },
  };

  it('accepts https:// and http://localhost URLs', () => {
    expect(
      DatasetConfigSchema.safeParse({ ...baseConfig, qrBaseUrl: 'https://example.invalid' })
        .success,
    ).toBe(true);
    expect(
      DatasetConfigSchema.safeParse({ ...baseConfig, qrBaseUrl: 'http://localhost:5173' }).success,
    ).toBe(true);
  });

  it('rejects javascript: and data: URLs', () => {
    expect(
      DatasetConfigSchema.safeParse({ ...baseConfig, qrBaseUrl: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(
      DatasetConfigSchema.safeParse({ ...baseConfig, qrBaseUrl: 'data:text/html,hi' }).success,
    ).toBe(false);
  });
});
