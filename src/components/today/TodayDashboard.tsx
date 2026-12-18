'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  SkipForward,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  analyzeTodayBlocks,
  CATEGORY_LABELS,
  formatTimeShort,
  MODE_LABELS,
  resolveModeForDate,
  timeToMinutes,
} from '@/lib/schedule';
import {
  clearOfflineQueue,
  enqueueOfflineAction,
  getOfflineQueue,
  loadTodayCache,
  saveTodayCache,
} from '@/lib/offline-queue';
import {
  diffDaysDateString,
  formatIndonesianDate,
  getJakartaTimeString,
} from '@/lib/timezone';
import type {
  BlockCategory,
  BlockStatus,
  ScheduleBlock,
  StudyMode,
  UserSettings,
} from '@/types/database';
import type { PlayRescheduleProposal } from '@/lib/rescheduler';

interface TodayDashboardProps {
  userEmail: string;
  todayWib: string;
  initialSettings: UserSettings;
  initialBlocks: ScheduleBlock[];
}

const CATEGORY_BADGE: Record<BlockCategory, string> = {
  utbk: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  kuis: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  olahraga: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  koding: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  tryout: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  evaluasi: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  tidur: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
};

function formatDurationSeconds(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TodayDashboard({
  userEmail,
  todayWib,
  initialSettings,
  initialBlocks,
}: TodayDashboardProps) {
  const [settings, setSettings] = useState<UserSettings>(initialSettings);
  const [blocks, setBlocks] = useState<ScheduleBlock[]>(initialBlocks);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingTimeBlockId, setEditingTimeBlockId] = useState<string | null>(null);
  const [editStartTime, setEditStartTime] = useState<string>('08:30');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [playProposal, setPlayProposal] = useState<PlayRescheduleProposal | null>(null);
  const [playDuration, setPlayDuration] = useState<30 | 60 | 120 | 'sisa_hari'>(60);
  const [showPlayPanel, setShowPlayPanel] = useState(false);
  const [swapBlockId, setSwapBlockId] = useState<string | null>(null);
  const [swapTargetId, setSwapTargetId] = useState('');
  const [applyWeekly, setApplyWeekly] = useState(false);

  // Simpan cache harian agar tetap bisa dibuka saat offline
  useEffect(() => {
    saveTodayCache(todayWib, { settings, blocks });
  }, [todayWib, settings, blocks]);

  // Sinkronkan antrean offline ketika kembali online
  const syncOfflineQueue = useCallback(async () => {
    const queue = getOfflineQueue();
    setPendingSyncCount(queue.length);
    if (queue.length === 0 || !navigator.onLine) return;

    try {
      const res = await fetch('/api/schedule/today', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_offline', items: queue }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.processedIds) && data.processedIds.length > 0) {
        clearOfflineQueue(data.processedIds);
        setPendingSyncCount(getOfflineQueue().length);
        setFeedback('Perubahan offline berhasil disinkronkan.');
      }
    } catch {
      // Tetap simpan di antrean jika jaringan masih gagal
    }
  }, []);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    setPendingSyncCount(getOfflineQueue().length);

    // Jika offline saat muat dan state lokal tertinggal, baca cache
    if (!navigator.onLine) {
      const cached = loadTodayCache<{ settings: UserSettings; blocks: ScheduleBlock[] }>(todayWib);
      if (cached?.blocks) {
        setBlocks(cached.blocks);
      }
    } else {
      void syncOfflineQueue();
    }

    const handleOnline = () => {
      setIsOnline(true);
      void syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [todayWib, syncOfflineQueue]);

  // Tick setiap 1 detik untuk timer persisten & hitung mundur kegiatan
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const nowTimeHHMM = useMemo(
    () => getJakartaTimeString(new Date(nowMs)),
    [nowMs]
  );

  const { nowMin, currentBlock, nextBlock, missedBlocks } = useMemo(
    () => analyzeTodayBlocks(blocks, nowTimeHHMM),
    [blocks, nowTimeHHMM]
  );

  const effectiveMode = useMemo(
    () => resolveModeForDate(todayWib, settings),
    [todayWib, settings]
  );

  const regDaysLeft = diffDaysDateString(todayWib, settings.utbk_reg_start);
  const examDaysLeft = diffDaysDateString(todayWib, settings.utbk_exam_start);

  const doneCount = blocks.filter((b) => b.status === 'done' && b.category !== 'tidur').length;
  const totalCount = blocks.filter((b) => b.category !== 'tidur' && b.status !== 'rescheduled').length;

  async function handleSetStatus(block: ScheduleBlock, nextStatus: BlockStatus) {
    setBusyId(block.id);
    setFeedback(null);

    const optimisticBlock: ScheduleBlock = {
      ...block,
      status: nextStatus,
      completed_at: nextStatus === 'done' ? new Date().toISOString() : null,
      timer_started_at: null,
    };
    setBlocks((prev) => prev.map((b) => (b.id === block.id ? optimisticBlock : b)));

    if (!navigator.onLine) {
      const nextQ = enqueueOfflineAction({
        blockId: block.id,
        date: todayWib,
        action: 'set_status',
        status: nextStatus,
      });
      setPendingSyncCount(nextQ.length);
      setFeedback('Tersimpan offline. Akan otomatis disinkronkan saat online.');
      setBusyId(null);
      return;
    }

    try {
      const res = await fetch('/api/schedule/today', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_status',
          blockId: block.id,
          status: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Gagal menyimpan perubahan.');
        setBlocks((prev) => prev.map((b) => (b.id === block.id ? block : b)));
      } else if (data.block) {
        setBlocks((prev) => prev.map((b) => (b.id === block.id ? data.block : b)));
      }
    } catch {
      const nextQ = enqueueOfflineAction({
        blockId: block.id,
        date: todayWib,
        action: 'set_status',
        status: nextStatus,
      });
      setPendingSyncCount(nextQ.length);
      setFeedback('Koneksi terputus. Perubahan disimpan di antrean offline.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleTimer(block: ScheduleBlock) {
    if (!navigator.onLine) {
      setFeedback('Timer membutuhkan koneksi internet untuk menyimpan waktu mulai di server.');
      return;
    }
    setBusyId(block.id);
    const action = block.timer_started_at ? 'timer_pause' : 'timer_start';
    try {
      const res = await fetch('/api/schedule/today', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, blockId: block.id }),
      });
      const data = await res.json();
      if (res.ok && data.block) {
        setBlocks((prev) => prev.map((b) => (b.id === block.id ? data.block : b)));
      } else {
        setFeedback(data.error || 'Gagal mengubah timer.');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleSwitchMode(newMode: StudyMode) {
    if (!navigator.onLine) {
      setFeedback('Penggantian mode membutuhkan koneksi online.');
      return;
    }
    setBusyId('mode');
    setFeedback(null);
    try {
      const res = await fetch('/api/schedule/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: newMode, date: todayWib }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.settings) setSettings(data.settings);
        if (data.blocks) setBlocks(data.blocks);
        setFeedback(`Berhasil beralih ke ${MODE_LABELS[newMode]}.`);
      } else {
        setFeedback(data.error || 'Gagal mengganti mode.');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveBlockTime(block: ScheduleBlock) {
    if (!navigator.onLine) {
      setFeedback('Mengubah jam jadwal membutuhkan koneksi online.');
      return;
    }
    setBusyId(block.id);
    try {
      const res = await fetch('/api/schedule/today', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_time',
          blockId: block.id,
          startTime: editStartTime,
          scope: applyWeekly ? 'weekly' : 'once',
        }),
      });
      const data = await res.json();
      if (res.ok && data.block) {
        setBlocks((prev) =>
          prev
            .map((b) => (b.id === block.id ? data.block : b))
            .sort((a, b) => a.start_time.localeCompare(b.start_time))
        );
        setEditingTimeBlockId(null);
        setFeedback('Jam kegiatan hari ini berhasil diperbarui.');
      } else {
        setFeedback(data.error || 'Gagal mengubah jam kegiatan.');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function postRescheduleAction(body: Record<string, unknown>) {
    if (!navigator.onLine) {
      setFeedback('Penjadwalan ulang membutuhkan koneksi internet.');
      return null;
    }

    setBusyId('rescheduler');
    setFeedback(null);
    try {
      const res = await fetch('/api/schedule/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, date: todayWib }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Gagal menyimpan perubahan jadwal.');
        return null;
      }
      if (Array.isArray(data.blocks)) {
        setBlocks(data.blocks as ScheduleBlock[]);
      }
      return data;
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Tidak dapat menghubungi server: ${error.message}`
          : 'Tidak dapat menghubungi server untuk mengubah jadwal.'
      );
      return null;
    } finally {
      setBusyId(null);
    }
  }

  async function handlePreviewPlay(
    duration: 30 | 60 | 120 | 'sisa_hari'
  ) {
    setPlayDuration(duration);
    setPlayProposal(null);
    const data = await postRescheduleAction({ action: 'preview_play', duration });
    if (data?.proposal) {
      setPlayProposal(data.proposal as PlayRescheduleProposal);
    }
  }

  async function handleApplyPlayProposal() {
    if (!playProposal) return;
    const data = await postRescheduleAction({
      action: 'apply_play',
      duration: playDuration,
      proposal: playProposal,
      scope: applyWeekly ? 'weekly' : 'once',
    });
    if (data) {
      setPlayProposal(null);
      setShowPlayPanel(false);
      setFeedback('Usulan waktu main diterapkan.');
    }
  }

  async function handleTiredDay() {
    const data = await postRescheduleAction({ action: 'tired_day' });
    if (data) {
      setSettings((current) => ({
        ...current,
        tired_day_dates: current.tired_day_dates.includes(todayWib)
          ? current.tired_day_dates
          : [...current.tired_day_dates, todayWib],
      }));
      setFeedback('Jadwal Hari Capek diterapkan: 20 menit UTBK dan 10 menit gerak.');
    }
  }

  async function handleBlockAction(
    block: ScheduleBlock,
    subAction: 'tunda' | 'tukar' | 'pindah_hari',
    targetBlockId?: string
  ) {
    const data = await postRescheduleAction({
      action: 'block_action',
      subAction,
      blockId: block.id,
      targetBlockId,
      delayMin: 30,
      scope: applyWeekly ? 'weekly' : 'once',
    });
    if (data) {
      setSwapBlockId(null);
      setSwapTargetId('');
      setFeedback(
        subAction === 'tunda'
          ? 'Kegiatan ditunda 30 menit.'
          : subAction === 'tukar'
            ? 'Jadwal kedua kegiatan ditukar.'
            : 'Kegiatan dipindahkan ke slot yang tersedia.'
      );
    }
  }

  function getElapsedSec(block: ScheduleBlock): number {
    const base = block.timer_accumulated_sec ?? 0;
    if (!block.timer_started_at) return base;
    const running = Math.max(
      0,
      Math.floor((nowMs - new Date(block.timer_started_at).getTime()) / 1000)
    );
    return base + running;
  }

  return (
    <main className="space-y-4 pt-2">
      {/* Header Hari Ini */}
      <header className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-sky-400">
              {formatIndonesianDate(todayWib)} • {nowTimeHHMM.replace(':', '.')} WIB
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-white">Hari Ini</h1>
            <p className="text-[11px] text-slate-400">{userEmail}</p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                isOnline
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                title="Keluar"
                className="rounded-xl border border-slate-700 bg-slate-800/80 p-2 text-slate-300 hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Mode Aktif + Switcher Cepat */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(['libur', 'sekolah', 'ujian_sekolah'] as StudyMode[]).map((m) => {
            const active = effectiveMode.mode === m;
            return (
              <button
                key={m}
                type="button"
                disabled={busyId === 'mode'}
                onClick={() => handleSwitchMode(m)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                {MODE_LABELS[m].replace('Mode ', '')}
              </button>
            );
          })}
          {effectiveMode.source !== 'manual' && (
            <span className="text-[11px] text-sky-300">
              Otomatis: {effectiveMode.label || 'Rentang Tanggal'}
            </span>
          )}
        </div>

        {pendingSyncCount > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <span>{pendingSyncCount} centang menunggu sinkronisasi</span>
            <button
              type="button"
              onClick={() => void syncOfflineQueue()}
              className="inline-flex items-center gap-1 font-semibold text-amber-300 underline"
            >
              <RefreshCw className="h-3 w-3" /> Sinkronkan
            </button>
          </div>
        )}
      </header>

      {feedback && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
          {feedback}
        </div>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <div>
          <h2 className="text-sm font-bold text-white">Atur waktu hari ini</h2>
          <p className="mt-1 text-xs text-slate-400">
            Usulan jadwal akan ditampilkan dulu sebelum diterapkan. Hari Capek mengganti kegiatan
            yang belum selesai. Opsi template mingguan berlaku untuk perubahan waktu main atau
            kegiatan individual, bukan Hari Capek.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyId === 'rescheduler'}
            onClick={() => {
              setShowPlayPanel((open) => !open);
              setPlayProposal(null);
            }}
            className="rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
          >
            Mau main sekarang
          </button>
          <button
            type="button"
            disabled={busyId === 'rescheduler' || settings.tired_day_dates.includes(todayWib)}
            onClick={() => void handleTiredDay()}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 disabled:opacity-60"
          >
            {settings.tired_day_dates.includes(todayWib)
              ? 'Hari Capek sudah diterapkan'
              : 'Hari capek'}
          </button>
        </div>

        {showPlayPanel && (
          <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/70 p-3">
            <p className="text-xs font-medium text-slate-200">Pilih durasi waktu main:</p>
            <div className="flex flex-wrap gap-2">
              {([
                [30, '30 menit'],
                [60, '60 menit'],
                [120, '120 menit'],
                ['sisa_hari', 'Sisa hari'],
              ] as const).map(([duration, label]) => (
                <button
                  key={duration}
                  type="button"
                  disabled={busyId === 'rescheduler'}
                  onClick={() => void handlePreviewPlay(duration)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    playDuration === duration
                      ? 'bg-sky-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-200'
                  } disabled:opacity-60`}
                >
                  {label}
                </button>
              ))}
            </div>

            {playProposal && (
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <h3 className="text-xs font-semibold text-white">Pratinjau perubahan</h3>
                {playProposal.summary.map((line) => (
                  <p key={line} className="text-xs text-slate-300">{line}</p>
                ))}
                {playProposal.moves.map((move) => (
                  <p key={move.blockId} className="text-xs text-slate-400">
                    {move.title}: {move.fromDate === move.toDate ? 'hari ini' : move.toDate},{' '}
                    {String(Math.floor(move.toStartMin / 60)).padStart(2, '0')}:
                    {String(move.toStartMin % 60).padStart(2, '0')}–
                    {String(Math.floor(move.toEndMin / 60)).padStart(2, '0')}:
                    {String(move.toEndMin % 60).padStart(2, '0')}
                  </p>
                ))}
                {playProposal.trimmedCoding.map((item) => (
                  <p key={item.blockId} className="text-xs text-amber-300">
                    Sesi koding dipangkas: {item.title}
                  </p>
                ))}
                {playProposal.backlogItems.map((item) => (
                  <p key={item.blockId} className="text-xs text-amber-300">
                    Masuk daftar ulang akhir pekan: {item.title}
                  </p>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === 'rescheduler'}
                    onClick={() => void handleApplyPlayProposal()}
                    className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
                  >
                    Setujui dan terapkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayProposal(null)}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200"
                  >
                    Batalkan usulan
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={applyWeekly}
            onChange={(event) => setApplyWeekly(event.target.checked)}
            className="accent-sky-500"
          />
          Terapkan perubahan ini ke template mingguan
        </label>
      </section>

      {/* Hitung Mundur UTBK-SNBT 2027 */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-3.5">
          <p className="text-[11px] text-slate-400">Daftar UTBK 2027</p>
          <p className="mt-1 text-lg font-bold text-white">
            {regDaysLeft > 0 ? `${regDaysLeft} hari lagi` : 'Sedang / Lewat'}
          </p>
          <p className="text-[11px] text-slate-400">
            {settings.utbk_reg_start} s.d. {settings.utbk_reg_end}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-3.5">
          <p className="text-[11px] text-slate-400">Tes UTBK 2027</p>
          <p className="mt-1 text-lg font-bold text-sky-300">
            {examDaysLeft > 0 ? `${examDaysLeft} hari lagi` : 'Hari H / Lewat'}
          </p>
          <p className="text-[11px] text-slate-400">
            {settings.utbk_exam_start} s.d. {settings.utbk_exam_end}
          </p>
        </div>
      </section>

      {/* Dialog Kegiatan Terlewat (saat buka aplikasi lagi) */}
      {missedBlocks.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <h2 className="text-sm font-semibold">
              {missedBlocks.length} Kegiatan Hari Ini Terlewat
            </h2>
          </div>
          <p className="text-xs text-amber-100/80">
            Tandai jika sebenarnya sudah dikerjakan, atau lewati / geser jamnya di checklist bawah.
          </p>
          <div className="space-y-2 pt-1">
            {missedBlocks.map((block) => (
              <div
                key={block.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-slate-950/50 p-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{block.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatTimeShort(block.start_time)}–{formatTimeShort(block.end_time)} ({block.duration_min} mnt)
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyId === block.id}
                    onClick={() => handleSetStatus(block, 'done')}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    Sudah dikerjakan
                  </button>
                  <button
                    type="button"
                    disabled={busyId === block.id}
                    onClick={() => handleSetStatus(block, 'skipped')}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    Lewati
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Kartu Kegiatan Sekarang & Berikutnya */}
      <section className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
        {currentBlock ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                Sedang Berlangsung
              </span>
              <span className="text-xs text-slate-400">
                Sisa {Math.max(0, timeToMinutes(currentBlock.end_time) - nowMin)} menit
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{currentBlock.title}</h2>
              <p className="text-xs text-slate-400">
                {formatTimeShort(currentBlock.start_time)} – {formatTimeShort(currentBlock.end_time)} WIB
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div>
                <p className="text-[11px] text-slate-400">Timer Belajar (Persisten)</p>
                <p className="font-mono text-xl font-bold text-sky-300">
                  {formatDurationSeconds(getElapsedSec(currentBlock))}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyId === currentBlock.id}
                  onClick={() => handleToggleTimer(currentBlock)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  {currentBlock.timer_started_at ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Jeda
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Mulai
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={busyId === currentBlock.id}
                  onClick={() => handleSetStatus(currentBlock, 'done')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Selesai
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <span className="inline-block rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
              Waktu Bebas / Main
            </span>
            <p className="text-sm font-semibold text-white">
              Tidak ada blok belajar yang sedang aktif saat ini.
            </p>
            <p className="text-xs text-slate-400">
              Waktu di luar blok adalah waktu bebas — tidak ada notifikasi pada waktu bebas.
            </p>
          </div>
        )}

        <div className="mt-4 border-t border-slate-800 pt-3">
          {nextBlock ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <Clock className="h-4 w-4 text-sky-400" />
                <span>
                  Berikutnya: <strong className="text-white">{nextBlock.title}</strong>
                </span>
              </div>
              <span className="shrink-0 font-medium text-sky-300">
                {formatTimeShort(nextBlock.start_time)} (
                {Math.max(1, timeToMinutes(nextBlock.start_time) - nowMin)} mnt lagi)
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Tidak ada kegiatan berikutnya yang tersisa untuk hari ini.
            </p>
          )}
        </div>
      </section>

      {/* Checklist Harian */}
      <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Checklist Hari Ini</h2>
          <span className="text-xs font-medium text-slate-400">
            {doneCount}/{totalCount} selesai
          </span>
        </div>

        {blocks.length === 0 ? (
          <p className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center text-xs text-slate-400">
            Tidak ada blok terjadwal untuk mode hari ini.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {blocks.map((block) => {
              const isDone = block.status === 'done';
              const isSkipped = block.status === 'skipped';
              const isEditingTime = editingTimeBlockId === block.id;

              return (
                <li
                  key={block.id}
                  className={`rounded-xl border p-3 transition ${
                    isDone
                      ? 'border-emerald-500/25 bg-emerald-500/5'
                      : isSkipped
                      ? 'border-slate-800 bg-slate-900/40 opacity-70'
                      : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={busyId === block.id}
                      onClick={() =>
                        handleSetStatus(block, isDone ? 'pending' : 'done')
                      }
                      aria-label={isDone ? 'Batalkan selesai' : 'Tandai selesai'}
                      className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-400"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            CATEGORY_BADGE[block.category]
                          }`}
                        >
                          {CATEGORY_LABELS[block.category]}
                        </span>
                        <span className="text-xs font-medium text-slate-400">
                          {formatTimeShort(block.start_time)}–{formatTimeShort(block.end_time)} ({block.duration_min} mnt)
                        </span>
                        {isSkipped && (
                          <span className="text-[10px] font-medium text-amber-300">
                            Dilewati
                          </span>
                        )}
                      </div>

                      <p
                        className={`mt-1 text-sm font-semibold ${
                          isDone ? 'text-slate-400 line-through' : 'text-white'
                        }`}
                      >
                        {block.title}
                      </p>

                      {block.status === 'pending' && block.category !== 'tidur' && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleTimer(block)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                          >
                            {block.timer_started_at ? (
                              <>
                                <Pause className="h-3 w-3 text-sky-400" />
                                {formatDurationSeconds(getElapsedSec(block))}
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3 text-sky-400" />
                                {getElapsedSec(block) > 0
                                  ? `Lanjut (${formatDurationSeconds(getElapsedSec(block))})`
                                  : 'Timer'}
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingTimeBlockId(isEditingTime ? null : block.id);
                              setEditStartTime(block.start_time.slice(0, 5));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                          >
                            <Clock className="h-3 w-3" /> Ganti jam
                          </button>

                          <button
                            type="button"
                            disabled={busyId === 'rescheduler'}
                            onClick={() => void handleBlockAction(block, 'tunda')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-60"
                          >
                            Tunda 30 mnt
                          </button>

                          <button
                            type="button"
                            disabled={busyId === 'rescheduler'}
                            onClick={() => {
                              setSwapBlockId(swapBlockId === block.id ? null : block.id);
                              setSwapTargetId('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-60"
                          >
                            Tukar
                          </button>

                          <button
                            type="button"
                            disabled={busyId === 'rescheduler'}
                            onClick={() => void handleBlockAction(block, 'pindah_hari')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-60"
                          >
                            Pindah hari
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSetStatus(block, 'skipped')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                          >
                            <SkipForward className="h-3 w-3" /> Lewati
                          </button>
                        </div>
                      )}

                      {swapBlockId === block.id && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 p-2">
                          <label htmlFor={`swap-target-${block.id}`} className="text-[11px] text-slate-300">
                            Tukar dengan:
                          </label>
                          <select
                            id={`swap-target-${block.id}`}
                            value={swapTargetId}
                            onChange={(event) => setSwapTargetId(event.target.value)}
                            className="max-w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                          >
                            <option value="">Pilih kegiatan hari ini</option>
                            {blocks
                              .filter(
                                (candidate) =>
                                  candidate.id !== block.id &&
                                  candidate.status === 'pending' &&
                                  candidate.category !== 'tidur'
                              )
                              .map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                  {candidate.title}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!swapTargetId || busyId === 'rescheduler'}
                            onClick={() => void handleBlockAction(block, 'tukar', swapTargetId)}
                            className="rounded-md bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950 disabled:opacity-50"
                          >
                            Tukar jadwal
                          </button>
                        </div>
                      )}

                      {isEditingTime && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 p-2">
                          <label className="text-[11px] text-slate-300">
                            Jam mulai baru:
                          </label>
                          <input
                            type="time"
                            value={editStartTime}
                            onChange={(e) => setEditStartTime(e.target.value)}
                            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={busyId === block.id}
                            onClick={() => handleSaveBlockTime(block)}
                            className="rounded-md bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950"
                          >
                            Simpan
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
