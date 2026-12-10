const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// Matches sequences of 7+ digits possibly separated by spaces, hyphens, dots, or parentheses, with optional + prefix.
const PHONE_REGEX = /(?:\+?\d[\d\s\-().]{5,}\d)/g;

export function stripPersonalIdentifiers(input: string): string {
  const withoutEmails = input.replace(EMAIL_REGEX, ' ');
  const withoutPhones = withoutEmails.replace(PHONE_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    return digitsOnly.length >= 7 ? ' ' : match;
  });
  return withoutPhones.replace(/\s+/g, ' ').trim();
}

export function sanitizeText(input: string, maxLength: number): string {
  const cleaned = stripPersonalIdentifiers(input);
  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;
  return cleaned.slice(0, maxLength).trim();
}

export function sanitizeSearchQuery(query: string): string {
  return sanitizeText(query, 100);
}

export function sanitizeFeedbackMessage(message: string): string {
  return sanitizeText(message, 300);
}

export function isVerifiedDisplayPhone(phone: string, allowDemoPlaceholder: boolean): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return false;
  if (/TODO-VERIFY|XXXXX|UNVERIFIED/i.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7) return false;
  if (!allowDemoPlaceholder && /00000/.test(digits)) return false;
  return true;
}

export interface ClientWriteGuardOptions {
  minIntervalMs?: number;
  now?: () => number;
}

export class ClientWriteGuard {
  private readonly seenKeys = new Set<string>();
  private lastWriteMs = -Infinity;
  private readonly minIntervalMs: number;
  private readonly now: () => number;

  constructor(options: ClientWriteGuardOptions = {}) {
    this.minIntervalMs = options.minIntervalMs ?? 1500;
    this.now = options.now ?? (() => Date.now());
  }

  /**
   * Returns true if the write should proceed; false if deduplicated or throttled.
   */
  canWrite(dedupeKey?: string): boolean {
    if (dedupeKey && this.seenKeys.has(dedupeKey)) {
      return false;
    }

    const current = this.now();
    if (current - this.lastWriteMs < this.minIntervalMs) {
      return false;
    }

    this.lastWriteMs = current;
    if (dedupeKey) {
      this.seenKeys.add(dedupeKey);
    }
    return true;
  }

  reset(): void {
    this.seenKeys.clear();
    this.lastWriteMs = -Infinity;
  }
}
