import QRCode from 'qrcode';
import type { LanguageCode } from '../../i18n/languages';

export const MIN_QR_SIZE_CM = 4;
export const MAX_QR_SIZE_CM = 6;

export function clampQrSizeCm(cm: number): number {
  if (!Number.isFinite(cm)) return MIN_QR_SIZE_CM;
  return Math.min(MAX_QR_SIZE_CM, Math.max(MIN_QR_SIZE_CM, cm));
}

export function isPlaceholderQrDomain(qrBaseUrl: string | undefined): boolean {
  if (!qrBaseUrl || !qrBaseUrl.trim()) return true;
  try {
    const parsed = new URL(qrBaseUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return host === 'example.invalid' || host.endsWith('.invalid');
  } catch {
    return true;
  }
}

export function isLocalOrDevQrDomain(qrBaseUrl: string | undefined): boolean {
  if (isPlaceholderQrDomain(qrBaseUrl)) return true;
  try {
    const parsed = new URL(qrBaseUrl!.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      parsed.protocol !== 'https:'
    );
  } catch {
    return true;
  }
}

/**
 * Normalizes `qrBaseUrl` (whether given as `https://site.web.app` or `https://site.web.app/c/demo/l/`)
 * and builds `<originBase>/c/<datasetId>/l/<LOCATION-ID>`.
 */
export function buildQrLocationUrl(
  qrBaseUrl: string,
  datasetId: string,
  locationId: string,
): string {
  const cleanId = encodeURIComponent(locationId.trim().toUpperCase());
  const cleanDs = encodeURIComponent(datasetId.trim());
  const suffixPattern = new RegExp(`/c/${datasetId.trim()}/l/?$`, 'i');
  const trimmedBase = qrBaseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(suffixPattern, '')
    .replace(/\/+$/, '');

  return `${trimmedBase}/c/${cleanDs}/l/${cleanId}`;
}

export function pickDefaultLocalLanguage(
  languages: readonly LanguageCode[],
): Exclude<LanguageCode, 'en'> | null {
  if (languages.includes('kn')) return 'kn';
  const firstOther = languages.find((l) => l !== 'en');
  return (firstOther as Exclude<LanguageCode, 'en'> | undefined) ?? null;
}

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: 'Q',
    margin: 1,
    width: 360,
  });
}

export async function generateQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'Q',
    margin: 1,
  });
}
