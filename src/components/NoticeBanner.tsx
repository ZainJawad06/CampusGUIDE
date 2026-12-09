import type { NoticeSeverity } from '../data/types';

export interface NoticeBannerProps {
  text: string;
  severity: NoticeSeverity;
  lang?: string;
  className?: string;
}

/**
 * Cream paper strip pinned with a translucent corner tape (navy for info, terracotta for warning).
 */
export function NoticeBanner({ text, severity, lang, className = '' }: NoticeBannerProps) {
  return (
    <div
      role={severity === 'warning' ? 'alert' : 'status'}
      className={`pi-notice pi-paper-surface ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pi-notice__tape ${
          severity === 'warning' ? 'pi-notice__tape--warning' : 'pi-notice__tape--info'
        }`}
      />
      <p lang={lang} className="break-words text-[var(--ink)]">
        {text}
      </p>
    </div>
  );
}
