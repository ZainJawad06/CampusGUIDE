import { describe, expect, it } from 'vitest';
import {
  MAX_QR_SIZE_CM,
  MIN_QR_SIZE_CM,
  buildQrLocationUrl,
  clampQrSizeCm,
  generateQrDataUrl,
  generateQrSvg,
  isLocalOrDevQrDomain,
  isPlaceholderQrDomain,
  pickDefaultLocalLanguage,
} from '../../src/lib/qr/qrSheet';

describe('QR Sheet URL builder, validation & generator (3B-6)', () => {
  it('builds /c/<datasetId>/l/<ID> URLs across datasets with or without base suffix', () => {
    expect(buildQrLocationUrl('https://guide.college.edu', 'demo', 'lib-main')).toBe(
      'https://guide.college.edu/c/demo/l/LIB-MAIN',
    );
    expect(buildQrLocationUrl('https://guide.college.edu/c/demo/l/', 'demo', 'gate-main')).toBe(
      'https://guide.college.edu/c/demo/l/GATE-MAIN',
    );
    expect(buildQrLocationUrl('https://campus.web.app/', 'sample-college', 'adm-1')).toBe(
      'https://campus.web.app/c/sample-college/l/ADM-1',
    );
  });

  it('flags example.invalid and blank/malformed domains as placeholder', () => {
    expect(isPlaceholderQrDomain('https://example.invalid/c/demo/l/')).toBe(true);
    expect(isPlaceholderQrDomain('https://sub.example.invalid')).toBe(true);
    expect(isPlaceholderQrDomain('')).toBe(true);
    expect(isPlaceholderQrDomain('not-a-url')).toBe(true);
    expect(isPlaceholderQrDomain('https://campusguide-demo-be450.web.app')).toBe(false);

    expect(isLocalOrDevQrDomain('http://localhost:5173')).toBe(true);
    expect(isLocalOrDevQrDomain('http://127.0.0.1:5000')).toBe(true);
    expect(isLocalOrDevQrDomain('https://campusguide-demo-be450.web.app')).toBe(false);
  });

  it('clamps QR poster size strictly between 4 cm and 6 cm', () => {
    expect(clampQrSizeCm(2.5)).toBe(MIN_QR_SIZE_CM);
    expect(clampQrSizeCm(4)).toBe(4);
    expect(clampQrSizeCm(5)).toBe(5);
    expect(clampQrSizeCm(8)).toBe(MAX_QR_SIZE_CM);
  });

  it('picks Kannada by default when available, otherwise first non-English language', () => {
    expect(pickDefaultLocalLanguage(['en', 'hi', 'kn', 'ta'])).toBe('kn');
    expect(pickDefaultLocalLanguage(['en', 'ta', 'te'])).toBe('ta');
    expect(pickDefaultLocalLanguage(['en'])).toBeNull();
  });

  it('generates valid QR SVG and data URL with datasetId embedded', async () => {
    const url = buildQrLocationUrl('https://campusguide-demo-be450.web.app', 'rvce', 'LIB-MAIN');
    expect(url).toContain('/c/rvce/l/LIB-MAIN');
    const svg = await generateQrSvg(url);
    expect(svg).toContain('<svg');
    const dataUrl = await generateQrDataUrl(url);
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });
});
