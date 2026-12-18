'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type QuizOption = 'A' | 'B' | 'C' | 'D' | 'E';

interface QuizSession {
  id: string;
  date: string;
  mode: string;
  total_questions: number;
  duration_limit_sec: number;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  valid_question_count: number | null;
  status: 'in_progress' | 'completed';
}

interface QuizQuestion {
  id: string;
  order_index: number;
  subtest: string;
  question_text: string;
  options: Record<QuizOption, string>;
  source: 'seed' | 'ai_generated' | 'manual_import';
  selected_option: QuizOption | null;
  is_flagged_wrong: boolean;
  correct_option?: QuizOption;
  explanation?: string;
}

interface DueMistake {
  id: string;
  question_id: string;
  wrong_count: number;
  stage: number;
  next_review_date: string;
}

interface QuizPayload {
  session: QuizSession | null;
  questions: QuizQuestion[];
  submitted: boolean;
  dueMistakes?: DueMistake[];
  notice?: string | null;
  error?: string;
}

const OPTIONS: QuizOption[] = ['A', 'B', 'C', 'D', 'E'];

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function QuizManager() {
  const [payload, setPayload] = useState<QuizPayload>({
    session: null,
    questions: [],
    submitted: false,
  });
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const submitGuard = useRef(false);

  const session = payload.session;
  const remainingSeconds = useMemo(() => {
    if (!session || session.status !== 'in_progress') return 0;
    return Math.max(
      0,
      Math.ceil(
        session.duration_limit_sec -
          (nowMs - new Date(session.started_at).getTime()) / 1000
      )
    );
  }, [nowMs, session]);

  const applyPayload = useCallback((data: QuizPayload) => {
    setPayload((current) => ({
      ...data,
      dueMistakes: data.dueMistakes ?? current.dueMistakes,
      notice: data.notice ?? current.notice,
    }));
  }, []);

  async function loadQuiz() {
    setLoading(true);
    try {
      const response = await fetch('/api/quiz', { cache: 'no-store' });
      const data = (await response.json()) as QuizPayload;
      if (!response.ok) {
        setFeedback(data.error || 'Gagal memuat kuis.');
      } else {
        setPayload(data);
        submitGuard.current = false;
      }
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Tidak dapat memuat kuis: ${error.message}`
          : 'Tidak dapat memuat kuis.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQuiz();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (
      !session ||
      session.status !== 'in_progress' ||
      submitGuard.current ||
      savingQuestionId
    ) {
      return;
    }
    submitGuard.current = true;
    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit', sessionId: session.id }),
      });
      const data = (await response.json()) as QuizPayload;
      if (!response.ok) {
        submitGuard.current = false;
        setFeedback(data.error || 'Gagal mengirim kuis.');
        return;
      }
      applyPayload(data);
      setFeedback('Kuis selesai. Kunci dan pembahasan tersedia di bawah setiap soal.');
    } catch (error) {
      submitGuard.current = false;
      setFeedback(
        error instanceof Error
          ? `Tidak dapat mengirim kuis: ${error.message}`
          : 'Tidak dapat mengirim kuis.'
      );
    } finally {
      setSubmitting(false);
    }
  }, [applyPayload, savingQuestionId, session]);

  useEffect(() => {
    if (session?.status === 'in_progress' && remainingSeconds === 0) {
      void handleSubmit();
    }
  }, [handleSubmit, remainingSeconds, savingQuestionId, session?.status]);

  async function startQuiz() {
    setStarting(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start' }),
      });
      const data = (await response.json()) as QuizPayload;
      if (!response.ok) {
        setFeedback(data.error || 'Gagal memulai kuis.');
        return;
      }
      applyPayload(data);
      submitGuard.current = false;
      setNowMs(Date.now());
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Tidak dapat memulai kuis: ${error.message}`
          : 'Tidak dapat memulai kuis.'
      );
    } finally {
      setStarting(false);
    }
  }

  async function updateQuestion(
    question: QuizQuestion,
    action: 'answer' | 'flag_wrong',
    selectedOption?: QuizOption
  ) {
    if (!session || session.status !== 'in_progress' || savingQuestionId) return;
    setSavingQuestionId(question.id);
    setFeedback(null);
    const previousPayload = payload;
    setPayload((current) => ({
      ...current,
      questions: current.questions.map((item) =>
        item.id === question.id
          ? action === 'answer'
            ? { ...item, selected_option: selectedOption ?? null }
            : { ...item, is_flagged_wrong: true }
          : item
      ),
    }));

    try {
      const response = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          sessionId: session.id,
          questionId: question.id,
          orderIndex: question.order_index,
          selectedOption,
        }),
      });
      const data = (await response.json()) as QuizPayload;
      if (!response.ok) {
        setPayload(previousPayload);
        setFeedback(data.error || 'Gagal menyimpan perubahan soal.');
      } else {
        applyPayload(data);
      }
    } catch (error) {
      setPayload(previousPayload);
      setFeedback(
        error instanceof Error
          ? `Tidak dapat menyimpan jawaban: ${error.message}`
          : 'Tidak dapat menyimpan jawaban.'
      );
    } finally {
      setSavingQuestionId(null);
    }
  }

  async function importQuestions() {
    setImporting(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import', content: importText }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback(data.error || 'Gagal mengimpor soal.');
      } else {
        setImportText('');
        setFeedback(`${data.importedCount} soal berhasil ditambahkan ke bank soal.`);
      }
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Tidak dapat mengimpor soal: ${error.message}`
          : 'Tidak dapat mengimpor soal.'
      );
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return (
      <main className="rounded-2xl border border-slate-800 bg-[#111827] p-5 text-sm text-slate-300">
        Memuat kuis dan progres tersimpan...
      </main>
    );
  }

  return (
    <main className="space-y-4 pt-2">
      <header className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <p className="text-xs font-medium text-violet-300">Latihan pemahaman</p>
        <h1 className="mt-1 text-xl font-bold text-white">Kuis & Buku Kesalahan</h1>
        <p className="mt-1 text-xs text-slate-400">
          Soal latihan, bukan soal resmi UTBK. Jawaban tersimpan otomatis dan sesi bisa dilanjutkan.
        </p>
      </header>

      {feedback && (
        <p role="status" className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
          {feedback}
        </p>
      )}
      {payload.notice && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          {payload.notice}
        </p>
      )}

      {!session && (
        <section className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
          <h2 className="text-sm font-bold text-white">Kuis hari ini</h2>
          <p className="mt-1 text-xs text-slate-400">
            Kuis berisi 10 soal, atau 5 soal saat mode Ujian Sekolah. Waktu pengerjaan 15 menit.
          </p>
          <button
            type="button"
            disabled={starting}
            onClick={() => void startQuiz()}
            className="mt-3 rounded-lg bg-violet-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60"
          >
            {starting ? 'Menyiapkan soal...' : 'Mulai kuis'}
          </button>
        </section>
      )}

      {session && (
        <>
          <section className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#111827] p-3">
            <div>
              <p className="text-xs font-semibold text-white">
                {session.status === 'completed' ? 'Kuis selesai' : 'Kuis sedang berlangsung'}
              </p>
              <p className="text-[11px] text-slate-400">
                {session.total_questions} soal • {session.mode.replace('_', ' ')}
              </p>
            </div>
            {session.status === 'in_progress' ? (
              <p
                aria-live="polite"
                className={`font-mono text-lg font-bold ${remainingSeconds < 60 ? 'text-rose-300' : 'text-sky-300'}`}
              >
                {formatClock(remainingSeconds)}
              </p>
            ) : (
              <p className="text-lg font-bold text-sky-300">
                {session.score ?? 0}% ({session.valid_question_count ?? 0} soal dinilai)
              </p>
            )}
          </section>

          {session.status === 'completed' && (session.score ?? 0) < 70 && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              Skor di bawah 70. Ulangi materi yang masih sulit dan periksa Buku Kesalahan.
            </p>
          )}

          <section className="space-y-3">
            {payload.questions.map((question) => (
              <article
                key={question.id}
                className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-violet-300">
                    Soal {question.order_index + 1} • {question.subtest}
                  </p>
                  {question.is_flagged_wrong && (
                    <span className="text-[11px] text-amber-300">Soal ditandai untuk tidak dihitung</span>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-white">
                  {question.question_text}
                </p>
                <div className="space-y-2">
                  {OPTIONS.map((option) => {
                    const selected = question.selected_option === option;
                    const correct = payload.submitted && question.correct_option === option;
                    const incorrect = payload.submitted && selected && !correct;
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={session.status !== 'in_progress' || Boolean(savingQuestionId) || question.is_flagged_wrong}
                        onClick={() => void updateQuestion(question, 'answer', option)}
                        className={`flex w-full items-start gap-2 rounded-lg border p-2.5 text-left text-xs ${
                          correct
                            ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-100'
                            : incorrect
                              ? 'border-rose-500/50 bg-rose-500/10 text-rose-100'
                              : selected
                                ? 'border-sky-500/50 bg-sky-500/10 text-sky-100'
                                : 'border-slate-700 bg-slate-900/70 text-slate-200'
                        } disabled:cursor-default`}
                      >
                        <span className="font-bold">{option}.</span>
                        <span>{question.options[option]}</span>
                      </button>
                    );
                  })}
                </div>
                {session.status === 'in_progress' && !question.is_flagged_wrong && (
                  <button
                    type="button"
                    disabled={Boolean(savingQuestionId)}
                    onClick={() => void updateQuestion(question, 'flag_wrong')}
                    className="text-[11px] text-amber-300 underline disabled:opacity-60"
                  >
                    Soal ini salah / bermasalah
                  </button>
                )}
                {payload.submitted && (
                  <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-xs">
                    <p className="font-semibold text-emerald-300">
                      Kunci: {question.correct_option}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-300">
                      {question.explanation}
                    </p>
                    <p className="mt-2 text-[10px] text-slate-500">
                      {question.source === 'ai_generated'
                        ? 'Soal latihan buatan AI, bukan soal resmi.'
                        : question.source === 'manual_import'
                          ? 'Soal dari impor manual.'
                          : 'Soal latihan dari bank soal.'}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </section>

          {session.status === 'in_progress' && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-60"
            >
              {submitting ? 'Mengirim jawaban...' : 'Kirim dan lihat hasil'}
            </button>
          )}
        </>
      )}

      <section className="space-y-2 rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <h2 className="text-sm font-bold text-white">Buku Kesalahan</h2>
        {(payload.dueMistakes ?? []).length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada kesalahan yang jatuh tempo untuk diulang.</p>
        ) : (
          <ul className="space-y-2">
            {(payload.dueMistakes ?? []).map((mistake) => (
              <li key={mistake.id} className="text-xs text-slate-300">
                Soal perlu diulang • tahap {mistake.stage}/7 • salah {mistake.wrong_count} kali
                • jadwal {mistake.next_review_date}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <summary className="cursor-pointer text-sm font-bold text-white">Impor soal manual JSON/CSV</summary>
        <p className="mt-2 text-xs text-slate-400">
          CSV memakai kolom: subtest, question_text, option_a, option_b, option_c, option_d,
          option_e, correct_option, explanation. JSON memakai objek options dengan kunci A sampai E.
        </p>
        <textarea
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          rows={8}
          placeholder={'[{"subtest":"Penalaran Umum","question_text":"...","options":{"A":"...","B":"...","C":"...","D":"...","E":"..."},"correct_option":"A","explanation":"..."}]'}
          className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-white"
        />
        <button
          type="button"
          disabled={importing || !importText.trim()}
          onClick={() => void importQuestions()}
          className="mt-2 rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {importing ? 'Mengimpor...' : 'Impor ke bank soal'}
        </button>
      </details>
    </main>
  );
}
