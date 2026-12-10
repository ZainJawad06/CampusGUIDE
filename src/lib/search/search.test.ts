import { describe, expect, it } from 'vitest';
import type { DatasetData } from '../../data/types';
import { createSearchIndex, runSearchWithIndex, sanitizeForLog, searchCampus } from './index';

function ist(isoLocal: string): Date {
  return new Date(`${isoLocal}+05:30`);
}

function makeDataset(): DatasetData {
  return {
    config: {
      id: 'demo',
      name: { en: 'Demo College' },
      isDemo: true,
      status: 'active',
      languages: ['en', 'kn', 'hi', 'ta', 'te'],
      defaultLanguage: 'en',
      timezone: 'Asia/Kolkata',
      supervisor: {
        name: 'Demo Supervisor',
        role: 'Supervisor',
        email: 'sup@example.com',
        phone: '+91 00000 00099',
      },
      qrBaseUrl: 'https://example.invalid/c/demo/l/',
    },
    locations: [
      {
        id: 'CANTEEN-1',
        category: 'food',
        name: { en: 'Main Canteen', kn: 'ಮುಖ್ಯ ಕ್ಯಾಂಟೀನ್', hi: 'मुख्य कैंटीन' },
        altNames: { roman: ['bhojana shala', 'dining hall'] },
        description: { en: 'Full meals and breakfast dining hall.' },
        whereText: { en: 'Block B Ground Floor' },
        tags: ['food', 'meals', 'lunch'],
        open24x7: false,
        timings: {
          weekly: {
            mon: [['08:00', '15:00']],
            tue: [['08:00', '15:00']],
            wed: [['08:00', '15:00']],
            thu: [['08:00', '15:00']],
            fri: [['08:00', '15:00']],
            sat: [['08:00', '15:00']],
            sun: [],
          },
        },
        contacts: [],
        documents: [],
        nearbyIds: [],
        reviewedBy: {},
        updatedAt: '2026-12-08T00:00:00.000Z',
        deleted: false,
      },
      {
        id: 'CAFE-1',
        category: 'food',
        name: { en: 'Campus Coffee Cafe', kn: 'ಕ್ಯಾಂಪಸ್ ಕಾಫಿ ಕೆಫೆ' },
        altNames: { roman: ['coffee shop', 'chai adda'] },
        description: { en: 'Tea, coffee, juice, and afternoon snacks.' },
        whereText: { en: 'Near Central Quad' },
        tags: ['coffee', 'tea', 'snacks'],
        open24x7: false,
        timings: {
          weekly: {
            mon: [['09:00', '19:00']],
            tue: [['09:00', '19:00']],
            wed: [['09:00', '19:00']],
            thu: [['09:00', '19:00']],
            fri: [['09:00', '19:00']],
            sat: [['09:00', '18:00']],
            sun: [],
          },
        },
        contacts: [],
        documents: [],
        nearbyIds: [],
        reviewedBy: {},
        updatedAt: '2026-12-08T00:00:00.000Z',
        deleted: false,
      },
      {
        id: 'LIB-MAIN',
        category: 'academic',
        name: {
          en: 'Central Library',
          kn: 'ಕೇಂದ್ರ ಗ್ರಂಥಾಲಯ',
          hi: 'केंद्रीय पुस्तकालय',
          ta: 'மைய நூலகம்',
          te: 'కేంద్ర గ్రంథాలయం',
        },
        altNames: { roman: ['granthalaya', 'pustakalaya', 'reading room'] },
        description: { en: 'Quiet study hall and textbook borrowing.' },
        whereText: { en: 'Block C First Floor' },
        tags: ['books', 'study', 'quiet'],
        open24x7: false,
        timings: {
          weekly: {
            mon: [['08:30', '20:00']],
            tue: [['08:30', '20:00']],
            wed: [['08:30', '20:00']],
            thu: [['08:30', '20:00']],
            fri: [['08:30', '20:00']],
            sat: [['09:00', '17:00']],
            sun: [],
          },
        },
        contacts: [],
        documents: [],
        nearbyIds: [],
        reviewedBy: {},
        updatedAt: '2026-12-08T00:00:00.000Z',
        deleted: false,
      },
      {
        id: 'MED-ROOM',
        category: 'medical',
        name: { en: 'Campus Medical Room' },
        altNames: { roman: ['doctor room', 'clinic'] },
        description: { en: 'First aid, nurse, and campus doctor.' },
        whereText: { en: 'Near Main Gate' },
        tags: ['doctor', 'first-aid', 'clinic'],
        open24x7: true,
        timings: {
          weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
        },
        contacts: [],
        documents: [],
        nearbyIds: [],
        reviewedBy: {},
        updatedAt: '2026-12-08T00:00:00.000Z',
        deleted: false,
      },
      {
        id: 'LAB-COMP-B',
        category: 'academic',
        name: { en: 'Computer Science Lab' },
        altNames: {},
        description: { en: 'Programming practicals and systems lab.' },
        whereText: { en: 'Block B Second Floor' },
        tags: ['practical', 'coding'],
        open24x7: false,
        timings: {
          weekly: {
            mon: [['09:00', '17:00']],
            tue: [],
            wed: [],
            thu: [],
            fri: [],
            sat: [],
            sun: [],
          },
        },
        contacts: [],
        documents: [],
        nearbyIds: [],
        reviewedBy: {},
        updatedAt: '2026-12-08T00:00:00.000Z',
        deleted: false,
      },
      {
        id: 'LAB-PHYS',
        category: 'academic',
        name: { en: 'Physics Lab' },
        altNames: {},
        description: { en: 'Optics and first-year physics practicals.' },
        whereText: { en: 'Block C Ground Floor' },
        tags: ['practical', 'physics'],
        open24x7: false,
        timings: {
          weekly: {
            mon: [['09:00', '17:00']],
            tue: [],
            wed: [],
            thu: [],
            fri: [],
            sat: [],
            sun: [],
          },
        },
        contacts: [],
        documents: [],
        nearbyIds: [],
        reviewedBy: {},
        updatedAt: '2026-12-08T00:00:00.000Z',
        deleted: false,
      },
    ],
    journeys: [],
    situations: [
      {
        id: 'SIT-HUNGRY',
        phrases: {
          en: ['i am hungry', 'where can i eat', 'need food'],
          roman: ['bhook lagi hai', 'hasivu agtide'],
        },
        tags: ['hungry', 'food', 'eat', 'snacks'],
        locationIds: ['CANTEEN-1', 'CAFE-1'],
        isEmergency: false,
      },
      {
        id: 'SIT-DIZZY',
        phrases: {
          en: ['i feel dizzy', 'someone fainted'],
          roman: ['chakkar aa raha hai'],
        },
        tags: ['dizzy', 'sick', 'doctor', 'fainted'],
        locationIds: ['MED-ROOM'],
        isEmergency: true,
      },
    ],
    ambiguity: [
      {
        id: 'AMB-CANTEEN',
        terms: {
          en: ['canteen', 'mess'],
          roman: ['canteen', 'hotel'],
          kn: ['ಕ್ಯಾಂಟೀನ್'],
        },
        options: [
          { locationId: 'CANTEEN-1', difference: { en: 'Full meals and lunch' } },
          { locationId: 'CAFE-1', difference: { en: 'Tea, coffee, and snacks' } },
        ],
      },
    ],
    notices: [],
    emergency: [],
    overrides: [],
    meta: {
      source: 'bundled',
      version: '1',
      updatedAt: '2026-12-08T00:00:00.000Z',
    },
  };
}

describe('search library', () => {
  const dataset = makeDataset();
  const index = createSearchIndex(dataset);

  it('returns ambiguity outcome on an ambiguity term', () => {
    const res = runSearchWithIndex('canteen', index);
    expect(res.outcome).toBe('ambiguity');
    if (res.outcome === 'ambiguity') {
      expect(res.group.id).toBe('AMB-CANTEEN');
      expect(res.options.map((o) => o.locationId)).toEqual(['CANTEEN-1', 'CAFE-1']);
    }
  });

  it('returns single outcome on exact location name', () => {
    const res = runSearchWithIndex('Central Library', index);
    expect(res).toEqual({ outcome: 'single', locationId: 'LIB-MAIN' });
  });

  it('returns list outcome when multiple locations share a tag', () => {
    const res = runSearchWithIndex('practical', index);
    expect(res.outcome).toBe('list');
    if (res.outcome === 'list') {
      expect(res.locationIds).toContain('LAB-COMP-B');
      expect(res.locationIds).toContain('LAB-PHYS');
    }
  });

  it('returns none outcome when nothing matches', () => {
    const res = searchCampus('zxqvbnm9876', dataset);
    expect(res).toEqual({ outcome: 'none' });
  });

  it('resolves a romanised-name query', () => {
    const res = runSearchWithIndex('granthalaya', index);
    expect(res).toEqual({ outcome: 'single', locationId: 'LIB-MAIN' });
  });

  it('resolves a cross-language query regardless of UI language', () => {
    const knRes = runSearchWithIndex('ಕೇಂದ್ರ ಗ್ರಂಥಾಲಯ', index);
    expect(knRes).toEqual({ outcome: 'single', locationId: 'LIB-MAIN' });

    const taRes = runSearchWithIndex('மைய நூலகம்', index);
    expect(taRes).toEqual({ outcome: 'single', locationId: 'LIB-MAIN' });
  });

  it('returns an emergency situation with isEmergency = true', () => {
    const res = runSearchWithIndex('I feel dizzy', index);
    expect(res.outcome).toBe('situation');
    if (res.outcome === 'situation') {
      expect(res.isEmergency).toBe(true);
      expect(res.locationIds).toEqual(['MED-ROOM']);
    }
  });

  it('sorts time-aware situations to prefer places open now', () => {
    // At 4:00 PM Monday IST: CANTEEN-1 closed at 15:00, CAFE-1 open until 19:00
    const afternoonRes = runSearchWithIndex('I am hungry and it is 4 PM', index, {
      now: ist('2026-12-07T16:00:00'),
    });
    expect(afternoonRes.outcome).toBe('situation');
    if (afternoonRes.outcome === 'situation') {
      expect(afternoonRes.locationIds[0]).toBe('CAFE-1');
    }

    // At 12:00 PM Monday IST: both open -> keeps original order (CANTEEN-1 first)
    const noonRes = runSearchWithIndex('I am hungry', index, {
      now: ist('2026-12-07T12:00:00'),
    });
    expect(noonRes.outcome).toBe('situation');
    if (noonRes.outcome === 'situation') {
      expect(noonRes.locationIds[0]).toBe('CANTEEN-1');
    }
  });
});

describe('sanitizeForLog', () => {
  it('strips phone numbers and returns null if nothing remains', () => {
    expect(sanitizeForLog('call +91 98765 43210 for hostel')).toBe('call for hostel');
    expect(sanitizeForLog('9876543210')).toBeNull();
  });

  it('strips email addresses', () => {
    expect(sanitizeForLog('contact student.name@college.edu about fee')).toBe('contact about fee');
    expect(sanitizeForLog('person@example.com')).toBeNull();
  });

  it('caps long text at 100 characters', () => {
    const longText = 'where is the scholarship renewal counter '.repeat(6);
    const sanitized = sanitizeForLog(longText);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.length).toBeLessThanOrEqual(100);
  });

  it('returns null for blank or whitespace-only queries', () => {
    expect(sanitizeForLog('   ')).toBeNull();
  });
});
