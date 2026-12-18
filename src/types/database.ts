export type StudyMode = 'libur' | 'sekolah' | 'ujian_sekolah';

export type BlockCategory =
  | 'utbk'
  | 'kuis'
  | 'olahraga'
  | 'koding'
  | 'tryout'
  | 'evaluasi'
  | 'tidur';

export type BlockStatus = 'pending' | 'done' | 'skipped' | 'rescheduled';

export type CoreSubtestName =
  | 'Penalaran Umum'
  | 'Pengetahuan & Pemahaman Umum'
  | 'Pemahaman Bacaan & Menulis'
  | 'Pengetahuan Kuantitatif'
  | 'Literasi Ilmu Pengetahuan'
  | 'Literasi Bahasa Inggris'
  | 'Penalaran Matematika';

export type SubtestName = CoreSubtestName | 'Tryout & Evaluasi';

export interface ModeRange {
  id: string;
  mode: StudyMode;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  label?: string;
}

export interface SourceLink {
  label: string;
  url: string;
}

export interface UserSettings {
  user_id: string;
  active_mode: StudyMode;
  auto_mode_enabled: boolean;
  mode_ranges: ModeRange[];
  semester2_start_date: string | null;
  sport_branch: string;
  program_start_date: string;
  utbk_reg_start: string;
  utbk_reg_end: string;
  utbk_exam_start: string;
  utbk_exam_end: string;
  weekly_lives_left: number;
  last_life_reset_week: string | null;
  push_enabled: boolean;
  tired_day_dates: string[];
  seeded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScheduleTemplate {
  id: string;
  user_id: string;
  mode: StudyMode;
  day_of_week: number; // 0 = Minggu ... 6 = Sabtu
  title: string;
  category: BlockCategory;
  start_time: string; // HH:MM:SS
  end_time: string;   // HH:MM:SS
  duration_min: number;
  priority: number;
  is_active: boolean;
  notes: string;
  created_at: string;
}

export interface StudyTopic {
  id: string;
  user_id: string;
  week_number: number;
  day_of_week: number;
  domain: 'utbk' | 'koding' | 'olahraga';
  subtest: string | null;
  title: string;
  learning_goal: string;
  summary: string;
  source_links: SourceLink[];
  is_completed: boolean;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
}

export interface ScheduleBlock {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  template_id: string | null;
  topic_id: string | null;
  title: string;
  category: BlockCategory;
  start_time: string;
  end_time: string;
  duration_min: number;
  priority: number;
  status: BlockStatus;
  completed_at: string | null;
  is_makeup: boolean;
  is_tired_mode: boolean;
  source_date: string | null;
  timer_started_at: string | null;
  timer_accumulated_sec: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface QuestionBankItem {
  id: string;
  user_id: string;
  subtest: string;
  topic_id: string | null;
  question_text: string;
  options: Record<'A' | 'B' | 'C' | 'D' | 'E', string>;
  correct_option: 'A' | 'B' | 'C' | 'D' | 'E';
  explanation: string;
  source: 'seed' | 'ai_generated' | 'manual_import';
  is_flagged_wrong: boolean;
  created_at: string;
}
