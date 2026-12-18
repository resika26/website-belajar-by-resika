'use client';

import { useMemo, useState } from 'react';
import { Calendar, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatTimeShort,
  MODE_LABELS,
  resolveModeForDate,
} from '@/lib/schedule';
import { formatIndonesianDate } from '@/lib/timezone';
import type {
  BlockCategory,
  ScheduleBlock,
  ScheduleTemplate,
  StudyMode,
  UserSettings,
} from '@/types/database';

interface ScheduleManagerProps {
  todayWib: string;
  settings: UserSettings;
  weekDays: Array<{ date: string; blocks: ScheduleBlock[] }>;
  initialTemplates: ScheduleTemplate[];
}

const DAY_NAMES: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
  { value: 0, label: 'Minggu' },
];

const ALL_CATEGORIES: BlockCategory[] = [
  'utbk',
  'kuis',
  'olahraga',
  'koding',
  'tryout',
  'evaluasi',
  'tidur',
];

export function ScheduleManager({
  todayWib,
  settings,
  weekDays,
  initialTemplates,
}: ScheduleManagerProps) {
  const [templates, setTemplates] = useState<ScheduleTemplate[]>(initialTemplates);
  const [activeTab, setActiveTab] = useState<'week' | 'templates'>('week');
  const [selectedMode, setSelectedMode] = useState<StudyMode>(settings.active_mode);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form tambah template baru
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<BlockCategory>('utbk');
  const [newStart, setNewStart] = useState('08:30');
  const [newEnd, setNewEnd] = useState('09:30');

  const filteredTemplates = useMemo(
    () =>
      templates
        .filter((t) => t.mode === selectedMode && t.day_of_week === selectedDay)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [templates, selectedMode, selectedDay]
  );

  async function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/schedule/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          mode: selectedMode,
          day_of_week: selectedDay,
          title: newTitle,
          category: newCategory,
          start_time: newStart,
          end_time: newEnd,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Gagal menambah template.');
        return;
      }
      setTemplates((prev) => [...prev, data.template]);
      setNewTitle('');
      setFeedback('Blok jadwal berhasil ditambahkan.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateTemplate(
    tpl: ScheduleTemplate,
    patch: Partial<ScheduleTemplate>
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const merged = { ...tpl, ...patch };
      const res = await fetch('/api/schedule/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          id: merged.id,
          mode: merged.mode,
          day_of_week: merged.day_of_week,
          title: merged.title,
          category: merged.category,
          start_time: merged.start_time.slice(0, 5),
          end_time: merged.end_time.slice(0, 5),
          is_active: merged.is_active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Gagal menyimpan perubahan.');
        return;
      }
      setTemplates((prev) =>
        prev.map((item) => (item.id === tpl.id ? data.template : item))
      );
      setFeedback('Template diperbarui.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/schedule/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id }),
      });
      if (res.ok) {
        setTemplates((prev) => prev.filter((item) => item.id !== id));
        setFeedback('Blok template dihapus.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyToday() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/schedule/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'apply_today', date: todayWib }),
      });
      if (res.ok) {
        setFeedback('Jadwal hari ini (yang masih tertunda) telah disegarkan dari template.');
      } else {
        setFeedback('Gagal menyegarkan jadwal hari ini.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="space-y-4 pt-2">
      <header className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-white">Jadwal & Mode</h1>
            <p className="text-xs text-slate-400">
              Lihat 7 hari ke depan dan ubah template untuk semua mode.
            </p>
          </div>
          <Calendar className="h-5 w-5 text-sky-400" />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('week')}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'week'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            7 Hari ke Depan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'templates'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            Edit Jadwal Awal
          </button>
        </div>
      </header>

      {feedback && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
          {feedback}
        </div>
      )}

      {activeTab === 'week' ? (
        <section className="space-y-3">
          {weekDays.map((day) => {
            const resolved = resolveModeForDate(day.date, settings);
            return (
              <div
                key={day.date}
                className="rounded-2xl border border-slate-800 bg-[#111827] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-white">
                      {formatIndonesianDate(day.date)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {day.date === todayWib ? 'Hari ini • ' : ''}
                      {MODE_LABELS[resolved.mode]}
                      {resolved.label ? ` (${resolved.label})` : ''}
                    </p>
                  </div>
                  <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300">
                    {day.blocks.filter((b) => b.category !== 'tidur').length} blok
                  </span>
                </div>

                {day.blocks.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">
                    Waktu bebas penuh (tidak ada blok wajib).
                  </p>
                ) : (
                  <ul className="mt-3 space-y-1.5">
                    {day.blocks.map((block) => (
                      <li
                        key={block.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-sky-300">
                            {formatTimeShort(block.start_time)}–{formatTimeShort(block.end_time)}
                          </span>{' '}
                          <span className="text-white">{block.title}</span>
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-semibold ${
                            block.status === 'done'
                              ? 'text-emerald-400'
                              : block.status === 'skipped'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {block.status === 'done'
                            ? 'Selesai'
                            : block.status === 'skipped'
                            ? 'Dilewati'
                            : `${block.duration_min} mnt`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {(['libur', 'sekolah', 'ujian_sekolah'] as StudyMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMode(m)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    selectedMode === m
                      ? 'bg-sky-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DAY_NAMES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setSelectedDay(d.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    selectedDay === d.value
                      ? 'bg-slate-200 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleApplyToday}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Terapkan Perubahan Template ke Jadwal Hari Ini
            </button>
          </div>

          {/* Daftar template untuk mode & hari terpilih */}
          <div className="space-y-2.5">
            {filteredTemplates.map((tpl) => (
              <TemplateRow
                key={tpl.id}
                tpl={tpl}
                busy={busy}
                onSave={(patch) => handleUpdateTemplate(tpl, patch)}
                onDelete={() => handleDeleteTemplate(tpl.id)}
              />
            ))}
          </div>

          {/* Form tambah template baru */}
          <form
            onSubmit={handleAddTemplate}
            className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4"
          >
            <h2 className="text-sm font-bold text-white">
              Tambah Blok di {MODE_LABELS[selectedMode]} —{' '}
              {DAY_NAMES.find((d) => d.value === selectedDay)?.label}
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Nama kegiatan (misal: UTBK Latihan Soal)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as BlockCategory)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  Jam Mulai
                </label>
                <input
                  type="time"
                  required
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  Jam Selesai
                </label>
                <input
                  type="time"
                  required
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-500 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              <Plus className="h-4 w-4" /> Tambah Blok Jadwal
            </button>
          </form>
        </section>
      )}
    </main>
  );
}

function TemplateRow({
  tpl,
  busy,
  onSave,
  onDelete,
}: {
  tpl: ScheduleTemplate;
  busy: boolean;
  onSave: (patch: Partial<ScheduleTemplate>) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(tpl.title);
  const [start, setStart] = useState(tpl.start_time.slice(0, 5));
  const [end, setEnd] = useState(tpl.end_time.slice(0, 5));
  const [category, setCategory] = useState<BlockCategory>(tpl.category);
  const [isActive, setIsActive] = useState(tpl.is_active);

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#111827] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
        />
        <button
          type="button"
          disabled={busy}
          onClick={onDelete}
          title="Hapus blok"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as BlockCategory)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
        >
          {ALL_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>
        <input
          type="time"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
        />
        <input
          type="time"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-slate-600 bg-slate-900"
          />
          Aktif
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onSave({
              title,
              category,
              start_time: `${start}:00`,
              end_time: `${end}:00`,
              is_active: isActive,
            })
          }
          className="rounded-lg bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-white"
        >
          Simpan
        </button>
      </div>
    </div>
  );
}
