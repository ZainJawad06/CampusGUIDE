const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// Matches sequences of 7+ digits optionally separated by spaces, hyphens, dots, or parentheses, with optional +
const PHONE_REGEX = /(?:\+?\d[\d\s\-().]{5,}\d)/g;

const MAX_LOG_QUERY_LENGTH = 100;

/**
 * Strips phone-number-like and email-like strings from a search query,
 * caps length at 100 characters, and returns null if nothing meaningful remains.
 */
export function sanitizeForLog(query: string): string | null {
  if (typeof query !== 'string') return null;

  const withoutEmails = query.replace(EMAIL_REGEX, ' ');
  const withoutPhones = withoutEmails.replace(PHONE_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    return digitsOnly.length >= 7 ? ' ' : match;
  });

  const normalized = withoutPhones.replace(/\s+/g, ' ').trim();
  if (!normalized) return null;

  const capped =
    normalized.length <= MAX_LOG_QUERY_LENGTH
      ? normalized
      : normalized.slice(0, MAX_LOG_QUERY_LENGTH).trim();

  return capped.length > 0 ? capped : null;
}
