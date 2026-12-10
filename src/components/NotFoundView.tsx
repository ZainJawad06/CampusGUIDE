import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DEFAULT_DATASET_ID } from '../app/constants';
import { ArtefactDefs, Envelope } from './artefacts';

export interface NotFoundViewProps {
  title: string;
  message: string;
  homeTo?: string;
  homeLabel?: string;
}

export function NotFoundView({ title, message, homeTo, homeLabel }: NotFoundViewProps) {
  const { t } = useTranslation();
  const target = homeTo ?? `/c/${DEFAULT_DATASET_ID}`;
  const label = homeLabel ?? t('errors.goDefault');

  return (
    <div className="pi-portal-root">
      <ArtefactDefs />
      <div className="pi-column pi-navy-solid items-center justify-center px-4 py-10">
        <section
          aria-labelledby="not-found-title"
          className="pi-card pi-paper-grain relative z-[2] mx-auto w-full max-w-[460px] text-center"
        >
          <div className="relative z-[2] flex flex-col items-center gap-3 py-4">
            <Envelope size={88} />
            <h1
              id="not-found-title"
              className="pi-headline text-[24px] leading-tight text-[var(--ink)]"
            >
              {title}
            </h1>
            <p className="pi-mono text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
              {message}
            </p>
            <div className="pt-3 w-full">
              <Link to={target} className="pi-btn pi-btn--primary w-full">
                {label}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
