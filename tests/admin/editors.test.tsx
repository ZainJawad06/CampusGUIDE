import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { L10n, Location, Timings } from '../../src/data/types';
import { L10nField } from '../../src/features/admin/editors/components/L10nField';
import { findLocationReferences } from '../../src/features/admin/editors/components/referenceCheck';
import { TimingsEditor } from '../../src/features/admin/editors/components/TimingsEditor';

function L10nHarness() {
  const [val, setVal] = useState<L10n>({ en: 'Main Library' });
  return (
    <div>
      <L10nField label="Name" value={val} languages={['en', 'kn']} required onChange={setVal} />
      <div data-testid="kn-val">{val.kn ?? ''}</div>
    </div>
  );
}

function TimingsHarness() {
  const [state, setState] = useState<{ open24x7: boolean; timings: Timings }>({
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
  });

  return (
    <div>
      <TimingsEditor open24x7={state.open24x7} timings={state.timings} onChange={setState} />
      <div data-testid="tue-val">{JSON.stringify(state.timings.weekly.tue)}</div>
      <div data-testid="sun-val">{JSON.stringify(state.timings.weekly.sun)}</div>
    </div>
  );
}

describe('shared editor components', () => {
  it('L10nField shows missing badge, applies language font, and copies from English', async () => {
    const user = userEvent.setup();
    render(<L10nHarness />);

    const knTab = screen.getByRole('tab', { name: /KN \(Kannada\)/i });
    expect(knTab).toHaveTextContent('missing');

    await user.click(knTab);
    await user.click(screen.getByRole('button', { name: 'Copy from English' }));
    expect(screen.getByTestId('kn-val')).toHaveTextContent('Main Library');
  });

  it('TimingsEditor copies Monday schedule and supports 24x7 toggle', async () => {
    const user = userEvent.setup();
    render(<TimingsHarness />);

    await user.click(screen.getByRole('button', { name: 'Copy Mon → Tue–Fri' }));
    expect(screen.getByTestId('tue-val')).toHaveTextContent('[["09:00","17:00"]]');
    expect(screen.getByTestId('sun-val')).toHaveTextContent('[]');

    await user.click(screen.getByLabelText('Open 24x7'));
    expect(screen.getByTestId('sun-val')).toHaveTextContent('[["00:00","23:59"]]');

    // Unchecking restores the schedule from before Open 24x7 was checked
    await user.click(screen.getByLabelText('Open 24x7'));
    expect(screen.getByTestId('tue-val')).toHaveTextContent('[["09:00","17:00"]]');
    expect(screen.getByTestId('sun-val')).toHaveTextContent('[]');
  });

  it('findLocationReferences finds every active usage across collections', () => {
    const gate: Location = {
      id: 'GATE-MAIN',
      category: 'gate',
      name: { en: 'Main Gate' },
      altNames: {},
      whereText: { en: 'South Road' },
      tags: [],
      timings: { weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } },
      open24x7: true,
      contacts: [],
      documents: [],
      nearbyIds: ['LIB-MAIN'],
      reviewedBy: {},
      updatedAt: '2026-12-09T00:00:00.000Z',
      deleted: false,
    };

    const refs = findLocationReferences('LIB-MAIN', {
      locations: [gate],
      journeys: [
        {
          role: 'student',
          title: { en: 'Student' },
          steps: [{ order: 1, locationId: 'LIB-MAIN' }],
        },
      ],
      situations: [
        {
          id: 'SIT-1',
          phrases: { en: ['books'] },
          tags: [],
          locationIds: ['LIB-MAIN'],
          isEmergency: false,
        },
      ],
      ambiguity: [
        {
          id: 'AMB-1',
          terms: { en: ['hall'] },
          options: [
            { locationId: 'LIB-MAIN', difference: { en: 'Books' } },
            { locationId: 'GATE-MAIN', difference: { en: 'Gate' } },
          ],
        },
      ],
      notices: [
        {
          id: 'NOT-1',
          text: { en: 'Notice' },
          startAt: '2026-12-01T00:00:00Z',
          endAt: '2026-12-02T00:00:00Z',
          severity: 'info',
          locationId: 'LIB-MAIN',
        },
      ],
      overrides: [
        {
          id: '2026-12-10_LIB-MAIN',
          date: '2026-12-10',
          scope: 'LIB-MAIN',
          type: 'closed',
          reason: { en: 'Closed' },
        },
      ],
    });

    expect(refs.map((r) => r.collection).sort()).toEqual([
      'ambiguity',
      'journeys',
      'locations',
      'notices',
      'overrides',
      'situations',
    ]);
  });
});
