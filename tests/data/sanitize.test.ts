import { describe, expect, it } from 'vitest';
import {
  ClientWriteGuard,
  sanitizeFeedbackMessage,
  sanitizeSearchQuery,
  sanitizeText,
} from '../../src/data/sanitize';

describe('sanitize helpers', () => {
  it('strips phone numbers and email addresses and collapses whitespace', () => {
    expect(
      sanitizeFeedbackMessage(
        '  Call me at +91 98765 43210 or email student.test@college.edu   thanks! ',
      ),
    ).toBe('Call me at or email thanks!');
    expect(sanitizeSearchQuery('reach 9876543210   room')).toBe('reach room');
    expect(sanitizeText('   ', 100)).toBe('');
    expect(sanitizeText('+91 9876543210', 100)).toBe('');
  });

  it('caps query at 100 chars and feedback message at 300 chars', () => {
    expect(sanitizeSearchQuery('a'.repeat(150))).toHaveLength(100);
    expect(sanitizeFeedbackMessage('b'.repeat(400))).toHaveLength(300);
  });

  it('deduplicates and throttles client writes per session', () => {
    let nowMs = 10_000;
    const guard = new ClientWriteGuard({ minIntervalMs: 1000, now: () => nowMs });

    expect(guard.canWrite('demo:en:library')).toBe(true);
    // Immediate repeat -> throttled & deduplicated
    expect(guard.canWrite('demo:en:library')).toBe(false);
    // Different key within throttle window -> throttled
    expect(guard.canWrite('demo:en:canteen')).toBe(false);

    nowMs += 1500;
    // Same key after window -> still deduplicated
    expect(guard.canWrite('demo:en:library')).toBe(false);
    // New key after window -> allowed
    expect(guard.canWrite('demo:en:canteen')).toBe(true);
  });
});
