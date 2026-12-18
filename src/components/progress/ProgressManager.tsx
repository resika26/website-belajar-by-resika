'use client';

import { useEffect, useState } from 'react';
import { FocusTimer } from './FocusTimer';

type CompetitionStatus = 'rencana' | 'dikerjakan' | 'dikirim' | 'selesai';

interface ProgressPayload {
  today: string;
  settings: {
    utbk_reg_start: string;
    utbk_reg_end: string;
    utbk_exam_start: string;
    utbk_exam_end: string;
  };
  weekly: {
    scheduled: number;
    completed: number;
    percentage: number;
    dailyStreaks: {
      date: string;
      status: string;
      utbk_minutes: number;
      sport_minutes: number;
    }[];
  };
  currentStreak: number;
  weeklyLivesLeft: number;
  quizSessions: { id: string; date: string; score: number | null; valid_question_count: number | null }[];
  scoresBySubtest: { subtest: string; correct: number; total: number; percentage: number }[];
  weakTopics: { subtest: string; title: string; wrong_count: number }[];
  backlogItems: {
    id: string;
    title: string;
    category: string;
    remaining_min: number;
    original_date: string;
    reason: string;
  }[];
  tryoutScores: {
    id: string;
    date: string;
    title: string;
    overall_score: number;
    subtest_scores: Record<string, number>;
    notes: string;
  }[];
  competitions: {
    id: string;
    title: string;
    deadline: string;
    status: CompetitionStatus;
    certificate_url: string;
    notes: string;
  }[];
  error?: string;
}

const COMPETITION_STATUSES: { value: CompetitionStatus; label: string }[] = [
  { value: 'rencana', label: 'Rencana' },
  { value: 'dikerjakan', label: 'Dikerjakan' },
  { value: 'dikirim', label: 'Dikirim' },
  { value: 'selesai', label: 'Selesai' },
];

function dayDifference(from: string, to: string) {
  return Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) /
      86_400_000
  );
}

function countdownLabel(today: string, start: string, end: string) {
  const untilStart = dayDifference(today, start);
  if (untilStart > 0) return `${untilStart} hari lagi`;
  if (dayDifference(today, end) >= 0) return 'Periode sedang berlangsung';
  return 'Periode sudah selesai';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`));
}

function parseSubtestScores(value: string): Record<string, number> | null {
  const scores: Record<string, number> = {};
  for (const line of value.split('\n').map((item) => item.trim()).filter(Boolean)) {
    const separator = line.lastIndexOf(':');
    if (separator <= 0) return null;
    const label = line.slice(0, separator).trim();
    const score = Number(line.slice(separator + 1).trim());
    if (!label || !Number.isFinite(score) || score < 0 || score > 100) return null;
    scores[label] = score;
  }
  return scores;
}

export function ProgressManager() {
  const [payload, setPayload] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tryoutTitle, setTryoutTitle] = useState('');
  const [tryoutDate, setTryoutDate] = useState('');
  const [tryoutScore, setTryoutScore] = useState('');
  const [subtestText, setSubtestText] = useState('');
  const [tryoutNotes, setTryoutNotes] = useState('');
  const [competitionTitle, setCompetitionTitle] = useState('');
  const [competitionDeadline, setCompetitionDeadline] = useState('');
  const [competitionCertificate, setCompetitionCertificate] = useState('');
  const [certificateDrafts, setCertificateDrafts] = useState<Record<string, string>>({});

  async function loadProgress() {
    setLoading(true);
    try {
      const response = await fetch('/api/progress', { cache: 'no-store' });
      const data = (await response.json()) as ProgressPayload;
      if (!response.ok) {
        setFeedback(data.error || 'Gagal memuat rekap progres.');
        return;
      }
      setPayload(data);
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Rekap tidak dapat dimuat: ${error.message}`
          : 'Rekap tidak dapat dimuat.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProgress();
  }, []);

  async function postAction(body: Record<string, unknown>, successMessage: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback(data.error || 'Perubahan tidak berhasil disimpan.');
        return false;
      }
      setFeedback(successMessage);
      await loadProgress();
      return true;
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Perubahan tidak dapat disimpan: ${error.message}`
          : 'Perubahan tidak dapat disimpan.'
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveTryout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const subtestScores = parseSubtestScores(subtestText);
    if (subtestText.trim() && subtestScores === null) {
      setFeedback('Format nilai subtes: satu baris per subtes, misalnya Penalaran Umum: 80.');
      return;
    }
    const saved = await postAction(
      {
        action: 'tryout',
        title: tryoutTitle,
        date: tryoutDate,
        overall_score: Number(tryoutScore),
        subtest_scores: subtestScores ?? {},
        notes: tryoutNotes,
      },
      'Nilai tryout tersimpan.'
    );
    if (saved) {
      setTryoutTitle('');
      setTryoutScore('');
      setSubtestText('');
      setTryoutNotes('');
    }
  }

  async function saveCompetition(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await postAction(
      {
        action: 'competition_create',
        title: competitionTitle,
        deadline: competitionDeadline,
        status: 'rencana',
        certificate_url: competitionCertificate,
      },
      'Lomba tersimpan.'
    );
    if (saved) {
      setCompetitionTitle('');
      setCompetitionCertificate('');
    }
  }

  async function updateBacklog(id: string, action: 'schedule_backlog' | 'resolve_backlog') {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/schedule/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id, date: payload?.today }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback(data.error || 'Daftar ulang tidak dapat diperbarui.');
        return;
      }
      setFeedback(
        action === 'schedule_backlog'
          ? 'Topik dijadwalkan ulang pada slot kosong dalam 7 hari.'
          : 'Topik ditandai selesai.'
      );
      await loadProgress();
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Daftar ulang gagal diperbarui: ${error.message}`
          : 'Daftar ulang gagal diperbarui.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading && !payload) {
    return (
      <main className="rounded-2xl border border-slate-800 bg-[#111827] p-5 text-sm text-slate-300">
        Memuat rekap belajar...
      </main>
    );
  }

  return (
    <main className="space-y-4 pt-2">
      <header className="flex items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <div>
          <p className="text-xs font-medium text-emerald-300">Ringkasan dan kebiasaan</p>
          <h1 className="mt-1 text-xl font-bold text-white">Progres</h1>
          <p className="mt-1 text-xs text-slate-400">Data diperbarui dari jadwal dan kuis yang tersimpan.</p>
        </div>
        <a
          href="/api/export"
          className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200"
        >
          Ekspor JSON
        </a>
      </header>

      {feedback && (
        <p role="status" className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
          {feedback}
        </p>
      )}
      {!payload && !loading && (
        <button type="button" onClick={() => void loadProgress()} className="text-sm text-sky-300 underline">
          Coba muat ulang progres
        </button>
      )}

      {payload && (
        <>
          <section className="grid grid-cols-2 gap-3">
            <article className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
              <p className="text-xs text-slate-400">Streak berjalan</p>
              <p className="mt-1 text-2xl font-bold text-amber-300">{payload.currentStreak} hari</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Nyawa cadangan minggu ini: {payload.weeklyLivesLeft}/1
              </p>
            </article>
            <article className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
              <p className="text-xs text-slate-400">Jadwal minggu ini</p>
              <p className="mt-1 text-2xl font-bold text-sky-300">{payload.weekly.percentage}%</p>
              <p className="mt-1 text-[11px] text-slate-500">
                {payload.weekly.completed} dari {payload.weekly.scheduled} kegiatan selesai
              </p>
            </article>
          </section>

          {payload.weekly.percentage < 60 && payload.weekly.scheduled > 0 && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              Penyelesaian minggu ini di bawah 60%. Kurangi atau pendekkan kegiatan non-UTBK minggu depan agar jadwal lebih realistis.
            </p>
          )}

          <section className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <h2 className="text-sm font-bold text-white">Target UTBK-SNBT 2027</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-900 p-3">
                <p className="text-slate-400">Pendaftaran</p>
                <p className="mt-1 font-semibold text-white">
                  {formatDate(payload.settings.utbk_reg_start)} – {formatDate(payload.settings.utbk_reg_end)}
                </p>
                <p className="mt-1 text-sky-300">
                  {countdownLabel(
                    payload.today,
                    payload.settings.utbk_reg_start,
                    payload.settings.utbk_reg_end
                  )}
                </p>
              </div>
              <div className="rounded-xl bg-slate-900 p-3">
                <p className="text-slate-400">Ujian</p>
                <p className="mt-1 font-semibold text-white">
                  {formatDate(payload.settings.utbk_exam_start)} – {formatDate(payload.settings.utbk_exam_end)}
                </p>
                <p className="mt-1 text-violet-300">
                  {countdownLabel(
                    payload.today,
                    payload.settings.utbk_exam_start,
                    payload.settings.utbk_exam_end
                  )}
                </p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Tanggal dapat diubah di Pengaturan.</p>
          </section>

          <FocusTimer />

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div>
              <h2 className="text-sm font-bold text-white">Rekap kuis per subtes</h2>
              <p className="mt-1 text-[11px] text-slate-400">Berdasarkan jawaban kuis yang dinilai minggu ini.</p>
            </div>
            {payload.scoresBySubtest.length ? (
              <div className="space-y-2">
                {payload.scoresBySubtest.map((score) => (
                  <div key={score.subtest}>
                    <div className="mb-1 flex justify-between gap-2 text-[11px]">
                      <span className="text-slate-300">{score.subtest}</span>
                      <span className="text-slate-400">{score.percentage}% ({score.correct}/{score.total})</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-violet-400" style={{ width: `${score.percentage}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Belum ada jawaban kuis yang dinilai minggu ini.</p>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <h2 className="text-sm font-bold text-white">Materi yang perlu diulang</h2>
            {payload.weakTopics.length ? (
              <ul className="space-y-2">
                {payload.weakTopics.map((topic, index) => (
                  <li key={`${topic.subtest}-${index}`} className="rounded-lg bg-slate-900 p-2.5 text-xs">
                    <p className="font-medium text-white">{topic.title}</p>
                    <p className="mt-1 text-slate-400">{topic.subtest} • {topic.wrong_count} kali salah</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">Belum ada materi lemah yang tercatat.</p>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div>
              <h2 className="text-sm font-bold text-white">Daftar ulang akhir pekan</h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Termasuk topik kuis dengan skor di bawah 70%. Penjadwalan mencari slot kosong, bukan mengubah kegiatan yang sudah ada.
              </p>
            </div>
            {payload.backlogItems.length ? (
              <div className="space-y-2">
                {payload.backlogItems.map((item) => (
                  <article key={item.id} className="space-y-2 rounded-lg bg-slate-900 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-white">{item.title}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {item.remaining_min} menit • asal {formatDate(item.original_date)}
                        </p>
                      </div>
                      <span className="text-[10px] text-amber-300">{item.category}</span>
                    </div>
                    <p className="text-[10px] text-slate-500">{item.reason}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateBacklog(item.id, 'schedule_backlog')}
                        className="rounded-md bg-violet-400 px-2.5 py-1.5 text-[10px] font-semibold text-slate-950 disabled:opacity-60"
                      >
                        Jadwalkan ulang
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateBacklog(item.id, 'resolve_backlog')}
                        className="rounded-md border border-slate-700 px-2.5 py-1.5 text-[10px] text-slate-300 disabled:opacity-60"
                      >
                        Sudah saya kerjakan
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Belum ada materi di daftar ulang.</p>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div>
              <h2 className="text-sm font-bold text-white">Nilai tryout</h2>
              <p className="mt-1 text-[11px] text-slate-400">Masukkan nilai keseluruhan dan nilai subtes untuk melihat riwayat.</p>
            </div>
            {payload.tryoutScores.length > 1 && (
              <div className="flex h-24 items-end gap-2 border-b border-l border-slate-700 px-2">
                {payload.tryoutScores.slice(0, 8).reverse().map((score) => (
                  <div key={score.id} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                    <span className="text-[9px] text-slate-300">{Number(score.overall_score).toFixed(0)}</span>
                    <div
                      title={`${score.title}: ${score.overall_score}`}
                      className="w-full max-w-7 rounded-t bg-emerald-400/80"
                      style={{ height: `${Math.max(4, Math.min(100, Number(score.overall_score)))}%` }}
                    />
                    <span className="w-full truncate text-center text-[8px] text-slate-500">{score.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={(event) => void saveTryout(event)} className="grid grid-cols-2 gap-2">
              <input
                required
                value={tryoutTitle}
                onChange={(event) => setTryoutTitle(event.target.value)}
                placeholder="Nama tryout"
                maxLength={120}
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                required
                type="date"
                value={tryoutDate}
                onChange={(event) => setTryoutDate(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={tryoutScore}
                onChange={(event) => setTryoutScore(event.target.value)}
                placeholder="Nilai 0–100"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <textarea
                value={subtestText}
                onChange={(event) => setSubtestText(event.target.value)}
                placeholder={'Nilai subtes (opsional), satu per baris:\nPenalaran Umum: 80'}
                rows={3}
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <textarea
                value={tryoutNotes}
                onChange={(event) => setTryoutNotes(event.target.value)}
                placeholder="Catatan (opsional)"
                rows={2}
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="col-span-2 rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
              >
                Simpan nilai
              </button>
            </form>
            <div className="space-y-2">
              {payload.tryoutScores.slice(0, 5).map((score) => (
                <article key={score.id} className="rounded-lg bg-slate-900 p-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-white">{score.title}</span>
                    <span className="text-emerald-300">{Number(score.overall_score).toFixed(2)}</span>
                  </div>
                  <p className="mt-1 text-slate-500">{formatDate(score.date)}</p>
                  {Object.entries(score.subtest_scores ?? {}).length > 0 && (
                    <p className="mt-1 text-slate-400">
                      {Object.entries(score.subtest_scores).map(([name, value]) => `${name}: ${value}`).join(' • ')}
                    </p>
                  )}
                  {score.notes && <p className="mt-1 text-slate-400">{score.notes}</p>}
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div>
              <h2 className="text-sm font-bold text-white">Lomba dan tenggat</h2>
              <p className="mt-1 text-[11px] text-slate-400">Catat status karya dan tautan sertifikat setelah lomba selesai.</p>
            </div>
            <form onSubmit={(event) => void saveCompetition(event)} className="grid grid-cols-2 gap-2">
              <input
                required
                value={competitionTitle}
                onChange={(event) => setCompetitionTitle(event.target.value)}
                placeholder="Nama lomba"
                maxLength={120}
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                required
                type="date"
                value={competitionDeadline}
                onChange={(event) => setCompetitionDeadline(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                type="url"
                value={competitionCertificate}
                onChange={(event) => setCompetitionCertificate(event.target.value)}
                placeholder="Tautan sertifikat (opsional)"
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
              >
                Tambah lomba
              </button>
            </form>
            <div className="space-y-2">
              {payload.competitions.map((competition) => (
                <article key={competition.id} className="space-y-2 rounded-lg bg-slate-900 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-white">{competition.title}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Tenggat {formatDate(competition.deadline)}
                        {dayDifference(payload.today, competition.deadline) >= 0
                          ? ` • ${dayDifference(payload.today, competition.deadline)} hari lagi`
                          : ' • tenggat terlewati'}
                      </p>
                    </div>
                    <select
                      aria-label={`Status ${competition.title}`}
                      value={competition.status}
                      disabled={busy}
                      onChange={(event) =>
                        void postAction(
                          { action: 'competition_update', id: competition.id, status: event.target.value },
                          'Status lomba diperbarui.'
                        )
                      }
                      className="max-w-32 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-white"
                    >
                      {COMPETITION_STATUSES.map((status) => (
                        <option key={status.value} value={status.value}>{status.label}</option>
                      ))}
                    </select>
                  </div>
                  {competition.certificate_url && (
                    <a href={competition.certificate_url} target="_blank" rel="noreferrer" className="text-[11px] text-sky-300 underline">
                      Buka sertifikat
                    </a>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="url"
                      aria-label={`Tautan sertifikat ${competition.title}`}
                      value={certificateDrafts[competition.id] ?? competition.certificate_url}
                      onChange={(event) =>
                        setCertificateDrafts((drafts) => ({
                          ...drafts,
                          [competition.id]: event.target.value,
                        }))
                      }
                      placeholder="Tautan sertifikat"
                      className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void postAction(
                          {
                            action: 'competition_update',
                            id: competition.id,
                            status: competition.status,
                            certificate_url: certificateDrafts[competition.id] ?? competition.certificate_url,
                          },
                          'Tautan sertifikat disimpan.'
                        )
                      }
                      className="rounded-md border border-slate-700 px-2 py-1 text-[10px] text-slate-200 disabled:opacity-60"
                    >
                      Simpan
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void postAction(
                        { action: 'competition_delete', id: competition.id },
                        'Lomba dihapus.'
                      )
                    }
                    className="text-[10px] text-rose-300 underline"
                  >
                    Hapus lomba
                  </button>
                </article>
              ))}
              {!payload.competitions.length && (
                <p className="text-xs text-slate-500">Belum ada lomba yang dicatat.</p>
              )}
            </div>
          </section>
          <p className="px-1 text-[10px] text-slate-500">
            Ekspor JSON berisi data belajar dan tidak mencakup kredensial langganan notifikasi.
          </p>
        </>
      )}
    </main>
  );
}
