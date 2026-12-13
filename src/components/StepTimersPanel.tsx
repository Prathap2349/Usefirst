'use client';

import { useEffect, useState } from 'react';
import { BellRing, Pause, Play, Plus, RotateCcw, Timer, X } from 'lucide-react';

export interface ActiveTimer {
  id: string;
  label: string;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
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
  const [timers, setTimers] = useState<ActiveTimer[]>([
    {
      id: 'main-timer',
      label: 'Main Timer',
      durationSeconds: 300,
      remainingSeconds: 300,
      running: false,
    },
  ]);
  const [customMinutes, setCustomMinutes] = useState('5');
  const [finishedAlert, setFinishedAlert] = useState<string | null>(null);

  const hasRunning = timers.some((t) => t.running);

  useEffect(() => {
    if (!hasRunning) return;

    const id = setInterval(() => {
      let newlyFinishedLabel: string | null = null;
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running) return t;
          if (t.remainingSeconds <= 1) {
            newlyFinishedLabel = t.label;
            return { ...t, remainingSeconds: 0, running: false };
          }
          return { ...t, remainingSeconds: t.remainingSeconds - 1 };
        })
      );
      if (newlyFinishedLabel) {
        playChime();
        setFinishedAlert(`${newlyFinishedLabel} finished!`);
      }
    }, 1000);

    return () => clearInterval(id);
  }, [hasRunning]);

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
      },
    ]);
  };

  const toggleTimer = (id: string) => {
    setFinishedAlert(null);
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              running: t.remainingSeconds > 0 ? !t.running : false,
            }
          : t
      )
    );
  };

  const resetTimer = (id: string) => {
    setFinishedAlert(null);
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, remainingSeconds: t.durationSeconds, running: false }
          : t
      )
    );
  };

  const removeTimer = (id: string) => {
    setTimers((prev) =>
      prev.length > 1 ? prev.filter((t) => t.id !== id) : prev
    );
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-charcoal)]">
          <Timer className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
          <span>Cooking Timers ({timers.length}/4)</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[2, 5, 10].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => addTimer(m, `${currentStepLabel} (${m}m)`)}
              disabled={timers.length >= 4}
              className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)] disabled:opacity-45"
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
              aria-label="Custom timer minutes"
              className="w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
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
              aria-label="Start new custom timer"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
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
            aria-label="Dismiss timer alert"
            className="rounded p-0.5 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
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
                aria-label={timer.running ? `Pause ${timer.label}` : `Start ${timer.label}`}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-[var(--primary-forest)] text-white"
              >
                {timer.running ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => resetTimer(timer.id)}
                aria-label={`Reset ${timer.label}`}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-charcoal)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              {timers.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTimer(timer.id)}
                  aria-label={`Remove ${timer.label}`}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
