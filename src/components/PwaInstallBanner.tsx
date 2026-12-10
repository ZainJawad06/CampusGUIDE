import { useEffect, useState } from 'react';
import { useUserT } from '../features/user/hooks/useUserT';
import { Button } from './Button';
import { PaperCard } from './PaperCard';

const DISMISS_KEY = 'cg.pwaInstallDismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Ignore storage errors in private browsing mode
  }
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

/**
 * Custom, dismissible PWA install card shown once on the Home screen when the browser supports it.
 */
export function PwaInstallBanner() {
  const { ut, language } = useUserT();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed() || isStandaloneMode());

  useEffect(() => {
    if (dismissed) return;
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      writeDismissed();
      setDismissed(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [dismissed]);

  if (dismissed || !deferredPrompt) {
    return null;
  }

  const handleDismiss = () => {
    writeDismissed();
    setDismissed(true);
    setDeferredPrompt(null);
  };

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        writeDismissed();
        setDismissed(true);
      }
    } catch {
      // Ignore user cancellation
    } finally {
      setDeferredPrompt(null);
    }
  };

  return (
    <PaperCard as="section" ariaLabel={ut('portal.pwa.installTitle')} className="mb-4">
      <div className="space-y-2.5" lang={language}>
        <div className="space-y-0.5">
          <h2 className="pi-serif text-[18px] leading-snug text-[var(--ink)]">
            {ut('portal.pwa.installTitle')}
          </h2>
          <p className="pi-mono text-[12px] leading-relaxed text-[var(--ink-muted)]">
            {ut('portal.pwa.installBody')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleDismiss} className="flex-1">
            {ut('portal.pwa.dismiss')}
          </Button>
          <Button variant="primary" onClick={() => void handleInstall()} className="flex-[1.2]">
            {ut('portal.pwa.installAction')}
          </Button>
        </div>
      </div>
    </PaperCard>
  );
}
