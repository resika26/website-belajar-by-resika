-- Privileges diperlukan selain RLS agar klien authenticated dapat mengakses tabel.
GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.user_settings,
  public.schedule_templates,
  public.study_topics,
  public.schedule_blocks,
  public.weekend_backlog,
  public.question_bank,
  public.quiz_sessions,
  public.quiz_answers,
  public.mistake_book,
  public.daily_streaks,
  public.tryout_scores,
  public.competitions,
  public.push_subscriptions,
  public.notification_logs,
  public.focus_timers
TO authenticated;

NOTIFY pgrst, 'reload schema';
