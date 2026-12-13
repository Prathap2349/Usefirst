'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, Keyboard, Mic, Square, X } from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';
import { getLanguageMeta, TranslatorFn, UI_LANGUAGES, UiLanguage } from '@/lib/i18n';
import { getLocalizedIngredientName } from '@/lib/ingredients/dictionary';
import {
  parseVoicePantryTranscript,
  VoiceParsedIngredient,
} from '@/lib/pantry/voiceParse';
import { PantryItem, Unit } from '@/lib/types';

interface VoicePantryButtonProps {
  onConfirmItems: (items: PantryItem[]) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

// Chrome fires `end` after a few seconds of silence even with continuous = true.
// Resume the session while the user is still holding the mic on, but stop after
// a bounded number of resumes so a broken recognizer cannot loop forever.
const MAX_RESTART_ATTEMPTS = 20;

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function mapSpeechErrorMessage(
  code: string | undefined,
  t: TranslatorFn,
  languageName: string
): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return t('voice.errNotAllowed');
    case 'no-speech':
      return t('voice.errNoSpeech');
    case 'audio-capture':
      return t('voice.errAudioCapture');
    case 'network':
      return t('voice.errNetwork');
    case 'language-not-supported':
      return t('voice.errLangNotSupported', { language: languageName });
    case 'aborted':
      return '';
    default:
      return t('voice.errGeneric');
  }
}

export function VoicePantryButton({ onConfirmItems }: VoicePantryButtonProps) {
  const { uiLanguage, t } = useAppStore();
  const supported = useSyncExternalStore(
    () => () => {},
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  );
  const [open, setOpen] = useState(false);
  const [speechLangOverride, setSpeechLangOverride] = useState<UiLanguage | null>(
    null
  );
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [detected, setDetected] = useState<
    (VoiceParsedIngredient & { selected: boolean })[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // True while the user wants the microphone on; drives restart-on-silence.
  const wantsListeningRef = useRef(false);
  const restartCountRef = useRef(0);
  // Latest combined transcript, readable from the onend callback.
  const transcriptRef = useRef('');
  const lastParseAtRef = useRef(0);
  const lastParsedTextRef = useRef('');

  // Derived, not stored: follows the app language until the user picks one here.
  const speechLang = speechLangOverride ?? uiLanguage;

  const stopRecognizer = (abort = false) => {
    wantsListeningRef.current = false;
    restartCountRef.current = 0;
    const rec = recognitionRef.current;
    if (!rec) {
      setListening(false);
      return;
    }
    recognitionRef.current = null;
    try {
      if (abort && typeof rec.abort === 'function') {
        rec.abort();
      } else {
        rec.stop();
      }
    } catch {
      // Ignore already-stopped recognizer errors
    }
    setListening(false);
    setInterimText('');
  };

  useEffect(() => {
    return () => {
      wantsListeningRef.current = false;
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (rec) {
        try {
          if (typeof rec.abort === 'function') {
            rec.abort();
          } else {
            rec.stop();
          }
        } catch {
          // Ignore unmount cleanup errors
        }
      }
    };
  }, []);

  const parseAndSetDetected = (text: string, showEmptyHint: boolean) => {
    const parsed = parseVoicePantryTranscript(text);
    setDetected(parsed.map((p) => ({ ...p, selected: true })));
    if (showEmptyHint && text.trim() && parsed.length === 0) {
      setError(t('voice.noItemsDetected'));
    } else if (parsed.length > 0) {
      setError(null);
    }
  };

  const activeLangMeta = getLanguageMeta(speechLang);

  // Creates and starts one recognition session. Kept separate from
  // startListening so onend can resume a session without resetting UI state.
  const startRecognition = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = activeLangMeta.speechLocale;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      rec.onresult = (event) => {
        let finalJoined = '';
        let interimJoined = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalJoined += `${text} `;
          } else {
            interimJoined += `${text} `;
          }
        }
        const combined = `${finalJoined}${interimJoined}`.trim();
        transcriptRef.current = combined;
        setTranscript(combined);
        setInterimText(interimJoined.trim());
        if (!combined) return;

        // Parse committed text immediately, but throttle interim results:
        // re-parsing the whole transcript several times a second makes
        // dictation janky on slower phones.
        const now = Date.now();
        const hasFinal = finalJoined.trim().length > 0;
        const shouldParse =
          combined !== lastParsedTextRef.current &&
          (hasFinal || now - lastParseAtRef.current >= 300);
        if (shouldParse) {
          lastParsedTextRef.current = combined;
          lastParseAtRef.current = now;
          parseAndSetDetected(combined, hasFinal);
        }
      };

      rec.onerror = (event) => {
        const msg = mapSpeechErrorMessage(
          event?.error,
          t,
          activeLangMeta.nativeName
        );
        if (msg) setError(msg);
        wantsListeningRef.current = false;
        recognitionRef.current = null;
        setListening(false);
        setInterimText('');
      };

      rec.onend = () => {
        recognitionRef.current = null;
        setListening(false);
        setInterimText('');
        // Commit anything still pending so a half-final phrase is not lost.
        if (transcriptRef.current.trim()) {
          parseAndSetDetected(transcriptRef.current, false);
        }
        // Chrome ends the session after a short silence even with
        // continuous = true. Resume while the user still wants to listen.
        if (
          wantsListeningRef.current &&
          restartCountRef.current < MAX_RESTART_ATTEMPTS
        ) {
          restartCountRef.current += 1;
          startRecognition();
        }
      };

      rec.start();
    } catch {
      setError(t('voice.errGeneric'));
      wantsListeningRef.current = false;
      recognitionRef.current = null;
      setListening(false);
    }
  };

  const startListening = () => {
    if (!getSpeechRecognitionCtor()) return;
    stopRecognizer(true);
    setError(null);
    setInterimText('');
    setListening(true);
    transcriptRef.current = '';
    lastParsedTextRef.current = '';
    lastParseAtRef.current = 0;
    wantsListeningRef.current = true;
    restartCountRef.current = 0;
    startRecognition();
  };

  const handleClose = () => {
    stopRecognizer(true);
    setOpen(false);
  };

  const handleConfirm = () => {
    stopRecognizer(true);
    const confirmed: PantryItem[] = detected
      .filter((d) => d.selected && Number.isFinite(d.quantity) && d.quantity > 0)
      .map((d) => ({
        ingredientId: d.ingredient.id,
        quantity: d.quantity,
        unit: d.unit,
        priority: 'Normal',
      }));
    if (confirmed.length > 0) {
      onConfirmItems(confirmed);
    }
    setOpen(false);
    setTranscript('');
    setInterimText('');
    setDetected([]);
    setError(null);
  };

  const selectedCount = detected.filter((d) => d.selected).length;

  return (
    <>
      {supported ? (
        <button
          type="button"
          onClick={() => {
            setSpeechLangOverride(null);
            setOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
        >
          <Mic className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
          <span>{t('voice.buttonLabel')}</span>
        </button>
      ) : (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled
            title={t('voice.buttonDisabledTitle')}
            aria-label={t('voice.buttonDisabledTitle')}
            className="inline-flex min-h-[44px] cursor-not-allowed items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-60"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('voice.buttonLabel')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSpeechLangOverride(null);
              setOpen(true);
            }}
            title={t('voice.buttonDisabledTitle')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
          >
            <Keyboard className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
            <span>{t('voice.modalTitle')}</span>
          </button>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-pantry-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="voice-pantry-title"
                  className="text-base font-semibold text-[var(--text-charcoal)]"
                >
                  {t('voice.modalTitle')}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t('voice.modalSubtitle', {
                    language: activeLangMeta.nativeName,
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('common.close')}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {supported ? (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {UI_LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      disabled={listening}
                      onClick={() => setSpeechLangOverride(l.code)}
                      className={`min-h-[38px] rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-60 ${
                        speechLang === l.code
                          ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)] hover:text-[var(--text-charcoal)]'
                      }`}
                    >
                      {l.nativeName}
                    </button>
                  ))}
                </div>

                {listening ? (
                  <button
                    type="button"
                    onClick={() => stopRecognizer(false)}
                    className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-4 py-3 text-xs font-semibold text-[var(--badge-danger-text)] transition hover:opacity-90"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>
                      {t('voice.listening', {
                        language: activeLangMeta.nativeName,
                      })}
                      {interimText ? '…' : ''}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startListening}
                    className="uf-btn uf-btn-primary mt-4 min-h-[44px] w-full text-xs"
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {t('voice.startSpeaking', {
                        language: activeLangMeta.nativeName,
                      })}
                    </span>
                  </button>
                )}
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                {t('voice.unsupportedBrowser')}
              </div>
            )}

            {/* Typed-text box (always available as fallback or edit) */}
            <div className="mt-4">
              <label
                htmlFor="voice-transcript-input"
                className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]"
              >
                {t('voice.transcriptLabel')}
              </label>
              <textarea
                id="voice-transcript-input"
                rows={2}
                value={transcript}
                onChange={(e) => {
                  const val = e.target.value;
                  setTranscript(val);
                  parseAndSetDetected(val, false);
                }}
                placeholder={t('voice.transcriptPlaceholder')}
                className="uf-textarea w-full text-xs focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3 py-2 text-xs text-[var(--badge-warn-text)]"
              >
                {error}
              </p>
            )}

            {detected.length > 0 && (
              <ul className="mt-3 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]">
                {detected.map((item, idx) => {
                  const displayName = getLocalizedIngredientName(
                    item.ingredient,
                    uiLanguage
                  );
                  return (
                    <li
                      key={item.ingredient.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <label className="flex min-h-[36px] items-center gap-2 font-medium text-[var(--text-charcoal)]">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) => {
                            const next = [...detected];
                            next[idx] = { ...item, selected: e.target.checked };
                            setDetected(next);
                          }}
                          className="h-4 w-4 rounded accent-[var(--primary-forest)]"
                        />
                        <span>
                          {displayName}
                          {uiLanguage !== 'en' && displayName !== item.ingredient.name
                            ? ` (${item.ingredient.name})`
                            : ''}
                        </span>
                        {item.confidence === 'medium' && (
                          <span className="rounded bg-[var(--badge-warn-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--badge-warn-text)]">
                            {t('voice.confidenceFuzzy')}
                          </span>
                        )}
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0.1"
                          step="any"
                          value={item.quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const next = [...detected];
                            next[idx] = {
                              ...item,
                              quantity: Number.isFinite(val) ? val : 1,
                            };
                            setDetected(next);
                          }}
                          aria-label={`${t('pantry.quantity')}: ${displayName}`}
                          className="min-h-[36px] w-16 rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                        />
                        <select
                          value={item.unit}
                          onChange={(e) => {
                            const next = [...detected];
                            next[idx] = { ...item, unit: e.target.value as Unit };
                            setDetected(next);
                          }}
                          aria-label={displayName}
                          className="min-h-[36px] rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-1 text-xs text-[var(--text-muted)]"
                        >
                          <option value="piece">{t('unit.piece')}</option>
                          <option value="g">{t('unit.g')}</option>
                          <option value="ml">{t('unit.ml')}</option>
                        </select>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleConfirm}
                className="uf-btn uf-btn-primary min-h-[44px] text-xs"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('voice.confirmAdd', { count: selectedCount })}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
