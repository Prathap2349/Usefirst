'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, Keyboard, Mic, Square, X } from 'lucide-react';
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

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function mapSpeechErrorMessage(code?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser settings or type items below.';
    case 'no-speech':
      return 'No speech was detected. Speak closer to the microphone or type items below.';
    case 'audio-capture':
      return 'No microphone was found on this device. Connect a mic or type items below.';
    case 'network':
      return 'Speech recognition requires an internet connection in this browser. You can type items below instead.';
    case 'language-not-supported':
      return 'The selected language is not supported by your browser speech engine. Try English or type items below.';
    case 'aborted':
      return '';
    default:
      return 'Speech recognition failed. You can try again or type items below.';
  }
}

export function VoicePantryButton({ onConfirmItems }: VoicePantryButtonProps) {
  const supported = useSyncExternalStore(
    () => () => {},
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  );
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<'en-IN' | 'ta-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [detected, setDetected] = useState<
    (VoiceParsedIngredient & { selected: boolean })[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const stopRecognizer = (abort = false) => {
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
      setError(
        'Could not match any supported ingredients yet. Try names like "2 kg tomato, half litre milk".'
      );
    } else if (parsed.length > 0) {
      setError(null);
    }
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    stopRecognizer(true);
    setError(null);
    setInterimText('');
    setListening(true);

    try {
      const rec = new Ctor();
      rec.lang = lang;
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
        setTranscript(combined);
        setInterimText(interimJoined.trim());
        if (combined) {
          parseAndSetDetected(combined, Boolean(finalJoined.trim()));
        }
      };

      rec.onerror = (event) => {
        const msg = mapSpeechErrorMessage(event?.error);
        if (msg) setError(msg);
        recognitionRef.current = null;
        setListening(false);
        setInterimText('');
      };

      rec.onend = () => {
        recognitionRef.current = null;
        setListening(false);
        setInterimText('');
      };

      rec.start();
    } catch {
      setError('Could not start voice recognition. You can type items below instead.');
      recognitionRef.current = null;
      setListening(false);
    }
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

  return (
    <>
      {supported ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
        >
          <Mic className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
          <span>Voice add</span>
        </button>
      ) : (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled
            title="Voice input is not supported in this browser"
            aria-label="Voice add (not supported in this browser)"
            className="inline-flex min-h-[40px] cursor-not-allowed items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-60"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voice unavailable</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            title="Type or paste multiple ingredients at once"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
          >
            <Keyboard className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
            <span>Quick type</span>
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
                  Voice &amp; Quick-Type Pantry Input
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Speak or type ingredients (e.g. &ldquo;2 kg tomato, half litre milk, ஒரு கிலோ வெங்காயம்&rdquo;) and confirm before adding.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close voice input"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {supported ? (
              <>
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={listening}
                    onClick={() => setLang('en-IN')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                      lang === 'en-IN'
                        ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)]'
                    }`}
                  >
                    English (en-IN)
                  </button>
                  <button
                    type="button"
                    disabled={listening}
                    onClick={() => setLang('ta-IN')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                      lang === 'ta-IN'
                        ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)]'
                    }`}
                  >
                    தமிழ் (ta-IN)
                  </button>
                </div>

                {listening ? (
                  <button
                    type="button"
                    onClick={() => stopRecognizer(false)}
                    className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--badge-danger-bg)] border border-[var(--badge-danger-border)] px-4 py-3 text-xs font-semibold text-[var(--badge-danger-text)] transition hover:opacity-90"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Stop listening{interimText ? '…' : ''}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startListening}
                    className="uf-btn uf-btn-primary mt-4 w-full text-xs"
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>Start speaking</span>
                  </button>
                )}
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                Microphone speech recognition is not supported in this browser. Type or paste your ingredients below to parse them automatically.
              </div>
            )}

            {/* Typed-text box (always available as fallback or edit) */}
            <div className="mt-4">
              <label
                htmlFor="voice-transcript-input"
                className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]"
              >
                {supported ? 'Transcript (editable)' : 'Type or paste ingredients'}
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
                placeholder="e.g. 2 kg tomato, half litre milk, thakkali, onions"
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
                {detected.map((item, idx) => (
                  <li
                    key={item.ingredient.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <label className="flex items-center gap-2 font-medium text-[var(--text-charcoal)]">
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
                        {item.ingredient.name} ({item.ingredient.nameTa})
                      </span>
                      {item.confidence === 'medium' && (
                        <span className="rounded bg-[var(--badge-warn-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--badge-warn-text)]">
                          fuzzy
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
                        aria-label={`Quantity for ${item.ingredient.name}`}
                        className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                      />
                      <select
                        value={item.unit}
                        onChange={(e) => {
                          const next = [...detected];
                          next[idx] = { ...item, unit: e.target.value as Unit };
                          setDetected(next);
                        }}
                        aria-label={`Unit for ${item.ingredient.name}`}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-1 text-xs text-[var(--text-muted)]"
                      >
                        <option value="piece">piece</option>
                        <option value="g">g</option>
                        <option value="ml">ml</option>
                      </select>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="uf-btn uf-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!detected.some((d) => d.selected)}
                onClick={handleConfirm}
                className="uf-btn uf-btn-primary text-xs"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add confirmed</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
