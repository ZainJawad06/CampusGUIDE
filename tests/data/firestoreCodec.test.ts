import { describe, expect, it } from 'vitest';
import {
  decodeBundleItemsFromFirestore,
  decodeFirestoreDoc,
  encodeBundleItemsForFirestore,
  encodeFirestoreDoc,
} from '../../src/lib/firebase/firestoreCodec';

describe('firestoreCodec', () => {
  it('encodes and decodes location weekly timings without nested arrays', () => {
    const loc = {
      id: 'LIB-MAIN',
      timings: {
        weekly: {
          mon: [
            ['09:00', '13:00'],
            ['14:00', '17:30'],
          ],
          tue: [],
          wed: [['09:00', '17:00']],
          thu: [],
          fri: [],
          sat: [],
          sun: [],
        },
      },
    };

    const encoded = encodeFirestoreDoc('locations', loc);
    const weekly = (encoded.timings as { weekly: Record<string, unknown> }).weekly;
    expect(weekly.mon).toEqual([
      { open: '09:00', close: '13:00' },
      { open: '14:00', close: '17:30' },
    ]);
    expect(weekly.tue).toEqual([]);

    const decoded = decodeFirestoreDoc('locations', encoded);
    expect(decoded).toEqual(loc);
  });

  it('encodes and decodes override hours in bundle items', () => {
    const overrides = [
      { id: '2026-12-15_LIB-MAIN', type: 'special', hours: [['08:00', '21:00']] },
      { id: '2026-12-25_all', type: 'closed' },
    ];
    const encoded = encodeBundleItemsForFirestore('overrides', overrides);
    expect((encoded[0] as { hours: unknown }).hours).toEqual([{ open: '08:00', close: '21:00' }]);
    const decoded = decodeBundleItemsFromFirestore('overrides', encoded);
    expect(decoded).toEqual(overrides);
  });
});
