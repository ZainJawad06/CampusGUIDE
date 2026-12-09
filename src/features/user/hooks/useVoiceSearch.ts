import { useCallback, useEffect, useRef, useState } from 'react';
import { getLanguageMeta, type LanguageCode } from '../../../i18n/languages';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type VoiceErrorCode = 'not-allowed' | 'no-speech' | 'network' | 'generic';

export interface VoiceMatrixRecord {
  browser: string;
  lang: string;
  status: 'ok' | 'error';
  detail: string;
  at: string;
}

export interface UseVoiceSearchOptions {
  language: LanguageCode;
  onTranscript: (text: string, isFinal: boolean) => void;
}

export interface UseVoiceSearchResult {
  supported: boolean;
  listening: boolean;
  errorCode: VoiceErrorCode | null;
  clearError: () => void;
  toggleListening: () => void;
  stopListening: () => void;
  speechLang: string;
  matrixLog: readonly VoiceMatrixRecord[];
}

/**
 * Web Speech API voice search hook with strict feature detection.
 * Maps UI language -> en-IN / kn-IN / hi-IN / ta-IN / te-IN.
 */
export function useVoiceSearch({
  language,
  onTranscript,
}: UseVoiceSearchOptions): UseVoiceSearchResult {
  const ctor = getSpeechRecognitionCtor();
  const supported = ctor !== null;
  const speechLang = getLanguageMeta(language).speechLang;

  const [listening, setListening] = useState(false);
  const [errorCode, setErrorCode] = useState<VoiceErrorCode | null>(null);
  const [matrixLog, setMatrixLog] = useState<VoiceMatrixRecord[]>([]);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const recordMatrix = useCallback(
    (status: 'ok' | 'error', detail: string) => {
      const browser =
        typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'unknown';
      setMatrixLog((prev) => [
        { browser, lang: speechLang, status, detail, at: new Date().toISOString() },
        ...prev.slice(0, 14),
      ]);
    },
    [speechLang],
  );

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    setListening(false);
  }, []);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recRef.current = null;
    };
  }, []);

  const toggleListening = useCallback(() => {
    if (!ctor) return;

    if (listening) {
      stopListening();
      return;
    }

    setErrorCode(null);

    try {
      const rec = new ctor();
      rec.lang = speechLang;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onstart = () => {
        setListening(true);
      };

      rec.onresult = (event) => {
        let combined = '';
        let isFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res?.[0]?.transcript ?? '';
          combined += text;
          if (res?.isFinal) isFinal = true;
        }
        const trimmed = combined.trim();
        if (trimmed) {
          onTranscriptRef.current(trimmed, isFinal);
          if (isFinal) {
            recordMatrix('ok', trimmed);
          }
        }
      };

      rec.onerror = (event) => {
        setListening(false);
        const code = event.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setErrorCode('not-allowed');
        } else if (code === 'no-speech') {
          setErrorCode('no-speech');
        } else if (code === 'network') {
          setErrorCode('network');
        } else if (code !== 'aborted') {
          setErrorCode('generic');
        }
        recordMatrix('error', code);
      };

      rec.onend = () => {
        setListening(false);
      };

      recRef.current = rec;
      rec.start();
    } catch (err) {
      setListening(false);
      setErrorCode('generic');
      recordMatrix('error', err instanceof Error ? err.message : 'start_failed');
    }
  }, [ctor, listening, speechLang, stopListening, recordMatrix]);

  const clearError = useCallback(() => setErrorCode(null), []);

  return {
    supported,
    listening,
    errorCode,
    clearError,
    toggleListening,
    stopListening,
    speechLang,
    matrixLog,
  };
}
