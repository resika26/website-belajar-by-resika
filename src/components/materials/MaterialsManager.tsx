'use client';

import { useState } from 'react';
import type { SourceLink, StudyTopic } from '@/types/database';

const DAY_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function MaterialsManager({
  initialTopics,
  initialWeek,
}: {
  initialTopics: StudyTopic[];
  initialWeek: number;
}) {
  const [topics, setTopics] = useState(initialTopics);
  const [selectedWeek, setSelectedWeek] = useState(initialWeek);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const weekTopics = topics.filter((topic) => topic.week_number === selectedWeek);
  const completedCount = weekTopics.filter((topic) => topic.is_completed).length;

  async function saveTopic(topic: StudyTopic, action: 'complete' | 'edit') {
    setSavingId(topic.id);
    setFeedback(null);
    try {
      const response = await fetch('/api/materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'complete'
            ? {
                action,
                topicId: topic.id,
                completed: topic.is_completed,
              }
            : {
                action,
                topicId: topic.id,
                title: topic.title,
                learningGoal: topic.learning_goal,
                summary: topic.summary,
                sourceLinks: topic.source_links.filter(
                  (link) => link.label.trim() || link.url.trim()
                ),
              }
        ),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback(data.error || 'Gagal menyimpan perubahan materi.');
        return;
      }
      setTopics((current) =>
        current.map((item) => (item.id === topic.id ? (data.topic as StudyTopic) : item))
      );
      setFeedback('Materi berhasil disimpan.');
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Tidak dapat menghubungi server: ${error.message}`
          : 'Tidak dapat menghubungi server.'
      );
    } finally {
      setSavingId(null);
    }
  }

  function updateTopic(topicId: string, updates: Partial<StudyTopic>) {
    setTopics((current) =>
      current.map((topic) =>
        topic.id === topicId ? { ...topic, ...updates } : topic
      )
    );
  }

  function updateSourceLink(topic: StudyTopic, field: 'label' | 'url', value: string) {
    const currentLink = topic.source_links[0] ?? { label: 'Sumber belajar', url: '' };
    const nextLinks: SourceLink[] = [
      { ...currentLink, [field]: value },
      ...topic.source_links.slice(1),
    ];
    updateTopic(topic.id, { source_links: nextLinks });
  }

  return (
    <main className="space-y-4 pt-2">
      <header className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <p className="text-xs font-medium text-sky-400">Kurikulum UTBK-SNBT 2027</p>
        <h1 className="mt-1 text-xl font-bold text-white">Materi 17 Minggu</h1>
        <p className="mt-1 text-xs text-slate-400">
          Tandai materi yang sudah dipelajari dan tambahkan tautan sumber pilihanmu.
        </p>
        <label className="mt-4 block text-xs font-medium text-slate-300" htmlFor="week-select">
          Pilih minggu
        </label>
        <select
          id="week-select"
          value={selectedWeek}
          onChange={(event) => setSelectedWeek(Number(event.target.value))}
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
        >
          {Array.from({ length: 17 }, (_, index) => index + 1).map((week) => (
            <option key={week} value={week}>
              Minggu {week}{week === initialWeek ? ' — minggu berjalan' : ''}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-slate-400">
          {completedCount} dari {weekTopics.length} topik selesai
        </p>
      </header>

      {feedback && (
        <p role="status" className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
          {feedback}
        </p>
      )}

      {weekTopics.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-[#111827] p-4 text-sm text-slate-300">
          Belum ada materi untuk minggu ini. Pastikan data awal sudah berhasil dibuat.
        </p>
      ) : (
        <section className="space-y-3">
          {weekTopics.map((topic) => (
            <article
              key={topic.id}
              className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4"
            >
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={topic.is_completed}
                  disabled={savingId === topic.id}
                  onChange={(event) => {
                    const updated = {
                      ...topic,
                      is_completed: event.target.checked,
                    };
                    updateTopic(topic.id, {
                      is_completed: updated.is_completed,
                      completed_at: updated.is_completed ? new Date().toISOString() : null,
                    });
                    void saveTopic(updated, 'complete');
                  }}
                  className="mt-1 accent-sky-500"
                />
                <span className="min-w-0 flex-1">
                  <span className="text-[11px] font-medium text-sky-300">
                    {DAY_NAMES[topic.day_of_week] ?? `Hari ${topic.day_of_week}`}
                    {topic.subtest ? ` • ${topic.subtest}` : ` • ${topic.domain}`}
                  </span>
                  <span className={`mt-1 block text-sm font-semibold ${topic.is_completed ? 'text-slate-400 line-through' : 'text-white'}`}>
                    {topic.title}
                  </span>
                </span>
              </label>
              <p className="text-xs text-slate-300">
                <strong className="text-slate-200">Tujuan:</strong> {topic.learning_goal}
              </p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-400">
                {topic.summary}
              </p>
              {topic.source_links.length > 0 && (
                <ul className="space-y-1">
                  {topic.source_links.map((link) => (
                    <li key={`${link.label}-${link.url}`}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-xs text-sky-300 underline"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <details className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <summary className="cursor-pointer text-xs font-medium text-slate-200">
                  Edit materi dan tautan sumber
                </summary>
                <div className="mt-3 space-y-2">
                  <label className="block text-[11px] text-slate-400">
                    Judul
                    <input
                      value={topic.title}
                      onChange={(event) => updateTopic(topic.id, { title: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                  <label className="block text-[11px] text-slate-400">
                    Tujuan belajar
                    <textarea
                      value={topic.learning_goal}
                      onChange={(event) => updateTopic(topic.id, { learning_goal: event.target.value })}
                      rows={2}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                  <label className="block text-[11px] text-slate-400">
                    Ringkasan
                    <textarea
                      value={topic.summary}
                      onChange={(event) => updateTopic(topic.id, { summary: event.target.value })}
                      rows={4}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                  <label className="block text-[11px] text-slate-400">
                    Nama sumber
                    <input
                      value={topic.source_links[0]?.label ?? ''}
                      onChange={(event) => updateSourceLink(topic, 'label', event.target.value)}
                      placeholder="Contoh: Modul sekolah"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                  <label className="block text-[11px] text-slate-400">
                    URL sumber
                    <input
                      type="url"
                      value={topic.source_links[0]?.url ?? ''}
                      onChange={(event) => updateSourceLink(topic, 'url', event.target.value)}
                      placeholder="https://..."
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={savingId === topic.id}
                    onClick={() => void saveTopic(topic, 'edit')}
                    className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
                  >
                    {savingId === topic.id ? 'Menyimpan...' : 'Simpan materi'}
                  </button>
                </div>
              </details>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
