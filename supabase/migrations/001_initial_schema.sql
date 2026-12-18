-- ============================================================================
-- Migration 001: Skema Database Awal, RLS Single-User, & Trigger Helper
-- Aplikasi: Web Jadwal Belajar Fleksibel (UTBK-SNBT 2027)
-- Zona waktu utama aplikasi: Asia/Jakarta (WIB)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper function untuk otomatis update kolom updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Pengaturan pengguna tunggal
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  active_mode text NOT NULL DEFAULT 'libur'
    CHECK (active_mode IN ('libur', 'sekolah', 'ujian_sekolah')),
  auto_mode_enabled boolean NOT NULL DEFAULT true,
  mode_ranges jsonb NOT NULL DEFAULT '[]'::jsonb,
  semester2_start_date date,
  sport_branch text NOT NULL DEFAULT 'Lari & Kebugaran',
  program_start_date date NOT NULL DEFAULT '2026-12-21',
  utbk_reg_start date NOT NULL DEFAULT '2027-03-29',
  utbk_reg_end date NOT NULL DEFAULT '2027-04-05',
  utbk_exam_start date NOT NULL DEFAULT '2027-04-20',
  utbk_exam_end date NOT NULL DEFAULT '2027-04-29',
  weekly_lives_left integer NOT NULL DEFAULT 1,
  last_life_reset_week date,
  push_enabled boolean NOT NULL DEFAULT false,
  tired_day_dates jsonb NOT NULL DEFAULT '[]'::jsonb,
  seeded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Template jadwal mingguan per mode (Libur, Sekolah, Ujian Sekolah)
CREATE TABLE IF NOT EXISTS public.schedule_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('libur', 'sekolah', 'ujian_sekolah')),
  day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  title text NOT NULL,
  category text NOT NULL
    CHECK (category IN ('utbk', 'kuis', 'olahraga', 'koding', 'tryout', 'evaluasi', 'tidur')),
  start_time time NOT NULL,
  end_time time NOT NULL,
  duration_min integer NOT NULL CHECK (duration_min > 0),
  priority integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_schedule_templates_user_mode
  ON public.schedule_templates(user_id, mode, day_of_week);

-- 3. Materi 17 minggu (UTBK 7 subtes, koding, olahraga)
CREATE TABLE IF NOT EXISTS public.study_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_number integer NOT NULL CHECK (week_number BETWEEN 1 AND 17),
  day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  domain text NOT NULL CHECK (domain IN ('utbk', 'koding', 'olahraga')),
  subtest text,
  title text NOT NULL,
  learning_goal text NOT NULL,
  summary text NOT NULL,
  source_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_topics_user_week
  ON public.study_topics(user_id, week_number, day_of_week);

-- 4. Blok jadwal aktual per tanggal
CREATE TABLE IF NOT EXISTS public.schedule_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  template_id uuid REFERENCES public.schedule_templates(id) ON DELETE SET NULL,
  topic_id uuid REFERENCES public.study_topics(id) ON DELETE SET NULL,
  title text NOT NULL,
  category text NOT NULL
    CHECK (category IN ('utbk', 'kuis', 'olahraga', 'koding', 'tryout', 'evaluasi', 'tidur')),
  start_time time NOT NULL,
  end_time time NOT NULL,
  duration_min integer NOT NULL CHECK (duration_min > 0),
  priority integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'done', 'skipped', 'rescheduled')),
  completed_at timestamptz,
  is_makeup boolean NOT NULL DEFAULT false,
  is_tired_mode boolean NOT NULL DEFAULT false,
  source_date date,
  timer_started_at timestamptz,
  timer_accumulated_sec integer NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_schedule_blocks_user_date
  ON public.schedule_blocks(user_id, date, start_time);

-- 5. Daftar ulang akhir pekan (untuk utang materi > 7 hari / melebihi +60 menit/hari)
CREATE TABLE IF NOT EXISTS public.weekend_backlog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id uuid REFERENCES public.study_topics(id) ON DELETE SET NULL,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('utbk', 'kuis', 'olahraga', 'koding')),
  remaining_min integer NOT NULL CHECK (remaining_min > 0),
  original_date date NOT NULL,
  reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'done')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Bank soal A-E
CREATE TABLE IF NOT EXISTS public.question_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subtest text NOT NULL,
  topic_id uuid REFERENCES public.study_topics(id) ON DELETE SET NULL,
  question_text text NOT NULL,
  options jsonb NOT NULL,
  correct_option text NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D', 'E')),
  explanation text NOT NULL,
  source text NOT NULL DEFAULT 'seed'
    CHECK (source IN ('seed', 'ai_generated', 'manual_import')),
  is_flagged_wrong boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_question_bank_user_subtest
  ON public.question_bank(user_id, subtest);

-- 7. Sesi kuis pemahaman malam (persisten)
CREATE TABLE IF NOT EXISTS public.quiz_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  mode text NOT NULL,
  total_questions integer NOT NULL DEFAULT 10,
  duration_limit_sec integer NOT NULL DEFAULT 900,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  score integer,
  valid_question_count integer,
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Jawaban kuis per soal (auto-save)
CREATE TABLE IF NOT EXISTS public.quiz_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.quiz_sessions(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.question_bank(id) ON DELETE CASCADE,
  order_index integer NOT NULL,
  selected_option text CHECK (selected_option IN ('A', 'B', 'C', 'D', 'E')),
  is_correct boolean,
  is_flagged_wrong boolean NOT NULL DEFAULT false,
  answered_at timestamptz,
  UNIQUE (session_id, order_index)
);

-- 9. Buku kesalahan (ulang setelah 1, 3, dan 7 hari)
CREATE TABLE IF NOT EXISTS public.mistake_book (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.question_bank(id) ON DELETE CASCADE,
  subtest text NOT NULL,
  topic_id uuid REFERENCES public.study_topics(id) ON DELETE SET NULL,
  wrong_count integer NOT NULL DEFAULT 1,
  stage integer NOT NULL DEFAULT 1 CHECK (stage IN (1, 3, 7)),
  next_review_date date NOT NULL,
  last_reviewed_at timestamptz,
  mastered boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

-- 10. Streak harian
CREATE TABLE IF NOT EXISTS public.daily_streaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  utbk_minutes integer NOT NULL DEFAULT 0,
  sport_minutes integer NOT NULL DEFAULT 0,
  sport_required boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'success', 'missed', 'life_used', 'rest_day')),
  evaluated_at timestamptz,
  UNIQUE (user_id, date)
);

-- 11. Catatan nilai tryout
CREATE TABLE IF NOT EXISTS public.tryout_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  title text NOT NULL,
  overall_score numeric(6,2) NOT NULL,
  subtest_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Daftar lomba
CREATE TABLE IF NOT EXISTS public.competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  deadline date NOT NULL,
  status text NOT NULL DEFAULT 'rencana'
    CHECK (status IN ('rencana', 'dikerjakan', 'dikirim', 'selesai')),
  certificate_url text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Langganan Web Push
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, endpoint)
);

-- 14. Log notifikasi (anti-notifikasi-ganda)
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  block_id uuid NOT NULL REFERENCES public.schedule_blocks(id) ON DELETE CASCADE,
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'sent',
  UNIQUE (block_id, scheduled_for)
);

-- 15. Timer fokus 25/5 persisten
CREATE TABLE IF NOT EXISTS public.focus_timers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phase text NOT NULL DEFAULT 'focus' CHECK (phase IN ('focus', 'break')),
  duration_sec integer NOT NULL DEFAULT 1500,
  started_at timestamptz,
  accumulated_sec integer NOT NULL DEFAULT 0,
  is_running boolean NOT NULL DEFAULT false,
  linked_block_id uuid REFERENCES public.schedule_blocks(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Trigger updated_at
DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_schedule_blocks_updated_at ON public.schedule_blocks;
CREATE TRIGGER trg_schedule_blocks_updated_at
  BEFORE UPDATE ON public.schedule_blocks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_focus_timers_updated_at ON public.focus_timers;
CREATE TRIGGER trg_focus_timers_updated_at
  BEFORE UPDATE ON public.focus_timers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Isolasi ketat hanya milik auth.uid()
-- ============================================================================

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekend_backlog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_book ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tryout_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_timers ENABLE ROW LEVEL SECURITY;

-- Kebijakan seragam: hanya authenticated user pemilik baris (auth.uid() = user_id)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_settings',
    'schedule_templates',
    'study_topics',
    'schedule_blocks',
    'weekend_backlog',
    'question_bank',
    'quiz_sessions',
    'quiz_answers',
    'mistake_book',
    'daily_streaks',
    'tryout_scores',
    'competitions',
    'push_subscriptions',
    'notification_logs',
    'focus_timers'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "owner_only_%I" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "owner_only_%I" ON public.%I FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
      tbl, tbl
    );
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
