import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DEFAULT_DATASET_ID } from '../app/constants';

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
    <section
      aria-labelledby="not-found-title"
      className="mx-auto my-8 max-w-lg rounded-lg border border-border bg-surface p-6 shadow-xs"
    >
      <h1 id="not-found-title" className="text-xl font-bold text-text">
        {title}
      </h1>
      <p className="mt-2 text-sm text-text-muted">{message}</p>
      <div className="mt-6">
        <Link
          to={target}
          className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          {label}
        </Link>
      </div>
    </section>
  );
}
