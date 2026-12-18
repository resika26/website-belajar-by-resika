'use client';

import { useEffect, useMemo, useState } from 'react';

type FocusPhase = 'focus' | 'break';

interface FocusTimerState {
  phase: FocusPhase;
  duration_sec: number;
  started_at: string | null;
  accumulated_sec: number;
  is_running: boolean;
}

interface FocusTimerPayload {
  timer: FocusTimerState;
  elapsedSec: number;
  remainingSec: number;
  completed?: boolean;
  error?: string;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function FocusTimer() {
  const [payload, setPayload] = useState<FocusTimerPayload | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadTimer() {
    try {
      const response = await fetch('/api/focus-timer', { cache: 'no-store' });
      const data = (await response.json()) as FocusTimerPayload;
      if (!response.ok) {
        setFeedback(data.error || 'Gagal memuat timer fokus.');
        return;
      }
      setPayload(data);
    } catch (error) {
      setFeedback(
        error instanceof Error ? `Timer tidak dapat dimuat: ${error.message}` : 'Timer tidak dapat dimuat.'
      );
    }
  }

  useEffect(() => {
    void loadTimer();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedSec = useMemo(() => {
    if (!payload) return 0;
    const running =
      payload.timer.is_running && payload.timer.started_at
        ? Math.max(0, Math.floor((now - new Date(payload.timer.started_at).getTime()) / 1000))
        : 0;
    return Math.min(payload.timer.duration_sec, payload.timer.accumulated_sec + running);
  }, [now, payload]);
  const remainingSec = payload
    ? Math.max(0, payload.timer.duration_sec - elapsedSec)
    : 0;
  const completed = Boolean(payload && elapsedSec >= payload.timer.duration_sec);

  async function runAction(action: 'start' | 'pause' | 'reset' | 'next_phase') {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/focus-timer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json()) as FocusTimerPayload;
      if (!response.ok) {
        setFeedback(data.error || 'Gagal memperbarui timer fokus.');
        return;
      }
      setPayload(data);
      setNow(Date.now());
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Timer tidak dapat disimpan: ${error.message}`
          : 'Timer tidak dapat disimpan.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
      <div>
        <h2 className="text-sm font-bold text-white">Timer fokus 25/5</h2>
        <p className="mt-1 text-xs text-slate-400">
          Waktu dihitung dari jam mulai dan tersimpan saat aplikasi ditutup.
        </p>
      </div>
      {feedback && (
        <p role="status" className="rounded-lg bg-rose-500/10 p-2 text-xs text-rose-200">
          {feedback}
        </p>
      )}
      {!payload ? (
        <p className="text-xs text-slate-400">Memuat timer...</p>
      ) : (
        <>
          <div className="text-center">
            <p className="text-xs font-medium text-violet-300">
              {payload.timer.phase === 'focus' ? 'Fokus' : 'Istirahat'}
            </p>
            <p
              aria-live="polite"
              className={`mt-1 font-mono text-4xl font-bold ${completed ? 'text-emerald-300' : 'text-white'}`}
            >
              {formatTime(remainingSec)}
            </p>
            {completed && <p className="mt-1 text-xs text-emerald-300">Sesi selesai.</p>}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {completed ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('next_phase')}
                className="rounded-lg bg-violet-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
              >
                Mulai {payload.timer.phase === 'focus' ? 'istirahat 5 menit' : 'fokus 25 menit'}
              </button>
            ) : payload.timer.is_running ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('pause')}
                className="rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                Jeda
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('start')}
                className="rounded-lg bg-violet-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
              >
                {elapsedSec > 0 ? 'Lanjutkan' : 'Mulai'}
              </button>
            )}
            {!completed && elapsedSec > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('reset')}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 disabled:opacity-60"
              >
                Atur ulang
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
