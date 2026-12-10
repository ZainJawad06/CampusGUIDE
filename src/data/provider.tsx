import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyDocumentLanguage,
  getSavedLanguagePreference,
  initI18n,
  resolveInitialLanguage,
  saveLanguagePreference,
} from '../i18n';
import {
  SUPPORTED_LANGUAGES,
  isSupportedLanguage,
  type LanguageCode,
  type SupportedLanguage,
} from '../i18n/languages';
import { hasFirebaseConfig } from '../lib/firebase/env';
import type { DataService } from './dataService';
import { createMockDataService } from './mockAdapter';
import type { DatasetConfig, DatasetData } from './types';

function createLazyFirestoreDataService(): DataService {
  let cachedServicePromise: Promise<DataService> | null = null;
  const load = () => {
    cachedServicePromise ??= import('./firestoreAdapter').then((m) =>
      m.createFirestoreDataService(),
    );
    return cachedServicePromise;
  };

  return {
    async listDatasets() {
      const svc = await load();
      return svc.listDatasets();
    },
    async getDataset(datasetId) {
      const svc = await load();
      return svc.getDataset(datasetId);
    },
    subscribeDataset(datasetId, onUpdate, onError) {
      let innerUnsubscribe: (() => void) | null = null;
      let disposed = false;

      void load()
        .then((svc) => {
          if (disposed) return;
          innerUnsubscribe = svc.subscribeDataset(datasetId, onUpdate, onError);
        })
        .catch((err) => {
          if (!disposed) {
            onError(err instanceof Error ? err : new Error(String(err)));
          }
        });

      return () => {
        disposed = true;
        innerUnsubscribe?.();
      };
    },
    async submitFeedback(datasetId, input) {
      const svc = await load();
      return svc.submitFeedback(datasetId, input);
    },
    async logSearch(datasetId, input) {
      const svc = await load();
      return svc.logSearch(datasetId, input);
    },
  };
}

function resolveDefaultDataService(): DataService {
  const mode = import.meta.env.VITE_DATA_SOURCE?.trim().toLowerCase();
  if (mode === 'mock') {
    return createMockDataService();
  }
  if (mode === 'firebase' || hasFirebaseConfig()) {
    return createLazyFirestoreDataService();
  }
  return createMockDataService();
}

interface DataContextValue {
  service: DataService;
  activeConfig: DatasetConfig | null;
  setActiveConfig: (config: DatasetConfig | null) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  datasetLanguages: readonly SupportedLanguage[];
}

const DataContext = createContext<DataContextValue | null>(null);

export interface DataProviderProps {
  children: ReactNode;
  service?: DataService;
}

export function DataProvider({ children, service }: DataProviderProps) {
  const dataService = useMemo(() => service ?? resolveDefaultDataService(), [service]);
  const [activeConfig, setActiveConfig] = useState<DatasetConfig | null>(null);
  const [selectedLang, setSelectedLang] = useState<LanguageCode | null>(() =>
    getSavedLanguagePreference(),
  );

  const enabledLanguages = useMemo<readonly LanguageCode[]>(() => {
    return activeConfig?.languages ?? ['en'];
  }, [activeConfig]);

  const datasetDefault = activeConfig?.defaultLanguage ?? 'en';

  const language = useMemo<LanguageCode>(() => {
    if (selectedLang && enabledLanguages.includes(selectedLang)) {
      return selectedLang;
    }
    return resolveInitialLanguage(enabledLanguages, datasetDefault);
  }, [selectedLang, enabledLanguages, datasetDefault]);

  // Synchronize external DOM and i18next state with the resolved language
  useEffect(() => {
    const i18nInstance = initI18n();
    void i18nInstance.changeLanguage(language);
    applyDocumentLanguage(language);
  }, [language]);

  const setLanguage = useCallback(
    (nextLang: LanguageCode) => {
      if (!isSupportedLanguage(nextLang) || !enabledLanguages.includes(nextLang)) {
        return;
      }
      saveLanguagePreference(nextLang);
      setSelectedLang(nextLang);
    },
    [enabledLanguages],
  );

  const datasetLanguages = useMemo(() => {
    if (!activeConfig) {
      return SUPPORTED_LANGUAGES.filter((l) => l.code === 'en');
    }
    return SUPPORTED_LANGUAGES.filter((l) => activeConfig.languages.includes(l.code));
  }, [activeConfig]);

  const value = useMemo<DataContextValue>(
    () => ({
      service: dataService,
      activeConfig,
      setActiveConfig,
      language,
      setLanguage,
      datasetLanguages,
    }),
    [dataService, activeConfig, language, setLanguage, datasetLanguages],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

function useDataContext(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('Data hooks must be used within a <DataProvider>');
  }
  return ctx;
}

export function useDataService(): DataService {
  return useDataContext().service;
}

export interface UseDatasetResult {
  data: DatasetData | null;
  loading: boolean;
  error: Error | null;
}

interface DatasetSubscriptionState {
  id: string;
  data: DatasetData | null;
  error: Error | null;
}

export function useDataset(datasetId: string | undefined): UseDatasetResult {
  const { service, setActiveConfig } = useDataContext();
  const [resolved, setResolved] = useState<DatasetSubscriptionState | null>(null);

  useEffect(() => {
    if (!datasetId) {
      return;
    }

    let cancelled = false;
    const unsubscribe = service.subscribeDataset(
      datasetId,
      (dataset) => {
        if (cancelled) return;
        setResolved({ id: datasetId, data: dataset, error: null });
        setActiveConfig(dataset?.config ?? null);
      },
      (err) => {
        if (cancelled) return;
        setResolved({ id: datasetId, data: null, error: err });
        setActiveConfig(null);
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [datasetId, service, setActiveConfig]);

  if (!datasetId) {
    return { data: null, loading: false, error: null };
  }

  if (!resolved || resolved.id !== datasetId) {
    return { data: null, loading: true, error: null };
  }

  return {
    data: resolved.data,
    loading: false,
    error: resolved.error,
  };
}

export function useLanguage(): {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
} {
  const { language, setLanguage } = useDataContext();
  return { language, setLanguage };
}

export function useDatasetLanguages(): readonly SupportedLanguage[] {
  return useDataContext().datasetLanguages;
}
