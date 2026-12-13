'use client';

import { useEffect, useRef, useState } from 'react';
import { BellRing, Pause, Play, Plus, RotateCcw, Timer, X } from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';

export interface ActiveTimer {
  id: string;
  label: string;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  /** Wall-clock time this timer hits zero; null while paused or idle. */
  endsAt?: number | null;
}

interface StepTimersPanelProps {
  currentStepLabel: string;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio context restrictions
  }
}

export function StepTimersPanel({ currentStepLabel }: StepTimersPanelProps) {
  const { t } = useAppStore();
  const [timers, setTimers] = useState<ActiveTimer[]>([
    {
      id: 'main-timer',
      label: t('cooking.timers'),
      durationSeconds: 300,
      remainingSeconds: 300,
      running: false,
      endsAt: null,
    },
  ]);
  const [customMinutes, setCustomMinutes] = useState('5');
  const [finishedAlert, setFinishedAlert] = useState<string | null>(null);
  const alertedTimerIdsRef = useRef<Set<string>>(new Set());

  const hasRunning = timers.some((timer) => timer.running);

  // Derive the countdown from a wall-clock deadline instead of counting ticks.
  // Mobile browsers throttle timers in background tabs and with the screen off,
  // so a tick counter silently drifts; a deadline cannot.
  useEffect(() => {
    if (!hasRunning) return;

    const tick = () => {
      setTimers((prev) =>
        prev.map((timer) => {
          if (!timer.running || timer.endsAt == null) return timer;
          const remaining = Math.max(
            0,
            Math.round((timer.endsAt - Date.now()) / 1000)
          );
          if (remaining === timer.remainingSeconds) return timer;
          return {
            ...timer,
            remainingSeconds: remaining,
            running: remaining > 0,
            endsAt: remaining > 0 ? timer.endsAt : null,
          };
        })
      );
    };

    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [hasRunning]);

  // Fire the chime and the "timer done" banner exactly once per finished timer.
  // This has to live outside the state updater: React runs updaters during
  // render, so a flag assigned inside one is still unreadable on the next line.
  useEffect(() => {
    const justFinished = timers.filter(
      (timer) =>
        timer.remainingSeconds === 0 &&
        !timer.running &&
        !alertedTimerIdsRef.current.has(timer.id)
    );
    if (justFinished.length === 0) return;

    for (const timer of justFinished) {
      alertedTimerIdsRef.current.add(timer.id);
    }
    playChime();
    setFinishedAlert(`${justFinished[0].label} — ${t('cooking.timerDone')}`);
  }, [timers, t]);

  const addTimer = (minutes: number, label: string) => {
    const secs = Math.max(60, Math.min(180 * 60, Math.round(minutes * 60)));
    setTimers((prev) => [
      ...prev.slice(0, 3),
      {
        id: `timer-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label,
        durationSeconds: secs,
        remainingSeconds: secs,
        running: true,
        endsAt: Date.now() + secs * 1000,
      },
    ]);
  };

  const toggleTimer = (id: string) => {
    setFinishedAlert(null);
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id) return timer;
        if (timer.remainingSeconds <= 0) return timer;
        const nextRunning = !timer.running;
        return {
          ...timer,
          running: nextRunning,
          endsAt: nextRunning
            ? Date.now() + timer.remainingSeconds * 1000
            : null,
        };
      })
    );
  };

  const resetTimer = (id: string) => {
    setFinishedAlert(null);
    alertedTimerIdsRef.current.delete(id);
    setTimers((prev) =>
      prev.map((timer) =>
        timer.id === id
          ? {
              ...timer,
              remainingSeconds: timer.durationSeconds,
              running: false,
              endsAt: null,
            }
          : timer
      )
    );
  };

  const removeTimer = (id: string) => {
    alertedTimerIdsRef.current.delete(id);
    setTimers((prev) =>
      prev.length > 1 ? prev.filter((timer) => timer.id !== id) : prev
    );
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-charcoal)]">
          <Timer className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
          <span>{t('cooking.timers')} ({timers.length}/4)</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[2, 5, 10].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => addTimer(m, `${currentStepLabel} (${m}m)`)}
              disabled={timers.length >= 4}
              className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)] disabled:opacity-45"
            >
              +{m}m
            </button>
          ))}
          <div className="flex items-center gap-1">
            <input
              type="number"
              min="1"
              max="180"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              aria-label={t('cooking.timers')}
              className="min-h-[44px] w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
            />
            <button
              type="button"
              disabled={timers.length >= 4}
              onClick={() => {
                const m = Number(customMinutes);
                if (Number.isFinite(m) && m >= 1) {
                  addTimer(m, `${currentStepLabel} (${m}m)`);
                }
              }}
              aria-label={t('common.add')}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-3 py-1 text-xs font-semibold text-white disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('common.add')}</span>
            </button>
          </div>
        </div>
      </div>

      {finishedAlert && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3 py-2 text-xs font-semibold text-[var(--badge-warn-text)]"
        >
          <span className="inline-flex items-center gap-1.5">
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            {finishedAlert}
          </span>
          <button
            type="button"
            onClick={() => setFinishedAlert(null)}
            aria-label={t('common.dismiss')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {timers.map((timer) => (
          <div
            key={timer.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-[var(--text-muted)]">
                {timer.label}
              </p>
              <p className="font-mono text-lg font-bold text-[var(--text-charcoal)]">
                {formatClock(timer.remainingSeconds)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleTimer(timer.id)}
                aria-label={`${timer.running ? t('cooking.pauseTimer') : t('cooking.resumeTimer')} ${timer.label}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-[var(--primary-forest)] text-white"
              >
                {timer.running ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => resetTimer(timer.id)}
                aria-label={`${t('cooking.resetTimer')} ${timer.label}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-charcoal)]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              {timers.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTimer(timer.id)}
                  aria-label={`${t('common.remove')} ${timer.label}`}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
