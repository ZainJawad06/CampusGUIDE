import { Link } from 'react-router-dom';
import { WaxSeal } from './artefacts';

export interface EmergencySealProps {
  to?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

/**
 * Fixed 56px terracotta wax-seal emergency button floating above bottom nav at bottom right.
 */
export function EmergencySeal({ to, onClick, ariaLabel = 'Emergency' }: EmergencySealProps) {
  return (
    <div className="pi-emergency-seal-wrap">
      {to ? (
        <Link to={to} aria-label={ariaLabel} className="pi-emergency-seal">
          <WaxSeal size={56} />
        </Link>
      ) : (
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          className="pi-emergency-seal"
        >
          <WaxSeal size={56} />
        </button>
      )}
    </div>
  );
}
