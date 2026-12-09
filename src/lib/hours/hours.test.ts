import { describe, expect, it } from 'vitest';
import type { Location, Override } from '../../data/types';
import { formatTimeOfDay, getOpenStatus } from './index';

function makeLocation(partial: Partial<Location> = {}): Location {
  return {
    id: 'FEE-COUNTER',
    category: 'admin',
    name: { en: 'Fee Counter' },
    altNames: {},
    whereText: { en: 'Block A' },
    tags: ['fees'],
    open24x7: false,
    timings: {
      weekly: {
        mon: [
          ['09:00', '13:00'],
          ['14:00', '17:00'],
        ],
        tue: [
          ['09:00', '13:00'],
          ['14:00', '17:00'],
        ],
        wed: [
          ['09:00', '13:00'],
          ['14:00', '17:00'],
        ],
        thu: [
          ['09:00', '13:00'],
          ['14:00', '17:00'],
        ],
        fri: [
          ['09:00', '13:00'],
          ['14:00', '17:00'],
        ],
        sat: [['09:00', '13:00']],
        sun: [],
      },
    },
    contacts: [],
    documents: [],
    nearbyIds: [],
    reviewedBy: {},
    updatedAt: '2026-12-08T00:00:00.000Z',
    deleted: false,
    ...partial,
  };
}

/** Creates an exact instant for an Asia/Kolkata (+05:30) wall-clock timestamp. */
function ist(isoLocal: string): Date {
  return new Date(`${isoLocal}+05:30`);
}

describe('hours library (Asia/Kolkata)', () => {
  it('evaluates exactly at the open minute as open', () => {
    const loc = makeLocation();
    // Monday 2026-12-07 09:00 IST
    const status = getOpenStatus(loc, [], ist('2026-12-07T09:00:00'));
    expect(status.state).toBe('open');
    expect(status.closesAt).toBe('13:00');
    expect(status.minutesLeft).toBe(240);
  });

  it('evaluates lunch-break boundary: closing soon at 12:30, closed at exact close minute 13:00, open at 14:00', () => {
    const loc = makeLocation();

    // 12:30 IST -> 30 minutes left -> closing_soon
    const beforeLunch = getOpenStatus(loc, [], ist('2026-12-07T12:30:00'));
    expect(beforeLunch.state).toBe('closing_soon');
    expect(beforeLunch.closesAt).toBe('13:00');
    expect(beforeLunch.minutesLeft).toBe(30);

    // Exactly at close minute 13:00 IST -> closed, nextOpen today 14:00
    const atClose = getOpenStatus(loc, [], ist('2026-12-07T13:00:00'));
    expect(atClose.state).toBe('closed');
    expect(atClose.nextOpen).toEqual({ when: 'today', time: '14:00' });

    // Mid-lunch 13:30 IST -> closed, nextOpen today 14:00
    const duringLunch = getOpenStatus(loc, [], ist('2026-12-07T13:30:00'));
    expect(duringLunch.state).toBe('closed');
    expect(duringLunch.nextOpen).toEqual({ when: 'today', time: '14:00' });

    // 14:00 IST -> open again until 17:00
    const afterLunch = getOpenStatus(loc, [], ist('2026-12-07T14:00:00'));
    expect(afterLunch.state).toBe('open');
    expect(afterLunch.closesAt).toBe('17:00');
    expect(afterLunch.minutesLeft).toBe(180);
  });

  it('evaluates Sunday closed with nextOpen tomorrow', () => {
    const loc = makeLocation();
    // Sunday 2026-12-13 11:00 IST
    const status = getOpenStatus(loc, [], ist('2026-12-13T11:00:00'));
    expect(status.state).toBe('closed');
    expect(status.nextOpen).toEqual({ when: 'tomorrow', time: '09:00' });
  });

  it('finds next open more than a day away (Saturday evening -> Monday)', () => {
    const loc = makeLocation();
    // Saturday 2026-12-12 14:00 IST (closed Sat afternoon, Sunday empty -> Monday 09:00)
    const status = getOpenStatus(loc, [], ist('2026-12-12T14:00:00'));
    expect(status.state).toBe('closed');
    expect(status.nextOpen).toEqual({ when: 'weekday', day: 'mon', time: '09:00' });
  });

  it('applies holiday override for all scope', () => {
    const loc = makeLocation();
    const overrides: Override[] = [
      {
        id: '2026-12-25_all',
        date: '2026-12-25',
        scope: 'all',
        type: 'closed',
        reason: { en: 'Public holiday' },
      },
    ];
    // Friday 2026-12-25 10:30 IST
    const status = getOpenStatus(loc, overrides, ist('2026-12-25T10:30:00'));
    expect(status.state).toBe('override_closed');
    expect(status.reason?.en).toBe('Public holiday');
    expect(status.nextOpen).toEqual({ when: 'tomorrow', time: '09:00' });
  });

  it('applies location-scope override and prioritizes location scope over all scope', () => {
    const loc = makeLocation({ id: 'CANTEEN-1' });
    const overrides: Override[] = [
      {
        id: '2026-12-10_all',
        date: '2026-12-10',
        scope: 'all',
        type: 'closed',
        reason: { en: 'Campus holiday' },
      },
      {
        id: '2026-12-10_CANTEEN-1',
        date: '2026-12-10',
        scope: 'CANTEEN-1',
        type: 'special',
        hours: [['10:00', '14:00']],
        reason: { en: 'Holiday brunch hours' },
      },
    ];
    const status = getOpenStatus(loc, overrides, ist('2026-12-10T11:00:00'));
    expect(status.state).toBe('open');
    expect(status.closesAt).toBe('14:00');
    expect(status.reason?.en).toBe('Holiday brunch hours');

    // Location closed override only affects that location
    const otherLoc = makeLocation({ id: 'LIB-MAIN' });
    const locClosedOverrides: Override[] = [
      {
        id: '2026-12-11_CANTEEN-1',
        date: '2026-12-11',
        scope: 'CANTEEN-1',
        type: 'closed',
        reason: { en: 'Deep cleaning' },
      },
    ];
    expect(getOpenStatus(loc, locClosedOverrides, ist('2026-12-11T10:00:00')).state).toBe(
      'override_closed',
    );
    expect(getOpenStatus(otherLoc, locClosedOverrides, ist('2026-12-11T10:00:00')).state).toBe(
      'open',
    );
  });

  it('applies special-hours override accurately', () => {
    const loc = makeLocation({ id: 'LIB-MAIN' });
    const overrides: Override[] = [
      {
        id: '2026-12-15_LIB-MAIN',
        date: '2026-12-15',
        scope: 'LIB-MAIN',
        type: 'special',
        hours: [['08:00', '21:00']],
        reason: { en: 'Exam extended hours' },
      },
    ];
    const openLate = getOpenStatus(loc, overrides, ist('2026-12-15T20:15:00'));
    expect(openLate.state).toBe('closing_soon');
    expect(openLate.closesAt).toBe('21:00');
    expect(openLate.minutesLeft).toBe(45);
    expect(openLate.reason?.en).toBe('Exam extended hours');
  });

  it('handles open24x7 locations', () => {
    const loc = makeLocation({ id: 'GATE-MAIN', open24x7: true });
    const status = getOpenStatus(loc, [], ist('2026-12-13T03:15:00'));
    expect(status.state).toBe('open');
    expect(status.open24x7).toBe(true);
  });

  it('handles midnight-crossing intervals on both sides of midnight', () => {
    const nightHub = makeLocation({
      id: 'NIGHT-SNACK-HUB',
      timings: {
        weekly: {
          mon: [['20:00', '01:00']],
          tue: [['20:00', '01:00']],
          wed: [['20:00', '01:00']],
          thu: [['20:00', '01:00']],
          fri: [['20:00', '01:00']],
          sat: [['20:00', '01:00']],
          sun: [['20:00', '01:00']],
        },
      },
    });

    // Monday 22:30 IST -> open, 150 minutes left until 01:00
    const lateEvening = getOpenStatus(nightHub, [], ist('2026-12-07T22:30:00'));
    expect(lateEvening.state).toBe('open');
    expect(lateEvening.closesAt).toBe('01:00');
    expect(lateEvening.minutesLeft).toBe(150);

    // Tuesday 00:30 IST -> still open from Monday's slot, closing_soon (30 min left)
    const afterMidnight = getOpenStatus(nightHub, [], ist('2026-12-08T00:30:00'));
    expect(afterMidnight.state).toBe('closing_soon');
    expect(afterMidnight.closesAt).toBe('01:00');
    expect(afterMidnight.minutesLeft).toBe(30);

    // Tuesday 01:00 IST -> closed, nextOpen today at 20:00
    const atOneAm = getOpenStatus(nightHub, [], ist('2026-12-08T01:00:00'));
    expect(atOneAm.state).toBe('closed');
    expect(atOneAm.nextOpen).toEqual({ when: 'today', time: '20:00' });
  });

  it('returns no_timings when all weekly slots are empty and not 24x7', () => {
    const loc = makeLocation({
      open24x7: false,
      timings: {
        weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
      },
    });
    expect(getOpenStatus(loc, [], ist('2026-12-07T10:00:00'))).toEqual({ state: 'no_timings' });
  });

  it('formats time in both 12-hour and 24-hour preferences', () => {
    expect(formatTimeOfDay('17:00', 'en-IN', false)).toBe('17:00');
    expect(formatTimeOfDay('17:00', 'en-IN', true).toLowerCase()).toContain('5');
    expect(formatTimeOfDay('17:00', 'en-IN', true).toLowerCase()).toContain('pm');
  });
});
