import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useUserT } from '../features/user/hooks/useUserT';

/**
 * Paper-style toast prompting the user to refresh when a new Service Worker version is ready.
 * Never interrupts or auto-reloads while the user is on the Emergency panel.
 */
export function PwaUpdateToast() {
  const { pathname } = useLocation();
  const { ut, language } = useUserT();
  const [dismissed, setDismissed] = useState(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(err) {
      if (import.meta.env.DEV) {
        console.warn('[CampusGuide PWA] SW registration failed:', err);
      }
    },
  });

  const isEmergencyRoute = pathname.endsWith('/emergency');
  if (!needRefresh || dismissed || isEmergencyRoute) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      lang={language}
      className="fixed right-3 bottom-24 left-3 z-[75] mx-auto max-w-[410px] rounded-[12px] border border-[var(--paper-edge)] bg-[var(--paper)] px-3.5 py-2.5 text-[var(--ink)] shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="pi-mono text-[12px] font-bold">{ut('portal.pwa.updateAvailable')}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="pi-mono min-h-[44px] cursor-pointer rounded-[8px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-1 text-[11px] font-bold text-[var(--ink-muted)]"
          >
            {ut('portal.pwa.dismiss')}
          </button>
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="pi-mono min-h-[44px] cursor-pointer rounded-[8px] border-none bg-[var(--terracotta)] px-3.5 py-1 text-[11px] font-bold text-[var(--cream-text)]"
          >
            {ut('portal.pwa.refresh')}
          </button>
        </div>
      </div>
    </div>
  );
}
