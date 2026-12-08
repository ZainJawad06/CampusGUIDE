import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export interface EmergencyBarProps {
  datasetId: string;
}

export function EmergencyBar({ datasetId }: EmergencyBarProps) {
  const { t } = useTranslation();

  return (
    <Link
      to={`/c/${datasetId}/emergency`}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md bg-emergency px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emergency-hover"
    >
      {t('emergency.buttonLabel')}
    </Link>
  );
}
